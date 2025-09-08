import axios, { AxiosInstance, AxiosResponse } from 'axios';
import { format, startOfWeek, endOfWeek } from 'date-fns';
import { rfmsJobsService } from './rfmsJobsService';
import type { InsertRfmsJob } from '../../shared/schema';

export interface RFMSJob {
  id: string;
  jobType: string;
  scheduledDate: string;
  customerId: string;
  customerName: string;
  description: string;
  status: string;
  installer?: string;
  location?: string;
  priority?: string;
}

export class RFMSApiService {
  private client: AxiosInstance;
  private apiKey: string;
  private baseUrl: string;
  private sessionToken?: string;
  private storeQueue: string;

  constructor(apiKey: string, storeQueue: string, baseUrl: string = 'https://api.rfms.online') {
    this.apiKey = apiKey;
    this.storeQueue = storeQueue;
    this.baseUrl = baseUrl;
    
    this.client = axios.create({
      baseURL: baseUrl,
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    });

    // Response interceptor to handle RFMS response format
    this.client.interceptors.response.use(
      (response: AxiosResponse) => {
        return response;
      },
      (error) => {
        console.error('RFMS API Error:', error.response?.data || error.message);
        throw error;
      }
    );
  }

  private async beginSession(): Promise<string> {
    try {
      // Use HTTP Basic Auth as documented: Store Queue as username, API Key as password
      const response = await this.client.post('/v2/session/begin', {}, {
        auth: {
          username: this.storeQueue,
          password: this.apiKey
        }
      });

      console.log('RFMS Session Response:', response.data);

      // Check the response format from documentation
      if (response.data?.sessionToken) {
        this.sessionToken = response.data.sessionToken;
        return this.sessionToken!;
      }
      
      // If it's wrapped in standard response format
      if (response.data?.status === 'success' && response.data?.result?.sessionToken) {
        this.sessionToken = response.data.result.sessionToken;
        return this.sessionToken!;
      }
      
      throw new Error(`No session token received. Response: ${JSON.stringify(response.data)}`);
    } catch (error: any) {
      console.error('Session begin failed:', error.response?.status, error.response?.data);
      throw new Error(`Failed to begin RFMS session: ${error.response?.status || error.message}`);
    }
  }

  async testConnection(): Promise<boolean> {
    try {
      // Test the session endpoint first
      await this.beginSession();
      return true;
    } catch (error: any) {
      console.error('RFMS connection test failed:', error.message);
      return false;
    }
  }

  async getScheduledJobs(startDate?: string, endDate?: string): Promise<RFMSJob[]> {
    try {
      // Ensure we have a valid session
      if (!this.sessionToken) {
        await this.beginSession();
      }

      // Build the request body for job search (from VBA code analysis)
      const today = startDate ? new Date(startDate) : new Date();
      const endDay = endDate ? new Date(endDate) : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      
      const requestBody = {
        scheduledStartDate: this.formatDateForAPI(today),
        scheduledEndDate: this.formatDateForAPI(endDay),
        recordStatus: "Both"
      };

      console.log('RFMS Job Search Request:', requestBody);

      // Use the correct endpoint from VBA analysis: POST /v2/jobs/find
      const response = await this.client.post('/v2/jobs/find', requestBody, {
        auth: {
          username: this.storeQueue,
          password: this.sessionToken!
        }
      });
      
      console.log('RFMS Job Search Response:', response.data);
      
      // Transform the response to our interface
      return this.transformJobs(response.data?.result || response.data);
    } catch (error: any) {
      console.error('Failed to fetch RFMS scheduled jobs:', error.message);
      throw new Error('Failed to fetch scheduled jobs from RFMS');
    }
  }

  private formatDateForAPI(date: Date): string {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const year = date.getFullYear();
    return `${month}-${day}-${year}`;
  }

  async getJob(jobId: string): Promise<RFMSJob | null> {
    try {
      // Ensure we have a valid session
      if (!this.sessionToken) {
        await this.beginSession();
      }

      // Use the correct endpoint from VBA analysis: GET /v2/job/{jobId}
      const response = await this.client.get(`/v2/job/${jobId}`, {
        auth: {
          username: this.storeQueue,
          password: this.sessionToken!
        }
      });
      
      return this.transformJob(response.data?.detail || response.data);
    } catch (error) {
      console.error('Failed to fetch RFMS job:', error);
      return null;
    }
  }

  async getJobsByType(jobType: string): Promise<RFMSJob[]> {
    try {
      const response = await this.client.get('/api/schedule/jobs', {
        params: { job_type: jobType }
      });
      return this.transformJobs(response.data);
    } catch (error) {
      console.error('Failed to fetch RFMS jobs by type:', error);
      throw new Error('Failed to fetch jobs by type from RFMS');
    }
  }

