import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";

export function ConfigurationPreview() {
  return (
    <Card className="shadow-sm border border-gray-200">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold text-gray-900">
            Configuration
          </CardTitle>
          <Link href="/configuration">
            <Button variant="ghost" size="sm" className="text-blue-600 hover:text-blue-700">
              Edit Settings
            </Button>
          </Link>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div>
          <p className="text-sm font-medium text-gray-900">Sync Frequency</p>
          <p className="text-sm text-gray-500">Every 15 minutes</p>
        </div>
        <div>
          <p className="text-sm font-medium text-gray-900">Default Due Date Offset</p>
          <p className="text-sm text-gray-500">+2 business days</p>
        </div>
        <div>
          <p className="text-sm font-medium text-gray-900">Error Notifications</p>
          <p className="text-sm text-gray-500">Email + Dashboard</p>
        </div>
        <div>
          <p className="text-sm font-medium text-gray-900">Retry Attempts</p>
          <p className="text-sm text-gray-500">3 attempts with backoff</p>
        </div>
      </CardContent>
    </Card>
  );
}
