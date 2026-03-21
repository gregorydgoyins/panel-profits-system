import express from "express";
import bots from "./routes/bots.js";
import engine from "./routes/engine.js";
import fusion from "./routes/fusion.js";

const app = express();
app.use(express.json());

app.use("/bots", bots);
app.use("/engine", engine);
app.use("/fusion", fusion);

app.get("/", (req, res) => res.json({ ok: true, service: "Panel Profits Backend" }));

app.listen(5000, () => console.log("⚙️ Backend running on port 5000"));

// UNIVERSE ENGINE
import universe from "./routes/universe";
app.use("/api/universe", universe);
