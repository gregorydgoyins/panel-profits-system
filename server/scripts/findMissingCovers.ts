import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://xjovpdhfytxjuomzwvrw.supabase.co';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function analyzeExistingCovers() {
  console.log('📊 COVER ANALYSIS REPORT\n');
  console.log('=' .repeat(60));
  
  const queries = [
    { name: 'assets_raw (all)', query: supabase.from('assets_raw').select('*', { count: 'exact', head: true }) },
    { name: 'assets_raw (with covers)', query: supabase.from('assets_raw').select('*', { count: 'exact', head: true }).not('cover_image_url', 'is', null) },
    { name: 'assets_raw (Marvel CDN)', query: supabase.from('assets_raw').select('*', { count: 'exact', head: true }).ilike('cover_image_url', '%annihil.us%') },
    { name: 'all_covers_index', query: supabase.from('all_covers_index').select('*', { count: 'exact', head: true }) },
    { name: 'cover_images', query: supabase.from('cover_images').select('*', { count: 'exact', head: true }) },
    { name: 'covers_master', query: supabase.from('covers_master').select('*', { count: 'exact', head: true }) },
    { name: 'cover_results', query: supabase.from('cover_results').select('*', { count: 'exact', head: true }) },
    { name: 'comic_issues', query: supabase.from('comic_issues').select('*', { count: 'exact', head: true }) },
    { name: 'pricecharting_comics', query: supabase.from('pricecharting_comics').select('*', { count: 'exact', head: true }) },
    { name: 'price_history', query: supabase.from('price_history').select('*', { count: 'exact', head: true }) },
  ];
  
  for (const { name, query } of queries) {
    try {
      const { count, error } = await query;
      if (error) {
        console.log(`${name.padEnd(30)} ERROR: ${error.message}`);
      } else {
        console.log(`${name.padEnd(30)} ${(count || 0).toLocaleString()} records`);
      }
    } catch (e: any) {
      console.log(`${name.padEnd(30)} FAILED: ${e.message}`);
    }
  }
  
  console.log('\n' + '='.repeat(60));
  console.log('\n📷 Sample Cover URLs by Source:\n');
  
  const sampleSources = [
    { name: 'assets_raw (Marvel CDN)', table: 'assets_raw', column: 'cover_image_url', filter: { column: 'cover_image_url', op: 'ilike', value: '%annihil.us%' } },
    { name: 'assets_raw (non-Marvel)', table: 'assets_raw', column: 'cover_image_url', filter: { column: 'cover_image_url', op: 'not.ilike', value: '%annihil.us%' } },
    { name: 'all_covers_index', table: 'all_covers_index', column: 'image_url', filter: null },
  ];
  
  for (const source of sampleSources) {
    console.log(`\n${source.name}:`);
    try {
      let query = supabase.from(source.table).select(source.column).not(source.column, 'is', null).limit(3);
      if (source.filter) {
        if (source.filter.op === 'ilike') {
          query = query.ilike(source.filter.column, source.filter.value);
        } else if (source.filter.op === 'not.ilike') {
          query = query.not(source.filter.column, 'ilike', source.filter.value);
        }
      }
      const { data, error } = await query;
      if (error) {
        console.log(`  ERROR: ${error.message}`);
      } else if (data && data.length > 0) {
        data.forEach((row: any) => {
          const url = row[source.column];
          console.log(`  ${url?.substring(0, 80)}...`);
        });
      } else {
        console.log('  (no records)');
      }
    } catch (e: any) {
      console.log(`  FAILED: ${e.message}`);
    }
  }
  
  console.log('\n' + '='.repeat(60));
  console.log('\n📈 RECOMMENDATIONS:\n');
  console.log('1. Marvel API keys may need renewal at developer.marvel.com');
  console.log('2. Consider ComicVine API (need COMICVINE_API_KEY)');
  console.log('3. Consider Grand Comics Database (GCD) for public domain covers');
  console.log('4. PriceCharting covers available with licensed account');
}

analyzeExistingCovers().catch(console.error);
