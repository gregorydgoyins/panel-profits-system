import { getDb } from '../hammer';
import { ppArtifacts, ppIssues, ppSeries } from '../../../shared/ingestion-schema';
import { eq, and, inArray } from 'drizzle-orm';
import { sql } from 'drizzle-orm';

const NOISE_TOKENS = /\b(cgc|pgx|cbcs|graded|white pages|off-white|ow|ow\/w|pages|pgs|9\.9|9\.8|9\.6|9\.4|9\.2|9\.0|8\.5|8\.0|7\.5|7\.0|6\.5|6\.0|5\.5|5\.0|4\.5|4\.0|3\.5|3\.0|2\.5|2\.0|1\.8|1\.5|1\.0|0\.5|nm|vf|fn|vg|gd|fr|pr|raw|key|issue|comic|book|lot|signed|signature|ss|stan lee|signed by)\b/gi;

const VARIANT_FLAG_MAP: Array<{ key: string; pattern: RegExp }> = [
  { key: 'newsstand',  pattern: /newsstand/i },
  { key: '2nd-print',  pattern: /(2nd|second)\s*print/i },
  { key: '3rd-print',  pattern: /(3rd|third)\s*print/i },
  { key: '35-cent',    pattern: /35[\s-]?cent/i },
  { key: '30-cent',    pattern: /30[\s-]?cent/i },
  { key: 'jewelers',   pattern: /jewel(er)?s?/i },
  { key: 'whitman',    pattern: /whitman/i },
  { key: 'facsimile',  pattern: /facsimile/i },
  { key: 'hardcover',  pattern: /hardcover/i },
  { key: 'paperback',  pattern: /paperback/i },
];

function normalizeWorkName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeWorkNameVariants(raw: string): string[] {
  const base = normalizeWorkName(raw);
  const set = new Set<string>();

  function addWithArticleStrip(s: string) {
    set.add(s);
    if (s.startsWith('the ')) set.add(s.slice(4));
  }

  addWithArticleStrip(base);

  const withoutAdj = base
    .replace(/\bincredible\b/g, '')
    .replace(/\bamazing\b/g, '')
    .replace(/\buncanny\b/g, '')
    .replace(/\bastonishing\b/g, '')
    .replace(/\bultimate\b/g, '')
    .replace(/\bsuper\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (withoutAdj !== base && withoutAdj.length > 2) {
    addWithArticleStrip(withoutAdj);
  }

  return [...set].filter(s => s.length > 1);
}

interface ParsedTitle {
  workNameNorm: string | null;
  issueNumber: string | null;
  variantKey: string;
}

function detectVariantKey(title: string): string {
  for (const { key, pattern } of VARIANT_FLAG_MAP) {
    if (pattern.test(title)) return key;
  }
  return 'standard';
}

function parseTitle(title: string): ParsedTitle | null {
  const hashMatch = title.match(/#\s*(\d+[A-Za-z]?)/);
  if (!hashMatch) {
    return null;
  }
  const issueNumber = hashMatch[1];

  const beforeHash = title.slice(0, title.indexOf('#'));

  const variantKey = detectVariantKey(title);

  const bracketContent = beforeHash.match(/\[([^\]]*)\]/);
  if (bracketContent) {
    let bracketKey = 'standard';
    for (const { key, pattern } of VARIANT_FLAG_MAP) {
      if (pattern.test(bracketContent[1])) {
        bracketKey = key;
        break;
      }
    }
    if (bracketKey === 'standard' && variantKey === 'standard') {
      return null;
    }
  }

  const cleanedBefore = beforeHash
    .replace(/\[[^\]]*\]/g, '')
    .replace(NOISE_TOKENS, ' ')
    .replace(/[^a-z0-9\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const workNameNorm = normalizeWorkName(cleanedBefore);

  if (!workNameNorm) {
    return null;
  }

  return { workNameNorm, issueNumber, variantKey };
}

export async function matchVariant(title: string): Promise<string | null> {
  const parsed = parseTitle(title);

  if (!parsed) {
    return null;
  }

  const { workNameNorm, issueNumber, variantKey } = parsed;
  const nameVariants = normalizeWorkNameVariants(workNameNorm!);

  const db = getDb();

  for (const nameNorm of nameVariants) {
    const rows = await db
      .select({ variantId: ppArtifacts.id, workName: ppSeries.name, variantKey: ppArtifacts.variantKey })
      .from(ppArtifacts)
      .innerJoin(ppIssues, eq(ppArtifacts.issueId, ppIssues.id))
      .innerJoin(ppSeries, eq(ppIssues.workId, ppSeries.id))
      .where(
        and(
          sql`LOWER(REGEXP_REPLACE(${ppSeries.name}, '[^a-zA-Z0-9 ]', ' ', 'gi')) = ${nameNorm}`,
          eq(ppIssues.issueNumber, issueNumber),
          eq(ppArtifacts.variantKey, variantKey),
        )
      );

    if (rows.length === 1) {
      return rows[0].variantId;
    }

    if (rows.length > 1) {
      console.log(`[MATCH:AMBIGUOUS] ${rows.length} matches for: "${title}"`);
      return null;
    }
  }

  return null;
}

export async function testMatcher(cases: Array<{ title: string; expectedVariantId?: string; expectNull?: boolean }>): Promise<void> {
  console.log('\n' + '='.repeat(70));
  console.log('  VARIANT MATCHER TEST SUITE');
  console.log('='.repeat(70) + '\n');

  let passed = 0;
  let failed = 0;

  for (const tc of cases) {
    const result = await matchVariant(tc.title);

    if (tc.expectNull) {
      const ok = result === null;
      console.log(`${ok ? 'PASS' : 'FAIL'} NULL expected — "${tc.title.slice(0, 60)}"`);
      console.log(`  -> got: ${result ?? 'null'}`);
      ok ? passed++ : failed++;
    } else if (tc.expectedVariantId) {
      const ok = result === tc.expectedVariantId;
      console.log(`${ok ? 'PASS' : 'FAIL'} MATCH expected — "${tc.title.slice(0, 60)}"`);
      console.log(`  -> expected: ${tc.expectedVariantId}`);
      console.log(`  -> got:      ${result ?? 'null'}`);
      ok ? passed++ : failed++;
    } else {
      console.log(`INFO (no assertion) — "${tc.title.slice(0, 60)}" -> ${result ?? 'null'}`);
    }
  }

  console.log('\n' + '='.repeat(70));
  console.log(`  Passed: ${passed}  Failed: ${failed}`);
  console.log('='.repeat(70) + '\n');

  if (failed > 0) {
    process.exit(1);
  }
}
