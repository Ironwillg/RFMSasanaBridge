#!/usr/bin/env tsx

/**
 * Script to populate subdivisions and contacts from CSV data
 * Run with: npm run script scripts/populate-subdivisions.ts
 */

import { db } from "../server/db";
import { companies, subdivisions, contacts, jobTypes, productTypes, subdivisionProductRanges } from "../shared/schema";
import { eq } from "drizzle-orm";

// Company data
const COMPANIES_DATA = [
  { name: "Lennar", code: "L" },
  { name: "D.R. Horton", code: "D" },
  { name: "Providence Homes", code: "P" },
  { name: "NWI Custom", code: "NS" }, // For NS orders
];

// Job type data
const JOB_TYPES_DATA = [
  { code: "L", name: "LVP/Laminate", description: "Luxury Vinyl Plank and Laminate flooring" },
  { code: "V", name: "Sheet Vinyl", description: "Sheet vinyl flooring" },
  { code: "W", name: "Wood", description: "Hardwood flooring" },
  { code: "C", name: "Carpet", description: "Carpet installation" },
  { code: "T", name: "Tile", description: "Tile installation" },
  { code: "B", name: "Backsplash", description: "Kitchen backsplash installation" },
];

// Product types for home types
const PRODUCT_TYPES_DATA = [
  { name: "Horizon", description: "Horizon home product line" },
  { name: "Traditional", description: "Traditional home product line" },
  { name: "Andare", description: "Andare home product line" },
  { name: "Townhomes", description: "Townhome product line" },
  { name: "Landmark", description: "Landmark home product line" },
];

// Subdivision data - waiting for your CSV
const SUBDIVISIONS_DATA = [
  // Placeholder - replace with your CSV data
  {
    companyCode: "D",
    name: "Abbey Woods",
    code: "AW",
    town: "Valparaiso",
    asanaProjectId: "1234567890",
    asanaProjectName: "D.R. Horton - Abbey Woods",
  },
  {
    companyCode: "D", 
    name: "Legacy Point",
    code: "LP",
    town: "Crown Point",
    asanaProjectId: "1234567891",
    asanaProjectName: "D.R. Horton - Legacy Point",
  },
  {
    companyCode: "D",
    name: "Knob Ridge",
    code: "KR", 
    town: "Crown Point",
    asanaProjectId: "1234567892",
    asanaProjectName: "D.R. Horton - Knob Ridge",
  },
];

// Sample contact data - replace with your actual data
const CONTACTS_DATA = [
  {
    companyCode: "D",
    name: "Mike Johnson",
    title: "Construction Manager",
    phone: "555-0123",
    email: "mike.johnson@drhorton.com",
  },
  {
    companyCode: "D",
    name: "Sarah Wilson",
    title: "Construction Manager", 
    phone: "555-0124",
    email: "sarah.wilson@drhorton.com",
  },
  {
    companyCode: "D",
    name: "Tom Anderson",
    title: "Area Manager",
    phone: "555-0125", 
    email: "tom.anderson@drhorton.com",
  },
];

// Product ranges based on your Excel screenshot
const PRODUCT_RANGES_DATA = [
  // Abbey Woods (AW)
  { subdivisionCode: "AW", productType: "Horizon", startLot: 1, endLot: 68, cmName: "Mike Johnson" },
  { subdivisionCode: "AW", productType: "Traditional", startLot: 69, endLot: 105, cmName: "Sarah Wilson" },
  { subdivisionCode: "AW", productType: "Horizon", startLot: 106, endLot: 141, cmName: "Mike Johnson" },
  { subdivisionCode: "AW", productType: "Andare", startLot: 142, endLot: 176, cmName: "Tom Anderson" },
  { subdivisionCode: "AW", productType: "Horizon", startLot: 177, endLot: 212, cmName: "Mike Johnson" },
  { subdivisionCode: "AW", productType: "Traditional", startLot: 213, endLot: 301, cmName: "Sarah Wilson" },
  { subdivisionCode: "AW", productType: "Horizon", startLot: 302, endLot: 391, cmName: "Mike Johnson" },
  { subdivisionCode: "AW", productType: "Traditional", startLot: 392, endLot: 423, cmName: "Sarah Wilson" },
  { subdivisionCode: "AW", productType: "Andare", startLot: 424, endLot: 515, cmName: "Tom Anderson" },
  
  // Legacy Point (LP)
  { subdivisionCode: "LP", productType: "Townhomes", startLot: 1000, endLot: 1500, cmName: "Tom Anderson" },
  { subdivisionCode: "LP", productType: "Horizon", startLot: 458, endLot: 489, cmName: "Mike Johnson" },
  { subdivisionCode: "LP", productType: "Andare", startLot: 490, endLot: 568, cmName: "Tom Anderson" },
  { subdivisionCode: "LP", productType: "Horizon", startLot: 569, endLot: 671, cmName: "Mike Johnson" },
  
  // Knob Ridge (KR)
  { subdivisionCode: "KR", productType: "Horizon", startLot: 1, endLot: 58, cmName: "Mike Johnson" },
  { subdivisionCode: "KR", productType: "Landmark", startLot: 59, endLot: 102, cmName: "Sarah Wilson" },
  { subdivisionCode: "KR", productType: "Horizon", startLot: 103, endLot: 190, cmName: "Mike Johnson" },
  { subdivisionCode: "KR", productType: "Landmark", startLot: 191, endLot: 217, cmName: "Sarah Wilson" },
  { subdivisionCode: "KR", productType: "Andare", startLot: 218, endLot: 247, cmName: "Tom Anderson" },
  { subdivisionCode: "KR", productType: "Landmark", startLot: 248, endLot: 259, cmName: "Sarah Wilson" },
  { subdivisionCode: "KR", productType: "Andare", startLot: 260, endLot: 381, cmName: "Tom Anderson" },
  { subdivisionCode: "KR", productType: "Townhomes", startLot: 3600, endLot: 3800, cmName: "Tom Anderson" },
];

