import { db } from "../db";
import { subdivisions, jobTypes, syncTaskLinks } from "@shared/schema";
import { eq, and } from "drizzle-orm";
import { rfmsParser } from "./parsingService";
import { RFMSApiService } from "./rfmsApi";
import { AsanaApiService } from "./asanaApi";
import { 
  getPreviousBusinessDay, 
  addBusinessDays, 
  formatDateForAsana,
  formatDateForDisplay
} from "../utils/businessDays";

export type TaskType = 'prewalk' | 'subfloor_prewalk' | 'postwalk';

export interface SyncTaskResult {
  success: boolean;
  rfmsJobId: number;
  documentNumber: string;
  taskType: TaskType;
  action: 'created' | 'updated' | 'skipped' | 'failed';
  asanaTaskId?: string;
  oldDueDate?: string;
  newDueDate?: string;
  error?: string;
  taskTitle?: string;
  taskDescription?: string;
}

export interface EnhancedSyncSummary {
  totalJobs: number;
  tasksCreated: number;
  tasksUpdated: number;
  tasksSkipped: number;
  tasksFailed: number;
  results: SyncTaskResult[];
  startTime: Date;
  endTime: Date;
  duration: number;
}

export interface SyncOptions {
  dryRun?: boolean;
  maxJobs?: number | null;
}

export class EnhancedSyncService {
  private rfmsApi: RFMSApiService;
  private asanaApi: AsanaApiService | null = null;
  private asanaAccessToken: string | null = null;

  constructor(
    rfmsApiKey: string, 
    rfmsStoreQueue: string, 
    rfmsBaseUrl: string = 'https://api.rfms.online',
    asanaAccessToken?: string
  ) {
    this.rfmsApi = new RFMSApiService(rfmsApiKey, rfmsStoreQueue, rfmsBaseUrl);
    
    if (asanaAccessToken) {
      this.asanaAccessToken = asanaAccessToken;
      this.asanaApi = new AsanaApiService(asanaAccessToken);
    }
  }

  /**
   * Main sync method - pulls RFMS jobs and creates/updates Asana tasks
   */
  async runSync(dateRange?: { startDate: Date; endDate: Date }, options: SyncOptions = {}): Promise<EnhancedSyncSummary> {
    const { dryRun = false, maxJobs = null } = options;
    const startTime = new Date();
    
    console.log(`🔄 Starting ${dryRun ? 'DRY RUN' : 'LIVE'} RFMS-Asana sync at ${startTime.toISOString()}`);

    const results: SyncTaskResult[] = [];
    let tasksCreated = 0;
    let tasksUpdated = 0;
    let tasksSkipped = 0;
    let tasksFailed = 0;

    try {
      // Step 1: Get RFMS jobs
      let rfmsJobs = await this.getRFMSJobs(dateRange);
      
      if (maxJobs && rfmsJobs.length > maxJobs) {
        rfmsJobs = rfmsJobs.slice(0, maxJobs);
        console.log(`🔢 Limited to ${maxJobs} jobs`);
      }
      
      console.log(`📥 Retrieved ${rfmsJobs.length} jobs from RFMS API`);

      // Step 2: Process each job
      for (const job of rfmsJobs) {
        try {
          const taskResults = await this.processJob(job, { dryRun });
          
          for (const result of taskResults) {
            results.push(result);
            
            if (result.success) {
              if (result.action === 'created') tasksCreated++;
              else if (result.action === 'updated') tasksUpdated++;
              else if (result.action === 'skipped') tasksSkipped++;
            } else {
              tasksFailed++;
            }
          }
        } catch (error) {
          console.error(`❌ Error processing job ${job.documentNumber}:`, error);
          tasksFailed++;
        }
      }

      const endTime = new Date();
      const duration = endTime.getTime() - startTime.getTime();

      const summary: EnhancedSyncSummary = {
        totalJobs: rfmsJobs.length,
        tasksCreated,
        tasksUpdated,
        tasksSkipped,
        tasksFailed,
        results,
        startTime,
        endTime,
        duration
      };

      console.log(`🏁 Sync completed in ${duration}ms:`, {
        jobs: summary.totalJobs,
        created: tasksCreated,
        updated: tasksUpdated,
        skipped: tasksSkipped,
        failed: tasksFailed
      });

      return summary;
    } catch (error) {
      console.error("💥 Critical error during sync:", error);
      throw error;
    }
  }

