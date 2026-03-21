import express from "express";

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 🔑 REQUIRED FOR REPLIT PREVIEW
app.get("/", (_req, res) => {
  res.status(200).send("Panel Profits Preview OK");
});

// 🔐 kill TLS warning nonsense safely
delete process.env.NODE_TLS_REJECT_UNAUTHORIZED;

const PORT = process.env.PORT || 3000;
const HOST = "0.0.0.0";

app.listen(PORT, HOST, () => {
  console.log(`✅ Preview server live on http://${HOST}:${PORT}`);
});
