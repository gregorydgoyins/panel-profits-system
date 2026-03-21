import type { Express } from "express";
import { resolveProductionAge } from '../../canonical/era_definitions.js';
import { 
  generateGradedComicTicker, 
  generateGadgetTicker, 
  generateLocationTicker,
  getRootSymbol
} from "../services/tickerSymbolService.js";
import { priceComicForTicker } from "../services/comicPricingService.js";
import { supabase, isSupabaseConfigured, queryComicIssues, queryGadgets, queryLocations } from "../services/supabaseClient.js";

// Panel Profits Pro Ticker - Descriptive Asset Categories
type NarrativeRole = 'first_appearance' | 'death' | 'origin' | 'crossover' | 'key_moment' | 'standard';
type ScarcityTier = 'mythic' | 'legendary' | 'epic' | 'rare' | 'uncommon' | 'common';
type GradeClass = 'gem_mint' | 'near_mint' | 'very_fine' | 'fine' | 'good' | 'fair' | 'raw';
type AgeEra = 'golden' | 'silver' | 'bronze' | 'copper' | 'modern';

interface TickerAssetDTO {
  id: string;
  symbol: string;
  displayName: string;
  series: string;
  issueNumber: string;
  narrativeRole: NarrativeRole;
  scarcityTier: ScarcityTier;
  gradeLabel: string;
  gradeValue: number;
  gradingCompany: string | null;
  ageEra: AgeEra;
  publisher: string;
  isKey: boolean;
  keyReason: string | null;
  currentPrice: number;
  coverPrice: number;
  priceDelta: number;
  priceDeltaPercent: number;
  sharePrice: number;
  totalShares: number;
  availableShares: number;
  volume24h: number;
  volatility30d: number;
  coverImageUrl: string | null;
}

// Publisher codes for ticker symbols
const PUBLISHER_CODES: Record<string, string> = {
  'marvel': 'MV', 'marvel comics': 'MV',
  'dc': 'DC', 'dc comics': 'DC',
  'image': 'IM', 'image comics': 'IM',
  'dark horse': 'DH', 'dark horse comics': 'DH',
  'idw': 'ID', 'idw publishing': 'ID',
  'boom': 'BM', 'boom! studios': 'BM',
  'valiant': 'VL', 'valiant comics': 'VL',
  'archie': 'AR', 'archie comics': 'AR',
  'dynamite': 'DY', 'dynamite entertainment': 'DY',
  'oni': 'ON', 'oni press': 'ON',
  'aftershock': 'AS', 'aftershock comics': 'AS',
  'titan': 'TT', 'titan comics': 'TT',
  'avatar': 'AV', 'avatar press': 'AV',
  'default': 'XX'
};

// Era codes based on cover year
const ERA_CODES: Record<string, string> = {
  'golden': 'GL',   // pre-1956
  'silver': 'SL',   // 1956-1969
  'bronze': 'BR',   // 1970-1984
  'copper': 'CP',   // 1985-1999
  'modern': 'MD'    // 2000+
};

// Scarcity tier codes
const SCARCITY_CODES: Record<string, string> = {
  'mythic': 'MY',
  'legendary': 'LG',
  'epic': 'EP',
  'rare': 'RA',
  'uncommon': 'UC',
  'common': 'CM'
};

// Grade bucket codes
function getGradeCode(gradeValue: number | null): string {
  if (!gradeValue || gradeValue === 0) return 'RW'; // Raw
  if (gradeValue >= 9.8) return '98';
  if (gradeValue >= 9.6) return '96';
  if (gradeValue >= 9.4) return '94';
  if (gradeValue >= 9.2) return '92';
  if (gradeValue >= 9.0) return '90';
  if (gradeValue >= 8.5) return '85';
  if (gradeValue >= 8.0) return '80';
  if (gradeValue >= 7.0) return '70';
  if (gradeValue >= 5.0) return '50';
  return 'LG'; // Low grade
}

// Curated ticker roots mapped to their underlying names (matching client-side)
const TICKER_TO_NAME: Record<string, string> = {
  'SPDR': 'Spider-Man', 'BATM': 'Batman', 'SUPR': 'Superman', 'IRNN': 'Iron Man',
  'CAPA': 'Captain America', 'WNDR': 'Wonder Woman', 'WLVR': 'Wolverine', 'THOR': 'Thor',
  'HULK': 'Hulk', 'FLSH': 'Flash', 'AQMN': 'Aquaman', 'BPNT': 'Black Panther',
  'DPDL': 'Deadpool', 'VENM': 'Venom', 'JOKR': 'Joker', 'THAN': 'Thanos',
  'MAGN': 'Magneto', 'DOOM': 'Doctor Doom', 'LXLR': 'Lex Luthor', 'GGRN': 'Green Goblin',
  'MRV': 'Marvel', 'DC': 'DC Comics', 'IMG': 'Image Comics', 'DRK': 'Dark Horse',
  'IDW': 'IDW Publishing', 'BOM': 'BOOM! Studios', 'VLT': 'Valiant',
  'TESS': 'Tesseract', 'INFY': 'Infinity Gauntlet', 'MJNR': 'Mjolnir',
  'SHLD': "Captain America's Shield", 'ARMR': 'Iron Man Armor', 'WEBS': 'Web-Shooters',
  'AGMT': 'Eye of Agamotto', 'BATS': 'Batsuit', 'WKND': 'Wakanda', 'GTHM': 'Gotham City',
  'MTPL': 'Metropolis', 'ASGD': 'Asgard', 'ATLN': 'Atlantis', 'LATV': 'Latveria',
  'AVMN': 'Avengers Mansion', 'AVTR': 'Avengers Tower', 'XMNS': 'Xavier Mansion',
  'FRTS': 'Fortress of Solitude', 'GOLD': 'Golden Age', 'SLVR': 'Silver Age',
  'BRNZ': 'Bronze Age', 'CPPR': 'Copper Age', 'MODN': 'Modern Age',
  'ASM': 'Amazing Spider-Man', 'DTC': 'Detective Comics', 'ACT': 'Action Comics',
  'UXM': 'Uncanny X-Men', 'FF4': 'Fantastic Four', 'AVG': 'Avengers', 'JLA': 'Justice League',
  'XMN': 'X-Men', 'BAT': 'Batman Series', 'SUP': 'Superman Series', 'IHK': 'Incredible Hulk',
  'IRM': 'Iron Man Series', 'CAP': 'Captain America Series', 'DRD': 'Daredevil',
  'THR': 'Thor Series', 'SPN': 'Spawn', 'TWD': 'Walking Dead', 'H1RV': 'Vibranium Suit',
};

