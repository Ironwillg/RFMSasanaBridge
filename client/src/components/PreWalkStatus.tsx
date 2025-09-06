import { useQuery } from '@tanstack/react-query';
import { Check, Clock, AlertCircle, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

interface PreWalkStatusProps {
  jobId: string;
  compact?: boolean;
}

interface PreWalkStatusData {
  success: boolean;
  jobId: string;
  address: string;
  jobType: string;
  preWalk: {
    task: any | null;
    status: 'completed' | 'pending' | 'not_found';
    assignee?: string;
    completedAt?: string;
    dueDate?: string;
  };
}

// Helper function to get next business day in local time
const getNextBusinessDay = () => {
  const today = new Date();
  const dayOfWeek = today.getDay();
  let daysToAdd = 1;
  
  // If today is Friday (5), next business day is Monday (+3 days)
  // If today is Saturday (6), next business day is Monday (+2 days) 
  if (dayOfWeek === 5) daysToAdd = 3;
  else if (dayOfWeek === 6) daysToAdd = 2;
  
  const nextBusinessDay = new Date(today);
  nextBusinessDay.setDate(today.getDate() + daysToAdd);
  
  // Format using local time to avoid UTC offset issues
  const year = nextBusinessDay.getFullYear();
  const month = String(nextBusinessDay.getMonth() + 1).padStart(2, '0');
  const day = String(nextBusinessDay.getDate()).padStart(2, '0');
  
  return `${year}-${month}-${day}`;
};

export function PreWalkStatus({ jobId, compact = false, jobDate }: PreWalkStatusProps & { jobDate?: string }) {
  // Only check pre-walk status for next business day jobs
  const nextBusinessDay = getNextBusinessDay();
  const shouldCheckStatus = jobDate === nextBusinessDay;
  
  const { data, isLoading, error } = useQuery<PreWalkStatusData>({
    queryKey: ['prewalk-status', jobId],
    queryFn: async () => {
      const response = await fetch(`/api/prewalk/status/${jobId}`, {
        method: 'GET',
        credentials: 'include'
      });
      if (!response.ok) {
        throw new Error('Failed to fetch pre-walk status');
      }
      return response.json();
    },
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
    retry: 1,
    enabled: !!jobId && shouldCheckStatus // Only run query if jobId exists and it's next business day
  });

  if (isLoading) {
    return (
      <div className="flex items-center gap-1">
        <Loader2 className="h-3 w-3 animate-spin text-gray-400" />
        {!compact && <span className="text-xs text-gray-400">Checking...</span>}
      </div>
    );
  }

  // If not checking this job's status, return null
  if (!shouldCheckStatus) {
    return null;
  }

  if (error || !data) {
    return null; // Silently fail to avoid cluttering the UI
  }

  // Handle different API response formats
  if ((data as any).status === 'not_configured' || (data as any).status === 'no_address') {
    return null; // Don't show indicators when Asana is not configured or no address
  }

  const preWalk = data.preWalk || { status: 'not_found' };
  
  // Determine status and styling
  const getStatusConfig = () => {
    switch (preWalk?.status) {
      case 'completed':
        return {
          icon: Check,
          color: 'text-green-600',
          bgColor: 'bg-green-100',
          borderColor: 'border-green-500',
          borderClass: 'border-l-4 border-l-green-500',
          text: 'Pre-walked',
          description: `Completed by ${preWalk?.assignee || 'Unknown'}`
        };
      case 'pending':
        return {
          icon: Clock,
          color: 'text-orange-600',
          bgColor: 'bg-orange-100',
          borderColor: 'border-orange-500',
          borderClass: 'border-l-4 border-l-orange-500',
          text: 'Pending',
          description: `Assigned to ${preWalk?.assignee || 'Unknown'}${preWalk?.dueDate ? ` • Due ${new Date(preWalk.dueDate).toLocaleDateString()}` : ''}`
        };
      case 'not_found':
      default:
        return {
          icon: AlertCircle,
          color: 'text-red-600',
          bgColor: 'bg-red-100',
          borderColor: 'border-red-500',
          borderClass: 'border-l-4 border-l-red-500',
          text: 'Not pre-walked',
          description: 'No pre-walk task found - needs pre-walk'
        };
    }
  };

  const config = getStatusConfig();
  const Icon = config.icon;

  if (compact) {
    // Compact mode: just a colored dot
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <div 
            className={`w-2 h-2 rounded-full ${config.bgColor} ${config.borderColor} border`}
            data-testid={`prewalk-dot-${jobId}`}
          />
        </TooltipTrigger>
        <TooltipContent>
          <div className="text-sm">
            <div className="font-medium">{config.text}</div>
            <div className="text-gray-600">{config.description}</div>
          </div>
        </TooltipContent>
      </Tooltip>
    );
  }

  // Full mode: badge with icon and text
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge 
          variant="outline" 
          className={`flex items-center gap-1 ${config.color} ${config.borderColor} ${config.bgColor}`}
          data-testid={`prewalk-badge-${jobId}`}
        >
          <Icon className="h-3 w-3" />
          <span className="text-xs">{config.text}</span>
        </Badge>
      </TooltipTrigger>
      <TooltipContent>
        <div className="text-sm">
          <div className="font-medium">{config.text}</div>
          <div className="text-gray-600">{config.description}</div>
          {preWalk?.completedAt && (
            <div className="text-xs text-gray-500 mt-1">
              Completed: {new Date(preWalk.completedAt).toLocaleDateString()}
            </div>
          )}
        </div>
      </TooltipContent>
    </Tooltip>
  );
}

// Hook to get pre-walk border classes for job cards
export function usePreWalkBorderClass(jobId: string, jobDate?: string) {
  const nextBusinessDay = getNextBusinessDay();
  const shouldCheckStatus = jobDate === nextBusinessDay;
  
  const { data, isLoading, error } = useQuery<PreWalkStatusData>({
    queryKey: ['prewalk-border', jobId],
    queryFn: async () => {
      const response = await fetch(`/api/prewalk/status/${jobId}`, {
        method: 'GET',
        credentials: 'include'
      });
      if (!response.ok) {
        throw new Error('Failed to fetch pre-walk status');
      }
      return response.json();
    },
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
    retry: 1,
    enabled: !!jobId && shouldCheckStatus
  });

  // Return border class based on status
  if (!shouldCheckStatus || isLoading || error || !data || (data as any).status === 'not_configured' || (data as any).status === 'no_address') {
    return '';
  }

  const preWalk = data.preWalk || { status: 'not_found' };
  
  switch (preWalk?.status) {
    case 'completed':
      return 'border-l-4 border-l-green-500';
    case 'pending':
      return 'border-l-4 border-l-orange-500';
    case 'not_found':
    default:
      return 'border-l-4 border-l-red-500';
  }
}

// Hook for bulk pre-walk status checking (optional optimization)
export function usePreWalkStatuses(jobIds: string[]) {
  return useQuery({
    queryKey: ['prewalk-statuses', jobIds.sort().join(',')],
    queryFn: async () => {
      // This could be implemented as a batch endpoint if needed
      const results = await Promise.allSettled(
        jobIds.map(async (jobId) => {
          const response = await fetch(`/api/prewalk/status/${jobId}`);
          if (!response.ok) throw new Error('Failed to fetch');
          return { jobId, data: await response.json() };
        })
      );
      
      const statusMap: Record<string, any> = {};
      results.forEach((result) => {
        if (result.status === 'fulfilled') {
          statusMap[result.value.jobId] = result.value.data;
        }
      });
      
      return statusMap;
    },
    enabled: jobIds.length > 0,
    staleTime: 5 * 60 * 1000
  });
}