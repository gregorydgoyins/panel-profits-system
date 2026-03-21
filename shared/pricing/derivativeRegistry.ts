import pricingConfig from './pricing_config.json';

export type CharacterSubclass = 'hero' | 'villain' | 'sidekick' | 'henchman' | 'civilian';
export type TeamSubclass = 'superteam' | 'villain_team' | 'organization';
export type LocationSubclass = 'city' | 'realm' | 'base';
export type GadgetSubclass = 'tech' | 'armor' | 'tool' | 'weapon';
export type CreatorSubclass = 'writer' | 'artist' | 'co_lead' | 'cover_only' | 'editor';

export type DerivativeClass = 'A' | 'B';
export type DerivativeType = 'character' | 'team' | 'location' | 'gadget' | 'creator';

export interface CharacterRegistryEntry {
  id: string;
  name: string;
  subclass: CharacterSubclass;
  publisher: string;
  franchiseClass: 'franchise_icon' | 'core' | 'secondary' | 'niche' | 'obscure';
  firstAppearance?: {
    comicId: string;
    year: number;
  };
  aliases?: string[];
  teams?: string[];
  weeksActive: number;
}

export interface TeamRegistryEntry {
  id: string;
  name: string;
  subclass: TeamSubclass;
  publisher: string;
  memberIds: string[];
  firstAppearance?: {
    comicId: string;
    year: number;
  };
  weeksActive: number;
}

export interface LocationRegistryEntry {
  id: string;
  name: string;
  subclass: LocationSubclass;
  publisher: string;
  associatedCharacters?: string[];
  firstAppearance?: {
    comicId: string;
    year: number;
  };
  locationClass: 'iconic' | 'recurring' | 'one_off';
  weeksActive: number;
}

export interface GadgetRegistryEntry {
  id: string;
  name: string;
  subclass: GadgetSubclass;
  publisher: string;
  associatedCharacters?: string[];
  firstAppearance?: {
    comicId: string;
    year: number;
  };
  gadgetClass: 'iconic' | 'recurring' | 'one_off';
  weeksActive: number;
}

export interface CreatorRegistryEntry {
  id: string;
  name: string;
  subclass: CreatorSubclass;
  careerTier: 'legendary' | 'veteran' | 'established' | 'rising' | 'newcomer';
  activeYears: { start: number; end?: number };
  notableWorks: string[];
  publishers: string[];
  damageEvents?: {
    date: string;
    severity: 'minor' | 'moderate' | 'severe';
    description: string;
  }[];
}

export interface DerivativeMetadata {
  derivativeClass: DerivativeClass;
  settlementType: 'cash_pnl';
  decayApplicable: boolean;
  careerTierRequired: number;
}

const DERIVATIVE_METADATA: Record<DerivativeType, DerivativeMetadata> = {
  character: {
    derivativeClass: 'A',
    settlementType: 'cash_pnl',
    decayApplicable: true,
    careerTierRequired: 5
  },
  team: {
    derivativeClass: 'A',
    settlementType: 'cash_pnl',
    decayApplicable: true,
    careerTierRequired: 5
  },
  location: {
    derivativeClass: 'A',
    settlementType: 'cash_pnl',
    decayApplicable: true,
    careerTierRequired: 5
  },
  gadget: {
    derivativeClass: 'A',
    settlementType: 'cash_pnl',
    decayApplicable: true,
    careerTierRequired: 5
  },
  creator: {
    derivativeClass: 'B',
    settlementType: 'cash_pnl',
    decayApplicable: false,
    careerTierRequired: 6
  }
};

export function getDerivativeMetadata(type: DerivativeType): DerivativeMetadata {
  const metadata = DERIVATIVE_METADATA[type];
  if (!metadata) {
    throw new Error(`CONSERVATION VIOLATION: Unknown derivative type: ${type}`);
  }
  return metadata;
}

export function generateDerivativeId(type: DerivativeType, name: string, subclass: string): string {
  const prefix = {
    character: 'CHR',
    team: 'TEM',
    location: 'LOC',
    gadget: 'GAD',
    creator: 'CRE'
  }[type];
  
  const cleanName = name
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 12);
  
  const subclassCode = subclass.slice(0, 3).toUpperCase();
  
  return `${prefix}-${subclassCode}-${cleanName}`;
}

