import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Radar, Target, Trophy, TrendingUp, Sparkles, AlertCircle } from 'lucide-react';

interface RadarDimension {
  dimension: string;
  score: number;
  benchmark: number;
  insight: string;
}

interface Competitor {
  name: string;
  price: number;
  strengthVsThis: string;
}

interface MarketPositionRadarData {
  overallPosition: number;
  positionLabel: string;
  radarDimensions: RadarDimension[];
  competitiveAdvantages: string[];
  competitiveWeaknesses: string[];
  marketShare: number;
  competitors: Competitor[];
  strategicRecommendation: string;
}

interface MarketPositionRadarWidgetProps {
  comicData: {
    title: string;
    currentPrice?: number;
    publisher?: string;
    keyCategory?: string;
  };
}

export default function MarketPositionRadarWidget({ comicData }: MarketPositionRadarWidgetProps) {
  const [data, setData] = useState<MarketPositionRadarData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const fetchPosition = async () => {
      try {
        setError(false);
        const res = await fetch('/api/ai/detail/market-position-radar', {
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
        console.error('Failed to fetch market position:', err);
        setError(true);
      } finally {
        setLoading(false);
      }
    };
    fetchPosition();
  }, [comicData.title]);

  if (loading) {
    return (
      <Card className="!bg-[#1A1F2E]">
        <CardHeader>
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Radar className="w-5 h-5 text-indigo-400" />
            Market Position
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            <div className="h-32 bg-muted rounded" />
            <div className="h-20 bg-muted rounded" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error || !data) {
    return (
      <Card className="!bg-[#1A1F2E] border-indigo-500/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Radar className="w-5 h-5 text-indigo-400" />
            Market Position
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3 text-muted-foreground">
            <AlertCircle className="w-5 h-5" />
            <p style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              Unable to load market position. The AI service may be temporarily unavailable.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="!bg-[#1A1F2E] border-indigo-500/20">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Radar className="w-5 h-5 text-indigo-400" />
            Market Position
          </CardTitle>
          <Badge variant="outline" className="bg-indigo-500/10 text-indigo-400 border-indigo-500/30" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            {data.positionLabel}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex items-center justify-between bg-muted/30 rounded-lg p-4">
          <div>
            <p className="text-sm text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Overall Position Score</p>
            <p className="text-3xl text-indigo-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{data.overallPosition}/100</p>
          </div>
          <div className="text-right">
            <p className="text-sm text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Market Share</p>
            <p className="text-lg text-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{data.marketShare}%</p>
          </div>
        </div>

        <div>
          <h4 className="text-sm text-muted-foreground mb-3 flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Target className="w-4 h-4" /> Position Dimensions
          </h4>
          <div className="space-y-3">
            {data.radarDimensions.map((dim, idx) => (
              <div key={idx} className="bg-muted/20 rounded-lg p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{dim.dimension}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-indigo-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{dim.score}%</span>
                    <span className="text-xs text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
                      (Benchmark: {dim.benchmark}%)
                    </span>
                  </div>
                </div>
                <div className="relative h-2 bg-muted rounded-full overflow-hidden">
                  <div 
                    className="absolute h-full bg-muted-foreground/30 rounded-full"
                    style={{ width: `${dim.benchmark}%` }}
                  />
                  <div 
                    className="absolute h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full"
                    style={{ width: `${dim.score}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground mt-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{dim.insight}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <h4 className="text-sm text-muted-foreground mb-2 flex items-center gap-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              <Trophy className="w-3 h-3 text-green-400" /> Advantages
            </h4>
            <ul className="space-y-1">
              {data.competitiveAdvantages.map((adv, idx) => (
                <li key={idx} className="text-xs text-green-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>+ {adv}</li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="text-sm text-muted-foreground mb-2 flex items-center gap-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              <TrendingUp className="w-3 h-3 text-red-400 rotate-180" /> Weaknesses
            </h4>
            <ul className="space-y-1">
              {data.competitiveWeaknesses.map((weak, idx) => (
                <li key={idx} className="text-xs text-red-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>- {weak}</li>
              ))}
            </ul>
          </div>
        </div>

        {data.competitors.length > 0 && (
          <div>
            <h4 className="text-sm text-muted-foreground mb-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Competitive Landscape</h4>
            <div className="space-y-2">
              {data.competitors.slice(0, 3).map((comp, idx) => (
                <div key={idx} className="flex items-center justify-between bg-muted/20 rounded p-2">
                  <span className="text-sm text-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{comp.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>${comp.price.toFixed(2)}</span>
                    <Badge variant="outline" className="text-xs" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{comp.strengthVsThis}</Badge>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-lg p-3">
          <div className="flex items-center gap-2 mb-1">
            <Sparkles className="w-4 h-4 text-indigo-400" />
            <h4 className="text-sm text-indigo-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Strategic Recommendation</h4>
          </div>
          <p className="text-sm text-foreground/80" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{data.strategicRecommendation}</p>
        </div>
      </CardContent>
    </Card>
  );
}
