import { resolveCulturalEra, resolveStructuralRegime } from '../canonical/era_definitions';
import type { PPCanonicalInstrument } from '../canonical/pp_types';
import type { PPAuctionObservation } from '../canonical/pp_types';
import type { VendorAdapter } from '../canonical/pp_translation_contract';

// ── VENDOR ADAPTER BOUNDARY ───────────────────────────────────────────────────
// This is the ONLY file permitted to reference Heritage Auctions raw field names.
// Raw lot field names (lotIdNumber, cSalePrice, cCurrentBid, cGrader, cGrade,
// lotTitle, saleDate, lotDescription, cCertNumber, cDefects, saleEventTitle,
// realizedPrice, hammerPrice) are permitted ONLY inside this file.
// Nothing exits as vendor fields — only PPCanonicalInstrument and PPAuctionObservation.
// ─────────────────────────────────────────────────────────────────────────────

const CGC_GRADE_PATTERN  = /CGC\s+(?:[A-Z]+\/?\s*)?(\d+(?:\.\d+)?)/i;
const CBCS_GRADE_PATTERN = /CBCS\s+(?:[A-Z]+\/?\s*)?(\d+(?:\.\d+)?)/i;
const PGFG_GRADE_PATTERN = /PGFG?\s+(?:[A-Z]+\/?\s*)?(\d+(?:\.\d+)?)/i;
const YEAR_IN_TITLE      = /\b(18\d{2}|19[0-3]\d)\b/;
const PRICE_PATTERN      = /\$([\d,]+(?:\.\d{2})?)/;

type GradeAuthority = 'CGC' | 'CBCS' | null;

interface ParsedGrade {
  numerical_grade: string;
  grade_authority: GradeAuthority;
  restoration_flag: boolean;
}

function parseGradeFromText(text: string): ParsedGrade | null {
  const cgcMatch  = text.match(CGC_GRADE_PATTERN);
  if (cgcMatch) {
    const restorationFlag =
      /CGC\s+(?:R|Resto|Restored|Conserved|Modified|Qualified)/i.test(text);
    return {
      numerical_grade: cgcMatch[1],
      grade_authority: 'CGC',
      restoration_flag: restorationFlag,
    };
  }

  const cbcsMatch = text.match(CBCS_GRADE_PATTERN);
  if (cbcsMatch) {
    const restorationFlag = /CBCS\s+(?:R|Resto|Restored)/i.test(text);
    return {
      numerical_grade: cbcsMatch[1],
      grade_authority: 'CBCS',
      restoration_flag: restorationFlag,
    };
  }

  const pgfgMatch = text.match(PGFG_GRADE_PATTERN);
  if (pgfgMatch) {
    return {
      numerical_grade: pgfgMatch[1],
      grade_authority: null,
      restoration_flag: false,
    };
  }

  return null;
}

function extractYearFromTitle(title: string): number | null {
  const match = title.match(YEAR_IN_TITLE);
  if (match) return parseInt(match[1]);
  return null;
}

function parsePriceCents(raw: unknown): number {
  if (typeof raw === 'number') return Math.round(raw * 100);
  if (typeof raw === 'string') {
    const m = raw.replace(/,/g, '').match(/[\d.]+/);
    if (m) return Math.round(parseFloat(m[0]) * 100);
  }
  return 0;
}

function normalizeSaleDate(raw: unknown): string | null {
  if (!raw) return null;
  const s = String(raw).trim();
  const d = new Date(s);
  if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  return s || null;
}

function derivePublisherFromTitle(title: string): string {
  const lc = title.toLowerCase();
  if (/detective comics|dc comics|action comics|adventure comics|more fun|new fun|new adventure|superman|batman|all-american/i.test(lc)) return 'DC Comics';
  if (/marvel|timely|human torch|captain america|namor|whizzer/i.test(lc)) return 'Marvel / Timely';
  if (/fawcett|captain marvel|whiz comics/i.test(lc)) return 'Fawcett';
  if (/quality|feature|hit comics|smash comics/i.test(lc)) return 'Quality';
  if (/mlj|pep comics|blue ribbon|top-notch|zip comics/i.test(lc)) return 'MLJ';
  if (/fox feature|mystery men|weird comics|fantastic|blue beetle/i.test(lc)) return 'Fox';
  if (/famous funnies|funnies on parade|new funnies/i.test(lc)) return 'Eastern Color';
  return 'Unknown';
}

