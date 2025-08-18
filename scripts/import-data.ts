import { db } from '../server/db';
import { companies, subdivisions, contacts, contactSubdivisionAssignments } from '../shared/schema';
import { eq } from 'drizzle-orm';

// Map existing companies to our import codes
const companyCodeMapping = {
  'DRH': 'DHI', // DR Horton existing code  
  'LEN': 'LEN', // Lennar existing code
  'PRE': 'PRED', // Providence RED existing code
  'TRA': 'TRA', // Trademark Homes (will be new)
  'DRE': 'DRE', // Drees (will be new)
  'OTH': 'OTH'  // Others (will be new)
};

// Company data to potentially insert
const companyData = [
  { name: 'Trademark Homes', code: 'TRA' },
  { name: 'Drees', code: 'DRE' },
  { name: 'Others', code: 'OTH' }
];

// Subdivision data from the images
const subdivisionData = [
  // DR Horton subdivisions
  { name: 'Plainfield Crossing', code: 'PC', companyCode: 'DRH', town: 'Plainfield' },
  { name: 'Playa Vista', code: 'PV', companyCode: 'DRH', town: 'Plainfield' },
  { name: 'Butler Farm', code: 'BF', companyCode: 'DRH', town: 'Portage' },
  { name: 'Winfield', code: 'WI', companyCode: 'DRH', town: 'Winfield' },
  { name: 'Latitude', code: 'LA', companyCode: 'DRH', town: 'Winfield' },
  { name: 'Gates TH', code: 'GT', companyCode: 'DRH', town: 'St John' },
  { name: 'Gates SF', code: 'GS', companyCode: 'DRH', town: 'St John' },
  { name: 'Prairie Ridge', code: 'PR', companyCode: 'DRH', town: 'Cedar Lake' },

  // Lennar subdivisions
  { name: 'Canvas', code: 'CA', companyCode: 'LEN', town: 'Crown Point' },
  { name: 'Lakewood Prairie', code: 'LP', companyCode: 'LEN', town: 'Lowell' },
  { name: 'Lakewood Prairie Horizon', code: 'HR', companyCode: 'LEN', town: 'Lowell' },
  { name: 'Poppy Trail', code: 'PT', companyCode: 'LEN', town: 'Lowell' },
  { name: 'Kingston Ridge', code: 'KR', companyCode: 'LEN', town: 'Lowell' },
  { name: 'Astoria', code: 'AS', companyCode: 'LEN', town: 'Portage' },
  { name: 'Irongate', code: 'IG', companyCode: 'LEN', town: 'Portage' },
  { name: 'Brookside', code: 'BS', companyCode: 'LEN', town: 'Portage' },
  { name: 'Prairie Park', code: 'PP', companyCode: 'LEN', town: 'Portage' },
  { name: 'River Grove', code: 'RG', companyCode: 'LEN', town: 'Valparaiso' },
  { name: 'Iron Gate', code: 'IG', companyCode: 'LEN', town: 'Valparaiso' },
  { name: 'Ashworth', code: 'AW', companyCode: 'LEN', town: 'Winfield' },
  { name: 'Spring Ridge', code: 'SR', companyCode: 'LEN', town: 'Winfield' },

  // Providence RED subdivisions
  { name: 'Grand Ridge', code: 'GR', companyCode: 'PRE', town: 'Crown Point' },
  { name: 'Heritage Falls', code: 'HF', companyCode: 'PRE', town: 'Merrillville' },
  { name: 'Carriage Creek', code: 'CC', companyCode: 'PRE', town: 'Merrillville' },
  { name: 'Savanna Cove', code: 'SC', companyCode: 'PRE', town: 'Merrillville' },
  { name: 'Deer Creek', code: 'DC', companyCode: 'PRE', town: 'Portage' },
  { name: 'Fairway', code: 'FW', companyCode: 'PRE', town: 'Valparaiso' },
  { name: 'Aberdeen', code: 'AB', companyCode: 'PRE', town: 'Valparaiso' },
  { name: 'Bucktown', code: 'BT', companyCode: 'PRE', town: 'Valparaiso' },
  { name: 'Bentley Reserve', code: 'BR', companyCode: 'PRE', town: 'Winfield' }
];

