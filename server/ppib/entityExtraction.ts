/**
 * P.P.I.B. PHASE 2 — ENTITY EXTRACTION ENGINE
 * 
 * Maps stories to assets, creators, characters, and franchises
 * with CONFIDENCE-AWARE resolution.
 * 
 * LOCKED RULES:
 * - Every affected_ticker must include a confidence score
 * - Low-confidence matches may NOT trigger cascades
 * - Stories may legitimately affect ZERO assets
 * - No "spray tagging" — false positives must be rare
 * - Ambiguity is PRESERVED, not forced to resolution
 */

export type EntityType = 'publisher' | 'creator' | 'character' | 'franchise' | 'asset' | 'series';

export type MatchMethod = 
  | 'exact_title'      // Full title match (90-100)
  | 'exact_creator'    // Creator name exact match (85-95)
  | 'partial_title'    // Partial title match (60-80)
  | 'character_name'   // Character mentioned (70-90)
  | 'publisher_name'   // Publisher mentioned (80-95)
  | 'contextual'       // Inferred from context (30-60)
  | 'ambiguous'        // Multiple possible matches (<30)
  | 'none';            // No extraction possible

export interface ExtractedEntity {
  entityType: EntityType;
  entityName: string;
  entityTicker: string | null;
  mentionType: 'primary' | 'secondary' | 'mentioned';
  confidence: number; // 0-100
  matchMethod: MatchMethod;
  cascadeEligible: boolean; // Only true if confidence >= 60
  ambiguityNotes: string | null;
  matchContext: string; // The text that triggered the match
}

export interface ExtractionResult {
  storyId: string;
  entities: ExtractedEntity[];
  extractedAt: Date;
  totalMatches: number;
  cascadeEligibleCount: number;
  ambiguousCount: number;
}

// Major comic publishers with aliases
const PUBLISHERS: Record<string, { canonical: string; ticker: string; aliases: string[] }> = {
  marvel: { canonical: 'Marvel Comics', ticker: 'PUB-MARVEL', aliases: ['marvel', 'marvel comics', 'marvel entertainment'] },
  dc: { canonical: 'DC Comics', ticker: 'PUB-DC', aliases: ['dc', 'dc comics', 'detective comics', 'dc entertainment'] },
  image: { canonical: 'Image Comics', ticker: 'PUB-IMAGE', aliases: ['image', 'image comics'] },
  dark_horse: { canonical: 'Dark Horse Comics', ticker: 'PUB-DARKHORSE', aliases: ['dark horse', 'dark horse comics'] },
  idw: { canonical: 'IDW Publishing', ticker: 'PUB-IDW', aliases: ['idw', 'idw publishing'] },
  boom: { canonical: 'BOOM! Studios', ticker: 'PUB-BOOM', aliases: ['boom', 'boom studios', 'boom! studios'] },
  dynamite: { canonical: 'Dynamite Entertainment', ticker: 'PUB-DYNAMITE', aliases: ['dynamite', 'dynamite entertainment'] },
  valiant: { canonical: 'Valiant Comics', ticker: 'PUB-VALIANT', aliases: ['valiant', 'valiant comics', 'valiant entertainment'] },
  oni: { canonical: 'Oni Press', ticker: 'PUB-ONI', aliases: ['oni', 'oni press'] },
  aftershock: { canonical: 'AfterShock Comics', ticker: 'PUB-AFTERSHOCK', aliases: ['aftershock', 'aftershock comics'] },
};

