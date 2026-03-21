import * as cheerio from 'cheerio';
import { CoverCandidate, CoverSource, SourceDefinition, PricingEntry } from '../types.js';

const API_TOKEN = process.env.PRICECHARTING_API_TOKEN || '';

const SEARCH_QUERIES = [
  'amazing spider-man', 'batman', 'x-men', 'superman', 'wolverine',
  'avengers', 'justice league', 'fantastic four', 'flash', 'iron man',
  'captain america', 'green lantern', 'daredevil', 'hulk', 'thor',
  'wonder woman', 'spawn', 'walking dead', 'saga', 'invincible',
  'action comics', 'detective comics', 'new mutants', 'teen titans',
  'punisher', 'venom', 'deadpool', 'moon knight', 'ghost rider',
  'silver surfer', 'swamp thing', 'sandman', 'watchmen', 'preacher',
  'hellboy', 'sin city', 'star wars', 'transformers', 'sonic',
  'archie', 'teenage mutant ninja turtles', 'conan', 'savage dragon',
  'bone', 'usagi yojimbo', 'cerebus', 'elfquest', 'love and rockets',
  'strangers in paradise', 'maus', 'persepolis', 'black panther',
  'ms marvel', 'miles morales', 'harley quinn', 'batgirl', 'nightwing',
  'aquaman', 'shazam', 'doom patrol', 'animal man', 'jonah hex',
  'hellblazer', 'lucifer', 'fables', 'y the last man', 'transmetropolitan',
  'planetary', 'authority', 'gen13', 'witchblade', 'darkness',
  'savage she-hulk', 'power man', 'iron fist', 'luke cage', 'nova',
  'guardians of the galaxy', 'eternals', 'inhumans', 'black bolt',
  'doctor strange', 'scarlet witch', 'vision', 'ant-man', 'wasp',
  'hawkeye', 'black widow', 'war machine', 'falcon', 'winter soldier',
  'namor', 'blade', 'morbius', 'ghost rider', 'power pack',
  'new warriors', 'thunderbolts', 'young avengers', 'runaways',
  'champions', 'secret warriors', 'agents of shield', 'nick fury',
  'uncanny x-men', 'astonishing x-men', 'all-new x-men', 'house of x',
  'giant-size x-men', 'x-force', 'x-factor', 'excalibur', 'gambit',
  'cable', 'bishop', 'jubilee', 'storm', 'rogue', 'mystique',
  'nightcrawler', 'colossus', 'psylocke', 'jean grey', 'cyclops',
  'magneto', 'apocalypse', 'thanos', 'galactus', 'doom',
  'absolute batman', 'ultimate spider-man 2024', 'amazing fantasy',
  'tales of suspense', 'journey into mystery', 'tales to astonish',
  'strange tales', 'incredible hulk', 'brave and the bold',
  'showcase', 'adventure comics', 'all star comics', 'sensation comics',
  'more fun comics', 'whiz comics', 'captain marvel adventures',
  'marvel comics', 'marvel mystery comics', 'human torch',
  'sub-mariner', 'all winners', 'all select', 'young allies',
  'miss america', 'all american comics', 'green lantern 1941',
  'flash comics', 'comic cavalcade', 'world finest',
  'superboy', 'jimmy olsen', 'lois lane', 'metal men',
  'doom patrol', 'challengers of the unknown', 'blackhawk',
  'sgt rock', 'gi combat', 'weird war tales',
  'house of mystery', 'house of secrets', 'vault of horror',
  'tales from the crypt', 'haunt of fear', 'weird science',
  'weird fantasy', 'crime suspenstories', 'shock suspenstories',
  'mad magazine', 'classic illustrated', 'richie rich',
  'casper', 'little lulu', 'dennis the menace', 'peanuts',
  'garfield', 'calvin and hobbes', 'far side', 'dilbert',
];

let queryIndex = 0;

export class PriceChartingSource implements CoverSource {
  definition: SourceDefinition = {
    id: 'pricecharting',
    name: 'PriceCharting',
    type: 'api+scrape',
    baseUrl: 'https://www.pricecharting.com',
    enabled: true,
    priority: 80,
    config: { rateLimit: 3000 },
  };

  getName(): string {
    return 'PriceCharting';
  }

  async discover(batchSize: number, _offset: number): Promise<CoverCandidate[]> {
    const candidates: CoverCandidate[] = [];
    const query = SEARCH_QUERIES[queryIndex % SEARCH_QUERIES.length];
    queryIndex++;

    try {
      const products = await this.searchApi(query);
      for (const product of products.slice(0, batchSize)) {
        const candidate = await this.processProduct(product);
        if (candidate) candidates.push(candidate);
        await sleep(1500);
      }
    } catch (err: any) {
      console.error(`[PC] Search failed for "${query}": ${err.message}`);
    }

    return candidates;
  }

