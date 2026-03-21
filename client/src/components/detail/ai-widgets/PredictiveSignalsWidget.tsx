import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TrendingUp, TrendingDown, Minus, Target, AlertTriangle, Sparkles, AlertCircle } from 'lucide-react';

interface Outlook {
  direction: 'up' | 'down' | 'stable';
  confidence: number;
  targetPrice: number;
  timeframe: string;
}

interface TechnicalSignal {
  indicator: string;
  signal: 'bullish' | 'bearish' | 'neutral';
  strength: number;
}

interface PredictiveSignalsData {
  shortTermOutlook: Outlook;
  mediumTermOutlook: Outlook;
  longTermOutlook: Outlook;
  technicalSignals: TechnicalSignal[];
  priceDrivers: string[];
  riskFactors: string[];
  buyZone: { low: number; high: number };
  sellZone: { low: number; high: number };
  overallRating: string;
}

interface PredictiveSignalsWidgetProps {
  comicData: {
    title: string;
    currentPrice: number;
    keyCategory?: string;
    publisher?: string;
    year?: number;
  };
}

export default function PredictiveSignalsWidget({ comicData }: PredictiveSignalsWidgetProps) {
  const [data, setData] = useState<PredictiveSignalsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const fetchSignals = async () => {
      try {
        setError(false);
        const res = await fetch('/api/ai/detail/predictive-signals', {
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
        console.error('Failed to fetch predictive signals:', err);
        setError(true);
      } finally {
        setLoading(false);
      }
    };
    fetchSignals();
  }, [comicData.title]);

  const DirectionIcon = ({ direction }: { direction: string }) => {
    if (direction === 'up') return <TrendingUp className="w-4 h-4 text-green-400" />;
    if (direction === 'down') return <TrendingDown className="w-4 h-4 text-red-400" />;
    return <Minus className="w-4 h-4 text-yellow-400" />;
  };

  const getRatingColor = (rating: string) => {
    if (rating.includes('buy')) return 'text-green-400 bg-green-500/10 border-green-500/30';
    if (rating.includes('sell')) return 'text-red-400 bg-red-500/10 border-red-500/30';
    return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30';
  };

  if (loading) {
    return (
      <Card className="!bg-[#1A1F2E]">
        <CardHeader>
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Target className="w-5 h-5 text-cyan-400" />
            Predictive Signals
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            <div className="grid grid-cols-3 gap-4">
              {[1, 2, 3].map(i => <div key={i} className="h-24 bg-muted rounded" />)}
            </div>
            <div className="h-32 bg-muted rounded" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error || !data) {
    return (
      <Card className="!bg-[#1A1F2E] border-cyan-500/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Target className="w-5 h-5 text-cyan-400" />
            Predictive Signals
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3 text-muted-foreground">
            <AlertCircle className="w-5 h-5" />
            <p style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              Unable to load price predictions. The AI service may be temporarily unavailable.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="!bg-[#1A1F2E] border-cyan-500/20">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Target className="w-5 h-5 text-cyan-400" />
            Predictive Signals
          </CardTitle>
          <Badge variant="outline" className={getRatingColor(data.overallRating)} style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            {data.overallRating.toUpperCase()}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { label: 'Short Term', outlook: data.shortTermOutlook },
            { label: 'Medium Term', outlook: data.mediumTermOutlook },
            { label: 'Long Term', outlook: data.longTermOutlook }
          ].map(({ label, outlook }) => (
            <div key={label} className="bg-muted/30 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{label}</span>
                <DirectionIcon direction={outlook.direction} />
              </div>
              <p className="text-lg text-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
                ${outlook.targetPrice.toFixed(2)}
              </p>
              <div className="flex items-center justify-between mt-2">
                <span className="text-xs text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{outlook.timeframe}</span>
                <Badge variant="outline" className="text-xs" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
                  {outlook.confidence}% conf
                </Badge>
              </div>
            </div>
          ))}
        </div>

        <div>
          <h4 className="text-sm text-muted-foreground mb-3" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Technical Indicators</h4>
          <div className="space-y-2">
            {data.technicalSignals.map((signal, idx) => (
              <div key={idx} className="flex items-center justify-between bg-muted/20 rounded p-2">
                <span className="text-sm" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{signal.indicator}</span>
                <div className="flex items-center gap-2">
                  <Badge 
                    variant="outline" 
                    className={
                      signal.signal === 'bullish' ? 'text-green-400 border-green-500/30' :
                      signal.signal === 'bearish' ? 'text-red-400 border-red-500/30' :
                      'text-yellow-400 border-yellow-500/30'
                    }
                    style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}
                  >
                    {signal.signal}
                  </Badge>
                  <span className="text-xs text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{signal.strength}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-3">
            <h4 className="text-sm text-green-400 mb-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Buy Zone</h4>
            <p className="text-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              ${data.buyZone.low.toFixed(2)} - ${data.buyZone.high.toFixed(2)}
            </p>
          </div>
          <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3">
            <h4 className="text-sm text-red-400 mb-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Sell Zone</h4>
            <p className="text-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              ${data.sellZone.low.toFixed(2)} - ${data.sellZone.high.toFixed(2)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <h4 className="text-sm text-muted-foreground mb-2 flex items-center gap-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              <TrendingUp className="w-3 h-3 text-green-400" /> Price Drivers
            </h4>
            <ul className="space-y-1">
              {data.priceDrivers.map((driver, idx) => (
                <li key={idx} className="text-sm text-foreground/80" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>• {driver}</li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="text-sm text-muted-foreground mb-2 flex items-center gap-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              <AlertTriangle className="w-3 h-3 text-yellow-400" /> Risk Factors
            </h4>
            <ul className="space-y-1">
              {data.riskFactors.map((risk, idx) => (
                <li key={idx} className="text-sm text-foreground/80" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>• {risk}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="text-xs text-muted-foreground flex items-center gap-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
          <Sparkles className="w-3 h-3" /> AI-generated analysis based on market patterns
        </div>
      </CardContent>
    </Card>
  );
}
