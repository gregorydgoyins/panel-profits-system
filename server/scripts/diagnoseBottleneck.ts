import OpenAI from 'openai';

const DIAGNOSTIC_REPORT = `
=== PANEL PROFITS COVER INGESTION ENGINE — FULL BOTTLENECK DIAGNOSTIC ===
Generated: ${new Date().toISOString()}

== CURRENT THROUGHPUT ==
- 64,929 covers ingested over ~16 hours = ~4,058/hr = ~67.6/min
- 48,315 price records but only 6,734 covers have ANY price (10.4%)
- 16,951 discovered series but 0 completed crawls (ALL still pending)
- 29 publishers detected out of 119 in discovered_series

== DATA QUALITY CRISIS ==
Top buckets by cover count:
  Public Domain: 15,998 (24.6%) — JUNK: PC magazines, Sports Illustrated, calendars, tech catalogs
  Manga Publisher: 13,960 (21.5%) — generic bucket, no real publisher names
  Marvel: 11,746 (18.1%) — good
  Independent: 11,625 (17.9%) — catch-all for everything unrecognized
  DC Comics: 4,252 (6.5%) — good
  Kadokawa: 3,562 (5.5%)
  All others combined: <6%

ACTUAL JUNK detected: 3,919 covers are NOT comics (magazines, calendars, tech docs, Russian children's media)
ACTUAL COMICS detected: Only 3,614 have obvious comic markers (#issue, vol., annual, etc.)
That means ~57,000 covers have ambiguous classification.

== SOURCE ANALYSIS ==
Biggest producers:
  ia-modern-1980-1990: 7,724 covers — mostly NON-COMICS (PC Mag, Sports Illustrated, calendars)
  supa-variant-issues: 7,375 — Marvel variants from Supabase (good data)
  ia-modern-1990-2000: 6,889 — mostly NON-COMICS 
  ol-graphic-novels: 3,426 — tagged "Independent" (missing publishers)
  AniList manga sources: ~12,000+ — all tagged "Manga Publisher" generically
  CoverBrowser: ~4,500 — decent but limited series
  Open Library: ~8,000 — everything tagged "Independent"

== GRADE LATTICE ==
Only RAW + 9.2-10.0 have real data (44,424 records).
Grades 0.5-9.0 all have EXACTLY 207 records each = obviously extrapolated/synthetic.
NO CGC label types: No Universal, Signature Series, Qualified, Restored, Conserved tracking.
No newsstand vs direct edition distinction in grading.

== SERIES CRAWLER ==
16,951 series discovered but crawl_status = 'pending' for ALL of them.
The series crawler workflow exists but has apparently never completed a single crawl.

== VARIANT TYPE DATA ==
cover_pricing.variant_type has some data (Virgin: 1298, Ratio: 741, Newsstand: 581, 
Foil: 520, Sketch: 325, 2nd Print: 332, etc.) but these are only on ~4,800 of 48K price records.

== ENGINE ARCHITECTURE ==
- 475 source definitions, 24 parallel workers
- Each cycle: discovers candidates → downloads image → checks size → vision AI verify (for untrusted) → upload to Supabase Storage → persist record → persist pricing
- Trusted sources (ia-, ol-, pc-, supa-, wc-) SKIP AI verification — only check image size > 1500 bytes
- This means Internet Archive junk passes through because it's trusted but contains non-comic content
- BATCH_SIZE = 60 per source, PARALLEL_CANDIDATES = 14

== PricingEntry SCHEMA ==
{ grade: string, price: number, source: string, salesVolume?: number, lastSaleDate?: string }
No fields for: CGC label type, signature, restoration status, qualified status, census population

== KEY QUESTIONS FOR ANALYSIS ==
1. Why are Internet Archive modern sources (1980-2000) pulling in PC magazines and Sports Illustrated? The IA adapter has no content filtering.
2. Why are ALL 16,951 discovered series stuck at "pending"? The Series Deep Crawler workflow is running but producing nothing.
3. Why do only 10.4% of covers have prices? The price backfill runs but at 8% hit rate.
4. The grade lattice is fake below 9.2 — all those 207-count grades are extrapolated. Where's the real grade-by-grade pricing?
5. No CGC label tracking (Universal/Signature/Qualified/Restored) — this is critical for real market data.
6. Publisher detection catches ~40% of content correctly. The rest falls into generic buckets.
7. The engine processes ~280 covers/cycle at ~6min/cycle. Is the bottleneck network I/O (image downloads), AI verification, or Supabase uploads?
8. 270,000+ retries logged — what's causing all the retries?

== WHAT THE USER WANTS ==
- Way more publishers (100+ worldwide, not 29)
- Way more series and characters (not just Marvel/DC)
- Much higher throughput toward "all comics at $25+ price points"
- Variants, newsstand editions
- Full CGC grading lattice: Universal, Signature Series, Qualified, Restored/Conserved, raw
- Stop ingesting junk (magazines, calendars, tech docs)
- The user believes the bottleneck is NOT price — it's the ingestion pipeline itself

== REQUEST ==
Analyze this system end-to-end. Identify the TOP 3 bottlenecks preventing this engine from reaching 
100,000+ real comic covers with proper grading data. Be specific about code changes needed.
Consider: Is the architecture fundamentally flawed? Are we pulling from the wrong sources?
Is the series crawler dead? Should we restructure the entire pipeline?
`;

