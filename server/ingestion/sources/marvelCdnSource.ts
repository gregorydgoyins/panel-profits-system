import { createClient } from '@supabase/supabase-js';
import { CoverCandidate, CoverSource, SourceDefinition } from '../types.js';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

let currentOffset = 0;

export class MarvelCdnSource implements CoverSource {
  definition: SourceDefinition = {
    id: 'marvel-cdn-existing',
    name: 'Marvel CDN (Existing variant_issues)',
    type: 'database',
    baseUrl: 'https://cdn.marvel.com',
    enabled: true,
    priority: 90,
    config: { rateLimit: 500, source: 'supabase-variant_issues' },
  };

  getName(): string {
    return 'Marvel CDN (Existing)';
  }

  async discover(batchSize: number, _offset: number): Promise<CoverCandidate[]> {
    const candidates: CoverCandidate[] = [];

    try {
      const { data, error } = await supabase
        .from('variant_issues')
        .select('series_title, issue_number, variant_name, image_url')
        .not('image_url', 'is', null)
        .not('image_url', 'ilike', '%image_not_available%')
        .range(currentOffset, currentOffset + batchSize - 1)
        .order('issue_id');

      if (error) {
        console.error(`[MARVEL-CDN] Query failed: ${error.message}`);
        return [];
      }

      if (!data || data.length === 0) {
        currentOffset = 0;
        return [];
      }

      currentOffset += data.length;

      for (const row of data) {
        if (!row.image_url || !row.series_title) continue;

        const year = this.guessYear(row.series_title);

        candidates.push({
          title: row.series_title,
          issueNumber: row.issue_number || '1',
          publisher: 'Marvel',
          year: year,
          variant: row.variant_name || undefined,
          imageUrl: row.image_url,
          sourceId: 'marvel-cdn-existing',
          sourceUrl: row.image_url,
        });
      }
    } catch (err: any) {
      console.error(`[MARVEL-CDN] Error: ${err.message}`);
    }

    return candidates;
  }

  private guessYear(title: string): number {
    const match = title.match(/\((\d{4})\)/);
    if (match) return parseInt(match[1]);

    const match2 = title.match(/(\d{4})/);
    if (match2) {
      const y = parseInt(match2[1]);
      if (y >= 1938 && y <= 2025) return y;
    }

    return 2010;
  }
}
