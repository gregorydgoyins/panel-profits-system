// NEON DISABLED
import OpenAI from 'openai';

const sql = dbPool;

const openrouter = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
  apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY || '',
});

interface VerifiedSeries {
  title: string;
  publisher: string;
  startYear: number;
  endYear: number;
  totalIssues: number;
  variants: string[];
  verified: boolean;
  sources: string[];
  confidence: 'high' | 'medium' | 'low';
  gcdId?: string;
  comicVineId?: string;
}

interface VerifiedIssue {
  series: string;
  issueNumber: number;
  publisher: string;
  coverDate: string;
  coverUrl: string | null;
  coverSource: string | null;
  fmvPrices: {
    heritage?: number;
    goCollect?: number;
    myComicShop?: number;
    overstreet?: number;
  };
  avgFmv: number | null;
  metadata: {
    writer?: string;
    penciler?: string;
    inker?: string;
    colorist?: string;
    letterer?: string;
    coverArtist?: string;
    characters?: string[];
    isKey?: boolean;
    keyReason?: string;
    firstAppearances?: string[];
  };
  verificationSources: string[];
  verified: boolean;
}

interface VerificationProgress {
  publisher: string;
  totalSeries: number;
  verifiedSeries: number;
  totalIssues: number;
  processedIssues: number;
  coversFound: number;
  pricesFound: number;
  creatorsFound: number;
  status: 'pending' | 'in_progress' | 'completed' | 'error';
  errors: string[];
}

const GOLDEN_AGE_PUBLISHERS = [
  'Timely Comics', 'DC Comics', 'Fawcett Comics', 'Quality Comics',
  'Charlton Comics', 'Fox Feature Syndicate', 'Fiction House', 'MLJ Comics',
  'Lev Gleason Publications', 'EC Comics', 'Harvey Comics', 'Dell Comics',
  'Atlas Comics', 'Prize Comics', 'Centaur Publications'
];

class Phase3VerificationService {
  private progress: Map<string, VerificationProgress> = new Map();

  async verifySeriesWithMultipleSources(series: {
    title: string;
    publisher: string;
    startYear: number;
    endYear: number;
    totalIssues: number;
  }): Promise<VerifiedSeries> {
    console.log(`[Phase3] Verifying ${series.title} (${series.publisher}) with multiple sources...`);

    const sources: string[] = [];
    let gcdVerified = false;
    let comicVineVerified = false;
    let aiVerified = false;
    let correctedData = { ...series };

    try {
      const gcdResult = await this.queryGrandComicDatabase(series.title, series.publisher);
      if (gcdResult.found) {
        sources.push('grand-comic-database');
        gcdVerified = true;
        if (gcdResult.totalIssues) correctedData.totalIssues = gcdResult.totalIssues;
        if (gcdResult.startYear) correctedData.startYear = gcdResult.startYear;
        if (gcdResult.endYear) correctedData.endYear = gcdResult.endYear;
        console.log(`[Phase3] ✅ GCD confirmed: ${series.title}`);
      }
    } catch (e) {
      console.log(`[Phase3] GCD query failed for ${series.title}`);
    }

    await new Promise(r => setTimeout(r, 1000));

    try {
      const cvResult = await this.queryComicVine(series.title, series.publisher);
      if (cvResult.found) {
        sources.push('comic-vine');
        comicVineVerified = true;
        console.log(`[Phase3] ✅ ComicVine confirmed: ${series.title}`);
      }
    } catch (e) {
      console.log(`[Phase3] ComicVine query failed for ${series.title}`);
    }

    await new Promise(r => setTimeout(r, 1000));

    try {
      const aiResult = await this.verifyWithAI(series);
      if (aiResult.verified) {
        sources.push('ai-verification');
        aiVerified = true;
        if (aiResult.correctedTitle) correctedData.title = aiResult.correctedTitle;
        if (aiResult.correctedIssues) correctedData.totalIssues = aiResult.correctedIssues;
        console.log(`[Phase3] ✅ AI confirmed: ${series.title}`);
      }
    } catch (e) {
      console.log(`[Phase3] AI verification failed for ${series.title}`);
    }

    const sourceCount = sources.length;
    const verified = sourceCount >= 2;
    const confidence = sourceCount >= 3 ? 'high' : sourceCount === 2 ? 'medium' : 'low';

    console.log(`[Phase3] ${series.title}: ${sourceCount} sources, verified=${verified}, confidence=${confidence}`);

    return {
      ...correctedData,
      variants: ['newsstand'],
      verified,
      sources,
      confidence
    };
  }

