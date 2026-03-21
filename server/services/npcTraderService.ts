import { marketMovingNewsService } from './marketMovingNewsService.js';
import { multiAssetTickerService } from './multiAssetTickerService.js';

export interface NPCTrader {
  id: string;
  name: string;
  archetype: TraderArchetype;
  timezone: string;
  region: string;
  portfolio: Map<string, number>;
  cashBalance: number;
  riskTolerance: number;
  tradingStyle: TradingStyle;
  favoriteAssetTypes: string[];
  activeHours: { start: number; end: number };
  lastTradeTime: number;
  totalTrades: number;
  profitLoss: number;
}

export type TraderArchetype = 
  | 'value_investor'
  | 'day_trader'
  | 'momentum_chaser'
  | 'contrarian'
  | 'panic_seller'
  | 'diamond_hands'
  | 'news_trader'
  | 'technical_analyst'
  | 'whale'
  | 'retail_fomo'
  | 'institutional'
  | 'market_maker'
  | 'collector'
  | 'flipper';

export type TradingStyle = 'aggressive' | 'moderate' | 'conservative' | 'passive';

export interface TradeOrder {
  id: string;
  side: 'bid' | 'ask';
  symbol: string;
  quantity: number;
  price: number;
  traderId: string;
  traderName: string;
  archetype: TraderArchetype;
  timestamp: number;
  reason: string;
}

export interface OrderBook {
  symbol: string;
  bids: TradeOrder[];
  asks: TradeOrder[];
  lastPrice: number;
  spread: number;
  volume24h: number;
}

const FIRST_NAMES = [
  'Alex', 'Jordan', 'Taylor', 'Morgan', 'Casey', 'Riley', 'Quinn', 'Avery',
  'Blake', 'Drew', 'Finley', 'Harper', 'Jamie', 'Kai', 'Logan', 'Max',
  'Nico', 'Parker', 'Reese', 'Sage', 'Skyler', 'Tatum', 'Val', 'Winter',
  'Yuki', 'Zion', 'Ash', 'Brooklyn', 'Cameron', 'Dakota', 'Ellis', 'Frankie',
  'Gray', 'Hayden', 'Indigo', 'Jesse', 'Kendall', 'Lane', 'Marlowe', 'Nova',
  'Oakley', 'Phoenix', 'River', 'Shiloh', 'Toby', 'Unique', 'Venus', 'Wren',
  'Xander', 'Yael', 'Zen', 'Ari', 'Bailey', 'Charlie', 'Denver', 'Emery',
  'Flynn', 'Glenn', 'Haven', 'Ira', 'Jules', 'Kit', 'Lior', 'Milan',
  'Noel', 'Ocean', 'Perry', 'Quincy', 'Remy', 'Sloane', 'True', 'Uri'
];

const LAST_NAMES = [
  'Chen', 'Rodriguez', 'Kim', 'Patel', 'Johnson', 'Williams', 'Smith', 'Brown',
  'Davis', 'Wilson', 'Anderson', 'Taylor', 'Thomas', 'Moore', 'Jackson', 'Martin',
  'Lee', 'Thompson', 'White', 'Harris', 'Clark', 'Lewis', 'Robinson', 'Walker',
  'Hall', 'Young', 'Allen', 'King', 'Wright', 'Scott', 'Green', 'Baker',
  'Adams', 'Nelson', 'Carter', 'Mitchell', 'Perez', 'Roberts', 'Turner', 'Phillips',
  'Campbell', 'Parker', 'Evans', 'Edwards', 'Collins', 'Stewart', 'Sanchez', 'Morris',
  'Murphy', 'Cook', 'Rogers', 'Morgan', 'Peterson', 'Cooper', 'Reed', 'Bailey',
  'Bell', 'Gomez', 'Kelly', 'Howard', 'Ward', 'Cox', 'Diaz', 'Richardson',
  'Wood', 'Watson', 'Brooks', 'Bennett', 'Gray', 'James', 'Reyes', 'Cruz',
  'Hughes', 'Price', 'Myers', 'Long', 'Foster', 'Sanders', 'Ross', 'Morales'
];

