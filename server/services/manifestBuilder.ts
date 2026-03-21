// NEON DISABLED
import pLimit from 'p-limit';
import OpenAI from 'openai';
import fs from 'fs';
import path from 'path';

const sql = dbPool;

const openrouter = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
  apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || '',
});

const PUBLISHER_LIMIT = pLimit(3);
const SERIES_LIMIT = pLimit(5);

interface CuratedPublisher {
  name: string;
  founded: number;
  notes: string;
}

interface CuratedEraData {
  years: string;
  publishers: Record<string, CuratedPublisher[]>;
}

let curatedPublisherData: Record<string, CuratedEraData> | null = null;

function loadCuratedPublishers(): Record<string, CuratedEraData> {
  if (curatedPublisherData) return curatedPublisherData;
  
  try {
    const dataPath = path.join(__dirname, '../data/publishers-by-era.json');
    const rawData = fs.readFileSync(dataPath, 'utf-8');
    curatedPublisherData = JSON.parse(rawData);
    console.log('[Manifest] Loaded curated publisher data from:', dataPath);
    return curatedPublisherData!;
  } catch (error) {
    console.error('[Manifest] Failed to load curated publisher data:', error);
    return {};
  }
}

type Era = 'Golden Age' | 'Silver Age' | 'Bronze Age' | 'Copper Age' | 'Independent Age' | 'Modern Age' | 'Post-Modern Age';

const ERA_CONFIGS: Record<Era, { years: string; minPublishers: number; description: string }> = {
  'Golden Age': { years: '1938-1956', minPublishers: 60, description: 'Birth of superheroes - DC, Timely, Fawcett, Quality, Fiction House + foreign' },
  'Silver Age': { years: '1956-1970', minPublishers: 80, description: 'Superhero revival - Marvel emerges, Charlton, Dell, Gold Key + foreign' },
  'Bronze Age': { years: '1970-1985', minPublishers: 100, description: 'Mature themes - underground comix, Pacific, Eclipse, First + foreign' },
  'Copper Age': { years: '1985-1991', minPublishers: 120, description: 'Dark Horse (1986), Malibu, Comico, Now Comics + foreign' },
  'Independent Age': { years: '1992-2000', minPublishers: 200, description: 'Image Revolution - Image, Valiant, CrossGen, Chaos!, Harris, Malibu, Maximum, Awesome + ALL manga publishers + India + ALL foreign' },
  'Modern Age': { years: '2000-2011', minPublishers: 200, description: 'IDW, BOOM!, Dynamite, Oni, Avatar, Top Shelf, Zenescope, Devils Due + ALL manga publishers + India + ALL worldwide publishers' },
  'Post-Modern Age': { years: '2011-2025', minPublishers: 200, description: 'Aftershock, Vault, Scout, Mad Cave, Ahoy, AWA, TKO + webtoons + ALL manga + India + ALL worldwide publishers through Dec 2025' },
};

interface Publisher {
  name: string;
  country: string;
  yearsActive: string;
}

interface Series {
  title: string;
  firstIssue: number;
  lastIssue: number;
  totalIssues: number;
  years: string;
  genre: string;
}

class ManifestBuilder {
  private async queryAI(prompt: string, retries = 3): Promise<string> {
    for (let i = 0; i < retries; i++) {
      try {
        const response = await openrouter.chat.completions.create({
          model: 'anthropic/claude-3-haiku',
          messages: [{ role: 'user', content: prompt }],
          max_tokens: 4000,
          temperature: 0.2
        });
        const content = response.choices?.[0]?.message?.content || '';
        if (content) return content;
      } catch (error) {
        console.error(`[Manifest] AI query attempt ${i + 1} failed:`, error);
        await new Promise(r => setTimeout(r, 2000));
      }
    }
    return '';
  }

