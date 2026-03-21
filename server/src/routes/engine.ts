import { Router } from "express";
import { calculateCE50 } from "../engine/ce50.js";
import { calculatePPIX } from "../engine/ppix100.js";
import { getTierBenefits } from "../engine/tierEngine.js";
import { truthScore } from "../engine/truthEngine.js";

const router = Router();

router.get("/ce50", (req,res)=>res.json({score:calculateCE50([])}));
router.get("/ppix", (req,res)=>res.json({score:calculatePPIX([])}));
router.get("/tier/:t", (req,res)=>res.json(getTierBenefits(req.params.t)));
router.post("/truth", (req,res)=>res.json({score:truthScore(req.body.facts||[])}));

export default router;