export function generateDerivativeTicker(type: DerivativeType, subclass: string, shortName: string): string {
  const typeCode = {
    character: 'C',
    team: 'T',
    location: 'L',
    gadget: 'G',
    creator: 'R'
  }[type];
  
  const subclassCode = {
    hero: 'H',
    villain: 'V',
    sidekick: 'S',
    henchman: 'N',
    civilian: 'C',
    superteam: 'S',
    villain_team: 'V',
    organization: 'O',
    city: 'C',
    realm: 'R',
    base: 'B',
    tech: 'T',
    armor: 'A',
    tool: 'L',
    weapon: 'W',
    writer: 'W',
    artist: 'A',
    co_lead: 'C',
    cover_only: 'V',
    editor: 'E'
  }[subclass] || 'X';
  
  const cleanTicker = shortName
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 6);
  
  return `${typeCode}${subclassCode}:${cleanTicker}`;
}

export class DerivativeRegistry {
  private characters: Map<string, CharacterRegistryEntry> = new Map();
  private teams: Map<string, TeamRegistryEntry> = new Map();
  private locations: Map<string, LocationRegistryEntry> = new Map();
  private gadgets: Map<string, GadgetRegistryEntry> = new Map();
  private creators: Map<string, CreatorRegistryEntry> = new Map();

  registerCharacter(entry: CharacterRegistryEntry): string {
    const id = entry.id || generateDerivativeId('character', entry.name, entry.subclass);
    this.characters.set(id, { ...entry, id });
    return id;
  }

  registerTeam(entry: TeamRegistryEntry): string {
    const id = entry.id || generateDerivativeId('team', entry.name, entry.subclass);
    this.teams.set(id, { ...entry, id });
    return id;
  }

  registerLocation(entry: LocationRegistryEntry): string {
    const id = entry.id || generateDerivativeId('location', entry.name, entry.subclass);
    this.locations.set(id, { ...entry, id });
    return id;
  }

  registerGadget(entry: GadgetRegistryEntry): string {
    const id = entry.id || generateDerivativeId('gadget', entry.name, entry.subclass);
    this.gadgets.set(id, { ...entry, id });
    return id;
  }

  registerCreator(entry: CreatorRegistryEntry): string {
    const id = entry.id || generateDerivativeId('creator', entry.name, entry.subclass);
    this.creators.set(id, { ...entry, id });
    return id;
  }

  getCharacter(id: string): CharacterRegistryEntry | undefined {
    return this.characters.get(id);
  }

  getTeam(id: string): TeamRegistryEntry | undefined {
    return this.teams.get(id);
  }

  getLocation(id: string): LocationRegistryEntry | undefined {
    return this.locations.get(id);
  }

  getGadget(id: string): GadgetRegistryEntry | undefined {
    return this.gadgets.get(id);
  }

  getCreator(id: string): CreatorRegistryEntry | undefined {
    return this.creators.get(id);
  }

  getAllCharacters(): CharacterRegistryEntry[] {
    return Array.from(this.characters.values());
  }

  getAllTeams(): TeamRegistryEntry[] {
    return Array.from(this.teams.values());
  }

  getAllLocations(): LocationRegistryEntry[] {
    return Array.from(this.locations.values());
  }

  getAllGadgets(): GadgetRegistryEntry[] {
    return Array.from(this.gadgets.values());
  }

  getAllCreators(): CreatorRegistryEntry[] {
    return Array.from(this.creators.values());
  }

  getDerivativeCount(): {
    characters: number;
    teams: number;
    locations: number;
    gadgets: number;
    creators: number;
    total: number;
  } {
    const characters = this.characters.size;
    const teams = this.teams.size;
    const locations = this.locations.size;
    const gadgets = this.gadgets.size;
    const creators = this.creators.size;
    
    return {
      characters,
      teams,
      locations,
      gadgets,
      creators,
      total: characters + teams + locations + gadgets + creators
    };
  }

  searchByName(query: string, type?: DerivativeType): Array<{
    type: DerivativeType;
    id: string;
    name: string;
  }> {
    const results: Array<{ type: DerivativeType; id: string; name: string }> = [];
    const lowerQuery = query.toLowerCase();

    if (!type || type === 'character') {
      for (const [id, entry] of this.characters) {
        if (entry.name.toLowerCase().includes(lowerQuery)) {
          results.push({ type: 'character', id, name: entry.name });
        }
      }
    }

    if (!type || type === 'team') {
      for (const [id, entry] of this.teams) {
        if (entry.name.toLowerCase().includes(lowerQuery)) {
          results.push({ type: 'team', id, name: entry.name });
        }
      }
    }

    if (!type || type === 'location') {
      for (const [id, entry] of this.locations) {
        if (entry.name.toLowerCase().includes(lowerQuery)) {
          results.push({ type: 'location', id, name: entry.name });
        }
      }
    }

    if (!type || type === 'gadget') {
      for (const [id, entry] of this.gadgets) {
        if (entry.name.toLowerCase().includes(lowerQuery)) {
          results.push({ type: 'gadget', id, name: entry.name });
        }
      }
    }

    if (!type || type === 'creator') {
      for (const [id, entry] of this.creators) {
        if (entry.name.toLowerCase().includes(lowerQuery)) {
          results.push({ type: 'creator', id, name: entry.name });
        }
      }
    }

    return results;
  }

