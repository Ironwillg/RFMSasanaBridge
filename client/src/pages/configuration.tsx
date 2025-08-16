import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";

export default function Configuration() {
  const { toast } = useToast();
  const [rfmsCredentials, setRfmsCredentials] = useState({ apiKey: "" });
  const [asanaCredentials, setAsanaCredentials] = useState({ accessToken: "" });

  const { data: configurations } = useQuery({
    queryKey: ['/api/configurations'],
    queryFn: api.getConfigurations,
  });

  const createConfigMutation = useMutation({
    mutationFn: api.createConfiguration,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/configurations'] });
      toast({
        title: "Success",
        description: "Configuration saved successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save configuration",
        variant: "destructive",
      });
    },
  });

  const saveRfmsConfig = () => {
    createConfigMutation.mutate({
      provider: "rfms",
      credentials: rfmsCredentials,
      baseUrl: "https://api2docs.rfms.online",
      isActive: true,
    });
  };

  const saveAsanaConfig = () => {
    createConfigMutation.mutate({
      provider: "asana",
      credentials: asanaCredentials,
      baseUrl: "https://app.asana.com/api/1.0",
      isActive: true,
    });
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Configuration</h1>
        <p className="text-gray-600 mt-2">
          Configure API credentials and sync settings for RFMS and Asana integration.
        </p>
      </div>

      <div className="space-y-8">
        {/* RFMS Configuration */}
        <Card>
          <CardHeader>
            <CardTitle>RFMS Schedule Pro API</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="rfms-api-key">API Key</Label>
              <Input
                id="rfms-api-key"
                type="password"
                placeholder="Enter your RFMS API key"
                value={rfmsCredentials.apiKey}
                onChange={(e) =>
                  setRfmsCredentials({ ...rfmsCredentials, apiKey: e.target.value })
                }
              />
              <p className="text-sm text-gray-500 mt-1">
                Contact your RFMS Client Success Manager for API credentials.
              </p>
            </div>
            <div>
              <Label htmlFor="rfms-base-url">Base URL</Label>
              <Input
                id="rfms-base-url"
                defaultValue="https://api2docs.rfms.online"
                disabled
              />
            </div>
            <Button onClick={saveRfmsConfig} disabled={!rfmsCredentials.apiKey}>
              Save RFMS Configuration
            </Button>
          </CardContent>
        </Card>

        {/* Asana Configuration */}
        <Card>
          <CardHeader>
            <CardTitle>Asana API</CardTitle>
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
              <Label htmlFor="asana-base-url">Base URL</Label>
              <Input
                id="asana-base-url"
                defaultValue="https://app.asana.com/api/1.0"
                disabled
              />
            </div>
            <Button onClick={saveAsanaConfig} disabled={!asanaCredentials.accessToken}>
              Save Asana Configuration
            </Button>
          </CardContent>
        </Card>

        {/* Sync Settings */}
        <Card>
          <CardHeader>
            <CardTitle>Sync Settings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <Label>Automatic Sync</Label>
                <p className="text-sm text-gray-500">
                  Enable automatic synchronization every 15 minutes
                </p>
              </div>
              <Switch defaultChecked />
            </div>
            
            <Separator />
            
            <div>
              <Label htmlFor="due-date-offset">Default Due Date Offset (days)</Label>
              <Input
                id="due-date-offset"
                type="number"
                defaultValue="2"
                className="w-24"
              />
              <p className="text-sm text-gray-500 mt-1">
                Number of days to add to RFMS scheduled date for Asana due date
              </p>
            </div>
            
            <div>
              <Label htmlFor="retry-attempts">Retry Attempts</Label>
              <Input
                id="retry-attempts"
                type="number"
                defaultValue="3"
                className="w-24"
              />
              <p className="text-sm text-gray-500 mt-1">
                Number of retry attempts for failed API calls
              </p>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <Label>Error Notifications</Label>
                <p className="text-sm text-gray-500">
                  Send email notifications for sync errors
                </p>
              </div>
              <Switch defaultChecked />
            </div>

            <Button className="w-full">Save Sync Settings</Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
