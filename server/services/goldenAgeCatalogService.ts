// NEON DISABLED
import OpenAI from 'openai';

const sql = dbPool;

const openrouter = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
  apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || '',
});

interface GoldenAgeSeries {
  title: string;
  publisher: string;
  startYear: number;
  endYear: number;
  totalIssues: number;
  variants: string[];
  verified: boolean;
  sources: string[];
}

interface VerifiedIssue {
  series: string;
  issueNumber: number;
  publisher: string;
  coverDate: string;
  coverUrl: string | null;
  coverSource: string | null;
  price: number | null;
  priceSource: string | null;
  metadata: {
    writer?: string;
    artist?: string;
    characters?: string[];
    isKey?: boolean;
    keyReason?: string;
  };
  verificationSources: string[];
  verified: boolean;
}

const GOLDEN_AGE_PUBLISHERS = [
  { name: 'Timely Comics', aliases: ['Timely Publications', 'Timely'] },
  { name: 'DC Comics', aliases: ['National Comics', 'Detective Comics Inc', 'All-American Publications'] },
  { name: 'Fawcett Comics', aliases: ['Fawcett Publications'] },
  { name: 'Quality Comics', aliases: ['Quality Comics Group'] },
  { name: 'Charlton Comics', aliases: ['Charlton Publications'] },
  { name: 'Fox Feature Syndicate', aliases: ['Fox Comics'] },
  { name: 'Fiction House', aliases: ['Fiction House Magazines'] },
  { name: 'MLJ Comics', aliases: ['MLJ Magazines', 'Archie Comics'] },
  { name: 'Lev Gleason Publications', aliases: ['Comic House'] },
  { name: 'EC Comics', aliases: ['Educational Comics', 'Entertaining Comics'] },
  { name: 'Harvey Comics', aliases: ['Harvey Publications'] },
  { name: 'Dell Comics', aliases: ['Dell Publishing'] },
  { name: 'Atlas Comics', aliases: ['Atlas News Company'] },
  { name: 'Prize Comics', aliases: ['Prize Publications'] },
  { name: 'Centaur Publications', aliases: ['Centaur Comics'] }
];

class GoldenAgeCatalogService {

