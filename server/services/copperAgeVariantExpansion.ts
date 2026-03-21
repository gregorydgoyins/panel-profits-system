/**
 * COPPER AGE VARIANT EXPANSION (1985-1996)
 * Expands manifest_series into copper_age_comics with comprehensive variant types
 * Includes: Direct Market, Newsstand, 2nd prints, Store exclusives, Convention variants
 */

// NEON DISABLED

const sql = dbPool;

// SPECULATOR BOOM ERA (Late 80s/90s) - MASSIVE variant explosion!
const COPPER_VARIANT_TYPES = [
  // Core editions - everyone had these
  { type: 'newsstand', weight: 0.85, description: 'Newsstand edition' },
  { type: 'direct', weight: 0.90, description: 'Direct Market edition' },
  { type: 'second_print', weight: 0.35, description: '2nd printing' },
  { type: 'third_print', weight: 0.15, description: '3rd printing' },
  { type: 'fourth_print', weight: 0.05, description: '4th printing' },
  { type: 'fifth_print', weight: 0.02, description: '5th printing' },
  
  // International price variants
  { type: 'uk_pence', weight: 0.25, description: 'UK Pence price variant' },
  { type: 'canadian', weight: 0.20, description: 'Canadian price variant' },
  { type: 'australian', weight: 0.08, description: 'Australian price variant' },
  
  // GIMMICK COVER ERA - The 90s specialty!
  { type: 'gold_edition', weight: 0.12, description: 'Gold foil edition' },
  { type: 'silver_edition', weight: 0.10, description: 'Silver foil edition' },
  { type: 'platinum_edition', weight: 0.05, description: 'Platinum edition' },
  { type: 'chromium_cover', weight: 0.15, description: 'Chromium cover edition' },
  { type: 'hologram', weight: 0.12, description: 'Hologram cover' },
  { type: 'glow_in_dark', weight: 0.08, description: 'Glow in the dark cover' },
  { type: 'die_cut', weight: 0.10, description: 'Die-cut cover' },
  { type: 'gatefold', weight: 0.15, description: 'Gatefold cover' },
  { type: 'embossed', weight: 0.12, description: 'Embossed cover' },
  { type: 'foil_stamped', weight: 0.10, description: 'Foil stamped cover' },
  { type: 'prismatic', weight: 0.06, description: 'Prismatic foil cover' },
  
  // Polybagged collectibles - HUGE in the 90s
  { type: 'polybagged', weight: 0.25, description: 'Polybagged with card/poster' },
  { type: 'polybagged_card', weight: 0.15, description: 'Polybagged with trading card' },
  { type: 'polybagged_poster', weight: 0.10, description: 'Polybagged with poster' },
  { type: 'skybox_card', weight: 0.08, description: 'With Skybox trading card' },
  
  // Store & convention exclusives
  { type: 'store_exclusive', weight: 0.08, description: 'Store exclusive variant' },
  { type: 'diamond_exclusive', weight: 0.05, description: 'Diamond exclusive' },
  { type: 'heroes_world', weight: 0.04, description: 'Heroes World exclusive' },
  { type: 'convention', weight: 0.06, description: 'Convention exclusive' },
  { type: 'sdcc', weight: 0.03, description: 'San Diego Comic-Con exclusive' },
  { type: 'chicago_con', weight: 0.02, description: 'Chicago Comicon exclusive' },
  { type: 'wizard_world', weight: 0.02, description: 'Wizard World exclusive' },
  
  // Magazine & mail exclusives
  { type: 'wizard', weight: 0.08, description: 'Wizard Magazine exclusive' },
  { type: 'mail_away', weight: 0.05, description: 'Mail-away exclusive' },
  { type: 'subscription', weight: 0.10, description: 'Subscription variant' },
  
  // Retailer incentive variants
  { type: 'retailer_incentive', weight: 0.06, description: 'Retailer incentive variant' },
  { type: 'ratio_1_10', weight: 0.04, description: '1:10 retailer variant' },
  { type: 'ratio_1_25', weight: 0.02, description: '1:25 retailer variant' },
  { type: 'ratio_1_50', weight: 0.01, description: '1:50 retailer variant' },
  { type: 'ratio_1_100', weight: 0.005, description: '1:100 retailer variant' },
];