  /**
   * Process a single RFMS job - creates tasks for prewalk, subfloor prewalk, and postwalk as needed
   */
  private async processJob(job: any, options: { dryRun?: boolean } = {}): Promise<SyncTaskResult[]> {
    const { dryRun = false } = options;
    const results: SyncTaskResult[] = [];
    
    const documentNumber = job.documentNumber || job.orderNumber;
    const rfmsJobId = job.jobId || job.id;
    
    // Parse the scheduled date from RFMS format (YYYYMMDD)
    const scheduledDateStr = job.scheduledStart || job.scheduledDate;
    if (!scheduledDateStr) {
      results.push({
        success: false,
        rfmsJobId,
        documentNumber,
        taskType: 'prewalk',
        action: 'failed',
        error: 'No scheduled date found'
      });
      return results;
    }

    // Parse RFMS date format (YYYYMMDD)
    let installDate: Date;
    if (typeof scheduledDateStr === 'string' && scheduledDateStr.length === 8) {
      const year = parseInt(scheduledDateStr.substring(0, 4));
      const month = parseInt(scheduledDateStr.substring(4, 6)) - 1;
      const day = parseInt(scheduledDateStr.substring(6, 8));
      installDate = new Date(year, month, day);
    } else if (scheduledDateStr instanceof Date) {
      installDate = scheduledDateStr;
    } else {
      installDate = new Date(scheduledDateStr);
    }

    // Parse order number to get subdivision and job type
    const parseResult = await rfmsParser.parseOrderNumber(documentNumber);
    if (parseResult.confidence < 0.5) {
      results.push({
        success: false,
        rfmsJobId,
        documentNumber,
        taskType: 'prewalk',
        action: 'failed',
        error: `Could not parse order number: ${parseResult.errors?.[0] || 'Unknown format'}`
      });
      return results;
    }

    // The parser returns subdivision and jobType as objects with { id, name, code, ... }
    // If parsing succeeded, these will be populated objects
    if (!parseResult.subdivision || typeof parseResult.subdivision !== 'object' || !parseResult.subdivision.code) {
      results.push({
        success: false,
        rfmsJobId,
        documentNumber,
        taskType: 'prewalk',
        action: 'failed',
        error: `Subdivision not found for order number ${documentNumber}`
      });
      return results;
    }

    // Use the subdivision data directly from the parse result
    const subdivisionData = parseResult.subdivision;
    const subdivisionCode = subdivisionData.code;

    // Check job type from parse result
    if (!parseResult.jobType || typeof parseResult.jobType !== 'object' || !parseResult.jobType.code) {
      results.push({
        success: false,
        rfmsJobId,
        documentNumber,
        taskType: 'prewalk',
        action: 'failed',
        error: `Job type not found for order number ${documentNumber}`
      });
      return results;
    }

    // Get job type configuration with offset settings from our database
    const jobTypeCode = parseResult.jobType.code;
    const jobTypeData = await this.getJobTypeData(jobTypeCode);
    if (!jobTypeData) {
      results.push({
        success: false,
        rfmsJobId,
        documentNumber,
        taskType: 'prewalk',
        action: 'failed',
        error: `Job type '${jobTypeCode}' not configured in database`
      });
      return results;
    }

    // Process pre-walk task
    if (jobTypeData.requiresPrewalk) {
      const prewalkResult = await this.processTaskType(
        'prewalk',
        rfmsJobId,
        documentNumber,
        installDate,
        jobTypeData,
        subdivisionData,
        parseResult,
        job,
        { dryRun }
      );
      results.push(prewalkResult);
    }

    // Process subfloor pre-walk if enabled for this job type
    if (jobTypeData.requiresSubfloorPrewalk) {
      const subfloorResult = await this.processTaskType(
        'subfloor_prewalk',
        rfmsJobId,
        documentNumber,
        installDate,
        jobTypeData,
        subdivisionData,
        parseResult,
        job,
        { dryRun }
      );
      results.push(subfloorResult);
    }

    // Process post-walk for carpet jobs (code 'C')
    if (jobTypeData.requiresPostwalk || jobTypeData.code === 'C') {
      const postwalkResult = await this.processTaskType(
        'postwalk',
        rfmsJobId,
        documentNumber,
        installDate,
        jobTypeData,
        subdivisionData,
        parseResult,
        job,
        { dryRun }
      );
      results.push(postwalkResult);
    }

    return results;
  }

