import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Newspaper, Clock, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface NewsStory {
  id: string;
  title: string;
  source: string;
  url: string;
  publishedAt: string;
  sentiment: 'positive' | 'negative' | 'neutral';
  relevanceScore: number;
  excerpt?: string;
}

interface RelatedNewsSectionProps {
  assetId: string;
  assetName: string;
}

export function RelatedNewsSection({ assetId, assetName }: RelatedNewsSectionProps) {
  const { data, isLoading } = useQuery<{ data: NewsStory[] }>({
    queryKey: ['/api/news/related', assetId],
    queryFn: async () => {
      const res = await fetch(`/api/news/related/${assetId}?limit=5`);
      if (!res.ok) throw new Error('Failed to fetch related news');
      return res.json();
    },
    enabled: !!assetId,
  });

  const news = data?.data || [];

  const getSentimentInfo = (sentiment: string) => {
    switch (sentiment) {
      case 'positive':
        return { icon: TrendingUp, color: 'text-green-400', bg: 'bg-green-500/10', label: 'Bullish' };
      case 'negative':
        return { icon: TrendingDown, color: 'text-red-400', bg: 'bg-red-500/10', label: 'Bearish' };
      default:
        return { icon: Minus, color: 'text-zinc-400', bg: 'bg-zinc-500/10', label: 'Neutral' };
    }
  };

  if (isLoading) {
    return (
      <Card className="bg-[#1A1F2E] border-zinc-800">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2 text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
            <Newspaper className="w-4 h-4 text-orange-400" />
            Related News
          </div>
        </CardHeader>
        <CardContent>
          <div className="text-zinc-500 text-sm text-center py-4">Loading related stories...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-[#1A1F2E] border-zinc-800">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-white" style={{ fontFamily: 'Hind, sans-serif' }}>
            <Newspaper className="w-4 h-4 text-orange-400" />
            Related News
          </div>
          {news.length > 0 && (
            <span className="text-xs text-zinc-500">{news.length} stories</span>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {news.length > 0 ? (
          news.map((story) => {
            const sentimentInfo = getSentimentInfo(story.sentiment);
            const SentimentIcon = sentimentInfo.icon;
            return (
              <div
                key={story.id}
                className="block p-3 rounded-lg bg-zinc-800/30"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm text-white line-clamp-2">
                      {story.title}
                    </h4>
                    {story.excerpt && (
                      <p className="text-xs text-zinc-500 mt-1 line-clamp-2">{story.excerpt}</p>
                    )}
                    <div className="flex items-center gap-3 mt-2">
                      <span className="text-xs text-zinc-400">{story.source}</span>
                      <span className="flex items-center gap-1 text-xs text-zinc-500">
                        <Clock className="w-3 h-3" />
                        {formatDistanceToNow(new Date(story.publishedAt), { addSuffix: true })}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-xs ${sentimentInfo.bg} ${sentimentInfo.color}`}>
                      <SentimentIcon className="w-3 h-3" />
                      <span>{sentimentInfo.label}</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="text-center py-6">
            <Newspaper className="w-8 h-8 text-zinc-700 mx-auto mb-2" />
            <p className="text-zinc-500 text-sm">No recent news for "{assetName}"</p>
            <p className="text-zinc-600 text-xs mt-1">Check back later for related stories</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
