import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Users, PieChart, TrendingUp, MapPin, Sparkles, AlertCircle } from 'lucide-react';

interface DemographicSegment {
  segment: string;
  percentage: number;
  avgSpend: number;
  motivation: string;
}

interface GeographicDistribution {
  region: string;
  percentage: number;
  trend: string;
}

interface CollectorDemographicsData {
  primaryCollectorTypes: DemographicSegment[];
  geographicDistribution: GeographicDistribution[];
  ageDistribution: { range: string; percentage: number }[];
  collectingMotivations: string[];
  buyerPersona: string;
  marketPenetration: number;
  growthPotential: string;
}

interface CollectorDemographicsWidgetProps {
  comicData: {
    title: string;
    currentPrice?: number;
    keyCategory?: string;
  };
}

export default function CollectorDemographicsWidget({ comicData }: CollectorDemographicsWidgetProps) {
  const [data, setData] = useState<CollectorDemographicsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const fetchDemographics = async () => {
      try {
        setError(false);
        const res = await fetch('/api/ai/detail/collector-demographics', {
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
        console.error('Failed to fetch demographics:', err);
        setError(true);
      } finally {
        setLoading(false);
      }
    };
    fetchDemographics();
  }, [comicData.title]);

  if (loading) {
    return (
      <Card className="!bg-[#1A1F2E]">
        <CardHeader>
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Users className="w-5 h-5 text-pink-400" />
            Collector Demographics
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

  if (error || !data || !data.primaryCollectorTypes) {
    return (
      <Card className="!bg-[#1A1F2E] border-pink-500/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Users className="w-5 h-5 text-pink-400" />
            Collector Demographics
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3 text-muted-foreground">
            <AlertCircle className="w-5 h-5" />
            <p style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              Unable to load demographics. The AI service may be temporarily unavailable.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="!bg-[#1A1F2E] border-pink-500/20">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Users className="w-5 h-5 text-pink-400" />
            Collector Demographics
          </CardTitle>
          <Badge variant="outline" className="bg-pink-500/10 text-pink-400 border-pink-500/30" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Sparkles className="w-3 h-3 mr-1" />
            Insights
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-muted/30 rounded-lg p-4 text-center">
            <p className="text-sm text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Market Penetration</p>
            <p className="text-2xl text-pink-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{data.marketPenetration}%</p>
          </div>
          <div className="bg-muted/30 rounded-lg p-4 text-center">
            <p className="text-sm text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Growth Potential</p>
            <p className="text-lg text-green-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{data.growthPotential}</p>
          </div>
        </div>

        <div>
          <h4 className="text-sm text-muted-foreground mb-3 flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <PieChart className="w-4 h-4" /> Collector Segments
          </h4>
          <div className="space-y-3">
            {data.primaryCollectorTypes.map((segment, idx) => (
              <div key={idx} className="bg-muted/20 rounded-lg p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{segment.segment}</span>
                  <Badge variant="outline" className="text-xs" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{segment.percentage}%</Badge>
                </div>
                <div className="h-2 bg-muted rounded-full overflow-hidden mb-2">
                  <div 
                    className="h-full bg-gradient-to-r from-pink-500 to-purple-500"
                    style={{ width: `${segment.percentage}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Avg Spend: ${segment.avgSpend.toFixed(2)}</span>
                  <span style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{segment.motivation}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h4 className="text-sm text-muted-foreground mb-3 flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <MapPin className="w-4 h-4" /> Geographic Distribution
          </h4>
          <div className="grid grid-cols-2 gap-2">
            {data.geographicDistribution.map((geo, idx) => (
              <div key={idx} className="bg-muted/20 rounded p-2 flex items-center justify-between">
                <span className="text-sm" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{geo.region}</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-pink-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{geo.percentage}%</span>
                  {geo.trend === 'rising' && <TrendingUp className="w-3 h-3 text-green-400" />}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h4 className="text-sm text-muted-foreground mb-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Age Distribution</h4>
          <div className="flex gap-1">
            {(data.ageDistribution || []).map((age, idx) => (
              <div key={idx} className="flex-1 text-center">
                <div 
                  className="bg-gradient-to-t from-pink-500 to-purple-500 rounded-t"
                  style={{ height: `${age.percentage}px`, minHeight: '20px', maxHeight: '60px' }}
                />
                <p className="text-xs text-muted-foreground mt-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{age.range}</p>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h4 className="text-sm text-muted-foreground mb-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Collecting Motivations</h4>
          <div className="flex flex-wrap gap-2">
            {(data.collectingMotivations || []).map((motivation, idx) => (
              <Badge key={idx} variant="outline" className="bg-pink-500/10 text-pink-300 border-pink-500/30" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
                {motivation}
              </Badge>
            ))}
          </div>
        </div>

        <div className="bg-pink-500/10 border border-pink-500/20 rounded-lg p-3">
          <h4 className="text-sm text-pink-400 mb-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Typical Buyer Persona</h4>
          <p className="text-sm text-foreground/80" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{data.buyerPersona}</p>
        </div>
      </CardContent>
    </Card>
  );
}
