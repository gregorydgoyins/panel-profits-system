import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Clock, Star, Zap, Calendar, Sparkles, AlertCircle } from 'lucide-react';

interface TimelineMoment {
  date: string;
  event: string;
  type: 'publication' | 'cultural' | 'market' | 'adaptation';
  impact: string;
  significance: number;
}

interface KeyMomentsTimelineData {
  publicationMilestone: string;
  timelineMoments: TimelineMoment[];
  culturalImpactPeaks: string[];
  futureProjections: string[];
  overallLegacy: string;
}

interface KeyMomentsTimelineWidgetProps {
  comicData: {
    title: string;
    publisher?: string;
    year?: number;
    characters?: string[];
    keyCategory?: string;
  };
}

export default function KeyMomentsTimelineWidget({ comicData }: KeyMomentsTimelineWidgetProps) {
  const [data, setData] = useState<KeyMomentsTimelineData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const fetchTimeline = async () => {
      try {
        setError(false);
        const res = await fetch('/api/ai/detail/key-moments-timeline', {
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
        console.error('Failed to fetch timeline:', err);
        setError(true);
      } finally {
        setLoading(false);
      }
    };
    fetchTimeline();
  }, [comicData.title]);

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'publication': return 'text-blue-400 bg-blue-500/10 border-blue-500/30';
      case 'cultural': return 'text-purple-400 bg-purple-500/10 border-purple-500/30';
      case 'market': return 'text-green-400 bg-green-500/10 border-green-500/30';
      case 'adaptation': return 'text-red-400 bg-red-500/10 border-red-500/30';
      default: return 'text-gray-400 bg-gray-500/10 border-gray-500/30';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'publication': return <Calendar className="w-3 h-3" />;
      case 'cultural': return <Star className="w-3 h-3" />;
      case 'market': return <Zap className="w-3 h-3" />;
      case 'adaptation': return <Clock className="w-3 h-3" />;
      default: return <Clock className="w-3 h-3" />;
    }
  };

  if (loading) {
    return (
      <Card className="!bg-[#1A1F2E]">
        <CardHeader>
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Clock className="w-5 h-5 text-blue-400" />
            Key Moments Timeline
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            <div className="h-16 bg-muted rounded" />
            <div className="h-40 bg-muted rounded" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error || !data) {
    return (
      <Card className="!bg-[#1A1F2E] border-blue-500/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Clock className="w-5 h-5 text-blue-400" />
            Key Moments Timeline
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3 text-muted-foreground">
            <AlertCircle className="w-5 h-5" />
            <p style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              Unable to load timeline. The AI service may be temporarily unavailable.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="!bg-[#1A1F2E] border-blue-500/20">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Clock className="w-5 h-5 text-blue-400" />
            Key Moments Timeline
          </CardTitle>
          <Badge variant="outline" className="bg-blue-500/10 text-blue-400 border-blue-500/30" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Sparkles className="w-3 h-3 mr-1" />
            History
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-4">
          <p className="text-sm text-blue-300" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{data.publicationMilestone}</p>
        </div>

        <div className="relative">
          <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-gradient-to-b from-blue-500 via-purple-500 to-green-500" />
          <div className="space-y-4">
            {data.timelineMoments.map((moment, idx) => (
              <div key={idx} className="relative flex gap-4 pl-10">
                <div className={`absolute left-2 w-5 h-5 rounded-full flex items-center justify-center ${getTypeColor(moment.type)}`}>
                  {getTypeIcon(moment.type)}
                </div>
                <div className="flex-1 bg-muted/20 rounded-lg p-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{moment.date}</span>
                    <Badge variant="outline" className={`text-xs ${getTypeColor(moment.type)}`} style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
                      {moment.type}
                    </Badge>
                  </div>
                  <p className="text-sm text-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{moment.event}</p>
                  <p className="text-xs text-muted-foreground mt-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{moment.impact}</p>
                  <div className="mt-2">
                    <div className="h-1 bg-muted rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-r from-blue-500 to-purple-500"
                        style={{ width: `${moment.significance}%` }}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground mt-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
                      Impact: {moment.significance}%
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h4 className="text-sm text-muted-foreground mb-2 flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Star className="w-4 h-4 text-purple-400" /> Cultural Impact Peaks
          </h4>
          <div className="flex flex-wrap gap-2">
            {data.culturalImpactPeaks.map((peak, idx) => (
              <Badge key={idx} variant="outline" className="bg-purple-500/10 text-purple-300 border-purple-500/30" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
                {peak}
              </Badge>
            ))}
          </div>
        </div>

        <div>
          <h4 className="text-sm text-muted-foreground mb-2 flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Zap className="w-4 h-4 text-yellow-400" /> Future Projections
          </h4>
          <ul className="space-y-1">
            {data.futureProjections.map((projection, idx) => (
              <li key={idx} className="text-sm text-foreground/80 flex items-start gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
                <span className="text-yellow-400">→</span>
                {projection}
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-gradient-to-r from-blue-500/10 to-purple-500/10 border border-blue-500/20 rounded-lg p-4">
          <p className="text-sm text-foreground/90" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{data.overallLegacy}</p>
        </div>
      </CardContent>
    </Card>
  );
}
