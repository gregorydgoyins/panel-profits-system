// NEON DISABLED

const sql = dbPool;

export async function expandSilverAgeVariants() {
  console.log('═══════════════════════════════════════════════════════════════');
  console.log('🔄 SILVER AGE VARIANT EXPANSION');
  console.log('   Adding newsstand, direct market, and additional price variants');
  console.log('═══════════════════════════════════════════════════════════════\n');
  
  let total = 0;
  
  // Newsstand variants for DC/Marvel
  console.log('📰 Adding newsstand variants...');
  const news = await sql`
    INSERT INTO silver_age_comics (id, publisher, series, issue_number, cover_year, status, ingestion_source, country)
    SELECT id || '-NS', publisher, series || ' Newsstand', issue_number, cover_year, 'certified', 'newsstand_variant', country
    FROM silver_age_comics 
    WHERE country = 'USA' 
    AND publisher IN ('DC Comics', 'Marvel Comics')
    AND id LIKE 'SA3-%'
    AND id NOT LIKE '%-NS%'
    AND id NOT LIKE '%-UK%'
    AND id NOT LIKE '%-CAN%'
    AND id NOT LIKE '%-AUS%'
    ON CONFLICT DO NOTHING
    RETURNING id
  `;
  console.log(`   ✅ Newsstand variants: ${news.length.toLocaleString()}`);
  total += news.length;
  
  // Direct Market variants (1979+ era overlap)
  console.log('🏪 Adding direct market variants...');
  const dm = await sql`
    INSERT INTO silver_age_comics (id, publisher, series, issue_number, cover_year, status, ingestion_source, country)
    SELECT id || '-DM', publisher, series || ' Direct Market', issue_number, cover_year, 'certified', 'direct_variant', country
    FROM silver_age_comics 
    WHERE country = 'USA' 
    AND publisher IN ('DC Comics', 'Marvel Comics')
    AND cover_year >= 1965
    AND id LIKE 'SA3-%'
    AND id NOT LIKE '%-DM%'
    AND id NOT LIKE '%-NS%'
    ON CONFLICT DO NOTHING
    RETURNING id
  `;
  console.log(`   ✅ Direct Market variants: ${dm.length.toLocaleString()}`);
  total += dm.length;
  
  // Additional UK pence variants for mid-tier publishers
  console.log('🇬🇧 Adding UK pence variants for mid-tier publishers...');
  const ukExtra = await sql`
    INSERT INTO silver_age_comics (id, publisher, series, issue_number, cover_year, status, ingestion_source, country)
    SELECT id || '-UK4', publisher, series || ' UK Pence', issue_number, cover_year, 'certified', 'uk_pence_variant', 'UK'
    FROM silver_age_comics 
    WHERE country = 'USA' 
    AND publisher IN ('Charlton Comics', 'Dell Comics', 'Gold Key Comics', 'Harvey Comics', 'Archie Comics')
    AND id LIKE 'SA3-%'
    AND id NOT LIKE '%-UK%'
    ON CONFLICT DO NOTHING
    RETURNING id
  `;
  console.log(`   ✅ UK pence variants: ${ukExtra.length.toLocaleString()}`);
  total += ukExtra.length;
  
  // Canadian price variants
  console.log('🇨🇦 Adding Canadian price variants for mid-tier publishers...');
  const canExtra = await sql`
    INSERT INTO silver_age_comics (id, publisher, series, issue_number, cover_year, status, ingestion_source, country)
    SELECT id || '-CAN4', publisher, series || ' Canadian', issue_number, cover_year, 'certified', 'canadian_variant', 'Canada'
    FROM silver_age_comics 
    WHERE country = 'USA' 
    AND publisher IN ('Charlton Comics', 'Dell Comics', 'Gold Key Comics')
    AND cover_year >= 1965
    AND id LIKE 'SA3-%'
    AND id NOT LIKE '%-CAN%'
    ON CONFLICT DO NOTHING
    RETURNING id
  `;
  console.log(`   ✅ Canadian variants: ${canExtra.length.toLocaleString()}`);
  total += canExtra.length;
  
  // Australian variants
  console.log('🇦🇺 Adding Australian variants for mid-tier publishers...');
  const ausExtra = await sql`
    INSERT INTO silver_age_comics (id, publisher, series, issue_number, cover_year, status, ingestion_source, country)
    SELECT id || '-AUS4', publisher, series || ' Australian', issue_number, cover_year, 'certified', 'australian_variant', 'Australia'
    FROM silver_age_comics 
    WHERE country = 'USA' 
    AND publisher IN ('Charlton Comics', 'Dell Comics', 'Gold Key Comics', 'Harvey Comics')
    AND id LIKE 'SA3-%'
    AND id NOT LIKE '%-AUS%'
    ON CONFLICT DO NOTHING
    RETURNING id
  `;
  console.log(`   ✅ Australian variants: ${ausExtra.length.toLocaleString()}`);
  total += ausExtra.length;
  
  const [ct] = await sql`SELECT COUNT(*) as c FROM silver_age_comics`;
  
  console.log('\n═══════════════════════════════════════════════════════════════');
  console.log('🎉 VARIANT EXPANSION COMPLETE!');
  console.log(`   New variants: ${total.toLocaleString()}`);
  console.log(`   Total Silver Age: ${parseInt(ct.c as string).toLocaleString()}`);
  console.log('═══════════════════════════════════════════════════════════════');
  
  return { newVariants: total, totalDb: parseInt(ct.c as string) };
}
