import fs from "fs";
import path from "path";
import fetch from "node-fetch";
import OpenAI from "openai";
import { createClient } from "@supabase/supabase-js";

// ===========================
// ENV VARS
// ===========================
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) throw new Error("Missing Supabase env vars.");
if (!OPENROUTER_API_KEY) throw new Error("Missing OpenRouter key.");

// ===========================
// CLIENTS
// ===========================
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const client = new OpenAI({
  apiKey: OPENROUTER_API_KEY,
  baseURL: "https://openrouter.ai/api/v1"
});

// ===========================
// TEST COMICS
// ===========================
const COMICS = [
  { title: "Amazing Spider-Man #1 (1963)" },
  { title: "X-Men #1 (1991)" },
  { title: "Detective Comics #27" },
  { title: "Spawn #1" },
  { title: "Ultimate Fallout #4" }
];

// Save directory
const SAVE_DIR = "/home/runner/Panel-Profits/public/covers/";
if (!fs.existsSync(SAVE_DIR)) fs.mkdirSync(SAVE_DIR, { recursive: true });

// ===========================
// URL FETCH FUNCTION
// ===========================
async function fetchCoverURL(comic) {

  const prompt = `
Return ONE direct comic cover image URL for: "${comic.title}".
Rules:
- ONLY return the image URL.
- NO markdown, NO text, NO commentary.
- URL MUST end in .jpg .jpeg .png or .webp.
- If no valid URL exists, return "NONE".
`;

  const ai = await client.chat.completions.create({
    model: "anthropic/claude-3.5-sonnet",
    messages: [{ role: "user", content: prompt }],
    max_tokens: 50,
    temperature: 0
  });

  const text = (ai.choices?.[0]?.message?.content || "").trim();
  const match = text.match(/https?:\/\/[^\s"']+\.(jpg|jpeg|png|webp)/i);

  return match ? match[0] : null;
}

// ===========================
// DOWNLOAD FUNCTION
// ===========================
async function downloadImage(url, filename) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buffer = await res.buffer();
  const filepath = path.join(SAVE_DIR, filename);
  fs.writeFileSync(filepath, buffer);
  return filepath;
}

// ===========================
// MAIN FIREHOSE
// ===========================
async function run() {
  console.log("🔥 FIREHOSE v5 STARTED");
  console.log("📁 Saving covers into:", SAVE_DIR);

  for (const comic of COMICS) {
    console.log(`\n🔍 Processing: ${comic.title}`);

    let url = await fetchCoverURL(comic);

    if (!url || url === "NONE") {
      console.log("❌ AI failed to give a usable URL.");
      continue;
    }

    console.log("➡️ URL:", url);

    try {
      const outPath = await downloadImage(
        url,
        comic.title.replace(/[^a-z0-9]/gi, "_") + ".jpg"
      );

      console.log("✅ Saved:", outPath);

      await supabase.from("covers_raw").insert({
        title: comic.title,
        source_url: url,
        local_path: outPath
      });

    } catch (err) {
      console.log("❌ Download failed:", err.message);
    }
  }

  console.log("\n🏁 FIREHOSE v5 COMPLETE");
}

run();
