import { db } from '../server/db';
import { companies, subdivisions, contacts } from '../shared/schema';
import { eq } from 'drizzle-orm';

export async function importContactsAndSubdivisions() {
  console.log('Starting contacts and subdivisions import...');
  
  try {
    // Get existing companies to map to
    const existingCompanies = await db.select().from(companies);
    const companyMap = new Map();
    
    // Map by both name and code patterns
    for (const company of existingCompanies) {
      if (company.name.includes('Lennar')) companyMap.set('LEN', company.id);
      if (company.name.includes('DR Horton')) companyMap.set('DRH', company.id);
      if (company.name.includes('Providence')) companyMap.set('PRE', company.id);
      if (company.name.includes('Trademark')) companyMap.set('TRA', company.id);
      if (company.name.includes('Drees')) companyMap.set('DRE', company.id);
    }
    
    console.log('Company mappings:', Object.fromEntries(companyMap));
    
    // Subdivision data from the Excel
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
      { name: 'Spring Ridge', code: 'SR', companyCode: 'LEN', town: 'Winfield' },
      { name: 'Ashworth', code: 'AW', companyCode: 'LEN', town: 'Winfield' },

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

    // Contact data from Excel  
    const contactData = [
      // DR Horton contacts
      { firstName: 'Richard', lastName: 'Bisch', email: 'RBisch@drhorton.com', phone: '(219) 805-9592', company: 'DRH' },
      { firstName: 'Jackie', lastName: 'PO', email: 'Jackie.PO@drhorton.com', phone: '(219) 805-3568', company: 'DRH' },
      { firstName: 'Mark', lastName: 'Peters', email: 'MPeters@drhorton.com', phone: '(219) 805-3565', company: 'DRH' },
      
      // Lennar contacts
      { firstName: 'Roy', lastName: 'Monahan', email: '', phone: '(509) 979-8774', company: 'LEN' },
      { firstName: 'Devon', lastName: 'Smith', email: '', phone: '(219) 256-1306', company: 'LEN' },
      { firstName: 'Shawn', lastName: 'Mayfield', email: 'Shawn.Mayfield@lennar.com', phone: '(509) 979-8780', company: 'LEN' },
      { firstName: 'Steven', lastName: 'Mayfield', email: 'Steven.Mayfield@lennar.com', phone: '', company: 'LEN' },
      { firstName: 'Michael', lastName: 'Boyack', email: 'MBoyack@lennar.com', phone: '(219) 510-2463', company: 'LEN' },
      { firstName: 'Brendan', lastName: 'Mayfield', email: 'Brendan@lennar.com', phone: '(509) 849-1613', company: 'LEN' },
      { firstName: 'Mike', lastName: 'McDonald', email: 'MMcdonald@lennar.com', phone: '(219) 263-5822', company: 'LEN' },
      { firstName: 'LJ', lastName: 'Pope', email: 'LPope@lennar.com', phone: '(219) 669-2662', company: 'LEN' },
      { firstName: 'Steve', lastName: 'Mathes', email: 'SMathes@lennar.com', phone: '(219) 315-3800', company: 'LEN' },
      
      // Providence RED contacts
      { firstName: 'Thomas', lastName: 'Joreck', email: '', phone: '', company: 'PRE' },
      { firstName: 'Tom', lastName: 'Rerig', email: '', phone: '', company: 'PRE' },
      { firstName: 'Brian', lastName: 'Reese', email: '', phone: '', company: 'PRE' },
      
      // Additional contacts from the spreadsheet
      { firstName: 'Freeman', lastName: '', email: 'jlfreeman@abc-construction.com', phone: '', company: 'LEN' },
      { firstName: 'Crowl', lastName: '', email: 'crowl@crownpt.com', phone: '', company: 'LEN' },
      { firstName: 'Simpson', lastName: '', email: 'simpson@crownpt.com', phone: '', company: 'LEN' }
    ];

    // Import subdivisions
    console.log('Importing subdivisions...');
    let subdivisionCount = 0;
    
    for (const sub of subdivisionData) {
      const companyId = companyMap.get(sub.companyCode);
      if (!companyId) {
        console.log(`Skipping subdivision ${sub.name} - company ${sub.companyCode} not found`);
        continue;
      }
      
      // Check if subdivision already exists
      const [existing] = await db.select().from(subdivisions).where(eq(subdivisions.code, sub.code));
      
      if (!existing) {
        await db.insert(subdivisions).values({
          name: sub.name,
          code: sub.code,
          companyId: companyId,
          town: sub.town
        });
        subdivisionCount++;
        console.log(`Inserted subdivision: ${sub.name} (${sub.code})`);
      } else {
        console.log(`Subdivision ${sub.name} already exists`);
      }
    }

    // Import contacts
    console.log('Importing contacts...');
    let contactCount = 0;
    
    for (const contact of contactData) {
      const companyId = companyMap.get(contact.company);
      if (!companyId) {
        console.log(`Skipping contact ${contact.firstName} ${contact.lastName} - company ${contact.company} not found`);
        continue;
      }
      
      const contactName = `${contact.firstName} ${contact.lastName}`.trim();
      
      // Check if contact already exists by email or name
      const existingByEmail = contact.email ? 
        await db.select().from(contacts).where(eq(contacts.email, contact.email)) : [];
      const existingByName = await db.select().from(contacts).where(eq(contacts.name, contactName));
      
      if (existingByEmail.length === 0 && existingByName.length === 0) {
        await db.insert(contacts).values({
          name: contactName,
          title: 'Project Manager',
          firstName: contact.firstName,
          lastName: contact.lastName,
          email: contact.email || '',
          phoneNumber: contact.phone || '',
          companyId: companyId
        });
        contactCount++;
        console.log(`Inserted contact: ${contactName}`);
      } else {
        console.log(`Contact ${contactName} already exists`);
      }
    }

    console.log(`Import completed:
    - ${subdivisionCount} new subdivisions
    - ${contactCount} new contacts`);
    
    return {
      subdivisions: subdivisionCount,
      contacts: contactCount
    };
    
  } catch (error) {
    console.error('Error importing data:', error);
    throw error;
  }
}