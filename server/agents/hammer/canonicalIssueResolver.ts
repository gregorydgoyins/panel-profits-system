/**
 * CANONICAL ISSUE RESOLVER
 * Panel Profits Intelligence Bureau
 * 
 * Creates a single canonical issue identity that unifies:
 * - price_history.title
 * - series + issue_number
 * - character_appearances.issue_ref
 * - grading variants
 * 
 * Rule: No character exposure may reference price_history directly.
 * Rule: Everything goes through canonical_issues.
 * Rule: No confidence < 85 allowed into character exposures.
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

const MIN_CHARACTER_EXPOSURE_CONFIDENCE = 85;

interface CanonicalIssue {
  canonical_issue_id: string;
  publisher: string;
  series_name: string;
  issue_number: string;
  publication_year: number | null;
  normalized_key: string;
  confidence_score: number;
}

interface ResolveInput {
  publisher: string;
  series: string;
  issueNumber: string;
  year?: number;
  sourceTable: string;
  sourceId: string;
  matchMethod?: 'EXACT' | 'FUZZY_TITLE' | 'SERIES_NUMERIC' | 'MANUAL';
}

interface TitleParseResult {
  publisher: string;
  series: string;
  issueNumber: string;
  year: number | null;
  confidence: number;
}

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

let supabase: SupabaseClient | null = null;

if (supabaseUrl && supabaseKey) {
  supabase = createClient(supabaseUrl, supabaseKey);
}

function getClient(): SupabaseClient {
  if (!supabase) {
    throw new Error('[CANONICAL-RESOLVER] Supabase client not configured');
  }
  return supabase;
}

export function normalizeKey(publisher: string, series: string, issue: string): string {
  return `${publisher}_${series}_${issue}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

const PUBLISHER_PATTERNS: Record<string, RegExp[]> = {
  'marvel': [/marvel/i, /\basm\b/i, /amazing spider-man/i, /uncanny x-men/i, /incredible hulk/i, /avengers/i],
  'dc': [/\bdc\b/i, /detective comics/i, /action comics/i, /batman/i, /superman/i, /wonder woman/i],
  'image': [/image/i, /spawn/i, /walking dead/i, /invincible/i],
  'dark_horse': [/dark horse/i, /hellboy/i],
  'idw': [/idw/i, /transformers/i, /tmnt/i],
  'valiant': [/valiant/i, /harbinger/i, /x-o manowar/i],
  'dynamite': [/dynamite/i, /vampirella/i, /red sonja/i],
};

export function parseTitle(title: string): TitleParseResult {
  let publisher = 'unknown';
  let series = '';
  let issueNumber = '';
  let year: number | null = null;
  let confidence = 50;

  for (const [pub, patterns] of Object.entries(PUBLISHER_PATTERNS)) {
    if (patterns.some(p => p.test(title))) {
      publisher = pub;
      confidence += 10;
      break;
    }
  }

  const yearMatch = title.match(/\((\d{4})\)/);
  if (yearMatch) {
    year = parseInt(yearMatch[1], 10);
    confidence += 10;
  }

  const issueMatch = title.match(/#(\d+[a-z]?)/i) || title.match(/\s(\d+)(?:\s|$|\))/);
  if (issueMatch) {
    issueNumber = issueMatch[1];
    confidence += 15;
  }

  const cleanTitle = title
    .replace(/\(\d{4}\)/g, '')
    .replace(/#\d+[a-z]?/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  
  series = cleanTitle
    .replace(/vol\.?\s*\d+/gi, '')
    .replace(/cgc\s+\d+\.?\d*/gi, '')
    .replace(/\s+\d+\s*$/, '')
    .trim();

  if (series.length > 3 && issueNumber) {
    confidence += 15;
  }

  return {
    publisher,
    series,
    issueNumber,
    year,
    confidence: Math.min(100, confidence)
  };
}

