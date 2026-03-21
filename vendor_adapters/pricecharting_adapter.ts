import { resolveCulturalEra, resolveStructuralRegime } from '../canonical/era_definitions';
import type { PPCanonicalInstrument, PPPriceObservation } from '../canonical/pp_types';
import type { VendorAdapter } from '../canonical/pp_translation_contract';

// ── VENDOR ADAPTER BOUNDARY ───────────────────────────────────────────────────
// Vendor field names (graded-price, loose-price, sales-volume, consoleName,
// productName, price-in-pennies, release-date, console-name, product-name)
// are ONLY permitted inside this file. Nothing beyond this boundary may reference
// raw vendor field names. All data exits as PPCanonicalInstrument.
// ─────────────────────────────────────────────────────────────────────────────

const GRADE_FIELDS: Array<{ vendorField: string; condition_grade: string }> = [
  { vendorField: 'loose-price',       condition_grade: '0.0' },
  { vendorField: 'cib-price',         condition_grade: '4.0' },
  { vendorField: 'new-price',         condition_grade: '6.0' },
  { vendorField: 'graded-price',      condition_grade: '8.0' },
  { vendorField: 'box-only-price',    condition_grade: '9.2' },
  { vendorField: 'manual-only-price', condition_grade: '9.8' },
];

function extractPublicationYear(raw: Record<string, unknown>): number | null {
  const releaseDate = raw['release-date'] as string | undefined;
  if (releaseDate) {
    const y = new Date(releaseDate).getFullYear();
    if (!isNaN(y)) return y;
  }
  const productName = (raw['product-name'] || raw['productName'] || '') as string;
  const match = productName.match(/\((\d{4})\)/);
  if (match) return parseInt(match[1]);
  return null;
}

function derivePublisher(raw: Record<string, unknown>): string {
  const consoleName = ((raw['console-name'] || raw['consoleName'] || '') as string).toLowerCase();
  if (consoleName.includes('dc') || consoleName.includes('detective comics') || consoleName.includes('all-american')) return 'DC Comics';
  if (consoleName.includes('marvel') || consoleName.includes('timely')) return 'Marvel';
  if (consoleName.includes('fawcett')) return 'Fawcett';
  if (consoleName.includes('quality')) return 'Quality';
  if (consoleName.includes('mlj')) return 'MLJ';
  if (consoleName.includes('fox')) return 'Fox';
  return 'Unknown';
}

function buildPriceObservations(raw: Record<string, unknown>): PPPriceObservation[] {
  return GRADE_FIELDS
    .filter(({ vendorField }) => {
      const val = raw[vendorField];
      return typeof val === 'number' && val > 0;
    })
    .map(({ vendorField, condition_grade }) => ({
      condition_grade,
      observed_price_usd: Math.round((raw[vendorField] as number)) / 100,
      observation_source: 'pricecharting',
    }));
}

export function translatePriceChartingInstrument(raw: Record<string, unknown>): PPCanonicalInstrument & { raw_sale_presence: boolean } {
  const publication_year = extractPublicationYear(raw) ?? 0;

  const graded_price_cents = (raw['graded-price'] as number) || 0;
  const loose_price_cents  = (raw['loose-price']  as number) || 0;
  const sales_volume_raw   = parseInt((raw['sales-volume'] as string) || '0', 10) || 0;

  const authoritative_sale_presence = graded_price_cents > 0;
  const raw_sale_presence           = loose_price_cents > 0;
  const transaction_count           = sales_volume_raw;
  const raw_sale_count              = raw_sale_presence ? transaction_count : 0;

  const price_observations = buildPriceObservations(raw);
  const observed_grade_count = price_observations.length;

  const external_id = String(raw['id'] || raw['productId'] || '');
  const title       = String(raw['product-name'] || raw['productName'] || '');

  return {
    external_instrument_id:   external_id,
    publication_year,
    title,
    publisher:                 derivePublisher(raw),
    authoritative_sale_presence,
    raw_sale_count,
    transaction_count,
    observed_grade_count,
    price_observations,
    productionAge:             resolveProductionAge(publication_year),
    structuralApproximation:   publication_year < 1938,
    raw_sale_presence,
  };
}

export const PriceChartingAdapter: VendorAdapter = {
  translateInstrument: (raw: unknown) =>
    translatePriceChartingInstrument(raw as Record<string, unknown>),
};

// ── END VENDOR ADAPTER BOUNDARY ───────────────────────────────────────────────
