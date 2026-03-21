/**
 * MYTHOLOGY API ROUTES
 * 
 * Public endpoints that expose firm data.
 * NO MYTHOLOGY EXPOSED - only human names, titles, and operational purposes.
 */

import { Router, Request, Response } from 'express';
import { 
  getAllFirms, 
  getFirm, 
  getPublicFirmInfo, 
  getPublicExecutives, 
  getPublicBoardMembers,
  getFirmSummary,
  compareFirmMatrices
} from './firmRegistry';
import { evaluateAction, analyzeGodConflict, ProposedAction } from './constraintEngine';

const router = Router();

router.get('/firms', (req: Request, res: Response) => {
  const summary = getFirmSummary();
  res.json(summary);
});

router.get('/firms/:id', (req: Request, res: Response) => {
  const firm = getFirm(req.params.id);
  if (!firm) {
    return res.status(404).json({ error: 'Firm not found' });
  }
  
  res.json({
    ...getPublicFirmInfo(firm),
    executives: getPublicExecutives(firm),
    boardMembers: getPublicBoardMembers(firm),
    phraseEndingEverything: firm.phraseEndingEverything
  });
});

router.get('/firms/:id/executives', (req: Request, res: Response) => {
  const firm = getFirm(req.params.id);
  if (!firm) {
    return res.status(404).json({ error: 'Firm not found' });
  }
  
  res.json({
    firmId: firm.id,
    firmName: firm.name,
    executives: getPublicExecutives(firm)
  });
});

router.get('/firms/:id/board', (req: Request, res: Response) => {
  const firm = getFirm(req.params.id);
  if (!firm) {
    return res.status(404).json({ error: 'Firm not found' });
  }
  
  res.json({
    firmId: firm.id,
    firmName: firm.name,
    boardMembers: getPublicBoardMembers(firm)
  });
});

router.get('/firms/compare/matrices', (req: Request, res: Response) => {
  const comparison = compareFirmMatrices();
  res.json({
    description: 'Constraint threshold comparison across all firms',
    firms: comparison
  });
});

router.post('/simulate/action', (req: Request, res: Response) => {
  const { firmId, action } = req.body as { firmId: string; action: ProposedAction };
  
  if (!firmId || !action) {
    return res.status(400).json({ error: 'firmId and action are required' });
  }
  
  const firm = getFirm(firmId);
  if (!firm) {
    return res.status(404).json({ error: 'Firm not found' });
  }
  
  const god = firm.gods.find(g => g.function === action.godFunction);
  if (!god) {
    return res.status(400).json({ error: 'Invalid god function' });
  }
  
  const result = evaluateAction(action, god.vector, firm.titanMatrix);
  
  res.json({
    actionId: result.actionId,
    allowed: result.allowed,
    modifiedIntensity: result.modifiedIntensity,
    delay: result.delay,
    reason: result.visibleReason
  });
});

router.post('/simulate/conflict', (req: Request, res: Response) => {
  const { firmId, godFunctionA, godFunctionB } = req.body;
  
  if (!firmId || !godFunctionA || !godFunctionB) {
    return res.status(400).json({ error: 'firmId, godFunctionA, and godFunctionB are required' });
  }
  
  const firm = getFirm(firmId);
  if (!firm) {
    return res.status(404).json({ error: 'Firm not found' });
  }
  
  const godA = firm.gods.find(g => g.function === godFunctionA);
  const godB = firm.gods.find(g => g.function === godFunctionB);
  
  if (!godA || !godB) {
    return res.status(400).json({ error: 'Invalid god functions' });
  }
  
  const result = analyzeGodConflict(
    { function: godA.function, vector: godA.vector },
    { function: godB.function, vector: godB.vector },
    firm.titanMatrix
  );
  
  const winnerName = result.winner === 'STALEMATE' 
    ? 'Neither' 
    : (result.winner === godA.function ? godA.humanName : godB.humanName);
  
  res.json({
    godA: { name: godA.humanName, title: godA.title },
    godB: { name: godB.humanName, title: godB.title },
    outcome: result.winner === 'STALEMATE' ? 'Stalemate' : `${winnerName} prevails`,
    reason: result.reason
  });
});

router.get('/firms/:id/titan/:function', (req: Request, res: Response) => {
  const firm = getFirm(req.params.id);
  if (!firm) {
    return res.status(404).json({ error: 'Firm not found' });
  }
  
  const titanFunction = req.params.function.toUpperCase();
  const titan = firm.titans.find(t => t.function === titanFunction);
  
  if (!titan) {
    return res.status(404).json({ error: 'Titan function not found' });
  }
  
  res.json({
    name: titan.humanName,
    title: titan.title,
    house: titan.house,
    speechPatterns: titan.speechPatterns
  });
});

export default router;
