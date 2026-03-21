/**
 * Crawlbase Scraper — Heritage Auctions Lot Pages
 *
 * Uses Crawlbase static token to scrape Heritage lot pages, which are fully
 * static HTML. Extracts: cert number, sold date, lot title, and image URL.
 * Prices must be provided externally (Heritage locks realized prices behind login).
 *
 * eBay: NOT supported via static token (eBay is fully client-side rendered).
 * Heritage: SUPPORTED — static HTML, clean data extraction.
 *
 * Pipeline: Heritage lot URL → Crawlbase → HTML → cheerio → structured record
 */

import * as cheerio from 'cheerio';

const CRAWLBASE_TOKEN = process.env.CRAWLBASE_API_TOKEN || '';
const CRAWLBASE_API = 'https://api.crawlbase.com/';

export interface HeritageLotData {
  url: string;
  title: string | null;
  certNumber: string | null;
  soldDate: Date | null;
  grade: string | null;
  imageUrl: string | null;
  rawHtml?: never;
}

export class CrawlbaseError extends Error {
  constructor(message: string, public readonly status?: number) {
    super(message);
    this.name = 'CrawlbaseError';
  }
}

/**
 * Fetch a URL via Crawlbase static proxy. Returns raw HTML.
 */
async function crawlPage(targetUrl: string, timeoutMs = 20000): Promise<string> {
  if (!CRAWLBASE_TOKEN) {
    throw new CrawlbaseError('CRAWLBASE_API_TOKEN is not set');
  }

  const apiUrl = `${CRAWLBASE_API}?token=${CRAWLBASE_TOKEN}&url=${encodeURIComponent(targetUrl)}`;
  console.log(`[CRAWLBASE] Fetching: ${targetUrl.slice(0, 100)}`);

  const res = await fetch(apiUrl, { signal: AbortSignal.timeout(timeoutMs) });

  if (!res.ok) {
    const body = await res.text();
    throw new CrawlbaseError(`Crawlbase returned ${res.status}: ${body.slice(0, 200)}`, res.status);
  }

  const html = await res.text();
  if (html.includes('Token is invalid')) {
    throw new CrawlbaseError('Crawlbase token is invalid — check CRAWLBASE_API_TOKEN in secrets', 401);
  }

  console.log(`[CRAWLBASE] Received ${html.length} bytes from ${targetUrl.slice(0, 60)}`);
  return html;
}

/**
 * Extract CGC grade from a Heritage lot title.
 */
function extractGrade(title: string): string | null {
  const gradeMatch = title.match(/CGC\s+(?:NM[+-]?\/?MT\+?\s+)?(\d+\.\d+)/i);
  if (gradeMatch) {
    const grade = gradeMatch[1];
    const valid = [
      '10.0', '9.9', '9.8', '9.6', '9.4', '9.2', '9.0',
      '8.5', '8.0', '7.5', '7.0', '6.5', '6.0', '5.5',
      '5.0', '4.5', '4.0', '3.5', '3.0', '2.5', '2.0',
      '1.8', '1.5', '1.0', '0.5',
    ];
    return valid.includes(grade) ? grade : null;
  }
  return null;
}

/**
 * Parse a Heritage lot page HTML and extract structured data.
 */
function parseHeritageLot(html: string, url: string): HeritageLotData {
  const $ = cheerio.load(html);

  // Title — Heritage uses <h1> or og:title
  const ogTitle = $('meta[property="og:title"]').attr('content') ||
                  $('meta[name="og:title"]').attr('content');
  const h1Title = $('h1').first().text().trim();
  const title = ogTitle?.trim() || h1Title || null;

  // CGC Cert number — appears as "CGC Certification ID" label
  let certNumber: string | null = null;
  const bodyText = $('body').text();
  const certMatch = bodyText.match(/CGC Certification (?:ID|No\.?)[:\s]+(\d{7,12})/i) ||
                    html.match(/CGC Certification (?:ID|No\.?)[:\s]+(\d{7,12})/i);
  if (certMatch) certNumber = certMatch[1];

  // Grade — from title or description
  const grade = title ? extractGrade(title) : null;

  // Sold date — "Sold on Month D, YYYY" or "Sold  Month D, YYYY"
  let soldDate: Date | null = null;
  const dateMatch = bodyText.match(/Sold\s+(?:on\s+)?([A-Z][a-z]+\s+\d{1,2},\s+\d{4})/i) ||
                    html.match(/Sold\s+(?:on\s+)?([A-Z][a-z]+\s+\d{1,2},\s+\d{4})/i);
  if (dateMatch) {
    const parsed = new Date(dateMatch[1]);
    if (!isNaN(parsed.getTime())) soldDate = parsed;
  }

  // Image — Heritage uses dyn1.heritagestatic.com
  let imageUrl: string | null = null;
  const heritageImgMatch = html.match(/https:\/\/dyn\d+\.heritagestatic\.com\/ha\?p=[^"'\s)&]+/);
  if (heritageImgMatch) {
    imageUrl = heritageImgMatch[0] + '&w=850&h=600&it=product';
  } else {
    const ogImage = $('meta[property="og:image"]').attr('content');
    if (ogImage) imageUrl = ogImage;
  }

  return { url, title, certNumber, soldDate, grade, imageUrl };
}

/**
 * Scrape a single Heritage lot page and return structured data.
 */
export async function scrapeHeritageLot(lotUrl: string): Promise<HeritageLotData> {
  const html = await crawlPage(lotUrl);
  return parseHeritageLot(html, lotUrl);
}

/**
 * Scrape multiple Heritage lot pages in sequence with a delay between requests.
 */
export async function scrapeHeritageLots(
  lotUrls: string[],
  delayMs = 1500
): Promise<HeritageLotData[]> {
  const results: HeritageLotData[] = [];

  for (const url of lotUrls) {
    try {
      const data = await scrapeHeritageLot(url);
      results.push(data);
      console.log(`[CRAWLBASE:HERITAGE] ✓ ${data.title?.slice(0, 60)} | cert=${data.certNumber} grade=${data.grade}`);
    } catch (err) {
      console.error(`[CRAWLBASE:HERITAGE] ✗ ${url} — ${(err as Error).message}`);
      results.push({ url, title: null, certNumber: null, soldDate: null, grade: null, imageUrl: null });
    }

    if (delayMs > 0 && url !== lotUrls[lotUrls.length - 1]) {
      await new Promise(r => setTimeout(r, delayMs));
    }
  }

  return results;
}

/**
 * Validate that the Crawlbase static token is functional.
 */
export async function validateCrawlbaseToken(): Promise<{ ok: boolean; reason?: string; tokenLength?: number }> {
  const token = process.env.CRAWLBASE_API_TOKEN;
  if (!token) return { ok: false, reason: 'CRAWLBASE_API_TOKEN is not set' };

  try {
    const testUrl = `${CRAWLBASE_API}?token=${token}&url=${encodeURIComponent('https://httpbin.org/get')}`;
    const res = await fetch(testUrl, { signal: AbortSignal.timeout(12000) });
    const body = await res.text();

    if (body.includes('Token is invalid')) {
      return { ok: false, reason: 'Token is invalid — check your Crawlbase dashboard' };
    }

    return { ok: true, tokenLength: token.length };
  } catch (err) {
    return { ok: false, reason: (err as Error).message };
  }
}
