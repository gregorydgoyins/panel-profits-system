import OpenAI from "openai";

const openai = new OpenAI({
  baseURL: "https://openrouter.ai/api/v1",
  defaultHeaders: {
    "HTTP-Referer": "https://replit.com",
    "X-Title": "Panel Profits",
  },
});

export interface MarketMovingNews {
  id: string;
  headline: string;
  url: string;
  publishedAt: string;
  source: string;
  category: 'auction' | 'movie' | 'series' | 'creator' | 'market' | 'grading' | 'speculation' | 'anniversary' | 'breaking';
  impactLevel: 'critical' | 'high' | 'medium' | 'low';
  priceImpact: {
    direction: 'bullish' | 'bearish' | 'neutral';
    percentChange: number;
    affectedSymbols: string[];
    affectedCategories: string[];
    duration: 'immediate' | 'short-term' | 'long-term';
  };
}

interface VolatilitySignal {
  symbol: string;
  baseImpact: number;
  newsId: string;
  expiresAt: number;
}

const NEWS_SOURCES = [
  'CBR', 'Bleeding Cool', 'Newsarama', 'IGN', 'Variety', 
  'Heritage Auctions', 'CGC Comics', 'ComicBook.com', 'The Beat',
  'Hollywood Reporter', 'Screen Rant', 'Comics Beat', 'Deadline'
];

const CHARACTERS = [
  { name: 'Spider-Man', symbols: ['ASM', 'SPIDEY', 'AF15'], category: 'Marvel' },
  { name: 'Batman', symbols: ['DET', 'BAT', 'BATMAN'], category: 'DC' },
  { name: 'Superman', symbols: ['ACT', 'SUP', 'KRYPTON'], category: 'DC' },
  { name: 'X-Men', symbols: ['XMEN', 'GSXM', 'MUTANT'], category: 'Marvel' },
  { name: 'Wolverine', symbols: ['HULK181', 'LOGAN', 'WEAPON'], category: 'Marvel' },
  { name: 'Hulk', symbols: ['HULK', 'BANNER', 'JADE'], category: 'Marvel' },
  { name: 'Thor', symbols: ['THOR', 'JIM83', 'ASGARD'], category: 'Marvel' },
  { name: 'Iron Man', symbols: ['TOS39', 'STARK', 'IRONMAN'], category: 'Marvel' },
  { name: 'Captain America', symbols: ['CAP', 'AVENGERS', 'STEVE'], category: 'Marvel' },
  { name: 'Wonder Woman', symbols: ['WW', 'DIANA', 'AMAZON'], category: 'DC' },
  { name: 'Flash', symbols: ['FLASH', 'BARRY', 'SPEED'], category: 'DC' },
  { name: 'Deadpool', symbols: ['POOL', 'NM98', 'WADE'], category: 'Marvel' },
  { name: 'Venom', symbols: ['VENOM', 'ASM300', 'SYMBIOTE'], category: 'Marvel' },
  { name: 'Black Panther', symbols: ['WAKANDA', 'TCHALLA', 'FF52'], category: 'Marvel' },
  { name: 'Joker', symbols: ['JOKER', 'CLOWN', 'GOTHAM'], category: 'DC' },
  { name: 'Thanos', symbols: ['THANOS', 'IM55', 'TITAN'], category: 'Marvel' },
  { name: 'Miles Morales', symbols: ['MILES', 'USM1', 'SPIDER2'], category: 'Marvel' },
  { name: 'Harley Quinn', symbols: ['HARLEY', 'BAS12', 'QUINN'], category: 'DC' },
];

