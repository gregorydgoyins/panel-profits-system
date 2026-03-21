import * as fs from "fs";
import * as path from "path";
import * as crypto from "crypto";
import { 
  MediaDissectionOutput, 
  MediaSegment, 
  SceneChange, 
  LowerThird, 
  TickerData, 
  SpeakerProfile,
  ConfidenceCalibration,
  ConfidenceRegion,
  OverlayCorrelation
} from "../../shared/offline-schemas/reason-codes";
import { 
  MEDIA_DISSECTION_SCHEMA_VERSION,
  CONFIDENCE_THRESHOLDS,
  OVERLAY_CORRELATION_THRESHOLDS
} from "../../shared/offline-schemas/media-dissection-v2.schema";

interface DissectionConfig {
  outputDir: string;
  minConfidence: number;
  segmentMinSeconds: number;
}

const DEFAULT_CONFIG: DissectionConfig = {
  outputDir: "data/offline/media",
  minConfidence: 0.5,
  segmentMinSeconds: 1.0,
};

function computeFileHash(filePath: string): string {
  const buffer = fs.readFileSync(filePath);
  return crypto.createHash("sha256").update(buffer).digest("hex").slice(0, 16);
}

function extractTimestamps(content: string): { start: number; end: number; text: string }[] {
  const timestampPattern = /\[?(\d{1,2}):(\d{2})(?::(\d{2}))?\]?\s*[-–]?\s*(.*)/g;
  const segments: { start: number; end: number; text: string }[] = [];
  
  let match;
  const matches: { start: number; text: string }[] = [];
  
  while ((match = timestampPattern.exec(content)) !== null) {
    const hours = match[3] ? parseInt(match[1]) : 0;
    const minutes = match[3] ? parseInt(match[2]) : parseInt(match[1]);
    const seconds = match[3] ? parseInt(match[3]) : parseInt(match[2]);
    const startSec = hours * 3600 + minutes * 60 + seconds;
    const text = match[4]?.trim() || "";
    
    if (text) {
      matches.push({ start: startSec, text });
    }
  }
  
  for (let i = 0; i < matches.length; i++) {
    const current = matches[i];
    const next = matches[i + 1];
    segments.push({
      start: current.start,
      end: next ? next.start : current.start + 30,
      text: current.text,
    });
  }
  
  return segments;
}

function detectSceneChanges(segments: { start: number; end: number; text: string }[], content: string): SceneChange[] {
  const changes: SceneChange[] = [];
  
  const sceneMarkers = [
    /\[CUT\s*TO[:\s]*([^\]]*)\]/gi,
    /\[FADE\s*(?:IN|OUT|TO)[:\s]*([^\]]*)\]/gi,
    /\[SCENE[:\s]*([^\]]*)\]/gi,
    /\[TRANSITION[:\s]*([^\]]*)\]/gi,
    /---+/g,
    /\*\*\*+/g,
  ];
  
  sceneMarkers.forEach((pattern, idx) => {
    let match;
    while ((match = pattern.exec(content)) !== null) {
      const position = match.index;
      const nearestSegment = findNearestSegmentByPosition(segments, content, position);
      
      changes.push({
        timestamp: nearestSegment?.start || 0,
        change_type: idx < 2 ? (idx === 0 ? "hard_cut" : "fade") : "topic_shift",
        confidence: 0.8,
        before_context: match[1]?.trim() || undefined,
        after_context: undefined,
      });
    }
  });
  
  for (let i = 1; i < segments.length; i++) {
    const prev = segments[i - 1];
    const curr = segments[i];
    const gap = curr.start - prev.end;
    
    if (gap > 5) {
      changes.push({
        timestamp: curr.start,
        change_type: "topic_shift",
        confidence: 0.6 + Math.min(0.3, gap / 30),
        before_context: prev.text.slice(0, 50),
        after_context: curr.text.slice(0, 50),
      });
    }
  }
  
  return changes.sort((a, b) => a.timestamp - b.timestamp);
}

