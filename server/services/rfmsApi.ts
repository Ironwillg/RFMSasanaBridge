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

  constructor(apiKey: string, baseUrl: string = 'https://api2docs.rfms.online') {
    this.apiKey = apiKey;
    this.baseUrl = baseUrl;
    
    this.client = axios.create({
      baseURL: baseUrl,
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    });

    // Response interceptor to handle RFMS response format
    this.client.interceptors.response.use(
      (response: AxiosResponse) => {
        // RFMS API returns {status: 'success', result: {}}
        if (response.data?.status === 'success') {
          return { ...response, data: response.data.result };
        } else if (response.data?.status === 'failed') {
          throw new Error(response.data.message || 'RFMS API request failed');
        }
        return response;
      },
      (error) => {
        console.error('RFMS API Error:', error.response?.data || error.message);
        throw error;
      }
    );
  }

  async testConnection(): Promise<boolean> {
    try {
      // Test endpoint - adjust based on actual RFMS API documentation
      await this.client.get('/api/health');
      return true;
    } catch (error) {
      console.error('RFMS connection test failed:', error);
      return false;
    }
  }

  async getScheduledJobs(startDate?: string, endDate?: string): Promise<RFMSJob[]> {
    try {
      const params: any = {};
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;

      const response = await this.client.get('/api/schedule/jobs', { params });
      
      // Transform the response to our interface
      return this.transformJobs(response.data);
    } catch (error) {
      console.error('Failed to fetch RFMS scheduled jobs:', error);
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
