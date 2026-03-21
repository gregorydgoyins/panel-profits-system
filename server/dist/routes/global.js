import { Router } from "express";
import { fetchGlobalIndexes } from "../global/indexFetcher";
import { measureVolatility } from "../global/volatilityPulse";
import { buildHeatMap } from "../global/heatmap";
const router = Router();
router.get("/global-intel", async (_req, res) => {
    const data = await fetchGlobalIndexes();
    const vol = {};
    for (const k of Object.keys(data)) {
        vol[k] = measureVolatility(data[k]);
    }
    const heatmap = buildHeatMap(data);
    res.json({
        indexes: data,
        volatility: vol,
        heatmap
    });
});
export default router;