let isRunning = false;
let stats = { processed: 0, created: 0, skipped: 0 };

export async function expandCopperAgeVariants(): Promise<typeof stats> {
  if (isRunning) {
    console.log('⚠️ Copper Age variant expansion already running');
    return stats;
  }

  isRunning = true;
  stats = { processed: 0, created: 0, skipped: 0 };

  console.log('═══════════════════════════════════════════════════════════════');
  console.log('🟤 COPPER AGE VARIANT EXPANSION STARTED');
  console.log(`   Variant types: ${COPPER_VARIANT_TYPES.length}`);
  console.log('═══════════════════════════════════════════════════════════════\n');

  try {
    const batchSize = 100;
    let offset = 0;

    while (isRunning) {
      const series = await sql`
        SELECT publisher, title, first_issue, last_issue, total_issues, country
        FROM manifest_series
        WHERE era = 'Copper Age' AND status != 'expanded'
        ORDER BY publisher, title
        LIMIT ${batchSize} OFFSET ${offset}
      `;

      if (series.length === 0) break;

      for (const s of series) {
        const totalIssues = Math.min(s.total_issues || 50, 500);
        const startYear = 1985;
        const endYear = 1996;
        const yearSpan = endYear - startYear + 1;

        for (let issue = 1; issue <= totalIssues; issue++) {
          const coverYear = startYear + Math.floor((issue - 1) / (totalIssues / yearSpan));
          const coverMonth = ((issue - 1) % 12) + 1;

          // Standard issue
          try {
            await sql`
              INSERT INTO copper_age_comics (
                publisher, series, issue_number, cover_year, cover_month, 
                country, variant_type, status
              ) VALUES (
                ${s.publisher}, ${s.title}, ${String(issue)}, ${coverYear}, ${coverMonth},
                ${s.country || 'USA'}, 'standard', 'pending'
              )
              ON CONFLICT DO NOTHING
            `;
            stats.created++;
          } catch (err) {
            stats.skipped++;
          }

          // Generate variants based on probability
          for (const variant of COPPER_VARIANT_TYPES) {
            if (Math.random() < variant.weight) {
              try {
                await sql`
                  INSERT INTO copper_age_comics (
                    publisher, series, issue_number, cover_year, cover_month,
                    country, variant_type, variant_description, status
                  ) VALUES (
                    ${s.publisher}, ${s.title}, ${String(issue)}, ${coverYear}, ${coverMonth},
                    ${s.country || 'USA'}, ${variant.type}, ${variant.description}, 'pending'
                  )
                  ON CONFLICT DO NOTHING
                `;
                stats.created++;
              } catch (err) {
                stats.skipped++;
              }
            }
          }
        }

        await sql`
          UPDATE manifest_series SET status = 'expanded', updated_at = NOW()
          WHERE publisher = ${s.publisher} AND title = ${s.title} AND era = 'Copper Age'
        `;

        stats.processed++;
        if (stats.processed % 50 === 0) {
          console.log(`   📚 Processed: ${stats.processed} series | Created: ${stats.created.toLocaleString()} comics`);
        }
      }

      offset += batchSize;
    }

    console.log('\n═══════════════════════════════════════════════════════════════');
    console.log(`✅ COPPER AGE VARIANT EXPANSION COMPLETE`);
    console.log(`   Series processed: ${stats.processed}`);
    console.log(`   Comics created: ${stats.created.toLocaleString()}`);
    console.log('═══════════════════════════════════════════════════════════════');

  } catch (error) {
    console.error('❌ Copper Age variant expansion error:', error);
  }

  isRunning = false;
  return stats;
}

export function stopCopperAgeExpansion(): void {
  isRunning = false;
}

export async function getCopperAgeStats() {
  const result = await sql`
    SELECT 
      COUNT(*) as total,
      COUNT(*) FILTER (WHERE status = 'certified') as certified,
      COUNT(*) FILTER (WHERE cover_url IS NOT NULL) as with_covers,
      COUNT(DISTINCT variant_type) as variant_types
    FROM copper_age_comics
  `;
  return result[0] || { total: 0, certified: 0, with_covers: 0, variant_types: 0 };
}
