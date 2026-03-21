/**
 * Comprehensive Comic Catalog Service
 * 
 * AI-Powered systematic cataloging of ALL comic publishers from 1938 to present.
 * Uses OpenRouter AI models to research, verify, and catalog comics.
 * 
 * Scope:
 * - Golden Age (1938-1956): DC, Timely/Atlas, Fawcett, Quality, etc.
 * - Silver Age (1956-1970): DC, Marvel, Charlton, Dell, Gold Key
 * - Bronze Age (1970-1985): DC, Marvel, Warren, Pacific, First
 * - Copper Age (1985-1991): DC, Marvel, Dark Horse, First, Comico
 * - Modern Age (1991-present): DC, Marvel, Image, Dark Horse, Valiant, IDW, Boom, etc.
 * 
 * Each comic tracked with:
 * - Graded/ungraded status
 * - Variant/non-variant classification
 * - FMV estimates by grade
 * - Census data estimates
 * - Key issue status
 */

// NEON DISABLED
import OpenAI from 'openai';

const sql = dbPool;

const openrouter = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
  apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || '',
});

const MODELS = {
  fast: 'meta-llama/llama-3.3-70b-instruct',
  reasoning: 'anthropic/claude-3.5-sonnet',  // More reliable JSON output
  balanced: 'anthropic/claude-3.5-sonnet',
};

interface CatalogProgress {
  publisher: string;
  era: string;
  seriesProcessed: number;
  totalSeries: number;
  issuesProcessed: number;
  totalIssues: number;
  lastSeriesName: string;
  lastIssueNumber: string;
  startedAt: Date;
  lastUpdatedAt: Date;
  status: 'pending' | 'in_progress' | 'completed' | 'paused' | 'error';
  errorMessage?: string;
}

interface SeriesCatalog {
  seriesName: string;
  publisher: string;
  startYear: number;
  endYear: number | null;
  totalIssues: number;
  era: string;
  issues: IssueCatalog[];
}

interface IssueCatalog {
  issueNumber: string;
  publishDate: string;
  publishYear: number;
  coverPrice: string;
  isKey: boolean;
  keyTier?: 'grail' | 'mega_key' | 'major_key' | 'minor_key';
  keyScore?: number;
  keyReasons?: string[];
  firstAppearances?: string[];
  significantEvents?: string[];
  estimatedRawFmv: number;
  estimated98Fmv: number;
  estimated96Fmv: number;
  estimated94Fmv: number;
  estimatedPrintRun: number;
  estimatedCensusTotal: number;
  census98Population?: number;
  census96Population?: number;
  fmvSource?: string;
  lastSaleDate?: string;
  hasVariants: boolean;
  variants?: VariantCatalog[];
}

interface VariantCatalog {
  variantType: string;
  variantName: string;
  ratio?: string;
  estimatedRawFmv: number;
  estimated98Fmv: number;
  census98Population?: number;
  scarcityRating: 'extremely_rare' | 'very_rare' | 'rare' | 'scarce' | 'uncommon' | 'common';
  fmvSource?: string;
}