const TIMEZONES = [
  { tz: 'America/New_York', region: 'North America', offset: -5, weight: 25 },
  { tz: 'America/Chicago', region: 'North America', offset: -6, weight: 10 },
  { tz: 'America/Los_Angeles', region: 'North America', offset: -8, weight: 15 },
  { tz: 'Europe/London', region: 'Europe', offset: 0, weight: 15 },
  { tz: 'Europe/Paris', region: 'Europe', offset: 1, weight: 8 },
  { tz: 'Europe/Berlin', region: 'Europe', offset: 1, weight: 5 },
  { tz: 'Asia/Tokyo', region: 'Asia', offset: 9, weight: 8 },
  { tz: 'Asia/Hong_Kong', region: 'Asia', offset: 8, weight: 5 },
  { tz: 'Asia/Singapore', region: 'Asia', offset: 8, weight: 3 },
  { tz: 'Australia/Sydney', region: 'Oceania', offset: 11, weight: 3 },
  { tz: 'America/Sao_Paulo', region: 'South America', offset: -3, weight: 2 },
  { tz: 'Asia/Dubai', region: 'Middle East', offset: 4, weight: 1 },
];

const ARCHETYPE_CONFIGS: Record<TraderArchetype, { 
  riskRange: [number, number]; 
  styleWeights: Record<TradingStyle, number>;
  assetPreferences: string[];
  tradeFrequency: number;
  newsReactivity: number;
}> = {
  value_investor: {
    riskRange: [0.2, 0.4],
    styleWeights: { aggressive: 0.05, moderate: 0.25, conservative: 0.5, passive: 0.2 },
    assetPreferences: ['stock', 'bond', 'keyissue'],
    tradeFrequency: 0.1,
    newsReactivity: 0.3,
  },
  day_trader: {
    riskRange: [0.6, 0.9],
    styleWeights: { aggressive: 0.6, moderate: 0.3, conservative: 0.08, passive: 0.02 },
    assetPreferences: ['stock', 'derivative', 'superhero'],
    tradeFrequency: 0.9,
    newsReactivity: 0.9,
  },
  momentum_chaser: {
    riskRange: [0.5, 0.8],
    styleWeights: { aggressive: 0.5, moderate: 0.35, conservative: 0.1, passive: 0.05 },
    assetPreferences: ['stock', 'etf', 'superhero', 'superteam'],
    tradeFrequency: 0.7,
    newsReactivity: 0.8,
  },
  contrarian: {
    riskRange: [0.4, 0.7],
    styleWeights: { aggressive: 0.3, moderate: 0.4, conservative: 0.25, passive: 0.05 },
    assetPreferences: ['stock', 'bond', 'location'],
    tradeFrequency: 0.4,
    newsReactivity: 0.6,
  },
  panic_seller: {
    riskRange: [0.1, 0.3],
    styleWeights: { aggressive: 0.1, moderate: 0.2, conservative: 0.3, passive: 0.4 },
    assetPreferences: ['stock', 'etf'],
    tradeFrequency: 0.3,
    newsReactivity: 1.0,
  },
  diamond_hands: {
    riskRange: [0.3, 0.6],
    styleWeights: { aggressive: 0.1, moderate: 0.2, conservative: 0.3, passive: 0.4 },
    assetPreferences: ['stock', 'keyissue', 'gadget', 'franchise'],
    tradeFrequency: 0.05,
    newsReactivity: 0.1,
  },
  news_trader: {
    riskRange: [0.5, 0.8],
    styleWeights: { aggressive: 0.45, moderate: 0.4, conservative: 0.1, passive: 0.05 },
    assetPreferences: ['stock', 'derivative', 'superhero', 'franchise'],
    tradeFrequency: 0.8,
    newsReactivity: 1.0,
  },
  technical_analyst: {
    riskRange: [0.4, 0.6],
    styleWeights: { aggressive: 0.25, moderate: 0.5, conservative: 0.2, passive: 0.05 },
    assetPreferences: ['stock', 'etf', 'derivative'],
    tradeFrequency: 0.6,
    newsReactivity: 0.4,
  },
  whale: {
    riskRange: [0.3, 0.5],
    styleWeights: { aggressive: 0.2, moderate: 0.4, conservative: 0.3, passive: 0.1 },
    assetPreferences: ['stock', 'bond', 'franchise', 'location', 'keyissue'],
    tradeFrequency: 0.2,
    newsReactivity: 0.5,
  },
  retail_fomo: {
    riskRange: [0.6, 0.95],
    styleWeights: { aggressive: 0.7, moderate: 0.2, conservative: 0.08, passive: 0.02 },
    assetPreferences: ['stock', 'superhero', 'gadget'],
    tradeFrequency: 0.5,
    newsReactivity: 0.95,
  },
  institutional: {
    riskRange: [0.2, 0.4],
    styleWeights: { aggressive: 0.1, moderate: 0.3, conservative: 0.45, passive: 0.15 },
    assetPreferences: ['bond', 'etf', 'franchise', 'location'],
    tradeFrequency: 0.3,
    newsReactivity: 0.4,
  },
  market_maker: {
    riskRange: [0.3, 0.5],
    styleWeights: { aggressive: 0.15, moderate: 0.6, conservative: 0.2, passive: 0.05 },
    assetPreferences: ['stock', 'bond', 'etf', 'derivative'],
    tradeFrequency: 0.95,
    newsReactivity: 0.3,
  },
  collector: {
    riskRange: [0.2, 0.5],
    styleWeights: { aggressive: 0.1, moderate: 0.25, conservative: 0.4, passive: 0.25 },
    assetPreferences: ['stock', 'keyissue', 'gadget', 'superhero'],
    tradeFrequency: 0.15,
    newsReactivity: 0.5,
  },
  flipper: {
    riskRange: [0.5, 0.8],
    styleWeights: { aggressive: 0.5, moderate: 0.35, conservative: 0.12, passive: 0.03 },
    assetPreferences: ['stock', 'derivative', 'superhero'],
    tradeFrequency: 0.75,
    newsReactivity: 0.7,
  },
};

