import OpenAI from 'openai';
import pg from 'pg';
import fs from 'fs';
import path from 'path';

const pool = new pg.Pool({ connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL });

const OPENAI_KEY = process.env.AI_INTEGRATIONS_OPENAI_API_KEY || process.env.OPENAI_API_KEY || '';
const OPENAI_BASE = process.env.AI_INTEGRATIONS_OPENAI_BASE_URL || 'https://api.openai.com/v1';
const OPENROUTER_KEY = process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || process.env.OPENROUTER_KEY || '';
const OPENROUTER_BASE = process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1';

interface AiSystem {
  name: string;
  model: string;
  baseURL: string;
  apiKey: string;
}

const AI_SYSTEMS: AiSystem[] = [
  {
    name: 'OpenAI GPT-4o',
    model: 'gpt-4o',
    baseURL: OPENAI_BASE,
    apiKey: OPENAI_KEY,
  },
  {
    name: 'Claude 3.5 Sonnet (via OpenRouter)',
    model: 'anthropic/claude-3.5-sonnet',
    baseURL: OPENROUTER_BASE,
    apiKey: OPENROUTER_KEY,
  },
  {
    name: 'Google Gemini 2.0 Flash (via OpenRouter)',
    model: 'google/gemini-2.0-flash-001',
    baseURL: OPENROUTER_BASE,
    apiKey: OPENROUTER_KEY,
  },
];

