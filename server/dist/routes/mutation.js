import { Router } from "express";
import { processMutation, getMutationHistory } from "../mutation/orchestrator.js";
const router = Router();
router.post("/mutation/apply", (req, res) => {
    const { character, mutation } = req.body;
    const result = processMutation(character, mutation);
    res.json(result);
});
router.get("/mutation/history", (_req, res) => {
    res.json(getMutationHistory());
});
export default router;
