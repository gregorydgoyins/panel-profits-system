/**
 * Superhero API Service
 * Provides DC Comics, indie publishers, and other superhero character data
 * API Documentation: https://superheroapi.com/
 */

interface PowerStats {
  intelligence: string;
  strength: string;
  speed: string;
  durability: string;
  power: string;
  combat: string;
}

interface Biography {
  fullName: string;
  alterEgos: string;
  aliases: string[];
  placeOfBirth: string;
  firstAppearance: string;
  publisher: string;
  alignment: string;
}

interface Appearance {
  gender: string;
  race: string;
  height: string[];
  weight: string[];
  eyeColor: string;
  hairColor: string;
}

interface Work {
  occupation: string;
  base: string;
}

interface Connections {
  groupAffiliation: string;
  relatives: string;
}

interface CharacterImage {
  url: string;
}

export interface SuperheroCharacter {
  id: string;
  name: string;
  powerstats: PowerStats;
  biography: Biography;
  appearance: Appearance;
  work: Work;
  connections: Connections;
  image: CharacterImage;
}

interface SearchResult {
  response: string;
  'results-for': string;
  results: SuperheroCharacter[];
}

class SuperheroApiService {
  private baseUrl: string;
  private apiKey: string | null;

  constructor() {
    this.apiKey = process.env.SUPERHERO_API_KEY || null;
    this.baseUrl = `https://superheroapi.com/api/${this.apiKey}`;
  }

  private isConfigured(): boolean {
    return !!this.apiKey;
  }

  async searchByName(name: string): Promise<SuperheroCharacter[]> {
    if (!this.isConfigured()) {
      console.warn('⚠️ Superhero API key not configured');
      return [];
    }

    try {
      const response = await fetch(`${this.baseUrl}/search/${encodeURIComponent(name)}`);
      const data: SearchResult = await response.json();
      
      if (data.response === 'success' && data.results) {
        console.log(`✅ Superhero API: Found ${data.results.length} results for "${name}"`);
        return data.results;
      }
      
      return [];
    } catch (error) {
      console.error('❌ Superhero API search error:', error);
      return [];
    }
  }

  async getCharacterById(id: string): Promise<SuperheroCharacter | null> {
    if (!this.isConfigured()) {
      console.warn('⚠️ Superhero API key not configured');
      return null;
    }

    try {
      const response = await fetch(`${this.baseUrl}/${id}`);
      const data = await response.json();
      
      if (data.response === 'success') {
        console.log(`✅ Superhero API: Fetched character ${data.name}`);
        return data as SuperheroCharacter;
      }
      
      return null;
    } catch (error) {
      console.error('❌ Superhero API character fetch error:', error);
      return null;
    }
  }

  async getPowerstats(id: string): Promise<PowerStats | null> {
    if (!this.isConfigured()) return null;

    try {
      const response = await fetch(`${this.baseUrl}/${id}/powerstats`);
      const data = await response.json();
      
      if (data.response === 'success') {
        return {
          intelligence: data.intelligence,
          strength: data.strength,
          speed: data.speed,
          durability: data.durability,
          power: data.power,
          combat: data.combat
        };
      }
      
      return null;
    } catch (error) {
      console.error('❌ Superhero API powerstats error:', error);
      return null;
    }
  }

  async getBiography(id: string): Promise<Biography | null> {
    if (!this.isConfigured()) return null;

    try {
      const response = await fetch(`${this.baseUrl}/${id}/biography`);
      const data = await response.json();
      
      if (data.response === 'success') {
        return {
          fullName: data['full-name'],
          alterEgos: data['alter-egos'],
          aliases: data.aliases || [],
          placeOfBirth: data['place-of-birth'],
          firstAppearance: data['first-appearance'],
          publisher: data.publisher,
          alignment: data.alignment
        };
      }
      
      return null;
    } catch (error) {
      console.error('❌ Superhero API biography error:', error);
      return null;
    }
  }

  async getImage(id: string): Promise<string | null> {
    if (!this.isConfigured()) return null;

    try {
      const response = await fetch(`${this.baseUrl}/${id}/image`);
      const data = await response.json();
      
      if (data.response === 'success' && data.url) {
        return data.url;
      }
      
      return null;
    } catch (error) {
      console.error('❌ Superhero API image error:', error);
      return null;
    }
  }

