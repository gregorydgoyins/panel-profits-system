/**
 * CDN SYNC SCRIPT (with auto-clean)
 * Keeps Replit updated with covers_ready and creators_ready
 * Maintains a rolling window of newest 500 files for each folder
 */

import { createClient } from "@supabase/supabase-js";
import axios from "axios";
import fs from "fs";
import path from "path";

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
);

const COVER_DIR = "public/covers";
const CREATOR_DIR = "public/creators";

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

ensureDir(COVER_DIR);
ensureDir(CREATOR_DIR);

async function syncBucket(bucket, localDir) {
  console.log(`🔄 Syncing: ${bucket}`);

  const { data, error } = await supabase.storage.from(bucket).list("", {
    limit: 2000,
    sortBy: { column: "created_at", order: "desc" }
  });

  if (error) {
    console.error(`❌ Error listing ${bucket}`, error);
    return;
  }

  // Download missing or new files
  for (const file of data) {
    const localPath = path.join(localDir, file.name);

    if (fs.existsSync(localPath)) continue;

    console.log(`⬇️ Downloading: ${file.name}`);

    const url = `${process.env.SUPABASE_URL}/storage/v1/object/public/${bucket}/${file.name}`;

    try {
      const response = await axios.get(url, {
        responseType: "arraybuffer"
      });
      fs.writeFileSync(localPath, response.data);
    } catch (err) {
      console.error(`❌ Failed to download ${file.name}`, err.message);
    }
  }

  console.log(`✔️ Synced: ${bucket}`);

  // Auto-clean: keep only newest 500
  const localFiles = fs.readdirSync(localDir);

  if (localFiles.length > 500) {
    const extra = localFiles.length - 500;
    const filesSorted = localFiles
      .map(name => ({
        name,
        time: fs.statSync(path.join(localDir, name)).mtime.getTime()
      }))
      .sort((a, b) => b.time - a.time); // newest first

    const oldFiles = filesSorted.slice(500).map(f => f.name);

    for (const name of oldFiles) {
      fs.unlinkSync(path.join(localDir, name));
      console.log(`🗑️ Deleted old file: ${name}`);
    }
  }
}

async function loop() {
  while (true) {
    await syncBucket("covers_ready", COVER_DIR);
    await syncBucket("creators_ready", CREATOR_DIR);

    console.log("⏳ Waiting 20 minutes...");
    await new Promise(r => setTimeout(r, 20 * 60 * 1000));
  }
}

loop();
