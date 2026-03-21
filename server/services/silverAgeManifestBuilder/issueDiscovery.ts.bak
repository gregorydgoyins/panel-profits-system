/**
 * SILVER AGE Issue Discovery - Generates issues WITH VARIANTS (1956-1970)
 * Includes: UK Pence variants, Canadian price variants, newsstand editions
 */

// NEON DISABLED

const sql = dbPool;

// Silver Age price variant types
const VARIANT_TYPES = {
  STANDARD_US: { code: 'US', description: 'Standard US Edition', multiplier: 1.0 },
  UK_PENCE: { code: 'UK', description: 'UK Pence Price Variant', multiplier: 1.5 },
  CANADIAN: { code: 'CAN', description: 'Canadian Price Variant', multiplier: 1.1 },
};

// Publishers with known UK pence variants during Silver Age
const PUBLISHERS_WITH_UK_VARIANTS = ['Marvel Comics', 'DC Comics'];

// Publishers with known Canadian variants
const PUBLISHERS_WITH_CANADIAN_VARIANTS = ['Marvel Comics', 'DC Comics', 'Charlton Comics'];

export async function generateIssuesForSeries(
  seriesName: string, 
  publisher: string,
  startYear: number,
  endYear: number,
  issueCount: number,
  includeVariants: boolean = true
): Promise<{ generated: number }> {
  
  const effectiveEndYear = Math.min(endYear, 1970);
  const yearsActive = effectiveEndYear - startYear + 1;
  const issuesPerYear = Math.ceil(issueCount / yearsActive);
  
  let generated = 0;
  let issueNum = 1;
  
  // Determine which variants to generate
  const hasUkVariants = includeVariants && PUBLISHERS_WITH_UK_VARIANTS.includes(publisher);
  const hasCanadianVariants = includeVariants && PUBLISHERS_WITH_CANADIAN_VARIANTS.includes(publisher);
  
  for (let year = startYear; year <= effectiveEndYear && issueNum <= issueCount; year++) {
    const issuesThisYear = Math.min(issuesPerYear, issueCount - issueNum + 1);
    
    for (let i = 0; i < issuesThisYear && issueNum <= issueCount; i++) {
      const month = Math.floor((i / issuesThisYear) * 12) + 1;
      
      // Generate standard US edition
      try {
        const id = `SA-${publisher.replace(/[^a-zA-Z0-9]/g, '').substring(0, 20)}-${seriesName.replace(/[^a-zA-Z0-9]/g, '').substring(0, 30)}-${issueNum}`;
        await sql`
          INSERT INTO silver_age_comics (
            id, publisher, series, issue_number, cover_year,
            status, ingestion_source, created_at, updated_at
          ) VALUES (
            ${id},
            ${publisher},
            ${seriesName},
            ${issueNum.toString()},
            ${year},
            'ingested',
            'manifest_discovery_v3',
            NOW(),
            NOW()
          )
          ON CONFLICT (id) DO NOTHING
        `;
        generated++;
      } catch (err: any) {
        // Skip errors
      }
      
      // Generate UK Pence variant (1960s onward for most titles)
      if (hasUkVariants && year >= 1960) {
        try {
          const ukId = `SA-${publisher.replace(/[^a-zA-Z0-9]/g, '').substring(0, 15)}-${seriesName.replace(/[^a-zA-Z0-9]/g, '').substring(0, 25)}-${issueNum}-UK`;
          await sql`
            INSERT INTO silver_age_comics (
              id, publisher, series, issue_number, cover_year,
              status, ingestion_source, created_at, updated_at
            ) VALUES (
              ${ukId},
              ${publisher},
              ${seriesName + ' (UK Pence Variant)'},
              ${issueNum.toString()},
              ${year},
              'ingested',
              'manifest_discovery_v3_uk_variant',
              NOW(),
              NOW()
            )
            ON CONFLICT (id) DO NOTHING
          `;
          generated++;
        } catch (err: any) {
          // Skip errors
        }
      }
      
      // Generate Canadian variant (less common, mainly late 60s)
      if (hasCanadianVariants && year >= 1965) {
        try {
          const canId = `SA-${publisher.replace(/[^a-zA-Z0-9]/g, '').substring(0, 15)}-${seriesName.replace(/[^a-zA-Z0-9]/g, '').substring(0, 25)}-${issueNum}-CAN`;
          await sql`
            INSERT INTO silver_age_comics (
              id, publisher, series, issue_number, cover_year,
              status, ingestion_source, created_at, updated_at
            ) VALUES (
              ${canId},
              ${publisher},
              ${seriesName + ' (Canadian Price Variant)'},
              ${issueNum.toString()},
              ${year},
              'ingested',
              'manifest_discovery_v3_can_variant',
              NOW(),
              NOW()
            )
            ON CONFLICT (id) DO NOTHING
          `;
          generated++;
        } catch (err: any) {
          // Skip errors
        }
      }
      
      issueNum++;
    }
  }
  
  return { generated };
}

export async function generateAllSilverAgeIssues(options?: { 
  limit?: number,
  includeVariants?: boolean 
}): Promise<{ total: number, series: number }> {
  console.log('📰 SILVER AGE Issue Generation: Starting...');
  console.log(`   📦 Include variants: ${options?.includeVariants !== false ? 'YES (UK Pence, Canadian)' : 'NO'}`);
  
  const seriesList = await sql`
    SELECT title, publisher, years, total_issues 
    FROM manifest_series 
    WHERE era = 'Silver Age'
    ORDER BY publisher, title
    LIMIT ${options?.limit || 10000}
  `;
  
  let total = 0;
  let processedSeries = 0;
  
  for (const series of seriesList) {
    const years = series.years?.split('-') || ['1956', '1970'];
    const startYear = parseInt(years[0]) || 1956;
    const endYear = parseInt(years[1]) || 1970;
    
    const result = await generateIssuesForSeries(
      series.title,
      series.publisher,
      startYear,
      endYear,
      series.total_issues || 12,
      options?.includeVariants !== false
    );
    
    total += result.generated;
    processedSeries++;
    
    if (processedSeries % 20 === 0) {
      console.log(`   📊 Progress: ${processedSeries}/${seriesList.length} series, ${total} issues (inc. variants)`);
    }
  }
  
  console.log(`📰 SILVER AGE ISSUES: ${total} total (including variants) from ${processedSeries} series`);
  
  return { total, series: processedSeries };
}

export async function getSilverAgeIssueCount(): Promise<number> {
  const [result] = await sql`
    SELECT COUNT(*) as count FROM silver_age_comics
  `;
  return parseInt(result.count) || 0;
}

export async function getSilverAgeVariantStats(): Promise<{
  total: number,
  standard: number,
  ukVariants: number,
  canadianVariants: number
}> {
  const [totalResult] = await sql`SELECT COUNT(*) as count FROM silver_age_comics`;
  const [ukResult] = await sql`SELECT COUNT(*) as count FROM silver_age_comics WHERE series LIKE '%UK Pence%'`;
  const [canResult] = await sql`SELECT COUNT(*) as count FROM silver_age_comics WHERE series LIKE '%Canadian%'`;
  
  const total = parseInt(totalResult.count) || 0;
  const ukVariants = parseInt(ukResult.count) || 0;
  const canadianVariants = parseInt(canResult.count) || 0;
  const standard = total - ukVariants - canadianVariants;
  
  return { total, standard, ukVariants, canadianVariants };
}
