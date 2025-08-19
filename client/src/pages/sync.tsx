import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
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
  AlertTriangle
} from "lucide-react";
import { queryClient } from "@/lib/queryClient";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface SyncJobResult {
  success: boolean;
  jobId: string;
  orderNumber: string;
  subdivision?: string;
  jobType?: string;
  lotNumber?: string;
  asanaTaskId?: string;
  assignedTo?: string;
  error?: string;
}

interface SyncSummary {
  totalJobs: number;
  successfulSyncs: number;
  failedSyncs: number;
  skippedJobs: number;
  results: SyncJobResult[];
  startTime: string;
  endTime: string;
  duration: number;
}

interface SyncHealth {
  rfms: { connected: boolean; error?: string };
  asana: { connected: boolean; error?: string };
  database: { connected: boolean; error?: string };
}

export default function Sync() {
  const { toast } = useToast();
  const [syncDates, setSyncDates] = useState({
    startDate: "",
    endDate: ""
  });

  // Health status query
  const { data: health, isLoading: healthLoading } = useQuery<SyncHealth>({
    queryKey: ['/api/sync/status'],
    refetchInterval: 30000 // Refresh every 30 seconds
  });

  // Sync statistics query
  const { data: stats } = useQuery({
    queryKey: ['/api/sync/stats'],
    refetchInterval: 60000 // Refresh every minute
  });

  // Run sync mutation
  const runSyncMutation = useMutation({
    mutationFn: async (dateRange?: { startDate: string; endDate: string }) => {
      return apiRequest<SyncSummary>('/api/sync/run', {
        method: 'POST',
        body: dateRange
      });
    },
    onSuccess: (data) => {
      toast({
        title: "Sync completed",
        description: `Processed ${data.totalJobs} jobs: ${data.successfulSyncs} successful, ${data.failedSyncs} failed`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/sync/stats'] });
      queryClient.invalidateQueries({ queryKey: ['/api/activities'] });
    },
    onError: (error: any) => {
      toast({
        title: "Sync failed",
        description: error.message || "Unknown error occurred",
        variant: "destructive",
      });
    }
  });

  const handleRunSync = () => {
    const dateRange = syncDates.startDate && syncDates.endDate ? syncDates : undefined;
    runSyncMutation.mutate(dateRange);
  };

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

  return (
    <div className="container mx-auto p-4 sm:p-6 bg-gray-900 text-white min-h-screen">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold text-white">Sync Automation</h1>
          <p className="text-gray-300">
            Automated RFMS to Asana pre-walk task synchronization
          </p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 mb-6">
        {/* Health Status Cards */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">RFMS Connection</CardTitle>
            {health && getHealthIcon(health.rfms)}
          </CardHeader>
          <CardContent>
            <div className="flex justify-between items-center">
              {health && getHealthBadge(health.rfms.connected)}
              {healthLoading && <RefreshCw className="h-4 w-4 animate-spin" />}
            </div>
            {health?.rfms.error && (
              <p className="text-xs text-muted-foreground mt-1">{health.rfms.error}</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Asana Connection</CardTitle>
            {health && getHealthIcon(health.asana)}
          </CardHeader>
          <CardContent>
            <div className="flex justify-between items-center">
              {health && getHealthBadge(health.asana.connected)}
              {healthLoading && <RefreshCw className="h-4 w-4 animate-spin" />}
            </div>
            {health?.asana.error && (
              <p className="text-xs text-muted-foreground mt-1">{health.asana.error}</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Database</CardTitle>
            {health && getHealthIcon(health.database)}
          </CardHeader>
          <CardContent>
            <div className="flex justify-between items-center">
              {health && getHealthBadge(health.database.connected)}
              {healthLoading && <RefreshCw className="h-4 w-4 animate-spin" />}
            </div>
            {health?.database.error && (
              <p className="text-xs text-muted-foreground mt-1">{health.database.error}</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Sync Control Panel */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Play className="mr-2 h-5 w-5" />
              Run Sync
            </CardTitle>
            <CardDescription>
              Pull RFMS jobs and create Asana pre-walk tasks
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="startDate">Start Date (optional)</Label>
                <Input
                  id="startDate"
                  type="date"
                  value={syncDates.startDate}
                  onChange={(e) => setSyncDates(prev => ({ ...prev, startDate: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="endDate">End Date (optional)</Label>
                <Input
                  id="endDate"
                  type="date"
                  value={syncDates.endDate}
                  onChange={(e) => setSyncDates(prev => ({ ...prev, endDate: e.target.value }))}
                />
              </div>
            </div>

            <div className="pt-4">
              <Button 
                onClick={handleRunSync}
                disabled={runSyncMutation.isPending || !health?.rfms.connected || !health?.asana.connected}
                className="w-full"
              >
                {runSyncMutation.isPending ? (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    Running Sync...
                  </>
                ) : (
                  <>
                    <Play className="mr-2 h-4 w-4" />
                    Run Sync Now
                  </>
                )}
              </Button>
            </div>

            {(!health?.rfms.connected || !health?.asana.connected) && (
              <div className="flex items-center text-sm text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 p-3 rounded-md">
                <AlertTriangle className="mr-2 h-4 w-4" />
                Both RFMS and Asana connections must be active to run sync
              </div>
            )}
          </CardContent>
        </Card>

        {/* Sync Statistics */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Database className="mr-2 h-5 w-5" />
              Sync Statistics
            </CardTitle>
            <CardDescription>
              Recent sync performance metrics
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Total Syncs</span>
                <span className="font-medium">{stats?.totalSyncs || 0}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Success Rate</span>
                <span className="font-medium">{stats?.successRate || 0}%</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Avg Duration</span>
                <span className="font-medium">{stats?.averageDuration || 0}ms</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Sync Results */}
      {runSyncMutation.data && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center">
              <Clock className="mr-2 h-5 w-5" />
              Latest Sync Results
            </CardTitle>
            <CardDescription>
              Completed at {new Date(runSyncMutation.data.endTime).toLocaleString()}
              • Duration: {runSyncMutation.data.duration}ms
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div className="text-center p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <div className="text-2xl font-bold text-green-600">{runSyncMutation.data.successfulSyncs}</div>
                <div className="text-sm text-green-700 dark:text-green-400">Successful</div>
              </div>
              <div className="text-center p-4 bg-red-50 dark:bg-red-900/20 rounded-lg">
                <div className="text-2xl font-bold text-red-600">{runSyncMutation.data.failedSyncs}</div>
                <div className="text-sm text-red-700 dark:text-red-400">Failed</div>
              </div>
              <div className="text-center p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
                <div className="text-2xl font-bold text-yellow-600">{runSyncMutation.data.skippedJobs}</div>
                <div className="text-sm text-yellow-700 dark:text-yellow-400">Skipped</div>
              </div>
            </div>

            <Separator className="mb-4" />

            <div className="space-y-3 max-h-96 overflow-y-auto">
              {runSyncMutation.data.results.map((result, index) => (
                <div 
                  key={index}
                  className="flex items-center justify-between p-3 border rounded-lg"
                >
                  <div className="flex items-center space-x-3">
                    {result.success ? (
                      <CheckCircle className="h-4 w-4 text-green-600" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-red-600" />
                    )}
                    <div>
                      <div className="font-medium">{result.orderNumber}</div>
                      <div className="text-sm text-muted-foreground">
                        {result.subdivision && result.jobType && result.lotNumber 
                          ? `${result.subdivision} • ${result.jobType} • Lot ${result.lotNumber}`
                          : "Parsing failed"
                        }
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    {result.success && result.asanaTaskId && (
                      <div className="text-sm">
                        <Target className="inline mr-1 h-3 w-3" />
                        Task created
                      </div>
                    )}
                    {result.assignedTo && (
                      <div className="text-xs text-muted-foreground">
                        <User className="inline mr-1 h-3 w-3" />
                        {result.assignedTo}
                      </div>
                    )}
                    {result.error && (
                      <div className="text-xs text-red-600 max-w-xs truncate">
                        {result.error}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}