/**
 * Comic Universe Service
 * 
 * Queries the FULL 1.6M+ comic catalog across all era tables:
 * - golden_age_comics: 250,435
 * - silver_age_comics: 336,665
 * - bronze_age_comics: 200,886
 * - copper_age_comics: 301,692
 * - modern_age_comics: 136,754
 * - post_modern_comics: 94,920
 * - independent_era_comics: 41,488
 * 
 * Uses Supabase PostgreSQL direct connection (NOT Neon)
 */

import pg from 'pg';
import { resolveProductionAge } from '../../canonical/era_definitions.js';

const ERA_TABLES = [
  'golden_age_comics',
  'silver_age_comics', 
  'bronze_age_comics',
  'copper_age_comics',
  'modern_age_comics',
  'post_modern_comics',
  'independent_era_comics'
] as const;

type EraTable = typeof ERA_TABLES[number];

interface ComicRecord {
  id: string;
  publisher: string;
  series: string;
  title: string | null;
  issue_number: string;
  cover_year: number | null;
  variant_type: string | null;
  cover_url: string | null;
  is_key: boolean;
  key_reason: string | null;
  era: string;
}

function getSupabasePool(): pg.Pool {
  const pool = new pg.Pool({
    connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL,
    ssl: { rejectUnauthorized: false },
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000
  });
  return pool;
}

let pool: pg.Pool | null = null;

function getPool(): pg.Pool {
  if (!pool) {
    pool = getSupabasePool();
  }
  return pool;
}

export async function getUniverseCounts(): Promise<Record<string, number>> {
  const client = await getPool().connect();
  try {
    const counts: Record<string, number> = {};
    for (const table of ERA_TABLES) {
      const result = await client.query(`SELECT COUNT(*) as count FROM ${table}`);
      counts[table] = parseInt(result.rows[0].count);
    }
    return counts;
  } finally {
    client.release();
  }
}

export async function getTotalComicCount(): Promise<number> {
  const counts = await getUniverseCounts();
  return Object.values(counts).reduce((sum, count) => sum + count, 0);
}

export async function getComicsFromEra(
  era: EraTable,
  limit: number = 100,
  offset: number = 0
): Promise<ComicRecord[]> {
  const client = await getPool().connect();
  try {
    const eraName = era.replace('_comics', '').replace(/_/g, ' ');
    const result = await client.query(`
      SELECT 
        id, publisher, series, title, issue_number, cover_year,
        variant_type, cover_url, is_key, key_reason,
        '${eraName}' as era
      FROM ${era}
      ORDER BY publisher, series, issue_number
      LIMIT $1 OFFSET $2
    `, [limit, offset]);
    return result.rows;
  } finally {
    client.release();
  }
}

export async function getComicsAcrossAllEras(
  limit: number = 100,
  offset: number = 0
): Promise<ComicRecord[]> {
  const client = await getPool().connect();
  try {
    const unionQueries = ERA_TABLES.map(table => {
      const eraName = table.replace('_comics', '').replace(/_/g, ' ');
      return `
        SELECT 
          id, publisher, series, title, issue_number, cover_year,
          variant_type, cover_url, is_key, key_reason,
          '${eraName}' as era
        FROM ${table}
      `;
    });
    
    const query = `
      SELECT * FROM (
        ${unionQueries.join(' UNION ALL ')}
      ) combined
      ORDER BY publisher, series, issue_number
      LIMIT $1 OFFSET $2
    `;
    
    const result = await client.query(query, [limit, offset]);
    return result.rows;
  } finally {
    client.release();
  }
}

export async function searchComics(
  searchTerm: string,
  limit: number = 50
): Promise<ComicRecord[]> {
  const client = await getPool().connect();
  try {
    const searchPattern = `%${searchTerm}%`;
    const unionQueries = ERA_TABLES.map(table => {
      const eraName = table.replace('_comics', '').replace(/_/g, ' ');
      return `
        SELECT 
          id, publisher, series, title, issue_number, cover_year,
          variant_type, cover_url, is_key, key_reason,
          '${eraName}' as era
        FROM ${table}
        WHERE series ILIKE $1 OR title ILIKE $1 OR publisher ILIKE $1
      `;
    });
    
    const query = `
      SELECT * FROM (
        ${unionQueries.join(' UNION ALL ')}
      ) combined
      ORDER BY publisher, series, issue_number
      LIMIT $2
    `;
    
    const result = await client.query(query, [searchPattern, limit]);
    return result.rows;
  } finally {
    client.release();
  }
}

export async function getKeyIssues(limit: number = 100): Promise<ComicRecord[]> {
  const client = await getPool().connect();
  try {
    const unionQueries = ERA_TABLES.map(table => {
      const eraName = table.replace('_comics', '').replace(/_/g, ' ');
      return `
        SELECT 
          id, publisher, series, title, issue_number, cover_year,
          variant_type, cover_url, is_key, key_reason,
          '${eraName}' as era
        FROM ${table}
        WHERE is_key = true
      `;
    });
    
    const query = `
      SELECT * FROM (
        ${unionQueries.join(' UNION ALL ')}
      ) combined
      ORDER BY publisher, series, issue_number
      LIMIT $1
    `;
    
    const result = await client.query(query, [limit]);
    return result.rows;
  } finally {
    client.release();
  }
}

export function deriveSymbolFromComic(comic: ComicRecord): string {
  const seriesCode = comic.series
    .replace(/[^a-zA-Z0-9]/g, '')
    .substring(0, 6)
    .toUpperCase();
  const issueNum = comic.issue_number.replace(/[^0-9]/g, '') || '1';
  return `STK-${seriesCode}${issueNum}-RAW`;
}

export function deriveEraFromYear(year: number | null): string {
  if (!year) return 'modern';
  return resolveProductionAge(year);
}
