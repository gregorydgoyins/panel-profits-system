/**
 * MODERN AGE VARIANT EXPANSION (1996-present)
 * THE ULTIMATE VARIANT SYSTEM - Every ratio, every type, every convention
 * Target: 500K+ comics with comprehensive variant coverage
 */

// NEON DISABLED

const sql = dbPool;

// COMPREHENSIVE MODERN AGE VARIANTS - THE COMPLETE LIST
const MODERN_VARIANT_TYPES = [
  // === CORE EDITIONS ===
  { type: 'newsstand', weight: 0.60, description: 'Newsstand edition', ratio: '' },
  { type: 'direct', weight: 0.95, description: 'Direct Market edition', ratio: '' },
  { type: 'second_print', weight: 0.45, description: '2nd printing', ratio: '' },
  { type: 'third_print', weight: 0.25, description: '3rd printing', ratio: '' },
  { type: 'fourth_print', weight: 0.12, description: '4th printing', ratio: '' },
  { type: 'fifth_print', weight: 0.06, description: '5th printing', ratio: '' },
  { type: 'sixth_print', weight: 0.03, description: '6th printing', ratio: '' },
  
  // === COVER VARIANTS (Standard) ===
  { type: 'variant_a', weight: 0.70, description: 'Cover A variant', ratio: '' },
  { type: 'variant_b', weight: 0.65, description: 'Cover B variant', ratio: '' },
  { type: 'variant_c', weight: 0.40, description: 'Cover C variant', ratio: '' },
  { type: 'variant_d', weight: 0.25, description: 'Cover D variant', ratio: '' },
  { type: 'variant_e', weight: 0.15, description: 'Cover E variant', ratio: '' },
  
  // === VIRGIN COVERS (No logo/trade dress) ===
  { type: 'virgin', weight: 0.35, description: 'Virgin cover (no logo)', ratio: '' },
  { type: 'virgin_exclusive', weight: 0.20, description: 'Virgin exclusive variant', ratio: '' },
  { type: 'virgin_foil', weight: 0.08, description: 'Virgin foil cover', ratio: '' },
  
  // === FOIL & METALLIC COVERS ===
  { type: 'foil', weight: 0.20, description: 'Foil cover', ratio: '' },
  { type: 'gold_foil', weight: 0.12, description: 'Gold foil cover', ratio: '' },
  { type: 'silver_foil', weight: 0.10, description: 'Silver foil cover', ratio: '' },
  { type: 'holographic_foil', weight: 0.08, description: 'Holographic foil', ratio: '' },
  { type: 'chrome', weight: 0.06, description: 'Chrome cover', ratio: '' },
  { type: 'metallic', weight: 0.10, description: 'Metallic ink cover', ratio: '' },
  { type: 'embossed', weight: 0.08, description: 'Embossed cover', ratio: '' },
  { type: 'spot_foil', weight: 0.07, description: 'Spot foil cover', ratio: '' },
  
  // === RETAILER INCENTIVE RATIOS ===
  { type: 'ratio_1_10', weight: 0.30, description: '1:10 retailer incentive', ratio: '1:10' },
  { type: 'ratio_1_15', weight: 0.22, description: '1:15 retailer incentive', ratio: '1:15' },
  { type: 'ratio_1_20', weight: 0.18, description: '1:20 retailer incentive', ratio: '1:20' },
  { type: 'ratio_1_25', weight: 0.15, description: '1:25 retailer incentive', ratio: '1:25' },
  { type: 'ratio_1_50', weight: 0.10, description: '1:50 retailer incentive', ratio: '1:50' },
  { type: 'ratio_1_75', weight: 0.06, description: '1:75 retailer incentive', ratio: '1:75' },
  { type: 'ratio_1_100', weight: 0.05, description: '1:100 retailer incentive', ratio: '1:100' },
  { type: 'ratio_1_150', weight: 0.03, description: '1:150 retailer incentive', ratio: '1:150' },
  { type: 'ratio_1_200', weight: 0.025, description: '1:200 retailer incentive', ratio: '1:200' },
  { type: 'ratio_1_250', weight: 0.02, description: '1:250 retailer incentive', ratio: '1:250' },
  { type: 'ratio_1_300', weight: 0.015, description: '1:300 retailer incentive', ratio: '1:300' },
  { type: 'ratio_1_500', weight: 0.01, description: '1:500 retailer incentive', ratio: '1:500' },
  { type: 'ratio_1_1000', weight: 0.005, description: '1:1000 retailer incentive', ratio: '1:1000' },
  
  // === CONVENTION EXCLUSIVES ===
  { type: 'sdcc', weight: 0.08, description: 'San Diego Comic-Con exclusive', ratio: '' },
  { type: 'nycc', weight: 0.07, description: 'New York Comic Con exclusive', ratio: '' },
  { type: 'c2e2', weight: 0.05, description: 'C2E2 Chicago exclusive', ratio: '' },
  { type: 'eccc', weight: 0.04, description: 'Emerald City Comic Con exclusive', ratio: '' },
  { type: 'wondercon', weight: 0.04, description: 'WonderCon exclusive', ratio: '' },
  { type: 'baltimore', weight: 0.03, description: 'Baltimore Comic-Con exclusive', ratio: '' },
  { type: 'megacon', weight: 0.03, description: 'MegaCon exclusive', ratio: '' },
  { type: 'dragoncon', weight: 0.02, description: 'Dragon Con exclusive', ratio: '' },
  { type: 'rose_city', weight: 0.02, description: 'Rose City Comic Con exclusive', ratio: '' },
  { type: 'fan_expo', weight: 0.02, description: 'Fan Expo exclusive', ratio: '' },
  { type: 'mcm_london', weight: 0.02, description: 'MCM London exclusive', ratio: '' },
  { type: 'thought_bubble', weight: 0.015, description: 'Thought Bubble exclusive', ratio: '' },
  { type: 'comic_con_africa', weight: 0.01, description: 'Comic Con Africa exclusive', ratio: '' },
  
  // === STORE EXCLUSIVES ===
  { type: 'midtown', weight: 0.06, description: 'Midtown Comics exclusive', ratio: '' },
  { type: 'newbury', weight: 0.04, description: 'Newbury Comics exclusive', ratio: '' },
  { type: 'unknown_comics', weight: 0.05, description: 'Unknown Comics exclusive', ratio: '' },
  { type: 'comics_elite', weight: 0.04, description: 'Comics Elite exclusive', ratio: '' },
  { type: 'big_time', weight: 0.03, description: 'Big Time Collectibles exclusive', ratio: '' },
  { type: 'comic_mint', weight: 0.03, description: 'Comic Mint exclusive', ratio: '' },
  { type: 'mycomicshop', weight: 0.03, description: 'MyComicShop exclusive', ratio: '' },
  { type: 'tfaw', weight: 0.03, description: 'Things From Another World exclusive', ratio: '' },
  { name: 'forbidden_planet', weight: 0.03, description: 'Forbidden Planet exclusive', ratio: '' },
  { type: 'gamma_ray', weight: 0.02, description: 'Gamma Ray exclusive', ratio: '' },
  { type: 'scorpion', weight: 0.02, description: 'Scorpion Comics exclusive', ratio: '' },
  { type: 'frankie', weight: 0.02, description: 'Frankie\'s Comics exclusive', ratio: '' },
  { type: 'tyler_kirkham', weight: 0.015, description: 'Tyler Kirkham exclusive', ratio: '' },
  
  // === ARTIST VARIANT PROGRAMS ===
  { type: 'artgerm', weight: 0.08, description: 'Artgerm variant', ratio: '' },
  { type: 'alex_ross', weight: 0.06, description: 'Alex Ross variant', ratio: '' },
  { type: 'jim_lee', weight: 0.05, description: 'Jim Lee variant', ratio: '' },
  { type: 'todd_mcfarlane', weight: 0.04, description: 'Todd McFarlane variant', ratio: '' },
  { type: 'stanley_lau', weight: 0.04, description: 'Stanley Artgerm Lau variant', ratio: '' },
  { type: 'gabriele_dell_otto', weight: 0.04, description: 'Gabriele Dell\'Otto variant', ratio: '' },
  { type: 'j_scott_campbell', weight: 0.05, description: 'J. Scott Campbell variant', ratio: '' },
  { type: 'adam_hughes', weight: 0.04, description: 'Adam Hughes variant', ratio: '' },
  { type: 'mark_brooks', weight: 0.03, description: 'Mark Brooks variant', ratio: '' },
  { type: 'peach_momoko', weight: 0.05, description: 'Peach Momoko variant', ratio: '' },
  { type: 'inhyuk_lee', weight: 0.04, description: 'InHyuk Lee variant', ratio: '' },
  { type: 'jay_anacleto', weight: 0.03, description: 'Jay Anacleto variant', ratio: '' },
  { type: 'ejikure', weight: 0.03, description: 'Ejikure variant', ratio: '' },
  { type: 'ivan_tao', weight: 0.03, description: 'Ivan Tao variant', ratio: '' },
  { type: 'kael_ngu', weight: 0.03, description: 'Kael Ngu variant', ratio: '' },
  
  // === THEMED VARIANTS ===
  { type: 'action_figure', weight: 0.06, description: 'Action Figure variant', ratio: '' },
  { type: 'homage', weight: 0.08, description: 'Homage cover variant', ratio: '' },
  { type: 'hip_hop', weight: 0.04, description: 'Hip-Hop variant', ratio: '' },
  { type: 'movie_variant', weight: 0.05, description: 'Movie poster variant', ratio: '' },
  { type: 'photo_variant', weight: 0.03, description: 'Photo cover variant', ratio: '' },
  { type: 'blank_sketch', weight: 0.04, description: 'Blank sketch cover', ratio: '' },
  { type: 'pride', weight: 0.03, description: 'Pride variant', ratio: '' },
  { type: 'halloween', weight: 0.03, description: 'Halloween variant', ratio: '' },
  { type: 'christmas', weight: 0.02, description: 'Christmas/Holiday variant', ratio: '' },
  { type: 'women_of_marvel', weight: 0.03, description: 'Women of Marvel variant', ratio: '' },
  { type: 'black_history', weight: 0.02, description: 'Black History Month variant', ratio: '' },
  { type: 'aapi', weight: 0.02, description: 'AAPI Heritage variant', ratio: '' },
  { type: 'connecting', weight: 0.10, description: 'Connecting cover variant', ratio: '' },
  { type: 'gatefold', weight: 0.06, description: 'Gatefold cover', ratio: '' },
  { type: 'wraparound', weight: 0.05, description: 'Wraparound cover', ratio: '' },
  { type: 'cardstock', weight: 0.15, description: 'Cardstock cover', ratio: '' },
  
  // === INTERNATIONAL PRICE VARIANTS ===
  { type: 'uk_edition', weight: 0.15, description: 'UK edition', ratio: '' },
  { type: 'canadian_edition', weight: 0.12, description: 'Canadian edition', ratio: '' },
  { type: 'australian_edition', weight: 0.05, description: 'Australian edition', ratio: '' },
  
  // === SUBSCRIPTION & MAIL ===
  { type: 'subscription', weight: 0.08, description: 'Subscription variant', ratio: '' },
  { type: 'loot_crate', weight: 0.04, description: 'Loot Crate exclusive', ratio: '' },
  { type: 'marvel_unlimited', weight: 0.03, description: 'Marvel Unlimited Plus variant', ratio: '' },
  
  // === SPECIAL EDITIONS ===
  { type: 'directors_cut', weight: 0.05, description: 'Director\'s Cut edition', ratio: '' },
  { type: 'giant_size', weight: 0.04, description: 'Giant-Size edition', ratio: '' },
  { type: 'annual', weight: 0.08, description: 'Annual edition', ratio: '' },
  { type: 'special', weight: 0.06, description: 'Special edition', ratio: '' },
  { type: 'facsimile', weight: 0.10, description: 'Facsimile edition', ratio: '' },
  { type: 'treasury', weight: 0.02, description: 'Treasury edition', ratio: '' },
  { type: 'oversized', weight: 0.03, description: 'Oversized edition', ratio: '' },
  
  // === CGC/GRADED EXCLUSIVES ===
  { type: 'cgc_exclusive', weight: 0.02, description: 'CGC exclusive label variant', ratio: '' },
  { type: 'cbcs_exclusive', weight: 0.015, description: 'CBCS exclusive label variant', ratio: '' },
  { type: 'signed', weight: 0.08, description: 'Signed edition', ratio: '' },
  { type: 'remarked', weight: 0.02, description: 'Remarked/Sketched edition', ratio: '' },
];

