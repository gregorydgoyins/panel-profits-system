import { Router, Request, Response } from "express";
import { canonicalPricingService } from "../services/canonicalPricingService.js";
import { storage } from "../storage.js";

const router = Router();

function normalCDF(x: number): number {
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741;
  const a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x) / Math.sqrt(2);
  const t = 1.0 / (1.0 + p * absX);
  const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX);
  return 0.5 * (1.0 + sign * y);
}

function normalPDF(x: number): number {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

function calculateBlackScholesOption(S: number, K: number, T: number, vol: number, r: number, type: 'call' | 'put') {
  const d1 = (Math.log(S / K) + (r + 0.5 * vol * vol) * T) / (vol * Math.sqrt(T));
  const d2 = d1 - vol * Math.sqrt(T);
  
  let premium: number, delta: number;
  if (type === 'call') {
    premium = S * normalCDF(d1) - K * Math.exp(-r * T) * normalCDF(d2);
    delta = normalCDF(d1);
  } else {
    premium = K * Math.exp(-r * T) * normalCDF(-d2) - S * normalCDF(-d1);
    delta = normalCDF(d1) - 1;
  }
  
  const gamma = normalPDF(d1) / (S * vol * Math.sqrt(T));
  const thetaPart1 = -(S * normalPDF(d1) * vol) / (2 * Math.sqrt(T));
  const theta = type === 'call' 
    ? (thetaPart1 - r * K * Math.exp(-r * T) * normalCDF(d2)) / 365
    : (thetaPart1 + r * K * Math.exp(-r * T) * normalCDF(-d2)) / 365;
  const vega = S * Math.sqrt(T) * normalPDF(d1) / 100;
  
  return { premium, delta, gamma, theta, vega, d1, d2 };
}

router.post("/option-chain", async (req: Request, res: Response) => {
  try {
    const { symbol, price, volatility, expirationDays, strikeInterval, strikeRange } = req.body;

    if (!symbol || !price) {
      return res.status(400).json({ 
        success: false, 
        error: "Missing required fields: symbol and price" 
      });
    }

    const S = price;
    const vol = volatility || 0.3;
    const T = (expirationDays || 30) / 365;
    const r = 0.05;
    const interval = strikeInterval || 5;
    const range = strikeRange || 0.2;
    
    const minStrike = Math.floor(S * (1 - range) / interval) * interval;
    const maxStrike = Math.ceil(S * (1 + range) / interval) * interval;
    
    const chain: any[] = [];
    
    for (let K = minStrike; K <= maxStrike; K += interval) {
      const call = calculateBlackScholesOption(S, K, T, vol, r, 'call');
      const put = calculateBlackScholesOption(S, K, T, vol, r, 'put');
      
      chain.push({
        strike: K,
        call: {
          premium: Math.round(call.premium * 100) / 100,
          delta: Math.round(call.delta * 1000) / 1000,
          gamma: Math.round(call.gamma * 10000) / 10000,
          theta: Math.round(call.theta * 100) / 100,
          vega: Math.round(call.vega * 100) / 100,
        },
        put: {
          premium: Math.round(put.premium * 100) / 100,
          delta: Math.round(put.delta * 1000) / 1000,
          gamma: Math.round(put.gamma * 10000) / 10000,
          theta: Math.round(put.theta * 100) / 100,
          vega: Math.round(put.vega * 100) / 100,
        },
      });
    }

    res.json({ 
      success: true, 
      data: {
        symbol,
        underlying: S,
        volatility: vol,
        expirationDays: expirationDays || 30,
        riskFreeRate: r,
        chain,
        formula: 'Black-Scholes with full Greeks',
      }
    });
  } catch (error) {
    console.error("Error generating option chain:", error);
    res.status(500).json({ success: false, error: "Failed to generate option chain" });
  }
});

router.post("/bond-yield", async (req: Request, res: Response) => {
  try {
    const { issuerName, stabilityScore, mediaPresence, maturityYears } = req.body;

    if (!issuerName) {
      return res.status(400).json({ 
        success: false, 
        error: "Missing required field: issuerName" 
      });
    }

    const stability = stabilityScore || 5;
    const media = mediaPresence || 5;
    const maturity = maturityYears || 10;
    
    const baseRate = 0.05;
    const stabilityFactor = Math.min(stability / 10, 1.0);
    const mediaFactor = Math.min(media / 10, 1.0);
    
    const composite = stabilityFactor * 0.4 + mediaFactor * 0.35 + 0.25;
    const baseYield = baseRate * (1 + composite);
    
    const yieldCurve = [];
    for (let year = 1; year <= maturity; year++) {
      const termPremium = 0.001 * year;
      const yearYield = baseYield + termPremium;
      yieldCurve.push({
        year,
        yield: Math.round(yearYield * 10000) / 100,
      });
    }

    res.json({ 
      success: true, 
      data: {
        issuerName,
        stabilityScore: stability,
        mediaPresence: media,
        baseYield: Math.round(baseYield * 10000) / 100,
        yieldCurve,
        formula: 'yield = baseRate × (1 + composite) + termPremium; composite = stability×0.4 + media×0.35 + 0.25',
      }
    });
  } catch (error) {
    console.error("Error generating bond yield curve:", error);
    res.status(500).json({ success: false, error: "Failed to generate bond yield curve" });
  }
});

router.post("/etf-pricing", async (req: Request, res: Response) => {
  try {
    const { symbol, constituents } = req.body;

    if (!symbol) {
      return res.status(400).json({ 
        success: false, 
        error: "Missing required field: symbol" 
      });
    }

    const holdings = constituents || [];
    const totalWeight = holdings.reduce((sum: number, c: { weight: number }) => sum + (c.weight || 0), 0);
    const weightedSum = holdings.reduce(
      (sum: number, c: { price: number; weight: number }) => sum + ((c.price || 0) * (c.weight || 0)),
      0
    );
    
    const nav = totalWeight > 0 ? weightedSum / totalWeight : 0;
    const sharePrice = nav;

    res.json({ 
      success: true, 
      data: {
        symbol,
        nav: Math.round(nav * 100) / 100,
        sharePrice: Math.round(sharePrice * 100) / 100,
        constituentsCount: holdings.length,
        totalWeight,
        weightedSum: Math.round(weightedSum * 100) / 100,
        formula: 'NAV = Σ(price × weight) / Σ(weight)',
      }
    });
  } catch (error) {
    console.error("Error generating ETF pricing:", error);
    res.status(500).json({ success: false, error: "Failed to generate ETF pricing" });
  }
});

router.get("/publishers/yields", async (req: Request, res: Response) => {
  try {
    const publishers = [
      { name: "Marvel", stability: 9, media: 10 },
      { name: "DC", stability: 9, media: 9 },
      { name: "Image", stability: 7, media: 6 },
      { name: "Dark Horse", stability: 7, media: 5 },
      { name: "IDW", stability: 6, media: 4 },
      { name: "Boom", stability: 6, media: 4 },
    ];

    const baseRate = 0.05;
    
    const yields = publishers.map(pub => {
      const stabilityFactor = Math.min(pub.stability / 10, 1.0);
      const mediaFactor = Math.min(pub.media / 10, 1.0);
      const composite = stabilityFactor * 0.4 + mediaFactor * 0.35 + 0.25;
      const annualYield = baseRate * (1 + composite);
      
      return {
        publisher: pub.name,
        stabilityScore: pub.stability,
        mediaPresence: pub.media,
        annualYield: Math.round(annualYield * 10000) / 100,
      };
    });

    res.json({ 
      success: true, 
      data: yields,
      formula: 'yield = baseRate × (1 + composite); composite = stability×0.4 + media×0.35 + 0.25',
    });
  } catch (error) {
    console.error("Error fetching publisher yields:", error);
    res.status(500).json({ success: false, error: "Failed to fetch publisher yields" });
  }
});

router.get("/etfs/list", async (req: Request, res: Response) => {
  try {
    const etfs = [
      {
        symbol: "GOLD-ETF",
        name: "Golden Age Fund",
        type: "era" as const,
        constituents: [
          { symbol: "ACTION-1", weight: 25, price: 320.00 },
          { symbol: "DET-27", weight: 20, price: 150.00 },
          { symbol: "CAP-1", weight: 15, price: 80.00 },
          { symbol: "SUP-1", weight: 15, price: 55.00 },
          { symbol: "FLASH-1", weight: 10, price: 40.00 },
          { symbol: "ALL-1", weight: 8, price: 35.00 },
          { symbol: "WW-1", weight: 7, price: 30.00 },
        ],
      },
      {
        symbol: "SLVR-ETF",
        name: "Silver Age Fund",
        type: "era" as const,
        constituents: [
          { symbol: "AF-15", weight: 20, price: 45.00 },
          { symbol: "FF-1", weight: 18, price: 28.00 },
          { symbol: "ASM-1", weight: 15, price: 22.00 },
          { symbol: "XMEN-1", weight: 15, price: 18.00 },
          { symbol: "HULK-1", weight: 12, price: 15.00 },
          { symbol: "IRON-1", weight: 10, price: 12.00 },
          { symbol: "AVENG-1", weight: 10, price: 10.00 },
        ],
      },
      {
        symbol: "KEYS-ETF",
        name: "Key Issues Fund",
        type: "era" as const,
        constituents: [
          { symbol: "AF-15", weight: 15, price: 45.00 },
          { symbol: "ASM-129", weight: 12, price: 8.50 },
          { symbol: "HULK-181", weight: 12, price: 7.50 },
          { symbol: "XMEN-94", weight: 10, price: 6.00 },
          { symbol: "ASM-300", weight: 10, price: 4.50 },
          { symbol: "NM-98", weight: 8, price: 4.00 },
          { symbol: "BATMAN-232", weight: 8, price: 3.80 },
          { symbol: "GS-XMEN-1", weight: 8, price: 3.50 },
          { symbol: "IRON-55", weight: 8, price: 2.80 },
          { symbol: "CAP-117", weight: 9, price: 2.20 },
        ],
      },
      {
        symbol: "MRVL-ETF",
        name: "Marvel Index Fund",
        type: "publisher" as const,
        constituents: [
          { symbol: "AF-15", weight: 20, price: 45.00 },
          { symbol: "ASM-1", weight: 15, price: 22.00 },
          { symbol: "FF-1", weight: 12, price: 28.00 },
          { symbol: "XMEN-1", weight: 12, price: 18.00 },
          { symbol: "HULK-1", weight: 10, price: 15.00 },
          { symbol: "IRON-1", weight: 10, price: 12.00 },
          { symbol: "AVENG-1", weight: 8, price: 10.00 },
          { symbol: "THOR-1", weight: 7, price: 9.00 },
          { symbol: "CAP-100", weight: 6, price: 5.00 },
        ],
      },
      {
        symbol: "DCIX-ETF",
        name: "DC Index Fund",
        type: "publisher" as const,
        constituents: [
          { symbol: "ACTION-1", weight: 25, price: 320.00 },
          { symbol: "DET-27", weight: 20, price: 150.00 },
          { symbol: "WW-1", weight: 12, price: 30.00 },
          { symbol: "FLASH-105", weight: 10, price: 15.00 },
          { symbol: "GL-1", weight: 10, price: 12.00 },
          { symbol: "JLA-1", weight: 8, price: 8.00 },
          { symbol: "SUPES-1", weight: 8, price: 7.00 },
          { symbol: "BATMAN-1", weight: 7, price: 6.00 },
        ],
      },
    ];

    const pricedETFs = etfs.map(etf => {
      const totalWeight = etf.constituents.reduce((sum, c) => sum + c.weight, 0);
      const weightedSum = etf.constituents.reduce((sum, c) => sum + (c.price * c.weight), 0);
      const nav = totalWeight > 0 ? weightedSum / totalWeight : 0;
      
      return {
        symbol: etf.symbol,
        name: etf.name,
        type: etf.type,
        nav: Math.round(nav * 100) / 100,
        sharePrice: Math.round(nav * 100) / 100,
        constituents: etf.constituents,
        constituentsCount: etf.constituents.length,
      };
    });

    res.json({ 
      success: true, 
      data: pricedETFs,
      formula: 'NAV = Σ(price × weight) / Σ(weight)',
    });
  } catch (error) {
    console.error("Error fetching ETF list:", error);
    res.status(500).json({ success: false, error: "Failed to fetch ETF list" });
  }
});

const PDF_SPEC_ERA_MULTIPLIERS: Record<string, number> = {
  'golden': 1.50,
  'silver': 1.20,
  'bronze': 1.10,
  'copper': 1.05,
  'modern': 1.00,
  'post_modern': 0.95,
  'indie': 0.90,
};

const PDF_SPEC_KEY_MULTIPLIERS: Record<string, number> = {
  'non_key': 1.0,
  'minor': 1.5,
  'major': 2.0,
  'grail': 3.0,
};

const PDF_SPEC_VARIANT_MULTIPLIERS: Record<string, number> = {
  'standard': 1.0,
  'newsstand': 1.15,
  '1:25': 1.20,
  '1:50': 1.35,
  '1:100': 1.60,
};

const PDF_SPEC_SIGNATURE_MULTIPLIERS: Record<string, number> = {
  'none': 1.0,
  'signature': 1.15,
  'remark': 1.30,
  'sketch': 1.50,
};

router.post("/issue-price", async (req: Request, res: Response) => {
  try {
    const { fmv, era, keyType, variantType, signatureType } = req.body;
    
    if (!fmv || typeof fmv !== 'number') {
      return res.status(400).json({
        success: false,
        error: "Missing required field: fmv (fair market value)"
      });
    }
    
    const eraMultiplier = PDF_SPEC_ERA_MULTIPLIERS[era] || 1.0;
    const keyMultiplier = PDF_SPEC_KEY_MULTIPLIERS[keyType] || 1.0;
    const variantMultiplier = PDF_SPEC_VARIANT_MULTIPLIERS[variantType] || 1.0;
    const signatureMultiplier = PDF_SPEC_SIGNATURE_MULTIPLIERS[signatureType] || 1.0;
    
    const adjustedFmv = fmv * eraMultiplier * keyMultiplier * variantMultiplier * signatureMultiplier;
    const sharePrice = adjustedFmv / 100;
    
    res.json({
      success: true,
      data: {
        originalFmv: fmv,
        adjustedFmv: Math.round(adjustedFmv * 100) / 100,
        sharePrice: Math.round(sharePrice * 100) / 100,
        multipliers: {
          era: { type: era || 'modern', value: eraMultiplier },
          key: { type: keyType || 'non_key', value: keyMultiplier },
          variant: { type: variantType || 'standard', value: variantMultiplier },
          signature: { type: signatureType || 'none', value: signatureMultiplier },
        },
        totalMultiplier: Math.round(eraMultiplier * keyMultiplier * variantMultiplier * signatureMultiplier * 100) / 100,
      }
    });
  } catch (error) {
    console.error("Error calculating issue price:", error);
    res.status(500).json({ success: false, error: "Failed to calculate issue price" });
  }
});

router.post("/character-price", async (req: Request, res: Response) => {
  try {
    const { issues } = req.body;
    
    if (!issues || !Array.isArray(issues)) {
      return res.status(400).json({
        success: false,
        error: "Missing required field: issues (array of { issueWeight, issuePrice })"
      });
    }
    
    const characterValue = issues.reduce(
      (sum: number, issue: { issueWeight: number; issuePrice: number }) => 
        sum + (issue.issueWeight * issue.issuePrice),
      0
    );
    
    res.json({
      success: true,
      data: {
        characterValue: Math.round(characterValue * 100) / 100,
        issueCount: issues.length,
        averageIssueContribution: Math.round((characterValue / issues.length) * 100) / 100,
      }
    });
  } catch (error) {
    console.error("Error calculating character price:", error);
    res.status(500).json({ success: false, error: "Failed to calculate character price" });
  }
});

router.post("/team-price", async (req: Request, res: Response) => {
  try {
    const { characters, cohesionScore } = req.body;
    
    if (!characters || !Array.isArray(characters)) {
      return res.status(400).json({
        success: false,
        error: "Missing required field: characters (array of { characterValue })"
      });
    }
    
    const baseCohesion = cohesionScore || 1.0;
    const teamValue = characters.reduce(
      (sum: number, char: { characterValue: number }) => 
        sum + (char.characterValue * baseCohesion),
      0
    );
    
    res.json({
      success: true,
      data: {
        teamValue: Math.round(teamValue * 100) / 100,
        memberCount: characters.length,
        cohesionScore: baseCohesion,
        averageMemberValue: Math.round((teamValue / characters.length) * 100) / 100,
      }
    });
  } catch (error) {
    console.error("Error calculating team price:", error);
    res.status(500).json({ success: false, error: "Failed to calculate team price" });
  }
});

router.post("/location-price", async (req: Request, res: Response) => {
  try {
    const { eventWeight, arcCount, threatFactor, characterValues } = req.body;
    
    const baseValue = (eventWeight || 1) * (arcCount || 1) * (threatFactor || 1);
    const characterContribution = (characterValues || []).reduce(
      (sum: number, cv: { value: number; tieWeight: number }) => 
        sum + (cv.value * (cv.tieWeight || 0.1)),
      0
    );
    
    const locationValue = baseValue + characterContribution;
    
    res.json({
      success: true,
      data: {
        locationValue: Math.round(locationValue * 100) / 100,
        baseValue: Math.round(baseValue * 100) / 100,
        characterContribution: Math.round(characterContribution * 100) / 100,
      }
    });
  } catch (error) {
    console.error("Error calculating location price:", error);
    res.status(500).json({ success: false, error: "Failed to calculate location price" });
  }
});

router.post("/artifact-price", async (req: Request, res: Response) => {
  try {
    const { baseFmv, rarity, power, historicalWeight } = req.body;
    
    if (!baseFmv || typeof baseFmv !== 'number') {
      return res.status(400).json({
        success: false,
        error: "Missing required field: baseFmv (base fair market value)"
      });
    }
    
    const rarityMultiplier = rarity || 1.0;
    const powerMultiplier = power || 1.0;
    const historicalMultiplier = historicalWeight || 1.0;
    
    const totalMultiplier = rarityMultiplier * powerMultiplier * historicalMultiplier;
    const artifactValue = baseFmv * totalMultiplier;
    
    res.json({
      success: true,
      data: {
        baseFmv,
        artifactValue: Math.round(artifactValue * 100) / 100,
        totalMultiplier: Math.round(totalMultiplier * 100) / 100,
        multipliers: {
          rarity: rarityMultiplier,
          power: powerMultiplier,
          historicalWeight: historicalMultiplier,
        },
        formula: 'artifactValue = baseFMV × rarity × power × historicalWeight',
      }
    });
  } catch (error) {
    console.error("Error calculating artifact price:", error);
    res.status(500).json({ success: false, error: "Failed to calculate artifact price" });
  }
});

router.post("/creator-price", async (req: Request, res: Response) => {
  try {
    const { issues } = req.body;
    
    if (!issues || !Array.isArray(issues)) {
      return res.status(400).json({
        success: false,
        error: "Missing required field: issues (array of { issuePrice, creatorImpact })"
      });
    }
    
    const creatorValue = issues.reduce(
      (sum: number, issue: { issuePrice: number; creatorImpact: number }) => 
        sum + (issue.issuePrice * (issue.creatorImpact || 1)),
      0
    );
    
    res.json({
      success: true,
      data: {
        creatorValue: Math.round(creatorValue * 100) / 100,
        issueCount: issues.length,
        formula: 'creatorValue = Σ(issuePrice × creatorImpact)',
      }
    });
  } catch (error) {
    console.error("Error calculating creator price:", error);
    res.status(500).json({ success: false, error: "Failed to calculate creator price" });
  }
});

router.post("/crypto-price", async (req: Request, res: Response) => {
  try {
    const { baseIndex, momentum, volatility } = req.body;
    
    if (!baseIndex) {
      return res.status(400).json({
        success: false,
        error: "Missing required field: baseIndex"
      });
    }
    
    const momentumValue = momentum || 1.0;
    const volatilityValue = Math.max(volatility || 1.0, 0.1);
    
    const cryptoPrice = baseIndex * (momentumValue / volatilityValue);
    
    res.json({
      success: true,
      data: {
        cryptoPrice: Math.round(cryptoPrice * 100) / 100,
        baseIndex,
        momentum: momentumValue,
        volatility: volatilityValue,
        ratio: Math.round((momentumValue / volatilityValue) * 100) / 100,
      }
    });
  } catch (error) {
    console.error("Error calculating crypto price:", error);
    res.status(500).json({ success: false, error: "Failed to calculate crypto price" });
  }
});

router.post("/yield", async (req: Request, res: Response) => {
  try {
    const { tickerVelocity, appearanceRate, franchiseStrength, currentPrice, sharesHeld } = req.body;
    
    const velocityFactor = Math.min((tickerVelocity || 0) / 100, 1.0);
    const appearanceFactor = Math.min((appearanceRate || 0) / 50, 1.0);
    const franchiseFactor = Math.min((franchiseStrength || 0) / 100, 1.0);
    
    const compositeYieldFactor = velocityFactor * 0.4 + appearanceFactor * 0.35 + franchiseFactor * 0.25;
    const yieldPercentage = 0.02 * (1 + compositeYieldFactor * 3);
    
    const positionValue = (currentPrice || 0) * (sharesHeld || 0);
    const annualYield = positionValue * yieldPercentage;
    const quarterlyDividend = annualYield / 4;
    
    res.json({
      success: true,
      data: {
        annualYield: Math.round(annualYield * 100) / 100,
        quarterlyDividend: Math.round(quarterlyDividend * 100) / 100,
        yieldPercentage: Math.round(yieldPercentage * 10000) / 100,
        breakdown: {
          velocityContribution: Math.round(velocityFactor * 0.4 * 1000) / 1000,
          appearanceContribution: Math.round(appearanceFactor * 0.35 * 1000) / 1000,
          franchiseContribution: Math.round(franchiseFactor * 0.25 * 1000) / 1000,
        },
      }
    });
  } catch (error) {
    console.error("Error calculating yield:", error);
    res.status(500).json({ success: false, error: "Failed to calculate yield" });
  }
});

router.post("/options-premium", async (req: Request, res: Response) => {
  try {
    const { underlying, strike, volatility, timeFactorDays, optionType, riskFreeRate, mode } = req.body;
    
    if (!underlying) {
      return res.status(400).json({
        success: false,
        error: "Missing required field: underlying (price)"
      });
    }
    
    const S = underlying;
    const K = strike || underlying;
    const vol = volatility || 0.3;
    const T = (timeFactorDays || 30) / 365;
    const r = riskFreeRate || 0.05;
    const type = optionType || 'call';
    const pricingMode = mode || 'black-scholes';
    
    if (pricingMode === 'simple') {
      const premium = S * Math.sqrt(vol) * Math.sqrt(T);
      const intrinsicValue = type === 'call' ? Math.max(S - K, 0) : Math.max(K - S, 0);
      const contractValue = premium * 100;
      
      res.json({
        success: true,
        data: {
          mode: 'simple',
          premium: Math.round(premium * 100) / 100,
          intrinsicValue: Math.round(intrinsicValue * 100) / 100,
          timeValue: Math.round((premium - intrinsicValue) * 100) / 100,
          contractValue: Math.round(contractValue * 100) / 100,
          breakeven: Math.round((type === 'call' ? K + premium : K - premium) * 100) / 100,
          underlying: S,
          strike: K,
          volatility: vol,
          timeFactorDays: timeFactorDays || 30,
          formula: "premium = underlying × √volatility × √(time/365)",
        }
      });
    } else {
      const normalCDF = (x: number): number => {
        const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741;
        const a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
        const sign = x < 0 ? -1 : 1;
        const absX = Math.abs(x) / Math.sqrt(2);
        const t = 1.0 / (1.0 + p * absX);
        const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX);
        return 0.5 * (1.0 + sign * y);
      };
      
      const normalPDF = (x: number): number => Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
      
      const d1 = (Math.log(S / K) + (r + 0.5 * vol * vol) * T) / (vol * Math.sqrt(T));
      const d2 = d1 - vol * Math.sqrt(T);
      
      let premium: number, delta: number, rho: number;
      
      if (type === 'call') {
        premium = S * normalCDF(d1) - K * Math.exp(-r * T) * normalCDF(d2);
        delta = normalCDF(d1);
        rho = K * T * Math.exp(-r * T) * normalCDF(d2) / 100;
      } else {
        premium = K * Math.exp(-r * T) * normalCDF(-d2) - S * normalCDF(-d1);
        delta = normalCDF(d1) - 1;
        rho = -K * T * Math.exp(-r * T) * normalCDF(-d2) / 100;
      }
      
      const gamma = normalPDF(d1) / (S * vol * Math.sqrt(T));
      const thetaPart1 = -(S * normalPDF(d1) * vol) / (2 * Math.sqrt(T));
      const theta = type === 'call' 
        ? (thetaPart1 - r * K * Math.exp(-r * T) * normalCDF(d2)) / 365
        : (thetaPart1 + r * K * Math.exp(-r * T) * normalCDF(-d2)) / 365;
      const vega = S * Math.sqrt(T) * normalPDF(d1) / 100;
      
      const intrinsicValue = type === 'call' ? Math.max(S - K, 0) : Math.max(K - S, 0);
      const timeValue = premium - intrinsicValue;
      const breakeven = type === 'call' ? K + premium : K - premium;
      const contractValue = premium * 100;
      
      res.json({
        success: true,
        data: {
          mode: 'black-scholes',
          premium: Math.round(premium * 100) / 100,
          intrinsicValue: Math.round(intrinsicValue * 100) / 100,
          timeValue: Math.round(timeValue * 100) / 100,
          contractValue: Math.round(contractValue * 100) / 100,
          breakeven: Math.round(breakeven * 100) / 100,
          greeks: {
            delta: Math.round(delta * 1000) / 1000,
            gamma: Math.round(gamma * 10000) / 10000,
            theta: Math.round(theta * 100) / 100,
            vega: Math.round(vega * 100) / 100,
            rho: Math.round(rho * 100) / 100,
          },
          d1: Math.round(d1 * 1000) / 1000,
          d2: Math.round(d2 * 1000) / 1000,
          underlying: S,
          strike: K,
          volatility: vol,
          riskFreeRate: r,
          timeFactorDays: timeFactorDays || 30,
          optionType: type,
        }
      });
    }
  } catch (error) {
    console.error("Error calculating options premium:", error);
    res.status(500).json({ success: false, error: "Failed to calculate options premium" });
  }
});

