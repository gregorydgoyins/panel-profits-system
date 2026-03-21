import { Router } from "express";
import { fetchWorldNews } from "../global/worldNews";
import { regionSentiment } from "../global/sentiment";
import { fetchFX } from "../global/fxSignals";
const router = Router();
router.get("/world-news", async (_req, res) => {
    const news = await fetchWorldNews();
    const fx = await fetchFX();
    const sentiment = {};
    for (const region of Object.keys(news)) {
        sentiment[region] = await regionSentiment(news[region]);
    }
    res.json({
        news,
        sentiment,
        fx
    });
});
export default router;
