import { rssNewsService } from './rssNewsService.js';

interface NewsItem {
  id: string;
  headline: string;
  url: string;
  published_at: string;
  source: string;
  description: string | null;
  image_url: string | null;
  region: string;
  keywords: string[];
}

let newsQueue: NewsItem[] = [];
let initialized = false;

async function initializeQueue(): Promise<void> {
  if (initialized && newsQueue.length > 0) return;

  try {
    await rssNewsService.initialize();
    const stories = rssNewsService.getNews(300);
    newsQueue = stories.map(s => ({
      id: s.id,
      headline: s.headline,
      url: s.url,
      published_at: s.published_at,
      source: s.source,
      description: s.description,
      image_url: s.image_url,
      region: s.region || 'us',
      keywords: s.keywords || [],
    }));

    initialized = true;
    console.log(`📰 News queue initialized: ${newsQueue.length} stories from RSS feeds`);
  } catch (error) {
    console.error('Failed to initialize news queue:', error);
  }
}

function refreshQueue(): void {
  const stories = rssNewsService.getNews(300);
  if (stories.length > 0) {
    newsQueue = stories.map(s => ({
      id: s.id,
      headline: s.headline,
      url: s.url,
      published_at: s.published_at,
      source: s.source,
      description: s.description,
      image_url: s.image_url,
      region: s.region || 'us',
      keywords: s.keywords || [],
    }));
  }
}

export async function getAggregatedNews(count: number = 200): Promise<NewsItem[]> {
  await initializeQueue();
  refreshQueue();
  return newsQueue.slice(0, count);
}

export async function generateLiveMarketUpdate(): Promise<NewsItem | null> {
  await initializeQueue();
  if (newsQueue.length === 0) return null;

  const randomIdx = Math.floor(Math.random() * Math.min(newsQueue.length, 30));
  return newsQueue[randomIdx];
}

export const newsAggregatorService = {
  getAggregatedNews,
  generateLiveMarketUpdate,
};