const KEY_ISSUES = [
  { comic: 'Amazing Fantasy #15', symbol: 'AF15', era: 'Silver', baseValue: 350000 },
  { comic: 'Detective Comics #27', symbol: 'DET27', era: 'Golden', baseValue: 500000 },
  { comic: 'Action Comics #1', symbol: 'ACT1', era: 'Golden', baseValue: 3200000 },
  { comic: 'Incredible Hulk #181', symbol: 'HULK181', era: 'Bronze', baseValue: 45000 },
  { comic: 'X-Men #1', symbol: 'XMEN1', era: 'Silver', baseValue: 85000 },
  { comic: 'Fantastic Four #1', symbol: 'FF1', era: 'Silver', baseValue: 180000 },
  { comic: 'New Mutants #98', symbol: 'NM98', era: 'Copper', baseValue: 2500 },
  { comic: 'Giant-Size X-Men #1', symbol: 'GSXM1', era: 'Bronze', baseValue: 18000 },
  { comic: 'Tales of Suspense #39', symbol: 'TOS39', era: 'Silver', baseValue: 125000 },
  { comic: 'Journey Into Mystery #83', symbol: 'JIM83', era: 'Silver', baseValue: 95000 },
  { comic: 'Amazing Spider-Man #300', symbol: 'ASM300', era: 'Copper', baseValue: 3500 },
  { comic: 'Batman #1', symbol: 'BAT1', era: 'Golden', baseValue: 280000 },
  { comic: 'Iron Man #55', symbol: 'IM55', era: 'Bronze', baseValue: 8500 },
  { comic: 'Avengers #1', symbol: 'AVG1', era: 'Silver', baseValue: 65000 },
];

const MARKET_EVENT_TEMPLATES = {
  auction_record: {
    templates: [
      "BREAKING: {comic} CGC {grade} sells for ${price} - shattering previous record by {percent}%",
      "Heritage Auctions: {comic} certified {grade} closes at ${price}, new all-time high",
      "AUCTION ALERT: {comic} {grade} hammers at ${price}, {trend} momentum continues",
    ],
    impact: { direction: 'bullish' as const, basePercent: 8, variance: 12 },
  },
  movie_announcement: {
    templates: [
      "CONFIRMED: {studio} greenlights {character} solo film for {year} release",
      "BREAKING: {character} movie officially in production at {studio}",
      "{studio} announces {character} will lead Phase {phase} slate",
    ],
    impact: { direction: 'bullish' as const, basePercent: 15, variance: 20 },
  },
  casting_news: {
    templates: [
      "{actor} officially cast as {character} - production begins Q{quarter}",
      "CASTING: {character} role goes to {actor} amid fan speculation",
      "Studio confirms {actor} will portray {character} in upcoming {project}",
    ],
    impact: { direction: 'bullish' as const, basePercent: 10, variance: 8 },
  },
  cancellation: {
    templates: [
      "{studio} pulls {character} project from development slate",
      "{character} film indefinitely postponed amid restructuring",
      "BREAKING: {character} series cancelled after {seasons} seasons",
    ],
    impact: { direction: 'bearish' as const, basePercent: -12, variance: 8 },
  },
  grading_census: {
    templates: [
      "CGC census update: Only {count} copies of {comic} grade {grade} or higher",
      "Population report: {comic} {grade} census drops to {count} certified",
      "Rare {comic} hits market - census shows only {count} in {grade}",
    ],
    impact: { direction: 'bullish' as const, basePercent: 5, variance: 6 },
  },
  creator_death: {
    templates: [
      "Comic legend {creator} passes at age {age} - industry mourns",
      "OBITUARY: {creator}, creator of {character}, dies at {age}",
      "RIP {creator}: Golden Age artist passes, works expected to surge",
    ],
    impact: { direction: 'bullish' as const, basePercent: 25, variance: 15 },
  },
  market_crash: {
    templates: [
      "MARKET ALERT: {era} Age comics see {percent}% correction in volatile session",
      "Key issues slide as broader collectibles market faces headwinds",
      "Panic selling hits {publisher} keys - analysts see buying opportunity",
    ],
    impact: { direction: 'bearish' as const, basePercent: -8, variance: 10 },
  },
  restoration_scandal: {
    templates: [
      "ALERT: Restored copies of {comic} surface - authentication concerns rise",
      "CGC investigates potential restoration issues with {comic} submissions",
      "Collectors warned: Undetected restoration found in {comic} submissions",
    ],
    impact: { direction: 'bearish' as const, basePercent: -15, variance: 10 },
  },
  speculation_frenzy: {
    templates: [
      "HOT: {character} first appearance trending - rumored for {project}",
      "Spec alert: {comic} sees unusual buying activity ahead of announcement",
      "Social media buzz drives {comic} prices up {percent}% in 24 hours",
    ],
    impact: { direction: 'bullish' as const, basePercent: 12, variance: 15 },
  },
  streaming_premiere: {
    templates: [
      "{title} premieres on {platform} - {character} comics see immediate spike",
      "PREMIERE: {title} breaks streaming records, related keys surge {percent}%",
      "{platform} debut of {title} drives collector interest in {character}",
    ],
    impact: { direction: 'bullish' as const, basePercent: 8, variance: 10 },
  },
};

