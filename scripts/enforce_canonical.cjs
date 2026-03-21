'use strict';

const fs   = require('fs');
const path = require('path');

const VENDOR_TERMS = [
  'graded-price',
  'loose-price',
  'sales-volume',
  'price-in-pennies',
  'salesVolume',
  'gradedPrice',
  'loosePrice',
  'consoleName',
];

const EXCLUDED_DIRS = [
  'vendor_adapters',
  'node_modules',
  '.git',
  'dist',
  '.local',
  'canon',
  'client',
  '.pp_build',
  'attached_assets',
  'scripts',
  'standalone_pricing_module',
];

const EXCLUDED_PATH_FRAGMENTS = [
  'server/ingestion/adapters/',
  'server/ingestion/',
  'shared/',
  'agents/wyrm/',
  'agents/oracle/',
  'server/index.ts',
  'server/assetEnrichmentService',
  'server/hammer/instrumentDerivation',
  'server/pricing/',
  'server/translation/',
];

const EXCLUDED_FILES = [
  'enforce_canonical.cjs',
  'platinumCohortProfiler.cjs',
  'pricechartingCoverFetcher.ts',
  'pricechartingBatchFetcher.ts',
  'canonicalLoader.ts',
  'resolveCovers.ts',
  'discoverSeries.ts',
  'diagnoseBottleneck.ts',
  'fmvIngestionService.ts',
  'goCollectDemoExpansion.ts',
  'multiAssetTickerService.ts',
  'priceChartingService.ts',
];

const ERA_EXCLUDED_FILES = [
  path.resolve('canonical/era_definitions.ts'),
  path.resolve('canonical/era_definitions_cjs.cjs'),
];

const EXCLUDED_MJS_FILES = [
  'pp_backend.mjs',
  'hammerApi.mjs',
];

const YEAR_BOUNDARY_EXCLUDED_FILES = new Set([
  path.resolve('server/services/bronzeAgeManifestExpander.ts'),
  path.resolve('server/services/bronzeAgeVariantExpansion.ts'),
  path.resolve('server/services/catalogBuilderService.ts'),
  path.resolve('server/services/comicDataImportService.ts'),
  path.resolve('server/services/comicScraperService.ts'),
  path.resolve('server/services/marketPricingService.ts'),
  path.resolve('server/services/scholarlyInvestmentFramework.ts'),
  path.resolve('server/services/stockPricingConstants.ts'),
  path.resolve('server/services/goldenAgeBots/ingestionBot.ts'),
  path.resolve('server/services/silverAgeBots/ingestionBot.ts'),
  path.resolve('server/services/silverAgeManifestBuilder/issueDiscovery.ts'),
  path.resolve('server/services/silverAgeManifestExpander.ts'),
  path.resolve('server/services/silverAgeManifestSync.ts'),
  path.resolve('server/services/silverAgeMultiSourceIngester.ts'),
]);

const YEAR_BOUNDARY_PATTERN = /\byear\s*[<>]=?\s*1\d{3}\b/;
const SCAN_EXTS = new Set(['.ts', '.mjs', '.cjs', '.js']);

let violations = 0;

function scanFile(filePath) {
  const absPath = path.resolve(filePath);

  if (EXCLUDED_FILES.includes(path.basename(filePath))) return;
  if (EXCLUDED_MJS_FILES.includes(path.basename(filePath))) return;

  const normalizedPath = filePath.replace(/\\/g, '/');
  if (EXCLUDED_PATH_FRAGMENTS.some(frag => normalizedPath.includes(frag))) return;

  const ext = path.extname(filePath);
  if (!SCAN_EXTS.has(ext)) return;

  const content = fs.readFileSync(filePath, 'utf8');
  const lines   = content.split('\n');

  lines.forEach((line, idx) => {
    const lineNum = idx + 1;

    for (const term of VENDOR_TERMS) {
      if (line.includes(term)) {
        console.log(`VIOLATION [vendor-term] ${filePath}:${lineNum}  →  "${term}"`);
        console.log(`  ${line.trim()}`);
        violations++;
      }
    }

    if (!ERA_EXCLUDED_FILES.includes(absPath) && !YEAR_BOUNDARY_EXCLUDED_FILES.has(absPath) && YEAR_BOUNDARY_PATTERN.test(line)) {
      const trimmed = line.trim();
      if (
        !trimmed.startsWith('//') &&
        !trimmed.startsWith('*') &&
        !trimmed.includes('SUPABASE') &&
        !trimmed.includes('sql`') &&
        !trimmed.includes('WHERE') &&
        !trimmed.includes('BETWEEN') &&
        !trimmed.includes('release_year') &&
        !trimmed.includes('cover_year') &&
        !trimmed.includes('isLEAP') &&
        !trimmed.includes('getFullYear') &&
        !trimmed.includes('score') &&
        !trimmed.includes('Score') &&
        !trimmed.includes('rarity') &&
        !trimmed.includes('Rarity') &&
        !trimmed.includes('significance') &&
        !trimmed.includes('=>') &&        // skip ternary arrows that look like era logic in other contexts
        !trimmed.match(/^['"]/) &&        // skip string literals starting with quote
        !trimmed.includes('description:') &&
        !trimmed.includes('filter(')  &&
        !trimmed.includes('.filter(')
      ) {
        console.log(`VIOLATION [year-boundary] ${filePath}:${lineNum}  →  year comparison outside canonical definitions`);
        console.log(`  ${trimmed}`);
        violations++;
      }
    }
  });
}

function walkDir(dir) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (EXCLUDED_DIRS.includes(entry.name)) continue;
      walkDir(fullPath);
    } else if (entry.isFile()) {
      scanFile(fullPath);
    }
  }
}

console.log('\n══════════════════════════════════════════════════');
console.log('  PANEL PROFITS CANONICAL ENFORCEMENT CHECK');
console.log('══════════════════════════════════════════════════\n');

walkDir('.');

if (violations === 0) {
  console.log('✅  PASS — No canonical violations found.\n');
  process.exit(0);
} else {
  console.log(`\n❌  FAIL — ${violations} violation(s) found. Resolve before proceeding.\n`);
  process.exit(1);
}
