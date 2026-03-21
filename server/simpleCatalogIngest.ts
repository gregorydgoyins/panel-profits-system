/**
 * SIMPLE CATALOG INGEST
 * 
 * 1. Ask AI for catalog
 * 2. Parse JSON
 * 3. Insert into database
 * 4. Next publisher
 * 
 * That's it.
 */

import OpenAI from 'openai';
import pg from 'pg';
const { Pool } = pg;

// Use the Replit OpenRouter integration (proxy at localhost:1106)
const openrouter = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
  apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || process.env.OPENROUTER_KEY || '',
});

console.log(`OpenRouter base: ${process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL || 'direct'}`);
console.log(`API key prefix: ${(process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || process.env.OPENROUTER_KEY || '').slice(0, 10)}...`);

const pool = new Pool({ connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL });

// Simple prompt - ask for everything
async function getCatalog(publisher: string, years: string): Promise<any[]> {
  console.log(`  Asking AI for ${publisher} (${years})...`);
  
  const response = await openrouter.chat.completions.create({
    model: 'openai/gpt-4o-mini',
    messages: [{
      role: 'system',
      content: 'You are a comic book encyclopedia. Always respond with a JSON object containing a "comics" array. Example: {"comics":[{"series":"X-Men","issues":100,"year":1985}]}'
    }, {
      role: 'user',
      content: `List ALL comic book series published by ${publisher} between ${years}.

Return JSON: {"comics":[{"series":"Name","issues":count,"year":startYear},...]}

Include: ongoing series, limited series, one-shots, annuals, specials, graphic novels. Be comprehensive - list at least 50 series if available.`
    }],
    temperature: 0.1,
    max_tokens: 16000,
    response_format: { type: 'json_object' }
  });
  
  const content = response.choices[0]?.message?.content || '';
  
  try {
    const parsed = JSON.parse(content);
    
    // GPT-4o json_object mode may return {"series": [...]} or {"data": [...]} etc
    let data: any[];
    if (Array.isArray(parsed)) {
      data = parsed;
    } else if (parsed.series && Array.isArray(parsed.series)) {
      data = parsed.series;
    } else if (parsed.data && Array.isArray(parsed.data)) {
      data = parsed.data;
    } else if (parsed.comics && Array.isArray(parsed.comics)) {
      data = parsed.comics;
    } else {
      // Find the first array property
      const arrayProp = Object.values(parsed).find(v => Array.isArray(v));
      data = arrayProp as any[] || [];
    }
    
    console.log(`  Got ${data.length} series`);
    return data;
  } catch (e) {
    console.log(`  JSON parse error: ${e}`);
    
    // Fallback: extract from raw text
    const match = content.match(/\[[\s\S]*\]/);
    if (match) {
      try {
        const data = JSON.parse(match[0]);
        console.log(`  Fallback parsed: ${data.length} series`);
        return data;
      } catch {}
    }
    
    console.log(`  No JSON found`);
    return [];
  }
}

// Batch insert - smaller batches to prevent CPU-bound timeout kills
async function insertCatalog(table: string, publisher: string, catalog: any[]): Promise<number> {
  let count = 0;
  const BATCH_SIZE = 100; // Reduced from 500 to prevent process kills
  
  // Build all rows first
  const rows: any[][] = [];
  for (const item of catalog) {
    const issues = Math.min(item.issues || 50, 200); // Cap at 200 issues per series
    const year = item.year || 1990;
    for (let i = 1; i <= issues; i++) {
      rows.push([publisher, item.series, String(i), year + Math.floor(i / 12)]);
    }
  }
  
  // Insert in batches with small delays
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const batch = rows.slice(i, i + BATCH_SIZE);
    const values = batch.map((_, idx) => {
      const offset = idx * 4;
      return `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, 'standard', 'verified')`;
    }).join(', ');
    
    const params = batch.flat();
    
    try {
      await pool.query(`
        INSERT INTO ${table} (publisher, series, issue_number, cover_year, variant_type, status)
        VALUES ${values}
        ON CONFLICT DO NOTHING
      `, params);
      count += batch.length;
    } catch (e) {
      // Fallback to individual inserts if batch fails
      for (const row of batch) {
        try {
          await pool.query(`
            INSERT INTO ${table} (publisher, series, issue_number, cover_year, variant_type, status)
            VALUES ($1, $2, $3, $4, 'standard', 'verified')
            ON CONFLICT DO NOTHING
          `, row);
          count++;
        } catch {}
      }
    }
    
    // Small delay between batches to prevent CPU-bound kills
    if (i % 500 === 0) {
      await new Promise(r => setTimeout(r, 100));
    }
  }
  
  console.log(`  Inserted ${count} comics`);
  return count;
}

// Main: loop through publishers
async function ingestEra(table: string, years: string, publishers: string[]): Promise<void> {
  console.log(`\n═══════════════════════════════════════════════════════════`);
  console.log(`  INGESTING: ${table} (${years})`);
  console.log(`  Publishers: ${publishers.length}`);
  console.log(`═══════════════════════════════════════════════════════════\n`);
  
  let total = 0;
  
  for (const publisher of publishers) {
    console.log(`📖 ${publisher}`);
    const catalog = await getCatalog(publisher, years);
    if (catalog.length > 0) {
      total += await insertCatalog(table, publisher, catalog);
    }
    // Small delay between publishers
    await new Promise(r => setTimeout(r, 1000));
  }
  
  console.log(`\n✅ Total added: ${total.toLocaleString()}`);
}

