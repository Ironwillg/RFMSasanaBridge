import { db } from "../db";
import { subdivisions, jobTypes, contacts, companies } from "@shared/schema";
import { eq, and } from "drizzle-orm";
import { rfmsParser, type ParsedOrderNumber } from "./parsingService";

export interface SyncJobResult {
  success: boolean;
  jobId: string;
  orderNumber: string;
  subdivision?: string;
  jobType?: string;
  lotNumber?: string;
  asanaTaskId?: string;
  assignedTo?: string;
  error?: string;
}

export interface SyncSummary {
  totalJobs: number;
  successfulSyncs: number;
  failedSyncs: number;
  skippedJobs: number;
  results: SyncJobResult[];
  startTime: Date;
  endTime: Date;
  duration: number;
}

export class SyncService {
  constructor() {
    // Services will be initialized when needed
  }

  /**
   * Main sync method - pulls RFMS jobs and creates Asana pre-walk tasks
   */
  async syncPrewalkTasks(dateRange?: { startDate: Date; endDate: Date }): Promise<SyncSummary> {
    const startTime = new Date();
    console.log(`🔄 Starting RFMS-Asana sync at ${startTime.toISOString()}`);

    try {
      // Step 1: Mock RFMS jobs for testing
      const rfmsJobs = this.getMockRFMSJobs(dateRange);
      console.log(`📥 Retrieved ${rfmsJobs.length} jobs from RFMS`);

      const results: SyncJobResult[] = [];
      let successfulSyncs = 0;
      let failedSyncs = 0;
      let skippedJobs = 0;

      // Step 2: Process each job
      for (const job of rfmsJobs) {
        try {
          const result = await this.processJob(job);
          results.push(result);

          if (result.success) {
            successfulSyncs++;
            console.log(`✅ Successfully synced job ${job.orderNumber} → Task ${result.asanaTaskId}`);
          } else {
            failedSyncs++;
            console.log(`❌ Failed to sync job ${job.orderNumber}: ${result.error}`);
          }
        } catch (error) {
          const errorResult: SyncJobResult = {
            success: false,
            jobId: job.id,
            orderNumber: job.orderNumber,
            error: error instanceof Error ? error.message : "Unknown error"
          };
          results.push(errorResult);
          failedSyncs++;
          console.log(`❌ Error processing job ${job.orderNumber}:`, error);
        }
      }

      const endTime = new Date();
      const duration = endTime.getTime() - startTime.getTime();

      const summary: SyncSummary = {
        totalJobs: rfmsJobs.length,
        successfulSyncs,
        failedSyncs,
        skippedJobs,
        results,
        startTime,
        endTime,
        duration
      };

      console.log(`🏁 Sync completed in ${duration}ms:`, {
        total: summary.totalJobs,
        success: successfulSyncs,
        failed: failedSyncs,
        skipped: skippedJobs
      });

      return summary;
    } catch (error) {
      console.error("💥 Critical error during sync:", error);
      throw error;
    }
  }

