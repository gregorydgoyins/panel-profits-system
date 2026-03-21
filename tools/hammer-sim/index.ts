import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
import { validateIngestPayload } from "../ingest-validator/index";
import { REASON_CODES, ValidationResult } from "../../shared/offline-schemas/reason-codes";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface HammerDecision {
  payload_id: string;
  approved: boolean;
  rejection_class?: string;
  confidence: number;
  processing_ms: number;
}

interface HammerStats {
  total: number;
  approved: number;
  rejected: number;
  rejection_breakdown: Record<string, number>;
  confidence_distribution: {
    high: number;
    medium: number;
    low: number;
  };
  avg_processing_ms: number;
}

function computeConfidence(payload: Record<string, unknown>): number {
  let score = 0.5;
  
  if (payload.source_url) score += 0.15;
  if (payload.metadata && Object.keys(payload.metadata as object).length > 0) score += 0.1;
  if (payload.raw_content && typeof payload.raw_content === "object") {
    const content = payload.raw_content as Record<string, unknown>;
    if (Object.keys(content).length > 3) score += 0.1;
  }
  if (payload.captured_at) {
    const age = Date.now() - new Date(payload.captured_at as string).getTime();
    const hoursSince = age / (1000 * 60 * 60);
    if (hoursSince < 1) score += 0.15;
    else if (hoursSince < 24) score += 0.1;
    else if (hoursSince > 168) score -= 0.2;
  }
  
  return Math.max(0, Math.min(1, score));
}

function hammerProcess(payload: unknown): HammerDecision {
  const start = performance.now();
  const id = (payload as Record<string, unknown>)?.source?.toString() || "unknown";
  
  const validation = validateIngestPayload(payload);
  
  if (!validation.valid) {
    return {
      payload_id: id,
      approved: false,
      rejection_class: validation.reason || REASON_CODES.SCHEMA_MISMATCH,
      confidence: 0,
      processing_ms: performance.now() - start,
    };
  }
  
  const confidence = computeConfidence(payload as Record<string, unknown>);
  
  if (confidence < 0.3) {
    return {
      payload_id: id,
      approved: false,
      rejection_class: REASON_CODES.CONFIDENCE_TOO_LOW,
      confidence,
      processing_ms: performance.now() - start,
    };
  }
  
  return {
    payload_id: id,
    approved: true,
    confidence,
    processing_ms: performance.now() - start,
  };
}

function runBatch(payloads: unknown[]): HammerStats {
  const decisions = payloads.map(hammerProcess);
  
  const approved = decisions.filter(d => d.approved);
  const rejected = decisions.filter(d => !d.approved);
  
  const rejectionBreakdown: Record<string, number> = {};
  rejected.forEach(d => {
    const cls = d.rejection_class || "unknown";
    rejectionBreakdown[cls] = (rejectionBreakdown[cls] || 0) + 1;
  });
  
  const confidences = decisions.map(d => d.confidence);
  const confDist = {
    high: confidences.filter(c => c >= 0.7).length,
    medium: confidences.filter(c => c >= 0.4 && c < 0.7).length,
    low: confidences.filter(c => c < 0.4).length,
  };
  
  const totalMs = decisions.reduce((sum, d) => sum + d.processing_ms, 0);
  
  return {
    total: decisions.length,
    approved: approved.length,
    rejected: rejected.length,
    rejection_breakdown: rejectionBreakdown,
    confidence_distribution: confDist,
    avg_processing_ms: totalMs / decisions.length,
  };
}

function loadFixtures(fixturesDir: string): unknown[] {
  if (!fs.existsSync(fixturesDir)) {
    console.log(`Creating fixtures directory: ${fixturesDir}`);
    fs.mkdirSync(fixturesDir, { recursive: true });
    return [];
  }
  
  const files = fs.readdirSync(fixturesDir).filter(f => f.endsWith(".json"));
  const payloads: unknown[] = [];
  
  files.forEach(file => {
    try {
      const content = fs.readFileSync(path.join(fixturesDir, file), "utf-8");
      const data = JSON.parse(content);
      if (Array.isArray(data)) {
        payloads.push(...data);
      } else {
        payloads.push(data);
      }
    } catch (e) {
      console.warn(`Failed to load fixture ${file}:`, e);
    }
  });
  
  return payloads;
}

function generateTestFixtures(): unknown[] {
  return [
    { source: "valid-rss", source_type: "rss", captured_at: new Date().toISOString(), raw_content: { title: "Test", body: "Content" }, source_url: "https://example.com/feed" },
    { source: "valid-video", source_type: "video", captured_at: new Date().toISOString(), raw_content: { duration: 120, transcript: "..." }, metadata: { channel: "TestChannel" } },
    { source: "missing-required", source_type: "rss", raw_content: {} },
    { source: "invalid-type", source_type: "podcast", captured_at: new Date().toISOString(), raw_content: {} },
    { source: "stale-data", source_type: "news", captured_at: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(), raw_content: {} },
    { source: "minimal", source_type: "auction", captured_at: new Date().toISOString(), raw_content: {} },
    { source: "rich-payload", source_type: "interview", captured_at: new Date().toISOString(), raw_content: { speaker: "Expert", topics: ["market", "trends"], quotes: ["..."] }, source_url: "https://example.com/interview", metadata: { duration: 3600, quality: "high" } },
    { source: "", source_type: "rss", captured_at: new Date().toISOString(), raw_content: {} },
    null,
    { source: "bad-url", source_type: "news", captured_at: new Date().toISOString(), raw_content: {}, source_url: "not-a-url" },
  ];
}

function printStats(stats: HammerStats): void {
  console.log("=== Hammer Offline Simulation Report ===\n");
  console.log(`Total Processed: ${stats.total}`);
  console.log(`Approved: ${stats.approved} (${((stats.approved / stats.total) * 100).toFixed(1)}%)`);
  console.log(`Rejected: ${stats.rejected} (${((stats.rejected / stats.total) * 100).toFixed(1)}%)`);
  console.log(`Avg Processing: ${stats.avg_processing_ms.toFixed(2)}ms\n`);
  
  console.log("Rejection Breakdown:");
  Object.entries(stats.rejection_breakdown).forEach(([cls, count]) => {
    console.log(`  ${cls}: ${count}`);
  });
  console.log("");
  
  console.log("Confidence Distribution:");
  console.log(`  High (≥0.7): ${stats.confidence_distribution.high}`);
  console.log(`  Medium (0.4-0.7): ${stats.confidence_distribution.medium}`);
  console.log(`  Low (<0.4): ${stats.confidence_distribution.low}`);
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const fixturesDir = path.join(__dirname, "../../data/fixtures");
  let payloads = loadFixtures(fixturesDir);
  
  if (payloads.length === 0) {
    console.log("No fixtures found, using generated test data...\n");
    payloads = generateTestFixtures();
  }
  
  const stats = runBatch(payloads);
  printStats(stats);
  
  const reportPath = path.join(__dirname, "../../data/offline/reports/hammer-sim-report.json");
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, JSON.stringify(stats, null, 2));
  console.log(`\nReport saved to: ${reportPath}`);
}

export { hammerProcess, runBatch, loadFixtures, HammerDecision, HammerStats };
