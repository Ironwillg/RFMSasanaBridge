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

  async searchTasksByAddress(address: string, subdivisionName?: string): Promise<AsanaTask[]> {
    try {
      // Get all projects first
      const projects = await this.getProjects();
      const searchResults = new Set<AsanaTask>();
      
      // Extract key parts of the address for search
      const addressWords = address.trim().split(/\s+/).filter(word => 
        word.length > 2 && 
        !['ST', 'AVE', 'BLVD', 'RD', 'DR', 'LN', 'CT', 'PL', 'WAY'].includes(word.toUpperCase())
      );
      
      // If subdivision is provided, prioritize projects that match subdivision name
      let targetProjects = projects;
      if (subdivisionName) {
        const subdivisionWords = subdivisionName.toLowerCase().split(/\s+/);
        const matchingProjects = projects.filter(project => {
          const projectNameLower = project.name.toLowerCase();
          return subdivisionWords.some(word => projectNameLower.includes(word));
        });
        
        // Use matching projects first, then fall back to all projects if no matches
        targetProjects = matchingProjects.length > 0 ? matchingProjects : projects.slice(0, 5);
      } else {
        // Limit to first 5 projects to avoid rate limits when no subdivision provided
        targetProjects = projects.slice(0, 5);
      }
      
      console.log(`Searching ${targetProjects.length} projects for address: ${address}${subdivisionName ? ` in subdivision: ${subdivisionName}` : ''}`);
      
      // Search through target projects
      for (const project of targetProjects) {
        try {
          // Use pagination to handle large projects
          let hasMore = true;
          let offset = undefined;
          
          while (hasMore && searchResults.size < 50) { // Limit total results
            const params: any = {
              limit: 100,
              opt_fields: 'gid,name,notes,completed,due_on,assignee.name,projects.name,permalink_url'
            };
            
            if (offset) {
              params.offset = offset;
            }
            
            const response = await this.client.get(`/projects/${project.gid}/tasks`, { params });
            const tasks = response.data || [];
            
            // Filter tasks that contain address-related content
            tasks.forEach((task: AsanaTask) => {
              const taskText = `${task.name} ${task.notes || ''}`.toLowerCase();
              const addressLower = address.toLowerCase();
              
              // Check if task contains meaningful parts of the address
              if (taskText.includes(addressLower) ||
                  addressWords.some(word => taskText.includes(word.toLowerCase()))) {
                searchResults.add(task);
              }
            });
            
            // Check if there are more results
            hasMore = tasks.length === 100;
            if (hasMore && tasks.length > 0) {
              offset = tasks[tasks.length - 1].gid;
            }
          }
        } catch (e: any) {
          if (e.response?.data?.errors?.[0]?.message?.includes('too large')) {
            console.log(`Project ${project.name} too large, using pagination`);
            // Already handled with pagination above
          } else {
            console.log(`Failed to search tasks in project ${project.name}: ${e.message}`);
          }
        }
      }
      
      console.log(`Found ${searchResults.size} tasks matching address: ${address}`);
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
