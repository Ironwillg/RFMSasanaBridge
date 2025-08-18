import { db } from "../db";
import { subdivisions, jobTypes } from "@shared/schema";
import { eq, ilike } from "drizzle-orm";

export interface ParsedOrderNumber {
  originalOrderNumber: string;
  subdivision?: {
    id: string;
    name: string;
    code: string;
    asanaProjectId?: string;
  };
  jobType?: {
    id: string;
    code: string;
    name: string;
    defaultDueDateOffset?: number;
  };
  lotNumber?: string;
  confidence: number; // 0-1 score indicating parsing confidence
  errors: string[];
}

export interface ParsingPattern {
  id: string;
  name: string;
  pattern: string;
  subdivisionGroup: number;
  jobTypeGroup: number;
  lotNumberGroup: number;
  isActive: boolean;
  examples: string[];
}

/**
 * RFMS Order Number Parsing Service
 * Handles extraction of subdivision, job type, and lot numbers from RFMS order numbers
 * Supports multiple parsing patterns for different order number formats
 */
export class RFMSParsingService {
  private static instance: RFMSParsingService;
  private parsingPatterns: ParsingPattern[] = [];

  private constructor() {
    this.initializeDefaultPatterns();
  }

  public static getInstance(): RFMSParsingService {
    if (!RFMSParsingService.instance) {
      RFMSParsingService.instance = new RFMSParsingService();
    }
    return RFMSParsingService.instance;
  }

  /**
   * Initialize RFMS-specific parsing patterns based on the 8-character format
   */
  private initializeDefaultPatterns(): void {
    this.parsingPatterns = [
      {
        id: "rfms-8char-format",
        name: "RFMS 8-Character Format",
        pattern: "^([LDP])([0-9]{4})([A-Z]{2})([LVWCTB])$",
        subdivisionGroup: 3,  // 2-character subdivision code (positions 6-7)
        jobTypeGroup: 4,      // 1-character job type code (position 8)
        lotNumberGroup: 2,    // 4-digit lot number (positions 2-5)
        isActive: true,
        examples: ["P0123ABL", "L0456ASV", "D1234GRW"]
      },
      {
        id: "rfms-ns-format", 
        name: "RFMS NS Format",
        pattern: "^(NS)([0-9]{6})$",
        subdivisionGroup: 0,  // No subdivision in NS format
        jobTypeGroup: 0,      // No job type in NS format
        lotNumberGroup: 2,    // 6-digit number after NS
        isActive: true,
        examples: ["NS123456", "NS098765", "NS555123"]
      }
    ];
  }