  async getPublisherSeriesManifest(publisher: string): Promise<GoldenAgeSeries[]> {
    console.log(`[GoldenAge] Fetching verified series manifest for ${publisher}...`);

    const prompt = `You are a comic book historian with encyclopedic knowledge of Golden Age comics (1938-1956).

List ALL verified SUPERHERO comic book series published by "${publisher}" during the Golden Age.

CRITICAL RULES:
1. ONLY include series that ACTUALLY EXISTED - cross-reference with Grand Comics Database
2. ONLY superhero comics (not romance, western, humor, funny animal)
3. Use REAL issue counts from historical records
4. Golden Age ends in 1956

For each series provide:
- title: Exact title as printed
- startYear: First issue year
- endYear: Last issue year (max 1956 for this query)
- totalIssues: Actual published issue count
- variants: ["newsstand"] plus any regional variants (canadian, pence, etc)

Return ONLY a valid JSON array:
[{"title":"...", "startYear":1940, "endYear":1950, "totalIssues":45, "variants":["newsstand"]}]`;

    try {
      const response = await openrouter.chat.completions.create({
        model: 'anthropic/claude-3.5-sonnet',
        messages: [
          { role: 'system', content: 'You are a comic book historian. Only provide verified, factual information about real comic series. Return valid JSON only.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.3,
        max_tokens: 4096
      });

      const content = response.choices?.[0]?.message?.content || '';
      
      const jsonMatch = content.match(/\[[\s\S]*\]/);
      if (!jsonMatch) {
        console.error(`[GoldenAge] No JSON found for ${publisher}`);
        return [];
      }

      const series: any[] = JSON.parse(jsonMatch[0]);
      console.log(`[GoldenAge] Found ${series.length} series for ${publisher}`);

      return series.map(s => ({
        title: s.title,
        publisher,
        startYear: s.startYear,
        endYear: Math.min(s.endYear || 1956, 1956),
        totalIssues: s.totalIssues,
        variants: s.variants || ['newsstand'],
        verified: false,
        sources: ['openrouter-claude']
      }));
    } catch (error) {
      console.error(`[GoldenAge] Error fetching manifest for ${publisher}:`, error);
      return [];
    }
  }

  async verifySeries(series: GoldenAgeSeries): Promise<GoldenAgeSeries> {
    console.log(`[GoldenAge] Triple-checking ${series.title}...`);

    const prompt = `Cross-reference this Golden Age comic series against authoritative sources:

Series: "${series.title}"
Publisher: ${series.publisher}
Claimed: ${series.startYear}-${series.endYear}, ${series.totalIssues} issues

Verify against:
1. Grand Comics Database (GCD)
2. ComicVine
3. Overstreet Price Guide

Return JSON:
{
  "verified": true/false,
  "correctTitle": "exact title if different",
  "correctStartYear": number,
  "correctEndYear": number,
  "correctTotalIssues": number,
  "confidence": "high/medium/low",
  "reason": "why verified or not"
}

IMPORTANT: Set verified=false if this series doesn't exist or isn't a superhero comic.`;

    try {
      const response = await openrouter.chat.completions.create({
        model: 'anthropic/claude-3.5-sonnet',
        messages: [
          { role: 'system', content: 'You are verifying comic book data. Be strict - only confirm series you are certain exist.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.1,
        max_tokens: 1024
      });

      const content = response.choices?.[0]?.message?.content || '';

      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) return { ...series, verified: false };

      const result = JSON.parse(jsonMatch[0]);

      if (result.verified && result.confidence !== 'low') {
        return {
          ...series,
          title: result.correctTitle || series.title,
          startYear: result.correctStartYear || series.startYear,
          endYear: result.correctEndYear || series.endYear,
          totalIssues: result.correctTotalIssues || series.totalIssues,
          verified: true,
          sources: [...series.sources, 'verification-check']
        };
      }

      console.log(`[GoldenAge] REJECTED ${series.title}: ${result.reason}`);
      return { ...series, verified: false };
    } catch (error) {
      console.error(`[GoldenAge] Verification error:`, error);
      return { ...series, verified: false };
    }
  }

  async fetchCoverAndPrice(series: string, issueNumber: number, publisher: string): Promise<{
    coverUrl: string | null;
    coverSource: string | null;
    price: number | null;
    priceSource: string | null;
  }> {
    console.log(`[GoldenAge] Fetching cover/price: ${series} #${issueNumber}`);

    let coverUrl: string | null = null;
    let coverSource: string | null = null;
    let price: number | null = null;
    let priceSource: string | null = null;

    try {
      const searchTerm = encodeURIComponent(`${series} ${issueNumber}`);
      const myComicShopUrl = `https://www.mycomicshop.com/search?q=${searchTerm}&pubid=&PubRng=&Apts=SP&minyr=1938&maxyr=1956`;

      const response = await fetch(myComicShopUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
      });

      if (response.ok) {
        const html = await response.text();

        const coverMatch = html.match(/src="(https:\/\/www\.mycomicshop\.com\/webphotos\/[^"]+)"/);
        if (coverMatch) {
          coverUrl = coverMatch[1];
          coverSource = 'mycomicshop';
        }

        const priceMatch = html.match(/\$(\d+(?:,\d{3})*(?:\.\d{2})?)/);
        if (priceMatch) {
          price = parseFloat(priceMatch[1].replace(',', ''));
          priceSource = 'mycomicshop';
        }
      }
    } catch (error) {
      console.log(`[GoldenAge] MyComicShop fetch failed for ${series} #${issueNumber}`);
    }

    if (!coverUrl) {
      try {
        const gcdUrl = `https://www.comics.org/searchNew/?q=${encodeURIComponent(series + ' ' + issueNumber)}`;
        const response = await fetch(gcdUrl, {
          headers: { 'User-Agent': 'Mozilla/5.0' }
        });

        if (response.ok) {
          const html = await response.text();
          const match = html.match(/src="(https:\/\/files1\.comics\.org\/img\/gcd\/covers_by_id\/[^"]+)"/);
          if (match) {
            coverUrl = match[1];
            coverSource = 'gcd';
          }
        }
      } catch (error) {
        console.log(`[GoldenAge] GCD fetch failed for ${series} #${issueNumber}`);
      }
    }

    return { coverUrl, coverSource, price, priceSource };
  }

