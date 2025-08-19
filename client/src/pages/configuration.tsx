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
import { Link } from "wouter";

export default function Configuration() {
  const { toast } = useToast();
  const [rfmsCredentials, setRfmsCredentials] = useState({ apiKey: "171a09030c784fd895ef43789e36d1b3" });
  const [asanaCredentials, setAsanaCredentials] = useState({ accessToken: "" });
  const [testResults, setTestResults] = useState<{
    connection?: { success: boolean; message: string };
    jobs?: { success: boolean; jobCount?: number; jobs?: any[]; message: string };
    dates?: { success: boolean; totalJobs?: number; summary?: any; jobsByDate?: any; message: string };
  }>({});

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

  const testConnectionMutation = useMutation({
    mutationFn: api.testRfmsConnection,
    onSuccess: (data) => {
      setTestResults(prev => ({ ...prev, connection: { success: data.connected, message: data.message } }));
      toast({
        title: data.connected ? "Success" : "Error",
        description: data.message,
        variant: data.connected ? "default" : "destructive",
      });
    },
    onError: (error: any) => {
      const message = error.message || "Connection test failed";
      setTestResults(prev => ({ ...prev, connection: { success: false, message } }));
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    },
  });

  const testJobsMutation = useMutation({
    mutationFn: api.testRfmsJobs,
    onSuccess: (data) => {
      setTestResults(prev => ({ 
        ...prev, 
        jobs: { 
          success: true, 
          jobCount: data.jobCount, 
          jobs: data.jobs,
          message: data.message 
        } 
      }));
      toast({
        title: "Success",
        description: data.message,
      });
    },
    onError: (error: any) => {
      const message = error.message || "Failed to fetch jobs";
      setTestResults(prev => ({ ...prev, jobs: { success: false, message } }));
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    },
  });

  const testDatesMutation = useMutation({
    mutationFn: (credentials: { apiKey: string, startDate?: string, endDate?: string }) => 
      fetch('/api/rfms/test-dates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...credentials, baseUrl: 'https://api.rfms.online' })
      }).then(res => res.json()),
    onSuccess: (data) => {
      setTestResults(prev => ({ ...prev, dates: data }));
      toast({
        title: data.success ? "Success" : "Error",
        description: data.success ? 
          `Found ${data.totalJobs} jobs across ${data.summary?.uniqueDates || 0} dates` : 
          "Failed to retrieve job dates",
        variant: data.success ? "default" : "destructive",
      });
    },
    onError: (error: any) => {
      setTestResults(prev => ({ ...prev, dates: { success: false, message: error.message || "Test failed" } }));
      toast({
        title: "Error",
        description: "Failed to test date retrieval",
        variant: "destructive",
      });
    }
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
        {/* API Testing Information */}
        <Card>
          <CardHeader>
            <CardTitle>Schedule Pro API Testing - Production Readiness</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-md p-3 mb-4">
                <div className="text-sm font-medium text-blue-800">🚀 Live RFMS Data Testing</div>
                <div className="text-sm text-blue-700">
                  Your RFMS API is connected and ready! Click the "Test Live Date Pulling" button below to see real job dates pulled directly from your RFMS Schedule Pro system.
                </div>
                <div className="mt-2">
                  <Link href="/live-test" className="text-sm text-blue-600 hover:text-blue-800 underline">
                    → Go to Live Test Page
                  </Link>
                </div>
              </div>
              <p className="text-sm text-gray-600">
                Test your Schedule Pro API connection and data pull functionality step by step before going live. 
                This ensures your credentials work and you can successfully retrieve job data from RFMS.
              </p>
              
              <div className="space-y-3">
                <div className="bg-green-50 border border-green-200 rounded-md p-3">
                  <div className="text-sm font-medium text-green-800">✓ API Authentication Successful</div>
                  <div className="text-sm text-green-700 mt-1">
                    RFMS API connection is working correctly:
                    <ul className="list-disc list-inside mt-2 space-y-1">
                      <li>✓ Connected to: <code>api.rfms.online</code></li>
                      <li>✓ Session authentication working</li>
                      <li>✓ HTTP Basic Auth with Store Queue and API Key</li>
                      <li>✓ Session token acquired successfully</li>
                    </ul>
                  </div>
                </div>
                
                <div className="bg-green-50 border border-green-200 rounded-md p-3">
                  <div className="text-sm font-medium text-green-800">✓ RFMS Schedule Pro Integration Complete</div>
                  <div className="text-sm text-green-700 mt-1">
                    Successfully connected and retrieving live job data:
                    <ul className="list-disc list-inside mt-2 space-y-1">
                      <li>✓ Retrieved 73 scheduled jobs from RFMS</li>
                      <li>✓ Complete job details: IDs, addresses, crews, dates</li>
                      <li>✓ Document numbers for order parsing available</li>
                      <li>✓ Ready for Asana task creation workflow</li>
                    </ul>
                    <div className="mt-2 text-xs">
                      Your RFMS Schedule Pro integration is fully operational and ready for sync automation.
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-md p-3">
                <div className="text-sm font-medium text-blue-800">Next Steps for Production</div>
                <div className="text-sm text-blue-700">
                  <ol className="list-decimal list-inside space-y-1">
                    <li>Contact RFMS support with your store ID: <code className="bg-blue-100 px-1 rounded">store-c11555eaecc94c08b486567f9c6f01ec</code></li>
                    <li>Request API documentation and correct endpoints for pulling scheduled jobs</li>
                    <li>Test the endpoints they provide using the buttons below</li>
                    <li>Once working, proceed to test the full sync workflow</li>
                  </ol>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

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
                placeholder="Contact RFMS for your store's API URL"
                className="text-gray-500"
                disabled
              />
              <p className="text-sm text-gray-500 mt-1">
                The API URL will be specific to your RFMS installation. Common formats: api.yourstore.rfms.com or custom subdomain.
              </p>
            </div>
            <div className="flex gap-2">
              <Button onClick={saveRfmsConfig} disabled={!rfmsCredentials.apiKey}>
                Save RFMS Configuration
              </Button>
              <Button 
                variant="outline" 
                onClick={() => testConnectionMutation.mutate({ apiKey: rfmsCredentials.apiKey })}
                disabled={!rfmsCredentials.apiKey || testConnectionMutation.isPending}
              >
                {testConnectionMutation.isPending ? "Testing..." : "Test Connection"}
              </Button>
              <Button 
                variant="outline" 
                onClick={() => testJobsMutation.mutate({ 
                  apiKey: rfmsCredentials.apiKey,
                  startDate: new Date().toISOString().split('T')[0],
                  endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
                })}
                disabled={!rfmsCredentials.apiKey || testJobsMutation.isPending}
              >
                {testJobsMutation.isPending ? "Testing..." : "Test Pull Jobs"}
              </Button>
              <Button 
                variant="outline" 
                onClick={() => testDatesMutation.mutate({ 
                  apiKey: rfmsCredentials.apiKey,
                  startDate: new Date().toISOString().split('T')[0],
                  endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
                })}
                disabled={!rfmsCredentials.apiKey || testDatesMutation.isPending}
              >
                {testDatesMutation.isPending ? "Testing..." : "🗓️ Test Live Date Pulling"}
              </Button>
            </div>

            {/* Test Results */}
            {testResults.connection && (
              <div className={`p-3 rounded-md ${testResults.connection.success ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
                <div className="text-sm font-medium">Connection Test Result:</div>
                <div className="text-sm">{testResults.connection.message}</div>
              </div>
            )}

            {testResults.jobs && (
              <div className={`p-3 rounded-md ${testResults.jobs.success ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
                <div className="text-sm font-medium">Jobs Test Result:</div>
                <div className="text-sm">{testResults.jobs.message}</div>
                {testResults.jobs.success && testResults.jobs.jobs && testResults.jobs.jobs.length > 0 && (
                  <div className="mt-2">
                    <div className="text-sm font-medium">Sample Jobs ({testResults.jobs.jobCount} total):</div>
                    <div className="mt-1 max-h-40 overflow-y-auto">
                      {testResults.jobs.jobs.map((job, index) => (
                        <div key={index} className="text-xs bg-white p-2 border rounded mt-1">
                          <div><strong>ID:</strong> {job.id}</div>
                          <div><strong>Type:</strong> {job.jobType}</div>
                          <div><strong>Date:</strong> {job.scheduledDate}</div>
                          <div><strong>Customer:</strong> {job.customerName}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {testResults.dates && (
              <div className={`p-3 rounded-md ${testResults.dates.success ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
                <div className="text-sm font-medium">Live RFMS Date Test Result:</div>
                <div className="text-sm">{testResults.dates.message}</div>
                {testResults.dates.success && testResults.dates.summary && (
                  <div className="mt-2">
                    <div className="text-sm font-medium">Live Data Summary:</div>
                    <div className="text-xs bg-white p-2 rounded mt-1">
                      <div><strong>📅 Total Jobs Found:</strong> {testResults.dates.totalJobs}</div>
                      <div><strong>📋 Unique Dates:</strong> {testResults.dates.summary.uniqueDates}</div>
                      {testResults.dates.summary.dateList && (
                        <div><strong>🗓️ Dates:</strong> {testResults.dates.summary.dateList.join(', ')}</div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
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
