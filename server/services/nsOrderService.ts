/**
 * Service for handling NS orders that can't be parsed by standard order number patterns
 * Uses salesperson and other RFMS data to allocate NS orders to correct companies/subdivisions
 */

import { db } from "../db";
import { companies, subdivisions, contacts } from "../../shared/schema";
import { eq, like, and } from "drizzle-orm";

export interface NSOrderAllocation {
  companyId?: string;
  companyName?: string;
  subdivisionId?: string;
  subdivisionName?: string;
  confidence: number; // 0-1 score
  reason: string;
}

export class NSOrderService {
  // Map salesperson names to companies
  private static readonly SALESPERSON_COMPANY_MAP = {
    "DR HORTON": "D.R. Horton",
    "LENNAR": "Lennar", 
    "PROVIDENCE": "Providence Homes",
    "NW INDIANA CUSTOM": "NWI Custom",
    "RETAIL": "NWI Custom",
  };

  // Map specific salesperson patterns to subdivisions
  private static readonly SALESPERSON_SUBDIVISION_MAP = {
    "DR HORTON - NORTH": { company: "D.R. Horton", region: "North" },
    "DR HORTON - SOUTH": { company: "D.R. Horton", region: "South" },
    "LENNAR - NORTH": { company: "Lennar", region: "North" },
    "PROVIDENCE RED": { company: "Providence Homes", subdivision: "Red" },
  };

  /**
   * Allocate an NS order to a company/subdivision based on available RFMS data
   */
  async allocateNSOrder(rfmsJobData: any): Promise<NSOrderAllocation> {
    const salesperson = rfmsJobData.salesperson?.trim() || "";
    const city = rfmsJobData.city?.trim() || "";
    const address = rfmsJobData.address?.trim() || "";
    
    // First try to match by salesperson
    const salesPersonAllocation = await this.allocateBySalesperson(salesperson);
    if (salesPersonAllocation.confidence > 0.8) {
      return salesPersonAllocation;
    }

    // Try to match by city/location
    const locationAllocation = await this.allocateByLocation(city, address);
    if (locationAllocation.confidence > 0.7) {
      return locationAllocation;
    }

    // Fallback to best available match
    return salesPersonAllocation.confidence > locationAllocation.confidence 
      ? salesPersonAllocation 
      : locationAllocation;
  }

  /**
   * Match NS order by salesperson field
   */
  private async allocateBySalesperson(salesperson: string): Promise<NSOrderAllocation> {
    if (!salesperson) {
      return { confidence: 0, reason: "No salesperson data available" };
    }

    const upperSalesperson = salesperson.toUpperCase();

    // Check exact subdivision matches first
    for (const [pattern, mapping] of Object.entries(NSOrderService.SALESPERSON_SUBDIVISION_MAP)) {
      if (upperSalesperson.includes(pattern.toUpperCase())) {
        const subdivision = await this.findSubdivisionByPattern(mapping);
        if (subdivision) {
          return {
            companyId: subdivision.companyId || undefined,
            companyName: mapping.company,
            subdivisionId: subdivision.id,
            subdivisionName: subdivision.name,
            confidence: 0.9,
            reason: `Matched salesperson pattern: ${pattern}`
          };
        }
      }
    }

    // Check company matches
    for (const [pattern, companyName] of Object.entries(NSOrderService.SALESPERSON_COMPANY_MAP)) {
      if (upperSalesperson.includes(pattern)) {
        const company = await db
          .select()
          .from(companies)
          .where(eq(companies.name, companyName))
          .limit(1);

        if (company.length > 0) {
          return {
            companyId: company[0].id,
            companyName: company[0].name,
            confidence: 0.8,
            reason: `Matched salesperson to company: ${pattern} → ${companyName}`
          };
        }
      }
    }

    return { 
      confidence: 0.2, 
      reason: `Unmatched salesperson: ${salesperson}` 
    };
  }

  /**
   * Match NS order by city/location
   */
  private async allocateByLocation(city: string, address: string): Promise<NSOrderAllocation> {
    if (!city) {
      return { confidence: 0, reason: "No city data available" };
    }

    // Try to find subdivision by town
    const subdivisionsByTown = await db
      .select()
      .from(subdivisions)
      .where(and(
        like(subdivisions.town, `%${city}%`),
        eq(subdivisions.isActive, true)
      ));

    if (subdivisionsByTown.length === 1) {
      const subdivision = subdivisionsByTown[0];
      const company = await db
        .select()
        .from(companies)
        .where(eq(companies.id, subdivision.companyId!))
        .limit(1);

      return {
        companyId: subdivision.companyId || undefined,
        companyName: company[0]?.name,
        subdivisionId: subdivision.id,
        subdivisionName: subdivision.name,
        confidence: 0.7,
        reason: `Matched by city: ${city}`
      };
    }

    if (subdivisionsByTown.length > 1) {
      // Multiple matches - lower confidence
      return {
        confidence: 0.4,
        reason: `Multiple subdivision matches for city: ${city}`
      };
    }

    return { 
      confidence: 0.1, 
      reason: `No location match for: ${city}` 
    };
  }

  /**
   * Find subdivision by pattern mapping
   */
  private async findSubdivisionByPattern(mapping: any): Promise<any> {
    const company = await db
      .select()
      .from(companies)
      .where(eq(companies.name, mapping.company))
      .limit(1);

    if (company.length === 0) return null;

    // If specific subdivision is mentioned, try to find it
    if (mapping.subdivision) {
      const subdivision = await db
        .select()
        .from(subdivisions)
        .where(and(
          eq(subdivisions.companyId, company[0].id),
          like(subdivisions.name, `%${mapping.subdivision}%`),
          eq(subdivisions.isActive, true)
        ))
        .limit(1);

      if (subdivision.length > 0) {
        return { ...subdivision[0], companyId: company[0].id };
      }
    }

    // Return company info if no specific subdivision found
    return { companyId: company[0].id };
  }

  /**
   * Get all NS orders from RFMS data and their allocations
   */
  async getAllNSOrderAllocations(rfmsJobs: any[]): Promise<Array<any & { allocation: NSOrderAllocation }>> {
    const nsOrders = rfmsJobs.filter(job => 
      job.documentNumber?.startsWith('NS') || 
      job.description?.startsWith('NS')
    );

    const allocations = await Promise.all(
      nsOrders.map(async (job) => ({
        ...job,
        allocation: await this.allocateNSOrder(job)
      }))
    );

    return allocations;
  }
}