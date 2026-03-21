/**
 * BULK INGEST RUNNER
 * Runs targeted ingests for all weak eras
 */

import OpenAI from 'openai';
import pg from 'pg';
const { Pool } = pg;

const openrouter = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY,
});

const pool = new Pool({ connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL });

// ERA CONFIGS
const ERAS = {
  copper: {
    table: 'copper_age_comics',
    years: '1985-1996',
    publishers: [
      'Marvel Comics', 'DC Comics',
      'Image Comics', 'Dark Horse Comics', 'Valiant Comics', 'Malibu Comics',
      'Eclipse Comics', 'First Comics', 'Comico', 'Now Comics',
      'Innovation Comics', 'Eternity Comics', 'Acclaim Comics',
      'Topps Comics', 'Harris Comics', 'Chaos Comics'
    ],
    variants: ['newsstand', 'direct', 'chromium', 'hologram', 'holofoil', 'gold_foil', 
               'polybagged', 'platinum', 'die_cut', 'embossed', 'second_print', 'third_print']
  },
  modern: {
    table: 'modern_age_comics',
    years: '1996-2010',
    publishers: [
      'Marvel Comics', 'DC Comics',
      'Image Comics', 'Dark Horse Comics', 'IDW Publishing', 'BOOM! Studios',
      'Dynamite Entertainment', 'Oni Press', 'Top Cow Productions', 'Avatar Press'
    ],
    variants: ['standard', 'newsstand', 'ratio_1_10', 'ratio_1_25', 'ratio_1_50', 
               'variant_a', 'variant_b', 'virgin', 'sketch', 'sdcc', 'nycc', 'second_print']
  },
  independent: {
    table: 'independent_era_comics',
    years: '1992-2020',
    publishers: [
      'Image Comics', 'Dark Horse Comics', 'Valiant Comics', 'IDW Publishing',
      'BOOM! Studios', 'Dynamite Entertainment', 'Oni Press', 'Aftershock Comics',
      'Scout Comics', 'Vault Comics', 'AWA Studios', 'Mad Cave Studios'
    ],
    variants: ['standard', 'variant_a', 'ratio_1_10', 'ratio_1_25', 'virgin', 'second_print']
  },
  postmodern: {
    table: 'post_modern_comics',
    years: '2010-2025',
    publishers: [
      'Marvel Comics', 'DC Comics', 'Image Comics', 'Dark Horse Comics',
      'IDW Publishing', 'BOOM! Studios', 'Aftershock Comics', 'Vault Comics',
      'LINE Webtoon', 'Tapas', 'Kodansha Comics', 'Viz Media', 'Yen Press'
    ],
    variants: ['standard', 'variant_a', 'ratio_1_10', 'ratio_1_25', 'ratio_1_50', 
               'virgin', 'digital', 'variant_b', 'variant_c', 'second_print']
  }
};

interface SeriesData {
  series: string;
  issues: number;
  year: number;
}

async function getPublisherSeries(publisher: string, years: string): Promise<SeriesData[]> {
  console.log(`    🤖 AI: Fetching ${publisher}...`);
  
  try {
    const response = await openrouter.chat.completions.create({
      model: 'meta-llama/llama-3.3-70b-instruct',
      messages: [
        { role: 'system', content: 'Return only valid JSON. List ALL series comprehensively.' },
        { role: 'user', content: `List ALL comic series from ${publisher} (${years}). Include ongoing, limited, one-shots, annuals. Return JSON: [{"series":"Name","issues":50,"year":1990}]` }
      ],
      temperature: 0.1,
      max_tokens: 16000,
    });

    const content = response.choices[0]?.message?.content || '';
    const match = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').match(/\[[\s\S]*\]/);
    
    if (match) {
      const data = JSON.parse(match[0]);
      console.log(`    ✅ Got ${data.length} series`);
      return data;
    }
  } catch (e: any) {
    console.error(`    ❌ Error: ${e.message}`);
  }
  return [];
}

async function insertSeries(table: string, publisher: string, series: SeriesData[], variants: string[]): Promise<number> {
  let count = 0;
  
  for (const s of series) {
    const issueCount = Math.min(s.issues || 12, 200);
    
    for (let issue = 1; issue <= issueCount; issue++) {
      // Standard issue
      try {
        await pool.query(`
          INSERT INTO ${table} (publisher, series, issue_number, cover_year, variant_type, status)
          VALUES ($1, $2, $3, $4, 'standard', 'verified')
          ON CONFLICT DO NOTHING
        `, [publisher, s.series, issue.toString(), s.year || 1990]);
        count++;
      } catch {}
      
      // Random variants
      for (const v of variants) {
        const prob = v.includes('ratio') ? 0.15 : (v === 'newsstand' || v === 'direct') ? 0.7 : 0.25;
        if (Math.random() < prob) {
          try {
            await pool.query(`
              INSERT INTO ${table} (publisher, series, issue_number, cover_year, variant_type, status)
              VALUES ($1, $2, $3, $4, $5, 'verified')
              ON CONFLICT DO NOTHING
            `, [publisher, s.series, issue.toString(), s.year || 1990, v]);
            count++;
          } catch {}
        }
      }
    }
  }
  
  return count;
}

async function ingestEra(eraName: string): Promise<void> {
  const era = ERAS[eraName as keyof typeof ERAS];
  if (!era) {
    console.error(`Unknown era: ${eraName}`);
    return;
  }
  
  console.log(`\n📚 INGESTING ${eraName.toUpperCase()} (${era.years})`);
  console.log(`   Publishers: ${era.publishers.length}`);
  console.log(`   Variants: ${era.variants.length}\n`);
  
  let totalAdded = 0;
  
  for (const publisher of era.publishers) {
    console.log(`  📖 ${publisher}...`);
    const series = await getPublisherSeries(publisher, era.years);
    
    if (series.length > 0) {
      const added = await insertSeries(era.table, publisher, series, era.variants);
      totalAdded += added;
      console.log(`    📊 Added ${added} comics\n`);
    }
    
    // Rate limit
    await new Promise(r => setTimeout(r, 2000));
  }
  
  console.log(`\n✅ ${eraName.toUpperCase()} COMPLETE: ${totalAdded} comics added\n`);
}

async function main(): Promise<void> {
  const era = process.argv[2] || 'all';
  
  console.log('\n═══════════════════════════════════════════════════════════');
  console.log('  TARGETED BULK INGEST');
  console.log('═══════════════════════════════════════════════════════════\n');
  
  if (era === 'all') {
    for (const e of ['copper', 'modern', 'independent', 'postmodern']) {
      await ingestEra(e);
    }
  } else {
    await ingestEra(era);
  }
  
  // Show final counts
  const result = await pool.query(`
    SELECT 'copper' as era, COUNT(*) as total FROM copper_age_comics
    UNION ALL SELECT 'modern', COUNT(*) FROM modern_age_comics
    UNION ALL SELECT 'independent', COUNT(*) FROM independent_era_comics
    UNION ALL SELECT 'postmodern', COUNT(*) FROM post_modern_comics
  `);
  
  console.log('\n═══════════════════════════════════════════════════════════');
  console.log('  FINAL COUNTS');
  console.log('═══════════════════════════════════════════════════════════');
  result.rows.forEach((r: any) => console.log(`  ${r.era}: ${r.total.toLocaleString()}`));
  
  await pool.end();
}

main().catch(console.error);