router.get("/multipliers", async (req: Request, res: Response) => {
  try {
    res.json({
      success: true,
      data: {
        era: PDF_SPEC_ERA_MULTIPLIERS,
        key: PDF_SPEC_KEY_MULTIPLIERS,
        variant: PDF_SPEC_VARIANT_MULTIPLIERS,
        signature: PDF_SPEC_SIGNATURE_MULTIPLIERS,
        description: "Panel Profits Asset Class Pricing Spec multipliers"
      }
    });
  } catch (error) {
    console.error("Error fetching multipliers:", error);
    res.status(500).json({ success: false, error: "Failed to fetch multipliers" });
  }
});

router.post("/sidekick-price", async (req: Request, res: Response) => {
  try {
    const { parentCharacterValue, dependencyFactor } = req.body;
    
    if (!parentCharacterValue) {
      return res.status(400).json({
        success: false,
        error: "Missing required field: parentCharacterValue"
      });
    }
    
    const dependency = dependencyFactor || 0.3;
    const sidekickValue = parentCharacterValue * dependency;
    
    res.json({
      success: true,
      data: {
        sidekickValue: Math.round(sidekickValue * 100) / 100,
        parentCharacterValue,
        dependencyFactor: dependency,
        formula: 'sidekickValue = parentCharacterValue × dependencyFactor',
      }
    });
  } catch (error) {
    console.error("Error calculating sidekick price:", error);
    res.status(500).json({ success: false, error: "Failed to calculate sidekick price" });
  }
});