  /**
   * Process a specific task type (prewalk, subfloor_prewalk, or postwalk)
   */
  private async processTaskType(
    taskType: TaskType,
    rfmsJobId: number,
    documentNumber: string,
    installDate: Date,
    jobTypeData: any,
    subdivisionData: any,
    parseResult: any,
    job: any,
    options: { dryRun?: boolean }
  ): Promise<SyncTaskResult> {
    const { dryRun = false } = options;
    const rfmsScheduledDate = formatDateForAsana(installDate);

    // Calculate due date based on task type
    let dueDate: Date;
    let taskTitle: string;
    let taskDescription: string;

    const address = job.address || '';
    const town = subdivisionData.town || job.city || '';
    const lotNumber = parseResult.lotNumber || '';
    const subdivisionCode = subdivisionData.code || '';

    switch (taskType) {
      case 'prewalk':
        // Pre-walk: 1 business day before install
        dueDate = getPreviousBusinessDay(installDate);
        taskTitle = this.generateTaskTitle(
          jobTypeData.prewalkTaskTemplate || 'Pre-walk for {jobType} at {subdivision} - Lot {lotNumber}',
          jobTypeData.name,
          subdivisionData.name,
          subdivisionCode,
          lotNumber,
          documentNumber,
          address,
          installDate,
          town
        );
        taskDescription = this.generateTaskDescription(
          jobTypeData.prewalkDescription,
          `Pre-walk inspection for ${job.jobName || documentNumber}`,
          jobTypeData.name,
          subdivisionData.name,
          subdivisionCode,
          lotNumber,
          documentNumber,
          address,
          installDate,
          town
        );
        break;

      case 'subfloor_prewalk':
        // Subfloor pre-walk: configurable days before install (default 10 business days)
        const subfloorDays = jobTypeData.subfloorPrewalkDaysInAdvance || 10;
        dueDate = addBusinessDays(installDate, -subfloorDays);
        taskTitle = this.generateTaskTitle(
          jobTypeData.subfloorPrewalkTaskTemplate || 'Subfloor Pre-walk for {jobType} at {subdivision} - Lot {lotNumber}',
          jobTypeData.name,
          subdivisionData.name,
          subdivisionCode,
          lotNumber,
          documentNumber,
          address,
          installDate,
          town
        );
        taskDescription = this.generateTaskDescription(
          jobTypeData.subfloorPrewalkDescription,
          `Subfloor inspection 2 weeks before LVP installation at ${address || 'address'}. Install date: ${formatDateForDisplay(installDate)}`,
          jobTypeData.name,
          subdivisionData.name,
          subdivisionCode,
          lotNumber,
          documentNumber,
          address,
          installDate,
          town
        );
        break;

      case 'postwalk':
        // Post-walk: 10 days after carpet install (final inspection)
        const postwalkDays = jobTypeData.postwalkDaysAfter || 10;
        dueDate = addBusinessDays(installDate, postwalkDays);
        taskTitle = this.generateTaskTitle(
          jobTypeData.postwalkTaskTemplate || 'Final Inspection at {subdivision} - Lot {lotNumber}',
          jobTypeData.name,
          subdivisionData.name,
          subdivisionCode,
          lotNumber,
          documentNumber,
          address,
          installDate,
          town
        );
        taskDescription = this.generateTaskDescription(
          jobTypeData.postwalkDescription,
          `Final inspection after all flooring work completed at ${address || 'address'}`,
          jobTypeData.name,
          subdivisionData.name,
          subdivisionCode,
          lotNumber,
          documentNumber,
          address,
          installDate,
          town
        );
        break;
    }

    const newDueDate = formatDateForAsana(dueDate);

    // Check if we already have a task link for this job and task type
    const existingLink = await this.findExistingTaskLink(rfmsJobId, documentNumber, taskType);

    if (existingLink) {
      // Task already exists - check if date needs updating
      if (existingLink.rfmsScheduledDate !== rfmsScheduledDate) {
        // Date has changed - update the task
        return await this.updateExistingTask(
          existingLink,
          newDueDate,
          existingLink.asanaCurrentDueDate || '',
          rfmsScheduledDate,
          taskTitle,
          taskDescription,
          { dryRun }
        );
      } else {
        // No changes needed
        return {
          success: true,
          rfmsJobId,
          documentNumber,
          taskType,
          action: 'skipped',
          asanaTaskId: existingLink.asanaTaskId,
          newDueDate: existingLink.asanaCurrentDueDate || newDueDate,
          taskTitle,
          taskDescription
        };
      }
    } else {
      // Create new task
      return await this.createNewTask(
        taskType,
        rfmsJobId,
        documentNumber,
        taskTitle,
        taskDescription,
        newDueDate,
        rfmsScheduledDate,
        subdivisionData,
        jobTypeData,
        parseResult.lotNumber,
        { dryRun }
      );
    }
  }

