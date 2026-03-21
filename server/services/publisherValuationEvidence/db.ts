/**
 * Database connection for Publisher Valuation Evidence System
 */

import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from '../../../shared/schema';

const { Pool } = pg;

if (!process.env.SUPABASE_DIRECT_URL && !process.env.SUPABASE_POOLER_URL) {
  throw new Error('SUPABASE_DIRECT_URL or SUPABASE_POOLER_URL is not set');
}

const pool = new Pool({
  connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL,
  ssl: { rejectUnauthorized: false }
    ? false
    : { rejectUnauthorized: false },
});

export const db = drizzle(pool, { schema });
