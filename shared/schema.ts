import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, boolean, jsonb, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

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
