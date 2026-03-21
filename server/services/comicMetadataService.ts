// Supabase only — no local DB
const SUPABASE_URL = process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL;
const sql = SUPABASE_URL ? dbPool : null;

function toSharePrice(collectorValue: number): number {
  return collectorValue / 100;
}

class ComicMetadataService {
  
  async getCharactersByName(names: string[]): Promise<any[]> {
    if (!sql || !names.length) return [];
    
    try {
      const characters = await sql`
        SELECT id, name, aliases, real_name, character_type, character_role,
               franchise_tier, description, powers, abilities, weaknesses,
               teams, image_url, thumbnail_url, first_appearance_date,
               appearance_count, symbol, current_price
        FROM marvel_characters
        WHERE name ILIKE ANY(${names.map(n => `%${n}%`)})
        LIMIT 10
      `;
      return characters;
    } catch (error) {
      console.error('Error fetching characters:', error);
      return [];
    }
  }

  async getTopCharacters(limit: number = 10): Promise<any[]> {
    if (!sql) return [];
    
    try {
      const characters = await sql`
        SELECT id, name, aliases, character_type, character_role,
               franchise_tier, description, image_url, thumbnail_url,
               first_appearance_date, appearance_count, symbol, current_price
        FROM marvel_characters
        WHERE image_url IS NOT NULL OR thumbnail_url IS NOT NULL
        ORDER BY appearance_count DESC NULLS LAST
        LIMIT ${limit}
      `;
      console.log(`✅ Fetched ${characters.length} top characters`);
      return characters;
    } catch (error) {
      console.error('Error fetching top characters:', error);
      return [];
    }
  }

  async getCreatorsByName(names: string[]): Promise<any[]> {
    if (!sql || !names.length) return [];
    
    try {
      const creators = await sql`
        SELECT id, name, primary_role, all_roles, biography, notable_works,
               awards, years_active, franchise_tier, image_url, total_works,
               symbol, current_price
        FROM marvel_creators
        WHERE name ILIKE ANY(${names.map(n => `%${n}%`)})
        LIMIT 10
      `;
      return creators;
    } catch (error) {
      console.error('Error fetching creators:', error);
      return [];
    }
  }

  async getTopCreators(limit: number = 10): Promise<any[]> {
    if (!sql) return [];
    
    try {
      const creators = await sql`
        SELECT id, name, primary_role, all_roles, biography, notable_works,
               franchise_tier, image_url, total_works, symbol, current_price, story_stub
        FROM marvel_creators
        WHERE image_url IS NOT NULL
        ORDER BY total_works DESC NULLS LAST
        LIMIT ${limit}
      `;
      console.log(`✅ Fetched ${creators.length} top creators`);
      return creators;
    } catch (error) {
      console.error('Error fetching top creators:', error);
      return [];
    }
  }

  async getMarvelEvents(limit: number = 10): Promise<any[]> {
    if (!sql) return [];
    
    try {
      const events = await sql`
        SELECT id, name, description, start_date, end_date, image_url,
               symbol, current_price, story_stub
        FROM marvel_events
        WHERE image_url IS NOT NULL
        LIMIT ${limit}
      `;
      console.log(`✅ Fetched ${events.length} Marvel events`);
      return events;
    } catch (error) {
      console.error('Error fetching events:', error);
      return [];
    }
  }

  async getEnrichedComicData(comicId: string): Promise<any> {
    if (!sql) return null;
    
    try {
      const comicRows = await sql`
        SELECT id, comic_name, series_id, issue_number, volume, issue_title,
               cover_image_url, issue_description, current_price, base_market_value,
               publish_date, format, page_count, is_key_issue, key_issue_type,
               key_issue_description, franchise_tier, story_arcs, key_events,
               story_stub, character_list, creator_credits
        FROM marvel_comics
        WHERE id = ${comicId}
        LIMIT 1
      `;
      
      if (comicRows.length === 0) return null;
      
      const comic = comicRows[0];
      
      let characters: any[] = [];
      if (comic.character_list) {
        try {
          const charNames = typeof comic.character_list === 'string' 
            ? JSON.parse(comic.character_list) 
            : comic.character_list;
          if (Array.isArray(charNames) && charNames.length > 0) {
            characters = await this.getCharactersByName(charNames.slice(0, 5));
          }
        } catch (e) {
          console.log('Could not parse character list');
        }
      }
      
      let creators: any[] = [];
      if (comic.creator_credits) {
        try {
          const creatorData = typeof comic.creator_credits === 'string'
            ? JSON.parse(comic.creator_credits)
            : comic.creator_credits;
          if (creatorData && typeof creatorData === 'object') {
            const creatorNames = Object.values(creatorData).flat().slice(0, 5) as string[];
            creators = await this.getCreatorsByName(creatorNames);
          }
        } catch (e) {
          console.log('Could not parse creator credits');
        }
      }
      
      return {
        comic: {
          id: comic.id,
          title: comic.comic_name,
          series: comic.series_id,
          issueNumber: comic.issue_number,
          volume: comic.volume,
          issueTitle: comic.issue_title,
          coverUrl: comic.cover_image_url,
          description: comic.issue_description,
          estimatedValue: toSharePrice(Number(comic.current_price) || 0),
          baseValue: toSharePrice(Number(comic.base_market_value) || 0),
          onsaleDate: comic.publish_date,
          format: comic.format,
          pageCount: comic.page_count,
          isKeyIssue: comic.is_key_issue,
          keyCategory: comic.key_issue_type,
          keyDescription: comic.key_issue_description,
          franchiseTier: comic.franchise_tier,
          storyArcs: comic.story_arcs,
          keyEvents: comic.key_events,
          storyStub: comic.story_stub,
          hasRealCover: !!comic.cover_image_url && comic.cover_image_url.includes('i.annihil')
        },
        characters: characters.map(c => ({
          id: c.id,
          name: c.name,
          role: c.character_role,
          type: c.character_type,
          tier: c.franchise_tier,
          imageUrl: c.image_url || c.thumbnail_url,
          appearances: c.appearance_count,
          symbol: c.symbol,
          price: toSharePrice(Number(c.current_price) || 0)
        })),
        creators: creators.map(c => ({
          id: c.id,
          name: c.name,
          role: c.primary_role,
          imageUrl: c.image_url,
          works: c.total_works,
          symbol: c.symbol,
          price: toSharePrice(Number(c.current_price) || 0)
        }))
      };
    } catch (error) {
      console.error('Error fetching enriched comic data:', error);
      return null;
    }
  }

