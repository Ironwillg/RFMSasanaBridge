import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { syncService } from "./services/syncService";
import { insertSyncMappingSchema, insertApiConfigurationSchema } from "@shared/schema";
import { z } from "zod";

export async function registerRoutes(app: Express): Promise<Server> {
  // Initialize sync service
  app.get("/api/init", async (req, res) => {
    try {
      await syncService.initialize();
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

  // Sync mappings CRUD
  app.get("/api/sync-mappings", async (req, res) => {
    try {
      const mappings = await storage.getSyncMappings();
      res.json(mappings);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch sync mappings' });
    }
  });

  app.post("/api/sync-mappings", async (req, res) => {
    try {
      const validatedData = insertSyncMappingSchema.parse(req.body);
      const mapping = await storage.createSyncMapping(validatedData);
      res.status(201).json(mapping);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ error: 'Invalid input', details: error.errors });
      } else {
        res.status(500).json({ error: 'Failed to create sync mapping' });
      }
    }
  });

  app.put("/api/sync-mappings/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const updates = req.body;
      const mapping = await storage.updateSyncMapping(id, updates);
      
      if (!mapping) {
        return res.status(404).json({ error: 'Sync mapping not found' });
      }
      
      res.json(mapping);
    } catch (error) {
      res.status(500).json({ error: 'Failed to update sync mapping' });
    }
  });

  app.delete("/api/sync-mappings/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const deleted = await storage.deleteSyncMapping(id);
      
      if (!deleted) {
        return res.status(404).json({ error: 'Sync mapping not found' });
      }
      
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: 'Failed to delete sync mapping' });
    }
  });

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
      const result = await syncService.runSync();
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
      const results = await syncService.testConnections();
      res.json(results);
    } catch (error) {
      res.status(500).json({ 
        error: 'Connection test failed', 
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

  const httpServer = createServer(app);

  return httpServer;
}
