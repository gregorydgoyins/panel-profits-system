import { Router } from "express";
import { eventProbability } from "../probability/eventProbability.js";
import { survivalOdds } from "../probability/survival.js";
import { arcCompletionLikelihood } from "../probability/arcCompletion.js";
import { collapseRisk } from "../probability/collapseRisk.js";
import { scanContinuitySignals } from "../continuity/signalScanner.js";
import { detectRetcons } from "../continuity/retconDetector.js";
import { driftScore } from "../continuity/driftEngine.js";
import { integrityScore } from "../continuity/integrity.js";
const router = Router();
router.post("/probability/run", (req, res) => {
    const { timelineA, timelineB } = req.body;
    const scans = scanContinuitySignals(timelineA);
    const retcons = detectRetcons(timelineA);
    const drift = driftScore(timelineA, timelineB);
    const integrity = integrityScore(scans, retcons, drift);
    const perEvent = timelineA.map((e) => ({
        event: e.event,
        probability: eventProbability(e)
    }));
    const survival = survivalOdds(timelineA);
    const arc = arcCompletionLikelihood(timelineA);
    const collapse = collapseRisk({ drift, integrity, retcons });
    res.json({
        perEvent,
        survival,
        arcCompletion: arc,
        collapseRisk: collapse,
        meta: { drift, integrity, retcons, scans }
    });
});
export default router;
