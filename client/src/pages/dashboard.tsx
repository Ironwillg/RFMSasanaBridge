import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { StatusOverview } from "@/components/dashboard/status-overview";
import { RecentActivity } from "@/components/dashboard/recent-activity";
import { SyncMappings } from "@/components/dashboard/sync-mappings";
import { QuickActions } from "@/components/dashboard/quick-actions";
import { ConnectionStatus } from "@/components/dashboard/connection-status";
import { ConfigurationPreview } from "@/components/dashboard/configuration-preview";

export default function Dashboard() {
  // Initialize the sync service when the dashboard loads
  useQuery({
    queryKey: ['/api/init'],
    queryFn: api.initialize,
    staleTime: Infinity, // Only run once
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 bg-gray-900 text-white min-h-screen">
      <StatusOverview />
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <RecentActivity />
          <SyncMappings />
        </div>

        <div className="space-y-8">
          <QuickActions />
          <ConnectionStatus />
          <ConfigurationPreview />
        </div>
      </div>
    </div>
  );
}
