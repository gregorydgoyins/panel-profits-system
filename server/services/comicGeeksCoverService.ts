/**
 * Comic Geeks Cover Service
 * 
 * Fetches comic book cover images from League of Comic Geeks
 * via the comicgeeks npm package. Covers are hosted on reliable AWS S3.
 */

import { fetchReleases, fetchSearchResults, FilterTypes, SortTypes } from 'comicgeeks';

interface ComicCover {
  name: string;
  publisher: string;
  cover: string;
  url: string;
  price?: string;
  releaseDate?: string;
}

/**
 * Fetch new comic releases with covers for a specific date
 */
export async function fetchNewReleases(date: string, publishers?: string[]): Promise<ComicCover[]> {
  try {
    const options: any = {};
    if (publishers && publishers.length > 0) {
      options.publishers = publishers;
    }
    options.filter = [FilterTypes.Regular, FilterTypes.Digital];
    
    const comics = await fetchReleases(date, options);
    return comics.map((comic: any) => ({
      name: comic.name,
      publisher: comic.publisher,
      cover: comic.cover,
      url: comic.url,
      price: comic.price,
      releaseDate: date
    }));
  } catch (error) {
    console.error('[ComicGeeks] Error fetching releases:', error);
    return [];
  }
}

/**
 * Search for comics by query
 */
export async function searchComics(query: string): Promise<ComicCover[]> {
  try {
    const results = await fetchSearchResults(query);
    return results.map((comic: any) => ({
      name: comic.name,
      publisher: comic.publisher,
      cover: comic.cover,
      url: comic.url,
      price: comic.price
    }));
  } catch (error) {
    console.error('[ComicGeeks] Error searching:', error);
    return [];
  }
}

/**
 * Get cover URL for a specific series/issue combo
 */
export async function getCoverForComic(series: string, issueNumber?: string): Promise<string | null> {
  try {
    const searchQuery = issueNumber ? `${series} #${issueNumber}` : series;
    const results = await fetchSearchResults(searchQuery);
    
    if (results && results.length > 0) {
      const exactMatch = results.find((r: any) => 
        r.name.toLowerCase().includes(series.toLowerCase())
      );
      return exactMatch?.cover || results[0]?.cover || null;
    }
    return null;
  } catch (error) {
    console.error('[ComicGeeks] Error getting cover:', error);
    return null;
  }
}

/**
 * Fetch this week's top releases with covers
 */
export async function fetchThisWeeksReleases(): Promise<ComicCover[]> {
  const today = new Date();
  const wednesday = new Date(today);
  wednesday.setDate(today.getDate() - today.getDay() + 3);
  
  const dateStr = wednesday.toISOString().split('T')[0];
  return fetchNewReleases(dateStr);
}

/**
 * Batch fetch covers for multiple series
 */
export async function batchFetchCovers(queries: string[]): Promise<Map<string, string>> {
  const coverMap = new Map<string, string>();
  
  const batchSize = 5;
  for (let i = 0; i < queries.length; i += batchSize) {
    const batch = queries.slice(i, i + batchSize);
    const promises = batch.map(async (query) => {
      const cover = await getCoverForComic(query);
      if (cover) {
        coverMap.set(query, cover);
      }
    });
    await Promise.all(promises);
    
    if (i + batchSize < queries.length) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }
  
  return coverMap;
}
