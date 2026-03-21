import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Scale, TrendingUp, TrendingDown, Sparkles, AlertCircle } from 'lucide-react';

interface ComparableSale {
  title: string;
  grade: string;
  salePrice: number;
  saleDate: string;
  platform: string;
  relevanceScore: number;
}

interface MarketContext {
  avgPriceInCategory: number;
  percentileRank: number;
  priceToComps: string;
}

interface ComparablesSalesData {
  recentSales: ComparableSale[];
  comparableBooks: ComparableSale[];
  marketContext: MarketContext;
  priceTrend: string;
  fairValueEstimate: number;
  confidence: number;
  buyRecommendation: string;
}

interface ComparablesSalesWidgetProps {
  comicData: {
    title: string;
    currentPrice: number;
    publisher?: string;
    keyCategory?: string;
    year?: number;
  };
}

export default function ComparablesSalesWidget({ comicData }: ComparablesSalesWidgetProps) {
  const [data, setData] = useState<ComparablesSalesData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const fetchComparables = async () => {
      try {
        setError(false);
        const res = await fetch('/api/ai/detail/comparables-sales', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(comicData)
        });
        const result = await res.json();
        if (result.success && result.data) {
          setData(result.data);
        } else {
          setError(true);
        }
      } catch (err) {
        console.error('Failed to fetch comparables:', err);
        setError(true);
      } finally {
        setLoading(false);
      }
    };
    fetchComparables();
  }, [comicData.title]);

  if (loading) {
    return (
      <Card className="!bg-[#1A1F2E]">
        <CardHeader>
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Scale className="w-5 h-5 text-emerald-400" />
            Comparable Sales
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            <div className="h-20 bg-muted rounded" />
            <div className="h-32 bg-muted rounded" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error || !data) {
    return (
      <Card className="!bg-[#1A1F2E] border-emerald-500/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Scale className="w-5 h-5 text-emerald-400" />
            Comparable Sales
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3 text-muted-foreground">
            <AlertCircle className="w-5 h-5" />
            <p style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              Unable to load comparable sales. The AI service may be temporarily unavailable.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const valueDiff = ((data.fairValueEstimate - comicData.currentPrice) / comicData.currentPrice) * 100;

  return (
    <Card className="!bg-[#1A1F2E] border-emerald-500/20">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Scale className="w-5 h-5 text-emerald-400" />
            Comparable Sales
          </CardTitle>
          <Badge variant="outline" className="bg-emerald-500/10 text-emerald-400 border-emerald-500/30" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Sparkles className="w-3 h-3 mr-1" />
            Market Intel
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-muted/30 rounded-lg p-4 text-center">
            <p className="text-sm text-muted-foreground mb-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Fair Value Estimate</p>
            <p className="text-2xl text-emerald-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              ${data.fairValueEstimate.toFixed(2)}
            </p>
            <p className="text-xs text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              {data.confidence}% confidence
            </p>
          </div>
          <div className="bg-muted/30 rounded-lg p-4 text-center">
            <p className="text-sm text-muted-foreground mb-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Current vs Fair Value</p>
            <p className={`text-2xl ${valueDiff > 0 ? 'text-green-400' : valueDiff < 0 ? 'text-red-400' : 'text-yellow-400'}`} style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              {valueDiff > 0 ? '+' : ''}{valueDiff.toFixed(1)}%
            </p>
            <p className="text-xs text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              {valueDiff > 0 ? 'Undervalued' : valueDiff < 0 ? 'Overvalued' : 'Fair Price'}
            </p>
          </div>
        </div>

        <div>
          <h4 className="text-sm text-muted-foreground mb-3" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Recent Sales</h4>
          <div className="space-y-2">
            {data.recentSales.slice(0, 4).map((sale, idx) => (
              <div key={idx} className="flex items-center justify-between bg-muted/20 rounded p-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-foreground truncate" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{sale.title}</p>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{sale.grade}</Badge>
                    <span className="text-xs text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{sale.platform}</span>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm text-emerald-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>${sale.salePrice.toFixed(2)}</p>
                  <p className="text-xs text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{sale.saleDate}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h4 className="text-sm text-muted-foreground mb-3" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Comparable Books</h4>
          <div className="space-y-2">
            {data.comparableBooks.slice(0, 3).map((comp, idx) => (
              <div key={idx} className="flex items-center justify-between bg-muted/20 rounded p-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-foreground truncate" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{comp.title}</p>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{comp.grade}</Badge>
                    <span className="text-xs text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
                      {comp.relevanceScore}% match
                    </span>
                  </div>
                </div>
                <p className="text-sm text-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>${comp.salePrice.toFixed(2)}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-muted/30 rounded-lg p-3">
          <h4 className="text-sm text-muted-foreground mb-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Market Context</h4>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div>
              <p className="text-xs text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Avg in Category</p>
              <p className="text-sm text-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>${data.marketContext.avgPriceInCategory.toFixed(2)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Percentile</p>
              <p className="text-sm text-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{data.marketContext.percentileRank}%</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Price to Comps</p>
              <p className="text-sm text-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{data.marketContext.priceToComps}</p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {data.priceTrend === 'rising' ? (
              <TrendingUp className="w-4 h-4 text-green-400" />
            ) : data.priceTrend === 'falling' ? (
              <TrendingDown className="w-4 h-4 text-red-400" />
            ) : (
              <span className="w-4 h-4 text-yellow-400">→</span>
            )}
            <span className="text-sm text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              Price Trend: {data.priceTrend}
            </span>
          </div>
          <Badge 
            variant="outline" 
            className={
              data.buyRecommendation.includes('buy') ? 'text-green-400 border-green-500/30 bg-green-500/10' :
              data.buyRecommendation.includes('sell') ? 'text-red-400 border-red-500/30 bg-red-500/10' :
              'text-yellow-400 border-yellow-500/30 bg-yellow-500/10'
            }
            style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}
          >
            {data.buyRecommendation}
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}