  private getEraSpecificPublisherPrompt(era: Era, config: { years: string; minPublishers: number; description: string }): string {
    if (era === 'Independent Age') {
      return `REQUIREMENTS - This is the IMAGE REVOLUTION and SPECULATOR BOOM era (${config.years}):

MAJOR PUBLISHERS:
- DC Comics, Marvel Comics
- Image Comics (CRITICAL - founded 1992: Spawn, WildC.A.T.s, Youngblood, Savage Dragon, etc)
- Dark Horse Comics (Hellboy, Sin City, Star Wars)
- Valiant Comics (X-O Manowar, Harbinger, Bloodshot)
- Malibu Comics (Ultraforce, before Marvel bought them)

INDEPENDENT EXPLOSION:
- Acclaim Comics (former Valiant)
- CrossGen Comics
- Chaos! Comics (Lady Death, Evil Ernie)
- Harris Comics (Vampirella revival)
- Antarctic Press
- Caliber Comics
- Avatar Press
- Fantagraphics
- Drawn & Quarterly
- Top Cow (Witchblade, The Darkness - Image imprint)
- WildStorm (before DC bought them)
- Maximum Press, Awesome Entertainment

MANGA PUBLISHERS:
- Viz Media, TokyoPop, Dark Horse Manga

FOREIGN - CRITICAL:
- UK: 2000 AD, Titan Comics, Marvel UK, Panini UK, Rebellion
- France: Delcourt, Glenat, Dargaud, Soleil
- Italy: Sergio Bonelli, Star Comics, Panini Italia
- Germany: Carlsen, Ehapa, Panini Germany
- Spain: Norma Editorial, Planeta DeAgostini
- Japan: Shueisha, Kodansha, Shogakukan (if English editions)
- Canada: Drawn & Quarterly
- Brazil: Panini Brazil, Abril`;
    }
    
    if (era === 'Modern Age') {
      return `REQUIREMENTS - This is the POST-SPECULATOR and 9/11 ERA (${config.years}):

MAJOR PUBLISHERS:
- DC Comics (Vertigo imprint critical: Preacher, Y: The Last Man, Fables, 100 Bullets)
- Marvel Comics (MAX imprint, Ultimate line, Marvel Knights)
- Image Comics (Walking Dead, Invincible)
- Dark Horse Comics (Hellboy, Conan, Buffy)
- IDW Publishing (Transformers, TMNT, Star Trek)

INDEPENDENT BOOM:
- Oni Press (Scott Pilgrim)
- Top Shelf Productions
- Archaia
- BOOM! Studios
- Dynamite Entertainment (Red Sonja, The Boys)
- Avatar Press (Crossed, Warren Ellis works)
- Abstract Studio (Strangers in Paradise)
- Slave Labor Graphics
- Devil's Due Publishing
- Aspen MLT (Fathom, Soulfire)
- Radical Comics
- Zenescope Entertainment (Grimm Fairy Tales)

MANGA EXPLOSION:
- Viz Media, TokyoPop, Del Rey Manga, Yen Press, Seven Seas

WEBCOMIC/DIGITAL PUBLISHERS:
- Early digital publishers

FOREIGN - CRITICAL:
- UK: 2000 AD, Rebellion, Titan Comics
- France: Delcourt, Glenat, Dargaud, Dupuis, Casterman
- Belgium: Lombard, Dupuis (Spirou, Asterix)
- Italy: Sergio Bonelli, Star Comics, Panini Italia
- Germany: Carlsen, Panini Germany, Cross Cult
- Spain: Norma Editorial, Planeta DeAgostini, Panini Spain
- Japan: All major manga publishers with English editions
- Canada: Drawn & Quarterly
- Brazil: Panini Brazil`;
    }
    
    if (era === 'Post-Modern Age') {
      return `REQUIREMENTS - This is the NEW 52/REBIRTH/INDIE EXPLOSION ERA (${config.years} to Dec 2025):

MAJOR PUBLISHERS:
- DC Comics (New 52, Rebirth, Infinite Frontier, Dawn of DC)
- Marvel Comics (NOW!, All-New All-Different, Fresh Start, current era)
- Image Comics (Saga, East of West, Paper Girls, Ice Cream Man)
- Dark Horse Comics
- IDW Publishing
- BOOM! Studios (expanded significantly)

MASSIVE INDIE EXPLOSION:
- Aftershock Comics
- Valiant Entertainment (relaunched 2012)
- Scout Comics
- Black Mask Studios
- Vault Comics
- Source Point Press
- Bad Idea
- AWA Studios
- Mad Cave Studios
- Ablaze Publishing
- Ahoy Comics
- Heavy Metal
- Antarctic Press
- Behemoth Comics
- Titan Comics (expanded US presence)
- Action Lab Entertainment
- Humanoids
- Magnetic Press
- TKO Studios
- Z2 Comics (music comics)
- Second Sight Publishing

WEBCOMIC/DIGITAL:
- LINE Webtoon, Tapas, comiXology Originals, Substack Comics

MANGA (English editions):
- Viz Media, Kodansha USA, Yen Press, Seven Seas, Square Enix, Vertical

FOREIGN - CRITICAL:
- UK: 2000 AD, Rebellion, Titan UK, Markosia
- France: Delcourt, Glenat, Dargaud, Dupuis, Editions Soleil, Ankama
- Belgium: Lombard, Dupuis, Casterman
- Italy: Sergio Bonelli, Star Comics, Panini Italia, SaldaPress
- Germany: Carlsen, Cross Cult, Splitter, Panini Germany
- Spain: Norma Editorial, Panini Spain, ECC Ediciones
- Poland: Egmont Polska
- Brazil: Panini Brazil, JBC
- Argentina: Ovni Press
- Mexico: Panini Mexico, Kamite`;
    }
    
    return `REQUIREMENTS - You MUST include:

DOMESTIC (USA):
- Major publishers (DC, Marvel/Timely, Fawcett, Quality, etc)
- Mid-tier publishers (MLJ/Archie, Harvey, Lev Gleason, Fox, Fiction House, etc)
- Small publishers (Centaur, Nedor/Better/Standard, Prize, ACG, etc)
- Horror/crime specialists (EC, Atlas, etc)
- Dell, Gold Key, Charlton
- All independent publishers

FOREIGN - CRITICAL, include ALL:
- UK: IPC, DC Thomson, Fleetway, Marvel UK, 2000 AD, Titan, etc
- Australia: K.G. Murray, Horwitz, Federal, Page Publications
- Italy: Edizioni Corno, Sergio Bonelli, others
- France: Editions Lug, Vaillant, MCL, etc
- Germany: Williams Verlag, BSV, Ehapa, etc
- Spain: Editorial Bruguera, Vertice, etc
- Mexico: Editorial Novaro, La Prensa
- Brazil: EBAL, RGE, Abril
- Canada: Superior Publishers, Bell Features
- Japan: If they published Western-style comics`;
  }