// Major characters with publisher associations
const CHARACTERS: Record<string, { canonical: string; ticker: string; publisher: string; aliases: string[] }> = {
  spider_man: { canonical: 'Spider-Man', ticker: 'CHR-SPIDERMAN', publisher: 'marvel', aliases: ['spider-man', 'spiderman', 'peter parker', 'miles morales', 'spider-verse'] },
  batman: { canonical: 'Batman', ticker: 'CHR-BATMAN', publisher: 'dc', aliases: ['batman', 'bruce wayne', 'dark knight', 'the batman'] },
  superman: { canonical: 'Superman', ticker: 'CHR-SUPERMAN', publisher: 'dc', aliases: ['superman', 'clark kent', 'kal-el', 'man of steel'] },
  wolverine: { canonical: 'Wolverine', ticker: 'CHR-WOLVERINE', publisher: 'marvel', aliases: ['wolverine', 'logan', 'james howlett', 'weapon x'] },
  x_men: { canonical: 'X-Men', ticker: 'CHR-XMEN', publisher: 'marvel', aliases: ['x-men', 'xmen', 'mutants', 'xavier'] },
  avengers: { canonical: 'Avengers', ticker: 'CHR-AVENGERS', publisher: 'marvel', aliases: ['avengers', 'earth\'s mightiest'] },
  justice_league: { canonical: 'Justice League', ticker: 'CHR-JUSTICELEAGUE', publisher: 'dc', aliases: ['justice league', 'jla', 'justice league of america'] },
  wonder_woman: { canonical: 'Wonder Woman', ticker: 'CHR-WONDERWOMAN', publisher: 'dc', aliases: ['wonder woman', 'diana prince', 'amazon princess'] },
  iron_man: { canonical: 'Iron Man', ticker: 'CHR-IRONMAN', publisher: 'marvel', aliases: ['iron man', 'ironman', 'tony stark'] },
  captain_america: { canonical: 'Captain America', ticker: 'CHR-CAPTAINAMERICA', publisher: 'marvel', aliases: ['captain america', 'cap', 'steve rogers'] },
  hulk: { canonical: 'Hulk', ticker: 'CHR-HULK', publisher: 'marvel', aliases: ['hulk', 'incredible hulk', 'bruce banner'] },
  flash: { canonical: 'Flash', ticker: 'CHR-FLASH', publisher: 'dc', aliases: ['flash', 'the flash', 'barry allen', 'wally west', 'speedster'] },
  deadpool: { canonical: 'Deadpool', ticker: 'CHR-DEADPOOL', publisher: 'marvel', aliases: ['deadpool', 'wade wilson', 'merc with a mouth'] },
  joker: { canonical: 'Joker', ticker: 'CHR-JOKER', publisher: 'dc', aliases: ['joker', 'the joker', 'clown prince'] },
  spawn: { canonical: 'Spawn', ticker: 'CHR-SPAWN', publisher: 'image', aliases: ['spawn', 'al simmons'] },
  hellboy: { canonical: 'Hellboy', ticker: 'CHR-HELLBOY', publisher: 'dark_horse', aliases: ['hellboy', 'anung un rama'] },
  tmnt: { canonical: 'Teenage Mutant Ninja Turtles', ticker: 'CHR-TMNT', publisher: 'idw', aliases: ['tmnt', 'teenage mutant ninja turtles', 'ninja turtles', 'turtles'] },
  invincible: { canonical: 'Invincible', ticker: 'CHR-INVINCIBLE', publisher: 'image', aliases: ['invincible', 'mark grayson'] },
  walking_dead: { canonical: 'Walking Dead', ticker: 'FRN-WALKINGDEAD', publisher: 'image', aliases: ['walking dead', 'the walking dead', 'twd'] },
  saga: { canonical: 'Saga', ticker: 'FRN-SAGA', publisher: 'image', aliases: ['saga', 'saga comic'] },
};

// Series patterns (title + issue number detection)
const SERIES_PATTERNS = [
  /\b(amazing spider-man|spectacular spider-man|web of spider-man)\s*#?\d+/gi,
  /\b(batman|detective comics|action comics|superman)\s*#?\d+/gi,
  /\b(x-men|uncanny x-men|new x-men|astonishing x-men)\s*#?\d+/gi,
  /\b(avengers|new avengers|mighty avengers)\s*#?\d+/gi,
  /\b(spawn|walking dead|saga|invincible)\s*#?\d+/gi,
];

// Creator name patterns (first last, or known mononyms)
const KNOWN_CREATORS: Record<string, { canonical: string; ticker: string; role: string }> = {
  'stan lee': { canonical: 'Stan Lee', ticker: 'CRE-STANLEE', role: 'writer' },
  'jack kirby': { canonical: 'Jack Kirby', ticker: 'CRE-JACKKIRBY', role: 'artist' },
  'todd mcfarlane': { canonical: 'Todd McFarlane', ticker: 'CRE-MCFARLANE', role: 'artist' },
  'jim lee': { canonical: 'Jim Lee', ticker: 'CRE-JIMLEE', role: 'artist' },
  'frank miller': { canonical: 'Frank Miller', ticker: 'CRE-FRANKMILLER', role: 'writer' },
  'alan moore': { canonical: 'Alan Moore', ticker: 'CRE-ALANMOORE', role: 'writer' },
  'neil gaiman': { canonical: 'Neil Gaiman', ticker: 'CRE-NEILGAIMAN', role: 'writer' },
  'grant morrison': { canonical: 'Grant Morrison', ticker: 'CRE-GRANTMORRISON', role: 'writer' },
  'brian michael bendis': { canonical: 'Brian Michael Bendis', ticker: 'CRE-BENDIS', role: 'writer' },
  'jonathan hickman': { canonical: 'Jonathan Hickman', ticker: 'CRE-HICKMAN', role: 'writer' },
  'geoff johns': { canonical: 'Geoff Johns', ticker: 'CRE-GEOFFJOHNS', role: 'writer' },
  'scott snyder': { canonical: 'Scott Snyder', ticker: 'CRE-SCOTTSNYDER', role: 'writer' },
  'jason aaron': { canonical: 'Jason Aaron', ticker: 'CRE-JASONAARON', role: 'writer' },
  'tom king': { canonical: 'Tom King', ticker: 'CRE-TOMKING', role: 'writer' },
  'robert kirkman': { canonical: 'Robert Kirkman', ticker: 'CRE-KIRKMAN', role: 'writer' },
  'brian k vaughan': { canonical: 'Brian K. Vaughan', ticker: 'CRE-BKV', role: 'writer' },
  'alex ross': { canonical: 'Alex Ross', ticker: 'CRE-ALEXROSS', role: 'artist' },
  'peach momoko': { canonical: 'Peach Momoko', ticker: 'CRE-PEACHMOMOKO', role: 'artist' },
  'skottie young': { canonical: 'Skottie Young', ticker: 'CRE-SKOTTIEYOUNG', role: 'artist' },
  'jen bartel': { canonical: 'Jen Bartel', ticker: 'CRE-JENBARTEL', role: 'artist' },
};

