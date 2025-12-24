import { EnhancedSyncService } from "./enhancedSyncService";
import { db } from "../db";
import { apiConfigurations } from "@shared/schema";
import { eq } from "drizzle-orm";

let syncInterval: NodeJS.Timeout | null = null;
let isRunning = false;
let lastSyncTime: Date | null = null;
let lastSyncResult: any = null;

export interface SchedulerStatus {
  isEnabled: boolean;
  intervalMinutes: number;
  isRunning: boolean;
  lastSyncTime: Date | null;
  nextSyncTime: Date | null;
  lastSyncResult: any;
}

export async function getCredentials() {
  // Get RFMS credentials from environment or database
  let rfmsApiKey = process.env.RFMS_API_KEY;
  let rfmsStoreQueue = process.env.RFMS_STORE_QUEUE;
  let rfmsBaseUrl = process.env.RFMS_BASE_URL || 'https://api.rfms.online';

  if (!rfmsApiKey || !rfmsStoreQueue) {
    const rfmsConfig = await db.select()
      .from(apiConfigurations)
      .where(eq(apiConfigurations.provider, 'rfms'));
    
    if (rfmsConfig.length > 0 && rfmsConfig[0].credentials) {
      const creds = rfmsConfig[0].credentials as { apiKey?: string; storeQueue?: string };
      rfmsApiKey = creds.apiKey || rfmsApiKey;
      rfmsStoreQueue = creds.storeQueue || rfmsStoreQueue;
      rfmsBaseUrl = rfmsConfig[0].baseUrl || rfmsBaseUrl;
    }
  }

  // Get Asana credentials
  const asanaAccessToken = process.env.Asana_Pat;

  return {
    rfmsApiKey,
    rfmsStoreQueue,
    rfmsBaseUrl,
    asanaAccessToken
  };
}

export async function runScheduledSync(): Promise<any> {
  if (isRunning) {
    console.log("⚠️ Sync already in progress, skipping...");
    return { skipped: true, reason: "Sync already in progress" };
  }

  isRunning = true;
  console.log("🔄 Starting scheduled sync...");

  try {
    const { rfmsApiKey, rfmsStoreQueue, rfmsBaseUrl, asanaAccessToken } = await getCredentials();

    if (!rfmsApiKey || !rfmsStoreQueue) {
      throw new Error("RFMS credentials not configured");
    }

    const syncService = new EnhancedSyncService(
      rfmsApiKey,
      rfmsStoreQueue,
      rfmsBaseUrl,
      asanaAccessToken || undefined
    );

    // Sync jobs for the next 4 weeks
    const startDate = new Date();
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + 28);

    const result = await syncService.runSync({ startDate, endDate });

    lastSyncTime = new Date();
    lastSyncResult = result;

    console.log(`✅ Scheduled sync completed: ${result.tasksCreated} created, ${result.tasksUpdated} updated`);

    return result;
  } catch (error) {
    console.error("❌ Scheduled sync failed:", error);
    lastSyncResult = { error: error instanceof Error ? error.message : 'Unknown error' };
    throw error;
  } finally {
    isRunning = false;
  }
}

export function startScheduler(intervalMinutes: number = 60): void {
  if (syncInterval) {
    console.log("⚠️ Scheduler already running, stopping first...");
    stopScheduler();
  }

  const intervalMs = intervalMinutes * 60 * 1000;
  console.log(`🕐 Starting sync scheduler with ${intervalMinutes} minute interval`);

  // Run immediately on start
  runScheduledSync().catch(err => {
    console.error("Initial sync failed:", err);
  });

  // Then run at the specified interval
  syncInterval = setInterval(() => {
    runScheduledSync().catch(err => {
      console.error("Scheduled sync failed:", err);
    });
  }, intervalMs);
}

export function stopScheduler(): void {
  if (syncInterval) {
    clearInterval(syncInterval);
    syncInterval = null;
    console.log("🛑 Sync scheduler stopped");
  }
}

export function getSchedulerStatus(intervalMinutes: number = 60): SchedulerStatus {
  const isEnabled = syncInterval !== null;
  const nextSyncTime = isEnabled && lastSyncTime 
    ? new Date(lastSyncTime.getTime() + intervalMinutes * 60 * 1000)
    : null;

  return {
    isEnabled,
    intervalMinutes,
    isRunning,
    lastSyncTime,
    nextSyncTime,
    lastSyncResult
  };
}
