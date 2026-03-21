// url_ai_fetch.mjs
import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.OPENROUTER_API_KEY,
  baseURL: "https://openrouter.ai/api/v1",
});

/**
 * Ask OpenRouter for a DIRECT image URL.
 * ALWAYS returns either a valid JPG/PNG/WEBP URL or null.
 */
export async function getCoverURL(comicTitle) {
  try {
    const prompt = `
Return ONE direct comic cover image URL for the following title:
"${comicTitle}"

RULES:
- ONLY return a raw URL.
- No text. No markdown. No explanations.
- URL MUST end in .jpg .jpeg .png or .webp
- If you cannot find anything, return: NONE
    `.trim();

    const response = await client.chat.completions.create({
      model: "google/gemini-1.5-flash",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 50,
      temperature: 0.0,
    });

    const text = response.choices?.[0]?.message?.content?.trim() || "";

    // Extract image file URLs
    const urlMatch =
      text.match(/https?:\/\/[^\s"']+\.(jpg|jpeg|png|webp)/i) || [];

    const result = urlMatch[0] || null;

    if (!result || result === "NONE") {
      return null;
    }

    return result;
  } catch (err) {
    console.error("AI URL fetch error:", err);
    return null;
  }
}