  /**
   * Find existing task link in database
   */
  private async findExistingTaskLink(rfmsJobId: number, documentNumber: string, taskType: TaskType) {
    try {
      const [link] = await db
        .select()
        .from(syncTaskLinks)
        .where(and(
          eq(syncTaskLinks.rfmsDocumentNumber, documentNumber),
          eq(syncTaskLinks.taskType, taskType)
        ));
      return link;
    } catch (error) {
      console.error('Error finding existing task link:', error);
      return null;
    }
  }

  /**
   * Update an existing Asana task when the RFMS date changes
   */
  private async updateExistingTask(
    existingLink: any,
    newDueDate: string,
    oldDueDate: string,
    rfmsScheduledDate: string,
    taskTitle: string,
    taskDescription: string,
    options: { dryRun?: boolean }
  ): Promise<SyncTaskResult> {
    const { dryRun = false } = options;

    if (dryRun) {
      console.log(`🔍 DRY RUN - Would update task ${existingLink.asanaTaskId}: ${oldDueDate} → ${newDueDate}`);
      return {
        success: true,
        rfmsJobId: existingLink.rfmsJobId,
        documentNumber: existingLink.rfmsDocumentNumber,
        taskType: existingLink.taskType as TaskType,
        action: 'updated',
        asanaTaskId: existingLink.asanaTaskId,
        oldDueDate,
        newDueDate,
        taskTitle,
        taskDescription
      };
    }

    if (!this.asanaApi) {
      return {
        success: false,
        rfmsJobId: existingLink.rfmsJobId,
        documentNumber: existingLink.rfmsDocumentNumber,
        taskType: existingLink.taskType as TaskType,
        action: 'failed',
        error: 'Asana API not configured',
        taskTitle,
        taskDescription
      };
    }

    try {
      // Update the Asana task due date
      await this.asanaApi.updateTask(existingLink.asanaTaskId, {
        due_on: newDueDate
      });

      // Add a comment explaining the date change
      const comment = `📅 Date updated: ${oldDueDate} → ${newDueDate}\nReason: RFMS scheduled install date changed to ${rfmsScheduledDate}`;
      await this.asanaApi.addComment(existingLink.asanaTaskId, comment);

      // Update our tracking record
      await db
        .update(syncTaskLinks)
        .set({
          rfmsScheduledDate,
          asanaCurrentDueDate: newDueDate,
          lastSyncedAt: new Date(),
          updatedAt: new Date()
        })
        .where(eq(syncTaskLinks.id, existingLink.id));

      console.log(`✅ Updated task ${existingLink.asanaTaskId}: ${oldDueDate} → ${newDueDate}`);

      return {
        success: true,
        rfmsJobId: existingLink.rfmsJobId,
        documentNumber: existingLink.rfmsDocumentNumber,
        taskType: existingLink.taskType as TaskType,
        action: 'updated',
        asanaTaskId: existingLink.asanaTaskId,
        oldDueDate,
        newDueDate,
        taskTitle,
        taskDescription
      };
    } catch (error) {
      console.error(`Failed to update Asana task ${existingLink.asanaTaskId}:`, error);
      return {
        success: false,
        rfmsJobId: existingLink.rfmsJobId,
        documentNumber: existingLink.rfmsDocumentNumber,
        taskType: existingLink.taskType as TaskType,
        action: 'failed',
        error: error instanceof Error ? error.message : 'Failed to update task',
        taskTitle,
        taskDescription
      };
    }
  }

