import { Router } from "express";
import { fuseCreators } from "../creator/fusion.js";
import { simulateStoryOutcome } from "../creator/outcomes.js";
const router = Router();
router.post("/creator/sim", (req, res) => {
    const creators = req.body.creators;
    const fused = fuseCreators(creators);
    const result = simulateStoryOutcome(fused);
    res.json(result);
});
export default router;