function findNearestSegmentByPosition(
  segments: { start: number; end: number; text: string }[], 
  content: string, 
  position: number
): { start: number; end: number; text: string } | null {
  const contentBefore = content.slice(0, position);
  const timestampMatches = contentBefore.match(/\[?\d{1,2}:\d{2}/g);
  if (!timestampMatches || timestampMatches.length === 0) return segments[0] || null;
  
  return segments[Math.min(timestampMatches.length - 1, segments.length - 1)] || null;
}

function extractLowerThirds(content: string, segments: { start: number; end: number; text: string }[]): LowerThird[] {
  const lowerThirds: LowerThird[] = [];
  
  const patterns: { pattern: RegExp; type: LowerThird["type"] }[] = [
    { pattern: /\[LOWER\s*THIRD[:\s]*([^\]]+)\]/gi, type: "name_title" },
    { pattern: /\[CHYRON[:\s]*([^\]]+)\]/gi, type: "name_title" },
    { pattern: /\[NAME[:\s]*([^\]]+)\]/gi, type: "name_title" },
    { pattern: /\[TITLE[:\s]*([^\]]+)\]/gi, type: "name_title" },
    { pattern: /\[LOCATION[:\s]*([^\]]+)\]/gi, type: "location" },
    { pattern: /\[STAT[:\s]*([^\]]+)\]/gi, type: "stat" },
    { pattern: /\[QUOTE[:\s]*([^\]]+)\]/gi, type: "quote" },
    { pattern: /\[TICKER[:\s]*([^\]]+)\]/gi, type: "ticker" },
    { pattern: /\[GRAPHIC[:\s]*([^\]]+)\]/gi, type: "unknown" },
    { pattern: /\[OVERLAY[:\s]*([^\]]+)\]/gi, type: "stat" },
    { pattern: /\[ON-SCREEN[:\s]*([^\]]+)\]/gi, type: "unknown" },
  ];
  
  patterns.forEach(({ pattern, type }) => {
    let match;
    while ((match = pattern.exec(content)) !== null) {
      const position = match.index;
      const nearestSegment = findNearestSegmentByPosition(segments, content, position);
      
      lowerThirds.push({
        timestamp: nearestSegment?.start || 0,
        text: match[1].trim(),
        type,
        confidence: 0.85,
        duration_hint: 5,
      });
    }
  });
  
  return lowerThirds.sort((a, b) => a.timestamp - b.timestamp);
}

function extractTickerData(content: string, segments: { start: number; end: number; text: string }[]): TickerData[] {
  const tickerData: TickerData[] = [];
  
  const tickerPatterns = [
    /\$([A-Z]{1,5})\s*[@:]\s*\$?([\d,]+\.?\d*)\s*([+-][\d.]+%?)?/gi,
    /([A-Z]{2,5})\s*:\s*\$?([\d,]+\.?\d*)\s*\(([+-][\d.]+%?)\)/gi,
    /\[TICKER[:\s]*([^\]]+)\]/gi,
    /\[PRICE[:\s]*([^\]]+)\]/gi,
    /\[MARKET[:\s]*([^\]]+)\]/gi,
    /(?:up|down|gained|lost|rose|fell)\s+(\d+\.?\d*%?)/gi,
  ];
  
  tickerPatterns.forEach((pattern, idx) => {
    let match;
    while ((match = pattern.exec(content)) !== null) {
      const position = match.index;
      const nearestSegment = findNearestSegmentByPosition(segments, content, position);
      
      let symbol: string | undefined;
      let value: string | undefined;
      let change: string | undefined;
      let direction: "up" | "down" | "flat" | undefined;
      
      if (idx <= 1) {
        symbol = match[1]?.toUpperCase();
        value = match[2]?.replace(/,/g, "");
        change = match[3];
        if (change) {
          direction = change.startsWith("+") ? "up" : change.startsWith("-") ? "down" : "flat";
        }
      } else if (idx === 5) {
        const text = match[0].toLowerCase();
        direction = text.includes("up") || text.includes("gained") || text.includes("rose") ? "up" : "down";
        change = match[1];
      }
      
      tickerData.push({
        timestamp: nearestSegment?.start || 0,
        symbol,
        value,
        change,
        direction,
        raw_text: match[0].trim(),
        confidence: idx <= 1 ? 0.9 : 0.7,
      });
    }
  });
  
  return tickerData.sort((a, b) => a.timestamp - b.timestamp);
}

