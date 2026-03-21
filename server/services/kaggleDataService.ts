import * as fs from 'fs';
import * as path from 'path';

interface ComicCharacter {
  id: string;
  name: string;
  identity: string;
  alignment: string;
  eyes: string;
  hair: string;
  sex: string;
  alive: string;
  appearances: number;
  firstAppeared: string;
  planet: string;
  universe: string;
  publisher: string;
  price: number;
  priceChange: number;
}

interface SuperheroData {
  id: string;
  name: string;
  url: string;
  intelligence: number;
  strength: number;
  speed: number;
  durability: number;
  power: number;
  combat: number;
  totalPower: number;
  fullName: string;
  alterEgos: string;
  aliases: string[];
  placeOfBirth: string;
  firstAppearance: string;
  creator: string;
  alignment: string;
  gender: string;
  race: string;
  height: string;
  weight: string;
  eyeColor: string;
  hairColor: string;
  occupation: string;
  base: string;
  teamAffiliation: string[];
  relatives: string;
  skinColor: string;
  publisher: string;
  price: number;
  priceChange: number;
}

class KaggleDataService {
  private comicCharacters: ComicCharacter[] = [];
  private superheroes: SuperheroData[] = [];
  private dataLoaded = false;

  constructor() {
    this.loadData();
  }