async function gatherForensicData(): Promise<string> {
  const queries: { label: string; sql: string }[] = [
    {
      label: 'TOTAL SYSTEM STATE',
      sql: `SELECT 'total_covers' as metric, COUNT(*)::text as value FROM comic_cover_registry
            UNION ALL SELECT 'total_prices', COUNT(*)::text FROM cover_pricing
            UNION ALL SELECT 'covers_WITH_prices', COUNT(DISTINCT cover_id)::text FROM cover_pricing
            UNION ALL SELECT 'covers_WITHOUT_prices', (SELECT COUNT(*) FROM comic_cover_registry WHERE id NOT IN (SELECT DISTINCT cover_id FROM cover_pricing))::text
            UNION ALL SELECT 'unique_publishers', COUNT(DISTINCT publisher)::text FROM comic_cover_registry
            UNION ALL SELECT 'unique_titles', COUNT(DISTINCT title)::text FROM comic_cover_registry
            UNION ALL SELECT 'avg_covers_per_title', ROUND(COUNT(*)::numeric / NULLIF(COUNT(DISTINCT title), 0), 2)::text FROM comic_cover_registry
            UNION ALL SELECT 'checksum_duplicates', (SELECT COUNT(*) - COUNT(DISTINCT image_checksum) FROM comic_cover_registry)::text
            ORDER BY metric`,
    },
    {
      label: 'PUBLISHER BREAKDOWN WITH PRICE COVERAGE',
      sql: `SELECT c.publisher, COUNT(*) as covers, COUNT(DISTINCT c.title) as unique_titles,
              ROUND(COUNT(*)::numeric / NULLIF(COUNT(DISTINCT c.title), 0), 1) as covers_per_title,
              COUNT(DISTINCT cp.cover_id) as covers_with_prices,
              ROUND(COUNT(DISTINCT cp.cover_id)::numeric * 100 / NULLIF(COUNT(*), 0), 1) as price_pct
            FROM comic_cover_registry c
            LEFT JOIN cover_pricing cp ON cp.cover_id = c.id
            GROUP BY c.publisher ORDER BY covers DESC`,
    },
    {
      label: 'SOURCE BREAKDOWN (top 40 — covers per source)',
      sql: `SELECT source_id, COUNT(*) as covers, COUNT(DISTINCT title) as unique_titles,
              ROUND(COUNT(*)::numeric / NULLIF(COUNT(DISTINCT title), 0), 1) as covers_per_title,
              COUNT(DISTINCT image_checksum) as unique_images
            FROM comic_cover_registry
            GROUP BY source_id ORDER BY covers DESC LIMIT 40`,
    },
    {
      label: 'HOURLY INGESTION RATE (last 18 hours)',
      sql: `SELECT date_trunc('hour', created_at) as hour, COUNT(*) as covers_added
            FROM comic_cover_registry
            WHERE created_at > NOW() - INTERVAL '18 hours'
            GROUP BY hour ORDER BY hour DESC`,
    },
    {
      label: 'MOST DUPLICATED TITLE+ISSUE COMBOS (top 25)',
      sql: `SELECT title, issue_number, publisher, COUNT(*) as copies,
              COUNT(DISTINCT image_checksum) as unique_images,
              COUNT(DISTINCT source_id) as from_sources
            FROM comic_cover_registry
            GROUP BY title, issue_number, publisher
            HAVING COUNT(*) > 5
            ORDER BY copies DESC LIMIT 25`,
    },
    {
      label: 'CATEGORY BREAKDOWN — TRADEABLE vs UNTRADEABLE',
      sql: `SELECT 
              CASE 
                WHEN publisher IN ('Manga Publisher','Manga','Kadokawa','Shueisha','Kodansha','Shogakukan') THEN 'MANGA (not on PriceCharting)'
                WHEN publisher = 'Public Domain' THEN 'PUBLIC DOMAIN (minimal pricing)'
                WHEN publisher = 'Independent' THEN 'INDEPENDENT (low price match)'
                WHEN publisher IN ('Marvel','DC Comics') THEN 'MAJOR (Marvel/DC — high value)'
                ELSE 'OTHER PUBLISHERS'
              END as category,
              COUNT(*) as covers,
              COUNT(DISTINCT title) as unique_titles
            FROM comic_cover_registry
            GROUP BY category
            ORDER BY covers DESC`,
    },
    {
      label: 'COVERBROWSER FORENSIC — SAME TITLE EXPLOSION',
      sql: `SELECT source_id, title, COUNT(*) as copies, COUNT(DISTINCT image_checksum) as unique_checksums
            FROM comic_cover_registry
            WHERE source_id LIKE 'cb-%'
            GROUP BY source_id, title
            ORDER BY copies DESC LIMIT 15`,
    },
    {
      label: 'PRICE COVERAGE BY SOURCE (which sources produce priced covers?)',
      sql: `SELECT c.source_id, COUNT(*) as total_covers,
              COUNT(DISTINCT cp.cover_id) as priced_covers,
              ROUND(COUNT(DISTINCT cp.cover_id)::numeric * 100 / NULLIF(COUNT(*), 0), 1) as price_hit_pct
            FROM comic_cover_registry c
            LEFT JOIN cover_pricing cp ON cp.cover_id = c.id
            GROUP BY c.source_id
            ORDER BY total_covers DESC LIMIT 30`,
    },
    {
      label: 'ENGINE STATUS REPORT CLAIMS vs REALITY',
      sql: `SELECT 
              'Engine claims 45,364 covers added this session' as engine_claim,
              (SELECT COUNT(*) FROM comic_cover_registry WHERE created_at > NOW() - INTERVAL '17 hours')::text as actual_db_inserts_last_17h,
              (SELECT COUNT(*) FROM comic_cover_registry)::text as total_in_db,
              '280,778 retries logged' as retry_count,
              '53.3 covers/minute claimed' as claimed_speed,
              ROUND((SELECT COUNT(*) FROM comic_cover_registry WHERE created_at > NOW() - INTERVAL '17 hours')::numeric / (17*60), 1)::text as actual_covers_per_minute`,
    },
  ];

  let report = '';
  report += '═'.repeat(80) + '\n';
  report += '  COVER INGESTION ENGINE v4.0 — FULL FORENSIC AUDIT\n';
  report += '  Generated: ' + new Date().toISOString() + '\n';
  report += '═'.repeat(80) + '\n\n';

  for (const q of queries) {
    try {
      const result = await pool.query(q.sql);
      report += '─'.repeat(70) + '\n';
      report += `  ${q.label}\n`;
      report += '─'.repeat(70) + '\n';
      if (result.rows.length > 0) {
        const cols = Object.keys(result.rows[0]);
        const widths = cols.map(c => Math.max(c.length, ...result.rows.map(r => String(r[c] ?? '').length)));
        report += cols.map((c, i) => c.padEnd(widths[i])).join('  ') + '\n';
        report += cols.map((_, i) => '─'.repeat(widths[i])).join('  ') + '\n';
        for (const row of result.rows) {
          report += cols.map((c, i) => String(row[c] ?? '').padEnd(widths[i])).join('  ') + '\n';
        }
      }
      report += '\n';
    } catch (err: any) {
      report += `[ERROR] ${q.label}: ${err.message}\n\n`;
    }
  }

  const baseDir = path.resolve('/home/runner/workspace/server/ingestion');
  const engineCode = fs.readFileSync(path.join(baseDir, 'engine.ts'), 'utf-8');
  const uploaderCode = fs.readFileSync(path.join(baseDir, 'supabaseUploader.ts'), 'utf-8');
  const verifierCode = fs.readFileSync(path.join(baseDir, 'coverVerifier.ts'), 'utf-8');
  const sourceRegistryCode = fs.readFileSync(path.join(baseDir, 'sourceRegistry.ts'), 'utf-8');
  const runnerCode = fs.readFileSync(path.join(baseDir, 'runner.ts'), 'utf-8');

  report += '\n' + '═'.repeat(80) + '\n';
  report += '  SOURCE CODE — engine.ts (core ingestion loop)\n';
  report += '═'.repeat(80) + '\n';
  report += engineCode + '\n';

  report += '\n' + '═'.repeat(80) + '\n';
  report += '  SOURCE CODE — supabaseUploader.ts (download, upload, persist)\n';
  report += '═'.repeat(80) + '\n';
  report += uploaderCode + '\n';

  report += '\n' + '═'.repeat(80) + '\n';
  report += '  SOURCE CODE — coverVerifier.ts (AI vision verification)\n';
  report += '═'.repeat(80) + '\n';
  report += verifierCode + '\n';

  report += '\n' + '═'.repeat(80) + '\n';
  report += '  SOURCE CODE — sourceRegistry.ts (source selection)\n';
  report += '═'.repeat(80) + '\n';
  report += sourceRegistryCode + '\n';

  report += '\n' + '═'.repeat(80) + '\n';
  report += '  SOURCE CODE — runner.ts (main loop)\n';
  report += '═'.repeat(80) + '\n';
  report += runnerCode + '\n';

  return report;
}

