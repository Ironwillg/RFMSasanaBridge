import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { 
  AlertCircle,
  CheckCircle,
  Clock,
  Database,
  Play,
  RefreshCw,
  Calendar,
  User,
  Target,
  AlertTriangle,
  Settings,
  MapPin,
  Wrench,
  Users,
  Bell
} from "lucide-react";
import { queryClient } from "@/lib/queryClient";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface SyncHealth {
  rfms: { connected: boolean; error?: string };
  asana: { connected: boolean; error?: string };
  database: { connected: boolean; error?: string };
}

interface JobType {
  id: string;
  code: string;
  name: string;
  description?: string;
  dueDateOffset?: number;
  requiresPrewalk?: boolean;
  prewalkDaysInAdvance?: number;
  prewalkEstimatedDuration?: number;
  prewalkTaskTemplate?: string;
  prewalkInstructions?: string;
  isActive: boolean;
}

interface Contact {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  subdivision?: string;
  asanaUserId?: string;
  isActive: boolean;
}

interface AsanaSyncSettings {
  autoSync: boolean;
  syncInterval: number;
  defaultDueDateOffset: number;
  retryAttempts: number;
  errorNotifications: boolean;
  notificationEmail?: string;
  asanaWorkspace?: string;
  asanaProject?: string;
}

