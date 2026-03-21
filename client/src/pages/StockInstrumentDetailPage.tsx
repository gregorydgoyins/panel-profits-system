/**
 * STOCK INSTRUMENT DETAIL PAGE — ENHANCED CANONICAL BINDING
 * 
 * Consumes: /api/assets/:assetId (direct fetch by ID)
 * 
 * FEATURES:
 * - Bollinger Bands chart with 20-day SMA
 * - RSI indicator with overbought/oversold zones
 * - 30/60/90 day price history table
 * - Related news stories
 * - Creator bios
 * - Cover variant showcase
 * - Financial history timeline
 * 
 * UI RULES:
 * - Renders API values as-is
 * - Shows "—" for null values
 * - NO client-side calculation of deltas, trends, or prices
 * - NO placeholders or mock data
 */

import { useParams, Link } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, TrendingUp, TrendingDown, Minus, Star, Shield, Clock, DollarSign, BarChart3, Activity } from 'lucide-react';
import { 
  IntelligenceStrip, 
  MarketMechanicsPanel, 
  NarrativeContextRibbon,
  BollingerBandChart,
  RSIChart,
  PriceHistoryTable,
  RelatedNewsSection,
  CreatorBioSection,
  VariantShowcase
} from '@/components/detail';

interface AssetResponse {
  id: string;
  asset_id: string;
  symbol: string;
  name: string;
  display_name: string;
  asset_type: string;
  category: string;
  wav: number | null;
  tsp: number | null;
  canonical_share_price: number | null;
  share_price: number | null;
  grade_label: string | null;
  grading_company: string | null;
  scarcity_tier: string | null;
  cover_image_url?: string | null;
  publisher?: string | null;
  era?: string | null;
  series_title?: string | null;
  issue_number?: string | null;
  variant_type?: string | null;
  delta?: number | null;
  delta_percent?: number | null;
  trend?: 'up' | 'down' | 'flat' | null;
  volume_24h?: number | null;
  market_cap?: number | null;
  metadata?: {
    title?: string;
    source_url?: string;
  };
  price_domain: string;
  success?: boolean;
  error?: string;
}