  mapToUnifiedCharacter(char: SuperheroCharacter): any {
    const publisher = char.biography?.publisher || 'Unknown';
    const isDC = publisher.toLowerCase().includes('dc');
    const isMarvel = publisher.toLowerCase().includes('marvel');
    
    return {
      id: `superhero-${char.id}`,
      name: char.name,
      fullName: char.biography?.fullName || char.name,
      aliases: char.biography?.aliases || [],
      publisher: publisher,
      publisherType: isDC ? 'DC' : isMarvel ? 'Marvel' : 'Indie',
      alignment: char.biography?.alignment || 'neutral',
      firstAppearance: char.biography?.firstAppearance || 'Unknown',
      imageUrl: char.image?.url || null,
      powerstats: {
        intelligence: parseInt(char.powerstats?.intelligence) || 0,
        strength: parseInt(char.powerstats?.strength) || 0,
        speed: parseInt(char.powerstats?.speed) || 0,
        durability: parseInt(char.powerstats?.durability) || 0,
        power: parseInt(char.powerstats?.power) || 0,
        combat: parseInt(char.powerstats?.combat) || 0
      },
      appearance: {
        gender: char.appearance?.gender || 'Unknown',
        race: char.appearance?.race || 'Unknown',
        height: char.appearance?.height?.[1] || 'Unknown',
        weight: char.appearance?.weight?.[1] || 'Unknown',
        eyeColor: char.appearance?.eyeColor || 'Unknown',
        hairColor: char.appearance?.hairColor || 'Unknown'
      },
      work: {
        occupation: char.work?.occupation || 'Unknown',
        base: char.work?.base || 'Unknown'
      },
      connections: {
        groupAffiliation: char.connections?.groupAffiliation || 'None',
        relatives: char.connections?.relatives || 'Unknown'
      },
      source: 'superhero-api',
      price: this.calculateCharacterPrice(char),
      priceChange: (Math.random() - 0.45) * 12
    };
  }

  private calculateCharacterPrice(char: SuperheroCharacter): number {
    const stats = char.powerstats;
    const avgPower = (
      (parseInt(stats?.intelligence) || 50) +
      (parseInt(stats?.strength) || 50) +
      (parseInt(stats?.speed) || 50) +
      (parseInt(stats?.durability) || 50) +
      (parseInt(stats?.power) || 50) +
      (parseInt(stats?.combat) || 50)
    ) / 6;
    
    const publisher = char.biography?.publisher || '';
    const publisherMultiplier = publisher.toLowerCase().includes('dc') ? 1.3 : 
                                publisher.toLowerCase().includes('marvel') ? 1.2 : 1.0;
    
    const basePrice = 50 + (avgPower * 4);
    return parseFloat((basePrice * publisherMultiplier).toFixed(2));
  }

  async searchAndMapCharacters(query: string, limit: number = 10): Promise<any[]> {
    const results = await this.searchByName(query);
    return results.slice(0, limit).map(char => this.mapToUnifiedCharacter(char));
  }

  async getPopularDCCharacters(): Promise<any[]> {
    const dcHeroes = ['Batman', 'Superman', 'Wonder Woman', 'Flash', 'Aquaman', 
                       'Green Lantern', 'Cyborg', 'Shazam', 'Martian Manhunter', 'Hawkgirl'];
    
    const characters: any[] = [];
    
    for (const hero of dcHeroes.slice(0, 6)) {
      const results = await this.searchByName(hero);
      const dcChar = results.find(c => 
        c.biography?.publisher?.toLowerCase().includes('dc')
      );
      if (dcChar) {
        characters.push(this.mapToUnifiedCharacter(dcChar));
      }
    }
    
    return characters;
  }

  async getPopularIndieCharacters(): Promise<any[]> {
    const indieHeroes = ['Spawn', 'Invincible', 'Hellboy', 'The Tick', 'Savage Dragon'];
    
    const characters: any[] = [];
    
    for (const hero of indieHeroes) {
      const results = await this.searchByName(hero);
      const indieChar = results.find(c => {
        const pub = c.biography?.publisher?.toLowerCase() || '';
        return !pub.includes('dc') && !pub.includes('marvel');
      });
      if (indieChar) {
        characters.push(this.mapToUnifiedCharacter(indieChar));
      }
    }
    
    return characters;
  }
}

export const superheroApiService = new SuperheroApiService();