  searchByPublisher(publisher: string): Array<{
    type: DerivativeType;
    id: string;
    name: string;
  }> {
    const results: Array<{ type: DerivativeType; id: string; name: string }> = [];
    const lowerPublisher = publisher.toLowerCase();

    for (const [id, entry] of this.characters) {
      if (entry.publisher.toLowerCase().includes(lowerPublisher)) {
        results.push({ type: 'character', id, name: entry.name });
      }
    }

    for (const [id, entry] of this.teams) {
      if (entry.publisher.toLowerCase().includes(lowerPublisher)) {
        results.push({ type: 'team', id, name: entry.name });
      }
    }

    for (const [id, entry] of this.locations) {
      if (entry.publisher.toLowerCase().includes(lowerPublisher)) {
        results.push({ type: 'location', id, name: entry.name });
      }
    }

    for (const [id, entry] of this.gadgets) {
      if (entry.publisher.toLowerCase().includes(lowerPublisher)) {
        results.push({ type: 'gadget', id, name: entry.name });
      }
    }

    for (const [id, entry] of this.creators) {
      if (entry.publishers.some(p => p.toLowerCase().includes(lowerPublisher))) {
        results.push({ type: 'creator', id, name: entry.name });
      }
    }

    return results;
  }

  exportToJSON(): string {
    return JSON.stringify({
      characters: Array.from(this.characters.entries()),
      teams: Array.from(this.teams.entries()),
      locations: Array.from(this.locations.entries()),
      gadgets: Array.from(this.gadgets.entries()),
      creators: Array.from(this.creators.entries())
    }, null, 2);
  }

  importFromJSON(json: string): void {
    const data = JSON.parse(json);
    
    if (data.characters) {
      for (const [id, entry] of data.characters) {
        this.characters.set(id, entry);
      }
    }
    
    if (data.teams) {
      for (const [id, entry] of data.teams) {
        this.teams.set(id, entry);
      }
    }
    
    if (data.locations) {
      for (const [id, entry] of data.locations) {
        this.locations.set(id, entry);
      }
    }
    
    if (data.gadgets) {
      for (const [id, entry] of data.gadgets) {
        this.gadgets.set(id, entry);
      }
    }
    
    if (data.creators) {
      for (const [id, entry] of data.creators) {
        this.creators.set(id, entry);
      }
    }
  }
}

export const globalDerivativeRegistry = new DerivativeRegistry();

