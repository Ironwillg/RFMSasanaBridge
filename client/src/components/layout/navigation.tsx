import { Link, useLocation } from "wouter";
import { FolderSync, Database, Settings, FileText, Bell, Cog, Users, Building, Target, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { MobileNav } from "./mobile-nav";

export function Navigation() {
  const [location] = useLocation();
  
  const { data: connectionStatus } = useQuery({
    queryKey: ['/api/connection-status'],
    queryFn: api.getConnectionStatus,
    refetchInterval: 30000, // Check every 30 seconds
  });

  const isConnected = connectionStatus?.rfms?.connected && connectionStatus?.asana?.connected;

  const navItems = [
    { path: "/", label: "Dashboard", icon: Database },
    { path: "/configuration", label: "Configuration", icon: Settings },
    // FolderSync Mappings functionality moved to subdivisions table
    { path: "/contacts", label: "Contacts", icon: Users },
    { path: "/subdivisions", label: "Subdivisions", icon: Building },
    { path: "/job-types", label: "Job Types", icon: Cog },
    { path: "/sync", label: "Sync Automation", icon: RefreshCw },
    { path: "/parsing-test", label: "Parser Test", icon: Target },
    { path: "/live-test", label: "Live RFMS Test", icon: FileText },
    { path: "/logs", label: "Logs", icon: FileText },
  ];

  return (
    <nav className="bg-white border-b border-gray-200 px-4 sm:px-6 py-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <FolderSync className="text-white text-sm" size={16} />
            </div>
            <h1 className="text-xl font-semibold text-gray-900 hidden sm:block">RFMS-Asana Sync</h1>
            <h1 className="text-lg font-semibold text-gray-900 sm:hidden">Sync</h1>
          </div>
          <div className="hidden lg:flex space-x-6">
            {navItems.map((item) => (
              <Link
                key={item.path}
                href={item.path}
                className={`font-medium pb-1 transition-colors ${
                  location === item.path
                    ? "text-blue-600 border-b-2 border-blue-600"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
        <div className="flex items-center space-x-4">
          <div className="hidden sm:flex items-center space-x-2 text-sm text-gray-600">
            <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
            <span className="hidden md:inline">{isConnected ? 'Connected' : 'Disconnected'}</span>
          </div>
          <div className="hidden sm:flex items-center space-x-2">
            <Button variant="ghost" size="sm" className="text-gray-600 hover:text-gray-900">
              <Bell size={18} />
            </Button>
            <Button variant="ghost" size="sm" className="text-gray-600 hover:text-gray-900">
              <Cog size={18} />
            </Button>
          </div>
          <MobileNav />
        </div>
      </div>
    </nav>
  );
}