  /**
   * Process a single RFMS job
   */
  private async processJob(job: any): Promise<SyncJobResult> {
    const baseResult: SyncJobResult = {
      success: false,
      jobId: job.id,
      orderNumber: job.orderNumber
    };

    // Step 1: Parse the order number
    const parseResult = await rfmsParser.parseOrderNumber(job.orderNumber);
    if (parseResult.confidence < 0.8) {
      return {
        ...baseResult,
        error: `Low confidence parsing (${parseResult.confidence}): ${parseResult.error || "Unknown format"}`
      };
    }

    baseResult.subdivision = parseResult.subdivision;
    baseResult.jobType = parseResult.jobType;
    baseResult.lotNumber = parseResult.lotNumber;

    // Step 2: Get subdivision data and assignments
    const subdivisionData = await this.getSubdivisionData(parseResult.subdivision!);
    if (!subdivisionData) {
      return {
        ...baseResult,
        error: `Subdivision '${parseResult.subdivision}' not found in database`
      };
    }

    // Step 3: Get job type configuration
    const jobTypeData = await this.getJobTypeData(parseResult.jobType!);
    if (!jobTypeData) {
      return {
        ...baseResult,
        error: `Job type '${parseResult.jobType}' not found in database`
      };
    }

    // Step 4: Check if pre-walk is required
    if (!jobTypeData.requiresPrewalk) {
      return {
        ...baseResult,
        success: true,
        error: "Job type does not require pre-walk - skipped"
      };
    }

    // Step 5: Calculate pre-walk due date
    const jobDate = new Date(job.scheduledDate);
    const prewalkDueDate = new Date(jobDate);
    prewalkDueDate.setDate(jobDate.getDate() - (jobTypeData.prewalkDaysInAdvance || 7));

    // Step 6: Create task title from template
    const taskTitle = this.generateTaskTitle(jobTypeData.prewalkTaskTemplate, {
      jobType: jobTypeData.name,
      subdivision: subdivisionData.name,
      lotNumber: parseResult.lotNumber!,
      orderNumber: job.orderNumber
    });

    // Step 7: Determine assignee
    const assignee = await this.determineAssignee(subdivisionData, jobTypeData);

    // Step 8: Mock Asana task creation
    try {
      // In a real implementation, this would call Asana API
      const mockTaskId = `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      console.log(`🎯 Would create Asana task: ${taskTitle}`);
      console.log(`   Due: ${prewalkDueDate.toISOString().split('T')[0]}`);
      console.log(`   Assigned to: ${assignee?.name || "Unassigned"}`);

      return {
        ...baseResult,
        success: true,
        asanaTaskId: mockTaskId,
        assignedTo: assignee?.name || "Unassigned"
      };

    } catch (error) {
      return {
        ...baseResult,
        error: `Failed to create Asana task: ${error instanceof Error ? error.message : "Unknown error"}`
      };
    }
  }

  /**
   * Get subdivision data with assignments
   */
  private async getSubdivisionData(subdivisionCode: string) {
    const [subdivision] = await db
      .select({
        id: subdivisions.id,
        name: subdivisions.name,
        code: subdivisions.code,
        asanaProjectId: subdivisions.asanaProjectId
      })
      .from(subdivisions)
      .where(eq(subdivisions.code, subdivisionCode));

    return subdivision;
  }

  /**
   * Get job type configuration
   */
  private async getJobTypeData(jobTypeCode: string) {
    const [jobType] = await db
      .select()
      .from(jobTypes)
      .where(and(
        eq(jobTypes.code, jobTypeCode),
        eq(jobTypes.isActive, true)
      ));

    return jobType;
  }

  /**
   * Determine who should be assigned the pre-walk task
   */
  private async determineAssignee(subdivisionData: any, jobTypeData: any) {
    // For now, return a mock assignee since we don't have Asana user IDs
    return {
      id: "mock-assignee",
      name: "Pre-walk Technician",
      email: "technician@example.com"
    };
  }

  /**
   * Generate task title from template
   */
  private generateTaskTitle(template: string | null, variables: Record<string, string>): string {
    if (!template) {
      return `Pre-walk: ${variables.jobType} - ${variables.subdivision} Lot ${variables.lotNumber}`;
    }

    let title = template;
    Object.entries(variables).forEach(([key, value]) => {
      title = title.replace(new RegExp(`\\{${key}\\}`, 'g'), value);
    });

    return title;
  }

  /**
   * Get sync statistics
   */
  async getSyncStats(days: number = 7): Promise<{
    totalSyncs: number;
    successRate: number;
    averageDuration: number;
    recentActivity: Array<{
      date: string;
      syncs: number;
      success: number;
      failed: number;
    }>;
  }> {
    // This would typically query a sync_logs table
    // For now, return mock data structure
    return {
      totalSyncs: 0,
      successRate: 0,
      averageDuration: 0,
      recentActivity: []
    };
  }

  /**
   * Health check - verify all services are connected
   */
  async healthCheck(): Promise<{
    rfms: { connected: boolean; error?: string };
    asana: { connected: boolean; error?: string };
    database: { connected: boolean; error?: string };
  }> {
    const health: {
      rfms: { connected: boolean; error?: string };
      asana: { connected: boolean; error?: string };
      database: { connected: boolean; error?: string };
    } = {
      rfms: { connected: false },
      asana: { connected: false },
      database: { connected: false }
    };

    // Mock RFMS connection (would check real API in production)
    health.rfms.connected = false;
    health.rfms.error = "RFMS API credentials not configured";

    // Mock Asana connection (would check real API in production)  
    health.asana.connected = false;
    health.asana.error = "Asana API credentials not configured";

    // Check database connection
    try {
      await db.select().from(subdivisions).limit(1);
      health.database.connected = true;
    } catch (error) {
      health.database.error = error instanceof Error ? error.message : "Database connection failed";
    }

    return health;
  }

  /**
   * Generate mock RFMS jobs for testing
   */
  private getMockRFMSJobs(dateRange?: { startDate: Date; endDate: Date }) {
    const mockJobs = [
      {
        id: "rfms-job-1",
        orderNumber: "L0123ASL",
        scheduledDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000), // 5 days from now
        description: "LVP/Laminate installation"
      },
      {
        id: "rfms-job-2", 
        orderNumber: "D0456GST",
        scheduledDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // 3 days from now
        description: "Carpet installation"
      },
      {
        id: "rfms-job-3",
        orderNumber: "P0789ABV",
        scheduledDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
        description: "Sheet Vinyl installation"
      }
    ];

    // Filter by date range if provided
    if (dateRange) {
      return mockJobs.filter(job => 
        job.scheduledDate >= dateRange.startDate && 
        job.scheduledDate <= dateRange.endDate
      );
    }

    return mockJobs;
  }
}