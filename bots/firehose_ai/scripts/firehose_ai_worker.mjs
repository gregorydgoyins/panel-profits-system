// FIREHOSE v4 — FULL VARIANT ACQUISITION + SUPABASE WRITEBACK ENGINE
// ------------------------------------------------------------------
// Capabilities:
// ✔ Multi-variant (direct, newsstand, ratios, foils, sketch, virgin, exclusives)
// ✔ ALL international editions (UK, Canada, Australia, Europe, Japan, Mexico, Brazil…)
// ✔ Multi-source fallback
// ✔ Local save to Replit
// ✔ Upload to Supabase bucket
// ✔ Insert metadata into Supabase table
// ------------------------------------------------------------------

import fs from "fs";
import path from "path";
import fetch from "node-fetch";
import { OpenAI } from "openai";
import { createClient } from "@supabase/supabase-js";

// -------------------------------
// ENV
// -------------------------------
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// -------------------------------
// CONFIG
// -------------------------------
const SAVE_DIR = "/home/runner/Panel-Profits/public/covers/";
const BUCKET = "covers_raw"; // ← choose your bucket here

const TABLE = "covers_raw"; 
// Must exist. Columns should include:
// id uuid default gen_random_uuid()
// title text
// issue text
// year int
// variant_name text
// region text
// variant_type text
// ratio text
// ai_image_url text
// fallback_used boolean
// local_filename text
// supabase_path text

const COMICS = [
  { title: "Amazing Spider-Man", issue: "1", year: 1963 },
  { title: "X-Men", issue: "1", year: 1991 },
  { title: "Detective Comics", issue: "27", year: 1939 },
  { title: "Spawn", issue: "1", year: 1992 },
  { title: "Ultimate Fallout", issue: "4", year: 2011 }
];

fs.mkdirSync(SAVE_DIR, { recursive: true });

// -------------------------------
// AI VARIANT DISCOVERY
// -------------------------------
async function askAIForVariants(title, issue, year) {
  const prompt = `
Return ALL cover variants for "${title}" #${issue} (${year}).

Include:
- Direct
- Newsstand
- Ratio (1:10, 1:25, 1:50…)
- Store Exclusives
- Con Exclusives
- Virgin, Sketch, Foil, Negative Space
- Whitman, Mark Jewelers
- Facsimiles, Reprints
- ALL international editions (UK, CA, AU, DE, FR, ES, IT, MX, JP, BR, etc.)

Return STRICT JSON, array of:
{
  "variant_name": "",
  "region": "",
  "type": "",
  "ratio": "",
  "image_url": "DIRECT JPG/PNG URL OR null"
}
`;

  try {
    const response = await client.responses.create({
      model: "gpt-4.1",
      input: prompt
    });

    let text = response.output_text || "";
    return JSON.parse(text);

  } catch (err) {
    console.error("AI VARIANT ERROR:", err);
    return [];
  }
}

// -------------------------------
// FALLBACK SOURCES
// -------------------------------
const FALLBACK_SOURCES = [
  (t, i) => `https://leagueofcomicgeeks.com/comic/${t.replace(/ /g,'-')}-${i}`,
  (t, i) => `https://www.mycomicshop.com/search?TID=${encodeURIComponent(t)}+${i}`,
  (t, i) => `https://comicbookrealm.com/search/${encodeURIComponent(t)} ${i}`,
  (t, i) => `https://www.comics.org/issue/${i}/covers/`,
];

// -------------------------------
// DOWNLOAD
// -------------------------------
async function downloadCover(url, filepath) {
  if (!url || url === "null") return false;

  try {
    const res = await fetch(url);
    if (!res.ok) return false;

    const buffer = await res.buffer();
    fs.writeFileSync(filepath, buffer);
    return true;

  } catch (err) {
    return false;
  }
}

// -------------------------------
// SUPABASE UPLOAD
// -------------------------------
async function uploadToSupabase(localPath, supabaseDest) {
  try {
    const fileBuffer = fs.readFileSync(localPath);

    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(supabaseDest, fileBuffer, {
        contentType: "image/jpeg",
        upsert: true
      });

    return !error;

  } catch (err) {
    console.error("SUPABASE UPLOAD ERROR:", err);
    return false;
  }
}

// -------------------------------
// SUPABASE INSERT ROW
// -------------------------------
async function writeMetadata(row) {
  const { error } = await supabase.from(TABLE).insert(row);
  if (error) console.error("DB INSERT ERROR:", error);
}

// -------------------------------
// PROCESS ONE COMIC
// -------------------------------
async function processComic({ title, issue, year }) {
  console.log(`\n🔍 Processing ${title} #${issue} (${year})`);

  const variants = await askAIForVariants(title, issue, year);

  if (!Array.isArray(variants) || variants.length === 0) {
    console.log("❌ AI returned no variants");
    return;
  }

  for (let v of variants) {
    const filename = `${title}_${issue}_${v.variant_name.replace(/[^a-z0-9]/gi, "_")}.jpg`.toLowerCase();
    const localPath = path.join(SAVE_DIR, filename);
    const supabasePath = `${title}/${issue}/${filename}`;

    console.log(`→ Variant: ${v.variant_name} (${v.region})`);

    let urlToUse = v.image_url;
    let fallbackUsed = false;

    // Try AI URL
    let ok = await downloadCover(urlToUse, localPath);

    // Try fallbacks
    if (!ok) {
      for (const f of FALLBACK_SOURCES) {
        const guess = f(title, issue);
        ok = await downloadCover(guess, localPath);
        if (ok) {
          fallbackUsed = true;
          urlToUse = guess;
          break;
        }
      }
    }

    if (!ok) {
      console.log(`❌ No valid image found for ${v.variant_name}`);
      continue;
    }

    console.log("📁 Saved locally");

    // Upload to Supabase
    const uploaded = await uploadToSupabase(localPath, supabasePath);
    if (uploaded) {
      console.log("☁️ Uploaded to Supabase:", supabasePath);
    } else {
      console.log("⚠️ Upload failed");
    }

    // Insert metadata
    await writeMetadata({
      title,
      issue,
      year,
      variant_name: v.variant_name,
      region: v.region,
      variant_type: v.type,
      ratio: v.ratio,
      ai_image_url: v.image_url,
      fallback_used: fallbackUsed,
      local_filename: filename,
      supabase_path: supabasePath
    });

    console.log("📝 Metadata written");
  }
}

// -------------------------------
// MAIN
// -------------------------------
(async () => {
  console.log("🔥 FIREHOSE v4 STARTED");
  console.log("📁 Save directory:", SAVE_DIR);

  for (const comic of COMICS) {
    await processComic(comic);
  }

  console.log("🏁 FIREHOSE v4 COMPLETE");
})();