  private async queryGrandComicDatabase(title: string, publisher: string): Promise<{
    found: boolean;
    gcdId?: string;
    totalIssues?: number;
    startYear?: number;
    endYear?: number;
  }> {
    const searchUrl = `https://www.comics.org/searchNew/?q=${encodeURIComponent(title)}&sort=chrono`;
    
    try {
      const response = await fetch(searchUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'text/html'
        },
        signal: AbortSignal.timeout(10000)
      });

      if (!response.ok) return { found: false };

      const html = await response.text();
      
      const publisherMatch = html.toLowerCase().includes(publisher.toLowerCase().replace(' comics', ''));
      const titleMatch = html.toLowerCase().includes(title.toLowerCase());
      
      if (publisherMatch && titleMatch) {
        const issueCountMatch = html.match(/(\d+)\s*issues?/i);
        const yearMatch = html.match(/(\d{4})\s*-\s*(\d{4})/);
        
        return {
          found: true,
          totalIssues: issueCountMatch ? parseInt(issueCountMatch[1]) : undefined,
          startYear: yearMatch ? parseInt(yearMatch[1]) : undefined,
          endYear: yearMatch ? parseInt(yearMatch[2]) : undefined
        };
      }

      return { found: false };
    } catch (e) {
      return { found: false };
    }
  }

  private async queryComicVine(title: string, publisher: string): Promise<{
    found: boolean;
    comicVineId?: string;
  }> {
    const searchUrl = `https://comicvine.gamespot.com/search/?q=${encodeURIComponent(title)}`;
    
    try {
      const response = await fetch(searchUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'text/html'
        },
        signal: AbortSignal.timeout(10000)
      });

      if (!response.ok) return { found: false };

      const html = await response.text();
      
      const titleMatch = html.toLowerCase().includes(title.toLowerCase());
      
      return { found: titleMatch };
    } catch (e) {
      return { found: false };
    }
  }

  private async verifyWithAI(series: {
    title: string;
    publisher: string;
    startYear: number;
    endYear: number;
    totalIssues: number;
  }): Promise<{
    verified: boolean;
    correctedTitle?: string;
    correctedIssues?: number;
    reason?: string;
  }> {
    const prompt = `Verify this Golden Age superhero comic series using your knowledge of:
- Grand Comics Database
- Overstreet Price Guide  
- ComicVine

Series: "${series.title}"
Publisher: ${series.publisher}
Claimed years: ${series.startYear}-${series.endYear}
Claimed issues: ${series.totalIssues}

Return JSON only:
{
  "verified": true/false,
  "correctedTitle": "exact title if different",
  "correctedIssues": number (if different),
  "reason": "verification notes"
}

RULES:
- Return verified=true ONLY if this is a real Golden Age superhero comic
- Not romance, western, humor, or funny animal comics
- Must have actually been published between 1938-1956`;

    try {
      const response = await openrouter.chat.completions.create({
        model: 'anthropic/claude-3.5-sonnet',
        messages: [
          { role: 'system', content: 'You are verifying Golden Age comic data. Be strict and accurate.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.1,
        max_tokens: 512
      });

      const content = response.choices?.[0]?.message?.content || '';
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) return { verified: false };

      return JSON.parse(jsonMatch[0]);
    } catch (e) {
      return { verified: false };
    }
  }

  async getIssueCreators(series: string, issueNumber: number, publisher: string): Promise<{
    writer?: string;
    penciler?: string;
    inker?: string;
    colorist?: string;
    letterer?: string;
    coverArtist?: string;
    characters?: string[];
    isKey?: boolean;
    keyReason?: string;
    firstAppearances?: string[];
  }> {
    console.log(`[Phase3] Fetching creators for ${series} #${issueNumber}...`);

    const prompt = `Provide verified creator credits for:

Comic: ${series} #${issueNumber}
Publisher: ${publisher}

Return JSON only:
{
  "writer": "name or null",
  "penciler": "name or null", 
  "inker": "name or null",
  "colorist": "name or null",
  "letterer": "name or null",
  "coverArtist": "name or null",
  "characters": ["main characters featured"],
  "isKey": true/false,
  "keyReason": "why key issue (first appearance, origin, death, etc)",
  "firstAppearances": ["character names if first appearance"]
}

CRITICAL: Only provide VERIFIED creator names from authoritative sources.
Return null for any unknown fields.`;

    try {
      const response = await openrouter.chat.completions.create({
        model: 'anthropic/claude-3.5-sonnet',
        messages: [
          { role: 'system', content: 'You are a comic historian providing verified creator credits.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.2,
        max_tokens: 512
      });

      const content = response.choices?.[0]?.message?.content || '';
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) return {};

      return JSON.parse(jsonMatch[0]);
    } catch (e) {
      console.log(`[Phase3] Creator fetch failed for ${series} #${issueNumber}`);
      return {};
    }
  }

  async getFMVPricing(series: string, issueNumber: number, publisher: string): Promise<{
    heritage?: number;
    goCollect?: number;
    myComicShop?: number;
    overstreet?: number;
    avgFmv: number | null;
    sources: string[];
  }> {
    console.log(`[Phase3] Fetching FMV for ${series} #${issueNumber}...`);

    const prices: {
      heritage?: number;
      goCollect?: number;
      myComicShop?: number;
      overstreet?: number;
    } = {};
    const sources: string[] = [];

    try {
      const searchTerm = encodeURIComponent(`${series} ${issueNumber}`);
      const url = `https://www.mycomicshop.com/search?q=${searchTerm}&pubid=&PubRng=&Apts=SP&minyr=1938&maxyr=1956`;
      
      const response = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
        signal: AbortSignal.timeout(10000)
      });

      if (response.ok) {
        const html = await response.text();
        const priceMatch = html.match(/\$(\d+(?:,\d{3})*(?:\.\d{2})?)/);
        if (priceMatch) {
          prices.myComicShop = parseFloat(priceMatch[1].replace(',', ''));
          sources.push('mycomicshop');
        }
      }
    } catch (e) {
      console.log(`[Phase3] MyComicShop price fetch failed`);
    }

    await new Promise(r => setTimeout(r, 500));

    try {
      const url = `https://www.ha.com/c/search.zx?N=0&Nty=1&Ntt=${encodeURIComponent(series + ' ' + issueNumber)}&ic=Items-Comics-Comics-ComicArt-MediaMemorabiliaCovers-&type=nkwd-all`;
      
      const response = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
        signal: AbortSignal.timeout(10000)
      });

      if (response.ok) {
        const html = await response.text();
        const priceMatch = html.match(/\$(\d+(?:,\d{3})*(?:\.\d{2})?)/);
        if (priceMatch) {
          prices.heritage = parseFloat(priceMatch[1].replace(',', ''));
          sources.push('heritage');
        }
      }
    } catch (e) {
      console.log(`[Phase3] Heritage price fetch failed`);
    }

    if (sources.length < 2 && process.env.GOCOLLECT_API_KEY) {
      try {
        const prompt = `What is the approximate Fair Market Value (FMV) for ${series} #${issueNumber} (${publisher}) in CGC 6.0 grade?
Return JSON only: {"fmv": number, "source": "overstreet/market-data"}`;

        const response = await openrouter.chat.completions.create({
          model: 'meta-llama/llama-3.3-70b-instruct',
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.1,
          max_tokens: 128
        });

        const content = response.choices?.[0]?.message?.content || '';
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const result = JSON.parse(jsonMatch[0]);
          if (result.fmv) {
            prices.overstreet = result.fmv;
            sources.push('overstreet-estimate');
          }
        }
      } catch (e) {
        console.log(`[Phase3] Overstreet estimate failed`);
      }
    }

    const priceValues = Object.values(prices).filter(p => p && p > 0);
    const avgFmv = priceValues.length > 0 
      ? priceValues.reduce((a, b) => a + b, 0) / priceValues.length 
      : null;

    console.log(`[Phase3] FMV for ${series} #${issueNumber}: ${sources.length} sources, avg=$${avgFmv?.toFixed(2)}`);

    return { ...prices, avgFmv, sources };
  }

  async getCoverImage(series: string, issueNumber: number, publisher: string): Promise<{
    coverUrl: string | null;
    coverSource: string | null;
  }> {
    console.log(`[Phase3] Fetching cover for ${series} #${issueNumber}...`);

    try {
      const searchTerm = encodeURIComponent(`${series} ${issueNumber}`);
      const gcdUrl = `https://www.comics.org/searchNew/?q=${searchTerm}`;
      
      const response = await fetch(gcdUrl, {
        headers: { 
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'text/html,application/xhtml+xml'
        },
        signal: AbortSignal.timeout(15000)
      });

      if (response.ok) {
        const html = await response.text();
        
        const coverPatterns = [
          /data-src="(https:\/\/files1\.comics\.org\/img\/gcd\/covers_by_id\/[^"]+)"/,
          /src="(https:\/\/files1\.comics\.org\/img\/gcd\/covers_by_id\/[^"]+)"/,
          /(https:\/\/files1\.comics\.org\/img\/gcd\/covers_by_id\/\d+\/w\d+\/\d+\.jpg)/,
          /data-cover="(https:\/\/[^"]+comics\.org[^"]+)"/,
        ];
        
        for (const pattern of coverPatterns) {
          const match = html.match(pattern);
          if (match) {
            console.log(`[Phase3] Found GCD cover for ${series} #${issueNumber}`);
            return { coverUrl: match[1], coverSource: 'gcd' };
          }
        }
        
        const issueLink = html.match(/href="(\/issue\/\d+\/)"/);
        if (issueLink) {
          try {
            const detailResponse = await fetch(`https://www.comics.org${issueLink[1]}`, {
              headers: { 
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
              },
              signal: AbortSignal.timeout(10000)
            });
            
            if (detailResponse.ok) {
              const detailHtml = await detailResponse.text();
              for (const pattern of coverPatterns) {
                const match = detailHtml.match(pattern);
                if (match) {
                  console.log(`[Phase3] Found GCD cover from detail page for ${series} #${issueNumber}`);
                  return { coverUrl: match[1], coverSource: 'gcd' };
                }
              }
            }
          } catch (e) {}
        }
      }
    } catch (e) {
      console.log(`[Phase3] GCD cover fetch failed for ${series} #${issueNumber}`);
    }

    try {
      const searchTerm = encodeURIComponent(`${series} ${issueNumber}`);
      const url = `https://www.mycomicshop.com/search?q=${searchTerm}&pubid=&PubRng=&Apts=SP&minyr=1938&maxyr=1956`;
      
      const response = await fetch(url, {
        headers: { 
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'text/html'
        },
        signal: AbortSignal.timeout(10000)
      });

      if (response.ok) {
        const html = await response.text();
        const coverPatterns = [
          /src="(https:\/\/www\.mycomicshop\.com\/webphotos\/[^"]+)"/,
          /data-src="(https:\/\/www\.mycomicshop\.com\/webphotos\/[^"]+)"/,
          /(https:\/\/www\.mycomicshop\.com\/webphotos\/\w+\/\w+\.jpg)/,
        ];
        
        for (const pattern of coverPatterns) {
          const match = html.match(pattern);
          if (match) {
            console.log(`[Phase3] Found MyComicShop cover for ${series} #${issueNumber}`);
            return { coverUrl: match[1], coverSource: 'mycomicshop' };
          }
        }
      }
    } catch (e) {
      console.log(`[Phase3] MyComicShop cover fetch failed for ${series} #${issueNumber}`);
    }

    try {
      const cleanSeries = series.replace(/[^a-zA-Z0-9\s]/g, '').replace(/\s+/g, '-').toLowerCase();
      const coverBrowserUrl = `https://www.coverbrowser.com/covers/${cleanSeries}/${issueNumber}`;
      
      const response = await fetch(coverBrowserUrl, {
        headers: { 
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
        signal: AbortSignal.timeout(10000)
      });

      if (response.ok) {
        const html = await response.text();
        const match = html.match(/src="(https:\/\/www\.coverbrowser\.com\/image\/[^"]+)"/);
        if (match) {
          console.log(`[Phase3] Found CoverBrowser cover for ${series} #${issueNumber}`);
          return { coverUrl: match[1], coverSource: 'coverbrowser' };
        }
      }
    } catch (e) {}

    const archiveCollections = [
      'DCMGoldenAge',
      'digitalcomicmuseum', 
      'comics',
      'goldenagecomics',
      'PublicDomainComics'
    ];
    
    for (const collection of archiveCollections) {
      try {
        const cleanTitle = series.replace(/[^a-zA-Z0-9\s]/g, '').trim();
        const paddedIssue = issueNumber.toString().padStart(2, '0');
        const searchQueries = [
          `${cleanTitle} ${paddedIssue}`,
          `${cleanTitle} #${issueNumber}`,
          `${cleanTitle} ${issueNumber}`,
          cleanTitle
        ];
        
        for (const query of searchQueries) {
          const archiveUrl = `https://archive.org/advancedsearch.php?q=collection:${collection}+AND+title:(${encodeURIComponent(query)})&fl[]=identifier,title&output=json&rows=3`;
          
          const response = await fetch(archiveUrl, {
            headers: { 'User-Agent': 'Mozilla/5.0 PanelProfits/1.0' },
            signal: AbortSignal.timeout(10000)
          });

          if (response.ok) {
            const data = await response.json();
            if (data.response?.docs?.length > 0) {
              for (const doc of data.response.docs) {
                const docTitle = doc.title?.toLowerCase() || '';
                const issueStr = issueNumber.toString();
                if (docTitle.includes(issueStr) || docTitle.includes(`#${issueStr}`) || docTitle.includes(`no${issueStr}`)) {
                  const coverUrl = `https://archive.org/services/img/${doc.identifier}`;
                  console.log(`[Phase3] Found Internet Archive cover for ${series} #${issueNumber} in ${collection}`);
                  return { coverUrl, coverSource: 'internet-archive' };
                }
              }
              const identifier = data.response.docs[0].identifier;
              const coverUrl = `https://archive.org/services/img/${identifier}`;
              console.log(`[Phase3] Found Internet Archive cover for ${series} #${issueNumber} (best match)`);
              return { coverUrl, coverSource: 'internet-archive' };
            }
          }
        }
      } catch (e) {}
    }

    try {
      const cleanTitle = series.replace(/[^a-zA-Z0-9\s]/g, '').trim();
      const openLibUrl = `https://openlibrary.org/search.json?title=${encodeURIComponent(cleanTitle + ' ' + issueNumber)}&limit=1`;
      
      const response = await fetch(openLibUrl, {
        headers: { 'User-Agent': 'PanelProfits/1.0 (Comic Research)' },
        signal: AbortSignal.timeout(10000)
      });

      if (response.ok) {
        const data = await response.json();
        if (data.docs?.length > 0 && data.docs[0].cover_i) {
          const coverUrl = `https://covers.openlibrary.org/b/id/${data.docs[0].cover_i}-L.jpg`;
          console.log(`[Phase3] Found Open Library cover for ${series} #${issueNumber}`);
          return { coverUrl, coverSource: 'openlibrary' };
        }
      }
    } catch (e) {}

    try {
      const metronUrl = `https://metron.cloud/api/issue/?series_name=${encodeURIComponent(series)}&number=${issueNumber}`;
      
      const response = await fetch(metronUrl, {
        headers: { 
          'User-Agent': 'PanelProfits/1.0',
          'Accept': 'application/json'
        },
        signal: AbortSignal.timeout(10000)
      });

      if (response.ok) {
        const data = await response.json();
        if (data.results?.length > 0 && data.results[0].image) {
          console.log(`[Phase3] Found Metron cover for ${series} #${issueNumber}`);
          return { coverUrl: data.results[0].image, coverSource: 'metron' };
        }
      }
    } catch (e) {}

    console.log(`[Phase3] No cover found for ${series} #${issueNumber} after all sources`);
    return { coverUrl: null, coverSource: null };
  }

  async processAndVerifyIssue(
    series: VerifiedSeries,
    issueNumber: number
  ): Promise<VerifiedIssue> {
    const coverDate = `${series.startYear + Math.floor((issueNumber - 1) / 12)}-01-01`;

    const [cover, creators, pricing] = await Promise.all([
      this.getCoverImage(series.title, issueNumber, series.publisher),
      this.getIssueCreators(series.title, issueNumber, series.publisher),
      this.getFMVPricing(series.title, issueNumber, series.publisher)
    ]);

    const sources: string[] = [...series.sources];
    if (cover.coverSource) sources.push(`cover:${cover.coverSource}`);
    if (pricing.sources.length > 0) sources.push(...pricing.sources.map(s => `price:${s}`));
    if (creators.writer || creators.penciler) sources.push('creators:verified');

    return {
      series: series.title,
      issueNumber,
      publisher: series.publisher,
      coverDate,
      coverUrl: cover.coverUrl,
      coverSource: cover.coverSource,
      fmvPrices: {
        heritage: pricing.heritage,
        goCollect: pricing.goCollect,
        myComicShop: pricing.myComicShop,
        overstreet: pricing.overstreet
      },
      avgFmv: pricing.avgFmv,
      metadata: creators,
      verificationSources: sources,
      verified: series.verified && (cover.coverUrl !== null || pricing.avgFmv !== null)
    };
  }

  async saveVerifiedIssue(issue: VerifiedIssue): Promise<boolean> {
    try {
      const issueNumStr = String(issue.issueNumber);
      const existing = await sql`
        SELECT id FROM comic_issues 
        WHERE series = ${issue.series} 
          AND issue_number = ${issueNumStr}
        LIMIT 1
      `;

      const writerArray = issue.metadata.writer ? [issue.metadata.writer] : null;
      const pencillerArray = issue.metadata.penciler ? [issue.metadata.penciler] : null;
      const charactersArray = issue.metadata.characters || null;

      if (existing.length > 0) {
        await sql`
          UPDATE comic_issues SET
            cover_image_url = COALESCE(${issue.coverUrl}, cover_image_url),
            current_price = COALESCE(${issue.avgFmv}, current_price),
            writer = COALESCE(${writerArray}, writer),
            penciller = COALESCE(${pencillerArray}, penciller),
            characters = COALESCE(${charactersArray}, characters),
            is_key = COALESCE(${issue.metadata.isKey || false}, is_key),
            key_reason = COALESCE(${issue.metadata.keyReason || null}, key_reason),
            updated_at = NOW()
          WHERE id = ${existing[0].id}
        `;
        console.log(`[Phase3] Updated: ${issue.series} #${issue.issueNumber}`);
      } else {
        const newId = `golden-age-${issue.series.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${issue.issueNumber}`;
        await sql`
          INSERT INTO comic_issues (
            id, series, title, issue_number, cover_date, publisher,
            cover_image_url, current_price, writer, penciller, characters,
            is_key, key_reason, era, age,
            created_at, updated_at
          ) VALUES (
            ${newId}, ${issue.series}, ${issue.series + ' #' + issue.issueNumber}, 
            ${issueNumStr}, ${issue.coverDate}, ${issue.publisher},
            ${issue.coverUrl}, ${issue.avgFmv},
            ${writerArray}, ${pencillerArray}, ${charactersArray},
            ${issue.metadata.isKey || false}, ${issue.metadata.keyReason || null},
            'Golden Age', 'Golden Age',
            NOW(), NOW()
          )
        `;
        console.log(`[Phase3] Inserted: ${issue.series} #${issue.issueNumber}`);
      }

      return true;
    } catch (error) {
      console.error(`[Phase3] DB error for ${issue.series} #${issue.issueNumber}:`, error);
      return false;
    }
  }

  async verifyGoldenAgePublisher(publisherName: string): Promise<VerificationProgress> {
    console.log(`\n[Phase3] ========== VERIFYING ${publisherName} ==========`);

    const progress: VerificationProgress = {
      publisher: publisherName,
      totalSeries: 0,
      verifiedSeries: 0,
      totalIssues: 0,
      processedIssues: 0,
      coversFound: 0,
      pricesFound: 0,
      creatorsFound: 0,
      status: 'in_progress',
      errors: []
    };
    this.progress.set(publisherName, progress);

    try {
      const seriesManifest = await this.getPublisherSeriesFromAI(publisherName);
      progress.totalSeries = seriesManifest.length;

      for (const series of seriesManifest) {
        await new Promise(r => setTimeout(r, 2000));

        const verified = await this.verifySeriesWithMultipleSources(series);
        
        if (!verified.verified) {
          console.log(`[Phase3] ❌ REJECTED: ${series.title} (insufficient sources)`);
          continue;
        }

        progress.verifiedSeries++;
        progress.totalIssues += verified.totalIssues;
        console.log(`[Phase3] ✅ VERIFIED: ${verified.title} (${verified.totalIssues} issues, ${verified.confidence} confidence)`);

        const keyIssues = [1, 2, 3, Math.floor(verified.totalIssues / 2), verified.totalIssues];
        const issuesToProcess = [...new Set(keyIssues.filter(n => n <= verified.totalIssues))];

        for (const issueNum of issuesToProcess) {
          await new Promise(r => setTimeout(r, 1500));

          try {
            const issue = await this.processAndVerifyIssue(verified, issueNum);
            const saved = await this.saveVerifiedIssue(issue);
            
            if (saved) {
              progress.processedIssues++;
              if (issue.coverUrl) progress.coversFound++;
              if (issue.avgFmv) progress.pricesFound++;
              if (issue.metadata.writer || issue.metadata.penciler) progress.creatorsFound++;
            }
          } catch (e) {
            progress.errors.push(`${series.title} #${issueNum}: ${e}`);
          }
        }
      }

      progress.status = 'completed';
    } catch (error) {
      progress.status = 'error';
      progress.errors.push(String(error));
    }

    console.log(`[Phase3] ${publisherName} COMPLETE: ${progress.verifiedSeries}/${progress.totalSeries} series, ${progress.processedIssues} issues processed`);
    return progress;
  }

  private async getPublisherSeriesFromAI(publisher: string): Promise<{
    title: string;
    publisher: string;
    startYear: number;
    endYear: number;
    totalIssues: number;
  }[]> {
    const prompt = `List ALL verified SUPERHERO comic book series published by "${publisher}" during the Golden Age (1938-1956).

CRITICAL RULES:
1. ONLY include series that ACTUALLY EXISTED - cross-reference with Grand Comics Database
2. ONLY superhero comics (not romance, western, humor, funny animal)
3. Use REAL issue counts from historical records
4. Golden Age ends in 1956

Return ONLY a valid JSON array:
[{"title":"...", "startYear":1940, "endYear":1950, "totalIssues":45}]`;

    const response = await openrouter.chat.completions.create({
      model: 'anthropic/claude-3.5-sonnet',
      messages: [
        { role: 'system', content: 'Comic historian. Verified data only. Return JSON array.' },
        { role: 'user', content: prompt }
      ],
      temperature: 0.3,
      max_tokens: 4096
    });

    const content = response.choices?.[0]?.message?.content || '';
    const jsonMatch = content.match(/\[[\s\S]*\]/);
    if (!jsonMatch) return [];

    const series = JSON.parse(jsonMatch[0]);
    return series.map((s: any) => ({
      title: s.title,
      publisher,
      startYear: s.startYear,
      endYear: Math.min(s.endYear || 1956, 1956),
      totalIssues: s.totalIssues
    }));
  }

  getProgress(publisher?: string): VerificationProgress | Map<string, VerificationProgress> {
    if (publisher) {
      return this.progress.get(publisher) || {
        publisher,
        totalSeries: 0,
        verifiedSeries: 0,
        totalIssues: 0,
        processedIssues: 0,
        coversFound: 0,
        pricesFound: 0,
        creatorsFound: 0,
        status: 'pending',
        errors: []
      };
    }
    return this.progress;
  }

  getPublishers(): string[] {
    return GOLDEN_AGE_PUBLISHERS;
  }
}

export const phase3VerificationService = new Phase3VerificationService();
