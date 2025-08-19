import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar, RefreshCw, MapPin, Clock } from "lucide-react";

export default function Dashboard() {
  const [currentWeek, setCurrentWeek] = useState(() => {
    const today = new Date();
    const start = new Date(today);
    start.setDate(today.getDate() - today.getDay()); // Start of week (Sunday)
    const end = new Date(start);
    end.setDate(start.getDate() + 6); // End of week (Saturday)
    return {
      start: start.toISOString().split('T')[0],
      end: end.toISOString().split('T')[0]
    };
  });

  const { data: jobsGrid, refetch: refetchJobs, isLoading } = useQuery({
    queryKey: ['/api/dashboard/jobs-grid', currentWeek.start, currentWeek.end],
    queryFn: () => 
      fetch(`/api/dashboard/jobs-grid?startDate=${currentWeek.start}&endDate=${currentWeek.end}`)
        .then(res => res.json()),
    refetchInterval: 300000, // Refresh every 5 minutes
  });

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return {
      dayName: date.toLocaleDateString('en-US', { weekday: 'short' }),
      dateNum: date.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' }),
      fullDate: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    };
  };

  const getJobColor = (job: any) => {
    const doc = job.documentNumber || '';
    if (doc.includes('NS')) return 'bg-blue-100 border-blue-300';
    if (doc.includes('D0')) return 'bg-green-100 border-green-300';
    if (doc.includes('L0')) return 'bg-yellow-100 border-yellow-300';
    return 'bg-gray-100 border-gray-300';
  };

  const navigateWeek = (direction: 'prev' | 'next') => {
    const start = new Date(currentWeek.start);
    const days = direction === 'next' ? 7 : -7;
    start.setDate(start.getDate() + days);
    
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    
    setCurrentWeek({
      start: start.toISOString().split('T')[0],
      end: end.toISOString().split('T')[0]
    });
  };

  if (isLoading) {
    return (
      <div className="max-w-full mx-auto px-4 py-8">
        <div className="text-center">
          <RefreshCw className="h-8 w-8 animate-spin mx-auto mb-4 text-blue-600" />
          <p>Loading jobs grid...</p>
        </div>
      </div>
    );
  }

  const dates = jobsGrid?.dates || [];
  const crews = jobsGrid?.crews || [];
  const grid = jobsGrid?.jobsGrid || {};

  return (
    <div className="max-w-full mx-auto px-4 py-6">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Job Schedule Dashboard</h1>
            <p className="text-gray-600 mt-1">
              Upcoming jobs organized by crew and date (CG jobs filtered out)
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={() => refetchJobs()}>
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh
            </Button>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="sm" onClick={() => navigateWeek('prev')}>
                ←
              </Button>
              <Button variant="outline" size="sm" onClick={() => navigateWeek('next')}>
                →
              </Button>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="flex gap-4 mb-4">
          <Badge variant="outline">
            {jobsGrid?.totalJobs || 0} Jobs Scheduled
          </Badge>
          {jobsGrid?.filteredOut > 0 && (
            <Badge variant="secondary">
              {jobsGrid.filteredOut} CG Jobs Filtered
            </Badge>
          )}
          <Badge variant="outline">
            {crews.length} Active Crews
          </Badge>
        </div>
      </div>

      {/* Jobs Grid */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              {/* Header Row */}
              <thead>
                <tr className="border-b">
                  <th className="text-left p-3 bg-gray-50 font-medium min-w-[200px] sticky left-0">
                    Crew Name
                  </th>
                  {dates.map(date => {
                    const formatted = formatDate(date);
                    return (
                      <th key={date} className="text-center p-3 bg-gray-50 font-medium min-w-[180px]">
                        <div className="text-sm">
                          <div className="font-semibold">{formatted.dayName}</div>
                          <div className="text-gray-600">{formatted.dateNum}</div>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>

              {/* Crew Rows */}
              <tbody>
                {crews.map(crew => (
                  <tr key={crew} className="border-b hover:bg-gray-50">
                    {/* Crew Name Column */}
                    <td className="p-3 font-medium text-sm bg-white sticky left-0 border-r">
                      <div className="max-w-[180px]">
                        {crew}
                      </div>
                    </td>

                    {/* Date Columns */}
                    {dates.map(date => (
                      <td key={`${crew}-${date}`} className="p-2 align-top">
                        <div className="space-y-1 min-h-[80px]">
                          {(grid[crew]?.[date] || []).map((job: any, idx: number) => (
                            <div
                              key={`${job.jobId}-${idx}`}
                              className={`p-2 rounded-md border text-xs ${getJobColor(job)}`}
                            >
                              <div className="font-medium truncate" title={job.documentNumber}>
                                {job.documentNumber}
                              </div>
                              <div className="text-gray-600 truncate" title={job.jobName}>
                                {job.jobName}
                              </div>
                              {job.address && (
                                <div className="text-gray-500 flex items-center mt-1">
                                  <MapPin className="h-3 w-3 mr-1" />
                                  <span className="truncate text-xs">{job.address}</span>
                                </div>
                              )}
                              {job.startTime && (
                                <div className="text-gray-500 flex items-center">
                                  <Clock className="h-3 w-3 mr-1" />
                                  <span className="text-xs">{job.startTime}</span>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Empty State */}
      {crews.length === 0 && (
        <Card className="mt-6">
          <CardContent className="text-center py-12">
            <Calendar className="h-16 w-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No Jobs Scheduled</h3>
            <p className="text-gray-600">
              No jobs found for the selected week. Try refreshing or selecting a different week.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