export default function AsanaSyncManagement() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("overview");

  // Health status query
  const { data: health, isLoading: healthLoading } = useQuery<SyncHealth>({
    queryKey: ['/api/sync/status'],
    refetchInterval: 30000
  });

  // Job types query
  const { data: jobTypes, isLoading: jobTypesLoading } = useQuery<JobType[]>({
    queryKey: ['/api/job-types']
  });

  // Contacts query
  const { data: contacts } = useQuery<Contact[]>({
    queryKey: ['/api/contacts']
  });

  // Sync statistics query
  const { data: stats } = useQuery({
    queryKey: ['/api/sync/stats'],
    refetchInterval: 60000
  });

  const [syncSettings, setSyncSettings] = useState<AsanaSyncSettings>({
    autoSync: true,
    syncInterval: 15,
    defaultDueDateOffset: 2,
    retryAttempts: 3,
    errorNotifications: true,
    notificationEmail: "",
    asanaWorkspace: "",
    asanaProject: ""
  });

  const [asanaCredentials, setAsanaCredentials] = useState({
    accessToken: ""
  });

  // Save Asana credentials mutation
  const saveAsanaConfigMutation = useMutation({
    mutationFn: async () => {
      return apiRequest('/api/configurations', 'POST', {
        provider: 'asana',
        credentials: {
          accessToken: asanaCredentials.accessToken
        }
      });
    },
    onSuccess: () => {
      toast({
        title: "Asana configuration saved",
        description: "Your Asana API credentials have been saved successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/configurations'] });
      queryClient.invalidateQueries({ queryKey: ['/api/sync/status'] });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to save configuration",
        description: error.message || "Unknown error occurred",
        variant: "destructive",
      });
    }
  });

  // Update job type mutation
  const updateJobTypeMutation = useMutation({
    mutationFn: async (jobType: Partial<JobType> & { id: string }) => {
      return apiRequest(`/api/job-types/${jobType.id}`, 'PATCH', jobType);
    },
    onSuccess: () => {
      toast({
        title: "Job type updated",
        description: "Pre-walk settings have been saved successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/job-types'] });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to update job type",
        description: error.message || "Unknown error occurred",
        variant: "destructive",
      });
    }
  });

  // Run sync mutation
  const runSyncMutation = useMutation({
    mutationFn: async (dateRange?: { startDate: string; endDate: string }) => {
      return apiRequest('/api/sync/run', 'POST', dateRange);
    },
    onSuccess: (data: any) => {
      toast({
        title: "Sync completed",
        description: `Processed ${data.totalJobs} jobs: ${data.successfulSyncs} successful, ${data.failedSyncs} failed`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/sync/stats'] });
    },
    onError: (error: any) => {
      toast({
        title: "Sync failed",
        description: error.message || "Unknown error occurred",
        variant: "destructive",
      });
    }
  });

  const getHealthIcon = (service: { connected: boolean; error?: string }) => {
    if (service.connected) {
      return <CheckCircle className="h-5 w-5 text-green-600" />;
    }
    return <AlertCircle className="h-5 w-5 text-red-600" />;
  };

  const getHealthBadge = (connected: boolean) => {
    return (
      <Badge variant={connected ? "default" : "destructive"}>
        {connected ? "Connected" : "Disconnected"}
      </Badge>
    );
  };

  const handlePrewalkToggle = (jobType: JobType, enabled: boolean) => {
    updateJobTypeMutation.mutate({
      id: jobType.id,
      requiresPrewalk: enabled
    });
  };

  const handlePrewalkSettingUpdate = (jobType: JobType, field: string, value: any) => {
    updateJobTypeMutation.mutate({
      id: jobType.id,
      [field]: value
    });
  };

  return (
    <div className="container mx-auto p-4 sm:p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold">Asana Sync Management</h1>
          <p className="text-muted-foreground">
            Centralized management for all Asana synchronization settings
          </p>
        </div>
        <div className="flex gap-2">
          <Button 
            onClick={() => runSyncMutation.mutate(undefined)}
            disabled={runSyncMutation.isPending}
            className="flex items-center gap-2"
          >
            {runSyncMutation.isPending ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            Run Sync Now
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="connection">Connection</TabsTrigger>
          <TabsTrigger value="prewalk">Pre-walk Tasks</TabsTrigger>
          <TabsTrigger value="assignments">Assignments</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          {/* System Health */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    {getHealthIcon(health?.rfms || { connected: false })}
                    <span className="font-medium">RFMS Connection</span>
                  </div>
                  {getHealthBadge(health?.rfms?.connected || false)}
                </div>
                {health?.rfms?.error && (
                  <p className="text-sm text-red-600 mt-2">{health.rfms.error}</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    {getHealthIcon(health?.asana || { connected: false })}
                    <span className="font-medium">Asana Connection</span>
                  </div>
                  {getHealthBadge(health?.asana?.connected || false)}
                </div>
                {health?.asana?.error && (
                  <p className="text-sm text-red-600 mt-2">{health.asana.error}</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    {getHealthIcon(health?.database || { connected: false })}
                    <span className="font-medium">Database</span>
                  </div>
                  {getHealthBadge(health?.database?.connected || false)}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Sync Statistics */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="h-5 w-5" />
                Sync Statistics
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold">{stats?.totalSyncs || 0}</div>
                  <div className="text-sm text-muted-foreground">Total Syncs</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">{stats?.successRate || 0}%</div>
                  <div className="text-sm text-muted-foreground">Success Rate</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold">{stats?.averageDuration || 0}ms</div>
                  <div className="text-sm text-muted-foreground">Avg Duration</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Connection Tab */}
        <TabsContent value="connection" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Asana API Configuration</CardTitle>
              <CardDescription>
                Configure your Asana API credentials and workspace settings
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="asana-token">Personal Access Token</Label>
                <Input
                  id="asana-token"
                  type="password"
                  placeholder="Enter your Asana personal access token"
                  value={asanaCredentials.accessToken}
                  onChange={(e) =>
                    setAsanaCredentials({ ...asanaCredentials, accessToken: e.target.value })
                  }
                />
                <p className="text-sm text-gray-500 mt-1">
                  Generate a personal access token in your Asana account settings.
                </p>
              </div>
              
              <div>
                <Label htmlFor="asana-workspace">Workspace ID (Optional)</Label>
                <Input
                  id="asana-workspace"
                  placeholder="Asana workspace ID"
                  value={syncSettings.asanaWorkspace}
                  onChange={(e) => setSyncSettings({...syncSettings, asanaWorkspace: e.target.value})}
                />
              </div>

              <div>
                <Label htmlFor="asana-project">Default Project ID (Optional)</Label>
                <Input
                  id="asana-project"
                  placeholder="Default Asana project ID for new tasks"
                  value={syncSettings.asanaProject}
                  onChange={(e) => setSyncSettings({...syncSettings, asanaProject: e.target.value})}
                />
              </div>

              <Button 
                onClick={() => saveAsanaConfigMutation.mutate()}
                disabled={!asanaCredentials.accessToken || saveAsanaConfigMutation.isPending}
              >
                {saveAsanaConfigMutation.isPending ? "Saving..." : "Save Asana Configuration"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Pre-walk Tasks Tab */}
        <TabsContent value="prewalk" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Wrench className="h-5 w-5" />
                Pre-walk Task Configuration
              </CardTitle>
              <CardDescription>
                Configure which job types require pre-walk tasks and their settings
              </CardDescription>
            </CardHeader>
            <CardContent>
              {jobTypesLoading ? (
                <div className="flex items-center justify-center py-8">
                  <RefreshCw className="h-6 w-6 animate-spin" />
                </div>
              ) : (
                <div className="space-y-4">
                  {jobTypes?.map((jobType) => (
                    <Card key={jobType.id} className="border-l-4 border-l-blue-500">
                      <CardContent className="p-4">
                        <div className="space-y-4">
                          {/* Job Type Header */}
                          <div className="flex items-center justify-between">
                            <div>
                              <h3 className="font-medium">{jobType.name}</h3>
                              <p className="text-sm text-muted-foreground">{jobType.description}</p>
                            </div>
                            <Switch
                              checked={jobType.requiresPrewalk ?? true}
                              onCheckedChange={(checked) => handlePrewalkToggle(jobType, checked)}
                            />
                          </div>

                          {/* Pre-walk Settings (only show if enabled) */}
                          {jobType.requiresPrewalk && (
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-gray-50 rounded-lg">
                              <div>
                                <Label>Days in Advance</Label>
                                <Input
                                  type="number"
                                  value={jobType.prewalkDaysInAdvance || 7}
                                  onChange={(e) => handlePrewalkSettingUpdate(jobType, 'prewalkDaysInAdvance', parseInt(e.target.value))}
                                  className="mt-1"
                                />
                              </div>
                              <div>
                                <Label>Duration (minutes)</Label>
                                <Input
                                  type="number"
                                  value={jobType.prewalkEstimatedDuration || 30}
                                  onChange={(e) => handlePrewalkSettingUpdate(jobType, 'prewalkEstimatedDuration', parseInt(e.target.value))}
                                  className="mt-1"
                                />
                              </div>
                              <div>
                                <Label>Due Date Offset (days)</Label>
                                <Input
                                  type="number"
                                  value={jobType.dueDateOffset || 2}
                                  onChange={(e) => handlePrewalkSettingUpdate(jobType, 'dueDateOffset', parseInt(e.target.value))}
                                  className="mt-1"
                                />
                              </div>
                              <div className="md:col-span-3">
                                <Label>Task Template</Label>
                                <Input
                                  value={jobType.prewalkTaskTemplate || ""}
                                  onChange={(e) => handlePrewalkSettingUpdate(jobType, 'prewalkTaskTemplate', e.target.value)}
                                  placeholder="Pre-walk for {jobType} at {subdivision} Lot {lotNumber}"
                                  className="mt-1"
                                />
                              </div>
                              <div className="md:col-span-3">
                                <Label>Instructions</Label>
                                <Textarea
                                  value={jobType.prewalkInstructions || ""}
                                  onChange={(e) => handlePrewalkSettingUpdate(jobType, 'prewalkInstructions', e.target.value)}
                                  placeholder="Instructions for the pre-walk task..."
                                  className="mt-1"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Assignments Tab */}
        <TabsContent value="assignments" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Task Assignment Rules
              </CardTitle>
              <CardDescription>
                Configure how pre-walk tasks are assigned to team members
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {contacts?.filter(c => c.asanaUserId).map((contact) => (
                  <div key={contact.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center gap-3">
                      <User className="h-8 w-8 p-2 bg-blue-100 rounded-full" />
                      <div>
                        <h3 className="font-medium">{contact.name}</h3>
                        <p className="text-sm text-muted-foreground">
                          {contact.subdivision && `Subdivision: ${contact.subdivision}`}
                          {contact.company && ` • Company: ${contact.company}`}
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline">
                      Asana User: {contact.asanaUserId}
                    </Badge>
                  </div>
                )) || (
                  <p className="text-muted-foreground text-center py-8">
                    No contacts with Asana user IDs configured. Add Asana user IDs to contacts to enable automatic task assignment.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Settings Tab */}
        <TabsContent value="settings" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5" />
                Sync Settings
              </CardTitle>
              <CardDescription>
                Configure automatic sync behavior and notifications
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <Label>Automatic Sync</Label>
                  <p className="text-sm text-gray-500">
                    Enable automatic synchronization at regular intervals
                  </p>
                </div>
                <Switch 
                  checked={syncSettings.autoSync}
                  onCheckedChange={(checked) => setSyncSettings({...syncSettings, autoSync: checked})}
                />
              </div>
              
              <Separator />
              
              <div>
                <Label htmlFor="sync-interval">Sync Interval (minutes)</Label>
                <Input
                  id="sync-interval"
                  type="number"
                  value={syncSettings.syncInterval}
                  onChange={(e) => setSyncSettings({...syncSettings, syncInterval: parseInt(e.target.value)})}
                  className="w-24"
                />
                <p className="text-sm text-gray-500 mt-1">
                  How often to run automatic synchronization
                </p>
              </div>
              
              <div>
                <Label htmlFor="retry-attempts">Retry Attempts</Label>
                <Input
                  id="retry-attempts"
                  type="number"
                  value={syncSettings.retryAttempts}
                  onChange={(e) => setSyncSettings({...syncSettings, retryAttempts: parseInt(e.target.value)})}
                  className="w-24"
                />
                <p className="text-sm text-gray-500 mt-1">
                  Number of retry attempts for failed API calls
                </p>
              </div>

              <Separator />

              <div className="flex items-center justify-between">
                <div>
                  <Label>Error Notifications</Label>
                  <p className="text-sm text-gray-500">
                    Send email notifications for sync errors
                  </p>
                </div>
                <Switch 
                  checked={syncSettings.errorNotifications}
                  onCheckedChange={(checked) => setSyncSettings({...syncSettings, errorNotifications: checked})}
                />
              </div>

              {syncSettings.errorNotifications && (
                <div>
                  <Label htmlFor="notification-email">Notification Email</Label>
                  <Input
                    id="notification-email"
                    type="email"
                    value={syncSettings.notificationEmail}
                    onChange={(e) => setSyncSettings({...syncSettings, notificationEmail: e.target.value})}
                    placeholder="admin@company.com"
                  />
                </div>
              )}

              <Button className="w-full">Save Sync Settings</Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}