const PUBLISHER_CATALOG = {
  // Major Publishers
  'Marvel': {
    eras: ['Golden', 'Silver', 'Bronze', 'Copper', 'Modern'],
    startYear: 1939,
    aliases: ['Timely Comics', 'Atlas Comics', 'Marvel Comics Group'],
    majorSeries: [
      'Amazing Spider-Man', 'Uncanny X-Men', 'Avengers', 'Fantastic Four', 
      'Incredible Hulk', 'Iron Man', 'Thor', 'Captain America', 'Daredevil',
      'Amazing Fantasy', 'Tales of Suspense', 'Tales to Astonish', 'Journey Into Mystery',
      'X-Men', 'New Mutants', 'Wolverine', 'X-Factor', 'X-Force', 'Excalibur',
      'Spider-Man', 'Web of Spider-Man', 'Spectacular Spider-Man', 'Ultimate Spider-Man',
      'Venom', 'Carnage', 'Ghost Rider', 'Punisher', 'Moon Knight', 'Blade',
      'Doctor Strange', 'Silver Surfer', 'Black Panther', 'Captain Marvel',
      'Ms. Marvel', 'She-Hulk', 'Defenders', 'Champions', 'Alpha Flight',
      'Power Pack', 'Cloak and Dagger', 'New Warriors', 'Thunderbolts',
      'Secret Wars', 'Infinity Gauntlet', 'Civil War', 'House of M',
      'Marvel Team-Up', 'Marvel Two-In-One', 'What If...?'
    ]
  },
  'DC': {
    eras: ['Golden', 'Silver', 'Bronze', 'Copper', 'Modern'],
    startYear: 1938,
    aliases: ['National Comics', 'Detective Comics Inc.', 'DC Comics'],
    majorSeries: [
      'Action Comics', 'Detective Comics', 'Batman', 'Superman', 'Wonder Woman',
      'Justice League of America', 'The Flash', 'Green Lantern', 'Aquaman',
      'Green Arrow', 'Teen Titans', 'New Teen Titans', 'Legion of Super-Heroes',
      'Superboy', 'Supergirl', 'World\'s Finest', 'Brave and the Bold',
      'Showcase', 'Adventure Comics', 'All-Star Comics', 'Justice Society',
      'Swamp Thing', 'Sandman', 'Hellblazer', 'Preacher', 'Doom Patrol',
      'Suicide Squad', 'Nightwing', 'Robin', 'Batgirl', 'Birds of Prey',
      'Catwoman', 'Harley Quinn', 'Joker', 'Batman: Legends of the Dark Knight',
      'Superman: Man of Steel', 'Action Comics Weekly', 'Crisis on Infinite Earths',
      'Infinite Crisis', 'Final Crisis', 'Blackest Night', 'Flashpoint',
      'New 52', 'Rebirth', 'Dark Nights: Metal', 'Death Metal'
    ]
  },
  'Image': {
    eras: ['Copper', 'Modern'],
    startYear: 1992,
    aliases: ['Image Comics'],
    majorSeries: [
      'Spawn', 'Savage Dragon', 'Youngblood', 'WildC.A.T.s', 'Cyberforce',
      'The Darkness', 'Witchblade', 'Gen13', 'Stormwatch', 'The Authority',
      'Walking Dead', 'Invincible', 'Saga', 'Chew', 'Sex Criminals',
      'East of West', 'Paper Girls', 'Monstress', 'Die', 'Wytches',
      'Southern Bastards', 'Low', 'Deadly Class', 'Black Science', 'Descender',
      'Birthright', 'Nailbiter', 'Outcast', 'Manifest Destiny', 'Rat Queens',
      'Lazarus', 'Pretty Deadly', 'Rumble', 'Kill or Be Killed', 'Criminal'
    ]
  },
  'Dark Horse': {
    eras: ['Copper', 'Modern'],
    startYear: 1986,
    aliases: ['Dark Horse Comics'],
    majorSeries: [
      'Hellboy', 'B.P.R.D.', 'Sin City', 'The Mask', '300', 'Aliens',
      'Predator', 'Aliens vs. Predator', 'Terminator', 'Star Wars',
      'Buffy the Vampire Slayer', 'Conan', 'Usagi Yojimbo', 'Concrete',
      'The Goon', 'Umbrella Academy', 'Black Hammer', 'Empowered',
      'Fear Agent', 'Baltimore', 'Abe Sapien', 'Lobster Johnson',
      'American Vampire', 'Fatale', 'Mind MGMT', 'Harrow County'
    ]
  },
  'Valiant': {
    eras: ['Copper', 'Modern'],
    startYear: 1991,
    aliases: ['Valiant Comics', 'Acclaim Comics', 'Valiant Entertainment'],
    majorSeries: [
      'X-O Manowar', 'Harbinger', 'Bloodshot', 'Shadowman', 'Rai',
      'Archer & Armstrong', 'Eternal Warrior', 'Ninjak', 'Magnus Robot Fighter',
      'Solar Man of the Atom', 'Turok Dinosaur Hunter', 'Unity', 'Divinity',
      'Faith', 'Quantum and Woody', 'Ivar Timewalker', 'Book of Death'
    ]
  },
  'IDW': {
    eras: ['Modern'],
    startYear: 2000,
    aliases: ['IDW Publishing', 'Idea and Design Works'],
    majorSeries: [
      'Transformers', 'G.I. Joe', 'Teenage Mutant Ninja Turtles', 'Ghostbusters',
      'Star Trek', 'Doctor Who', 'My Little Pony', 'Sonic the Hedgehog',
      'Locke & Key', '30 Days of Night', 'The Crow', 'Godzilla',
      'Angel', 'Orphan Black', 'Wynonna Earp', 'Back to the Future'
    ]
  },
  'Boom Studios': {
    eras: ['Modern'],
    startYear: 2005,
    aliases: ['Boom! Studios', 'BOOM! Studios'],
    majorSeries: [
      'Lumberjanes', 'Giant Days', 'Power Rangers', 'Buffy the Vampire Slayer',
      'Once & Future', 'Something is Killing the Children', 'Mouse Guard',
      'Adventure Time', 'Regular Show', 'Steven Universe', 'Irredeemable',
      'Incorruptible', 'Day Men', 'The Woods', 'Memetic', 'Cognetic'
    ]
  },
  'Archie': {
    eras: ['Golden', 'Silver', 'Bronze', 'Copper', 'Modern'],
    startYear: 1941,
    aliases: ['Archie Comics', 'MLJ Comics', 'Radio Comics'],
    majorSeries: [
      'Archie', 'Pep Comics', 'Jughead', 'Betty and Veronica', 'Sabrina',
      'Josie and the Pussycats', 'Afterlife with Archie', 'Chilling Adventures of Sabrina',
      'The Shield', 'The Black Hood', 'The Mighty Crusaders', 'Sonic the Hedgehog'
    ]
  },
  'EC Comics': {
    eras: ['Golden'],
    startYear: 1944,
    endYear: 1956,
    aliases: ['Entertaining Comics', 'Educational Comics'],
    majorSeries: [
      'Tales from the Crypt', 'The Vault of Horror', 'The Haunt of Fear',
      'Weird Science', 'Weird Fantasy', 'Shock SuspenStories', 'Crime SuspenStories',
      'Frontline Combat', 'Two-Fisted Tales', 'MAD', 'Panic', 'Impact'
    ]
  },
  'Charlton': {
    eras: ['Silver', 'Bronze'],
    startYear: 1946,
    endYear: 1986,
    aliases: ['Charlton Comics'],
    majorSeries: [
      'Blue Beetle', 'Captain Atom', 'The Question', 'Peacemaker', 'Nightshade',
      'E-Man', 'Judomaster', 'Thunderbolt', 'Sarge Steel', 'Son of Vulcan'
    ]
  },
  'Gold Key': {
    eras: ['Silver', 'Bronze'],
    startYear: 1962,
    endYear: 1984,
    aliases: ['Gold Key Comics', 'Western Publishing'],
    majorSeries: [
      'Magnus Robot Fighter', 'Doctor Solar', 'Turok Son of Stone'
    ]
  },
  'Fawcett': {
    eras: ['Golden'],
    startYear: 1939,
    endYear: 1953,
    aliases: ['Fawcett Comics', 'Fawcett Publications'],
    majorSeries: [
      'Whiz Comics', 'Captain Marvel Adventures', 'The Marvel Family',
      'Captain Marvel Jr.', 'Mary Marvel', 'Master Comics', 'Wow Comics'
    ]
  },
  'Quality': {
    eras: ['Golden'],
    startYear: 1939,
    endYear: 1956,
    aliases: ['Quality Comics'],
    majorSeries: [
      'Plastic Man', 'Blackhawk', 'The Spirit', 'Doll Man', 'Uncle Sam',
      'The Ray', 'Phantom Lady', 'Human Bomb', 'Black Condor'
    ]
  },
  'Pacific': {
    eras: ['Bronze', 'Copper'],
    startYear: 1981,
    endYear: 1984,
    aliases: ['Pacific Comics'],
    majorSeries: [
      'Captain Victory', 'Silver Star', 'Rocketeer', 'Groo the Wanderer',
      'Ms. Mystic', 'Elric', 'Alien Worlds', 'Vanguard Illustrated'
    ]
  },
  'First': {
    eras: ['Bronze', 'Copper'],
    startYear: 1983,
    endYear: 1991,
    aliases: ['First Comics'],
    majorSeries: [
      'American Flagg!', 'Nexus', 'Badger', 'Grimjack', 'Jon Sable Freelance',
      'E-Man', 'Whisper', 'Dynamo Joe', 'Shatter', 'Sable'
    ]
  },
  'Eclipse': {
    eras: ['Bronze', 'Copper'],
    startYear: 1977,
    endYear: 1994,
    aliases: ['Eclipse Comics', 'Eclipse Enterprises'],
    majorSeries: [
      'Miracleman', 'Scout', 'The DNAgents', 'Ms. Tree', 'Aztec Ace',
      'Zot!', 'Alien Encounters', 'Total Eclipse'
    ]
  },
  'Comico': {
    eras: ['Bronze', 'Copper'],
    startYear: 1982,
    endYear: 1990,
    aliases: ['Comico Comics', 'Comico The Comic Company'],
    majorSeries: [
      'Grendel', 'Mage', 'Elementals', 'Robotech', 'Justice Machine',
      'E-Man', 'Maze Agency', 'Johnny Quest'
    ]
  },
  'Dynamite': {
    eras: ['Modern'],
    startYear: 2005,
    aliases: ['Dynamite Entertainment'],
    majorSeries: [
      'The Boys', 'Red Sonja', 'Vampirella', 'Green Hornet', 'The Shadow',
      'Doc Savage', 'Flash Gordon', 'Lone Ranger', 'Battlestar Galactica',
      'Army of Darkness', 'Project Superpowers'
    ]
  },
  'Oni Press': {
    eras: ['Modern'],
    startYear: 1997,
    aliases: ['Oni Press'],
    majorSeries: [
      'Scott Pilgrim', 'The Sixth Gun', 'Letter 44', 'Rick and Morty',
      'Invader Zim', 'Wet Moon', 'Queen & Country', 'Whiteout'
    ]
  },
  'AfterShock': {
    eras: ['Modern'],
    startYear: 2015,
    aliases: ['AfterShock Comics'],
    majorSeries: [
      'Animosity', 'Babyteeth', 'Insexts', 'Rough Riders', 'Super Zero',
      'Black-Eyed Kids', 'Dreaming Eagles', 'Pestilence'
    ]
  },
  'AWA': {
    eras: ['Modern'],
    startYear: 2020,
    aliases: ['Artists, Writers & Artisans', 'AWA Studios'],
    majorSeries: [
      'The Resistance', 'Year Zero', 'Archangel 8', 'Bad Mother',
      'Hotell', 'Red Border', 'Devil\'s Highway'
    ]
  },
  // Foreign Publishers
  'Manga (Japan)': {
    eras: ['Silver', 'Bronze', 'Copper', 'Modern'],
    startYear: 1959,
    aliases: ['Shonen Jump', 'Kodansha', 'Shueisha', 'Viz Media'],
    majorSeries: [
      'Dragon Ball', 'One Piece', 'Naruto', 'Bleach', 'My Hero Academia',
      'Attack on Titan', 'Death Note', 'Fullmetal Alchemist', 'Demon Slayer',
      'Jujutsu Kaisen', 'Chainsaw Man', 'One Punch Man', 'Tokyo Ghoul',
      'Hunter x Hunter', 'Yu Yu Hakusho', 'Sailor Moon', 'Akira',
      'Ghost in the Shell', 'Berserk', 'Vagabond', 'Vinland Saga'
    ]
  },
  '2000 AD (UK)': {
    eras: ['Bronze', 'Copper', 'Modern'],
    startYear: 1977,
    aliases: ['2000 AD', 'IPC Media', 'Rebellion'],
    majorSeries: [
      'Judge Dredd', 'Slaine', 'Rogue Trooper', 'Nemesis the Warlock',
      'ABC Warriors', 'Strontium Dog', 'Durham Red', 'Nikolai Dante',
      'Button Man', 'Halo Jones', 'Zenith', 'Shakara'
    ]
  },
  'Titan Comics (UK)': {
    eras: ['Copper', 'Modern'],
    startYear: 1981,
    aliases: ['Titan Publishing', 'Titan Books'],
    majorSeries: [
      'Doctor Who', 'Torchwood', 'Rivers of London', 'Tank Girl',
      'Blade Runner', 'Conan', 'Aliens', 'Predator', 'Life is Strange'
    ]
  },
  'Panini (Italy/Europe)': {
    eras: ['Bronze', 'Copper', 'Modern'],
    startYear: 1961,
    aliases: ['Panini Comics', 'Panini Publishing'],
    majorSeries: [
      'Dylan Dog', 'Tex Willer', 'Nathan Never', 'Zagor', 'Diabolik',
      'Martin Mystere', 'Dampyr', 'Brendon', 'Dragonero'
    ]
  },
  'Editions Dargaud (France)': {
    eras: ['Golden', 'Silver', 'Bronze', 'Copper', 'Modern'],
    startYear: 1936,
    aliases: ['Dargaud', 'Pilote', 'Franco-Belgian Comics'],
    majorSeries: [
      'Asterix', 'Tintin', 'Lucky Luke', 'Blueberry', 'Valérian',
      'Blacksad', 'Thorgal', 'XIII', 'Largo Winch', 'Blake and Mortimer'
    ]
  },
  'Glenat (France)': {
    eras: ['Bronze', 'Copper', 'Modern'],
    startYear: 1969,
    aliases: ['Editions Glenat'],
    majorSeries: [
      'Lanfeust of Troy', 'Trolls de Troy', 'Arleston Fantasy Series',
      'Marlysa', 'Universal War One', 'Block 109'
    ]
  },
  'Bonelli (Italy)': {
    eras: ['Golden', 'Silver', 'Bronze', 'Copper', 'Modern'],
    startYear: 1941,
    aliases: ['Sergio Bonelli Editore'],
    majorSeries: [
      'Tex', 'Dylan Dog', 'Nathan Never', 'Martin Mystere', 'Julia',
      'Dampyr', 'Zagor', 'Mister No', 'Brendon', 'Dragonero'
    ]
  },
  'Korean Manhwa': {
    eras: ['Copper', 'Modern'],
    startYear: 1988,
    aliases: ['Webtoon', 'Lezhin', 'Kakao Page'],
    majorSeries: [
      'Solo Leveling', 'Tower of God', 'Noblesse', 'The Breaker',
      'God of High School', 'Sweet Home', 'Bastard', 'Lookism',
      'True Beauty', 'Omniscient Reader'
    ]
  },
  'Chinese Manhua': {
    eras: ['Modern'],
    startYear: 2000,
    aliases: ['Bilibili Comics', 'Tencent Comics', 'Kuaikan'],
    majorSeries: [
      'The King\'s Avatar', 'Soul Land', 'Battle Through the Heavens',
      'Martial Peak', 'Tales of Demons and Gods', 'Apotheosis',
      'The Great Ruler', 'Douluo Dalu', 'Star Martial God Technique'
    ]
  }
};

