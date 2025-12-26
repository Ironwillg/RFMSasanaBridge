import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, boolean, jsonb, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations } from "drizzle-orm";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const syncMappings = pgTable("sync_mappings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  rfmsJobType: text("rfms_job_type").notNull(),
  asanaProjectId: text("asana_project_id").notNull(),
  asanaProjectName: text("asana_project_name").notNull(),
  isActive: boolean("is_active").default(true),
  dueDateOffset: integer("due_date_offset").default(0), // days to add to scheduled date
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const syncActivities = pgTable("sync_activities", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  rfmsJobId: text("rfms_job_id").notNull(),
  asanaTaskId: text("asana_task_id"),
  mappingId: varchar("mapping_id").references(() => syncMappings.id),
  action: text("action").notNull(), // 'created', 'updated', 'failed'
  status: text("status").notNull(), // 'success', 'failed', 'pending'
  errorMessage: text("error_message"),
  rfmsJobData: jsonb("rfms_job_data"),
  asanaTaskData: jsonb("asana_task_data"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const apiConfigurations = pgTable("api_configurations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  provider: text("provider").notNull(), // 'rfms' or 'asana'
  credentials: jsonb("credentials").notNull(),
  baseUrl: text("base_url"),
  isActive: boolean("is_active").default(true),
  lastHealthCheck: timestamp("last_health_check"),
  healthStatus: text("health_status").default('unknown'), // 'connected', 'disconnected', 'error'
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const syncStats = pgTable("sync_stats", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  date: text("date").notNull(), // YYYY-MM-DD format
  activeSyncs: integer("active_syncs").default(0),
  successfulSyncs: integer("successful_syncs").default(0),
  failedSyncs: integer("failed_syncs").default(0),
  apiCalls: integer("api_calls").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

// New tables for contact and subdivision management
export const companies = pgTable("companies", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull().unique(),
  code: text("code").notNull().unique(), // L = Lennar, D = DR Horton, P = Providence
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const subdivisions = pgTable("subdivisions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").references(() => companies.id),
  name: text("name").notNull(),
  code: text("code").notNull(), // AB, AS, GT, etc.
  town: text("town"),
  lotRanges: text("lot_ranges"), // Simple text field for lot ranges like "1-68, 69-105, 142-176"
  asanaProjectId: text("asana_project_id"),
  asanaProjectName: text("asana_project_name"),
  // Current Construction Managers and Prewalk Technician
  currentCm1Id: varchar("current_cm1_id").references(() => contacts.id),
  currentCm2Id: varchar("current_cm2_id").references(() => contacts.id),
  currentCm3Id: varchar("current_cm3_id").references(() => contacts.id),
  prewalkTechnicianId: varchar("prewalk_technician_id").references(() => contacts.id),
  // Trade contact assignments - expanded to include all trades
  concreteContactId: varchar("concrete_contact_id").references(() => contacts.id),
  framingContactId: varchar("framing_contact_id").references(() => contacts.id),
  drywallContactId: varchar("drywall_contact_id").references(() => contacts.id),
  plumbingContactId: varchar("plumbing_contact_id").references(() => contacts.id),
  hvacContactId: varchar("hvac_contact_id").references(() => contacts.id),
  trimCarpenterContactId: varchar("trim_carpenter_contact_id").references(() => contacts.id),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const contacts = pgTable("contacts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyId: varchar("company_id").references(() => companies.id),
  name: text("name").notNull(),
  title: text("title").notNull(), // CM, Field, CSR, Area CM, etc.
  phone: text("phone"),
  email: text("email"),
  isInternal: boolean("is_internal").default(false), // true = employee/subcontractor, false = external contact
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const contactSubdivisionAssignments = pgTable("contact_subdivision_assignments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  contactId: varchar("contact_id").references(() => contacts.id),
  subdivisionId: varchar("subdivision_id").references(() => subdivisions.id),
  role: text("role").notNull(), // "construction_manager", "field_tech", "area_manager"
  isPrimary: boolean("is_primary").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Job type categories - groups of job types that share walk configuration
// e.g., "hard_surface" (LVP, Tile, Wood, Sheet Vinyl), "carpet", "backsplash"
export const jobTypeCategories = pgTable("job_type_categories", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull().unique(), // Hard Surface, Carpet, Backsplash
  code: text("code").notNull().unique(), // hard_surface, carpet, backsplash
  description: text("description"),
  // Pre-walk configuration (shared by all job types in this category)
  requiresPrewalk: boolean("requires_prewalk").default(true),
  prewalkDaysInAdvance: integer("prewalk_days_in_advance").default(1),
  prewalkTaskTemplate: text("prewalk_task_template").default("Pre-walk {jobTypes} at {subdivision} - Lot {lotNumber}"),
  prewalkCombinedTaskTemplate: text("prewalk_combined_task_template").default("Pre-walk {jobTypes} at {subdivision} - Lot {lotNumber}"),
  prewalkDescription: text("prewalk_description"),
  prewalkEstimatedDuration: integer("prewalk_estimated_duration").default(30),
  // Subfloor pre-walk configuration
  requiresSubfloorPrewalk: boolean("requires_subfloor_prewalk").default(false),
  subfloorPrewalkDaysInAdvance: integer("subfloor_prewalk_days_in_advance").default(10),
  subfloorPrewalkTaskTemplate: text("subfloor_prewalk_task_template").default("Subfloor Pre-walk {jobTypes} at {subdivision} - Lot {lotNumber}"),
  subfloorPrewalkCombinedTaskTemplate: text("subfloor_prewalk_combined_task_template").default("Subfloor Pre-walk {jobTypes} at {subdivision} - Lot {lotNumber}"),
  subfloorPrewalkDescription: text("subfloor_prewalk_description"),
  subfloorPrewalkEstimatedDuration: integer("subfloor_prewalk_estimated_duration").default(30),
  // Post-walk configuration
  requiresPostwalk: boolean("requires_postwalk").default(false),
  postwalkDaysAfter: integer("postwalk_days_after").default(10),
  postwalkTaskTemplate: text("postwalk_task_template").default("Final Inspection {jobTypes} at {subdivision} - Lot {lotNumber}"),
  postwalkCombinedTaskTemplate: text("postwalk_combined_task_template").default("Final Inspection {jobTypes} at {subdivision} - Lot {lotNumber}"),
  postwalkDescription: text("postwalk_description"),
  postwalkEstimatedDuration: integer("postwalk_estimated_duration").default(20),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Job type codes for parsing order numbers - now references category for walk configuration
export const jobTypes = pgTable("job_types", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  code: text("code").notNull().unique(), // L, V, W, C, T, B
  name: text("name").notNull(), // LVP/Laminate, Sheet Vinyl, Wood, Carpet, Tile, Backsplash
  description: text("description"),
  categoryId: varchar("category_id").references(() => jobTypeCategories.id),
  // Legacy fields kept for backward compatibility - category settings take precedence
  defaultDueDateOffset: integer("default_due_date_offset").default(2),
  requiresPrewalk: boolean("requires_prewalk").default(true),
  prewalkDaysInAdvance: integer("prewalk_days_in_advance").default(7),
  prewalkTaskTemplate: text("prewalk_task_template").default("Pre-walk for {jobType} at {subdivision} - Lot {lotNumber}"),
  prewalkDescription: text("prewalk_description"),
  prewalkEstimatedDuration: integer("prewalk_estimated_duration").default(30),
  requiresSubfloorPrewalk: boolean("requires_subfloor_prewalk").default(false),
  subfloorPrewalkDaysInAdvance: integer("subfloor_prewalk_days_in_advance").default(10),
  subfloorPrewalkTaskTemplate: text("subfloor_prewalk_task_template").default("Subfloor Pre-walk for {jobType} at {subdivision} - Lot {lotNumber}"),
  subfloorPrewalkDescription: text("subfloor_prewalk_description"),
  subfloorPrewalkEstimatedDuration: integer("subfloor_prewalk_estimated_duration").default(30),
  requiresPostwalk: boolean("requires_postwalk").default(false),
  postwalkDaysAfter: integer("postwalk_days_after").default(1),
  postwalkTaskTemplate: text("postwalk_task_template").default("Post-walk inspection for {jobType} at {subdivision} - Lot {lotNumber}"),
  postwalkDescription: text("postwalk_description"),
  postwalkEstimatedDuration: integer("postwalk_estimated_duration").default(20),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Product types for different home types within subdivisions  
export const productTypes = pgTable("product_types", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(), // Horizon, Traditional, Andare, Townhomes, Landmark
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Lot ranges for product types within subdivisions
export const subdivisionProductRanges = pgTable("subdivision_product_ranges", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  subdivisionId: varchar("subdivision_id").references(() => subdivisions.id),
  productTypeId: varchar("product_type_id").references(() => productTypes.id),
  startLot: integer("start_lot").notNull(),
  endLot: integer("end_lot").notNull(),
  // CM assignments for this product type in this subdivision
  constructionManagerId: varchar("construction_manager_id").references(() => contacts.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Change tracking for all updates
export const changeLog = pgTable("change_log", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tableName: text("table_name").notNull(),
  recordId: text("record_id").notNull(),
  action: text("action").notNull(), // 'created', 'updated', 'deleted'
  changes: jsonb("changes"), // Store the actual changes made
  userId: text("user_id"), // For future user management
  createdAt: timestamp("created_at").defaultNow(),
});

// Sync task links - tracks relationship between RFMS jobs and Asana tasks
export const syncTaskLinks = pgTable("sync_task_links", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  rfmsJobId: integer("rfms_job_id").notNull(), // RFMS job ID
  rfmsDocumentNumber: text("rfms_document_number").notNull(), // Order number like L0352KRL
  asanaTaskId: text("asana_task_id").notNull(), // Asana task GID
  asanaProjectId: text("asana_project_id"), // Asana project GID
  taskType: text("task_type").notNull(), // 'prewalk', 'subfloor_prewalk', 'postwalk'
  jobTypeCode: text("job_type_code"), // L, C, T, etc.
  subdivisionId: varchar("subdivision_id").references(() => subdivisions.id),
  lotNumber: text("lot_number"),
  // Date tracking for change detection
  rfmsScheduledDate: text("rfms_scheduled_date"), // YYYYMMDD format
  asanaCurrentDueDate: text("asana_current_due_date"), // YYYY-MM-DD format
  lastSyncedAt: timestamp("last_synced_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// RFMS Jobs persistence table
export const rfmsJobs = pgTable("rfms_jobs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  jobId: integer("job_id").notNull().unique(), // RFMS job ID
  jobName: text("job_name"),
  customerName: text("customer_name"),
  documentNumber: text("document_number"),
  address: text("address"),
  address2: text("address2"),
  city: text("city"),
  state: text("state"),
  zip: text("zip"),
  phone1: text("phone1"),
  phone2: text("phone2"),
  salesperson: text("salesperson"),
  jobStatus: text("job_status"),
  jobType: text("job_type"),
  availableStatuses: jsonb("available_statuses"),
  crewName: text("crew_name"),
  secondaryCrewName: text("secondary_crew_name"),
  scheduledStart: text("scheduled_start"), // YYYYMMDD format from RFMS
  scheduledEnd: text("scheduled_end"), // YYYYMMDD format from RFMS  
  startTime: text("start_time"), // HH:MM:SS format
  endTime: text("end_time"), // HH:MM:SS format
  laborTotal: integer("labor_total").default(0),
  storeNumber: integer("store_number").default(0),
  skipSaturday: boolean("skip_saturday").default(false),
  skipSunday: boolean("skip_sunday").default(false),
  lastSyncedAt: timestamp("last_synced_at").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Relations
export const companiesRelations = relations(companies, ({ many }) => ({
  subdivisions: many(subdivisions),
  contacts: many(contacts),
}));

export const subdivisionsRelations = relations(subdivisions, ({ one, many }) => ({
  company: one(companies, {
    fields: [subdivisions.companyId],
    references: [companies.id],
  }),
  contactAssignments: many(contactSubdivisionAssignments),
  currentCm1: one(contacts, {
    fields: [subdivisions.currentCm1Id],
    references: [contacts.id],
    relationName: "currentCm1",
  }),
  currentCm2: one(contacts, {
    fields: [subdivisions.currentCm2Id],
    references: [contacts.id],
    relationName: "currentCm2",
  }),
  currentCm3: one(contacts, {
    fields: [subdivisions.currentCm3Id],
    references: [contacts.id],
    relationName: "currentCm3",
  }),
  prewalkTechnician: one(contacts, {
    fields: [subdivisions.prewalkTechnicianId],
    references: [contacts.id],
    relationName: "prewalkTechnician",
  }),
  productRanges: many(subdivisionProductRanges),
}));

export const contactsRelations = relations(contacts, ({ one, many }) => ({
  company: one(companies, {
    fields: [contacts.companyId],
    references: [companies.id],
  }),
  subdivisionAssignments: many(contactSubdivisionAssignments),
}));

export const contactSubdivisionAssignmentsRelations = relations(contactSubdivisionAssignments, ({ one }) => ({
  contact: one(contacts, {
    fields: [contactSubdivisionAssignments.contactId],
    references: [contacts.id],
  }),
  subdivision: one(subdivisions, {
    fields: [contactSubdivisionAssignments.subdivisionId],
    references: [subdivisions.id],
  }),
}));

export const productTypesRelations = relations(productTypes, ({ many }) => ({
  subdivisionRanges: many(subdivisionProductRanges),
}));

export const subdivisionProductRangesRelations = relations(subdivisionProductRanges, ({ one }) => ({
  subdivision: one(subdivisions, {
    fields: [subdivisionProductRanges.subdivisionId],
    references: [subdivisions.id],
  }),
  productType: one(productTypes, {
    fields: [subdivisionProductRanges.productTypeId],
    references: [productTypes.id],
  }),
  constructionManager: one(contacts, {
    fields: [subdivisionProductRanges.constructionManagerId],
    references: [contacts.id],
  }),
}));

// Insert schemas
export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export const insertSyncMappingSchema = createInsertSchema(syncMappings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertSyncActivitySchema = createInsertSchema(syncActivities).omit({
  id: true,
  createdAt: true,
});

export const insertApiConfigurationSchema = createInsertSchema(apiConfigurations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  lastHealthCheck: true,
});

export const insertSyncStatsSchema = createInsertSchema(syncStats).omit({
  id: true,
  createdAt: true,
});

export const insertCompanySchema = createInsertSchema(companies).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertSubdivisionSchema = createInsertSchema(subdivisions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertContactSchema = createInsertSchema(contacts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertContactSubdivisionAssignmentSchema = createInsertSchema(contactSubdivisionAssignments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertJobTypeCategorySchema = createInsertSchema(jobTypeCategories).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertJobTypeSchema = createInsertSchema(jobTypes).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertProductTypeSchema = createInsertSchema(productTypes).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertSubdivisionProductRangeSchema = createInsertSchema(subdivisionProductRanges).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertChangeLogSchema = createInsertSchema(changeLog).omit({
  id: true,
  createdAt: true,
});

export const insertRfmsJobSchema = createInsertSchema(rfmsJobs).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  lastSyncedAt: true,
});

export const insertSyncTaskLinkSchema = createInsertSchema(syncTaskLinks).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  lastSyncedAt: true,
});

// Types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;

export type SyncMapping = typeof syncMappings.$inferSelect;
export type InsertSyncMapping = z.infer<typeof insertSyncMappingSchema>;

export type SyncActivity = typeof syncActivities.$inferSelect;
export type InsertSyncActivity = z.infer<typeof insertSyncActivitySchema>;

export type ApiConfiguration = typeof apiConfigurations.$inferSelect;
export type InsertApiConfiguration = z.infer<typeof insertApiConfigurationSchema>;

export type SyncStats = typeof syncStats.$inferSelect;
export type InsertSyncStats = z.infer<typeof insertSyncStatsSchema>;

export type Company = typeof companies.$inferSelect;
export type InsertCompany = z.infer<typeof insertCompanySchema>;

export type Subdivision = typeof subdivisions.$inferSelect;
export type InsertSubdivision = z.infer<typeof insertSubdivisionSchema>;

export type Contact = typeof contacts.$inferSelect;
export type InsertContact = z.infer<typeof insertContactSchema>;

export type ContactSubdivisionAssignment = typeof contactSubdivisionAssignments.$inferSelect;
export type InsertContactSubdivisionAssignment = z.infer<typeof insertContactSubdivisionAssignmentSchema>;

export type JobTypeCategory = typeof jobTypeCategories.$inferSelect;
export type InsertJobTypeCategory = z.infer<typeof insertJobTypeCategorySchema>;

export type JobType = typeof jobTypes.$inferSelect;
export type InsertJobType = z.infer<typeof insertJobTypeSchema>;

export type ProductType = typeof productTypes.$inferSelect;
export type InsertProductType = z.infer<typeof insertProductTypeSchema>;

export type SubdivisionProductRange = typeof subdivisionProductRanges.$inferSelect;
export type InsertSubdivisionProductRange = z.infer<typeof insertSubdivisionProductRangeSchema>;

export type ChangeLog = typeof changeLog.$inferSelect;
export type InsertChangeLog = z.infer<typeof insertChangeLogSchema>;

export type RfmsJob = typeof rfmsJobs.$inferSelect;
export type InsertRfmsJob = z.infer<typeof insertRfmsJobSchema>;

export type SyncTaskLink = typeof syncTaskLinks.$inferSelect;
export type InsertSyncTaskLink = z.infer<typeof insertSyncTaskLinkSchema>;
