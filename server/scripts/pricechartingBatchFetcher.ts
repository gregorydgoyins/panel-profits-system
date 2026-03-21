#!/usr/bin/env npx tsx
/**
 * PRICECHARTING BATCH FETCHER
 * Runs in small batches to avoid getting killed
 */

import { createClient } from '@supabase/supabase-js';

const PRICECHARTING_API_TOKEN = process.env.PRICECHARTING_API_TOKEN;
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const BATCH_SIZE = 10; // Process 10 series at a time
const BATCH_NUMBER = parseInt(process.argv[2] || '0');

interface PriceChartingProduct {
  id: string;
  'product-name': string;
  'console-name': string;
  'release-date'?: string;
  'sales-volume'?: string;
  'loose-price'?: number;
  'cib-price'?: number;
  'new-price'?: number;
  'graded-price'?: number;
  'box-only-price'?: number;
  'manual-only-price'?: number;
  'bgs-10-price'?: number;
  upc?: string;
}

const seenProductIds = new Set<string>();

async function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchPriceChartingData(query: string): Promise<PriceChartingProduct[]> {
  const url = `https://www.pricecharting.com/api/products?t=${PRICECHARTING_API_TOKEN}&q=${encodeURIComponent(query)}`;
  
  const response = await fetch(url, {
    headers: { 'User-Agent': 'PanelProfits/1.0', 'Accept': 'application/json' },
  });

  if (response.status === 429) {
    console.log(`   ⏳ Rate limited, waiting 10s...`);
    await sleep(10000);
    return fetchPriceChartingData(query);
  }

  if (!response.ok) return [];

  const data = await response.json();
  if (data.status === 'error') return [];

  const comics = (data.products || []).filter((p: any) => 
    p['console-name']?.toLowerCase().includes('comic') ||
    p['product-name']?.match(/\#\d+/) ||
    p['product-name']?.match(/\(\d{4}\)/)
  );

  return comics.filter((c: any) => {
    if (seenProductIds.has(c.id)) return false;
    seenProductIds.add(c.id);
    return true;
  });
}

function parseComicName(productName: string) {
  const yearMatch = productName.match(/\((\d{4})\)/);
  const issueMatch = productName.match(/#(\d+)/);
  let series = productName.replace(/\s*\(\d{4}\)\s*/, '').replace(/\s*#\d+\s*/, '').replace(/\[.*?\]/g, '').trim();
  return {
    series: series || productName,
    issue: issueMatch ? issueMatch[1] : '1',
    year: yearMatch ? yearMatch[1] : '',
  };
}

async function updateComicPricing(supabase: any, priceData: PriceChartingProduct) {
  const { series, issue, year } = parseComicName(priceData['product-name']);
  const snapshotDate = new Date().toISOString().split('T')[0];
  
  let updated = 0;
  const grades = [
    { field: 'loose-price' as const, grade: 'Raw' },
    { field: 'cib-price' as const, grade: 'CGC 4.0' },
    { field: 'new-price' as const, grade: 'CGC 6.0' },
    { field: 'graded-price' as const, grade: 'CGC 8.0' },
    { field: 'box-only-price' as const, grade: 'CGC 9.2' },
    { field: 'manual-only-price' as const, grade: 'CGC 9.8' },
    { field: 'bgs-10-price' as const, grade: 'CGC 10.0' },
  ];

  for (const { field, grade } of grades) {
    const priceInCents = priceData[field];
    if (!priceInCents) continue;
    
    const { error } = await supabase
      .from('comic_price_history')
      .insert({
        series, issue_number: issue, grade,
        price: priceInCents / 100,
        source: 'pricecharting',
        snapshot_date: snapshotDate,
        metadata: { product_id: priceData.id, product_name: priceData['product-name'], year }
      });
    
    if (!error) updated++;
  }
  return updated;
}

// All series to fetch
const allSeries = [
  'Amazing Spider-Man', 'Spectacular Spider-Man', 'Web of Spider-Man', 'Spider-Man 2099',
  'Ultimate Spider-Man', 'Superior Spider-Man', 'Sensational Spider-Man',
  'Uncanny X-Men', 'X-Men', 'New X-Men', 'Astonishing X-Men', 'X-Factor', 'X-Force', 'Excalibur',
  'Wolverine', 'Weapon X', 'Old Man Logan',
  'Avengers', 'New Avengers', 'West Coast Avengers', 'Mighty Avengers', 'Secret Avengers',
  'Iron Man', 'Invincible Iron Man', 'War Machine',
  'Thor', 'Mighty Thor', 'Journey into Mystery',
  'Captain America', 'Fantastic Four', 'FF',
  'Incredible Hulk', 'Hulk', 'She-Hulk',
  'Daredevil', 'Elektra', 'Punisher', 'Punisher War Journal',
  'Ghost Rider', 'Moon Knight', 'Black Panther', 'Black Widow',
  'Doctor Strange', 'Strange Tales', 'Silver Surfer',
  'Venom', 'Carnage', 'Deadpool', 'Cable',
  'Alpha Flight', 'Thunderbolts', 'Guardians of the Galaxy',
  'Tales of Suspense', 'Tales to Astonish',
  'Marvel Team-Up', 'Marvel Two-in-One',
  'Secret Wars', 'Civil War', 'Infinity Gauntlet',
  'Star Wars', 'Conan', 'Transformers', 'G.I. Joe',
  'Batman', 'Detective Comics', 'Batman Adventures', 'Batman Beyond',
  'Legends of the Dark Knight', 'Shadow of the Bat', 'Gotham Knights',
  'Superman', 'Action Comics', 'Adventures of Superman',
  'Supergirl', 'Superboy',
  'Wonder Woman', 'Sensation Comics',
  'Justice League', 'Justice League of America', 'JLA',
  'Teen Titans', 'New Teen Titans', 'Titans',
  'Green Lantern', 'Green Lantern Corps',
  'Flash', 'Flash Comics', 'Aquaman',
  'Swamp Thing', 'Saga of the Swamp Thing',
  'Sandman', 'Watchmen', 'Doomsday Clock',
  'Hellblazer', 'Constantine', 'Preacher',
  'Harley Quinn', 'Catwoman', 'Nightwing', 'Robin', 'Batgirl',
  'Birds of Prey', 'Crisis on Infinite Earths', 'Infinite Crisis',
  'Blackest Night', 'Brightest Day',
  'Green Arrow', 'Hawkman', 'Doom Patrol', 'Legion of Super-Heroes',
  'Suicide Squad', 'Lobo', 'Deathstroke',
  'Y The Last Man', 'Fables', '100 Bullets', 'Transmetropolitan',
  'Spawn', 'Savage Dragon', 'Invincible', 'Walking Dead',
  'Teenage Mutant Ninja Turtles', 'TMNT', 'Saga', 'Paper Girls',
  'Bone', 'Hellboy', 'BPRD', 'Sin City', '300',
  'Usagi Yojimbo', 'Cerebus', 'Love and Rockets', 'Maus',
  'Elfquest', 'Lady Death', 'Vampirella', 'Red Sonja',
  'X-O Manowar', 'Harbinger', 'Bloodshot', 'Shadowman',
  'Dark Horse Presents', 'Aliens', 'Predator',
  'Buffy', 'Powers', 'The Boys', 'Kick-Ass',
  'Something is Killing the Children', 'Department of Truth', 'Ice Cream Man',
  'East of West', 'Black Science', 'Locke and Key', 'Sweet Tooth',
  'Chew', 'Revival', 'Rat Queens', 'Monstress',
  'All Star Comics', 'More Fun Comics', 'Adventure Comics',
  'Marvel Comics', 'Marvel Mystery Comics',
  'Captain Marvel Adventures', 'Whiz Comics',
  'EC Comics', 'Tales from the Crypt', 'Vault of Horror',
  'Mad Magazine', 'Showcase', 'Brave and the Bold',
  'House of Secrets', 'House of Mystery',
  'Our Army at War', 'G.I. Combat', 'Sgt. Fury',
  'Strange Adventures', 'Mystery in Space',
  'Archie', 'Betty and Veronica', 'Jughead',
  'Richie Rich', 'Casper', 'Uncle Scrooge', 'Donald Duck',
];

async function main() {
  if (!PRICECHARTING_API_TOKEN || !SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
    console.error('❌ Missing credentials');
    process.exit(1);
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);
  
  const start = BATCH_NUMBER * BATCH_SIZE;
  const end = Math.min(start + BATCH_SIZE, allSeries.length);
  const batch = allSeries.slice(start, end);
  
  console.log(`\n📦 BATCH ${BATCH_NUMBER + 1}/${Math.ceil(allSeries.length / BATCH_SIZE)} (series ${start + 1}-${end} of ${allSeries.length})\n`);
  
  if (batch.length === 0) {
    console.log('✅ All batches complete!');
    process.exit(0);
  }

  let totalNew = 0;
  let totalRecords = 0;

  for (const series of batch) {
    console.log(`🔍 ${series}...`);
    await sleep(2000);
    
    try {
      const comics = await fetchPriceChartingData(series);
      if (comics.length > 0) {
        console.log(`   → ${comics.length} comics found`);
        totalNew += comics.length;
        
        for (const comic of comics) {
          totalRecords += await updateComicPricing(supabase, comic);
        }
      }
    } catch (e: any) {
      console.log(`   ❌ ${e.message}`);
    }
  }

  console.log(`\n✅ Batch ${BATCH_NUMBER + 1} complete: ${totalNew} comics, ${totalRecords} price records`);
  console.log(`\n👉 Run next batch: npx tsx server/scripts/pricechartingBatchFetcher.ts ${BATCH_NUMBER + 1}`);
}

main().catch(console.error);
