import {
  IngestionCandidate,
  GradeLattice,
  ShieldVerdict,
} from '../../shared/types/ingestion';
import {
  UnpriceableError,
  PublisherRejectedError,
  IngestionError,
} from './errors';

import allowlistData from '../../canon/ingestion/SERIES_ALLOWLIST.json';

const ALLOWED_PUBLISHERS = new Set(
  [...new Set(allowlistData.series.map((s: { publisher: string }) => s.publisher))]
);

const rejectionCounts: Record<string, number> = {};

function trackRejection(reason: string): void {
  rejectionCounts[reason] = (rejectionCounts[reason] || 0) + 1;
}

export function getRejectionCounts(): Record<string, number> {
  return { ...rejectionCounts };
}

export function resetRejectionCounts(): void {
  for (const key of Object.keys(rejectionCounts)) {
    delete rejectionCounts[key];
  }
}

function reject(candidate: IngestionCandidate, reason: string): ShieldVerdict {
  trackRejection(reason);
  console.log(`[SHIELD:REJECT] ${candidate.productName} — ${reason}`);
  return { accepted: false, reason, candidate };
}

function accept(candidate: IngestionCandidate, log = false): ShieldVerdict {
  if (log) console.log(`[SHIELD:ACCEPT] ${candidate.productName}`);
  return { accepted: true, reason: 'passed', candidate };
}

export function validatePublisher(publisher: string, candidate: IngestionCandidate): ShieldVerdict {
  if (!ALLOWED_PUBLISHERS.has(publisher)) {
    const verdict = reject(candidate, `Publisher not in allowlist: ${publisher}`);
    throw new PublisherRejectedError(
      `Publisher "${publisher}" is not in the 7-publisher allowlist`,
      { publisher, allowedPublishers: [...ALLOWED_PUBLISHERS] }
    );
  }
  return accept(candidate);
}

export function validateGradeLattice(lattice: GradeLattice, candidate: IngestionCandidate): ShieldVerdict {
  const pricedGrades = lattice.grades.filter((g) => g.priceCents > 0).length;
  if (pricedGrades < 2) {
    const verdict = reject(candidate, `Unpriceable: only ${pricedGrades} grade(s) with price > 0`);
    throw new UnpriceableError(
      `Only ${pricedGrades} grade(s) have prices > 0, minimum 2 required`,
      { pricedGrades, priceChartingId: lattice.priceChartingId }
    );
  }
  return accept(candidate);
}

export function validateProductName(productName: string, candidate: IngestionCandidate): ShieldVerdict {
  const parsed = parseProductNameFields(productName);

  if (!parsed) {
    const verdict = reject(candidate, `Unparseable product name: ${productName}`);
    throw new IngestionError(
      `Cannot parse product name: ${productName}`,
      'PARSE_FAILED',
      { productName }
    );
  }

  const currentYear = new Date().getFullYear();

  if (parsed.year !== null) {
    if (parsed.year < 1938) {
      const verdict = reject(candidate, `Year ${parsed.year} is before 1938`);
      throw new IngestionError(
        `Year ${parsed.year} is before the earliest comic book year (1938)`,
        'INVALID_YEAR',
        { year: parsed.year, productName }
      );
    }
    if (parsed.year > currentYear + 1) {
      const verdict = reject(candidate, `Year ${parsed.year} is in the future`);
      throw new IngestionError(
        `Year ${parsed.year} exceeds maximum allowed year (${currentYear + 1})`,
        'INVALID_YEAR',
        { year: parsed.year, productName }
      );
    }
  }

  if (!parsed.issueNumber) {
    const verdict = reject(candidate, `No issue number found in: ${productName}`);
    throw new IngestionError(
      `No issue number could be extracted from product name: ${productName}`,
      'MISSING_ISSUE_NUMBER',
      { productName }
    );
  }

  return accept(candidate);
}

function parseProductNameFields(name: string): { series: string; issueNumber: string; year: number | null } | null {
  if (!name || name.trim().length === 0) return null;

  const issueMatch = name.match(/#(\d+[\w]*)/);
  const issueNumber = issueMatch ? issueMatch[1] : '';

  const yearMatch = name.match(/\((\d{4})\)/);
  const year = yearMatch ? parseInt(yearMatch[1]) : null;

  let series = name
    .replace(/#\d+[\w]*/g, '')
    .replace(/\(\d{4}\)/g, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/\([^)]*\)/g, '')
    .trim();

  if (!series && !issueNumber) return null;

  return { series, issueNumber, year };
}

export function extractVariantKey(productName: string): string {
  const patterns = [
    /\[([^\]]+)\]/,
    /\((Cover\s+[A-Z](?:\s*[-–]\s*[^)]*)?)\)/i,
    /\((Newsstand(?:\s+[^)]*)?)\)/i,
    /\((\d+(?:st|nd|rd|th)\s+Print(?:ing)?(?:\s+[^)]*)?)\)/i,
    /\((Second\s+Print(?:ing)?(?:\s+[^)]*)?)\)/i,
    /\((Third\s+Print(?:ing)?(?:\s+[^)]*)?)\)/i,
    /\((Variant(?:\s+[^)]*)?)\)/i,
    /\((Virgin(?:\s+[^)]*)?)\)/i,
    /\((Foil(?:\s+[^)]*)?)\)/i,
    /\((Sketch(?:\s+[^)]*)?)\)/i,
    /\((Lenticular(?:\s+[^)]*)?)\)/i,
    /\((Chromium(?:\s+[^)]*)?)\)/i,
    /\((Hologram(?:\s+[^)]*)?)\)/i,
    /\((SDCC(?:\s+[^)]*)?)\)/i,
    /\((NYCC(?:\s+[^)]*)?)\)/i,
    /\((Convention(?:\s+[^)]*)?)\)/i,
    /\((Exclusive(?:\s+[^)]*)?)\)/i,
    /\((Incentive(?:\s+[^)]*)?)\)/i,
    /\((Glow(?:\s+[^)]*)?)\)/i,
    /\((\d+:\d+(?:\s+[^)]*)?)\)/i,
    /\((Direct(?:\s+Edition)?)\)/i,
  ];

  for (const pattern of patterns) {
    const match = productName.match(pattern);
    if (match) {
      return match[1]
        .trim()
        .toLowerCase()
        .replace(/\s+/g, '-');
    }
  }

  return 'standard';
}

export function validateCandidate(candidate: IngestionCandidate): ShieldVerdict {
  const allowlistEntry = allowlistData.series.find(
    (s: { slug: string }) => s.slug === candidate.workSlug
  );
  const publisher = allowlistEntry?.publisher || '';

  try {
    validatePublisher(publisher, candidate);
  } catch (err) {
    if (err instanceof PublisherRejectedError) {
      return { accepted: false, reason: err.message, candidate };
    }
    throw err;
  }

  try {
    validateProductName(candidate.productName, candidate);
  } catch (err) {
    if (err instanceof IngestionError) {
      return { accepted: false, reason: err.message, candidate };
    }
    throw err;
  }

  const lattice: GradeLattice = {
    variantId: '',
    priceChartingId: candidate.priceChartingId,
    grades: candidate.grades,
    isPriceable: candidate.grades.filter((g) => g.priceCents > 0).length >= 2,
  };

  try {
    validateGradeLattice(lattice, candidate);
  } catch (err) {
    if (err instanceof UnpriceableError) {
      return { accepted: false, reason: err.message, candidate };
    }
    throw err;
  }

  return accept(candidate, true);
}
