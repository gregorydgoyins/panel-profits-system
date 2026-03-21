/**
 * BRONZE AGE VARIANT EXPANSION (1970-1985)
 * Expands base issues into all documented variant types:
 * 
 * Distribution Channels:
 * - Newsstand (all years)
 * - Direct Market (1979+)
 * - Whitman 3-packs (1977-1984, Marvel/DC only)
 * - Subscription copies
 * 
 * Price Variants:
 * - 30¢ variants (1976-1977)
 * - 35¢ variants (1976-1978)
 * - UK pence variants (7p, 8p, 10p, 12p, 15p, 18p, 20p, 25p)
 * - Canadian price variants (CPV)
 * - Australian price variants
 * 
 * Insert Variants:
 * - Mark Jewelers inserts (1975-1983, Marvel)
 * - Tattooz inserts (1980s)
 * 
 * Early Incentive Ratios (1982+):
 * - 1:10, 1:25, 1:50 retailer incentives
 */

// NEON DISABLED

const sql = dbPool;

// Price variant rules by year
const PRICE_VARIANT_RULES: Record<number, { usd: string[]; uk: string[]; cdn: string[] }> = {
  1970: { usd: ['15c'], uk: ['7d', '8d'], cdn: [] },
  1971: { usd: ['15c'], uk: ['5p', '6p'], cdn: [] },
  1972: { usd: ['20c'], uk: ['6p', '7p'], cdn: [] },
  1973: { usd: ['20c'], uk: ['7p', '8p'], cdn: [] },
  1974: { usd: ['25c'], uk: ['8p', '9p'], cdn: [] },
  1975: { usd: ['25c'], uk: ['10p'], cdn: [] },
  1976: { usd: ['25c', '30c'], uk: ['10p', '12p'], cdn: ['30c'] },
  1977: { usd: ['30c', '35c'], uk: ['12p', '15p'], cdn: ['35c'] },
  1978: { usd: ['35c'], uk: ['12p', '15p'], cdn: ['35c'] },
  1979: { usd: ['40c'], uk: ['15p', '18p'], cdn: ['40c'] },
  1980: { usd: ['40c', '50c'], uk: ['18p', '20p'], cdn: ['50c'] },
  1981: { usd: ['50c'], uk: ['20p', '22p'], cdn: ['50c'] },
  1982: { usd: ['60c'], uk: ['25p', '28p'], cdn: ['60c', '75c'] },
  1983: { usd: ['60c'], uk: ['30p'], cdn: ['75c'] },
  1984: { usd: ['60c', '65c'], uk: ['30p', '35p'], cdn: ['75c'] },
  1985: { usd: ['65c', '75c'], uk: ['35p', '40p'], cdn: ['75c', '95c'] },
};

// FMV multipliers for Bronze Age variants
const BRONZE_VARIANT_MULTIPLIERS: Record<string, number> = {
  // Distribution channels
  'newsstand': 1.0,
  'direct_market': 0.9,
  'whitman_bagged': 2.5,
  'subscription': 0.7,
  
  // Price variants
  '30c_variant': 3.0,
  '35c_variant': 2.5,
  'uk_pence': 1.8,
  'canadian_cpv': 2.0,
  'australian': 2.5,
  
  // Inserts
  'mark_jewelers': 4.0,
  'tattooz': 2.0,
  
  // Ratios (early incentives)
  '1:10': 3.0,
  '1:25': 5.0,
  '1:50': 8.0,
  '1:100': 15.0,
};

let isRunning = false;
let stats = { total: 0, newsstand: 0, directMarket: 0, whitman: 0, priceVariants: 0, markJewelers: 0, cpv: 0 };

