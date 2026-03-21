/**
 * Series Discovery - Uses OpenRouter AI to find ALL Golden Age series
 */

// NEON DISABLED
import OpenAI from 'openai';

const sql = dbPool;

const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1",
  apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || process.env.OPENROUTER_KEY,
});

export async function discoverSeries(options?: { limit?: number }): Promise<number> {
  console.log('📖 AI Series Discovery: Starting...');
  
  // Get publishers that need series discovery
  const publishers = await sql`
    SELECT id, name FROM manifest_publishers 
    WHERE era = 'Golden Age' 
    AND series_count = 0
    LIMIT ${options?.limit || 20}
  `;
  
  if (publishers.length === 0) {
    console.log('   No publishers need series discovery');
    return 0;
  }
  
  if (!openai.apiKey) {
    console.log('   ⚠️ No OpenRouter API key - skipping AI discovery');
    return 0;
  }
  
  let totalDiscovered = 0;
  
  for (const pub of publishers) {
    try {
      const prompt = `List ALL comic book series published by "${pub.name}" during the Golden Age of Comics (1938-1956).

Include:
- Superhero titles
- Mystery/crime titles
- Horror titles
- Romance titles
- Humor titles
- Any other genres

For each series, provide:
1. Title
2. First issue number and year
3. Last issue number and year  
4. Total issue count
5. Genre

Return as JSON array:
[{"title": "Series Name", "first_issue": 1, "first_year": 1940, "last_issue": 50, "last_year": 1956, "total": 50, "genre": "superhero"}]

Be comprehensive - include all series, even short-lived ones.`;

      const response = await openai.chat.completions.create({
        model: 'meta-llama/llama-3.3-70b-instruct',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 4096,
        temperature: 0.3,
      });
      
      const content = response.choices[0]?.message?.content || '';
      const jsonMatch = content.match(/\[[\s\S]*\]/);
      
      if (jsonMatch) {
        const series = JSON.parse(jsonMatch[0]);
        let discovered = 0;
        
        for (const s of series) {
          try {
            await sql`
              INSERT INTO manifest_series (
                era, publisher, title, first_issue, last_issue, 
                total_issues, years, genre, status
              )
              VALUES (
                'Golden Age',
                ${pub.name},
                ${s.title},
                ${s.first_issue || 1},
                ${s.last_issue || null},
                ${s.total || 0},
                ${s.first_year && s.last_year ? `${s.first_year}-${s.last_year}` : null},
                ${s.genre || null},
                'discovered'
              )
              ON CONFLICT DO NOTHING
            `;
            discovered++;
          } catch (err) {
            // Skip errors
          }
        }
        
        // Update publisher's series count
        await sql`
          UPDATE manifest_publishers 
          SET series_count = (
            SELECT COUNT(*) FROM manifest_series WHERE publisher = ${pub.name}
          )
          WHERE id = ${pub.id}
        `;
        
        console.log(`   ✅ ${pub.name}: ${discovered} series discovered`);
        totalDiscovered += discovered;
      }
      
      // Rate limiting
      await new Promise(r => setTimeout(r, 1000));
      
    } catch (err) {
      console.error(`   ❌ Error discovering series for ${pub.name}:`, err);
    }
  }
  
  return totalDiscovered;
}

export async function getGoldenAgeSeriesCount(): Promise<number> {
  const [result] = await sql`
    SELECT COUNT(*) as count FROM manifest_series WHERE era = 'Golden Age'
  `;
  return parseInt(result.count) || 0;
}
