import XLSX from 'xlsx';
import { createReadStream } from 'fs';
import { db } from '../server/db';
import { companies, subdivisions, contacts } from '../shared/schema';
import { eq } from 'drizzle-orm';

interface ContactRow {
  Name?: string;
  Title?: string;
  Phone?: string;
  Email?: string;
  Company?: string;
  Active?: string | boolean;
}

interface SubdivisionRow {
  Subdivision?: string;
  'Sub Abbr'?: string;
  Town?: string;
  Company?: string;
  'Lot Ranges'?: string;
  CM1?: string;
  CM2?: string;
  CM3?: string;
  'Prewalk Technician'?: string;
  Concrete?: string;
  Framing?: string;
  Drywall?: string;
  Plumber?: string;
  HVAC?: string;
  'Trim Carpenter'?: string;
  Active?: string | boolean;
}

async function readExcelFile(filePath: string): Promise<any[]> {
  try {
    const workbook = XLSX.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(worksheet);
    console.log(`Read ${data.length} rows from ${filePath}`);
    return data;
  } catch (error) {
    console.error(`Error reading ${filePath}:`, error);
    return [];
  }
}

function parseBoolean(value: string | boolean | undefined): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const lower = value.toLowerCase().trim();
    return lower === 'true' || lower === 'yes' || lower === 'active' || lower === '1';
  }
  return true; // Default to active if unclear
}

function cleanString(value: string | undefined): string {
  if (!value) return '';
  return String(value).trim();
}

async function importCompanies() {
  console.log('Creating default companies...');
  
  const defaultCompanies = [
    { name: 'Richmond American Homes', code: 'RAH' },
    { name: 'Subcontractor', code: 'SUB' },
    { name: 'Trade Partner', code: 'TRADE' }
  ];
  
  for (const company of defaultCompanies) {
    try {
      const existing = await db.select().from(companies).where(eq(companies.name, company.name));
      if (existing.length === 0) {
        await db.insert(companies).values({
          name: company.name,
          code: company.code,
          isActive: true,
          updatedAt: new Date()
        });
        console.log(`Created company: ${company.name}`);
      } else {
        console.log(`Company already exists: ${company.name}`);
      }
    } catch (error) {
      console.error(`Error creating company ${company.name}:`, error);
    }
  }
}

async function importContacts() {
  console.log('Importing contacts...');
  
  const contactData = await readExcelFile('attached_assets/Contact Tables csv_1755552317963.xlsx');
  console.log('Contact data sample:', contactData.slice(0, 3));
  
  // Get default company for contacts without a specific company
  const [defaultCompany] = await db.select().from(companies).where(eq(companies.name, 'Richmond American Homes'));
  
  let imported = 0;
  let skipped = 0;
  
  for (const row of contactData as ContactRow[]) {
    if (!row.Name || cleanString(row.Name) === '') {
      skipped++;
      continue;
    }
    
    try {
      // Check if contact already exists
      const existingContact = await db.select().from(contacts).where(eq(contacts.name, cleanString(row.Name)));
      if (existingContact.length > 0) {
        console.log(`Contact already exists: ${row.Name}`);
        skipped++;
        continue;
      }
      
      // Find or create company
      let companyId = defaultCompany?.id || null;
      if (row.Company && cleanString(row.Company) !== '') {
        const companyName = cleanString(row.Company);
        let [company] = await db.select().from(companies).where(eq(companies.name, companyName));
        
        if (!company) {
          // Create new company
          [company] = await db.insert(companies).values({
            name: companyName,
            code: companyName.substring(0, 3).toUpperCase(),
            isActive: true,
            updatedAt: new Date()
          }).returning();
          console.log(`Created new company: ${companyName}`);
        }
        companyId = company.id;
      }
      
      await db.insert(contacts).values({
        name: cleanString(row.Name),
        title: cleanString(row.Title),
        phone: cleanString(row.Phone),
        email: cleanString(row.Email),
        companyId,
        isActive: parseBoolean(row.Active),
        updatedAt: new Date()
      });
      
      imported++;
      console.log(`Imported contact: ${row.Name}`);
    } catch (error) {
      console.error(`Error importing contact ${row.Name}:`, error);
      skipped++;
    }
  }
  
  console.log(`Contacts import complete: ${imported} imported, ${skipped} skipped`);
}

async function importSubdivisions() {
  console.log('Importing subdivisions...');
  
  const subdivisionData = await readExcelFile('attached_assets/Subdivison table csv_1755627603837.xlsx');
  console.log('Subdivision data sample:', subdivisionData.slice(0, 3));
  
  // Get all contacts for reference lookup
  const allContacts = await db.select().from(contacts);
  const contactMap = new Map(allContacts.map(c => [c.name.toLowerCase(), c.id]));
  
  // Get all companies for reference lookup
  const allCompanies = await db.select().from(companies);
  const companyMap = new Map(allCompanies.map(c => [c.name.toLowerCase(), c.id]));
  
  function findContactId(name: string | undefined): string | null {
    if (!name || cleanString(name) === '') return null;
    const cleanName = cleanString(name).toLowerCase();
    return contactMap.get(cleanName) || null;
  }
  
  function findCompanyId(name: string | undefined): string | null {
    if (!name || cleanString(name) === '') return null;
    const cleanName = cleanString(name).toLowerCase();
    return companyMap.get(cleanName) || null;
  }
  
  let imported = 0;
  let skipped = 0;
  
  for (const row of subdivisionData as SubdivisionRow[]) {
    if (!row.Subdivision || cleanString(row.Subdivision) === '') {
      skipped++;
      continue;
    }
    
    try {
      // Check if subdivision already exists
      const existingSubdivision = await db.select().from(subdivisions).where(eq(subdivisions.name, cleanString(row.Subdivision)));
      if (existingSubdivision.length > 0) {
        console.log(`Subdivision already exists: ${row.Subdivision}`);
        skipped++;
        continue;
      }
      
      await db.insert(subdivisions).values({
        name: cleanString(row.Subdivision),
        code: cleanString(row['Sub Abbr']),
        town: cleanString(row.Town),
        lotRanges: cleanString(row['Lot Ranges']),
        companyId: findCompanyId(row.Company),
        asanaProjectId: '',
        asanaProjectName: '',
        currentCm1Id: findContactId(row.CM1),
        currentCm2Id: findContactId(row.CM2),
        currentCm3Id: findContactId(row.CM3),
        prewalkTechnicianId: findContactId(row['Prewalk Technician']),
        concreteContactId: findContactId(row.Concrete),
        framingContactId: findContactId(row.Framing),
        drywallContactId: findContactId(row.Drywall),
        plumbingContactId: findContactId(row.Plumber),
        hvacContactId: findContactId(row.HVAC),
        trimCarpenterContactId: findContactId(row['Trim Carpenter']),
        isActive: parseBoolean(row.Active),
        updatedAt: new Date()
      });
      
      imported++;
      console.log(`Imported subdivision: ${row.Subdivision}`);
    } catch (error) {
      console.error(`Error importing subdivision ${row.Subdivision}:`, error);
      skipped++;
    }
  }
  
  console.log(`Subdivisions import complete: ${imported} imported, ${skipped} skipped`);
}

async function main() {
  try {
    console.log('Starting CSV data import...');
    
    await importCompanies();
    await importContacts();
    await importSubdivisions();
    
    console.log('CSV data import completed successfully!');
  } catch (error) {
    console.error('Import failed:', error);
    process.exit(1);
  }
}

// Run the import if this file is executed directly
main();