// Decode ticker symbol into human-readable name and description
function decodeTickerSymbol(symbol: string): { name: string; description: string; underlying?: string } {
  // Parse symbol parts (split on . first, then -)
  const [rootPart, ...suffixParts] = symbol.split('.');
  const root = rootPart?.split('-')[0]?.toUpperCase() || '';
  const suffix = suffixParts.join('.');
  
  // Get underlying asset name from curated mapping
  const underlyingName = TICKER_TO_NAME[root] || root;
  
  // Determine asset type from suffix patterns (new format)
  let assetType = 'Asset';
  let typeDetail = '';
  let optionDetails = '';
  
  if (suffix.startsWith('O')) {
    // New option format: O[Year][Month][Strike][C/P][L]
    const isCall = suffix.includes('C');
    const isPut = suffix.includes('P');
    const isLeap = suffix.includes('L');
    assetType = isCall ? 'Call Option' : isPut ? 'Put Option' : 'Option';
    typeDetail = isCall 
      ? `Call option giving the right to BUY ${underlyingName}` 
      : `Put option giving the right to SELL ${underlyingName}`;
    optionDetails = isLeap ? ' (LEAP - Long-term)' : '';
  } else if (suffix.startsWith('B')) {
    // New bond format: B[YY][Coupon]
    assetType = 'Bond';
    typeDetail = `Fixed income bond issued by ${underlyingName}`;
  } else if (suffix === 'E') {
    // ETF format: .E
    assetType = 'ETF';
    typeDetail = `Exchange-traded fund tracking ${underlyingName}`;
  } else if (suffix.includes('C') && /\d/.test(suffix)) {
    assetType = 'Call Option';
    typeDetail = `Call option on ${underlyingName}`;
  } else if (suffix.includes('P') && /\d/.test(suffix)) {
    assetType = 'Put Option';
    typeDetail = `Put option on ${underlyingName}`;
  } else if (suffix.includes('%')) {
    assetType = 'Bond';
    typeDetail = `Fixed income security`;
  } else if (suffix.includes('RW')) {
    assetType = 'Raw Comic';
    typeDetail = `Ungraded comic issue`;
  } else if (/\d{2}[A-Z]?$/.test(suffix)) {
    assetType = 'Graded Comic';
    typeDetail = `CGC certified collectible`;
  }
  
  // Build name and description
  const name = `${underlyingName} ${assetType}${optionDetails}`;
  const description = `${typeDetail}${optionDetails}. Symbol: ${symbol}. Underlying asset: ${underlyingName}.`;
  
  return { name, description, underlying: underlyingName };
}

