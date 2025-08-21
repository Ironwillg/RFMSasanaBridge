import { useState } from "react";
import React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar, RefreshCw, MapPin, Clock, Filter } from "lucide-react";

export default function Dashboard() {
  const queryClient = useQueryClient();
  const [isForceRefreshing, setIsForceRefreshing] = useState(false);
  const [filters, setFilters] = useState({
    state: '',
    city: '',
    constructionManager: '',
    customer: '',
    subdivision: ''
  });
  const [currentWeek, setCurrentWeek] = useState(() => {
    // Set to current actual date range - start from today and show next 7 days
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate()); // Avoid timezone issues
    const end = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 6); // Next 7 days total
    
    const startStr = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
    const endStr = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;
    
    return {
      start: startStr,
      end: endStr
    };
  });

  const { data: jobsGrid, refetch: refetchJobs, isLoading } = useQuery({
    queryKey: ['/api/dashboard/jobs-grid', currentWeek.start, currentWeek.end],
    queryFn: () => 
      fetch(`/api/dashboard/jobs-grid?startDate=${currentWeek.start}&endDate=${currentWeek.end}`)
        .then(res => res.json()),
    refetchInterval: 1200000, // Refresh every 20 minutes (matches server cache)
  });

  // Function to force refresh with cache clearing
  const forceRefresh = async () => {
    try {
      setIsForceRefreshing(true);
      
      // Invalidate and refetch with force refresh parameter
      await queryClient.invalidateQueries({
        queryKey: ['/api/dashboard/jobs-grid', currentWeek.start, currentWeek.end]
      });
      
      // Then fetch with force refresh
      await queryClient.fetchQuery({
        queryKey: ['/api/dashboard/jobs-grid', currentWeek.start, currentWeek.end],
        queryFn: () => 
          fetch(`/api/dashboard/jobs-grid?startDate=${currentWeek.start}&endDate=${currentWeek.end}&forceRefresh=true`)
            .then(res => res.json()),
      });
      
      console.log('Force refresh completed successfully');
    } catch (error) {
      console.error('Failed to force refresh:', error);
    } finally {
      setIsForceRefreshing(false);
    }
  };

  const formatDate = (dateStr: string) => {
    // Parse date string directly without timezone conversion to avoid offset issues
    const [year, month, day] = dateStr.split('-').map(Number);
    const date = new Date(year, month - 1, day); // month is 0-indexed in Date constructor
    return {
      dayName: date.toLocaleDateString('en-US', { weekday: 'short' }),
      dateNum: date.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' }),
      fullDate: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    };
  };

  const createGoogleMapsUrl = (address: string, city: string, state: string, zip: string) => {
    const fullAddress = [address, city, state, zip].filter(Boolean).join(', ');
    return `https://maps.google.com/maps?daddr=${encodeURIComponent(fullAddress)}`;
  };

  const calculateCrewSummary = (jobs: any[]) => {
    const summary = jobs.reduce((acc, job) => {
      // Extract material type from job name or material field
      let material = 'Other';
      const jobName = (job.jobName || '').toLowerCase();
      const jobMaterial = (job.material || '').toLowerCase();
      
      if (jobName.includes('cpt') || jobMaterial.includes('carpet')) {
        material = 'Carpet';
      } else if (jobName.includes('lvp') || jobName.includes('laminate') || 
                 jobMaterial.includes('lvp') || jobMaterial.includes('laminate')) {
        material = 'LVP/Laminate';
      } else if (jobName.includes('tile') || jobMaterial.includes('tile')) {
        material = 'Tile';
      } else if (jobName.includes('service') || jobName.includes('delivery')) {
        material = 'Service & Delivery';
      }
      
      const quantity = job.quantity || 0;
      
      if (!acc[material]) {
        acc[material] = { count: 0, totalSF: 0 };
      }
      acc[material].count++;
      acc[material].totalSF += quantity;
      return acc;
    }, {} as Record<string, { count: number; totalSF: number }>);

    return Object.entries(summary).map(([material, data]) => ({
      material,
      count: (data as any).count,
      totalSF: (data as any).totalSF
    }));
  };


  const getJobColor = (job: any) => {
    const jobName = (job.jobName || '').toLowerCase();
    const material = (job.material || '').toLowerCase();
    const jobType = (job.jobType || '').toLowerCase();
    
    // Check for CPT (Carpet) - Blue
    if (jobName.includes('cpt') || material.includes('carpet') || jobType.includes('cpt')) {
      return 'bg-blue-50 border-blue-200 text-blue-900';
    }
    
    // Check for LVP/Laminate - Red
    if (jobName.includes('lvp') || jobName.includes('laminate') || 
        material.includes('lvp') || material.includes('laminate') ||
        jobType.includes('lvp') || jobType.includes('laminate')) {
      return 'bg-red-50 border-red-200 text-red-900';
    }
    
    // Check for Tile - Green
    if (jobName.includes('tile') || material.includes('tile') || jobType.includes('tile')) {
      return 'bg-green-50 border-green-200 text-green-900';
    }
    
    // Default color
    return 'bg-gray-50 border-gray-200';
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
  const allCrews = jobsGrid?.crews || [];
  const allGrid = jobsGrid?.jobsGrid || {};
  
  // Apply filters to the jobs data
  const filteredGrid = Object.entries(allGrid).reduce((filtered, [crewName, crewDates]) => {
    const crewJobs = Object.entries(crewDates as any).reduce((dateFiltered, [date, jobs]) => {
      const filteredJobs = (jobs as any[]).filter((job: any) => {
        const matchesState = !filters.state || filters.state === '__all__' || job.state?.toLowerCase().includes(filters.state.toLowerCase());
        const matchesCity = !filters.city || filters.city === '__all__' || job.city?.toLowerCase().includes(filters.city.toLowerCase());
        const matchesCM = !filters.constructionManager || filters.constructionManager === '__all__' || job.cm1Name?.toLowerCase().includes(filters.constructionManager.toLowerCase());
        const matchesCustomer = !filters.customer || filters.customer === '__all__' || job.customerName?.toLowerCase().includes(filters.customer.toLowerCase());
        const matchesSubdivision = !filters.subdivision || filters.subdivision === '__all__' || job.subdivisionName?.toLowerCase().includes(filters.subdivision.toLowerCase());
        
        return matchesState && matchesCity && matchesCM && matchesCustomer && matchesSubdivision;
      });
      
      if (filteredJobs.length > 0) {
        dateFiltered[date] = filteredJobs;
      }
      return dateFiltered;
    }, {} as Record<string, any[]>);
    
    if (Object.keys(crewJobs).length > 0) {
      filtered[crewName] = crewJobs;
    }
    return filtered;
  }, {} as Record<string, Record<string, any[]>>);
  
  const crews = Object.keys(filteredGrid).sort();
  const grid = filteredGrid;
  
  // Get unique filter options from all jobs
  const getFilterOptions = () => {
    const states = new Set<string>();
    const cities = new Set<string>();
    const cms = new Set<string>();
    const customers = new Set<string>();
    const subdivisions = new Set<string>();
    
    Object.values(allGrid).forEach(crewDates => {
      Object.values(crewDates as any).forEach((jobs: any) => {
        (jobs as any[]).forEach((job: any) => {
          if (job.state) states.add(job.state.trim());
          if (job.city) cities.add(job.city.trim());
          if (job.cm1Name) cms.add(job.cm1Name.trim());
          if (job.customerName) customers.add(job.customerName.trim());
          if (job.subdivisionName) subdivisions.add(job.subdivisionName.trim());
        });
      });
    });
    
    return {
      states: Array.from(states).sort(),
      cities: Array.from(cities).sort(),
      cms: Array.from(cms).sort(),
      customers: Array.from(customers).sort(),
      subdivisions: Array.from(subdivisions).sort()
    };
  };
  
  const filterOptions = getFilterOptions();

  return (
    <div className="max-w-full mx-auto px-2 sm:px-4 py-4 sm:py-6">
      {/* Header */}
      <div className="mb-4 sm:mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4 gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Job Schedule Dashboard</h1>
            <p className="text-sm sm:text-base text-gray-600 mt-1">
              Upcoming jobs organized by crew and date (CG jobs filtered out)
            </p>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <Button variant="outline" size="sm" onClick={forceRefresh} disabled={isForceRefreshing}>
              <RefreshCw className={`h-4 w-4 sm:mr-2 ${isForceRefreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{isForceRefreshing ? 'Refreshing...' : 'Force Refresh'}</span>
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

        {/* Filters */}
        <div className="mb-4">
          <div className="flex items-center gap-2 mb-3">
            <Filter className="h-4 w-4 text-gray-600" />
            <span className="text-sm font-medium text-gray-700">Filters:</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-3">
            <Select value={filters.state} onValueChange={(value) => setFilters(prev => ({ ...prev, state: value }))}>
              <SelectTrigger className="text-xs">
                <SelectValue placeholder="State" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All States</SelectItem>
                {filterOptions.states.map(state => (
                  <SelectItem key={state} value={state}>{state}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <Select value={filters.city} onValueChange={(value) => setFilters(prev => ({ ...prev, city: value }))}>
              <SelectTrigger className="text-xs">
                <SelectValue placeholder="City" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All Cities</SelectItem>
                {filterOptions.cities.map(city => (
                  <SelectItem key={city} value={city}>{city}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <Select value={filters.constructionManager} onValueChange={(value) => setFilters(prev => ({ ...prev, constructionManager: value }))}>
              <SelectTrigger className="text-xs">
                <SelectValue placeholder="CM" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All CMs</SelectItem>
                {filterOptions.cms.map(cm => (
                  <SelectItem key={cm} value={cm}>{cm}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <Select value={filters.customer} onValueChange={(value) => setFilters(prev => ({ ...prev, customer: value }))}>
              <SelectTrigger className="text-xs">
                <SelectValue placeholder="Customer" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All Customers</SelectItem>
                {filterOptions.customers.map(customer => (
                  <SelectItem key={customer} value={customer}>{customer}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <Select value={filters.subdivision} onValueChange={(value) => setFilters(prev => ({ ...prev, subdivision: value }))}>
              <SelectTrigger className="text-xs">
                <SelectValue placeholder="Subdivision" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All Subdivisions</SelectItem>
                {filterOptions.subdivisions.map(subdivision => (
                  <SelectItem key={subdivision} value={subdivision}>{subdivision}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Stats */}
        <div className="flex flex-wrap gap-2 sm:gap-4 mb-4">
          <Badge variant="outline" className="text-xs sm:text-sm">
            {Object.values(grid).reduce((total, crewDates) => 
              total + Object.values(crewDates).reduce((crewTotal, jobs) => crewTotal + jobs.length, 0), 0
            )} Jobs Visible
          </Badge>
          <Badge variant="secondary" className="text-xs sm:text-sm">
            {jobsGrid?.totalJobs || 0} Total Scheduled
          </Badge>
          {jobsGrid?.filteredOut > 0 && (
            <Badge variant="secondary" className="text-xs sm:text-sm">
              {jobsGrid.filteredOut} CG Jobs Filtered
            </Badge>
          )}
          <Badge variant="outline" className="text-xs sm:text-sm">
            {crews.length} Active Crews
          </Badge>
          {jobsGrid?.cacheStats && (
            <Badge variant="secondary" className="text-xs sm:text-sm">
              {jobsGrid.cacheStats.totalJobs} Jobs Cached
            </Badge>
          )}
        </div>
      </div>

      {/* Jobs Grid */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto max-h-[80vh] relative">
            <table className="w-full border-collapse text-sm">
              {/* Header Row - Sticky with Shadow */}
              <thead className="sticky top-0 z-20 shadow-md">
                <tr className="border-b border-gray-300">
                  <th className="text-left p-1 bg-white font-medium sticky left-0 z-30 border-r border-gray-300 shadow-sm" style={{ width: '4rem', minWidth: '4rem', maxWidth: '4rem' }}>
                    <div className="text-xs font-bold text-gray-900 text-center h-16 flex items-center justify-center crew-name-vertical">
                      Crew
                    </div>
                  </th>
                  {dates.map((date: string) => {
                    const formatted = formatDate(date);
                    const dateObj = new Date(date + 'T00:00:00');
                    const isWeekend = dateObj.getDay() === 0 || dateObj.getDay() === 6; // Sunday or Saturday
                    return (
                      <th key={date} className={`text-center p-2 sm:p-3 font-medium min-w-[140px] sm:min-w-[200px] border-r border-gray-200 ${isWeekend ? 'bg-blue-50' : 'bg-white'}`}>
                        <div className="text-xs sm:text-sm">
                          <div className="font-bold text-gray-900">{formatted.dayName}</div>
                          <div className="text-gray-600 text-xs font-medium">{formatted.dateNum}</div>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>

              {/* Crew Rows */}
              <tbody>
                {crews.map((crew: string) => (
                  <React.Fragment key={crew}>
                    {/* Job Rows */}
                    <tr className="border-b hover:bg-gray-50">
                      {/* Crew Name Column - Vertical Text */}
                      <td className="p-1 bg-white crew-name-sticky border-r border-gray-300 shadow-sm" style={{ width: '4rem', minWidth: '4rem', maxWidth: '4rem' }}>
                        <div className="crew-name-vertical text-xs font-semibold text-gray-900" title={crew}>
                          {crew.split(' ').slice(0, 2).join(' ')}
                        </div>
                      </td>

                      {/* Date Columns */}
                      {dates.map((date: string) => {
                        const jobs = grid[crew]?.[date] || [];
                        // Keep cells compact but not forcing excessive height
                        const cellHeight = jobs.length > 0 ? 'auto' : '120px';
                        const dateObj = new Date(date + 'T00:00:00');
                        const isWeekend = dateObj.getDay() === 0 || dateObj.getDay() === 6; // Sunday or Saturday
                        return (
                        <td key={`${crew}-${date}`} className={`p-1 sm:p-2 align-top ${isWeekend ? 'bg-blue-50' : ''}`} style={{ height: cellHeight }}>
                          <div className="space-y-1">
                            {jobs.map((job: any, idx: number) => (
                              <div
                                key={`${job.jobId}-${idx}`}
                                className={`p-1 sm:p-2 rounded border text-xs ${getJobColor(job)}`}
                              >
                                <div className="font-medium truncate">
                                  <a 
                                    href={`https://app.rfms.online/#/rfmsorder/${job.documentNumber}/order?isquote=false`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-blue-600 hover:text-blue-800 hover:underline"
                                    title={`Open ${job.documentNumber} in RFMS`}
                                  >
                                    {job.documentNumber}
                                  </a>
                                </div>
                                <div className="text-gray-600 truncate" title={job.jobName}>
                                  {job.jobName}
                                </div>
                                
                                {/* Customer name if available */}
                                {job.customerName && (
                                  <div className="text-gray-500 text-xs truncate mt-1" title={job.customerName}>
                                    {job.customerName}
                                  </div>
                                )}
                                
                                {/* Address - Clickable Google Maps Link */}
                                {job.address && (
                                  <a 
                                    href={createGoogleMapsUrl(job.address, job.city, job.state, job.zip)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-gray-500 flex items-center mt-1 hover:text-blue-600 hover:underline"
                                    title="Open in Google Maps"
                                  >
                                    <MapPin className="h-3 w-3 mr-1 flex-shrink-0" />
                                    <div className="text-xs">
                                      <div className="truncate">{job.address}</div>
                                      {(job.city || job.state || job.zip) && (
                                        <div className="truncate">
                                          {[job.city, job.state, job.zip].filter(Boolean).join(', ')}
                                        </div>
                                      )}
                                    </div>
                                  </a>
                                )}
                                
                                {/* Job type and quantity details */}
                                {(job.material && job.quantity) && (
                                  <div className="text-gray-600 text-xs mt-1 font-medium">
                                    {job.material} - {job.quantity} {job.units || 'SF'}
                                  </div>
                                )}
                                
                                {/* Construction Manager Information */}
                                {job.cm1Name && (
                                  <div className="text-blue-600 text-xs mt-1 font-medium bg-blue-50 px-1 rounded">
                                    CM: {job.cm1Name}
                                  </div>
                                )}
                                
                                {/* Crew info - only show if different from row crew or secondary crew exists */}
                                {(job.secondaryCrewName || (job.crewName && job.crewName !== crew)) && (
                                  <div className="text-gray-500 text-xs truncate mt-1" title={`Primary: ${job.crewName}${job.secondaryCrewName ? ', Secondary: ' + job.secondaryCrewName : ''}`}>
                                    {job.secondaryCrewName && <span>+{job.secondaryCrewName.split(' ')[0]}</span>}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </td>
                        );
                      })}
                    </tr>
                    
                    {/* Summary Row for this crew - without crew name title */}
                    <tr key={`${crew}-summary`} className="border-b bg-blue-50 border-blue-100">
                      <td className="p-2 sm:p-3 text-xs font-bold text-blue-800 bg-blue-50 crew-name-sticky border-r border-blue-200 shadow-sm" style={{ width: '4rem', minWidth: '4rem', maxWidth: '4rem' }}>
                        {/* Empty cell - no crew name repetition */}
                      </td>
                      {dates.map((date: string) => {
                        const jobs = grid[crew]?.[date] || [];
                        const summary = calculateCrewSummary(jobs);
                        const dateObj = new Date(date + 'T00:00:00');
                        const isWeekend = dateObj.getDay() === 0 || dateObj.getDay() === 6; // Sunday or Saturday
                        return (
                          <td key={`${crew}-${date}-summary`} className={`p-2 sm:p-3 border-blue-100 ${isWeekend ? 'bg-blue-100' : 'bg-blue-50'}`}>
                            {summary.length > 0 && (
                              <div className="text-xs font-semibold text-blue-800 space-y-1 border border-blue-200 rounded p-2 bg-white">
                                {summary.map(item => (
                                  <div key={item.material} className="flex justify-between items-center">
                                    <span className="capitalize font-medium">{item.count} {item.material.toUpperCase()}</span>
                                    {item.totalSF > 0 && <span className="font-bold text-blue-900">{item.totalSF.toLocaleString()} SF</span>}
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  </React.Fragment>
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
