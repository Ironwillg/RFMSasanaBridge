import axios, { AxiosInstance, AxiosResponse } from 'axios';

export interface AsanaTask {
  gid: string;
  name: string;
  notes?: string;
  due_on?: string;
  due_at?: string;
  completed: boolean;
  assignee?: {
    gid: string;
    name: string;
  };
  projects: Array<{
    gid: string;
    name: string;
  }>;
}

export interface AsanaProject {
  gid: string;
  name: string;
  notes?: string;
}

export class AsanaApiService {
  private client: AxiosInstance;
  private accessToken: string;

  constructor(accessToken: string) {
    this.accessToken = accessToken;
    
    this.client = axios.create({
      baseURL: 'https://app.asana.com/api/1.0',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    });

    // Response interceptor to handle Asana response format
    this.client.interceptors.response.use(
      (response: AxiosResponse) => {
        // Asana API returns {data: {}}
        return { ...response, data: response.data.data };
      },
      (error) => {
        console.error('Asana API Error:', error.response?.data || error.message);
        throw error;
      }
    );
  }

  async testConnection(): Promise<boolean> {
    try {
      await this.client.get('/users/me');
      return true;
    } catch (error) {
      console.error('Asana connection test failed:', error);
      return false;
    }
  }

  async getProjects(): Promise<AsanaProject[]> {
    try {
      const response = await this.client.get('/projects');
      return response.data || [];
    } catch (error) {
      console.error('Failed to fetch Asana projects:', error);
      throw new Error('Failed to fetch projects from Asana');
    }
  }

  async createTask(projectId: string, taskData: {
    name: string;
    notes?: string;
    due_on?: string;
    due_at?: string;
    assignee?: string;
  }): Promise<AsanaTask> {
    try {
      const response = await this.client.post('/tasks', {
        data: {
          ...taskData,
          projects: [projectId],
        }
      });
      return response.data;
    } catch (error) {
      console.error('Failed to create Asana task:', error);
      throw new Error('Failed to create task in Asana');
    }
  }

  async updateTask(taskId: string, updates: {
    name?: string;
    notes?: string;
    due_on?: string;
    due_at?: string;
    completed?: boolean;
  }): Promise<AsanaTask> {
    try {
      const response = await this.client.put(`/tasks/${taskId}`, {
        data: updates
      });
      return response.data;
    } catch (error) {
      console.error('Failed to update Asana task:', error);
      throw new Error('Failed to update task in Asana');
    }
  }

  async getTask(taskId: string): Promise<AsanaTask | null> {
    try {
      const response = await this.client.get(`/tasks/${taskId}`);
      return response.data;
    } catch (error) {
      console.error('Failed to fetch Asana task:', error);
      return null;
    }
  }

  async getTasksInProject(projectId: string): Promise<AsanaTask[]> {
    try {
      const response = await this.client.get(`/projects/${projectId}/tasks`);
      return response.data || [];
    } catch (error) {
      console.error('Failed to fetch project tasks:', error);
      throw new Error('Failed to fetch tasks from Asana project');
    }
  }

  async searchTasksByName(name: string, projectId?: string): Promise<AsanaTask[]> {
    try {
      const params: any = {
        text: name,
        resource_type: 'task'
      };
      
      if (projectId) {
        params.projects = projectId;
      }

      const response = await this.client.get('/search', { params });
      return response.data || [];
    } catch (error) {
      console.error('Failed to search Asana tasks:', error);
      return [];
    }
  }

  async searchTasksByAddress(address: string): Promise<AsanaTask[]> {
    try {
      // Extract key parts of the address for search
      const addressWords = address.trim().split(/\s+/).filter(word => 
        word.length > 2 && 
        !['ST', 'AVE', 'BLVD', 'RD', 'DR', 'LN', 'CT', 'PL', 'WAY'].includes(word.toUpperCase())
      );
      
      // Try multiple search approaches
      const searchResults = new Set<AsanaTask>();
      
      // Search by full address
      try {
        const fullAddressResults = await this.client.get('/search', { 
          params: { 
            text: address, 
            resource_type: 'task',
            opt_fields: 'gid,name,notes,completed,due_on,assignee,projects'
          } 
        });
        (fullAddressResults.data || []).forEach((task: AsanaTask) => searchResults.add(task));
      } catch (e) {
        console.log('Full address search failed, continuing with partial searches');
      }
      
      // Search by individual address components
      for (const word of addressWords.slice(0, 3)) { // Limit to first 3 significant words
        try {
          const partialResults = await this.client.get('/search', { 
            params: { 
              text: word, 
              resource_type: 'task',
              opt_fields: 'gid,name,notes,completed,due_on,assignee,projects'
            } 
          });
          
          // Filter results that actually contain address-like content
          (partialResults.data || []).forEach((task: AsanaTask) => {
            const taskText = `${task.name} ${task.notes || ''}`.toLowerCase();
            const addressLower = address.toLowerCase();
            
            // Check if task contains meaningful parts of the address
            if (addressWords.some(word => taskText.includes(word.toLowerCase())) ||
                taskText.includes(addressLower)) {
              searchResults.add(task);
            }
          });
        } catch (e) {
          console.log(`Search for '${word}' failed, continuing`);
        }
      }
      
      return Array.from(searchResults);
    } catch (error) {
      console.error('Failed to search Asana tasks by address:', error);
      return [];
    }
  }

  async deleteTask(taskId: string): Promise<boolean> {
    try {
      await this.client.delete(`/tasks/${taskId}`);
      return true;
    } catch (error) {
      console.error('Failed to delete Asana task:', error);
      return false;
    }
  }
}
