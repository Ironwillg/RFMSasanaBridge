import axios, { AxiosInstance, AxiosResponse } from 'axios';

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

  constructor(apiKey: string, storeQueue: string = 'store-c11555eaecc94c08b486567f9c6f01ec', baseUrl: string = 'https://api.rfms.online') {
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

  private transformJob(jobData: any): RFMSJob {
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
}