const ERAS = {
  'Golden': { start: 1938, end: 1956 },
  'Silver': { start: 1956, end: 1970 },
  'Bronze': { start: 1970, end: 1985 },
  'Copper': { start: 1985, end: 1991 },
  'Modern': { start: 1991, end: new Date().getFullYear() }
};

export class ComprehensiveCatalogService {
  private progressCache: Map<string, CatalogProgress> = new Map();

  async callOpenRouter(
    messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
    model: string = MODELS.reasoning,
    maxTokens: number = 8192
  ): Promise<string> {
    console.log(`[CatalogAI] Calling ${model} with ${maxTokens} max tokens...`);
    const startTime = Date.now();
    
    const response = await openrouter.chat.completions.create({
      model,
      messages,
      temperature: 0.2,
      max_tokens: maxTokens,
    });

    const elapsed = (Date.now() - startTime) / 1000;
    console.log(`[CatalogAI] Response received in ${elapsed.toFixed(1)}s`);
    
    return response.choices[0]?.message?.content || '';
  }

  async getPublisherCatalog(): Promise<typeof PUBLISHER_CATALOG> {
    return PUBLISHER_CATALOG;
  }

  async getEras(): Promise<typeof ERAS> {
    return ERAS;
  }

  async getCatalogProgress(publisher: string, era: string): Promise<CatalogProgress | null> {
    const key = `${publisher}-${era}`;
    
    const result = await sql`
      SELECT * FROM catalog_progress 
      WHERE publisher = ${publisher} AND era = ${era}
      LIMIT 1
    `;
    
    if (result.length > 0) {
      return result[0] as unknown as CatalogProgress;
    }
    
    return null;
  }