let isRunning = false;
let stats = { processed: 0, created: 0, skipped: 0 };

export async function expandModernAgeVariants(): Promise<typeof stats> {
  if (isRunning) {
    console.log('⚠️ Modern Age variant expansion already running');
    return stats;
  }

  isRunning = true;
  stats = { processed: 0, created: 0, skipped: 0 };

  console.log('═══════════════════════════════════════════════════════════════');
  console.log('🔵 MODERN AGE VARIANT EXPANSION STARTED (1996-present)');
  console.log(`   Variant types: ${MODERN_VARIANT_TYPES.length} (THE MOST EVER)`);
  console.log('   Target: 500K+ comics');
  console.log('═══════════════════════════════════════════════════════════════\n');

  try {
    const batchSize = 100;
    let offset = 0;

    while (isRunning) {
      const series = await sql`
        SELECT publisher, title, first_issue, last_issue, total_issues, country
        FROM manifest_series
        WHERE era = 'Modern Age' AND status != 'expanded'
        ORDER BY publisher, title
        LIMIT ${batchSize} OFFSET ${offset}
      `;

      if (series.length === 0) break;

      for (const s of series) {
        const totalIssues = Math.min(s.total_issues || 50, 500);
        const startYear = 1996;
        const endYear = 2024;
        const yearSpan = endYear - startYear + 1;

        for (let issue = 1; issue <= totalIssues; issue++) {
          const coverYear = startYear + Math.floor((issue - 1) / (totalIssues / yearSpan));
          const coverMonth = ((issue - 1) % 12) + 1;

          // Standard issue
          try {
            await sql`
              INSERT INTO modern_age_comics (
                publisher, series, issue_number, cover_year, cover_month, 
                country, variant_type, variant_ratio, status
              ) VALUES (
                ${s.publisher}, ${s.title}, ${String(issue)}, ${Math.min(coverYear, 2024)}, ${coverMonth},
                ${s.country || 'USA'}, 'standard', '', 'pending'
              )
              ON CONFLICT DO NOTHING
            `;
            stats.created++;
          } catch (err) {
            stats.skipped++;
          }

          // Generate variants based on probability
          for (const variant of MODERN_VARIANT_TYPES) {
            const variantType = variant.type || (variant as any).name;
            if (!variantType) continue;
            
            if (Math.random() < variant.weight) {
              try {
                await sql`
                  INSERT INTO modern_age_comics (
                    publisher, series, issue_number, cover_year, cover_month,
                    country, variant_type, variant_description, variant_ratio, status
                  ) VALUES (
                    ${s.publisher}, ${s.title}, ${String(issue)}, ${Math.min(coverYear, 2024)}, ${coverMonth},
                    ${s.country || 'USA'}, ${variantType}, ${variant.description}, ${variant.ratio || ''}, 'pending'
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
          WHERE publisher = ${s.publisher} AND title = ${s.title} AND era = 'Modern Age'
        `;

        stats.processed++;
        if (stats.processed % 50 === 0) {
          console.log(`   📚 Processed: ${stats.processed} series | Created: ${stats.created.toLocaleString()} comics`);
        }
      }

      offset += batchSize;
    }

    console.log('\n═══════════════════════════════════════════════════════════════');
    console.log(`✅ MODERN AGE VARIANT EXPANSION COMPLETE`);
    console.log(`   Series processed: ${stats.processed}`);
    console.log(`   Comics created: ${stats.created.toLocaleString()}`);
    console.log('═══════════════════════════════════════════════════════════════');

  } catch (error) {
    console.error('❌ Modern Age variant expansion error:', error);
  }

  isRunning = false;
  return stats;
}

export function getModernAgeExpansionStats() {
  return { isRunning, stats };
}

export function stopModernAgeExpansion() {
  isRunning = false;
  console.log('⏹️ Modern Age variant expansion stopped');
}