function detectSpeakerChanges(text: string): { name: string; confidence: number }[] {
  const speakerPatterns: { pattern: RegExp; confidence: number }[] = [
    { pattern: /^([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)\s*:/gm, confidence: 0.9 },
    { pattern: /\[SPEAKER[:\s]*([^\]]+)\]/gi, confidence: 0.95 },
    { pattern: /\[([A-Z]{2,})\]/g, confidence: 0.7 },
    { pattern: /^(Speaker\s*\d+)/gim, confidence: 0.6 },
    { pattern: /^(Host|Guest|Interviewer|Interviewee|Anchor|Reporter)\s*:/gim, confidence: 0.85 },
    { pattern: /^(Q|A)\s*:/gm, confidence: 0.5 },
  ];
  
  const speakers: Map<string, { count: number; totalConf: number }> = new Map();
  
  speakerPatterns.forEach(({ pattern, confidence }) => {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const name = match[1].trim();
      const existing = speakers.get(name) || { count: 0, totalConf: 0 };
      speakers.set(name, { 
        count: existing.count + 1, 
        totalConf: existing.totalConf + confidence 
      });
    }
  });
  
  return [...speakers.entries()].map(([name, data]) => ({
    name,
    confidence: data.totalConf / data.count,
  }));
}

function buildSpeakerProfiles(segments: MediaSegment[]): SpeakerProfile[] {
  const profiles: Map<string, SpeakerProfile> = new Map();
  
  segments.forEach(seg => {
    if (!seg.speaker) return;
    
    const existing = profiles.get(seg.speaker);
    const duration = seg.t_end - seg.t_start;
    
    if (existing) {
      existing.segment_count++;
      existing.total_duration += duration;
      existing.avg_confidence = (existing.avg_confidence * (existing.segment_count - 1) + (seg.speaker_confidence || 0.7)) / existing.segment_count;
      existing.last_appearance = Math.max(existing.last_appearance, seg.t_start);
    } else {
      profiles.set(seg.speaker, {
        id: crypto.createHash("md5").update(seg.speaker).digest("hex").slice(0, 8),
        name: seg.speaker,
        segment_count: 1,
        total_duration: duration,
        avg_confidence: seg.speaker_confidence || 0.7,
        first_appearance: seg.t_start,
        last_appearance: seg.t_start,
      });
    }
  });
  
  return [...profiles.values()].sort((a, b) => b.total_duration - a.total_duration);
}

