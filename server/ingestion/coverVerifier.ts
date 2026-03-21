import OpenAI from 'openai';
import crypto from 'crypto';
import { VerificationResult } from './types.js';

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY || process.env.OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL || undefined,
});

let aiAvailable = true;
let consecutiveFailures = 0;
const MAX_CONSECUTIVE_FAILURES = 10;
const AI_COOLDOWN_MS = 5 * 60 * 1000;
let aiDisabledAt = 0;

const knownChecksums = new Set<string>();

export async function verifyComicCover(
  imageBuffer: Buffer,
  title: string,
  issueNumber: string
): Promise<VerificationResult> {
  const deterministic = deterministicCheck(imageBuffer, title);
  if (!deterministic.pass) {
    return { isRealCover: false, confidence: deterministic.confidence, method: 'deterministic', reason: deterministic.reason };
  }

  if (!aiAvailable) {
    if (Date.now() - aiDisabledAt > AI_COOLDOWN_MS) {
      aiAvailable = true;
      consecutiveFailures = 0;
    } else {
      return deterministicOnlyResult(imageBuffer);
    }
  }

  try {
    const base64 = imageBuffer.toString('base64');
    const dataUrl = `data:image/jpeg;base64,${base64}`;

    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      max_tokens: 100,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: `Does this image show a comic book cover or graphic novel cover? Be VERY permissive — vintage scans, low resolution, aged colors, reprints, variant editions, foreign editions, and thumbnails are ALL acceptable. Only reject if this is clearly NOT a comic cover (e.g. a photograph, screenshot, text document, blank page, or website UI). Reply ONLY with JSON: {"real": true/false, "confidence": 0.0-1.0, "reason": "brief"}`,
            },
            {
              type: 'image_url',
              image_url: { url: dataUrl, detail: 'low' },
            },
          ],
        },
      ],
    });

    consecutiveFailures = 0;
    const text = response.choices[0]?.message?.content || '';
    const jsonMatch = text.match(/\{[^}]+\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        isRealCover: parsed.real === true,
        confidence: parsed.confidence || 0.5,
        method: 'openai-vision',
        reason: parsed.reason,
      };
    }

    return deterministicOnlyResult(imageBuffer);
  } catch (err: any) {
    consecutiveFailures++;
    if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
      console.warn('[VERIFY] AI verification paused for 5 minutes after repeated failures');
      aiAvailable = false;
      aiDisabledAt = Date.now();
    }
    return deterministicOnlyResult(imageBuffer);
  }
}

function deterministicCheck(buffer: Buffer, title: string): { pass: boolean; confidence: number; reason?: string } {
  if (buffer.length < 3000) {
    return { pass: false, confidence: 0.9, reason: 'Image too small (<3KB)' };
  }

  if (buffer.length > 20_000_000) {
    return { pass: false, confidence: 0.8, reason: 'Image unreasonably large (>20MB)' };
  }

  const header = buffer.subarray(0, 4);
  const isJpeg = header[0] === 0xff && header[1] === 0xd8;
  const isPng = header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47;
  const isWebp = buffer.subarray(8, 12).toString() === 'WEBP';
  const isGif = header[0] === 0x47 && header[1] === 0x49 && header[2] === 0x46;
  if (!isJpeg && !isPng && !isWebp && !isGif) {
    return { pass: false, confidence: 1.0, reason: 'Not a valid image format' };
  }

  const checksum = crypto.createHash('sha256').update(buffer).digest('hex');
  if (knownChecksums.has(checksum)) {
    return { pass: false, confidence: 1.0, reason: 'Duplicate image checksum' };
  }

  if (!title || title.length < 2) {
    return { pass: false, confidence: 0.8, reason: 'Missing or invalid title' };
  }

  knownChecksums.add(checksum);
  return { pass: true, confidence: 0.6 };
}

function deterministicOnlyResult(buffer: Buffer): VerificationResult {
  return {
    isRealCover: buffer.length >= 3000,
    confidence: buffer.length >= 10000 ? 0.6 : 0.4,
    method: 'deterministic-fallback',
    reason: 'Passed deterministic checks (AI unavailable)',
  };
}

export function resetVerification(): void {
  aiAvailable = true;
  consecutiveFailures = 0;
}

export async function quickSizeCheck(buffer: Buffer): Promise<boolean> {
  if (buffer.length < 2000) return false;
  if (buffer.length > 50_000_000) return false;

  const header = buffer.subarray(0, 4);
  const isJpeg = header[0] === 0xff && header[1] === 0xd8;
  const isPng = header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47;
  const isWebp = buffer.subarray(8, 12).toString() === 'WEBP';
  const isGif = header[0] === 0x47 && header[1] === 0x49 && header[2] === 0x46;

  return isJpeg || isPng || isWebp || isGif;
}
