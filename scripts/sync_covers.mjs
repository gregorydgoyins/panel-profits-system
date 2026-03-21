import fs from "fs";
import path from "path";
import axios from "axios";

// =========================================
// SYNC COVERS — REPLIT MODE
// Pulls everything from Linode:
//   http://173.230.133.244/covers_ready/
//
// Saves into Replit:
//   ~/workspace/public/covers/
// =========================================

// -------- Settings --------
const SOURCE_URL = "http://173.230.133.244/covers_ready/";
const LOCAL_DIR = path.join(process.cwd(), "public", "covers");

// -------- Ensure local folder exists --------
fs.mkdirSync(LOCAL_DIR, { recursive: true });

// -------- Helper to download a single file --------
async function downloadFile(fileName) {
  const url = SOURCE_URL + fileName;
  const dest = path.join(LOCAL_DIR, fileName);

  try {
    const response = await axios.get(url, {
      responseType: "arraybuffer",
      timeout: 20000,
      validateStatus: () => true
    });

    if (response.status !== 200) {
      console.log(`❌ Skip (${response.status}): ${fileName}`);
      return;
    }

    fs.writeFileSync(dest, response.data);
    console.log(`✔ Saved: ${fileName}`);
  } catch (err) {
    console.log(`❌ Download error: ${fileName} => ${err.message}`);
  }
}

// -------- Main sync --------
async function run() {
  console.log("🔄 Fetching covers_ready index...");

  let indexPage;
  try {
    const res = await axios.get(SOURCE_URL);
    indexPage = res.data;
  } catch (err) {
    console.error("❌ Could not load covers_ready index:", err.message);
    return;
  }

  // Extract filenames using simple regex for links
  const regex = /href="([^"]+\.(?:jpg|jpeg|png|webp|mp4))"/gi;
  const files = [];
  let match;

  while ((match = regex.exec(indexPage)) !== null) {
    files.push(match[1]);
  }

  console.log(`📄 Found ${files.length} files to sync...`);

  for (const f of files) {
    await downloadFile(f);
  }

  console.log("✨ Sync complete.");
}

run();
