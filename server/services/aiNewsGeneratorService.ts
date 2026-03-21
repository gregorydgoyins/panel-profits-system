import OpenAI from "openai";

const openai = new OpenAI({
  baseURL: "https://openrouter.ai/api/v1",
  defaultHeaders: {
    "HTTP-Referer": "https://replit.com",
    "X-Title": "Panel Profits",
  },
});

interface GeneratedNewsItem {
  id: string;
  headline: string;
  url: string;
  publishedAt: string;
  source: string;
  category: 'auction' | 'movie' | 'series' | 'creator' | 'market' | 'grading' | 'speculation' | 'anniversary';
  impactLevel: 'high' | 'medium' | 'low';
  affectedAssets?: string[];
}

const NEWS_SOURCES = [
  'CBR', 'Bleeding Cool', 'Newsarama', 'IGN', 'Variety', 
  'Heritage Auctions', 'CGC Comics', 'ComicBook.com', 'The Beat',
  'Hollywood Reporter', 'Screen Rant', 'Comics Beat'
];

const NEWS_TEMPLATES = {
  auction: [
    "{comic} CGC {grade} sells for ${price} at auction",
    "Record-breaking {comic} auction closes at ${price}",
    "{era} Age {comic} certified {grade} hits auction block",
    "Heritage Auctions: {comic} first appearance exceeds estimate",
    "Rare {variant} variant of {comic} sells for ${price}",
  ],
  movie: [
    "{character} movie officially greenlit by {studio}",
    "{character} casting announcement sparks collector frenzy",
    "{title} trailer drops, related comics surge {percent}%",
    "{studio} announces {character} solo film for {year}",
    "{character} movie production begins, key issues rally",
  ],
  series: [
    "{title} renewed for season {season}, comics spike",
    "{character} animated series announced by {network}",
    "{title} streaming premiere date revealed",
    "{network} orders {character} spinoff series",
    "{title} finale drives speculation on related keys",
  ],
  creator: [
    "{creator} announces exclusive deal with {publisher}",
    "Legendary artist {creator} returns to {character}",
    "{creator} cover variants command {multiplier}x premiums",
    "{creator} signed editions surge in secondary market",
    "{publisher} celebrates {creator} anniversary with special",
  ],
  market: [
    "{era} Age keys outperform broader collectibles market",
    "{publisher} market share rises {percent}% in Q{quarter}",
    "Comic auction volume up {percent}% year over year",
    "Graded comics continue bullish trend in {month}",
    "{category} comics see {percent}% price correction",
  ],
  grading: [
    "CGC census reveals only {count} certified {grade}+ copies of {comic}",
    "CBCS expands grading capacity, turnaround improves",
    "{comic} population report shows {trend} trend",
    "Signature Series labels command {premium}% premium",
    "CGC announces new {service} service tier",
  ],
  speculation: [
    "{character} speculation heats up ahead of {event}",
    "First appearance of {character} trending on social media",
    "{comic} sees unusual buying activity, rumors circulate",
    "Collectors target {era} keys amid media speculation",
    "{character} rumored for {project}, related issues spike",
  ],
  anniversary: [
    "{comic} celebrates {years}th anniversary this month",
    "{publisher} marks {years} years of {title} series",
    "{character} first appearance anniversary drives sales",
    "Milestone issue: {title} #{issue} hits stands",
    "Anniversary edition of {comic} sells out instantly",
  ],
};

const CHARACTERS = [
  'Spider-Man', 'Batman', 'Superman', 'X-Men', 'Wolverine', 'Hulk', 'Thor',
  'Iron Man', 'Captain America', 'Wonder Woman', 'Flash', 'Green Lantern',
  'Deadpool', 'Venom', 'Black Panther', 'Doctor Strange', 'Daredevil',
  'Punisher', 'Ghost Rider', 'Moon Knight', 'She-Hulk', 'Ms. Marvel',
  'Miles Morales', 'Nightwing', 'Harley Quinn', 'Joker', 'Thanos', 'Loki'
];

const COMICS = [
  'Amazing Fantasy #15', 'Detective Comics #27', 'Action Comics #1',
  'Incredible Hulk #181', 'X-Men #1', 'Fantastic Four #1', 'Amazing Spider-Man #1',
  'New Mutants #98', 'Giant-Size X-Men #1', 'Tales of Suspense #39',
  'Journey Into Mystery #83', 'Brave and the Bold #28', 'Showcase #4',
  'Avengers #1', 'Daredevil #1', 'Iron Man #55', 'Batman #1', 'Superman #1'
];

const CREATORS = [
  'Jim Lee', 'Todd McFarlane', 'Frank Miller', 'Alex Ross', 'Jack Kirby',
  'Stan Lee', 'Neal Adams', 'John Byrne', 'Chris Claremont', 'Geoff Johns',
  'Scott Snyder', 'Brian Michael Bendis', 'Jonathan Hickman', 'Chip Zdarsky'
];

const PUBLISHERS = ['Marvel', 'DC', 'Image', 'Dark Horse', 'IDW', 'Boom Studios', 'Valiant'];
const STUDIOS = ['Marvel Studios', 'Warner Bros', 'Sony Pictures', 'Disney+', 'HBO Max'];
const NETWORKS = ['Disney+', 'HBO Max', 'Netflix', 'Amazon Prime', 'Apple TV+'];
const ERAS = ['Golden', 'Silver', 'Bronze', 'Copper', 'Modern'];

