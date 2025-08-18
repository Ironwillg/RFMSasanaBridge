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
   * Initialize default parsing patterns for common RFMS order number formats
   */
  private initializeDefaultPatterns(): void {
    this.parsingPatterns = [
      {
        id: "standard-dash",
        name: "Standard Dash Format",
        pattern: "^([A-Z]{2,4})[-_]([A-Z]{2,5})[-_]([0-9]{1,4}[A-Z]?)$",
        subdivisionGroup: 1,
        jobTypeGroup: 2,
        lotNumberGroup: 3,
        isActive: true,
        examples: ["WBE-FRAM-101", "SSR-PLMB-205A", "OKV-ELEC-301"]
      },
      {
        id: "compact-format",
        name: "Compact Format",
        pattern: "^([A-Z]{2,4})([A-Z]{2,5})([0-9]{1,4}[A-Z]?)$",
        subdivisionGroup: 1,
        jobTypeGroup: 2,
        lotNumberGroup: 3,
        isActive: true,
        examples: ["WBEfram101", "SSRPLMB205A", "OKVELEC301"]
      },
      {
        id: "dot-separated",
        name: "Dot Separated Format",
        pattern: "^([A-Z]{2,4})\\.([A-Z]{2,5})\\.([0-9]{1,4}[A-Z]?)$",
        subdivisionGroup: 1,
        jobTypeGroup: 2,
        lotNumberGroup: 3,
        isActive: true,
        examples: ["WBE.FRAM.101", "SSR.PLMB.205A", "OKV.ELEC.301"]
      },
      {
        id: "extended-format",
        name: "Extended Format with Prefix",
        pattern: "^[A-Z]*[-_]?([A-Z]{2,4})[-_]([A-Z]{2,5})[-_]([0-9]{1,4}[A-Z]?)[-_]?.*$",
        subdivisionGroup: 1,
        jobTypeGroup: 2,
        lotNumberGroup: 3,
        isActive: true,
        examples: ["JOB-WBE-FRAM-101-PRIORITY", "TASK_SSR_PLMB_205A_URGENT"]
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
          const subdivisionCode = match[pattern.subdivisionGroup];
          const jobTypeCode = match[pattern.jobTypeGroup];
          const lotNumber = match[pattern.lotNumberGroup];

          // Look up subdivision and job type in database
          const [subdivision, jobType] = await Promise.all([
            this.findSubdivision(subdivisionCode),
            this.findJobType(jobTypeCode)
          ]);

          result.subdivision = subdivision || undefined;
          result.jobType = jobType || undefined;
          result.lotNumber = lotNumber;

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