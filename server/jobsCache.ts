interface CachedJob {
  jobId: number;
  scheduledStart: string;
  crewName: string;
  fullJobData: any;
  lastUpdated: Date;
}

interface JobsCache {
  jobs: Map<number, CachedJob>;
  lastFullRefresh: Date | null;
}

class JobsCacheManager {
  private cache: JobsCache = {
    jobs: new Map(),
    lastFullRefresh: null
  };
  
  private readonly CACHE_DURATION_MS = 20 * 60 * 1000; // 20 minutes

  /**
   * Check if cache needs full refresh (20 minutes or manual refresh)
   */
  shouldFullRefresh(forceRefresh: boolean = false): boolean {
    if (forceRefresh) return true;
    if (!this.cache.lastFullRefresh) return true;
    
    const timeSinceRefresh = Date.now() - this.cache.lastFullRefresh.getTime();
    return timeSinceRefresh > this.CACHE_DURATION_MS;
  }

  /**
   * Get cached job if it exists and matches key fields
   */
  getCachedJob(jobId: number, scheduledStart: string, crewName: string): any | null {
    const cached = this.cache.jobs.get(jobId);
    if (!cached) return null;
    
    // Check if key fields match
    if (cached.scheduledStart === scheduledStart && cached.crewName === crewName) {
      return cached.fullJobData;
    }
    
    return null;
  }

  /**
   * Store job in cache
   */
  setCachedJob(jobId: number, scheduledStart: string, crewName: string, fullJobData: any): void {
    this.cache.jobs.set(jobId, {
      jobId,
      scheduledStart,
      crewName,
      fullJobData,
      lastUpdated: new Date()
    });
  }

  /**
   * Remove jobs that are no longer in the current job list
   */
  cleanupRemovedJobs(currentJobIds: number[]): void {
    const currentJobIdSet = new Set(currentJobIds);
    
    const jobIdsToDelete: number[] = [];
    this.cache.jobs.forEach((_, jobId) => {
      if (!currentJobIdSet.has(jobId)) {
        jobIdsToDelete.push(jobId);
      }
    });
    
    jobIdsToDelete.forEach(jobId => {
      this.cache.jobs.delete(jobId);
    });
  }

  /**
   * Mark cache as fully refreshed
   */
  markFullRefresh(): void {
    this.cache.lastFullRefresh = new Date();
  }

  /**
   * Get cache statistics for debugging
   */
  getCacheStats(): { 
    totalJobs: number; 
    lastRefresh: Date | null; 
    nextRefreshIn: number | null;
  } {
    const nextRefreshIn = this.cache.lastFullRefresh 
      ? Math.max(0, this.CACHE_DURATION_MS - (Date.now() - this.cache.lastFullRefresh.getTime()))
      : null;
      
    return {
      totalJobs: this.cache.jobs.size,
      lastRefresh: this.cache.lastFullRefresh,
      nextRefreshIn
    };
  }

  /**
   * Get all cached job data
   */
  getCachedJobs(): any[] {
    return Array.from(this.cache.jobs.values()).map(cached => cached.fullJobData);
  }

  /**
   * Clear entire cache (for debugging or manual reset)
   */
  clearCache(): void {
    this.cache.jobs.clear();
    this.cache.lastFullRefresh = null;
  }
}

// Export singleton instance
export const jobsCache = new JobsCacheManager();