import { apiRequest } from "./queryClient";

export const api = {
  // Dashboard
  getDashboardStats: () => fetch('/api/dashboard/stats').then(res => res.json()),
  
  // Activities
  getActivities: (limit?: number) => 
    fetch(`/api/activities${limit ? `?limit=${limit}` : ''}`).then(res => res.json()),
  
  // Sync mappings
  getSyncMappings: () => fetch('/api/sync-mappings').then(res => res.json()),
  createSyncMapping: (data: any) => apiRequest('POST', '/api/sync-mappings', data),
  updateSyncMapping: (id: string, data: any) => apiRequest('PUT', `/api/sync-mappings/${id}`, data),
  deleteSyncMapping: (id: string) => apiRequest('DELETE', `/api/sync-mappings/${id}`),
  
  // API configurations
  getConfigurations: () => fetch('/api/configurations').then(res => res.json()),
  createConfiguration: (data: any) => apiRequest('POST', '/api/configurations', data),
  updateConfiguration: (id: string, data: any) => apiRequest('PUT', `/api/configurations/${id}`, data),
  
  // Sync operations
  runManualSync: () => apiRequest('POST', '/api/sync/manual'),
  testConnections: () => apiRequest('POST', '/api/sync/test-connections'),
  
  // Connection status
  getConnectionStatus: () => fetch('/api/connection-status').then(res => res.json()),
  
  // Initialize
  initialize: () => fetch('/api/init').then(res => res.json()),

  // RFMS API Testing
  testRfmsConnection: (data: { apiKey: string; baseUrl?: string }) =>
    apiRequest('POST', '/api/rfms/test-connection', data),
  
  testRfmsJobs: (data: { apiKey: string; baseUrl?: string; startDate?: string; endDate?: string }) =>
    apiRequest('POST', '/api/rfms/test-jobs', data),
};
