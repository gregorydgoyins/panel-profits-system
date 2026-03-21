import pg from 'pg';
import * as cheerio from 'cheerio';
const { Pool } = pg;

const API_TOKEN = process.env.PRICECHARTING_API_TOKEN || '';
const SUPABASE_URL = process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL || '';

const pool = new Pool({ connectionString: SUPABASE_URL, max: 5 });

function sleep(ms: number) { return new Promise(r => setTimeout(r, ms)); }

const PC_SERIES_PAGES = [
  'https://www.pricecharting.com/category/comic-books',
];

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'.split('');

interface DiscoveredSeries {
  name: string;
  slug: string;
  publisher: string;
  source: string;
  maxIssue: number;
  startYear: number;
  priority: number;
}

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function guessPublisher(name: string): string {
  const n = name.toLowerCase();
  if (/batman|superman|detective comics|action comics|wonder woman|justice league|flash|green lantern|aquaman|catwoman|harley quinn|joker|nightwing|robin|batgirl|doom patrol|swamp thing|hellblazer|birds of prey|dc comics|green arrow|teen titans|legion|blue beetle|blackhawk|brave and the bold|house of mystery|house of secrets|showcase/.test(n)) return 'DC Comics';
  if (/spider-man|amazing spider|x-men|avengers|fantastic four|hulk|iron man|captain america|thor|wolverine|deadpool|venom|carnage|punisher|daredevil|ghost rider|moon knight|black panther|black widow|doctor strange|silver surfer|guardians|cable|gambit|captain marvel|eternals|inhumans|she-hulk|shang-chi|blade|nova|marvel|uncanny/.test(n)) return 'Marvel';
  if (/archie|betty|veronica|jughead|sabrina|josie/.test(n)) return 'Archie';
  if (/spawn|invincible|walking dead|saga|savage dragon|witchblade|darkness|ice cream man|deadly class|department of truth|paper girls|descender|monstress|sex criminals|wicked|divine/.test(n)) return 'Image Comics';
  if (/hellboy|sin city|dark horse|conan|star wars|buffy|godzilla|aliens/.test(n)) return 'Dark Horse';
  if (/transformers|tmnt|teenage mutant|g.i. joe|judge dredd|godzilla|sonic|star trek|doctor who|my little pony/.test(n)) return 'IDW';
  if (/cerebus/.test(n)) return 'Aardvark-Vanaheim';
  if (/bloodshot|harbinger|x-o|rai|ninjak|shadowman|valiant/.test(n)) return 'Valiant';
  if (/2000 ad/.test(n)) return '2000 AD';
  if (/classics illustrated/.test(n)) return 'Gilberton';
  if (/four color|donald duck|bugs bunny|flintstones|hopalong|felix|casper|richie rich/.test(n)) return 'Dell/Gold Key/Harvey';
  return 'Unknown';
}

function guessMaxIssue(name: string): number {
  const n = name.toLowerCase();
  if (/action comics|detective comics/.test(n)) return 1100;
  if (/amazing spider|batman(?! adventures| beyond| and)/.test(n)) return 950;
  if (/superman(?! adventures)|uncanny x-men|fantastic four|avengers/.test(n)) return 700;
  if (/four color/.test(n)) return 1400;
  if (/2000 ad/.test(n)) return 2400;
  if (/walking dead|spawn|invincible|cerebus/.test(n)) return 350;
  if (/archie|jughead|betty/.test(n)) return 700;
  if (/daredevil|captain america|iron man|thor|hulk|green lantern|flash|wonder woman|wolverine/.test(n)) return 500;
  if (/house of mystery|house of secrets|brave and the bold|adventure comics|journey into mystery/.test(n)) return 400;
  if (/star wars|transformers|g.i. joe/.test(n)) return 200;
  if (/famous funnies/.test(n)) return 220;
  if (/dark knight|killing joke|crisis|watchmen/.test(n)) return 12;
  return 100;
}

function guessStartYear(name: string): number {
  const n = name.toLowerCase();
  if (/action comics|detective comics|superman|batman|adventure comics|famous funnies|four color/.test(n)) return 1938;
  if (/captain america|captain marvel adventures|jumbo comics|all star/.test(n)) return 1940;
  if (/fantastic four|amazing spider|x-men|avengers|justice league|hulk|iron man|thor|daredevil/.test(n)) return 1961;
  if (/uncanny x-men|new mutants|alpha flight|wolverine/.test(n)) return 1975;
  if (/spawn|walking dead|invincible|deadly class|department of truth|ice cream man/.test(n)) return 1990;
  if (/absolute batman|absolute wonder/.test(n)) return 2024;
  return 1960;
}