const ACTORS = ['Ryan Gosling', 'Florence Pugh', 'Oscar Isaac', 'Zendaya', 'Timothée Chalamet', 'Anya Taylor-Joy', 'Pedro Pascal', 'Sydney Sweeney'];
const STUDIOS = ['Marvel Studios', 'Warner Bros', 'Sony Pictures', 'Disney', 'Paramount', 'Universal'];
const PLATFORMS = ['Disney+', 'HBO Max', 'Netflix', 'Amazon Prime', 'Apple TV+', 'Hulu'];
const CREATORS = ['Jack Kirby', 'Stan Lee', 'Neal Adams', 'Jim Lee', 'Todd McFarlane', 'Frank Miller', 'Alex Ross', 'John Byrne'];
const ERAS = ['Golden', 'Silver', 'Bronze', 'Copper', 'Modern'];
const GRADES = ['10.0', '9.8', '9.6', '9.4', '9.2', '9.0', '8.5', '8.0'];

function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomPrice(): string {
  const ranges = [
    () => (Math.floor(Math.random() * 9) + 1) * 1000000,
    () => (Math.floor(Math.random() * 9) + 1) * 100000,
    () => (Math.floor(Math.random() * 90) + 10) * 10000,
    () => (Math.floor(Math.random() * 90) + 10) * 1000,
  ];
  const price = randomFrom(ranges)();
  return price >= 1000000 
    ? `${(price / 1000000).toFixed(1)}M` 
    : price >= 1000 
      ? `${Math.round(price / 1000)}K` 
      : price.toLocaleString();
}

let volatilitySignals: VolatilitySignal[] = [];
let newsCache: MarketMovingNews[] = [];
let lastGenerationTime = 0;
const NEWS_GENERATION_INTERVAL = 30000;
const MAX_NEWS_CACHE = 200;

function generateMarketMovingStory(): MarketMovingNews {
  const eventTypes = Object.keys(MARKET_EVENT_TEMPLATES) as (keyof typeof MARKET_EVENT_TEMPLATES)[];
  const eventType = randomFrom(eventTypes);
  const event = MARKET_EVENT_TEMPLATES[eventType];
  
  const character = randomFrom(CHARACTERS);
  const keyIssue = randomFrom(KEY_ISSUES);
  
  let headline = randomFrom(event.templates);
  
  const impactPercent = event.impact.basePercent + (Math.random() - 0.5) * 2 * event.impact.variance;
  
  headline = headline
    .replace('{character}', character.name)
    .replace('{comic}', keyIssue.comic)
    .replace('{symbol}', keyIssue.symbol)
    .replace('{grade}', randomFrom(GRADES))
    .replace('{price}', randomPrice())
    .replace('{percent}', Math.abs(Math.round(impactPercent)).toString())
    .replace('{year}', String(2025 + Math.floor(Math.random() * 3)))
    .replace('{studio}', randomFrom(STUDIOS))
    .replace('{platform}', randomFrom(PLATFORMS))
    .replace('{actor}', randomFrom(ACTORS))
    .replace('{creator}', randomFrom(CREATORS))
    .replace('{era}', randomFrom(ERAS))
    .replace('{phase}', String(Math.floor(Math.random() * 3) + 6))
    .replace('{quarter}', String(Math.floor(Math.random() * 4) + 1))
    .replace('{count}', String(Math.floor(Math.random() * 50) + 3))
    .replace('{age}', String(Math.floor(Math.random() * 30) + 70))
    .replace('{seasons}', String(Math.floor(Math.random() * 4) + 2))
    .replace('{title}', randomFrom(['Invincible', 'The Boys', 'X-Men 97', 'Loki', 'Daredevil Born Again', 'Peacemaker']))
    .replace('{project}', randomFrom(['MCU Phase 7', 'DCU Chapter 2', 'upcoming reboot', 'new solo film']))
    .replace('{publisher}', randomFrom(['Marvel', 'DC']))
    .replace('{trend}', event.impact.direction === 'bullish' ? 'upward' : 'downward');

  const affectedSymbols = [
    keyIssue.symbol,
    ...character.symbols.slice(0, 2),
  ];

  const impactLevel = Math.abs(impactPercent) > 15 ? 'critical' 
    : Math.abs(impactPercent) > 10 ? 'high'
    : Math.abs(impactPercent) > 5 ? 'medium' : 'low';

  const newsId = `mm-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

  affectedSymbols.forEach(symbol => {
    volatilitySignals.push({
      symbol,
      baseImpact: impactPercent / 100,
      newsId,
      expiresAt: Date.now() + (Math.random() * 300000 + 60000),
    });
  });

  return {
    id: newsId,
    headline,
    url: `https://${randomFrom(['cbr.com', 'bleedingcool.com', 'variety.com', 'ign.com'])}`,
    publishedAt: new Date().toISOString(),
    source: randomFrom(NEWS_SOURCES),
    category: eventType.includes('auction') ? 'auction' 
      : eventType.includes('movie') || eventType.includes('casting') ? 'movie'
      : eventType.includes('stream') ? 'series'
      : eventType.includes('creator') ? 'creator'
      : eventType.includes('census') || eventType.includes('grading') ? 'grading'
      : eventType.includes('spec') ? 'speculation'
      : 'market',
    impactLevel,
    priceImpact: {
      direction: event.impact.direction,
      percentChange: impactPercent,
      affectedSymbols,
      affectedCategories: [character.category, keyIssue.era],
      duration: Math.abs(impactPercent) > 15 ? 'long-term' : Math.abs(impactPercent) > 8 ? 'short-term' : 'immediate',
    },
  };
}

