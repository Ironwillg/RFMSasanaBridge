import { storage } from '../storage';
import { RFMSApiService, type RFMSJob } from './rfmsApi';
import { AsanaApiService, type AsanaTask } from './asanaApi';
import { type SyncMapping, type InsertSyncActivity } from '@shared/schema';

export class SyncService {
  private rfmsApi: RFMSApiService | null = null;
  private asanaApi: AsanaApiService | null = null;

  async initialize(): Promise<void> {
    try {
      // Get API configurations
      const rfmsConfig = await storage.getApiConfigurationByProvider('rfms');
      const asanaConfig = await storage.getApiConfigurationByProvider('asana');

      if (rfmsConfig?.credentials && rfmsConfig.isActive) {
        const { apiKey } = rfmsConfig.credentials as { apiKey: string };
        this.rfmsApi = new RFMSApiService(apiKey, rfmsConfig.baseUrl);
      }

      if (asanaConfig?.credentials && asanaConfig.isActive) {
        const { accessToken } = asanaConfig.credentials as { accessToken: string };
        this.asanaApi = new AsanaApiService(accessToken);
      }
    } catch (error) {
      console.error('Failed to initialize sync service:', error);
      throw new Error('Failed to initialize API connections');
    }
  }

  async testConnections(): Promise<{ rfms: boolean; asana: boolean }> {
    const results = { rfms: false, asana: false };

    if (this.rfmsApi) {
      try {
        results.rfms = await this.rfmsApi.testConnection();
      } catch (error) {
        console.error('RFMS connection test failed:', error);
      }
    }

    if (this.asanaApi) {
      try {
        results.asana = await this.asanaApi.testConnection();
      } catch (error) {
        console.error('Asana connection test failed:', error);
      }
    }

    // Update health status in storage
    await this.updateHealthStatus(results);

    return results;
  }

  async runSync(): Promise<{ success: number; failed: number }> {
    if (!this.rfmsApi || !this.asanaApi) {
      await this.initialize();
      if (!this.rfmsApi || !this.asanaApi) {
        throw new Error('API services not properly initialized');
      }
    }

    const mappings = await storage.getSyncMappings();
    const activeMappings = mappings.filter(mapping => mapping.isActive);

    let successCount = 0;
    let failedCount = 0;

    for (const mapping of activeMappings) {
      try {
        await this.syncMapping(mapping);
        successCount++;
      } catch (error) {
        console.error(`Failed to sync mapping ${mapping.id}:`, error);
        failedCount++;
      }
    }

    // Update daily stats
    await this.updateDailyStats(successCount, failedCount);

    return { success: successCount, failed: failedCount };
  }

  private async syncMapping(mapping: SyncMapping): Promise<void> {
    if (!this.rfmsApi || !this.asanaApi) {
      throw new Error('API services not initialized');
    }

    try {
      // Get RFMS jobs for this mapping
      const rfmsJobs = await this.rfmsApi.getJobsByType(mapping.rfmsJobType);

      for (const job of rfmsJobs) {
        await this.syncJob(job, mapping);
      }
    } catch (error) {
      console.error(`Failed to sync mapping ${mapping.name}:`, error);
      throw error;
    }
  }

  private async syncJob(job: RFMSJob, mapping: SyncMapping): Promise<void> {
    if (!this.asanaApi) {
      throw new Error('Asana API not initialized');
    }

    try {
      // Check if task already exists
      const existingActivity = await this.findExistingActivity(job.id, mapping.id);
      
      if (existingActivity?.asanaTaskId) {
        // Update existing task
        await this.updateExistingTask(job, mapping, existingActivity.asanaTaskId);
      } else {
        // Create new task
        await this.createNewTask(job, mapping);
      }
    } catch (error) {
      // Log failed activity
      await storage.createSyncActivity({
        rfmsJobId: job.id,
        mappingId: mapping.id,
        action: 'failed',
        status: 'failed',
        errorMessage: error instanceof Error ? error.message : 'Unknown error',
        rfmsJobData: job,
      });
      throw error;
    }
  }

