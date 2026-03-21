#!/usr/bin/env npx tsx
/**
 * PRICECHARTING COMPREHENSIVE COMIC FETCHER
 * 
 * Fetches ALL comics from PriceCharting API by:
 * 1. Alphabetical search (A-Z, 0-9)
 * 2. Major publisher searches
 * 3. Popular series deep-dive
 * 4. Year-based searches
 */

import { createClient } from '@supabase/supabase-js';

const PRICECHARTING_API_TOKEN = process.env.PRICECHARTING_API_TOKEN;
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

interface PriceChartingProduct {
  id: string;
  'product-name': string;
  'console-name': string;
  'publisher-name'?: string;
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

interface ProductsResponse {
  status: string;
  products?: PriceChartingProduct[];
  error?: string;
}

const seenProductIds = new Set<string>();
let lastRequestTime = 0;
const MIN_REQUEST_INTERVAL = 2000; // 2 seconds between requests

async function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchWithRetry(url: string, retries = 3): Promise<Response> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    // Enforce minimum time between requests
    const now = Date.now();
    const timeSinceLastRequest = now - lastRequestTime;
    if (timeSinceLastRequest < MIN_REQUEST_INTERVAL) {
      await sleep(MIN_REQUEST_INTERVAL - timeSinceLastRequest);
    }
    lastRequestTime = Date.now();

    const response = await fetch(url, {
      headers: {
        'User-Agent': 'PanelProfits/1.0',
        'Accept': 'application/json',
      },
    });

    if (response.status === 429) {
      const waitTime = Math.pow(2, attempt) * 5000; // 10s, 20s, 40s
      console.log(`\n   ⏳ Rate limited, waiting ${waitTime/1000}s...`);
      await sleep(waitTime);
      continue;
    }

    return response;
  }
  
  throw new Error('Max retries exceeded (429)');
}

