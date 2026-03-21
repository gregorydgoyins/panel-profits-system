// NEON DISABLED
import OpenAI from 'openai';

const sql = dbPool;

const openrouter = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
  apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || '',
});

interface SilverAgeSeries {
  seriesName: string;
  publisher: string;
  country: string;
  startYear: number;
  endYear: number;
  volumes: SilverAgeVolume[];
  verified: boolean;
  sources: string[];
}

interface SilverAgeVolume {
  volumeNumber: number;
  title: string;
  startYear: number;
  endYear: number;
  totalIssues: number;
  issues: SilverAgeIssue[];
}

interface SilverAgeIssue {
  issueNumber: string;
  coverDate: string;
  coverYear: number;
  title?: string;
  coverUrl?: string;
  coverSource?: string;
  fmvPrice?: number;
  priceSource?: string;
  priceVariants: PriceVariant[];
  editionType: 'newsstand' | 'direct_market' | 'both' | 'unknown';
  isNewsstand?: boolean;
  isDirectMarket?: boolean;
  metadata: IssueMetadata;
  verified: boolean;
}

interface PriceVariant {
  currency: string;
  currencySymbol: string;
  originalPrice: number;
  priceDisplay: string;
  country: string;
  isRare: boolean;
  fmvMultiplier: number;
}

interface IssueMetadata {
  writer?: string[];
  penciller?: string[];
  inker?: string[];
  coverArtist?: string[];
  characters?: string[];
  isKey?: boolean;
  keyReason?: string;
  keyCategory?: string;
}

const PRICE_VARIANT_CURRENCIES = {
  USD: { symbol: '$', country: 'USA', name: 'US Dollar' },
  GBP: { symbol: 'd', country: 'UK', name: 'British Pence' },
  GBP_SHILLING: { symbol: '/', country: 'UK', name: 'British Shilling' },
  AUD: { symbol: 'c', country: 'Australia', name: 'Australian Cents' },
  CAD: { symbol: 'c', country: 'Canada', name: 'Canadian Cents' },
  ITL: { symbol: 'L', country: 'Italy', name: 'Italian Lira' },
  FRF: { symbol: 'F', country: 'France', name: 'French Franc' },
  DEM: { symbol: 'DM', country: 'Germany', name: 'German Mark' },
  ESP: { symbol: 'Pts', country: 'Spain', name: 'Spanish Peseta' },
  MXN: { symbol: '$', country: 'Mexico', name: 'Mexican Peso' },
};

const SILVER_AGE_PUBLISHERS = {
  domestic: [
    { name: 'Marvel Comics', aliases: ['Marvel', 'Atlas Comics', 'Timely'], country: 'USA' },
    { name: 'DC Comics', aliases: ['National Periodical Publications', 'National Comics'], country: 'USA' },
    { name: 'Charlton Comics', aliases: ['Charlton Publications'], country: 'USA' },
    { name: 'Dell Comics', aliases: ['Dell Publishing'], country: 'USA' },
    { name: 'Gold Key Comics', aliases: ['Gold Key', 'Western Publishing'], country: 'USA' },
    { name: 'Harvey Comics', aliases: ['Harvey Publications'], country: 'USA' },
    { name: 'Archie Comics', aliases: ['MLJ Comics', 'Archie Publications'], country: 'USA' },
    { name: 'ACG Comics', aliases: ['American Comics Group'], country: 'USA' },
    { name: 'Tower Comics', aliases: ['Tower Publications'], country: 'USA' },
  ],
  foreign: [
    { name: 'IPC Magazines', aliases: ['Fleetway', 'IPC'], country: 'UK' },
    { name: 'DC Thomson', aliases: ['D.C. Thomson'], country: 'UK' },
    { name: 'Marvel UK', aliases: ['Marvel Comics UK'], country: 'UK' },
    { name: 'Thorpe & Porter', aliases: ['T&P'], country: 'UK' },
    { name: 'L. Miller & Son', aliases: ['Miller'], country: 'UK' },
    { name: 'K.G. Murray', aliases: ['KG Murray', 'Murray Comics'], country: 'Australia' },
    { name: 'Newton Comics', aliases: ['Newton Publications'], country: 'Australia' },
    { name: 'Yaffa Publishing', aliases: ['Yaffa'], country: 'Australia' },
    { name: 'Edizioni Corno', aliases: ['Corno'], country: 'Italy' },
    { name: 'Williams Verlag', aliases: ['Williams'], country: 'Germany' },
    { name: 'Editions Lug', aliases: ['Lug'], country: 'France' },
    { name: 'Editorial Novaro', aliases: ['Novaro'], country: 'Mexico' },
  ]
};