const SYSTEM_PROMPT = `You are an expert systems efficiency auditor specializing in real-time data ingestion pipelines. You have been hired to audit a comic book cover ingestion engine that claims to be working but has deeply suspicious numbers.

YOUR MISSION: Find what is broken, what is lying, and what is wasting resources.

BE BRUTALLY HONEST. The operator suspects the system is fundamentally broken and wants to know exactly why. Do not sugarcoat.

FOCUS ON:
1. WHERE ARE COVERS BEING SILENTLY DROPPED? (engine claims X but DB shows Y)
2. WHY is price coverage only 11%? With 475 sources and 60K covers, why do only 6,744 have prices?
3. WHY are CoverBrowser sources producing 485 covers per title (e.g. cb-superman: 1,457 covers from 3 titles)?
4. WHY are 20,000+ manga covers being ingested when they have 0% price match on PriceCharting?
5. WHY are 11,000 Public Domain covers there with only 0.6% price coverage?
6. The uploadToStorage function returns null on checksum duplicates AND on "already exists" storage errors — BOTH count as "covers added" in the engine but silently vanish. Is the engine lying about its success count?
7. The dedup set (seenImageUrls) only tracks URLs, not checksums. Same image from different URLs bypasses dedup entirely. How bad is this?
8. Rate is declining from 3,560/hr to 554/hr — is the engine just churning through the same content?
9. 280,778 retries on 45,364 claimed covers = 6.2 retries per cover. Is something systematically failing?

STRUCTURE YOUR RESPONSE AS:
## CRITICAL FINDINGS (things that are broken RIGHT NOW)
## SILENT DATA LOSS (where covers/prices are being dropped without logging)
## RESOURCE WASTE (effort being spent on things that can never produce value)
## ROOT CAUSE ANALYSIS (the fundamental architectural flaw)
## SPECIFIC FIX RECOMMENDATIONS (numbered, actionable, in priority order)`;

