import { 
  type User, 
  type InsertUser,
  type SyncMapping,
  type InsertSyncMapping,
  type SyncActivity,
  type InsertSyncActivity,
  type ApiConfiguration,
  type InsertApiConfiguration,
  type SyncStats,
  type InsertSyncStats,
  type Company,
  type InsertCompany,
  type Subdivision,
  type InsertSubdivision,
  type Contact,
  type InsertContact,
  type ContactSubdivisionAssignment,
  type InsertContactSubdivisionAssignment,
  type JobTypeCategory,
  type InsertJobTypeCategory,
  type JobType,
  type InsertJobType,
  type ProductType,
  type InsertProductType,
  type SubdivisionProductRange,
  type InsertSubdivisionProductRange,
  type ChangeLog,
  type InsertChangeLog,
  users,
  syncMappings,
  syncActivities,
  apiConfigurations,
  syncStats,
  companies,
  subdivisions,
  contacts,
  contactSubdivisionAssignments,
  jobTypeCategories,
  jobTypes,
  productTypes,
  subdivisionProductRanges,
  changeLog
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, or, sql } from "drizzle-orm";
import { randomUUID } from "crypto";

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  // Sync Mappings
  getSyncMappings(): Promise<SyncMapping[]>;
  getSyncMapping(id: string): Promise<SyncMapping | undefined>;
  createSyncMapping(mapping: InsertSyncMapping): Promise<SyncMapping>;
  updateSyncMapping(id: string, mapping: Partial<SyncMapping>): Promise<SyncMapping | undefined>;
  deleteSyncMapping(id: string): Promise<boolean>;

  // Sync Activities
  getSyncActivities(limit?: number): Promise<SyncActivity[]>;
  getSyncActivity(id: string): Promise<SyncActivity | undefined>;
  createSyncActivity(activity: InsertSyncActivity): Promise<SyncActivity>;
  getSyncActivitiesByMappingId(mappingId: string): Promise<SyncActivity[]>;

  // API Configurations
  getApiConfigurations(): Promise<ApiConfiguration[]>;
  getApiConfiguration(id: string): Promise<ApiConfiguration | undefined>;
  getApiConfigurationByProvider(provider: string): Promise<ApiConfiguration | undefined>;
  createApiConfiguration(config: InsertApiConfiguration): Promise<ApiConfiguration>;
  updateApiConfiguration(id: string, config: Partial<ApiConfiguration>): Promise<ApiConfiguration | undefined>;

  // Sync Stats
  getSyncStats(date?: string): Promise<SyncStats | undefined>;
  createOrUpdateSyncStats(stats: InsertSyncStats): Promise<SyncStats>;
  getSyncStatsRange(startDate: string, endDate: string): Promise<SyncStats[]>;

  // Companies
  getCompanies(): Promise<Company[]>;
  getCompany(id: string): Promise<Company | undefined>;
  createCompany(company: InsertCompany): Promise<Company>;
  updateCompany(id: string, company: Partial<InsertCompany>): Promise<Company | undefined>;
  deleteCompany(id: string): Promise<boolean>;

  // Subdivisions
  getSubdivisions(): Promise<Subdivision[]>;
  getSubdivision(id: string): Promise<Subdivision | undefined>;
  getSubdivisionsByCompany(companyId: string): Promise<Subdivision[]>;
  createSubdivision(subdivision: InsertSubdivision): Promise<Subdivision>;
  updateSubdivision(id: string, subdivision: Partial<InsertSubdivision>): Promise<Subdivision | undefined>;
  deleteSubdivision(id: string): Promise<boolean>;

  // Contacts
  getContacts(): Promise<Contact[]>;
  getContact(id: string): Promise<Contact | undefined>;
  getContactsByCompany(companyId: string): Promise<Contact[]>;
  createContact(contact: InsertContact): Promise<Contact>;
  updateContact(id: string, contact: Partial<InsertContact>): Promise<Contact | undefined>;
  deleteContact(id: string): Promise<boolean>;

  // Contact Subdivision Assignments
  getContactSubdivisionAssignments(): Promise<ContactSubdivisionAssignment[]>;
  getContactSubdivisionAssignment(id: string): Promise<ContactSubdivisionAssignment | undefined>;
  getAssignmentsByContact(contactId: string): Promise<ContactSubdivisionAssignment[]>;
  getAssignmentsBySubdivision(subdivisionId: string): Promise<ContactSubdivisionAssignment[]>;
  createContactSubdivisionAssignment(assignment: InsertContactSubdivisionAssignment): Promise<ContactSubdivisionAssignment>;
  updateContactSubdivisionAssignment(id: string, assignment: Partial<InsertContactSubdivisionAssignment>): Promise<ContactSubdivisionAssignment | undefined>;
  deleteContactSubdivisionAssignment(id: string): Promise<boolean>;

  // Job Type Categories
  getJobTypeCategories(): Promise<JobTypeCategory[]>;
  getJobTypeCategory(id: string): Promise<JobTypeCategory | undefined>;
  createJobTypeCategory(category: InsertJobTypeCategory): Promise<JobTypeCategory>;
  updateJobTypeCategory(id: string, category: Partial<InsertJobTypeCategory>): Promise<JobTypeCategory | undefined>;
  deleteJobTypeCategory(id: string): Promise<boolean>;

  // Job Types
  getJobTypes(): Promise<JobType[]>;
  getJobType(id: string): Promise<JobType | undefined>;
  createJobType(jobType: InsertJobType): Promise<JobType>;
  updateJobType(id: string, jobType: Partial<InsertJobType>): Promise<JobType | undefined>;
  deleteJobType(id: string): Promise<boolean>;

  // Product types
  getProductTypes(): Promise<ProductType[]>;
  createProductType(data: InsertProductType): Promise<ProductType>;
  updateProductType(id: string, data: Partial<InsertProductType>): Promise<ProductType | null>;
  deleteProductType(id: string): Promise<boolean>;

  // Subdivision product ranges
  getAllSubdivisionProductRanges(): Promise<SubdivisionProductRange[]>;
  getSubdivisionProductRanges(subdivisionId: string): Promise<SubdivisionProductRange[]>;
  createSubdivisionProductRange(data: InsertSubdivisionProductRange): Promise<SubdivisionProductRange>;
  updateSubdivisionProductRange(id: string, data: Partial<InsertSubdivisionProductRange>): Promise<SubdivisionProductRange | null>;
  deleteSubdivisionProductRange(id: string): Promise<boolean>;

  // Change Log
  getChangeLog(limit?: number): Promise<ChangeLog[]>;
  createChangeLog(changeLog: InsertChangeLog): Promise<ChangeLog>;

  // Order Number Parsing
  parseOrderNumber(orderNumber: string): Promise<{
    company: Company | null;
    subdivision: Subdivision | null;
    jobType: JobType | null;
    lotNumber: string | null;
  }>;
}

