import { apiRequest } from "./queryClient";

export const api = {
  // Dashboard
  getDashboardStats: () => fetch('/api/dashboard/stats').then(res => res.json()),
  
  // Activities
  getActivities: (limit?: number) => 
    fetch(`/api/activities${limit ? `?limit=${limit}` : ''}`).then(res => res.json()),
  
  // Sync mappings
  getSyncMappings: () => fetch('/api/sync-mappings').then(res => res.json()),
  createSyncMapping: (data: any) => apiRequest('/api/sync-mappings', 'POST', data),
  updateSyncMapping: (id: string, data: any) => apiRequest(`/api/sync-mappings/${id}`, 'PUT', data),
  deleteSyncMapping: (id: string) => apiRequest(`/api/sync-mappings/${id}`, 'DELETE'),
  
  // API configurations
  getConfigurations: () => fetch('/api/configurations').then(res => res.json()),
  createConfiguration: (data: any) => apiRequest('/api/configurations', 'POST', data),
  updateConfiguration: (id: string, data: any) => apiRequest(`/api/configurations/${id}`, 'PUT', data),
  
  // Sync operations
  runManualSync: () => apiRequest('/api/sync/manual', 'POST'),
  testConnections: () => apiRequest('/api/sync/test-connections', 'POST'),
  
  // Connection status
  getConnectionStatus: () => fetch('/api/connection-status').then(res => res.json()),
  
  // Initialize
  initialize: () => fetch('/api/init').then(res => res.json()),

  // RFMS API Testing
  testRfmsConnection: (data: { apiKey: string; baseUrl?: string }) =>
    apiRequest('/api/rfms/test-connection', 'POST', data),
  
  testRfmsJobs: (data: { apiKey: string; baseUrl?: string; startDate?: string; endDate?: string }) =>
    apiRequest('/api/rfms/test-jobs', 'POST', data),
};
