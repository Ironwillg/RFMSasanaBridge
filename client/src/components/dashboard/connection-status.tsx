import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Database, CheckCircle2 } from "lucide-react";

export function ConnectionStatus() {
  const { data: status } = useQuery({
    queryKey: ['/api/connection-status'],
    queryFn: api.getConnectionStatus,
    refetchInterval: 30000, // Check every 30 seconds
  });

  const formatLastCheck = (dateString?: string) => {
    if (!dateString) return "Never";
    
    const now = new Date();
    const date = new Date(dateString);
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
    
    if (diffInSeconds < 60) return `${diffInSeconds} seconds ago`;
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)} minutes ago`;
    if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)} hours ago`;
    
    return `${Math.floor(diffInSeconds / 86400)} days ago`;
  };

  const connections = [
    {
      name: "RFMS API",
      url: status?.rfms?.url || "api2docs.rfms.online",
      connected: status?.rfms?.connected,
      lastCheck: status?.rfms?.lastCheck,
      icon: Database,
      iconBg: "bg-blue-100",
      iconColor: "text-blue-600",
    },
    {
      name: "Asana API",
      url: status?.asana?.url || "app.asana.com",
      connected: status?.asana?.connected,
      lastCheck: status?.asana?.lastCheck,
      icon: CheckCircle2,
      iconBg: "bg-red-100",
      iconColor: "text-red-600",
    },
  ];

  return (
    <Card className="shadow-sm border border-gray-200">
      <CardHeader>
        <CardTitle className="text-lg font-semibold text-gray-900">
          Connection Status
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {connections.map((connection, index) => (
          <div key={index} className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className={`w-8 h-8 ${connection.iconBg} rounded-lg flex items-center justify-center`}>
                <connection.icon className={`${connection.iconColor} text-sm`} size={16} />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900">{connection.name}</p>
                <p className="text-xs text-gray-500">{connection.url}</p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <div className={`w-2 h-2 rounded-full ${
                connection.connected ? 'bg-green-500' : 'bg-red-500'
              }`} />
              <span className={`text-sm ${
                connection.connected ? 'text-green-600' : 'text-red-600'
              }`}>
                {connection.connected ? 'Connected' : 'Disconnected'}
              </span>
            </div>
          </div>
        ))}

        <div className="pt-4 border-t border-gray-200">
          <div className="text-xs text-gray-500 space-y-1">
            <p>Last health check: {formatLastCheck(status?.rfms?.lastCheck)}</p>
            <p>Uptime: 99.8% (30 days)</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
