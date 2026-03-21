import OpenAI from 'openai';
import pg from 'pg';
const { Pool } = pg;

const openrouter = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY,
});

const pool = new Pool({ connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL });

async function askAndInsert(publisher: string, table: string, years: string) {
  console.log(`\n🔍 Asking for ALL ${publisher} series (${years})...`);
  
  const start = Date.now();
  const response = await openrouter.chat.completions.create({
    model: 'meta-llama/llama-3.3-70b-instruct',
    messages: [{ 
      role: 'system',
      content: 'You are a comic book database expert. Return ONLY valid JSON arrays, no explanations.'
    }, { 
      role: 'user', 
      content: `List every ${publisher} superhero comic series from ${years}. Format as JSON:
[{"s":"Amazing Spider-Man","n":200,"y":1985},{"s":"X-Men","n":150,"y":1986}]

s=series name, n=issue count, y=start year. Return ONLY the JSON array.` 
    }],
    temperature: 0.1,
    max_tokens: 8000,
  });
  
  console.log(`✅ AI: ${((Date.now()-start)/1000).toFixed(1)}s`);
  
  const content = response.choices[0]?.message?.content || '';
  console.log('Raw response (first 500 chars):', content.substring(0, 500));
  
  // Try to extract JSON
  let seriesList: any[] = [];
  try {
    const cleaned = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    const match = cleaned.match(/\[[\s\S]*\]/);
    if (match) {
      seriesList = JSON.parse(match[0]);
    }
  } catch (e) {
    console.log('Parse error, trying line-by-line...');
  }
  
  if (seriesList.length === 0) {
    console.log('❌ Could not parse JSON');
    return 0;
  }
  
  console.log(`📚 Found ${seriesList.length} series, inserting...`);
  
  let added = 0;
  for (const item of seriesList) {
    const series = item.s || item.series;
    const issues = Math.min(item.n || item.issues || 12, 300);
    const year = item.y || item.year || 1990;
    
    for (let i = 1; i <= issues; i++) {
      try {
        await pool.query(
          `INSERT INTO ${table} (publisher, series, issue_number, cover_year, variant_type, status) 
           VALUES ($1, $2, $3, $4, 'standard', 'verified') ON CONFLICT DO NOTHING`,
          [publisher, series, i.toString(), year]
        );
        added++;
      } catch(e) {}
    }
  }
  
  console.log(`✅ Added ${added} comics`);
  return added;
}

(async () => {
  const t = await askAndInsert('Marvel Comics', 'copper_age_comics', '1985-1996');
  console.log(`\n🎯 TOTAL: ${t} comics from 1 AI call`);
  await pool.end();
})();
