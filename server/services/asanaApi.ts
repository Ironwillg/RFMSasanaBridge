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
      
      // Parse the address to extract components
      const cleanAddress = address.trim().replace(/\s+/g, ' ');
      console.log(`Searching for exact address match: "${cleanAddress}"`);
      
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
        // Search more projects to increase chances of finding the task
        targetProjects = projects.slice(0, 10);
      }
      
      console.log(`Searching ${targetProjects.length} projects for address: ${address}${subdivisionName ? ` in subdivision: ${subdivisionName}` : ''}`);
      
      // Search through target projects
      for (const project of targetProjects) {
        try {
          // Use pagination to handle large projects
          let hasMore = true;
          let nextPageToken = undefined;
          
          while (hasMore && searchResults.size < 50) { // Limit total results
            const params: any = {
              limit: 100,
              opt_fields: 'gid,name,notes,completed,due_on,assignee.name,projects.name,permalink_url'
            };
            
            if (nextPageToken) {
              params.offset = nextPageToken;
            }
            
            const response = await this.client.get(`/projects/${project.gid}/tasks`, { params });
            const tasks = response.data || [];
            const nextPage = (response as any).next_page;
            
            // Filter tasks with exact address matching
            tasks.forEach((task: AsanaTask) => {
              const taskText = `${task.name} ${task.notes || ''}`.toLowerCase();
              const addressLower = address.toLowerCase().trim();
              
              // Extract street number and name from search address
              const addressMatch = addressLower.match(/^(\d+)\s+(.+?)(?:\s+(?:st|street|ave|avenue|blvd|boulevard|rd|road|dr|drive|ln|lane|ct|court|pl|place|way)\.?)?$/i);
              
              if (addressMatch) {
                const [, streetNumber, streetName] = addressMatch;
                
                // Look for exact street number + street name combination in task text
                // More flexible pattern that allows for additional text around the address
                const exactAddressPattern = new RegExp(`\\b${streetNumber}\\s+${streetName.replace(/\s+/g, '\\s+')}(?:\\s+(?:st|street|ave|avenue|blvd|boulevard|rd|road|dr|drive|ln|lane|ct|court|pl|place|way)\.?)?\\b`, 'i');
                
                if (exactAddressPattern.test(taskText)) {
                  searchResults.add(task);
                }
              } else {
                // Enhanced fallback: try breaking down the address into smaller components
                const addressWords = addressLower.split(/\s+/);
                if (addressWords.length >= 2) {
                  // Look for the first number and any following words as potential matches
                  const streetNumber = addressWords.find(word => /^\d+$/.test(word));
                  if (streetNumber) {
                    // Create a more flexible search pattern
                    const addressParts = addressWords.slice(1).join('\\s+');
                    const flexiblePattern = new RegExp(`\\b${streetNumber}\\s+[\\w\\s]*${addressParts}[\\w\\s]*\\b`, 'i');
                    
                    if (flexiblePattern.test(taskText)) {
                      searchResults.add(task);
                    }
                  }
                }
                
                // Original fallback: if we can't parse the address, use full address match
                if (taskText.includes(addressLower)) {
                  searchResults.add(task);
                }
              }
            });
            
            // Check if there are more results using next_page token
            hasMore = !!nextPage && !!nextPage.offset;
            if (hasMore) {
              nextPageToken = nextPage.offset;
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

  async addComment(taskId: string, text: string): Promise<boolean> {
    try {
      await this.client.post(`/tasks/${taskId}/stories`, {
        data: {
          text: text
        }
      });
      return true;
    } catch (error) {
      console.error('Failed to add comment to Asana task:', error);
      return false;
    }
  }

  async findPreWalkTask(address: string, jobType: string): Promise<{
    task: AsanaTask | null;
    status: 'completed' | 'pending' | 'not_found';
    assignee?: string;
    completedAt?: string;
    dueDate?: string;
  }> {
    try {
      // Extract subdivision name from job type if available
      let subdivisionName = '';
      // Try multiple patterns to extract subdivision name
      const patterns = [
        /\d+\s+([A-Z\s]+?)[-\s](?:SLAB|BSMT|LVP|CPT|TILE)/,  // "1185 LAKEWOOD PRAIRIE-SLAB-LVP"
        /([A-Z\s]+?)[-\s](?:SLAB|BSMT|LVP|CPT|TILE)/,        // "LAKEWOOD PRAIRIE-SLAB-LVP" 
        /\d+\s+([A-Z\s]+?)$/,                                 // "1185 LAKEWOOD PRAIRIE"
        /([A-Z\s]+?)$/                                        // "LAKEWOOD PRAIRIE"
      ];
      
      for (const pattern of patterns) {
        const match = jobType.match(pattern);
        if (match && match[1]) {
          subdivisionName = match[1].trim();
          if (subdivisionName.length > 3) { // Minimum length check
            break;
          }
        }
      }
      
      // Use the same search logic that works in the order details page
      const addressTasks = await this.searchTasksByAddress(address, subdivisionName);
      
      // Pre-walk keywords to identify pre-walk tasks
      const preWalkKeywords = [
        'pre-walk', 'prewalk', 'pre walk', 'pre-inspection', 
        'walkthrough', 'walk-through', 'inspection', 'pre check'
      ];
      
      // Extract job type indicators from RFMS job name
      const jobTypeIndicators = this.extractJobTypeIndicators(jobType);
      
      // Filter for pre-walk tasks
      const preWalkTasks = addressTasks.filter((task: any) => {
        const taskName = task.name.toLowerCase();
        
        // Must contain pre-walk keywords
        const hasPreWalkKeyword = preWalkKeywords.some(keyword => 
          taskName.includes(keyword.toLowerCase())
        );
        
        if (!hasPreWalkKeyword) return false;
        
        // Must match job type indicators (LVP, CPT, TILE, etc.)
        if (jobTypeIndicators.length > 0) {
          const hasJobTypeMatch = jobTypeIndicators.some(indicator => 
            taskName.includes(indicator.toLowerCase())
          );
          return hasJobTypeMatch;
        }
        
        // If no job type indicators found, include all pre-walk tasks
        return true;
      });
      
      if (preWalkTasks.length === 0) {
        return {
          task: null,
          status: 'not_found'
        };
      }
      
      // Sort by most recent (by creation or due date)
      preWalkTasks.sort((a: any, b: any) => {
        const aDate = new Date(a.due_on || a.completed_at || 0).getTime();
        const bDate = new Date(b.due_on || b.completed_at || 0).getTime();
        return bDate - aDate; // Most recent first
      });
      
      const mostRecentTask = preWalkTasks[0];
      
      return {
        task: mostRecentTask,
        status: mostRecentTask.completed ? 'completed' : 'pending',
        assignee: mostRecentTask.assignee?.name,
        completedAt: (mostRecentTask as any).completed_at,
        dueDate: mostRecentTask.due_on || mostRecentTask.due_at
      };
      
    } catch (error) {
      console.error('Failed to find pre-walk task:', error);
      return {
        task: null,
        status: 'not_found'
      };
    }
  }

  private extractJobTypeIndicators(jobType: string): string[] {
    if (!jobType) return [];
    
    const indicators: string[] = [];
    const jobTypeUpper = jobType.toUpperCase();
    
    // Common job type indicators
    const jobTypePatterns = [
      'LVP', 'CPT', 'CARPET', 'TILE', 'HARDWOOD', 'LAMINATE', 
      'VINYL', 'PLANK', 'CERAMIC', 'PORCELAIN', 'STONE'
    ];
    
    jobTypePatterns.forEach(pattern => {
      if (jobTypeUpper.includes(pattern)) {
        indicators.push(pattern);
      }
    });
    
    // Extract abbreviations from job name (like "BSMT-LVP" -> "LVP")
    const abbreviationMatch = jobType.match(/([A-Z]{2,4})\b/g);
    if (abbreviationMatch) {
      indicators.push(...abbreviationMatch);
    }
    
    return Array.from(new Set(indicators)); // Remove duplicates
  }
}
