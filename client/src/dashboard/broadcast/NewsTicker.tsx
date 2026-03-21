import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';
import { useState, useEffect, useRef, useMemo, useId } from 'react';
import { Newspaper, TrendingUp, TrendingDown, AlertTriangle, Zap } from 'lucide-react';
import styles from './NewsTicker.module.css';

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
  impactLevel?: 'critical' | 'high' | 'medium' | 'low';
  priceImpact?: PriceImpact;
  exposureCount?: number;
  exposureTier?: 'white' | 'yellow' | 'red' | 'green';
  sourcesList?: string[];
}

const PIXELS_PER_SECOND = 30;

export function NewsTicker() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [isPaused, setIsPaused] = useState(false);
  const positionRef = useRef(0);
  const animationFrameRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  
  const initialOffset = useMemo(() => Math.random() * 500, []);
  
  const { data: news = [], isLoading, error } = useQuery<NewsItem[]>({
    queryKey: ['/api/news/rss'],
    queryFn: async () => {
      const response = await fetch('/api/news/rss');
      if (!response.ok) throw new Error('Failed to fetch news');
      const result = await response.json();
      const items = result.data || result || [];
      return items.map((item: any) => ({
        id: item.id,
        headline: item.headline || item.title,
        url: item.url || item.link || '#',
        publishedAt: item.published_at || item.pubDate || item.publishedAt || new Date().toISOString(),
        source: item.source || 'Comic News',
        impactLevel: item.impact_level || item.impactLevel || 'medium',
      }));
    },
    refetchInterval: 30000,
    refetchIntervalInBackground: true,
    staleTime: 10000,
    retry: 3,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
  });

  useEffect(() => {
    const track = trackRef.current;
    if (!track || news.length === 0) return;

    positionRef.current = -initialOffset;
    lastTimeRef.current = performance.now();
    
    const animate = (currentTime: number) => {
      if (track && !isPaused) {
        const deltaTime = currentTime - lastTimeRef.current;
        lastTimeRef.current = currentTime;
        
        const pixelsToMove = (PIXELS_PER_SECOND * deltaTime) / 1000;
        positionRef.current -= pixelsToMove;
        
        const trackWidth = track.scrollWidth / 2;
        if (Math.abs(positionRef.current) >= trackWidth) {
          positionRef.current = 0;
        }
        
        track.style.transform = `translateX(${positionRef.current}px)`;
      } else {
        lastTimeRef.current = currentTime;
      }
      animationFrameRef.current = requestAnimationFrame(animate);
    };

    animationFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [isPaused, initialOffset, news.length]);

  const getDotClass = (item: NewsItem) => {
    if (item.impactLevel === 'critical') return `${styles.dot} ${styles.dotCritical}`;
    if (item.priceImpact?.direction === 'bullish') return `${styles.dot} ${styles.dotBullish}`;
    if (item.priceImpact?.direction === 'bearish') return `${styles.dot} ${styles.dotBearish}`;
    if (item.impactLevel === 'high') return `${styles.dot} ${styles.dotHot}`;
    return styles.dot;
  };

  const getStoryTag = (item: NewsItem) => {
    const exposureCount = item.exposureCount || 1;
    const isCritical = item.impactLevel === 'critical';
    
    if (exposureCount >= 5) {
      return <span className={`${styles.tag} ${styles.tagMajor}`}>MAJOR STORY</span>;
    }
    if (isCritical) {
      return <span className={`${styles.tag} ${styles.tagBreaking}`}>BREAKING</span>;
    }
    if (exposureCount >= 2) {
      return <span className={`${styles.tag} ${styles.tagTrending}`}>TRENDING</span>;
    }
    return null;
  };

  if (isLoading || news.length === 0) {
    return (
      <section 
        className={styles.ticker}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <div className={styles.label}>NEWS</div>
        <div className={styles.track}>
          <div className={styles.content}>
            <span className={styles.loading}>Loading latest comic book news...</span>
          </div>
        </div>
      </section>
    );
  }

  const duplicatedNews = [...news, ...news];

  return (
    <section 
      className={styles.ticker}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className={styles.label}>NEWS</div>
      <div className={styles.track}>
        <div ref={trackRef} className={styles.content}>
          {duplicatedNews.map((item, index) => (
            <Link
              key={`${item.id}-${index}`}
              href={`/news/${encodeURIComponent(item.id)}`}
              className={styles.newsItem}
            >
              <span className={getDotClass(item)} />
              {getStoryTag(item)}
              <span className={styles.headline}>{item.headline}</span>
              <span className={styles.source}>({item.source})</span>
              {item.sourcesList && item.sourcesList.length > 1 && (
                <span className={styles.moreSources}>+{item.sourcesList.length - 1}</span>
              )}
              <Newspaper className={styles.newsIcon} />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