router.post("/publisher-token-price", async (req: Request, res: Response) => {
  try {
    const { catalog } = req.body;
    
    if (!catalog || !Array.isArray(catalog)) {
      return res.status(400).json({
        success: false,
        error: "Missing required field: catalog (array of { issuePrice, weight })"
      });
    }
    
    const totalWeight = catalog.reduce((sum: number, c: { weight: number }) => sum + c.weight, 0);
    const weightedSum = catalog.reduce(
      (sum: number, c: { issuePrice: number; weight: number }) => sum + (c.issuePrice * c.weight),
      0
    );
    
    const nav = totalWeight > 0 ? weightedSum / totalWeight : 0;
    
    res.json({
      success: true,
      data: {
        nav: Math.round(nav * 100) / 100,
        catalogSize: catalog.length,
        totalWeight,
        weightedSum: Math.round(weightedSum * 100) / 100,
        formula: 'NAV = Σ(issuePrice × weight) / Σ(weight)',
      }
    });
  } catch (error) {
    console.error("Error calculating publisher token price:", error);
    res.status(500).json({ success: false, error: "Failed to calculate publisher token price" });
  }
});

router.post("/franchise-token-price", async (req: Request, res: Response) => {
  try {
    const { characters, teams, keyIssues } = req.body;
    
    const characterSum = (characters || []).reduce((sum: number, c: { value: number }) => sum + c.value, 0);
    const teamSum = (teams || []).reduce((sum: number, t: { value: number }) => sum + t.value, 0);
    const keyIssueSum = (keyIssues || []).reduce((sum: number, k: { value: number }) => sum + k.value, 0);
    
    const franchiseValue = characterSum + teamSum + keyIssueSum;
    
    res.json({
      success: true,
      data: {
        franchiseValue: Math.round(franchiseValue * 100) / 100,
        breakdown: {
          characters: { count: (characters || []).length, value: Math.round(characterSum * 100) / 100 },
          teams: { count: (teams || []).length, value: Math.round(teamSum * 100) / 100 },
          keyIssues: { count: (keyIssues || []).length, value: Math.round(keyIssueSum * 100) / 100 },
        },
        formula: 'franchiseValue = Σ(characterValues) + Σ(teamValues) + Σ(keyIssueValues)',
      }
    });
  } catch (error) {
    console.error("Error calculating franchise token price:", error);
    res.status(500).json({ success: false, error: "Failed to calculate franchise token price" });
  }
});