export function seedCoreDerivatives(registry: DerivativeRegistry = globalDerivativeRegistry): void {
  registry.registerCharacter({
    id: 'CHR-HER-SPIDERMAN',
    name: 'Spider-Man',
    subclass: 'hero',
    publisher: 'Marvel',
    franchiseClass: 'franchise_icon',
    firstAppearance: { comicId: 'AF15', year: 1962 },
    aliases: ['Peter Parker', 'Web-Slinger'],
    teams: ['TEM-SUP-AVENGERS'],
    weeksActive: 3200
  });

  registry.registerCharacter({
    id: 'CHR-HER-BATMAN',
    name: 'Batman',
    subclass: 'hero',
    publisher: 'DC',
    franchiseClass: 'franchise_icon',
    firstAppearance: { comicId: 'DET27', year: 1939 },
    aliases: ['Bruce Wayne', 'The Dark Knight'],
    teams: ['TEM-SUP-JUSTICELEAGUE'],
    weeksActive: 4400
  });

  registry.registerCharacter({
    id: 'CHR-VIL-JOKER',
    name: 'Joker',
    subclass: 'villain',
    publisher: 'DC',
    franchiseClass: 'franchise_icon',
    firstAppearance: { comicId: 'BAT1', year: 1940 },
    aliases: ['Clown Prince of Crime'],
    weeksActive: 4350
  });

  registry.registerCharacter({
    id: 'CHR-VIL-THANOS',
    name: 'Thanos',
    subclass: 'villain',
    publisher: 'Marvel',
    franchiseClass: 'core',
    firstAppearance: { comicId: 'IRM55', year: 1973 },
    aliases: ['The Mad Titan'],
    weeksActive: 2650
  });

  registry.registerTeam({
    id: 'TEM-SUP-AVENGERS',
    name: 'Avengers',
    subclass: 'superteam',
    publisher: 'Marvel',
    memberIds: ['CHR-HER-SPIDERMAN'],
    firstAppearance: { comicId: 'AVN1', year: 1963 },
    weeksActive: 3150
  });

  registry.registerTeam({
    id: 'TEM-SUP-JUSTICELEAGUE',
    name: 'Justice League',
    subclass: 'superteam',
    publisher: 'DC',
    memberIds: ['CHR-HER-BATMAN'],
    firstAppearance: { comicId: 'BRV28', year: 1960 },
    weeksActive: 3300
  });

  registry.registerTeam({
    id: 'TEM-SUP-XMEN',
    name: 'X-Men',
    subclass: 'superteam',
    publisher: 'Marvel',
    memberIds: [],
    firstAppearance: { comicId: 'XMN1', year: 1963 },
    weeksActive: 3150
  });

  registry.registerLocation({
    id: 'LOC-CIT-GOTHAM',
    name: 'Gotham City',
    subclass: 'city',
    publisher: 'DC',
    associatedCharacters: ['CHR-HER-BATMAN', 'CHR-VIL-JOKER'],
    firstAppearance: { comicId: 'BAT4', year: 1940 },
    locationClass: 'iconic',
    weeksActive: 4300
  });

  registry.registerLocation({
    id: 'LOC-CIT-METROPOLIS',
    name: 'Metropolis',
    subclass: 'city',
    publisher: 'DC',
    locationClass: 'iconic',
    weeksActive: 4400
  });

  registry.registerLocation({
    id: 'LOC-REA-ASGARD',
    name: 'Asgard',
    subclass: 'realm',
    publisher: 'Marvel',
    locationClass: 'iconic',
    weeksActive: 3100
  });

  registry.registerGadget({
    id: 'GAD-WEA-MJOLNIR',
    name: 'Mjolnir',
    subclass: 'weapon',
    publisher: 'Marvel',
    firstAppearance: { comicId: 'JIM83', year: 1962 },
    gadgetClass: 'iconic',
    weeksActive: 3200
  });

  registry.registerGadget({
    id: 'GAD-TEC-BATARANG',
    name: 'Batarang',
    subclass: 'tech',
    publisher: 'DC',
    associatedCharacters: ['CHR-HER-BATMAN'],
    gadgetClass: 'iconic',
    weeksActive: 4300
  });

  registry.registerGadget({
    id: 'GAD-ARM-IRONMANSUIT',
    name: 'Iron Man Armor',
    subclass: 'armor',
    publisher: 'Marvel',
    firstAppearance: { comicId: 'TOS39', year: 1963 },
    gadgetClass: 'iconic',
    weeksActive: 3150
  });

  registry.registerCreator({
    id: 'CRE-WRI-STANLEE',
    name: 'Stan Lee',
    subclass: 'writer',
    careerTier: 'legendary',
    activeYears: { start: 1941, end: 2018 },
    notableWorks: ['Spider-Man', 'X-Men', 'Fantastic Four', 'Avengers'],
    publishers: ['Marvel']
  });

  registry.registerCreator({
    id: 'CRE-ART-JACKKIRBY',
    name: 'Jack Kirby',
    subclass: 'artist',
    careerTier: 'legendary',
    activeYears: { start: 1937, end: 1994 },
    notableWorks: ['Fantastic Four', 'X-Men', 'New Gods', 'Captain America'],
    publishers: ['Marvel', 'DC']
  });

  registry.registerCreator({
    id: 'CRE-WRI-ALANMOORE',
    name: 'Alan Moore',
    subclass: 'writer',
    careerTier: 'legendary',
    activeYears: { start: 1979 },
    notableWorks: ['Watchmen', 'V for Vendetta', 'Swamp Thing', 'From Hell'],
    publishers: ['DC', 'Vertigo', 'Image']
  });

  registry.registerCreator({
    id: 'CRE-ART-JIMLEE',
    name: 'Jim Lee',
    subclass: 'artist',
    careerTier: 'legendary',
    activeYears: { start: 1987 },
    notableWorks: ['X-Men', 'Batman: Hush', 'WildC.A.T.s'],
    publishers: ['Marvel', 'DC', 'Image']
  });
}
