import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRoute, Link } from 'wouter';
import { ArrowLeft, TrendingUp, TrendingDown, Activity, BookOpen, Eye, Lock, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import {
  PriceStepChart,
  MarketPressurePanel,
  AssetProfileTable,
  NarrativeNewsFeed,
  RelatedInstruments,
  PlayerActionZone
} from '@/components/detail/market-instrument';
import { TickerHero } from '@/components/detail/TickerHero';
import { VariantCollapseSelector, type VariantExpression, type GradingCompany, type LabelType } from '@/components/detail/VariantCollapseSelector';
import { EquitySnapshotPanel } from '@/components/detail/EquitySnapshotPanel';
import { RimlightCard, RimlightHeader, RimlightSection } from '@/design-system';
import { useAccessMatrix, canAccessFeature } from '@/hooks/useCareerAccess';
import { 
  getCanonicalPrice, 
  getCanonicalDelta, 
  getCanonicalDeltaPercent,
  formatCanonicalPrice,
  formatCanonicalDelta,
  formatCanonicalDeltaPercent,
  hasCanonicalPrice,
  type CanonicalPricingFields
} from '@/lib/canonicalPricing';

interface Asset extends CanonicalPricingFields {
  id: string;
  symbol: string;
  display_name?: string;
  name?: string;
  asset_type?: string;
  asset_class?: string;
  asset_subclass?: string;
  instrument_type?: string;
  category?: string;
  type?: string;
  publisher?: string;
  era?: string;
  era_display?: string;
  year?: number;
  series?: string;
  issue_number?: number;
  volume?: number;
  volatility?: number;
  liquidityScore?: number;
  marketCap?: number;
  high52Week?: number;
  low52Week?: number;
  cover_image_url?: string | null;
  coverUrl?: string | null;
  scarcity_tier?: string;
  grade_label?: string;
  grade_value?: number | null;
  is_key?: boolean;
  key_reason?: string | null;
  creators?: string[] | null;
  creator_resolved?: boolean;
  creator_display?: string;
  housePressure?: {
    active_houses: Array<{
      house_id: string;
      house_code?: string;
      house_name: string;
      region: string;
      tier?: 'I' | 'II' | 'III';
      buy_bias: number;
      pressure_weight: number;
    }>;
    net_pressure: number;
    institutional_skew: number;
    dominant_house: { id: string; code?: string; name: string; region: string; tier?: string } | null;
  };
  relatedAssets?: Array<{ symbol: string; name: string; price: number }>;
}

interface TradeEntry {
  id: string;
  assetId: string;
  houseId: string;
  houseCode: string;
  houseName: string;
  houseTier: 'I' | 'II' | 'III';
  direction: 'BUY' | 'SELL';
  size: number;
  preBefore: number;
  priceAfter: number;
  impact: number;
  tick: number;
  timestamp: string;
}

interface PriceState {
  assetId: string;
  basePrice: number;
  currentPrice: number;
  delta: number;
  lastTick: number;
}

const SERIES_TO_NAME: Record<string, string> = {
  'ACTC': 'Action Comics',
  'DETC': 'Detective Comics',
  'AMFA': 'Amazing Fantasy',
  'SPWN': 'Spawn',
  'WADE': 'Walking Dead',
  'TMNT': 'Teenage Mutant Ninja Turtles',
  'SAGA': 'Saga',
  'BONE': 'Bone',
  'HELL': 'Hellboy',
  'SINC': 'Sin City',
  'USAG': 'Usagi Yojimbo',
  'CERB': 'Cerebus',
  'AKIR': 'Akira',
  'JUDR': 'Judge Dredd',
  'VALI': 'Valiant',
  'INVC': 'Invincible',
  'ARCH': 'Archie Comics',
  '2000': '2000 AD',
  'SAND': 'Sandman',
  'PRCH': 'Preacher',
  'BATM': 'Batman',
  'SUPM': 'Superman',
  'WNDR': 'Wonder Woman',
  'ASM': 'Amazing Spider-Man',
  'UXM': 'Uncanny X-Men',
  'FF': 'Fantastic Four',
  'HULK': 'Incredible Hulk',
  'IRON': 'Iron Man',
  'CAP': 'Captain America',
  'THOR': 'Thor',
  'DARE': 'Daredevil',
  'MRVL': 'Marvel',
  'DCLG': 'DC Legends',
  'INDI': 'Independents',
};

const PREFIX_TO_CLASS: Record<string, string> = {
  'CB': 'Graded Comic',
  'CH': 'Character IP',
  'TM': 'Team IP',
  'GA': 'Gadget',
  'LO': 'Location',
  'ET': 'ETF',
  'BD': 'Bond',
  'OP': 'Option',
  'FU': 'Future',
  'IX': 'Index',
  'CR': 'Creator IP',
  'FR': 'Franchise',
  'AD': 'Adaptation',
};

function decodeAssetClass(symbol: string): string {
  const prefixMatch = symbol.match(/^([A-Z]{2})-/);
  if (prefixMatch) {
    return PREFIX_TO_CLASS[prefixMatch[1]] || 'Asset';
  }
  if (symbol.includes('.E')) return 'ETF';
  if (symbol.includes('.B')) return 'Bond';
  if (/\.O\d+[CP]\d+$/.test(symbol)) return 'Option';
  if (/-\d{2}$/.test(symbol)) return 'Graded Comic';
  return 'Comic Issue';
}

function decodeDisplayName(symbol: string, apiName?: string): string {
  if (apiName) return apiName;
  
  const prefixMatch = symbol.match(/^[A-Z]{2}-(.+)/);
  const remainder = prefixMatch ? prefixMatch[1] : symbol;
  
  const gradeRemoved = remainder.replace(/-\d{2}$/, '');
  const volumeRemoved = gradeRemoved.replace(/\.v\d+\(\d{4}\)/, '');
  
  const parts = volumeRemoved.split('.');
  const seriesCode = parts[0];
  const issueNum = parts[1] ? parseInt(parts[1]) : null;
  
  const seriesName = SERIES_TO_NAME[seriesCode] || seriesCode;
  
  if (issueNum) {
    return `${seriesName} #${issueNum}`;
  }
  return seriesName;
}

const COMPANY_WEIGHTS: Record<GradingCompany, number> = { CGC: 1.0, CBCS: 0.90, PGX: 0.85, RAW: 1.0 };
const GRADE_MULTIPLIERS: Record<number, number> = {
  10.0: 8.0, 9.9: 5.5, 9.8: 3.5, 9.6: 2.2, 9.4: 1.6, 9.2: 1.35, 9.0: 1.15,
  8.5: 0.95, 8.0: 0.75, 7.5: 0.55, 7.0: 0.40, 6.5: 0.32, 6.0: 0.25,
  5.5: 0.20, 5.0: 0.16, 4.5: 0.13, 4.0: 0.10, 3.5: 0.08, 3.0: 0.06,
  2.5: 0.05, 2.0: 0.04, 1.5: 0.03, 1.0: 0.02, 0.5: 0.01
};
const LABEL_MULTIPLIERS: Record<LabelType, number> = {
  universal: 1.0, qualified: 0.6, modified: 0.4, signature: 1.2
};

function generateVariantExpressions(basePrice: number, spineId: string): VariantExpression[] {
  const expressions: VariantExpression[] = [];
  const companies: GradingCompany[] = ['CGC', 'CBCS', 'PGX'];
  const grades = [9.8, 9.6, 9.4, 9.0, 8.0, 7.0, 6.0, 5.0];
  const labels: LabelType[] = ['universal', 'qualified', 'modified', 'signature'];
  
  const hashCode = (s: string) => s.split('').reduce((a, b) => { a = ((a << 5) - a) + b.charCodeAt(0); return a & a; }, 0);
  const seed = Math.abs(hashCode(spineId));
  
  expressions.push({
    id: `${spineId}-RAW`,
    gradingCompany: 'RAW',
    grade: null,
    labelType: 'universal',
    price: basePrice,
    priceChange: ((seed % 500) - 250) / 100,
    available: true
  });
  
  for (const company of companies) {
    for (const grade of grades) {
      const hasUniversal = ((seed + grade * 100) % 10) > 1;
      const hasQualified = ((seed + grade * 100 + 1) % 10) > 6;
      const hasModified = ((seed + grade * 100 + 2) % 10) > 7;
      const hasSignature = ((seed + grade * 100 + 3) % 10) > 8;
      
      const availableLabels = labels.filter((l, i) => 
        (l === 'universal' && hasUniversal) ||
        (l === 'qualified' && hasQualified) ||
        (l === 'modified' && hasModified) ||
        (l === 'signature' && hasSignature)
      );
      
      for (const label of availableLabels) {
        const gradeMultiplier = GRADE_MULTIPLIERS[grade] || 1.0;
        const companyWeight = COMPANY_WEIGHTS[company];
        const labelMultiplier = LABEL_MULTIPLIERS[label];
        const price = (basePrice * gradeMultiplier * companyWeight * labelMultiplier) + 25;
        const priceVariance = ((seed + grade * 1000 + labels.indexOf(label)) % 800 - 400) / 100;
        
        expressions.push({
          id: `${spineId}-${company}-${grade}-${label}`,
          gradingCompany: company,
          grade,
          labelType: label,
          price: Math.max(price, 1),
          priceChange: priceVariance,
          available: true
        });
      }
    }
  }
  
  return expressions;
}

export default function AssetDetailPage() {
  const [, params] = useRoute('/asset/:assetId');
  const assetId = (params as { assetId?: string })?.assetId || '';
  const [selectedExpression, setSelectedExpression] = useState<VariantExpression | null>(null);

  const { data: accessData } = useAccessMatrix();
  const hasIntelAccess = canAccessFeature(accessData?.accessMatrix || null, 'bureauVisible', accessData?.isAdmin || false).allowed;

  const { data: asset, isLoading, error: assetError } = useQuery<Asset>({
    queryKey: ['/api/assets', assetId],
    queryFn: async () => {
      const response = await fetch(`/api/assets/${encodeURIComponent(assetId)}`);
      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('CANONICAL_ROW_NOT_FOUND');
        }
        throw new Error('Failed to fetch asset');
      }
      return response.json();
    },
    enabled: !!assetId,
    retry: false,
  });

  const { data: tradeLedger } = useQuery<{ trades: TradeEntry[] }>({
    queryKey: ['/api/trades/ledger', assetId],
    queryFn: async () => {
      const response = await fetch(`/api/trades/ledger?assetId=${encodeURIComponent(assetId)}&limit=50`);
      if (!response.ok) return { trades: [] };
      return response.json();
    },
    enabled: !!assetId && !!asset,
  });

  const { data: priceState } = useQuery<PriceState>({
    queryKey: ['/api/prices/state', assetId],
    queryFn: async () => {
      const response = await fetch(`/api/prices/state?assetId=${encodeURIComponent(assetId)}`);
      if (!response.ok) throw new Error('Failed to fetch price state');
      return response.json();
    },
    enabled: !!assetId && !!asset,
  });

  const earlyCanonicalPrice = asset ? getCanonicalPrice(asset) : null;
  
  const variantExpressions = useMemo(() => {
    if (!asset || earlyCanonicalPrice === null) return [];
    return generateVariantExpressions(earlyCanonicalPrice, asset.id);
  }, [asset?.id, earlyCanonicalPrice]);

  const currentExpression = useMemo(() => {
    if (variantExpressions.length === 0) return null;
    if (selectedExpression) {
      const matchById = variantExpressions.find(e => e.id === selectedExpression.id);
      if (matchById) return matchById;
    }
    return variantExpressions.find(e => e.gradingCompany === 'RAW') || variantExpressions[0];
  }, [selectedExpression?.id, variantExpressions]);

  const handleExpressionChange = (expression: VariantExpression) => {
    setSelectedExpression(expression);
  };

  const equitySnapshot = useMemo(() => {
    const tsp = currentExpression?.price ?? earlyCanonicalPrice;
    const hashCode = (s: string) => s.split('').reduce((a, b) => { a = ((a << 5) - a) + b.charCodeAt(0); return a & a; }, 0);
    const seed = Math.abs(hashCode(asset?.id || assetId));
    
    const bidSpread = 0.01 + (seed % 10) * 0.001;
    const askSpread = 0.01 + ((seed + 7) % 10) * 0.001;
    
    const stableTimestamp = new Date(Date.now() - (seed % 60000));
    
    return {
      tsp,
      wav: earlyCanonicalPrice,
      bidPrice: tsp !== null ? tsp * (1 - bidSpread) : null,
      askPrice: tsp !== null ? tsp * (1 + askSpread) : null,
      bidSize: 100 + (seed % 400),
      askSize: 100 + ((seed + 13) % 400),
      liquidityState: 'OPEN' as const,
      stateReason: 'NORMAL' as const,
      lastUpdated: stableTimestamp,
    };
  }, [asset?.id, assetId, currentExpression?.price, earlyCanonicalPrice]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="h-8 w-8 border-2 border-primary rounded-full animate-spin border-t-transparent mx-auto mb-4"></div>
          <p className="text-gray-400">Loading asset details...</p>
        </div>
      </div>
    );
  }

  if (assetError || !asset) {
    const isCanonicalNotFound = assetError?.message === 'CANONICAL_ROW_NOT_FOUND';
    return (
      <div className="max-w-4xl mx-auto text-center py-12">
        <div className="bg-amber-900/20 border border-amber-600/40 rounded-lg p-8 mb-6">
          <h1 className="text-2xl text-amber-400 mb-4">
            {isCanonicalNotFound ? 'Asset exists but canonical row not found' : 'Asset Not Found'}
          </h1>
          <p className="text-gray-300 mb-4 font-mono text-sm">
            asset_id: <span className="text-cyan-400">{assetId}</span>
          </p>
          <p className="text-gray-400 text-sm">
            {isCanonicalNotFound 
              ? 'This asset is known to the ticker but the canonical database row has not yet been resolved. The Oracle may be enriching this asset.'
              : 'The asset you\'re looking for doesn\'t exist in the canonical database.'}
          </p>
        </div>
        <Button asChild>
          <Link href="/trading">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Trading
          </Link>
        </Button>
      </div>
    );
  }

  const displayName = asset.display_name || asset.name || decodeDisplayName(asset.symbol || assetId);
  const assetClass = decodeAssetClass(asset.symbol || assetId);
  
  const canonicalPrice = getCanonicalPrice(asset);
  const canonicalDelta = getCanonicalDelta(asset);
  const canonicalDeltaPercent = getCanonicalDeltaPercent(asset);
  
  // Volume must be derived from actual trades in the trade ledger, not static seed data
  // If no trades have been executed, volume is zero
  const actualTradeVolume = tradeLedger?.trades?.reduce((sum, t) => sum + t.size, 0) ?? 0;
  const volume = actualTradeVolume;
  
  const coverUrl = asset.cover_image_url ?? asset.coverUrl;

  const dominantHouse = asset.housePressure?.dominant_house ? {
    name: asset.housePressure.dominant_house.name,
    code: asset.housePressure.dominant_house.code || asset.housePressure.dominant_house.id.slice(0, 4).toUpperCase(),
    tier: (asset.housePressure.dominant_house.tier || 'II') as 'I' | 'II' | 'III',
    pressure: asset.housePressure.net_pressure > 0 ? 'BUY' as const : asset.housePressure.net_pressure < 0 ? 'SELL' as const : 'NEUTRAL' as const
  } : null;

  const priceHistory = tradeLedger?.trades && tradeLedger.trades.length > 0 ? 
    tradeLedger.trades.map((t) => ({
      tick: t.tick,
      price: t.priceAfter,
      label: `T${t.tick}`
    }))
  : canonicalPrice !== null ? [
      { tick: 0, price: canonicalPrice, label: 'Now' }
    ] : [];

  const tradeMarkers = tradeLedger?.trades?.map(t => ({
    tick: t.tick,
    price: t.priceAfter,
    houseCode: t.houseCode,
    houseTier: t.houseTier,
    direction: t.direction,
    size: t.size,
    isPlayer: false
  })) || [];

  const housePressures = asset.housePressure?.active_houses?.map(h => ({
    houseId: h.house_id,
    houseCode: h.house_code || h.house_id.slice(0, 4).toUpperCase(),
    houseName: h.house_name,
    tier: h.tier || 'II' as const,
    region: h.region,
    netPressure: (h.buy_bias - 0.5) * 100,
    buyVolume: Math.round(h.pressure_weight * 1000 * h.buy_bias),
    sellVolume: Math.round(h.pressure_weight * 1000 * (1 - h.buy_bias)),
    liquidityModifier: h.tier === 'I' ? 1.6 : h.tier === 'III' ? 0.9 : 1.15,
    volatilityModifier: h.tier === 'I' ? 0.75 : h.tier === 'III' ? 1.4 : 1.0,
    alignmentModifier: 1.0
  })) || [];

  const narrativeEvents = tradeLedger?.trades?.slice(0, 10).map((t, idx) => ({
    id: t.id,
    type: 'trade' as const,
    timestamp: new Date(t.timestamp).toLocaleTimeString(),
    title: `${t.houseCode} ${t.direction} ${t.size} units`,
    description: `Impact: ${t.impact > 0 ? '+' : ''}$${t.impact.toFixed(2)}`,
    impact: t.direction === 'BUY' ? 'positive' as const : 'negative' as const,
    impactMagnitude: Math.abs((t.impact / t.preBefore) * 100),
    houseCode: t.houseCode
  })) || [];

  const relatedAssets = asset.relatedAssets?.map(r => ({
    symbol: r.symbol,
    displayName: r.name,
    assetType: null,
    currentPrice: r.price,
    deltaPercent: 0,
    coverUrl: null
  })) || [];

  return (
    <div 
      style={{ 
        maxWidth: '1280px', 
        margin: '0 auto', 
        backgroundColor: '#000', 
        minHeight: '100vh', 
        padding: '16px',
        fontFamily: 'Hind, sans-serif',
        fontWeight: 300,
      }}
    >
      <div style={{ padding: '16px' }}>
        <Breadcrumbs 
          items={[
            { label: 'Dashboard', href: '/' },
            { label: 'Markets', href: '/trading' },
            { label: displayName }
          ]}
        />
      
      <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', paddingBottom: '32px' }}>
        <TickerHero
          symbol={asset.symbol || assetId}
          displayName={displayName}
          assetType={asset.asset_type || asset.type || null}
          currentPrice={currentExpression?.price ?? canonicalPrice}
          deltaPercent={currentExpression?.priceChange ?? canonicalDeltaPercent ?? null}
          scarcityTier={asset.scarcity_tier ?? null}
          publisher={asset.publisher ?? null}
          era={asset.era ?? null}
          keyReason={asset.key_reason ?? null}
          volume={volume}
          coverUrl={coverUrl}
          gradeLabel={currentExpression?.grade !== null ? currentExpression?.grade?.toFixed(1) : null}
          gradingCompany={currentExpression?.gradingCompany !== 'RAW' ? currentExpression?.gradingCompany : null}
        />

        {currentExpression && variantExpressions.length > 0 && (
          <VariantCollapseSelector
            spineId={asset.id}
            displayName={displayName}
            currentExpression={currentExpression}
            expressions={variantExpressions}
            onExpressionChange={handleExpressionChange}
          />
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 400px', gap: '24px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <RimlightCard category="market" tier="primary">
              <RimlightHeader 
                category="market" 
                title="Price Action" 
                subtitle="Trade-based step chart"
                icon={<Activity className="w-4 h-4" />}
              />
              {canonicalPrice !== null ? (
                <PriceStepChart
                  priceHistory={priceHistory}
                  tradeMarkers={tradeMarkers}
                  basePrice={canonicalPrice}
                  currentPrice={canonicalPrice}
                />
              ) : (
                <div 
                  className="flex items-center justify-center text-gray-500"
                  style={{ height: '200px', fontFamily: 'Hind, sans-serif', fontWeight: 300 }}
                >
                  Canonical pricing data not available
                </div>
              )}
            </RimlightCard>

            <RimlightCard category="market" tier="secondary">
              <RimlightHeader 
                category="market" 
                title="House Pressure" 
                subtitle="Institutional positioning"
                icon={(canonicalDelta ?? 0) >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
              />
              <MarketPressurePanel
                houses={housePressures}
                netMarketPressure={asset.housePressure?.net_pressure ?? 0}
                institutionalSkew={asset.housePressure?.institutional_skew ?? 0.5}
              />
            </RimlightCard>

            <RimlightCard category="narrative" tier="secondary">
              <RimlightHeader 
                category="narrative" 
                title="Narrative Feed" 
                subtitle="Recent activity"
                icon={<BookOpen className="w-4 h-4" />}
              />
              <NarrativeNewsFeed events={narrativeEvents} />
            </RimlightCard>

            {relatedAssets.length > 0 && (
              <RimlightCard category="market" tier="tertiary">
                <RelatedInstruments assets={relatedAssets} />
              </RimlightCard>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <RimlightCard category="action" tier="primary">
              <PlayerActionZone
                symbol={asset.symbol || assetId}
                displayName={displayName}
                currentPrice={canonicalPrice}
              />
            </RimlightCard>

            <EquitySnapshotPanel
              tsp={equitySnapshot.tsp}
              wav={equitySnapshot.wav}
              bidPrice={equitySnapshot.bidPrice}
              askPrice={equitySnapshot.askPrice}
              bidSize={equitySnapshot.bidSize}
              askSize={equitySnapshot.askSize}
              liquidityState={equitySnapshot.liquidityState}
              stateReason={equitySnapshot.stateReason}
              lastUpdated={equitySnapshot.lastUpdated}
            />

            <RimlightCard category="identity" tier="secondary">
              <AssetProfileTable
                symbol={asset.symbol || assetId}
                assetClass={asset.asset_class || ''}
                assetType={asset.type || asset.asset_type || ''}
                assetSubclass={asset.asset_subclass}
                instrumentType={asset.instrument_type}
                publisher={asset.publisher}
                era={asset.era}
                eraDisplay={asset.era_display}
                year={asset.year}
                series={asset.series}
                issueNumber={asset.issue_number}
                gradeLabel={asset.grade_label}
                gradeValue={asset.grade_value}
                isKey={asset.is_key}
                keyReason={asset.key_reason}
                scarcityTier={asset.scarcity_tier}
                marketCap={asset.marketCap}
                high52Week={asset.high52Week}
                low52Week={asset.low52Week}
                liquidityScore={asset.liquidityScore}
                volatility={asset.volatility}
                creatorDisplay={asset.creator_display}
              />
            </RimlightCard>

            <RimlightCard category="intelligence" tier="tertiary">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div 
                    className="w-8 h-8 rounded flex items-center justify-center"
                    style={{ backgroundColor: 'rgba(139, 92, 246, 0.15)' }}
                  >
                    {hasIntelAccess ? (
                      <Eye className="w-4 h-4 text-violet-400" />
                    ) : (
                      <Lock className="w-4 h-4 text-zinc-600" />
                    )}
                  </div>
                  <div>
                    <span className="text-sm text-zinc-300 tracking-wide">Intelligence Bureau</span>
                    <span className="block text-[10px] text-zinc-600 uppercase tracking-wider">
                      {hasIntelAccess ? 'Observation available' : 'Clearance required'}
                    </span>
                  </div>
                </div>
                {hasIntelAccess && (
                  <Link href="/intelligence">
                    <div className="flex items-center gap-1 text-xs text-violet-400/70 hover:text-violet-400 transition-colors cursor-pointer">
                      <span>View</span>
                      <ChevronRight className="w-3 h-3" />
                    </div>
                  </Link>
                )}
              </div>
            </RimlightCard>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}
