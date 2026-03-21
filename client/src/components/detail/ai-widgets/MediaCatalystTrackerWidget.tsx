import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Film, Calendar, TrendingUp, Star, Sparkles, AlertCircle } from 'lucide-react';

interface MediaProject {
  title: string;
  type: string;
  status: string;
  releaseDate: string;
  impactEstimate: string;
  characters: string[];
}

interface HistoricalCatalyst {
  event: string;
  date: string;
  priceImpact: string;
}

interface MediaCatalystTrackerData {
  upcomingProjects: MediaProject[];
  historicalCatalysts: HistoricalCatalyst[];
  mediaSentiment: number;
  nextMajorEvent: string;
  expectedPriceImpact: string;
  mediaMomentum: string;
  speculation: string;
}

interface MediaCatalystTrackerWidgetProps {
  comicData: {
    title: string;
    characters?: string[];
    publisher?: string;
  };
}

export default function MediaCatalystTrackerWidget({ comicData }: MediaCatalystTrackerWidgetProps) {
  const [data, setData] = useState<MediaCatalystTrackerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const fetchCatalysts = async () => {
      try {
        setError(false);
        const res = await fetch('/api/ai/detail/media-catalyst-tracker', {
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
        console.error('Failed to fetch media catalysts:', err);
        setError(true);
      } finally {
        setLoading(false);
      }
    };
    fetchCatalysts();
  }, [comicData.title]);

  const getStatusColor = (status: string) => {
    if (status.includes('Production') || status.includes('Filming')) return 'text-green-400 bg-green-500/10 border-green-500/30';
    if (status.includes('Announced') || status.includes('Development')) return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30';
    if (status.includes('Released')) return 'text-blue-400 bg-blue-500/10 border-blue-500/30';
    return 'text-gray-400 bg-gray-500/10 border-gray-500/30';
  };

  if (loading) {
    return (
      <Card className="!bg-[#1A1F2E]">
        <CardHeader>
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Film className="w-5 h-5 text-red-400" />
            Media Catalyst Tracker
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
      <Card className="!bg-[#1A1F2E] border-red-500/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Film className="w-5 h-5 text-red-400" />
            Media Catalyst Tracker
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3 text-muted-foreground">
            <AlertCircle className="w-5 h-5" />
            <p style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              Unable to load media catalysts. The AI service may be temporarily unavailable.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="!bg-[#1A1F2E] border-red-500/20">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Film className="w-5 h-5 text-red-400" />
            Media Catalyst Tracker
          </CardTitle>
          <Badge variant="outline" className="bg-red-500/10 text-red-400 border-red-500/30" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Sparkles className="w-3 h-3 mr-1" />
            MCU/DCU
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-muted/30 rounded-lg p-4 text-center">
            <p className="text-sm text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Media Sentiment</p>
            <p className="text-2xl text-red-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{data.mediaSentiment}%</p>
          </div>
          <div className="bg-muted/30 rounded-lg p-4 text-center">
            <p className="text-sm text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Expected Impact</p>
            <p className="text-lg text-green-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{data.expectedPriceImpact}</p>
          </div>
        </div>

        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3">
          <div className="flex items-center gap-2 mb-1">
            <Calendar className="w-4 h-4 text-red-400" />
            <h4 className="text-sm text-red-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Next Major Event</h4>
          </div>
          <p className="text-sm text-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{data.nextMajorEvent}</p>
        </div>

        <div>
          <h4 className="text-sm text-muted-foreground mb-3" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Upcoming Projects</h4>
          <div className="space-y-3">
            {data.upcomingProjects.map((project, idx) => (
              <div key={idx} className="bg-muted/20 rounded-lg p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{project.title}</span>
                  <Badge variant="outline" className={`text-xs ${getStatusColor(project.status)}`} style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
                    {project.status}
                  </Badge>
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{project.type} • {project.releaseDate}</span>
                  <span className="text-green-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{project.impactEstimate}</span>
                </div>
                {project.characters.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {project.characters.slice(0, 3).map((char, cidx) => (
                      <Badge key={cidx} variant="outline" className="text-xs bg-red-500/5" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
                        {char}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div>
          <h4 className="text-sm text-muted-foreground mb-3 flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <TrendingUp className="w-4 h-4" /> Historical Catalysts
          </h4>
          <div className="space-y-2">
            {data.historicalCatalysts.map((catalyst, idx) => (
              <div key={idx} className="flex items-center justify-between bg-muted/20 rounded p-2">
                <div className="flex-1">
                  <p className="text-sm text-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{catalyst.event}</p>
                  <p className="text-xs text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{catalyst.date}</p>
                </div>
                <Badge 
                  variant="outline" 
                  className={catalyst.priceImpact.includes('+') ? 'text-green-400 border-green-500/30' : 'text-red-400 border-red-500/30'}
                  style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}
                >
                  {catalyst.priceImpact}
                </Badge>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Star className="w-4 h-4 text-yellow-400" />
            <span className="text-sm text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Momentum:</span>
            <span className="text-sm text-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{data.mediaMomentum}</span>
          </div>
        </div>

        <div className="bg-gradient-to-r from-red-500/10 to-orange-500/10 border border-red-500/20 rounded-lg p-3">
          <h4 className="text-sm text-orange-400 mb-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Market Speculation</h4>
          <p className="text-sm text-foreground/80" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{data.speculation}</p>
        </div>
      </CardContent>
    </Card>
  );
}