// Contact data from the images
const contactData = [
  // ABC Office contacts
  { firstName: '', lastName: 'Freeman', company: 'ABC Office', email: 'jlfreeman@abc-construction.com', phone: '', subdivisions: ['Central Tile'] },
  { firstName: '', lastName: 'Crowl', company: 'Crown Office', email: 'crowl@crownpt.com', phone: '', subdivisions: ['Central Tile'] },
  { firstName: '', lastName: 'Simpson', company: 'Crown Office', email: 'simpson@crownpt.com', phone: '', subdivisions: ['Central Tile'] },
  
  // DR Horton contacts
  { firstName: 'Richard', lastName: '', company: 'DR Horton', email: 'RBisch@drhorton.com', phone: '(219) 805-9592', subdivisions: ['Central Tile'] },
  { firstName: 'Jackie', lastName: '', company: 'DR Horton', email: 'Jackie.PO@drhorton.com', phone: '(219) 805-3568', subdivisions: ['Central Tile'] },
  { firstName: 'Mark', lastName: '', company: 'DR Horton', email: 'MPeters@drhorton.com', phone: '(219) 805-3565', subdivisions: ['Central Tile'] },
  
  // Lennar contacts
  { firstName: 'Roy', lastName: 'Monahan', company: 'Lennar', email: '', phone: '(509) 979-8774', subdivisions: ['Central Tile'] },
  { firstName: 'Devon', lastName: '', company: 'Lennar', email: '', phone: '(219) 256-1306', subdivisions: ['Canvas Manufactured'] },
  { firstName: 'Shawn', lastName: 'Mayfield', company: 'Lennar', email: 'Shawn.Mayfield@lennar.com', phone: '(509) 979-8780', subdivisions: ['B Carpets'] },
  { firstName: 'Steven', lastName: 'Mayfield', company: 'Lennar', email: 'Steven.Mayfield@lennar.com', phone: '', subdivisions: ['B Carpets'] },
  
  // More contacts continuing from the spreadsheet...
  { firstName: 'Michael', lastName: 'Boyack', company: 'Lennar', email: 'MBoyack@lennar.com', phone: '(219) 510-2463', subdivisions: ['B Carpets'] },
  { firstName: 'Brendan', lastName: 'Mayfield', company: 'Lennar', email: 'Brendan@lennar.com', phone: '(509) 849-1613', subdivisions: ['B Carpets'] },
  { firstName: 'Mike', lastName: 'McDonald', company: 'Lennar', email: 'MMcdonald@lennar.com', phone: '(219) 263-5822', subdivisions: ['B Carpets'] },
  { firstName: 'LJ', lastName: 'Pope', company: 'Lennar', email: 'LPope@lennar.com', phone: '(219) 669-2662', subdivisions: ['B Carpets'] },
  { firstName: 'Steve', lastName: 'Mathes', company: 'Lennar', email: 'SMathes@lennar.com', phone: '(219) 315-3800', subdivisions: ['B Carpets'] },
  
  // Providence RED contacts
  { firstName: 'Thomas', lastName: 'Joreck', company: 'Providence RED', email: '', phone: '', subdivisions: ['Crown Point'] },
  { firstName: 'Tom', lastName: 'Rerig', company: 'Providence RED', email: '', phone: '', subdivisions: ['Merrillville'] },
  { firstName: 'Brian', lastName: 'Reese', company: 'Providence RED', email: '', phone: '', subdivisions: ['Merrillville'] },
  { firstName: 'Tom', lastName: 'Rerig', company: 'Providence RED', email: '', phone: '', subdivisions: ['Merrillville'] },
  { firstName: 'Thomas', lastName: 'Joreck', company: 'Providence RED', email: '', phone: '', subdivisions: ['Valparaiso'] },
  { firstName: 'Thomas', lastName: 'Joreck', company: 'Providence RED', email: '', phone: '', subdivisions: ['Valparaiso'] }
];

export async function importData() {
  console.log('Starting data import...');
  
  try {
    // Get all existing companies and map them
    console.log('Processing companies...');
    const allCompanies = await db.select().from(companies);
    const companyMap = new Map();
    
    // Map existing companies first
    for (const company of allCompanies) {
      for (const [importCode, actualCode] of Object.entries(companyCodeMapping)) {
        if (company.code === actualCode) {
          companyMap.set(importCode, company.id);
          console.log(`Mapped existing company: ${company.name} (${company.code}) -> ${importCode}`);
          break;
        }
      }
    }
    
    // Insert any missing companies
    for (const company of companyData) {
      if (!companyMap.has(company.code)) {
        const [insertedCompany] = await db.insert(companies).values(company).returning();
        companyMap.set(company.code, insertedCompany.id);
        console.log(`Inserted new company: ${company.name} (${company.code})`);
      }
    }
    
    // Process subdivisions
    console.log('Processing subdivisions...');
    const subdivisionMap = new Map();
    
    for (const sub of subdivisionData) {
      // Check if subdivision exists
      const [existingSubdivision] = await db.select().from(subdivisions).where(eq(subdivisions.code, sub.code));
      
      if (existingSubdivision) {
        subdivisionMap.set(sub.name, existingSubdivision.id);
        console.log(`Using existing subdivision: ${sub.name} (${sub.code})`);
      } else {
        // Insert new subdivision
        const subdivisionInsert = {
          name: sub.name,
          code: sub.code,
          companyId: companyMap.get(sub.companyCode)!,
          town: sub.town
        };
        
        const [insertedSubdivision] = await db.insert(subdivisions).values(subdivisionInsert).returning();
        subdivisionMap.set(sub.name, insertedSubdivision.id);
        console.log(`Inserted new subdivision: ${sub.name} (${sub.code})`);
      }
    }
    
    // Insert contacts (only new ones)
    console.log('Importing contacts...');
    let contactCount = 0;
    
    for (const contact of contactData) {
      const contactInsertData = {
        name: `${contact.firstName} ${contact.lastName}`.trim(),
        title: 'Project Manager', // Default title
        firstName: contact.firstName || '',
        lastName: contact.lastName || '',
        email: contact.email || '',
        phoneNumber: contact.phone || '',
        companyId: companyMap.get(
          contact.company === 'DR Horton' ? 'DRH' :
          contact.company === 'Lennar' ? 'LEN' :
          contact.company === 'Providence RED' ? 'PRE' :
          contact.company === 'Trademark Homes' ? 'TRA' :
          contact.company === 'Drees' ? 'DRE' : 'OTH'
        )!
      };
      
      try {
        await db.insert(contacts).values(contactInsertData);
        contactCount++;
      } catch (error: any) {
        if (error.code === '23505') { 
          // Contact already exists, skip
          console.log(`Contact ${contactInsertData.name} already exists, skipping...`);
        } else {
          throw error;
        }
      }
    }
    
    console.log(`Successfully imported:
    - ${companyMap.size} companies
    - ${subdivisionMap.size} subdivisions  
    - ${contactCount} contacts`);
    
    return {
      companies: companyMap.size,
      subdivisions: subdivisionMap.size,
      contacts: contactCount
    };
    
  } catch (error) {
    console.error('Error importing data:', error);
    throw error;
  }
}

// Remove the main execution for now since this will be called from the API