async function queryOpenAI(prompt: string): Promise<string> {
  const client = new OpenAI({
    apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY || process.env.OPENAI_API_KEY,
    baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL || undefined,
  });

  const response = await client.chat.completions.create({
    model: 'gpt-4o',
    max_tokens: 4000,
    messages: [
      {
        role: 'system',
        content: 'You are a senior systems architect specializing in data pipelines, web scraping at scale, and comic book market data. Analyze the diagnostic report and provide actionable recommendations.',
      },
      { role: 'user', content: prompt },
    ],
  });

  return response.choices[0]?.message?.content || 'No response';
}

async function queryOpenRouter(prompt: string): Promise<string> {
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
      'HTTP-Referer': 'https://panelprofits.com',
    },
    body: JSON.stringify({
      model: 'anthropic/claude-sonnet-4',
      max_tokens: 4000,
      messages: [
        {
          role: 'system',
          content: 'You are a senior systems architect specializing in data pipelines, web scraping at scale, and comic book market data. Analyze the diagnostic report and provide actionable recommendations.',
        },
        { role: 'user', content: prompt },
      ],
    }),
  });

  const data = await response.json();
  return data.choices?.[0]?.message?.content || JSON.stringify(data);
}

async function main() {
  console.log('='.repeat(70));
  console.log('  BOTTLENECK DIAGNOSTIC — MULTI-AI ANALYSIS');
  console.log('='.repeat(70));
  console.log(DIAGNOSTIC_REPORT);

  console.log('\n' + '='.repeat(70));
  console.log('  QUERYING OpenAI (GPT-4o)...');
  console.log('='.repeat(70));

  try {
    const openaiResponse = await queryOpenAI(DIAGNOSTIC_REPORT);
    console.log('\n=== OPENAI GPT-4o ANALYSIS ===\n');
    console.log(openaiResponse);
  } catch (err: any) {
    console.error('OpenAI query failed:', err.message);
  }

  if (process.env.OPENROUTER_API_KEY) {
    console.log('\n' + '='.repeat(70));
    console.log('  QUERYING OpenRouter (Claude Sonnet)...');
    console.log('='.repeat(70));

    try {
      const openRouterResponse = await queryOpenRouter(DIAGNOSTIC_REPORT);
      console.log('\n=== OPENROUTER CLAUDE ANALYSIS ===\n');
      console.log(openRouterResponse);
    } catch (err: any) {
      console.error('OpenRouter query failed:', err.message);
    }
  } else {
    console.log('\n[SKIP] No OPENROUTER_API_KEY — skipping Claude analysis');
  }

  console.log('\n' + '='.repeat(70));
  console.log('  DIAGNOSTIC COMPLETE');
  console.log('='.repeat(70));
}

main().catch(console.error);
