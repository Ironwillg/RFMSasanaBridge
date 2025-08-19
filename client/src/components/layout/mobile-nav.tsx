import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Menu, X, FolderSync, Database, Settings, FileText, Users, Building, Cog, RefreshCw, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

interface NavItem {
  path: string;
  label: string;
  icon: React.ComponentType<{ size?: number }>;
}

const navItems: NavItem[] = [
  { path: "/", label: "Dashboard", icon: Database },
  { path: "/configuration", label: "Configuration", icon: Settings },
  { path: "/contacts", label: "Contacts", icon: Users },
  { path: "/subdivisions", label: "Subdivisions", icon: Building },
  { path: "/job-types", label: "Job Types", icon: Cog },
  { path: "/sync", label: "Sync Automation", icon: RefreshCw },
  { path: "/parsing-test", label: "Parser Test", icon: Target },
  { path: "/logs", label: "Logs", icon: FileText },
];

export function MobileNav() {
  const [location] = useLocation();
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="sm" className="md:hidden">
          <Menu size={20} />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-80 bg-gray-900 dark:bg-gray-900 border-gray-800">
        <SheetHeader>
          <SheetTitle className="flex items-center text-white">
            <div className="w-8 h-8 bg-cyan-500 rounded-lg flex items-center justify-center mr-3">
              <FolderSync className="text-white text-sm" size={16} />
            </div>
            RFMS-Asana Sync
          </SheetTitle>
        </SheetHeader>
        <div className="mt-6 space-y-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                href={item.path}
                onClick={() => setOpen(false)}
                className={`flex items-center space-x-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  location === item.path
                    ? "bg-cyan-500 text-white"
                    : "text-gray-300 hover:text-white hover:bg-gray-800"
                }`}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </SheetContent>
    </Sheet>
  );
}