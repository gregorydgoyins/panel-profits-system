import { Router } from "express";
import { generateNarrativeWeather } from "../multiverse/weatherEngine.js";
import { computeVarianceMap } from "../multiverse/varianceMap.js";
import { scanContinuitySignals } from "../continuity/signalScanner.js";
import { detectRetcons } from "../continuity/retconDetector.js";
import { driftScore } from "../continuity/driftEngine.js";
import { integrityScore } from "../continuity/integrity.js";
const router = Router();
router.post("/multiverse/weather", (req, res) => {
    const { timelineA, timelineB } = req.body;
    const scans = scanContinuitySignals(timelineA);
    const retcons = detectRetcons(timelineA);
    const drift = driftScore(timelineA, timelineB);
    const integrity = integrityScore(scans, retcons, drift);
    const weather = generateNarrativeWeather(scans, retcons, drift, integrity);
    const variance = computeVarianceMap(timelineA, timelineB);
    res.json({
        weather,
        integrity,
        retcons,
        scans,
        drift,
        variance
    });
});
export default router;