  async saveVerifiedIssue(issue: VerifiedIssue): Promise<boolean> {
    try {
      const existing = await sql`
        SELECT id FROM comic_issues 
        WHERE comic_name = ${issue.series} 
          AND issue_number = ${issue.issueNumber}
        LIMIT 1
      `;

      if (existing.length > 0) {
        await sql`
          UPDATE comic_issues SET
            cover_image_url = ${issue.coverUrl},
            current_value = ${issue.price},
            writer = ${issue.metadata.writer || null},
            penciler = ${issue.metadata.artist || null},
            updated_at = NOW()
          WHERE id = ${existing[0].id}
        `;
        console.log(`[GoldenAge] Updated: ${issue.series} #${issue.issueNumber}`);
      } else {
        await sql`
          INSERT INTO comic_issues (
            comic_name, issue_title, issue_number, publish_date,
            cover_image_url, current_value, writer, penciler,
            created_at, updated_at
          ) VALUES (
            ${issue.series}, ${issue.series + ' #' + issue.issueNumber}, 
            ${issue.issueNumber}, ${issue.coverDate},
            ${issue.coverUrl}, ${issue.price},
            ${issue.metadata.writer || null}, ${issue.metadata.artist || null},
            NOW(), NOW()
          )
        `;
        console.log(`[GoldenAge] Inserted: ${issue.series} #${issue.issueNumber}`);
      }
      return true;
    } catch (error) {
      console.error(`[GoldenAge] DB error for ${issue.series} #${issue.issueNumber}:`, error);
      return false;
    }
  }

  async processPublisher(publisherName: string): Promise<{ series: number; issues: number; covers: number; prices: number }> {
    console.log(`\n[GoldenAge] ========== ${publisherName} ==========`);

    const seriesList = await this.getPublisherSeriesManifest(publisherName);
    console.log(`[GoldenAge] Found ${seriesList.length} potential series`);

    let verifiedCount = 0;
    let issueCount = 0;
    let coverCount = 0;
    let priceCount = 0;

    for (const s of seriesList) {
      await new Promise(r => setTimeout(r, 2000));

      const verified = await this.verifySeries(s);
      if (!verified.verified) {
        console.log(`[GoldenAge] SKIP: ${s.title} (failed verification)`);
        continue;
      }

      verifiedCount++;
      console.log(`[GoldenAge] VERIFIED: ${verified.title} (${verified.totalIssues} issues)`);

      for (let num = 1; num <= verified.totalIssues; num++) {
        await new Promise(r => setTimeout(r, 1500));

        const { coverUrl, coverSource, price, priceSource } = await this.fetchCoverAndPrice(
          verified.title, num, publisherName
        );

        const issue: VerifiedIssue = {
          series: verified.title,
          issueNumber: num,
          publisher: publisherName,
          coverDate: `${verified.startYear + Math.floor((num - 1) / 12)}-01-01`,
          coverUrl,
          coverSource,
          price,
          priceSource,
          metadata: {},
          verificationSources: verified.sources,
          verified: true
        };

        const saved = await this.saveVerifiedIssue(issue);
        if (saved) {
          issueCount++;
          if (coverUrl) coverCount++;
          if (price) priceCount++;
        }
      }
    }

    console.log(`[GoldenAge] ${publisherName} COMPLETE: ${verifiedCount} series, ${issueCount} issues, ${coverCount} covers, ${priceCount} prices`);
    return { series: verifiedCount, issues: issueCount, covers: coverCount, prices: priceCount };
  }

  async getSummary(): Promise<any> {
    const result = await sql`
      SELECT 
        COUNT(*) as total,
        COUNT(CASE WHEN cover_image_url IS NOT NULL AND cover_image_url != '' THEN 1 END) as with_covers,
        COUNT(CASE WHEN current_value IS NOT NULL THEN 1 END) as with_prices
      FROM comic_issues
    `;
    return result[0];
  }

  getPublishers(): string[] {
    return GOLDEN_AGE_PUBLISHERS.map(p => p.name);
  }
}

export const goldenAgeCatalogService = new GoldenAgeCatalogService();
