import { Router } from "express";
import { canonicalize } from "../fusion/canonical.js";
import { fuseEvents } from "../fusion/eventFusion.js";
import { fuseTimelines } from "../fusion/timelineFusion.js";
const router = Router();
router.post("/canonical", (req, res) => {
    return res.json(canonicalize(req.body.events || []));
});
router.post("/events", (req, res) => {
    const a = req.body.a || [];
    const b = req.body.b || [];
    return res.json(fuseEvents(a, b));
});
router.post("/timeline", (req, res) => {
    return res.json(fuseTimelines(req.body.events || []));
});
export default router;
