/**
 * NITE OWL ROUTES
 * 
 * Phase C — Broker Intelligence Aggregation
 * 
 * Career-gated epistemic lens that surfaces data from B1/B2/B3.
 * Same engine output yields different UI views by tier.
 * Higher tier = more ambiguity, not certainty.
 * Crisis reduces clarity globally.
 */

import { Router } from "express";
import type { Request, Response } from "express";
import { z } from "zod";
import { 
  assembleNiteOwlResponse, 
  getMockEngineData,
  NiteOwlEngineData
} from "../services/niteOwl/niteOwlService.js";
import type { CrisisState } from "../../shared/types/niteOwl.js";

const router = Router();

const niteOwlQuerySchema = z.object({
  playerId: z.string().optional(),
  ticker: z.string().optional(),
  firmId: z.string().optional()
});

async function getPlayerCareerTier(playerId: string | undefined): Promise<number> {
  if (!playerId) return 0;
  return 4;
}

async function getCurrentCrisisState(): Promise<CrisisState> {
  return 'NORMAL';
}

async function fetchEngineData(
  ticker?: string, 
  firmId?: string,
  crisisState: CrisisState = 'NORMAL'
): Promise<NiteOwlEngineData> {
  return getMockEngineData(crisisState);
}

router.get("/", async (req: Request, res: Response) => {
  try {
    const query = niteOwlQuerySchema.parse(req.query);
    
    const careerTier = await getPlayerCareerTier(query.playerId);
    const crisisState = await getCurrentCrisisState();
    const engineData = await fetchEngineData(query.ticker, query.firmId, crisisState);
    
    const response = assembleNiteOwlResponse(careerTier, engineData);
    
    res.json({
      success: true,
      data: response
    });
  } catch (error: any) {
    console.error("Nite Owl API error:", error);
    res.status(500).json({
      success: false,
      error: error.message || "Failed to assemble intelligence view"
    });
  }
});

router.get("/preview/:tier", async (req: Request, res: Response) => {
  try {
    const tier = parseInt(req.params.tier) || 0;
    const crisisState = (req.query.crisis as CrisisState) || 'NORMAL';
    
    const validCrisisStates: CrisisState[] = ['NORMAL', 'STRESS', 'CRISIS', 'TITAN_EPOCH'];
    const validatedCrisisState = validCrisisStates.includes(crisisState) ? crisisState : 'NORMAL';
    
    const engineData = getMockEngineData(validatedCrisisState);
    const response = assembleNiteOwlResponse(tier, engineData);
    
    res.json({
      success: true,
      previewMode: true,
      requestedTier: tier,
      crisisState: validatedCrisisState,
      data: response
    });
  } catch (error: any) {
    console.error("Nite Owl preview error:", error);
    res.status(500).json({
      success: false,
      error: error.message || "Failed to generate preview"
    });
  }
});

router.get("/visibility-matrix", async (_req: Request, res: Response) => {
  try {
    const matrix = [];
    
    for (let tier = 0; tier <= 9; tier++) {
      const normalData = getMockEngineData('NORMAL');
      const normalResponse = assembleNiteOwlResponse(tier, normalData);
      
      const stressData = getMockEngineData('STRESS');
      const stressResponse = assembleNiteOwlResponse(tier, stressData);
      
      matrix.push({
        tier,
        normal: {
          visibilityLevel: normalResponse.meta.visibilityLevel,
          hasDeskSignals: normalResponse.deskSignals !== null,
          hasFirmPosture: normalResponse.firmPosture !== null,
          hasArbitrage: normalResponse.arbitrageIntelligence !== null,
          hasRegulatory: normalResponse.regulatoryAtmosphere !== null,
          hasTitan: normalResponse.titanSignals !== null,
          fearBiasVisible: normalResponse.volatilityEnvelope.fearBias !== null,
          canExecuteArbitrage: normalResponse.arbitrageIntelligence?.canExecute ?? false
        },
        stress: {
          visibilityLevel: stressResponse.meta.visibilityLevel,
          hasDeskSignals: stressResponse.deskSignals !== null,
          hasFirmPosture: stressResponse.firmPosture !== null,
          hasArbitrage: stressResponse.arbitrageIntelligence !== null,
          hasRegulatory: stressResponse.regulatoryAtmosphere !== null,
          hasTitan: stressResponse.titanSignals !== null
        }
      });
    }
    
    res.json({
      success: true,
      description: "Visibility matrix showing which blocks are visible at each career tier",
      note: "Higher tiers see more blocks but with greater ambiguity. Crisis states reduce effective visibility.",
      matrix
    });
  } catch (error: any) {
    console.error("Nite Owl matrix error:", error);
    res.status(500).json({
      success: false,
      error: error.message || "Failed to generate visibility matrix"
    });
  }
});

export default router;
