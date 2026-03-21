import fetch from "node-fetch";
import fs from "fs";
import path from "path";

const OPENROUTER_KEY = process.env.OPENROUTER_API_KEY;
if (!OPENROUTER_KEY) {
  console.error("❌ Missing OPENROUTER_API_KEY in env");
  process.exit(1);
}

// Where to save images
const SAVE_DIR = "/home/runner/Panel-Profits/public/covers/";
if (!fs.existsSync(SAVE_DIR)) fs.mkdirSync(SAVE_DIR, { recursive: true });

// TEMP — demo list
const COMICS = [
  { title: "Amazing Spider-Man", issue: "1 (1963)" },
  { title: "X-Men", issue: "1 (1991)" },
  { title: "Detective Comics", issue: "27" },
  { title: "Spawn", issue: "1" },
  { title: "Ultimate Fallout", issue: "4" }
];

// Web-search-powered prompt
const PROMPT = (title, issue) => `
Your task: RETURN A DIRECT IMAGE URL for the official comic cover.

TITLE: ${title}
ISSUE: ${issue}

Rules:
- MUST be a real URL that returns a JPG or PNG
- MUST end in .jpg or .png
- NO markdown, NO extra text, NO JSON.
- ONLY output the URL.
`;

async function askAI(title, issue) {
  const payload = {
    model: "perplexity/llama-3.1-sonar-large",
    messages: [
      { role: "system", content: "You return ONLY direct image URLs ending in .jpg or .png" },
      { role: "user", content: PROMPT(title, issue) }
    ]
  };

  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${OPENROUTER_KEY}`
    },
    body: JSON.stringify(payload)
  });

  const data = await res.json();

  if (!data.choices || !data.choices[0]) return null;

  let text = data.choices[0].message.content.trim();

  text = text.replace(/[`"'<>]/g, "").trim();

  if (text.match(/^https?:\/\/.*\.(jpg|png)$/i)) return text;

  return null;
}

async function downloadImage(url, filename) {
  try {
    const r = await fetch(url);
    if (!r.ok) return false;
    const buf = await r.arrayBuffer();
    fs.writeFileSync(filename, Buffer.from(buf));
    return true;
  } catch {
    return false;
  }
}

async function run() {
  console.log("🔥 FIREHOSE AI WORKER STARTED");
  console.log("📁 Saving into:", SAVE_DIR);

  for (const c of COMICS) {
    console.log(`\n🔍 ${c.title} #${c.issue}`);

    let url = await askAI(c.title, c.issue);

    if (!url) {
      console.log("⚠️ Retry...");
      url = await askAI(c.title, c.issue);
    }

    if (!url) {
      console.log("❌ AI could not fetch a URL.");
      continue;
    }

    console.log("✔️ URL:", url);

    const fname =
      `${c.title.replace(/\s+/g, "_").toLowerCase()}_${c.issue.replace(/\s+/g, "_")}.jpg`;

    const full = path.join(SAVE_DIR, fname);

    const ok = await downloadImage(url, full);

    if (!ok) {
      console.log("❌ Download failed");
      continue;
    }

    console.log("💾 Saved:", full);
  }

  console.log("\n🏁 DONE");
}

run();
