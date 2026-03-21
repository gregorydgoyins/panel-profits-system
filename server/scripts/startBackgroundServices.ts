#!/usr/bin/env tsx
/**
 * PANEL PROFITS BACKGROUND SERVICES LAUNCHER
 * 
 * Starts all background intelligence and data systems:
 * - P.P.I.B. (News Ingestion & Intelligence)
 * - Continuous Data Ingestion (Marvel API + News)
 * 
 * Usage: npx tsx server/scripts/startBackgroundServices.ts
 */

import { createIngestionEngine } from '../ppib/ingestion.js';
import { materializeCanonicalPrices, getCanonicalPriceStats } from '../pricing/canonicalPriceMaterializer.js';

interface ServiceStatus {
  name: string;
  status: 'running' | 'stopped' | 'error';
  message?: string;
}

const services: ServiceStatus[] = [];

async function startPPIB(): Promise<void> {
  console.log('\n📰 Starting P.P.I.B. (Panel Profits Intelligence Bureau)...');
  try {
    const engine = await createIngestionEngine();
    console.log('   ✅ Engine initialized, running initial ingestion...');
    const results = await engine.ingestAllSources();
    const totalIngested = results.reduce((sum, r) => sum + r.storiesIngested, 0);
    const totalSkipped = results.reduce((sum, r) => sum + r.storiesSkipped, 0);
    console.log(`   📊 Ingested ${totalIngested} new stories, skipped ${totalSkipped}`);
    
    engine.startPolling();
    services.push({ name: 'P.P.I.B. News Ingestion', status: 'running' });
    console.log('   ✅ PPIB polling started (high_priority: 15min, standard: 30min, long_tail: 2hr)');
    
    const stats = await engine.getStats();
    console.log(`   📊 Stats: ${stats.totalSources} sources, ${stats.totalStories} stories, ${stats.recentStories} in last 24h`);
  } catch (error) {
    services.push({ name: 'P.P.I.B. News Ingestion', status: 'error', message: String(error) });
    console.log('   ❌ PPIB failed:', error);
  }
}

async function runNewsIngestion(): Promise<void> {
  console.log('\n📡 Starting News RSS Ingestion...');
  try {
    const Parser = (await import('rss-parser')).default;
    const parser = new Parser();
    
    const feeds = [
      { name: 'CBR', url: 'https://www.cbr.com/feed/' },
      { name: 'IGN Comics', url: 'https://feeds.ign.com/ign/comics-all' },
      { name: 'Bleeding Cool', url: 'https://bleedingcool.com/comics/feed/' },
    ];
    
    let totalFetched = 0;
    for (const feed of feeds) {
      try {
        const parsed = await parser.parseURL(feed.url);
        totalFetched += parsed.items.length;
        console.log(`   ✅ ${feed.name}: ${parsed.items.length} articles`);
      } catch (err) {
        console.log(`   ⚠️ ${feed.name}: Failed to fetch`);
      }
    }
    
    services.push({ name: 'News RSS Ingestion', status: 'running' });
    console.log(`   📊 Total articles fetched: ${totalFetched}`);
  } catch (error) {
    services.push({ name: 'News RSS Ingestion', status: 'error', message: String(error) });
    console.log('   ❌ News ingestion failed:', error);
  }
}

async function runPriceMaterializer(): Promise<void> {
  console.log('\n📊 Starting Canonical Price Materializer...');
  try {
    const result = await materializeCanonicalPrices();
    console.log(`   ✅ Materialized ${result.updated} canonical prices (${result.processed} processed, ${result.errors} errors)`);
    
    const stats = await getCanonicalPriceStats();
    console.log(`   📊 Total canonical prices: ${stats.total}`);
    console.log(`   📊 Avg WAV: $${stats.avgWav.toLocaleString()} | Avg TSP: $${stats.avgTsp.toLocaleString()}`);
    
    if (stats.topByWav.length > 0) {
      console.log('   🏆 Top 5 by WAV:');
      for (const t of stats.topByWav.slice(0, 5)) {
        console.log(`      ${t.title} — WAV: $${t.wav.toLocaleString()} | TSP: $${t.tsp.toLocaleString()} (${t.era})`);
      }
    }
    
    if (Object.keys(stats.byEra).length > 0) {
      console.log('   📈 By Era:', Object.entries(stats.byEra).map(([k, v]) => `${k}: ${v}`).join(', '));
    }
    if (Object.keys(stats.byRarity).length > 0) {
      console.log('   💎 By Rarity:', Object.entries(stats.byRarity).map(([k, v]) => `${k}: ${v}`).join(', '));
    }
    
    services.push({ name: 'Canonical Price Materializer', status: 'running' });
  } catch (error) {
    services.push({ name: 'Canonical Price Materializer', status: 'error', message: String(error) });
    console.log('   ❌ Price materializer failed:', error);
  }
}

function printStatus(): void {
  console.log('\n' + '═'.repeat(60));
  console.log('🦉 BACKGROUND SERVICES STATUS');
  console.log('═'.repeat(60));
  
  for (const service of services) {
    const icon = service.status === 'running' ? '🟢' : service.status === 'error' ? '🔴' : '⚪';
    console.log(`${icon} ${service.name}: ${service.status.toUpperCase()}`);
    if (service.message) {
      console.log(`   └─ ${service.message}`);
    }
  }
  
  console.log('═'.repeat(60));
  console.log('\n🦉 N.I.T.E. O.W.L. & P.P.I.B. are now watching...');
  console.log('Press Ctrl+C to stop all services.\n');
}

async function main(): Promise<void> {
  console.log('═'.repeat(60));
  console.log('🦉 PANEL PROFITS BACKGROUND SERVICES');
  console.log('   N.I.T.E. O.W.L. OPTICS | P.P.I.B. Intelligence');
  console.log('═'.repeat(60));

  await startPPIB();
  await runNewsIngestion();
  await runPriceMaterializer();
  
  printStatus();
  
  process.on('SIGINT', () => {
    console.log('\n\n🛑 Shutting down background services...');
    process.exit(0);
  });
  
  setInterval(async () => {
    console.log(`[${new Date().toISOString()}] Background services running...`);
    try {
      const result = await materializeCanonicalPrices();
      console.log(`[${new Date().toISOString()}] 📊 MATERIALIZER: ${result.updated} prices updated (${result.errors} errors)`);
    } catch (err) {
      console.log(`[${new Date().toISOString()}] ⚠️ MATERIALIZER cycle error: ${err}`);
    }
  }, 300000);
}

main().catch(console.error);