  async getPublishersForEra(era: Era): Promise<Publisher[]> {
    const config = ERA_CONFIGS[era];
    const curatedData = loadCuratedPublishers();
    const publishers: Publisher[] = [];
    
    const eraData = curatedData[era];
    if (eraData && eraData.publishers) {
      console.log(`[Manifest] Loading curated publishers for ${era}...`);
      
      for (const [region, regionPublishers] of Object.entries(eraData.publishers)) {
        for (const pub of regionPublishers) {
          const country = region.replace('USA - Manga Publishers', 'USA')
                                .replace('Digital/Webtoon', 'Digital')
                                .replace('South Korea', 'Korea');
          publishers.push({
            name: pub.name,
            country: country,
            yearsActive: `${pub.founded}-present`
          });
        }
      }
      
      console.log(`[Manifest] ${era}: Loaded ${publishers.length} curated publishers from ${Object.keys(eraData.publishers).length} regions`);
      return publishers;
    }
    
    console.log(`[Manifest] No curated data for ${era}, falling back to AI...`);
    const eraSpecificPrompt = this.getEraSpecificPublisherPrompt(era, config);
    
    const prompt = `You are a comic book historian. List ALL comic book publishers that published during ${config.years} (${era} - ${config.description}).

${eraSpecificPrompt}

Target: At least ${config.minPublishers} publishers total.

Return ONLY a JSON array, no explanation:
[{"name": "DC Comics", "country": "USA", "yearsActive": "1938-present"}, ...]`;

    console.log(`[Manifest] Querying AI for ${era} publishers...`);
    const response = await this.queryAI(prompt);
    
    try {
      const match = response.match(/\[[\s\S]*\]/);
      if (match) {
        const aiPublishers = JSON.parse(match[0]);
        console.log(`[Manifest] ${era}: Found ${aiPublishers.length} publishers from AI`);
        return aiPublishers;
      }
    } catch (e) {
      console.error(`[Manifest] Failed to parse ${era} publishers:`, e);
    }
    
    return [];
  }

