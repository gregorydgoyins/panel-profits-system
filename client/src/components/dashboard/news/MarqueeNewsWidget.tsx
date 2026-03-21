import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, TrendingUp, Newspaper, Zap, Clock, ExternalLink } from 'lucide-react';

interface NewsItem {
  id: string;
  headline: string;
  source: string;
  publishedAt: string;
  priority: 'breaking' | 'hot' | 'normal';
  category: 'market' | 'auction' | 'grading' | 'media' | 'general';
}

const PRIORITY_STYLES = {
  breaking: 'bg-red-900/40 border-red-500/60 text-red-200',
  hot: 'bg-orange-900/40 border-orange-500/60 text-orange-200',
  normal: 'bg-slate-800/40 border-slate-600/60 text-slate-200'
};

const CATEGORY_ICONS = {
  market: TrendingUp,
  auction: Zap,
  grading: AlertTriangle,
  media: Newspaper,
  general: Clock
};

function NewsCard({ item }: { item: NewsItem }) {
  const Icon = CATEGORY_ICONS[item.category] || Newspaper;
  const style = PRIORITY_STYLES[item.priority] || PRIORITY_STYLES.normal;
  const timeAgo = Math.floor((Date.now() - new Date(item.publishedAt).getTime()) / 60000);
  
  const formatTime = () => {
    if (timeAgo < 60) return `${timeAgo}m ago`;
    if (timeAgo < 1440) return `${Math.floor(timeAgo / 60)}h ago`;
    return `${Math.floor(timeAgo / 1440)}d ago`;
  };
  
  return (
    <div className={`flex-shrink-0 p-3 rounded-lg border ${style} min-w-[300px] max-w-[350px] group cursor-pointer hover:scale-[1.01] transition-all`}>
      <div className="flex items-start gap-2">
        <Icon className="w-4 h-4 mt-0.5 flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm leading-tight line-clamp-2" style={{ fontFamily: 'Hind, sans-serif' }}>
            {item.headline}
          </p>
          <div className="flex items-center gap-2 mt-1 text-[10px] opacity-70">
            <span>{item.source}</span>
            <span>•</span>
            <span>{formatTime()}</span>
            {item.priority === 'breaking' && (
              <span className="px-1 py-0.5 bg-red-500/30 rounded text-red-300 uppercase tracking-wider">Breaking</span>
            )}
          </div>
        </div>
        <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
      </div>
    </div>
  );
}

export function MarqueeNewsWidget() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isPaused, setIsPaused] = useState(false);

  const { data: response } = useQuery<{ success: boolean; data: NewsItem[]; count: number }>({
    queryKey: ['/api/news?limit=20'],
    refetchInterval: 60000
  });

  const newsItems = response?.data || [];
  const duplicatedNews = [...newsItems, ...newsItems, ...newsItems];

  useEffect(() => {
    const scrollContainer = scrollRef.current;
    if (!scrollContainer || isPaused || newsItems.length === 0) return;

    let animationId: number;
    let scrollPos = 0;
    const speed = 0.6;

    const animate = () => {
      scrollPos += speed;
      const maxScroll = scrollContainer.scrollWidth / 3;
      
      if (scrollPos >= maxScroll) {
        scrollPos = 0;
      }
      
      scrollContainer.scrollLeft = scrollPos;
      animationId = requestAnimationFrame(animate);
    };

    animationId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationId);
  }, [newsItems, isPaused]);

  if (newsItems.length === 0) {
    return (
      <div className="w-full bg-slate-900/80 border-y border-slate-700/50 py-3">
        <div className="flex items-center justify-center text-gray-500">
          <div className="animate-pulse">Loading news feed...</div>
        </div>
      </div>
    );
  }

  return (
    <div 
      className="w-full bg-slate-900/80 border-y border-slate-700/50 py-3 overflow-hidden news-rimlight-hover"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="flex items-center mb-2 px-4">
        <div className="flex items-center gap-2">
          <Newspaper className="w-4 h-4 text-emerald-400" />
          <span className="text-xs text-emerald-400 uppercase tracking-wider" style={{ fontFamily: 'Hind, sans-serif' }}>
            Market News
          </span>
        </div>
        <div className="flex-1" />
        <div className="text-xs text-gray-500">
          {newsItems.length} stories • Hover to pause
        </div>
      </div>
      
      <div 
        ref={scrollRef}
        className="flex gap-3 overflow-hidden px-4"
        style={{ scrollBehavior: 'auto' }}
      >
        {duplicatedNews.map((item, idx) => (
          <NewsCard key={`${item.id}-${idx}`} item={item} />
        ))}
      </div>
    </div>
  );
}
