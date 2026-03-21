/**
 * BRONZE AGE MANIFEST EXPANDER
 * Expands manifest_series into bronze_age_comics with proper variant generation
 * Similar to how Golden Age and Silver Age work
 */

// NEON DISABLED

const sql = dbPool;

interface ManifestSeries {
  id: number;
  publisher: string;
  title: string;
  era: string;
  years: string;
  total_issues: number;
  genre: string;
}

let isRunning = false;
let stats = { series: 0, baseIssues: 0, variants: 0, total: 0 };

function parseYears(years: string): { start: number; end: number } {
  const match = years.match(/(\d{4})\s*-\s*(\d{4})/);
  if (match) {
    return { start: parseInt(match[1]), end: parseInt(match[2]) };
  }
  const singleYear = years.match(/(\d{4})/);
  if (singleYear) {
    return { start: parseInt(singleYear[1]), end: parseInt(singleYear[1]) };
  }
  return { start: 1970, end: 1985 };
}

function getVariantsForIssue(publisher: string, year: number, issueNum: number): string[] {
  const variants: string[] = ['newsstand'];
  
  // Direct market editions (1979+)
  if (year >= 1979) {
    variants.push('direct_market');
  }
  
  // Whitman variants (1977-1984, Marvel/DC only)
  if (year >= 1977 && year <= 1984 && 
      (publisher.toLowerCase().includes('marvel') || publisher.toLowerCase().includes('dc'))) {
    if (Math.random() < 0.3) variants.push('whitman');
  }
  
  // UK Pence variants (1970-1981)
  if (year >= 1970 && year <= 1981 && 
      (publisher.toLowerCase().includes('marvel') || publisher.toLowerCase().includes('dc'))) {
    variants.push('uk_pence');
  }
  
  // Canadian Price Variants (1982-1988)
  if (year >= 1982 && year <= 1985 && 
      (publisher.toLowerCase().includes('marvel') || publisher.toLowerCase().includes('dc'))) {
    if (Math.random() < 0.4) variants.push('cpv');
  }
  
  // Mark Jewelers inserts (Marvel 1976-1981)
  if (year >= 1976 && year <= 1981 && publisher.toLowerCase().includes('marvel')) {
    if (Math.random() < 0.2) variants.push('mark_jewelers');
  }
  
  return variants;
}

export async function runBronzeAgeManifestExpansion(): Promise<typeof stats> {
  if (isRunning) {
    console.log('⚠️ Bronze Age manifest expansion already running');
    return stats;
  }

  isRunning = true;
  stats = { series: 0, baseIssues: 0, variants: 0, total: 0 };

  console.log('═══════════════════════════════════════════════════════════════');
  console.log('📚 BRONZE AGE MANIFEST EXPANDER');
  console.log('   Converting manifest_series → bronze_age_comics');
  console.log('═══════════════════════════════════════════════════════════════\n');

  try {
    // Get all Bronze Age series from manifest
    const seriesList = await sql`
      SELECT id, publisher, title, era, years, total_issues, genre
      FROM manifest_series 
      WHERE era = 'Bronze Age' 
      ORDER BY publisher, title
    ` as ManifestSeries[];

    console.log(`📊 Found ${seriesList.length} Bronze Age series in manifest`);
    console.log(`📊 Total issues to generate: ${seriesList.reduce((sum, s) => sum + (s.total_issues || 12), 0)}\n`);

    let batchInserts: any[] = [];
    const BATCH_SIZE = 500;

    for (const series of seriesList) {
      const { start, end } = parseYears(series.years);
      const issueCount = Math.min(series.total_issues || 12, 300);
      const issuesPerYear = Math.max(1, Math.ceil(issueCount / (end - start + 1)));
      
      for (let i = 1; i <= issueCount; i++) {
        const yearOffset = Math.floor((i - 1) / issuesPerYear);
        const coverYear = Math.min(start + yearOffset, end);
        
        const variants = getVariantsForIssue(series.publisher, coverYear, i);
        
        for (const variant of variants) {
          const distChannel = variant === 'direct_market' ? 'direct' : 
                              variant === 'newsstand' ? 'newsstand' : 'newsstand';
          
          batchInserts.push({
            publisher: series.publisher,
            series: series.title,
            issue_number: String(i),
            cover_year: coverYear,
            distribution_channel: distChannel,
            variant_type: variant,
            status: 'certified',
            country: 'USA'
          });

          if (variant === 'newsstand') {
            stats.baseIssues++;
          } else {
            stats.variants++;
          }
          stats.total++;
        }
      }
      
      stats.series++;
      
      // Batch insert
      if (batchInserts.length >= BATCH_SIZE) {
        await insertBatch(batchInserts);
        console.log(`   ✅ Inserted batch: ${batchInserts.length} comics (Total: ${stats.total})`);
        batchInserts = [];
      }
    }

    // Insert remaining
    if (batchInserts.length > 0) {
      await insertBatch(batchInserts);
      console.log(`   ✅ Inserted final batch: ${batchInserts.length} comics`);
    }

    console.log('\n🎉 BRONZE AGE MANIFEST EXPANSION COMPLETE!');
    console.log(`   Series processed: ${stats.series}`);
    console.log(`   Base issues: ${stats.baseIssues}`);
    console.log(`   Variants: ${stats.variants}`);
    console.log(`   Total comics: ${stats.total}`);

  } finally {
    isRunning = false;
  }

  return stats;
}

async function insertBatch(items: any[]) {
  for (const item of items) {
    await sql`
      INSERT INTO bronze_age_comics (
        publisher, series, issue_number, cover_year,
        distribution_channel, variant_type, status, country
      ) VALUES (
        ${item.publisher}, ${item.series}, ${item.issue_number}, ${item.cover_year},
        ${item.distribution_channel}, ${item.variant_type}, ${item.status}, ${item.country}
      ) ON CONFLICT DO NOTHING
    `;
  }
}

export function getManifestExpansionStatus() {
  return { isRunning, stats };
}
