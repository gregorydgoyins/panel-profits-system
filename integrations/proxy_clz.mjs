import express from "express";
import axios from "axios";
import dotenv from "dotenv";
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.get("/clz", async (req, res) => {
  const page = req.query.page || 1;
  const url = `https://cloud.clz.com/api2/collection/comics?token=${process.env.CLZ_TOKEN}&username=${process.env.CLZ_USER}&page=${page}`;

  try {
    const response = await axios.get(url, { timeout: 8000 });
    if (typeof response.data === "string") return res.json({ error: "bad json" });
    res.json(response.data);
  } catch (err) {
    res.json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log("🔥 CLZ Proxy running on port", PORT);
});
