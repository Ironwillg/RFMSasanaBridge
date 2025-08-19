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

      const params: any = {};
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;

      // Try different Schedule Pro endpoints that might exist
      const endpoints = [
        '/v2/schedulepro/jobs',
        '/v2/schedule-pro/jobs',
        '/v2/schedule/jobs',
        '/v2/jobs',
        '/v2/schedulepro/appointments',
        '/v2/schedule-pro/appointments',
        '/v2/schedule/appointments',
        '/v2/appointments'
      ];

      let lastError;
      for (const endpoint of endpoints) {
        try {
          console.log(`Trying endpoint: ${endpoint}`);
          const response = await this.client.get(endpoint, { 
            params,
            auth: {
              username: this.storeQueue,
              password: this.sessionToken!
            }
          });
          
          console.log(`Success on ${endpoint}:`, response.data);
          // Transform the response to our interface
          return this.transformJobs(response.data);
        } catch (error: any) {
          lastError = error;
          console.log(`Endpoint ${endpoint} failed with status:`, error.response?.status);
        }
      }
      
      throw lastError || new Error('No valid Schedule Pro endpoints found');
    } catch (error: any) {
      console.error('Failed to fetch RFMS scheduled jobs:', error.message);
      throw new Error('Failed to fetch scheduled jobs from RFMS');
    }
  }

  async getJob(jobId: string): Promise<RFMSJob | null> {
    try {
      const response = await this.client.get(`/api/schedule/jobs/${jobId}`);
      return this.transformJob(response.data);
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
      id: jobData.id || jobData.job_id,
      jobType: jobData.job_type || jobData.type,
      scheduledDate: jobData.scheduled_date || jobData.date,
      customerId: jobData.customer_id,
      customerName: jobData.customer_name || jobData.customer,
      description: jobData.description || jobData.notes,
      status: jobData.status,
      installer: jobData.installer || jobData.assigned_to,
      location: jobData.location || jobData.address,
      priority: jobData.priority,
    };
  }

  private transformJobs(jobsData: any[]): RFMSJob[] {
    if (!Array.isArray(jobsData)) {
      console.warn('Expected array from RFMS API, got:', typeof jobsData);
      return [];
    }
    return jobsData.map(job => this.transformJob(job));
  }
}
