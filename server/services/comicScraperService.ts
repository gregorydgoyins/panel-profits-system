import { drizzle } from "../lib/dbPool.js"
// NEON DISABLED
import { sql } from 'drizzle-orm';
import * as cheerio from 'cheerio';

function getDb() {
  const client = dbPool;
  return drizzle(client);
}

interface ScrapedComic {
  series: string;
  volume?: number;
  issueNumber: string;
  title?: string;
  coverDate?: string;
  coverYear?: number;
  publisher: string;
  writers?: string[];
  pencillers?: string[];
  inkers?: string[];
  colorists?: string[];
  coverArtists?: string[];
  coverUrl?: string;
  gcdId?: string;
  era: string;
}

interface ScrapedPrice {
  series: string;
  issueNumber: string;
  grade: string;
  price: number;
  source: string;
  dateScraped: Date;
}

class ComicScraperService {
  private rateLimitDelay = 1000; // 1 second between requests
  private lastRequest = 0;

  private async respectRateLimit(): Promise<void> {
    const now = Date.now();
    const elapsed = now - this.lastRequest;
    if (elapsed < this.rateLimitDelay) {
      await new Promise(resolve => setTimeout(resolve, this.rateLimitDelay - elapsed));
    }
    this.lastRequest = Date.now();
  }