  async initializeCatalogProgress(publisher: string, era: string): Promise<void> {
    const publisherData = PUBLISHER_CATALOG[publisher as keyof typeof PUBLISHER_CATALOG];
    if (!publisherData) {
      throw new Error(`Unknown publisher: ${publisher}`);
    }

    await sql`
      INSERT INTO catalog_progress (
        publisher, era, series_processed, total_series, 
        issues_processed, total_issues, last_series_name, 
        last_issue_number, started_at, last_updated_at, status
      ) VALUES (
        ${publisher}, ${era}, 0, ${publisherData.majorSeries.length},
        0, 0, '', '', NOW(), NOW(), 'pending'
      )
      ON CONFLICT (publisher, era) DO NOTHING
    `;
  }

  async researchCompleteRun(
    seriesName: string,
    publisher: string,
    era: string,
    issueStart: number = 1,
    issueEnd: number = 10
  ): Promise<SeriesCatalog | null> {
    const eraData = ERAS[era as keyof typeof ERAS];
    if (!eraData) {
      throw new Error(`Unknown era: ${era}`);
    }

    const prompt = `List issues #${issueStart}-${issueEnd} of "${seriesName}" by ${publisher} from ${era} Age (${eraData.start}-${eraData.end}).

If series didn't exist in this era, return: {"s":"${seriesName}","p":"${publisher}","e":"${era}","i":[]}

Return compact JSON with minimal fields:
{"s":"${seriesName}","p":"${publisher}","sy":1938,"ey":1956,"e":"${era}","i":[{"n":"1","y":1938,"k":true,"t":"grail","r":["First Superman"],"rv":500000,"g8":3500000},{"n":"2","y":1938,"k":false,"rv":5000,"g8":35000}]}

Fields: s=series,p=publisher,sy=startYear,ey=endYear,e=era,i=issues,n=number,y=year,k=isKey,t=keyTier,r=reasons,rv=rawFmv,g8=98Fmv

JSON only, no markdown.`;

    try {
      console.log(`[CompleteRun] ${seriesName} #${issueStart}-${issueEnd}...`);
      const response = await this.callOpenRouter([
        { 
          role: 'system', 
          content: 'Comic historian. Return compact JSON only. Use short field names: s,p,sy,ey,e,i,n,y,k,t,r,rv,g8' 
        },
        { role: 'user', content: prompt }
      ], MODELS.reasoning, 8192);

      let cleaned = response.replace(/```json\n?|\n?```/g, '').trim();
      const jsonStart = cleaned.indexOf('{');
      if (jsonStart > 0) {
        cleaned = cleaned.substring(jsonStart);
      }
      
      let parsed;
      try {
        parsed = JSON.parse(cleaned);
      } catch {
        // Try to find last complete issue object and close the JSON
        const lastCompleteIssue = cleaned.lastIndexOf('},');
        if (lastCompleteIssue > 0) {
          cleaned = cleaned.substring(0, lastCompleteIssue + 1) + ']}';
          try {
            parsed = JSON.parse(cleaned);
            console.log(`[CompleteRun] Recovered ${parsed.i?.length || 0} issues from truncated response`);
          } catch {
            console.log('[CompleteRun] Could not recover truncated JSON');
            return null;
          }
        } else {
          return null;
        }
      }

      // Expand short field names to full names
      const expanded: SeriesCatalog = {
        seriesName: parsed.s || parsed.seriesName || seriesName,
        publisher: parsed.p || parsed.publisher || publisher,
        startYear: parsed.sy || parsed.startYear || eraData.start,
        endYear: parsed.ey || parsed.endYear || eraData.end,
        totalIssues: parsed.i?.length || 0,
        era: parsed.e || parsed.era || era,
        issues: (parsed.i || parsed.issues || []).map((issue: any) => ({
          issueNumber: String(issue.n || issue.issueNumber || ''),
          publishYear: issue.y || issue.publishYear || eraData.start,
          coverPrice: issue.c || issue.coverPrice || '$0.10',
          isKey: issue.k || issue.isKey || false,
          keyTier: issue.t || issue.keyTier,
          keyReasons: issue.r || issue.keyReasons || [],
          estimatedRawFmv: issue.rv || issue.estimatedRawFmv || 50,
          estimated98Fmv: issue.g8 || issue.estimated98Fmv || 200,
          estimated96Fmv: issue.g6 || issue.estimated96Fmv || 100,
          estimated94Fmv: issue.g4 || issue.estimated94Fmv || 75,
          estimatedPrintRun: issue.pr || issue.estimatedPrintRun || 100000,
          estimatedCensusTotal: issue.ct || issue.estimatedCensusTotal || 1000,
          hasVariants: false
        }))
      };

      console.log(`[CompleteRun] Got ${expanded.issues.length} issues for ${seriesName}`);
      return expanded;
    } catch (error) {
      console.error(`[CompleteRun] Error: ${seriesName}:`, error);
      return null;
    }
  }

