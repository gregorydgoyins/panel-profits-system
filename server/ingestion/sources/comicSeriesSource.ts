import { createClient } from '@supabase/supabase-js';
import { CoverCandidate, CoverSource, SourceDefinition } from '../types.js';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

let currentOffset = 0;

export class ComicSeriesSource implements CoverSource {
  definition: SourceDefinition = {
    id: 'comic-series-covers',
    name: 'Comic Series Featured Covers',
    type: 'database',
    baseUrl: 'https://comicvine.gamespot.com',
    enabled: true,
    priority: 60,
    config: { rateLimit: 1000, source: 'supabase-comic_series' },
  };

  getName(): string {
    return 'Comic Series Covers';
  }

  async discover(batchSize: number, _offset: number): Promise<CoverCandidate[]> {
    const candidates: CoverCandidate[] = [];

    try {
      const { data, error } = await supabase
        .from('comic_series')
        .select('series_name, publisher, year, featured_cover_url, cover_status')
        .not('featured_cover_url', 'is', null)
        .eq('cover_status', 'Available')
        .range(currentOffset, currentOffset + batchSize - 1)
        .order('id', { ascending: true });

      if (error) {
        console.error(`[SERIES] Query failed: ${error.message}`);
        return [];
      }

      if (!data || data.length === 0) {
        currentOffset = 0;
        return [];
      }

      currentOffset += data.length;

      for (const row of data) {
        if (!row.featured_cover_url || !row.series_name) continue;

        const publisher = row.publisher || 'Unknown';
        const year = row.year || 2000;

        candidates.push({
          title: row.series_name,
          issueNumber: '1',
          publisher,
          year,
          imageUrl: row.featured_cover_url,
          sourceId: 'comic-series-covers',
          sourceUrl: row.featured_cover_url,
        });
      }
    } catch (err: any) {
      console.error(`[SERIES] Error: ${err.message}`);
    }

    return candidates;
  }
}
