/**
 * NON-STOCK ASSET DETAIL PAGE — CANONICAL BINDING
 * 
 * Consumes: /api/tickers/live-market (filtered by symbol)
 * 
 * UI RULES:
 * - Renders API values as-is
 * - Shows "—" for null values
 * - NO client-side calculation
 * - NO placeholders or mock data
 */

import { useParams } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { MarketMechanicsPanel, NarrativeContextRibbon } from '@/components/detail';
import { TickerHero } from '@/components/detail/TickerHero';

interface LiveMarketTickerItem {
  id: string;
  symbol: string;
  display_name: string;
  asset_type: string;
  wav: number | null;
  share_price: number | null;
  valuation_state: 'stable' | 'appreciating' | 'depreciating' | null;
  scarcity_tier: 'mythic' | 'legendary' | 'epic' | 'rare' | 'uncommon' | 'common' | null;
  cover_image_url: string | null;
  detail_url: string;
}

interface LiveMarketResponse {
  success: boolean;
  data: LiveMarketTickerItem[];
  count: number;
  surface: string;
  pricing_engine: string;
}

export default function NonStockAssetDetailPage() {
  const { symbol } = useParams<{ symbol: string }>();
  
  const { data: response, isLoading, error } = useQuery<LiveMarketResponse>({
    queryKey: ['/api/tickers/live-market', symbol],
    queryFn: async () => {
      const res = await fetch('/api/tickers/live-market');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    },
    enabled: !!symbol,
  });

  const asset = response?.data?.find(a => a.symbol === symbol);

  const formatPrice = (price: number | null): string => {
    if (price === null) return '—';
    return price.toFixed(2);
  };

  const formatWav = (wav: number | null): string => {
    if (wav === null) return '—';
    return `$${wav.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const getValuationLabel = (state: 'stable' | 'appreciating' | 'depreciating' | null): string => {
    if (state === 'appreciating') return 'APPRECIATING';
    if (state === 'depreciating') return 'DEPRECIATING';
    if (state === 'stable') return 'STABLE';
    return '—';
  };

  const getScarcityLabel = (tier: string | null): string => {
    if (!tier) return '—';
    return tier.toUpperCase();
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background p-6">
        <div className="max-w-4xl mx-auto">
          <div className="text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            Loading asset data...
          </div>
        </div>
      </div>
    );
  }

  if (error || !asset) {
    return (
      <div className="min-h-screen bg-background p-6">
        <div className="max-w-4xl mx-auto">
          <div className="text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            {error ? 'Failed to load asset data' : `Asset "${symbol}" not found`}
          </div>
        </div>
      </div>
    );
  }

  const assetTypeLabel = asset.asset_type.charAt(0).toUpperCase() + asset.asset_type.slice(1);

  const mechanicsMetrics = [
    { label: 'Liquidity', value: '—', sublabel: 'Based on scarcity tier' },
    { label: 'Volatility', value: '—', sublabel: 'Not yet bound' },
    { label: 'Pressure', value: getValuationLabel(asset.valuation_state), sublabel: 'Valuation direction' },
    { label: 'Volume', value: '—', sublabel: 'Not yet bound' },
  ];

  const narrativePoints = [
    { text: `${assetTypeLabel} market instrument.` },
    { text: asset.wav !== null ? `Whole Asset Valuation (WAV): ${formatWav(asset.wav)}` : 'WAV data unavailable.' },
    { text: asset.scarcity_tier ? `Scarcity tier: ${getScarcityLabel(asset.scarcity_tier)}` : 'Scarcity data unavailable.' },
  ];

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <TickerHero
          symbol={asset.symbol}
          displayName={asset.display_name}
          assetType={asset.asset_type}
          currentPrice={asset.share_price}
          deltaPercent={null}
          scarcityTier={asset.scarcity_tier}
          publisher={null}
          era={null}
          keyReason={null}
          volume={null}
          coverUrl={asset.cover_image_url}
        />

        <MarketMechanicsPanel metrics={mechanicsMetrics} />

        <NarrativeContextRibbon points={narrativePoints} />

        <div className="text-xs text-muted-foreground/60 text-center" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
          Data source: anchorDerivation • Surface: live-market
        </div>
      </div>
    </div>
  );
}
