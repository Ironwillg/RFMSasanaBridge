import { db } from "../db";
import { subdivisions, jobTypes, contacts, companies } from "@shared/schema";
import { eq, and } from "drizzle-orm";
import { rfmsParser, type ParsedOrderNumber } from "./parsingService";
import { RFMSApiService } from "./rfmsApi";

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
  testMode?: boolean;
  dryRun?: boolean;
}

export interface SyncOptions {
  testMode?: boolean;
  dryRun?: boolean;
  maxJobs?: number | null;
}

export interface SyncPreview {
  totalJobs: number;
  jobsToProcess: any[];
  parsedJobsPreview: Array<{
    orderNumber: string;
    jobId: string;
    subdivision?: string;
    jobType?: string;
    lotNumber?: string;
    confidence: number;
    wouldSync: boolean;
    error?: string;
  }>;
}

export class SyncService {
  private rfmsApi: RFMSApiService;

  constructor() {
    // Initialize with default API key and store queue from environment
    this.rfmsApi = new RFMSApiService(
      process.env.RFMS_API_KEY || '171a09030c784fd895ef43789e36d1b3',
      process.env.RFMS_STORE_QUEUE || 'store-c11555eaecc94c08b486567f9c6f01ec'
    );
  }

  /**
   * Main sync method - pulls RFMS jobs and creates Asana pre-walk tasks
   */
  async syncPrewalkTasks(dateRange?: { startDate: Date; endDate: Date }, options: SyncOptions = {}): Promise<SyncSummary> {
    const { testMode = false, dryRun = false, maxJobs = null } = options;
    const startTime = new Date();
    
    const modeDescription = dryRun ? 'DRY RUN' : (testMode ? 'TEST MODE' : 'LIVE');
    console.log(`🔄 Starting ${modeDescription} RFMS-Asana sync at ${startTime.toISOString()}`);
    
    if (maxJobs) {
      console.log(`🔢 Limited to ${maxJobs} jobs for testing`);
    }

    try {
      // Step 1: Get RFMS jobs - use mock data for now, but in test mode we'll use real API
      let rfmsJobs = testMode ? await this.getRealRFMSJobs(dateRange) : this.getMockRFMSJobs(dateRange);
      
      // Limit jobs if specified
      if (maxJobs && rfmsJobs.length > maxJobs) {
        rfmsJobs = rfmsJobs.slice(0, maxJobs);
        console.log(`🔢 Limited to ${maxJobs} jobs from ${rfmsJobs.length} available`);
      }
      
      console.log(`📥 Retrieved ${rfmsJobs.length} jobs from ${testMode ? 'REAL RFMS API' : 'MOCK DATA'}`);

      const results: SyncJobResult[] = [];
      let successfulSyncs = 0;
      let failedSyncs = 0;
      let skippedJobs = 0;

      // Step 2: Process each job
      for (const job of rfmsJobs) {
        try {
          const result = await this.processJob(job, { dryRun });
          results.push(result);

          if (result.success) {
            successfulSyncs++;
            const action = dryRun ? "would sync" : "successfully synced";
            console.log(`✅ ${action} job ${job.orderNumber} → Task ${result.asanaTaskId || 'DRY_RUN'}`);
          } else {
            failedSyncs++;
            console.log(`❌ Failed to ${dryRun ? 'analyze' : 'sync'} job ${job.orderNumber}: ${result.error}`);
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
        duration,
        testMode,
        dryRun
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
  private async processJob(job: any, options: { dryRun?: boolean } = {}): Promise<SyncJobResult> {
    const baseResult: SyncJobResult = {
      success: false,
      jobId: job.id,
      orderNumber: job.orderNumber
    };

    const { dryRun = false } = options;

    // Step 1: Parse the order number
    const parseResult = await rfmsParser.parseOrderNumber(job.orderNumber);
    if (parseResult.confidence < 0.8) {
      return {
        ...baseResult,
        error: `Low confidence parsing (${parseResult.confidence}): ${parseResult.errors?.[0] || "Unknown format"}`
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

    // Step 8: Create or simulate Asana task creation
    try {
      if (dryRun) {
        // Dry run mode - just simulate what would happen
        console.log(`🔍 DRY RUN - Would create Asana task: ${taskTitle}`);
        console.log(`   Due: ${prewalkDueDate.toISOString().split('T')[0]}`);
        console.log(`   Assigned to: ${assignee?.name || "Unassigned"}`);
        console.log(`   Project: ${subdivisionData.name} (${subdivisionData.asanaProjectId || 'No project ID'})`);

        return {
          ...baseResult,
          success: true,
          asanaTaskId: "DRY_RUN_TASK",
          assignedTo: assignee?.name || "Unassigned"
        };
      } else {
        // Real task creation (currently mocked until Asana API is integrated)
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
      }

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
   * Get real RFMS jobs using the API
   */
  private async getRealRFMSJobs(dateRange?: { startDate: Date; endDate: Date }) {
    try {
      console.log("🔌 Fetching jobs from RFMS API...");
      const jobs = await this.rfmsApi.getJobsInDateRange(dateRange);
      console.log(`📡 Retrieved ${jobs.length} real jobs from RFMS API`);
      return jobs;
    } catch (error) {
      console.error("❌ Failed to fetch real RFMS jobs, falling back to mock data:", error);
      return this.getMockRFMSJobs(dateRange);
    }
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

  /**
   * Preview sync - shows what jobs would be processed without executing
   */
  async previewSync(dateRange?: { startDate: Date; endDate: Date }, maxJobs: number = 10): Promise<SyncPreview> {
    console.log("🔍 Generating sync preview...");

    try {
      // Get jobs that would be processed (use real API data for accurate preview)
      const allJobs = await this.getRealRFMSJobs(dateRange);
      const jobsToProcess = allJobs.slice(0, maxJobs);

      console.log(`📊 Preview: ${jobsToProcess.length} of ${allJobs.length} jobs would be processed`);

      const parsedJobsPreview = [];
      for (const job of jobsToProcess) {
        try {
          // Parse order number
          const parseResult = await rfmsParser.parseOrderNumber(job.orderNumber);
          
          // Check if job would be synced
          let wouldSync = parseResult.confidence >= 0.8;
          let error: string | undefined;

          if (wouldSync) {
            // Check subdivision exists
            const subdivisionData = await this.getSubdivisionData(parseResult.subdivision!);
            if (!subdivisionData) {
              wouldSync = false;
              error = `Subdivision '${parseResult.subdivision}' not found`;
            } else {
              // Check job type exists and requires prewalk
              const jobTypeData = await this.getJobTypeData(parseResult.jobType!);
              if (!jobTypeData) {
                wouldSync = false;
                error = `Job type '${parseResult.jobType}' not found`;
              } else if (!jobTypeData.requiresPrewalk) {
                wouldSync = false;
                error = "Job type does not require prewalk";
              }
            }
          } else {
            error = `Low confidence parsing (${parseResult.confidence}): ${parseResult.errors?.[0] || "Unknown format"}`;
          }

          parsedJobsPreview.push({
            orderNumber: job.orderNumber,
            jobId: job.id,
            subdivision: parseResult.subdivision,
            jobType: parseResult.jobType,
            lotNumber: parseResult.lotNumber,
            confidence: parseResult.confidence,
            wouldSync,
            error
          });

        } catch (error) {
          parsedJobsPreview.push({
            orderNumber: job.orderNumber,
            jobId: job.id,
            confidence: 0,
            wouldSync: false,
            error: error instanceof Error ? error.message : "Processing error"
          });
        }
      }

      const preview: SyncPreview = {
        totalJobs: allJobs.length,
        jobsToProcess,
        parsedJobsPreview
      };

      console.log(`🎯 Preview generated: ${parsedJobsPreview.filter(j => j.wouldSync).length} jobs would sync successfully`);
      
      return preview;
    } catch (error) {
      console.error("❌ Failed to generate sync preview:", error);
      throw error;
    }
  }
}