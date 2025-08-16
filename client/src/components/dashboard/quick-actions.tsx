import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FolderSync, Wifi, FileText, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";

export function QuickActions() {
  const { toast } = useToast();

  const manualSyncMutation = useMutation({
    mutationFn: api.runManualSync,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/dashboard/stats'] });
      queryClient.invalidateQueries({ queryKey: ['/api/activities'] });
      toast({
        title: "FolderSync Complete",
        description: `Successfully synced ${data.success} items. ${data.failed} failed.`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "FolderSync Failed",
        description: error.message || "Manual sync failed",
        variant: "destructive",
      });
    },
  });

  const testConnectionMutation = useMutation({
    mutationFn: api.testConnections,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/connection-status'] });
      const rfmsStatus = data.rfms ? "✓" : "✗";
      const asanaStatus = data.asana ? "✓" : "✗";
      toast({
        title: "Connection Test Complete",
        description: `RFMS: ${rfmsStatus} | Asana: ${asanaStatus}`,
        variant: data.rfms && data.asana ? "default" : "destructive",
      });
    },
    onError: () => {
      toast({
        title: "Connection Test Failed",
        description: "Unable to test API connections",
        variant: "destructive",
      });
    },
  });

  return (
    <Card className="shadow-sm border border-gray-200">
      <CardHeader>
        <CardTitle className="text-lg font-semibold text-gray-900">
          Quick Actions
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <Button
          className="w-full bg-blue-600 hover:bg-blue-700"
          onClick={() => manualSyncMutation.mutate()}
          disabled={manualSyncMutation.isPending}
        >
          {manualSyncMutation.isPending ? (
            <Loader2 size={16} className="mr-2 animate-spin" />
          ) : (
            <FolderSync size={16} className="mr-2" />
          )}
          {manualSyncMutation.isPending ? "Syncing..." : "Run Manual FolderSync"}
        </Button>
        
        <Button
          variant="outline"
          className="w-full"
          onClick={() => testConnectionMutation.mutate()}
          disabled={testConnectionMutation.isPending}
        >
          {testConnectionMutation.isPending ? (
            <Loader2 size={16} className="mr-2 animate-spin" />
          ) : (
            <Wifi size={16} className="mr-2" />
          )}
          {testConnectionMutation.isPending ? "Testing..." : "Test API Connections"}
        </Button>
        
        <Button variant="outline" className="w-full">
          <FileText size={16} className="mr-2" />
          View Detailed Logs
        </Button>
      </CardContent>
    </Card>
  );
}