const ARCHETYPE_DISTRIBUTION: [TraderArchetype, number][] = [
  ['value_investor', 12],
  ['day_trader', 8],
  ['momentum_chaser', 10],
  ['contrarian', 6],
  ['panic_seller', 8],
  ['diamond_hands', 10],
  ['news_trader', 7],
  ['technical_analyst', 8],
  ['whale', 2],
  ['retail_fomo', 15],
  ['institutional', 5],
  ['market_maker', 3],
  ['collector', 4],
  ['flipper', 2],
];

let traders: NPCTrader[] = [];
let orderBooks: Map<string, OrderBook> = new Map();
let recentTrades: TradeOrder[] = [];
let initialized = false;

function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function weightedRandom<T>(items: [T, number][]): T {
  const total = items.reduce((sum, [, weight]) => sum + weight, 0);
  let random = Math.random() * total;
  for (const [item, weight] of items) {
    random -= weight;
    if (random <= 0) return item;
  }
  return items[items.length - 1][0];
}

function pickStyle(weights: Record<TradingStyle, number>): TradingStyle {
  const entries = Object.entries(weights) as [TradingStyle, number][];
  return weightedRandom(entries);
}

function pickTimezone(): { tz: string; region: string; offset: number } {
  return weightedRandom(TIMEZONES.map(t => [t, t.weight]));
}

function generateTrader(id: number): NPCTrader {
  const archetype = weightedRandom(ARCHETYPE_DISTRIBUTION);
  const config = ARCHETYPE_CONFIGS[archetype];
  const tz = pickTimezone();
  
  const riskTolerance = config.riskRange[0] + Math.random() * (config.riskRange[1] - config.riskRange[0]);
  
  const startHour = Math.floor(Math.random() * 8) + 6;
  const endHour = startHour + Math.floor(Math.random() * 10) + 4;
  
  const baseCash = archetype === 'whale' ? 10000000 
    : archetype === 'institutional' ? 5000000
    : archetype === 'market_maker' ? 2000000
    : 10000 + Math.random() * 90000;

  return {
    id: `npc-${id.toString().padStart(5, '0')}`,
    name: `${randomFrom(FIRST_NAMES)} ${randomFrom(LAST_NAMES)}`,
    archetype,
    timezone: tz.tz,
    region: tz.region,
    portfolio: new Map(),
    cashBalance: baseCash,
    riskTolerance,
    tradingStyle: pickStyle(config.styleWeights),
    favoriteAssetTypes: config.assetPreferences,
    activeHours: { start: startHour, end: Math.min(endHour, 23) },
    lastTradeTime: 0,
    totalTrades: 0,
    profitLoss: 0,
  };
}