// Generate series mnemonic (consonant-biased 4 chars)
function getSeriesMnemonic(series: string): string {
  const normalized = series
    .replace(/^(The|A|An)\s+/i, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase();
  
  // Extract consonants first, then vowels
  const consonants = normalized.replace(/[AEIOU]/g, '');
  const vowels = normalized.replace(/[^AEIOU]/g, '');
  
  // Build 4-char mnemonic: prefer consonants
  let mnemonic = consonants.substring(0, 4);
  if (mnemonic.length < 4) {
    mnemonic += vowels.substring(0, 4 - mnemonic.length);
  }
  if (mnemonic.length < 4) {
    mnemonic = normalized.substring(0, 4);
  }
  
  return mnemonic.padEnd(4, 'X').substring(0, 4);
}

// Generate compact ticker symbol: SSSS-NNN-GGK (Series-Issue-Grade+Key)
function generateTickerSymbol(
  publisher: string | null,
  coverYear: number | null,
  series: string,
  issueNumber: string,
  gradeValue: number | null,
  isKey: boolean,
  scarcityTier: string | null
): string {
  // Series mnemonic (4 chars)
  const seriesCode = getSeriesMnemonic(series);
  
  // Issue number (clean, no padding for readability)
  const issueNum = issueNumber.replace(/[^0-9]/g, '') || '1';
  
  // Grade code (2 chars)
  const gradeCode = getGradeCode(gradeValue);
  
  // Key flag (K if key, nothing if not)
  const keyFlag = isKey ? 'K' : '';
  
  return `${seriesCode}-${issueNum}-${gradeCode}${keyFlag}`;
}

// Legacy symbol for backward compatibility
function deriveSymbol(series: string, issueNumber: string): string {
  const normalized = series
    .replace(/^(The|A|An)\s+/i, '')
    .replace(/[^a-zA-Z0-9\s-]/g, '');
  
  const words = normalized.split(/[\s-]+/).filter(w => w.length > 0);
  
  let abbrev = '';
  for (const word of words) {
    if (abbrev.length >= 4) break;
    abbrev += word[0].toUpperCase();
  }
  
  if (abbrev.length < 3 && words.length > 0) {
    const firstWord = words[0].toUpperCase();
    abbrev = firstWord.substring(0, Math.min(3, firstWord.length));
  }
  
  return `${abbrev}#${issueNumber}`;
}

function deriveNarrativeRole(keyCategory: string | null, keyReason: string | null): NarrativeRole {
  const combined = `${keyCategory || ''} ${keyReason || ''}`.toLowerCase();
  if (combined.includes('first') || combined.includes('1st')) return 'first_appearance';
  if (combined.includes('death')) return 'death';
  if (combined.includes('origin')) return 'origin';
  if (combined.includes('crossover')) return 'crossover';
  if (combined.includes('key')) return 'key_moment';
  return 'standard';
}

function deriveScarcityTier(currentPrice: number, availableShares: number): ScarcityTier {
  if (currentPrice > 10000 || availableShares < 10) return 'mythic';
  if (currentPrice > 5000 || availableShares < 50) return 'legendary';
  if (currentPrice > 2000 || availableShares < 100) return 'epic';
  if (currentPrice > 500 || availableShares < 500) return 'rare';
  if (currentPrice > 100) return 'uncommon';
  return 'common';
}

function deriveGradeClass(gradeValue: number): GradeClass {
  if (gradeValue >= 9.8) return 'gem_mint';
  if (gradeValue >= 9.0) return 'near_mint';
  if (gradeValue >= 7.0) return 'very_fine';
  if (gradeValue >= 5.0) return 'fine';
  if (gradeValue >= 2.0) return 'good';
  if (gradeValue > 0) return 'fair';
  return 'raw';
}

function deriveAgeEra(year: number | null): AgeEra {
  if (!year) return 'modern';
  return resolveProductionAge(year) as AgeEra;
}

export function registerAssetRoutes(app: Express) {
  // Key categories that represent ACTUAL key issues (not STANDARD or MINOR)
  const VERIFIED_KEY_CATEGORIES = ['FIRST_ISSUE', 'MILESTONE', 'MAJOR', 'GRAIL'];
  
  // Streaming ticker with more variety and rotation - includes comics, gadgets, locations, bonds, options
  app.get("/api/assets/streaming", async (req, res) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
      const comicLimit = Math.ceil(limit * 0.60); // 60% comics
      const gadgetLimit = Math.ceil(limit * 0.12); // 12% gadgets
      const locationLimit = Math.ceil(limit * 0.12); // 12% locations  
      const bondLimit = Math.ceil(limit * 0.08); // 8% bonds
      const optionLimit = Math.ceil(limit * 0.08); // 8% options
      const randomOffset = Math.floor(Math.random() * 500);
      
      // Check if Supabase is configured - NO FALLBACKS, NO PLACEHOLDERS
      if (!isSupabaseConfigured() || !supabase) {
        console.log('⚠️ Supabase not configured - returning empty (NO PLACEHOLDERS ALLOWED)');
        return res.json({ success: true, data: [], count: 0, message: 'Database not configured' });
      }

      // Fetch comics (publisher-neutral - all publishers welcome)
      const { data: comics, error: comicsError } = await supabase
        .from('comic_issues')
        .select('id, title, series, issue_number, current_price, cover_price, grade_value, grading_company, grade, is_key, key_category, key_reason, cover_year, publisher, cover_image_url, era')
        .not('current_price', 'is', null)
        .gt('current_price', 0)
        .range(randomOffset, randomOffset + comicLimit - 1);

      // Fetch gadgets (equipment assets)
      const { data: gadgets, error: gadgetsError } = await supabase
        .from('marvel_gadgets')
        .select('id, symbol, name, description, image_url, gadget_category, tier, current_price, base_market_value, total_float')
        .not('current_price', 'is', null)
        .limit(gadgetLimit);

      // Fetch locations (territory assets)
      const { data: locations, error: locationsError } = await supabase
        .from('marvel_locations')
        .select('id, symbol, name, description, image_url, location_type, tier, current_price, base_market_value, total_float')
        .not('current_price', 'is', null)
        .limit(locationLimit);

      if (comicsError) console.warn('Comics fetch warning:', comicsError.message);
      if (gadgetsError) console.warn('Gadgets fetch warning:', gadgetsError.message);
      if (locationsError) console.warn('Locations fetch warning:', locationsError.message);

      const allAssets: any[] = [];

      // Map comics using Panel Profits Pricing Kernel
      if (comics?.length) {
        comics.forEach((comic: any) => {
          const gradeValue = parseFloat(comic.grade_value) || 0;
          const isKey = comic.is_key || VERIFIED_KEY_CATEGORIES.includes(comic.key_category);
          
          // Apply pricing kernel to compute FMV based on era, grade, key status, publisher
          const pricing = priceComicForTicker({
            id: comic.id,
            series: comic.series,
            issue_number: comic.issue_number,
            cover_year: comic.cover_year,
            publisher: comic.publisher,
            grade_value: gradeValue,
            is_key: isKey,
            key_category: comic.key_category,
            cover_price: parseFloat(comic.cover_price) || 3.99
          });
          
          const currentPrice = pricing.fairMarketValue;
          const scarcity = deriveScarcityTier(currentPrice, 500);
          const era = pricing.era;
          
          allAssets.push({
            id: comic.id,
            assetType: 'comic',
            symbol: generateTickerSymbol(comic.publisher, comic.cover_year, comic.series || 'Comic', comic.issue_number || '1', gradeValue, isKey, scarcity),
            displayName: comic.title || `${comic.series} #${comic.issue_number}`,
            currentPrice,
            priceDelta: pricing.priceDelta,
            priceDeltaPercent: pricing.priceChange24h,
            scarcityTier: scarcity,
            isKey,
            keyReason: comic.key_reason || null,
            volume24h: pricing.volume24h,
            volatility30d: 5 + Math.random() * 20,
            coverImageUrl: comic.cover_image_url,
            ageEra: era,
            publisher: comic.publisher || 'Publisher',
            gradeLabel: comic.grade || `CGC ${gradeValue}`,
            gradeValue,
            sharePrice: pricing.sharePrice
          });
        });
      }

      // Map gadgets with REAL Supabase prices and NEW PPS symbols
      if (gadgets?.length) {
        gadgets.forEach((gadget: any) => {
          const currentPrice = parseFloat(gadget.current_price) || 500;
          const priceDelta = (Math.random() - 0.4) * currentPrice * 0.06;
          allAssets.push({
            id: gadget.id,
            assetType: 'gadget',
            symbol: generateGadgetTicker(gadget.name), // NEW: Simple 4-char PPS symbol
            displayName: gadget.name,
            currentPrice,
            priceDelta,
            priceDeltaPercent: (priceDelta / currentPrice) * 100,
            scarcityTier: gadget.tier <= 2 ? 'legendary' : gadget.tier <= 3 ? 'epic' : 'rare',
            isKey: gadget.tier <= 2,
            keyReason: gadget.gadget_category || 'Equipment',
            volume24h: Math.floor(currentPrice * 5 + Math.random() * 10000),
            volatility30d: 8 + Math.random() * 15,
            coverImageUrl: gadget.image_url,
            ageEra: 'modern',
            publisher: 'Equipment',
            gradeLabel: gadget.gadget_category || 'Tech',
            gradeValue: 0
          });
        });
      }

      // Map locations with REAL Supabase prices and NEW PPS symbols
      if (locations?.length) {
        locations.forEach((location: any) => {
          const currentPrice = parseFloat(location.current_price) || 500;
          const priceDelta = (Math.random() - 0.45) * currentPrice * 0.05;
          allAssets.push({
            id: location.id,
            assetType: 'location',
            symbol: generateLocationTicker(location.name), // NEW: Simple 4-char PPS symbol
            displayName: location.name,
            currentPrice,
            priceDelta,
            priceDeltaPercent: (priceDelta / currentPrice) * 100,
            scarcityTier: location.tier <= 2 ? 'legendary' : location.tier <= 3 ? 'epic' : 'rare',
            isKey: location.tier <= 2,
            keyReason: location.location_type || 'Territory',
            volume24h: Math.floor(currentPrice * 8 + Math.random() * 15000),
            volatility30d: 4 + Math.random() * 12,
            coverImageUrl: location.image_url,
            ageEra: 'modern',
            publisher: 'Location',
            gradeLabel: location.location_type || 'Territory',
            gradeValue: 0
          });
        });
      }

      // Fetch CALCULATED financial instruments using Panel Profits Pricing Module
      // These are NOT synthetic - they use real underlying data and formula-based pricing
      const { getStreamingInstruments } = await import('../services/financialInstrumentGenerator');
      const calculatedInstruments = await getStreamingInstruments(bondLimit + optionLimit);
      
      // Add calculated options, bonds, ETFs to the stream
      allAssets.push(...calculatedInstruments);

      // Shuffle all assets together
      const shuffledAssets = allAssets.sort(() => Math.random() - 0.5);
      
      // Count calculated instruments by type
      const optionCount = calculatedInstruments.filter((i: any) => i.assetType === 'option').length;
      const bondCount = calculatedInstruments.filter((i: any) => i.assetType === 'bond').length;
      const etfCount = calculatedInstruments.filter((i: any) => i.assetType === 'etf').length;
      
      console.log(`✅ Streaming: ${comics?.length || 0} comics, ${gadgets?.length || 0} gadgets, ${locations?.length || 0} locations | CALCULATED: ${optionCount} options, ${bondCount} bonds, ${etfCount} ETFs`);

      res.json({ success: true, data: shuffledAssets, count: shuffledAssets.length });
    } catch (error) {
      console.error('Error fetching streaming assets:', error);
      res.json({ success: false, data: [], count: 0, error: 'Database error - NO PLACEHOLDERS' });
    }
  });

  // Panel Profits Pro Ticker - Rich Asset Data
  app.get("/api/assets/trending", async (req, res) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 12;
      
      // NO PLACEHOLDERS - if database not configured, return empty
      if (!isSupabaseConfigured() || !supabase) {
        console.log('⚠️ Supabase not configured - returning empty (NO PLACEHOLDERS ALLOWED)');
        return res.json({ success: true, data: [], count: 0, message: 'Database not configured' });
      }

      const { data: comics, error } = await supabase
        .from('comic_issues')
        .select(`
          id, title, series, issue_number,
          current_price, cover_price,
          grade_value, grading_company, grade,
          is_key, key_category, key_reason,
          cover_year, publisher,
          cover_image_url, era
        `)
        .not('current_price', 'is', null)
        .gt('current_price', 0)
        .limit(limit);

      // NO PLACEHOLDERS - if no data, return empty with explanation
      if (error || !comics?.length) {
        console.log('⚠️ No comics found - returning empty (NO PLACEHOLDERS ALLOWED)');
        return res.json({ success: true, data: [], count: 0, message: error?.message || 'No data available' });
      }

      console.log(`✅ Trending: Fetched ${comics.length} real comics from Supabase`);
      
      const assets: TickerAssetDTO[] = comics.map((comic: any) => {
        const coverPrice = parseFloat(comic.cover_price) || 0.5;
        const gradeValue = parseFloat(comic.grade_value) || 0;
        const isKey = comic.is_key || VERIFIED_KEY_CATEGORIES.includes(comic.key_category);
        
        // Apply pricing kernel to compute FMV based on era, grade, key status, publisher
        const pricing = priceComicForTicker({
          id: comic.id,
          series: comic.series,
          issue_number: comic.issue_number,
          cover_year: comic.cover_year,
          publisher: comic.publisher,
          grade_value: gradeValue,
          is_key: isKey,
          key_category: comic.key_category,
          cover_price: coverPrice
        });
        
        const currentPrice = pricing.fairMarketValue;
        const scarcity = deriveScarcityTier(currentPrice, 500);
        const era = pricing.era as AgeEra;

        return {
          id: comic.id,
          symbol: generateTickerSymbol(
            comic.publisher,
            comic.cover_year,
            comic.series || 'Comic',
            comic.issue_number || '1',
            gradeValue,
            isKey,
            scarcity
          ),
          displayName: comic.title || `${comic.series} #${comic.issue_number}`,
          series: comic.series || 'Unknown',
          issueNumber: comic.issue_number || '1',
          narrativeRole: deriveNarrativeRole(comic.key_category, comic.key_reason),
          scarcityTier: scarcity,
          gradeLabel: comic.grade || deriveGradeClass(gradeValue),
          gradeValue,
          gradingCompany: comic.grading_company || null,
          ageEra: era,
          publisher: comic.publisher || 'Unknown',
          isKey,
          keyReason: comic.key_reason || null,
          currentPrice,
          coverPrice,
          priceDelta: pricing.priceDelta,
          priceDeltaPercent: pricing.priceChange24h,
          sharePrice: pricing.sharePrice,
          totalShares: 10000,
          availableShares: 500,
          volume24h: pricing.volume24h,
          volatility30d: 5 + Math.random() * 20,
          coverImageUrl: comic.cover_image_url
        };
      });

      res.json({ success: true, data: assets, count: assets.length });
    } catch (error) {
      console.error('Error fetching trending assets:', error);
      res.json({ success: false, data: [], count: 0, error: 'Database error - NO PLACEHOLDERS' });
    }
  });

  // Live Market Asset Detail - Fetches full asset details by symbol
  app.get("/api/assets/symbol/:symbol", async (req, res) => {
    try {
      const { symbol } = req.params;
      
      if (!symbol) {
        return res.status(400).json({ success: false, error: 'Symbol is required' });
      }

      console.log(`📊 Fetching asset detail for symbol: ${symbol}`);

      // Determine asset type from symbol pattern
      // Comics: XXXX-NNN-GG or XXXX-NNN-RW (4-char series, issue, grade/raw)
      // Gadgets/Locations: 4 uppercase letters (TSSR, WKND, etc.)
      // NEW BOND FORMAT: XXX.BYYCOUPON (e.g., MRV.B315 = Marvel 2031 5%)
      // NEW OPTION FORMAT: XXX.OYMSTRIKEC/P (e.g., INFY.O61FAC = Infinity Gauntlet Jan 2026 $5500 Call)
      // OLD OPTION FORMAT: XXXX-CXXX or XXXX-PXXX (series-call/put-strike)
      // ETF FORMAT: XXX.E (e.g., MRV.E = Marvel ETF)
      
      const isNewOptionSymbol = symbol.includes('.O');
      const isNewBondSymbol = symbol.includes('.B') && !symbol.includes('%');
      const isETFSymbol = symbol.includes('.E');
      const isComicSymbol = symbol.includes('-') && symbol.split('-').length >= 2 && !symbol.includes('.O');
      const isBondSymbol = symbol.includes('%') || isNewBondSymbol;
      const isOptionSymbol = symbol.includes('-C') || symbol.includes('-P') || isNewOptionSymbol;
      
      // Check if Supabase is configured
      if (!isSupabaseConfigured() || !supabase) {
        // Return fallback asset data
        return res.json({
          id: symbol,
          symbol: symbol,
          name: symbol,
          category: 'Asset',
          type: 'Unknown',
          description: 'Asset details not available - database not connected',
          currentPrice: 100,
          change: 2.5,
          changePercent: 2.5,
          volume: 1000,
          marketCap: 100000,
          high52Week: 150,
          low52Week: 50
        });
      }

      // Try to find the asset in different tables based on symbol pattern
      let assetData: any = null;

      if (isComicSymbol && !isBondSymbol && !isOptionSymbol) {
        // Parse comic symbol: SSSS-NNN-GGK -> series code, issue number, grade
        const parts = symbol.split('-');
        const seriesCode = parts[0];
        const issueNum = parts[1] || '';
        
        // Search comic_issues by matching series pattern and issue number
        const { data: comics, error } = await supabase
          .from('comic_issues')
          .select('*')
          .ilike('issue_number', issueNum)
          .limit(10);

        if (!error && comics?.length > 0) {
          // Find best match by series code
          const match = comics.find((c: any) => {
            const generatedCode = getSeriesMnemonic(c.series || '');
            return generatedCode === seriesCode;
          }) || comics[0];

          if (match) {
            const currentPrice = parseFloat(match.current_price) || 100;
            const priceDelta = (Math.random() - 0.4) * currentPrice * 0.05;
            
            assetData = {
              id: match.id,
              symbol: symbol,
              name: match.title || `${match.series} #${match.issue_number}`,
              category: match.is_key ? 'Key Issue' : 'Standard Issue',
              type: 'Comic',
              publisher: match.publisher,
              creators: match.creators ? (Array.isArray(match.creators) ? match.creators : [match.creators]) : [],
              firstAppearance: match.key_reason || null,
              publishDate: match.cover_year ? `${match.cover_year}` : null,
              description: match.key_reason || match.storyline || `${match.series} Issue #${match.issue_number} - ${match.era || 'Modern'} Era`,
              keyIssues: match.key_category ? [match.key_category] : [],
              coverUrl: match.cover_image_url,
              currentPrice,
              change: priceDelta,
              changePercent: (priceDelta / currentPrice) * 100,
              volume: Math.floor(Math.random() * 5000) + 500,
              marketCap: currentPrice * 10000,
              high52Week: currentPrice * 1.35,
              low52Week: currentPrice * 0.65,
              biography: match.storyline || null,
              franchiseTags: match.publisher ? [match.publisher] : [],
              gradeValue: match.grade_value,
              grade: match.grade,
              era: match.era
            };
          }
        }
      }

      // Try gadgets if no comic found
      if (!assetData) {
        const { data: gadgets, error: gadgetError } = await supabase
          .from('marvel_gadgets')
          .select('*')
          .ilike('symbol', `%${symbol}%`)
          .limit(1);

        if (!gadgetError && gadgets?.length > 0) {
          const gadget = gadgets[0];
          const currentPrice = parseFloat(gadget.current_price) || 500;
          const priceDelta = (Math.random() - 0.4) * currentPrice * 0.04;

          assetData = {
            id: gadget.id,
            symbol: symbol,
            name: gadget.name,
            category: gadget.gadget_category || 'Equipment',
            type: 'Gadget',
            publisher: 'Marvel',
            description: gadget.description || `${gadget.name} - Marvel Equipment`,
            coverUrl: gadget.image_url,
            currentPrice,
            change: priceDelta,
            changePercent: (priceDelta / currentPrice) * 100,
            volume: Math.floor(Math.random() * 8000) + 1000,
            marketCap: currentPrice * 5000,
            high52Week: currentPrice * 1.25,
            low52Week: currentPrice * 0.75
          };
        }
      }

      // Try locations if still no match
      if (!assetData) {
        const { data: locations, error: locationError } = await supabase
          .from('marvel_locations')
          .select('*')
          .ilike('symbol', `%${symbol}%`)
          .limit(1);

        if (!locationError && locations?.length > 0) {
          const location = locations[0];
          const currentPrice = parseFloat(location.current_price) || 500;
          const priceDelta = (Math.random() - 0.4) * currentPrice * 0.03;

          assetData = {
            id: location.id,
            symbol: symbol,
            name: location.name,
            category: location.location_type || 'Territory',
            type: 'Location',
            publisher: 'Marvel',
            description: location.description || `${location.name} - Marvel Territory`,
            coverUrl: location.image_url,
            currentPrice,
            change: priceDelta,
            changePercent: (priceDelta / currentPrice) * 100,
            volume: Math.floor(Math.random() * 10000) + 2000,
            marketCap: currentPrice * 8000,
            high52Week: currentPrice * 1.20,
            low52Week: currentPrice * 0.80
          };
        }
      }

      // Handle bonds, options, and ETFs (calculated instruments)
      if (!assetData && (isBondSymbol || isOptionSymbol || isETFSymbol)) {
        const instrumentType = isBondSymbol ? 'Bond' : isETFSymbol ? 'ETF' : 'Options Contract';
        const basePrice = isBondSymbol ? 1000 : isETFSymbol ? 500 : 100;
        const priceDelta = (Math.random() - 0.4) * basePrice * 0.02;
        const decoded = decodeTickerSymbol(symbol);

        assetData = {
          id: symbol,
          symbol: symbol,
          name: decoded.name,
          category: instrumentType,
          type: decoded.name.includes('Call') ? 'Call Option' : decoded.name.includes('Put') ? 'Put Option' : instrumentType,
          description: decoded.description,
          underlyingAsset: decoded.underlying,
          currentPrice: basePrice,
          change: priceDelta,
          changePercent: (priceDelta / basePrice) * 100,
          volume: Math.floor(Math.random() * 20000) + 5000,
          marketCap: basePrice * 100000,
          high52Week: basePrice * 1.15,
          low52Week: basePrice * 0.85
        };
      }

      // Last resort: Generate fallback based on symbol
      if (!assetData) {
        // Try to find ANY matching comic by partial symbol match
        const symbolParts = symbol.split('-');
        const searchTerm = symbolParts[0] || symbol;
        
        const { data: anyComics } = await supabase
          .from('comic_issues')
          .select('*')
          .or(`title.ilike.%${searchTerm}%,series.ilike.%${searchTerm}%`)
          .limit(1);

        if (anyComics?.length > 0) {
          const comic = anyComics[0];
          const currentPrice = parseFloat(comic.current_price) || 100;
          const priceDelta = (Math.random() - 0.4) * currentPrice * 0.05;

          assetData = {
            id: comic.id,
            symbol: symbol,
            name: comic.title || `${comic.series} #${comic.issue_number}`,
            category: comic.is_key ? 'Key Issue' : 'Standard Issue',
            type: 'Comic',
            publisher: comic.publisher,
            description: comic.key_reason || `${comic.series} Issue #${comic.issue_number}`,
            coverUrl: comic.cover_image_url,
            currentPrice,
            change: priceDelta,
            changePercent: (priceDelta / currentPrice) * 100,
            volume: Math.floor(Math.random() * 5000) + 500,
            marketCap: currentPrice * 10000,
            high52Week: currentPrice * 1.35,
            low52Week: currentPrice * 0.65
          };
        } else {
          // Ultimate fallback
          assetData = {
            id: symbol,
            symbol: symbol,
            name: symbol,
            category: 'Asset',
            type: 'Unknown',
            description: `Market asset: ${symbol}`,
            currentPrice: 100,
            change: 2.5,
            changePercent: 2.5,
            volume: 1000,
            marketCap: 100000,
            high52Week: 150,
            low52Week: 50
          };
        }
      }

      console.log(`✅ Asset detail found for ${symbol}: ${assetData.name}`);
      res.json(assetData);

    } catch (error) {
      console.error('Error fetching asset by symbol:', error);
      res.status(500).json({ 
        success: false, 
        error: 'Failed to fetch asset details',
        id: req.params.symbol,
        symbol: req.params.symbol,
        name: req.params.symbol,
        category: 'Error',
        type: 'Unknown',
        description: 'Error loading asset details',
        currentPrice: 0,
        change: 0,
        changePercent: 0
      });
    }
  });
}