export interface HeritageLotCanonical extends PPCanonicalInstrument {
  auction_observation: PPAuctionObservation;
  grade_authority: GradeAuthority;
  numerical_grade: string | null;
  restoration_flag: boolean;
  lot_id: string;
  sale_date: string | null;
}

export function translateHeritageLot(rawLot: Record<string, unknown>): HeritageLotCanonical | null {
  // Vendor field extraction — contained to this block only
  const lotId        = String(rawLot['lotIdNumber'] || rawLot['lot_id'] || rawLot['id'] || '');
  const lotTitle     = String(rawLot['lotTitle'] || rawLot['title'] || rawLot['description'] || '');
  const rawPrice     = rawLot['cSalePrice'] || rawLot['realizedPrice'] || rawLot['hammerPrice'] || rawLot['price'] || 0;
  const rawDate      = rawLot['saleDate'] || rawLot['sale_date'] || rawLot['date'] || null;
  const rawGrader    = rawLot['cGrader'] || rawLot['grader'] || '';
  const rawGrade     = rawLot['cGrade'] || rawLot['grade'] || '';
  const rawDefects   = String(rawLot['cDefects'] || rawLot['defects'] || '');
  const rawYear      = rawLot['year'] || rawLot['publication_year'] || null;
  // ── End vendor field extraction ──

  const price_cents = parsePriceCents(rawPrice);
  if (price_cents <= 0) return null;

  const price_usd = price_cents / 100;

  // Grade resolution: prefer explicit grader/grade fields, fall back to title parse
  let gradeInfo: ParsedGrade | null = null;
  if (rawGrader && rawGrade) {
    const authority = /cgc/i.test(String(rawGrader))  ? 'CGC'
                    : /cbcs/i.test(String(rawGrader)) ? 'CBCS'
                    : null;
    const restorationFlag = /resto|conserved|modified|qualified/i.test(rawDefects);
    gradeInfo = {
      numerical_grade: String(rawGrade),
      grade_authority: authority as GradeAuthority,
      restoration_flag: restorationFlag,
    };
  } else {
    gradeInfo = parseGradeFromText(lotTitle);
  }

  // Only authoritative (graded) lots enter the pipeline
  if (!gradeInfo || !gradeInfo.grade_authority) return null;

  // Reject non-Universal/non-SS grades per PP canonical rules
  if (gradeInfo.restoration_flag) return null;

  const publication_year: number =
    rawYear ? parseInt(String(rawYear)) :
    extractYearFromTitle(lotTitle) ?? 0;

  if (!publication_year || publication_year < 1880 || publication_year > 1970) return null;

  const sale_date  = normalizeSaleDate(rawDate);
  const productionAge = resolveProductionAge(publication_year);
  const publisher  = derivePublisherFromTitle(lotTitle);

  const auction_observation: PPAuctionObservation = {
    condition_grade:        gradeInfo.numerical_grade,
    observed_price_usd:     price_usd,
    observation_source:     'heritage',
    observation_type:       'event',
    observation_timestamp:  sale_date ? new Date(sale_date) : new Date(),
    source_type:            'auction',
    auction_house:          'Heritage Auctions',
    buyer_premium_included: true,
    lot_id:                 lotId,
    sale_date:              sale_date ?? undefined,
  };

  return {
    external_instrument_id:   lotId,
    publication_year,
    title:                    lotTitle,
    publisher,
    authoritative_sale_presence: true,
    raw_sale_count:           0,
    transaction_count:        1,
    observed_grade_count:     1,
    price_observations:       [auction_observation],
    productionAge,
    structuralApproximation:  publication_year < 1938,
    grade_authority:          gradeInfo.grade_authority,
    numerical_grade:          gradeInfo.numerical_grade,
    restoration_flag:         gradeInfo.restoration_flag,
    lot_id:                   lotId,
    sale_date,
    auction_observation,
  };
}

export const HeritageAdapter: VendorAdapter = {
  translateInstrument: (raw: unknown) => {
    const result = translateHeritageLot(raw as Record<string, unknown>);
    if (!result) throw new Error('Heritage lot failed qualification (no grade authority or zero price)');
    return result;
  },
};

// ── END VENDOR ADAPTER BOUNDARY ───────────────────────────────────────────────
