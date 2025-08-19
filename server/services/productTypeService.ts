/**
 * Service for parsing product types (home types) within subdivisions based on lot numbers
 * Uses lot ranges to determine which Construction Manager should handle different product types
 */

import { db } from "../db";
import { subdivisions, productTypes, subdivisionProductRanges, contacts } from "../../shared/schema";
import { eq, and, gte, lte } from "drizzle-orm";

export interface ProductTypeParseResult {
  subdivisionId?: string;
  subdivisionName?: string;
  productTypeId?: string;
  productTypeName?: string;
  constructionManagerId?: string;
  constructionManagerName?: string;
  lotNumber?: number;
  confidence: number; // 0-1 score
  reason: string;
}

export class ProductTypeService {
  /**
   * Parse product type and CM assignment based on subdivision and lot number
   */
  async parseProductType(
    subdivisionCode: string, 
    lotNumber: number
  ): Promise<ProductTypeParseResult> {
    
    // Find subdivision by code
    const subdivision = await db
      .select()
      .from(subdivisions)
      .where(and(
        eq(subdivisions.code, subdivisionCode),
        eq(subdivisions.isActive, true)
      ))
      .limit(1);

    if (subdivision.length === 0) {
      return {
        confidence: 0,
        reason: `Unknown subdivision code: ${subdivisionCode}`
      };
    }

    // Find product type range that contains this lot number
    const ranges = await db
      .select({
        range: subdivisionProductRanges,
        productType: productTypes,
        constructionManager: contacts,
      })
      .from(subdivisionProductRanges)
      .leftJoin(productTypes, eq(subdivisionProductRanges.productTypeId, productTypes.id))
      .leftJoin(contacts, eq(subdivisionProductRanges.constructionManagerId, contacts.id))
      .where(and(
        eq(subdivisionProductRanges.subdivisionId, subdivision[0].id),
        lte(subdivisionProductRanges.startLot, lotNumber),
        gte(subdivisionProductRanges.endLot, lotNumber)
      ));

    if (ranges.length === 0) {
      return {
        subdivisionId: subdivision[0].id,
        subdivisionName: subdivision[0].name,
        lotNumber,
        confidence: 0.3,
        reason: `No product type range found for lot ${lotNumber} in ${subdivisionCode}`
      };
    }

    if (ranges.length > 1) {
      // Should not happen with proper data, but handle gracefully
      return {
        subdivisionId: subdivision[0].id,
        subdivisionName: subdivision[0].name,
        lotNumber,
        confidence: 0.2,
        reason: `Multiple overlapping ranges found for lot ${lotNumber} in ${subdivisionCode}`
      };
    }

    const result = ranges[0];
    
    return {
      subdivisionId: subdivision[0].id,
      subdivisionName: subdivision[0].name,
      productTypeId: result.productType?.id,
      productTypeName: result.productType?.name,
      constructionManagerId: result.constructionManager?.id,
      constructionManagerName: result.constructionManager?.name,
      lotNumber,
      confidence: 1.0,
      reason: `Matched lot ${lotNumber} to ${result.productType?.name} in ${subdivisionCode}`
    };
  }

  /**
   * Get all product ranges for a subdivision
   */
  async getSubdivisionProductRanges(subdivisionId: string) {
    return await db
      .select({
        range: subdivisionProductRanges,
        productType: productTypes,
        constructionManager: contacts,
      })
      .from(subdivisionProductRanges)
      .leftJoin(productTypes, eq(subdivisionProductRanges.productTypeId, productTypes.id))
      .leftJoin(contacts, eq(subdivisionProductRanges.constructionManagerId, contacts.id))
      .where(eq(subdivisionProductRanges.subdivisionId, subdivisionId));
  }

  /**
   * Parse multiple order numbers with product type detection
   */
  async parseOrdersWithProductTypes(orders: Array<{ subdivisionCode?: string; lotNumber?: number; orderNumber: string }>) {
    const results = await Promise.all(
      orders.map(async (order) => {
        if (!order.subdivisionCode || !order.lotNumber) {
          return {
            orderNumber: order.orderNumber,
            result: {
              confidence: 0,
              reason: "Missing subdivision code or lot number"
            } as ProductTypeParseResult
          };
        }
        
        const result = await this.parseProductType(order.subdivisionCode, order.lotNumber);
        return {
          orderNumber: order.orderNumber,
          result
        };
      })
    );

    return results;
  }
}