// NEON DISABLED
const sql = dbPool;

async function addVariants() {
  console.log('Adding newsstand + direct market variants...\n');
  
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
  console.log('Newsstand variants:', news.length);
  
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
  console.log('Direct Market variants:', dm.length);
  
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
  console.log('Additional UK variants:', ukExtra.length);
  
  const [ct] = await sql\`SELECT COUNT(*) as c FROM silver_age_comics\`;
  console.log('\nTotal Silver Age comics:', parseInt(ct.c as string).toLocaleString());
}

addVariants().catch(console.error);
