import { CoverCandidate } from '../types.js';
import { SourceConfig, SourceAdapter } from './types.js';

const offsetTracker = new Map<string, number>();

export const jikanAdapter: SourceAdapter = {
  async discover(config: SourceConfig, batchSize: number): Promise<CoverCandidate[]> {
    const candidates: CoverCandidate[] = [];
    const { searchTerms, genres, orderBy } = config.config;

    const idx = offsetTracker.get(config.id) || 0;
    const page = idx + 1;

    try {
      let url: string;

      if (searchTerms && searchTerms.length > 0) {
        const term = searchTerms[idx % searchTerms.length];
        const p = Math.floor(idx / searchTerms.length) + 1;
        url = `https://api.jikan.moe/v4/manga?q=${encodeURIComponent(term)}&page=${p}&limit=${batchSize}&order_by=${orderBy || 'popularity'}&sort=asc`;
      } else if (genres) {
        url = `https://api.jikan.moe/v4/manga?genres=${genres}&page=${page}&limit=${batchSize}&order_by=${orderBy || 'popularity'}&sort=asc`;
      } else {
        url = `https://api.jikan.moe/v4/manga?page=${page}&limit=${batchSize}&order_by=${orderBy || 'popularity'}&sort=asc`;
      }

      const response = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(15000),
      });

      if (response.status === 429) {
        await sleep(3000);
        offsetTracker.set(config.id, idx);
        return [];
      }
      if (!response.ok) {
        offsetTracker.set(config.id, idx + 1);
        return [];
      }

      const data = await response.json();
      const mangaList = data?.data || [];

      for (const manga of mangaList) {
        const imgUrl = manga.images?.jpg?.large_image_url || manga.images?.jpg?.image_url || manga.images?.webp?.large_image_url;
        if (!imgUrl) continue;

        const title = manga.title_english || manga.title || '';
        if (!title) continue;

        const year = manga.published?.prop?.from?.year || 2000;
        const volumes = manga.volumes || 1;

        for (let vol = 1; vol <= Math.min(volumes, 3); vol++) {
          candidates.push({
            title,
            issueNumber: String(vol),
            publisher: detectMangaPublisher(manga),
            year,
            imageUrl: imgUrl,
            sourceId: config.id,
            sourceUrl: manga.url || `https://myanimelist.net/manga/${manga.mal_id}`,
          });
        }

        if (candidates.length >= batchSize) break;
      }

      await sleep(1100);
    } catch (err: any) {
      if (err.name !== 'AbortError') console.error(`[JIKAN:${config.id}] ${err.message}`);
    }

    offsetTracker.set(config.id, idx + 1);
    return candidates;
  },
};

function detectMangaPublisher(manga: any): string {
  const serializations = manga.serializations || [];
  for (const s of serializations) {
    const name = (s.name || '').toLowerCase();
    if (name.includes('jump') || name.includes('shueisha')) return 'Shueisha';
    if (name.includes('magazine') || name.includes('kodansha')) return 'Kodansha';
    if (name.includes('sunday') || name.includes('shogakukan')) return 'Shogakukan';
    if (name.includes('champion') || name.includes('akita')) return 'Akita Shoten';
    if (name.includes('square') || name.includes('enix')) return 'Square Enix';
    if (name.includes('kadokawa') || name.includes('ace')) return 'Kadokawa';
  }

  const demographics = manga.demographics || [];
  for (const d of demographics) {
    if (d.name === 'Shounen') return 'Shueisha';
    if (d.name === 'Seinen') return 'Kodansha';
    if (d.name === 'Shoujo') return 'Shogakukan';
  }

  return 'Manga Publisher';
}

function sleep(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}