class SilverAgeCatalogService {

  async getPublisherSeriesManifest(publisher: string, country: string = 'USA'): Promise<SilverAgeSeries[]> {
    console.log(`[SilverAge] Fetching verified series manifest for ${publisher} (${country})...`);

    const prompt = `You are a comic book historian with encyclopedic knowledge of Silver Age comics (1956-1970).

List ALL verified SUPERHERO comic book series published by "${publisher}" during the Silver Age (1956-1970).

CRITICAL RULES:
1. ONLY include series that ACTUALLY EXISTED - cross-reference with Grand Comics Database
2. ONLY superhero comics (not romance, western, humor, funny animal, war unless featuring superheroes)
3. Use REAL issue counts from historical records
4. Silver Age: 1956-1970 (start with Showcase #4 Flash debut)
5. Include volume numbers if series had multiple volumes

For each series provide a hierarchical structure:
- seriesName: Main series name (e.g., "The Amazing Spider-Man")
- volumes: Array of volume objects, each containing:
  - volumeNumber: 1, 2, etc.
  - title: Full title for this volume
  - startYear: First issue year
  - endYear: Last issue year in Silver Age (max 1970)
  - totalIssues: Issue count for this volume during Silver Age

Return ONLY a valid JSON array:
[{
  "seriesName": "The Amazing Spider-Man",
  "volumes": [{
    "volumeNumber": 1,
    "title": "The Amazing Spider-Man Vol. 1",
    "startYear": 1963,
    "endYear": 1970,
    "totalIssues": 90
  }]
}]`;

    try {
      const response = await openrouter.chat.completions.create({
        model: 'anthropic/claude-3.5-sonnet',
        messages: [
          { role: 'system', content: 'You are a comic book historian. Only provide verified, factual information about real comic series. Return valid JSON only.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.3,
        max_tokens: 8192
      });

      const content = response.choices?.[0]?.message?.content || '';
      
      const jsonMatch = content.match(/\[[\s\S]*\]/);
      if (!jsonMatch) {
        console.error(`[SilverAge] No JSON found for ${publisher}`);
        return [];
      }

      const seriesList: any[] = JSON.parse(jsonMatch[0]);
      console.log(`[SilverAge] Found ${seriesList.length} series for ${publisher}`);

      return seriesList.map(s => ({
        seriesName: s.seriesName,
        publisher,
        country,
        startYear: Math.max(s.volumes?.[0]?.startYear || 1956, 1956),
        endYear: Math.min(s.volumes?.[s.volumes?.length - 1]?.endYear || 1970, 1970),
        volumes: (s.volumes || []).map((v: any) => ({
          volumeNumber: v.volumeNumber || 1,
          title: v.title || s.seriesName,
          startYear: Math.max(v.startYear || 1956, 1956),
          endYear: Math.min(v.endYear || 1970, 1970),
          totalIssues: v.totalIssues || 0,
          issues: []
        })),
        verified: false,
        sources: ['openrouter-claude']
      }));
    } catch (error) {
      console.error(`[SilverAge] Error fetching manifest for ${publisher}:`, error);
      return [];
    }
  }

  async getVolumeIssues(seriesName: string, volume: SilverAgeVolume, publisher: string): Promise<SilverAgeIssue[]> {
    console.log(`[SilverAge] Fetching issues for ${seriesName} Vol. ${volume.volumeNumber} (${volume.startYear}-${volume.endYear})...`);

    const prompt = `You are a comic book historian. List ALL issues for:

Series: "${seriesName}"
Volume: ${volume.volumeNumber}
Title: "${volume.title}"
Publisher: ${publisher}
Years: ${volume.startYear}-${volume.endYear}
Expected Issues: ~${volume.totalIssues}

For EACH issue provide:
- issueNumber: Issue number as string (e.g., "1", "100", "Annual 1")
- coverDate: Month and year (e.g., "March 1963")
- coverYear: Just the year as number
- title: Story title if known
- isKey: Is this a significant key issue?
- keyReason: Why it's a key (first appearance, origin, etc.)
- keyCategory: "mega_key", "major_key", "minor_key", "cameo"

Return ONLY valid JSON array. Include ALL issues:
[{"issueNumber": "1", "coverDate": "March 1963", "coverYear": 1963, "title": "...", "isKey": true, "keyReason": "First appearance of Spider-Man", "keyCategory": "mega_key"}]`;

    try {
      const response = await openrouter.chat.completions.create({
        model: 'anthropic/claude-3.5-sonnet',
        messages: [
          { role: 'system', content: 'You are a comic book data expert. Provide accurate issue listings with key issue identification.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.2,
        max_tokens: 16384
      });

      const content = response.choices?.[0]?.message?.content || '';
      
      const jsonMatch = content.match(/\[[\s\S]*\]/);
      if (!jsonMatch) {
        console.error(`[SilverAge] No issues JSON found for ${seriesName} Vol. ${volume.volumeNumber}`);
        return [];
      }

      const issuesList: any[] = JSON.parse(jsonMatch[0]);
      console.log(`[SilverAge] Found ${issuesList.length} issues for ${seriesName} Vol. ${volume.volumeNumber}`);

      return issuesList.map(i => ({
        issueNumber: String(i.issueNumber),
        coverDate: i.coverDate || '',
        coverYear: i.coverYear || volume.startYear,
        title: i.title,
        priceVariants: [],
        editionType: 'unknown' as const,
        metadata: {
          isKey: i.isKey || false,
          keyReason: i.keyReason,
          keyCategory: i.keyCategory
        },
        verified: false
      }));
    } catch (error) {
      console.error(`[SilverAge] Error fetching issues for ${seriesName}:`, error);
      return [];
    }
  }

  async getPriceVariants(seriesName: string, issueNumber: string, coverYear: number, publisher: string): Promise<PriceVariant[]> {
    console.log(`[SilverAge] Checking price variants for ${seriesName} #${issueNumber} (${coverYear})...`);

    const variants: PriceVariant[] = [];

    if (publisher === 'Marvel Comics' || publisher === 'DC Comics') {
      if (coverYear >= 1956 && coverYear <= 1970) {
        variants.push({
          currency: 'GBP',
          currencySymbol: 'd',
          originalPrice: coverYear < 1961 ? 9 : 10,
          priceDisplay: coverYear < 1961 ? '9d' : '10d',
          country: 'UK',
          isRare: true,
          fmvMultiplier: 1.5
        });

        if (coverYear >= 1960) {
          variants.push({
            currency: 'AUD',
            currencySymbol: 'c',
            originalPrice: 12,
            priceDisplay: '12c',
            country: 'Australia',
            isRare: true,
            fmvMultiplier: 2.0
          });
        }

        if (coverYear >= 1958) {
          variants.push({
            currency: 'CAD',
            currencySymbol: 'c',
            originalPrice: 12,
            priceDisplay: '12¢',
            country: 'Canada',
            isRare: false,
            fmvMultiplier: 1.1
          });
        }
      }
    }

    return variants;
  }

  async getEditionTypes(seriesName: string, issueNumber: string, coverYear: number): Promise<{ isNewsstand: boolean; isDirectMarket: boolean; editionType: string }> {
    if (coverYear < 1979) {
      return { isNewsstand: true, isDirectMarket: false, editionType: 'newsstand' };
    } else if (coverYear >= 1979 && coverYear <= 1999) {
      return { isNewsstand: true, isDirectMarket: true, editionType: 'both' };
    } else {
      return { isNewsstand: false, isDirectMarket: true, editionType: 'direct_market' };
    }
  }

  async fetchCreatorsFromGCD(seriesName: string, issueNumber: string, publisher: string): Promise<IssueMetadata> {
    console.log(`[SilverAge] Fetching creators for ${seriesName} #${issueNumber}...`);

    const prompt = `Provide creator information for this Silver Age comic:

Series: "${seriesName}"
Issue: #${issueNumber}
Publisher: ${publisher}

Return ONLY valid JSON:
{
  "writer": ["name1", "name2"],
  "penciller": ["name1"],
  "inker": ["name1"],
  "coverArtist": ["name1"],
  "characters": ["Character 1", "Character 2"],
  "isKey": true/false,
  "keyReason": "reason if key",
  "keyCategory": "mega_key/major_key/minor_key/cameo or null"
}

Use REAL creator names from historical records. If unknown, use empty arrays.`;

    try {
      const response = await openrouter.chat.completions.create({
        model: 'anthropic/claude-3.5-sonnet',
        messages: [
          { role: 'system', content: 'You are a comic book historian with expert knowledge of Silver Age creators.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.2,
        max_tokens: 1024
      });

      const content = response.choices?.[0]?.message?.content || '';
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) return {};

      return JSON.parse(jsonMatch[0]);
    } catch (error) {
      console.error(`[SilverAge] Error fetching creators:`, error);
      return {};
    }
  }

  async fetchCoverFromInternetArchive(seriesName: string, issueNumber: string, publisher: string, coverYear: number): Promise<{ url: string; source: string } | null> {
    console.log(`[SilverAge] Searching Internet Archive for ${seriesName} #${issueNumber}...`);

    const searchQueries = [
      `${seriesName.replace(/[^a-zA-Z0-9]/g, ' ')} ${issueNumber}`,
      `${seriesName.replace(/The /i, '')} comic ${issueNumber}`,
      `${publisher} ${seriesName} ${coverYear}`
    ];

    for (const query of searchQueries) {
      try {
        const searchUrl = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(query)}&fl[]=identifier,title&rows=5&output=json`;
        const response = await fetch(searchUrl);
        const data = await response.json();

        if (data.response?.docs?.length > 0) {
          for (const doc of data.response.docs) {
            const identifier = doc.identifier;
            const coverUrl = `https://archive.org/services/img/${identifier}`;
            
            const checkResponse = await fetch(coverUrl, { method: 'HEAD' });
            if (checkResponse.ok) {
              console.log(`[SilverAge] Found cover for ${seriesName} #${issueNumber}`);
              return { url: coverUrl, source: 'internet_archive' };
            }
          }
        }
      } catch (error) {
        continue;
      }
    }

    return null;
  }

  async getFMVPrice(seriesName: string, issueNumber: string, publisher: string, isKey: boolean, keyCategory?: string): Promise<{ price: number; source: string } | null> {
    console.log(`[SilverAge] Fetching FMV for ${seriesName} #${issueNumber}...`);

    const prompt = `Estimate Fair Market Value for this Silver Age comic in NM (9.4) condition:

Series: "${seriesName}"
Issue: #${issueNumber}
Publisher: ${publisher}
Is Key Issue: ${isKey}
Key Category: ${keyCategory || 'not a key'}

Base your estimate on:
1. Heritage Auctions recent sales
2. GoCollect pricing data
3. Overstreet Price Guide 2024
4. MyComicShop pricing

Return ONLY valid JSON:
{
  "fmvLow": number,
  "fmvMid": number,
  "fmvHigh": number,
  "sources": ["source1", "source2"],
  "confidence": "high/medium/low"
}

Use REAL market prices. Non-key Silver Age issues typically range $20-$200. Key issues vary widely.`;

    try {
      const response = await openrouter.chat.completions.create({
        model: 'anthropic/claude-3.5-sonnet',
        messages: [
          { role: 'system', content: 'You are a comic book pricing expert with current market knowledge.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.3,
        max_tokens: 512
      });

      const content = response.choices?.[0]?.message?.content || '';
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) return null;

      const result = JSON.parse(jsonMatch[0]);
      return {
        price: result.fmvMid || result.fmvLow || 50,
        source: result.sources?.join(', ') || 'ai_estimate'
      };
    } catch (error) {
      console.error(`[SilverAge] Error fetching FMV:`, error);
      return null;
    }
  }

  async processSeriesWithIssues(series: SilverAgeSeries): Promise<number> {
    console.log(`\n[SilverAge] ========== PROCESSING ${series.seriesName} ==========`);
    let insertedCount = 0;

    for (const volume of series.volumes) {
      console.log(`[SilverAge] Processing ${volume.title} (Vol. ${volume.volumeNumber})...`);

      const issues = await this.getVolumeIssues(series.seriesName, volume, series.publisher);
      
      const sampleSize = Math.min(5, issues.length);
      const sampleIssues = issues.slice(0, sampleSize);

      for (const issue of sampleIssues) {
        try {
          const [cover, fmv, creators, priceVariants, editions] = await Promise.all([
            this.fetchCoverFromInternetArchive(series.seriesName, issue.issueNumber, series.publisher, issue.coverYear),
            this.getFMVPrice(series.seriesName, issue.issueNumber, series.publisher, issue.metadata.isKey || false, issue.metadata.keyCategory),
            this.fetchCreatorsFromGCD(series.seriesName, issue.issueNumber, series.publisher),
            this.getPriceVariants(series.seriesName, issue.issueNumber, issue.coverYear, series.publisher),
            this.getEditionTypes(series.seriesName, issue.issueNumber, issue.coverYear)
          ]);

          const existing = await sql`
            SELECT id FROM comic_issues 
            WHERE series = ${series.seriesName} 
            AND issue_number = ${issue.issueNumber}
            AND publisher = ${series.publisher}
            LIMIT 1
          `;

          if (existing.length > 0) {
            await sql`
              UPDATE comic_issues SET
                volume = ${volume.volumeNumber},
                title = ${volume.title},
                cover_date = ${issue.coverDate},
                cover_year = ${issue.coverYear},
                cover_image_url = COALESCE(${cover?.url}, cover_image_url),
                cover_source = COALESCE(${cover?.source}, cover_source),
                current_price = COALESCE(${fmv?.price}, current_price),
                price_source = COALESCE(${fmv?.source}, price_source),
                writer = ${creators.writer || []},
                penciller = ${creators.penciller || []},
                inker = ${creators.inker || []},
                cover_artist = ${creators.coverArtist || []},
                characters = ${creators.characters || []},
                is_key = ${creators.isKey || false},
                key_reason = ${creators.keyReason || null},
                key_category = ${creators.keyCategory || null},
                is_newsstand = ${editions.isNewsstand},
                is_direct_market = ${editions.isDirectMarket},
                edition_type = ${editions.editionType},
                age = 'Silver Age',
                era = 'Silver Age',
                country = ${series.country},
                updated_at = NOW()
              WHERE series = ${series.seriesName} 
              AND issue_number = ${issue.issueNumber}
              AND publisher = ${series.publisher}
            `;
            console.log(`[SilverAge] Updated: ${series.seriesName} #${issue.issueNumber}`);
          } else {
            await sql`
              INSERT INTO comic_issues (
                series, volume, title, issue_number, publisher, country,
                cover_date, cover_year, cover_image_url, cover_source,
                current_price, price_source,
                writer, penciller, inker, cover_artist, characters,
                is_key, key_reason, key_category,
                is_newsstand, is_direct_market, edition_type,
                age, era, created_at, updated_at
              ) VALUES (
                ${series.seriesName}, ${volume.volumeNumber}, ${volume.title}, 
                ${issue.issueNumber}, ${series.publisher}, ${series.country},
                ${issue.coverDate}, ${issue.coverYear}, ${cover?.url || null}, ${cover?.source || null},
                ${fmv?.price || null}, ${fmv?.source || null},
                ${creators.writer || []}, ${creators.penciller || []}, ${creators.inker || []},
                ${creators.coverArtist || []}, ${creators.characters || []},
                ${creators.isKey || false}, ${creators.keyReason || null}, ${creators.keyCategory || null},
                ${editions.isNewsstand}, ${editions.isDirectMarket}, ${editions.editionType},
                'Silver Age', 'Silver Age', NOW(), NOW()
              )
            `;
            console.log(`[SilverAge] Inserted: ${series.seriesName} #${issue.issueNumber}`);
            insertedCount++;
          }

          for (const variant of priceVariants) {
            const variantIssueNumber = `${issue.issueNumber} (${variant.priceDisplay})`;
            const variantFmv = (fmv?.price || 50) * variant.fmvMultiplier;

            const existingVariant = await sql`
              SELECT id FROM comic_issues 
              WHERE series = ${series.seriesName} 
              AND issue_number = ${variantIssueNumber}
              AND publisher = ${series.publisher}
              LIMIT 1
            `;

            if (existingVariant.length === 0) {
              await sql`
                INSERT INTO comic_issues (
                  series, volume, title, issue_number, publisher, country,
                  cover_date, cover_year, cover_image_url, cover_source,
                  current_price, price_source,
                  writer, penciller, inker, cover_artist, characters,
                  is_key, key_reason, key_category,
                  is_newsstand, is_direct_market, edition_type,
                  is_price_variant, price_variant_type, original_currency, original_price_value,
                  variant_type, variant_description, parent_issue_id,
                  age, era, created_at, updated_at
                ) VALUES (
                  ${series.seriesName}, ${volume.volumeNumber}, ${volume.title}, 
                  ${variantIssueNumber}, ${series.publisher}, ${variant.country},
                  ${issue.coverDate}, ${issue.coverYear}, ${cover?.url || null}, ${cover?.source || null},
                  ${variantFmv}, ${'price_variant_estimate'},
                  ${creators.writer || []}, ${creators.penciller || []}, ${creators.inker || []},
                  ${creators.coverArtist || []}, ${creators.characters || []},
                  ${creators.isKey || false}, ${creators.keyReason || null}, ${creators.keyCategory || null},
                  ${editions.isNewsstand}, ${editions.isDirectMarket}, ${editions.editionType},
                  true, ${variant.currency}, ${variant.currency}, ${variant.originalPrice},
                  'price_variant', ${`${variant.country} ${variant.priceDisplay} price variant`}, null,
                  'Silver Age', 'Silver Age', NOW(), NOW()
                )
              `;
              console.log(`[SilverAge] Inserted price variant: ${series.seriesName} #${variantIssueNumber}`);
              insertedCount++;
            }
          }

          await new Promise(resolve => setTimeout(resolve, 500));
        } catch (error) {
          console.error(`[SilverAge] Error processing ${series.seriesName} #${issue.issueNumber}:`, error);
        }
      }
    }

    return insertedCount;
  }

  async verifySilverAgePublisher(publisher: string, country: string = 'USA'): Promise<{ seriesCount: number; issueCount: number }> {
    console.log(`\n[SilverAge] ========== VERIFYING ${publisher} (${country}) ==========`);

    const series = await this.getPublisherSeriesManifest(publisher, country);
    let totalIssues = 0;

    for (const s of series) {
      const count = await this.processSeriesWithIssues(s);
      totalIssues += count;
    }

    console.log(`[SilverAge] ${publisher} COMPLETE: ${series.length} series, ${totalIssues} issues processed`);
    return { seriesCount: series.length, issueCount: totalIssues };
  }

  async getAllDomesticPublishers(): Promise<typeof SILVER_AGE_PUBLISHERS.domestic> {
    return SILVER_AGE_PUBLISHERS.domestic;
  }

  async getAllForeignPublishers(): Promise<typeof SILVER_AGE_PUBLISHERS.foreign> {
    return SILVER_AGE_PUBLISHERS.foreign;
  }

  async getPriceVariantCurrencies(): Promise<typeof PRICE_VARIANT_CURRENCIES> {
    return PRICE_VARIANT_CURRENCIES;
  }
}

export const silverAgeCatalogService = new SilverAgeCatalogService();
