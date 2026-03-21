/**
 * Oracle Routes
 * 
 * CANON ALIGNMENT: Exposes Oracle intelligence data from Supabase.
 * NO PLACEHOLDERS - if Oracle tables empty, returns empty arrays.
 * 
 * Sources:
 * - oracle_alerts table
 * - oracle_confidence_snapshots table
 * - oracle_correlation_events table
 */

import type { Express, Request, Response } from "express";
import { createClient, SupabaseClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

let supabase: SupabaseClient | null = null;

function getSupabase(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }
  if (!supabase) {
    supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  }
  return supabase;
}

export function registerOracleRoutes(app: Express) {
  
  /**
   * Get Oracle alerts
   * Query params: asset_id (optional), severity (optional), limit
   */
  app.get("/api/oracle/alerts", async (req: Request, res: Response) => {
    try {
      const client = getSupabase();
      if (!client) {
        return res.json({ 
          success: true, 
          data: [], 
          count: 0, 
          message: 'Database not configured' 
        });
      }

      const limit = parseInt(req.query.limit as string) || 50;
      const assetId = req.query.asset_id as string;
      const severity = req.query.severity as string;

      let query = client
        .from('oracle_alerts')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (assetId) {
        query = query.eq('asset_id', assetId);
      }
      if (severity) {
        query = query.eq('severity', severity);
      }

      const { data, error } = await query;

      if (error) {
        console.error('Oracle alerts query error:', error);
        return res.json({ success: false, data: [], error: error.message });
      }

      res.json({ 
        success: true, 
        data: data || [], 
        count: data?.length || 0,
        source: 'oracle_alerts'
      });
    } catch (err: any) {
      console.error('Oracle alerts error:', err);
      res.json({ success: false, data: [], error: err.message });
    }
  });

  /**
   * Get Oracle confidence snapshots
   * Query params: asset_id (optional), limit
   */
  app.get("/api/oracle/confidence", async (req: Request, res: Response) => {
    try {
      const client = getSupabase();
      if (!client) {
        return res.json({ 
          success: true, 
          data: [], 
          count: 0, 
          message: 'Database not configured' 
        });
      }

      const limit = parseInt(req.query.limit as string) || 50;
      const assetId = req.query.asset_id as string;

      let query = client
        .from('oracle_confidence_snapshots')
        .select('*')
        .order('captured_at', { ascending: false })
        .limit(limit);

      if (assetId) {
        query = query.eq('asset_id', assetId);
      }

      const { data, error } = await query;

      if (error) {
        console.error('Oracle confidence query error:', error);
        return res.json({ success: false, data: [], error: error.message });
      }

      res.json({ 
        success: true, 
        data: data || [], 
        count: data?.length || 0,
        source: 'oracle_confidence_snapshots'
      });
    } catch (err: any) {
      console.error('Oracle confidence error:', err);
      res.json({ success: false, data: [], error: err.message });
    }
  });

  /**
   * Get Oracle correlation events
   * Query params: asset_id (optional), limit
   */
  app.get("/api/oracle/correlations", async (req: Request, res: Response) => {
    try {
      const client = getSupabase();
      if (!client) {
        return res.json({ 
          success: true, 
          data: [], 
          count: 0, 
          message: 'Database not configured' 
        });
      }

      const limit = parseInt(req.query.limit as string) || 50;
      const assetId = req.query.asset_id as string;

      let query = client
        .from('oracle_correlation_events')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (assetId) {
        query = query.eq('asset_id', assetId);
      }

      const { data, error } = await query;

      if (error) {
        console.error('Oracle correlations query error:', error);
        return res.json({ success: false, data: [], error: error.message });
      }

      res.json({ 
        success: true, 
        data: data || [], 
        count: data?.length || 0,
        source: 'oracle_correlation_events'
      });
    } catch (err: any) {
      console.error('Oracle correlations error:', err);
      res.json({ success: false, data: [], error: err.message });
    }
  });

  /**
   * Get Oracle status summary
   * Returns counts and latest timestamps for all Oracle tables
   */
  app.get("/api/oracle/status", async (req: Request, res: Response) => {
    try {
      const client = getSupabase();
      if (!client) {
        return res.json({ 
          success: true, 
          configured: false,
          message: 'Database not configured' 
        });
      }

      // Get counts for each table
      const [alertsCount, confidenceCount, correlationsCount] = await Promise.all([
        client.from('oracle_alerts').select('*', { count: 'exact', head: true }),
        client.from('oracle_confidence_snapshots').select('*', { count: 'exact', head: true }),
        client.from('oracle_correlation_events').select('*', { count: 'exact', head: true })
      ]);

      // Get latest entries (using maybeSingle to handle empty tables gracefully)
      const [latestAlert, latestConfidence, latestCorrelation] = await Promise.all([
        client.from('oracle_alerts').select('created_at').order('created_at', { ascending: false }).limit(1).maybeSingle(),
        client.from('oracle_confidence_snapshots').select('captured_at').order('captured_at', { ascending: false }).limit(1).maybeSingle(),
        client.from('oracle_correlation_events').select('created_at').order('created_at', { ascending: false }).limit(1).maybeSingle()
      ]);

      res.json({ 
        success: true, 
        configured: true,
        status: {
          alerts: {
            count: alertsCount.count || 0,
            latest: latestAlert.data?.created_at || null
          },
          confidence_snapshots: {
            count: confidenceCount.count || 0,
            latest: latestConfidence.data?.captured_at || null
          },
          correlations: {
            count: correlationsCount.count || 0,
            latest: latestCorrelation.data?.created_at || null
          }
        },
        message: (alertsCount.count || 0) + (confidenceCount.count || 0) + (correlationsCount.count || 0) > 0 
          ? 'Oracle producing data' 
          : 'Oracle tables empty - daemons may not be writing yet'
      });
    } catch (err: any) {
      console.error('Oracle status error:', err);
      res.json({ success: false, error: err.message });
    }
  });

  /**
   * Get canonical pricing from asset_current_prices (Hammer-validated)
   * Query params: limit, sort_by (volume, day_change)
   */
  app.get("/api/oracle/canonical-prices", async (req: Request, res: Response) => {
    try {
      const client = getSupabase();
      if (!client) {
        return res.json({ 
          success: true, 
          data: [], 
          count: 0, 
          message: 'Database not configured' 
        });
      }

      const limit = parseInt(req.query.limit as string) || 50;
      const sortBy = (req.query.sort_by as string) || 'updated_at';

      const { data, error } = await client
        .from('asset_current_prices')
        .select(`
          id, asset_id, current_price, bid_price, ask_price,
          day_change, day_change_percent, volume,
          market_status, price_source, volatility, beta,
          week_high, total_market_value, scarcity_modifier,
          updated_at
        `)
        .gt('current_price', 0)
        .order(sortBy, { ascending: false })
        .limit(limit);

      if (error) {
        console.error('Canonical prices query error:', error);
        return res.json({ success: false, data: [], error: error.message });
      }

      res.json({ 
        success: true, 
        data: data || [], 
        count: data?.length || 0,
        source: 'asset_current_prices (Hammer-validated)'
      });
    } catch (err: any) {
      console.error('Canonical prices error:', err);
      res.json({ success: false, data: [], error: err.message });
    }
  });

  /**
   * Get price history for an asset
   */
  app.get("/api/oracle/price-history/:assetId", async (req: Request, res: Response) => {
    try {
      const client = getSupabase();
      if (!client) {
        return res.json({ 
          success: true, 
          data: [], 
          count: 0, 
          message: 'Database not configured' 
        });
      }

      const { assetId } = req.params;
      const limit = parseInt(req.query.limit as string) || 30;

      const { data, error } = await client
        .from('price_history')
        .select('id, asset_id, grade, price, source, snapshot_date, metadata')
        .eq('asset_id', assetId)
        .order('snapshot_date', { ascending: false })
        .limit(limit);

      if (error) {
        console.error('Price history query error:', error);
        return res.json({ success: false, data: [], error: error.message });
      }

      res.json({ 
        success: true, 
        data: data || [], 
        count: data?.length || 0,
        asset_id: assetId,
        source: 'price_history'
      });
    } catch (err: any) {
      console.error('Price history error:', err);
      res.json({ success: false, data: [], error: err.message });
    }
  });

  /**
   * Get creators (explicit canonical data)
   */
  app.get("/api/oracle/creators", async (req: Request, res: Response) => {
    try {
      const client = getSupabase();
      if (!client) {
        return res.json({ 
          success: true, 
          data: [], 
          count: 0, 
          message: 'Database not configured' 
        });
      }

      const limit = parseInt(req.query.limit as string) || 50;
      const search = req.query.search as string;

      let query = client
        .from('creators')
        .select('id, name, role, bio, birth_year')
        .limit(limit);

      if (search) {
        query = query.ilike('name', `%${search}%`);
      }

      const { data, error } = await query;

      if (error) {
        console.error('Creators query error:', error);
        return res.json({ success: false, data: [], error: error.message });
      }

      res.json({ 
        success: true, 
        data: data || [], 
        count: data?.length || 0,
        source: 'creators'
      });
    } catch (err: any) {
      console.error('Creators error:', err);
      res.json({ success: false, data: [], error: err.message });
    }
  });

  /**
   * Get covers for assets
   */
  app.get("/api/oracle/covers", async (req: Request, res: Response) => {
    try {
      const client = getSupabase();
      if (!client) {
        return res.json({ 
          success: true, 
          data: [], 
          count: 0, 
          message: 'Database not configured' 
        });
      }

      const limit = parseInt(req.query.limit as string) || 50;
      const assetId = req.query.asset_id as string;

      let query = client
        .from('comic_covers')
        .select('id, comic_id, cover_url, variant_name, created_at')
        .limit(limit);

      if (assetId) {
        query = query.eq('comic_id', assetId);
      }

      const { data, error } = await query;

      if (error) {
        console.error('Covers query error:', error);
        return res.json({ success: false, data: [], error: error.message });
      }

      res.json({ 
        success: true, 
        data: data || [], 
        count: data?.length || 0,
        source: 'comic_covers'
      });
    } catch (err: any) {
      console.error('Covers error:', err);
      res.json({ success: false, data: [], error: err.message });
    }
  });

  console.log('✅ Oracle routes registered: /api/oracle/alerts, /api/oracle/confidence, /api/oracle/correlations, /api/oracle/status, /api/oracle/canonical-prices, /api/oracle/price-history/:assetId, /api/oracle/creators, /api/oracle/covers');
}