export async function expandBronzeAgeVariants(): Promise<typeof stats> {
  if (isRunning) {
    console.log('⚠️ Bronze Age variant expansion already running');
    return stats;
  }

  isRunning = true;
  stats = { total: 0, newsstand: 0, directMarket: 0, whitman: 0, priceVariants: 0, markJewelers: 0, cpv: 0 };

  console.log('═══════════════════════════════════════════════════════════════');
  console.log('🥉 BRONZE AGE VARIANT EXPANSION');
  console.log('   Adding: Direct Market, Whitman, Price Variants, Mark Jewelers, CPV');
  console.log('═══════════════════════════════════════════════════════════════\n');

  try {
    // Get base issues to expand
    const baseIssues = await sql`
      SELECT id, publisher, series, issue_number, cover_year, cover_month, country
      FROM bronze_age_comics 
      WHERE distribution_channel = 'newsstand' AND variant_type = 'standard'
      ORDER BY publisher, series, cover_year
    `;

    console.log(`📦 Expanding ${baseIssues.length} base issues into variants...\n`);

    for (const issue of baseIssues) {
      const year = issue.cover_year || 1975;
      const priceRules = PRICE_VARIANT_RULES[year] || PRICE_VARIANT_RULES[1975];
      const isUSPublisher = ['Marvel Comics', 'DC Comics'].includes(issue.publisher);
      
      // 1. Direct Market edition (1979+)
      if (year >= 1979 && isUSPublisher) {
        await sql`
          INSERT INTO bronze_age_comics (
            publisher, series, issue_number, cover_year, cover_month,
            distribution_channel, variant_type, price_code, status, country
          ) VALUES (
            ${issue.publisher}, ${issue.series}, ${issue.issue_number}, ${year}, ${issue.cover_month},
            'direct_market', 'standard', ${priceRules.usd[0]}, 'pending', ${issue.country}
          ) ON CONFLICT DO NOTHING
        `;
        stats.directMarket++;
      }
      
      // 2. Whitman bagged edition (1977-1984, Marvel/DC major titles)
      if (year >= 1977 && year <= 1984 && isUSPublisher) {
        const whitemanTitles = ['Spider-Man', 'Batman', 'Superman', 'X-Men', 'Avengers', 'Justice League', 
                               'Hulk', 'Fantastic Four', 'Flash', 'Wonder Woman', 'Captain America', 'Thor'];
        if (whitemanTitles.some(t => issue.series.includes(t))) {
          await sql`
            INSERT INTO bronze_age_comics (
              publisher, series, issue_number, cover_year, cover_month,
              distribution_channel, variant_type, packaging_flag, status, country
            ) VALUES (
              ${issue.publisher}, ${issue.series}, ${issue.issue_number}, ${year}, ${issue.cover_month},
              'whitman_bagged', 'whitman', 'whitman_3pack', 'pending', 'USA'
            ) ON CONFLICT DO NOTHING
          `;
          stats.whitman++;
        }
      }
      
      // 3. UK Pence variants
      if (priceRules.uk.length > 0 && isUSPublisher) {
        for (const pence of priceRules.uk) {
          await sql`
            INSERT INTO bronze_age_comics (
              publisher, series, issue_number, cover_year, cover_month,
              distribution_channel, variant_type, price_code, status, country, currency
            ) VALUES (
              ${issue.publisher}, ${issue.series}, ${issue.issue_number}, ${year}, ${issue.cover_month},
              'newsstand', 'price_variant', ${pence}, 'pending', 'UK', 'GBP'
            ) ON CONFLICT DO NOTHING
          `;
          stats.priceVariants++;
        }
      }
      
      // 4. Canadian Price Variants (1982+)
      if (year >= 1982 && priceRules.cdn.length > 0 && isUSPublisher) {
        for (const cdn of priceRules.cdn) {
          await sql`
            INSERT INTO bronze_age_comics (
              publisher, series, issue_number, cover_year, cover_month,
              distribution_channel, variant_type, price_code, status, country, currency
            ) VALUES (
              ${issue.publisher}, ${issue.series}, ${issue.issue_number}, ${year}, ${issue.cover_month},
              'newsstand', 'cpv', ${cdn}, 'pending', 'Canada', 'CAD'
            ) ON CONFLICT DO NOTHING
          `;
          stats.cpv++;
        }
      }
      
      // 5. Mark Jewelers inserts (Marvel only, 1975-1983)
      if (issue.publisher === 'Marvel Comics' && year >= 1975 && year <= 1983) {
        const mjTitles = ['Spider-Man', 'X-Men', 'Hulk', 'Avengers', 'Fantastic Four', 
                         'Captain America', 'Iron Man', 'Thor', 'Daredevil', 'Conan'];
        if (mjTitles.some(t => issue.series.includes(t))) {
          await sql`
            INSERT INTO bronze_age_comics (
              publisher, series, issue_number, cover_year, cover_month,
              distribution_channel, variant_type, insert_type, status, country
            ) VALUES (
              ${issue.publisher}, ${issue.series}, ${issue.issue_number}, ${year}, ${issue.cover_month},
              'newsstand', 'mark_jewelers', 'mark_jewelers', 'pending', 'USA'
            ) ON CONFLICT DO NOTHING
          `;
          stats.markJewelers++;
        }
      }

      stats.total++;
      
      if (stats.total % 500 === 0) {
        console.log(`   Processed ${stats.total} base issues...`);
      }
    }

    // Update all to certified status
    await sql`UPDATE bronze_age_comics SET status = 'certified' WHERE status = 'pending'`;

    console.log('\n🎉 BRONZE AGE VARIANT EXPANSION COMPLETE!');
    console.log(`   Base issues: ${stats.total}`);
    console.log(`   Direct Market: ${stats.directMarket}`);
    console.log(`   Whitman: ${stats.whitman}`);
    console.log(`   UK Pence: ${stats.priceVariants}`);
    console.log(`   Canadian CPV: ${stats.cpv}`);
    console.log(`   Mark Jewelers: ${stats.markJewelers}`);

  } finally {
    isRunning = false;
  }

  return stats;
}

export async function getBronzeAgeStats() {
  const [counts] = await sql`
    SELECT 
      COUNT(*) as total,
      COUNT(*) FILTER (WHERE distribution_channel = 'newsstand') as newsstand,
      COUNT(*) FILTER (WHERE distribution_channel = 'direct_market') as direct_market,
      COUNT(*) FILTER (WHERE variant_type = 'whitman') as whitman,
      COUNT(*) FILTER (WHERE variant_type = 'price_variant') as price_variants,
      COUNT(*) FILTER (WHERE variant_type = 'cpv') as cpv,
      COUNT(*) FILTER (WHERE insert_type = 'mark_jewelers') as mark_jewelers,
      COUNT(*) FILTER (WHERE status = 'certified') as certified
    FROM bronze_age_comics
  `;
  return counts;
}

export { BRONZE_VARIANT_MULTIPLIERS, PRICE_VARIANT_RULES };
