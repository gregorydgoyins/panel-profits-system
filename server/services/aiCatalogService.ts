import { openrouterService } from './openrouterService';
import { resolveProductionAge } from '../../canonical/era_definitions.js';

interface CatalogProgress {
  publisher: string;
  heroesProcessed: number;
  seriesDiscovered: number;
  keysDiscovered: number;
  errors: string[];
}

interface HeroDefinition {
  heroName: string;
  publisher: string;
  region: 'domestic' | 'foreign';
  franchiseType: 'flagship' | 'secondary' | 'tertiary';
}

const MARVEL_HEROES: HeroDefinition[] = [
  { heroName: 'Spider-Man', publisher: 'Marvel', region: 'domestic', franchiseType: 'flagship' },
  { heroName: 'X-Men', publisher: 'Marvel', region: 'domestic', franchiseType: 'flagship' },
  { heroName: 'Avengers', publisher: 'Marvel', region: 'domestic', franchiseType: 'flagship' },
  { heroName: 'Fantastic Four', publisher: 'Marvel', region: 'domestic', franchiseType: 'flagship' },
  { heroName: 'Hulk', publisher: 'Marvel', region: 'domestic', franchiseType: 'flagship' },
  { heroName: 'Iron Man', publisher: 'Marvel', region: 'domestic', franchiseType: 'flagship' },
  { heroName: 'Thor', publisher: 'Marvel', region: 'domestic', franchiseType: 'flagship' },
  { heroName: 'Captain America', publisher: 'Marvel', region: 'domestic', franchiseType: 'flagship' },
  { heroName: 'Wolverine', publisher: 'Marvel', region: 'domestic', franchiseType: 'flagship' },
  { heroName: 'Daredevil', publisher: 'Marvel', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Punisher', publisher: 'Marvel', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Ghost Rider', publisher: 'Marvel', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Doctor Strange', publisher: 'Marvel', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Black Panther', publisher: 'Marvel', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Moon Knight', publisher: 'Marvel', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Blade', publisher: 'Marvel', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Silver Surfer', publisher: 'Marvel', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Namor', publisher: 'Marvel', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Captain Marvel', publisher: 'Marvel', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'She-Hulk', publisher: 'Marvel', region: 'domestic', franchiseType: 'tertiary' },
  { heroName: 'Deadpool', publisher: 'Marvel', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Guardians of the Galaxy', publisher: 'Marvel', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Eternals', publisher: 'Marvel', region: 'domestic', franchiseType: 'tertiary' },
  { heroName: 'Inhumans', publisher: 'Marvel', region: 'domestic', franchiseType: 'tertiary' },
  { heroName: 'Nova', publisher: 'Marvel', region: 'domestic', franchiseType: 'tertiary' },
  { heroName: 'Power Pack', publisher: 'Marvel', region: 'domestic', franchiseType: 'tertiary' },
  { heroName: 'Cloak and Dagger', publisher: 'Marvel', region: 'domestic', franchiseType: 'tertiary' },
  { heroName: 'New Warriors', publisher: 'Marvel', region: 'domestic', franchiseType: 'tertiary' },
  { heroName: 'Alpha Flight', publisher: 'Marvel', region: 'domestic', franchiseType: 'tertiary' },
  { heroName: 'Defenders', publisher: 'Marvel', region: 'domestic', franchiseType: 'secondary' },
];

const DC_HEROES: HeroDefinition[] = [
  { heroName: 'Batman', publisher: 'DC', region: 'domestic', franchiseType: 'flagship' },
  { heroName: 'Superman', publisher: 'DC', region: 'domestic', franchiseType: 'flagship' },
  { heroName: 'Wonder Woman', publisher: 'DC', region: 'domestic', franchiseType: 'flagship' },
  { heroName: 'Justice League', publisher: 'DC', region: 'domestic', franchiseType: 'flagship' },
  { heroName: 'Flash', publisher: 'DC', region: 'domestic', franchiseType: 'flagship' },
  { heroName: 'Green Lantern', publisher: 'DC', region: 'domestic', franchiseType: 'flagship' },
  { heroName: 'Aquaman', publisher: 'DC', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Green Arrow', publisher: 'DC', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Teen Titans', publisher: 'DC', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Shazam', publisher: 'DC', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Hawkman', publisher: 'DC', region: 'domestic', franchiseType: 'tertiary' },
  { heroName: 'Martian Manhunter', publisher: 'DC', region: 'domestic', franchiseType: 'tertiary' },
  { heroName: 'Zatanna', publisher: 'DC', region: 'domestic', franchiseType: 'tertiary' },
  { heroName: 'Doom Patrol', publisher: 'DC', region: 'domestic', franchiseType: 'tertiary' },
  { heroName: 'Swamp Thing', publisher: 'DC', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Constantine', publisher: 'DC', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Suicide Squad', publisher: 'DC', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Legion of Super-Heroes', publisher: 'DC', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'JSA', publisher: 'DC', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Blue Beetle', publisher: 'DC', region: 'domestic', franchiseType: 'tertiary' },
  { heroName: 'Booster Gold', publisher: 'DC', region: 'domestic', franchiseType: 'tertiary' },
  { heroName: 'Nightwing', publisher: 'DC', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Batgirl', publisher: 'DC', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Robin', publisher: 'DC', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Harley Quinn', publisher: 'DC', region: 'domestic', franchiseType: 'secondary' },
];

const IMAGE_HEROES: HeroDefinition[] = [
  { heroName: 'Spawn', publisher: 'Image', region: 'domestic', franchiseType: 'flagship' },
  { heroName: 'Savage Dragon', publisher: 'Image', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Invincible', publisher: 'Image', region: 'domestic', franchiseType: 'flagship' },
  { heroName: 'Walking Dead', publisher: 'Image', region: 'domestic', franchiseType: 'flagship' },
  { heroName: 'Saga', publisher: 'Image', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'The Maxx', publisher: 'Image', region: 'domestic', franchiseType: 'tertiary' },
  { heroName: 'Witchblade', publisher: 'Image', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'The Darkness', publisher: 'Image', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Youngblood', publisher: 'Image', region: 'domestic', franchiseType: 'tertiary' },
  { heroName: 'WildCATS', publisher: 'Image', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Cyberforce', publisher: 'Image', region: 'domestic', franchiseType: 'tertiary' },
];

const DARK_HORSE_HEROES: HeroDefinition[] = [
  { heroName: 'Hellboy', publisher: 'Dark Horse', region: 'domestic', franchiseType: 'flagship' },
  { heroName: 'Sin City', publisher: 'Dark Horse', region: 'domestic', franchiseType: 'flagship' },
  { heroName: 'Aliens', publisher: 'Dark Horse', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Predator', publisher: 'Dark Horse', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Star Wars', publisher: 'Dark Horse', region: 'domestic', franchiseType: 'flagship' },
  { heroName: 'Conan', publisher: 'Dark Horse', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'B.P.R.D.', publisher: 'Dark Horse', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'The Goon', publisher: 'Dark Horse', region: 'domestic', franchiseType: 'tertiary' },
  { heroName: 'Usagi Yojimbo', publisher: 'Dark Horse', region: 'domestic', franchiseType: 'tertiary' },
];

const IDW_HEROES: HeroDefinition[] = [
  { heroName: 'Teenage Mutant Ninja Turtles', publisher: 'IDW', region: 'domestic', franchiseType: 'flagship' },
  { heroName: 'Transformers', publisher: 'IDW', region: 'domestic', franchiseType: 'flagship' },
  { heroName: 'G.I. Joe', publisher: 'IDW', region: 'domestic', franchiseType: 'flagship' },
  { heroName: 'Star Trek', publisher: 'IDW', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Ghostbusters', publisher: 'IDW', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'My Little Pony', publisher: 'IDW', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Sonic the Hedgehog', publisher: 'IDW', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Locke & Key', publisher: 'IDW', region: 'domestic', franchiseType: 'secondary' },
  { heroName: '30 Days of Night', publisher: 'IDW', region: 'domestic', franchiseType: 'tertiary' },
];

const VALIANT_HEROES: HeroDefinition[] = [
  { heroName: 'X-O Manowar', publisher: 'Valiant', region: 'domestic', franchiseType: 'flagship' },
  { heroName: 'Bloodshot', publisher: 'Valiant', region: 'domestic', franchiseType: 'flagship' },
  { heroName: 'Harbinger', publisher: 'Valiant', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Shadowman', publisher: 'Valiant', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Ninjak', publisher: 'Valiant', region: 'domestic', franchiseType: 'secondary' },
  { heroName: 'Rai', publisher: 'Valiant', region: 'domestic', franchiseType: 'tertiary' },
  { heroName: 'Eternal Warrior', publisher: 'Valiant', region: 'domestic', franchiseType: 'tertiary' },
];

const FOREIGN_PUBLISHERS: HeroDefinition[] = [
  { heroName: 'Asterix', publisher: 'Dargaud (France)', region: 'foreign', franchiseType: 'flagship' },
  { heroName: 'Tintin', publisher: 'Casterman (Belgium)', region: 'foreign', franchiseType: 'flagship' },
  { heroName: 'Lucky Luke', publisher: 'Dargaud (France)', region: 'foreign', franchiseType: 'secondary' },
  { heroName: 'Spirou', publisher: 'Dupuis (Belgium)', region: 'foreign', franchiseType: 'secondary' },
  { heroName: 'Blueberry', publisher: 'Dargaud (France)', region: 'foreign', franchiseType: 'secondary' },
  { heroName: 'Valerian', publisher: 'Dargaud (France)', region: 'foreign', franchiseType: 'secondary' },
  { heroName: 'The Smurfs', publisher: 'Dupuis (Belgium)', region: 'foreign', franchiseType: 'flagship' },
  { heroName: 'XIII', publisher: 'Dargaud (France)', region: 'foreign', franchiseType: 'secondary' },
  { heroName: 'Thorgal', publisher: 'Le Lombard (Belgium)', region: 'foreign', franchiseType: 'secondary' },
  { heroName: 'Blake and Mortimer', publisher: 'Le Lombard (Belgium)', region: 'foreign', franchiseType: 'secondary' },
  { heroName: 'Corto Maltese', publisher: 'Casterman (Italy/France)', region: 'foreign', franchiseType: 'flagship' },
  { heroName: 'Dylan Dog', publisher: 'Bonelli (Italy)', region: 'foreign', franchiseType: 'flagship' },
  { heroName: 'Tex Willer', publisher: 'Bonelli (Italy)', region: 'foreign', franchiseType: 'flagship' },
  { heroName: 'Nathan Never', publisher: 'Bonelli (Italy)', region: 'foreign', franchiseType: 'secondary' },
  { heroName: 'Diabolik', publisher: 'Astorina (Italy)', region: 'foreign', franchiseType: 'flagship' },
  { heroName: 'Judge Dredd', publisher: '2000 AD (UK)', region: 'foreign', franchiseType: 'flagship' },
  { heroName: 'Dan Dare', publisher: 'Eagle (UK)', region: 'foreign', franchiseType: 'secondary' },
  { heroName: 'Captain Britain', publisher: 'Marvel UK', region: 'foreign', franchiseType: 'secondary' },
  { heroName: 'Strontium Dog', publisher: '2000 AD (UK)', region: 'foreign', franchiseType: 'secondary' },
  { heroName: 'Rogue Trooper', publisher: '2000 AD (UK)', region: 'foreign', franchiseType: 'secondary' },
  { heroName: 'Slaine', publisher: '2000 AD (UK)', region: 'foreign', franchiseType: 'secondary' },
  { heroName: 'Death Note', publisher: 'Shueisha (Japan)', region: 'foreign', franchiseType: 'flagship' },
  { heroName: 'Dragon Ball', publisher: 'Shueisha (Japan)', region: 'foreign', franchiseType: 'flagship' },
  { heroName: 'One Piece', publisher: 'Shueisha (Japan)', region: 'foreign', franchiseType: 'flagship' },
  { heroName: 'Naruto', publisher: 'Shueisha (Japan)', region: 'foreign', franchiseType: 'flagship' },
  { heroName: 'Bleach', publisher: 'Shueisha (Japan)', region: 'foreign', franchiseType: 'flagship' },
  { heroName: 'My Hero Academia', publisher: 'Shueisha (Japan)', region: 'foreign', franchiseType: 'flagship' },
  { heroName: 'Demon Slayer', publisher: 'Shueisha (Japan)', region: 'foreign', franchiseType: 'flagship' },
  { heroName: 'Attack on Titan', publisher: 'Kodansha (Japan)', region: 'foreign', franchiseType: 'flagship' },
  { heroName: 'Akira', publisher: 'Kodansha (Japan)', region: 'foreign', franchiseType: 'flagship' },
  { heroName: 'Sailor Moon', publisher: 'Kodansha (Japan)', region: 'foreign', franchiseType: 'flagship' },
  { heroName: 'Ghost in the Shell', publisher: 'Kodansha (Japan)', region: 'foreign', franchiseType: 'flagship' },
  { heroName: 'Berserk', publisher: 'Hakusensha (Japan)', region: 'foreign', franchiseType: 'flagship' },
  { heroName: 'Fullmetal Alchemist', publisher: 'Square Enix (Japan)', region: 'foreign', franchiseType: 'flagship' },
  { heroName: 'Neon Genesis Evangelion', publisher: 'Kadokawa (Japan)', region: 'foreign', franchiseType: 'flagship' },
  { heroName: 'Lone Wolf and Cub', publisher: 'Futabasha (Japan)', region: 'foreign', franchiseType: 'flagship' },
  { heroName: 'Mafalda', publisher: 'Ediciones de la Flor (Argentina)', region: 'foreign', franchiseType: 'flagship' },
  { heroName: 'Condorito', publisher: 'Zig-Zag (Chile)', region: 'foreign', franchiseType: 'secondary' },
  { heroName: 'El Eternauta', publisher: 'Hora Cero (Argentina)', region: 'foreign', franchiseType: 'flagship' },
  { heroName: 'Monica', publisher: 'Panini (Brazil)', region: 'foreign', franchiseType: 'flagship' },
];

interface ForeignPublisherDefinition {
  publisherName: string;
  country: string;
  localCurrency: string;
}

class AICatalogService {
  private progress: Map<string, CatalogProgress> = new Map();
  
  async catalogHero(hero: HeroDefinition): Promise<{
    seriesCount: number;
    keyCount: number;
    errors: string[];
  }> {
    const errors: string[] = [];
    let seriesCount = 0;
    let keyCount = 0;

    try {
      console.log(`[AI Catalog] Researching ${hero.heroName} from ${hero.publisher}...`);
      
      const seriesData = await openrouterService.researchHeroSeries(hero.heroName, hero.publisher);
      
      const allSeries = [
        ...seriesData.mainSeries.map(s => ({ ...s, isSpinoff: false })),
        ...seriesData.spinoffSeries.map(s => ({ ...s, isSpinoff: true }))
      ];
      
      seriesCount = allSeries.length;
      console.log(`[AI Catalog] Found ${seriesCount} series for ${hero.heroName}`);

      for (const series of allSeries) {
        try {
          await this.registerSeries({
            seriesName: series.seriesName,
            publisher: hero.publisher,
            startYear: series.startYear,
            endYear: series.endYear,
            volumeNumber: series.volumeNumber,
            totalIssues: series.totalIssues,
            franchise: hero.heroName,
            seriesType: series.seriesType,
            isMainTitle: !series.isSpinoff
          });

          const keysData = await openrouterService.researchSeriesKeys(
            series.seriesName,
            hero.publisher,
            series.startYear,
            series.endYear
          );

          const keysFromSeries = await this.insertKeys(series.seriesName, hero.publisher, keysData);
          keyCount += keysFromSeries;
          
          console.log(`[AI Catalog] ${series.seriesName}: ${keysFromSeries} keys cataloged`);
          
          await this.delay(1000);
          
        } catch (seriesError: unknown) {
          const errMsg = `Error processing ${series.seriesName}: ${seriesError instanceof Error ? seriesError.message : 'Unknown error'}`;
          errors.push(errMsg);
          console.error(`[AI Catalog] ${errMsg}`);
        }
      }

      for (const relatedChar of seriesData.relatedCharacters) {
        if (relatedChar.hasOwnSeries) {
          console.log(`[AI Catalog] Note: ${relatedChar.characterName} has own series - will be cataloged separately`);
        }
      }

    } catch (error: unknown) {
      const errMsg = `Error researching ${hero.heroName}: ${error instanceof Error ? error.message : 'Unknown error'}`;
      errors.push(errMsg);
      console.error(`[AI Catalog] ${errMsg}`);
    }

    return { seriesCount, keyCount, errors };
  }

  private async registerSeries(seriesInfo: {
    seriesName: string;
    publisher: string;
    startYear: number;
    endYear: number | null;
    volumeNumber: number;
    totalIssues: number;
    franchise: string;
    seriesType: string;
    isMainTitle: boolean;
  }): Promise<void> {
    const normalizedName = seriesInfo.seriesName.toLowerCase().replace(/[^a-z0-9]/g, ' ').trim();
    
    await db.query(sql`
      INSERT INTO comic_series_registry (
        id, series_name, normalized_name, publisher, start_year, end_year, 
        volume_number, total_issues, franchise, series_type, is_main_title
      ) VALUES (
        gen_random_uuid(),
        ${seriesInfo.seriesName},
        ${normalizedName},
        ${seriesInfo.publisher},
        ${seriesInfo.startYear},
        ${seriesInfo.endYear},
        ${seriesInfo.volumeNumber},
        ${seriesInfo.totalIssues},
        ${seriesInfo.franchise},
        ${seriesInfo.seriesType},
        ${seriesInfo.isMainTitle}
      )
      ON CONFLICT DO NOTHING
    `);
  }

  private async insertKeys(
    seriesName: string,
    publisher: string,
    keysData: Awaited<ReturnType<typeof openrouterService.researchSeriesKeys>>
  ): Promise<number> {
    let insertedCount = 0;

    const allKeys = [
      ...keysData.grails.map(k => ({ ...k, tier: 'grail' as const, score: 95 })),
      ...keysData.megaKeys.map(k => ({ ...k, tier: 'mega-key' as const, score: 80, estimatedValue: undefined })),
      ...keysData.majorKeys.map(k => ({ ...k, tier: 'major-key' as const, score: 65, estimatedValue: undefined })),
      ...keysData.minorKeys.map(k => ({ ...k, tier: 'minor-key' as const, score: 50, significantEvents: [], estimatedValue: undefined })),
    ];

    for (const key of allKeys) {
      try {
        const era = this.determineEra(key.publishYear);
        
        await db.query(sql`
          INSERT INTO key_issue_registry (
            series_name, issue_number, key_tier, key_score, key_reasons,
            first_appearances, significant_events, publish_year, era,
            verification_status, verification_sources
          ) VALUES (
            ${seriesName},
            ${key.issueNumber},
            ${key.tier},
            ${key.score},
            ${JSON.stringify(key.keyReasons)},
            ${JSON.stringify(key.firstAppearances)},
            ${JSON.stringify('significantEvents' in key ? key.significantEvents : [])},
            ${key.publishYear},
            ${era},
            'ai_generated',
            '["OpenRouter AI Research"]'
          )
          ON CONFLICT DO NOTHING
        `);
        insertedCount++;
      } catch (error) {
        console.error(`[AI Catalog] Error inserting key ${seriesName} #${key.issueNumber}:`, error);
      }
    }

    return insertedCount;
  }

  private determineEra(year: number): string {
    const regime = resolveProductionAge(year);
    const labels: Record<string, string> = {
      golden: 'Golden Age', silver: 'Silver Age', bronze: 'Bronze Age',
      copper: 'Copper Age', modern: 'Modern Age', post_modern: 'Modern Age',
    };
    return labels[regime] ?? 'Modern Age';
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async catalogPublisher(
    publisherName: string,
    heroes: HeroDefinition[]
  ): Promise<CatalogProgress> {
    const progress: CatalogProgress = {
      publisher: publisherName,
      heroesProcessed: 0,
      seriesDiscovered: 0,
      keysDiscovered: 0,
      errors: []
    };

    console.log(`\n${'='.repeat(60)}`);
    console.log(`[AI Catalog] Starting ${publisherName} cataloging (${heroes.length} heroes)`);
    console.log(`${'='.repeat(60)}\n`);

    for (const hero of heroes) {
      const result = await this.catalogHero(hero);
      progress.heroesProcessed++;
      progress.seriesDiscovered += result.seriesCount;
      progress.keysDiscovered += result.keyCount;
      progress.errors.push(...result.errors);
      
      console.log(`[AI Catalog] ${publisherName} Progress: ${progress.heroesProcessed}/${heroes.length} heroes, ${progress.keysDiscovered} keys`);
      
      await this.delay(2000);
    }

    this.progress.set(publisherName, progress);
    return progress;
  }

  async catalogAllMarvel(): Promise<CatalogProgress> {
    return this.catalogPublisher('Marvel', MARVEL_HEROES);
  }

  async catalogAllDC(): Promise<CatalogProgress> {
    return this.catalogPublisher('DC', DC_HEROES);
  }

  async catalogAllImage(): Promise<CatalogProgress> {
    return this.catalogPublisher('Image', IMAGE_HEROES);
  }

  async catalogAllDarkHorse(): Promise<CatalogProgress> {
    return this.catalogPublisher('Dark Horse', DARK_HORSE_HEROES);
  }

  async catalogAllIDW(): Promise<CatalogProgress> {
    return this.catalogPublisher('IDW', IDW_HEROES);
  }

  async catalogAllValiant(): Promise<CatalogProgress> {
    return this.catalogPublisher('Valiant', VALIANT_HEROES);
  }

  async catalogAllForeign(): Promise<CatalogProgress> {
    return this.catalogPublisher('Foreign Publishers', FOREIGN_PUBLISHERS);
  }

  async catalogEverything(): Promise<{
    domestic: CatalogProgress[];
    foreign: CatalogProgress[];
    totalKeys: number;
    totalSeries: number;
  }> {
    const domestic: CatalogProgress[] = [];
    const foreign: CatalogProgress[] = [];
    
    console.log('\n🚀 STARTING COMPREHENSIVE COMIC CATALOG\n');
    
    domestic.push(await this.catalogAllMarvel());
    domestic.push(await this.catalogAllDC());
    domestic.push(await this.catalogAllImage());
    domestic.push(await this.catalogAllDarkHorse());
    domestic.push(await this.catalogAllIDW());
    domestic.push(await this.catalogAllValiant());
    
    foreign.push(await this.catalogAllForeign());

    const totalKeys = [...domestic, ...foreign].reduce((sum, p) => sum + p.keysDiscovered, 0);
    const totalSeries = [...domestic, ...foreign].reduce((sum, p) => sum + p.seriesDiscovered, 0);

    console.log('\n✅ CATALOGING COMPLETE');
    console.log(`Total Series: ${totalSeries}`);
    console.log(`Total Keys: ${totalKeys}`);

    return { domestic, foreign, totalKeys, totalSeries };
  }

  async verifyCatalog(): Promise<{
    verified: boolean;
    issues: string[];
    stats: {
      totalSeries: number;
      totalKeys: number;
      keysByTier: Record<string, number>;
      keysByPublisher: Record<string, number>;
    };
  }> {
    console.log('\n🔍 VERIFYING CATALOG WITH AI...\n');

    const seriesResult = await db.query(sql`
      SELECT COUNT(*) as count FROM comic_series_registry
    `);
    const totalSeries = Number((seriesResult.rows[0] as Record<string, unknown>)?.count || 0);

    const keysResult = await db.query(sql`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN key_tier = 'grail' THEN 1 ELSE 0 END) as grails,
        SUM(CASE WHEN key_tier = 'mega-key' THEN 1 ELSE 0 END) as mega_keys,
        SUM(CASE WHEN key_tier = 'major-key' THEN 1 ELSE 0 END) as major_keys,
        SUM(CASE WHEN key_tier = 'minor-key' THEN 1 ELSE 0 END) as minor_keys
      FROM key_issue_registry
    `);
    const keyStats = keysResult.rows[0] as Record<string, unknown>;

    const publisherResult = await db.query(sql`
      SELECT 
        CASE 
          WHEN series_name LIKE '%Amazing Spider-Man%' OR series_name LIKE '%Uncanny X-Men%' OR series_name LIKE '%Avengers%' THEN 'Marvel'
          WHEN series_name LIKE '%Detective Comics%' OR series_name LIKE '%Batman%' OR series_name LIKE '%Superman%' THEN 'DC'
          WHEN series_name LIKE '%Spawn%' OR series_name LIKE '%Walking Dead%' THEN 'Image'
          WHEN series_name LIKE '%Hellboy%' THEN 'Dark Horse'
          WHEN series_name LIKE '%TMNT%' OR series_name LIKE '%Transformers%' THEN 'IDW'
          ELSE 'Other'
        END as publisher,
        COUNT(*) as count
      FROM key_issue_registry
      GROUP BY 1
    `);

    const keysByPublisher: Record<string, number> = {};
    for (const row of publisherResult.rows) {
      const r = row as Record<string, unknown>;
      keysByPublisher[String(r.publisher)] = Number(r.count);
    }

    const issues: string[] = [];
    
    if (totalSeries < 100) {
      issues.push(`Low series count: ${totalSeries} (expected 100+)`);
    }
    if (Number(keyStats.grails) < 30) {
      issues.push(`Low grail count: ${keyStats.grails} (expected 30+)`);
    }
    if (Number(keyStats.minor_keys) < Number(keyStats.major_keys)) {
      issues.push('Minor keys should outnumber major keys');
    }

    return {
      verified: issues.length === 0,
      issues,
      stats: {
        totalSeries,
        totalKeys: Number(keyStats.total),
        keysByTier: {
          grail: Number(keyStats.grails),
          'mega-key': Number(keyStats.mega_keys),
          'major-key': Number(keyStats.major_keys),
          'minor-key': Number(keyStats.minor_keys)
        },
        keysByPublisher
      }
    };
  }

  async getCurrentStats(): Promise<{
    totalSeries: number;
    totalKeys: number;
    byPublisher: Record<string, { series: number; keys: number }>;
    byTier: Record<string, number>;
  }> {
    const seriesResult = await db.query(sql`
      SELECT publisher, COUNT(*) as count 
      FROM comic_series_registry 
      GROUP BY publisher
    `);

    const keysResult = await db.query(sql`
      SELECT key_tier, COUNT(*) as count 
      FROM key_issue_registry 
      GROUP BY key_tier
    `);

    const totalKeysResult = await db.query(sql`
      SELECT COUNT(*) as count FROM key_issue_registry
    `);

    const byPublisher: Record<string, { series: number; keys: number }> = {};
    for (const row of seriesResult.rows) {
      const r = row as Record<string, unknown>;
      byPublisher[String(r.publisher)] = {
        series: Number(r.count),
        keys: 0
      };
    }

    const byTier: Record<string, number> = {};
    for (const row of keysResult.rows) {
      const r = row as Record<string, unknown>;
      byTier[String(r.key_tier)] = Number(r.count);
    }

    const totalKeys = Number((totalKeysResult.rows[0] as Record<string, unknown>)?.count || 0);
    const totalSeries = Object.values(byPublisher).reduce((sum, p) => sum + p.series, 0);

    return { totalSeries, totalKeys, byPublisher, byTier };
  }
}

export const aiCatalogService = new AICatalogService();