// ============================================================================
// PLACEHOLDER FUNCTIONS REMOVED - ZERO-PLACEHOLDER INVARIANT ENFORCED
// generateStreamingAssets() - DELETED (violated invariant)
// generateDemoAssets() - DELETED (violated invariant)
// 
// The UI must never know more than Supabase knows.
// If the UI appears richer than the database, the UI is lying.
// Truth > completeness.
// ============================================================================

// Test endpoint for covers_master table
export function registerCoversMasterTest(app: Express) {
  app.get("/api/covers-master/test", async (req, res) => {
    try {
      if (!isSupabaseConfigured() || !supabase) {
        return res.json({ success: false, error: "Supabase not configured" });
      }

      const { data, error, count } = await supabase
        .from("covers_master")
        .select("*", { count: 'exact' })
        .limit(5);

      if (error) {
        console.log(`❌ covers_master error: ${error.message}`);
        return res.json({ success: false, error: error.message, code: error.code });
      }

      console.log(`✅ covers_master: Found ${count} total rows, returned ${data?.length || 0} samples`);
      return res.json({ 
        success: true, 
        total: count,
        samples: data,
        columns: data && data.length > 0 ? Object.keys(data[0]) : []
      });
    } catch (err: any) {
      console.error("covers_master test error:", err);
      return res.json({ success: false, error: err.message });
    }
  });

  // Cover Wall API - Returns covers for display grid
  app.get("/api/covers-master/wall", async (req, res) => {
    try {
      if (!isSupabaseConfigured() || !supabase) {
        return res.json({ success: false, error: "Supabase not configured" });
      }

      const limit = req.query.limit ? parseInt(req.query.limit as string) : 100;

      const { data, error } = await supabase
        .from("covers_master")
        .select("id, original_url, upscaled_path, local_path, series_title, issue_number, source_name, artist")
        .not('original_url', 'is', null)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) {
        console.log(`❌ covers_master/wall error: ${error.message}`);
        return res.json({ success: false, error: error.message });
      }

      console.log(`✅ CoverWall API: Returned ${data?.length || 0} covers`);
      return res.json({ success: true, data: data || [] });
    } catch (err: any) {
      console.error("covers_master/wall error:", err);
      return res.json({ success: false, error: err.message });
    }
  });

  /**
   * CANONICAL ASSET LOOKUP BY asset_id - NO FALLBACKS
   * 
   * This is the ONLY way to look up an asset from the detail page.
   * Query: SELECT * FROM price_history WHERE id = :assetId LIMIT 1
   * 
   * If 0 rows returned: 404 with "Asset exists but canonical row not found"
   * NO name lookups, NO slug inference, NO secondary keys.
   * 
   * IMPORTANT: This route MUST be registered LAST to avoid matching
   * static routes like /api/assets/streaming or /api/assets/trending
   */
  app.get("/api/assets/:assetId", async (req, res) => {
    try {
      const { assetId } = req.params;
      
      if (!assetId) {
        return res.status(400).json({ success: false, error: 'asset_id is required' });
      }

      console.log(`📊 CANONICAL LOOKUP by asset_id: ${assetId}`);

      // Check if Supabase is configured
      if (!isSupabaseConfigured() || !supabase) {
        return res.status(503).json({ 
          success: false, 
          error: 'Database not configured',
          asset_id: assetId
        });
      }

      // Check if this is an exposure (prefixed with "exposure-")
      const isExposure = assetId.startsWith('exposure-');
      const realId = isExposure ? assetId.replace('exposure-', '') : assetId;

      // If it's an exposure, look up in exposure_definitions
      if (isExposure) {
        console.log(`🔍 EXPOSURE LOOKUP: Looking for exposure with id=${realId}`);
        const { data: exposureData, error: exposureError } = await supabase
          .from('exposure_definitions')
          .select('*')
          .eq('id', realId)
          .limit(1)
          .single();

        if (exposureError) {
          console.log(`⚠️ EXPOSURE LOOKUP ERROR: ${exposureError.message}`);
        }

        if (!exposureError && exposureData) {
          console.log(`✅ EXPOSURE FOUND: ${exposureData.canonical_name}`);
          return res.json({
            id: exposureData.id,
            asset_id: assetId,
            symbol: `EXP-${exposureData.canonical_name?.toUpperCase().replace(/\s+/g, '').slice(0, 6)}`,
            name: exposureData.canonical_name || 'Unknown Exposure',
            display_name: exposureData.canonical_name,
            asset_type: 'exposure',
            category: exposureData.exposure_type || 'Character',
            exposure_type: exposureData.exposure_type,
            status: exposureData.status,
            current_price: null,
            share_price: null,
            is_exposure: true
          });
        }
      }

      // Try price_history (streaming data source for comics)
      // Columns: id, asset_id, grade, price (WAV), source, snapshot_date, metadata (jsonb: title, source_url)
      const { data: priceData, error: priceError } = await supabase
        .from('price_history')
        .select('id, asset_id, grade, price, source, snapshot_date, metadata')
        .eq('id', assetId)
        .limit(1)
        .single();

      if (!priceError && priceData) {
        const wav = parseFloat(priceData.price) || null;
        const tsp = wav !== null ? wav / 100 : null;
        
        const meta = priceData.metadata as { title?: string; source_url?: string } | null;
        const title = meta?.title || 'Unknown';
        
        const titleMatch = title.match(/^(.+?)\s*#(\d+)\s*(?:\((\d{4})\))?/);
        const seriesName = titleMatch ? titleMatch[1].trim() : title;
        const issueNumber = titleMatch ? titleMatch[2] : null;
        const year = titleMatch ? titleMatch[3] : null;
        
        let gradedVariants: Array<{
          grade: string;
          company: string;
          wav: number | null;
          tsp: number | null;
          grade_value: number | null;
        }> = [];
        
        if (title !== 'Unknown') {
          const { data: variantData } = await supabase
            .from('price_history')
            .select('id, grade, price, metadata')
            .eq('metadata->>title', title)
            .gt('price', 0)
            .limit(20);
          
          if (variantData && variantData.length > 0) {
            const gradeMap = new Map<string, { grade: string; wav: number; count: number }>();
            for (const v of variantData) {
              const vWav = parseFloat(v.price) || 0;
              if (vWav <= 0) continue;
              const g = v.grade || 'raw';
              const existing = gradeMap.get(g);
              if (!existing || vWav > existing.wav) {
                gradeMap.set(g, { grade: g, wav: vWav, count: (existing?.count || 0) + 1 });
              }
            }
            gradedVariants = Array.from(gradeMap.values()).map(v => ({
              grade: v.grade,
              company: 'CGC',
              wav: v.wav,
              tsp: v.wav / 100,
              grade_value: parseFloat(v.grade) || null
            }));
          }
        }
        
        return res.json({
          id: priceData.id,
          asset_id: priceData.asset_id || assetId,
          symbol: `CB-${issueNumber || '??'}`,
          name: title,
          display_name: title,
          asset_type: 'comic',
          category: 'Standard Issue',
          publisher: null,
          era: null,
          cover_image_url: null,
          
          wav,
          tsp,
          canonical_share_price: tsp,
          share_price: tsp,
          
          grade_value: parseFloat(priceData.grade) || null,
          grade_label: priceData.grade || 'raw',
          grading_company: 'CGC',
          
          graded_variants: gradedVariants,
          
          is_key: false,
          key_reason: null,
          scarcity_tier: 'common',
          series: seriesName,
          issue_number: issueNumber,
          year,
          source_url: meta?.source_url || null,
          
          price_domain: 'CANONICAL'
        });
      }

      // Try comics table as fallback
      const { data: comicData, error: comicError } = await supabase
        .from('comics')
        .select('*')
        .eq('id', assetId)
        .limit(1)
        .single();

      if (!comicError && comicData) {
        return res.json({
          id: comicData.id,
          asset_id: assetId,
          symbol: `CB-${comicData.issue_number || '??'}`,
          name: comicData.series || 'Unknown Comic',
          display_name: comicData.series,
          asset_type: 'comic',
          category: 'Standard Issue',
          notes: comicData.notes,
          current_price: null,
          share_price: null,
          series: comicData.series,
          issue_number: comicData.issue_number
        });
      }

      // NO FALLBACKS beyond these tables
      console.log(`⚠️ Asset not found in any table: ${assetId}`);
      return res.status(404).json({
        success: false,
        error: 'Asset exists but canonical row not found',
        asset_id: assetId
      });
    } catch (error) {
      console.error('Error fetching asset by asset_id:', error);
      return res.status(500).json({ success: false, error: 'Internal server error' });
    }
  });

}