async function populateDatabase() {
  console.log("Starting database population...");

  try {
    // 1. Insert companies
    console.log("Inserting companies...");
    for (const company of COMPANIES_DATA) {
      try {
        await db.insert(companies).values(company).onConflictDoNothing();
        console.log(`✓ Company: ${company.name}`);
      } catch (error) {
        console.log(`Already exists: ${company.name}`);
      }
    }

    // 2. Insert job types
    console.log("Inserting job types...");
    for (const jobType of JOB_TYPES_DATA) {
      try {
        await db.insert(jobTypes).values(jobType).onConflictDoNothing();
        console.log(`✓ Job Type: ${jobType.name}`);
      } catch (error) {
        console.log(`Already exists: ${jobType.name}`);
      }
    }

    // 3. Insert product types
    console.log("Inserting product types...");
    const productTypesMap = new Map<string, string>();
    for (const productType of PRODUCT_TYPES_DATA) {
      try {
        const [inserted] = await db.insert(productTypes).values(productType).onConflictDoNothing().returning();
        if (inserted) {
          productTypesMap.set(productType.name, inserted.id);
          console.log(`✓ Product Type: ${productType.name}`);
        } else {
          // Already exists, get ID
          const existing = await db.select().from(productTypes).where(eq(productTypes.name, productType.name)).limit(1);
          if (existing.length > 0) {
            productTypesMap.set(productType.name, existing[0].id);
          }
        }
      } catch (error) {
        console.log(`Error with product type ${productType.name}:`, error);
      }
    }

    // 4. Get company IDs for reference
    const companiesMap = new Map<string, string>();
    const allCompanies = await db.select().from(companies);
    for (const company of allCompanies) {
      companiesMap.set(company.code, company.id);
    }

    // 5. Insert contacts
    console.log("Inserting contacts...");
    const contactsMap = new Map<string, string>();
    for (const contact of CONTACTS_DATA) {
      const companyId = companiesMap.get(contact.companyCode);
      if (companyId) {
        try {
          const [insertedContact] = await db
            .insert(contacts)
            .values({
              companyId,
              name: contact.name,
              title: contact.title,
              phone: contact.phone,
              email: contact.email,
              isActive: true,
            })
            .returning();
          contactsMap.set(contact.name, insertedContact.id);
          console.log(`✓ Contact: ${contact.name}`);
        } catch (error) {
          console.log(`Error inserting contact ${contact.name}:`, error);
        }
      }
    }

    // 6. Insert subdivisions
    console.log("Inserting subdivisions...");
    const subdivisionsMap = new Map<string, string>();
    for (const subdivision of SUBDIVISIONS_DATA) {
      const companyId = companiesMap.get(subdivision.companyCode);
      if (companyId) {
        try {
          const [insertedSubdivision] = await db.insert(subdivisions).values({
            companyId,
            name: subdivision.name,
            code: subdivision.code,
            town: subdivision.town,
            asanaProjectId: subdivision.asanaProjectId,
            asanaProjectName: subdivision.asanaProjectName,
            isActive: true,
          }).returning();
          subdivisionsMap.set(subdivision.code, insertedSubdivision.id);
          console.log(`✓ Subdivision: ${subdivision.name}`);
        } catch (error) {
          console.log(`Error inserting subdivision ${subdivision.name}:`, error);
        }
      }
    }

    // 7. Insert product ranges
    console.log("Inserting product ranges...");
    for (const range of PRODUCT_RANGES_DATA) {
      const subdivisionId = subdivisionsMap.get(range.subdivisionCode);
      const productTypeId = productTypesMap.get(range.productType);
      const constructionManagerId = contactsMap.get(range.cmName);

      if (subdivisionId && productTypeId) {
        try {
          await db.insert(subdivisionProductRanges).values({
            subdivisionId,
            productTypeId,
            startLot: range.startLot,
            endLot: range.endLot,
            constructionManagerId: constructionManagerId || null,
          });
          console.log(`✓ Range: ${range.subdivisionCode} ${range.productType} (${range.startLot}-${range.endLot})`);
        } catch (error) {
          console.log(`Error inserting range for ${range.subdivisionCode}:`, error);
        }
      } else {
        console.log(`Missing data for range: ${range.subdivisionCode} ${range.productType}`);
      }
    }

    console.log("Database population completed successfully!");

  } catch (error) {
    console.error("Error populating database:", error);
    process.exit(1);
  }
}

// Run the script
populateDatabase().then(() => {
  console.log("Script completed.");
  process.exit(0);
});