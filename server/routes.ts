import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { db } from "./db";
import { SyncService } from "./services/syncService";
import { rfmsParser } from "./services/parsingService";
import { NSOrderService } from "./services/nsOrderService";
import { ProductTypeService } from "./services/productTypeService";
import { 
  insertSyncMappingSchema, 
  insertApiConfigurationSchema,
  insertCompanySchema,
  insertSubdivisionSchema,
  insertContactSchema,
  insertContactSubdivisionAssignmentSchema,
  insertJobTypeCategorySchema,
  insertJobTypeSchema,
  insertProductTypeSchema,
  insertSubdivisionProductRangeSchema,
  syncTaskLinks
} from "@shared/schema";
import { z } from "zod";

export async function registerRoutes(app: Express): Promise<Server> {
  // SyncService now requires credentials - will be initialized when needed
  const nsOrderService = new NSOrderService();
  const productTypeService = new ProductTypeService();

  // Initialize sync service
  app.get("/api/init", async (req, res) => {
    try {
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Unknown error' 
      });
    }
  });

  // Dashboard stats
  app.get("/api/dashboard/stats", async (req, res) => {
    try {
      const today = new Date().toISOString().split('T')[0];
      const stats = await storage.getSyncStats(today);
      
      res.json({
        activeSyncs: stats?.activeSyncs || 0,
        todayUpdates: stats?.successfulSyncs || 0,
        failedSyncs: stats?.failedSyncs || 0,
        apiCalls: stats?.apiCalls || 0,
      });
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch dashboard stats' });
    }
  });

  // Recent sync activities
  app.get("/api/activities", async (req, res) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
      const activities = await storage.getSyncActivities(limit);
      res.json(activities);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch activities' });
    }
  });





  // Search Asana tasks by address with subdivision context
  app.get("/api/asana/search-tasks", async (req, res) => {
    try {
      const { address, subdivisionName } = req.query;
      
      if (!address || typeof address !== 'string') {
        return res.status(400).json({ error: 'Address parameter is required' });
      }

      // Get Asana credentials (prioritizing environment variables)
      const asanaCredentials = await getAsanaCredentials();

      // Import AsanaApiService dynamically to avoid circular dependency
      const { AsanaApiService } = await import('./services/asanaApi');
      const asanaService = new AsanaApiService(asanaCredentials.accessToken);
      
      // Search for tasks containing the address, with subdivision context if available
      const tasks = await asanaService.searchTasksByAddress(
        address, 
        subdivisionName as string | undefined
      );
      
      res.json({
        success: true,
        tasks: tasks || [],
        searchAddress: address,
        subdivisionContext: subdivisionName || null
      });
      
    } catch (error) {
      console.error('Error searching Asana tasks:', error);
      res.status(500).json({ 
        error: 'Failed to search Asana tasks',
        tasks: []
      });
    }
  });

  // Enhanced dashboard jobs grid with caching optimization
  app.get("/api/dashboard/jobs-grid", async (req, res) => {
    try {
      const { startDate, endDate, forceRefresh } = req.query;
      const shouldForceRefresh = forceRefresh === 'true';
      
      // Default to current week if no dates provided - limit to 7 days
      const today = new Date();
      const defaultStart = (typeof startDate === 'string' ? startDate : null) || today.toISOString().split('T')[0];
      const defaultEnd = (typeof endDate === 'string' ? endDate : null) || new Date(Date.now() + 6 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

      // Get RFMS credentials (prioritizing environment variables)
      const rfmsCredentials = await getRfmsCredentials();

      const { RFMSApiService } = await import("./services/rfmsApi");
      const rfmsApi = new RFMSApiService(
        rfmsCredentials.apiKey,
        rfmsCredentials.storeQueue,
        rfmsCredentials.baseUrl
      );

      let jobs;
      if (shouldForceRefresh) {
        // Force fresh sync from RFMS API
        console.log('Force refreshing RFMS jobs...');
        jobs = await rfmsApi.forceSync();
      } else {
        // Always use fresh data from RFMS to ensure we get all current jobs
        console.log('Getting fresh jobs from RFMS API...');
        const today = new Date();
        const startDate = defaultStart;
        const endDate = defaultEnd;
        jobs = await rfmsApi.getScheduledJobs(startDate, endDate);
      }
      
      // Filter out jobs starting with "CG" (Indy branch) and apply date range
      console.log(`Date range filtering: ${defaultStart} to ${defaultEnd}`);
      console.log(`Total jobs retrieved: ${jobs.length}`);
      
      const filteredJobs = jobs.filter(job => {
        // Skip CG jobs
        if (job.description?.startsWith('CG') || job.jobType?.startsWith('CG')) {
          return false;
        }

        // Apply date range filter based on scheduled date
        const jobDate = job.scheduledDate;
        if (jobDate) {
          return jobDate >= defaultStart && jobDate <= defaultEnd;
        }
        return true;
      }).slice(0, 50); // Limit to 50 for performance

      console.log(`Serving ${filteredJobs.length} jobs from ${shouldForceRefresh ? 'fresh sync' : 'direct RFMS API'}`);
      
      const allEnhancedJobs = filteredJobs;
      
      // Get subdivisions and contacts for CM lookup
      const subdivisions = await storage.getSubdivisions();
      const contacts = await storage.getContacts();
      
      // Group enhanced jobs by crew and date
      console.log(`Grouping ${allEnhancedJobs.length} jobs by crew and date`);
      
      const jobsGrid = allEnhancedJobs.reduce((grid, job) => {
        const crewName = (job as any).crewName?.trim() || job.installer?.trim() || 'Unassigned';
        const date = job.scheduledDate;
        
        // Log Monday jobs specifically
        if (date === '2025-09-08') {
          console.log(`Adding Monday job: ${job.description || job.id} to crew ${crewName}`);
        }

        
        if (!grid[crewName]) {
          grid[crewName] = {};
        }
        if (!grid[crewName][date]) {
          grid[crewName][date] = [];
        }
        
        // Use enhanced data if available, otherwise fall back to basic job data
        const enhanced = (job as any).enhanced;
        
        // Build address components from raw RFMS data (all jobs have this)
        const rawJob = job as any;
        
        // Extract address components - the raw RFMS data has these fields
        let street = rawJob.address?.trim() || rawJob.location?.trim() || '';
        let city = rawJob.city?.trim() || '';
        let state = rawJob.state?.trim() || '';
        let zip = rawJob.ZIP?.trim() || rawJob.zip?.trim() || '';
        let material = null;
        let quantity = null;
        let units = 'SF';
        
        // Override with enhanced data if available and valid
        if (enhanced && enhanced.address) {
          street = enhanced.address?.trim() || street;
          city = enhanced.city?.trim() || city;
          state = enhanced.state?.trim() || state;
          zip = enhanced.ZIP?.trim() || enhanced.zip?.trim() || zip;
          
          // Extract material and quantity from enhanced lines
          if (enhanced.lines && enhanced.lines.length > 0) {
            const firstLine = enhanced.lines[0];
            material = firstLine.material?.trim();
            quantity = firstLine.quantity;
            units = firstLine.units?.trim() || 'SF';
          }
        }
        
        // Try to extract material type from job name for color coding
        const jobName = enhanced?.jobName || rawJob.jobName || rawJob.jobType || '';
        if (!material && jobName) {
          if (jobName.toLowerCase().includes('cpt')) material = 'CARPET';
          else if (jobName.toLowerCase().includes('lvp')) material = 'LVP';
          else if (jobName.toLowerCase().includes('laminate')) material = 'LAMINATE';
          else if (jobName.toLowerCase().includes('tile')) material = 'TILE';
        }
        
        // Create address lines
        const fullAddress = street || '';
        const cityStateZip = [city, state, zip].filter(Boolean).join(' ');
        
        // Parse order number to find subdivision and CM1
        const orderNumber = enhanced?.documentNumber || rawJob.documentNumber || rawJob.description || '';
        let cm1Name: string | null = null;
        let subdivisionMatch: any = null;
        
        if (orderNumber && orderNumber.length >= 7) {
          // Extract subdivision code (characters 5-6 for 8-char format like P0123ABL)
          const subdivisionCode = orderNumber.substring(5, 7).toUpperCase();
          subdivisionMatch = subdivisions.find((sub: any) => sub.code === subdivisionCode);
          
          if (subdivisionMatch && subdivisionMatch.currentCm1Id) {
            const cm1Contact = contacts.find((contact: any) => contact.id === subdivisionMatch.currentCm1Id);
            cm1Name = cm1Contact?.name || null;
          }
        }

        const jobInfo = {
          jobId: rawJob.jobId || rawJob.id,
          jobName: jobName,
          documentNumber: enhanced?.documentNumber || rawJob.documentNumber || rawJob.description,
          address: street,
          fullAddress: fullAddress,
          cityStateZip: cityStateZip,
          customerName: enhanced?.customerName || rawJob.customerName,
          crewName: enhanced?.crewName?.trim() || rawJob.crewName?.trim() || rawJob.installer?.trim(),
          secondaryCrewName: enhanced?.secondaryCrewName?.trim() || rawJob.secondaryCrewName?.trim(),
          status: enhanced?.jobStatus || rawJob.jobStatus || rawJob.status || 'IN PROGRESS',
          salesperson: enhanced?.salesperson?.trim() || rawJob.salesperson?.trim(),
          city: city,
          state: state,
          zip: zip,
          phone: enhanced?.phone1?.trim() || enhanced?.phone2?.trim() || rawJob.phone1?.trim(),
          material: material,
          quantity: quantity,
          units: units,
          jobType: jobName,
          // Add subdivision and CM data
          subdivisionCode: subdivisionMatch?.code || null,
          subdivisionName: subdivisionMatch?.name || null,
          cm1Name: cm1Name
        };
        
        grid[crewName][date].push(jobInfo);
        
        return grid;
      }, {} as Record<string, Record<string, any[]>>);
      
      // Generate date range for grid headers
      const dates = [];
      const start = new Date(defaultStart);
      const end = new Date(defaultEnd);
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        dates.push(d.toISOString().split('T')[0]);
      }
      
      // Count Monday jobs in final grid
      let mondayJobsInGrid = 0;
      Object.values(jobsGrid).forEach(crewDates => {
        if ((crewDates as any)['2025-09-08']) {
          mondayJobsInGrid += ((crewDates as any)['2025-09-08'] as any[]).length;
        }
      });
      console.log(`Final grid contains ${mondayJobsInGrid} Monday jobs across ${Object.keys(jobsGrid).length} crews`);
      
      res.json({
        success: true,
        dateRange: { start: defaultStart, end: defaultEnd },
        dates,
        crews: Object.keys(jobsGrid).sort(),
        jobsGrid,
        totalJobs: allEnhancedJobs.length,
        dbStats: {
          fromDatabase: !shouldForceRefresh,
          backgroundSyncRunning: !shouldForceRefresh
        },
        filteredOut: jobs.length - filteredJobs.length
      });
    } catch (error) {
      console.error("Dashboard jobs grid error:", error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to fetch jobs grid" 
      });
    }
  });

  // Database management endpoints  
  app.get("/api/dashboard/db-status", async (req, res) => {
    try {
      // Get RFMS credentials (prioritizing environment variables)
      const rfmsCredentials = await getRfmsCredentials();

      const { RFMSApiService } = await import("./services/rfmsApi");
      const rfmsApi = new RFMSApiService(
        rfmsCredentials.apiKey,
        rfmsCredentials.storeQueue,
        rfmsCredentials.baseUrl
      );
      
      const jobsCount = await rfmsApi.getJobsCount();
      const lastSyncTime = await rfmsApi.getLastSyncTime();
      
      res.json({
        jobsCount,
        lastSyncTime,
        persistenceEnabled: true
      });
    } catch (error) {
      res.status(500).json({ error: 'Failed to get database status' });
    }
  });

  app.post("/api/dashboard/force-sync", async (req, res) => {
    try {
      // Get RFMS credentials (prioritizing environment variables)  
      const rfmsCredentials = await getRfmsCredentials();

      const { RFMSApiService } = await import("./services/rfmsApi");
      const rfmsApi = new RFMSApiService(
        rfmsCredentials.apiKey,
        rfmsCredentials.storeQueue,
        rfmsCredentials.baseUrl
      );
      
      const freshJobs = await rfmsApi.forceSync();
      res.json({ 
        success: true, 
        message: `Successfully synced ${freshJobs.length} jobs to database`,
        jobsCount: freshJobs.length
      });
    } catch (error) {
      res.status(500).json({ error: 'Failed to force sync' });
    }
  });

  // Pre-walk status endpoint
  app.get("/api/prewalk/status/:jobId", async (req, res) => {
    try {
      const { jobId } = req.params;
      
      // Get job details - try from both database and live RFMS API
      const { rfmsJobsService } = await import("./services/rfmsJobsService");
      let allJobs = await rfmsJobsService.getAllJobs();
      
      // Look for job by jobId (numeric) or documentNumber (alphanumeric like L1185LPL)
      let job = allJobs.find((j: any) => 
        j.jobId?.toString() === jobId || j.documentNumber === jobId
      );
      
      // If not found in database, try getting fresh data from RFMS API
      if (!job) {
        try {
          const rfmsConfig = await storage.getApiConfigurationByProvider('rfms');
          if (rfmsConfig && rfmsConfig.credentials) {
            const { RFMSApiService } = await import("./services/rfmsApi");
            const credentials = rfmsConfig.credentials as { 
              apiKey?: string; 
              storeQueue?: string; 
              baseUrl?: string; 
            };
            
            if (credentials.apiKey && credentials.storeQueue && credentials.baseUrl) {
              const rfmsApi = new RFMSApiService(
                credentials.apiKey,
                credentials.storeQueue,
                credentials.baseUrl
              );
              
              // Get fresh jobs from RFMS API
              const weekStart = new Date();
              weekStart.setDate(weekStart.getDate() - weekStart.getDay());
              const weekEnd = new Date(weekStart);
              weekEnd.setDate(weekStart.getDate() + 6);
              
              const freshJobs = await rfmsApi.getScheduledJobs(
                weekStart.toISOString().split('T')[0],
                weekEnd.toISOString().split('T')[0]
              );
              
              // Look for job in fresh RFMS data
              job = freshJobs.find((j: any) => 
                j.jobId?.toString() === jobId || j.documentNumber === jobId
              );
            }
          }
        } catch (error) {
          console.error('Failed to fetch from RFMS API:', error);
        }
      }
      
      if (!job) {
        return res.status(404).json({ error: 'Job not found' });
      }
      
      // Get Asana credentials (prioritizing environment variables)
      let asanaCredentials;
      try {
        asanaCredentials = await getAsanaCredentials();
      } catch (error) {
        return res.json({
          status: 'not_configured',
          message: 'Asana API not configured - no credentials found'
        });
      }
      
      // Search for pre-walk task
      const { AsanaApiService } = await import("./services/asanaApi");
      const asanaApi = new AsanaApiService(asanaCredentials.accessToken);
      
      const address = job.address?.trim();
      const jobType = job.jobName || job.documentNumber || '';
      
      if (!address) {
        return res.json({
          status: 'no_address',
          message: 'Job has no address for pre-walk lookup'
        });
      }
      
      const preWalkResult = await asanaApi.findPreWalkTask(address, jobType);
      
      res.json({
        success: true,
        jobId,
        address,
        jobType,
        preWalk: preWalkResult
      });
      
    } catch (error) {
      console.error(`Failed to get pre-walk status for job ${req.params.jobId}:`, error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to get pre-walk status" 
      });
    }
  });

  // Order Details - Comprehensive order information with all related data
  app.get("/api/orders/:orderId", async (req, res) => {
    try {
      const orderId = req.params.orderId;
      
      // First, get all the related data we'll need
      const [subdivisions, contacts, companies] = await Promise.all([
        storage.getSubdivisions(),
        storage.getContacts(),
        storage.getCompanies()
      ]);

      // Get order details from RFMS using existing cache/service
      let orderData = null;
      let parsedOrder = null;

      try {
        // First, try to find the order in the database cache
        const { rfmsJobsService } = await import("./services/rfmsJobsService");
        
        let foundJob = null;
        
        try {
          const allJobs = await rfmsJobsService.getAllJobs();
          foundJob = allJobs.find((job: any) => 
            job.documentNumber === orderId || job.jobId?.toString() === orderId
          );
        } catch (error) {
          console.log('Cache lookup failed, will try direct API calls');
        }

        // If not found in cache, make direct RFMS API calls
        if (!foundJob) {
          console.log(`Order ${orderId} not found in cache, trying direct RFMS API calls...`);
          
          try {
            // Get RFMS credentials (prioritizing environment variables)
            const rfmsCredentials = await getRfmsCredentials();
            
            const { RFMSApiService } = await import("./services/rfmsApi");
            const rfmsApi = new RFMSApiService(
              rfmsCredentials.apiKey,
              rfmsCredentials.storeQueue,
              rfmsCredentials.baseUrl
            );

            // Try multiple RFMS API methods to find the order
            console.log(`Trying getScheduledJobsForOrder for: ${orderId}`);
            const scheduledJobs = await rfmsApi.getScheduledJobsForOrder(orderId);
            
            if (scheduledJobs && scheduledJobs.length > 0) {
              foundJob = scheduledJobs[0]; // Use the first scheduled job as the primary order
              console.log(`Found order ${orderId} via getScheduledJobsForOrder`);
            } else {
              // Try getJob if it looks like a job ID (numeric)
              if (/^\d+$/.test(orderId)) {
                console.log(`Trying getJob for: ${orderId}`);
                const directJob = await rfmsApi.getJob(orderId);
                if (directJob) {
                  foundJob = directJob;
                  console.log(`Found order ${orderId} via getJob`);
                }
              }
            }
          } catch (apiError) {
            console.error(`RFMS API error for ${orderId}:`, apiError);
            return res.status(502).json({ 
              error: 'Unable to connect to RFMS API', 
              details: apiError instanceof Error ? apiError.message : 'Unknown API error'
            });
          }
        }

        if (foundJob) {
          // Transform job to API format for consistency
          try {
            const rfmsCredentials = await getRfmsCredentials();
            
            const { RFMSApiService } = await import("./services/rfmsApi");
            const rfmsApi = new RFMSApiService(
              rfmsCredentials.apiKey,
              rfmsCredentials.storeQueue,
              rfmsCredentials.baseUrl
            );
            orderData = rfmsApi.transformJob(foundJob);
          } catch (transformError) {
            console.error(`Error transforming job data for ${orderId}:`, transformError);
            // If transform fails, use raw job data in a normalized format
            orderData = {
              id: foundJob.jobId?.toString() || foundJob.id,
              jobName: foundJob.jobName,
              documentNumber: foundJob.documentNumber,
              address: foundJob.address,
              city: foundJob.city,
              state: foundJob.state,
              ZIP: foundJob.ZIP,
              jobStatus: foundJob.jobStatus,
              crewName: foundJob.crewName,
              scheduledStart: foundJob.scheduledStart,
              scheduledEnd: foundJob.scheduledEnd,
              startTime: foundJob.startTime,
              endTime: foundJob.endTime,
              salesperson: foundJob.salesperson
            };
          }
        } else {
          // If still not found after all attempts
          return res.status(404).json({ error: 'Order not found' });
        }
      } catch (error) {
        console.error(`Failed to fetch job details for ${orderId}:`, error);
        // Return error if we can't find the order
        return res.status(404).json({ error: 'Order not found' });
      }

      // Parse the order number to extract subdivision and other info
      if (orderId && orderId.length >= 7) {
        try {
          const parseResult = await rfmsParser.parseOrderNumber(orderId);
          if (parseResult.confidence > 0.3) {
            parsedOrder = parseResult;
          }
        } catch (error) {
          console.error(`Failed to parse order number ${orderId}:`, error);
        }
      }

      // Find matching subdivision based on parsed info or try to match by code
      let matchingSubdivision: any = null;
      let relatedContacts: any[] = [];

      if (parsedOrder?.subdivision?.name) {
        // Try to find subdivision by name first
        matchingSubdivision = subdivisions.find((sub: any) => 
          sub.name.toLowerCase().includes(parsedOrder.subdivision!.name.toLowerCase()) ||
          parsedOrder.subdivision!.name.toLowerCase().includes(sub.name.toLowerCase())
        );
      }

      // If no match by name, try by code (characters 5-6 for 8-char format like P0123ABL)
      if (!matchingSubdivision && orderId.length >= 7) {
        const subdivisionCode = orderId.substring(5, 7).toUpperCase();
        matchingSubdivision = subdivisions.find((sub: any) => sub.code === subdivisionCode);
      }

      // Get all related contacts for the subdivision
      if (matchingSubdivision) {
        const contactIds = [
          matchingSubdivision.currentCm1Id,
          matchingSubdivision.currentCm2Id,
          matchingSubdivision.currentCm3Id,
          matchingSubdivision.prewalkTechnicianId,
          matchingSubdivision.concreteContactId,
          matchingSubdivision.framingContactId,
          matchingSubdivision.drywallContactId,
          matchingSubdivision.plumbingContactId,
          matchingSubdivision.hvacContactId
        ].filter(Boolean);

        relatedContacts = contacts.filter((contact: any) => 
          contactIds.includes(contact.id)
        );
      }

      res.json({
        success: true,
        order: orderData,
        subdivision: matchingSubdivision,
        contacts: relatedContacts,
        companies: matchingSubdivision ? 
          companies.filter((company: any) => company.id === matchingSubdivision.companyId) : 
          [],
        parsedOrder: parsedOrder
      });

    } catch (error) {
      console.error("Order details error:", error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : "Failed to fetch order details" 
      });
    }
  });

  // Related Orders endpoint - search for orders at the same address
  app.get("/api/rfms/related-orders/:orderId", async (req, res) => {
    try {
      const orderId = req.params.orderId;
      
      // First, get the order details to extract address and store information
      const { rfmsJobsService } = await import("./services/rfmsJobsService");
      const allJobs = await rfmsJobsService.getAllJobs();
      const currentOrder = allJobs.find((job: any) => 
        job.documentNumber === orderId || job.jobId?.toString() === orderId
      );

      if (!currentOrder) {
        return res.status(404).json({ 
          success: false, 
          error: 'Current order not found',
          relatedOrders: []
        });
      }

      // Extract address and store information
      const searchAddress = currentOrder.address;
      const storeNumber = currentOrder.storeNumber;
      
      if (!searchAddress) {
        return res.json({ 
          success: true, 
          relatedOrders: [], 
          message: 'No address available for search'
        });
      }

      // Get RFMS credentials
      const rfmsCredentials = await getRfmsCredentials();
      
      // Import and initialize RFMS API service
      const { RFMSApiService } = await import("./services/rfmsApi");
      const rfmsApi = new RFMSApiService(
        rfmsCredentials.apiKey,
        rfmsCredentials.storeQueue,
        rfmsCredentials.baseUrl
      );

      // Search for related orders by address
      // Use store number from current order, fallback to store 32 if not available
      const storeNumbers = storeNumber ? [storeNumber] : [32];
      const relatedOrders = await rfmsApi.searchOrdersByAddress(searchAddress, storeNumbers);
      
      // Filter out the current order from results
      const filteredOrders = relatedOrders.filter((order: any) => 
        order.documentNumber !== orderId && order.databaseId?.toString() !== orderId
      );

      console.log(`Found ${filteredOrders.length} related orders for ${orderId} at address: ${searchAddress}`);

      // Enhance orders with Schedule Pro jobs using direct API calls
      const orderNumbers = filteredOrders
        .map((order: any) => order.documentNumber)
        .filter((num: string) => num); // Remove any undefined/null order numbers

      console.log(`Getting Schedule Pro jobs for orders: ${orderNumbers.join(', ')}`);

      // Get Schedule Pro jobs for each order using dedicated API endpoint
      const enhancedOrders = await Promise.all(
        filteredOrders.map(async (order: any) => {
          try {
            const scheduleProJobs = await rfmsApi.getScheduledJobsForOrder(order.documentNumber);
            return {
              ...order,
              scheduleProJobs: scheduleProJobs || []
            };
          } catch (error) {
            console.error(`Failed to get scheduled jobs for order ${order.documentNumber}:`, error);
            return {
              ...order,
              scheduleProJobs: []
            };
          }
        })
      );

      // Count total scheduled jobs
      const totalScheduleProJobs = enhancedOrders.reduce((total, order) => 
        total + (order.scheduleProJobs?.length || 0), 0
      );

      console.log(`Found ${totalScheduleProJobs} total Schedule Pro jobs across all related orders`);

      res.json({
        success: true,
        relatedOrders: enhancedOrders,
        searchAddress: searchAddress,
        currentOrderId: orderId,
        totalFound: enhancedOrders.length,
        scheduleProJobsCount: totalScheduleProJobs
      });

    } catch (error) {
      console.error("Related orders search error:", error);
      res.status(500).json({ 
        success: false,
        error: error instanceof Error ? error.message : "Failed to search related orders",
        relatedOrders: []
      });
    }
  });

  // Helper function to get RFMS credentials - prioritize Replit environment variables
  const getRfmsCredentials = async () => {
    // First, try to use Replit environment variables
    const envApiKey = process.env.Rfms_apikey;
    const envStoreQueue = process.env.Rfms_store;
    
    if (envApiKey && envStoreQueue) {
      return {
        apiKey: envApiKey,
        storeQueue: envStoreQueue,
        baseUrl: "https://api.rfms.online"
      };
    }

    // Fallback to database configuration (for development/testing)
    const rfmsConfig = await storage.getApiConfigurations()
      .then(configs => configs.find(c => c.provider === 'rfms' && c.isActive));
    
    if (!rfmsConfig) {
      throw new Error('RFMS API not configured - neither environment variables nor database config found');
    }

    const credentials = rfmsConfig.credentials as { apiKey?: string; storeQueue?: string };
    if (!credentials.apiKey || !credentials.storeQueue) {
      throw new Error('RFMS credentials missing in database configuration');
    }

    return {
      apiKey: credentials.apiKey,
      storeQueue: credentials.storeQueue,
      baseUrl: rfmsConfig.baseUrl || "https://api.rfms.online"
    };
  };

  // Helper function to get Asana credentials - prioritize Replit environment variables
  const getAsanaCredentials = async () => {
    // First, try to use Replit environment variables
    const envAccessToken = process.env.Asana_Pat;
    
    if (envAccessToken) {
      return {
        accessToken: envAccessToken,
        baseUrl: "https://app.asana.com/api/1.0"
      };
    }

    // Fallback to database configuration (for development/testing)
    const asanaConfig = await storage.getApiConfigurations()
      .then(configs => configs.find(c => c.provider === 'asana' && c.isActive));
    
    if (!asanaConfig) {
      throw new Error('Asana API not configured - neither environment variables nor database config found');
    }

    const credentials = asanaConfig.credentials as { accessToken?: string };
    if (!credentials.accessToken) {
      throw new Error('Asana access token missing in database configuration');
    }

    return {
      accessToken: credentials.accessToken,
      baseUrl: asanaConfig.baseUrl || "https://app.asana.com/api/1.0"
    };
  };

  // Sync Operations - New automation endpoints
  app.post("/api/sync/run", async (req, res) => {
    try {
      const { startDate, endDate, testMode = false, dryRun = false, maxJobs = null } = req.body;
      const dateRange = startDate && endDate ? {
        startDate: new Date(startDate),
        endDate: new Date(endDate)
      } : undefined;

      const syncOptions = {
        testMode: Boolean(testMode),
        dryRun: Boolean(dryRun),
        maxJobs: maxJobs ? parseInt(maxJobs) : null
      };

      const rfmsCredentials = await getRfmsCredentials();
      const { SyncService } = await import("./services/syncService");
      const syncService = new SyncService(rfmsCredentials.apiKey, rfmsCredentials.storeQueue, rfmsCredentials.baseUrl);
      
      const summary = await syncService.syncPrewalkTasks(dateRange, syncOptions);
      res.json(summary);
    } catch (error) {
      console.error("Sync error:", error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : 'Sync failed' 
      });
    }
  });

  // Preview sync - shows what jobs would be processed without executing
  app.post("/api/sync/preview", async (req, res) => {
    try {
      const { startDate, endDate, maxJobs = 10 } = req.body;
      const dateRange = startDate && endDate ? {
        startDate: new Date(startDate),
        endDate: new Date(endDate)
      } : undefined;

      const rfmsCredentials = await getRfmsCredentials();
      const { SyncService } = await import("./services/syncService");
      const syncService = new SyncService(rfmsCredentials.apiKey, rfmsCredentials.storeQueue, rfmsCredentials.baseUrl);

      const preview = await syncService.previewSync(dateRange, parseInt(maxJobs));
      res.json(preview);
    } catch (error) {
      console.error("Sync preview error:", error);
      res.status(500).json({ 
        error: error instanceof Error ? error.message : 'Preview failed' 
      });
    }
  });

  app.get("/api/sync/status", async (req, res) => {
    try {
      const rfmsCredentials = await getRfmsCredentials();
      const { SyncService } = await import("./services/syncService");
      const syncService = new SyncService(rfmsCredentials.apiKey, rfmsCredentials.storeQueue, rfmsCredentials.baseUrl);
      
      const health = await syncService.healthCheck();
      res.json(health);
    } catch (error) {
      res.status(500).json({ error: 'Failed to check sync status' });
    }
  });

  app.get("/api/sync/stats", async (req, res) => {
    try {
      const days = req.query.days ? parseInt(req.query.days as string) : 7;
      const rfmsCredentials = await getRfmsCredentials();
      const { SyncService } = await import("./services/syncService");
      const syncService = new SyncService(rfmsCredentials.apiKey, rfmsCredentials.storeQueue, rfmsCredentials.baseUrl);
      
      const stats = await syncService.getSyncStats(days);
      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch sync statistics' });
    }
  });

  // Note: Sync mappings functionality moved to subdivisions table

  // API configurations
  app.get("/api/configurations", async (req, res) => {
    try {
      const configs = await storage.getApiConfigurations();
      // Remove sensitive credentials from response
      const sanitized = configs.map(config => ({
        ...config,
        credentials: config.provider === 'rfms' ? { apiKey: '***' } : { accessToken: '***' }
      }));
      res.json(sanitized);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch configurations' });
    }
  });

  app.post("/api/configurations", async (req, res) => {
    try {
      const validatedData = insertApiConfigurationSchema.parse(req.body);
      const config = await storage.createApiConfiguration(validatedData);
      res.status(201).json({
        ...config,
        credentials: config.provider === 'rfms' ? { apiKey: '***' } : { accessToken: '***' }
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ error: 'Invalid input', details: error.errors });
      } else {
        res.status(500).json({ error: 'Failed to create configuration' });
      }
    }
  });

  app.put("/api/configurations/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const updates = req.body;
      const config = await storage.updateApiConfiguration(id, updates);
      
      if (!config) {
        return res.status(404).json({ error: 'Configuration not found' });
      }
      
      res.json({
        ...config,
        credentials: config.provider === 'rfms' ? { apiKey: '***' } : { accessToken: '***' }
      });
    } catch (error) {
      res.status(500).json({ error: 'Failed to update configuration' });
    }
  });

  // Manual sync trigger
  app.post("/api/sync/manual", async (req, res) => {
    try {
      const rfmsCredentials = await getRfmsCredentials();
      const { SyncService } = await import("./services/syncService");
      const syncService = new SyncService(rfmsCredentials.apiKey, rfmsCredentials.storeQueue, rfmsCredentials.baseUrl);
      
      const result = await syncService.syncPrewalkTasks();
      res.json(result);
    } catch (error) {
      res.status(500).json({ 
        error: 'Manual sync failed', 
        message: error instanceof Error ? error.message : 'Unknown error' 
      });
    }
  });

  // Test API connections
  app.post("/api/sync/test-connections", async (req, res) => {
    try {
      const results = { rfms: { connected: false }, asana: { connected: false } }; // Simplified test
      res.json(results);
    } catch (error) {
      res.status(500).json({ 
        error: 'Connection test failed', 
        message: error instanceof Error ? error.message : 'Unknown error' 
      });
    }
  });

  // Enhanced Sync API - with task tracking and updates
  app.post("/api/sync/enhanced/run", async (req, res) => {
    try {
      const { startDate, endDate, dryRun = false, maxJobs = null } = req.body;
      
      const rfmsCredentials = await getRfmsCredentials();
      let asanaAccessToken: string | undefined;
      
      try {
        const asanaCredentials = await getAsanaCredentials();
        asanaAccessToken = asanaCredentials.accessToken;
      } catch (e) {
        console.log("Asana credentials not available, running in dry-run mode");
      }

      const { EnhancedSyncService } = await import("./services/enhancedSyncService");
      const syncService = new EnhancedSyncService(
        rfmsCredentials.apiKey,
        rfmsCredentials.storeQueue,
        rfmsCredentials.baseUrl,
        asanaAccessToken
      );

      const dateRange = startDate && endDate ? {
        startDate: new Date(startDate),
        endDate: new Date(endDate)
      } : {
        startDate: new Date(),
        endDate: new Date(Date.now() + 28 * 24 * 60 * 60 * 1000) // 4 weeks ahead
      };

      const result = await syncService.runSync(dateRange, {
        dryRun: Boolean(dryRun),
        maxJobs: maxJobs ? parseInt(maxJobs) : null
      });

      res.json(result);
    } catch (error) {
      console.error("Enhanced sync error:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Enhanced sync failed'
      });
    }
  });

  // Enhanced sync health check
  app.get("/api/sync/enhanced/health", async (req, res) => {
    try {
      const rfmsCredentials = await getRfmsCredentials();
      let asanaAccessToken: string | undefined;
      
      try {
        const asanaCredentials = await getAsanaCredentials();
        asanaAccessToken = asanaCredentials.accessToken;
      } catch (e) {
        // Asana not configured
      }

      const { EnhancedSyncService } = await import("./services/enhancedSyncService");
      const syncService = new EnhancedSyncService(
        rfmsCredentials.apiKey,
        rfmsCredentials.storeQueue,
        rfmsCredentials.baseUrl,
        asanaAccessToken
      );

      const health = await syncService.healthCheck();
      res.json(health);
    } catch (error) {
      res.status(500).json({
        error: 'Health check failed',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Scheduler control endpoints
  app.post("/api/sync/scheduler/start", async (req, res) => {
    try {
      const { intervalMinutes = 60 } = req.body;
      const { startScheduler } = await import("./services/syncScheduler");
      startScheduler(intervalMinutes);
      res.json({ success: true, message: `Scheduler started with ${intervalMinutes} minute interval` });
    } catch (error) {
      res.status(500).json({
        error: 'Failed to start scheduler',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  app.post("/api/sync/scheduler/stop", async (req, res) => {
    try {
      const { stopScheduler } = await import("./services/syncScheduler");
      stopScheduler();
      res.json({ success: true, message: 'Scheduler stopped' });
    } catch (error) {
      res.status(500).json({
        error: 'Failed to stop scheduler',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  app.get("/api/sync/scheduler/status", async (req, res) => {
    try {
      const { getSchedulerStatus } = await import("./services/syncScheduler");
      const status = getSchedulerStatus();
      res.json(status);
    } catch (error) {
      res.status(500).json({
        error: 'Failed to get scheduler status',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Get sync task links (tracked relationships)
  app.get("/api/sync/task-links", async (req, res) => {
    try {
      const links = await db.select().from(syncTaskLinks).limit(100);
      res.json(links);
    } catch (error) {
      res.status(500).json({
        error: 'Failed to fetch task links',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Connection status
  app.get("/api/connection-status", async (req, res) => {
    try {
      const configs = await storage.getApiConfigurations();
      const rfmsConfig = configs.find(c => c.provider === 'rfms');
      const asanaConfig = configs.find(c => c.provider === 'asana');

      res.json({
        rfms: {
          connected: rfmsConfig?.healthStatus === 'connected',
          lastCheck: rfmsConfig?.lastHealthCheck,
          url: rfmsConfig?.baseUrl || 'api2docs.rfms.online',
        },
        asana: {
          connected: asanaConfig?.healthStatus === 'connected',
          lastCheck: asanaConfig?.lastHealthCheck,
          url: 'app.asana.com',
        }
      });
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch connection status' });
    }
  });

  // Companies API
  app.get("/api/companies", async (req, res) => {
    try {
      const companies = await storage.getCompanies();
      res.json(companies);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch companies' });
    }
  });

  app.post("/api/companies", async (req, res) => {
    try {
      const data = insertCompanySchema.parse(req.body);
      const company = await storage.createCompany(data);
      res.status(201).json(company);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ error: 'Invalid input', details: error.errors });
      } else {
        res.status(500).json({ error: 'Failed to create company' });
      }
    }
  });

  app.put("/api/companies/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const data = insertCompanySchema.partial().parse(req.body);
      const company = await storage.updateCompany(id, data);
      
      if (!company) {
        return res.status(404).json({ error: 'Company not found' });
      }
      
      res.json(company);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ error: 'Invalid input', details: error.errors });
      } else {
        res.status(500).json({ error: 'Failed to update company' });
      }
    }
  });

  app.delete("/api/companies/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const deleted = await storage.deleteCompany(id);
      
      if (!deleted) {
        return res.status(404).json({ error: 'Company not found' });
      }
      
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: 'Failed to delete company' });
    }
  });

  // Subdivisions API
  app.get("/api/subdivisions", async (req, res) => {
    try {
      const subdivisions = await storage.getSubdivisions();
      res.json(subdivisions);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch subdivisions' });
    }
  });

  app.post("/api/subdivisions", async (req, res) => {
    try {
      console.log("Creating subdivision with data:", req.body);
      const data = insertSubdivisionSchema.parse(req.body);
      console.log("Parsed subdivision data:", data);
      const subdivision = await storage.createSubdivision(data);
      res.status(201).json(subdivision);
    } catch (error) {
      console.error("Subdivision creation error:", error);
      if (error instanceof z.ZodError) {
        console.error("Validation errors:", error.errors);
        res.status(400).json({ error: 'Invalid input', details: error.errors });
      } else {
        res.status(500).json({ error: 'Failed to create subdivision', details: error instanceof Error ? error.message : String(error) });
      }
    }
  });

  app.put("/api/subdivisions/:id", async (req, res) => {
    try {
      const { id } = req.params;
      console.log("Updating subdivision:", id, "with data:", req.body);
      const data = insertSubdivisionSchema.partial().parse(req.body);
      console.log("Parsed data:", data);
      const subdivision = await storage.updateSubdivision(id, data);
      
      if (!subdivision) {
        return res.status(404).json({ error: 'Subdivision not found' });
      }
      
      res.json(subdivision);
    } catch (error) {
      console.error("Subdivision update error:", error);
      if (error instanceof z.ZodError) {
        console.error("Validation errors:", error.errors);
        res.status(400).json({ error: 'Invalid input', details: error.errors });
      } else {
        res.status(500).json({ error: 'Failed to update subdivision', details: error instanceof Error ? error.message : String(error) });
      }
    }
  });

  app.delete("/api/subdivisions/:id", async (req, res) => {
    try {
      const { id } = req.params;
      console.log(`Attempting to delete subdivision: ${id}`);
      
      // First, delete related product ranges
      try {
        await storage.deleteSubdivisionProductRangesBySubdivisionId(id);
        console.log(`Deleted product ranges for subdivision: ${id}`);
      } catch (rangeError) {
        console.log(`No product ranges to delete for subdivision: ${id}`, rangeError);
        // Continue with subdivision deletion even if there are no ranges
      }
      
      const deleted = await storage.deleteSubdivision(id);
      
      if (!deleted) {
        return res.status(404).json({ error: 'Subdivision not found' });
      }
      
      console.log(`Successfully deleted subdivision: ${id}`);
      res.status(204).send();
    } catch (error) {
      console.error(`Failed to delete subdivision ${req.params.id}:`, error);
      res.status(500).json({ 
        error: 'Failed to delete subdivision', 
        details: error instanceof Error ? error.message : String(error) 
      });
    }
  });

  // Product Types API
  app.get("/api/product-types", async (req, res) => {
    try {
      const productTypes = await storage.getProductTypes();
      res.json(productTypes);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch product types' });
    }
  });

  // Subdivision Product Ranges API
  // Get all subdivision product ranges (for auto-expansion logic)
  app.get("/api/subdivision-product-ranges", async (req, res) => {
    try {
      const ranges = await storage.getAllSubdivisionProductRanges();
      res.json(ranges);
    } catch (error) {
      res.status(500).json({ 
        error: 'Failed to fetch all subdivision product ranges', 
        details: error instanceof Error ? error.message : String(error) 
      });
    }
  });

  app.get("/api/subdivisions/:id/product-ranges", async (req, res) => {
    try {
      const { id } = req.params;
      const ranges = await storage.getSubdivisionProductRanges(id);
      res.json(ranges);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch subdivision product ranges' });
    }
  });

  app.post("/api/subdivisions/:id/product-ranges", async (req, res) => {
    try {
      const { id } = req.params;
      const data = {
        subdivisionId: id,
        productTypeId: req.body.productTypeId,
        startLot: req.body.startLot,
        endLot: req.body.endLot,
        constructionManagerId: req.body.constructionManagerId || null,
      };
      const range = await storage.createSubdivisionProductRange(data);
      res.status(201).json(range);
    } catch (error) {
      res.status(500).json({ error: 'Failed to create product range' });
    }
  });

  app.put("/api/subdivision-product-ranges/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const data = {
        productTypeId: req.body.productTypeId,
        startLot: req.body.startLot,
        endLot: req.body.endLot,
        constructionManagerId: req.body.constructionManagerId || null,
      };
      const range = await storage.updateSubdivisionProductRange(id, data);
      
      if (!range) {
        return res.status(404).json({ error: 'Product range not found' });
      }
      
      res.json(range);
    } catch (error) {
      res.status(500).json({ error: 'Failed to update product range' });
    }
  });

  app.delete("/api/subdivision-product-ranges/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const deleted = await storage.deleteSubdivisionProductRange(id);
      
      if (!deleted) {
        return res.status(404).json({ error: 'Product range not found' });
      }
      
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: 'Failed to delete product range' });
    }
  });

  // Contacts API
  app.get("/api/contacts", async (req, res) => {
    try {
      const contacts = await storage.getContacts();
      res.json(contacts);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch contacts' });
    }
  });

  app.post("/api/contacts", async (req, res) => {
    try {
      const data = insertContactSchema.parse(req.body);
      const contact = await storage.createContact(data);
      res.status(201).json(contact);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ error: 'Invalid input', details: error.errors });
      } else {
        res.status(500).json({ error: 'Failed to create contact' });
      }
    }
  });

  app.put("/api/contacts/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const data = insertContactSchema.partial().parse(req.body);
      const contact = await storage.updateContact(id, data);
      
      if (!contact) {
        return res.status(404).json({ error: 'Contact not found' });
      }
      
      res.json(contact);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ error: 'Invalid input', details: error.errors });
      } else {
        res.status(500).json({ error: 'Failed to update contact' });
      }
    }
  });

  app.delete("/api/contacts/:id", async (req, res) => {
    try {
      const { id } = req.params;
      console.log(`Attempting to delete contact: ${id}`);
      
      // Check if contact exists first
      const existingContact = await storage.getContact(id);
      if (!existingContact) {
        console.log(`Contact not found: ${id}`);
        return res.status(404).json({ error: 'Contact not found' });
      }
      
      const deleted = await storage.deleteContact(id);
      
      if (!deleted) {
        console.log(`Failed to delete contact: ${id}`);
        return res.status(500).json({ error: 'Failed to delete contact from database' });
      }
      
      console.log(`Successfully deleted contact: ${id}`);
      res.status(204).send();
    } catch (error) {
      console.error(`Error deleting contact ${req.params.id}:`, error);
      res.status(500).json({ 
        error: 'Failed to delete contact',
        details: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Contact Subdivision Assignments API
  app.get("/api/contact-assignments", async (req, res) => {
    try {
      const assignments = await storage.getContactSubdivisionAssignments();
      res.json(assignments);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch contact assignments' });
    }
  });

  app.post("/api/contact-assignments", async (req, res) => {
    try {
      const data = insertContactSubdivisionAssignmentSchema.parse(req.body);
      const assignment = await storage.createContactSubdivisionAssignment(data);
      res.status(201).json(assignment);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ error: 'Invalid input', details: error.errors });
      } else {
        res.status(500).json({ error: 'Failed to create contact assignment' });
      }
    }
  });

  app.put("/api/contact-assignments/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const data = insertContactSubdivisionAssignmentSchema.partial().parse(req.body);
      const assignment = await storage.updateContactSubdivisionAssignment(id, data);
      
      if (!assignment) {
        return res.status(404).json({ error: 'Contact assignment not found' });
      }
      
      res.json(assignment);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ error: 'Invalid input', details: error.errors });
      } else {
        res.status(500).json({ error: 'Failed to update contact assignment' });
      }
    }
  });

  app.delete("/api/contact-assignments/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const deleted = await storage.deleteContactSubdivisionAssignment(id);
      
      if (!deleted) {
        return res.status(404).json({ error: 'Contact assignment not found' });
      }
      
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: 'Failed to delete contact assignment' });
    }
  });

  // Job Type Categories API
  app.get("/api/job-type-categories", async (req, res) => {
    try {
      const categories = await storage.getJobTypeCategories();
      res.json(categories);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch job type categories' });
    }
  });

  app.post("/api/job-type-categories", async (req, res) => {
    try {
      const data = insertJobTypeCategorySchema.parse(req.body);
      const category = await storage.createJobTypeCategory(data);
      res.status(201).json(category);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ error: 'Invalid input', details: error.errors });
      } else {
        res.status(500).json({ error: 'Failed to create job type category' });
      }
    }
  });

  app.put("/api/job-type-categories/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const data = insertJobTypeCategorySchema.partial().parse(req.body);
      const category = await storage.updateJobTypeCategory(id, data);
      
      if (!category) {
        return res.status(404).json({ error: 'Job type category not found' });
      }
      
      res.json(category);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ error: 'Invalid input', details: error.errors });
      } else {
        res.status(500).json({ error: 'Failed to update job type category' });
      }
    }
  });

  app.delete("/api/job-type-categories/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const deleted = await storage.deleteJobTypeCategory(id);
      
      if (!deleted) {
        return res.status(404).json({ error: 'Job type category not found' });
      }
      
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: 'Failed to delete job type category' });
    }
  });

  // Job Types API
  app.get("/api/job-types", async (req, res) => {
    try {
      const jobTypes = await storage.getJobTypes();
      res.json(jobTypes);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch job types' });
    }
  });

  app.post("/api/job-types", async (req, res) => {
    try {
      const data = insertJobTypeSchema.parse(req.body);
      const jobType = await storage.createJobType(data);
      res.status(201).json(jobType);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ error: 'Invalid input', details: error.errors });
      } else {
        res.status(500).json({ error: 'Failed to create job type' });
      }
    }
  });

  app.put("/api/job-types/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const data = insertJobTypeSchema.partial().parse(req.body);
      const jobType = await storage.updateJobType(id, data);
      
      if (!jobType) {
        return res.status(404).json({ error: 'Job type not found' });
      }
      
      res.json(jobType);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ error: 'Invalid input', details: error.errors });
      } else {
        res.status(500).json({ error: 'Failed to update job type' });
      }
    }
  });

  app.delete("/api/job-types/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const deleted = await storage.deleteJobType(id);
      
      if (!deleted) {
        return res.status(404).json({ error: 'Job type not found' });
      }
      
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: 'Failed to delete job type' });
    }
  });

  // Change Log API
  app.get("/api/change-log", async (req, res) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 100;
      const changeLog = await storage.getChangeLog(limit);
      res.json(changeLog);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch change log' });
    }
  });

  // Import contacts and subdivisions from Excel
  app.post("/api/import-contacts-subdivisions", async (req, res) => {
    try {
      const { importContactsAndSubdivisions } = await import("../scripts/import-contacts-subdivisions");
      const result = await importContactsAndSubdivisions();
      res.json({ success: true, imported: result });
    } catch (error) {
      console.error("Error importing data:", error);
      res.status(500).json({ error: "Failed to import data" });
    }
  });

  // RFMS Order Number Parsing API
  app.post("/api/parse-order-number", async (req, res) => {
    try {
      const { orderNumber } = req.body;
      if (!orderNumber) {
        return res.status(400).json({ error: "Order number is required" });
      }
      
      const result = await rfmsParser.parseOrderNumber(orderNumber);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/parse-order-numbers/batch", async (req, res) => {
    try {
      const { orderNumbers } = req.body;
      if (!Array.isArray(orderNumbers)) {
        return res.status(400).json({ error: "orderNumbers must be an array" });
      }
      
      const results = await rfmsParser.batchParseOrderNumbers(orderNumbers);
      res.json(results);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/parsing/patterns", async (req, res) => {
    try {
      const patterns = rfmsParser.getParsingPatterns();
      res.json(patterns);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/parsing/test-pattern", async (req, res) => {
    try {
      const { pattern, testCases } = req.body;
      if (!pattern || !Array.isArray(testCases)) {
        return res.status(400).json({ error: "Pattern and testCases are required" });
      }
      
      const results = rfmsParser.testParsingPattern(pattern, testCases);
      res.json(results);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/parsing/stats", async (req, res) => {
    try {
      const { orderNumbers } = req.body;
      if (!Array.isArray(orderNumbers)) {
        return res.status(400).json({ error: "orderNumbers must be an array" });
      }
      
      const stats = await rfmsParser.generateParsingStats(orderNumbers);
      res.json(stats);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Product types endpoints
  app.get("/api/product-types", async (req, res) => {
    try {
      const productTypes = await storage.getProductTypes();
      res.json(productTypes);
    } catch (error) {
      console.error("Error fetching product types:", error);
      res.status(500).json({ error: "Failed to fetch product types" });
    }
  });

  app.post("/api/product-types", async (req, res) => {
    try {
      const validatedData = insertProductTypeSchema.parse(req.body);
      const productType = await storage.createProductType(validatedData);
      res.status(201).json(productType);
    } catch (error) {
      console.error("Error creating product type:", error);
      res.status(500).json({ error: "Failed to create product type" });
    }
  });

  app.patch("/api/product-types/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = insertProductTypeSchema.partial().parse(req.body);
      const productType = await storage.updateProductType(id, validatedData);
      if (!productType) {
        return res.status(404).json({ error: "Product type not found" });
      }
      res.json(productType);
    } catch (error) {
      console.error("Error updating product type:", error);
      res.status(500).json({ error: "Failed to update product type" });
    }
  });

  app.delete("/api/product-types/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const success = await storage.deleteProductType(id);
      if (!success) {
        return res.status(404).json({ error: "Product type not found" });
      }
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting product type:", error);
      res.status(500).json({ error: "Failed to delete product type" });
    }
  });

  // Subdivision product ranges endpoints
  app.get("/api/subdivision-product-ranges", async (req, res) => {
    try {
      const subdivisionId = req.query.subdivisionId as string | undefined;
      const ranges = subdivisionId ? 
        await storage.getSubdivisionProductRanges(subdivisionId) : 
        await storage.getAllSubdivisionProductRanges();
      res.json(ranges);
    } catch (error) {
      console.error("Error fetching subdivision product ranges:", error);
      res.status(500).json({ error: "Failed to fetch subdivision product ranges" });
    }
  });

  app.post("/api/subdivision-product-ranges", async (req, res) => {
    try {
      const validatedData = insertSubdivisionProductRangeSchema.parse(req.body);
      const range = await storage.createSubdivisionProductRange(validatedData);
      res.status(201).json(range);
    } catch (error) {
      console.error("Error creating subdivision product range:", error);
      res.status(500).json({ error: "Failed to create subdivision product range" });
    }
  });

  app.patch("/api/subdivision-product-ranges/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = insertSubdivisionProductRangeSchema.partial().parse(req.body);
      const range = await storage.updateSubdivisionProductRange(id, validatedData);
      if (!range) {
        return res.status(404).json({ error: "Subdivision product range not found" });
      }
      res.json(range);
    } catch (error) {
      console.error("Error updating subdivision product range:", error);
      res.status(500).json({ error: "Failed to update subdivision product range" });
    }
  });

  app.delete("/api/subdivision-product-ranges/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const success = await storage.deleteSubdivisionProductRange(id);
      if (!success) {
        return res.status(404).json({ error: "Subdivision product range not found" });
      }
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting subdivision product range:", error);
      res.status(500).json({ error: "Failed to delete subdivision product range" });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