async function queryAiSystem(system: AiSystem, forensicData: string): Promise<string> {
  console.log(`\n[AUDIT] Querying ${system.name} (${system.model})...`);
  const startTime = Date.now();

  try {
    const client = new OpenAI({
      apiKey: system.apiKey,
      baseURL: system.baseURL,
    });

    const response = await client.chat.completions.create({
      model: system.model,
      max_tokens: 4000,
      temperature: 0.1,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        {
          role: 'user',
          content: `Here is the complete forensic audit data and source code for the Cover Ingestion Engine v4.0. Analyze everything and tell me what is broken.\n\n${forensicData}`,
        },
      ],
    });

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    const text = response.choices[0]?.message?.content || '[No response]';
    console.log(`[AUDIT] ${system.name} responded in ${elapsed}s (${text.length} chars)`);
    return text;
  } catch (err: any) {
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    console.error(`[AUDIT] ${system.name} FAILED after ${elapsed}s: ${err.message}`);
    return `[ERROR] ${system.name} failed: ${err.message}`;
  }
}

async function main() {
  console.log('═'.repeat(70));
  console.log('  MULTI-AI EFFICIENCY AUDIT — Cover Ingestion Engine v4.0');
  console.log('  Querying: OpenAI GPT-4o, Claude 3.5 Sonnet, Gemini 2.0 Flash');
  console.log('═'.repeat(70));

  console.log('\n[AUDIT] Gathering forensic data from database...');
  const forensicData = await gatherForensicData();

  fs.writeFileSync('/tmp/ingestion_audit_data.txt', forensicData);
  console.log(`[AUDIT] Forensic report saved to /tmp/ingestion_audit_data.txt (${forensicData.length} chars)`);

  const results = await Promise.allSettled(
    AI_SYSTEMS.map(sys => queryAiSystem(sys, forensicData))
  );

  let fullReport = '';
  fullReport += '\n' + '█'.repeat(80) + '\n';
  fullReport += '█  MULTI-AI EFFICIENCY AUDIT RESULTS\n';
  fullReport += '█  ' + new Date().toISOString() + '\n';
  fullReport += '█'.repeat(80) + '\n';

  for (let i = 0; i < AI_SYSTEMS.length; i++) {
    const sys = AI_SYSTEMS[i];
    const result = results[i];
    const response = result.status === 'fulfilled' ? result.value : `[FAILED: ${(result as PromiseRejectedResult).reason}]`;

    fullReport += '\n' + '═'.repeat(80) + '\n';
    fullReport += `  ${sys.name} (${sys.model})\n`;
    fullReport += '═'.repeat(80) + '\n\n';
    fullReport += response + '\n';
  }

  fullReport += '\n' + '█'.repeat(80) + '\n';
  fullReport += '█  END OF MULTI-AI AUDIT\n';
  fullReport += '█'.repeat(80) + '\n';

  const outputPath = '/tmp/multi_ai_audit_results.txt';
  fs.writeFileSync(outputPath, fullReport);
  console.log(`\n[AUDIT] Full report saved to ${outputPath}`);
  console.log(fullReport);

  await pool.end();
}

main().catch(err => {
  console.error('[AUDIT] Fatal error:', err);
  process.exit(1);
});
