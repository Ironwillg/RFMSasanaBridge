import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { FolderSync, CheckCircle, AlertTriangle, BarChart3, TrendingUp, ArrowDown } from "lucide-react";

export function StatusOverview() {
  const { data: stats, isLoading } = useQuery({
    queryKey: ['/api/dashboard/stats'],
    queryFn: api.getDashboardStats,
    refetchInterval: 60000, // Refresh every minute
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {[...Array(4)].map((_, i) => (
          <Card key={i} className="animate-pulse">
            <CardContent className="p-6">
              <div className="h-20 bg-gray-200 rounded"></div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const cards = [
    {
      title: "Active Syncs",
      value: stats?.activeSyncs || 0,
      icon: FolderSync,
      iconBg: "bg-blue-100",
      iconColor: "text-blue-600",
      trend: "+12% from last week",
      trendIcon: TrendingUp,
      trendColor: "text-green-600",
    },
    {
      title: "Today's Updates",
      value: stats?.todayUpdates || 0,
      icon: CheckCircle,
      iconBg: "bg-green-100",
      iconColor: "text-green-600",
      trend: "Last sync: 2 minutes ago",
      trendColor: "text-gray-600",
    },
    {
      title: "Failed Syncs",
      value: stats?.failedSyncs || 0,
      icon: AlertTriangle,
      iconBg: "bg-red-100",
      iconColor: "text-red-600",
      trend: stats?.failedSyncs > 0 ? "Requires attention" : "All systems normal",
      trendIcon: stats?.failedSyncs > 0 ? ArrowDown : undefined,
      trendColor: stats?.failedSyncs > 0 ? "text-red-600" : "text-gray-600",
    },
    {
      title: "API Calls Today",
      value: stats?.apiCalls || 0,
      icon: BarChart3,
      iconBg: "bg-purple-100",
      iconColor: "text-purple-600",
      trend: "Rate limit: 78% used",
      trendColor: "text-gray-600",
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
      {cards.map((card, index) => (
        <Card key={index} className="shadow-sm border border-gray-200">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">{card.title}</p>
                <p className="text-2xl font-bold text-gray-900">{card.value.toLocaleString()}</p>
              </div>
              <div className={`w-12 h-12 ${card.iconBg} rounded-lg flex items-center justify-center`}>
                <card.icon className={`${card.iconColor} text-xl`} size={20} />
              </div>
            </div>
            <div className="mt-4">
              <span className={`inline-flex items-center text-sm ${card.trendColor}`}>
                {card.trendIcon && <card.trendIcon size={12} className="mr-1" />}
                {card.trend}
              </span>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
