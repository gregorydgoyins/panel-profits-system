import type { SaleRecordCandidate } from '../../../shared/types/ingestion';
import { matchVariant } from './variantMatcher';

const APP_ID = process.env.EBAY_APP_ID || '';
const CERT_ID = process.env.EBAY_CERT_ID || '';

const IS_SANDBOX = APP_ID.includes('-SBX-');
const API_BASE = IS_SANDBOX
  ? 'https://api.sandbox.ebay.com'
  : 'https://api.ebay.com';

const OAUTH_URL = `${API_BASE}/identity/v1/oauth2/token`;
const BROWSE_URL = `${API_BASE}/buy/browse/v1/item_summary/search`;
const OAUTH_SCOPE = 'https://api.ebay.com/oauth/api_scope';

let _tokenCache: { token: string; expiresAt: number } | null = null;

async function getOAuthToken(): Promise<string> {
  if (_tokenCache && Date.now() < _tokenCache.expiresAt) {
    return _tokenCache.token;
  }

  if (!APP_ID || !CERT_ID) {
    throw new Error('EBAY_APP_ID and EBAY_CERT_ID must be set in environment');
  }

  const credentials = Buffer.from(`${APP_ID}:${CERT_ID}`).toString('base64');

  const res = await fetch(OAUTH_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: `grant_type=client_credentials&scope=${encodeURIComponent(OAUTH_SCOPE)}`,
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`eBay OAuth failed (${res.status}): ${body}`);
  }

  const data = await res.json() as { access_token: string; expires_in: number };
  _tokenCache = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in - 60) * 1000,
  };

  console.log(`[EBAY] OAuth token acquired (env=${IS_SANDBOX ? 'SANDBOX' : 'PRODUCTION'}, expires_in=${data.expires_in}s)`);
  return _tokenCache.token;
}

interface EbayItemSummary {
  itemId: string;
  title: string;
  price?: { value: string; currency: string };
  itemEndDate?: string;
  itemWebUrl?: string;
  image?: { imageUrl?: string };
  additionalImages?: Array<{ imageUrl?: string }>;
}

function extractGrade(title: string): string | null {
  const gradeMatch = title.match(/CGC\s+([\d.]+)/i);
  if (gradeMatch) {
    const grade = gradeMatch[1];
    const valid = [
      '10.0','9.9','9.8','9.6','9.4','9.2','9.0',
      '8.5','8.0','7.5','7.0','6.5','6.0','5.5',
      '5.0','4.5','4.0','3.5','3.0','2.5','2.0',
      '1.8','1.5','1.0','0.5',
    ];
    return valid.includes(grade) ? grade : null;
  }
  if (/\bRAW\b/i.test(title)) return 'RAW';
  return null;
}

function extractCertNumber(title: string): string | undefined {
  const certMatch = title.match(/(?:cert|#|cgc)\s*(?:no\.?\s*)?(\d{7,10})/i);
  return certMatch ? certMatch[1] : undefined;
}

function scoreConfidence(item: EbayItemSummary, grade: string | null, certNumber?: string): number {
  let score = 100;
  if (!certNumber) score -= 20;
  if (!grade) score -= 30;
  if (!item.image?.imageUrl) score -= 10;
  if (!item.itemEndDate) score -= 5;
  return Math.max(0, score);
}

export async function fetchEbaySales(options: {
  grade?: string;
  limit?: number;
  searchQuery?: string;
}): Promise<SaleRecordCandidate[]> {
  const { grade, limit = 50, searchQuery = 'CGC comic' } = options;

  if (!APP_ID || !CERT_ID) {
    throw new Error('EBAY_APP_ID and EBAY_CERT_ID must be set in environment');
  }

  const token = await getOAuthToken();

  const gradeFilter = grade ? ` CGC ${grade}` : ' CGC';
  const q = `${searchQuery}${gradeFilter}`;

  const params = new URLSearchParams({
    q,
    limit: String(Math.min(limit, 200)),
    filter: 'soldItems:true,categoryIds:{63}',
    fieldgroups: 'MATCHING_ITEMS',
  });

  const url = `${BROWSE_URL}?${params}`;
  console.log(`[EBAY] Fetching: ${url}`);

  const res = await fetch(url, {
    headers: {
      'Authorization': `Bearer ${token}`,
      'X-EBAY-C-MARKETPLACE-ID': 'EBAY_US',
      'Content-Type': 'application/json',
    },
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`eBay Browse API failed (${res.status}): ${body}`);
  }

  const data = await res.json() as { itemSummaries?: EbayItemSummary[]; total?: number };
  const items = data.itemSummaries ?? [];
  console.log(`[EBAY] Retrieved ${items.length} items (total=${data.total ?? 'unknown'})`);

  const candidates: SaleRecordCandidate[] = [];

  for (const item of items) {
    const variantId = await matchVariant(item.title);

    if (!variantId) {
      console.log(`[EBAY:NO_MATCH] ${item.title.slice(0, 80)}`);
      continue;
    }

    const parsedGrade = extractGrade(item.title);
    const certNumber = extractCertNumber(item.title);

    if (!item.price?.value) {
      console.log(`[EBAY:SKIP] No price — ${item.title.slice(0, 60)}`);
      continue;
    }

    const priceCents = Math.round(parseFloat(item.price.value) * 100);
    if (priceCents <= 0) continue;

    const soldAt = item.itemEndDate
      ? new Date(item.itemEndDate)
      : new Date();

    const imageUrl = item.image?.imageUrl ?? item.additionalImages?.[0]?.imageUrl;
    const confidence = scoreConfidence(item, parsedGrade, certNumber);

    candidates.push({
      variantId,
      grade: parsedGrade ?? 'RAW',
      certNumber,
      priceCents,
      soldAt,
      venue: 'EBAY',
      sourceUrl: item.itemWebUrl ?? `https://www.ebay.com/itm/${item.itemId}`,
      imageUrl,
      confidenceScore: confidence,
    });
  }

  return candidates;
}

export function getMockSaleCandidates(variantIds: string[]): SaleRecordCandidate[] {
  if (variantIds.length < 3) {
    throw new Error('getMockSaleCandidates requires at least 3 real variant IDs');
  }

  return [
    {
      variantId: variantIds[0],
      grade: '9.8',
      certNumber: 'MOCK-0001',
      priceCents: 45000,
      soldAt: new Date('2025-10-15'),
      venue: 'EBAY',
      sourceUrl: 'https://www.ebay.com/itm/mock-0001',
      imageUrl: undefined,
      confidenceScore: 100,
    },
    {
      variantId: variantIds[1],
      grade: '9.6',
      certNumber: undefined,
      priceCents: 12000,
      soldAt: new Date('2025-11-02'),
      venue: 'EBAY',
      sourceUrl: 'https://www.ebay.com/itm/mock-0002',
      imageUrl: undefined,
      confidenceScore: 80,
    },
    {
      variantId: variantIds[2],
      grade: '9.8',
      certNumber: 'MOCK-0003',
      priceCents: 0,
      soldAt: new Date('2030-01-01'),
      venue: 'HERITAGE',
      sourceUrl: 'https://comics.ha.com/itm/mock-0003',
      imageUrl: undefined,
      confidenceScore: 100,
    },
  ];
}
