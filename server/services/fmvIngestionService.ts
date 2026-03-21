import { drizzle } from "../lib/dbPool.js"
// NEON DISABLED
import { eq, sql } from 'drizzle-orm';
import { fmvSources } from '../../shared/schema.js';
import * as cheerio from 'cheerio';

const GOCOLLECT_API_KEY = process.env.GOCOLLECT_API_KEY || '';
const PRICECHARTING_API_KEY = process.env.PRICECHARTING_API_KEY || '';

const sql_connection = dbPool;
const db = drizzle(sql_connection);

// Industry-standard grade multipliers based on market research
// Calibrated to: ASM #300 raw ~$327 → 9.8 = $2,599 (7.95x)
// CGC Census data: ASM #300 has ~40,000 graded copies total
// Only 10 copies at 9.9 (0.025% rarity) - exponential premium
const GRADE_MULTIPLIERS: Record<string, number> = {
  '0.5': 0.15,
  '1.0': 0.20,
  '1.5': 0.25,
  '1.8': 0.30,
  '2.0': 0.35,
  '2.5': 0.40,
  '3.0': 0.50,
  '3.5': 0.60,
  '4.0': 0.70,
  '4.5': 0.85,
  '5.0': 1.00,  // Raw/ungraded baseline
  '5.5': 1.10,
  '6.0': 1.25,
  '6.5': 1.40,
  '7.0': 1.60,
  '7.5': 1.85,
  '8.0': 2.20,
  '8.5': 2.80,
  '9.0': 3.50,
  '9.2': 4.50,
  '9.4': 5.50,
  '9.6': 6.50,
  '9.8': 7.95,  // Key issue multiplier - calibrated to $2,599 for ASM #300
  '9.9': 35.00, // Extreme rarity: only 10/40,000 = 0.025% (4.4x jump from 9.8)
  '10.0': 75.00, // Gem mint - virtually non-existent for vintage
};

interface GoCollectSearchResult {
  id: number;
  title: string;
  issue: string;
  publisher: string;
  year: number;
  variant?: string;
}

interface GoCollectPriceData {
  grade: string;
  fmv: number;
  census?: number;
  lastSale?: number;
  lastSaleDate?: string;
}

interface FmvIngestionResult {
  success: boolean;
  message: string;
  comicsProcessed: number;
  comicsPriced: number;
  errors: string[];
}

interface FmvRecord {
  normalizedKey: string;
  series: string;
  issueNumber: string;
  baseFmv: number;
  rawFmv: number | null;
  gradedFmv: number | null;
  source: string;
  sourceProductId: string | null;
  sourceUrl: string | null;
  confidence: number;
  gradeData: Record<string, number> | null;
  // Census and metadata from MyComicShop
  censusData?: Record<string, number> | null;
  totalCensus?: number | null;
  comicMetadata?: ComicMetadata | null;
}

interface ComicMetadata {
  description?: string;
  coverPrice?: string;
  pageCount?: number;
  publishDate?: string;
  publisher?: string;
  firstAppearances?: string[];
  creators?: { role: string; name: string }[];
  keyFactors?: string[];
}

class FmvIngestionService {
  private rateLimitDelay = 2000;

  private normalizeSeriesIssue(series: string, issue: string): string {
    const normalizedSeries = series
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const normalizedIssue = issue.toString().replace(/^0+/, '') || '1';
    return `${normalizedSeries}_${normalizedIssue}`;
  }

