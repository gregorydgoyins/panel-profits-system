import { sql } from "../lib/dbPool.js"
import * as cheerio from 'cheerio';

interface SeriesData {
  title: string;
  publisher: string;
  startYear: number;
  endYear: number | null;
  issueCount: number;
  issues: IssueData[];
}

interface IssueData {
  issueNumber: string;
  title: string;
  releaseDate: string;
  coverUrl?: string;
  variants: VariantData[];
}

interface VariantData {
  name: string;
  ratio?: string;
  type: 'standard' | 'variant' | 'incentive' | 'exclusive' | 'convention';
  coverUrl?: string;
}

const LOCG_BASE = 'https://leagueofcomicgeeks.com';

class ComicDataIngestionService {
  private sessionCookie: string | null = null;

  async login(): Promise<boolean> {
    const username = process.env.LEAGUEOFCOMICGEEKS_USERNAME;
    const password = process.env.LEAGUEOFCOMICGEEKS_PASSWORD;
    
    if (!username || !password) {
      console.error('[Ingestion] Missing LOCG credentials');
      return false;
    }

    try {
      const response = await fetch(`${LOCG_BASE}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'PanelProfits/1.0'
        },
        body: JSON.stringify({ username, password })
      });

      if (response.ok) {
        const cookies = response.headers.get('set-cookie');
        if (cookies) {
          this.sessionCookie = cookies;
          console.log('[Ingestion] LOCG login successful');
          return true;
        }
      }
      console.error('[Ingestion] LOCG login failed');
      return false;
    } catch (error) {
      console.error('[Ingestion] LOCG login error:', error);
      return false;
    }
  }

  async fetchPublisherSeries(publisherSlug: string, era: string): Promise<SeriesData[]> {
    const series: SeriesData[] = [];
    const eraYears = this.getEraYears(era);
    
    try {
      const url = `${LOCG_BASE}/comics/publisher/${publisherSlug}/series`;
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'PanelProfits/1.0',
          ...(this.sessionCookie ? { Cookie: this.sessionCookie } : {})
        }
      });

      if (!response.ok) {
        console.error(`[Ingestion] Failed to fetch ${publisherSlug}: ${response.status}`);
        return series;
      }

      const html = await response.text();
      const $ = cheerio.load(html);

      $('.series-list-item, .comic-series').each((_, el) => {
        const title = $(el).find('.title, .series-title').text().trim();
        const yearText = $(el).find('.year, .series-year').text().trim();
        const yearMatch = yearText.match(/(\d{4})/);
        const startYear = yearMatch ? parseInt(yearMatch[1]) : 0;

        if (startYear >= eraYears.start && startYear <= eraYears.end) {
          series.push({
            title,
            publisher: publisherSlug,
            startYear,
            endYear: null,
            issueCount: 0,
            issues: []
          });
        }
      });

      console.log(`[Ingestion] ${publisherSlug} (${era}): Found ${series.length} series`);
      return series;
    } catch (error) {
      console.error(`[Ingestion] Error fetching ${publisherSlug}:`, error);
      return series;
    }
  }

  async fetchSeriesIssues(seriesSlug: string): Promise<IssueData[]> {
    const issues: IssueData[] = [];
    
    try {
      const url = `${LOCG_BASE}/comics/series/${seriesSlug}/checklist`;
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'PanelProfits/1.0',
          ...(this.sessionCookie ? { Cookie: this.sessionCookie } : {})
        }
      });

      if (!response.ok) return issues;

      const html = await response.text();
      const $ = cheerio.load(html);

      $('.issue-item, .comic-issue').each((_, el) => {
        const issueNumber = $(el).find('.issue-number, .number').text().trim();
        const title = $(el).find('.issue-title, .title').text().trim();
        const coverUrl = $(el).find('img').attr('src') || $(el).find('img').attr('data-src');
        const releaseDate = $(el).find('.release-date, .date').text().trim();

        const variants: VariantData[] = [];
        
        $(el).find('.variant, .cover-variant').each((_, varEl) => {
          const variantName = $(varEl).find('.variant-name, .name').text().trim();
          const ratioText = $(varEl).find('.ratio').text().trim();
          const variantCover = $(varEl).find('img').attr('src');
          
          let type: VariantData['type'] = 'variant';
          if (ratioText.includes('1:')) type = 'incentive';
          if (variantName.toLowerCase().includes('exclusive')) type = 'exclusive';
          if (variantName.toLowerCase().includes('convention') || 
              variantName.toLowerCase().includes('sdcc') ||
              variantName.toLowerCase().includes('nycc')) type = 'convention';

          variants.push({
            name: variantName || 'Cover B',
            ratio: ratioText || undefined,
            type,
            coverUrl: variantCover
          });
        });

        issues.push({
          issueNumber: issueNumber || '1',
          title,
          releaseDate,
          coverUrl,
          variants
        });
      });

      return issues;
    } catch (error) {
      console.error(`[Ingestion] Error fetching issues for ${seriesSlug}:`, error);
      return issues;
    }
  }

  private getEraYears(era: string): { start: number; end: number } {
    const eras: Record<string, { start: number; end: number }> = {
      'Golden Age': { start: 1938, end: 1956 },
      'Silver Age': { start: 1956, end: 1970 },
      'Bronze Age': { start: 1970, end: 1985 },
      'Copper Age': { start: 1985, end: 1991 },
      'Independent Age': { start: 1992, end: 2000 },
      'Modern Age': { start: 2000, end: 2011 },
      'Post-Modern Age': { start: 2011, end: 2025 }
    };
    return eras[era] || { start: 2000, end: 2025 };
  }

  async saveToManifest(series: SeriesData, era: string): Promise<void> {
    try {
      await sql`
        INSERT INTO manifest_series (title, publisher, era, years, total_issues, status)
        VALUES (${series.title}, ${series.publisher}, ${era}, 
                ${`${series.startYear}-${series.endYear || 'present'}`},
                ${series.issueCount}, 'active')
        ON CONFLICT (title, publisher, era) DO UPDATE SET
          total_issues = EXCLUDED.total_issues,
          updated_at = NOW()
      `;
    } catch (error) {
      console.error(`[Ingestion] Error saving ${series.title}:`, error);
    }
  }
}

const MAJOR_PUBLISHERS = {
  domestic: [
    { name: 'DC Comics', slug: 'dc-comics', country: 'USA' },
    { name: 'Marvel Comics', slug: 'marvel-comics', country: 'USA' },
    { name: 'Image Comics', slug: 'image-comics', country: 'USA' },
    { name: 'Dark Horse Comics', slug: 'dark-horse-comics', country: 'USA' },
    { name: 'IDW Publishing', slug: 'idw-publishing', country: 'USA' },
    { name: 'BOOM! Studios', slug: 'boom-studios', country: 'USA' },
    { name: 'Dynamite Entertainment', slug: 'dynamite-entertainment', country: 'USA' },
    { name: 'Valiant Entertainment', slug: 'valiant-entertainment', country: 'USA' },
    { name: 'AfterShock Comics', slug: 'aftershock-comics', country: 'USA' },
    { name: 'Vault Comics', slug: 'vault-comics', country: 'USA' },
    { name: 'Scout Comics', slug: 'scout-comics', country: 'USA' },
    { name: 'Mad Cave Studios', slug: 'mad-cave-studios', country: 'USA' },
    { name: 'Ahoy Comics', slug: 'ahoy-comics', country: 'USA' },
    { name: 'AWA Studios', slug: 'awa-studios', country: 'USA' },
    { name: 'Oni Press', slug: 'oni-press', country: 'USA' },
    { name: 'Archie Comics', slug: 'archie-comics', country: 'USA' },
    { name: 'Antarctic Press', slug: 'antarctic-press', country: 'USA' },
    { name: 'Zenescope Entertainment', slug: 'zenescope-entertainment', country: 'USA' },
    { name: 'Avatar Press', slug: 'avatar-press', country: 'USA' },
    { name: 'Top Cow Productions', slug: 'top-cow-productions', country: 'USA' },
    { name: 'Aspen MLT', slug: 'aspen-mlt', country: 'USA' },
    { name: 'Action Lab Entertainment', slug: 'action-lab-entertainment', country: 'USA' },
    { name: 'Black Mask Studios', slug: 'black-mask-studios', country: 'USA' },
    { name: 'Titan Comics', slug: 'titan-comics', country: 'USA' },
    { name: 'Heavy Metal', slug: 'heavy-metal', country: 'USA' }
  ],
  foreign: [
    { name: '2000 AD', slug: '2000-ad', country: 'UK' },
    { name: 'Rebellion', slug: 'rebellion', country: 'UK' },
    { name: 'Panini UK', slug: 'panini-uk', country: 'UK' },
    { name: 'Panini Germany', slug: 'panini-germany', country: 'Germany' },
    { name: 'Panini Italy', slug: 'panini-italy', country: 'Italy' },
    { name: 'Panini Spain', slug: 'panini-spain', country: 'Spain' },
    { name: 'Panini France', slug: 'panini-france', country: 'France' },
    { name: 'Panini Brazil', slug: 'panini-brazil', country: 'Brazil' },
    { name: 'Panini Mexico', slug: 'panini-mexico', country: 'Mexico' },
    { name: 'Sergio Bonelli Editore', slug: 'sergio-bonelli-editore', country: 'Italy' },
    { name: 'Dargaud', slug: 'dargaud', country: 'France' },
    { name: 'Dupuis', slug: 'dupuis', country: 'Belgium' },
    { name: 'Delcourt', slug: 'delcourt', country: 'France' },
    { name: 'Glenat', slug: 'glenat', country: 'France' },
    { name: 'Soleil Productions', slug: 'soleil-productions', country: 'France' },
    { name: 'Ankama', slug: 'ankama', country: 'France' },
    { name: 'Carlsen', slug: 'carlsen', country: 'Germany' },
    { name: 'Splitter Verlag', slug: 'splitter-verlag', country: 'Germany' },
    { name: 'Cross Cult', slug: 'cross-cult', country: 'Germany' },
    { name: 'Norma Editorial', slug: 'norma-editorial', country: 'Spain' },
    { name: 'ECC Ediciones', slug: 'ecc-ediciones', country: 'Spain' },
    { name: 'Viz Media', slug: 'viz-media', country: 'Japan' },
    { name: 'Kodansha USA', slug: 'kodansha-usa', country: 'Japan' },
    { name: 'Yen Press', slug: 'yen-press', country: 'Japan' },
    { name: 'Seven Seas Entertainment', slug: 'seven-seas-entertainment', country: 'Japan' },
    { name: 'Vertical', slug: 'vertical', country: 'Japan' },
    { name: 'Udon Entertainment', slug: 'udon-entertainment', country: 'Japan' },
    { name: 'Tokyopop', slug: 'tokyopop', country: 'Japan' },
    { name: 'Raj Comics', slug: 'raj-comics', country: 'India' },
    { name: 'Tinkle', slug: 'tinkle', country: 'India' },
    { name: 'Amar Chitra Katha', slug: 'amar-chitra-katha', country: 'India' },
    { name: 'Diamond Comics', slug: 'diamond-comics-india', country: 'India' }
  ]
};

const FLAGSHIP_SERIES_BY_PUBLISHER: Record<string, string[]> = {
  'DC Comics': [
    'Action Comics', 'Detective Comics', 'Batman', 'Superman', 'Wonder Woman',
    'Justice League', 'The Flash', 'Green Lantern', 'Aquaman', 'Teen Titans',
    'Nightwing', 'Batgirl', 'Supergirl', 'Harley Quinn', 'Suicide Squad',
    'Green Arrow', 'Black Canary', 'Catwoman', 'Birds of Prey', 'Titans',
    'Justice Society of America', 'Legion of Super-Heroes', 'Doom Patrol',
    'Swamp Thing', 'Hellblazer', 'Sandman', 'Preacher', 'Transmetropolitan',
    'Y: The Last Man', 'Fables', '100 Bullets', 'DMZ', 'Scalped', 'iZombie',
    'Batman: The Dark Knight', 'Batman and Robin', 'Batman Incorporated',
    'Superman/Batman', 'Trinity', 'Justice League Dark', 'Stormwatch',
    'The Authority', 'Planetary', 'WildC.A.T.s', 'Gen13', 'Grifter', 'Deathstroke'
  ],
  'Marvel Comics': [
    'Amazing Spider-Man', 'Uncanny X-Men', 'Avengers', 'Fantastic Four', 'Thor',
    'Captain America', 'Iron Man', 'Incredible Hulk', 'Daredevil', 'Wolverine',
    'X-Men', 'New Mutants', 'X-Force', 'Excalibur', 'Generation X', 'Cable',
    'Deadpool', 'Punisher', 'Ghost Rider', 'Venom', 'Carnage', 'Spider-Man',
    'Spectacular Spider-Man', 'Web of Spider-Man', 'Spider-Man 2099',
    'X-Men 2099', 'Doom 2099', 'Punisher 2099', 'Ghost Rider 2099',
    'New Avengers', 'Mighty Avengers', 'Dark Avengers', 'Secret Avengers',
    'Uncanny Avengers', 'All-New X-Men', 'Extraordinary X-Men', 'Astonishing X-Men',
    'Ultimate Spider-Man', 'Ultimate X-Men', 'Ultimates', 'Ultimate Fantastic Four',
    'Captain Marvel', 'Ms. Marvel', 'Black Panther', 'Moon Knight', 'She-Hulk',
    'Guardians of the Galaxy', 'Nova', 'Inhumans', 'Black Bolt', 'Thanos',
    'Star Wars', 'Darth Vader', 'Doctor Aphra', 'Lando', 'Han Solo'
  ],
  'Image Comics': [
    'Spawn', 'The Walking Dead', 'Saga', 'Invincible', 'Savage Dragon',
    'WildC.A.T.s', 'Youngblood', 'Cyberforce', 'Witchblade', 'The Darkness',
    'Chew', 'East of West', 'Deadly Class', 'Descender', 'Paper Girls',
    'Monstress', 'Lazarus', 'Black Science', 'Southern Bastards', 'Outcast',
    'Nailbiter', 'Birthright', 'I Kill Giants', 'Manifest Destiny', 'Rumble',
    'Kill or Be Killed', 'Criminal', 'Fatale', 'The Fade Out', 'Velvet',
    'Injection', 'Trees', 'Low', 'Tokyo Ghost', 'Black Monday Murders',
    'Snotgirl', 'Ice Cream Man', 'Gideon Falls', 'Die', 'Something is Killing the Children',
    'Rat Queens', 'Sex Criminals', 'Bitch Planet', 'Wicked + Divine', 'ODY-C'
  ],
  'Dark Horse Comics': [
    'Hellboy', 'B.P.R.D.', 'Abe Sapien', 'Lobster Johnson', 'Baltimore',
    'Sin City', '300', 'The Mask', 'Aliens', 'Predator', 'Aliens vs. Predator',
    'Star Wars', 'Star Wars: Dark Empire', 'Star Wars: Tales of the Jedi',
    'Buffy the Vampire Slayer', 'Angel', 'Serenity', 'Firefly',
    'Conan the Barbarian', 'Conan the Cimmerian', 'King Conan',
    'The Goon', 'Umbrella Academy', 'Fear Agent', 'Black Hammer',
    'Harrow County', 'Mind MGMT', 'Concrete', 'Usagi Yojimbo',
    'Lone Wolf and Cub', 'Blade of the Immortal', 'Ghost in the Shell',
    'Appleseed', 'Berserk', 'Trigun', 'Gantz', 'Blood+', 'Vampire Hunter D'
  ],
  'IDW Publishing': [
    'Transformers', 'G.I. Joe', 'Teenage Mutant Ninja Turtles', 'Star Trek',
    'Doctor Who', 'Ghostbusters', 'Back to the Future', 'Godzilla',
    'Locke & Key', '30 Days of Night', 'Zombies vs. Robots', 'Fallen Angel',
    'Angel', 'Spike', 'True Blood', 'The X-Files', 'Mars Attacks',
    'Dungeons & Dragons', 'Magic: The Gathering', 'My Little Pony',
    'Sonic the Hedgehog', 'Jem and the Holograms', 'ROM', 'Micronauts',
    'The Crow', 'Judge Dredd', 'Wynonna Earp', 'Orphan Black'
  ]
};

export const comicDataIngestion = new ComicDataIngestionService();
export { MAJOR_PUBLISHERS, FLAGSHIP_SERIES_BY_PUBLISHER };