async function fetchPriceChartingData(query: string): Promise<PriceChartingProduct[]> {
  if (!PRICECHARTING_API_TOKEN) {
    throw new Error('PRICECHARTING_API_TOKEN not configured');
  }

  const url = `https://www.pricecharting.com/api/products?t=${PRICECHARTING_API_TOKEN}&q=${encodeURIComponent(query)}`;
  
  const response = await fetchWithRetry(url);

  if (!response.ok) {
    throw new Error(`API error: ${response.status}`);
  }

  const data: ProductsResponse = await response.json();
  
  if (data.status === 'error') {
    throw new Error(data.error || 'API returned error');
  }

  const comics = (data.products || []).filter(p => 
    p['console-name']?.toLowerCase().includes('comic') ||
    p['product-name']?.match(/\#\d+/) ||
    p['product-name']?.match(/\(\d{4}\)/)
  );

  const newComics = comics.filter(c => !seenProductIds.has(c.id));
  newComics.forEach(c => seenProductIds.add(c.id));
  
  return newComics;
}

function parseComicName(productName: string): { series: string; issue: string; year: string } {
  const yearMatch = productName.match(/\((\d{4})\)/);
  const issueMatch = productName.match(/#(\d+)/);
  
  let series = productName
    .replace(/\s*\(\d{4}\)\s*/, '')
    .replace(/\s*#\d+\s*/, '')
    .replace(/\[.*?\]/g, '')
    .trim();
  
  return {
    series: series || productName,
    issue: issueMatch ? issueMatch[1] : '1',
    year: yearMatch ? yearMatch[1] : '',
  };
}

function centsToDollars(cents?: number): number | null {
  if (cents === undefined || cents === null) return null;
  return cents / 100;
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
    
    const priceInDollars = priceInCents / 100;
    
    const { error } = await supabase
      .from('comic_price_history')
      .insert({
        series: series,
        issue_number: issue,
        grade: grade,
        price: priceInDollars,
        source: 'pricecharting',
        snapshot_date: snapshotDate,
        metadata: {
          product_id: priceData.id,
          product_name: priceData['product-name'],
          release_date: priceData['release-date'],
          sales_volume: priceData['sales-volume'],
          upc: priceData.upc,
          year: year,
        }
      });
    
    if (!error) {
      updated++;
    }
  }

  return updated;
}

async function main() {
  console.log('🎨 PRICECHARTING COMPREHENSIVE COMIC FETCHER\n');
  console.log('This will fetch THOUSANDS of comics. Estimated time: 15-30 minutes.\n');

  if (!PRICECHARTING_API_TOKEN) {
    console.error('❌ PRICECHARTING_API_TOKEN not set');
    process.exit(1);
  }

  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
    console.error('❌ Supabase credentials not configured');
    process.exit(1);
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

  // NOTE: PriceCharting API requires specific search terms (not single letters/numbers)
  
  // 1. Major Marvel series (hundreds of issues each)
  const marvelSeries = [
    'Amazing Spider-Man', 'Spectacular Spider-Man', 'Web of Spider-Man', 'Spider-Man 2099',
    'Ultimate Spider-Man', 'Superior Spider-Man', 'Sensational Spider-Man',
    'Uncanny X-Men', 'X-Men', 'New X-Men', 'Astonishing X-Men', 'X-Factor', 'X-Force', 'Excalibur',
    'Wolverine', 'Weapon X', 'Old Man Logan',
    'Avengers', 'New Avengers', 'West Coast Avengers', 'Mighty Avengers', 'Secret Avengers',
    'Iron Man', 'Invincible Iron Man', 'War Machine',
    'Thor', 'Mighty Thor', 'Journey into Mystery',
    'Captain America', 'Captain America and the Falcon',
    'Fantastic Four', 'FF',
    'Incredible Hulk', 'Hulk', 'She-Hulk', 'Planet Hulk', 'World War Hulk',
    'Daredevil', 'Elektra',
    'Punisher', 'Punisher War Journal', 'Punisher War Zone',
    'Ghost Rider', 'Spirits of Vengeance',
    'Moon Knight',
    'Black Panther', 'Black Widow',
    'Doctor Strange', 'Strange Tales',
    'Silver Surfer',
    'Venom', 'Carnage', 'Absolute Carnage',
    'Deadpool', 'Cable', 'Cable & Deadpool',
    'Alpha Flight', 'Thunderbolts', 'Guardians of the Galaxy',
    'Tales of Suspense', 'Tales to Astonish',
    'Marvel Team-Up', 'Marvel Two-in-One', 'Marvel Comics Presents',
    'Secret Wars', 'Civil War', 'House of M', 'Infinity Gauntlet',
    'Star Wars', 'Conan', 'Transformers', 'G.I. Joe',
  ];

  // 4. Major DC series
  const dcSeries = [
    'Batman', 'Detective Comics', 'Batman Adventures', 'Batman Beyond', 'Legends of the Dark Knight',
    'Shadow of the Bat', 'Gotham Knights', 'Batman Eternal', 'All-Star Batman',
    'Superman', 'Action Comics', 'Adventures of Superman', 'Superman Unchained',
    'Man of Steel', 'Supergirl', 'Superboy',
    'Wonder Woman', 'Sensation Comics',
    'Justice League', 'Justice League of America', 'Justice League International', 'JLA',
    'Teen Titans', 'New Teen Titans', 'Tales of the Teen Titans', 'Titans',
    'Green Lantern', 'Green Lantern Corps', 'Hal Jordan',
    'Flash', 'Flash Comics',
    'Aquaman',
    'Swamp Thing', 'Saga of the Swamp Thing',
    'Sandman', 'Sandman Mystery Theatre',
    'Watchmen', 'Doomsday Clock',
    'Hellblazer', 'Constantine',
    'Preacher',
    'Harley Quinn', 'Gotham City Sirens',
    'Catwoman',
    'Nightwing', 'Robin', 'Batgirl', 'Red Hood',
    'Birds of Prey',
    'Crisis on Infinite Earths', 'Infinite Crisis', 'Final Crisis', 'Flashpoint',
    'Blackest Night', 'Brightest Day',
    'Green Arrow', 'Hawkman', 'Hawkgirl',
    'Doom Patrol', 'Legion of Super-Heroes',
    'Suicide Squad', 'Secret Six',
    'Lobo', 'Deathstroke',
    'Vertigo', 'Y The Last Man', 'Fables', '100 Bullets',
    'Transmetropolitan', 'The Invisibles',
  ];

  // 5. Independent publishers
  const independentSeries = [
    'Spawn', 'Savage Dragon', 'Invincible', 'Walking Dead',
    'Teenage Mutant Ninja Turtles', 'TMNT',
    'Saga', 'Paper Girls',
    'Bone',
    'Hellboy', 'BPRD', 'Abe Sapien',
    'Sin City', '300',
    'Usagi Yojimbo',
    'Cerebus',
    'Love and Rockets',
    'Maus',
    'American Flagg', 'Nexus', 'Grendel', 'Albedo',
    'Elfquest',
    'Lady Death', 'Evil Ernie',
    'Vampirella', 'Red Sonja',
    'Magnus Robot Fighter', 'Solar Man of the Atom',
    'Valiant', 'X-O Manowar', 'Harbinger', 'Bloodshot',
    'Archer & Armstrong', 'Shadowman',
    'Dark Horse Presents', 'Aliens', 'Predator',
    'Buffy', 'Angel',
    'Powers', 'The Boys',
    'Kick-Ass', 'Wanted',
    'Something is Killing the Children', 'Department of Truth', 'Ice Cream Man',
    'East of West', 'Black Science', 'Descender',
    'Wytches', 'Outcast', 'Nailbiter',
    'Locke and Key', 'Sweet Tooth',
    'Chew', 'Revival', 'Sex Criminals',
    'Rat Queens', 'Monstress', 'Lumberjanes',
  ];

  // 6. Golden/Silver Age titles
  const classicTitles = [
    'All Star Comics', 'More Fun Comics', 'Adventure Comics',
    'Marvel Comics', 'Marvel Mystery Comics',
    'Captain Marvel Adventures', 'Whiz Comics',
    'Police Comics', 'Plastic Man',
    'Crime Does Not Pay',
    'EC Comics', 'Tales from the Crypt', 'Vault of Horror', 'Haunt of Fear',
    'Mad Magazine',
    'Showcase', 'Brave and the Bold',
    'House of Secrets', 'House of Mystery',
    'Our Army at War', 'G.I. Combat', 'Sgt. Fury',
    'Strange Adventures', 'Mystery in Space',
    'Archie', 'Betty and Veronica', 'Jughead',
    'Richie Rich', 'Casper', 'Hot Stuff',
    'Uncle Scrooge', 'Donald Duck', 'Mickey Mouse',
    'Classics Illustrated',
  ];

  // Combine all series into search queries
  const searchQueries = [
    ...marvelSeries, 
    ...dcSeries, 
    ...independentSeries, 
    ...classicTitles
  ];

  let totalComics = 0;
  let totalUpdated = 0;
  let queryCount = 0;

  console.log(`📋 Total search queries: ${searchQueries.length}\n`);

  for (const query of searchQueries) {
    queryCount++;
    process.stdout.write(`\r[${queryCount}/${searchQueries.length}] Searching: ${query.padEnd(40)}`);
    
    try {
      const comics = await fetchPriceChartingData(query);
      
      if (comics.length > 0) {
        console.log(`\n   🔍 "${query}" → ${comics.length} new comics`);
        totalComics += comics.length;

        for (const comic of comics) {
          const updated = await updateComicPricing(supabase, comic);
          totalUpdated += updated;
          
          const rawPrice = centsToDollars(comic['loose-price']);
          const gradedPrice = centsToDollars(comic['manual-only-price']);
          if (rawPrice && rawPrice > 100) {
            console.log(`      💎 ${comic['product-name']}: Raw $${rawPrice.toLocaleString()}`);
          }
        }
      }

    } catch (error: any) {
      if (!error.message.includes('404')) {
        console.log(`\n   ❌ ${query}: ${error.message}`);
      }
    }
  }

  console.log(`\n\n✅ COMPLETE!`);
  console.log(`   Unique comics found: ${totalComics}`);
  console.log(`   Price records inserted: ${totalUpdated}`);
  console.log(`   Unique product IDs: ${seenProductIds.size}`);
}

main().catch(console.error);