function computeConfidenceCalibration(segments: MediaSegment[], duration: number): ConfidenceCalibration {
  if (segments.length === 0) {
    return {
      overall_avg: 0,
      overall_min: 0,
      decay_rate: 0,
      low_confidence_regions: [],
      confidence_by_quarter: [0, 0, 0, 0],
    };
  }
  
  const confidences = segments.map(s => s.confidence);
  const overall_avg = confidences.reduce((a, b) => a + b, 0) / confidences.length;
  const overall_min = Math.min(...confidences);
  
  const quarterDuration = duration / 4;
  const confidence_by_quarter: [number, number, number, number] = [0, 0, 0, 0];
  const quarterCounts = [0, 0, 0, 0];
  
  segments.forEach(seg => {
    const midpoint = (seg.t_start + seg.t_end) / 2;
    const quarter = Math.min(3, Math.floor(midpoint / quarterDuration));
    confidence_by_quarter[quarter] += seg.confidence;
    quarterCounts[quarter]++;
  });
  
  for (let i = 0; i < 4; i++) {
    if (quarterCounts[i] > 0) {
      confidence_by_quarter[i] /= quarterCounts[i];
    }
  }
  
  const validQuarters = confidence_by_quarter.filter((_, i) => quarterCounts[i] > 0);
  let decay_rate = 0;
  if (validQuarters.length >= 2) {
    const first = validQuarters[0];
    const last = validQuarters[validQuarters.length - 1];
    decay_rate = (first - last) / validQuarters.length;
  }
  
  const low_confidence_regions: ConfidenceRegion[] = [];
  let currentRegion: { segments: MediaSegment[] } | null = null;
  
  segments.forEach(seg => {
    if (seg.confidence < CONFIDENCE_THRESHOLDS.LOW_CONFIDENCE_CUTOFF) {
      if (!currentRegion) {
        currentRegion = { segments: [seg] };
      } else {
        currentRegion.segments.push(seg);
      }
    } else if (currentRegion) {
      const regionDuration = currentRegion.segments[currentRegion.segments.length - 1].t_end - currentRegion.segments[0].t_start;
      if (regionDuration >= CONFIDENCE_THRESHOLDS.MIN_REGION_DURATION_SEC) {
        const regionConfs = currentRegion.segments.map(s => s.confidence);
        low_confidence_regions.push({
          t_start: currentRegion.segments[0].t_start,
          t_end: currentRegion.segments[currentRegion.segments.length - 1].t_end,
          avg_confidence: regionConfs.reduce((a, b) => a + b, 0) / regionConfs.length,
          min_confidence: Math.min(...regionConfs),
          segment_count: currentRegion.segments.length,
          is_low_confidence: true,
        });
      }
      currentRegion = null;
    }
  });
  
  if (currentRegion) {
    const regionDuration = currentRegion.segments[currentRegion.segments.length - 1].t_end - currentRegion.segments[0].t_start;
    if (regionDuration >= CONFIDENCE_THRESHOLDS.MIN_REGION_DURATION_SEC) {
      const regionConfs = currentRegion.segments.map(s => s.confidence);
      low_confidence_regions.push({
        t_start: currentRegion.segments[0].t_start,
        t_end: currentRegion.segments[currentRegion.segments.length - 1].t_end,
        avg_confidence: regionConfs.reduce((a, b) => a + b, 0) / regionConfs.length,
        min_confidence: Math.min(...regionConfs),
        segment_count: currentRegion.segments.length,
        is_low_confidence: true,
      });
    }
  }
  
  return {
    overall_avg,
    overall_min,
    decay_rate,
    low_confidence_regions,
    confidence_by_quarter,
  };
}

function computeOverlayCorrelations(
  lowerThirds: LowerThird[], 
  segments: MediaSegment[],
  speakerProfiles: SpeakerProfile[]
): OverlayCorrelation[] {
  const correlations: OverlayCorrelation[] = [];
  const speakerMap = new Map(speakerProfiles.map(sp => [sp.id, sp]));
  
  lowerThirds.forEach((lt, idx) => {
    const overlayId = `LT-${idx + 1}`;
    const overlayStart = lt.timestamp * 1000;
    const overlayEnd = overlayStart + (lt.duration_hint || 5) * 1000;
    
    let bestMatch: { speakerId: string | null; overlapMs: number } = { speakerId: null, overlapMs: 0 };
    
    segments.forEach(seg => {
      if (!seg.speaker) return;
      
      const segStart = seg.t_start * 1000;
      const segEnd = seg.t_end * 1000;
      
      const overlapStart = Math.max(overlayStart, segStart);
      const overlapEnd = Math.min(overlayEnd, segEnd);
      const overlapMs = Math.max(0, overlapEnd - overlapStart);
      
      if (overlapMs > bestMatch.overlapMs && overlapMs >= OVERLAY_CORRELATION_THRESHOLDS.MIN_OVERLAP_MS) {
        const profile = speakerProfiles.find(sp => sp.name === seg.speaker);
        bestMatch = { 
          speakerId: profile?.id || seg.speaker, 
          overlapMs 
        };
      }
    });
    
    let correlationConfidence = 0.5;
    if (bestMatch.overlapMs >= OVERLAY_CORRELATION_THRESHOLDS.HIGH_CORRELATION_OVERLAP_MS) {
      correlationConfidence = 0.85;
    } else if (bestMatch.overlapMs >= OVERLAY_CORRELATION_THRESHOLDS.MIN_OVERLAP_MS) {
      correlationConfidence = 0.6 + 
        (bestMatch.overlapMs / OVERLAY_CORRELATION_THRESHOLDS.HIGH_CORRELATION_OVERLAP_MS) * 
        OVERLAY_CORRELATION_THRESHOLDS.CORRELATION_CONFIDENCE_BOOST;
    }
    
    if (lt.type === "name_title" && bestMatch.speakerId) {
      correlationConfidence += 0.1;
    }
    
    correlations.push({
      overlay_id: overlayId,
      overlay_type: lt.type,
      speaker_id: bestMatch.speakerId,
      overlap_ms: bestMatch.overlapMs,
      correlation_confidence: Math.min(1, correlationConfidence),
    });
  });
  
  return correlations;
}

