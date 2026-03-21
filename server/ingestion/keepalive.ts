import { getCoverCount, getPublisherCount, getPricingCount } from './supabaseUploader.js';
import { getAllSourceHealth } from './sourceHealth.js';
import { getStats } from './engine.js';
import { getSourceCount } from './sourceDefinitions.js';

const REPORT_INTERVAL = 5 * 60 * 1000;
let reportTimer: NodeJS.Timeout | null = null;
let startTime = Date.now();

export function startKeepalive(): void {
  startTime = Date.now();
  reportTimer = setInterval(printReport, REPORT_INTERVAL);
  console.log('[KEEPALIVE] Status reports every 5 minutes');
}

export function stopKeepalive(): void {
  if (reportTimer) {
    clearInterval(reportTimer);
    reportTimer = null;
  }
}

async function printReport(): Promise<void> {
  try {
    const stats = getStats();
    const coverCount = await getCoverCount();
    const publisherCount = await getPublisherCount();
    const pricingCount = await getPricingCount();
    const health = await getAllSourceHealth();
    const uptime = formatUptime(Date.now() - startTime);
    const totalDefined = getSourceCount();

    const healthy = health.filter(s => !s.degraded).length;
    const degraded = health.filter(s => s.degraded).length;
    const uptimeMs = Date.now() - startTime;
    const coversPerHour = uptimeMs > 0 ? Math.round((stats.totalCovers / uptimeMs) * 3600000) : 0;

    console.log('\n' + '='.repeat(70));
    console.log('  COVER INGESTION ENGINE — STATUS REPORT');
    console.log('='.repeat(70));
    console.log(`  Uptime:              ${uptime}`);
    console.log(`  Ingestion Cycles:    ${stats.cycleCount}`);
    console.log('');
    console.log('  SPEED METRICS');
    console.log(`  Last Cycle Time:     ${formatDuration(stats.lastCycleDurationMs)}`);
    console.log(`  Avg Cycle Time:      ${formatDuration(stats.avgCycleDurationMs)}`);
    console.log(`  Last Cycle Covers:   ${stats.lastCycleCovers}`);
    console.log(`  Covers/Minute:       ${stats.coversPerMinute}`);
    console.log(`  Covers/Hour:         ${coversPerHour.toLocaleString()}`);
    console.log('');
    console.log('  SOURCE POOL');
    console.log(`  Total Defined:       ${totalDefined}`);
    console.log(`  Healthy:             ${healthy}`);
    console.log(`  Degraded:            ${degraded}`);
    console.log(`  Sources Rotated:     ${stats.totalSourcesRotated}`);
    console.log('');
    console.log('  CUMULATIVE TOTALS');
    console.log(`  Covers in Storage:   ${coverCount.toLocaleString()}`);
    console.log(`  Price Records:       ${pricingCount.toLocaleString()}`);
    console.log(`  Publishers:          ${publisherCount}`);
    console.log('');
    console.log('  THIS SESSION');
    console.log(`  Covers Added:        ${stats.totalCovers.toLocaleString()}`);
    console.log(`  Prices Added:        ${stats.totalPrices.toLocaleString()}`);
    console.log(`  Metadata Fixed:      ${stats.totalMetadataFixed.toLocaleString()}`);
    console.log(`  Prices Rejected:     ${stats.totalPricesRejected.toLocaleString()}`);
    console.log(`  Errors:              ${stats.totalErrors.toLocaleString()}`);
    console.log(`  Retries:             ${stats.totalRetries.toLocaleString()}`);
    console.log(`  Junk Filtered:       ${stats.totalJunkFiltered.toLocaleString()}`);
    console.log(`  Deduped (skipped):   ${stats.totalDeduped.toLocaleString()}`);
    console.log('');

    const topSources = health
      .filter(s => s.totalAttempts > 0)
      .sort((a, b) => b.totalSuccesses - a.totalSuccesses)
      .slice(0, 20);

    if (topSources.length > 0) {
      console.log('  TOP ACTIVE SOURCES (by success)');
      for (const s of topSources) {
        const successRate =
          s.totalAttempts > 0
            ? ((s.totalSuccesses / s.totalAttempts) * 100).toFixed(0)
            : '0';
        const status = s.degraded ? 'DEG' : 'OK ';
        console.log(
          `  ${status} ${s.id.substring(0, 30).padEnd(32)} ${successRate}%  ${s.avgLatencyMs.toFixed(0)}ms`
        );
      }
    }

    const degradedSources = health.filter(s => s.degraded);
    if (degradedSources.length > 0) {
      console.log('');
      console.log(`  DEGRADED SOURCES (${degradedSources.length})`);
      for (const s of degradedSources.slice(0, 10)) {
        console.log(
          `  ${s.id.substring(0, 30).padEnd(32)} ${s.lastError?.substring(0, 40) || 'unknown'}`
        );
      }
    }

    console.log('='.repeat(70) + '\n');
  } catch (err: any) {
    console.error(`[KEEPALIVE] Report failed: ${err.message}`);
  }
}

function formatUptime(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) return `${days}d ${hours % 24}h ${minutes % 60}m`;
  if (hours > 0) return `${hours}h ${minutes % 60}m`;
  return `${minutes}m ${seconds % 60}s`;
}

function formatDuration(ms: number): string {
  if (ms === 0) return 'N/A';
  if (ms < 1000) return `${ms}ms`;
  const seconds = (ms / 1000).toFixed(1);
  if (ms < 60000) return `${seconds}s`;
  const minutes = Math.floor(ms / 60000);
  const remainSec = Math.round((ms % 60000) / 1000);
  return `${minutes}m ${remainSec}s`;
}
