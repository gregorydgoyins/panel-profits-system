import { Router } from "express";
import { universeConditions } from "../universe/universeEngine";
import { multiverseWeather } from "../universe/weatherEngine";
import { realityIndex } from "../universe/realityIndex";
import { generateCrisis } from "../universe/crisisEngine";
import { calculateCollapseState } from "../collapse/realityCollapse";
import { propagateShock } from "../collapse/shockCascade";
import { computeTickerRisk } from "../collapse/tickerRisk";
const router = Router();
router.get("/collapse", (_req, res) => {
    const conditions = universeConditions();
    const weather = multiverseWeather();
    const reality = realityIndex(conditions, weather);
    const crisis = generateCrisis(reality.tier);
    const collapseState = calculateCollapseState(reality, crisis);
    const shock = propagateShock(collapseState.tier, crisis.level);
    const tickerRisk = computeTickerRisk(shock.shockLevel);
    res.json({
        universe: conditions,
        weather,
        reality,
        crisis,
        collapse: collapseState,
        shock,
        tickerRisk
    });
});
export default router;
