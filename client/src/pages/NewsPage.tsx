import { useQuery } from '@tanstack/react-query';
import { useRoute } from 'wouter';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Calendar, Tag, Newspaper, TrendingUp, TrendingDown, AlertTriangle, Zap, Loader2 } from 'lucide-react';
import { Link } from 'wouter';

interface PriceImpact {
  direction: 'bullish' | 'bearish' | 'neutral';
  percentChange: number;
  affectedSymbols: string[];
}

interface NewsItem {
  id: string;
  headline: string;
  url: string;
  publishedAt: string;
  source: string;
  content?: string;
  description?: string;
  impactLevel?: 'critical' | 'high' | 'medium' | 'low';
  priceImpact?: PriceImpact;
  exposureCount?: number;
  exposureTier?: 'white' | 'yellow' | 'red' | 'green';
  tierLabel?: string;
  sourcesList?: string[];
  keywords?: string[];
  category?: string;
}

export default function NewsPage() {
  const [match, params] = useRoute<{ id: string }>('/news/:id');
  const articleId = match ? params?.id : undefined;

  const { data: news = [], isLoading, error } = useQuery<NewsItem[]>({
    queryKey: ['/api/news/rss'],
    queryFn: async () => {
      const response = await fetch('/api/news/rss');
      if (!response.ok) throw new Error('Failed to fetch news');
      return response.json();
    },
    staleTime: 30000,
    retry: 3,
  });

  const getImpactBadge = (item: NewsItem) => {
    if (item.impactLevel === 'critical') {
      return <Badge variant="destructive" className="flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> Breaking</Badge>;
    }
    if (item.priceImpact?.direction === 'bullish') {
      return <Badge className="bg-green-500/20 text-green-400 border-green-500/30 flex items-center gap-1"><TrendingUp className="w-3 h-3" /> Bullish</Badge>;
    }
    if (item.priceImpact?.direction === 'bearish') {
      return <Badge className="bg-red-500/20 text-red-400 border-red-500/30 flex items-center gap-1"><TrendingDown className="w-3 h-3" /> Bearish</Badge>;
    }
    if (item.impactLevel === 'high') {
      return <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30 flex items-center gap-1"><Zap className="w-3 h-3" /> Hot</Badge>;
    }
    if (item.exposureCount && item.exposureCount >= 5) {
      return <Badge className="bg-green-500/20 text-green-400 border-green-500/30">Major Story</Badge>;
    }
    if (item.exposureCount && item.exposureCount >= 2) {
      return <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30">Trending</Badge>;
    }
    return <Badge variant="secondary">News</Badge>;
  };

  const getCategoryFromItem = (item: NewsItem): string => {
    if (item.category) return item.category;
    if (item.impactLevel === 'critical') return 'Breaking News';
    if (item.exposureCount && item.exposureCount >= 5) return 'Major Story';
    if (item.priceImpact?.direction === 'bullish') return 'Market Bullish';
    if (item.priceImpact?.direction === 'bearish') return 'Market Alert';
    return 'Comic News';
  };

  const getTagsFromItem = (item: NewsItem): string[] => {
    const tags: string[] = [];
    if (item.keywords && item.keywords.length > 0) {
      return item.keywords.slice(0, 5);
    }
    if (item.source) tags.push(item.source);
    if (item.priceImpact?.affectedSymbols) {
      tags.push(...item.priceImpact.affectedSymbols.slice(0, 3));
    }
    return tags;
  };

  if (isLoading) {
    return (
      <div className="max-w-6xl mx-auto flex items-center justify-center py-24">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <span className="ml-3 text-muted-foreground">Loading news...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-6xl mx-auto text-center py-12">
        <h1 className="text-2xl text-white mb-4">Failed to Load News</h1>
        <p className="text-muted-foreground mb-4">Please try again later.</p>
        <Button onClick={() => window.location.reload()}>Retry</Button>
      </div>
    );
  }

  if (!match || !articleId) {
    return (
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <h1 
            className="text-4xl text-white mb-2"
            style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}
          >
            Comic Market News
          </h1>
          <p 
            className="text-gray-400"
            style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}
          >
            Latest breaking news, market analysis, and industry updates
          </p>
        </div>

        {news.length === 0 ? (
          <div className="text-center py-12">
            <Newspaper className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-muted-foreground">No news available at this time.</p>
          </div>
        ) : (
          <div className="grid gap-4">
            {news.map((item) => (
              <Card key={item.id} className="hover-elevate" data-testid={`news-card-${item.id}`}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2 flex-wrap">
                        {getImpactBadge(item)}
                        <span className="text-xs text-gray-500 flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {new Date(item.publishedAt).toLocaleString()}
                        </span>
                        <span className="text-xs text-muted-foreground">({item.source})</span>
                        {item.sourcesList && item.sourcesList.length > 1 && (
                          <span className="text-xs text-muted-foreground/70">
                            +{item.sourcesList.length - 1} more sources
                          </span>
                        )}
                      </div>
                      <CardTitle className="text-xl mb-2">
                        <Link 
                          href={`/news/${encodeURIComponent(item.id)}`} 
                          className="hover:text-primary transition-colors underline decoration-1 underline-offset-2" 
                          data-testid={`link-news-${item.id}`}
                        >
                          {item.headline}
                        </Link>
                      </CardTitle>
                      {item.description && (
                        <p className="text-sm text-gray-400 line-clamp-2">
                          {item.description}
                        </p>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 flex-wrap">
                      {getTagsFromItem(item).slice(0, 3).map((tag) => (
                        <Badge key={tag} variant="outline" className="text-xs">
                          <Tag className="w-3 h-3 mr-1" />
                          {tag}
                        </Badge>
                      ))}
                    </div>
                    <Button variant="ghost" size="sm" asChild>
                      <Link href={`/news/${encodeURIComponent(item.id)}`} data-testid={`button-read-${item.id}`}>
                        Read More
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    );
  }

  const article = news.find(n => n.id === decodeURIComponent(articleId));

  if (!article) {
    return (
      <div className="max-w-4xl mx-auto text-center py-12">
        <h1 className="text-2xl text-white mb-4">Article Not Found</h1>
        <p className="text-muted-foreground mb-4">This article may have expired or been removed.</p>
        <Button asChild>
          <Link href="/news">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to News
          </Link>
        </Button>
      </div>
    );
  }

  const articleTags = getTagsFromItem(article);

  return (
    <div className="max-w-4xl mx-auto">
      <Button variant="ghost" className="mb-6" asChild>
        <Link href="/news" data-testid="button-back-to-news">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to News
        </Link>
      </Button>

      <article>
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-4 flex-wrap">
            {getImpactBadge(article)}
            <Badge variant="secondary">{getCategoryFromItem(article)}</Badge>
          </div>
          <h1 
            className="text-4xl text-white mb-4"
            style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}
            data-testid="text-article-title"
          >
            {article.headline}
          </h1>
          <div className="flex items-center gap-4 text-sm text-gray-400 flex-wrap">
            <span>Source: {article.source}</span>
            {article.sourcesList && article.sourcesList.length > 1 && (
              <>
                <span>•</span>
                <span>Also reported by: {article.sourcesList.slice(1).join(', ')}</span>
              </>
            )}
            <span>•</span>
            <span className="flex items-center gap-1">
              <Calendar className="w-4 h-4" />
              {new Date(article.publishedAt).toLocaleString()}
            </span>
          </div>
        </div>

        <Card>
          <CardContent className="pt-6">
            <div 
              className="prose prose-invert max-w-none"
              style={{ fontFamily: 'Hind, sans-serif', fontWeight: 300 }}
              data-testid="text-article-content"
            >
              {article.description && (
                <p className="text-lg text-gray-300 mb-6 font-medium border-l-4 border-primary pl-4">
                  {article.description}
                </p>
              )}
              
              {article.content ? (
                article.content.split('\n\n').map((paragraph, idx) => (
                  <p key={idx} className="mb-4 text-gray-300 leading-relaxed">
                    {paragraph}
                  </p>
                ))
              ) : (
                <div className="text-center py-8 bg-card/50 rounded-lg">
                  <Newspaper className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground">
                    Full article content not available in this feed.
                  </p>
                </div>
              )}
            </div>

            {article.priceImpact && article.priceImpact.affectedSymbols.length > 0 && (
              <div className="mt-6 p-4 rounded-lg bg-card/50 border border-border">
                <h3 className="text-sm font-semibold text-white mb-2 flex items-center gap-2">
                  {article.priceImpact.direction === 'bullish' ? (
                    <TrendingUp className="w-4 h-4 text-green-400" />
                  ) : article.priceImpact.direction === 'bearish' ? (
                    <TrendingDown className="w-4 h-4 text-red-400" />
                  ) : null}
                  Market Impact
                </h3>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm text-muted-foreground">Affected assets:</span>
                  {article.priceImpact.affectedSymbols.map((symbol) => (
                    <Link key={symbol} href={`/ticker/${symbol}`}>
                      <Badge variant="outline" className="cursor-pointer hover:bg-primary/20">
                        {symbol}
                        {article.priceImpact!.percentChange !== 0 && (
                          <span className={article.priceImpact!.percentChange > 0 ? 'text-green-400 ml-1' : 'text-red-400 ml-1'}>
                            {article.priceImpact!.percentChange > 0 ? '+' : ''}{article.priceImpact!.percentChange.toFixed(1)}%
                          </span>
                        )}
                      </Badge>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {articleTags.length > 0 && (
              <div className="mt-8 pt-6 border-t border-gray-800">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm text-gray-500 mr-2">Tags:</span>
                  {articleTags.map((tag) => (
                    <Badge key={tag} variant="outline">
                      <Tag className="w-3 h-3 mr-1" />
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </article>
    </div>
  );
}