  async processCompleteRun(
    seriesName: string,
    publisher: string,
    era: string
  ): Promise<{ inserted: number; errors: number }> {
    let totalInserted = 0;
    let totalErrors = 0;

    // ERA-BASED ISSUE LIMITS - prevents generating fake issues
    // These are maximum realistic issue counts per era for superhero series
    const ERA_ISSUE_LIMITS: Record<string, number> = {
      'Golden': 150,  // Golden Age: 1938-1956 (~18 years, monthly = ~216 max, most series shorter)
      'Silver': 200,  // Silver Age: 1956-1970 (~14 years, monthly = ~168, some biweekly)
      'Bronze': 200,  // Bronze Age: 1970-1985 (~15 years)
      'Copper': 150,  // Copper Age: 1985-1991 (~6 years)
      'Modern': 100   // Modern Age: limited runs typically
    };

    // SERIES-SPECIFIC LIMITS for long-running titles
    const SERIES_LIMITS: Record<string, Record<string, number>> = {
      'Action Comics': { 'Golden': 200, 'Silver': 200, 'Bronze': 200 },
      'Detective Comics': { 'Golden': 200, 'Silver': 200, 'Bronze': 200 },
      'Batman': { 'Golden': 150, 'Silver': 200, 'Bronze': 200 },
      'Superman': { 'Golden': 150, 'Silver': 200, 'Bronze': 200 },
      'Amazing Spider-Man': { 'Silver': 150, 'Bronze': 200 },
      'Fantastic Four': { 'Silver': 120, 'Bronze': 150 },
      'Uncanny X-Men': { 'Silver': 70, 'Bronze': 150 },
      'Avengers': { 'Silver': 100, 'Bronze': 150 },
      'Thor': { 'Silver': 150, 'Bronze': 150 },
      'Captain America': { 'Silver': 150, 'Bronze': 150 },
      'Iron Man': { 'Silver': 100, 'Bronze': 150 },
      'Incredible Hulk': { 'Silver': 100, 'Bronze': 150 },
      'Daredevil': { 'Silver': 100, 'Bronze': 150 },
      'Blue Beetle': { 'Silver': 60, 'Bronze': 60 },
      'Captain Atom': { 'Silver': 90, 'Bronze': 60 },
      'Magnus Robot Fighter': { 'Silver': 70, 'Bronze': 50 }
    };

    // Get the maximum issue number for this series/era
    const seriesLimit = SERIES_LIMITS[seriesName]?.[era];
    const eraLimit = ERA_ISSUE_LIMITS[era] || 100;
    const maxIssue = seriesLimit || eraLimit;

    console.log(`[CompleteRun] ${seriesName} (${era}): max issue limit = ${maxIssue}`);

    // Process in batches of 10 issues at a time (compact JSON)
    const batchSize = 10;
    let issueStart = 1;
    let keepGoing = true;
    let emptyBatches = 0;

    while (keepGoing && emptyBatches < 2 && issueStart <= maxIssue) {
      const issueEnd = Math.min(issueStart + batchSize - 1, maxIssue);
      const catalog = await this.researchCompleteRun(seriesName, publisher, era, issueStart, issueEnd);

      if (catalog && catalog.issues && catalog.issues.length > 0) {
        const result = await this.insertSeriesCatalog(catalog);
        totalInserted += result.inserted;
        totalErrors += result.errors;
        console.log(`[CompleteRun] ${seriesName} #${issueStart}-${issueEnd}: ${result.inserted} inserted`);
        emptyBatches = 0;
      } else {
        emptyBatches++;
        console.log(`[CompleteRun] No issues found for ${seriesName} #${issueStart}-${issueEnd}`);
      }

      issueStart += batchSize;
      
      // Stop if we've hit the era limit
      if (issueStart > maxIssue) {
        console.log(`[CompleteRun] ${seriesName}: Reached era limit (${maxIssue}), stopping`);
        break;
      }
      
      // Rate limiting
      await new Promise(resolve => setTimeout(resolve, 3000));
    }

    return { inserted: totalInserted, errors: totalErrors };
  }