  private async createNewTask(job: RFMSJob, mapping: SyncMapping): Promise<void> {
    if (!this.asanaApi) return;

    try {
      const dueDate = this.calculateDueDate(job.scheduledDate, mapping.dueDateOffset || 0);
      
      const task = await this.asanaApi.createTask(mapping.asanaProjectId, {
        name: `${job.description} - ${job.customerName}`,
        notes: `RFMS Job ID: ${job.id}\nCustomer: ${job.customerName}\nLocation: ${job.location || 'N/A'}\nScheduled Date: ${job.scheduledDate}`,
        due_on: dueDate,
      });

      // Log successful activity
      await storage.createSyncActivity({
        rfmsJobId: job.id,
        asanaTaskId: task.gid,
        mappingId: mapping.id,
        action: 'created',
        status: 'success',
        rfmsJobData: job,
        asanaTaskData: task,
      });
    } catch (error) {
      console.error('Failed to create new task:', error);
      throw error;
    }
  }

  private async updateExistingTask(job: RFMSJob, mapping: SyncMapping, taskId: string): Promise<void> {
    if (!this.asanaApi) return;

    try {
      const dueDate = this.calculateDueDate(job.scheduledDate, mapping.dueDateOffset || 0);
      
      const task = await this.asanaApi.updateTask(taskId, {
        name: `${job.description} - ${job.customerName}`,
        due_on: dueDate,
        completed: job.status === 'completed',
      });

      // Log successful activity
      await storage.createSyncActivity({
        rfmsJobId: job.id,
        asanaTaskId: taskId,
        mappingId: mapping.id,
        action: 'updated',
        status: 'success',
        rfmsJobData: job,
        asanaTaskData: task,
      });
    } catch (error) {
      console.error('Failed to update existing task:', error);
      throw error;
    }
  }

  private async findExistingActivity(rfmsJobId: string, mappingId: string): Promise<any> {
    const activities = await storage.getSyncActivitiesByMappingId(mappingId);
    return activities.find(activity => 
      activity.rfmsJobId === rfmsJobId && 
      activity.asanaTaskId && 
      activity.status === 'success'
    );
  }

  private calculateDueDate(scheduledDate: string, offsetDays: number): string {
    const date = new Date(scheduledDate);
    date.setDate(date.getDate() + offsetDays);
    return date.toISOString().split('T')[0];
  }

  private async updateHealthStatus(results: { rfms: boolean; asana: boolean }): Promise<void> {
    try {
      const rfmsConfig = await storage.getApiConfigurationByProvider('rfms');
      const asanaConfig = await storage.getApiConfigurationByProvider('asana');

      if (rfmsConfig) {
        await storage.updateApiConfiguration(rfmsConfig.id, {
          healthStatus: results.rfms ? 'connected' : 'disconnected',
          lastHealthCheck: new Date(),
        });
      }

      if (asanaConfig) {
        await storage.updateApiConfiguration(asanaConfig.id, {
          healthStatus: results.asana ? 'connected' : 'disconnected',
          lastHealthCheck: new Date(),
        });
      }
    } catch (error) {
      console.error('Failed to update health status:', error);
    }
  }

  private async updateDailyStats(successCount: number, failedCount: number): Promise<void> {
    try {
      const today = new Date().toISOString().split('T')[0];
      const existingStats = await storage.getSyncStats(today);

      await storage.createOrUpdateSyncStats({
        date: today,
        activeSyncs: (existingStats?.activeSyncs || 0),
        successfulSyncs: (existingStats?.successfulSyncs || 0) + successCount,
        failedSyncs: (existingStats?.failedSyncs || 0) + failedCount,
        apiCalls: (existingStats?.apiCalls || 0) + (successCount + failedCount),
      });
    } catch (error) {
      console.error('Failed to update daily stats:', error);
    }
  }
}

export const syncService = new SyncService();