  /**
   * Create a new Asana task
   */
  private async createNewTask(
    taskType: TaskType,
    rfmsJobId: number,
    documentNumber: string,
    title: string,
    description: string,
    dueDate: string,
    rfmsScheduledDate: string,
    subdivisionData: any,
    jobTypeData: any,
    lotNumber: string | undefined,
    options: { dryRun?: boolean }
  ): Promise<SyncTaskResult> {
    const { dryRun = false } = options;

    if (dryRun) {
      console.log(`🔍 DRY RUN - Would create ${taskType} task: "${title}" due ${dueDate}`);
      return {
        success: true,
        rfmsJobId,
        documentNumber,
        taskType,
        action: 'created',
        asanaTaskId: 'DRY_RUN_TASK',
        newDueDate: dueDate,
        taskTitle: title,
        taskDescription: description
      };
    }

    if (!this.asanaApi) {
      return {
        success: false,
        rfmsJobId,
        documentNumber,
        taskType,
        action: 'failed',
        error: 'Asana API not configured',
        taskTitle: title,
        taskDescription: description
      };
    }

    if (!subdivisionData.asanaProjectId) {
      return {
        success: false,
        rfmsJobId,
        documentNumber,
        taskType,
        action: 'failed',
        error: `No Asana project ID configured for subdivision ${subdivisionData.name}`,
        taskTitle: title,
        taskDescription: description
      };
    }

    try {
      // Create the Asana task
      const task = await this.asanaApi.createTask(subdivisionData.asanaProjectId, {
        name: title,
        notes: description,
        due_on: dueDate
      });

      // Save the task link to our database
      await db.insert(syncTaskLinks).values({
        rfmsJobId,
        rfmsDocumentNumber: documentNumber,
        asanaTaskId: task.gid,
        asanaProjectId: subdivisionData.asanaProjectId,
        taskType,
        jobTypeCode: jobTypeData.code,
        subdivisionId: subdivisionData.id,
        lotNumber: lotNumber || null,
        rfmsScheduledDate,
        asanaCurrentDueDate: dueDate
      });

      console.log(`✅ Created ${taskType} task: ${task.gid} - "${title}"`);

      return {
        success: true,
        rfmsJobId,
        documentNumber,
        taskType,
        action: 'created',
        asanaTaskId: task.gid,
        newDueDate: dueDate,
        taskTitle: title,
        taskDescription: description
      };
    } catch (error) {
      console.error(`Failed to create ${taskType} task for ${documentNumber}:`, error);
      return {
        success: false,
        rfmsJobId,
        documentNumber,
        taskType,
        action: 'failed',
        error: error instanceof Error ? error.message : 'Failed to create task',
        taskTitle: title,
        taskDescription: description
      };
    }
  }

