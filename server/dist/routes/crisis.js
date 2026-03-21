import { Router } from "express";
import { scoreEvent, escalateCrisis, resolveCrisis } from "../crisis/crisisEngine.js";
const router = Router();
router.post("/event", async (req, res) => {
    const e = req.body;
    const result = scoreEvent(e);
    res.json(result);
});
router.post("/escalate", async (req, res) => {
    res.json(escalateCrisis(req.body.level));
});
router.post("/resolve", async (req, res) => {
    res.json(resolveCrisis());
});
export default router;