  private async fetchWithRetry(url: string, retries = 3): Promise<string | null> {
    await this.respectRateLimit();
    
    for (let i = 0; i < retries; i++) {
      try {
        const response = await fetch(url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9',
            'Accept-Encoding': 'gzip, deflate, br',
            'Cache-Control': 'no-cache',
            'Pragma': 'no-cache',
            'Sec-Fetch-Dest': 'document',
            'Sec-Fetch-Mode': 'navigate',
            'Sec-Fetch-Site': 'none',
            'Sec-Fetch-User': '?1',
            'Upgrade-Insecure-Requests': '1'
          }
        });
        
        if (response.ok) {
          return await response.text();
        }
        
        if (response.status === 429) {
          console.log(`[Scraper] Rate limited, waiting ${(i + 1) * 5} seconds...`);
          await new Promise(resolve => setTimeout(resolve, (i + 1) * 5000));
          continue;
        }
        
        console.log(`[Scraper] HTTP ${response.status} for ${url}`);
        return null;
      } catch (error) {
        console.log(`[Scraper] Fetch error (attempt ${i + 1}):`, error);
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }
    return null;
  }

  // ========== GRAND COMICS DATABASE (comics.org) ==========
  // Primary source for metadata, creators, issue lists
  
  async scrapeGCDPublisher(publisherName: string): Promise<string[]> {
    console.log(`[GCD] Searching for publisher: ${publisherName}`);
    
    const searchUrl = `https://www.comics.org/searchNew/?q=${encodeURIComponent(publisherName)}&search_object=publisher`;
    const html = await this.fetchWithRetry(searchUrl);
    if (!html) return [];

    const $ = cheerio.load(html);
    const seriesLinks: string[] = [];
    
    // Find publisher page links
    $('a[href*="/publisher/"]').each((_, el) => {
      const href = $(el).attr('href');
      if (href) seriesLinks.push(`https://www.comics.org${href}`);
    });

    console.log(`[GCD] Found ${seriesLinks.length} publisher links for ${publisherName}`);
    return seriesLinks;
  }

  async scrapeGCDSeriesList(publisherUrl: string, startYear: number, endYear: number): Promise<{ name: string; url: string; years: string }[]> {
    console.log(`[GCD] Scraping series list from ${publisherUrl}`);
    
    const html = await this.fetchWithRetry(publisherUrl);
    if (!html) return [];

    const $ = cheerio.load(html);
    const series: { name: string; url: string; years: string }[] = [];

    // Parse series table rows
    $('table.listing tr').each((_, row) => {
      const $row = $(row);
      const nameCell = $row.find('td').first();
      const link = nameCell.find('a[href*="/series/"]');
      const yearsCell = $row.find('td').eq(1);
      
      if (link.length) {
        const name = link.text().trim();
        const url = `https://www.comics.org${link.attr('href')}`;
        const years = yearsCell.text().trim();
        
        // Filter by year range
        const yearMatch = years.match(/(\d{4})/);
        if (yearMatch) {
          const year = parseInt(yearMatch[1]);
          if (year >= startYear && year <= endYear) {
            series.push({ name, url, years });
          }
        }
      }
    });

    console.log(`[GCD] Found ${series.length} series in year range ${startYear}-${endYear}`);
    return series;
  }

  async scrapeGCDSeries(seriesUrl: string): Promise<ScrapedComic[]> {
    console.log(`[GCD] Scraping series: ${seriesUrl}`);
    
    const html = await this.fetchWithRetry(seriesUrl);
    if (!html) return [];

    const $ = cheerio.load(html);
    const comics: ScrapedComic[] = [];

    // Get series info from header
    const seriesName = $('h1.item_name').text().trim() || $('h1').first().text().trim();
    const publisherLink = $('a[href*="/publisher/"]').first().text().trim();

    // Parse issue table
    $('table.listing tbody tr').each((_, row) => {
      const $row = $(row);
      const issueLink = $row.find('a[href*="/issue/"]');
      const dateCell = $row.find('td').eq(1);
      
      if (issueLink.length) {
        const issueText = issueLink.text().trim();
        const issueUrl = issueLink.attr('href');
        const dateText = dateCell.text().trim();
        
        // Extract issue number
        const issueMatch = issueText.match(/#?(\d+[A-Za-z]?)/);
        const issueNumber = issueMatch ? issueMatch[1] : issueText;
        
        // Extract year from date
        const yearMatch = dateText.match(/(\d{4})/);
        const coverYear = yearMatch ? parseInt(yearMatch[1]) : undefined;
        
        // Determine era
        let era = 'Modern Age';
        if (coverYear) {
          if (coverYear >= 1938 && coverYear <= 1956) era = 'Golden Age';
          else if (coverYear >= 1956 && coverYear <= 1970) era = 'Silver Age';
          else if (coverYear >= 1970 && coverYear <= 1985) era = 'Bronze Age';
          else if (coverYear >= 1985 && coverYear <= 1991) era = 'Copper Age';
        }
        
        // Extract GCD ID from URL
        const gcdIdMatch = issueUrl?.match(/\/issue\/(\d+)/);
        const gcdId = gcdIdMatch ? gcdIdMatch[1] : undefined;

        comics.push({
          series: seriesName,
          issueNumber,
          coverDate: dateText,
          coverYear,
          publisher: publisherLink,
          era,
          gcdId
        });
      }
    });

    console.log(`[GCD] Found ${comics.length} issues in ${seriesName}`);
    return comics;
  }

  async scrapeGCDIssueDetails(gcdId: string): Promise<Partial<ScrapedComic>> {
    const url = `https://www.comics.org/issue/${gcdId}/`;
    const html = await this.fetchWithRetry(url);
    if (!html) return {};

    const $ = cheerio.load(html);
    const details: Partial<ScrapedComic> = {};

    // Extract creators from credits section
    const creditsSection = $('.credit_line, .credits');
    
    creditsSection.each((_, section) => {
      const text = $(section).text();
      
      if (text.includes('Script:') || text.includes('Writer:')) {
        const writers = text.match(/(?:Script|Writer):\s*([^;]+)/);
        if (writers) details.writers = writers[1].split(',').map(w => w.trim());
      }
      
      if (text.includes('Pencils:') || text.includes('Penciller:')) {
        const pencillers = text.match(/(?:Pencils|Penciller):\s*([^;]+)/);
        if (pencillers) details.pencillers = pencillers[1].split(',').map(p => p.trim());
      }
      
      if (text.includes('Inks:') || text.includes('Inker:')) {
        const inkers = text.match(/(?:Inks|Inker):\s*([^;]+)/);
        if (inkers) details.inkers = inkers[1].split(',').map(i => i.trim());
      }
      
      if (text.includes('Colors:') || text.includes('Colorist:')) {
        const colorists = text.match(/(?:Colors|Colorist):\s*([^;]+)/);
        if (colorists) details.colorists = colorists[1].split(',').map(c => c.trim());
      }
    });

    // Try to get cover image
    const coverImg = $('img.cover, .cover_img img, img[alt*="cover"]').first();
    if (coverImg.length) {
      let src = coverImg.attr('src');
      if (src && !src.startsWith('http')) {
        src = `https://www.comics.org${src}`;
      }
      details.coverUrl = src;
    }

    return details;
  }

  // ========== COVER BROWSER (coverbrowser.com) ==========
  // PRIMARY source - 455,000+ covers with artist credits
  
  async scrapeCoverBrowserSeriesList(letter: string): Promise<{name: string; url: string}[]> {
    const url = `https://www.coverbrowser.com/a-z/${letter}`;
    const html = await this.fetchWithRetry(url);
    if (!html) return [];
    
    const $ = cheerio.load(html);
    const series: {name: string; url: string}[] = [];
    
    // Find all series links
    $('a[href^="/covers/"]').each((_, el) => {
      const href = $(el).attr('href');
      const name = $(el).text().trim();
      if (href && name && !href.includes('/image/')) {
        series.push({
          name,
          url: `https://www.coverbrowser.com${href}`
        });
      }
    });
    
    return series;
  }

  async scrapeCoverBrowserSeries(seriesUrl: string): Promise<ScrapedComic[]> {
    console.log(`[CoverBrowser] Scraping: ${seriesUrl}`);
    const html = await this.fetchWithRetry(seriesUrl);
    if (!html) return [];
    
    const $ = cheerio.load(html);
    const comics: ScrapedComic[] = [];
    
    // Get series name from header
    const seriesName = $('h2').first().text().trim().replace(/\s*\?.*$/, '');
    
    // Find all cover entries
    $('p.cover').each((_, el) => {
      const $cover = $(el);
      
      // Get issue number from anchor
      const anchor = $cover.find('a[name^="i"]').attr('name');
      const issueNumber = anchor ? anchor.replace('i', '') : '';
      
      // Get cover image URL
      const img = $cover.find('img[src^="/image/"]').first();
      let coverUrl = img.attr('src');
      if (coverUrl && !coverUrl.startsWith('http')) {
        coverUrl = `https://www.coverbrowser.com${coverUrl}`;
      }
      
      // Get cover artist from byArtist span
      const artistSpan = $cover.find('.byArtist a');
      const coverArtist = artistSpan.length ? artistSpan.text().trim() : undefined;
      
      // Extract keywords/characters from alt text
      const altText = img.attr('alt') || '';
      
      if (issueNumber && coverUrl) {
        comics.push({
          series: seriesName,
          issueNumber,
          publisher: '', // Will determine from series name
          era: 'Unknown',
          coverUrl,
          coverArtists: coverArtist ? [coverArtist] : undefined
        });
      }
    });
    
    // Check for pagination - get more pages
    const nextLinks = $('a[href*="/covers/' + seriesUrl.split('/covers/')[1]?.split('/')[0] + '/"]');
    const pageUrls: string[] = [];
    nextLinks.each((_, el) => {
      const href = $(el).attr('href');
      if (href && !pageUrls.includes(href) && !seriesUrl.endsWith(href)) {
        pageUrls.push(`https://www.coverbrowser.com${href}`);
      }
    });
    
    // Fetch additional pages (limit to first 5)
    for (const pageUrl of pageUrls.slice(0, 5)) {
      await new Promise(resolve => setTimeout(resolve, 500));
      const pageHtml = await this.fetchWithRetry(pageUrl);
      if (!pageHtml) continue;
      
      const $page = cheerio.load(pageHtml);
      $page('p.cover').each((_, el) => {
        const $cover = $page(el);
        const anchor = $cover.find('a[name^="i"]').attr('name');
        const issueNumber = anchor ? anchor.replace('i', '') : '';
        
        const img = $cover.find('img[src^="/image/"]').first();
        let coverUrl = img.attr('src');
        if (coverUrl && !coverUrl.startsWith('http')) {
          coverUrl = `https://www.coverbrowser.com${coverUrl}`;
        }
        
        const artistSpan = $cover.find('.byArtist a');
        const coverArtist = artistSpan.length ? artistSpan.text().trim() : undefined;
        
        if (issueNumber && coverUrl) {
          comics.push({
            series: seriesName,
            issueNumber,
            publisher: '',
            era: 'Unknown',
            coverUrl,
            coverArtists: coverArtist ? [coverArtist] : undefined
          });
        }
      });
    }
    
    console.log(`[CoverBrowser] Found ${comics.length} issues in ${seriesName}`);
    return comics;
  }
  
  async scrapeCoverBrowser(publisher: string, series: string, issueNumber: string): Promise<string | null> {
    // Cover Browser uses URL-friendly slugs
    const seriesSlug = series.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    
    const url = `https://www.coverbrowser.com/covers/${seriesSlug}`;
    const html = await this.fetchWithRetry(url);
    if (!html) return null;

    const $ = cheerio.load(html);
    
    // Find the specific issue image
    const issueSelector = `a[name="i${issueNumber}"]`;
    const issueAnchor = $(issueSelector).closest('p.cover');
    if (issueAnchor.length) {
      const img = issueAnchor.find('img[src^="/image/"]');
      let src = img.attr('src');
      if (src && !src.startsWith('http')) {
        src = `https://www.coverbrowser.com${src}`;
      }
      return src;
    }
    
    // Fallback: construct direct URL
    return `https://www.coverbrowser.com/image/${seriesSlug}/${issueNumber}-1.jpg`;
  }

  // ========== INTERNET ARCHIVE ==========
  // Public domain comics (pre-1964)
  
  async scrapeInternetArchive(series: string, issueNumber: string, year?: number): Promise<string | null> {
    if (year && year > 1963) return null; // Only pre-1964 likely public domain
    
    const query = encodeURIComponent(`${series} ${issueNumber} comic`);
    const url = `https://archive.org/advancedsearch.php?q=${query}&fl=identifier,title&rows=10&output=json`;
    
    try {
      const response = await fetch(url);
      if (!response.ok) return null;
      
      const data = await response.json();
      const docs = data.response?.docs || [];
      
      for (const doc of docs) {
        const title = (doc.title || '').toLowerCase();
        if (title.includes('comic') || title.includes(series.toLowerCase())) {
          return `https://archive.org/services/img/${doc.identifier}`;
        }
      }
    } catch (error) {
      console.log(`[Archive] Search error:`, error);
    }
    
    return null;
  }

  // ========== MYCOMICSHOP (mycomicshop.com) ==========
  // Great for prices and availability
  
  async scrapeMyComicShopPrice(series: string, issueNumber: string): Promise<ScrapedPrice | null> {
    const searchUrl = `https://www.mycomicshop.com/search?q=${encodeURIComponent(series + ' ' + issueNumber)}`;
    const html = await this.fetchWithRetry(searchUrl);
    if (!html) return null;

    const $ = cheerio.load(html);
    
    // Look for price in search results
    const priceElement = $('.price, .item-price').first();
    if (priceElement.length) {
      const priceText = priceElement.text();
      const priceMatch = priceText.match(/\$?([\d,]+\.?\d*)/);
      if (priceMatch) {
        const price = parseFloat(priceMatch[1].replace(',', ''));
        return {
          series,
          issueNumber,
          grade: 'VG', // Default grade assumption
          price,
          source: 'mycomicshop',
          dateScraped: new Date()
        };
      }
    }

    return null;
  }

  // ========== MAIN CATALOG BUILDING FUNCTIONS ==========

  // NEW: Cover Browser as primary source (GCD blocked by Cloudflare)
  async catalogFromCoverBrowser(seriesName: string): Promise<number> {
    console.log(`\n[CoverBrowser] ========== CATALOGING ${seriesName} ==========`);
    
    const db = getDb();
    let totalAdded = 0;
    
    const seriesSlug = seriesName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const seriesUrl = `https://www.coverbrowser.com/covers/${seriesSlug}`;
    
    const comics = await this.scrapeCoverBrowserSeries(seriesUrl);
    
    // Determine publisher and era from series name
    const publisherGuess = this.guessPublisher(seriesName);
    
    for (const comic of comics) {
      try {
        // Determine era based on series patterns
        const era = this.guessEra(seriesName, parseInt(comic.issueNumber) || 1);
        
        await db.query(sql`
          INSERT INTO comic_issues (
            series, issue_number, title, publisher, era,
            cover_artist,
            cover_image_url, cover_source
          ) VALUES (
            ${seriesName},
            ${comic.issueNumber},
            ${`${seriesName} #${comic.issueNumber}`},
            ${publisherGuess},
            ${era},
            ${comic.coverArtists || null},
            ${comic.coverUrl},
            'coverbrowser'
          ) ON CONFLICT DO NOTHING
        `);
        
        totalAdded++;
        
        if (totalAdded % 50 === 0) {
          console.log(`[CoverBrowser] Progress: ${totalAdded} issues...`);
        }
      } catch (error) {
        // Ignore duplicates
      }
    }
    
    console.log(`[CoverBrowser] ${seriesName}: Added ${totalAdded} issues with covers`);
    return totalAdded;
  }
  
  // NEW: Bulk catalog from Cover Browser A-Z
  async catalogCoverBrowserByLetter(letter: string): Promise<number> {
    console.log(`\n[CoverBrowser] ========== CATALOGING LETTER: ${letter.toUpperCase()} ==========`);
    
    const seriesList = await this.scrapeCoverBrowserSeriesList(letter);
    console.log(`[CoverBrowser] Found ${seriesList.length} series starting with '${letter}'`);
    
    let totalAdded = 0;
    
    for (const series of seriesList) {
      try {
        const added = await this.catalogFromCoverBrowser(series.name);
        totalAdded += added;
        
        // Rate limit between series
        await new Promise(resolve => setTimeout(resolve, 1000));
      } catch (error) {
        console.error(`[CoverBrowser] Error cataloging ${series.name}:`, error);
      }
    }
    
    console.log(`[CoverBrowser] Letter ${letter}: Added ${totalAdded} total issues`);
    return totalAdded;
  }
  
  private guessPublisher(seriesName: string): string {
    const lowerName = seriesName.toLowerCase();
    
    // DC Comics series
    if (lowerName.includes('batman') || lowerName.includes('superman') || lowerName.includes('wonder woman') ||
        lowerName.includes('action comics') || lowerName.includes('detective comics') || lowerName.includes('justice league') ||
        lowerName.includes('flash') || lowerName.includes('green lantern') || lowerName.includes('aquaman')) {
      return 'DC Comics';
    }
    
    // Marvel series
    if (lowerName.includes('spider-man') || lowerName.includes('x-men') || lowerName.includes('avengers') ||
        lowerName.includes('fantastic four') || lowerName.includes('incredible hulk') || lowerName.includes('iron man') ||
        lowerName.includes('captain america') || lowerName.includes('thor') || lowerName.includes('daredevil')) {
      return 'Marvel Comics';
    }
    
    // Timely/Atlas (Golden Age Marvel)
    if (lowerName.includes('human torch') || lowerName.includes('sub-mariner') || lowerName.includes('captain america')) {
      return 'Timely Comics';
    }
    
    // Archie
    if (lowerName.includes('archie') || lowerName.includes('jughead') || lowerName.includes('betty') || lowerName.includes('veronica')) {
      return 'Archie Comics';
    }
    
    // EC Comics
    if (lowerName.includes('tales from the crypt') || lowerName.includes('vault of horror') || lowerName.includes('weird science')) {
      return 'EC Comics';
    }
    
    return 'Unknown';
  }
  
  private guessEra(seriesName: string, issueNumber: number): string {
    const lowerName = seriesName.toLowerCase();
    
    // Known Golden Age series
    if (lowerName.includes('action comics') && issueNumber <= 200) return 'Golden Age';
    if (lowerName.includes('detective comics') && issueNumber <= 250) return 'Golden Age';
    if (lowerName.includes('captain america') && issueNumber <= 78) return 'Golden Age';
    
    // Known Silver Age series start points
    if (lowerName.includes('fantastic four') && issueNumber <= 100) return 'Silver Age';
    if (lowerName.includes('amazing spider-man') && issueNumber <= 100) return 'Silver Age';
    if (lowerName.includes('x-men') && issueNumber <= 66) return 'Silver Age';
    
    // Default to Modern if unknown
    return 'Unknown';
  }

  // LEGACY: GCD-based catalog (blocked by Cloudflare)
  async catalogPublisher(publisher: string, startYear: number, endYear: number): Promise<number> {
    console.log(`\n[Scraper] ========== CATALOGING ${publisher} (${startYear}-${endYear}) ==========`);
    
    const db = getDb();
    let totalAdded = 0;

    // Step 1: Find publisher on GCD
    const publisherLinks = await this.scrapeGCDPublisher(publisher);
    
    for (const pubLink of publisherLinks.slice(0, 3)) { // Limit to first 3 matches
      // Step 2: Get series list
      const seriesList = await this.scrapeGCDSeriesList(pubLink, startYear, endYear);
      
      for (const series of seriesList) {
        // Step 3: Get issues for each series
        const issues = await this.scrapeGCDSeries(series.url);
        
        for (const issue of issues) {
          // Step 4: Get cover from multiple sources
          let coverUrl = issue.coverUrl;
          
          if (!coverUrl && issue.gcdId) {
            const details = await this.scrapeGCDIssueDetails(issue.gcdId);
            coverUrl = details.coverUrl;
            issue.writers = details.writers;
            issue.pencillers = details.pencillers;
            issue.inkers = details.inkers;
            issue.colorists = details.colorists;
          }
          
          if (!coverUrl) {
            coverUrl = await this.scrapeCoverBrowser(publisher, issue.series, issue.issueNumber) || undefined;
          }
          
          if (!coverUrl && issue.coverYear && issue.coverYear <= 1963) {
            coverUrl = await this.scrapeInternetArchive(issue.series, issue.issueNumber, issue.coverYear) || undefined;
          }

          // Step 5: Get price
          const priceData = await this.scrapeMyComicShopPrice(issue.series, issue.issueNumber);

          // Step 6: Insert into database
          try {
            await db.query(sql`
              INSERT INTO comic_issues (
                series, issue_number, title, publisher, era,
                cover_year, cover_date, 
                writer, penciller, inker, colorist, cover_artist,
                cover_image_url, current_price,
                cover_source
              ) VALUES (
                ${issue.series},
                ${issue.issueNumber},
                ${issue.title || `${issue.series} #${issue.issueNumber}`},
                ${publisher},
                ${issue.era},
                ${issue.coverYear},
                ${issue.coverDate},
                ${issue.writers || null},
                ${issue.pencillers || null},
                ${issue.inkers || null},
                ${issue.colorists || null},
                ${issue.coverArtists || null},
                ${coverUrl},
                ${priceData?.price},
                ${coverUrl ? 'scraped' : null}
              ) ON CONFLICT DO NOTHING
            `);
            
            totalAdded++;
            
            if (totalAdded % 25 === 0) {
              console.log(`[Scraper] Progress: ${totalAdded} issues added...`);
            }
          } catch (error) {
            // Ignore duplicate errors
          }
        }
        
        // Brief pause between series
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }

    console.log(`[Scraper] ${publisher}: Added ${totalAdded} issues`);
    return totalAdded;
  }

  async catalogEra(era: 'Golden Age' | 'Silver Age' | 'Bronze Age' | 'Copper Age'): Promise<number> {
    const eraRanges = {
      'Golden Age': { start: 1938, end: 1956 },
      'Silver Age': { start: 1956, end: 1970 },
      'Bronze Age': { start: 1970, end: 1985 },
      'Copper Age': { start: 1985, end: 1991 }
    };

    const publishers = {
      'Golden Age': [
        'DC Comics', 'Timely Comics', 'Fawcett Comics', 'Quality Comics',
        'MLJ Comics', 'Harvey Comics', 'Lev Gleason', 'Nedor Comics',
        'Fox Feature Syndicate', 'Fiction House', 'EC Comics', 'Dell Comics',
        'Prize Comics', 'Hillman Periodicals', 'Ace Comics', 'Street Smith',
        'Columbia Comics', 'Centaur Publications', 'Better Publications',
        'Standard Comics', 'Avon Comics', 'Ziff-Davis', 'St. John Publications'
      ],
      'Silver Age': [
        'Marvel Comics', 'DC Comics', 'Charlton Comics', 'Dell Comics',
        'Gold Key Comics', 'Harvey Comics', 'Archie Comics', 'ACG', 'Tower Comics',
        'IPC Magazines', 'DC Thomson', 'Marvel UK', 'K.G. Murray'
      ],
      'Bronze Age': [
        'Marvel Comics', 'DC Comics', 'Charlton Comics', 'Gold Key Comics',
        'Harvey Comics', 'Archie Comics', 'Warren Publishing', 'Atlas/Seaboard',
        'First Comics', 'Pacific Comics', 'Eclipse Comics'
      ],
      'Copper Age': [
        'Marvel Comics', 'DC Comics', 'Dark Horse Comics', 'Image Comics',
        'Valiant Comics', 'Malibu Comics', 'Comico', 'First Comics'
      ]
    };

    const range = eraRanges[era];
    const pubList = publishers[era];
    let totalAdded = 0;

    console.log(`\n[Scraper] ========== CATALOGING ${era} ==========`);
    console.log(`[Scraper] Year range: ${range.start}-${range.end}`);
    console.log(`[Scraper] Publishers: ${pubList.length}`);

    for (const publisher of pubList) {
      try {
        const added = await this.catalogPublisher(publisher, range.start, range.end);
        totalAdded += added;
      } catch (error) {
        console.error(`[Scraper] Error with ${publisher}:`, error);
      }
      
      // Pause between publishers
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    console.log(`[Scraper] ${era} complete: ${totalAdded} total issues added`);
    return totalAdded;
  }

  // Fill missing covers for existing issues
  async fillMissingCovers(limit = 100): Promise<number> {
    console.log(`[Scraper] Filling missing covers (limit: ${limit})...`);
    
    const db = getDb();
    let filled = 0;

    const missing = await db.query(sql`
      SELECT id, series, issue_number, cover_year, publisher 
      FROM comic_issues 
      WHERE (cover_image_url IS NULL OR cover_image_url = '' OR cover_image_url LIKE '%placeholder%')
      AND cover_year BETWEEN 1938 AND 1991
      LIMIT ${limit}
    `);

    for (const row of missing.rows as any[]) {
      let coverUrl = await this.scrapeCoverBrowser(row.publisher, row.series, row.issue_number);
      
      if (!coverUrl && row.cover_year <= 1963) {
        coverUrl = await this.scrapeInternetArchive(row.series, row.issue_number, row.cover_year);
      }
      
      if (coverUrl) {
        await db.query(sql`
          UPDATE comic_issues 
          SET cover_image_url = ${coverUrl}, cover_source = 'scraped'
          WHERE id = ${row.id}
        `);
        filled++;
        console.log(`[Scraper] Found cover for ${row.series} #${row.issue_number}`);
      }
      
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    console.log(`[Scraper] Filled ${filled} covers`);
    return filled;
  }
}

export const comicScraperService = new ComicScraperService();