async function discoverFromPriceCharting(): Promise<DiscoveredSeries[]> {
  const discovered: DiscoveredSeries[] = [];
  
  console.log('[DISCOVERY] Scraping PriceCharting category page...');
  try {
    const res = await fetch('https://www.pricecharting.com/category/comic-books', {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; PanelProfits/1.0)' }
    });
    const html = await res.text();
    const $ = cheerio.load(html);
    
    $('a[href*="/console/comic-books-"]').each((_, el) => {
      const href = $(el).attr('href') || '';
      const name = $(el).text().trim();
      if (!name || name.length < 2) return;
      
      const slugMatch = href.match(/\/console\/comic-books-(.+)/);
      if (!slugMatch) return;
      
      const slug = slugMatch[1];
      discovered.push({
        name,
        slug: `pc-${slug}`,
        publisher: guessPublisher(name),
        source: 'pricecharting-scrape',
        maxIssue: guessMaxIssue(name),
        startYear: guessStartYear(name),
        priority: 3,
      });
    });
    
    console.log(`[DISCOVERY] Found ${discovered.length} series from PriceCharting category page`);
  } catch (err) {
    console.error('[DISCOVERY] Error scraping PC category:', err);
  }
  
  return discovered;
}

async function discoverFromPCSearch(): Promise<DiscoveredSeries[]> {
  const discovered: DiscoveredSeries[] = [];
  
  if (!API_TOKEN) {
    console.log('[DISCOVERY] No API token, skipping PC search discovery');
    return discovered;
  }

  const searchTerms = [
    'comic', 'comics', 'marvel', 'dc', 'image', 'dark horse', 'idw',
    'boom', 'valiant', 'archie', 'dynamite', 'oni', 'titan',
    'action', 'adventure', 'detective', 'mystery', 'horror', 'war',
    'romance', 'western', 'funny', 'tales', 'star', 'super',
    'captain', 'spider', 'bat', 'man', 'woman', 'girl', 'boy',
    'world', 'secret', 'fantastic', 'incredible', 'amazing', 'uncanny',
    'new', 'classic', 'young', 'mighty', 'ultimate', 'savage',
    'black', 'dark', 'green', 'red', 'blue', 'gold', 'silver',
    'iron', 'thunder', 'fire', 'ice', 'shadow', 'night', 'moon',
    'all star', 'justice', 'league', 'team', 'force', 'patrol',
    'ranger', 'knight', 'king', 'queen', 'prince', 'doctor',
    'weird', 'strange', 'forbidden', 'haunted', 'tomb', 'vault',
    'crypt', 'chamber', 'beyond', 'space', 'planet', 'alien',
  ];

  console.log(`[DISCOVERY] Searching PriceCharting API with ${searchTerms.length} terms...`);
  
  for (const term of searchTerms) {
    try {
      const url = `https://www.pricecharting.com/api/products?t=${API_TOKEN}&q=${encodeURIComponent(term)}&type=comic-books&limit=50`;
      const res = await fetch(url);
      if (!res.ok) continue;
      
      const data = await res.json();
      const products = data.products || data || [];
      if (!Array.isArray(products)) continue;
      
      for (const product of products) {
        const consoleName = product['console-name'] || '';
        const productName = product['product-name'] || '';
        if (!consoleName || !productName) continue;
        
        const seriesMatch = productName.match(/^(.+?)(?:\s+#?\d+|\s+Vol\.?\s*\d+)/i);
        const seriesName = seriesMatch ? seriesMatch[1].trim() : productName.replace(/\s+#?\d+$/, '').trim();
        
        if (seriesName.length < 2 || seriesName.length > 100) continue;
        
        const slug = `pc-api-${slugify(seriesName)}`;
        
        if (!discovered.find(d => d.slug === slug)) {
          discovered.push({
            name: seriesName,
            slug,
            publisher: guessPublisher(seriesName),
            source: 'pricecharting-api',
            maxIssue: guessMaxIssue(seriesName),
            startYear: guessStartYear(seriesName),
            priority: 5,
          });
        }
      }
      
      await sleep(1200);
    } catch {}
  }
  
  console.log(`[DISCOVERY] Found ${discovered.length} series from PriceCharting API search`);
  return discovered;
}

async function discoverFromDatabase(): Promise<DiscoveredSeries[]> {
  const discovered: DiscoveredSeries[] = [];
  
  console.log('[DISCOVERY] Mining existing database for undiscovered series...');
  
  const result = await pool.query(`
    SELECT DISTINCT title, publisher, year, COUNT(*) as cover_count
    FROM comic_cover_registry
    WHERE title IS NOT NULL AND LENGTH(title) > 2
    GROUP BY title, publisher, year
    HAVING COUNT(*) >= 1
    ORDER BY cover_count DESC
    LIMIT 10000
  `);
  
  for (const row of result.rows) {
    const title = row.title?.trim();
    if (!title || title.length < 2 || title.length > 100) continue;
    
    const baseTitle = title.replace(/\s+#?\d+$/, '').replace(/\s*\(.*?\)\s*$/, '').trim();
    if (baseTitle.length < 2) continue;
    
    const slug = `db-${slugify(baseTitle)}`;
    
    if (!discovered.find(d => d.slug === slug)) {
      discovered.push({
        name: baseTitle,
        slug,
        publisher: row.publisher || guessPublisher(baseTitle),
        source: 'database-mining',
        maxIssue: Math.max(guessMaxIssue(baseTitle), row.cover_count * 2),
        startYear: row.year || guessStartYear(baseTitle),
        priority: 4,
      });
    }
  }
  
  console.log(`[DISCOVERY] Found ${discovered.length} series from database mining`);
  return discovered;
}

async function discoverFromGoCollectScrape(): Promise<DiscoveredSeries[]> {
  const discovered: DiscoveredSeries[] = [];
  
  const gcPages = [
    'https://gocollect.com/comics/marvel',
    'https://gocollect.com/comics/dc',
    'https://gocollect.com/comics/image',
    'https://gocollect.com/comics/dark-horse',
    'https://gocollect.com/comics/idw',
  ];
  
  for (const pageUrl of gcPages) {
    try {
      const res = await fetch(pageUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; PanelProfits/1.0)' }
      });
      if (!res.ok) continue;
      const html = await res.text();
      const $ = cheerio.load(html);
      
      $('a[href*="/series/"]').each((_, el) => {
        const name = $(el).text().trim();
        if (!name || name.length < 2) return;
        const slug = `gc-${slugify(name)}`;
        if (!discovered.find(d => d.slug === slug)) {
          discovered.push({
            name,
            slug,
            publisher: guessPublisher(name),
            source: 'gocollect-scrape',
            maxIssue: guessMaxIssue(name),
            startYear: guessStartYear(name),
            priority: 3,
          });
        }
      });
      
      await sleep(2000);
    } catch {}
  }
  
  console.log(`[DISCOVERY] Found ${discovered.length} series from GoCollect`);
  return discovered;
}

async function seedHardcodedSeries(): Promise<DiscoveredSeries[]> {
  const discovered: DiscoveredSeries[] = [];
  
  const MEGA_SERIES: { name: string; publisher: string; maxIssue: number; startYear: number }[] = [
    { name: 'All Star Comics', publisher: 'DC Comics', maxIssue: 74, startYear: 1940 },
    { name: 'All-American Comics', publisher: 'DC Comics', maxIssue: 102, startYear: 1939 },
    { name: 'More Fun Comics', publisher: 'DC Comics', maxIssue: 127, startYear: 1936 },
    { name: 'Sensation Comics', publisher: 'DC Comics', maxIssue: 116, startYear: 1942 },
    { name: 'Star Spangled Comics', publisher: 'DC Comics', maxIssue: 130, startYear: 1941 },
    { name: 'World\'s Finest Comics', publisher: 'DC Comics', maxIssue: 323, startYear: 1941 },
    { name: 'Comic Cavalcade', publisher: 'DC Comics', maxIssue: 63, startYear: 1942 },
    { name: 'Flash Comics', publisher: 'DC Comics', maxIssue: 104, startYear: 1940 },
    { name: 'All-Flash', publisher: 'DC Comics', maxIssue: 32, startYear: 1941 },
    { name: 'Justice League of America', publisher: 'DC Comics', maxIssue: 261, startYear: 1960 },
    { name: 'New Teen Titans', publisher: 'DC Comics', maxIssue: 130, startYear: 1980 },
    { name: 'Warlord', publisher: 'DC Comics', maxIssue: 133, startYear: 1976 },
    { name: 'Kamandi', publisher: 'DC Comics', maxIssue: 59, startYear: 1972 },
    { name: 'Firestorm', publisher: 'DC Comics', maxIssue: 100, startYear: 1978 },
    { name: 'Blue Devil', publisher: 'DC Comics', maxIssue: 31, startYear: 1984 },
    { name: 'Lobo', publisher: 'DC Comics', maxIssue: 64, startYear: 1993 },
    { name: 'Starman', publisher: 'DC Comics', maxIssue: 80, startYear: 1994 },
    { name: 'Preacher', publisher: 'DC Comics/Vertigo', maxIssue: 66, startYear: 1995 },
    { name: 'Transmetropolitan', publisher: 'DC Comics/Vertigo', maxIssue: 60, startYear: 1997 },
    { name: 'Y The Last Man', publisher: 'DC Comics/Vertigo', maxIssue: 60, startYear: 2002 },
    { name: '100 Bullets', publisher: 'DC Comics/Vertigo', maxIssue: 100, startYear: 1999 },
    { name: 'DMZ', publisher: 'DC Comics/Vertigo', maxIssue: 72, startYear: 2005 },
    { name: 'Scalped', publisher: 'DC Comics/Vertigo', maxIssue: 60, startYear: 2007 },
    { name: 'American Vampire', publisher: 'DC Comics/Vertigo', maxIssue: 34, startYear: 2010 },
    { name: 'Lucifer', publisher: 'DC Comics/Vertigo', maxIssue: 75, startYear: 2000 },
    { name: 'The Unwritten', publisher: 'DC Comics/Vertigo', maxIssue: 54, startYear: 2009 },
    { name: 'Ex Machina', publisher: 'DC Comics/Vertigo', maxIssue: 50, startYear: 2004 },
    { name: 'Planetary', publisher: 'DC Comics/Wildstorm', maxIssue: 27, startYear: 1999 },
    { name: 'The Authority', publisher: 'DC Comics/Wildstorm', maxIssue: 29, startYear: 1999 },
    { name: 'Stormwatch', publisher: 'DC Comics/Wildstorm', maxIssue: 50, startYear: 1993 },
    { name: 'Marvel Premiere', publisher: 'Marvel', maxIssue: 61, startYear: 1972 },
    { name: 'Marvel Spotlight', publisher: 'Marvel', maxIssue: 44, startYear: 1971 },
    { name: 'Marvel Super-Heroes', publisher: 'Marvel', maxIssue: 105, startYear: 1967 },
    { name: 'Marvel Team-Up', publisher: 'Marvel', maxIssue: 150, startYear: 1972 },
    { name: 'Marvel Two-In-One', publisher: 'Marvel', maxIssue: 100, startYear: 1974 },
    { name: 'Tales of Suspense', publisher: 'Marvel', maxIssue: 99, startYear: 1959 },
    { name: 'Tales to Astonish', publisher: 'Marvel', maxIssue: 101, startYear: 1959 },
    { name: 'Strange Tales', publisher: 'Marvel', maxIssue: 188, startYear: 1951 },
    { name: 'Sub-Mariner', publisher: 'Marvel', maxIssue: 72, startYear: 1968 },
    { name: 'Nick Fury Agent of SHIELD', publisher: 'Marvel', maxIssue: 47, startYear: 1968 },
    { name: 'Tomb of Dracula', publisher: 'Marvel', maxIssue: 70, startYear: 1972 },
    { name: 'Werewolf By Night', publisher: 'Marvel', maxIssue: 43, startYear: 1972 },
    { name: 'Man-Thing', publisher: 'Marvel', maxIssue: 22, startYear: 1974 },
    { name: 'Micronauts', publisher: 'Marvel', maxIssue: 59, startYear: 1979 },
    { name: 'Rom', publisher: 'Marvel', maxIssue: 75, startYear: 1979 },
    { name: 'Power Pack', publisher: 'Marvel', maxIssue: 62, startYear: 1984 },
    { name: 'Secret Wars', publisher: 'Marvel', maxIssue: 12, startYear: 1984 },
    { name: 'West Coast Avengers', publisher: 'Marvel', maxIssue: 102, startYear: 1984 },
    { name: 'New Warriors', publisher: 'Marvel', maxIssue: 75, startYear: 1990 },
    { name: 'Thunderbolts', publisher: 'Marvel', maxIssue: 175, startYear: 1997 },
    { name: 'Alias', publisher: 'Marvel', maxIssue: 28, startYear: 2001 },
    { name: 'Runaways', publisher: 'Marvel', maxIssue: 36, startYear: 2003 },
    { name: 'Ms. Marvel', publisher: 'Marvel', maxIssue: 50, startYear: 2014 },
    { name: 'Moon Girl and Devil Dinosaur', publisher: 'Marvel', maxIssue: 47, startYear: 2016 },
    { name: 'Savage Sword of Conan', publisher: 'Marvel', maxIssue: 235, startYear: 1974 },
    { name: 'Savage She-Hulk', publisher: 'Marvel', maxIssue: 25, startYear: 1980 },
    { name: 'Ka-Zar', publisher: 'Marvel', maxIssue: 34, startYear: 1974 },
    { name: 'Machine Man', publisher: 'Marvel', maxIssue: 19, startYear: 1978 },
    { name: 'Spider-Woman', publisher: 'Marvel', maxIssue: 50, startYear: 1978 },
    { name: 'Crazy Magazine', publisher: 'Marvel', maxIssue: 94, startYear: 1973 },
    { name: 'Epic Illustrated', publisher: 'Marvel', maxIssue: 34, startYear: 1980 },
    { name: 'What If', publisher: 'Marvel', maxIssue: 114, startYear: 1977 },
    { name: 'Damage Control', publisher: 'Marvel', maxIssue: 12, startYear: 1989 },
    { name: 'The Ultimates', publisher: 'Marvel', maxIssue: 13, startYear: 2002 },
    { name: 'Ultimate Spider-Man', publisher: 'Marvel', maxIssue: 160, startYear: 2000 },
    { name: 'Ultimate X-Men', publisher: 'Marvel', maxIssue: 100, startYear: 2001 },
    { name: 'Ultimate Fantastic Four', publisher: 'Marvel', maxIssue: 60, startYear: 2004 },
    { name: 'Chew', publisher: 'Image Comics', maxIssue: 60, startYear: 2009 },
    { name: 'East of West', publisher: 'Image Comics', maxIssue: 45, startYear: 2013 },
    { name: 'Lazarus', publisher: 'Image Comics', maxIssue: 30, startYear: 2013 },
    { name: 'Black Science', publisher: 'Image Comics', maxIssue: 43, startYear: 2013 },
    { name: 'Southern Bastards', publisher: 'Image Comics', maxIssue: 20, startYear: 2014 },
    { name: 'Nailbiter', publisher: 'Image Comics', maxIssue: 30, startYear: 2014 },
    { name: 'Low', publisher: 'Image Comics', maxIssue: 26, startYear: 2014 },
    { name: 'Birthright', publisher: 'Image Comics', maxIssue: 49, startYear: 2014 },
    { name: 'Outcast', publisher: 'Image Comics', maxIssue: 48, startYear: 2014 },
    { name: 'Manifest Destiny', publisher: 'Image Comics', maxIssue: 48, startYear: 2013 },
    { name: 'Rat Queens', publisher: 'Image Comics', maxIssue: 28, startYear: 2013 },
    { name: 'Criminal', publisher: 'Image Comics', maxIssue: 40, startYear: 2006 },
    { name: 'Fatale', publisher: 'Image Comics', maxIssue: 24, startYear: 2012 },
    { name: 'The Wicked + The Divine', publisher: 'Image Comics', maxIssue: 45, startYear: 2014 },
    { name: 'Bone', publisher: 'Cartoon Books', maxIssue: 55, startYear: 1991 },
    { name: 'Elfquest', publisher: 'Warp Graphics', maxIssue: 32, startYear: 1978 },
    { name: 'Love and Rockets', publisher: 'Fantagraphics', maxIssue: 50, startYear: 1982 },
    { name: 'Strangers in Paradise', publisher: 'Abstract Studio', maxIssue: 90, startYear: 1993 },
    { name: 'Usagi Yojimbo', publisher: 'Fantagraphics', maxIssue: 200, startYear: 1987 },
    { name: 'Nexus', publisher: 'First Comics', maxIssue: 80, startYear: 1981 },
    { name: 'Badger', publisher: 'First Comics', maxIssue: 70, startYear: 1983 },
    { name: 'American Flagg', publisher: 'First Comics', maxIssue: 50, startYear: 1983 },
    { name: 'Grimjack', publisher: 'First Comics', maxIssue: 81, startYear: 1984 },
    { name: 'Jon Sable Freelance', publisher: 'First Comics', maxIssue: 56, startYear: 1983 },
    { name: 'Whisper', publisher: 'First Comics', maxIssue: 37, startYear: 1983 },
    { name: 'Dynamo Joe', publisher: 'First Comics', maxIssue: 15, startYear: 1986 },
    { name: 'Mage', publisher: 'Comico', maxIssue: 15, startYear: 1984 },
    { name: 'Grendel', publisher: 'Comico', maxIssue: 40, startYear: 1983 },
    { name: 'Elementals', publisher: 'Comico', maxIssue: 29, startYear: 1984 },
    { name: 'DNAgents', publisher: 'Eclipse', maxIssue: 24, startYear: 1983 },
    { name: 'Scout', publisher: 'Eclipse', maxIssue: 24, startYear: 1985 },
    { name: 'Miracleman', publisher: 'Eclipse', maxIssue: 24, startYear: 1985 },
    { name: 'Rocketeer', publisher: 'Eclipse', maxIssue: 5, startYear: 1982 },
    { name: 'Zot', publisher: 'Eclipse', maxIssue: 36, startYear: 1984 },
    { name: 'Xenozoic Tales', publisher: 'Kitchen Sink', maxIssue: 14, startYear: 1987 },
    { name: 'Comico Primer', publisher: 'Comico', maxIssue: 6, startYear: 1982 },
    { name: 'Lady Death', publisher: 'Chaos Comics', maxIssue: 50, startYear: 1994 },
    { name: 'Evil Ernie', publisher: 'Chaos Comics', maxIssue: 30, startYear: 1991 },
    { name: 'Purgatori', publisher: 'Chaos Comics', maxIssue: 20, startYear: 1995 },
    { name: 'Vampirella', publisher: 'Warren/Dynamite', maxIssue: 150, startYear: 1969 },
    { name: 'Warlord of Mars', publisher: 'Dynamite', maxIssue: 35, startYear: 2010 },
    { name: 'The Boys', publisher: 'Dynamite', maxIssue: 72, startYear: 2006 },
    { name: 'Project Superpowers', publisher: 'Dynamite', maxIssue: 12, startYear: 2008 },
    { name: 'Dejah Thoris', publisher: 'Dynamite', maxIssue: 37, startYear: 2011 },
    { name: 'Powers', publisher: 'Image/Marvel', maxIssue: 37, startYear: 2000 },
    { name: 'Kabuki', publisher: 'Image/Marvel', maxIssue: 20, startYear: 1994 },
    { name: 'Battle Chasers', publisher: 'Image Comics', maxIssue: 12, startYear: 1998 },
    { name: 'Top 10', publisher: 'DC Comics/Wildstorm', maxIssue: 12, startYear: 1999 },
    { name: 'Promethea', publisher: 'DC Comics/Wildstorm', maxIssue: 32, startYear: 1999 },
    { name: 'Tom Strong', publisher: 'DC Comics/Wildstorm', maxIssue: 36, startYear: 1999 },
    { name: 'Tank Girl', publisher: 'Various', maxIssue: 30, startYear: 1988 },
    { name: 'Judge Anderson', publisher: '2000 AD', maxIssue: 30, startYear: 1980 },
    { name: 'Strontium Dog', publisher: '2000 AD', maxIssue: 50, startYear: 1978 },
    { name: 'Rogue Trooper', publisher: '2000 AD', maxIssue: 40, startYear: 1981 },
    { name: 'ABC Warriors', publisher: '2000 AD', maxIssue: 30, startYear: 1979 },
    { name: 'Slaine', publisher: '2000 AD', maxIssue: 30, startYear: 1983 },
    { name: 'Nemesis the Warlock', publisher: '2000 AD', maxIssue: 20, startYear: 1980 },
    { name: 'Dredd', publisher: '2000 AD', maxIssue: 50, startYear: 1977 },
    { name: 'V for Vendetta', publisher: 'DC Comics', maxIssue: 10, startYear: 1982 },
    { name: 'League of Extraordinary Gentlemen', publisher: 'DC Comics/Wildstorm', maxIssue: 13, startYear: 1999 },
    { name: 'From Hell', publisher: 'Kitchen Sink', maxIssue: 11, startYear: 1991 },
    { name: 'Persepolis', publisher: 'L\'Association', maxIssue: 4, startYear: 2000 },
    { name: 'Blacksad', publisher: 'Dargaud', maxIssue: 6, startYear: 2000 },
    { name: 'Lone Wolf and Cub', publisher: 'First Comics', maxIssue: 45, startYear: 1987 },
    { name: 'Akira', publisher: 'Epic/Marvel', maxIssue: 38, startYear: 1988 },
    { name: 'Ghost in the Shell', publisher: 'Kodansha', maxIssue: 11, startYear: 1989 },
    { name: 'Nausicaa of the Valley of the Wind', publisher: 'Viz', maxIssue: 7, startYear: 1982 },
    { name: 'Battle Angel Alita', publisher: 'Viz', maxIssue: 9, startYear: 1990 },
    { name: 'Berserk', publisher: 'Dark Horse', maxIssue: 42, startYear: 1989 },
    { name: 'Vagabond', publisher: 'Viz', maxIssue: 37, startYear: 1998 },
    { name: 'Vinland Saga', publisher: 'Kodansha', maxIssue: 27, startYear: 2005 },
    { name: 'Goodnight Punpun', publisher: 'Viz', maxIssue: 13, startYear: 2007 },
    { name: 'Monster', publisher: 'Viz', maxIssue: 18, startYear: 1994 },
    { name: '20th Century Boys', publisher: 'Viz', maxIssue: 22, startYear: 1999 },
    { name: 'Pluto', publisher: 'Viz', maxIssue: 8, startYear: 2003 },
    { name: 'Real', publisher: 'Viz', maxIssue: 15, startYear: 1999 },
    { name: 'Slam Dunk', publisher: 'Viz', maxIssue: 31, startYear: 1990 },
    { name: 'Fist of the North Star', publisher: 'Viz', maxIssue: 27, startYear: 1983 },
    { name: 'City Hunter', publisher: 'Shueisha', maxIssue: 35, startYear: 1985 },
    { name: 'Saint Seiya', publisher: 'Shueisha', maxIssue: 28, startYear: 1986 },
    { name: 'Ranma 1/2', publisher: 'Viz', maxIssue: 38, startYear: 1987 },
    { name: 'Urusei Yatsura', publisher: 'Viz', maxIssue: 34, startYear: 1978 },
    { name: 'Maison Ikkoku', publisher: 'Viz', maxIssue: 15, startYear: 1980 },
    { name: 'Crying Freeman', publisher: 'Viz', maxIssue: 9, startYear: 1986 },
    { name: 'Lady Snowblood', publisher: 'Dark Horse', maxIssue: 4, startYear: 1972 },
    { name: 'Golgo 13', publisher: 'Viz', maxIssue: 13, startYear: 1968 },
    { name: 'Captain Harlock', publisher: 'Kodansha', maxIssue: 5, startYear: 1977 },
    { name: 'Galaxy Express 999', publisher: 'Kodansha', maxIssue: 21, startYear: 1977 },
    { name: 'Devilman', publisher: 'Kodansha', maxIssue: 5, startYear: 1972 },
    { name: 'Mazinger Z', publisher: 'Dynamic Pro', maxIssue: 5, startYear: 1972 },
    { name: 'Getter Robo', publisher: 'Dynamic Pro', maxIssue: 5, startYear: 1974 },
    { name: 'Cutey Honey', publisher: 'Dynamic Pro', maxIssue: 4, startYear: 1973 },
    { name: 'Lupin III', publisher: 'Tokyopop', maxIssue: 14, startYear: 1967 },
    { name: 'Doraemon', publisher: 'Shogakukan', maxIssue: 45, startYear: 1969 },
    { name: 'Crayon Shin-chan', publisher: 'Futabasha', maxIssue: 50, startYear: 1990 },
    { name: 'Detective Conan', publisher: 'Shogakukan', maxIssue: 104, startYear: 1994 },
    { name: 'Inuyasha', publisher: 'Viz', maxIssue: 56, startYear: 1996 },
    { name: 'Rurouni Kenshin', publisher: 'Viz', maxIssue: 28, startYear: 1994 },
    { name: 'Yu Yu Hakusho', publisher: 'Viz', maxIssue: 19, startYear: 1990 },
    { name: 'Hunter x Hunter', publisher: 'Viz', maxIssue: 37, startYear: 1998 },
    { name: 'Shaman King', publisher: 'Viz', maxIssue: 32, startYear: 1998 },
    { name: 'Hikaru no Go', publisher: 'Viz', maxIssue: 23, startYear: 1999 },
    { name: 'Death Note', publisher: 'Viz', maxIssue: 12, startYear: 2003 },
    { name: 'Bleach', publisher: 'Viz', maxIssue: 74, startYear: 2001 },
    { name: 'Fullmetal Alchemist', publisher: 'Viz', maxIssue: 27, startYear: 2001 },
    { name: 'Demon Slayer', publisher: 'Viz', maxIssue: 23, startYear: 2016 },
    { name: 'My Hero Academia', publisher: 'Viz', maxIssue: 40, startYear: 2014 },
    { name: 'Jujutsu Kaisen', publisher: 'Viz', maxIssue: 27, startYear: 2018 },
    { name: 'Chainsaw Man', publisher: 'Viz', maxIssue: 17, startYear: 2018 },
    { name: 'Spy x Family', publisher: 'Viz', maxIssue: 14, startYear: 2019 },
    { name: 'Tokyo Ghoul', publisher: 'Viz', maxIssue: 14, startYear: 2011 },
    { name: 'Attack on Titan', publisher: 'Kodansha', maxIssue: 34, startYear: 2009 },
    { name: 'One Punch Man', publisher: 'Viz', maxIssue: 29, startYear: 2012 },
    { name: 'The Promised Neverland', publisher: 'Viz', maxIssue: 20, startYear: 2016 },
    { name: 'Dr. Stone', publisher: 'Viz', maxIssue: 26, startYear: 2017 },
    { name: 'Boruto', publisher: 'Viz', maxIssue: 20, startYear: 2016 },
    { name: 'Black Clover', publisher: 'Viz', maxIssue: 36, startYear: 2015 },
    { name: 'Fire Force', publisher: 'Kodansha', maxIssue: 34, startYear: 2015 },
    { name: 'Haikyuu', publisher: 'Viz', maxIssue: 45, startYear: 2012 },
    { name: 'Assassination Classroom', publisher: 'Viz', maxIssue: 21, startYear: 2012 },
    { name: 'Food Wars', publisher: 'Viz', maxIssue: 36, startYear: 2012 },
    { name: 'The Seven Deadly Sins', publisher: 'Kodansha', maxIssue: 41, startYear: 2012 },
    { name: 'Fairy Tail', publisher: 'Kodansha', maxIssue: 63, startYear: 2006 },
    { name: 'Magi', publisher: 'Viz', maxIssue: 37, startYear: 2009 },
    { name: 'Soul Eater', publisher: 'Yen Press', maxIssue: 25, startYear: 2003 },
    { name: 'Blue Exorcist', publisher: 'Viz', maxIssue: 29, startYear: 2009 },
    { name: 'D.Gray-man', publisher: 'Viz', maxIssue: 28, startYear: 2004 },
    { name: 'Toriko', publisher: 'Viz', maxIssue: 43, startYear: 2008 },
    { name: 'Claymore', publisher: 'Viz', maxIssue: 27, startYear: 2001 },
    { name: 'Gantz', publisher: 'Dark Horse', maxIssue: 37, startYear: 2000 },
    { name: 'Parasyte', publisher: 'Kodansha', maxIssue: 8, startYear: 1988 },
    { name: 'Neon Genesis Evangelion', publisher: 'Viz', maxIssue: 14, startYear: 1994 },
    { name: 'Sailor Moon', publisher: 'Kodansha', maxIssue: 12, startYear: 1991 },
    { name: 'Cardcaptor Sakura', publisher: 'Dark Horse', maxIssue: 12, startYear: 1996 },
    { name: 'Fruits Basket', publisher: 'Tokyopop', maxIssue: 23, startYear: 1998 },
    { name: 'Ouran High School Host Club', publisher: 'Viz', maxIssue: 18, startYear: 2002 },
    { name: 'Nana', publisher: 'Viz', maxIssue: 21, startYear: 2000 },
    { name: 'Skip Beat', publisher: 'Viz', maxIssue: 49, startYear: 2002 },
    { name: 'Kimi ni Todoke', publisher: 'Viz', maxIssue: 30, startYear: 2005 },
    { name: 'Yotsuba', publisher: 'Yen Press', maxIssue: 15, startYear: 2003 },
    { name: 'Azumanga Daioh', publisher: 'Yen Press', maxIssue: 4, startYear: 1999 },
    { name: 'Cromartie High School', publisher: 'ADV', maxIssue: 17, startYear: 2001 },
    { name: 'GTO Great Teacher Onizuka', publisher: 'Tokyopop', maxIssue: 25, startYear: 1997 },
    { name: 'Initial D', publisher: 'Tokyopop', maxIssue: 48, startYear: 1995 },
    { name: 'Eyeshield 21', publisher: 'Viz', maxIssue: 37, startYear: 2002 },
    { name: 'Kuroko\'s Basketball', publisher: 'Viz', maxIssue: 30, startYear: 2008 },
    { name: 'Prince of Tennis', publisher: 'Viz', maxIssue: 42, startYear: 1999 },
    { name: 'Captain Tsubasa', publisher: 'Viz', maxIssue: 37, startYear: 1981 },
    { name: 'Ace of Diamond', publisher: 'Kodansha', maxIssue: 47, startYear: 2006 },
  ];
  
  for (const s of MEGA_SERIES) {
    discovered.push({
      name: s.name,
      slug: `seed-${slugify(s.name)}`,
      publisher: s.publisher,
      source: 'seed-hardcoded',
      maxIssue: s.maxIssue,
      startYear: s.startYear,
      priority: 2,
    });
  }
  
  console.log(`[DISCOVERY] ${discovered.length} hardcoded seed series added`);
  return discovered;
}

async function persistDiscoveries(series: DiscoveredSeries[]): Promise<number> {
  let inserted = 0;
  
  for (const s of series) {
    try {
      const result = await pool.query(
        `INSERT INTO discovered_series (name, slug, publisher, source, max_issue, start_year, priority)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (slug) DO NOTHING
         RETURNING id`,
        [s.name, s.slug, s.publisher, s.source, s.maxIssue, s.startYear, s.priority]
      );
      if (result.rows.length > 0) inserted++;
    } catch {}
  }
  
  return inserted;
}

async function main() {
  console.log('='.repeat(70));
  console.log('  SERIES DISCOVERY ENGINE — Building the world\'s most complete catalog');
  console.log('='.repeat(70));
  
  const allDiscovered: DiscoveredSeries[] = [];
  
  const [pcSeries, seedSeries, dbSeries] = await Promise.all([
    discoverFromPriceCharting(),
    seedHardcodedSeries(),
    discoverFromDatabase(),
  ]);
  
  allDiscovered.push(...pcSeries, ...seedSeries, ...dbSeries);
  
  const SKIP_SLOW = process.argv.includes('--fast');
  if (!SKIP_SLOW) {
    const pcApiSeries = await discoverFromPCSearch();
    allDiscovered.push(...pcApiSeries);
    
    const gcSeries = await discoverFromGoCollectScrape();
    allDiscovered.push(...gcSeries);
  } else {
    console.log('[DISCOVERY] --fast mode: skipping slow API/scrape sources');
  }
  
  const dedupMap = new Map<string, DiscoveredSeries>();
  for (const s of allDiscovered) {
    const key = slugify(s.name);
    if (!dedupMap.has(key) || s.priority < (dedupMap.get(key)?.priority || 99)) {
      dedupMap.set(key, s);
    }
  }
  
  const unique = [...dedupMap.values()];
  console.log(`\n[DISCOVERY] Total unique series discovered: ${unique.length}`);
  
  const inserted = await persistDiscoveries(unique);
  
  const totalResult = await pool.query('SELECT COUNT(*) FROM discovered_series');
  const totalInDB = totalResult.rows[0].count;
  
  console.log(`[DISCOVERY] New series added: ${inserted}`);
  console.log(`[DISCOVERY] Total series in registry: ${totalInDB}`);
  
  const bySource = await pool.query(`
    SELECT source, COUNT(*) as count 
    FROM discovered_series 
    GROUP BY source 
    ORDER BY count DESC
  `);
  console.log('\n[DISCOVERY] Series by source:');
  for (const row of bySource.rows) {
    console.log(`  ${row.source}: ${row.count}`);
  }
  
  const byPublisher = await pool.query(`
    SELECT publisher, COUNT(*) as count 
    FROM discovered_series 
    GROUP BY publisher 
    ORDER BY count DESC
    LIMIT 20
  `);
  console.log('\n[DISCOVERY] Top publishers:');
  for (const row of byPublisher.rows) {
    console.log(`  ${row.publisher}: ${row.count}`);
  }
  
  const totalIssues = await pool.query('SELECT SUM(max_issue) FROM discovered_series');
  console.log(`\n[DISCOVERY] Total estimated issues across all series: ${totalIssues.rows[0].sum}`);
  
  console.log('\n' + '='.repeat(70));
  console.log('  DISCOVERY COMPLETE');
  console.log('='.repeat(70));
  
  await pool.end();
}

main().catch(console.error);