  async processPublisherEraComplete(publisher: string, era: string): Promise<{
    seriesProcessed: number;
    issuesInserted: number;
    errors: number;
  }> {
    const publisherData = PUBLISHER_CATALOG[publisher as keyof typeof PUBLISHER_CATALOG];
    if (!publisherData) {
      throw new Error(`Unknown publisher: ${publisher}`);
    }

    if (!publisherData.eras.includes(era)) {
      console.log(`[CompleteRun] ${publisher} did not publish during ${era} Age`);
      return { seriesProcessed: 0, issuesInserted: 0, errors: 0 };
    }

    console.log(`[CompleteRun] Starting COMPLETE RUN cataloging for ${publisher} - ${era} Age`);

    let seriesProcessed = 0;
    let issuesInserted = 0;
    let errors = 0;

    for (const seriesName of publisherData.majorSeries) {
      console.log(`[CompleteRun] Processing complete run: ${publisher} - ${seriesName} (${era} Age)...`);
      
      const result = await this.processCompleteRun(seriesName, publisher, era);
      issuesInserted += result.inserted;
      errors += result.errors;
      
      if (result.inserted > 0) {
        seriesProcessed++;
      }

      console.log(`[CompleteRun] ${seriesName} complete: ${result.inserted} total issues`);
    }

    console.log(`[CompleteRun] ✅ Completed ${publisher} - ${era}: ${issuesInserted} issues from ${seriesProcessed} series`);
    return { seriesProcessed, issuesInserted, errors };
  }