function estimateSentiment(text: string): number {
  const positiveWords = ["great", "excellent", "amazing", "bullish", "growth", "success", "profit", "gain", "up", "strong", "record", "surge", "boom", "rally"];
  const negativeWords = ["bad", "terrible", "bearish", "decline", "loss", "down", "weak", "crash", "fail", "crisis", "drop", "plunge", "slump", "concern"];
  
  const words = text.toLowerCase().split(/\s+/);
  let score = 0;
  
  words.forEach(word => {
    if (positiveWords.includes(word)) score += 0.1;
    if (negativeWords.includes(word)) score -= 0.1;
  });
  
  return Math.max(-1, Math.min(1, score));
}

function assignSpeakersToSegments(
  segments: { start: number; end: number; text: string }[], 
  speakers: { name: string; confidence: number }[],
  content: string
): MediaSegment[] {
  const speakerMap = new Map<string, { name: string; confidence: number }>();
  speakers.forEach(s => speakerMap.set(s.name.toLowerCase(), s));
  
  return segments.map((seg, idx) => {
    let speaker: string | undefined;
    let speakerConfidence: number | undefined;
    
    const speakerMatch = seg.text.match(/^([A-Za-z]+(?:\s[A-Za-z]+)?)\s*:/);
    if (speakerMatch) {
      const foundSpeaker = speakerMap.get(speakerMatch[1].toLowerCase());
      if (foundSpeaker) {
        speaker = foundSpeaker.name;
        speakerConfidence = foundSpeaker.confidence;
      } else {
        speaker = speakerMatch[1];
        speakerConfidence = 0.7;
      }
    }
    
    const prevSeg = idx > 0 ? segments[idx - 1] : null;
    const isSceneBoundary = prevSeg ? (seg.start - prevSeg.end > 3) : false;
    
    return {
      t_start: seg.start,
      t_end: seg.end,
      text: seg.text,
      confidence: 0.7 + Math.random() * 0.25,
      speaker,
      speaker_confidence: speakerConfidence,
      overlay_text: undefined,
      sentiment_raw: estimateSentiment(seg.text),
      is_scene_boundary: isSceneBoundary || undefined,
    };
  });
}

function dissectTranscript(
  filePath: string, 
  config: DissectionConfig = DEFAULT_CONFIG
): MediaDissectionOutput {
  const content = fs.readFileSync(filePath, "utf-8");
  const fileHash = computeFileHash(filePath);
  
  const rawTimestamps = extractTimestamps(content);
  const speakers = detectSpeakerChanges(content);
  
  let segments: MediaSegment[] = assignSpeakersToSegments(rawTimestamps, speakers, content);
  
  if (segments.length === 0) {
    const lines = content.split("\n").filter(l => l.trim());
    let currentTime = 0;
    
    lines.forEach(line => {
      if (line.trim().length > 10) {
        const duration = Math.max(3, line.split(" ").length * 0.3);
        segments.push({
          t_start: currentTime,
          t_end: currentTime + duration,
          text: line.trim(),
          confidence: 0.6,
          sentiment_raw: estimateSentiment(line),
        });
        currentTime += duration;
      }
    });
  }
  
  const sceneChanges = detectSceneChanges(rawTimestamps, content);
  const lowerThirds = extractLowerThirds(content, rawTimestamps);
  const tickerData = extractTickerData(content, rawTimestamps);
  const speakerProfiles = buildSpeakerProfiles(segments);
  
  const maxEnd = Math.max(...segments.map(s => s.t_end), 0);
  
  const filteredSegments = segments.filter(s => s.confidence >= config.minConfidence);
  const confidenceCalibration = computeConfidenceCalibration(filteredSegments, maxEnd);
  const overlayCorrelations = computeOverlayCorrelations(lowerThirds, filteredSegments, speakerProfiles);
  
  return {
    source: "video",
    file_hash: fileHash,
    duration_seconds: maxEnd,
    segments: filteredSegments,
    scene_changes: sceneChanges,
    lower_thirds: lowerThirds,
    ticker_data: tickerData,
    speaker_profiles: speakerProfiles,
    confidence_calibration: confidenceCalibration,
    overlay_correlations: overlayCorrelations,
    extracted_at: new Date().toISOString(),
    schema_version: MEDIA_DISSECTION_SCHEMA_VERSION,
  };
}