  /**
   * Generate task title from template with all available variables
   */
  private generateTaskTitle(
    template: string, 
    jobType: string, 
    subdivision: string,
    subdivisionCode: string,
    lotNumber: string, 
    orderNumber: string,
    address?: string,
    installDate?: Date,
    town?: string
  ): string {
    return template
      .replace(/{jobType}/g, jobType)
      .replace(/{subdivision}/g, subdivision)
      .replace(/{subdivisionCode}/g, subdivisionCode || '')
      .replace(/{lotNumber}/g, lotNumber || 'N/A')
      .replace(/{orderNumber}/g, orderNumber)
      .replace(/{address}/g, address || '')
      .replace(/{town}/g, town || '')
      .replace(/{installDate}/g, installDate ? formatDateForDisplay(installDate) : '');
  }

  /**
   * Generate task description from template with all available variables
   */
  private generateTaskDescription(
    template: string | null | undefined,
    defaultDescription: string,
    jobType: string,
    subdivision: string,
    subdivisionCode: string,
    lotNumber: string,
    orderNumber: string,
    address?: string,
    installDate?: Date,
    town?: string
  ): string {
    if (!template) return defaultDescription;
    
    return template
      .replace(/{jobType}/g, jobType)
      .replace(/{subdivision}/g, subdivision)
      .replace(/{subdivisionCode}/g, subdivisionCode || '')
      .replace(/{lotNumber}/g, lotNumber || 'N/A')
      .replace(/{orderNumber}/g, orderNumber)
      .replace(/{address}/g, address || '')
      .replace(/{town}/g, town || '')
      .replace(/{installDate}/g, installDate ? formatDateForDisplay(installDate) : '');
  }

  /**
   * Get subdivision data
   */
  private async getSubdivisionData(subdivisionCode: string) {
    const [subdivision] = await db
      .select()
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
   * Get RFMS jobs from API
   */
  private async getRFMSJobs(dateRange?: { startDate: Date; endDate: Date }) {
    try {
      console.log("🔌 Fetching jobs from RFMS API...");
      
      // Format dates as ISO strings for RFMS API (which expects parseable date strings)
      let startDateStr: string | undefined;
      let endDateStr: string | undefined;
      
      if (dateRange) {
        // Use ISO format YYYY-MM-DD which Date.parse() can handle
        startDateStr = dateRange.startDate.toISOString().split('T')[0];
        endDateStr = dateRange.endDate.toISOString().split('T')[0];
      }
      
      const jobs = await this.rfmsApi.getScheduledJobs(startDateStr, endDateStr);
      console.log(`📡 Retrieved ${jobs.length} jobs from RFMS API`);
      return jobs;
    } catch (error) {
      console.error("❌ Failed to fetch RFMS jobs:", error);
      throw error;
    }
  }

  /**
   * Health check
   */
  async healthCheck(): Promise<{
    rfms: { connected: boolean; error?: string };
    asana: { connected: boolean; error?: string };
    database: { connected: boolean; error?: string };
  }> {
    const health = {
      rfms: { connected: false, error: undefined as string | undefined },
      asana: { connected: false, error: undefined as string | undefined },
      database: { connected: false, error: undefined as string | undefined }
    };

    // Check RFMS
    try {
      const today = new Date().toISOString().split('T')[0].replace(/-/g, '');
      await this.rfmsApi.getScheduledJobs(today, today);
      health.rfms.connected = true;
    } catch (error) {
      health.rfms.error = error instanceof Error ? error.message : 'RFMS connection failed';
    }

    // Check Asana
    if (this.asanaApi) {
      try {
        const connected = await this.asanaApi.testConnection();
        health.asana.connected = connected;
        if (!connected) {
          health.asana.error = 'Asana connection test failed';
        }
      } catch (error) {
        health.asana.error = error instanceof Error ? error.message : 'Asana connection failed';
      }
    } else {
      health.asana.error = 'Asana API not configured';
    }

    // Check database
    try {
      await db.select().from(subdivisions).limit(1);
      health.database.connected = true;
    } catch (error) {
      health.database.error = error instanceof Error ? error.message : 'Database connection failed';
    }

    return health;
  }
}
