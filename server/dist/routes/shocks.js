import { Router } from "express";
import { detectPriceShock, detectSentimentShock } from "../shocks/shockEngine";
import { narrativeTrigger } from "../shocks/narrativeTriggers";
import { botMatrix } from "../shocks/botMatrix";
const router = Router();
router.post("/shocks", async (req, res) => {
    const { ticker, region, sentiment, narrativeEvent, botData } = req.body;
    const price = await detectPriceShock(ticker);
    const regional = await detectSentimentShock(region, sentiment);
    const narrative = narrativeTrigger(narrativeEvent);
    const bots = botMatrix(botData);
    res.json({
        price,
        regional,
        narrative,
        bots
    });
});
export default router;