/**
 * Calculate confidence score based on match method and context
 */
function calculateConfidence(method: MatchMethod, contextStrength: number = 1.0): number {
  const baseScores: Record<MatchMethod, [number, number]> = {
    exact_title: [90, 100],
    exact_creator: [85, 95],
    publisher_name: [80, 95],
    character_name: [70, 90],
    partial_title: [60, 80],
    contextual: [30, 60],
    ambiguous: [10, 29],
    none: [0, 0],
  };
  
  const [min, max] = baseScores[method];
  const range = max - min;
  return Math.round(min + (range * contextStrength));
}

/**
 * Determine if an entity is eligible to trigger cascades
 * LOCKED RULE: Only confidence >= 60 can trigger cascades
 */
function isCascadeEligible(confidence: number): boolean {
  return confidence >= 60;
}

/**
 * Extract publisher mentions from text
 */
function extractPublishers(text: string): ExtractedEntity[] {
  const entities: ExtractedEntity[] = [];
  const lowerText = text.toLowerCase();
  
  for (const [key, pub] of Object.entries(PUBLISHERS)) {
    for (const alias of pub.aliases) {
      const regex = new RegExp(`\\b${alias}\\b`, 'gi');
      const match = lowerText.match(regex);
      
      if (match) {
        const confidence = calculateConfidence('publisher_name', 0.9);
        entities.push({
          entityType: 'publisher',
          entityName: pub.canonical,
          entityTicker: pub.ticker,
          mentionType: 'mentioned',
          confidence,
          matchMethod: 'publisher_name',
          cascadeEligible: isCascadeEligible(confidence),
          ambiguityNotes: null,
          matchContext: match[0],
        });
        break; // Only count once per publisher
      }
    }
  }
  
  return entities;
}

/**
 * Extract character mentions from text
 */
function extractCharacters(text: string): ExtractedEntity[] {
  const entities: ExtractedEntity[] = [];
  const lowerText = text.toLowerCase();
  
  for (const [key, char] of Object.entries(CHARACTERS)) {
    for (const alias of char.aliases) {
      const regex = new RegExp(`\\b${alias}\\b`, 'gi');
      const match = lowerText.match(regex);
      
      if (match) {
        // Check if this is a primary mention (in title) or secondary
        const isInTitle = text.substring(0, 100).toLowerCase().includes(alias);
        const mentionType = isInTitle ? 'primary' : 'secondary';
        const contextStrength = isInTitle ? 1.0 : 0.7;
        
        const confidence = calculateConfidence('character_name', contextStrength);
        entities.push({
          entityType: 'character',
          entityName: char.canonical,
          entityTicker: char.ticker,
          mentionType,
          confidence,
          matchMethod: 'character_name',
          cascadeEligible: isCascadeEligible(confidence),
          ambiguityNotes: null,
          matchContext: match[0],
        });
        break;
      }
    }
  }
  
  return entities;
}

/**
 * Extract creator mentions from text
 */
function extractCreators(text: string): ExtractedEntity[] {
  const entities: ExtractedEntity[] = [];
  const lowerText = text.toLowerCase();
  
  for (const [name, creator] of Object.entries(KNOWN_CREATORS)) {
    if (lowerText.includes(name)) {
      const isInTitle = text.substring(0, 100).toLowerCase().includes(name);
      const mentionType = isInTitle ? 'primary' : 'secondary';
      const contextStrength = isInTitle ? 1.0 : 0.8;
      
      const confidence = calculateConfidence('exact_creator', contextStrength);
      entities.push({
        entityType: 'creator',
        entityName: creator.canonical,
        entityTicker: creator.ticker,
        mentionType,
        confidence,
        matchMethod: 'exact_creator',
        cascadeEligible: isCascadeEligible(confidence),
        ambiguityNotes: `Role: ${creator.role}`,
        matchContext: name,
      });
    }
  }
  
  return entities;
}

