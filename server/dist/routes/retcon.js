import { Router } from "express";
import { applyRetcon, getRepairHistory } from "../retcon/repairEngine.js";
import { generateCanonPatch } from "../retcon/patchGen.js";
let crisisState = { level: 0, instability: 0, active: false };
const router = Router();
router.post("/retcon/apply", (req, res) => {
    const e = req.body;
    const result = applyRetcon(e, crisisState);
    const patch = generateCanonPatch(result.retcon);
    res.json({ ...result, patch });
});
router.get("/retcon/history", (_req, res) => {
    res.json(getRepairHistory());
});
export default router;
