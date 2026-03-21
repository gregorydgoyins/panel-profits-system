import crypto from 'crypto';

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Safari/605.1.15',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
];

interface RateLimitConfig {
  requestsPerMinute: number;
  minDelayMs: number;
  maxDelayMs: number;
}

interface IngestionResult {
  success: boolean;
  imageId?: string;
  error?: string;
  retryable: boolean;
}

interface IngestionFailure {
  sourceUrl: string;
  sourceDomain: string;
  error: string;
  attemptCount: number;
  lastAttemptAt: Date;
  retryable: boolean;
}

const domainRateLimits: Map<string, { lastRequest: number; requestCount: number }> = new Map();
const ingestionFailures: IngestionFailure[] = [];

const DEFAULT_RATE_LIMIT: RateLimitConfig = {
  requestsPerMinute: 10,
  minDelayMs: 1000,
  maxDelayMs: 5000,
};

const DOMAIN_RATE_LIMITS: Record<string, RateLimitConfig> = {
  'heritage.com': { requestsPerMinute: 5, minDelayMs: 3000, maxDelayMs: 10000 },
  'gocollect.com': { requestsPerMinute: 5, minDelayMs: 3000, maxDelayMs: 10000 },
  'comics.org': { requestsPerMinute: 8, minDelayMs: 2000, maxDelayMs: 8000 },
  'leagueofcomicgeeks.com': { requestsPerMinute: 10, minDelayMs: 1500, maxDelayMs: 5000 },
  'marvel.com': { requestsPerMinute: 15, minDelayMs: 1000, maxDelayMs: 4000 },
  'dc.com': { requestsPerMinute: 15, minDelayMs: 1000, maxDelayMs: 4000 },
};

export function getRotatingUserAgent(): string {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
}

export function getRateLimitForDomain(domain: string): RateLimitConfig {
  const normalizedDomain = domain.replace(/^www\./, '').toLowerCase();
  return DOMAIN_RATE_LIMITS[normalizedDomain] || DEFAULT_RATE_LIMIT;
}

export async function enforceRateLimit(domain: string): Promise<void> {
  const config = getRateLimitForDomain(domain);
  const now = Date.now();
  const state = domainRateLimits.get(domain) || { lastRequest: 0, requestCount: 0 };
  
  const timeSinceLastRequest = now - state.lastRequest;
  const minDelay = config.minDelayMs + Math.random() * (config.maxDelayMs - config.minDelayMs);
  
  if (timeSinceLastRequest < minDelay) {
    const waitTime = minDelay - timeSinceLastRequest;
    await new Promise(resolve => setTimeout(resolve, waitTime));
  }
  
  domainRateLimits.set(domain, { lastRequest: Date.now(), requestCount: state.requestCount + 1 });
}

export function generateContentHash(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export function generatePerceptualHash(buffer: Buffer): string {
  let hash = 0;
  for (let i = 0; i < Math.min(buffer.length, 1024); i += 4) {
    hash = ((hash << 5) - hash) + buffer.readUInt8(i);
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).padStart(16, '0');
}

export function logIngestionFailure(failure: IngestionFailure): void {
  ingestionFailures.push(failure);
  console.error(`[NITEOWL] Ingestion failure: ${failure.sourceDomain} - ${failure.error} (attempt ${failure.attemptCount})`);
}

export function getIngestionFailures(): IngestionFailure[] {
  return [...ingestionFailures];
}

export function clearOldFailures(maxAgeMs: number = 24 * 60 * 60 * 1000): number {
  const cutoff = new Date(Date.now() - maxAgeMs);
  const before = ingestionFailures.length;
  const remaining = ingestionFailures.filter(f => f.lastAttemptAt > cutoff);
  ingestionFailures.length = 0;
  ingestionFailures.push(...remaining);
  return before - ingestionFailures.length;
}

export async function fetchImageWithRetry(
  url: string,
  maxRetries: number = 3
): Promise<{ buffer: Buffer; contentType: string } | null> {
  const domain = new URL(url).hostname;
  let lastError: string = '';
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      await enforceRateLimit(domain);
      
      const response = await fetch(url, {
        headers: {
          'User-Agent': getRotatingUserAgent(),
          'Accept': 'image/webp,image/apng,image/*,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
          'Cache-Control': 'no-cache',
        },
      });
      
      if (!response.ok) {
        lastError = `HTTP ${response.status}: ${response.statusText}`;
        if (response.status === 429 || response.status >= 500) {
          const backoff = Math.pow(2, attempt) * 1000;
          await new Promise(resolve => setTimeout(resolve, backoff));
          continue;
        }
        throw new Error(lastError);
      }
      
      const contentType = response.headers.get('content-type') || 'image/jpeg';
      const buffer = Buffer.from(await response.arrayBuffer());
      
      return { buffer, contentType };
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      if (attempt < maxRetries) {
        const backoff = Math.pow(2, attempt) * 1000;
        await new Promise(resolve => setTimeout(resolve, backoff));
      }
    }
  }
  
  logIngestionFailure({
    sourceUrl: url,
    sourceDomain: domain,
    error: lastError,
    attemptCount: maxRetries,
    lastAttemptAt: new Date(),
    retryable: true,
  });
  
  return null;
}

export interface ImageMetadata {
  width: number;
  height: number;
  aspectRatio: number;
  fileSize: number;
  mimeType: string;
}

export function extractImageMetadata(buffer: Buffer, contentType: string): ImageMetadata {
  let width = 0;
  let height = 0;
  
  if (contentType.includes('jpeg') || contentType.includes('jpg')) {
    const result = extractJpegDimensions(buffer);
    width = result.width;
    height = result.height;
  } else if (contentType.includes('png')) {
    if (buffer.length > 24) {
      width = buffer.readUInt32BE(16);
      height = buffer.readUInt32BE(20);
    }
  } else if (contentType.includes('gif')) {
    if (buffer.length > 10) {
      width = buffer.readUInt16LE(6);
      height = buffer.readUInt16LE(8);
    }
  } else if (contentType.includes('webp')) {
    const result = extractWebpDimensions(buffer);
    width = result.width;
    height = result.height;
  }
  
  if (width === 0 || height === 0) {
    width = 600;
    height = 900;
  }
  
  return {
    width,
    height,
    aspectRatio: Math.round((width / height) * 10000) / 10000,
    fileSize: buffer.length,
    mimeType: contentType,
  };
}

function extractJpegDimensions(buffer: Buffer): { width: number; height: number } {
  let offset = 2;
  while (offset < buffer.length) {
    if (buffer[offset] !== 0xFF) break;
    const marker = buffer[offset + 1];
    if (marker >= 0xC0 && marker <= 0xCF && marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC) {
      const height = buffer.readUInt16BE(offset + 5);
      const width = buffer.readUInt16BE(offset + 7);
      return { width, height };
    }
    const length = buffer.readUInt16BE(offset + 2);
    offset += length + 2;
  }
  return { width: 0, height: 0 };
}

function extractWebpDimensions(buffer: Buffer): { width: number; height: number } {
  if (buffer.length < 30) return { width: 0, height: 0 };
  const vp8 = buffer.toString('ascii', 12, 16);
  if (vp8 === 'VP8 ') {
    const width = buffer.readUInt16LE(26) & 0x3FFF;
    const height = buffer.readUInt16LE(28) & 0x3FFF;
    return { width, height };
  } else if (vp8 === 'VP8L') {
    const bits = buffer.readUInt32LE(21);
    const width = (bits & 0x3FFF) + 1;
    const height = ((bits >> 14) & 0x3FFF) + 1;
    return { width, height };
  }
  return { width: 0, height: 0 };
}