/**
 * Extract series mentions with issue numbers
 */
function extractSeries(text: string): ExtractedEntity[] {
  const entities: ExtractedEntity[] = [];
  
  for (const pattern of SERIES_PATTERNS) {
    const matches = text.match(pattern);
    if (matches) {
      for (const match of matches) {
        const confidence = calculateConfidence('exact_title', 0.95);
        entities.push({
          entityType: 'series',
          entityName: match.trim(),
          entityTicker: null, // Would be resolved against database
          mentionType: 'primary',
          confidence,
          matchMethod: 'exact_title',
          cascadeEligible: isCascadeEligible(confidence),
          ambiguityNotes: 'Requires database resolution for canonical ticker',
          matchContext: match,
        });
      }
    }
  }
  
  return entities;
}

/**
 * Detect ambiguous mentions that could refer to multiple entities
 */
function detectAmbiguity(entities: ExtractedEntity[]): ExtractedEntity[] {
  const nameGroups = new Map<string, ExtractedEntity[]>();
  
  for (const entity of entities) {
    const key = entity.entityName.toLowerCase();
    if (!nameGroups.has(key)) {
      nameGroups.set(key, []);
    }
    nameGroups.get(key)!.push(entity);
  }
  
  // Mark entities that have the same name but different types as ambiguous
  for (const [name, group] of nameGroups) {
    if (group.length > 1) {
      const types = new Set(group.map(e => e.entityType));
      if (types.size > 1) {
        for (const entity of group) {
          entity.ambiguityNotes = `Ambiguous: Could be ${Array.from(types).join(' or ')}`;
          entity.confidence = Math.min(entity.confidence, 50);
          entity.cascadeEligible = false;
        }
      }
    }
  }
  
  return entities;
}

/**
 * Deduplicate entities, keeping highest confidence match
 */
function deduplicateEntities(entities: ExtractedEntity[]): ExtractedEntity[] {
  const seen = new Map<string, ExtractedEntity>();
  
  for (const entity of entities) {
    const key = `${entity.entityType}:${entity.entityName}`;
    const existing = seen.get(key);
    
    if (!existing || entity.confidence > existing.confidence) {
      seen.set(key, entity);
    }
  }
  
  return Array.from(seen.values());
}

/**
 * Main extraction function — extracts all entities from a story
 * 
 * LOCKED RULES:
 * - Stories may return ZERO entities (that's valid)
 * - No spray tagging
 * - Ambiguity preserved
 */
export function extractEntities(
  storyId: string,
  headline: string,
  summary: string | null
): ExtractionResult {
  const fullText = `${headline} ${summary || ''}`;
  
  // Extract each entity type
  const publishers = extractPublishers(fullText);
  const characters = extractCharacters(fullText);
  const creators = extractCreators(fullText);
  const series = extractSeries(fullText);
  
  // Combine all entities
  let allEntities = [...publishers, ...characters, ...creators, ...series];
  
  // Detect and mark ambiguities
  allEntities = detectAmbiguity(allEntities);
  
  // Deduplicate
  allEntities = deduplicateEntities(allEntities);
  
  // Promote primary mentions
  const primaryCount = allEntities.filter(e => e.mentionType === 'primary').length;
  if (primaryCount === 0 && allEntities.length > 0) {
    // Promote highest confidence entity to primary
    allEntities.sort((a, b) => b.confidence - a.confidence);
    if (allEntities[0].confidence >= 70) {
      allEntities[0].mentionType = 'primary';
    }
  }
  
  // Sort by confidence (highest first)
  allEntities.sort((a, b) => b.confidence - a.confidence);
  
  return {
    storyId,
    entities: allEntities,
    extractedAt: new Date(),
    totalMatches: allEntities.length,
    cascadeEligibleCount: allEntities.filter(e => e.cascadeEligible).length,
    ambiguousCount: allEntities.filter(e => e.ambiguityNotes !== null).length,
  };
}

/**
 * Batch extraction for multiple stories
 */
export function extractEntitiesBatch(
  stories: Array<{ id: string; headline: string; normalized_summary: string | null }>
): ExtractionResult[] {
  return stories.map(story => 
    extractEntities(story.id, story.headline, story.normalized_summary)
  );
}

export default {
  extractEntities,
  extractEntitiesBatch,
  calculateConfidence,
  isCascadeEligible,
  PUBLISHERS,
  CHARACTERS,
  KNOWN_CREATORS,
};
