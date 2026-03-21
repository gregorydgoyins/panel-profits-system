import { createClient } from '@supabase/supabase-js';
import { CoverCandidate } from '../types.js';
import { SourceConfig, SourceAdapter } from './types.js';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const offsetTracker = new Map<string, number>();

export const supabaseTableAdapter: SourceAdapter = {
  async discover(config: SourceConfig, batchSize: number): Promise<CoverCandidate[]> {
    const candidates: CoverCandidate[] = [];
    const { table, imageColumn, titleColumn, issueColumn, variantColumn, publisherColumn, orderColumn, filters } = config.config;

    if (!table || !imageColumn || !titleColumn) return [];

    const offset = offsetTracker.get(config.id) || 0;

    try {
      let query: any = supabase
        .from(table)
        .select('*')
        .not(imageColumn, 'is', null)
        .range(offset, offset + batchSize - 1);

      if (orderColumn) {
        query = query.order(orderColumn);
      }

      if (filters) {
        for (const [col, op, val] of filters) {
          if (op === 'not_ilike') {
            query = query.not(col, 'ilike', val);
          } else if (op === 'eq') {
            query = query.eq(col, val);
          } else if (op === 'neq') {
            query = query.neq(col, val);
          }
        }
      }

      const { data, error } = await query;

      if (error) {
        console.error(`[SUPA:${config.id}] ${error.message}`);
        return [];
      }

      if (!data || data.length === 0) {
        offsetTracker.set(config.id, 0);
        return [];
      }

      offsetTracker.set(config.id, offset + data.length);

      for (const row of data) {
        const imageUrl = row[imageColumn];
        const title = row[titleColumn];
        if (!imageUrl || !title) continue;

        const publisher = publisherColumn ? row[publisherColumn] : config.config.defaultPublisher || 'Unknown';
        const issueNumber = issueColumn ? (row[issueColumn] || '1') : '1';
        const variant = variantColumn ? row[variantColumn] : undefined;

        const yearMatch = title.match(/\((\d{4})\)/);
        const year = yearMatch ? parseInt(yearMatch[1]) : config.config.defaultYear || 2010;

        candidates.push({
          title,
          issueNumber: String(issueNumber),
          publisher,
          year,
          variant: variant || undefined,
          imageUrl,
          sourceId: config.id,
          sourceUrl: imageUrl,
        });
      }
    } catch (err: any) {
      console.error(`[SUPA:${config.id}] ${err.message}`);
    }

    return candidates;
  },
};
