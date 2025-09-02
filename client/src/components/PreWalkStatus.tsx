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

export function PreWalkStatus({ jobId, compact = false }: PreWalkStatusProps) {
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
    enabled: !!jobId // Only run query if jobId exists
  });

  if (isLoading) {
    return (
      <div className="flex items-center gap-1">
        <Loader2 className="h-3 w-3 animate-spin text-gray-400" />
        {!compact && <span className="text-xs text-gray-400">Checking...</span>}
      </div>
    );
  }

  if (error || !data) {
    return null; // Silently fail to avoid cluttering the UI
  }

  // Handle different API response formats
  if (data.status === 'not_configured' || data.status === 'no_address') {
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
          text: 'Pre-walked',
          description: `Completed by ${preWalk?.assignee || 'Unknown'}`
        };
      case 'pending':
        return {
          icon: Clock,
          color: 'text-orange-600',
          bgColor: 'bg-orange-100',
          borderColor: 'border-orange-500',
          text: 'Pending',
          description: `Assigned to ${preWalk?.assignee || 'Unknown'}${preWalk?.dueDate ? ` • Due ${new Date(preWalk.dueDate).toLocaleDateString()}` : ''}`
        };
      case 'not_found':
      default:
        return {
          icon: AlertCircle,
          color: 'text-gray-500',
          bgColor: 'bg-gray-100',
          borderColor: 'border-gray-300',
          text: 'No pre-walk',
          description: 'No pre-walk task found'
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