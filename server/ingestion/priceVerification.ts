import { PricingEntry } from './types.js';

const VALID_GRADES = new Set([
  'RAW', '0.5', '1.0', '1.5', '1.8', '2.0', '2.5', '3.0', '3.5',
  '4.0', '4.5', '5.0', '5.5', '6.0', '6.5', '7.0', '7.5',
  '8.0', '8.5', '9.0', '9.2', '9.4', '9.6', '9.8', '10.0',
]);

const GRADE_ALIASES: Record<string, string> = {
  'raw': 'RAW',
  'ungraded': 'RAW',
  'loose': 'RAW',
  'nm': '9.4',
  'nm+': '9.6',
  'nm-': '9.2',
  'vf': '8.0',
  'vf+': '8.5',
  'vf-': '7.5',
  'fn': '6.0',
  'fn+': '6.5',
  'fn-': '5.5',
  'vg': '4.0',
  'vg+': '4.5',
  'vg-': '3.5',
  'gd': '2.0',
  'gd+': '2.5',
  'gd-': '1.5',
  'fr': '1.0',
  'pr': '0.5',
  'mint': '10.0',
  'near mint': '9.4',
  'very fine': '8.0',
  'fine': '6.0',
  'very good': '4.0',
  'good': '2.0',
  'fair': '1.0',
  'poor': '0.5',
};

const PRICE_FLOORS: Record<string, number> = {
  'RAW': 0.25,
  '9.8': 5.00,
  '9.6': 3.00,
  '9.4': 2.00,
  '9.2': 1.50,
  '10.0': 10.00,
};

const MAX_PRICE_BY_ERA: Record<string, number> = {
  golden: 50_000_000,
  silver: 10_000_000,
  bronze: 2_000_000,
  copper: 500_000,
  modern: 100_000,
};

function getEra(year: number): string {
  if (year <= 1956) return 'golden';
  if (year <= 1970) return 'silver';
  if (year <= 1985) return 'bronze';
  if (year <= 1995) return 'copper';
  return 'modern';
}

export function validatePricing(
  pricing: PricingEntry[],
  title: string,
  year: number
): { valid: PricingEntry[]; rejected: number } {
  const valid: PricingEntry[] = [];
  let rejected = 0;

  for (const entry of pricing) {
    const normalized = normalizeGrade(entry.grade);
    if (!normalized) {
      rejected++;
      continue;
    }

    const price = entry.price;
    if (typeof price !== 'number' || isNaN(price) || price < 0) {
      rejected++;
      continue;
    }

    const floor = PRICE_FLOORS[normalized] || 0.10;
    if (price < floor && price > 0) {
      rejected++;
      continue;
    }

    const era = getEra(year || 2000);
    const ceiling = MAX_PRICE_BY_ERA[era] || 100_000;
    if (price > ceiling) {
      rejected++;
      continue;
    }

    if (price === 0) {
      rejected++;
      continue;
    }

    valid.push({
      ...entry,
      grade: normalized,
      price: Math.round(price * 100) / 100,
    });
  }

  const validGrades = valid.map(v => parseFloat(v.grade === 'RAW' ? '0' : v.grade));
  const validPrices = valid.map(v => v.price);

  if (validGrades.length >= 3) {
    const sorted = [...valid].sort((a, b) => {
      const ga = a.grade === 'RAW' ? -1 : parseFloat(a.grade);
      const gb = b.grade === 'RAW' ? -1 : parseFloat(b.grade);
      return ga - gb;
    });

    let inversions = 0;
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].price < sorted[i - 1].price * 0.3) {
        inversions++;
      }
    }

    if (inversions > sorted.length / 2) {
      return { valid: [], rejected: pricing.length };
    }
  }

  return { valid, rejected };
}

function normalizeGrade(grade: string): string | null {
  if (!grade) return null;

  const upper = grade.toUpperCase().trim();
  if (VALID_GRADES.has(upper)) return upper;

  const lower = grade.toLowerCase().trim();
  const alias = GRADE_ALIASES[lower];
  if (alias) return alias;

  const numMatch = grade.match(/(\d+\.?\d*)/);
  if (numMatch) {
    const num = parseFloat(numMatch[1]);
    if (num >= 0 && num <= 10) {
      const rounded = (Math.round(num * 2) / 2).toFixed(1);
      if (VALID_GRADES.has(rounded)) return rounded;
    }
  }

  return null;
}
