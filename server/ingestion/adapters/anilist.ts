import { CoverCandidate } from '../types.js';
import { SourceConfig, SourceAdapter } from './types.js';

const offsetTracker = new Map<string, number>();

export const anilistAdapter: SourceAdapter = {
  async discover(config: SourceConfig, batchSize: number): Promise<CoverCandidate[]> {
    const candidates: CoverCandidate[] = [];
    const { genres, searchTerms, tags } = config.config;

    const idx = offsetTracker.get(config.id) || 0;
    const page = idx + 1;

    try {
      let query: string;
      let variables: Record<string, any>;

      if (searchTerms && searchTerms.length > 0) {
        const term = searchTerms[idx % searchTerms.length];
        query = `
          query ($search: String, $page: Int, $perPage: Int) {
            Page(page: $page, perPage: $perPage) {
              media(search: $search, type: MANGA, sort: POPULARITY_DESC) {
                id
                title { romaji english native }
                coverImage { extraLarge large }
                startDate { year }
                chapters
                volumes
                description
                genres
                status
              }
            }
          }
        `;
        variables = { search: term, page: Math.floor(idx / searchTerms.length) + 1, perPage: batchSize };
      } else if (genres && genres.length > 0) {
        const genre = genres[idx % genres.length];
        query = `
          query ($genre: String, $page: Int, $perPage: Int) {
            Page(page: $page, perPage: $perPage) {
              media(genre: $genre, type: MANGA, sort: POPULARITY_DESC) {
                id
                title { romaji english native }
                coverImage { extraLarge large }
                startDate { year }
                chapters
                volumes
                genres
                status
              }
            }
          }
        `;
        variables = { genre, page: Math.floor(idx / genres.length) + 1, perPage: batchSize };
      } else {
        query = `
          query ($page: Int, $perPage: Int) {
            Page(page: $page, perPage: $perPage) {
              media(type: MANGA, sort: POPULARITY_DESC) {
                id
                title { romaji english native }
                coverImage { extraLarge large }
                startDate { year }
                chapters
                volumes
                genres
                status
              }
            }
          }
        `;
        variables = { page, perPage: batchSize };
      }

      const response = await fetch('https://graphql.anilist.co', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ query, variables }),
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) {
        offsetTracker.set(config.id, idx + 1);
        return [];
      }

      const data = await response.json();
      const mediaList = data?.data?.Page?.media || [];

      for (const manga of mediaList) {
        const coverUrl = manga.coverImage?.extraLarge || manga.coverImage?.large;
        if (!coverUrl) continue;

        const title = manga.title?.english || manga.title?.romaji || manga.title?.native || '';
        if (!title) continue;

        const year = manga.startDate?.year || 2000;
        const volumes = manga.volumes || manga.chapters || 1;

        for (let vol = 1; vol <= Math.min(volumes, 5); vol++) {
          candidates.push({
            title,
            issueNumber: String(vol),
            publisher: detectMangaPublisher(title, manga.genres || []),
            year,
            imageUrl: coverUrl,
            sourceId: config.id,
            sourceUrl: `https://anilist.co/manga/${manga.id}`,
          });
        }

        if (candidates.length >= batchSize) break;
      }

      await sleep(700);
    } catch (err: any) {
      if (err.name !== 'AbortError') console.error(`[ANILIST:${config.id}] ${err.message}`);
    }

    offsetTracker.set(config.id, idx + 1);
    return candidates;
  },
};

function detectMangaPublisher(title: string, genres: string[]): string {
  const t = title.toLowerCase();
  if (/one piece|naruto|bleach|dragon ball|my hero|demon slayer|jujutsu|hunter.?x|one.?punch/.test(t)) return 'Shueisha';
  if (/attack on titan|fairy tail|seven deadly|blue lock/.test(t)) return 'Kodansha';
  if (/detective conan|inuyasha|komi|spy.?family/.test(t)) return 'Shogakukan';
  if (genres.includes('Mecha') || genres.includes('Sci-Fi')) return 'Kadokawa';
  return 'Manga Publisher';
}

function sleep(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}