  async researchSeriesComplete(
    seriesName: string,
    publisher: string,
    era: string
  ): Promise<SeriesCatalog | null> {
    const eraData = ERAS[era as keyof typeof ERAS];
    if (!eraData) {
      throw new Error(`Unknown era: ${era}`);
    }

    const prompt = `Research TOP 20 KEY ISSUES ONLY for:

Series: ${seriesName}
Publisher: ${publisher}  
Era: ${era} Age (${eraData.start}-${eraData.end})

Return ONLY the most valuable/significant issues (first appearances, deaths, key covers).
Use REAL pricing from: GoCollect, Heritage Auctions, eBay completed sales, CGC Census.

RESPOND WITH COMPACT JSON ONLY - NO MARKDOWN, NO EXPLANATION:
{"seriesName":"${seriesName}","publisher":"${publisher}","startYear":1963,"endYear":1970,"totalIssues":85,"era":"${era}","issues":[{"issueNumber":"1","publishDate":"Mar 1963","publishYear":1963,"coverPrice":"$0.12","isKey":true,"keyTier":"grail","keyScore":99,"keyReasons":["1st Spider-Man"],"firstAppearances":["Spider-Man"],"estimatedRawFmv":50000,"estimated98Fmv":350000,"estimated96Fmv":150000,"estimated94Fmv":75000,"estimatedPrintRun":500000,"estimatedCensusTotal":5000,"census98Population":150,"census96Population":300,"fmvSource":"Heritage 2024","hasVariants":false}]}

RULES:
1. MAX 20 issues - only most valuable keys
2. Use REAL FMV data (raw mid-grade, 9.8, 9.6, 9.4)
3. Include CGC census populations when known
4. Compact JSON only - no whitespace between keys`;

    try {
      const response = await this.callOpenRouter([
        { 
          role: 'system', 
          content: 'You are a comic book historian with encyclopedic knowledge of publication history, print runs, variants, and market values. Provide comprehensive, accurate data. Always respond with valid JSON only.' 
        },
        { role: 'user', content: prompt }
      ], MODELS.reasoning, 8192);

      let cleaned = response.replace(/```json\n?|\n?```/g, '').trim();
      
      const jsonStart = cleaned.indexOf('{');
      if (jsonStart > 0) {
        cleaned = cleaned.substring(jsonStart);
      }
      
      // Repair truncated JSON
      let parsed;
      try {
        parsed = JSON.parse(cleaned);
      } catch {
        console.log('[CatalogAI] Attempting to repair truncated JSON...');
        const openBraces = (cleaned.match(/{/g) || []).length;
        const closeBraces = (cleaned.match(/}/g) || []).length;
        const openBrackets = (cleaned.match(/\[/g) || []).length;
        const closeBrackets = (cleaned.match(/\]/g) || []).length;
        
        cleaned += '}'.repeat(Math.max(0, openBraces - closeBraces - 1));
        cleaned += ']'.repeat(Math.max(0, openBrackets - closeBrackets));
        cleaned += '}';
        
        try {
          parsed = JSON.parse(cleaned);
        } catch {
          console.error('[CatalogAI] Could not repair JSON');
          return null;
        }
      }

      return parsed as SeriesCatalog;
    } catch (error) {
      console.error(`[CatalogAI] Error researching ${seriesName}:`, error);
      return null;
    }
  }

  async insertSeriesCatalog(catalog: SeriesCatalog): Promise<{ inserted: number; updated: number; errors: number }> {
    let inserted = 0;
    let updated = 0;
    let errors = 0;

    // First, ensure the series exists in comic_series_registry
    const seriesId = `${catalog.publisher.toLowerCase()}-${catalog.seriesName.toLowerCase().replace(/\s+/g, '-')}`.substring(0, 255);
    
    const normalizedName = catalog.seriesName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    
    try {
      await sql`
        INSERT INTO comic_series_registry (
          id, series_name, normalized_name, publisher, start_year, end_year, 
          total_issues, created_at, last_updated
        ) VALUES (
          ${seriesId}, ${catalog.seriesName}, ${normalizedName}, ${catalog.publisher},
          ${catalog.startYear}, ${catalog.endYear || null},
          ${catalog.totalIssues}, NOW(), NOW()
        )
        ON CONFLICT (id) DO UPDATE SET
          total_issues = GREATEST(comic_series_registry.total_issues, EXCLUDED.total_issues),
          last_updated = NOW()
      `;
      console.log(`[CatalogAI] ✅ Created/updated series: ${catalog.seriesName}`);
    } catch (e) {
      console.error(`[CatalogAI] Error creating series ${seriesId}:`, e);
    }

    for (const issue of catalog.issues) {
      try {
        const baseId = `${catalog.publisher.toLowerCase()}-${catalog.seriesName.toLowerCase().replace(/\s+/g, '-')}-${issue.issueNumber}`.substring(0, 255);

        // Insert/update base issue into key_issue_registry
        const result = await sql`
          INSERT INTO key_issue_registry (
            id, series_id, series_name, issue_number, 
            key_tier, key_score, key_reasons, first_appearances, significant_events,
            publish_year, era, cover_price,
            estimated_raw_fmv, estimated_98_fmv,
            cgc_census_total, estimated_print_run,
            is_variant, variant_type,
            verification_status, created_at, updated_at
          ) VALUES (
            ${baseId}, ${seriesId}, ${catalog.seriesName}, ${issue.issueNumber},
            ${issue.keyTier || null}, ${issue.keyScore || 0}, 
            ${JSON.stringify(issue.keyReasons || [])}, 
            ${JSON.stringify(issue.firstAppearances || [])}, 
            ${JSON.stringify(issue.significantEvents || [])},
            ${issue.publishYear}, ${catalog.era}, ${issue.coverPrice},
            ${issue.estimatedRawFmv}, ${issue.estimated98Fmv},
            ${issue.estimatedCensusTotal || 0}, ${issue.estimatedPrintRun || 0},
            false, null,
            'ai_cataloged', NOW(), NOW()
          )
          ON CONFLICT (id) DO UPDATE SET
            key_tier = EXCLUDED.key_tier,
            key_score = EXCLUDED.key_score,
            key_reasons = EXCLUDED.key_reasons,
            first_appearances = EXCLUDED.first_appearances,
            significant_events = EXCLUDED.significant_events,
            estimated_raw_fmv = EXCLUDED.estimated_raw_fmv,
            estimated_98_fmv = EXCLUDED.estimated_98_fmv,
            cgc_census_total = EXCLUDED.cgc_census_total,
            estimated_print_run = EXCLUDED.estimated_print_run,
            updated_at = NOW()
          RETURNING id
        `;
        
        if (result.length > 0) {
          inserted++;
        }

        // Insert variants
        if (issue.hasVariants && issue.variants) {
          for (const variant of issue.variants) {
            const variantId = `${baseId}-${variant.variantType}`.substring(0, 255);
            
            await sql`
              INSERT INTO key_issue_registry (
                id, series_id, series_name, issue_number,
                key_tier, key_score,
                publish_year, era,
                estimated_raw_fmv, estimated_98_fmv,
                is_variant, variant_type, parent_issue_id,
                verification_status, created_at, updated_at
              ) VALUES (
                ${variantId}, ${seriesId}, ${catalog.seriesName}, ${issue.issueNumber},
                ${issue.keyTier || null}, ${(issue.keyScore || 0) + 5},
                ${issue.publishYear}, ${catalog.era},
                ${variant.estimatedRawFmv}, ${variant.estimated98Fmv},
                true, ${variant.variantType}, ${baseId},
                'ai_cataloged', NOW(), NOW()
              )
              ON CONFLICT (id) DO UPDATE SET
                estimated_raw_fmv = EXCLUDED.estimated_raw_fmv,
                estimated_98_fmv = EXCLUDED.estimated_98_fmv,
                updated_at = NOW()
            `;
            inserted++;
          }
        }
      } catch (error) {
        console.error(`[CatalogAI] Error inserting ${catalog.seriesName} #${issue.issueNumber}:`, error);
        errors++;
      }
    }

    return { inserted, updated, errors };
  }