export function generateMarketNews(count: number = 10): MarketMovingNews[] {
  const now = Date.now();
  
  if (now - lastGenerationTime < NEWS_GENERATION_INTERVAL && newsCache.length >= count) {
    return newsCache.slice(0, count);
  }

  volatilitySignals = volatilitySignals.filter(s => s.expiresAt > now);

  const newStories: MarketMovingNews[] = [];
  for (let i = 0; i < Math.min(count, 5); i++) {
    newStories.push(generateMarketMovingStory());
  }

  newsCache = [...newStories, ...newsCache].slice(0, MAX_NEWS_CACHE);
  lastGenerationTime = now;

  console.log(`📰 Generated ${newStories.length} market-moving stories, ${volatilitySignals.length} active signals`);

  return newsCache.slice(0, count);
}

export function getAllMarketNews(): MarketMovingNews[] {
  if (newsCache.length < 50) {
    generateMarketNews(50);
  }
  return newsCache;
}

export function getVolatilityForSymbol(symbol: string): number {
  const now = Date.now();
  const activeSignals = volatilitySignals.filter(s => 
    s.symbol === symbol && s.expiresAt > now
  );
  
  if (activeSignals.length === 0) return 0;
  
  return activeSignals.reduce((acc, signal) => {
    const timeRemaining = (signal.expiresAt - now) / (signal.expiresAt - (signal.expiresAt - 300000));
    const decayedImpact = signal.baseImpact * Math.max(0.1, timeRemaining);
    return acc + decayedImpact;
  }, 0);
}

export function getActiveVolatilitySignals(): VolatilitySignal[] {
  const now = Date.now();
  return volatilitySignals.filter(s => s.expiresAt > now);
}

export function getMarketSentiment(): { sentiment: 'bullish' | 'bearish' | 'neutral'; strength: number } {
  const now = Date.now();
  const activeSignals = volatilitySignals.filter(s => s.expiresAt > now);
  
  if (activeSignals.length === 0) {
    return { sentiment: 'neutral', strength: 0 };
  }
  
  const totalImpact = activeSignals.reduce((acc, s) => acc + s.baseImpact, 0);
  const avgImpact = totalImpact / activeSignals.length;
  
  return {
    sentiment: avgImpact > 0.02 ? 'bullish' : avgImpact < -0.02 ? 'bearish' : 'neutral',
    strength: Math.min(1, Math.abs(avgImpact) * 10),
  };
}

export const marketMovingNewsService = {
  generateMarketNews,
  getAllMarketNews,
  getVolatilityForSymbol,
  getActiveVolatilitySignals,
  getMarketSentiment,
};