export async function resolveCanonicalIssue(input: ResolveInput): Promise<string | null> {
  const client = getClient();
  
  const normalizedKey = normalizeKey(
    input.publisher,
    input.series,
    input.issueNumber
  );

  const { data: existing, error: fetchError } = await client
    .from('canonical_issues')
    .select('*')
    .eq('normalized_key', normalizedKey)
    .maybeSingle();

  if (fetchError) {
    console.error('[CANONICAL-RESOLVER] Error fetching:', fetchError);
    return null;
  }

  let canonicalIssue: CanonicalIssue | null = existing;

  if (!canonicalIssue) {
    const { data: created, error: createError } = await client
      .from('canonical_issues')
      .insert({
        publisher: input.publisher,
        series_name: input.series,
        issue_number: input.issueNumber,
        publication_year: input.year || null,
        normalized_key: normalizedKey,
        confidence_score: 95
      })
      .select()
      .single();

    if (createError) {
      console.error('[CANONICAL-RESOLVER] Error creating:', createError);
      return null;
    }

    canonicalIssue = created;
  }

  if (!canonicalIssue) return null;

  const matchMethod = input.matchMethod || 'SERIES_NUMERIC';
  const matchConfidence = matchMethod === 'EXACT' ? 100 : 
                         matchMethod === 'MANUAL' ? 98 :
                         matchMethod === 'SERIES_NUMERIC' ? 95 : 80;

  const { error: linkError } = await client
    .from('canonical_issue_links')
    .upsert({
      canonical_issue_id: canonicalIssue.canonical_issue_id,
      source_table: input.sourceTable,
      source_id: input.sourceId,
      match_method: matchMethod,
      match_confidence: matchConfidence
    }, {
      onConflict: 'source_table,source_id'
    });

  if (linkError) {
    console.error('[CANONICAL-RESOLVER] Error linking:', linkError);
  }

  return canonicalIssue.canonical_issue_id;
}

export async function resolveFromTitle(
  title: string, 
  sourceTable: string, 
  sourceId: string
): Promise<{ canonicalId: string | null; confidence: number }> {
  const parsed = parseTitle(title);
  
  if (parsed.confidence < 60) {
    console.log(`[CANONICAL-RESOLVER] Low confidence parse (${parsed.confidence}%): ${title}`);
    return { canonicalId: null, confidence: parsed.confidence };
  }

  const canonicalId = await resolveCanonicalIssue({
    publisher: parsed.publisher,
    series: parsed.series,
    issueNumber: parsed.issueNumber,
    year: parsed.year ?? undefined,
    sourceTable,
    sourceId,
    matchMethod: parsed.confidence >= 90 ? 'EXACT' : 'FUZZY_TITLE'
  });

  return { canonicalId, confidence: parsed.confidence };
}

export async function getCanonicalIssuesForCharacter(
  characterName: string,
  minConfidence: number = MIN_CHARACTER_EXPOSURE_CONFIDENCE
): Promise<CanonicalIssue[]> {
  const client = getClient();
  
  const { data: links, error } = await client
    .from('canonical_issue_links')
    .select(`
      canonical_issue_id,
      match_confidence,
      canonical_issues (*)
    `)
    .gte('match_confidence', minConfidence);

  if (error || !links) {
    console.error('[CANONICAL-RESOLVER] Error fetching character issues:', error);
    return [];
  }

  return links
    .filter(l => l.canonical_issues)
    .map(l => l.canonical_issues as unknown as CanonicalIssue);
}

export async function checkResolverCoverage(): Promise<{
  totalCanonicalIssues: number;
  linkedPriceHistory: number;
  linkedAppearances: number;
  coveragePercent: number;
}> {
  const client = getClient();

  const [issuesResult, linksResult] = await Promise.all([
    client.from('canonical_issues').select('*', { count: 'exact', head: true }),
    client.from('canonical_issue_links').select('source_table', { count: 'exact' })
  ]);

  const totalCanonicalIssues = issuesResult.count || 0;
  const links = linksResult.data || [];
  
  const linkedPriceHistory = links.filter(l => l.source_table === 'price_history').length;
  const linkedAppearances = links.filter(l => l.source_table === 'character_appearances').length;

  const { count: totalPriceHistory } = await client
    .from('price_history')
    .select('*', { count: 'exact', head: true });

  const coveragePercent = totalPriceHistory 
    ? Math.round((linkedPriceHistory / totalPriceHistory) * 100)
    : 0;

  return {
    totalCanonicalIssues,
    linkedPriceHistory,
    linkedAppearances,
    coveragePercent
  };
}

export async function resolverStatus(): Promise<void> {
  const coverage = await checkResolverCoverage();
  
  console.log('[CANONICAL-RESOLVER] Status:');
  console.log(`  Total canonical issues: ${coverage.totalCanonicalIssues}`);
  console.log(`  Linked price_history records: ${coverage.linkedPriceHistory}`);
  console.log(`  Linked character_appearances: ${coverage.linkedAppearances}`);
  console.log(`  Coverage: ${coverage.coveragePercent}%`);
  
  if (coverage.coveragePercent < 80) {
    console.log('  WARNING: Coverage below 80% - character autogen remains FROZEN');
  } else {
    console.log('  OK: Coverage sufficient for Phase 2 assisted discovery');
  }
}

if (require.main === module) {
  resolverStatus().catch(console.error);
}