  /**
   * Parse an RFMS order number and extract components
   */
  public async parseOrderNumber(orderNumber: string): Promise<ParsedOrderNumber> {
    const result: ParsedOrderNumber = {
      originalOrderNumber: orderNumber,
      confidence: 0,
      errors: []
    };

    if (!orderNumber || typeof orderNumber !== 'string') {
      result.errors.push("Invalid or empty order number");
      return result;
    }

    const cleanOrderNumber = orderNumber.trim().toUpperCase();
    
    // Try each parsing pattern
    for (const pattern of this.parsingPatterns) {
      if (!pattern.isActive) continue;

      try {
        const regex = new RegExp(pattern.pattern, 'i');
        const match = cleanOrderNumber.match(regex);

        if (match) {
          const subdivisionCode = pattern.subdivisionGroup > 0 ? match[pattern.subdivisionGroup] : null;
          const jobTypeCode = pattern.jobTypeGroup > 0 ? match[pattern.jobTypeGroup] : null;
          const lotNumber = pattern.lotNumberGroup > 0 ? match[pattern.lotNumberGroup] : null;

          // Look up subdivision and job type in database (only if codes exist)
          const [subdivision, jobType] = await Promise.all([
            subdivisionCode ? this.findSubdivision(subdivisionCode) : Promise.resolve(null),
            jobTypeCode ? this.findJobType(jobTypeCode) : Promise.resolve(null)
          ]);

          result.subdivision = subdivision || undefined;
          result.jobType = jobType || undefined;
          result.lotNumber = lotNumber || undefined;

          // Calculate confidence based on successful matches
          let confidence = 0.3; // Base confidence for pattern match
          if (subdivision) confidence += 0.4;
          if (jobType) confidence += 0.3;
          
          result.confidence = confidence;

          // If we found both subdivision and job type, we're confident
          if (subdivision && jobType) {
            return result;
          }
        }
      } catch (error) {
        result.errors.push(`Pattern ${pattern.name} failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    // If no pattern matched perfectly, try fuzzy matching
    if (result.confidence < 0.7) {
      await this.attemptFuzzyParsing(cleanOrderNumber, result);
    }

    if (result.confidence === 0) {
      result.errors.push("No matching pattern found for order number format");
    }

    return result;
  }

  /**
   * Attempt fuzzy parsing when exact patterns fail
   */
  private async attemptFuzzyParsing(orderNumber: string, result: ParsedOrderNumber): Promise<void> {
    // Extract potential codes from the order number
    const potentialCodes = orderNumber.match(/[A-Z]{2,5}/g) || [];
    const potentialNumbers = orderNumber.match(/[0-9]{1,4}[A-Z]?/g) || [];

    // Try to match subdivision codes
    for (const code of potentialCodes) {
      const subdivision = await this.findSubdivision(code);
      if (subdivision && !result.subdivision) {
        result.subdivision = subdivision;
        result.confidence += 0.2;
        break;
      }
    }

    // Try to match job type codes
    for (const code of potentialCodes) {
      if (result.subdivision?.code !== code) {
        const jobType = await this.findJobType(code);
        if (jobType && !result.jobType) {
          result.jobType = jobType;
          result.confidence += 0.2;
          break;
        }
      }
    }

    // Extract lot number
    if (potentialNumbers.length > 0 && !result.lotNumber) {
      result.lotNumber = potentialNumbers[potentialNumbers.length - 1];
      result.confidence += 0.1;
    }
  }

  /**
   * Find subdivision by code in the database
   */
  private async findSubdivision(code: string): Promise<ParsedOrderNumber['subdivision'] | null> {
    try {
      const [subdivision] = await db
        .select({
          id: subdivisions.id,
          name: subdivisions.name,
          code: subdivisions.code,
          asanaProjectId: subdivisions.asanaProjectId
        })
        .from(subdivisions)
        .where(eq(subdivisions.code, code.toUpperCase()))
        .limit(1);

      return subdivision ? {
        ...subdivision,
        asanaProjectId: subdivision.asanaProjectId || undefined
      } : null;
    } catch (error) {
      console.error('Error finding subdivision:', error);
      return null;
    }
  }

  /**
   * Find job type by code in the database
   */
  private async findJobType(code: string): Promise<ParsedOrderNumber['jobType'] | null> {
    try {
      const [jobType] = await db
        .select({
          id: jobTypes.id,
          code: jobTypes.code,
          name: jobTypes.name,
          defaultDueDateOffset: jobTypes.defaultDueDateOffset
        })
        .from(jobTypes)
        .where(eq(jobTypes.code, code.toUpperCase()))
        .limit(1);

      return jobType ? {
        ...jobType,
        defaultDueDateOffset: jobType.defaultDueDateOffset || undefined
      } : null;
    } catch (error) {
      console.error('Error finding job type:', error);
      return null;
    }
  }

  /**
   * Batch parse multiple order numbers
   */
  public async batchParseOrderNumbers(orderNumbers: string[]): Promise<ParsedOrderNumber[]> {
    const results = await Promise.all(
      orderNumbers.map(orderNumber => this.parseOrderNumber(orderNumber))
    );
    return results;
  }

  /**
   * Add or update a parsing pattern
   */
  public addParsingPattern(pattern: Omit<ParsingPattern, 'id'>): string {
    const id = `custom-${Date.now()}`;
    this.parsingPatterns.push({
      ...pattern,
      id
    });
    return id;
  }

  /**
   * Get all active parsing patterns
   */
  public getParsingPatterns(): ParsingPattern[] {
    return this.parsingPatterns.filter(p => p.isActive);
  }

  /**
   * Test a parsing pattern against sample data
   */
  public testParsingPattern(pattern: ParsingPattern, testCases: string[]): Array<{
    input: string;
    success: boolean;
    extracted?: {
      subdivision: string;
      jobType: string;
      lotNumber: string;
    };
    error?: string;
  }> {
    return testCases.map(testCase => {
      try {
        const regex = new RegExp(pattern.pattern, 'i');
        const match = testCase.toUpperCase().match(regex);
        
        if (match) {
          return {
            input: testCase,
            success: true,
            extracted: {
              subdivision: match[pattern.subdivisionGroup] || '',
              jobType: match[pattern.jobTypeGroup] || '',
              lotNumber: match[pattern.lotNumberGroup] || ''
            }
          };
        } else {
          return {
            input: testCase,
            success: false,
            error: 'Pattern did not match'
          };
        }
      } catch (error) {
        return {
          input: testCase,
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        };
      }
    });
  }

  /**
   * Generate parsing statistics
   */
  public async generateParsingStats(orderNumbers: string[]): Promise<{
    totalProcessed: number;
    successfulParses: number;
    averageConfidence: number;
    patternUsage: Record<string, number>;
    commonErrors: string[];
  }> {
    const results = await this.batchParseOrderNumbers(orderNumbers);
    const patternUsage: Record<string, number> = {};
    const errors: string[] = [];

    let totalConfidence = 0;
    let successfulParses = 0;

    results.forEach(result => {
      totalConfidence += result.confidence;
      if (result.confidence >= 0.7) {
        successfulParses++;
      }
      errors.push(...result.errors);
    });

    // Count common errors
    const errorCounts = errors.reduce((acc, error) => {
      acc[error] = (acc[error] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const commonErrors = Object.entries(errorCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([error]) => error);

    return {
      totalProcessed: orderNumbers.length,
      successfulParses,
      averageConfidence: totalConfidence / orderNumbers.length,
      patternUsage,
      commonErrors
    };
  }
}

// Export singleton instance
export const rfmsParser = RFMSParsingService.getInstance();