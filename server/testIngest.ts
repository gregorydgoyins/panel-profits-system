import OpenAI from 'openai';
import { Pool } from 'pg';

const openrouter = new OpenAI({
  baseURL: 'https://openrouter.ai/api/v1',
  apiKey: process.env.OPENROUTER_API_KEY,
});

const pool = new Pool({ connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL });

async function main() {
  console.log('Starting test ingest...');
  
  const publishers = ['Marvel Comics', 'DC Comics', 'Image Comics'];
  
  for (const publisher of publishers) {
    console.log(`\n📖 Processing ${publisher}...`);
    
    try {
      const response = await openrouter.chat.completions.create({
        model: 'openai/gpt-4o-mini',
        messages: [{
          role: 'system',
          content: 'Return JSON: {"comics":[{"series":"Name","issues":count,"year":startYear}]}'
        }, {
          role: 'user',
          content: `List 20 comic series by ${publisher} from 1985-1996. Return JSON only.`
        }],
        temperature: 0.1,
        max_tokens: 4000,
        response_format: { type: 'json_object' }
      });
      
      const content = response.choices[0]?.message?.content || '{}';
      const parsed = JSON.parse(content);
      const comics = parsed.comics || [];
      
      console.log(`Got ${comics.length} series`);
      
      // Simple insert
      let count = 0;
      for (const comic of comics.slice(0, 5)) {
        for (let i = 1; i <= 10; i++) {
          await pool.query(`
            INSERT INTO copper_age_comics (publisher, series, issue_number, cover_year, variant_type, status)
            VALUES ($1, $2, $3, $4, 'standard', 'verified')
            ON CONFLICT DO NOTHING
          `, [publisher, comic.series, String(i), comic.year || 1990]);
          count++;
        }
      }
      console.log(`Inserted ${count} test comics`);
      
    } catch (e: any) {
      console.error(`Error with ${publisher}:`, e.message);
    }
  }
  
  console.log('\n✅ Test complete');
  await pool.end();
}

main().catch(e => {
  console.error('Fatal error:', e);
  process.exit(1);
});