  private parseCSVLine(line: string): string[] {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current.trim());
    return result;
  }

  private generatePrice(name: string, appearances: number = 1): number {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = ((hash << 5) - hash) + name.charCodeAt(i);
      hash |= 0;
    }
    const basePrice = 50 + Math.abs(hash % 400);
    const appearanceBonus = Math.min(appearances * 0.5, 200);
    return Math.round((basePrice + appearanceBonus) * 100) / 100;
  }

  private generatePriceChange(): number {
    return Math.round((Math.random() * 20 - 10) * 100) / 100;
  }

  private loadData(): void {
    try {
      const basePath = path.join(process.cwd(), '..');
      const comicCharactersPath = path.join(basePath, 'data/kaggle/comic_characters.csv');
      const superheroDatasetPath = path.join(basePath, 'data/kaggle/SuperheroDataset.csv');
      
      console.log(`📁 Kaggle: Looking for data at ${comicCharactersPath}`);

      if (fs.existsSync(comicCharactersPath)) {
        const content = fs.readFileSync(comicCharactersPath, 'utf-8');
        const lines = content.split('\n').filter(line => line.trim());
        
        for (let i = 1; i < lines.length; i++) {
          const fields = this.parseCSVLine(lines[i]);
          if (fields.length >= 12) {
            const appearances = parseInt(fields[8]) || 1;
            const universe = fields[11]?.trim() || 'Unknown';
            
            this.comicCharacters.push({
              id: `kaggle-char-${fields[0]}`,
              name: fields[1]?.trim() || 'Unknown',
              identity: fields[2]?.trim() || 'Unknown',
              alignment: fields[3]?.trim() || 'Unknown',
              eyes: fields[4]?.trim() || 'Unknown',
              hair: fields[5]?.trim() || 'Unknown',
              sex: fields[6]?.trim() || 'Unknown',
              alive: fields[7]?.trim() || 'Unknown',
              appearances,
              firstAppeared: fields[9]?.trim() || 'Unknown',
              planet: fields[10]?.trim() || 'Unknown',
              universe,
              publisher: universe === 'Marvel' ? 'Marvel Comics' : universe === 'DC' ? 'DC Comics' : universe,
              price: this.generatePrice(fields[1] || '', appearances),
              priceChange: this.generatePriceChange()
            });
          }
        }
        console.log(`✅ Kaggle: Loaded ${this.comicCharacters.length} comic characters`);
      }

      if (fs.existsSync(superheroDatasetPath)) {
        const content = fs.readFileSync(superheroDatasetPath, 'utf-8');
        const lines = content.split('\n').filter(line => line.trim());
        
        for (let i = 1; i < lines.length; i++) {
          const fields = this.parseCSVLine(lines[i]);
          if (fields.length >= 28) {
            const totalPower = parseFloat(fields[28]) || 0;
            const creator = fields[15]?.trim() || 'Unknown';
            let publisher = 'Unknown';
            if (creator.toLowerCase().includes('marvel')) publisher = 'Marvel Comics';
            else if (creator.toLowerCase().includes('dc')) publisher = 'DC Comics';
            else if (creator.toLowerCase().includes('image')) publisher = 'Image Comics';
            else if (creator.toLowerCase().includes('dark horse')) publisher = 'Dark Horse Comics';
            else if (creator.toLowerCase().includes('shueisha')) publisher = 'Shueisha';
            else if (creator.toLowerCase().includes('wildstorm')) publisher = 'Wildstorm';
            else if (creator.toLowerCase().includes('abc')) publisher = 'ABC Studios';
            else if (creator.toLowerCase().includes('sony')) publisher = 'Sony Pictures';
            else publisher = creator;

            this.superheroes.push({
              id: `kaggle-hero-${fields[1]}`,
              name: fields[2]?.trim() || 'Unknown',
              url: fields[3]?.trim() || '',
              intelligence: parseFloat(fields[4]) || 0,
              strength: parseFloat(fields[5]) || 0,
              speed: parseFloat(fields[6]) || 0,
              durability: parseFloat(fields[7]) || 0,
              power: parseFloat(fields[8]) || 0,
              combat: parseFloat(fields[9]) || 0,
              totalPower,
              fullName: fields[10]?.trim() || '',
              alterEgos: fields[11]?.trim() || '',
              aliases: (fields[12]?.trim() || '').split(',').map(a => a.trim()).filter(a => a && a !== '-'),
              placeOfBirth: fields[13]?.trim() || '',
              firstAppearance: fields[14]?.trim() || '',
              creator,
              alignment: fields[16]?.trim() || 'neutral',
              gender: fields[17]?.trim() || 'Unknown',
              race: fields[18]?.trim() || 'Unknown',
              height: fields[19]?.trim() || '',
              weight: fields[20]?.trim() || '',
              eyeColor: fields[21]?.trim() || '',
              hairColor: fields[22]?.trim() || '',
              occupation: fields[23]?.trim() || '',
              base: fields[24]?.trim() || '',
              teamAffiliation: (fields[25]?.trim() || '').split(',').map(t => t.trim()).filter(t => t && t !== '-'),
              relatives: fields[26]?.trim() || '',
              skinColor: fields[27]?.trim() || '',
              publisher,
              price: this.generatePrice(fields[2] || '', Math.round(totalPower / 10)),
              priceChange: this.generatePriceChange()
            });
          }
        }
        console.log(`✅ Kaggle: Loaded ${this.superheroes.length} superheroes with power stats`);
      }

      this.dataLoaded = true;
    } catch (error) {
      console.error('Error loading Kaggle data:', error);
    }
  }

  searchCharacters(query: string, limit: number = 20): ComicCharacter[] {
    const lowerQuery = query.toLowerCase();
    return this.comicCharacters
      .filter(char => 
        char.name.toLowerCase().includes(lowerQuery) ||
        char.identity.toLowerCase().includes(lowerQuery)
      )
      .slice(0, limit);
  }

  searchSuperheroes(query: string, limit: number = 20): SuperheroData[] {
    const lowerQuery = query.toLowerCase();
    return this.superheroes
      .filter(hero => 
        hero.name.toLowerCase().includes(lowerQuery) ||
        hero.fullName.toLowerCase().includes(lowerQuery) ||
        hero.aliases.some(a => a.toLowerCase().includes(lowerQuery))
      )
      .slice(0, limit);
  }

  getCharactersByPublisher(publisher: 'Marvel' | 'DC' | 'Other', limit: number = 50): ComicCharacter[] {
    return this.comicCharacters
      .filter(char => {
        if (publisher === 'Marvel') return char.universe === 'Marvel';
        if (publisher === 'DC') return char.universe === 'DC';
        return char.universe !== 'Marvel' && char.universe !== 'DC';
      })
      .sort((a, b) => b.appearances - a.appearances)
      .slice(0, limit);
  }

  getSuperheroesByPublisher(publisher: string, limit: number = 20): SuperheroData[] {
    const lowerPublisher = publisher.toLowerCase();
    return this.superheroes
      .filter(hero => hero.publisher.toLowerCase().includes(lowerPublisher))
      .sort((a, b) => b.totalPower - a.totalPower)
      .slice(0, limit);
  }

  getTopCharactersByAppearances(limit: number = 50): ComicCharacter[] {
    return [...this.comicCharacters]
      .sort((a, b) => b.appearances - a.appearances)
      .slice(0, limit);
  }

  getTopSuperheroesByPower(limit: number = 50): SuperheroData[] {
    return [...this.superheroes]
      .sort((a, b) => b.totalPower - a.totalPower)
      .slice(0, limit);
  }

  getMarvelCharacters(limit: number = 50): ComicCharacter[] {
    return this.getCharactersByPublisher('Marvel', limit);
  }

  getDCCharacters(limit: number = 50): ComicCharacter[] {
    return this.getCharactersByPublisher('DC', limit);
  }

  getCharacterStats(): { 
    totalCharacters: number; 
    marvelCount: number; 
    dcCount: number; 
    otherCount: number;
    superheroCount: number;
  } {
    const marvelCount = this.comicCharacters.filter(c => c.universe === 'Marvel').length;
    const dcCount = this.comicCharacters.filter(c => c.universe === 'DC').length;
    
    return {
      totalCharacters: this.comicCharacters.length,
      marvelCount,
      dcCount,
      otherCount: this.comicCharacters.length - marvelCount - dcCount,
      superheroCount: this.superheroes.length
    };
  }

  getRandomCharacters(count: number = 10): ComicCharacter[] {
    const shuffled = [...this.comicCharacters].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, count);
  }

  getRandomSuperheroes(count: number = 10): SuperheroData[] {
    const shuffled = [...this.superheroes].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, count);
  }

  getCharacterById(id: string): ComicCharacter | undefined {
    return this.comicCharacters.find(c => c.id === id);
  }

  getSuperheroById(id: string): SuperheroData | undefined {
    return this.superheroes.find(h => h.id === id);
  }

  getSuperheroByName(name: string): SuperheroData | undefined {
    const lowerName = name.toLowerCase();
    return this.superheroes.find(h => 
      h.name.toLowerCase() === lowerName || 
      h.fullName.toLowerCase() === lowerName
    );
  }

  isDataLoaded(): boolean {
    return this.dataLoaded;
  }
}

export const kaggleDataService = new KaggleDataService();
export type { ComicCharacter, SuperheroData };