  transformJob(jobData: any): RFMSJob {
    return {
      id: jobData.jobId || jobData.id,
      jobType: jobData.jobName || jobData.jobType,
      scheduledDate: this.parseApiDate(jobData.scheduledStart) || jobData.scheduledDate,
      customerId: jobData.customerId || jobData.customer_id,
      customerName: jobData.customerName || jobData.customer_name,
      description: jobData.documentNumber || jobData.description,
      status: jobData.jobStatus || jobData.status,
      installer: jobData.crewName || jobData.installer,
      location: jobData.address || jobData.location,
      priority: jobData.priority,
      crewName: jobData.crewName?.trim(),
      secondaryCrewName: jobData.secondaryCrewName?.trim(),
      startTime: jobData.startTime,
      endTime: jobData.endTime,
      salesperson: jobData.salesperson?.trim(),
      // Preserve all raw RFMS data for address components
      ...jobData
    };
  }

  private transformJobs(jobsData: any[]): RFMSJob[] {
    if (!Array.isArray(jobsData)) {
      console.warn('Expected array from RFMS API, got:', typeof jobsData);
      return [];
    }
    return jobsData.map(job => this.transformJob(job));
  }

  private parseApiDate(dateStr: string): string {
    if (!dateStr) return '';
    
    // Handle RFMS date format (8-digit: YYYYMMDD)
    if (dateStr.length === 8 && /^\d{8}$/.test(dateStr)) {
      const year = dateStr.substring(0, 4);
      const month = dateStr.substring(4, 6);
      const day = dateStr.substring(6, 8);
      // Return exact date without any timezone conversion
      return `${year}-${month}-${day}`;
    }
    
    return dateStr;
  }

  // Database persistence methods
  private transformJobForDatabase(job: any): InsertRfmsJob {
    return {
      jobId: job.jobId,
      jobName: job.jobName?.trim() || null,
      customerName: job.customerName?.trim() || null,
      documentNumber: job.documentNumber?.trim() || null,
      address: job.address?.trim() || null,
      address2: job.address2?.trim() || null,
      city: job.city?.trim() || null,
      state: job.state?.trim() || null,
      zip: job.ZIP?.trim() || job.zip?.trim() || null,
      phone1: job.phone1?.trim() || null,
      phone2: job.phone2?.trim() || null,
      salesperson: job.salesperson?.trim() || null,
      jobStatus: job.jobStatus?.trim() || null,
      jobType: job.jobType?.trim() || null,
      availableStatuses: job.availableStatuses || null,
      crewName: job.crewName?.trim() || null,
      secondaryCrewName: job.secondaryCrewName?.trim() || null,
      scheduledStart: job.scheduledStart || null,
      scheduledEnd: job.scheduledEnd || null,
      startTime: job.startTime || null,
      endTime: job.endTime || null,
      laborTotal: job.laborTotal || 0,
      storeNumber: job.storeNumber || 0,
      skipSaturday: job.skipSaturday || false,
      skipSunday: job.skipSunday || false,
    };
  }