  async getRelatedCharactersForComic(comicTitle: string): Promise<any[]> {
    if (!sql) return [];
    
    try {
      const keywords = comicTitle.toLowerCase()
        .replace(/\([^)]*\)/g, '')
        .replace(/#\d+/g, '')
        .split(/[\s,-]+/)
        .filter(w => w.length > 3 && !['the', 'and', 'with'].includes(w))
        .slice(0, 3);
      
      if (keywords.length === 0) return [];
      
      const searchPattern = `%${keywords[0]}%`;
      
      const characters = await sql`
        SELECT id, name, character_type, character_role, franchise_tier,
               image_url, thumbnail_url, appearance_count, symbol, current_price
        FROM marvel_characters
        WHERE name ILIKE ${searchPattern}
           OR (image_url IS NOT NULL AND name ILIKE ${searchPattern})
        ORDER BY appearance_count DESC NULLS LAST
        LIMIT 5
      `;
      
      return characters.map((c: any) => ({
        ...c,
        current_price: toSharePrice(Number(c.current_price) || 0),
        price: toSharePrice(Number(c.current_price) || 0)
      }));
    } catch (error) {
      console.error('Error fetching related characters:', error);
      return [];
    }
  }

  async getSeriesIssues(seriesName: string, limit: number = 100): Promise<any[]> {
    if (!sql) return [];
    
    try {
      const searchPattern = `%${seriesName}%`;
      
      const comics = await sql`
        SELECT id, comic_name, series_id, issue_number, volume, issue_title,
               cover_image_url, issue_description, current_price, base_market_value,
               publish_date, format, page_count, is_key_issue, key_issue_type,
               key_issue_description, franchise_tier, story_arcs, key_events,
               character_list, creator_credits
        FROM marvel_comics
        WHERE series_id ILIKE ${searchPattern}
           OR comic_name ILIKE ${searchPattern}
        ORDER BY issue_number ASC
        LIMIT ${limit}
      `;
      
      console.log(`✅ Fetched ${comics.length} issues for series: ${seriesName}`);
      
      return comics.map((comic: any) => {
        let characters: any[] = [];
        let creators: any[] = [];
        
        if (comic.character_list) {
          try {
            const charData = typeof comic.character_list === 'string' 
              ? JSON.parse(comic.character_list) 
              : comic.character_list;
            if (Array.isArray(charData)) {
              characters = charData.map((c: any) => typeof c === 'string' ? { name: c } : c);
            }
          } catch (e) {}
        }
        
        if (comic.creator_credits) {
          try {
            const creatorData = typeof comic.creator_credits === 'string'
              ? JSON.parse(comic.creator_credits)
              : comic.creator_credits;
            if (creatorData && typeof creatorData === 'object') {
              for (const [role, names] of Object.entries(creatorData)) {
                if (Array.isArray(names)) {
                  for (const name of names) {
                    creators.push({ name, role });
                  }
                }
              }
            }
          } catch (e) {}
        }
        
        return {
          id: comic.id,
          title: comic.comic_name,
          series: comic.series_id,
          issueNumber: comic.issue_number,
          volume: comic.volume,
          issueTitle: comic.issue_title,
          coverUrl: comic.cover_image_url,
          description: comic.issue_description,
          estimatedValue: toSharePrice(Number(comic.current_price) || 0),
          baseValue: toSharePrice(Number(comic.base_market_value) || 0),
          onsaleDate: comic.publish_date,
          format: comic.format,
          pageCount: comic.page_count,
          isKeyIssue: comic.is_key_issue,
          keyCategory: comic.key_issue_type,
          keyDescription: comic.key_issue_description,
          franchiseTier: comic.franchise_tier,
          storyArcs: comic.story_arcs,
          keyEvents: comic.key_events,
          characters,
          creators
        };
      });
    } catch (error) {
      console.error('Error fetching series issues:', error);
      return [];
    }
  }
}

export const comicMetadataService = new ComicMetadataService();
