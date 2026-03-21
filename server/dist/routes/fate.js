import { Router } from "express";
import { computeOverallFate } from "../fate/engine.js";
import { runFateMatrix } from "../fate/matrix.js";
const router = Router();
router.post("/fate/compute", (req, res) => {
    const result = computeOverallFate(req.body.character);
    res.json(result);
});
router.post("/fate/matrix", (req, res) => {
    const result = runFateMatrix(req.body.character);
    res.json(result);
});
export default router;
