/**
 * P.P.I.B. SOURCE REGISTRY
 * 
 * Pre-configured comic industry news sources for massive ingestion.
 * Sources are categorized by type and polling tier.
 */

import { SourceConfig, SourceType, PollingTier } from './types.js';

export const COMIC_NEWS_SOURCES: SourceConfig[] = [
  // INSTITUTIONAL - Major comic news outlets (high priority)
  {
    name: 'CBR',
    url: 'https://www.cbr.com',
    feedUrl: 'https://www.cbr.com/feed/',
    feedType: 'rss',
    sourceType: 'institutional',
    category: 'comic_news',
    region: 'USA',
    language: 'en',
    pollingTier: 'high_priority',
  },
  {
    name: 'ComicBook.com',
    url: 'https://comicbook.com',
    feedUrl: 'https://comicbook.com/feed/',
    feedType: 'rss',
    sourceType: 'institutional',
    category: 'comic_news',
    region: 'USA',
    language: 'en',
    pollingTier: 'high_priority',
  },
  {
    name: 'IGN Comics',
    url: 'https://www.ign.com/comics',
    feedUrl: 'https://www.ign.com/rss/articles/comics',
    feedType: 'rss',
    sourceType: 'institutional',
    category: 'comic_news',
    region: 'USA',
    language: 'en',
    pollingTier: 'high_priority',
  },
  {
    name: 'Newsarama',
    url: 'https://www.gamesradar.com/comics/',
    feedUrl: 'https://www.gamesradar.com/comics/rss',
    feedType: 'rss',
    sourceType: 'institutional',
    category: 'comic_news',
    region: 'USA',
    language: 'en',
    pollingTier: 'high_priority',
  },
  {
    name: 'The Beat',
    url: 'https://www.comicsbeat.com',
    feedUrl: 'https://www.comicsbeat.com/feed/',
    feedType: 'rss',
    sourceType: 'institutional',
    category: 'comic_news',
    region: 'USA',
    language: 'en',
    pollingTier: 'high_priority',
  },
  {
    name: 'Bleeding Cool',
    url: 'https://bleedingcool.com',
    feedUrl: 'https://bleedingcool.com/feed/',
    feedType: 'rss',
    sourceType: 'institutional',
    category: 'comic_news',
    region: 'USA',
    language: 'en',
    pollingTier: 'high_priority',
  },

  // ENTERTAINMENT - Film/TV trades (standard priority)
  {
    name: 'Variety',
    url: 'https://variety.com',
    feedUrl: 'https://variety.com/feed/',
    feedType: 'rss',
    sourceType: 'entertainment',
    category: 'entertainment',
    region: 'USA',
    language: 'en',
    pollingTier: 'standard',
  },
  {
    name: 'Hollywood Reporter',
    url: 'https://www.hollywoodreporter.com',
    feedUrl: 'https://www.hollywoodreporter.com/feed/',
    feedType: 'rss',
    sourceType: 'entertainment',
    category: 'entertainment',
    region: 'USA',
    language: 'en',
    pollingTier: 'standard',
  },
  {
    name: 'Deadline',
    url: 'https://deadline.com',
    feedUrl: 'https://deadline.com/feed/',
    feedType: 'rss',
    sourceType: 'entertainment',
    category: 'entertainment',
    region: 'USA',
    language: 'en',
    pollingTier: 'standard',
  },

  // CORPORATE - Publisher official sources
  {
    name: 'Marvel News',
    url: 'https://www.marvel.com/articles',
    feedUrl: 'https://www.marvel.com/rss/articles.rss',
    feedType: 'rss',
    sourceType: 'corporate',
    category: 'publisher',
    region: 'USA',
    language: 'en',
    pollingTier: 'high_priority',
  },
  {
    name: 'DC Comics News',
    url: 'https://www.dc.com/blog',
    sourceType: 'corporate',
    category: 'publisher',
    region: 'USA',
    language: 'en',
    pollingTier: 'high_priority',
  },
  {
    name: 'Image Comics',
    url: 'https://imagecomics.com/news',
    sourceType: 'corporate',
    category: 'publisher',
    region: 'USA',
    language: 'en',
    pollingTier: 'standard',
  },

  // INDIE - Independent comic blogs and sites
  {
    name: 'Multiversity Comics',
    url: 'https://www.multiversitycomics.com',
    feedUrl: 'https://www.multiversitycomics.com/feed/',
    feedType: 'rss',
    sourceType: 'indie',
    category: 'comic_news',
    region: 'USA',
    language: 'en',
    pollingTier: 'standard',
  },
  {
    name: 'Comic Book Herald',
    url: 'https://www.comicbookherald.com',
    feedUrl: 'https://www.comicbookherald.com/feed/',
    feedType: 'rss',
    sourceType: 'indie',
    category: 'comic_news',
    region: 'USA',
    language: 'en',
    pollingTier: 'standard',
  },
  {
    name: 'AIPT Comics',
    url: 'https://aiptcomics.com',
    feedUrl: 'https://aiptcomics.com/feed/',
    feedType: 'rss',
    sourceType: 'indie',
    category: 'comic_news',
    region: 'USA',
    language: 'en',
    pollingTier: 'standard',
  },
  {
    name: 'Comics Alliance',
    url: 'https://comicsalliance.com',
    sourceType: 'indie',
    category: 'comic_news',
    region: 'USA',
    language: 'en',
    pollingTier: 'long_tail',
  },

  // FOREIGN - International sources
  {
    name: 'Anime News Network',
    url: 'https://www.animenewsnetwork.com',
    feedUrl: 'https://www.animenewsnetwork.com/news/rss.xml',
    feedType: 'rss',
    sourceType: 'foreign',
    category: 'comic_news',
    region: 'Japan',
    language: 'en',
    pollingTier: 'standard',
  },
  {
    name: 'Manga Plus',
    url: 'https://mangaplus.shueisha.co.jp',
    sourceType: 'foreign',
    category: 'publisher',
    region: 'Japan',
    language: 'en',
    pollingTier: 'long_tail',
  },
  {
    name: '2000 AD',
    url: 'https://www.2000ad.com',
    sourceType: 'foreign',
    category: 'publisher',
    region: 'UK',
    language: 'en',
    pollingTier: 'long_tail',
  },

  // LONG-TAIL - Small press and niche
  {
    name: 'Boom Studios',
    url: 'https://www.boom-studios.com',
    sourceType: 'long_tail',
    category: 'publisher',
    region: 'USA',
    language: 'en',
    pollingTier: 'long_tail',
  },
  {
    name: 'Dark Horse Comics',
    url: 'https://www.darkhorse.com',
    sourceType: 'long_tail',
    category: 'publisher',
    region: 'USA',
    language: 'en',
    pollingTier: 'long_tail',
  },
  {
    name: 'IDW Publishing',
    url: 'https://www.idwpublishing.com',
    sourceType: 'long_tail',
    category: 'publisher',
    region: 'USA',
    language: 'en',
    pollingTier: 'long_tail',
  },
  {
    name: 'Dynamite Entertainment',
    url: 'https://www.dynamite.com',
    sourceType: 'long_tail',
    category: 'publisher',
    region: 'USA',
    language: 'en',
    pollingTier: 'long_tail',
  },
  {
    name: 'Valiant Comics',
    url: 'https://valiantentertainment.com',
    sourceType: 'long_tail',
    category: 'publisher',
    region: 'USA',
    language: 'en',
    pollingTier: 'long_tail',
  },

  // AUCTION/COLLECTIBLES
  {
    name: 'Heritage Auctions Comics',
    url: 'https://comics.ha.com',
    sourceType: 'institutional',
    category: 'collectibles',
    region: 'USA',
    language: 'en',
    pollingTier: 'standard',
  },
  {
    name: 'ComicConnect',
    url: 'https://www.comicconnect.com',
    sourceType: 'institutional',
    category: 'collectibles',
    region: 'USA',
    language: 'en',
    pollingTier: 'standard',
  },
  {
    name: 'GoCollect',
    url: 'https://gocollect.com',
    feedUrl: 'https://gocollect.com/feed/',
    feedType: 'rss',
    sourceType: 'institutional',
    category: 'collectibles',
    region: 'USA',
    language: 'en',
    pollingTier: 'standard',
  },
];

export function getSourcesByTier(tier: PollingTier): SourceConfig[] {
  return COMIC_NEWS_SOURCES.filter(s => s.pollingTier === tier);
}

export function getSourcesByType(type: SourceType): SourceConfig[] {
  return COMIC_NEWS_SOURCES.filter(s => s.sourceType === type);
}

export function getSourcesWithFeeds(): SourceConfig[] {
  return COMIC_NEWS_SOURCES.filter(s => s.feedUrl);
}

export function getSourceCount(): { total: number; withFeeds: number; byTier: Record<PollingTier, number> } {
  return {
    total: COMIC_NEWS_SOURCES.length,
    withFeeds: COMIC_NEWS_SOURCES.filter(s => s.feedUrl).length,
    byTier: {
      high_priority: getSourcesByTier('high_priority').length,
      standard: getSourcesByTier('standard').length,
      long_tail: getSourcesByTier('long_tail').length,
    },
  };
}
