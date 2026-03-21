import { Router } from "express";
import { processEvent, getEventLog } from "../events/processor.js";
const router = Router();
router.post("/event/run", (req, res) => {
    const { stats } = req.body;
    const result = processEvent(stats);
    res.json(result);
});
router.get("/event/log", (_req, res) => {
    res.json(getEventLog());
});
export default router;
