import express from "express";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = "0.0.0.0";

const buildPath = path.join(__dirname, "client/dist");

app.use(express.static(buildPath));

// 🔑 SPA fallback — THIS IS WHAT BRINGS BACK YOUR DASHBOARD
app.get("*", (_req, res) => {
  res.sendFile(path.join(buildPath, "index.html"));
});

app.listen(PORT, HOST, () => {
  console.log("✅ Panel Profits dashboard live on Preview");
});