function initializeTraders(count: number = 10000): void {
  if (initialized && traders.length >= count) return;
  
  console.log(`🤖 Initializing ${count} NPC traders...`);
  const startTime = Date.now();
  
  traders = [];
  for (let i = 0; i < count; i++) {
    traders.push(generateTrader(i));
  }
  
  const regionCounts: Record<string, number> = {};
  const archetypeCounts: Record<string, number> = {};
  
  traders.forEach(t => {
    regionCounts[t.region] = (regionCounts[t.region] || 0) + 1;
    archetypeCounts[t.archetype] = (archetypeCounts[t.archetype] || 0) + 1;
  });
  
  console.log(`✅ Generated ${traders.length} NPC traders in ${Date.now() - startTime}ms`);
  console.log(`   Regions:`, regionCounts);
  console.log(`   Top archetypes:`, Object.entries(archetypeCounts).sort((a, b) => b[1] - a[1]).slice(0, 5));
  
  initialized = true;
}

function isTraderActive(trader: NPCTrader): boolean {
  const now = new Date();
  const hour = now.getUTCHours();
  return hour >= trader.activeHours.start && hour <= trader.activeHours.end;
}

function generateTradeReason(trader: NPCTrader, isBuy: boolean, symbol: string): string {
  const reasons: Record<TraderArchetype, string[]> = {
    value_investor: isBuy ? ['Undervalued based on fundamentals', 'Long-term hold opportunity'] : ['Taking profits', 'Rebalancing portfolio'],
    day_trader: isBuy ? ['Technical breakout', 'Momentum play'] : ['Taking quick profits', 'Stop loss triggered'],
    momentum_chaser: isBuy ? ['Strong upward momentum', 'Following the trend'] : ['Momentum fading', 'Trend reversal'],
    contrarian: isBuy ? ['Oversold bounce expected', 'Against the crowd'] : ['Overbought conditions', 'Fading the rally'],
    panic_seller: isBuy ? ['FOMO buying'] : ['Fear selling', 'Cutting losses'],
    diamond_hands: isBuy ? ['Adding to position', 'Averaging down'] : ['Rare position exit'],
    news_trader: isBuy ? ['Positive news catalyst', 'Event-driven entry'] : ['Selling the news', 'Negative catalyst'],
    technical_analyst: isBuy ? ['Chart pattern confirmation', 'RSI oversold'] : ['Resistance rejected', 'RSI overbought'],
    whale: isBuy ? ['Strategic accumulation', 'Market positioning'] : ['Portfolio rebalancing', 'Liquidity needs'],
    retail_fomo: isBuy ? ['Everyone is buying!', 'Moon shot potential'] : ['Paper hands', 'Taking losses'],
    institutional: isBuy ? ['Index rebalancing', 'Mandate compliance'] : ['Risk management', 'Sector rotation'],
    market_maker: isBuy ? ['Providing liquidity', 'Spread capture'] : ['Inventory management', 'Spread capture'],
    collector: isBuy ? ['Completing set', 'Rare opportunity'] : ['Upgrading collection', 'Duplicate sale'],
    flipper: isBuy ? ['Quick flip opportunity', 'Arbitrage play'] : ['Flipping for profit', 'Quick exit'],
  };
  
  return randomFrom(reasons[trader.archetype]);
}