  private async searchApi(query: string): Promise<any[]> {
    const url = `https://www.pricecharting.com/api/products?t=${API_TOKEN}&q=${encodeURIComponent(query)}&type=comic-books`;
    const response = await fetch(url, {
      headers: { 'User-Agent': 'PanelProfits-Ingestion/1.0', Accept: 'application/json' },
    });
    if (!response.ok) throw new Error(`API ${response.status}`);
    const data = await response.json();
    return data.products || [];
  }

  private async processProduct(product: any): Promise<CoverCandidate | null> {
    const name = product['product-name'] || '';
    const consoleName = product['console-name'] || '';

    const parsed = this.parseProductName(name, consoleName);
    if (!parsed) return null;

    const coverUrl = await this.scrapeCoverImage(product.id, name, consoleName);
    if (!coverUrl) return null;

    const pricing = this.extractPricing(product);

    return {
      title: parsed.series,
      issueNumber: parsed.issue,
      publisher: parsed.publisher,
      year: parsed.year,
      variant: parsed.variant,
      imageUrl: coverUrl,
      sourceId: 'pricecharting',
      sourceUrl: `https://www.pricecharting.com/game/${slugify(consoleName)}/${slugify(name)}`,
      pricingData: pricing,
    };
  }

  private parseProductName(name: string, consoleName: string): {
    series: string; issue: string; publisher: string; year: number; variant?: string;
  } | null {
    const seriesMatch = consoleName.match(/^Comic Books\s+(.+)$/i);
    const series = seriesMatch ? seriesMatch[1] : consoleName.replace(/^Comic Books\s*/i, '');

    const issueMatch = name.match(/#(\d+[\w]*)/);
    const issue = issueMatch ? issueMatch[1] : '1';

    const yearMatch = name.match(/\((\d{4})\)/);
    const year = yearMatch ? parseInt(yearMatch[1]) : 0;

    const variantPatterns = [
      /\[([^\]]+)\]/,
      /\(([^)]*variant[^)]*)\)/i,
      /\(([^)]*cover[^)]*)\)/i,
      /\(([^)]*edition[^)]*)\)/i,
    ];
    let variant: string | undefined;
    for (const pat of variantPatterns) {
      const m = name.match(pat);
      if (m) { variant = m[1]; break; }
    }

    const publisher = this.detectPublisher(series, name);

    if (!series || year < 1938 || year > 2025) return null;

    return { series, issue, publisher, year, variant };
  }

  private detectPublisher(series: string, name: string): string {
    const text = `${series} ${name}`.toLowerCase();
    const publishers: [string, string[]][] = [
      ['Marvel', ['marvel', 'spider-man', 'x-men', 'avengers', 'hulk', 'iron man', 'captain america', 'thor', 'fantastic four', 'wolverine', 'deadpool', 'venom', 'daredevil', 'punisher', 'moon knight', 'ms. marvel', 'new mutants', 'silver surfer', 'ghost rider', 'blade']],
      ['DC Comics', ['dc', 'batman', 'superman', 'wonder woman', 'flash', 'green lantern', 'justice league', 'aquaman', 'nightwing', 'action comics', 'detective comics', 'teen titans', 'swamp thing', 'sandman', 'doom patrol', 'harley quinn', 'joker', 'catwoman']],
      ['Image Comics', ['image', 'spawn', 'walking dead', 'invincible', 'saga', 'savage dragon', 'radiant black', 'king spawn', 'gunslinger spawn']],
      ['Dark Horse', ['dark horse', 'hellboy', 'sin city', 'conan', 'bprd', 'umbrella academy']],
      ['IDW', ['idw', 'transformers', 'teenage mutant ninja', 'tmnt', 'sonic', 'g.i. joe', 'star trek']],
      ['BOOM! Studios', ['boom', 'power rangers', 'lumberjanes']],
      ['Dynamite', ['dynamite', 'red sonja', 'vampirella', 'army of darkness']],
      ['Archie', ['archie', 'jughead', 'betty', 'veronica', 'sabrina']],
      ['EC Comics', ['tales from the crypt', 'vault of horror', 'haunt of fear', 'weird science', 'weird fantasy', 'crime suspenstories', 'shock suspenstories']],
      ['Valiant', ['valiant', 'x-o manowar', 'harbinger', 'bloodshot']],
      ['Sergio Bonelli Editore', ['tex willer', 'dylan dog', 'nathan never', 'martin mystere', 'zagor', 'dampyr', 'bonelli']],
      ['Astorina', ['diabolik']],
      ['2000 AD/Rebellion', ['2000 ad', 'judge dredd', 'rogue trooper', 'strontium dog', 'nemesis', 'abc warriors', 'slaine']],
      ['D.C. Thomson', ['beano', 'dandy', 'commando']],
      ['Dupuis', ['spirou', 'gaston', 'lucky luke', 'marsupilami', 'tuniques bleues']],
      ['Dargaud', ['asterix', 'blueberry', 'blake et mortimer', 'largo winch', 'xiii', 'blacksad', 'iznogoud']],
      ['Casterman', ['tintin', 'corto maltese', 'alix', 'lefranc']],
      ['Les Humanoïdes Associés', ['incal', 'metabarons', 'metal hurlant', 'moebius']],
      ['Glénat', ['titeuf', 'lanfeust']],
      ['Le Lombard', ['thorgal', 'yakari']],
      ['Soleil', ['lanfeust', 'troy']],
      ['Editorial Bruguera', ['mortadelo', 'capitan trueno', 'zipi y zape', 'super lopez']],
      ['Ediciones de la Flor', ['mafalda']],
      ['Editorial Frontera', ['eternauta']],
      ['Mauricio de Sousa', ['turma da monica', 'cebolinha', 'cascao', 'magali']],
      ['Promotora K', ['kaliman']],
      ['Editorial Vid', ['memin pinguin']],
      ['Raj Comics', ['nagraj', 'dhruva', 'doga', 'parmanu']],
      ['Diamond Comics', ['chacha chaudhary']],
      ['Naver Webtoon', ['tower of god', 'noblesse', 'god of high school', 'lookism']],
      ['Shueisha', ['jojo', 'slam dunk', 'fist of the north star', 'dragon ball', 'naruto', 'one piece', 'bleach', 'hunter x hunter', 'yu-gi-oh', 'death note', 'chainsaw man', 'jujutsu kaisen', 'spy x family', 'my hero academia']],
      ['Kodansha', ['initial d', 'vagabond', 'parasyte', 'akira', 'ghost in the shell', 'blade of the immortal', 'attack on titan', 'fairy tail']],
      ['Shogakukan', ['detective conan', 'doraemon', 'golgo 13', 'ranma', 'urusei yatsura', 'inuyasha', 'monster', '20th century boys']],
      ['Square Enix', ['fullmetal alchemist', 'soul eater', 'black butler', 'pandora hearts']],
      ['Hakusensha', ['berserk', 'claymore']],
      ['Egmont', ['donald duck', 'bamse', 'pondus', 'nemi']],
      ['Panini Comics', ['panini']],
      ['Frew Publications', ['phantom']],
    ];
    for (const [pub, keywords] of publishers) {
      if (keywords.some((k) => text.includes(k))) return pub;
    }
    return 'Independent';
  }

  private async scrapeCoverImage(productId: string, name: string, consoleName: string): Promise<string | null> {
    try {
      const slug = slugify(name);
      const consoleSlug = slugify(consoleName);
      const url = `https://www.pricecharting.com/game/${consoleSlug}/${slug}`;

      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml',
        },
      });

      if (!response.ok) return null;

      const html = await response.text();
      const $ = cheerio.load(html);

      const selectors = [
        '#product_image img',
        '.product-image img',
        '#game_image',
        '.cover img',
        'img[src*="pricecharting.com/game"]',
        'img[src*="images.pricecharting"]',
        '#main img[src*="comic"]',
      ];

      for (const sel of selectors) {
        const img = $(sel).first();
        const src = img.attr('src') || img.attr('data-src');
        if (src && !src.includes('placeholder') && !src.includes('no-image') && !src.includes('loading')) {
          const fullUrl = src.startsWith('http') ? src : `https://www.pricecharting.com${src}`;
          return fullUrl;
        }
      }

      return null;
    } catch {
      return null;
    }
  }

  private extractPricing(product: any): PricingEntry[] {
    const entries: PricingEntry[] = [];
    const gradeMap: [string, string][] = [
      ['loose-price', 'RAW'],
      ['condition-17-price', '4.0'],
      ['condition-18-price', '6.0'],
      ['condition-19-price', '8.0'],
      ['condition-20-price', '9.2'],
      ['condition-21-price', '9.8'],
    ];

    for (const [key, grade] of gradeMap) {
      const val = product[key];
      if (val && val > 0) {
        entries.push({
          grade,
          price: val / 100,
          source: 'pricecharting',
          salesVolume: product['sales-volume'] ? parseInt(product['sales-volume']) : undefined,
        });
      }
    }
    return entries;
  }
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