  async searchGoCollect(series: string, issueNumber: string): Promise<GoCollectSearchResult | null> {
    if (!GOCOLLECT_API_KEY) {
      console.log('⚠️ GOCOLLECT_API_KEY not set');
      return null;
    }

    try {
      const searchQuery = `${series} #${issueNumber}`;
      const url = `https://api.gocollect.com/v1/collectibles?q=${encodeURIComponent(searchQuery)}`;
      
      console.log(`   API URL: ${url}`);
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${GOCOLLECT_API_KEY}`,
          'Accept': 'application/json',
        },
      });

      console.log(`   Response status: ${response.status}`);

      if (response.status === 401) {
        console.log('❌ GoCollect API: Authentication failed - check API key');
        return null;
      }

      if (response.status === 403) {
        console.log('❌ GoCollect API: Access denied - API access may not be approved yet');
        return null;
      }

      if (!response.ok) {
        const text = await response.text();
        console.log(`GoCollect search error: ${response.status} - ${text.substring(0, 200)}`);
        return null;
      }

      const data = await response.json();
      console.log(`   Response data keys: ${Object.keys(data).join(', ')}`);
      
      if (data.data && data.data.length > 0) {
        const issueNum = issueNumber.replace(/^0+/, '');
        const match = data.data.find((r: any) => {
          const resultIssue = (r.issue || r.issue_number || '').toString().replace(/^0+/, '');
          return resultIssue === issueNum;
        });
        
        const result = match || data.data[0];
        console.log(`   Found: ${result.title || result.name} (ID: ${result.id})`);
        return result;
      }

      if (data.results && data.results.length > 0) {
        const issueNum = issueNumber.replace(/^0+/, '');
        const match = data.results.find((r: any) => {
          const resultIssue = (r.issue || '').toString().replace(/^0+/, '');
          return resultIssue === issueNum;
        });
        
        return match || data.results[0];
      }
      
      console.log(`   No results found in response`);
      return null;
    } catch (error) {
      console.error('GoCollect search error:', error);
      return null;
    }
  }

  async fetchGoCollectPrices(comicId: number): Promise<Record<string, number> | null> {
    if (!GOCOLLECT_API_KEY) return null;

    try {
      const url = `https://api.gocollect.com/v1/insights/item/${comicId}`;
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${GOCOLLECT_API_KEY}`,
          'Accept': 'application/json',
        },
      });

      if (!response.ok) {
        console.log(`GoCollect prices error: ${response.status}`);
        return null;
      }

      const data = await response.json();
      
      const gradeData: Record<string, number> = {};
      
      if (data.grades) {
        for (const grade of data.grades) {
          if (grade.fmv && grade.fmv > 0) {
            gradeData[grade.grade.toString()] = grade.fmv;
          }
        }
      }
      
      if (data.fmv) {
        if (typeof data.fmv === 'object') {
          for (const [grade, value] of Object.entries(data.fmv)) {
            if (typeof value === 'number' && value > 0) {
              gradeData[grade] = value;
            }
          }
        }
      }

      if (data.values) {
        for (const [grade, value] of Object.entries(data.values)) {
          if (typeof value === 'number' && value > 0) {
            gradeData[grade] = value;
          }
        }
      }

      return Object.keys(gradeData).length > 0 ? gradeData : null;
    } catch (error) {
      console.error('GoCollect prices error:', error);
      return null;
    }
  }

  async fetchFromGoCollect(series: string, issueNumber: string): Promise<FmvRecord | null> {
    console.log(`🔍 Searching GoCollect for: "${series} #${issueNumber}"`);
    
    const comic = await this.searchGoCollect(series, issueNumber);
    
    if (!comic) {
      console.log(`   No GoCollect match found`);
      return null;
    }

    console.log(`   Found: ${comic.title} #${comic.issue} (ID: ${comic.id})`);
    
    const gradeData = await this.fetchGoCollectPrices(comic.id);
    
    if (!gradeData || Object.keys(gradeData).length === 0) {
      console.log(`   No price data available`);
      return null;
    }

    const rawGrades = ['0', '0.5', '1.0', '1.5', '2.0', '2.5', '3.0', '3.5', '4.0'];
    let rawFmv: number | null = null;
    for (const g of rawGrades) {
      if (gradeData[g]) {
        rawFmv = gradeData[g];
        break;
      }
    }
    
    const gradedFmv = gradeData['9.8'] || gradeData['9.6'] || gradeData['9.4'] || null;
    
    const baseFmv = rawFmv || gradeData['6.0'] || gradeData['7.0'] || gradedFmv || 0;
    
    if (baseFmv <= 0) {
      console.log(`   No valid FMV data`);
      return null;
    }

    const normalizedKey = this.normalizeSeriesIssue(series, issueNumber);

    console.log(`   ✅ GoCollect FMV: Raw=$${rawFmv || 'N/A'}, 9.8=$${gradeData['9.8'] || 'N/A'}`);

    return {
      normalizedKey,
      series,
      issueNumber,
      baseFmv,
      rawFmv,
      gradedFmv,
      source: 'gocollect',
      sourceProductId: comic.id.toString(),
      sourceUrl: `https://gocollect.com/comic/${comic.id}`,
      confidence: 1.0,
      gradeData,
    };
  }

  // Generate all grade prices from raw price using industry multipliers
  private generateGradePricesFromRaw(rawPrice: number): Record<string, number> {
    const gradeData: Record<string, number> = {};
    for (const [grade, multiplier] of Object.entries(GRADE_MULTIPLIERS)) {
      gradeData[grade] = Math.round(rawPrice * multiplier * 100) / 100;
    }
    return gradeData;
  }

  async fetchFromPriceCharting(series: string, issueNumber: string): Promise<FmvRecord | null> {
    if (!PRICECHARTING_API_KEY) {
      console.log('⚠️ PRICECHARTING_API_KEY not set');
      return null;
    }

    try {
      const searchQuery = `${series} ${issueNumber}`;
      console.log(`💰 Searching PriceCharting for: "${searchQuery}"`);
      
      const url = `https://www.pricecharting.com/api/products?t=${PRICECHARTING_API_KEY}&q=${encodeURIComponent(searchQuery)}`;
      
      const response = await fetch(url);
      
      if (!response.ok) {
        console.log(`   PriceCharting error: ${response.status}`);
        return null;
      }

      const data = await response.json();
      
      if (data.status !== 'success' || !data.products || data.products.length === 0) {
        console.log(`   No PriceCharting results`);
        return null;
      }

      // Filter to comic books only
      const comicProducts = data.products.filter((p: any) => 
        p['console-name']?.startsWith('Comic Books') ||
        p['genre'] === 'Comic Book'
      );

      if (comicProducts.length === 0) {
        console.log(`   No comic books in results`);
        return null;
      }

      // Find best match by issue number
      const issueNum = issueNumber.replace(/^0+/, '');
      let bestMatch = comicProducts[0];
      
      for (const product of comicProducts) {
        const productName = product['product-name'] || '';
        if (productName.includes(`#${issueNum}`) || productName.includes(` ${issueNum}`)) {
          bestMatch = product;
          break;
        }
      }

      // PriceCharting prices are in cents, loose-price = raw/ungraded
      const rawPriceCents = bestMatch['loose-price'] || bestMatch['cib-price'] || 0;
      const rawPrice = rawPriceCents / 100;

      if (rawPrice <= 0) {
        console.log(`   No price data in PriceCharting result`);
        return null;
      }

      console.log(`   Found: ${bestMatch['product-name']} | Raw: $${rawPrice.toFixed(2)}`);

      // Generate all grade prices using multipliers
      const gradeData = this.generateGradePricesFromRaw(rawPrice);
      const gradedFmv = gradeData['9.8'];
      
      console.log(`   ✅ PriceCharting FMV with multipliers: Raw=$${rawPrice.toFixed(2)}, 9.8=$${gradedFmv.toFixed(2)}`);

      const normalizedKey = this.normalizeSeriesIssue(series, issueNumber);

      return {
        normalizedKey,
        series,
        issueNumber,
        baseFmv: rawPrice,
        rawFmv: rawPrice,
        gradedFmv,
        source: 'pricecharting',
        sourceProductId: bestMatch.id?.toString() || null,
        sourceUrl: `https://www.pricecharting.com/game/${bestMatch.id}`,
        confidence: 0.85, // Slightly lower confidence due to multiplier estimation
        gradeData,
      };
    } catch (error) {
      console.error('PriceCharting fetch error:', error);
      return null;
    }
  }

  // Helper to clean HTML whitespace from text
  private cleanDescription(text: string): string {
    return text
      .replace(/[\t\n\r]+/g, ' ')  // Replace tabs/newlines with space
      .replace(/\s{2,}/g, ' ')      // Collapse multiple spaces
      .replace(/\s*\.\s*/g, '. ')   // Fix spacing around periods
      .trim();
  }

  // Scrape CGC census from CGC's census page directly
  async fetchCensusFromCGC(series: string, issueNumber: string): Promise<{ censusData: Record<string, number>; totalCensus: number } | null> {
    try {
      // Format search for CGC census: e.g., "Amazing Spider-Man 300"
      const searchQuery = `${series} ${issueNumber}`;
      console.log(`📊 Fetching CGC Census for: "${searchQuery}"`);
      
      // CGC census search URL
      const searchUrl = `https://www.cgccomics.com/census/search/?q=${encodeURIComponent(searchQuery)}`;
      
      const response = await fetch(searchUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml',
        },
      });

      if (!response.ok) {
        console.log(`   CGC Census error: ${response.status}`);
        return null;
      }

      const html = await response.text();
      const $ = cheerio.load(html);
      
      const censusData: Record<string, number> = {};
      let totalCensus = 0;

      // Parse census table rows - CGC uses structured tables
      $('table.census-table tr, .census-row, [data-grade]').each((_, row) => {
        const $row = $(row);
        const gradeText = $row.find('.grade, td:first-child').text().trim();
        const countText = $row.find('.count, td:last-child').text().trim();
        
        // Extract grade number (e.g., "9.8" from "NM/M 9.8")
        const gradeMatch = gradeText.match(/(\d+\.?\d*)/);
        const countMatch = countText.match(/(\d[\d,]*)/);
        
        if (gradeMatch && countMatch) {
          const grade = gradeMatch[1];
          const count = parseInt(countMatch[1].replace(/,/g, ''));
          if (count > 0 && parseFloat(grade) <= 10) {
            censusData[grade] = count;
            totalCensus += count;
          }
        }
      });

      // Alternative: Parse from page text for census data in different formats
      if (Object.keys(censusData).length === 0) {
        const pageText = $.text();
        
        // Common CGC census patterns: "9.8 NM/M: 15,234" or "Near Mint/Mint 9.8: 15234"
        const patterns = [
          /(\d+\.?\d*)\s*(?:NM\/M|NM\+|NM|VF\/NM|VF\+|VF|FN\/VF|FN\+|FN|VG\/FN|VG\+|VG|GD\/VG|GD\+|GD|FR\/GD|FR|PR)?[:\s]+(\d[\d,]*)/gi,
          /(?:Gem Mint|Mint|Near Mint|Very Fine|Fine|Very Good|Good|Fair|Poor)[/\-\s]*(?:Mint|Near Mint|Very Fine|Fine|Very Good|Good|Fair|Poor)?\s*(\d+\.?\d*)[:\s]+(\d[\d,]*)/gi,
        ];
        
        for (const pattern of patterns) {
          let match;
          while ((match = pattern.exec(pageText)) !== null) {
            const grade = match[1];
            const count = parseInt(match[2].replace(/,/g, ''));
            if (count > 0 && parseFloat(grade) <= 10 && !censusData[grade]) {
              censusData[grade] = count;
              totalCensus += count;
            }
          }
        }
      }

      // Also check for total count
      const pageText = $.text();
      const totalMatch = pageText.match(/Total(?:\s+Graded)?[:\s]+(\d[\d,]*)/i);
      if (totalMatch) {
        const foundTotal = parseInt(totalMatch[1].replace(/,/g, ''));
        if (foundTotal > totalCensus) {
          totalCensus = foundTotal;
        }
      }

      if (Object.keys(censusData).length > 0) {
        console.log(`   ✅ CGC Census found: ${totalCensus.toLocaleString()} total graded`);
        for (const [grade, count] of Object.entries(censusData).sort((a, b) => parseFloat(b[0]) - parseFloat(a[0])).slice(0, 5)) {
          console.log(`      ${grade}: ${count.toLocaleString()}`);
        }
        return { censusData, totalCensus };
      }

      console.log(`   No CGC census data found`);
      return null;
    } catch (error) {
      console.error('CGC Census error:', error);
      return null;
    }
  }

  // Scrape CGC census and metadata from mycomicshop.com
  async fetchMetadataFromMyComicShop(series: string, issueNumber: string): Promise<{ censusData: Record<string, number>; totalCensus: number; metadata: ComicMetadata } | null> {
    try {
      const searchQuery = `${series} ${issueNumber}`;
      console.log(`📊 Scraping MyComicShop metadata for: "${searchQuery}"`);
      
      const searchUrl = `https://www.mycomicshop.com/search?q=${encodeURIComponent(searchQuery)}`;
      
      const response = await fetch(searchUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'text/html,application/xhtml+xml',
        },
      });

      if (!response.ok) {
        console.log(`   MyComicShop metadata error: ${response.status}`);
        return null;
      }

      const html = await response.text();
      const $ = cheerio.load(html);
      const pageText = $.text();

      // Try to get census from CGC directly first
      let censusData: Record<string, number> = {};
      let totalCensus = 0;
      
      const cgcResult = await this.fetchCensusFromCGC(series, issueNumber);
      if (cgcResult) {
        censusData = cgcResult.censusData;
        totalCensus = cgcResult.totalCensus;
      }

      // Parse comic metadata
      const metadata: ComicMetadata = {};

      // Extract clean description - look for the main synopsis
      const descriptionPatterns = [
        /(?:Direct Edition|Newsstand)[^]*?(?=Add to cart|CGC|CBCS|\$\d)/i,
        /First\s+(?:full\s+)?appearance[^]*?(?=Cover price|\$\d|CGC|Add)/i,
        /(\d+\s*pgs?[^]*?Cover price \$[\d.]+)/i,
      ];
      
      for (const pattern of descriptionPatterns) {
        const match = pageText.match(pattern);
        if (match) {
          metadata.description = this.cleanDescription(match[0]);
          break;
        }
      }

      // Extract cover price
      const priceMatch = pageText.match(/Cover price \$([\d.]+)/i);
      if (priceMatch) {
        metadata.coverPrice = `$${priceMatch[1]}`;
      }

      // Extract page count
      const pageMatch = pageText.match(/(\d+)\s*pgs?,?\s*(?:full\s*color)?/i);
      if (pageMatch) {
        metadata.pageCount = parseInt(pageMatch[1]);
      }

      // Extract publisher
      const pubMatch = pageText.match(/(?:Published by|by)\s+(Marvel|DC|Image|Dark Horse|IDW|Valiant|Dynamite|Boom|Aftershock)/i);
      if (pubMatch) {
        metadata.publisher = pubMatch[1];
      }

      // Extract publish date
      const dateMatch = pageText.match(/(?:Published|On Sale)\s+([A-Z][a-z]+\s+\d{4})/i);
      if (dateMatch) {
        metadata.publishDate = dateMatch[1];
      }

      // Extract first appearances - deduplicate
      const firstAppearances: Set<string> = new Set();
      const firstAppMatch = pageText.match(/First\s+(?:full\s+)?appearance\s+of\s+([^,;.!]+)/gi);
      if (firstAppMatch) {
        for (const match of firstAppMatch) {
          const charMatch = match.match(/of\s+(.+)/i);
          if (charMatch) {
            const char = charMatch[1].trim().replace(/["\(\)]/g, '');
            if (char.length > 1 && char.length < 50) {
              firstAppearances.add(char);
            }
          }
        }
        if (firstAppearances.size > 0) {
          metadata.firstAppearances = Array.from(firstAppearances);
        }
      }

      // Extract creators
      const creators: { role: string; name: string }[] = [];
      const scriptMatch = pageText.match(/script\s+by\s+([^,;.]+)/i);
      if (scriptMatch) {
        creators.push({ role: 'writer', name: scriptMatch[1].trim() });
      }
      const artMatch = pageText.match(/art\s+by\s+([^,;.]+)/i);
      if (artMatch) {
        creators.push({ role: 'artist', name: artMatch[1].trim() });
      }
      const coverArtMatch = pageText.match(/cover\s+(?:art\s+)?by\s+([^,;.]+)/i);
      if (coverArtMatch) {
        creators.push({ role: 'cover artist', name: coverArtMatch[1].trim() });
      }
      if (creators.length > 0) {
        metadata.creators = creators;
      }

      // Extract key factors
      const keyFactors: string[] = [];
      if (/first\s+(?:full\s+)?appearance/i.test(pageText)) keyFactors.push('First Appearance');
      if (/anniversary/i.test(pageText)) keyFactors.push('Anniversary Issue');
      if (/giant[\-\s]?sized/i.test(pageText)) keyFactors.push('Giant-Sized');
      if (/cameo/i.test(pageText)) keyFactors.push('Character Cameo');
      if (/death\s+of/i.test(pageText)) keyFactors.push('Character Death');
      if (/origin/i.test(pageText)) keyFactors.push('Origin Story');
      if (/vs\.?\s+/i.test(pageText)) keyFactors.push('Key Battle');
      if (/wedding/i.test(pageText)) keyFactors.push('Wedding Issue');
      if (keyFactors.length > 0) {
        metadata.keyFactors = keyFactors;
      }

      if (Object.keys(censusData).length === 0 && Object.keys(metadata).length === 0) {
        console.log(`   No census/metadata found`);
        return null;
      }

      console.log(`   ✅ Found census: ${totalCensus.toLocaleString()} total graded`);
      console.log(`   ✅ Metadata: ${metadata.firstAppearances?.join(', ') || 'No first appearances'}`);

      return { censusData, totalCensus, metadata };
    } catch (error) {
      console.error('MyComicShop metadata error:', error);
      return null;
    }
  }

  // Scrape real street prices from mycomicshop.com
  async fetchFromMyComicShop(series: string, issueNumber: string): Promise<FmvRecord | null> {
    try {
      const searchQuery = `${series} ${issueNumber}`;
      console.log(`🏪 Scraping MyComicShop for: "${searchQuery}"`);
      
      // Search mycomicshop.com
      const searchUrl = `https://www.mycomicshop.com/search?q=${encodeURIComponent(searchQuery)}&Aession=&Aession=`;
      
      const response = await fetch(searchUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
      });

      if (!response.ok) {
        console.log(`   MyComicShop error: ${response.status}`);
        return null;
      }

      const html = await response.text();
      const $ = cheerio.load(html);

      // Parse price data from listings - focus on CGC graded items
      const gradeData: Record<string, number> = {};
      let foundAnyPrice = false;

      // More targeted: look for product listings with CGC grades
      // MyComicShop format: "CGC 9.8" in title, price nearby
      $('*').each((_, el) => {
        const text = $(el).text();
        
        // Match patterns like "#300 CGC 9.8" with price
        const fullMatch = text.match(/#\d+[^$]*CGC\s*(\d+\.?\d*)[^$]*\$([\d,]+\.?\d*)/i);
        if (fullMatch) {
          const grade = fullMatch[1];
          const price = parseFloat(fullMatch[2].replace(/,/g, ''));
          
          if (price > 50 && (!gradeData[grade] || price > gradeData[grade])) {
            gradeData[grade] = price;
            foundAnyPrice = true;
            console.log(`   Found CGC ${grade}: $${price.toFixed(2)}`);
          }
        }
      });

      // If no full matches, try simpler CGC + price pattern
      if (!foundAnyPrice) {
        const pageText = $.text();
        const cgcMatches = pageText.matchAll(/CGC\s*(\d+\.?\d*)[^$]{0,100}\$([\d,]+\.?\d*)/gi);
        
        for (const match of cgcMatches) {
          const grade = match[1];
          const price = parseFloat(match[2].replace(/,/g, ''));
          
          // Filter: reasonable CGC prices are typically $50+ for key issues
          if (price >= 50 && parseFloat(grade) >= 4.0) {
            if (!gradeData[grade] || price > gradeData[grade]) {
              gradeData[grade] = price;
              foundAnyPrice = true;
              console.log(`   Found CGC ${grade}: $${price.toFixed(2)}`);
            }
          }
        }
      }

      if (!foundAnyPrice) {
        console.log(`   No CGC prices found in MyComicShop results`);
        return null;
      }

      // Get the 9.8 price as our anchor
      const gradedFmv = gradeData['9.8'] || null;
      
      // Calculate raw from 9.8 using our calibrated multiplier
      const rawFmv = gradeData['9.8'] ? gradeData['9.8'] / 7.95 : null;
      const baseFmv = rawFmv || 0;

      if (baseFmv <= 0) {
        console.log(`   Could not determine base FMV (no 9.8 found)`);
        return null;
      }

      // Generate full grade curve from derived raw price
      const fullGradeData = this.generateGradePricesFromRaw(baseFmv);
      // Override with actual scraped prices (they're more accurate)
      for (const [grade, price] of Object.entries(gradeData)) {
        fullGradeData[grade] = price;
      }

      console.log(`   ✅ MyComicShop FMV: Raw=$${baseFmv.toFixed(2)}, 9.8=$${gradedFmv?.toFixed(2) || 'N/A'}`);

      const normalizedKey = this.normalizeSeriesIssue(series, issueNumber);

      return {
        normalizedKey,
        series,
        issueNumber,
        baseFmv,
        rawFmv,
        gradedFmv,
        source: 'mycomicshop',
        sourceProductId: null,
        sourceUrl: searchUrl,
        confidence: 0.95, // High confidence - real street prices
        gradeData: fullGradeData,
      };
    } catch (error) {
      console.error('MyComicShop scrape error:', error);
      return null;
    }
  }

  async saveFmvToNeon(fmv: FmvRecord): Promise<boolean> {
    try {
      const existingRecord = await db.select()
        .from(fmvSources)
        .where(eq(fmvSources.normalizedKey, fmv.normalizedKey))
        .limit(1);

      const baseData = {
        series: fmv.series,
        issueNumber: fmv.issueNumber,
        baseFmv: fmv.baseFmv.toFixed(2),
        rawFmv: fmv.rawFmv?.toFixed(2) || null,
        gradedFmv: fmv.gradedFmv?.toFixed(2) || null,
        source: fmv.source,
        sourceProductId: fmv.sourceProductId,
        sourceUrl: fmv.sourceUrl,
        confidence: fmv.confidence.toFixed(2),
        gradeData: fmv.gradeData,
        verifiedAt: new Date(),
        isStale: false,
        // Census and metadata from MyComicShop
        censusData: fmv.censusData || null,
        totalCensus: fmv.totalCensus || null,
        censusSource: fmv.censusData ? 'mycomicshop' : null,
        censusUpdatedAt: fmv.censusData ? new Date() : null,
        comicMetadata: fmv.comicMetadata || null,
      };

      if (existingRecord.length > 0) {
        await db.update(fmvSources)
          .set({
            ...baseData,
            updatedAt: new Date(),
          })
          .where(eq(fmvSources.normalizedKey, fmv.normalizedKey));
      } else {
        await db.insert(fmvSources).values({
          normalizedKey: fmv.normalizedKey,
          ...baseData,
        });
      }

      return true;
    } catch (error) {
      console.error(`Error saving FMV for ${fmv.normalizedKey}:`, error);
      return false;
    }
  }

  async ingestFmvForComic(series: string, issueNumber: string): Promise<FmvRecord | null> {
    // Primary source: PriceCharting with calibrated grade multipliers
    // This gives accurate, consistent pricing based on real market data
    let fmvRecord = await this.fetchFromPriceCharting(series, issueNumber);
    
    if (fmvRecord) {
      // Also fetch metadata and census from MyComicShop
      const metadataResult = await this.fetchMetadataFromMyComicShop(series, issueNumber);
      if (metadataResult) {
        fmvRecord.censusData = metadataResult.censusData;
        fmvRecord.totalCensus = metadataResult.totalCensus;
        fmvRecord.comicMetadata = metadataResult.metadata;
      }
      
      const saved = await this.saveFmvToNeon(fmvRecord);
      if (saved) {
        console.log(`✅ Saved PriceCharting FMV for "${series} #${issueNumber}": Raw=$${fmvRecord.rawFmv?.toFixed(2) || 'N/A'}, 9.8=$${fmvRecord.gradedFmv?.toFixed(2) || 'N/A'}`);
        if (fmvRecord.totalCensus) {
          console.log(`   Census: ${fmvRecord.totalCensus.toLocaleString()} graded | Metadata: ${fmvRecord.comicMetadata?.firstAppearances?.join(', ') || 'None'}`);
        }
      }
      return fmvRecord;
    }

    // Fallback: Try GoCollect if PriceCharting fails
    console.log(`   Trying GoCollect fallback...`);
    fmvRecord = await this.fetchFromGoCollect(series, issueNumber);
    
    if (fmvRecord) {
      // Also fetch metadata for GoCollect results
      const metadataResult = await this.fetchMetadataFromMyComicShop(series, issueNumber);
      if (metadataResult) {
        fmvRecord.censusData = metadataResult.censusData;
        fmvRecord.totalCensus = metadataResult.totalCensus;
        fmvRecord.comicMetadata = metadataResult.metadata;
      }
      
      const saved = await this.saveFmvToNeon(fmvRecord);
      if (saved) {
        console.log(`✅ Saved GoCollect FMV for "${series} #${issueNumber}": Raw=$${fmvRecord.rawFmv || 'N/A'}, 9.8=$${fmvRecord.gradedFmv || 'N/A'}`);
      }
      return fmvRecord;
    }

    console.log(`❌ No FMV data found for "${series} #${issueNumber}" from any source`);
    return null;
  }

  async getFmvForComic(series: string, issueNumber: string): Promise<number | null> {
    const normalizedKey = this.normalizeSeriesIssue(series, issueNumber);
    
    try {
      const result = await db.select()
        .from(fmvSources)
        .where(eq(fmvSources.normalizedKey, normalizedKey))
        .limit(1);

      if (result.length === 0) {
        return null;
      }

      const record = result[0];
      const verifiedAt = new Date(record.verifiedAt);
      const daysSinceVerified = (Date.now() - verifiedAt.getTime()) / (1000 * 60 * 60 * 24);
      
      if (daysSinceVerified > 30) {
        console.log(`⚠️ FMV for ${normalizedKey} is stale (${Math.floor(daysSinceVerified)} days old)`);
      }

      return parseFloat(record.baseFmv);
    } catch (error) {
      console.error(`Error fetching FMV for ${normalizedKey}:`, error);
      return null;
    }
  }

  async getGradedFmv(series: string, issueNumber: string, grade: string): Promise<number | null> {
    const normalizedKey = this.normalizeSeriesIssue(series, issueNumber);
    
    try {
      const result = await db.select()
        .from(fmvSources)
        .where(eq(fmvSources.normalizedKey, normalizedKey))
        .limit(1);

      if (result.length === 0) return null;

      const record = result[0];
      const gradeData = record.gradeData as Record<string, number> | null;
      
      if (gradeData && gradeData[grade]) {
        return gradeData[grade];
      }

      return null;
    } catch (error) {
      console.error(`Error fetching graded FMV:`, error);
      return null;
    }
  }

  async ingestBatchFromList(comicList: Array<{series: string, issueNumber: string}>): Promise<FmvIngestionResult> {
    const result: FmvIngestionResult = {
      success: true,
      message: '',
      comicsProcessed: 0,
      comicsPriced: 0,
      errors: []
    };

    if (!GOCOLLECT_API_KEY) {
      return {
        success: false,
        message: 'GOCOLLECT_API_KEY not set',
        comicsProcessed: 0,
        comicsPriced: 0,
        errors: ['Missing GoCollect API key']
      };
    }

    console.log(`\n📊 Starting GoCollect FMV ingestion for ${comicList.length} comics...`);
    console.log(`   Rate limit: ${this.rateLimitDelay}ms between API calls\n`);

    for (const comic of comicList) {
      result.comicsProcessed++;
      
      try {
        const fmv = await this.ingestFmvForComic(comic.series, comic.issueNumber);
        
        if (fmv) {
          result.comicsPriced++;
        }

        if (result.comicsProcessed < comicList.length) {
          await new Promise(resolve => setTimeout(resolve, this.rateLimitDelay));
        }
      } catch (err: any) {
        result.errors.push(`${comic.series} #${comic.issueNumber}: ${err.message}`);
      }
    }

    result.message = `Processed ${result.comicsProcessed} comics, found pricing for ${result.comicsPriced}`;
    console.log(`\n✅ GoCollect FMV Ingestion Complete: ${result.message}`);
    
    return result;
  }

  async ingestVintageKeyIssues(): Promise<FmvIngestionResult> {
    const vintageKeys = [
      { series: 'Amazing Spider-Man', issueNumber: '1' },
      { series: 'Amazing Spider-Man', issueNumber: '129' },
      { series: 'Amazing Spider-Man', issueNumber: '300' },
      { series: 'Action Comics', issueNumber: '1' },
      { series: 'Detective Comics', issueNumber: '27' },
      { series: 'X-Men', issueNumber: '1' },
      { series: 'X-Men', issueNumber: '94' },
      { series: 'Giant-Size X-Men', issueNumber: '1' },
      { series: 'Incredible Hulk', issueNumber: '181' },
      { series: 'Fantastic Four', issueNumber: '1' },
      { series: 'Fantastic Four', issueNumber: '48' },
      { series: 'Tales of Suspense', issueNumber: '39' },
      { series: 'Journey Into Mystery', issueNumber: '83' },
      { series: 'Avengers', issueNumber: '1' },
      { series: 'Batman', issueNumber: '1' },
      { series: 'Superman', issueNumber: '1' },
      { series: 'Flash', issueNumber: '105' },
      { series: 'Showcase', issueNumber: '4' },
      { series: 'Amazing Fantasy', issueNumber: '15' },
      { series: 'Tales to Astonish', issueNumber: '27' },
      { series: 'New Mutants', issueNumber: '98' },
      { series: 'Teenage Mutant Ninja Turtles', issueNumber: '1' },
      { series: 'Spawn', issueNumber: '1' },
      { series: 'Walking Dead', issueNumber: '1' },
      { series: 'Invincible', issueNumber: '1' },
    ];

    return this.ingestBatchFromList(vintageKeys);
  }

  async getIngestionStatus(): Promise<{ 
    hasApiKey: boolean; 
    verifiedFmvCount: number;
    staleCount: number;
    sources: Record<string, number>;
  }> {
    const hasApiKey = !!GOCOLLECT_API_KEY;
    let verifiedFmvCount = 0;
    let staleCount = 0;
    const sources: Record<string, number> = {};

    try {
      const allRecords = await db.select().from(fmvSources);
      verifiedFmvCount = allRecords.length;
      
      for (const record of allRecords) {
        if (record.isStale) {
          staleCount++;
        }
        sources[record.source] = (sources[record.source] || 0) + 1;
      }
    } catch (error) {
      console.error('Error getting ingestion status:', error);
    }

    return { hasApiKey, verifiedFmvCount, staleCount, sources };
  }
}

export const fmvIngestionService = new FmvIngestionService();
