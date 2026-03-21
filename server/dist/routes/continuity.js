import { Router } from "express";
import { scanContinuitySignals } from "../continuity/signalScanner.js";
import { detectRetcons } from "../continuity/retconDetector.js";
import { driftScore } from "../continuity/driftEngine.js";
import { integrityScore } from "../continuity/integrity.js";
const router = Router();
router.post("/continuity/run", (req, res) => {
    const { timelineA, timelineB } = req.body;
    const scans = scanContinuitySignals(timelineA);
    const retcons = detectRetcons(timelineA);
    const drift = driftScore(timelineA, timelineB);
    const integrity = integrityScore(scans, retcons, drift);
    res.json({
        scans,
        retcons,
        drift,
        integrity
    });
});
export default router;
