import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar, MapPin, Clock, Building } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function LiveTest() {
  const { toast } = useToast();
  const [liveData, setLiveData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);

  const pullLiveDataMutation = useMutation({
    mutationFn: () => {
      setIsLoading(true);
      return fetch('/api/rfms/simple-date-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: '171a09030c784fd895ef43789e36d1b3' })
      }).then(res => res.json());
    },
    onSuccess: (data) => {
      setLiveData(data);
      setIsLoading(false);
      toast({
        title: "Success",
        description: `Pulled ${data.totalJobs} jobs from ${data.uniqueDates} different dates`,
      });
    },
    onError: (error: any) => {
      setIsLoading(false);
      toast({
        title: "Error",
        description: "Failed to pull live data from RFMS",
        variant: "destructive",
      });
    }
  });

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-US', { 
      weekday: 'short', 
      month: 'short', 
      day: 'numeric' 
    });
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Live RFMS Date Pulling</h1>
        <p className="text-gray-600 mt-2">
          Real-time demonstration of job date extraction from RFMS Schedule Pro
        </p>
      </div>

      <div className="space-y-6">
        {/* Control Panel */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Live Data Control
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <Button 
                onClick={() => pullLiveDataMutation.mutate()}
                disabled={isLoading}
                size="lg"
                className="bg-blue-600 hover:bg-blue-700"
              >
                {isLoading ? (
                  <>
                    <Clock className="h-4 w-4 animate-spin mr-2" />
                    Pulling Live Data...
                  </>
                ) : (
                  <>
                    <Calendar className="h-4 w-4 mr-2" />
                    Pull Live Job Dates
                  </>
                )}
              </Button>
              
              {liveData && (
                <div className="text-sm text-gray-600">
                  Last updated: {new Date().toLocaleTimeString()}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Results Display */}
        {liveData && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Building className="h-5 w-5" />
                  Live RFMS Job Schedule
                </span>
                <div className="flex gap-2">
                  <Badge variant="outline">
                    {liveData.totalJobs} Total Jobs
                  </Badge>
                  <Badge variant="outline">
                    {liveData.uniqueDates} Unique Dates
                  </Badge>
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {/* Summary */}
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <div className="text-sm font-medium text-green-800">
                    ✅ Successfully Connected to RFMS Schedule Pro
                  </div>
                  <div className="text-sm text-green-700 mt-1">
                    Date Range: {liveData.dateRange}
                  </div>
                </div>

                {/* Jobs by Date */}
                <div className="grid gap-4">
                  {Object.entries(liveData.jobsByDate || {}).map(([date, count]: [string, any]) => (
                    <div key={date} className="border rounded-lg p-4 hover:bg-gray-50">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <Calendar className="h-4 w-4 text-blue-600" />
                          <div>
                            <div className="font-medium">{formatDate(date)}</div>
                            <div className="text-sm text-gray-600">{date}</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary">
                            {count} jobs scheduled
                          </Badge>
                          <MapPin className="h-4 w-4 text-gray-400" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Raw Data Preview */}
                <details className="mt-6">
                  <summary className="cursor-pointer text-sm font-medium text-gray-700 hover:text-gray-900">
                    View Raw API Response
                  </summary>
                  <pre className="mt-2 text-xs bg-gray-100 p-3 rounded overflow-x-auto">
                    {JSON.stringify(liveData, null, 2)}
                  </pre>
                </details>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Initial State */}
        {!liveData && !isLoading && (
          <Card>
            <CardContent className="text-center py-12">
              <Calendar className="h-16 w-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                Ready to Pull Live Data
              </h3>
              <p className="text-gray-600 mb-4">
                Click the button above to retrieve real job dates from your RFMS Schedule Pro system
              </p>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-left">
                <div className="text-sm font-medium text-blue-800">What happens when you click:</div>
                <ul className="text-sm text-blue-700 mt-2 space-y-1">
                  <li>• Connects to RFMS Schedule Pro API</li>
                  <li>• Retrieves scheduled jobs for the next 7 days</li>
                  <li>• Organizes jobs by their scheduled dates</li>
                  <li>• Displays real-time job counts per date</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}