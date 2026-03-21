import { SourceAdapter, AdapterType } from './types.js';
import { internetArchiveAdapter } from './internetArchive.js';
import { openLibraryAdapter } from './openLibrary.js';
import { pricechartingAdapter } from './pricecharting.js';
import { wikiCommonsAdapter } from './wikiCommons.js';
import { comicBookPlusAdapter } from './comicBookPlus.js';
import { locApiAdapter } from './locApi.js';
import { dplaApiAdapter } from './dplaApi.js';
import { supabaseTableAdapter } from './supabaseTable.js';
import { htmlScraperAdapter } from './htmlScraper.js';
import { gocollectAdapter } from './gocollect.js';
import { leagueOfComicGeeksAdapter } from './leagueOfComicGeeks.js';
import { grandComicsDbAdapter } from './grandComicsDb.js';
import { comicBookRealmAdapter } from './comicBookRealm.js';
import { myComicShopAdapter } from './myComicShop.js';
import { comicsPriceGuideAdapter } from './comicsPriceGuide.js';
import { anilistAdapter } from './anilist.js';
import { jikanAdapter } from './jikan.js';
import { coverBrowserAdapter } from './coverBrowser.js';
import { heritageAuctionsAdapter } from './heritageAuctions.js';
import { qualityComixAdapter } from './qualityComix.js';

const adapterRegistry: Record<string, SourceAdapter> = {
  'internet-archive': internetArchiveAdapter,
  'open-library': openLibraryAdapter,
  'pricecharting': pricechartingAdapter,
  'wiki-commons': wikiCommonsAdapter,
  'comic-book-plus': comicBookPlusAdapter,
  'loc-api': locApiAdapter,
  'dpla-api': dplaApiAdapter,
  'supabase-table': supabaseTableAdapter,
  'html-scraper': htmlScraperAdapter,
  'gocollect': gocollectAdapter,
  'league-of-comic-geeks': leagueOfComicGeeksAdapter,
  'grand-comics-db': grandComicsDbAdapter,
  'comic-book-realm': comicBookRealmAdapter,
  'mycomicshop': myComicShopAdapter,
  'comics-price-guide': comicsPriceGuideAdapter,
  'anilist': anilistAdapter,
  'jikan': jikanAdapter,
  'cover-browser': coverBrowserAdapter,
  'heritage-auctions': heritageAuctionsAdapter,
  'quality-comix': qualityComixAdapter,
};

export function getAdapter(type: AdapterType): SourceAdapter | null {
  return adapterRegistry[type] || null;
}

export function getAdapterTypes(): string[] {
  return Object.keys(adapterRegistry);
}

export { SourceConfig, AdapterType, configToDefinition } from './types.js';
