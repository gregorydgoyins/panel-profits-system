export interface NewsSource {
  id: string;
  name: string;
  url: string;
  active: boolean;
  priority: number;
  category: 'comics' | 'entertainment' | 'gaming' | 'general';
  tags: string[];
}

export const NEWS_SOURCES: NewsSource[] = [
  { id: 'cbr', name: 'CBR', url: 'https://www.cbr.com/feed/', active: true, priority: 1, category: 'comics', tags: ['comics', 'reviews', 'news'] },
  { id: 'bleeding-cool', name: 'Bleeding Cool', url: 'https://bleedingcool.com/feed/', active: true, priority: 1, category: 'comics', tags: ['comics', 'industry', 'rumors'] },
  { id: 'comic-book', name: 'Comic Book', url: 'https://comicbook.com/feed/', active: true, priority: 1, category: 'comics', tags: ['comics', 'movies', 'tv'] },
  { id: 'screen-rant', name: 'Screen Rant', url: 'https://screenrant.com/feed/', active: true, priority: 2, category: 'entertainment', tags: ['movies', 'tv', 'comics'] },
  { id: 'games-radar', name: 'Games Radar', url: 'https://www.gamesradar.com/rss/', active: true, priority: 3, category: 'gaming', tags: ['gaming', 'entertainment'] },
  { id: 'newsarama', name: 'Newsarama', url: 'https://www.newsarama.com/feeds/all', active: true, priority: 1, category: 'comics', tags: ['comics', 'news', 'reviews'] },
  { id: 'comics-beat', name: 'Comics Beat', url: 'https://www.comicsbeat.com/feed/', active: true, priority: 1, category: 'comics', tags: ['industry', 'sales', 'news'] },
  { id: 'ign-comics', name: 'IGN Comics', url: 'https://www.ign.com/articles?tags=comics&feed=rss', active: true, priority: 2, category: 'entertainment', tags: ['comics', 'reviews', 'previews'] },
  { id: 'av-club', name: 'AV Club', url: 'https://www.avclub.com/rss', active: true, priority: 3, category: 'entertainment', tags: ['entertainment', 'reviews'] },
  { id: 'polygon', name: 'Polygon', url: 'https://www.polygon.com/rss/index.xml', active: true, priority: 2, category: 'gaming', tags: ['gaming', 'entertainment', 'comics'] },
  { id: 'the-verge', name: 'The Verge', url: 'https://www.theverge.com/rss/index.xml', active: true, priority: 3, category: 'general', tags: ['tech', 'entertainment'] },
  { id: 'variety', name: 'Variety Entertainment', url: 'https://variety.com/feed/', active: true, priority: 2, category: 'entertainment', tags: ['movies', 'tv', 'industry'] },
  { id: 'hollywood-reporter', name: 'Hollywood Reporter', url: 'https://www.hollywoodreporter.com/feed/', active: true, priority: 2, category: 'entertainment', tags: ['movies', 'tv', 'casting'] },
  { id: 'deadline', name: 'Deadline', url: 'https://deadline.com/feed/', active: true, priority: 2, category: 'entertainment', tags: ['movies', 'tv', 'deals'] },
];

export function getActiveSources(): NewsSource[] {
  return NEWS_SOURCES.filter(s => s.active).sort((a, b) => a.priority - b.priority);
}

export function getSourceById(id: string): NewsSource | undefined {
  return NEWS_SOURCES.find(s => s.id === id);
}

export function getSourcesByCategory(category: NewsSource['category']): NewsSource[] {
  return NEWS_SOURCES.filter(s => s.active && s.category === category);
}
