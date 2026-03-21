/**
 * Test script to verify Supabase price_history table access
 * Run with: npx tsx server/scripts/testSupabasePricing.ts
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function testPriceHistory() {
  console.log('\n=== TESTING SUPABASE PRICE_HISTORY ===\n');

  // 1. Count total records
  const { count, error: countError } = await supabase
    .from('price_history')
    .select('*', { count: 'exact', head: true });

  if (countError) {
    console.error('❌ Error counting price_history:', countError);
    return;
  }
  console.log(`✅ price_history total records: ${count?.toLocaleString()}`);

  // 2. Get sample records to see structure
  const { data: samples, error: sampleError } = await supabase
    .from('price_history')
    .select('*')
    .limit(5);

  if (sampleError) {
    console.error('❌ Error fetching samples:', sampleError);
    return;
  }
  console.log('\n📊 Sample records (structure):');
  if (samples && samples.length > 0) {
    console.log('Columns:', Object.keys(samples[0]).join(', '));
    console.log('\nFirst record:', JSON.stringify(samples[0], null, 2));
  }

  // 3. Get latest record
  const { data: latest, error: latestError } = await supabase
    .from('price_history')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(1);

  if (latest && latest.length > 0) {
    console.log('\n🕐 Most recent record:', JSON.stringify(latest[0], null, 2));
  }

  // 4. Check unique sources
  const { data: sources } = await supabase
    .from('price_history')
    .select('source')
    .limit(1000);

  const uniqueSources = [...new Set((sources || []).map((r: any) => r.source))];
  console.log('\n📡 Pricing sources found:', uniqueSources.join(', '));

  // 5. Test asset_current_prices table
  console.log('\n=== TESTING ASSET_CURRENT_PRICES ===\n');
  
  const { count: currentCount, error: currentCountError } = await supabase
    .from('asset_current_prices')
    .select('*', { count: 'exact', head: true });

  if (currentCountError) {
    console.log('⚠️ asset_current_prices table may not exist:', currentCountError.message);
  } else {
    console.log(`✅ asset_current_prices total records: ${currentCount?.toLocaleString()}`);
  }

  // 6. Test comic_issues table (the one we were mistakenly using)
  console.log('\n=== COMPARING comic_issues (OLD) ===\n');
  
  const { count: comicCount } = await supabase
    .from('comic_issues')
    .select('*', { count: 'exact', head: true });

  console.log(`⚠️ comic_issues has only ${comicCount?.toLocaleString()} records`);
  console.log(`✅ price_history has ${count?.toLocaleString()} records (USE THIS!)`);

  console.log('\n=== TEST COMPLETE ===\n');
}

testPriceHistory().catch(console.error);