  async processPublisherEra(publisher: string, era: string): Promise<{
    seriesProcessed: number;
    issuesInserted: number;
    errors: number;
  }> {
    const publisherData = PUBLISHER_CATALOG[publisher as keyof typeof PUBLISHER_CATALOG];
    if (!publisherData) {
      throw new Error(`Unknown publisher: ${publisher}`);
    }

    if (!publisherData.eras.includes(era)) {
      console.log(`[CatalogAI] ${publisher} did not publish during ${era} Age`);
      return { seriesProcessed: 0, issuesInserted: 0, errors: 0 };
    }

    await sql`
      UPDATE catalog_progress 
      SET status = 'in_progress', last_updated_at = NOW()
      WHERE publisher = ${publisher} AND era = ${era}
    `;

    let seriesProcessed = 0;
    let issuesInserted = 0;
    let errors = 0;

    for (const seriesName of publisherData.majorSeries) {
      console.log(`[CatalogAI] Processing ${publisher} - ${seriesName} (${era} Age)...`);
      
      const catalog = await this.researchSeriesComplete(seriesName, publisher, era);
      
      if (catalog && catalog.issues && catalog.issues.length > 0) {
        const result = await this.insertSeriesCatalog(catalog);
        issuesInserted += result.inserted;
        errors += result.errors;
        seriesProcessed++;

        await sql`
          UPDATE catalog_progress 
          SET series_processed = ${seriesProcessed},
              issues_processed = ${issuesInserted},
              last_series_name = ${seriesName},
              last_updated_at = NOW()
          WHERE publisher = ${publisher} AND era = ${era}
        `;

        console.log(`[CatalogAI] ${seriesName}: ${catalog.issues.length} issues, ${result.inserted} inserted`);
      } else {
        console.log(`[CatalogAI] No data returned for ${seriesName}`);
        errors++;
      }

      // Rate limiting - wait between series to avoid overwhelming the AI
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    await sql`
      UPDATE catalog_progress 
      SET status = 'completed', last_updated_at = NOW()
      WHERE publisher = ${publisher} AND era = ${era}
    `;

    return { seriesProcessed, issuesInserted, errors };
  }

  async getOverallProgress(): Promise<{
    totalPublishers: number;
    totalEras: number;
    publisherProgress: Array<{
      publisher: string;
      eras: string[];
      completedEras: number;
      totalSeries: number;
      processedSeries: number;
      totalIssues: number;
    }>;
  }> {
    const publishers = Object.keys(PUBLISHER_CATALOG);
    
    const progressResults = await sql`
      SELECT publisher, era, status, series_processed, issues_processed
      FROM catalog_progress
    `;

    const publisherProgress = publishers.map(publisher => {
      const data = PUBLISHER_CATALOG[publisher as keyof typeof PUBLISHER_CATALOG];
      const progress = progressResults.filter(p => p.publisher === publisher);
      
      return {
        publisher,
        eras: data.eras,
        completedEras: progress.filter(p => p.status === 'completed').length,
        totalSeries: data.majorSeries.length,
        processedSeries: progress.reduce((sum, p) => sum + Number(p.series_processed || 0), 0),
        totalIssues: progress.reduce((sum, p) => sum + Number(p.issues_processed || 0), 0)
      };
    });

    return {
      totalPublishers: publishers.length,
      totalEras: Object.keys(ERAS).length,
      publisherProgress
    };
  }
}

export const comprehensiveCatalogService = new ComprehensiveCatalogService();
