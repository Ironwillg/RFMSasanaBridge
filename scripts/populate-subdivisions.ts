#!/usr/bin/env tsx

/**
 * Script to populate subdivisions and contacts from CSV data
 * Run with: npm run script scripts/populate-subdivisions.ts
 */

import { db } from "../server/db";
import { companies, subdivisions, contacts, jobTypes } from "../shared/schema";
import { eq } from "drizzle-orm";

// Sample data structure - replace with actual CSV data
const COMPANIES_DATA = [
  { name: "Lennar", code: "L" },
  { name: "D.R. Horton", code: "D" },
  { name: "Providence Homes", code: "P" },
  { name: "NWI Custom", code: "NS" }, // For NS orders
];

const JOB_TYPES_DATA = [
  { code: "L", name: "LVP/Laminate", description: "Luxury Vinyl Plank and Laminate flooring" },
  { code: "V", name: "Sheet Vinyl", description: "Sheet vinyl flooring" },
  { code: "W", name: "Wood", description: "Hardwood flooring" },
  { code: "C", name: "Carpet", description: "Carpet installation" },
  { code: "T", name: "Tile", description: "Tile installation" },
  { code: "B", name: "Backsplash", description: "Kitchen backsplash installation" },
];

// This will be populated from your CSV data
const SUBDIVISIONS_DATA = [
  // Example structure - replace with your CSV data
  {
    companyCode: "L",
    name: "Abbey Brook",
    code: "AB",
    town: "Valparaiso",
    asanaProjectId: "1234567890",
    asanaProjectName: "Lennar - Abbey Brook",
  },
  // Add more subdivisions from your CSV
];

const CONTACTS_DATA = [
  // Example structure - replace with your CSV data
  {
    companyCode: "L",
    name: "John Smith",
    title: "Construction Manager",
    phone: "555-0123",
    email: "john.smith@lennar.com",
  },
  // Add more contacts from your CSV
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

    // 3. Get company IDs for reference
    const companiesMap = new Map<string, string>();
    const allCompanies = await db.select().from(companies);
    for (const company of allCompanies) {
      companiesMap.set(company.code, company.id);
    }

    // 4. Insert contacts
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

    // 5. Insert subdivisions
    console.log("Inserting subdivisions...");
    for (const subdivision of SUBDIVISIONS_DATA) {
      const companyId = companiesMap.get(subdivision.companyCode);
      if (companyId) {
        try {
          await db.insert(subdivisions).values({
            companyId,
            name: subdivision.name,
            code: subdivision.code,
            town: subdivision.town,
            asanaProjectId: subdivision.asanaProjectId,
            asanaProjectName: subdivision.asanaProjectName,
            isActive: true,
          });
          console.log(`✓ Subdivision: ${subdivision.name}`);
        } catch (error) {
          console.log(`Error inserting subdivision ${subdivision.name}:`, error);
        }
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