export default function StockInstrumentDetailPage() {
  const { symbol } = useParams<{ symbol: string }>();
  
  const { data: asset, isLoading, error } = useQuery<AssetResponse>({
    queryKey: ['/api/assets', symbol],
    queryFn: async () => {
      const res = await fetch(`/api/assets/${symbol}`);
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP ${res.status}`);
      }
      return res.json();
    },
    enabled: !!symbol,
    retry: false,
  });

  const cleanSeriesName = (name: string): string => {
    return name
      .replace(/^The\s+/i, '')
      .replace(/\s*\(\d{4}[s]?\)\s*/g, '')
      .replace(/\s*\[\d{4}[s]?\]\s*/g, '')
      .replace(/\s*Vol\.\s*\d+/gi, '')
      .trim();
  };

  const seriesNameForStats = asset?.display_name 
    ? cleanSeriesName(asset.display_name.split('#')[0]?.trim() || asset.display_name)
    : '';

  const { data: priceStatsData } = useQuery<{ data: { high: number; low: number; avg: number; count: number }[] }>({
    queryKey: ['/api/price-stats-all', seriesNameForStats],
    queryFn: async () => {
      const res = await fetch(`/api/price-stats-all/${encodeURIComponent(seriesNameForStats)}`);
      if (!res.ok) throw new Error('Failed to fetch price stats');
      return res.json();
    },
    enabled: !!seriesNameForStats,
  });

  const priceStats = priceStatsData?.data?.[0] || null;

  const formatPrice = (price: number | null | undefined): string => {
    if (price === null || price === undefined) return '—';
    return price.toFixed(2);
  };

  const getCoverPrice = (era: string | undefined, year: number | undefined): number => {
    if (era === 'Golden Age' || (year && year < 1956)) return 0.10;
    if (era === 'Silver Age' || (year && year >= 1956 && year < 1970)) return 0.12;
    if (era === 'Bronze Age' || (year && year >= 1970 && year < 1985)) return 0.35;
    if (era === 'Copper Age' || (year && year >= 1985 && year < 1992)) return 0.75;
    if (era === 'Modern Age' || (year && year >= 1992)) return 2.99;
    return 0.12;
  };

  const getScarcityColor = (tier: string | null | undefined): string => {
    if (!tier) return 'text-muted-foreground';
    const colors: Record<string, string> = {
      common: 'text-gray-400',
      uncommon: 'text-green-400',
      rare: 'text-blue-400',
      epic: 'text-purple-400',
      legendary: 'text-yellow-400',
      mythic: 'text-amber-400',
    };
    return colors[tier.toLowerCase()] || 'text-muted-foreground';
  };

  const getTrendInfo = (trend: string | null | undefined, delta: number | null | undefined) => {
    if (trend === 'up' || (delta && delta > 0)) {
      return { icon: TrendingUp, color: 'text-green-400', bg: 'bg-green-500/10' };
    }
    if (trend === 'down' || (delta && delta < 0)) {
      return { icon: TrendingDown, color: 'text-red-400', bg: 'bg-red-500/10' };
    }
    return { icon: Minus, color: 'text-zinc-400', bg: 'bg-zinc-500/10' };
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background p-6">
        <div className="max-w-7xl mx-auto">
          <div className="text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            Loading asset data...
          </div>
        </div>
      </div>
    );
  }

  if (error || !asset || asset.error) {
    return (
      <div className="min-h-screen bg-background p-6">
        <div className="max-w-7xl mx-auto space-y-4">
          <Link href="/trading" className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Back to Trading
          </Link>
          <div className="text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            {error?.message || asset?.error || `Asset "${symbol}" not found`}
          </div>
        </div>
      </div>
    );
  }

  const sharePrice = asset.canonical_share_price ?? asset.share_price ?? asset.tsp;
  const displayName = asset.display_name || asset.name || 'Unknown Asset';
  const trendInfo = getTrendInfo(asset.trend, asset.delta);
  const TrendIcon = trendInfo.icon;
  
  const seriesTitle = asset.series_title || displayName.split('#')[0]?.trim() || displayName;
  const issueNumber = asset.issue_number || displayName.match(/#(\d+)/)?.[1];

  const mechanicsMetrics = [
    { label: 'WAV', value: asset.wav !== null ? `$${formatPrice(asset.wav)}` : '—', sublabel: 'Whole Asset Value' },
    { label: 'TSP', value: sharePrice !== null ? `$${formatPrice(sharePrice)}` : '—', sublabel: 'Traded Share Price' },
    { label: 'Grade', value: asset.grade_label || '—', sublabel: asset.grading_company || 'Grading' },
    { label: 'Scarcity', value: asset.scarcity_tier?.toUpperCase() || '—', sublabel: 'Tier' },
  ];

  const narrativePoints = [
    { text: `${asset.asset_type?.charAt(0).toUpperCase()}${asset.asset_type?.slice(1) || 'Asset'} trading instrument.` },
    { text: sharePrice !== null ? `Current share price: $${formatPrice(sharePrice)}` : 'Pricing data unavailable.' },
    ...(asset.grade_label ? [{ text: `Graded ${asset.grade_label} by ${asset.grading_company || 'Unknown'}` }] : []),
    ...(asset.publisher ? [{ text: `Published by ${asset.publisher}` }] : []),
    ...(asset.era ? [{ text: `${asset.era.charAt(0).toUpperCase()}${asset.era.slice(1)} Age comic` }] : []),
  ];

  return (
    <div className="min-h-screen bg-background">
      <IntelligenceStrip
        ticker={asset.symbol}
        name={displayName}
        currentPrice={sharePrice ?? 0}
        priceChange={asset.delta ?? 0}
        priceChangePercent={asset.delta_percent ?? 0}
        category="stock"
        categoryLabel={asset.category || 'Comic'}
      />

      <div className="max-w-7xl mx-auto p-6 space-y-6">
        <Link href="/trading" className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors text-sm">
          <ArrowLeft className="w-4 h-4" />
          Back to Trading
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-card/50 border border-border rounded-lg p-6">
              <div className="flex items-start justify-between gap-4 mb-6">
                <div className="flex-1">
                  <h1 className="text-2xl font-medium text-foreground mb-2" style={{ fontFamily: 'Hind, sans-serif' }}>
                    {displayName}
                  </h1>
                  <div className="flex flex-wrap items-center gap-3">
                    {asset.publisher && (
                      <span className="text-sm text-zinc-400">{asset.publisher}</span>
                    )}
                    {asset.era && (
                      <span className="text-xs px-2 py-0.5 rounded bg-amber-500/20 text-amber-400">
                        {asset.era.toUpperCase()} AGE
                      </span>
                    )}
                    {asset.variant_type && asset.variant_type !== 'Standard' && (
                      <span className="text-xs px-2 py-0.5 rounded bg-purple-500/20 text-purple-400">
                        {asset.variant_type}
                      </span>
                    )}
                  </div>
                </div>
                {asset.cover_image_url && (
                  <div className="w-24 h-36 rounded-lg overflow-hidden border border-zinc-700 shrink-0">
                    <img 
                      src={asset.cover_image_url} 
                      alt={displayName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
              </div>
              
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-zinc-800/30 rounded-lg p-4">
                  <div className="flex items-center gap-2 text-xs text-zinc-500 mb-1">
                    <DollarSign className="w-3 h-3" />
                    Share Price
                  </div>
                  <div className="text-xl text-white font-medium" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                    {sharePrice !== null ? `$${formatPrice(sharePrice)}` : '—'}
                  </div>
                  {asset.delta !== null && asset.delta !== undefined && (
                    <div className={`flex items-center gap-1 mt-1 text-sm ${trendInfo.color}`}>
                      <TrendIcon className="w-3 h-3" />
                      <span>{asset.delta >= 0 ? '+' : ''}{asset.delta.toFixed(2)} ({asset.delta_percent?.toFixed(1)}%)</span>
                    </div>
                  )}
                </div>
                
                <div className="bg-zinc-800/30 rounded-lg p-4">
                  <div className="flex items-center gap-2 text-xs text-zinc-500 mb-1">
                    <TrendingUp className="w-3 h-3 text-green-400" />
                    ATH (TSP)
                  </div>
                  <div className="text-xl text-green-400 font-medium" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                    {priceStats?.high ? `$${formatPrice(priceStats.high / 100)}` : '—'}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-zinc-500 mt-2">
                    <TrendingDown className="w-3 h-3 text-red-400" />
                    ATL (TSP)
                  </div>
                  <div className="text-lg text-red-400 font-medium" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                    {priceStats?.low ? `$${formatPrice(priceStats.low / 100)}` : '—'}
                  </div>
                </div>
                
                <div className="bg-zinc-800/30 rounded-lg p-4">
                  <div className="flex items-center gap-2 text-xs text-zinc-500 mb-1">
                    <Shield className="w-3 h-3" />
                    Grade
                  </div>
                  <div className="text-xl text-white font-medium">
                    {asset.grade_label || '—'}
                  </div>
                  {asset.grading_company && (
                    <div className="text-xs text-zinc-500 mt-1">{asset.grading_company}</div>
                  )}
                </div>
                
                <div className="bg-zinc-800/30 rounded-lg p-4">
                  <div className="flex items-center gap-2 text-xs text-zinc-500 mb-1">
                    <Star className="w-3 h-3" />
                    Scarcity
                  </div>
                  <div className={`text-xl font-medium ${getScarcityColor(asset.scarcity_tier)}`}>
                    {asset.scarcity_tier?.toUpperCase() || '—'}
                  </div>
                </div>
              </div>

              {(asset.volume_24h || asset.market_cap) && (
                <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t border-zinc-800">
                  {asset.volume_24h !== null && (
                    <div className="flex items-center gap-2">
                      <Activity className="w-4 h-4 text-zinc-500" />
                      <span className="text-sm text-zinc-400">24h Volume:</span>
                      <span className="text-sm text-white">{asset.volume_24h.toLocaleString()}</span>
                    </div>
                  )}
                  {asset.market_cap !== null && (
                    <div className="flex items-center gap-2">
                      <DollarSign className="w-4 h-4 text-zinc-500" />
                      <span className="text-sm text-zinc-400">Market Cap:</span>
                      <span className="text-sm text-white">${asset.market_cap.toLocaleString()}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            <BollingerBandChart assetId={asset.id || symbol || ''} seriesName={seriesTitle} />
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <RSIChart assetId={asset.id || symbol || ''} seriesName={seriesTitle} />
              <PriceHistoryTable assetId={asset.id || symbol || ''} seriesName={seriesTitle} />
            </div>

            <MarketMechanicsPanel metrics={mechanicsMetrics} />

            <NarrativeContextRibbon points={narrativePoints} />
          </div>

          <div className="space-y-6">
            <VariantShowcase seriesTitle={seriesTitle} issueNumber={issueNumber} />
            
            <RelatedNewsSection assetId={asset.id || symbol || ''} assetName={displayName} />
            
            <CreatorBioSection 
              assetId={asset.id || symbol || ''} 
              seriesTitle={seriesTitle}
              issueNumber={issueNumber}
            />
          </div>
        </div>

        <div className="text-xs text-muted-foreground/60 text-center pt-4" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
          Data source: {asset.price_domain || 'CANONICAL'} • Asset ID: {asset.asset_id || symbol}
        </div>
      </div>
    </div>
  );
}