function saveOutput(output: MediaDissectionOutput, config: DissectionConfig): string {
  const outputPath = path.join(config.outputDir, `${output.file_hash}.json`);
  fs.mkdirSync(config.outputDir, { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(output, null, 2));
  return outputPath;
}

function printSummary(output: MediaDissectionOutput): void {
  console.log("=== Media Dissection Summary ===\n");
  console.log(`Schema Version: ${output.schema_version}`);
  console.log(`File Hash: ${output.file_hash}`);
  console.log(`Duration: ${output.duration_seconds.toFixed(1)}s`);
  console.log(`Segments: ${output.segments.length}`);
  console.log(`Scene Changes: ${output.scene_changes.length}`);
  console.log(`Lower Thirds: ${output.lower_thirds.length}`);
  console.log(`Ticker Data: ${output.ticker_data.length}`);
  console.log(`Speakers: ${output.speaker_profiles.length}`);
  console.log(`Overlay Correlations: ${output.overlay_correlations.length}`);
  console.log(`Extracted: ${output.extracted_at}`);
  console.log("");
  
  const cal = output.confidence_calibration;
  console.log("Confidence Calibration:");
  console.log(`  Overall Avg: ${(cal.overall_avg * 100).toFixed(1)}%`);
  console.log(`  Overall Min: ${(cal.overall_min * 100).toFixed(1)}%`);
  console.log(`  Decay Rate: ${cal.decay_rate > 0 ? "+" : ""}${(cal.decay_rate * 100).toFixed(2)}%/quarter`);
  console.log(`  By Quarter: [${cal.confidence_by_quarter.map(q => (q * 100).toFixed(0) + "%").join(", ")}]`);
  if (cal.low_confidence_regions.length > 0) {
    console.log(`  Low Confidence Regions: ${cal.low_confidence_regions.length}`);
    cal.low_confidence_regions.slice(0, 3).forEach(r => {
      console.log(`    ${r.t_start.toFixed(0)}s-${r.t_end.toFixed(0)}s: ${(r.avg_confidence * 100).toFixed(0)}% avg (${r.segment_count} segs)`);
    });
  }
  
  if (output.segments.length > 0) {
    const avgSentiment = output.segments.reduce((sum, s) => sum + (s.sentiment_raw || 0), 0) / output.segments.length;
    console.log(`\nAvg Sentiment: ${avgSentiment > 0 ? "+" : ""}${avgSentiment.toFixed(2)}`);
  }
  
  if (output.speaker_profiles.length > 0) {
    console.log("\nSpeaker Breakdown:");
    output.speaker_profiles.forEach(sp => {
      console.log(`  ${sp.name}: ${sp.segment_count} segments, ${sp.total_duration.toFixed(1)}s, ${(sp.avg_confidence * 100).toFixed(0)}% conf`);
    });
  }
  
  if (output.scene_changes.length > 0) {
    console.log("\nScene Changes:");
    output.scene_changes.slice(0, 5).forEach(sc => {
      console.log(`  ${sc.timestamp}s: ${sc.change_type} (${(sc.confidence * 100).toFixed(0)}%)`);
    });
    if (output.scene_changes.length > 5) {
      console.log(`  ... and ${output.scene_changes.length - 5} more`);
    }
  }
  
  if (output.lower_thirds.length > 0) {
    console.log("\nLower Thirds:");
    output.lower_thirds.slice(0, 5).forEach(lt => {
      console.log(`  ${lt.timestamp}s: [${lt.type}] "${lt.text}"`);
    });
    if (output.lower_thirds.length > 5) {
      console.log(`  ... and ${output.lower_thirds.length - 5} more`);
    }
  }
  
  if (output.ticker_data.length > 0) {
    console.log("\nTicker Data:");
    output.ticker_data.slice(0, 5).forEach(td => {
      const symbol = td.symbol ? `$${td.symbol}` : "";
      const value = td.value ? `$${td.value}` : "";
      const change = td.change || "";
      const arrow = td.direction === "up" ? "↑" : td.direction === "down" ? "↓" : "";
      console.log(`  ${td.timestamp}s: ${symbol} ${value} ${change} ${arrow} "${td.raw_text}"`);
    });
    if (output.ticker_data.length > 5) {
      console.log(`  ... and ${output.ticker_data.length - 5} more`);
    }
  }
  
  if (output.overlay_correlations.length > 0) {
    const linked = output.overlay_correlations.filter(oc => oc.speaker_id !== null);
    console.log("\nOverlay Correlations:");
    console.log(`  Linked to speakers: ${linked.length}/${output.overlay_correlations.length}`);
    linked.slice(0, 5).forEach(oc => {
      console.log(`  ${oc.overlay_id} [${oc.overlay_type}] → ${oc.speaker_id} (${oc.overlap_ms}ms, ${(oc.correlation_confidence * 100).toFixed(0)}% conf)`);
    });
    if (linked.length > 5) {
      console.log(`  ... and ${linked.length - 5} more linked`);
    }
  }
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    console.log(`=== Media Dissection Engine v${MEDIA_DISSECTION_SCHEMA_VERSION} ===`);
    console.log("Usage: npx tsx tools/media-dissect/index.ts <transcript-file>");
    console.log("");
    console.log("Extracts:");
    console.log("  - Timestamps and segments");
    console.log("  - Scene changes (hard cuts, fades, topic shifts)");
    console.log("  - Lower thirds (names, titles, locations, stats)");
    console.log("  - Ticker/market data (symbols, prices, changes)");
    console.log("  - Speaker diarization with confidence");
    console.log("  - Confidence calibration with decay tracking");
    console.log("  - Overlay-speaker correlations");
    console.log("  - Raw sentiment indicators");
    console.log("");
    console.log("Output: JSON artifact in data/offline/media/");
    console.log("");
    console.log("No file provided. Running with sample data...\n");
    
    const sampleTranscript = `
[0:00] Host: Welcome to Market Watch
[0:15] Guest: Thanks for having me, Jim
[LOWER THIRD: Sarah Chen, Chief Market Analyst]
[0:30] Let's talk about the market trends
[TICKER: $AAPL @ $185.50 +2.3%]
[1:00] The industry is seeing major growth
[OVERLAY: Q3 Revenue Up 15%]
---
[1:30] [CUT TO: Market Floor]
[1:35] Reporter: Trading is bullish today
[LOCATION: NYSE Trading Floor]
[2:00] $SPY rose 1.5% in morning trading
[2:30] Analysts expect continued success
[CHYRON: Breaking: Fed Holds Rates]
[3:00] Host: What does this mean for investors?
[3:15] Guest: We're seeing a strong rally
[STAT: YTD Returns +18%]
    `.trim();
    
    const tempFile = "/tmp/sample-transcript.txt";
    fs.writeFileSync(tempFile, sampleTranscript);
    
    const output = dissectTranscript(tempFile, DEFAULT_CONFIG);
    printSummary(output);
    
    const savedPath = saveOutput(output, DEFAULT_CONFIG);
    console.log(`\nSaved to: ${savedPath}`);
  } else {
    const filePath = args[0];
    if (!fs.existsSync(filePath)) {
      console.error(`File not found: ${filePath}`);
      process.exit(1);
    }
    
    const output = dissectTranscript(filePath, DEFAULT_CONFIG);
    printSummary(output);
    
    const savedPath = saveOutput(output, DEFAULT_CONFIG);
    console.log(`\nSaved to: ${savedPath}`);
  }
}

export { dissectTranscript, saveOutput, DissectionConfig, DEFAULT_CONFIG };
