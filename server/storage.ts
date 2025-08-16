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
  type InsertSyncStats
} from "@shared/schema";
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
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private syncMappings: Map<string, SyncMapping>;
  private syncActivities: Map<string, SyncActivity>;
  private apiConfigurations: Map<string, ApiConfiguration>;
  private syncStats: Map<string, SyncStats>;

  constructor() {
    this.users = new Map();
    this.syncMappings = new Map();
    this.syncActivities = new Map();
    this.apiConfigurations = new Map();
    this.syncStats = new Map();
  }

  // Users
  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { ...insertUser, id };
    this.users.set(id, user);
    return user;
  }

  // Sync Mappings
  async getSyncMappings(): Promise<SyncMapping[]> {
    return Array.from(this.syncMappings.values());
  }

  async getSyncMapping(id: string): Promise<SyncMapping | undefined> {
    return this.syncMappings.get(id);
  }

  async createSyncMapping(insertMapping: InsertSyncMapping): Promise<SyncMapping> {
    const id = randomUUID();
    const now = new Date();
    const mapping: SyncMapping = { 
      ...insertMapping, 
      id, 
      createdAt: now, 
      updatedAt: now 
    };
    this.syncMappings.set(id, mapping);
    return mapping;
  }

  async updateSyncMapping(id: string, updateData: Partial<SyncMapping>): Promise<SyncMapping | undefined> {
    const existing = this.syncMappings.get(id);
    if (!existing) return undefined;

    const updated: SyncMapping = { 
      ...existing, 
      ...updateData, 
      updatedAt: new Date() 
    };
    this.syncMappings.set(id, updated);
    return updated;
  }

  async deleteSyncMapping(id: string): Promise<boolean> {
    return this.syncMappings.delete(id);
  }

  // Sync Activities
  async getSyncActivities(limit: number = 50): Promise<SyncActivity[]> {
    const activities = Array.from(this.syncActivities.values());
    return activities
      .sort((a, b) => new Date(b.createdAt!).getTime() - new Date(a.createdAt!).getTime())
      .slice(0, limit);
  }

  async getSyncActivity(id: string): Promise<SyncActivity | undefined> {
    return this.syncActivities.get(id);
  }

  async createSyncActivity(insertActivity: InsertSyncActivity): Promise<SyncActivity> {
    const id = randomUUID();
    const activity: SyncActivity = { 
      ...insertActivity, 
      id, 
      createdAt: new Date() 
    };
    this.syncActivities.set(id, activity);
    return activity;
  }

  async getSyncActivitiesByMappingId(mappingId: string): Promise<SyncActivity[]> {
    return Array.from(this.syncActivities.values()).filter(
      activity => activity.mappingId === mappingId
    );
  }

  // API Configurations
  async getApiConfigurations(): Promise<ApiConfiguration[]> {
    return Array.from(this.apiConfigurations.values());
  }

  async getApiConfiguration(id: string): Promise<ApiConfiguration | undefined> {
    return this.apiConfigurations.get(id);
  }

  async getApiConfigurationByProvider(provider: string): Promise<ApiConfiguration | undefined> {
    return Array.from(this.apiConfigurations.values()).find(
      config => config.provider === provider
    );
  }

  async createApiConfiguration(insertConfig: InsertApiConfiguration): Promise<ApiConfiguration> {
    const id = randomUUID();
    const now = new Date();
    const config: ApiConfiguration = { 
      ...insertConfig, 
      id, 
      createdAt: now, 
      updatedAt: now 
    };
    this.apiConfigurations.set(id, config);
    return config;
  }

  async updateApiConfiguration(id: string, updateData: Partial<ApiConfiguration>): Promise<ApiConfiguration | undefined> {
    const existing = this.apiConfigurations.get(id);
    if (!existing) return undefined;

    const updated: ApiConfiguration = { 
      ...existing, 
      ...updateData, 
      updatedAt: new Date() 
    };
    this.apiConfigurations.set(id, updated);
    return updated;
  }

  // Sync Stats
  async getSyncStats(date?: string): Promise<SyncStats | undefined> {
    const targetDate = date || new Date().toISOString().split('T')[0];
    return this.syncStats.get(targetDate);
  }

  async createOrUpdateSyncStats(insertStats: InsertSyncStats): Promise<SyncStats> {
    const existing = this.syncStats.get(insertStats.date);
    
    if (existing) {
      const updated: SyncStats = {
        ...existing,
        ...insertStats,
      };
      this.syncStats.set(insertStats.date, updated);
      return updated;
    } else {
      const id = randomUUID();
      const stats: SyncStats = { 
        ...insertStats, 
        id, 
        createdAt: new Date() 
      };
      this.syncStats.set(insertStats.date, stats);
      return stats;
    }
  }

  async getSyncStatsRange(startDate: string, endDate: string): Promise<SyncStats[]> {
    return Array.from(this.syncStats.values()).filter(
      stats => stats.date >= startDate && stats.date <= endDate
    );
  }
}

export const storage = new MemStorage();