export class DatabaseStorage implements IStorage {
  private async trackChange(tableName: string, recordId: string, action: string, changes?: any) {
    try {
      await db.insert(changeLog).values({
        tableName,
        recordId,
        action,
        changes: changes || null,
      });
    } catch (error) {
      console.error('Failed to track change:', error);
    }
  }

  // Users
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    await this.trackChange('users', user.id, 'created');
    return user;
  }

  // Sync Mappings
  async getSyncMappings(): Promise<SyncMapping[]> {
    return await db.select().from(syncMappings);
  }

  async getSyncMapping(id: string): Promise<SyncMapping | undefined> {
    const [mapping] = await db.select().from(syncMappings).where(eq(syncMappings.id, id));
    return mapping || undefined;
  }

  async createSyncMapping(insertMapping: InsertSyncMapping): Promise<SyncMapping> {
    const [mapping] = await db.insert(syncMappings).values({
      ...insertMapping,
      updatedAt: new Date(),
    }).returning();
    await this.trackChange('sync_mappings', mapping.id, 'created');
    return mapping;
  }

  async updateSyncMapping(id: string, updateData: Partial<SyncMapping>): Promise<SyncMapping | undefined> {
    const existing = await this.getSyncMapping(id);
    if (!existing) return undefined;

    const [updated] = await db.update(syncMappings)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(syncMappings.id, id))
      .returning();
    
    await this.trackChange('sync_mappings', id, 'updated', updateData);
    return updated;
  }

  async deleteSyncMapping(id: string): Promise<boolean> {
    const result = await db.delete(syncMappings).where(eq(syncMappings.id, id));
    if (result.rowCount && result.rowCount > 0) {
      await this.trackChange('sync_mappings', id, 'deleted');
      return true;
    }
    return false;
  }

  // Sync Activities
  async getSyncActivities(limit: number = 50): Promise<SyncActivity[]> {
    return await db.select()
      .from(syncActivities)
      .orderBy(desc(syncActivities.createdAt))
      .limit(limit);
  }

  async getSyncActivity(id: string): Promise<SyncActivity | undefined> {
    const [activity] = await db.select().from(syncActivities).where(eq(syncActivities.id, id));
    return activity || undefined;
  }

  async createSyncActivity(insertActivity: InsertSyncActivity): Promise<SyncActivity> {
    const [activity] = await db.insert(syncActivities).values(insertActivity).returning();
    return activity;
  }

  async getSyncActivitiesByMappingId(mappingId: string): Promise<SyncActivity[]> {
    return await db.select()
      .from(syncActivities)
      .where(eq(syncActivities.mappingId, mappingId));
  }

  // API Configurations
  async getApiConfigurations(): Promise<ApiConfiguration[]> {
    return await db.select().from(apiConfigurations);
  }

  async getApiConfiguration(id: string): Promise<ApiConfiguration | undefined> {
    const [config] = await db.select().from(apiConfigurations).where(eq(apiConfigurations.id, id));
    return config || undefined;
  }

  async getApiConfigurationByProvider(provider: string): Promise<ApiConfiguration | undefined> {
    const [config] = await db.select()
      .from(apiConfigurations)
      .where(eq(apiConfigurations.provider, provider));
    return config || undefined;
  }

  async createApiConfiguration(insertConfig: InsertApiConfiguration): Promise<ApiConfiguration> {
    const [config] = await db.insert(apiConfigurations).values({
      ...insertConfig,
      updatedAt: new Date(),
      lastHealthCheck: new Date(),
    }).returning();
    await this.trackChange('api_configurations', config.id, 'created');
    return config;
  }

  async updateApiConfiguration(id: string, updateData: Partial<ApiConfiguration>): Promise<ApiConfiguration | undefined> {
    const existing = await this.getApiConfiguration(id);
    if (!existing) return undefined;

    const [updated] = await db.update(apiConfigurations)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(apiConfigurations.id, id))
      .returning();
    
    await this.trackChange('api_configurations', id, 'updated', updateData);
    return updated;
  }

  // Sync Stats
  async getSyncStats(date?: string): Promise<SyncStats | undefined> {
    const targetDate = date || new Date().toISOString().split('T')[0];
    const [stats] = await db.select().from(syncStats).where(eq(syncStats.date, targetDate));
    return stats || undefined;
  }

  async createOrUpdateSyncStats(insertStats: InsertSyncStats): Promise<SyncStats> {
    const existing = await this.getSyncStats(insertStats.date);
    
    if (existing) {
      const [updated] = await db.update(syncStats)
        .set(insertStats)
        .where(eq(syncStats.date, insertStats.date))
        .returning();
      return updated;
    } else {
      const [created] = await db.insert(syncStats).values(insertStats).returning();
      return created;
    }
  }

  async getSyncStatsRange(startDate: string, endDate: string): Promise<SyncStats[]> {
    return await db.select()
      .from(syncStats)
      .where(and(
        eq(syncStats.date, startDate),
        eq(syncStats.date, endDate)
      ));
  }

  // Companies
  async getCompanies(): Promise<Company[]> {
    return await db.select().from(companies);
  }

  async getCompany(id: string): Promise<Company | undefined> {
    const [company] = await db.select().from(companies).where(eq(companies.id, id));
    return company || undefined;
  }

  async createCompany(insertCompany: InsertCompany): Promise<Company> {
    const [company] = await db.insert(companies).values({
      ...insertCompany,
      updatedAt: new Date(),
    }).returning();
    await this.trackChange('companies', company.id, 'created');
    return company;
  }

  async updateCompany(id: string, updateData: Partial<InsertCompany>): Promise<Company | undefined> {
    const existing = await this.getCompany(id);
    if (!existing) return undefined;

    const [updated] = await db.update(companies)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(companies.id, id))
      .returning();
    
    await this.trackChange('companies', id, 'updated', updateData);
    return updated;
  }

  async deleteCompany(id: string): Promise<boolean> {
    const result = await db.delete(companies).where(eq(companies.id, id));
    if (result.rowCount && result.rowCount > 0) {
      await this.trackChange('companies', id, 'deleted');
      return true;
    }
    return false;
  }

  // Subdivisions
  async getSubdivisions(): Promise<Subdivision[]> {
    return await db.select().from(subdivisions);
  }

  async getSubdivision(id: string): Promise<Subdivision | undefined> {
    const [subdivision] = await db.select().from(subdivisions).where(eq(subdivisions.id, id));
    return subdivision || undefined;
  }

  async getSubdivisionsByCompany(companyId: string): Promise<Subdivision[]> {
    return await db.select().from(subdivisions).where(eq(subdivisions.companyId, companyId));
  }

  async createSubdivision(insertSubdivision: InsertSubdivision): Promise<Subdivision> {
    const [subdivision] = await db.insert(subdivisions).values({
      ...insertSubdivision,
      updatedAt: new Date(),
    }).returning();
    await this.trackChange('subdivisions', subdivision.id, 'created');
    return subdivision;
  }

  async updateSubdivision(id: string, updateData: Partial<InsertSubdivision>): Promise<Subdivision | undefined> {
    const existing = await this.getSubdivision(id);
    if (!existing) return undefined;

    console.log(`Updating subdivision: ${id} with data:`, updateData);
    
    // Convert empty strings to null for foreign key fields to prevent constraint violations
    const cleanedData = {
      ...updateData,
      currentCm1Id: updateData.currentCm1Id === "" ? null : updateData.currentCm1Id,
      currentCm2Id: updateData.currentCm2Id === "" ? null : updateData.currentCm2Id,
      currentCm3Id: updateData.currentCm3Id === "" ? null : updateData.currentCm3Id,
      prewalkTechnicianId: updateData.prewalkTechnicianId === "" ? null : updateData.prewalkTechnicianId,
      concreteContactId: updateData.concreteContactId === "" ? null : updateData.concreteContactId,
      framingContactId: updateData.framingContactId === "" ? null : updateData.framingContactId,
      drywallContactId: updateData.drywallContactId === "" ? null : updateData.drywallContactId,
      plumbingContactId: updateData.plumbingContactId === "" ? null : updateData.plumbingContactId,
      hvacContactId: updateData.hvacContactId === "" ? null : updateData.hvacContactId,
      trimCarpenterContactId: updateData.trimCarpenterContactId === "" ? null : updateData.trimCarpenterContactId,
      companyId: updateData.companyId === "" ? null : updateData.companyId,
      updatedAt: new Date()
    };
    
    console.log(`Cleaned data (empty strings converted to null):`, cleanedData);

    const [updated] = await db.update(subdivisions)
      .set(cleanedData)
      .where(eq(subdivisions.id, id))
      .returning();
    
    await this.trackChange('subdivisions', id, 'updated', updateData);
    return updated;
  }

  async deleteSubdivision(id: string): Promise<boolean> {
    const result = await db.delete(subdivisions).where(eq(subdivisions.id, id));
    if (result.rowCount && result.rowCount > 0) {
      await this.trackChange('subdivisions', id, 'deleted');
      return true;
    }
    return false;
  }

  // Contacts
  async getContacts(): Promise<Contact[]> {
    return await db.select().from(contacts);
  }

  async getContact(id: string): Promise<Contact | undefined> {
    const [contact] = await db.select().from(contacts).where(eq(contacts.id, id));
    return contact || undefined;
  }

  async getContactsByCompany(companyId: string): Promise<Contact[]> {
    return await db.select().from(contacts).where(eq(contacts.companyId, companyId));
  }

  async createContact(insertContact: InsertContact): Promise<Contact> {
    const [contact] = await db.insert(contacts).values({
      ...insertContact,
      updatedAt: new Date(),
    }).returning();
    await this.trackChange('contacts', contact.id, 'created');
    return contact;
  }

  async updateContact(id: string, updateData: Partial<InsertContact>): Promise<Contact | undefined> {
    const existing = await this.getContact(id);
    if (!existing) return undefined;

    console.log(`Updating contact: ${id} with data:`, updateData);
    
    // Convert empty strings to null for foreign key fields to prevent constraint violations
    const cleanedData = {
      ...updateData,
      companyId: updateData.companyId === "" ? null : updateData.companyId,
      updatedAt: new Date()
    };
    
    console.log(`Cleaned contact data (empty strings converted to null):`, cleanedData);

    const [updated] = await db.update(contacts)
      .set(cleanedData)
      .where(eq(contacts.id, id))
      .returning();
    
    await this.trackChange('contacts', id, 'updated', updateData);
    return updated;
  }

  async deleteContact(id: string): Promise<boolean> {
    console.log(`Starting deletion process for contact: ${id}`);
    
    // Use a simpler approach - update all subdivisions to clear any references to this contact
    try {
      // Find all subdivisions that reference this contact
      const referencingSubdivisions = await db.select({ id: subdivisions.id })
        .from(subdivisions)
        .where(or(
          eq(subdivisions.currentCm1Id, id),
          eq(subdivisions.currentCm2Id, id),
          eq(subdivisions.currentCm3Id, id),
          eq(subdivisions.prewalkTechnicianId, id),
          eq(subdivisions.concreteContactId, id),
          eq(subdivisions.framingContactId, id),
          eq(subdivisions.drywallContactId, id),
          eq(subdivisions.plumbingContactId, id),
          eq(subdivisions.hvacContactId, id),
          eq(subdivisions.trimCarpenterContactId, id)
        ));
      
      console.log(`Found ${referencingSubdivisions.length} subdivisions referencing contact ${id}`);
      
      if (referencingSubdivisions.length > 0) {
        // Update each field separately to avoid issues
        await db.update(subdivisions)
          .set({ currentCm1Id: null })
          .where(eq(subdivisions.currentCm1Id, id));
        
        await db.update(subdivisions)
          .set({ currentCm2Id: null })
          .where(eq(subdivisions.currentCm2Id, id));
        
        await db.update(subdivisions)
          .set({ currentCm3Id: null })
          .where(eq(subdivisions.currentCm3Id, id));
        
        await db.update(subdivisions)
          .set({ prewalkTechnicianId: null })
          .where(eq(subdivisions.prewalkTechnicianId, id));
        
        await db.update(subdivisions)
          .set({ concreteContactId: null })
          .where(eq(subdivisions.concreteContactId, id));
        
        await db.update(subdivisions)
          .set({ framingContactId: null })
          .where(eq(subdivisions.framingContactId, id));
        
        await db.update(subdivisions)
          .set({ drywallContactId: null })
          .where(eq(subdivisions.drywallContactId, id));
        
        await db.update(subdivisions)
          .set({ plumbingContactId: null })
          .where(eq(subdivisions.plumbingContactId, id));
        
        await db.update(subdivisions)
          .set({ hvacContactId: null })
          .where(eq(subdivisions.hvacContactId, id));
        
        await db.update(subdivisions)
          .set({ trimCarpenterContactId: null })
          .where(eq(subdivisions.trimCarpenterContactId, id));
      }
      
      console.log(`Updated subdivisions to remove references to contact ${id}`);

      // Update subdivision product ranges
      await db.update(subdivisionProductRanges)
        .set({ constructionManagerId: null })
        .where(eq(subdivisionProductRanges.constructionManagerId, id));
      console.log(`Updated subdivision product ranges to remove references to contact ${id}`);

      // Delete contact assignments
      await db.delete(contactSubdivisionAssignments)
        .where(eq(contactSubdivisionAssignments.contactId, id));
      console.log(`Deleted contact assignments for contact ${id}`);

      // Now delete the contact
      const result = await db.delete(contacts).where(eq(contacts.id, id));
      if (result.rowCount && result.rowCount > 0) {
        await this.trackChange('contacts', id, 'deleted');
        console.log(`Successfully deleted contact ${id} and cleaned up all references`);
        return true;
      }
      console.log(`Contact ${id} not found for deletion`);
      return false;
    } catch (error) {
      console.error(`Error deleting contact ${id}:`, error);
      throw error;
    }
  }

  // Contact Subdivision Assignments
  async getContactSubdivisionAssignments(): Promise<ContactSubdivisionAssignment[]> {
    return await db.select().from(contactSubdivisionAssignments);
  }

  async getContactSubdivisionAssignment(id: string): Promise<ContactSubdivisionAssignment | undefined> {
    const [assignment] = await db.select()
      .from(contactSubdivisionAssignments)
      .where(eq(contactSubdivisionAssignments.id, id));
    return assignment || undefined;
  }

  async getAssignmentsByContact(contactId: string): Promise<ContactSubdivisionAssignment[]> {
    return await db.select()
      .from(contactSubdivisionAssignments)
      .where(eq(contactSubdivisionAssignments.contactId, contactId));
  }

  async getAssignmentsBySubdivision(subdivisionId: string): Promise<ContactSubdivisionAssignment[]> {
    return await db.select()
      .from(contactSubdivisionAssignments)
      .where(eq(contactSubdivisionAssignments.subdivisionId, subdivisionId));
  }

  async createContactSubdivisionAssignment(insertAssignment: InsertContactSubdivisionAssignment): Promise<ContactSubdivisionAssignment> {
    const [assignment] = await db.insert(contactSubdivisionAssignments).values({
      ...insertAssignment,
      updatedAt: new Date(),
    }).returning();
    await this.trackChange('contact_subdivision_assignments', assignment.id, 'created');
    return assignment;
  }

  async updateContactSubdivisionAssignment(
    id: string, 
    updateData: Partial<InsertContactSubdivisionAssignment>
  ): Promise<ContactSubdivisionAssignment | undefined> {
    const existing = await this.getContactSubdivisionAssignment(id);
    if (!existing) return undefined;

    const [updated] = await db.update(contactSubdivisionAssignments)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(contactSubdivisionAssignments.id, id))
      .returning();
    
    await this.trackChange('contact_subdivision_assignments', id, 'updated', updateData);
    return updated;
  }

  async deleteContactSubdivisionAssignment(id: string): Promise<boolean> {
    const result = await db.delete(contactSubdivisionAssignments)
      .where(eq(contactSubdivisionAssignments.id, id));
    if (result.rowCount && result.rowCount > 0) {
      await this.trackChange('contact_subdivision_assignments', id, 'deleted');
      return true;
    }
    return false;
  }

  // Job Type Categories
  async getJobTypeCategories(): Promise<JobTypeCategory[]> {
    return await db.select().from(jobTypeCategories);
  }

  async getJobTypeCategory(id: string): Promise<JobTypeCategory | undefined> {
    const [category] = await db.select().from(jobTypeCategories).where(eq(jobTypeCategories.id, id));
    return category || undefined;
  }

  async createJobTypeCategory(insertCategory: InsertJobTypeCategory): Promise<JobTypeCategory> {
    const [category] = await db.insert(jobTypeCategories).values({
      ...insertCategory,
      updatedAt: new Date(),
    }).returning();
    await this.trackChange('job_type_categories', category.id, 'created');
    return category;
  }

  async updateJobTypeCategory(id: string, updateData: Partial<InsertJobTypeCategory>): Promise<JobTypeCategory | undefined> {
    const existing = await this.getJobTypeCategory(id);
    if (!existing) return undefined;

    const [updated] = await db.update(jobTypeCategories)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(jobTypeCategories.id, id))
      .returning();
    
    await this.trackChange('job_type_categories', id, 'updated', updateData);
    return updated;
  }

  async deleteJobTypeCategory(id: string): Promise<boolean> {
    const result = await db.delete(jobTypeCategories).where(eq(jobTypeCategories.id, id));
    if (result.rowCount && result.rowCount > 0) {
      await this.trackChange('job_type_categories', id, 'deleted');
      return true;
    }
    return false;
  }

  // Job Types
  async getJobTypes(): Promise<JobType[]> {
    return await db.select().from(jobTypes);
  }

  async getJobType(id: string): Promise<JobType | undefined> {
    const [jobType] = await db.select().from(jobTypes).where(eq(jobTypes.id, id));
    return jobType || undefined;
  }

  async createJobType(insertJobType: InsertJobType): Promise<JobType> {
    const [jobType] = await db.insert(jobTypes).values({
      ...insertJobType,
      updatedAt: new Date(),
    }).returning();
    await this.trackChange('job_types', jobType.id, 'created');
    return jobType;
  }

  async updateJobType(id: string, updateData: Partial<InsertJobType>): Promise<JobType | undefined> {
    const existing = await this.getJobType(id);
    if (!existing) return undefined;

    const [updated] = await db.update(jobTypes)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(jobTypes.id, id))
      .returning();
    
    await this.trackChange('job_types', id, 'updated', updateData);
    return updated;
  }

  async deleteJobType(id: string): Promise<boolean> {
    const result = await db.delete(jobTypes).where(eq(jobTypes.id, id));
    if (result.rowCount && result.rowCount > 0) {
      await this.trackChange('job_types', id, 'deleted');
      return true;
    }
    return false;
  }

  // Product types
  async getProductTypes(): Promise<ProductType[]> {
    return await db.select().from(productTypes);
  }

  async createProductType(data: InsertProductType): Promise<ProductType> {
    const [productType] = await db.insert(productTypes).values({
      ...data,
      id: randomUUID(),
    }).returning();
    return productType;
  }

  async updateProductType(id: string, data: Partial<InsertProductType>): Promise<ProductType | null> {
    const [productType] = await db
      .update(productTypes)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(productTypes.id, id))
      .returning();
    return productType || null;
  }

  async deleteProductType(id: string): Promise<boolean> {
    const result = await db.delete(productTypes).where(eq(productTypes.id, id));
    return (result.rowCount || 0) > 0;
  }

  // Subdivision product ranges
  async getAllSubdivisionProductRanges(): Promise<SubdivisionProductRange[]> {
    return await db.select().from(subdivisionProductRanges);
  }

  async getSubdivisionProductRanges(subdivisionId: string): Promise<SubdivisionProductRange[]> {
    return await db
      .select()
      .from(subdivisionProductRanges)
      .where(eq(subdivisionProductRanges.subdivisionId, subdivisionId));
  }

  async createSubdivisionProductRange(data: InsertSubdivisionProductRange): Promise<SubdivisionProductRange> {
    const [range] = await db.insert(subdivisionProductRanges).values({
      ...data,
      id: randomUUID(),
    }).returning();
    return range;
  }

  async updateSubdivisionProductRange(id: string, data: Partial<InsertSubdivisionProductRange>): Promise<SubdivisionProductRange | null> {
    const [range] = await db
      .update(subdivisionProductRanges)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(subdivisionProductRanges.id, id))
      .returning();
    return range || null;
  }

  async deleteSubdivisionProductRange(id: string): Promise<boolean> {
    const result = await db.delete(subdivisionProductRanges).where(eq(subdivisionProductRanges.id, id));
    return (result.rowCount || 0) > 0;
  }

  async deleteSubdivisionProductRangesBySubdivisionId(subdivisionId: string): Promise<boolean> {
    const result = await db.delete(subdivisionProductRanges)
      .where(eq(subdivisionProductRanges.subdivisionId, subdivisionId));
    console.log(`Deleted ${result.rowCount || 0} product ranges for subdivision ${subdivisionId}`);
    return (result.rowCount || 0) > 0;
  }

  // Change Log
  async getChangeLog(limit: number = 100): Promise<ChangeLog[]> {
    return await db.select()
      .from(changeLog)
      .orderBy(desc(changeLog.createdAt))
      .limit(limit);
  }

  async createChangeLog(insertChangeLog: InsertChangeLog): Promise<ChangeLog> {
    const [log] = await db.insert(changeLog).values(insertChangeLog).returning();
    return log;
  }

  // Order Number Parsing
  async parseOrderNumber(orderNumber: string): Promise<{
    company: Company | null;
    subdivision: Subdivision | null;
    jobType: JobType | null;
    lotNumber: string | null;
  }> {
    // Format: P0123ABL (1 char builder + 4 digit lot + 2 char subdivision + 1 char job type)
    if (orderNumber.length < 8) {
      return { company: null, subdivision: null, jobType: null, lotNumber: null };
    }

    const builderCode = orderNumber[0];
    const lotNumber = orderNumber.substring(1, 5);
    const subdivisionCode = orderNumber.substring(5, 7);
    const jobTypeCode = orderNumber[7];

    // Find company by builder code
    const [company] = await db.select().from(companies).where(eq(companies.code, builderCode));
    
    // Find subdivision by code
    const [subdivision] = await db.select().from(subdivisions).where(eq(subdivisions.code, subdivisionCode));
    
    // Find job type by code
    const [jobType] = await db.select().from(jobTypes).where(eq(jobTypes.code, jobTypeCode));

    return {
      company: company || null,
      subdivision: subdivision || null,
      jobType: jobType || null,
      lotNumber,
    };
  }
}

export const storage = new DatabaseStorage();
