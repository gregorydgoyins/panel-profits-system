import { Router } from "express";
import { initUniverse, heartbeat, getUniverseState } from "../universe/core";
const router = Router();
router.get("/state", (_req, res) => {
    const s = getUniverseState();
    res.json(s);
});
router.post("/tick", (_req, res) => {
    const s = heartbeat();
    res.json(s);
});
router.post("/init", (_req, res) => {
    const s = initUniverse();
    res.json(s);
});
export default router;
