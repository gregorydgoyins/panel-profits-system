import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { BookOpen, Sparkles, Quote, History, Heart, AlertCircle } from 'lucide-react';

interface NarrativeStoryData {
  storyTitle: string;
  culturalImpact: string;
  historicalContext: string;
  collectingNarrative: string;
  keyMoments: string[];
  legacyQuote: string;
  emotionalHook: string;
  visualDescription: string;
}

interface NarrativeStoryWidgetProps {
  comicData: {
    title: string;
    series?: string;
    issueNumber?: number;
    publisher?: string;
    year?: number;
    characters?: string[];
    creators?: string[];
    keyCategory?: string;
    plotSummary?: string;
  };
}

export default function NarrativeStoryWidget({ comicData }: NarrativeStoryWidgetProps) {
  const [data, setData] = useState<NarrativeStoryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const fetchNarrativeStory = async () => {
      try {
        setError(false);
        const res = await fetch('/api/ai/detail/narrative-story', {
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
        console.error('Failed to fetch narrative story:', err);
        setError(true);
      } finally {
        setLoading(false);
      }
    };
    fetchNarrativeStory();
  }, [comicData.title]);

  if (loading) {
    return (
      <Card className="!bg-[#1A1F2E]">
        <CardHeader>
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <BookOpen className="w-5 h-5 text-purple-400" />
            The Story Behind The Issue
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            <div className="h-4 bg-muted rounded w-3/4" />
            <div className="h-20 bg-muted rounded" />
            <div className="h-16 bg-muted rounded" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error || !data) {
    return (
      <Card className="!bg-[#1A1F2E] border-purple-500/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <BookOpen className="w-5 h-5 text-purple-400" />
            The Story Behind The Issue
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3 text-muted-foreground">
            <AlertCircle className="w-5 h-5" />
            <p style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              Unable to load narrative analysis. The AI service may be temporarily unavailable.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="!bg-[#1A1F2E] border-purple-500/20">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
            <BookOpen className="w-5 h-5 text-purple-400" />
            The Story Behind The Issue
          </CardTitle>
          <Badge variant="outline" className="bg-purple-500/10 text-purple-400 border-purple-500/30">
            <Sparkles className="w-3 h-3 mr-1" />
            AI Generated
          </Badge>
        </div>
        <p className="text-xl text-purple-300 mt-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
          "{data.storyTitle}"
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-4">
          <div>
            <h4 className="text-sm text-muted-foreground flex items-center gap-2 mb-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              <History className="w-4 h-4" /> Cultural Impact
            </h4>
            <p className="text-foreground/90" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{data.culturalImpact}</p>
          </div>
          
          <div>
            <h4 className="text-sm text-muted-foreground mb-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Historical Context</h4>
            <p className="text-foreground/90" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{data.historicalContext}</p>
          </div>

          <div>
            <h4 className="text-sm text-muted-foreground mb-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Why Collectors Treasure It</h4>
            <p className="text-foreground/90" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{data.collectingNarrative}</p>
          </div>
        </div>

        {data.keyMoments.length > 0 && (
          <div>
            <h4 className="text-sm text-muted-foreground mb-2" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>Key Moments</h4>
            <div className="flex flex-wrap gap-2">
              {data.keyMoments.map((moment, idx) => (
                <Badge key={idx} variant="outline" className="bg-purple-500/10 text-purple-300 border-purple-500/30" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
                  {moment}
                </Badge>
              ))}
            </div>
          </div>
        )}

        <div className="bg-purple-500/5 border border-purple-500/20 rounded-lg p-4">
          <div className="flex items-start gap-2">
            <Quote className="w-5 h-5 text-purple-400 mt-1 flex-shrink-0" />
            <blockquote className="text-purple-200 italic" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
              "{data.legacyQuote}"
            </blockquote>
          </div>
        </div>

        <div className="flex items-center gap-2 text-pink-400">
          <Heart className="w-4 h-4" />
          <p className="text-sm" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>{data.emotionalHook}</p>
        </div>

        <div className="text-sm text-muted-foreground italic" style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}>
          {data.visualDescription}
        </div>
      </CardContent>
    </Card>
  );
}
