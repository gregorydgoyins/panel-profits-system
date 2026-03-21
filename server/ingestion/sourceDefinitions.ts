import { SourceConfig } from './adapters/types.js';

export const SOURCE_DEFINITIONS: SourceConfig[] = [
  // ============================================================
  // INTERNET ARCHIVE — PUBLISHER COLLECTIONS (1-20)
  // ============================================================
  {
    id: 'ia-digital-comic-museum', name: 'IA: Digital Comic Museum', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 75, rateLimit: 2000, enabled: true,
    category: 'archive', config: { collection: 'digitalcomicmuseum', mediatype: 'texts' },
  },
  {
    id: 'ia-golden-age', name: 'IA: Golden Age Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 75, rateLimit: 2000, enabled: true,
    category: 'archive', config: { collection: 'goldenagecomics', mediatype: 'texts' },
  },
  {
    id: 'ia-comic-books', name: 'IA: Comic Books Collection', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 70, rateLimit: 2000, enabled: true,
    category: 'archive', config: { collection: 'comic_books', mediatype: 'texts' },
  },
  {
    id: 'ia-fawcett', name: 'IA: Fawcett Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 65, rateLimit: 2500, enabled: true,
    category: 'archive', config: { collection: 'fawcett_comics', mediatype: 'texts' },
  },
  {
    id: 'ia-quality', name: 'IA: Quality Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 65, rateLimit: 2500, enabled: true,
    category: 'archive', config: { collection: 'quality_comics', mediatype: 'texts' },
  },
  {
    id: 'ia-fiction-house', name: 'IA: Fiction House', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 65, rateLimit: 2500, enabled: true,
    category: 'archive', config: { collection: 'fiction_house_comics', mediatype: 'texts' },
  },
  {
    id: 'ia-fox-features', name: 'IA: Fox Features', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 65, rateLimit: 2500, enabled: true,
    category: 'archive', config: { collection: 'fox_feature_syndicate', mediatype: 'texts' },
  },
  {
    id: 'ia-ace-comics', name: 'IA: Ace Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 60, rateLimit: 2500, enabled: true,
    category: 'archive', config: { collection: 'ace_comics', mediatype: 'texts' },
  },
  {
    id: 'ia-charlton', name: 'IA: Charlton Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 60, rateLimit: 2500, enabled: true,
    category: 'archive', config: { collection: 'charlton_comics', mediatype: 'texts' },
  },
  {
    id: 'ia-dell', name: 'IA: Dell Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 60, rateLimit: 2500, enabled: true,
    category: 'archive', config: { collection: 'dell_comics', mediatype: 'texts' },
  },
  {
    id: 'ia-harvey', name: 'IA: Harvey Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 60, rateLimit: 2500, enabled: true,
    category: 'archive', config: { collection: 'harvey_comics', mediatype: 'texts' },
  },
  {
    id: 'ia-standard', name: 'IA: Standard/Nedor Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 2500, enabled: true,
    category: 'archive', config: { collection: 'standard_comics', mediatype: 'texts' },
  },
  {
    id: 'ia-lev-gleason', name: 'IA: Lev Gleason', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 2500, enabled: true,
    category: 'archive', config: { collection: 'lev_gleason', mediatype: 'texts' },
  },
  {
    id: 'ia-timely', name: 'IA: Timely/Atlas Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 70, rateLimit: 2500, enabled: true,
    category: 'archive', config: { collection: 'timely_comics', mediatype: 'texts' },
  },
  {
    id: 'ia-ec-comics', name: 'IA: EC Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 70, rateLimit: 2500, enabled: true,
    category: 'archive', config: { collection: 'ec_comics', mediatype: 'texts' },
  },
  {
    id: 'ia-atlas', name: 'IA: Atlas Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 2500, enabled: true,
    category: 'archive', config: { collection: 'atlas_comics', mediatype: 'texts' },
  },
  {
    id: 'ia-avon', name: 'IA: Avon Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 50, rateLimit: 3000, enabled: true,
    category: 'archive', config: { collection: 'avon_comics', mediatype: 'texts' },
  },
  {
    id: 'ia-ajax-farrell', name: 'IA: Ajax-Farrell Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 50, rateLimit: 3000, enabled: true,
    category: 'archive', config: { collection: 'ajax_farrell_comics', mediatype: 'texts' },
  },
  {
    id: 'ia-acg', name: 'IA: American Comics Group', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { collection: 'american_comics_group', mediatype: 'texts' },
  },
  {
    id: 'ia-gilberton', name: 'IA: Classics Illustrated (Gilberton)', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { collection: 'gilberton_classics', mediatype: 'texts' },
  },

  // ============================================================
  // INTERNET ARCHIVE — ERA-BASED SEARCHES (21-35)
  // ============================================================
  {
    id: 'ia-search-golden-1938-1945', name: 'IA: Golden Age 1938-1945', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 70, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'subject:comic books', dateRange: ['1938', '1945'], mediatype: 'texts' },
  },
  {
    id: 'ia-search-golden-1946-1950', name: 'IA: Golden Age 1946-1950', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 68, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'subject:comic books', dateRange: ['1946', '1950'], mediatype: 'texts' },
  },
  {
    id: 'ia-search-golden-1951-1956', name: 'IA: Golden Age 1951-1956', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 66, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'subject:comic books', dateRange: ['1951', '1956'], mediatype: 'texts' },
  },
  {
    id: 'ia-search-silver-1956-1962', name: 'IA: Silver Age 1956-1962', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 65, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'subject:comic books', dateRange: ['1956', '1962'], mediatype: 'texts' },
  },
  {
    id: 'ia-search-silver-1963-1970', name: 'IA: Silver Age 1963-1970', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 65, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'subject:comic books', dateRange: ['1963', '1970'], mediatype: 'texts' },
  },
  {
    id: 'ia-search-bronze-1970-1980', name: 'IA: Bronze Age 1970-1980', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 60, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'subject:comic books', dateRange: ['1970', '1980'], mediatype: 'texts' },
  },
  {
    id: 'ia-search-superhero-1940', name: 'IA: Superhero Comics 1940s', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 65, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'superhero comic book', dateRange: ['1940', '1949'], mediatype: 'texts' },
  },
  {
    id: 'ia-search-horror', name: 'IA: Horror Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 60, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'horror comic book tales crypt vault', mediatype: 'texts' },
  },
  {
    id: 'ia-search-crime', name: 'IA: Crime Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'crime comic book detective noir', mediatype: 'texts' },
  },
  {
    id: 'ia-search-romance', name: 'IA: Romance Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 50, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'romance comic book love stories', mediatype: 'texts' },
  },
  {
    id: 'ia-search-war', name: 'IA: War Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'war comic book military army', mediatype: 'texts' },
  },
  {
    id: 'ia-search-western', name: 'IA: Western Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 50, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'western cowboy comic book', mediatype: 'texts' },
  },
  {
    id: 'ia-search-scifi', name: 'IA: Sci-Fi Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'science fiction comic book space', mediatype: 'texts' },
  },
  {
    id: 'ia-search-jungle', name: 'IA: Jungle Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 50, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'jungle comic book adventure', mediatype: 'texts' },
  },
  {
    id: 'ia-search-funny-animal', name: 'IA: Funny Animal Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 45, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'funny animal comic book cartoon', mediatype: 'texts' },
  },

  // ============================================================
  // INTERNET ARCHIVE — SERIES-SPECIFIC SEARCHES (36-50)
  // ============================================================
  {
    id: 'ia-series-captain-marvel', name: 'IA: Captain Marvel (Fawcett)', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 65, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'captain marvel fawcett whiz comics', mediatype: 'texts' },
  },
  {
    id: 'ia-series-plastic-man', name: 'IA: Plastic Man', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 60, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'plastic man quality comics', mediatype: 'texts' },
  },
  {
    id: 'ia-series-spirit', name: 'IA: The Spirit (Eisner)', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 65, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'spirit eisner comic', mediatype: 'texts' },
  },
  {
    id: 'ia-series-planet-comics', name: 'IA: Planet Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 60, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'planet comics fiction house', mediatype: 'texts' },
  },
  {
    id: 'ia-series-sheena', name: 'IA: Sheena Queen of the Jungle', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'sheena queen jungle comic', mediatype: 'texts' },
  },
  {
    id: 'ia-series-blue-beetle', name: 'IA: Blue Beetle (Fox)', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'blue beetle fox feature comic', mediatype: 'texts' },
  },
  {
    id: 'ia-series-phantom-lady', name: 'IA: Phantom Lady', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 60, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'phantom lady fox comic', mediatype: 'texts' },
  },
  {
    id: 'ia-series-blackhawk', name: 'IA: Blackhawk', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'blackhawk quality military comic', mediatype: 'texts' },
  },
  {
    id: 'ia-series-daredevil-gleason', name: 'IA: Daredevil (Lev Gleason)', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'daredevil lev gleason comic', mediatype: 'texts' },
  },
  {
    id: 'ia-series-classics-illustrated', name: 'IA: Classics Illustrated', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'classics illustrated gilberton', mediatype: 'texts' },
  },
  {
    id: 'ia-series-famous-funnies', name: 'IA: Famous Funnies', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'famous funnies eastern color', mediatype: 'texts' },
  },
  {
    id: 'ia-series-action-comics', name: 'IA: Action Comics (Golden Age)', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 75, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'action comics superman golden age', dateRange: ['1938', '1956'], mediatype: 'texts' },
  },
  {
    id: 'ia-series-detective-comics', name: 'IA: Detective Comics (Golden Age)', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 75, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'detective comics batman golden age', dateRange: ['1937', '1956'], mediatype: 'texts' },
  },
  {
    id: 'ia-series-captain-america', name: 'IA: Captain America (Timely)', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 70, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'captain america timely comics', dateRange: ['1941', '1955'], mediatype: 'texts' },
  },
  {
    id: 'ia-series-marvel-mystery', name: 'IA: Marvel Mystery Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 70, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'marvel mystery comics human torch sub-mariner', mediatype: 'texts' },
  },

  // ============================================================
  // OPEN LIBRARY — SUBJECT SEARCHES (51-70)
  // ============================================================
  {
    id: 'ol-comic-books', name: 'OL: Comic Books', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 55, rateLimit: 2000, enabled: true,
    category: 'library', config: { subject: 'comic_books' },
  },
  {
    id: 'ol-graphic-novels', name: 'OL: Graphic Novels', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 55, rateLimit: 2000, enabled: true,
    category: 'library', config: { subject: 'graphic_novels' },
  },
  {
    id: 'ol-superhero', name: 'OL: Superhero Comics', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 55, rateLimit: 2000, enabled: true,
    category: 'library', config: { subject: 'superhero_comics' },
  },
  {
    id: 'ol-marvel', name: 'OL: Marvel Comics', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 60, rateLimit: 2000, enabled: true,
    category: 'library', config: { subject: 'marvel_comics', publisher: 'Marvel' },
  },
  {
    id: 'ol-dc', name: 'OL: DC Comics', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 60, rateLimit: 2000, enabled: true,
    category: 'library', config: { subject: 'dc_comics', publisher: 'DC Comics' },
  },
  {
    id: 'ol-underground', name: 'OL: Underground Comics', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 45, rateLimit: 2000, enabled: true,
    category: 'library', config: { subject: 'underground_comics' },
  },
  {
    id: 'ol-horror', name: 'OL: Horror Comics', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 50, rateLimit: 2000, enabled: true,
    category: 'library', config: { subject: 'horror_comics' },
  },
  {
    id: 'ol-manga', name: 'OL: Manga', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 50, rateLimit: 2000, enabled: true,
    category: 'library', config: { subject: 'manga', publisher: 'Manga' },
  },
  {
    id: 'ol-indie', name: 'OL: Independent Comics', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 45, rateLimit: 2000, enabled: true,
    category: 'library', config: { subject: 'indie_comics' },
  },
  {
    id: 'ol-golden-age', name: 'OL: Golden Age Comics', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 55, rateLimit: 2000, enabled: true,
    category: 'library', config: { subject: 'golden_age_comics' },
  },
  {
    id: 'ol-silver-age', name: 'OL: Silver Age Comics', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 55, rateLimit: 2000, enabled: true,
    category: 'library', config: { subject: 'silver_age_comics' },
  },
  {
    id: 'ol-bronze-age', name: 'OL: Bronze Age Comics', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 50, rateLimit: 2000, enabled: true,
    category: 'library', config: { subject: 'bronze_age_comics' },
  },
  {
    id: 'ol-search-spider-man', name: 'OL Search: Spider-Man', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 55, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'spider-man comic book', publisher: 'Marvel' },
  },
  {
    id: 'ol-search-batman', name: 'OL Search: Batman', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 55, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'batman comic book', publisher: 'DC Comics' },
  },
  {
    id: 'ol-search-x-men', name: 'OL Search: X-Men', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 55, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'x-men comic book', publisher: 'Marvel' },
  },
  {
    id: 'ol-war', name: 'OL: War Comics', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 45, rateLimit: 2000, enabled: true,
    category: 'library', config: { subject: 'war_comics' },
  },
  {
    id: 'ol-western', name: 'OL: Western Comics', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 45, rateLimit: 2000, enabled: true,
    category: 'library', config: { subject: 'western_comics' },
  },
  {
    id: 'ol-romance', name: 'OL: Romance Comics', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 40, rateLimit: 2000, enabled: true,
    category: 'library', config: { subject: 'romance_comics' },
  },
  {
    id: 'ol-scifi', name: 'OL: Sci-Fi Comics', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 50, rateLimit: 2000, enabled: true,
    category: 'library', config: { subject: 'science_fiction_comics' },
  },
  {
    id: 'ol-search-avengers', name: 'OL Search: Avengers', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 55, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'avengers comic book', publisher: 'Marvel' },
  },

  // ============================================================
  // PRICECHARTING — MASSIVE SERIES COVERAGE (71-130)
  // 400+ search terms across 60 sources
  // ============================================================
  {
    id: 'pc-marvel-keys', name: 'PC: Marvel Key Issues', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 98, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'amazing spider-man', 'incredible hulk', 'x-men', 'avengers', 'fantastic four',
      'iron man', 'captain america', 'thor', 'daredevil', 'doctor strange',
      'amazing spider-man 1963', 'amazing spider-man 1999', 'amazing spider-man 2014',
      'incredible hulk 1962', 'incredible hulk 2000', 'uncanny x-men 1963',
    ] },
  },
  {
    id: 'pc-dc-keys', name: 'PC: DC Key Issues', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 98, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'batman', 'superman', 'action comics', 'detective comics', 'wonder woman',
      'flash', 'green lantern', 'justice league', 'aquaman',
      'batman 1940', 'batman 2011', 'batman 2016', 'superman 1939', 'superman 2011',
      'action comics 1938', 'detective comics 1937',
    ] },
  },
  {
    id: 'pc-indie-keys', name: 'PC: Independent Key Issues', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 90, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'spawn', 'walking dead', 'saga', 'invincible', 'bone', 'hellboy', 'sin city',
      'savage dragon', 'witchblade', 'cerebus', 'strangers in paradise',
      'elfquest', 'love and rockets', 'usagi yojimbo', 'concrete',
    ] },
  },
  {
    id: 'pc-golden-age', name: 'PC: Golden Age Keys', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 92, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'action comics', 'detective comics', 'marvel comics', 'captain america comics',
      'all star comics', 'flash comics', 'more fun comics', 'adventure comics',
      'sensation comics', 'whiz comics', 'all american comics', 'green lantern 1941',
      'wonder woman 1942', 'sub-mariner comics', 'human torch comics',
    ] },
  },
  {
    id: 'pc-silver-age', name: 'PC: Silver Age Keys', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 92, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'amazing fantasy', 'tales of suspense', 'journey into mystery', 'tales to astonish',
      'strange tales', 'showcase', 'brave and the bold', 'my greatest adventure',
      'house of secrets', 'house of mystery', 'our army at war',
    ] },
  },
  {
    id: 'pc-modern-marvel', name: 'PC: Modern Marvel', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 75, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'venom', 'deadpool', 'wolverine', 'moon knight', 'ghost rider',
      'silver surfer', 'punisher', 'blade', 'black panther', 'she-hulk',
      'ms marvel', 'spider-woman', 'iron fist', 'power man', 'luke cage',
    ] },
  },
  {
    id: 'pc-modern-dc', name: 'PC: Modern DC', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 75, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'nightwing', 'harley quinn', 'batgirl', 'catwoman', 'teen titans',
      'doom patrol', 'swamp thing', 'shazam', 'absolute batman',
      'green arrow', 'black canary', 'hawkman', 'atom', 'firestorm',
    ] },
  },
  {
    id: 'pc-vertigo', name: 'PC: Vertigo/Mature', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 70, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'sandman', 'preacher', 'hellblazer', 'lucifer', 'fables',
      'y the last man', 'transmetropolitan', 'watchmen', '100 bullets',
      'scalped', 'dmz', 'northlanders', 'sweet tooth', 'animal man',
    ] },
  },
  {
    id: 'pc-x-family', name: 'PC: X-Men Family', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 80, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'uncanny x-men', 'new mutants', 'x-force', 'x-factor', 'excalibur',
      'wolverine', 'gambit', 'cable', 'giant-size x-men', 'generation x',
      'astonishing x-men', 'all-new x-men', 'x-men legacy',
    ] },
  },
  {
    id: 'pc-spider-verse', name: 'PC: Spider-Verse', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 80, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'amazing spider-man', 'spectacular spider-man', 'web of spider-man',
      'miles morales', 'spider-gwen', 'venom', 'carnage',
      'spider-man 2099', 'superior spider-man', 'symbiote spider-man',
    ] },
  },
  {
    id: 'pc-cosmic', name: 'PC: Cosmic Marvel', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 70, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'guardians of the galaxy', 'silver surfer', 'thanos', 'eternals',
      'inhumans', 'nova', 'galactus', 'adam warlock', 'captain marvel',
      'quasar', 'infinity gauntlet', 'infinity war',
    ] },
  },
  {
    id: 'pc-horror-genre', name: 'PC: Horror Genre', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 65, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'tales from the crypt', 'vault of horror', 'haunt of fear',
      'house of mystery', 'house of secrets', 'weird war tales',
      'tomb of dracula', 'werewolf by night', 'man-thing', 'swamp thing',
    ] },
  },
  {
    id: 'pc-war-genre', name: 'PC: War Genre', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 60, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'sgt rock', 'gi combat', 'our army at war', 'star spangled war',
      'all american men of war', 'war stories', 'frontline combat',
      'two fisted tales', 'blazing combat',
    ] },
  },
  {
    id: 'pc-image-top-cow', name: 'PC: Image/Top Cow', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 65, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'witchblade', 'darkness', 'gen13', 'authority', 'planetary',
      'wildcats', 'stormwatch', 'cyber force', 'battle chasers',
      'youngblood', 'brigade', 'prophet', 'glory',
    ] },
  },
  {
    id: 'pc-licensed', name: 'PC: Licensed Comics', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 60, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'star wars', 'transformers', 'sonic', 'teenage mutant ninja turtles',
      'conan', 'godzilla', 'gi joe', 'thundercats', 'buffy',
      'alien', 'predator', 'robocop', 'terminator',
    ] },
  },
  {
    id: 'pc-dark-horse', name: 'PC: Dark Horse', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 65, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'hellboy', 'sin city', 'conan', 'aliens', 'predator',
      'star wars dark horse', 'concrete', 'usagi yojimbo',
      'the mask', 'barb wire', 'ghost', 'x',
    ] },
  },
  {
    id: 'pc-valiant', name: 'PC: Valiant Comics', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 60, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'x-o manowar', 'harbinger', 'bloodshot', 'rai', 'ninjak',
      'archer and armstrong', 'eternal warrior', 'solar man of the atom',
      'magnus robot fighter', 'turok', 'unity',
    ] },
  },
  {
    id: 'pc-archie', name: 'PC: Archie Comics', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 55, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'archie', 'jughead', 'betty and veronica', 'sabrina',
      'josie and the pussycats', 'pep comics', 'life with archie',
      'archie comics digest', 'sonic the hedgehog archie',
    ] },
  },
  {
    id: 'pc-kids-classic', name: 'PC: Kids/Classic', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 50, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'richie rich', 'casper', 'little lulu', 'peanuts', 'mad magazine',
      'dennis the menace', 'donald duck', 'uncle scrooge', 'walt disney comics',
      'mickey mouse', 'looney tunes', 'tom and jerry',
    ] },
  },
  {
    id: 'pc-new-hot', name: 'PC: New/Hot Books', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 95, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'ultimate spider-man 2024', 'absolute batman', 'house of x',
      'something is killing the children', 'department of truth',
      'nice house on the lake', 'immortal hulk', 'dceased',
      'once and future', 'fire and ice', 'geiger',
    ] },
  },

  // NEW: Expanded PriceCharting sources for deeper catalog coverage
  {
    id: 'pc-marvel-bronze', name: 'PC: Marvel Bronze Age', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 80, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'marvel team-up', 'marvel two-in-one', 'marvel premiere',
      'marvel spotlight', 'marvel super-heroes', 'marvel tales',
      'marvel feature', 'marvel presents', 'champions',
      'defenders', 'omega the unknown', 'man-thing',
      'howard the duck', 'master of kung fu', 'iron fist 1975',
    ] },
  },
  {
    id: 'pc-marvel-90s', name: 'PC: Marvel 90s', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 75, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'new warriors', 'sleepwalker', 'darkhawk', 'thunderbolts',
      'heroes reborn', 'onslaught', 'age of apocalypse',
      'marvel 2099', 'spider-man 2099', 'doom 2099',
      'night thrasher', 'silver sable', 'nomad', 'solo',
      'war machine', 'force works',
    ] },
  },
  {
    id: 'pc-marvel-2000s', name: 'PC: Marvel 2000s', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 75, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'new avengers', 'young avengers', 'runaways', 'civil war',
      'secret invasion', 'dark reign', 'siege', 'ultimate spider-man',
      'ultimate x-men', 'ultimate fantastic four', 'house of m',
      'annihilation', 'planet hulk', 'world war hulk',
    ] },
  },
  {
    id: 'pc-marvel-2010s', name: 'PC: Marvel 2010s-2020s', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 75, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'miles morales spider-man', 'champions 2016', 'ms marvel 2014',
      'moon girl', 'america chavez', 'ironheart', 'silk',
      'spider-verse', 'edge of spider-verse', 'king in black',
      'empyre', 'x of swords', 'hellfire gala', 'judgment day',
      'fall of x', 'immortal x-men',
    ] },
  },
  {
    id: 'pc-dc-golden', name: 'PC: DC Golden Age Deep', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 80, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'all-american comics', 'star spangled comics', 'world finest',
      'comic cavalcade', 'leading comics', 'new fun comics',
      'new comics', 'all-flash', 'green lantern 1941',
      'all-star squadron', 'justice society', 'spectre',
    ] },
  },
  {
    id: 'pc-dc-silver', name: 'PC: DC Silver Age Deep', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 80, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'green lantern 1960', 'justice league of america', 'atom',
      'hawkman', 'metal men', 'strange adventures', 'mystery in space',
      'doom patrol 1964', 'blackhawk', 'challengers of the unknown',
      'sea devils', 'aquaman 1962', 'flash 1959',
    ] },
  },
  {
    id: 'pc-dc-bronze', name: 'PC: DC Bronze/Copper', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 75, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'new teen titans', 'crisis on infinite earths', 'batman dark knight',
      'killing joke', 'death in the family', 'knightfall',
      'dc comics presents', 'warlord', 'kamandi', 'omac',
      'demon', 'mister miracle', 'new gods', 'forever people',
    ] },
  },
  {
    id: 'pc-dc-modern', name: 'PC: DC Modern Deep', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 75, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'batman new 52', 'justice league new 52', 'flash new 52',
      'dark nights metal', 'dark nights death metal', 'doomsday clock',
      'three jokers', 'batman who laughs', 'joker war',
      'infinite frontier', 'dark crisis', 'lazarus planet',
      'dawn of dc', 'titans 2023', 'green lantern 2023',
    ] },
  },
  {
    id: 'pc-avengers-deep', name: 'PC: Avengers Deep', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 80, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'avengers 1963', 'west coast avengers', 'avengers west coast',
      'mighty avengers', 'secret avengers', 'avengers academy',
      'avengers arena', 'avengers world', 'avengers 2012',
      'avengers 2018', 'avengers forever', 'avengers annual',
    ] },
  },
  {
    id: 'pc-batman-deep', name: 'PC: Batman Deep', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 93, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'batman 1940', 'batman 2011', 'batman 2016', 'batman adventures',
      'batman beyond', 'batman confidential', 'batman eternal',
      'batman gotham knights', 'batman shadow of the bat',
      'batman legends of the dark knight', 'all star batman',
      'robin', 'red hood', 'batwoman', 'batman and robin',
    ] },
  },
  {
    id: 'pc-superman-deep', name: 'PC: Superman Deep', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 80, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'superman 1939', 'superman 1987', 'superman 2011', 'superman 2016',
      'superman unchained', 'adventures of superman', 'action comics weekly',
      'supergirl', 'superboy', 'superman family', 'superman pal',
      'jimmy olsen', 'lois lane', 'power girl', 'steel',
    ] },
  },
  {
    id: 'pc-spider-deep', name: 'PC: Spider-Man Deep', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 93, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'peter parker spectacular', 'sensational spider-man',
      'friendly neighborhood spider-man', 'spider-man unlimited',
      'untold tales of spider-man', 'spider-man chapter one',
      'marvel knights spider-man', 'avenging spider-man',
      'spider-man 1990', 'spider-man annual', 'spider-man blue',
      'spider-man life story', 'non-stop spider-man',
    ] },
  },
  {
    id: 'pc-xmen-deep', name: 'PC: X-Men Deep', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 80, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'x-men 1991', 'x-men 2004', 'x-men 2010', 'x-men 2013',
      'x-men 2019', 'extraordinary x-men', 'all-new x-men',
      'uncanny x-force', 'x-men legacy', 'x-men gold', 'x-men blue',
      'x-men red', 'wolverine and the x-men', 'wolverine 1988',
      'wolverine 2003', 'wolverine 2010', 'wolverine 2020',
    ] },
  },
  {
    id: 'pc-indie-modern', name: 'PC: Modern Indie Hits', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 75, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'paper girls', 'descender', 'east of west', 'black science',
      'deadly class', 'low', 'tokyo ghost', 'reborn',
      'monstress', 'die', 'bitter root', 'ice cream man',
      'gideon falls', 'undiscovered country', 'nocterra',
    ] },
  },
  {
    id: 'pc-indie-classic', name: 'PC: Classic Indies', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 70, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'american flagg', 'badger', 'nexus', 'grendel', 'elementals',
      'mage', 'maze agency', 'scout', 'first comics', 'eclipse',
      'comico', 'crossgen', 'defiant', 'ultraverse', 'malibu',
    ] },
  },
  {
    id: 'pc-horror-modern', name: 'PC: Modern Horror', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 70, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'harrow county', 'wytches', 'nailbiter', 'outcast', 'manifest destiny',
      'locke and key', 'rachel rising', 'hack slash', 'chew',
      'revival', 'birthright', 'curse words', 'infidel',
    ] },
  },
  {
    id: 'pc-marvel-team', name: 'PC: Marvel Team Books', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 75, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'fantastic four 1961', 'fantastic four 1998', 'fantastic four 2014',
      'alpha flight', 'squadron supreme', 'new warriors',
      'great lakes avengers', 'a-force', 'strikeforce',
      'agents of atlas', 'power pack', 'secret warriors',
    ] },
  },
  {
    id: 'pc-marvel-solo', name: 'PC: Marvel Solo Series', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 75, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'black widow', 'hawkeye', 'scarlet witch', 'vision',
      'ant-man', 'wasp', 'hercules', 'namor',
      'elektra', 'shang-chi', 'squirrel girl', 'silk 2015',
      'taskmaster', 'winter soldier', 'falcon',
    ] },
  },
  {
    id: 'pc-marvel-events', name: 'PC: Marvel Events', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 70, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'secret wars 1984', 'secret wars 2015', 'infinity gauntlet',
      'infinity war', 'infinity crusade', 'civil war 2006',
      'civil war ii', 'avengers vs x-men', 'war of the realms',
      'original sin', 'axis', 'fear itself', 'secret empire',
    ] },
  },
  {
    id: 'pc-dc-events', name: 'PC: DC Events', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 70, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'crisis on infinite earths', 'zero hour', 'identity crisis',
      'infinite crisis', 'final crisis', 'flashpoint',
      'blackest night', 'brightest day', 'forever evil',
      'convergence', 'rebirth', 'metal', 'heroes in crisis',
    ] },
  },
  {
    id: 'pc-dc-bat-family', name: 'PC: DC Bat-Family', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 80, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'robin 1993', 'nightwing 1996', 'batgirl 2000', 'batgirl 2011',
      'red hood and the outlaws', 'batwing', 'batman incorporated',
      'gotham academy', 'gotham central', 'birds of prey',
      'detective comics 2011', 'batman detective',
    ] },
  },
  {
    id: 'pc-dc-justice', name: 'PC: DC Justice League Family', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 75, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'justice league 1987', 'justice league 2011', 'justice league 2016',
      'justice league dark', 'justice league odyssey',
      'justice society', 'jsa', 'stargirl', 'hourman',
      'wildcat', 'doctor fate', 'phantom stranger',
    ] },
  },
  {
    id: 'pc-classic-gold', name: 'PC: Classic Golden Age', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 75, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'four color', 'famous funnies', 'funnies on parade',
      'new york world fair', 'new book of comics', 'king comics',
      'feature comics', 'hit comics', 'national comics',
      'smash comics', 'crack comics', 'military comics',
    ] },
  },
  {
    id: 'pc-classic-misc', name: 'PC: Classic Misc Series', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 70, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'crime does not pay', 'crime suspenstories', 'shock suspenstories',
      'weird science', 'weird fantasy', 'impact',
      'valor', 'piracy', 'aces high', 'extra',
      'frontline combat', 'two-fisted tales', 'mad 1952',
    ] },
  },
  {
    id: 'pc-atlas-timely', name: 'PC: Atlas/Timely Deep', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 75, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'journey into mystery', 'tales of suspense', 'tales to astonish',
      'strange tales', 'amazing adventures', 'amazing adult fantasy',
      'marvel tales 1949', 'mystic', 'menace', 'astonishing',
      'adventures into weird worlds', 'adventures into terror',
    ] },
  },
  {
    id: 'pc-charlton-series', name: 'PC: Charlton Series', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 60, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'captain atom', 'blue beetle 1967', 'question',
      'thunderbolt', 'peacemaker', 'e-man', 'yang',
      'space adventures', 'strange suspense stories',
      'unusual tales', 'ghost manor', 'ghostly tales',
    ] },
  },
  {
    id: 'pc-dell-gold-key', name: 'PC: Dell/Gold Key', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 60, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'gold key', 'doctor solar', 'magnus robot fighter',
      'turok son of stone', 'space family robinson',
      'star trek gold key', 'dark shadows', 'boris karloff',
      'twilight zone', 'ripley believe it or not',
    ] },
  },
  {
    id: 'pc-idw-series', name: 'PC: IDW Series', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 60, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'transformers idw', 'teenage mutant ninja turtles idw',
      'gi joe idw', 'locke key', 'thirty days of night',
      'angel idw', 'doctor who idw', 'ghostbusters idw',
      'star trek idw', 'my little pony idw',
    ] },
  },
  {
    id: 'pc-boom-dynamite', name: 'PC: BOOM!/Dynamite', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 60, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'irredeemable', 'lumberjanes', 'power rangers boom',
      'mouse guard', 'adventure time', 'steven universe',
      'vampirella', 'red sonja', 'army of darkness',
      'boys dynamite', 'project superpowers', 'lone ranger',
    ] },
  },
  {
    id: 'pc-oni-top-shelf', name: 'PC: Oni/Top Shelf/Others', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 55, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'scott pilgrim', 'queen and country', 'whiteout',
      'stumptown', 'the bunker', 'letter 44',
      'blankets', 'essex county', 'from hell',
      'league of extraordinary gentlemen', 'promethea',
    ] },
  },
  {
    id: 'pc-aftershock-ahoy', name: 'PC: AfterShock/AHOY', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 55, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'animosity', 'babyteeth', 'dark ark', 'rough riders',
      'insexts', 'black-eyed kids', 'superzero',
      'wrong earth', 'edgar allan poe', 'high heaven',
      'captain ginger', 'hashtag danger',
    ] },
  },

  // ============================================================
  // PRICECHARTING — VARIANT / NEWSSTAND / RATIO / CONVENTION / GRADED
  // Highest-priority sources targeting collectible premium editions
  // ============================================================
  {
    id: 'pc-variants-marvel', name: 'PC: Marvel Variants', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 100, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'amazing spider-man variant', 'batman variant cover', 'x-men variant',
      'avengers variant', 'venom variant', 'wolverine variant',
      'deadpool variant', 'hulk variant cover', 'thor variant',
      'captain america variant', 'iron man variant', 'fantastic four variant',
      'moon knight variant', 'miles morales variant', 'spider-gwen variant',
      'carnage variant', 'ghost rider variant', 'daredevil variant',
    ] },
  },
  {
    id: 'pc-variants-dc', name: 'PC: DC Variants', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 100, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'batman variant cover', 'superman variant', 'wonder woman variant',
      'flash variant cover', 'green lantern variant', 'aquaman variant',
      'nightwing variant', 'harley quinn variant', 'catwoman variant',
      'joker variant', 'batgirl variant', 'justice league variant',
      'detective comics variant', 'action comics variant',
      'swamp thing variant', 'teen titans variant',
    ] },
  },
  {
    id: 'pc-variants-indie', name: 'PC: Indie Variants', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 95, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'spawn variant', 'walking dead variant', 'invincible variant',
      'saga variant', 'something is killing children variant',
      'department of truth variant', 'ice cream man variant',
      'teenage mutant ninja turtles variant', 'transformers variant',
      'star wars variant', 'sonic variant', 'power rangers variant',
    ] },
  },
  {
    id: 'pc-newsstand', name: 'PC: Newsstand Editions', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 98, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'newsstand edition', 'newsstand spider-man', 'newsstand batman',
      'newsstand x-men', 'newsstand amazing spider-man', 'newsstand superman',
      'newsstand hulk', 'newsstand avengers', 'newsstand wolverine',
      'newsstand venom', 'newsstand flash', 'newsstand detective comics',
      'newsstand iron man', 'newsstand fantastic four',
      'newsstand punisher', 'newsstand spawn',
    ] },
  },
  {
    id: 'pc-ratio-variants', name: 'PC: Ratio Variants', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 98, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      '1:25 variant', '1:50 variant', '1:100 variant', '1:200 variant',
      '1:500 variant', '1:1000 variant', 'incentive variant',
      'retailer incentive', 'ratio variant comic', '1:10 variant',
      '1:15 variant', '1:75 variant',
    ] },
  },
  {
    id: 'pc-convention-exclusives', name: 'PC: Convention Exclusives', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 97, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'sdcc exclusive comic', 'nycc exclusive comic', 'comic con exclusive',
      'sdcc variant', 'nycc variant', 'c2e2 exclusive',
      'wondercon exclusive', 'eccc exclusive', 'fan expo exclusive',
      'convention exclusive comic', 'emerald city comic con',
      'baltimore comic con exclusive',
    ] },
  },
  {
    id: 'pc-special-editions', name: 'PC: Special Editions', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 96, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'foil cover comic', 'virgin variant', 'sketch variant',
      'blank variant', 'glow in dark variant', 'chromium cover',
      'hologram cover', 'die-cut cover', 'lenticular cover',
      'acetate cover', 'metallic cover', 'embossed cover',
      'gatefold variant', 'wraparound cover', 'limited edition comic',
    ] },
  },
  {
    id: 'pc-graded-keys-marvel', name: 'PC: Graded Marvel Keys', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 99, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'amazing fantasy 15', 'amazing spider-man 1', 'amazing spider-man 129',
      'incredible hulk 181', 'x-men 1', 'giant-size x-men 1',
      'avengers 1', 'fantastic four 1', 'tales of suspense 39',
      'journey into mystery 83', 'captain america 1',
      'marvel spotlight 5', 'hero for hire 1', 'werewolf by night 32',
      'iron fist 14', 'new mutants 98', 'ultimate fallout 4',
    ] },
  },
  {
    id: 'pc-graded-keys-dc', name: 'PC: Graded DC Keys', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 99, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'action comics 1', 'detective comics 27', 'batman 1',
      'superman 1', 'wonder woman 1', 'flash 105',
      'showcase 4', 'brave and bold 28', 'green lantern 76',
      'new teen titans 1', 'batman adventures 12', 'crisis 7',
      'killing joke', 'batman 227', 'batman 232',
      'detective comics 359', 'all star comics 8',
    ] },
  },
  {
    id: 'pc-graded-keys-indie', name: 'PC: Graded Indie Keys', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 95, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'teenage mutant ninja turtles 1', 'spawn 1', 'walking dead 1',
      'bone 1', 'cerebus 1', 'albedo 2', 'primer 2',
      'harbinger 1', 'magnus robot fighter 1', 'solar 1',
      'rai 0', 'bloodshot 1', 'invincible 1', 'saga 1',
      'something is killing children 1', 'department of truth 1',
    ] },
  },
  {
    id: 'pc-second-prints', name: 'PC: Second Prints & Reprints', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 92, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'second print', '2nd print', 'third print', '3rd print',
      'second printing', 'reprint variant', 'additional printing',
      'fourth print', 'fifth print', 'gold second print',
      'red second print', 'silver second print',
    ] },
  },
  {
    id: 'pc-cgc-graded', name: 'PC: CGC/CBCS Graded', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 97, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'cgc 9.8', 'cgc 9.6', 'cgc 9.4', 'cgc 9.2', 'cgc 9.0',
      'cgc 8.0', 'cbcs 9.8', 'cbcs 9.6', 'pgx 9.8',
      'cgc comic', 'graded comic book', 'slabbed comic',
    ] },
  },

  // ============================================================
  // WIKIMEDIA COMMONS — COVER CATEGORIES
  // ============================================================
  {
    id: 'wc-comic-covers', name: 'WC: Comic Book Covers', adapter: 'wiki-commons',
    baseUrl: 'https://commons.wikimedia.org', priority: 45, rateLimit: 3000, enabled: true,
    category: 'wiki', config: { category: 'Comic_book_covers' },
  },
  {
    id: 'wc-golden-age-covers', name: 'WC: Golden Age Covers', adapter: 'wiki-commons',
    baseUrl: 'https://commons.wikimedia.org', priority: 45, rateLimit: 3000, enabled: true,
    category: 'wiki', config: { category: 'Golden_Age_of_Comic_Books' },
  },
  {
    id: 'wc-marvel-covers', name: 'WC: Marvel Covers', adapter: 'wiki-commons',
    baseUrl: 'https://commons.wikimedia.org', priority: 50, rateLimit: 3000, enabled: true,
    category: 'wiki', config: { searchQuery: 'comic book cover marvel' },
  },
  {
    id: 'wc-dc-covers', name: 'WC: DC Covers', adapter: 'wiki-commons',
    baseUrl: 'https://commons.wikimedia.org', priority: 50, rateLimit: 3000, enabled: true,
    category: 'wiki', config: { searchQuery: 'comic book cover dc batman superman' },
  },
  {
    id: 'wc-ec-covers', name: 'WC: EC Comics Covers', adapter: 'wiki-commons',
    baseUrl: 'https://commons.wikimedia.org', priority: 45, rateLimit: 3000, enabled: true,
    category: 'wiki', config: { category: 'EC_Comics' },
  },
  {
    id: 'wc-pulp-covers', name: 'WC: Pulp/Comic Covers', adapter: 'wiki-commons',
    baseUrl: 'https://commons.wikimedia.org', priority: 40, rateLimit: 3000, enabled: true,
    category: 'wiki', config: { searchQuery: 'pulp magazine comic cover vintage' },
  },
  {
    id: 'wc-superhero-covers', name: 'WC: Superhero Covers', adapter: 'wiki-commons',
    baseUrl: 'https://commons.wikimedia.org', priority: 45, rateLimit: 3000, enabled: true,
    category: 'wiki', config: { searchQuery: 'superhero comic book cover' },
  },

  // ============================================================
  // SUPABASE TABLE — EXISTING DATA SOURCES
  // ============================================================
  {
    id: 'supa-variant-issues', name: 'Supabase: variant_issues', adapter: 'supabase-table',
    baseUrl: 'https://supabase.co', priority: 90, rateLimit: 500, enabled: true,
    category: 'database', config: {
      table: 'variant_issues', imageColumn: 'image_url', titleColumn: 'series_title',
      issueColumn: 'issue_number', variantColumn: 'variant_name', orderColumn: 'issue_id',
      defaultPublisher: 'Marvel', defaultYear: 2010,
      filters: [['image_url', 'not_ilike', '%image_not_available%']],
    },
  },
  {
    id: 'supa-comic-series', name: 'Supabase: comic_series covers', adapter: 'supabase-table',
    baseUrl: 'https://supabase.co', priority: 85, rateLimit: 500, enabled: true,
    category: 'database', config: {
      table: 'comic_series', imageColumn: 'featured_cover_url', titleColumn: 'series_name',
      publisherColumn: 'publisher', orderColumn: 'id',
      defaultYear: 2000,
      filters: [['cover_status', 'eq', 'Available']],
    },
  },
  {
    id: 'supa-comic-series-alt', name: 'Supabase: comic_series alt covers', adapter: 'supabase-table',
    baseUrl: 'https://supabase.co', priority: 80, rateLimit: 500, enabled: true,
    category: 'database', config: {
      table: 'comic_series', imageColumn: 'featured_cover_url', titleColumn: 'series_name',
      publisherColumn: 'publisher', orderColumn: 'id',
      defaultYear: 2000,
      filters: [['cover_status', 'neq', 'Available']],
    },
  },

  // ============================================================
  // LIBRARY OF CONGRESS
  // ============================================================
  {
    id: 'loc-comics', name: 'LOC: Comic Books', adapter: 'loc-api',
    baseUrl: 'https://www.loc.gov', priority: 45, rateLimit: 5000, enabled: true,
    category: 'library', config: { searchQuery: 'comic book' },
  },
  {
    id: 'loc-superhero', name: 'LOC: Superhero Comics', adapter: 'loc-api',
    baseUrl: 'https://www.loc.gov', priority: 45, rateLimit: 5000, enabled: true,
    category: 'library', config: { searchQuery: 'superhero comic' },
  },
  {
    id: 'loc-golden-age', name: 'LOC: Golden Age Periodicals', adapter: 'loc-api',
    baseUrl: 'https://www.loc.gov', priority: 40, rateLimit: 5000, enabled: true,
    category: 'library', config: { searchQuery: 'comic book 1940s superhero' },
  },
  {
    id: 'loc-pulp', name: 'LOC: Pulp Comics', adapter: 'loc-api',
    baseUrl: 'https://www.loc.gov', priority: 40, rateLimit: 5000, enabled: true,
    category: 'library', config: { searchQuery: 'pulp magazine adventure comics' },
  },

  // ============================================================
  // COMIC BOOK PLUS — PUBLIC DOMAIN
  // ============================================================
  {
    id: 'cbp-superhero', name: 'CBP: Superhero', adapter: 'comic-book-plus',
    baseUrl: 'https://comicbookplus.com', priority: 55, rateLimit: 4000, enabled: true,
    category: 'public-domain', config: { category: 'Superhero', publisher: 'Public Domain' },
  },
  {
    id: 'cbp-horror', name: 'CBP: Horror', adapter: 'comic-book-plus',
    baseUrl: 'https://comicbookplus.com', priority: 50, rateLimit: 4000, enabled: true,
    category: 'public-domain', config: { category: 'Horror', publisher: 'Public Domain' },
  },
  {
    id: 'cbp-crime', name: 'CBP: Crime', adapter: 'comic-book-plus',
    baseUrl: 'https://comicbookplus.com', priority: 50, rateLimit: 4000, enabled: true,
    category: 'public-domain', config: { category: 'Crime', publisher: 'Public Domain' },
  },
  {
    id: 'cbp-scifi', name: 'CBP: Science Fiction', adapter: 'comic-book-plus',
    baseUrl: 'https://comicbookplus.com', priority: 50, rateLimit: 4000, enabled: true,
    category: 'public-domain', config: { category: 'Science Fiction', publisher: 'Public Domain' },
  },
  {
    id: 'cbp-war', name: 'CBP: War', adapter: 'comic-book-plus',
    baseUrl: 'https://comicbookplus.com', priority: 45, rateLimit: 4000, enabled: true,
    category: 'public-domain', config: { category: 'War', publisher: 'Public Domain' },
  },
  {
    id: 'cbp-western', name: 'CBP: Western', adapter: 'comic-book-plus',
    baseUrl: 'https://comicbookplus.com', priority: 45, rateLimit: 4000, enabled: true,
    category: 'public-domain', config: { category: 'Western', publisher: 'Public Domain' },
  },

  // ============================================================
  // DPLA — DIGITAL PUBLIC LIBRARY OF AMERICA
  // ============================================================
  {
    id: 'dpla-comics', name: 'DPLA: Comic Books', adapter: 'dpla-api',
    baseUrl: 'https://dp.la', priority: 35, rateLimit: 5000, enabled: true,
    category: 'library', config: { searchQuery: 'comic book cover' },
  },
  {
    id: 'dpla-superhero', name: 'DPLA: Superheroes', adapter: 'dpla-api',
    baseUrl: 'https://dp.la', priority: 35, rateLimit: 5000, enabled: true,
    category: 'library', config: { searchQuery: 'superhero comic magazine' },
  },
  {
    id: 'dpla-golden-age', name: 'DPLA: Golden Age', adapter: 'dpla-api',
    baseUrl: 'https://dp.la', priority: 30, rateLimit: 5000, enabled: true,
    category: 'library', config: { searchQuery: 'golden age comic book 1940s' },
  },

  // ============================================================
  // INTERNET ARCHIVE — ADDITIONAL PUBLISHER SEARCHES
  // ============================================================
  {
    id: 'ia-hillman', name: 'IA: Hillman Periodicals', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 50, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'hillman periodicals airboy comic', mediatype: 'texts' },
  },
  {
    id: 'ia-holyoke', name: 'IA: Holyoke Publishing', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 45, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'holyoke publishing comic catman', mediatype: 'texts' },
  },
  {
    id: 'ia-magazine-enterprises', name: 'IA: Magazine Enterprises', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 45, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'magazine enterprises ghost rider comic', mediatype: 'texts' },
  },
  {
    id: 'ia-prize-comics', name: 'IA: Prize Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 45, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'prize comics fighting yank comic', mediatype: 'texts' },
  },
  {
    id: 'ia-st-john', name: 'IA: St. John Publications', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 45, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'st john publications romance comic', mediatype: 'texts' },
  },
  {
    id: 'ia-superior', name: 'IA: Superior Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 45, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'superior comics publishers', mediatype: 'texts' },
  },
  {
    id: 'ia-toby-press', name: 'IA: Toby Press', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 45, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'toby press comic john wayne', mediatype: 'texts' },
  },

  // ============================================================
  // WAVE 2 — 200 NEW SOURCES (PLATEAU BREAKER)
  // Internet Archive, Open Library, PriceCharting, WikiCommons,
  // LOC, Comic Book Plus, DPLA expansions
  // ============================================================

  // --- INTERNET ARCHIVE: MODERN ERA SEARCHES (1-20) ---
  {
    id: 'ia-modern-1980-1990', name: 'IA: Modern Age 1980-1990', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 65, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'comic book', dateRange: ['1980', '1990'], mediatype: 'texts' },
  },
  {
    id: 'ia-modern-1990-2000', name: 'IA: 1990s Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 65, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'comic book', dateRange: ['1990', '2000'], mediatype: 'texts' },
  },
  {
    id: 'ia-modern-2000-2010', name: 'IA: 2000s Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 60, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'comic book superhero', dateRange: ['2000', '2010'], mediatype: 'texts' },
  },
  {
    id: 'ia-modern-2010-2025', name: 'IA: 2010s-2020s Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 60, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'comic book superhero', dateRange: ['2010', '2025'], mediatype: 'texts' },
  },
  {
    id: 'ia-search-fantastic-four', name: 'IA: Fantastic Four', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 65, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'fantastic four comic marvel', mediatype: 'texts' },
  },
  {
    id: 'ia-search-wonder-woman', name: 'IA: Wonder Woman', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 65, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'wonder woman comic sensation comics', mediatype: 'texts' },
  },
  {
    id: 'ia-search-green-lantern', name: 'IA: Green Lantern', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 60, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'green lantern comic all american', mediatype: 'texts' },
  },
  {
    id: 'ia-search-flash', name: 'IA: The Flash', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 60, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'flash comics jay garrick barry allen', mediatype: 'texts' },
  },
  {
    id: 'ia-search-hawkman', name: 'IA: Hawkman', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'hawkman flash comics dc', mediatype: 'texts' },
  },
  {
    id: 'ia-search-aquaman', name: 'IA: Aquaman', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'aquaman more fun comics adventure', mediatype: 'texts' },
  },
  {
    id: 'ia-search-jsa', name: 'IA: Justice Society', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 60, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'all star comics justice society america', mediatype: 'texts' },
  },
  {
    id: 'ia-search-spectre', name: 'IA: The Spectre', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 50, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'spectre more fun comics dc golden', mediatype: 'texts' },
  },
  {
    id: 'ia-search-sub-mariner', name: 'IA: Sub-Mariner', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 60, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'sub-mariner namor timely marvel comic', mediatype: 'texts' },
  },
  {
    id: 'ia-search-human-torch', name: 'IA: Human Torch (Timely)', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 60, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'human torch timely comics android', mediatype: 'texts' },
  },
  {
    id: 'ia-search-batman-golden', name: 'IA: Batman (All Eras)', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 70, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'batman comic book dark knight gotham', mediatype: 'texts' },
  },
  {
    id: 'ia-search-superman-all', name: 'IA: Superman (All Eras)', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 70, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'superman comic book man of steel metropolis', mediatype: 'texts' },
  },
  {
    id: 'ia-search-spider-man', name: 'IA: Spider-Man', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 70, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'spider-man amazing spectacular peter parker', mediatype: 'texts' },
  },
  {
    id: 'ia-search-x-men-all', name: 'IA: X-Men (All Eras)', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 65, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'x-men uncanny mutant marvel comic', mediatype: 'texts' },
  },
  {
    id: 'ia-search-avengers-all', name: 'IA: Avengers (All Eras)', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 65, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'avengers earth mightiest heroes marvel', mediatype: 'texts' },
  },
  {
    id: 'ia-search-iron-man', name: 'IA: Iron Man', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 60, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'iron man tony stark marvel invincible', mediatype: 'texts' },
  },

  // --- INTERNET ARCHIVE: CHARACTER & SERIES DEEP DIVES (21-50) ---
  {
    id: 'ia-search-thor', name: 'IA: Thor', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 60, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'thor journey into mystery mighty marvel', mediatype: 'texts' },
  },
  {
    id: 'ia-search-hulk', name: 'IA: Incredible Hulk', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 60, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'incredible hulk tales to astonish marvel', mediatype: 'texts' },
  },
  {
    id: 'ia-search-daredevil-marvel', name: 'IA: Daredevil (Marvel)', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 60, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'daredevil marvel comics man without fear', mediatype: 'texts' },
  },
  {
    id: 'ia-search-dr-strange', name: 'IA: Doctor Strange', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'doctor strange strange tales sorcerer supreme', mediatype: 'texts' },
  },
  {
    id: 'ia-search-punisher', name: 'IA: Punisher', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'punisher frank castle marvel war journal', mediatype: 'texts' },
  },
  {
    id: 'ia-search-ghost-rider', name: 'IA: Ghost Rider', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'ghost rider marvel spotlight johnny blaze', mediatype: 'texts' },
  },
  {
    id: 'ia-search-nick-fury', name: 'IA: Nick Fury SHIELD', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 50, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'nick fury agent shield strange tales', mediatype: 'texts' },
  },
  {
    id: 'ia-search-silver-surfer', name: 'IA: Silver Surfer', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'silver surfer galactus norrin radd marvel', mediatype: 'texts' },
  },
  {
    id: 'ia-search-wolverine', name: 'IA: Wolverine', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 60, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'wolverine logan weapon x marvel', mediatype: 'texts' },
  },
  {
    id: 'ia-search-conan', name: 'IA: Conan the Barbarian', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'conan barbarian savage sword marvel', mediatype: 'texts' },
  },
  {
    id: 'ia-search-star-wars', name: 'IA: Star Wars Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 60, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'star wars comic book marvel dark horse', mediatype: 'texts' },
  },
  {
    id: 'ia-search-teen-titans', name: 'IA: Teen Titans', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'teen titans new titans dc comics', mediatype: 'texts' },
  },
  {
    id: 'ia-search-swamp-thing', name: 'IA: Swamp Thing', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'swamp thing alan moore dc horror', mediatype: 'texts' },
  },
  {
    id: 'ia-search-doom-patrol', name: 'IA: Doom Patrol', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 50, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'doom patrol my greatest adventure dc', mediatype: 'texts' },
  },
  {
    id: 'ia-search-sandman', name: 'IA: Sandman/Vertigo', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'sandman neil gaiman vertigo dc dream', mediatype: 'texts' },
  },
  {
    id: 'ia-search-spawn', name: 'IA: Spawn', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'spawn todd mcfarlane image comics', mediatype: 'texts' },
  },
  {
    id: 'ia-search-walking-dead', name: 'IA: Walking Dead', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'walking dead robert kirkman image', mediatype: 'texts' },
  },
  {
    id: 'ia-search-tmnt', name: 'IA: TMNT', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'teenage mutant ninja turtles mirage', mediatype: 'texts' },
  },
  {
    id: 'ia-search-hellboy', name: 'IA: Hellboy/BPRD', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 50, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'hellboy bprd mike mignola dark horse', mediatype: 'texts' },
  },
  {
    id: 'ia-search-cerebus', name: 'IA: Cerebus/Indies', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 45, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'cerebus aardvark independent comic', mediatype: 'texts' },
  },
  {
    id: 'ia-search-elfquest', name: 'IA: Elfquest', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 45, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'elfquest wendy richard pini warp graphics', mediatype: 'texts' },
  },
  {
    id: 'ia-search-2000ad', name: 'IA: 2000 AD/Judge Dredd', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: '2000 AD judge dredd british comic', mediatype: 'texts' },
  },
  {
    id: 'ia-search-manga-jp', name: 'IA: Manga Japanese Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 50, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'manga japanese comic shonen jump', mediatype: 'texts' },
  },
  {
    id: 'ia-search-underground', name: 'IA: Underground Comix', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 50, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'underground comix crumb zap comics', mediatype: 'texts' },
  },
  {
    id: 'ia-search-newspaper-strip', name: 'IA: Newspaper Comic Strips', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 45, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'newspaper comic strip sunday funnies', mediatype: 'texts' },
  },
  {
    id: 'ia-search-venom', name: 'IA: Venom/Symbiotes', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'venom carnage symbiote marvel lethal', mediatype: 'texts' },
  },
  {
    id: 'ia-search-deadpool', name: 'IA: Deadpool', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'deadpool wade wilson merc mouth marvel', mediatype: 'texts' },
  },
  {
    id: 'ia-search-moon-knight', name: 'IA: Moon Knight', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'moon knight marc spector marvel', mediatype: 'texts' },
  },
  {
    id: 'ia-search-black-panther', name: 'IA: Black Panther', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'black panther wakanda marvel jungle action', mediatype: 'texts' },
  },
  {
    id: 'ia-search-captain-marvel-modern', name: 'IA: Captain Marvel (Marvel)', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'captain marvel carol danvers ms marvel', mediatype: 'texts' },
  },

  // --- INTERNET ARCHIVE: PUBLISHER-FOCUSED SEARCHES (51-75) ---
  {
    id: 'ia-search-image-comics', name: 'IA: Image Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 60, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'image comics spawn wildcats savage dragon', mediatype: 'texts' },
  },
  {
    id: 'ia-search-dark-horse-pub', name: 'IA: Dark Horse Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'dark horse comics hellboy aliens predator', mediatype: 'texts' },
  },
  {
    id: 'ia-search-valiant', name: 'IA: Valiant Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 50, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'valiant comics harbinger x-o manowar', mediatype: 'texts' },
  },
  {
    id: 'ia-search-idw', name: 'IA: IDW Publishing', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 50, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'idw publishing transformers turtles', mediatype: 'texts' },
  },
  {
    id: 'ia-search-boom', name: 'IA: BOOM! Studios', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 50, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'boom studios power rangers lumberjanes', mediatype: 'texts' },
  },
  {
    id: 'ia-search-dynamite', name: 'IA: Dynamite Entertainment', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 45, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'dynamite entertainment vampirella red sonja', mediatype: 'texts' },
  },
  {
    id: 'ia-search-oni-press', name: 'IA: Oni Press', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 45, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'oni press scott pilgrim stumptown queen', mediatype: 'texts' },
  },
  {
    id: 'ia-search-first-comics', name: 'IA: First Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 45, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'first comics nexus badger american flagg', mediatype: 'texts' },
  },
  {
    id: 'ia-search-crossgen', name: 'IA: CrossGen/Malibu', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 40, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'crossgen malibu comics ultraverse sigil', mediatype: 'texts' },
  },
  {
    id: 'ia-search-comico', name: 'IA: Comico/Eclipse', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 40, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'comico eclipse comics grendel scout', mediatype: 'texts' },
  },
  {
    id: 'ia-search-pacific-comics', name: 'IA: Pacific/Capital', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 40, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'pacific comics starslayer groo rocketeer', mediatype: 'texts' },
  },
  {
    id: 'ia-search-mirage-comics', name: 'IA: Mirage Studios', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 45, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'mirage studios turtles eastman laird', mediatype: 'texts' },
  },
  {
    id: 'ia-search-warren-pub', name: 'IA: Warren Publishing', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'warren publishing creepy eerie vampirella', mediatype: 'texts' },
  },
  {
    id: 'ia-search-tower-comics', name: 'IA: Tower Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 40, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'tower comics thunder agents dynamo', mediatype: 'texts' },
  },
  {
    id: 'ia-search-centaur', name: 'IA: Centaur Publications', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 40, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'centaur publications amazing man comics', mediatype: 'texts' },
  },
  {
    id: 'ia-search-novelty-press', name: 'IA: Novelty Press', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 40, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'novelty press target comics blue bolt', mediatype: 'texts' },
  },
  {
    id: 'ia-search-rural-home', name: 'IA: Rural Home/Orbit', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 35, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'rural home orbit publications comic', mediatype: 'texts' },
  },
  {
    id: 'ia-search-star-pub', name: 'IA: Star Publications', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 35, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'star publications lb cole comic', mediatype: 'texts' },
  },
  {
    id: 'ia-search-pines-pub', name: 'IA: Pines/Nedor/Standard', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 45, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'pines nedor standard better publications thrilling comic', mediatype: 'texts' },
  },
  {
    id: 'ia-search-mlj-archie', name: 'IA: MLJ/Archie Golden Age', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 50, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'mlj archie pep comics shield hangman', mediatype: 'texts' },
  },
  {
    id: 'ia-search-dc-anthology', name: 'IA: DC Anthology Titles', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'dc comics anthology brave bold showcase mystery space', mediatype: 'texts' },
  },
  {
    id: 'ia-search-marvel-horror', name: 'IA: Marvel Horror', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'tomb dracula werewolf night marvel horror', mediatype: 'texts' },
  },
  {
    id: 'ia-search-marvel-western', name: 'IA: Marvel Westerns', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 45, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'kid colt rawhide two-gun western marvel', mediatype: 'texts' },
  },
  {
    id: 'ia-search-atlas-horror', name: 'IA: Atlas Pre-Code Horror', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'atlas marvel tales suspense horror astonishing menace', mediatype: 'texts' },
  },
  {
    id: 'ia-search-british-comics', name: 'IA: British Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 45, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'british comic book beano dandy eagle', mediatype: 'texts' },
  },

  // --- INTERNET ARCHIVE: GENRE DEEP DIVES (76-90) ---
  {
    id: 'ia-search-teen-humor', name: 'IA: Teen/Humor Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 45, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'teen humor comic book archie patsy', mediatype: 'texts' },
  },
  {
    id: 'ia-search-adventure', name: 'IA: Adventure Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 50, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'adventure comics dc superboy legion', mediatype: 'texts' },
  },
  {
    id: 'ia-search-anthology', name: 'IA: Horror Anthology', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 50, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'tales crypt horror anthology comic terror', mediatype: 'texts' },
  },
  {
    id: 'ia-search-spy', name: 'IA: Spy/Espionage Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 40, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'spy espionage secret agent comic book', mediatype: 'texts' },
  },
  {
    id: 'ia-search-sports', name: 'IA: Sports Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 35, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'sports comic book baseball football boxing', mediatype: 'texts' },
  },
  {
    id: 'ia-search-religious', name: 'IA: Religious/Bible Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 30, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'bible comics religious illustrated stories', mediatype: 'texts' },
  },
  {
    id: 'ia-search-educational', name: 'IA: Educational Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 30, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'educational comic book true comics real life', mediatype: 'texts' },
  },
  {
    id: 'ia-search-giveaway', name: 'IA: Giveaway/Promo Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 35, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'giveaway promotional comic book premium free', mediatype: 'texts' },
  },
  {
    id: 'ia-search-magazine-format', name: 'IA: Magazine Format Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 45, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'comic magazine format epic heavy metal savage', mediatype: 'texts' },
  },
  {
    id: 'ia-search-graphic-novel', name: 'IA: Graphic Novels', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 50, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'graphic novel comic book hardcover collected', mediatype: 'texts' },
  },
  {
    id: 'ia-search-indie-bw', name: 'IA: B&W Indies', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 45, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'black white independent comic small press', mediatype: 'texts' },
  },
  {
    id: 'ia-search-ww2-patriotic', name: 'IA: WWII Patriotic Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 50, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'patriotic war comic captain america shield eagle 1940s', mediatype: 'texts' },
  },
  {
    id: 'ia-search-good-girl', name: 'IA: Good Girl Art', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 50, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'good girl art comic phantom lady sheena jungle', mediatype: 'texts' },
  },
  {
    id: 'ia-search-pre-code', name: 'IA: Pre-Code Horror/Crime', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 55, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'pre-code horror crime comic 1950s shocking', mediatype: 'texts' },
  },
  {
    id: 'ia-search-digest-comics', name: 'IA: Digest Size Comics', adapter: 'internet-archive',
    baseUrl: 'https://archive.org', priority: 35, rateLimit: 3000, enabled: true,
    category: 'archive', config: { searchQuery: 'digest size comic book pocket comics', mediatype: 'texts' },
  },

  // --- OPEN LIBRARY: CHARACTER/SERIES SEARCHES (91-130) ---
  {
    id: 'ol-search-wolverine', name: 'OL Search: Wolverine', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 55, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'wolverine comic book logan', publisher: 'Marvel' },
  },
  {
    id: 'ol-search-hulk', name: 'OL Search: Hulk', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 55, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'hulk comic book incredible', publisher: 'Marvel' },
  },
  {
    id: 'ol-search-iron-man', name: 'OL Search: Iron Man', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 55, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'iron man comic book tony stark', publisher: 'Marvel' },
  },
  {
    id: 'ol-search-thor', name: 'OL Search: Thor', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 55, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'thor comic book mighty marvel', publisher: 'Marvel' },
  },
  {
    id: 'ol-search-captain-america', name: 'OL Search: Captain America', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 55, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'captain america comic book', publisher: 'Marvel' },
  },
  {
    id: 'ol-search-fantastic-four', name: 'OL Search: Fantastic Four', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 55, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'fantastic four comic book', publisher: 'Marvel' },
  },
  {
    id: 'ol-search-daredevil', name: 'OL Search: Daredevil', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 50, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'daredevil comic book', publisher: 'Marvel' },
  },
  {
    id: 'ol-search-venom', name: 'OL Search: Venom', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 50, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'venom comic book symbiote', publisher: 'Marvel' },
  },
  {
    id: 'ol-search-deadpool', name: 'OL Search: Deadpool', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 50, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'deadpool comic book merc', publisher: 'Marvel' },
  },
  {
    id: 'ol-search-punisher', name: 'OL Search: Punisher', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 50, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'punisher comic book frank castle', publisher: 'Marvel' },
  },
  {
    id: 'ol-search-ghost-rider', name: 'OL Search: Ghost Rider', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 45, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'ghost rider comic book', publisher: 'Marvel' },
  },
  {
    id: 'ol-search-superman', name: 'OL Search: Superman', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 55, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'superman comic book man of steel', publisher: 'DC Comics' },
  },
  {
    id: 'ol-search-flash', name: 'OL Search: Flash', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 50, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'flash comic book fastest man alive', publisher: 'DC Comics' },
  },
  {
    id: 'ol-search-green-lantern', name: 'OL Search: Green Lantern', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 50, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'green lantern comic book', publisher: 'DC Comics' },
  },
  {
    id: 'ol-search-wonder-woman', name: 'OL Search: Wonder Woman', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 50, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'wonder woman comic book', publisher: 'DC Comics' },
  },
  {
    id: 'ol-search-aquaman', name: 'OL Search: Aquaman', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 45, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'aquaman comic book atlantis', publisher: 'DC Comics' },
  },
  {
    id: 'ol-search-justice-league', name: 'OL Search: Justice League', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 55, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'justice league comic book', publisher: 'DC Comics' },
  },
  {
    id: 'ol-search-harley-quinn', name: 'OL Search: Harley Quinn', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 50, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'harley quinn comic book joker', publisher: 'DC Comics' },
  },
  {
    id: 'ol-search-swamp-thing', name: 'OL Search: Swamp Thing', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 45, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'swamp thing comic book', publisher: 'DC Comics' },
  },
  {
    id: 'ol-search-spawn', name: 'OL Search: Spawn', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 50, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'spawn comic book todd mcfarlane' },
  },
  {
    id: 'ol-search-walking-dead', name: 'OL Search: Walking Dead', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 50, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'walking dead comic book kirkman' },
  },
  {
    id: 'ol-search-sandman', name: 'OL Search: Sandman', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 50, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'sandman neil gaiman comic' },
  },
  {
    id: 'ol-search-saga', name: 'OL Search: Saga', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 45, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'saga brian vaughan comic' },
  },
  {
    id: 'ol-search-invincible', name: 'OL Search: Invincible', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 45, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'invincible robert kirkman image comic' },
  },
  {
    id: 'ol-search-hellboy', name: 'OL Search: Hellboy', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 45, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'hellboy mike mignola comic' },
  },
  {
    id: 'ol-search-tmnt', name: 'OL Search: TMNT', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 50, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'teenage mutant ninja turtles comic' },
  },
  {
    id: 'ol-search-star-wars', name: 'OL Search: Star Wars Comics', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 50, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'star wars comic book' },
  },
  {
    id: 'ol-search-transformers', name: 'OL Search: Transformers', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 45, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'transformers comic book' },
  },
  {
    id: 'ol-search-conan', name: 'OL Search: Conan', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 45, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'conan barbarian comic' },
  },
  {
    id: 'ol-search-archie', name: 'OL Search: Archie', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 45, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'archie comics jughead betty veronica' },
  },
  {
    id: 'ol-subject-american-comics', name: 'OL: American Comic Books', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 50, rateLimit: 2000, enabled: true,
    category: 'library', config: { subject: 'american_comic_books' },
  },
  {
    id: 'ol-subject-comics-strips', name: 'OL: Comics & Graphic Novels', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 50, rateLimit: 2000, enabled: true,
    category: 'library', config: { subject: 'comics_and_graphic_novels' },
  },
  {
    id: 'ol-subject-supervillains', name: 'OL: Supervillains', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 45, rateLimit: 2000, enabled: true,
    category: 'library', config: { subject: 'supervillains' },
  },
  {
    id: 'ol-subject-comic-anthologies', name: 'OL: Comic Anthologies', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 40, rateLimit: 2000, enabled: true,
    category: 'library', config: { subject: 'comic_book_anthologies' },
  },
  {
    id: 'ol-search-dc-vertigo', name: 'OL Search: Vertigo/DC Black Label', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 50, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'vertigo dc black label mature comic' },
  },
  {
    id: 'ol-search-dark-horse', name: 'OL Search: Dark Horse', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 45, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'dark horse comics' },
  },
  {
    id: 'ol-search-image', name: 'OL Search: Image Comics', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 50, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'image comics' },
  },
  {
    id: 'ol-search-valiant', name: 'OL Search: Valiant Comics', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 40, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'valiant comics harbinger x-o' },
  },
  {
    id: 'ol-search-boom', name: 'OL Search: BOOM! Studios', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 40, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'boom studios comics' },
  },
  {
    id: 'ol-search-idw', name: 'OL Search: IDW Comics', adapter: 'open-library',
    baseUrl: 'https://openlibrary.org', priority: 40, rateLimit: 2500, enabled: true,
    category: 'library', config: { searchQuery: 'idw publishing comics' },
  },

  // --- PRICECHARTING: DEEPER TITLE COVERAGE (131-180) ---
  {
    id: 'pc-nightwing-deep', name: 'PC: Nightwing Deep', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 75, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'nightwing 1996', 'nightwing 2011', 'nightwing 2016', 'nightwing 2021',
      'robin 1991', 'robin 1993', 'robin 2021', 'grayson',
      'tales of the teen titans', 'dick grayson',
    ] },
  },
  {
    id: 'pc-harley-deep', name: 'PC: Harley Quinn Deep', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 80, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'harley quinn 2000', 'harley quinn 2013', 'harley quinn 2016',
      'harley quinn 2021', 'gotham city sirens', 'harley quinn animated',
      'birds of prey harley', 'joker harley criminal sanity',
    ] },
  },
  {
    id: 'pc-green-arrow', name: 'PC: Green Arrow Deep', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 70, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'green arrow 1983', 'green arrow 1988', 'green arrow 2001',
      'green arrow 2011', 'green arrow 2016', 'green arrow longbow hunters',
      'green arrow rebirth', 'green lantern green arrow',
    ] },
  },
  {
    id: 'pc-black-panther-deep', name: 'PC: Black Panther Deep', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 75, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'black panther 1977', 'black panther 1988', 'black panther 1998',
      'black panther 2005', 'black panther 2016', 'black panther 2018',
      'jungle action', 'wakanda forever',
    ] },
  },
  {
    id: 'pc-moon-knight-deep', name: 'PC: Moon Knight Deep', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 80, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'moon knight 1980', 'moon knight 2006', 'moon knight 2011',
      'moon knight 2014', 'moon knight 2016', 'moon knight 2021',
      'vengeance of moon knight', 'marc spector moon knight',
    ] },
  },
  {
    id: 'pc-she-hulk-deep', name: 'PC: She-Hulk Deep', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 65, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'she-hulk 1980', 'she-hulk 2004', 'she-hulk 2005', 'she-hulk 2014',
      'she-hulk 2022', 'savage she-hulk', 'sensational she-hulk',
      'immortal she-hulk', 'jennifer walters',
    ] },
  },
  {
    id: 'pc-dr-strange-deep', name: 'PC: Doctor Strange Deep', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 70, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'doctor strange 1968', 'doctor strange 1974', 'doctor strange 1988',
      'doctor strange 2015', 'doctor strange 2018', 'strange 2022',
      'dr strange sorcerer supreme', 'death of doctor strange',
    ] },
  },
  {
    id: 'pc-blade-deep', name: 'PC: Blade Deep', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 65, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'blade vampire hunter', 'blade 1998', 'blade 2006',
      'tomb of dracula 10', 'nightstalkers', 'darkhold',
      'midnight sons', 'spirits of vengeance',
    ] },
  },
  {
    id: 'pc-shang-chi-deep', name: 'PC: Shang-Chi Deep', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 65, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'shang-chi 2020', 'shang-chi 2021', 'master of kung fu',
      'special marvel edition 15', 'deadly hands of kung fu',
      'iron fist shang-chi', 'marvel martial arts',
    ] },
  },
  {
    id: 'pc-eternals-deep', name: 'PC: Eternals Deep', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 65, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'eternals 1976', 'eternals 1985', 'eternals 2006',
      'eternals 2008', 'eternals 2021', 'new gods kirby',
      'mister miracle kirby', 'forever people kirby',
    ] },
  },
  {
    id: 'pc-ms-marvel-deep', name: 'PC: Ms Marvel/Kamala Deep', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 70, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'ms marvel 2014', 'ms marvel 2015', 'ms marvel 2016',
      'magnificent ms marvel', 'ms marvel 1977', 'carol danvers',
      'captain marvel 2012', 'captain marvel 2014', 'captain marvel 2019',
    ] },
  },
  {
    id: 'pc-miles-morales-deep', name: 'PC: Miles Morales Deep', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 80, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'miles morales 2019', 'miles morales 2020', 'ultimate comics spider-man',
      'ultimate fallout 4', 'spider-verse miles', 'champions miles',
      'what if miles morales', 'clone saga miles',
    ] },
  },
  {
    id: 'pc-star-wars-deep', name: 'PC: Star Wars Deep', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 75, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'star wars 1977', 'star wars 2015', 'star wars 2020',
      'darth vader', 'doctor aphra', 'bounty hunters star wars',
      'war of the bounty hunters', 'star wars high republic',
      'han solo comic', 'lando calrissian comic',
    ] },
  },
  {
    id: 'pc-tmnt-deep', name: 'PC: TMNT Deep', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 75, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'teenage mutant ninja turtles 1984', 'tmnt adventures',
      'tmnt 2011', 'tmnt universe', 'tmnt last ronin',
      'tmnt jennika', 'tmnt urban legends', 'usagi yojimbo',
    ] },
  },
  {
    id: 'pc-transformers-deep', name: 'PC: Transformers Deep', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 65, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'transformers 1984', 'transformers 2005 idw', 'transformers 2019',
      'transformers more than meets eye', 'transformers lost light',
      'transformers robots in disguise', 'transformers unicron',
      'transformers beast wars', 'go-bots',
    ] },
  },
  {
    id: 'pc-sonic-deep', name: 'PC: Sonic Deep', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 60, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'sonic hedgehog 1993', 'sonic hedgehog 2018', 'sonic universe',
      'sonic mega man', 'sonic boom', 'knuckles chaotix',
      'sonic bad guys', 'sonic imposter syndrome',
    ] },
  },
  {
    id: 'pc-gi-joe-deep', name: 'PC: G.I. Joe Deep', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 65, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'gi joe 1982', 'gi joe special missions', 'gi joe yearbook',
      'gi joe 2001', 'gi joe cobra', 'gi joe real american hero',
      'gi joe 2019', 'gi joe silent option',
    ] },
  },
  {
    id: 'pc-power-rangers-deep', name: 'PC: Power Rangers Deep', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 60, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'mighty morphin power rangers', 'go go power rangers',
      'power rangers unlimited', 'power rangers universe',
      'power rangers drakkon', 'power rangers shattered grid',
    ] },
  },
  {
    id: 'pc-disney-comics', name: 'PC: Disney Comics', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 55, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'walt disney comics stories', 'uncle scrooge', 'donald duck',
      'mickey mouse', 'ducktales', 'darkwing duck',
      'disney adventures', 'carl barks duck',
    ] },
  },
  {
    id: 'pc-manga-series', name: 'PC: Manga Series', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 55, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'dragon ball', 'naruto', 'one piece', 'bleach',
      'attack on titan', 'my hero academia', 'demon slayer',
      'jujutsu kaisen', 'chainsaw man', 'spy x family',
    ] },
  },
  {
    id: 'pc-watchmen-moore', name: 'PC: Watchmen/Alan Moore', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 85, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'watchmen', 'v for vendetta', 'from hell', 'league extraordinary',
      'miracleman', 'marvelman', 'promethea', 'top 10',
      'tom strong', 'swamp thing moore', 'doomsday clock',
      'before watchmen', 'rorschach 2020',
    ] },
  },
  {
    id: 'pc-frank-miller', name: 'PC: Frank Miller Works', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 85, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'dark knight returns', 'sin city', 'ronin',
      'batman year one', 'daredevil miller', 'elektra assassin',
      'give me liberty', '300', 'holy terror', 'cursed',
      'dark knight strikes again', 'all star batman robin',
    ] },
  },
  {
    id: 'pc-key-first-appearances', name: 'PC: Key First Appearances', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 95, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'first appearance', '1st appearance', 'origin story',
      'debut issue', 'key issue comic', 'first issue comic',
      'marvel premiere', 'dc showcase', 'comics introduce',
    ] },
  },
  {
    id: 'pc-annual-special', name: 'PC: Annuals & Specials', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 70, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'annual spider-man', 'annual batman', 'annual x-men',
      'annual avengers', 'annual superman', 'giant size',
      'king size special', 'annual justice league', 'annual fantastic four',
      'annual wolverine', 'annual iron man', 'annual hulk',
    ] },
  },
  {
    id: 'pc-treasury-oversize', name: 'PC: Treasury/Oversize', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 65, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'treasury edition', 'marvel treasury', 'dc treasury',
      'tabloid edition', 'oversize comic', 'limited collectors edition',
      'marvel super special', 'dc special', 'famous first edition',
    ] },
  },
  {
    id: 'pc-crossover-events', name: 'PC: Crossover Events', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 75, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'marvel dc crossover', 'amalgam comics', 'jla avengers',
      'batman spawn', 'superman spider-man', 'dc versus marvel',
      'intercompany crossover', 'batman punisher',
    ] },
  },
  {
    id: 'pc-prestige-format', name: 'PC: Prestige Format', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 70, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'prestige format', 'bookshelf format', 'squarebound comic',
      'deluxe format', 'dc black label', 'marvel knights',
      'max comics', 'icon marvel', 'elseworlds',
    ] },
  },
  {
    id: 'pc-100-page-giant', name: 'PC: 100-Page Giants', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 65, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      '100 page giant', '100 page spectacular', '80 page giant',
      'giant comic', 'super spectacular', 'double size',
      'anniversary issue', 'milestone issue',
    ] },
  },
  {
    id: 'pc-number-1-issues', name: 'PC: #1 Issues', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 90, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'number 1 comic', 'issue 1 marvel', 'issue 1 dc',
      'premiere issue', 'launch issue', 'volume 1 number 1',
      'new series #1', 'relaunch #1', 'renumber #1',
    ] },
  },
  {
    id: 'pc-death-issues', name: 'PC: Death/Major Event Issues', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 85, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'death of superman', 'death of batman', 'death of spider-man',
      'death of wolverine', 'death of captain america',
      'death of robin', 'death of flash', 'death in family',
      'final issue', 'last issue',
    ] },
  },
  {
    id: 'pc-wedding-issues', name: 'PC: Wedding/Romance Issues', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 65, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'wedding issue comic', 'marriage comic', 'spider-man wedding',
      'batman catwoman wedding', 'superman lois wedding',
      'x-men wedding', 'fantastic four wedding',
    ] },
  },
  {
    id: 'pc-origin-retold', name: 'PC: Origin Stories', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 70, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'origin issue', 'secret origin', 'year one',
      'season one marvel', 'origin story retold', 'born again',
      'batman origin', 'spider-man origin', 'superman origin',
    ] },
  },
  {
    id: 'pc-cgc-signature', name: 'PC: CGC Signature Series', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 90, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'cgc signature series', 'signed comic cgc', 'cgc ss',
      'cbcs verified signature', 'autographed comic graded',
      'signed by artist', 'signed by writer',
    ] },
  },
  {
    id: 'pc-error-variants', name: 'PC: Error/Misprint Variants', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 80, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'error variant', 'misprint comic', 'printing error',
      'color error comic', 'double cover comic', 'blank cover error',
      'upside down cover', 'wrong cover', 'recalled comic',
    ] },
  },
  {
    id: 'pc-store-exclusives', name: 'PC: Store Exclusives', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 85, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'store exclusive comic', 'midtown exclusive', 'unknown comics exclusive',
      'mycomicshop exclusive', 'frankie comics exclusive',
      'comic mint exclusive', 'krs exclusive', 'tyler kirkham exclusive',
    ] },
  },
  {
    id: 'pc-dell-four-color', name: 'PC: Dell Four Color', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 60, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'four color comics', 'dell four color', 'four color disney',
      'four color tarzan', 'four color lone ranger',
      'dell giant', 'march of comics',
    ] },
  },
  {
    id: 'pc-atlas-romance', name: 'PC: Atlas/Marvel Romance', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 50, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'love romances', 'my romance', 'romance tales',
      'teen-age romance', 'girls love stories', 'heart throbs',
      'young romance', 'young love', 'falling in love',
    ] },
  },
  {
    id: 'pc-ec-complete', name: 'PC: EC Comics Complete', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 70, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'tales from crypt', 'vault of horror', 'haunt of fear',
      'weird science', 'weird fantasy', 'shock suspenstories',
      'crime suspenstories', 'frontline combat', 'two fisted tales',
      'impact ec', 'valor ec', 'piracy ec', 'aces high ec',
      'extra ec', 'mad magazine', 'panic ec',
    ] },
  },
  {
    id: 'pc-warren-magazines', name: 'PC: Warren Magazines', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 60, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'creepy magazine', 'eerie magazine', 'vampirella magazine',
      'blazing combat', 'warren magazine', 'comix international',
      '1984 magazine warren', 'creepy yearbook',
    ] },
  },
  {
    id: 'pc-marvel-epic', name: 'PC: Marvel Epic/MAX/Knights', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 65, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'epic comics', 'marvel max', 'marvel knights',
      'marvel icon', 'marvel noir', 'marvel zombie',
      'marvel apes', 'marvel mangaverse', 'what if',
    ] },
  },
  {
    id: 'pc-dc-elseworlds', name: 'PC: DC Elseworlds/Imprints', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 65, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'elseworlds', 'dc black label', 'dc focus',
      'wildstorm', 'america best comics', 'helix dc',
      'milestone comics', 'tangent comics', 'dc impact',
    ] },
  },
  {
    id: 'pc-milestone-comics', name: 'PC: Milestone Comics', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 65, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'static shock', 'hardware', 'icon', 'blood syndicate',
      'xombi', 'kobalt', 'milestone', 'shadow cabinet',
      'static 1993', 'icon rocket',
    ] },
  },
  {
    id: 'pc-wildstorm', name: 'PC: WildStorm', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 60, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'wildcats', 'gen 13', 'stormwatch', 'authority',
      'planetary', 'sleeper', 'desolation jones',
      'divine right', 'wetworks', 'dv8',
    ] },
  },
  {
    id: 'pc-absolute-editions', name: 'PC: Absolute/Omnibus', adapter: 'pricecharting',
    baseUrl: 'https://www.pricecharting.com', priority: 60, rateLimit: 3000, enabled: true,
    category: 'pricing', config: { searchTerms: [
      'absolute edition', 'omnibus marvel', 'omnibus dc',
      'masterworks', 'archives dc', 'essential marvel',
      'showcase presents', 'marvel epic collection',
    ] },
  },

  // --- WIKIMEDIA COMMONS: EXPANDED (181-195) ---
  {
    id: 'wc-manga-covers', name: 'WC: Manga Covers', adapter: 'wiki-commons',
    baseUrl: 'https://commons.wikimedia.org', priority: 40, rateLimit: 3000, enabled: true,
    category: 'wiki', config: { searchQuery: 'manga cover japanese comic' },
  },
  {
    id: 'wc-indie-covers', name: 'WC: Independent Covers', adapter: 'wiki-commons',
    baseUrl: 'https://commons.wikimedia.org', priority: 40, rateLimit: 3000, enabled: true,
    category: 'wiki', config: { searchQuery: 'independent comic book cover image dark horse' },
  },
  {
    id: 'wc-silver-age', name: 'WC: Silver Age Covers', adapter: 'wiki-commons',
    baseUrl: 'https://commons.wikimedia.org', priority: 45, rateLimit: 3000, enabled: true,
    category: 'wiki', config: { category: 'Silver_Age_of_Comic_Books' },
  },
  {
    id: 'wc-bronze-age', name: 'WC: Bronze Age Covers', adapter: 'wiki-commons',
    baseUrl: 'https://commons.wikimedia.org', priority: 45, rateLimit: 3000, enabled: true,
    category: 'wiki', config: { category: 'Bronze_Age_of_Comic_Books' },
  },
  {
    id: 'wc-marvel-characters', name: 'WC: Marvel Characters', adapter: 'wiki-commons',
    baseUrl: 'https://commons.wikimedia.org', priority: 45, rateLimit: 3000, enabled: true,
    category: 'wiki', config: { searchQuery: 'marvel comics character spider-man wolverine' },
  },
  {
    id: 'wc-dc-characters', name: 'WC: DC Characters', adapter: 'wiki-commons',
    baseUrl: 'https://commons.wikimedia.org', priority: 45, rateLimit: 3000, enabled: true,
    category: 'wiki', config: { searchQuery: 'dc comics character wonder woman flash' },
  },
  {
    id: 'wc-horror-covers', name: 'WC: Horror Comic Covers', adapter: 'wiki-commons',
    baseUrl: 'https://commons.wikimedia.org', priority: 40, rateLimit: 3000, enabled: true,
    category: 'wiki', config: { searchQuery: 'horror comic cover crypt terror' },
  },
  {
    id: 'wc-war-covers', name: 'WC: War Comic Covers', adapter: 'wiki-commons',
    baseUrl: 'https://commons.wikimedia.org', priority: 40, rateLimit: 3000, enabled: true,
    category: 'wiki', config: { searchQuery: 'war comic cover military army navy' },
  },
  {
    id: 'wc-romance-covers', name: 'WC: Romance Comic Covers', adapter: 'wiki-commons',
    baseUrl: 'https://commons.wikimedia.org', priority: 35, rateLimit: 3000, enabled: true,
    category: 'wiki', config: { searchQuery: 'romance comic cover love stories heart' },
  },
  {
    id: 'wc-western-covers', name: 'WC: Western Comic Covers', adapter: 'wiki-commons',
    baseUrl: 'https://commons.wikimedia.org', priority: 35, rateLimit: 3000, enabled: true,
    category: 'wiki', config: { searchQuery: 'western cowboy comic cover ranger' },
  },
  {
    id: 'wc-crime-covers', name: 'WC: Crime Comic Covers', adapter: 'wiki-commons',
    baseUrl: 'https://commons.wikimedia.org', priority: 40, rateLimit: 3000, enabled: true,
    category: 'wiki', config: { searchQuery: 'crime comic cover detective noir gangster' },
  },
  {
    id: 'wc-scifi-covers', name: 'WC: Sci-Fi Comic Covers', adapter: 'wiki-commons',
    baseUrl: 'https://commons.wikimedia.org', priority: 40, rateLimit: 3000, enabled: true,
    category: 'wiki', config: { searchQuery: 'science fiction comic cover space alien robot' },
  },
  {
    id: 'wc-underground-covers', name: 'WC: Underground Comix', adapter: 'wiki-commons',
    baseUrl: 'https://commons.wikimedia.org', priority: 35, rateLimit: 3000, enabled: true,
    category: 'wiki', config: { category: 'Underground_comix' },
  },
  {
    id: 'wc-fawcett-covers', name: 'WC: Fawcett Covers', adapter: 'wiki-commons',
    baseUrl: 'https://commons.wikimedia.org', priority: 40, rateLimit: 3000, enabled: true,
    category: 'wiki', config: { category: 'Fawcett_Comics' },
  },
  {
    id: 'wc-archie-covers', name: 'WC: Archie Covers', adapter: 'wiki-commons',
    baseUrl: 'https://commons.wikimedia.org', priority: 40, rateLimit: 3000, enabled: true,
    category: 'wiki', config: { category: 'Archie_Comics' },
  },

  // --- LOC & DPLA EXPANDED (196-205) ---
  {
    id: 'loc-golden-age-heroes', name: 'LOC: Golden Age Heroes', adapter: 'loc-api',
    baseUrl: 'https://www.loc.gov', priority: 40, rateLimit: 5000, enabled: true,
    category: 'library', config: { searchQuery: 'golden age superhero comic 1940' },
  },
  {
    id: 'loc-war-comics', name: 'LOC: War Comics', adapter: 'loc-api',
    baseUrl: 'https://www.loc.gov', priority: 35, rateLimit: 5000, enabled: true,
    category: 'library', config: { searchQuery: 'war comic book military 1940s 1950s' },
  },
  {
    id: 'loc-horror-crime', name: 'LOC: Horror/Crime Comics', adapter: 'loc-api',
    baseUrl: 'https://www.loc.gov', priority: 35, rateLimit: 5000, enabled: true,
    category: 'library', config: { searchQuery: 'horror crime comic book 1950s tales' },
  },
  {
    id: 'loc-romance', name: 'LOC: Romance Comics', adapter: 'loc-api',
    baseUrl: 'https://www.loc.gov', priority: 30, rateLimit: 5000, enabled: true,
    category: 'library', config: { searchQuery: 'romance comic book love stories 1950s' },
  },
  {
    id: 'loc-silver-age', name: 'LOC: Silver Age Comics', adapter: 'loc-api',
    baseUrl: 'https://www.loc.gov', priority: 40, rateLimit: 5000, enabled: true,
    category: 'library', config: { searchQuery: 'silver age comic book 1960s superhero' },
  },
  {
    id: 'dpla-silver-age', name: 'DPLA: Silver Age Comics', adapter: 'dpla-api',
    baseUrl: 'https://dp.la', priority: 30, rateLimit: 5000, enabled: true,
    category: 'library', config: { searchQuery: 'silver age comic book 1960s' },
  },
  {
    id: 'dpla-marvel', name: 'DPLA: Marvel Comics', adapter: 'dpla-api',
    baseUrl: 'https://dp.la', priority: 30, rateLimit: 5000, enabled: true,
    category: 'library', config: { searchQuery: 'marvel comics superhero' },
  },
  {
    id: 'dpla-dc', name: 'DPLA: DC Comics', adapter: 'dpla-api',
    baseUrl: 'https://dp.la', priority: 30, rateLimit: 5000, enabled: true,
    category: 'library', config: { searchQuery: 'dc comics batman superman' },
  },
  {
    id: 'dpla-horror', name: 'DPLA: Horror Comics', adapter: 'dpla-api',
    baseUrl: 'https://dp.la', priority: 25, rateLimit: 5000, enabled: true,
    category: 'library', config: { searchQuery: 'horror comic tales crypt vault' },
  },
  {
    id: 'dpla-western', name: 'DPLA: Western Comics', adapter: 'dpla-api',
    baseUrl: 'https://dp.la', priority: 25, rateLimit: 5000, enabled: true,
    category: 'library', config: { searchQuery: 'western cowboy comic book' },
  },

  // --- COMIC BOOK PLUS EXPANDED (206-213) ---
  {
    id: 'cbp-adventure', name: 'CBP: Adventure', adapter: 'comic-book-plus',
    baseUrl: 'https://comicbookplus.com', priority: 45, rateLimit: 4000, enabled: true,
    category: 'public-domain', config: { category: 'Adventure', publisher: 'Public Domain' },
  },
  {
    id: 'cbp-funny', name: 'CBP: Funny/Humor', adapter: 'comic-book-plus',
    baseUrl: 'https://comicbookplus.com', priority: 40, rateLimit: 4000, enabled: true,
    category: 'public-domain', config: { category: 'Funny', publisher: 'Public Domain' },
  },
  {
    id: 'cbp-romance', name: 'CBP: Romance', adapter: 'comic-book-plus',
    baseUrl: 'https://comicbookplus.com', priority: 40, rateLimit: 4000, enabled: true,
    category: 'public-domain', config: { category: 'Romance', publisher: 'Public Domain' },
  },
  {
    id: 'cbp-jungle', name: 'CBP: Jungle', adapter: 'comic-book-plus',
    baseUrl: 'https://comicbookplus.com', priority: 40, rateLimit: 4000, enabled: true,
    category: 'public-domain', config: { category: 'Jungle', publisher: 'Public Domain' },
  },
  {
    id: 'cbp-sports', name: 'CBP: Sports', adapter: 'comic-book-plus',
    baseUrl: 'https://comicbookplus.com', priority: 35, rateLimit: 4000, enabled: true,
    category: 'public-domain', config: { category: 'Sports', publisher: 'Public Domain' },
  },
  {
    id: 'cbp-teen', name: 'CBP: Teen/Humor', adapter: 'comic-book-plus',
    baseUrl: 'https://comicbookplus.com', priority: 40, rateLimit: 4000, enabled: true,
    category: 'public-domain', config: { category: 'Teen', publisher: 'Public Domain' },
  },
  {
    id: 'cbp-mystery', name: 'CBP: Mystery', adapter: 'comic-book-plus',
    baseUrl: 'https://comicbookplus.com', priority: 45, rateLimit: 4000, enabled: true,
    category: 'public-domain', config: { category: 'Mystery', publisher: 'Public Domain' },
  },
  {
    id: 'cbp-detective', name: 'CBP: Detective', adapter: 'comic-book-plus',
    baseUrl: 'https://comicbookplus.com', priority: 45, rateLimit: 4000, enabled: true,
    category: 'public-domain', config: { category: 'Detective', publisher: 'Public Domain' },
  },

  // ============================================================
  // WAVE 3 — NEW ADAPTER SOURCES (GoCollect, LOCG, GCD, CBR, MCS, CPG, AniList, Jikan, CoverBrowser, Heritage, Quality Comix)
  // ============================================================

  // === GOCOLLECT — Graded comic covers + FMV pricing ===
  { id: 'gc-marvel-keys', name: 'GoCollect: Marvel Key Issues', adapter: 'gocollect', baseUrl: 'https://gocollect.com', priority: 90, rateLimit: 3000, enabled: true, category: 'pricing', config: { searchTerms: ['Amazing Spider-Man', 'Incredible Hulk', 'X-Men', 'Avengers', 'Fantastic Four', 'Iron Man', 'Captain America', 'Thor', 'Daredevil', 'Wolverine'], publisher: 'Marvel' } },
  { id: 'gc-dc-keys', name: 'GoCollect: DC Key Issues', adapter: 'gocollect', baseUrl: 'https://gocollect.com', priority: 90, rateLimit: 3000, enabled: true, category: 'pricing', config: { searchTerms: ['Batman', 'Superman', 'Wonder Woman', 'Flash', 'Green Lantern', 'Justice League', 'Action Comics', 'Detective Comics', 'Aquaman', 'Teen Titans'], publisher: 'DC Comics' } },
  { id: 'gc-image-keys', name: 'GoCollect: Image Key Issues', adapter: 'gocollect', baseUrl: 'https://gocollect.com', priority: 85, rateLimit: 3000, enabled: true, category: 'pricing', config: { searchTerms: ['Spawn', 'Walking Dead', 'Invincible', 'Saga', 'Savage Dragon', 'Witchblade', 'Darkness', 'Deadly Class', 'East of West', 'Radiant Black'] } },
  { id: 'gc-golden-age', name: 'GoCollect: Golden Age', adapter: 'gocollect', baseUrl: 'https://gocollect.com', priority: 85, rateLimit: 3000, enabled: true, category: 'pricing', config: { searchTerms: ['Action Comics 1938', 'Detective Comics 1939', 'Captain America 1941', 'All Star Comics', 'Marvel Comics 1939', 'Whiz Comics', 'More Fun Comics', 'All-American Comics'] } },
  { id: 'gc-silver-age', name: 'GoCollect: Silver Age', adapter: 'gocollect', baseUrl: 'https://gocollect.com', priority: 85, rateLimit: 3000, enabled: true, category: 'pricing', config: { searchTerms: ['Amazing Fantasy 15', 'Showcase 1956', 'Brave and the Bold', 'Tales of Suspense', 'Tales to Astonish', 'Journey Into Mystery', 'Strange Tales'] } },
  { id: 'gc-modern-keys', name: 'GoCollect: Modern Keys', adapter: 'gocollect', baseUrl: 'https://gocollect.com', priority: 80, rateLimit: 3000, enabled: true, category: 'pricing', config: { searchTerms: ['New Mutants 98', 'Venom Lethal Protector', 'Harley Quinn', 'Miles Morales', 'Carnage', 'Moon Knight', 'She-Hulk', 'Ms Marvel Kamala'] } },
  { id: 'gc-indie-keys', name: 'GoCollect: Indie Keys', adapter: 'gocollect', baseUrl: 'https://gocollect.com', priority: 75, rateLimit: 3000, enabled: true, category: 'pricing', config: { searchTerms: ['Bone', 'Usagi Yojimbo', 'Cerebus', 'Teenage Mutant Ninja Turtles', 'Hellboy', 'Sin City', 'Strangers in Paradise', 'Love and Rockets'] } },
  { id: 'gc-variants', name: 'GoCollect: Variant Covers', adapter: 'gocollect', baseUrl: 'https://gocollect.com', priority: 80, rateLimit: 3000, enabled: true, category: 'pricing', config: { searchTerms: ['variant cover', 'virgin variant', 'ratio variant 1:25', 'foil cover', 'sketch variant', 'incentive cover', 'convention exclusive', 'SDCC exclusive'] } },
  { id: 'gc-cgc-high', name: 'GoCollect: CGC 9.8+ Comics', adapter: 'gocollect', baseUrl: 'https://gocollect.com', priority: 85, rateLimit: 3000, enabled: true, category: 'pricing', config: { searchTerms: ['CGC 9.8', 'CGC 9.9', 'CGC 10.0', 'CBCS 9.8', 'highest graded', 'gem mint'] } },
  { id: 'gc-horror', name: 'GoCollect: Horror Comics', adapter: 'gocollect', baseUrl: 'https://gocollect.com', priority: 70, rateLimit: 3000, enabled: true, category: 'pricing', config: { searchTerms: ['Tales from the Crypt', 'Vault of Horror', 'Creepy', 'Eerie', 'Swamp Thing', 'Tomb of Dracula', 'Werewolf by Night', 'Ghost Rider'] } },

  // === LEAGUE OF COMIC GEEKS — 500K+ comics ===
  { id: 'locg-marvel', name: 'LOCG: Marvel Comics', adapter: 'league-of-comic-geeks', baseUrl: 'https://leagueofcomicgeeks.com', priority: 75, rateLimit: 2500, enabled: true, category: 'database', config: { publishers: ['Marvel'], searchTerms: ['Spider-Man', 'X-Men', 'Avengers', 'Iron Man', 'Thor', 'Hulk', 'Deadpool', 'Venom'] } },
  { id: 'locg-dc', name: 'LOCG: DC Comics', adapter: 'league-of-comic-geeks', baseUrl: 'https://leagueofcomicgeeks.com', priority: 75, rateLimit: 2500, enabled: true, category: 'database', config: { publishers: ['DC Comics'], searchTerms: ['Batman', 'Superman', 'Wonder Woman', 'Flash', 'Green Lantern', 'Aquaman', 'Nightwing'] } },
  { id: 'locg-image', name: 'LOCG: Image Comics', adapter: 'league-of-comic-geeks', baseUrl: 'https://leagueofcomicgeeks.com', priority: 70, rateLimit: 2500, enabled: true, category: 'database', config: { publishers: ['Image Comics'], searchTerms: ['Spawn', 'Invincible', 'Saga', 'Walking Dead', 'Radiant Black'] } },
  { id: 'locg-dark-horse', name: 'LOCG: Dark Horse', adapter: 'league-of-comic-geeks', baseUrl: 'https://leagueofcomicgeeks.com', priority: 65, rateLimit: 2500, enabled: true, category: 'database', config: { publishers: ['Dark Horse'], searchTerms: ['Hellboy', 'BPRD', 'Umbrella Academy', 'Black Hammer'] } },
  { id: 'locg-idw', name: 'LOCG: IDW Publishing', adapter: 'league-of-comic-geeks', baseUrl: 'https://leagueofcomicgeeks.com', priority: 65, rateLimit: 2500, enabled: true, category: 'database', config: { publishers: ['IDW'], searchTerms: ['Transformers', 'TMNT', 'Sonic', 'Star Trek', 'Godzilla'] } },
  { id: 'locg-boom', name: 'LOCG: BOOM! Studios', adapter: 'league-of-comic-geeks', baseUrl: 'https://leagueofcomicgeeks.com', priority: 60, rateLimit: 2500, enabled: true, category: 'database', config: { publishers: ['BOOM! Studios'], searchTerms: ['Power Rangers', 'Lumberjanes', 'Something is Killing', 'House of Slaughter'] } },
  { id: 'locg-dynamite', name: 'LOCG: Dynamite', adapter: 'league-of-comic-geeks', baseUrl: 'https://leagueofcomicgeeks.com', priority: 55, rateLimit: 2500, enabled: true, category: 'database', config: { publishers: ['Dynamite'], searchTerms: ['Red Sonja', 'Vampirella', 'The Boys', 'Army of Darkness'] } },
  { id: 'locg-valiant', name: 'LOCG: Valiant', adapter: 'league-of-comic-geeks', baseUrl: 'https://leagueofcomicgeeks.com', priority: 55, rateLimit: 2500, enabled: true, category: 'database', config: { publishers: ['Valiant'], searchTerms: ['X-O Manowar', 'Harbinger', 'Bloodshot', 'Rai'] } },
  { id: 'locg-aftershock', name: 'LOCG: AfterShock', adapter: 'league-of-comic-geeks', baseUrl: 'https://leagueofcomicgeeks.com', priority: 50, rateLimit: 2500, enabled: true, category: 'database', config: { publishers: ['AfterShock'], searchTerms: ['Animosity', 'Babyteeth', 'Bunny Mask'] } },
  { id: 'locg-scout', name: 'LOCG: Scout Comics', adapter: 'league-of-comic-geeks', baseUrl: 'https://leagueofcomicgeeks.com', priority: 50, rateLimit: 2500, enabled: true, category: 'database', config: { publishers: ['Scout Comics'], searchTerms: ['Solar Flare', 'Stabbity Bunny'] } },
  { id: 'locg-oni', name: 'LOCG: Oni Press', adapter: 'league-of-comic-geeks', baseUrl: 'https://leagueofcomicgeeks.com', priority: 55, rateLimit: 2500, enabled: true, category: 'database', config: { publishers: ['Oni Press'], searchTerms: ['Scott Pilgrim', 'Rick and Morty', 'Invader Zim'] } },
  { id: 'locg-archie', name: 'LOCG: Archie Comics', adapter: 'league-of-comic-geeks', baseUrl: 'https://leagueofcomicgeeks.com', priority: 55, rateLimit: 2500, enabled: true, category: 'database', config: { publishers: ['Archie'], searchTerms: ['Archie', 'Jughead', 'Sabrina', 'Riverdale'] } },
  { id: 'locg-recent-2024', name: 'LOCG: 2024 Releases', adapter: 'league-of-comic-geeks', baseUrl: 'https://leagueofcomicgeeks.com', priority: 70, rateLimit: 2500, enabled: true, category: 'database', config: { dateRanges: ['2024-01-03', '2024-03-06', '2024-06-05', '2024-09-04', '2024-12-04'] } },
  { id: 'locg-recent-2025', name: 'LOCG: 2025 Releases', adapter: 'league-of-comic-geeks', baseUrl: 'https://leagueofcomicgeeks.com', priority: 75, rateLimit: 2500, enabled: true, category: 'database', config: { dateRanges: ['2025-01-01', '2025-02-05', '2025-04-02', '2025-06-04', '2025-08-06', '2025-10-01', '2025-12-03'] } },

  // === GRAND COMICS DATABASE — 1.3M+ covers, CC-licensed ===
  { id: 'gcd-marvel-golden', name: 'GCD: Marvel/Timely Golden Age', adapter: 'grand-comics-db', baseUrl: 'https://www.comics.org', priority: 70, rateLimit: 2000, enabled: true, category: 'database', config: { searchTerms: ['Marvel Comics', 'Timely Comics', 'Captain America Comics', 'Human Torch', 'Sub-Mariner'], publisher: 'Marvel' } },
  { id: 'gcd-dc-golden', name: 'GCD: DC Golden Age', adapter: 'grand-comics-db', baseUrl: 'https://www.comics.org', priority: 70, rateLimit: 2000, enabled: true, category: 'database', config: { searchTerms: ['Action Comics', 'Detective Comics', 'All Star Comics', 'More Fun Comics', 'Adventure Comics'], publisher: 'DC Comics' } },
  { id: 'gcd-ec-comics', name: 'GCD: EC Comics', adapter: 'grand-comics-db', baseUrl: 'https://www.comics.org', priority: 65, rateLimit: 2000, enabled: true, category: 'database', config: { searchTerms: ['Tales from the Crypt', 'Vault of Horror', 'Haunt of Fear', 'Weird Science', 'Weird Fantasy', 'MAD'], publisher: 'EC Comics' } },
  { id: 'gcd-charlton', name: 'GCD: Charlton Comics', adapter: 'grand-comics-db', baseUrl: 'https://www.comics.org', priority: 55, rateLimit: 2000, enabled: true, category: 'database', config: { searchTerms: ['Charlton Comics', 'Blue Beetle', 'Captain Atom', 'Question'], publisher: 'Charlton' } },
  { id: 'gcd-dell', name: 'GCD: Dell Comics', adapter: 'grand-comics-db', baseUrl: 'https://www.comics.org', priority: 55, rateLimit: 2000, enabled: true, category: 'database', config: { searchTerms: ['Dell Comics', 'Four Color', 'Walt Disney', 'Looney Tunes'], publisher: 'Dell' } },
  { id: 'gcd-gold-key', name: 'GCD: Gold Key Comics', adapter: 'grand-comics-db', baseUrl: 'https://www.comics.org', priority: 55, rateLimit: 2000, enabled: true, category: 'database', config: { searchTerms: ['Gold Key', 'Star Trek', 'Twilight Zone', 'Magnus Robot Fighter', 'Solar'], publisher: 'Gold Key' } },
  { id: 'gcd-harvey', name: 'GCD: Harvey Comics', adapter: 'grand-comics-db', baseUrl: 'https://www.comics.org', priority: 50, rateLimit: 2000, enabled: true, category: 'database', config: { searchTerms: ['Harvey Comics', 'Casper', 'Richie Rich', 'Hot Stuff', 'Wendy'], publisher: 'Harvey' } },
  { id: 'gcd-fawcett', name: 'GCD: Fawcett Comics', adapter: 'grand-comics-db', baseUrl: 'https://www.comics.org', priority: 55, rateLimit: 2000, enabled: true, category: 'database', config: { searchTerms: ['Fawcett', 'Whiz Comics', 'Captain Marvel Adventures', 'Marvel Family'], publisher: 'Fawcett' } },
  { id: 'gcd-quality', name: 'GCD: Quality Comics', adapter: 'grand-comics-db', baseUrl: 'https://www.comics.org', priority: 50, rateLimit: 2000, enabled: true, category: 'database', config: { searchTerms: ['Quality Comics', 'Plastic Man', 'Blackhawk', 'Spirit Section'], publisher: 'Quality' } },
  { id: 'gcd-fiction-house', name: 'GCD: Fiction House', adapter: 'grand-comics-db', baseUrl: 'https://www.comics.org', priority: 50, rateLimit: 2000, enabled: true, category: 'database', config: { searchTerms: ['Fiction House', 'Planet Comics', 'Jungle Comics', 'Wings Comics'], publisher: 'Fiction House' } },
  { id: 'gcd-french-bd', name: 'GCD: French Bande Dessinée', adapter: 'grand-comics-db', baseUrl: 'https://www.comics.org', priority: 60, rateLimit: 2000, enabled: true, category: 'database', config: { searchTerms: ['Tintin', 'Asterix', 'Lucky Luke', 'Spirou', 'Blake et Mortimer', 'Blueberry', 'Valérian', 'Largo Winch'], publisher: 'French BD' } },
  { id: 'gcd-italian-fumetti', name: 'GCD: Italian Fumetti', adapter: 'grand-comics-db', baseUrl: 'https://www.comics.org', priority: 55, rateLimit: 2000, enabled: true, category: 'database', config: { searchTerms: ['Dylan Dog', 'Tex Willer', 'Diabolik', 'Martin Mystère', 'Nathan Never', 'Julia', 'Zagor'], publisher: 'Italian Comics' } },
  { id: 'gcd-mexican', name: 'GCD: Mexican Comics', adapter: 'grand-comics-db', baseUrl: 'https://www.comics.org', priority: 50, rateLimit: 2000, enabled: true, category: 'database', config: { searchTerms: ['Kalimán', 'Memín Pinguín', 'El Santo', 'Condorito', 'Chanoc', 'Lágrimas y Risas'], publisher: 'Mexican Comics' } },
  { id: 'gcd-brazilian', name: 'GCD: Brazilian Comics', adapter: 'grand-comics-db', baseUrl: 'https://www.comics.org', priority: 50, rateLimit: 2000, enabled: true, category: 'database', config: { searchTerms: ['Turma da Mônica', 'Mauricio de Sousa', 'Zé Carioca', 'Pato Donald Brazil', 'Panini Brazil'], publisher: 'Brazilian Comics' } },
  { id: 'gcd-british', name: 'GCD: British Comics', adapter: 'grand-comics-db', baseUrl: 'https://www.comics.org', priority: 55, rateLimit: 2000, enabled: true, category: 'database', config: { searchTerms: ['2000 AD', 'Judge Dredd', 'Beano', 'Dandy', 'Eagle', 'Warrior', 'V for Vendetta'], publisher: 'British Comics' } },
  { id: 'gcd-argentinian', name: 'GCD: Argentinian Comics', adapter: 'grand-comics-db', baseUrl: 'https://www.comics.org', priority: 45, rateLimit: 2000, enabled: true, category: 'database', config: { searchTerms: ['Mafalda', 'El Eternauta', 'Nippur de Lagash', 'Patoruzú', 'Isidoro'], publisher: 'Argentine Comics' } },
  { id: 'gcd-spanish', name: 'GCD: Spanish Comics', adapter: 'grand-comics-db', baseUrl: 'https://www.comics.org', priority: 45, rateLimit: 2000, enabled: true, category: 'database', config: { searchTerms: ['Mortadelo y Filemón', 'Capitán Trueno', 'TBO', 'Bruguera'], publisher: 'Spanish Comics' } },
  { id: 'gcd-manga-jp', name: 'GCD: Japanese Manga', adapter: 'grand-comics-db', baseUrl: 'https://www.comics.org', priority: 60, rateLimit: 2000, enabled: true, category: 'database', config: { searchTerms: ['Dragon Ball', 'One Piece', 'Naruto', 'Bleach', 'Attack on Titan', 'My Hero Academia', 'Demon Slayer'], publisher: 'Manga' } },
  { id: 'gcd-underground', name: 'GCD: Underground Comix', adapter: 'grand-comics-db', baseUrl: 'https://www.comics.org', priority: 55, rateLimit: 2000, enabled: true, category: 'database', config: { searchTerms: ['Zap Comix', 'Fabulous Furry Freak Brothers', 'Fritz the Cat', 'Mr Natural', 'Weirdo'], publisher: 'Underground' } },
  { id: 'gcd-fantagraphics', name: 'GCD: Fantagraphics', adapter: 'grand-comics-db', baseUrl: 'https://www.comics.org', priority: 55, rateLimit: 2000, enabled: true, category: 'database', config: { searchTerms: ['Love and Rockets', 'Hate', 'Eightball', 'Acme Novelty', 'Peanuts Complete'], publisher: 'Fantagraphics' } },

  // === COMIC BOOK REALM — Covers + pricing ===
  { id: 'cbr-marvel', name: 'CBR: Marvel Comics', adapter: 'comic-book-realm', baseUrl: 'https://comicbookrealm.com', priority: 65, rateLimit: 3000, enabled: true, category: 'pricing', config: { searchTerms: ['Amazing Spider-Man', 'Uncanny X-Men', 'Avengers', 'Iron Man', 'Captain America', 'Thor', 'Fantastic Four', 'Hulk'] } },
  { id: 'cbr-dc', name: 'CBR: DC Comics', adapter: 'comic-book-realm', baseUrl: 'https://comicbookrealm.com', priority: 65, rateLimit: 3000, enabled: true, category: 'pricing', config: { searchTerms: ['Batman', 'Superman', 'Wonder Woman', 'Flash', 'Green Lantern', 'Justice League', 'Action Comics', 'Detective Comics'] } },
  { id: 'cbr-image', name: 'CBR: Image Comics', adapter: 'comic-book-realm', baseUrl: 'https://comicbookrealm.com', priority: 60, rateLimit: 3000, enabled: true, category: 'pricing', config: { searchTerms: ['Spawn', 'Walking Dead', 'Invincible', 'Saga', 'Savage Dragon', 'Witchblade'] } },
  { id: 'cbr-indie', name: 'CBR: Indie Publishers', adapter: 'comic-book-realm', baseUrl: 'https://comicbookrealm.com', priority: 55, rateLimit: 3000, enabled: true, category: 'pricing', config: { searchTerms: ['Bone', 'Usagi Yojimbo', 'Cerebus', 'Strangers in Paradise', 'Elfquest', 'Groo'] } },
  { id: 'cbr-dark-horse', name: 'CBR: Dark Horse', adapter: 'comic-book-realm', baseUrl: 'https://comicbookrealm.com', priority: 60, rateLimit: 3000, enabled: true, category: 'pricing', config: { searchTerms: ['Hellboy', 'Sin City', 'Conan', 'Star Wars Dark Horse', 'Aliens', 'Predator'] } },
  { id: 'cbr-golden-silver', name: 'CBR: Golden/Silver Age', adapter: 'comic-book-realm', baseUrl: 'https://comicbookrealm.com', priority: 65, rateLimit: 3000, enabled: true, category: 'pricing', config: { searchTerms: ['Golden Age Action Comics', 'Silver Age Showcase', 'All Star Comics', 'Marvel Mystery', 'Sub-Mariner 1941'] } },

  // === MYCOMICSHOP — Dealer pricing + covers ===
  { id: 'mcs-marvel-key', name: 'MCS: Marvel Keys', adapter: 'mycomicshop', baseUrl: 'https://www.mycomicshop.com', priority: 70, rateLimit: 3500, enabled: true, category: 'pricing', config: { searchTerms: ['Amazing Spider-Man 1', 'X-Men 1 1963', 'Avengers 1 1963', 'Fantastic Four 1', 'Incredible Hulk 1 1962', 'Amazing Fantasy 15', 'Tales of Suspense 39'] } },
  { id: 'mcs-dc-key', name: 'MCS: DC Keys', adapter: 'mycomicshop', baseUrl: 'https://www.mycomicshop.com', priority: 70, rateLimit: 3500, enabled: true, category: 'pricing', config: { searchTerms: ['Action Comics 1 1938', 'Detective Comics 27', 'Batman 1 1940', 'Superman 1 1939', 'Flash 105', 'Showcase 4', 'Brave and Bold 28'] } },
  { id: 'mcs-modern', name: 'MCS: Modern Comics', adapter: 'mycomicshop', baseUrl: 'https://www.mycomicshop.com', priority: 60, rateLimit: 3500, enabled: true, category: 'pricing', config: { searchTerms: ['New Mutants 98', 'Spawn 1', 'Walking Dead 1', 'Invincible 1', 'Saga 1', 'Batman Adventures 12'] } },
  { id: 'mcs-variants', name: 'MCS: Variants & Exclusives', adapter: 'mycomicshop', baseUrl: 'https://www.mycomicshop.com', priority: 65, rateLimit: 3500, enabled: true, category: 'pricing', config: { searchTerms: ['variant cover', 'virgin variant', 'ratio variant', 'newsstand edition', 'convention exclusive', 'foil cover'] } },
  { id: 'mcs-horror', name: 'MCS: Horror Comics', adapter: 'mycomicshop', baseUrl: 'https://www.mycomicshop.com', priority: 55, rateLimit: 3500, enabled: true, category: 'pricing', config: { searchTerms: ['Tales from the Crypt', 'Eerie', 'Creepy', 'Swamp Thing', 'Tomb of Dracula', 'Werewolf by Night'] } },
  { id: 'mcs-war', name: 'MCS: War Comics', adapter: 'mycomicshop', baseUrl: 'https://www.mycomicshop.com', priority: 50, rateLimit: 3500, enabled: true, category: 'pricing', config: { searchTerms: ['Our Army at War', 'Sgt Fury', 'GI Combat', 'Star Spangled War', 'Sgt Rock'] } },

  // === COMICS PRICE GUIDE — Covers + graded pricing ===
  { id: 'cpg-marvel', name: 'CPG: Marvel', adapter: 'comics-price-guide', baseUrl: 'https://comicspriceguide.com', priority: 65, rateLimit: 3000, enabled: true, category: 'pricing', config: { publisherSlugs: ['marvel'], searchTerms: ['Amazing Spider-Man', 'X-Men', 'Avengers', 'Iron Man', 'Captain America'] } },
  { id: 'cpg-dc', name: 'CPG: DC Comics', adapter: 'comics-price-guide', baseUrl: 'https://comicspriceguide.com', priority: 65, rateLimit: 3000, enabled: true, category: 'pricing', config: { publisherSlugs: ['dc'], searchTerms: ['Batman', 'Superman', 'Wonder Woman', 'Flash', 'Green Lantern'] } },
  { id: 'cpg-image', name: 'CPG: Image', adapter: 'comics-price-guide', baseUrl: 'https://comicspriceguide.com', priority: 60, rateLimit: 3000, enabled: true, category: 'pricing', config: { publisherSlugs: ['image'], searchTerms: ['Spawn', 'Walking Dead', 'Invincible', 'Saga'] } },
  { id: 'cpg-dark-horse', name: 'CPG: Dark Horse', adapter: 'comics-price-guide', baseUrl: 'https://comicspriceguide.com', priority: 55, rateLimit: 3000, enabled: true, category: 'pricing', config: { publisherSlugs: ['darkhorse'], searchTerms: ['Hellboy', 'Sin City', 'Conan'] } },
  { id: 'cpg-idw', name: 'CPG: IDW', adapter: 'comics-price-guide', baseUrl: 'https://comicspriceguide.com', priority: 55, rateLimit: 3000, enabled: true, category: 'pricing', config: { publisherSlugs: ['idw'], searchTerms: ['Transformers', 'TMNT', 'Sonic'] } },
  { id: 'cpg-archie', name: 'CPG: Archie', adapter: 'comics-price-guide', baseUrl: 'https://comicspriceguide.com', priority: 50, rateLimit: 3000, enabled: true, category: 'pricing', config: { publisherSlugs: ['archie'], searchTerms: ['Archie', 'Jughead', 'Sabrina'] } },
  { id: 'cpg-dell-gold', name: 'CPG: Dell/Gold Key', adapter: 'comics-price-guide', baseUrl: 'https://comicspriceguide.com', priority: 50, rateLimit: 3000, enabled: true, category: 'pricing', config: { searchTerms: ['Dell Comics', 'Gold Key', 'Four Color', 'Magnus Robot Fighter'] } },
  { id: 'cpg-ec', name: 'CPG: EC Comics', adapter: 'comics-price-guide', baseUrl: 'https://comicspriceguide.com', priority: 55, rateLimit: 3000, enabled: true, category: 'pricing', config: { searchTerms: ['EC Comics', 'Tales from the Crypt', 'MAD Magazine', 'Weird Science'] } },

  // === ANILIST — Manga covers (global/international) ===
  { id: 'al-action-manga', name: 'AniList: Action Manga', adapter: 'anilist', baseUrl: 'https://graphql.anilist.co', priority: 65, rateLimit: 1000, enabled: true, category: 'database', config: { genres: ['Action'] } },
  { id: 'al-adventure-manga', name: 'AniList: Adventure Manga', adapter: 'anilist', baseUrl: 'https://graphql.anilist.co', priority: 60, rateLimit: 1000, enabled: true, category: 'database', config: { genres: ['Adventure'] } },
  { id: 'al-romance-manga', name: 'AniList: Romance Manga', adapter: 'anilist', baseUrl: 'https://graphql.anilist.co', priority: 55, rateLimit: 1000, enabled: true, category: 'database', config: { genres: ['Romance'] } },
  { id: 'al-horror-manga', name: 'AniList: Horror Manga', adapter: 'anilist', baseUrl: 'https://graphql.anilist.co', priority: 55, rateLimit: 1000, enabled: true, category: 'database', config: { genres: ['Horror'] } },
  { id: 'al-scifi-manga', name: 'AniList: Sci-Fi Manga', adapter: 'anilist', baseUrl: 'https://graphql.anilist.co', priority: 55, rateLimit: 1000, enabled: true, category: 'database', config: { genres: ['Sci-Fi'] } },
  { id: 'al-fantasy-manga', name: 'AniList: Fantasy Manga', adapter: 'anilist', baseUrl: 'https://graphql.anilist.co', priority: 55, rateLimit: 1000, enabled: true, category: 'database', config: { genres: ['Fantasy'] } },
  { id: 'al-drama-manga', name: 'AniList: Drama Manga', adapter: 'anilist', baseUrl: 'https://graphql.anilist.co', priority: 50, rateLimit: 1000, enabled: true, category: 'database', config: { genres: ['Drama'] } },
  { id: 'al-comedy-manga', name: 'AniList: Comedy Manga', adapter: 'anilist', baseUrl: 'https://graphql.anilist.co', priority: 50, rateLimit: 1000, enabled: true, category: 'database', config: { genres: ['Comedy'] } },
  { id: 'al-sports-manga', name: 'AniList: Sports Manga', adapter: 'anilist', baseUrl: 'https://graphql.anilist.co', priority: 45, rateLimit: 1000, enabled: true, category: 'database', config: { genres: ['Sports'] } },
  { id: 'al-mecha-manga', name: 'AniList: Mecha Manga', adapter: 'anilist', baseUrl: 'https://graphql.anilist.co', priority: 45, rateLimit: 1000, enabled: true, category: 'database', config: { genres: ['Mecha'] } },
  { id: 'al-shonen-hits', name: 'AniList: Shonen Hits', adapter: 'anilist', baseUrl: 'https://graphql.anilist.co', priority: 70, rateLimit: 1000, enabled: true, category: 'database', config: { searchTerms: ['One Piece', 'Naruto', 'Dragon Ball', 'Bleach', 'My Hero Academia', 'Demon Slayer', 'Jujutsu Kaisen', 'Hunter x Hunter', 'One Punch Man'] } },
  { id: 'al-seinen-hits', name: 'AniList: Seinen Hits', adapter: 'anilist', baseUrl: 'https://graphql.anilist.co', priority: 65, rateLimit: 1000, enabled: true, category: 'database', config: { searchTerms: ['Berserk', 'Vinland Saga', 'Tokyo Ghoul', 'Vagabond', 'Monster', 'Gantz', '20th Century Boys', 'Parasyte', 'Kingdom'] } },
  { id: 'al-classic-manga', name: 'AniList: Classic Manga', adapter: 'anilist', baseUrl: 'https://graphql.anilist.co', priority: 60, rateLimit: 1000, enabled: true, category: 'database', config: { searchTerms: ['Astro Boy', 'Akira', 'Ghost in the Shell', 'Nausicaa', 'Lone Wolf and Cub', 'Fist of the North Star', 'Devilman', 'Cyborg 009'] } },

  // === JIKAN (MyAnimeList) — Manga covers ===
  { id: 'jk-top-manga', name: 'Jikan: Top Manga', adapter: 'jikan', baseUrl: 'https://api.jikan.moe/v4', priority: 60, rateLimit: 1500, enabled: true, category: 'database', config: { orderBy: 'score' } },
  { id: 'jk-popular-manga', name: 'Jikan: Popular Manga', adapter: 'jikan', baseUrl: 'https://api.jikan.moe/v4', priority: 60, rateLimit: 1500, enabled: true, category: 'database', config: { orderBy: 'popularity' } },
  { id: 'jk-shounen', name: 'Jikan: Shounen Manga', adapter: 'jikan', baseUrl: 'https://api.jikan.moe/v4', priority: 55, rateLimit: 1500, enabled: true, category: 'database', config: { genres: '27', orderBy: 'popularity' } },
  { id: 'jk-seinen', name: 'Jikan: Seinen Manga', adapter: 'jikan', baseUrl: 'https://api.jikan.moe/v4', priority: 55, rateLimit: 1500, enabled: true, category: 'database', config: { genres: '42', orderBy: 'popularity' } },
  { id: 'jk-shoujo', name: 'Jikan: Shoujo Manga', adapter: 'jikan', baseUrl: 'https://api.jikan.moe/v4', priority: 50, rateLimit: 1500, enabled: true, category: 'database', config: { genres: '25', orderBy: 'popularity' } },
  { id: 'jk-josei', name: 'Jikan: Josei Manga', adapter: 'jikan', baseUrl: 'https://api.jikan.moe/v4', priority: 45, rateLimit: 1500, enabled: true, category: 'database', config: { genres: '43', orderBy: 'popularity' } },
  { id: 'jk-manhwa', name: 'Jikan: Korean Manhwa', adapter: 'jikan', baseUrl: 'https://api.jikan.moe/v4', priority: 50, rateLimit: 1500, enabled: true, category: 'database', config: { searchTerms: ['Solo Leveling', 'Tower of God', 'Noblesse', 'The Breaker', 'God of High School', 'Bastard', 'Sweet Home'] } },
  { id: 'jk-manhua', name: 'Jikan: Chinese Manhua', adapter: 'jikan', baseUrl: 'https://api.jikan.moe/v4', priority: 45, rateLimit: 1500, enabled: true, category: 'database', config: { searchTerms: ['Martial Peak', 'Tales of Demons and Gods', 'Battle Through the Heavens', 'Soul Land', 'The King\'s Avatar'] } },

  // === COVER BROWSER — Cover gallery ===
  { id: 'cb-batman', name: 'CoverBrowser: Batman', adapter: 'cover-browser', baseUrl: 'https://www.coverbrowser.com', priority: 55, rateLimit: 2500, enabled: true, category: 'archive', config: { seriesSlugs: ['batman', 'batman-the-dark-knight', 'batman-and-robin', 'batman-eternal'], publisher: 'DC Comics' } },
  { id: 'cb-superman', name: 'CoverBrowser: Superman', adapter: 'cover-browser', baseUrl: 'https://www.coverbrowser.com', priority: 55, rateLimit: 2500, enabled: true, category: 'archive', config: { seriesSlugs: ['superman', 'action-comics', 'superman-unchained', 'supergirl'], publisher: 'DC Comics' } },
  { id: 'cb-spider-man', name: 'CoverBrowser: Spider-Man', adapter: 'cover-browser', baseUrl: 'https://www.coverbrowser.com', priority: 55, rateLimit: 2500, enabled: true, category: 'archive', config: { seriesSlugs: ['amazing-spider-man', 'spectacular-spider-man', 'web-of-spider-man', 'spider-man'], publisher: 'Marvel' } },
  { id: 'cb-x-men', name: 'CoverBrowser: X-Men', adapter: 'cover-browser', baseUrl: 'https://www.coverbrowser.com', priority: 55, rateLimit: 2500, enabled: true, category: 'archive', config: { seriesSlugs: ['x-men', 'uncanny-x-men', 'new-x-men', 'astonishing-x-men'], publisher: 'Marvel' } },
  { id: 'cb-avengers', name: 'CoverBrowser: Avengers', adapter: 'cover-browser', baseUrl: 'https://www.coverbrowser.com', priority: 55, rateLimit: 2500, enabled: true, category: 'archive', config: { seriesSlugs: ['avengers', 'new-avengers', 'mighty-avengers', 'west-coast-avengers'], publisher: 'Marvel' } },
  { id: 'cb-wonder-woman', name: 'CoverBrowser: Wonder Woman', adapter: 'cover-browser', baseUrl: 'https://www.coverbrowser.com', priority: 50, rateLimit: 2500, enabled: true, category: 'archive', config: { seriesSlugs: ['wonder-woman', 'sensation-comics'], publisher: 'DC Comics' } },
  { id: 'cb-flash', name: 'CoverBrowser: Flash', adapter: 'cover-browser', baseUrl: 'https://www.coverbrowser.com', priority: 50, rateLimit: 2500, enabled: true, category: 'archive', config: { seriesSlugs: ['flash', 'flash-comics'], publisher: 'DC Comics' } },
  { id: 'cb-hulk', name: 'CoverBrowser: Hulk', adapter: 'cover-browser', baseUrl: 'https://www.coverbrowser.com', priority: 50, rateLimit: 2500, enabled: true, category: 'archive', config: { seriesSlugs: ['incredible-hulk', 'hulk'], publisher: 'Marvel' } },
  { id: 'cb-disney', name: 'CoverBrowser: Disney Comics', adapter: 'cover-browser', baseUrl: 'https://www.coverbrowser.com', priority: 45, rateLimit: 2500, enabled: true, category: 'archive', config: { seriesSlugs: ['uncle-scrooge', 'donald-duck', 'walt-disneys-comics', 'mickey-mouse'], publisher: 'Disney' } },
  { id: 'cb-archie', name: 'CoverBrowser: Archie', adapter: 'cover-browser', baseUrl: 'https://www.coverbrowser.com', priority: 45, rateLimit: 2500, enabled: true, category: 'archive', config: { seriesSlugs: ['archie', 'betty-and-veronica', 'jughead', 'pep-comics'], publisher: 'Archie' } },

  // === HERITAGE AUCTIONS — High-value comics + auction prices ===
  { id: 'ha-golden-age', name: 'Heritage: Golden Age Keys', adapter: 'heritage-auctions', baseUrl: 'https://comics.ha.com', priority: 80, rateLimit: 3500, enabled: true, category: 'pricing', config: { searchTerms: ['Action Comics 1', 'Detective Comics 27', 'Superman 1', 'Batman 1', 'Captain America Comics 1', 'Marvel Comics 1', 'All Star Comics 8', 'Whiz Comics 2'] } },
  { id: 'ha-silver-age', name: 'Heritage: Silver Age Keys', adapter: 'heritage-auctions', baseUrl: 'https://comics.ha.com', priority: 80, rateLimit: 3500, enabled: true, category: 'pricing', config: { searchTerms: ['Amazing Fantasy 15', 'Fantastic Four 1', 'Amazing Spider-Man 1', 'X-Men 1', 'Avengers 1', 'Showcase 4', 'Incredible Hulk 1', 'Brave and Bold 28'] } },
  { id: 'ha-bronze-keys', name: 'Heritage: Bronze Age Keys', adapter: 'heritage-auctions', baseUrl: 'https://comics.ha.com', priority: 75, rateLimit: 3500, enabled: true, category: 'pricing', config: { searchTerms: ['Giant Size X-Men 1', 'Incredible Hulk 181', 'Iron Fist 14', 'New Mutants 98', 'Cerebus 1', 'Swamp Thing 37'] } },
  { id: 'ha-modern-keys', name: 'Heritage: Modern Age Keys', adapter: 'heritage-auctions', baseUrl: 'https://comics.ha.com', priority: 70, rateLimit: 3500, enabled: true, category: 'pricing', config: { searchTerms: ['Spawn 1', 'Walking Dead 1', 'Batman Adventures 12', 'Ultimate Fallout 4', 'Edge of Spider-Verse 2', 'Miles Morales'] } },
  { id: 'ha-cgc-high-grade', name: 'Heritage: CGC 9.8+ Auctions', adapter: 'heritage-auctions', baseUrl: 'https://comics.ha.com', priority: 75, rateLimit: 3500, enabled: true, category: 'pricing', config: { searchTerms: ['CGC 9.8', 'CGC 9.9', 'CGC 10', 'highest graded'] } },
  { id: 'ha-pedigree', name: 'Heritage: Pedigree Collections', adapter: 'heritage-auctions', baseUrl: 'https://comics.ha.com', priority: 70, rateLimit: 3500, enabled: true, category: 'pricing', config: { searchTerms: ['Mile High pedigree', 'Church pedigree', 'Bethlehem pedigree', 'Larson pedigree', 'San Francisco pedigree'] } },

  // === QUALITY COMIX — Vintage comics + pricing ===
  { id: 'qc-golden-age', name: 'QualityComix: Golden Age', adapter: 'quality-comix', baseUrl: 'https://www.qualitycomix.com', priority: 60, rateLimit: 3000, enabled: true, category: 'pricing', config: { searchTerms: ['Action Comics', 'Detective Comics', 'Captain America', 'All Star Comics', 'Whiz Comics', 'Marvel Mystery'] } },
  { id: 'qc-silver-age', name: 'QualityComix: Silver Age', adapter: 'quality-comix', baseUrl: 'https://www.qualitycomix.com', priority: 60, rateLimit: 3000, enabled: true, category: 'pricing', config: { searchTerms: ['Amazing Spider-Man', 'Fantastic Four', 'X-Men', 'Avengers', 'Justice League', 'Flash', 'Green Lantern'] } },
  { id: 'qc-bronze-age', name: 'QualityComix: Bronze Age', adapter: 'quality-comix', baseUrl: 'https://www.qualitycomix.com', priority: 55, rateLimit: 3000, enabled: true, category: 'pricing', config: { searchTerms: ['Giant-Size X-Men', 'Incredible Hulk 181', 'Swamp Thing', 'Tomb of Dracula', 'Werewolf by Night'] } },
  { id: 'qc-ec-horror', name: 'QualityComix: EC Horror', adapter: 'quality-comix', baseUrl: 'https://www.qualitycomix.com', priority: 55, rateLimit: 3000, enabled: true, category: 'pricing', config: { searchTerms: ['Tales from the Crypt', 'Vault of Horror', 'Haunt of Fear', 'Weird Science', 'Weird Fantasy'] } },
];

export function getSourceCount(): number {
  return SOURCE_DEFINITIONS.length;
}

export function getEnabledSources(): SourceConfig[] {
  return SOURCE_DEFINITIONS.filter(s => s.enabled);
}

export function getSourcesByCategory(category: string): SourceConfig[] {
  return SOURCE_DEFINITIONS.filter(s => s.category === category);
}

export function getSourcesByAdapter(adapter: string): SourceConfig[] {
  return SOURCE_DEFINITIONS.filter(s => s.adapter === adapter);
}