router.post("/canonical/batch-populate", async (req: Request, res: Response) => {
  try {
    const { assetIds } = req.body;
    
    if (!assetIds || !Array.isArray(assetIds)) {
      const allAssets = await storage.getAssets();
      const allAssetIds = allAssets.map((a: any) => a.id);
      
      const result = await canonicalPricingService.batchPopulateFromPricingHistory(allAssetIds);
      
      return res.json({
        success: true,
        data: {
          processed: result.processed,
          skipped: result.skipped,
          total: allAssetIds.length,
          scope: 'all_assets',
        }
      });
    }

    const result = await canonicalPricingService.batchPopulateFromPricingHistory(assetIds);
    
    res.json({
      success: true,
      data: {
        processed: result.processed,
        skipped: result.skipped,
        total: assetIds.length,
        scope: 'specified_assets',
      }
    });
  } catch (error) {
    console.error("Error in canonical batch populate:", error);
    res.status(500).json({ success: false, error: "Failed to batch populate canonical pricing" });
  }
});

router.get("/canonical/:assetId", async (req: Request, res: Response) => {
  try {
    const { assetId } = req.params;
    
    const canonicalPricing = await canonicalPricingService.getCanonicalPricing(assetId);
    
    if (!canonicalPricing) {
      return res.status(404).json({ success: false, error: "Asset not found" });
    }
    
    res.json({
      success: true,
      data: canonicalPricing,
    });
  } catch (error) {
    console.error("Error getting canonical pricing:", error);
    res.status(500).json({ success: false, error: "Failed to get canonical pricing" });
  }
});

export default router;