  async getJobsWithPersistence(): Promise<RFMSJob[]> {
    try {
      // First, get cached jobs from database
      const cachedJobs = await rfmsJobsService.getAllJobs();
      console.log(`Retrieved ${cachedJobs.length} cached jobs from database`);

      // Transform database jobs to API format for consistency
      const transformedCachedJobs = cachedJobs.map(job => this.transformJob(job));

      // Start background sync (don't await to avoid blocking)
      this.syncJobsInBackground().catch(error => {
        console.error('Background sync failed:', error);
      });

      return transformedCachedJobs;
    } catch (error) {
      console.error('Failed to get jobs from database:', error);
      // Fallback to direct API call if database fails
      const today = new Date();
      const startDate = today.toISOString().split('T')[0];
      const endDate = new Date(Date.now() + 6 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      return await this.getScheduledJobs(startDate, endDate);
    }
  }

  private async syncJobsInBackground(): Promise<void> {
    try {
      console.log('Starting background RFMS job sync...');
      
      // Get fresh data from RFMS API for current week
      const today = new Date();
      const startDate = today.toISOString().split('T')[0];
      const endDate = new Date(Date.now() + 6 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      const freshJobs = await this.getScheduledJobs(startDate, endDate);
      console.log(`Retrieved ${freshJobs.length} fresh jobs from RFMS API`);

      // Transform jobs for database storage
      const jobsForDb = freshJobs.map(job => this.transformJobForDatabase(job));

      // Upsert to database
      await rfmsJobsService.upsertManyJobs(jobsForDb);
      console.log('Background sync completed successfully');
      
    } catch (error) {
      console.error('Background sync failed:', error);
    }
  }

  async forceSync(): Promise<RFMSJob[]> {
    console.log('Force syncing jobs...');
    const today = new Date();
    const startDate = today.toISOString().split('T')[0];
    const endDate = new Date(Date.now() + 6 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const freshJobs = await this.getScheduledJobs(startDate, endDate);
    const jobsForDb = freshJobs.map(job => this.transformJobForDatabase(job));
    await rfmsJobsService.upsertManyJobs(jobsForDb);
    return freshJobs;
  }

  async searchOrdersByAddress(address: string, storeNumbers: number[]): Promise<any[]> {
    try {
      // Ensure we have a valid session
      if (!this.sessionToken) {
        await this.beginSession();
      }

      // Build the request body for advanced order search
      const requestBody = {
        searchText: address.trim(), // Search in address, customer name, phone, PO, job number
        stores: storeNumbers, // Required parameter - array of store numbers
        orderSearchType: "Order" // Focus on orders, not quotes or claims
      };

      console.log('RFMS Order Search Request:', requestBody);

      // Use the advanced search endpoint
      const response = await this.client.post('/v2/order/find/advanced', requestBody, {
        auth: {
          username: this.storeQueue,
          password: this.sessionToken!
        }
      });
      
      console.log('RFMS Order Search Response:', response.data);
      
      // Return the order results (detail section contains full order info)
      const result = response.data?.result || response.data;
      const orders = result?.detail || result || [];
      
      console.log(`Found ${orders.length} orders matching address: ${address}`);
      return orders;
    } catch (error: any) {
      console.error('Failed to search RFMS orders by address:', error.message);
      return []; // Return empty array instead of throwing to handle gracefully
    }
  }

  async searchScheduleProJobsByOrderNumbers(orderNumbers: string[], address?: string): Promise<RFMSJob[]> {
    try {
      // Ensure we have a valid session
      if (!this.sessionToken) {
        await this.beginSession();
      }

      // Build search for jobs based on order numbers (INV_NUM field)
      // We'll search for jobs that match the order numbers or address
      const allJobs: RFMSJob[] = [];

      // Primary strategy: Search by individual order numbers
      for (const orderNumber of orderNumbers) {
        try {
          // Search for jobs with this specific order number in job description or INV_NUM
          const requestBody = {
            scheduledStartDate: this.formatDateForAPI(new Date(Date.now() - 180 * 24 * 60 * 60 * 1000)), // 6 months ago
            scheduledEndDate: this.formatDateForAPI(new Date(Date.now() + 180 * 24 * 60 * 60 * 1000)), // 6 months ahead
            recordStatus: "Both",
            searchText: orderNumber // Search in job fields for order number
          };

          const response = await this.client.post('/v2/jobs/find', requestBody, {
            auth: {
              username: this.storeQueue,
              password: this.sessionToken!
            }
          });

          const jobs = this.transformJobs(response.data?.result || response.data);
          
          // Filter jobs that actually match this order number in description or other fields
          const matchingJobs = jobs.filter(job => 
            job.description?.includes(orderNumber) || 
            job.jobType?.includes(orderNumber) ||
            job.location?.includes(orderNumber)
          );

          allJobs.push(...matchingJobs);
          
        } catch (error) {
          console.error(`Failed to search jobs for order ${orderNumber}:`, error);
        }
      }

      // Secondary strategy: If address provided and no jobs found, search by address
      if (allJobs.length === 0 && address) {
        try {
          const requestBody = {
            scheduledStartDate: this.formatDateForAPI(new Date(Date.now() - 90 * 24 * 60 * 60 * 1000)), // 3 months ago
            scheduledEndDate: this.formatDateForAPI(new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)), // 3 months ahead
            recordStatus: "Both",
            searchText: address.trim() // Search by address
          };

          const response = await this.client.post('/v2/jobs/find', requestBody, {
            auth: {
              username: this.storeQueue,
              password: this.sessionToken!
            }
          });

          const addressJobs = this.transformJobs(response.data?.result || response.data);
          allJobs.push(...addressJobs);
          
        } catch (error) {
          console.error(`Failed to search jobs by address ${address}:`, error);
        }
      }

      // Remove duplicates based on job ID
      const uniqueJobs = Array.from(
        new Map(allJobs.map(job => [job.id, job])).values()
      );

      // Sort by scheduled date (upcoming first, then past)
      uniqueJobs.sort((a, b) => {
        const dateA = new Date(a.scheduledDate || '1900-01-01');
        const dateB = new Date(b.scheduledDate || '1900-01-01');
        return dateB.getTime() - dateA.getTime(); // Most recent first
      });

      console.log(`Found ${uniqueJobs.length} Schedule Pro jobs for orders: ${orderNumbers.join(', ')}`);
      return uniqueJobs;

    } catch (error: any) {
      console.error('Failed to search Schedule Pro jobs by order numbers:', error.message);
      return []; // Return empty array instead of throwing to handle gracefully
    }
  }

  async getJobsCount(): Promise<number> {
    return await rfmsJobsService.getJobsCount();
  }

  async getLastSyncTime(): Promise<Date | null> {
    return await rfmsJobsService.getLastSyncTime();
  }
}
