/**
 * Cover Browser Service
 * 
 * Fetches comic book cover images from coverbrowser.com
 * URL pattern: https://www.coverbrowser.com/image/{series-slug}/{issue}-1.jpg
 */

const BASE_URL = 'https://www.coverbrowser.com';

/**
 * Convert series name to URL slug
 */
function seriesNameToSlug(series: string): string {
  return series
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim();
}

/**
 * Get cover URL for a comic issue
 */
export function getCoverUrl(series: string, issueNumber: number | string): string {
  const slug = seriesNameToSlug(series);
  const issue = typeof issueNumber === 'string' ? parseInt(issueNumber, 10) || 1 : issueNumber;
  return `${BASE_URL}/image/${slug}/${issue}-1.jpg`;
}

/**
 * Get list of available series from Cover Browser
 */
export async function fetchAvailableSeries(): Promise<string[]> {
  try {
    const response = await fetch(`${BASE_URL}/covers`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; PPiB/1.0)' }
    });
    
    if (!response.ok) return [];
    
    const html = await response.text();
    const seriesMatches = html.match(/href="\/covers\/([^"]+)"/g) || [];
    
    return seriesMatches
      .map(m => m.replace('href="/covers/', '').replace('"', ''))
      .filter(s => s && !s.includes('/'));
  } catch (error) {
    console.error('[CoverBrowser] Error fetching series:', error);
    return [];
  }
}

/**
 * Check if a cover exists for a given series/issue
 */
export async function checkCoverExists(series: string, issueNumber: number | string): Promise<boolean> {
  try {
    const url = getCoverUrl(series, issueNumber);
    const response = await fetch(url, { method: 'HEAD' });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Get covers for a series (up to maxIssues)
 */
export async function getSeriesCovers(series: string, maxIssues: number = 10): Promise<string[]> {
  const covers: string[] = [];
  
  for (let i = 1; i <= maxIssues; i++) {
    const url = getCoverUrl(series, i);
    covers.push(url);
  }
  
  return covers;
}

/**
 * Common series slug mappings for major comics
 */
export const SERIES_SLUGS: Record<string, string> = {
  'Action Comics': 'action-comics',
  'Detective Comics': 'detective-comics',
  'Amazing Spider-Man': 'amazing-spider-man',
  'Fantastic Four': 'fantastic-four',
  'X-Men': 'x-men',
  'Batman': 'batman',
  'Superman': 'superman',
  'Wonder Woman': 'wonder-woman',
  'The Flash': 'flash',
  'Green Lantern': 'green-lantern',
  'Justice League': 'justice-league',
  'Avengers': 'avengers',
  'Captain America': 'captain-america',
  'Iron Man': 'iron-man',
  'Thor': 'thor',
  'Hulk': 'incredible-hulk',
  'Daredevil': 'daredevil',
  'Wolverine': 'wolverine',
  'Spawn': 'spawn',
  'Walking Dead': 'walking-dead',
  'Teenage Mutant Ninja Turtles': 'teenage-mutant-ninja-turtles',
};

/**
 * Get cover URL using known slug mapping or auto-generated
 */
export function getKnownCoverUrl(series: string, issueNumber: number | string): string {
  const knownSlug = SERIES_SLUGS[series];
  const slug = knownSlug || seriesNameToSlug(series);
  const issue = typeof issueNumber === 'string' ? parseInt(issueNumber, 10) || 1 : issueNumber;
  return `${BASE_URL}/image/${slug}/${issue}-1.jpg`;
}