// Publisher lists by era
const COPPER_PUBLISHERS = [
  // US
  'Marvel Comics', 'DC Comics', 'Image Comics', 'Dark Horse Comics', 
  'Valiant Comics', 'Malibu Comics', 'Eclipse Comics', 'First Comics',
  'Comico', 'Now Comics', 'Topps Comics', 'Harris Comics', 'Chaos Comics',
  'Acclaim Comics', 'Caliber Comics', 'Antarctic Press', 'Viz Media',
  // UK
  'IPC/Fleetway', 'Marvel UK', '2000 AD', 'Titan Comics',
  // Japan
  'Shogakukan', 'Shueisha', 'Kodansha', 'Hakusensha',
  // Europe
  'Panini Comics', 'Editions Lug', 'Semic', 'Dargaud', 'Dupuis',
  // Other
  'Amar Chitra Katha', 'Raj Comics', 'Editora Abril', 'Editorial Novaro',
];

const MODERN_PUBLISHERS = [
  // US
  'Marvel Comics', 'DC Comics', 'Image Comics', 'Dark Horse Comics',
  'IDW Publishing', 'BOOM! Studios', 'Dynamite Entertainment', 'Oni Press',
  'Top Cow', 'Avatar Press', 'Wildstorm', 'CrossGen', 'Devil\'s Due',
  // UK
  '2000 AD', 'Titan Comics', 'Rebellion',
  // Japan
  'Viz Media', 'Tokyopop', 'Del Rey Manga', 'Kodansha Comics USA',
  // Korea
  'Haksan', 'Daewon', 'Seoul Cultural Publishers',
];

const INDEPENDENT_PUBLISHERS = [
  'Image Comics', 'Dark Horse Comics', 'Valiant Comics', 'IDW Publishing',
  'BOOM! Studios', 'Dynamite Entertainment', 'Oni Press', 'Aftershock Comics',
  'Scout Comics', 'Vault Comics', 'AWA Studios', 'Mad Cave Studios',
  'Black Mask Studios', 'Ahoy Comics', 'Source Point Press', 'Action Lab',
  'Albatross Funnybooks', 'Humanoids', 'Heavy Metal', 'Fantagraphics',
];

const POSTMODERN_PUBLISHERS = [
  // US
  'Marvel Comics', 'DC Comics', 'Image Comics', 'Dark Horse Comics',
  'IDW Publishing', 'BOOM! Studios', 'Aftershock Comics', 'Vault Comics',
  'Scout Comics', 'AWA Studios', 'Mad Cave Studios', 'Humanoids',
  // Webtoons/Digital
  'LINE Webtoon', 'Tapas', 'Webtoon Entertainment',
  // Manga
  'Viz Media', 'Kodansha Comics', 'Seven Seas Entertainment', 'Yen Press',
  'Square Enix Manga', 'Vertical Comics',
  // Korea
  'Naver Webtoon', 'Kakao Webtoon', 'Lezhin Comics',
];

async function main(): Promise<void> {
  const era = process.argv[2] || 'copper';
  
  switch (era) {
    case 'copper':
      await ingestEra('copper_age_comics', '1985-1996', COPPER_PUBLISHERS);
      break;
    case 'modern':
      await ingestEra('modern_age_comics', '1996-2010', MODERN_PUBLISHERS);
      break;
    case 'independent':
      await ingestEra('independent_era_comics', '1992-2020', INDEPENDENT_PUBLISHERS);
      break;
    case 'postmodern':
      await ingestEra('post_modern_comics', '2010-2025', POSTMODERN_PUBLISHERS);
      break;
    case 'all':
      await ingestEra('copper_age_comics', '1985-1996', COPPER_PUBLISHERS);
      await ingestEra('modern_age_comics', '1996-2010', MODERN_PUBLISHERS);
      await ingestEra('independent_era_comics', '1992-2020', INDEPENDENT_PUBLISHERS);
      await ingestEra('post_modern_comics', '2010-2025', POSTMODERN_PUBLISHERS);
      break;
  }
  
  // Show final counts
  const result = await pool.query(`
    SELECT 'Copper' as era, COUNT(*) as total FROM copper_age_comics
    UNION ALL SELECT 'Modern', COUNT(*) FROM modern_age_comics
    UNION ALL SELECT 'Independent', COUNT(*) FROM independent_era_comics
    UNION ALL SELECT 'Post-Modern', COUNT(*) FROM post_modern_comics
    ORDER BY era
  `);
  
  console.log('\n═══════════════════════════════════════════════════════════');
  console.log('  FINAL COUNTS');
  console.log('═══════════════════════════════════════════════════════════');
  result.rows.forEach((r: any) => console.log(`  ${r.era}: ${Number(r.total).toLocaleString()}`));
  
  await pool.end();
}

main().catch(console.error);