  async getSeriesForPublisher(publisher: string, era: Era): Promise<Series[]> {
    const config = ERA_CONFIGS[era];
    
    // Note: Variants are tracked at ISSUE level, not series level
    // The manifest lists series with base issue counts
    // Variant tracking happens during issue download phase
    
    const prompt = `You are a comic book historian. List ALL comic book series published by "${publisher}" during ${config.years} (${era}).

Include EVERY series:
- Main superhero titles
- Anthology titles (horror, sci-fi, war, romance)
- Funny animal comics
- Western comics
- Crime and detective comics
- One-shots and specials
- Annuals and Giant-Size issues
- All volumes (Vol 1, Vol 2, Vol 3, etc.)
- Licensed properties (movies, TV, video games)
- Reprints of other publishers' material
- Limited series and mini-series
- Crossover events and tie-ins

For each series:
- title: Exact series name
- firstIssue: First issue number in this era
- lastIssue: Last issue number in this era
- totalIssues: Count of base issues in this era (not counting variants)
- years: Publication years
- genre: primary genre

Return ONLY a JSON array, no explanation:
[{"title": "Action Comics", "firstIssue": 1, "lastIssue": 252, "totalIssues": 252, "years": "1938-1956", "genre": "superhero"}, ...]`;

    const response = await this.queryAI(prompt);
    
    try {
      const match = response.match(/\[[\s\S]*\]/);
      if (match) {
        const series = JSON.parse(match[0]);
        return series;
      }
    } catch (e) {
      console.error(`[Manifest] Failed to parse series for ${publisher}:`, e);
    }
    
    return [];
  }

  async savePublisher(era: Era, publisher: Publisher): Promise<string | null> {
    try {
      const result = await sql`
        INSERT INTO manifest_publishers (era, name, country, years_active, status)
        VALUES (${era}, ${publisher.name}, ${publisher.country}, ${publisher.yearsActive}, 'pending')
        ON CONFLICT DO NOTHING
        RETURNING id
      `;
      return result[0]?.id || null;
    } catch (e) {
      console.error(`[Manifest] Failed to save publisher ${publisher.name}:`, e);
      return null;
    }
  }

  async saveSeries(era: Era, publisher: string, series: Series): Promise<void> {
    try {
      await sql`
        INSERT INTO manifest_series (era, publisher, title, first_issue, last_issue, total_issues, years, genre, status)
        VALUES (${era}, ${publisher}, ${series.title}, ${series.firstIssue}, ${series.lastIssue}, ${series.totalIssues}, ${series.years}, ${series.genre}, 'pending')
        ON CONFLICT DO NOTHING
      `;
    } catch (e) {
      console.error(`[Manifest] Failed to save series ${series.title}:`, e);
    }
  }

  async updatePublisherCounts(era: Era, publisher: string, seriesCount: number, issueCount: number): Promise<void> {
    await sql`
      UPDATE manifest_publishers 
      SET series_count = ${seriesCount}, issue_count = ${issueCount}, status = 'series_fetched', updated_at = NOW()
      WHERE era = ${era} AND name = ${publisher}
    `;
  }

