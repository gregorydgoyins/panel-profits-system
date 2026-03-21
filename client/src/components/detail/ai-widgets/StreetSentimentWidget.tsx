import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { MessageSquare, TrendingUp, TrendingDown, Minus, Users, Hash, Eye, Sparkles, AlertCircle } from 'lucide-react';

interface CollectorBuzz {
  source: string;
  quote: string;
  sentiment: 'positive' | 'negative' | 'neutral';
}

interface DealerInsight {
  insight: string;
  implication: string;
}

interface StreetSentimentData {
  overallSentiment: number;
  sentimentLabel: string;
  collectorBuzz: CollectorBuzz[];
  dealerInsights: DealerInsight[];
  socialMentions: {
    volume: string;
    trend: string;
    topHashtags: string[];
  };
  communityConsensus: string;
  contraryIndicators: string[];
  smartMoneyMoving: string;
}

interface StreetSentimentWidgetProps {
  comicData: {
    title: string;
    publisher?: string;
    characters?: string[];
    keyCategory?: string;
  };
}

export default function StreetSentimentWidget({ comicData }: StreetSentimentWidgetProps) {
  const [data, setData] = useState<StreetSentimentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const fetchSentiment = async () => {
      try {
        setError(false);
        const res = await fetch('/api/ai/detail/street-sentiment', {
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
        console.error('Failed to fetch street sentiment:', err);
        setError(true);
      } finally {
        setLoading(false);
      }
    };
    fetchSentiment();
  }, [comicData.title]);

  const getSentimentColor = (sentiment: number) => {
    if (sentiment >= 70) return 'text-green-400';
    if (sentiment >= 50) return 'text-yellow-400';
    return 'text-red-400';
  };

  const getSentimentIcon = (sentiment: string) => {
    if (sentiment === 'positive') return <TrendingUp className="w-3 h-3 text-green-400" />;
    if (sentiment === 'negative') return <TrendingDown className="w-3 h-3 text-red-400" />;
    return <Minus className="w-3 h-3 text-yellow-400" />;
  };

  if (loading) {
    return (
      <Card className="!bg-[#1A1F2E]">
        <CardHeader>
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <MessageSquare className="w-5 h-5 text-orange-400" />
            Street Sentiment
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            <div className="h-16 bg-muted rounded" />
            <div className="h-24 bg-muted rounded" />
            <div className="h-20 bg-muted rounded" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error || !data) {
    return (
      <Card className="!bg-[#1A1F2E] border-orange-500/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <MessageSquare className="w-5 h-5 text-orange-400" />
            Street Sentiment
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3 text-muted-foreground">
            <AlertCircle className="w-5 h-5" />
            <p style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              Unable to load sentiment analysis. The AI service may be temporarily unavailable.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="!bg-[#1A1F2E] border-orange-500/20">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <MessageSquare className="w-5 h-5 text-orange-400" />
            Street Sentiment
          </CardTitle>
          <Badge variant="outline" className="bg-orange-500/10 text-orange-400 border-orange-500/30" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Sparkles className="w-3 h-3 mr-1" />
            Live Pulse
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex items-center justify-between bg-muted/30 rounded-lg p-4">
          <div>
            <p className="text-sm text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Overall Sentiment</p>
            <p className={`text-3xl ${getSentimentColor(data.overallSentiment)}`} style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              {data.overallSentiment}%
            </p>
          </div>
          <Badge 
            variant="outline" 
            className={
              data.sentimentLabel.includes('bullish') ? 'text-green-400 border-green-500/30 bg-green-500/10' :
              data.sentimentLabel.includes('bearish') ? 'text-red-400 border-red-500/30 bg-red-500/10' :
              'text-yellow-400 border-yellow-500/30 bg-yellow-500/10'
            }
            style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}
          >
            {data.sentimentLabel.toUpperCase()}
          </Badge>
        </div>

        <div>
          <h4 className="text-sm text-muted-foreground mb-3 flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Users className="w-4 h-4" /> Collector Buzz
          </h4>
          <div className="space-y-3">
            {data.collectorBuzz.slice(0, 3).map((buzz, idx) => (
              <div key={idx} className="bg-muted/20 rounded p-3">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-orange-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{buzz.source}</span>
                  {getSentimentIcon(buzz.sentiment)}
                </div>
                <p className="text-sm text-foreground/80 italic" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>"{buzz.quote}"</p>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h4 className="text-sm text-muted-foreground mb-3 flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <Eye className="w-4 h-4" /> Dealer Insights
          </h4>
          <div className="space-y-2">
            {data.dealerInsights.map((insight, idx) => (
              <div key={idx} className="flex items-start gap-2">
                <span className="text-orange-400">•</span>
                <div>
                  <p className="text-sm text-foreground/90" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{insight.insight}</p>
                  <span className="text-xs text-muted-foreground" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
                    Implication: {insight.implication}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-muted/20 rounded-lg p-3">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-sm text-muted-foreground flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              <Hash className="w-4 h-4" /> Social Activity
            </h4>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-xs" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{data.socialMentions.volume} volume</Badge>
              <Badge variant="outline" className="text-xs" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{data.socialMentions.trend}</Badge>
            </div>
          </div>
          <div className="flex flex-wrap gap-1">
            {data.socialMentions.topHashtags.map((tag, idx) => (
              <span key={idx} className="text-xs text-orange-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{tag}</span>
            ))}
          </div>
        </div>

        <div className="bg-orange-500/5 border border-orange-500/20 rounded-lg p-3">
          <h4 className="text-sm text-orange-400 mb-1" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Community Consensus</h4>
          <p className="text-sm text-foreground/80" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{data.communityConsensus}</p>
        </div>

        <div>
          <h4 className="text-sm text-muted-foreground mb-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Smart Money Movement</h4>
          <p className="text-sm text-green-400" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{data.smartMoneyMoving}</p>
        </div>

        {data.contraryIndicators.length > 0 && (
          <div className="text-xs text-muted-foreground">
            <span style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Contrarian views: </span>
            {data.contraryIndicators.join('; ')}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