function generateOrders(limit: number = 50): TradeOrder[] {
  if (!initialized) initializeTraders();
  
  const sentiment = marketMovingNewsService.getMarketSentiment();
  const assets = multiAssetTickerService.generateMultiAssetTicker();
  const activeTraders = traders.filter(t => isTraderActive(t) && Math.random() < ARCHETYPE_CONFIGS[t.archetype].tradeFrequency * 0.1);
  
  const orders: TradeOrder[] = [];
  const tradersToUse = activeTraders.slice(0, limit);
  
  tradersToUse.forEach(trader => {
    const eligibleAssets = assets.filter(a => trader.favoriteAssetTypes.includes(a.assetType));
    if (eligibleAssets.length === 0) return;
    
    const asset = randomFrom(eligibleAssets);
    const volatility = marketMovingNewsService.getVolatilityForSymbol(asset.symbol);
    
    let isBuy = Math.random() > 0.5;
    
    if (trader.archetype === 'momentum_chaser') {
      isBuy = asset.changePercent > 0;
    } else if (trader.archetype === 'contrarian') {
      isBuy = asset.changePercent < 0;
    } else if (trader.archetype === 'panic_seller' && sentiment.sentiment === 'bearish') {
      isBuy = false;
    } else if (trader.archetype === 'news_trader' && volatility !== 0) {
      isBuy = volatility > 0;
    } else if (trader.archetype === 'retail_fomo' && sentiment.sentiment === 'bullish') {
      isBuy = true;
    }
    
    const priceVariance = trader.tradingStyle === 'aggressive' ? 0.02 
      : trader.tradingStyle === 'moderate' ? 0.01 
      : 0.005;
    
    const priceOffset = (Math.random() - 0.5) * 2 * priceVariance * asset.currentPrice;
    const orderPrice = isBuy 
      ? asset.currentPrice * (1 - Math.random() * priceVariance)
      : asset.currentPrice * (1 + Math.random() * priceVariance);
    
    const baseQuantity = trader.archetype === 'whale' ? 1000 
      : trader.archetype === 'institutional' ? 500
      : trader.archetype === 'market_maker' ? 200
      : 10 + Math.floor(Math.random() * 90);
    
    orders.push({
      id: `order-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      side: isBuy ? 'bid' : 'ask',
      symbol: asset.symbol,
      quantity: baseQuantity,
      price: Math.round(orderPrice * 100) / 100,
      traderId: trader.id,
      traderName: trader.name,
      archetype: trader.archetype,
      timestamp: Date.now(),
      reason: generateTradeReason(trader, isBuy, asset.symbol),
    });
  });
  
  recentTrades = [...orders, ...recentTrades].slice(0, 500);
  
  return orders;
}

function getOrderBook(symbol: string): OrderBook {
  if (!orderBooks.has(symbol)) {
    const assets = multiAssetTickerService.generateMultiAssetTicker();
    const asset = assets.find(a => a.symbol === symbol);
    const lastPrice = asset?.currentPrice || 100;
    
    orderBooks.set(symbol, {
      symbol,
      bids: [],
      asks: [],
      lastPrice,
      spread: lastPrice * 0.01,
      volume24h: Math.floor(Math.random() * 100000) + 10000,
    });
  }
  
  const book = orderBooks.get(symbol)!;
  
  const relevantOrders = recentTrades.filter(t => t.symbol === symbol);
  book.bids = relevantOrders.filter(o => o.side === 'bid').slice(0, 10);
  book.asks = relevantOrders.filter(o => o.side === 'ask').slice(0, 10);
  
  if (book.bids.length > 0 && book.asks.length > 0) {
    const bestBid = Math.max(...book.bids.map(b => b.price));
    const bestAsk = Math.min(...book.asks.map(a => a.price));
    book.spread = bestAsk - bestBid;
  }
  
  return book;
}

function getTraderStats(): {
  total: number;
  active: number;
  byRegion: Record<string, number>;
  byArchetype: Record<string, number>;
  recentOrderCount: number;
} {
  if (!initialized) initializeTraders();
  
  const active = traders.filter(isTraderActive).length;
  const byRegion: Record<string, number> = {};
  const byArchetype: Record<string, number> = {};
  
  traders.forEach(t => {
    byRegion[t.region] = (byRegion[t.region] || 0) + 1;
    byArchetype[t.archetype] = (byArchetype[t.archetype] || 0) + 1;
  });
  
  return {
    total: traders.length,
    active,
    byRegion,
    byArchetype,
    recentOrderCount: recentTrades.length,
  };
}

function getRecentTrades(limit: number = 50): TradeOrder[] {
  return recentTrades.slice(0, limit);
}

initializeTraders();

export const npcTraderService = {
  initializeTraders,
  generateOrders,
  getOrderBook,
  getTraderStats,
  getRecentTrades,
  isTraderActive,
};
