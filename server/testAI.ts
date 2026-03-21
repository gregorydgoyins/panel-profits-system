import OpenAI from 'openai';

const openrouter = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY,
});

async function test() {
  console.log('Testing AI call...');
  const start = Date.now();

  try {
    const response = await openrouter.chat.completions.create({
      model: 'meta-llama/llama-3.3-70b-instruct',
      messages: [
        { role: 'system', content: 'Return only valid JSON.' },
        { role: 'user', content: 'List 20 major Image Comics series from 1992-1996 with issue counts. JSON: [{"series":"Name","issues":50}]' }
      ],
      temperature: 0.1,
      max_tokens: 2000,
    });

    const elapsed = ((Date.now() - start) / 1000).toFixed(1);
    console.log(`Response in ${elapsed}s`);
    console.log(response.choices[0]?.message?.content);
  } catch (e: any) {
    console.log('Error:', e.message);
  }
}

test();