function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomPrice(): string {
  const ranges = [
    () => (Math.floor(Math.random() * 9) + 1) * 100000,
    () => (Math.floor(Math.random() * 90) + 10) * 10000,
    () => (Math.floor(Math.random() * 900) + 100) * 1000,
    () => (Math.floor(Math.random() * 90) + 10) * 1000,
  ];
  const price = randomFrom(ranges)();
  return price >= 1000000 
    ? `${(price / 1000000).toFixed(1)}M` 
    : price >= 1000 
      ? `${(price / 1000).toFixed(0)}K` 
      : price.toString();
}

function generateNewsFromTemplate(category: keyof typeof NEWS_TEMPLATES): GeneratedNewsItem {
  const templates = NEWS_TEMPLATES[category];
  let headline = randomFrom(templates);
  
  headline = headline
    .replace('{character}', randomFrom(CHARACTERS))
    .replace('{comic}', randomFrom(COMICS))
    .replace('{creator}', randomFrom(CREATORS))
    .replace('{publisher}', randomFrom(PUBLISHERS))
    .replace('{studio}', randomFrom(STUDIOS))
    .replace('{network}', randomFrom(NETWORKS))
    .replace('{era}', randomFrom(ERAS))
    .replace('{title}', randomFrom(['X-Men 97', 'Invincible', 'The Boys', 'Loki', 'Peacemaker', 'Harley Quinn']))
    .replace('{grade}', randomFrom(['9.8', '9.6', '9.4', '9.2', '9.0', '8.5']))
    .replace('{price}', randomPrice())
    .replace('{percent}', String(Math.floor(Math.random() * 40) + 5))
    .replace('{multiplier}', String(Math.floor(Math.random() * 4) + 2))
    .replace('{premium}', String(Math.floor(Math.random() * 30) + 10))
    .replace('{year}', String(2025 + Math.floor(Math.random() * 3)))
    .replace('{season}', String(Math.floor(Math.random() * 4) + 2))
    .replace('{quarter}', String(Math.floor(Math.random() * 4) + 1))
    .replace('{month}', randomFrom(['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']))
    .replace('{count}', String(Math.floor(Math.random() * 50) + 5))
    .replace('{years}', String(randomFrom([25, 30, 40, 50, 60, 75, 80])))
    .replace('{issue}', String(randomFrom([100, 200, 300, 400, 500, 750, 1000])))
    .replace('{variant}', randomFrom(['1:100', '1:50', '1:25', 'virgin', 'sketch', 'convention']))
    .replace('{trend}', randomFrom(['bullish', 'consolidating', 'upward']))
    .replace('{service}', randomFrom(['fast track', 'economy', 'walkthrough']))
    .replace('{event}', randomFrom(['movie announcement', 'streaming debut', 'MCU appearance']))
    .replace('{project}', randomFrom(['MCU Phase 7', 'DCU Chapter 2', 'new solo film']))
    .replace('{category}', randomFrom(['key issue', 'variant cover', 'newsstand']));
  
  const hoursAgo = Math.floor(Math.random() * 72);
  
  return {
    id: `ai-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    headline,
    url: `https://${randomFrom(['cbr.com', 'bleedingcool.com', 'newsarama.com', 'ign.com', 'variety.com'])}`,
    publishedAt: new Date(Date.now() - hoursAgo * 3600000).toISOString(),
    source: randomFrom(NEWS_SOURCES),
    category,
    impactLevel: randomFrom(['high', 'medium', 'low']),
    affectedAssets: [randomFrom(CHARACTERS), randomFrom(COMICS)],
  };
}

export function generateBatchNews(count: number = 50): GeneratedNewsItem[] {
  const categories: (keyof typeof NEWS_TEMPLATES)[] = [
    'auction', 'movie', 'series', 'creator', 'market', 'grading', 'speculation', 'anniversary'
  ];
  
  const news: GeneratedNewsItem[] = [];
  for (let i = 0; i < count; i++) {
    news.push(generateNewsFromTemplate(randomFrom(categories)));
  }
  
  news.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
  return news;
}

export async function generateAINews(count: number = 20): Promise<GeneratedNewsItem[]> {
  try {
    const response = await openai.chat.completions.create({
      model: "meta-llama/llama-3.3-70b-instruct",
      max_tokens: 2000,
      messages: [
        {
          role: "system",
          content: `You are a comic book news generator for a trading simulation. Generate ${count} realistic comic book industry news headlines. Include:
- Auction results (specific comics, grades, prices)
- Movie/TV announcements
- Creator news
- Market trends
- Grading/certification news
- Speculation alerts

Return ONLY a JSON array of objects with: headline, source (CBR, Bleeding Cool, IGN, etc), category (auction/movie/series/creator/market/grading/speculation), impactLevel (high/medium/low)`,
        },
        {
          role: "user",
          content: `Generate ${count} diverse comic book news headlines for today. Focus on market-moving news that would affect comic values.`,
        },
      ],
    });

    const content = response.choices[0]?.message?.content;
    if (!content) return generateBatchNews(count);

    try {
      const jsonMatch = content.match(/\[[\s\S]*\]/);
      if (!jsonMatch) return generateBatchNews(count);

      const parsed = JSON.parse(jsonMatch[0]);
      return parsed.map((item: any, index: number) => ({
        id: `ai-llm-${Date.now()}-${index}`,
        headline: item.headline,
        url: `https://${randomFrom(['cbr.com', 'bleedingcool.com', 'newsarama.com'])}`,
        publishedAt: new Date(Date.now() - index * 1800000).toISOString(),
        source: item.source || randomFrom(NEWS_SOURCES),
        category: item.category || 'market',
        impactLevel: item.impactLevel || 'medium',
      }));
    } catch {
      return generateBatchNews(count);
    }
  } catch (error) {
    console.error('AI news generation failed, using templates:', error);
    return generateBatchNews(count);
  }
}

export const aiNewsGeneratorService = {
  generateBatchNews,
  generateAINews,
};
