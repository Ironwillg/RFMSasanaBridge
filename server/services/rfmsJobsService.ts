import { db } from '../db';
import { rfmsJobs } from '../../shared/schema';
import { eq, sql } from 'drizzle-orm';
import type { RfmsJob, InsertRfmsJob } from '../../shared/schema';

export class RfmsJobsService {
  
  async getAllJobs(): Promise<RfmsJob[]> {
    return await db.select().from(rfmsJobs).orderBy(sql`${rfmsJobs.scheduledStart} DESC`);
  }

  async getJobById(jobId: number): Promise<RfmsJob | undefined> {
    const jobs = await db.select().from(rfmsJobs).where(eq(rfmsJobs.jobId, jobId)).limit(1);
    return jobs[0];
  }

  async upsertJob(jobData: InsertRfmsJob): Promise<RfmsJob> {
    // Try to find existing job
    const existing = await this.getJobById(jobData.jobId);
    
    if (existing) {
      // Update existing job
      const [updatedJob] = await db
        .update(rfmsJobs)
        .set({
          ...jobData,
          updatedAt: new Date(),
          lastSyncedAt: new Date(),
        })
        .where(eq(rfmsJobs.jobId, jobData.jobId))
        .returning();
      return updatedJob;
    } else {
      // Insert new job
      const [newJob] = await db
        .insert(rfmsJobs)
        .values({
          ...jobData,
          lastSyncedAt: new Date(),
        })
        .returning();
      return newJob;
    }
  }

  async upsertManyJobs(jobsData: InsertRfmsJob[]): Promise<RfmsJob[]> {
    const results: RfmsJob[] = [];
    
    // Process in batches to avoid overwhelming the database
    const batchSize = 50;
    for (let i = 0; i < jobsData.length; i += batchSize) {
      const batch = jobsData.slice(i, i + batchSize);
      
      for (const jobData of batch) {
        try {
          const result = await this.upsertJob(jobData);
          results.push(result);
        } catch (error) {
          console.error(`Failed to upsert job ${jobData.jobId}:`, error);
        }
      }
    }
    
    return results;
  }

  async deleteJob(jobId: number): Promise<boolean> {
    const result = await db.delete(rfmsJobs).where(eq(rfmsJobs.jobId, jobId));
    return (result.rowCount || 0) > 0;
  }

  async getJobsCount(): Promise<number> {
    const result = await db.select({ count: sql<number>`count(*)` }).from(rfmsJobs);
    return result[0].count;
  }

  async getLastSyncTime(): Promise<Date | null> {
    const result = await db
      .select({ lastSync: sql<Date>`max(${rfmsJobs.lastSyncedAt})` })
      .from(rfmsJobs);
    return result[0].lastSync;
  }
}

export const rfmsJobsService = new RfmsJobsService();