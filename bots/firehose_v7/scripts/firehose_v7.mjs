// ===============================================================
// 🔥 FIREHOSE v7 — Minimal Valid Version (No AI, No Candidates)
// ===============================================================

import fs from "fs";
import path from "path";

// Node 20+ includes global fetch automatically — no import needed.

// -----------------------------
// Hardwired directory
// -----------------------------
const coversDir = "/home/runner/Panel-Profits/public/covers";
if (!fs.existsSync(coversDir)) {
  fs.mkdirSync(coversDir, { recursive: true });
}

// -----------------------------
// Test comics list
// -----------------------------
const comics = [
  {
    title: "Amazing Spider-Man",
    issue_number: "1",
    url: "https://i.annihil.us/u/prod/marvel/i/mg/9/80/5196520d3800b.jpg"
  },
  {
    title: "X-Men",
    issue_number: "1",
    url: "https://i.annihil.us/u/prod/marvel/i/mg/8/90/573c8a0b098e4.jpg"
  }
];

// -----------------------------
// Simple file downloader
// -----------------------------
async function download(url, dest) {
  try {
    const r = await fetch(url);
    if (!r.ok) return false;

    const buf = Buffer.from(await r.arrayBuffer());
    fs.writeFileSync(dest, buf);
    return true;

  } catch (err) {
    console.log("Download error:", err.message);
    return false;
  }
}

// -----------------------------
// MAIN
// -----------------------------
async function run() {
  console.log("\n🔥 FIREHOSE v7 — Minimal Version Running\n");

  for (const comic of comics) {
    console.log(`➡️ Processing: ${comic.title} #${comic.issue_number}`);

    const safe = `${comic.title.replace(/[^a-z0-9]+/gi, "_")}_${comic.issue_number}.jpg`;
    const dest = path.join(coversDir, safe);

    const ok = await download(comic.url, dest);

    if (ok) {
      console.log("   ✅ Saved:", dest);
    } else {
      console.log("   ❌ Failed to download");
    }
  }

  console.log("\n🔥 COMPLETE\n");
}

run();