  async buildEraManifest(era: Era): Promise<{ publishers: number; series: number; issues: number }> {
    console.log(`\n[Manifest] ========== BUILDING ${era} MANIFEST ==========`);
    
    const publishers = await this.getPublishersForEra(era);
    
    if (publishers.length < ERA_CONFIGS[era].minPublishers) {
      console.warn(`[Manifest] WARNING: Only found ${publishers.length} publishers, expected ${ERA_CONFIGS[era].minPublishers}+`);
    }
    
    let totalSeries = 0;
    let totalIssues = 0;
    
    for (const publisher of publishers) {
      await this.savePublisher(era, publisher);
    }
    
    console.log(`[Manifest] Saved ${publishers.length} publishers to manifest_publishers`);
    
    const seriesTasks = publishers.map(publisher =>
      PUBLISHER_LIMIT(async () => {
        console.log(`[Manifest] 🐝 ${publisher.name} - fetching series...`);
        
        const series = await this.getSeriesForPublisher(publisher.name, era);
        
        for (const s of series) {
          await this.saveSeries(era, publisher.name, s);
        }
        
        const issueCount = series.reduce((sum, s) => sum + (s.totalIssues || 0), 0);
        await this.updatePublisherCounts(era, publisher.name, series.length, issueCount);
        
        console.log(`[Manifest] ✅ ${publisher.name}: ${series.length} series, ${issueCount} issues`);
        
        return { series: series.length, issues: issueCount };
      })
    );
    
    const results = await Promise.all(seriesTasks);
    
    for (const r of results) {
      totalSeries += r.series;
      totalIssues += r.issues;
    }
    
    console.log(`[Manifest] ========== ${era} MANIFEST COMPLETE ==========`);
    console.log(`[Manifest] ${publishers.length} publishers, ${totalSeries} series, ${totalIssues} issues`);
    
    return { publishers: publishers.length, series: totalSeries, issues: totalIssues };
  }

  async buildAllManifests(): Promise<void> {
    console.log('\n[Manifest] ========== BUILDING ALL ERA MANIFESTS ==========\n');
    
    await sql`DELETE FROM manifest_series`;
    await sql`DELETE FROM manifest_publishers`;
    console.log('[Manifest] Cleared existing manifest data\n');
    
    const eras: Era[] = ['Golden Age', 'Silver Age', 'Bronze Age', 'Copper Age', 'Independent Age', 'Modern Age', 'Post-Modern Age'];
    
    for (const era of eras) {
      await this.buildEraManifest(era);
      console.log('');
    }
    
    const stats = await this.getManifestStats();
    console.log('\n[Manifest] ========== FINAL MANIFEST STATS ==========');
    console.log(JSON.stringify(stats, null, 2));
  }

  async buildNewEras(): Promise<void> {
    console.log('\n[Manifest] ========== BUILDING NEW ERA MANIFESTS (1992-2025) ==========\n');
    
    const newEras: Era[] = ['Independent Age', 'Modern Age', 'Post-Modern Age'];
    
    for (const era of newEras) {
      await this.buildEraManifest(era);
      console.log('');
    }
    
    const stats = await this.getManifestStats();
    console.log('\n[Manifest] ========== FINAL MANIFEST STATS ==========');
    console.log(JSON.stringify(stats, null, 2));
  }

  async getManifestStats(): Promise<any> {
    const publishers = await sql`
      SELECT era, COUNT(*) as count, SUM(series_count) as series, SUM(issue_count) as issues
      FROM manifest_publishers
      GROUP BY era
      ORDER BY era
    `;
    
    const series = await sql`
      SELECT era, COUNT(*) as count, SUM(total_issues) as issues
      FROM manifest_series
      GROUP BY era
      ORDER BY era
    `;
    
    return { publishers, series };
  }
}

export const manifestBuilder = new ManifestBuilder();
