import { useQuery } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import styles from './BroadcastBlock.module.css';

interface NewsItem {
  id: string;
  title: string;
  description: string;
  link: string;
  source: string;
  pubDate: string;
}

export function BroadcastBlock() {
  const { data: topStory, isLoading } = useQuery<NewsItem | null>({
    queryKey: ['/api/news/broadcast'],
    queryFn: async () => {
      const response = await fetch('/api/news/rss?limit=20');
      if (!response.ok) return null;
      const result = await response.json();
      const items = result.data || result.items || [];
      const storyWithLongDesc = items.find((item: NewsItem) => 
        item.description && item.description.length >= 200
      );
      return storyWithLongDesc || items[0] || null;
    },
    refetchInterval: 60000,
    staleTime: 30000,
  });

  if (isLoading) {
    return (
      <section className={styles.block}>
        <div className={styles.header}>
          <span className={styles.badge}>LIVE BROADCAST</span>
          <span className={styles.timestamp}>Loading...</span>
        </div>
        <div className={styles.content}>
          <h2 className={styles.headline}>Fetching latest broadcast...</h2>
          <p className={styles.summary}>
            Connecting to Panel Profits Intelligence Bureau...
          </p>
        </div>
      </section>
    );
  }

  if (!topStory) {
    return (
      <section className={styles.block}>
        <div className={styles.header}>
          <span className={styles.badge}>LIVE BROADCAST</span>
          <span className={styles.timestamp}>Awaiting data</span>
        </div>
        <div className={styles.content}>
          <h2 className={styles.headline}>Intelligence Feed Standby</h2>
          <p className={styles.summary}>
            P.P.I.B. monitoring active — awaiting Oracle approvals for canonical intel.
          </p>
        </div>
      </section>
    );
  }

  const timeAgo = topStory.pubDate 
    ? formatDistanceToNow(new Date(topStory.pubDate), { addSuffix: true })
    : 'Just now';

  return (
    <section className={styles.block}>
      <div className={styles.header}>
        <span className={styles.badge}>LIVE BROADCAST</span>
        <span className={styles.timestamp}>{timeAgo}</span>
      </div>
      <div className={styles.content}>
        <h2 className={styles.headline}>{topStory.title}</h2>
        <p className={styles.summary}>
          {topStory.description?.slice(0, 600) || 'Breaking news from the comic industry...'}
          {topStory.description && topStory.description.length > 600 ? '...' : ''}
        </p>
      </div>
      <div className={styles.footer}>
        <span className={styles.source}>{topStory.source}</span>
      </div>
    </section>
  );
}
