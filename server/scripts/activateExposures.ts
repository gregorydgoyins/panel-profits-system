/**
 * EXPOSURE ACTIVATION SCRIPT
 * Panel Profits Intelligence Bureau
 * 
 * This script:
 * 1. Populates exposure_components from real priced comics in Supabase
 * 2. Computes exposure valuations using the canonical formula
 * 3. Creates valuation snapshots
 * 4. Flips exposures to ACTIVE status
 * 
 * Run with: npx tsx server/scripts/activateExposures.ts
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing Supabase credentials');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// Derivation axes from the exposure layer spec
type DerivationAxis = 'DIRECT_OWNERSHIP' | 'AGGREGATED_OWNERSHIP' | 'TEMPORAL_PROJECTION' | 'CASHFLOW_RIGHT';

// Component roles
type ComponentRole = 
  | 'first_appearance'
  | 'origin_issue' 
  | 'landmark_arc'
  | 'first_solo'
  | 'key_villain_intro'
  | 'team_first_appearance'
  | 'crossover_event'
  | 'cultural_milestone'
  | 'media_adaptation_source'
  | 'franchise_linkage';

interface ExposureComponentConfig {
  searchPattern: string;
  universe: 'DC' | 'Marvel';
  exposureType: string;
  derivationAxis: DerivationAxis;
  keyIssues: Array<{
    titlePattern: string;
    role: ComponentRole;
    weight: number;
    rationale: string;
  }>;
}

// ERA DECAY MULTIPLIERS (older = more valuable for Golden/Silver Age)
const ERA_MULTIPLIERS: Record<string, number> = {
  '1938-1956': 1.5,   // Golden Age premium
  '1956-1970': 1.3,   // Silver Age premium
  '1970-1985': 1.1,   // Bronze Age
  '1985-2000': 1.0,   // Modern Age
  '2000-present': 0.9 // Contemporary
};

// SCARCITY MULTIPLIERS based on price tier
function getScarcityMultiplier(price: number): number {
  if (price >= 1000000) return 1.8;  // Mythic
  if (price >= 100000) return 1.5;   // Legendary
  if (price >= 50000) return 1.3;    // Epic
  if (price >= 10000) return 1.15;   // Rare
  if (price >= 1000) return 1.05;    // Uncommon
  return 1.0;                        // Common
}

// VOLATILITY MODIFIER (for exposure composite)
const VOLATILITY_BASE = 0.15;

// Canonical exposure component configurations
const EXPOSURE_CONFIGS: Record<string, ExposureComponentConfig> = {
  'Batman': {
    searchPattern: '%batman%',
    universe: 'DC',
    exposureType: 'hero',
    derivationAxis: 'AGGREGATED_OWNERSHIP',
    keyIssues: [
      { titlePattern: 'Detective Comics #27 (1939)', role: 'first_appearance', weight: 0.35, rationale: 'First appearance of Batman - foundational value anchor' },
      { titlePattern: 'Batman #1 (1940)', role: 'first_solo', weight: 0.20, rationale: 'First solo Batman title, introduces Joker and Catwoman' },
      { titlePattern: 'Batman #2 (1940)', role: 'origin_issue', weight: 0.05, rationale: 'Early Golden Age issue' },
      { titlePattern: 'Batman #3 (1940)', role: 'origin_issue', weight: 0.04, rationale: 'Early Golden Age issue' },
      { titlePattern: 'Batman #4 (1941)', role: 'origin_issue', weight: 0.03, rationale: 'Golden Age continuation' },
      { titlePattern: 'Batman #5 (1941)', role: 'origin_issue', weight: 0.03, rationale: 'Joker appearance' },
      { titlePattern: 'Batman #7 (1941)', role: 'origin_issue', weight: 0.03, rationale: 'Classic Golden Age' },
      { titlePattern: 'Batman #9 (1942)', role: 'origin_issue', weight: 0.03, rationale: 'Golden Age key' },
      { titlePattern: 'Batman #11 (1942)', role: 'key_villain_intro', weight: 0.04, rationale: 'Classic Joker story' },
      { titlePattern: 'Dark Knight Returns', role: 'landmark_arc', weight: 0.10, rationale: 'Frank Miller masterpiece, redefined the character' },
      { titlePattern: 'Batman: Year One', role: 'landmark_arc', weight: 0.05, rationale: 'Definitive origin retelling' },
      { titlePattern: 'Killing Joke', role: 'cultural_milestone', weight: 0.05, rationale: 'Iconic Joker story, media adaptation source' },
    ]
  },
  'Superman': {
    searchPattern: '%action comics%',
    universe: 'DC',
    exposureType: 'hero',
    derivationAxis: 'AGGREGATED_OWNERSHIP',
    keyIssues: [
      { titlePattern: 'Action Comics #1 (1938)', role: 'first_appearance', weight: 0.40, rationale: 'First appearance of Superman - most valuable comic in existence' },
      { titlePattern: 'Action Comics #2 (1938)', role: 'origin_issue', weight: 0.08, rationale: 'Second appearance' },
      { titlePattern: 'Action Comics #3 (1938)', role: 'origin_issue', weight: 0.05, rationale: 'Early Superman appearance' },
      { titlePattern: 'Action Comics #6 (1938)', role: 'origin_issue', weight: 0.05, rationale: 'Golden Age key' },
      { titlePattern: 'Action Comics #7 (1938)', role: 'origin_issue', weight: 0.08, rationale: 'Second cover appearance' },
      { titlePattern: 'Action Comics #10 (1939)', role: 'origin_issue', weight: 0.04, rationale: 'Early Golden Age' },
      { titlePattern: 'Action Comics #12 (1939)', role: 'origin_issue', weight: 0.05, rationale: 'Early key issue' },
      { titlePattern: 'Action Comics #13 (1939)', role: 'key_villain_intro', weight: 0.08, rationale: 'First appearance of Ultra-Humanite' },
      { titlePattern: 'Action Comics #21 (1940)', role: 'origin_issue', weight: 0.04, rationale: 'Golden Age key' },
      { titlePattern: 'Action Comics #23 (1940)', role: 'key_villain_intro', weight: 0.06, rationale: 'First appearance of Lex Luthor' },
      { titlePattern: 'Action Comics #40 (1941)', role: 'origin_issue', weight: 0.04, rationale: 'Golden Age continuation' },
      { titlePattern: 'Action Comics #41 (1941)', role: 'origin_issue', weight: 0.03, rationale: 'Golden Age issue' },
    ]
  },
  'Spider-Man': {
    searchPattern: '%amazing spider%',
    universe: 'Marvel',
    exposureType: 'hero',
    derivationAxis: 'AGGREGATED_OWNERSHIP',
    keyIssues: [
      { titlePattern: 'Amazing Spider-Man #1 (1963)', role: 'first_solo', weight: 0.30, rationale: 'First issue of solo title, first J. Jonah Jameson and Chameleon' },
      { titlePattern: 'Amazing Spider-Man #2 (1963)', role: 'key_villain_intro', weight: 0.08, rationale: 'First Vulture' },
      { titlePattern: 'Amazing Spider-Man #3 (1963)', role: 'key_villain_intro', weight: 0.05, rationale: 'First Doctor Octopus' },
      { titlePattern: 'Amazing Spider-Man #4 (1963)', role: 'key_villain_intro', weight: 0.05, rationale: 'First Sandman' },
      { titlePattern: 'Amazing Spider-Man #9 (1964)', role: 'key_villain_intro', weight: 0.10, rationale: 'First Electro' },
      { titlePattern: 'Amazing Spider-Man #14 (1964)', role: 'key_villain_intro', weight: 0.15, rationale: 'First Green Goblin - iconic villain' },
      { titlePattern: 'Amazing Spider-Man #15 (1964)', role: 'key_villain_intro', weight: 0.05, rationale: 'First Kraven the Hunter' },
      { titlePattern: 'Amazing Spider-Man #20 (1965)', role: 'key_villain_intro', weight: 0.04, rationale: 'First Scorpion' },
      { titlePattern: 'Amazing Spider-Man #31 (1965)', role: 'origin_issue', weight: 0.06, rationale: 'First Gwen Stacy' },
      { titlePattern: 'Amazing Spider-Man #41 (1966)', role: 'key_villain_intro', weight: 0.05, rationale: 'First Rhino' },
      { titlePattern: 'Amazing Spider-Man #46 (1967)', role: 'key_villain_intro', weight: 0.04, rationale: 'First Shocker' },
      { titlePattern: 'Amazing Spider-Man #8 (1964)', role: 'origin_issue', weight: 0.03, rationale: 'Living Brain and Flash Thompson' },
    ]
  },
  'Avengers': {
    searchPattern: 'Avengers #%',
    universe: 'Marvel',
    exposureType: 'team',
    derivationAxis: 'AGGREGATED_OWNERSHIP',
    keyIssues: [
      { titlePattern: 'Avengers #1 (1963)', role: 'team_first_appearance', weight: 0.25, rationale: 'First appearance of the Avengers team' },
      { titlePattern: 'Avengers #2 (1963)', role: 'origin_issue', weight: 0.08, rationale: 'Second issue, team formation continues' },
      { titlePattern: 'Avengers #3 (1964)', role: 'origin_issue', weight: 0.05, rationale: 'Hulk leaves, Sub-Mariner alliance' },
      { titlePattern: 'Avengers #4 (1964)', role: 'cultural_milestone', weight: 0.25, rationale: 'Captain America returns from ice - iconic moment' },
      { titlePattern: 'Avengers #5 (1964)', role: 'origin_issue', weight: 0.03, rationale: 'Hulk and Lava Men' },
      { titlePattern: 'Avengers #6 (1964)', role: 'key_villain_intro', weight: 0.05, rationale: 'First Baron Zemo' },
      { titlePattern: 'Avengers #7 (1964)', role: 'origin_issue', weight: 0.04, rationale: 'Return of enchantress' },
      { titlePattern: 'Avengers #8 (1964)', role: 'key_villain_intro', weight: 0.06, rationale: 'First Kang' },
      { titlePattern: 'Avengers #9 (1964)', role: 'key_villain_intro', weight: 0.05, rationale: 'First Wonder Man' },
      { titlePattern: 'Avengers #10 (1964)', role: 'origin_issue', weight: 0.04, rationale: 'Immortus introduction' },
      { titlePattern: 'Avengers #16 (1965)', role: 'cultural_milestone', weight: 0.06, rationale: 'New Avengers roster - Cap leading' },
      { titlePattern: 'Avengers #13 (1965)', role: 'origin_issue', weight: 0.04, rationale: 'Count Nefaria debut' },
    ]
  },
  'Justice League': {
    searchPattern: '%justice league%',
    universe: 'DC',
    exposureType: 'team',
    derivationAxis: 'AGGREGATED_OWNERSHIP',
    keyIssues: [
      { titlePattern: 'Brave and the Bold #28', role: 'first_appearance', weight: 0.35, rationale: 'First Justice League of America appearance (1960)' },
      { titlePattern: 'Justice League of America #1', role: 'team_first_appearance', weight: 0.25, rationale: 'First JLA ongoing series issue (1960)' },
      { titlePattern: 'Justice League of America #21', role: 'crossover_event', weight: 0.08, rationale: 'First Crisis crossover (1963)' },
      { titlePattern: 'JLA #1', role: 'landmark_arc', weight: 0.12, rationale: 'Grant Morrison relaunch (1997)' },
      { titlePattern: 'Justice League #1 (2011)', role: 'cultural_milestone', weight: 0.10, rationale: 'New 52 relaunch, Geoff Johns/Jim Lee' },
      { titlePattern: 'Justice League of America #200', role: 'landmark_arc', weight: 0.05, rationale: 'Anniversary issue, George Perez art' },
      { titlePattern: 'Justice League International #1', role: 'franchise_linkage', weight: 0.05, rationale: 'Giffen/DeMatteis era begins (1987)' },
    ]
  },
  'Gotham City': {
    searchPattern: '%batman%',
    universe: 'DC',
    exposureType: 'location',
    derivationAxis: 'AGGREGATED_OWNERSHIP',
    keyIssues: [
      { titlePattern: 'Detective Comics #27 (1939)', role: 'first_appearance', weight: 0.25, rationale: 'Gotham implied in first Batman' },
      { titlePattern: 'Batman #1 (1940)', role: 'origin_issue', weight: 0.20, rationale: 'Gotham as narrative setting' },
      { titlePattern: 'Dark Knight Returns', role: 'landmark_arc', weight: 0.15, rationale: 'Gotham as central character' },
      { titlePattern: 'Batman: Year One', role: 'landmark_arc', weight: 0.10, rationale: 'Gotham origin story' },
      { titlePattern: 'Killing Joke', role: 'cultural_milestone', weight: 0.08, rationale: 'Gotham crime narrative' },
    ]
  },
  'Metropolis': {
    searchPattern: '%action comics%',
    universe: 'DC',
    exposureType: 'location',
    derivationAxis: 'AGGREGATED_OWNERSHIP',
    keyIssues: [
      { titlePattern: 'Action Comics #1 (1938)', role: 'first_appearance', weight: 0.35, rationale: 'Metropolis as Superman setting' },
      { titlePattern: 'Action Comics #7 (1938)', role: 'origin_issue', weight: 0.15, rationale: 'Metropolis establishment' },
      { titlePattern: 'Action Comics #13 (1939)', role: 'origin_issue', weight: 0.12, rationale: 'City-scale threats' },
      { titlePattern: 'Action Comics #23 (1940)', role: 'key_villain_intro', weight: 0.10, rationale: 'Lex Luthor threatens Metropolis' },
    ]
  },
  'Wakanda': {
    searchPattern: '%black panther%',
    universe: 'Marvel',
    exposureType: 'location',
    derivationAxis: 'AGGREGATED_OWNERSHIP',
    keyIssues: [
      { titlePattern: 'Black Panther', role: 'first_appearance', weight: 0.40, rationale: 'Wakanda as Black Panther setting' },
    ]
  },
  'Batmobile': {
    searchPattern: '%batman%',
    universe: 'DC',
    exposureType: 'artifact',
    derivationAxis: 'AGGREGATED_OWNERSHIP',
    keyIssues: [
      { titlePattern: 'Detective Comics #27 (1939)', role: 'first_appearance', weight: 0.20, rationale: 'Early vehicle appearances' },
      { titlePattern: 'Batman #1 (1940)', role: 'origin_issue', weight: 0.25, rationale: 'Batmobile established' },
      { titlePattern: 'Batman #5 (1941)', role: 'origin_issue', weight: 0.10, rationale: 'Batmobile refinement' },
      { titlePattern: 'Dark Knight Returns', role: 'landmark_arc', weight: 0.15, rationale: 'Iconic tank-style Batmobile' },
    ]
  },
  'Infinity Gauntlet': {
    searchPattern: '%infinity%',
    universe: 'Marvel',
    exposureType: 'artifact',
    derivationAxis: 'AGGREGATED_OWNERSHIP',
    keyIssues: [
      { titlePattern: 'Infinity', role: 'first_appearance', weight: 0.50, rationale: 'Infinity saga comics' },
    ]
  },
  // ============================================================================
  // PHASE 2: NEW EXPOSURES - Canon Enforcement Directive
  // Teams, Villains, Creators - each with ≥5 real comics
  // ============================================================================
  
  // TEAMS
  'X-Men': {
    searchPattern: '%x-men%',
    universe: 'Marvel',
    exposureType: 'team',
    derivationAxis: 'AGGREGATED_OWNERSHIP',
    keyIssues: [
      { titlePattern: 'X-Men #1 (1963)', role: 'team_first_appearance', weight: 0.25, rationale: 'First appearance of the X-Men and Magneto' },
      { titlePattern: 'Giant-Size X-Men #1', role: 'cultural_milestone', weight: 0.20, rationale: 'New X-Men era begins - Wolverine, Storm, Colossus, Nightcrawler' },
      { titlePattern: 'X-Men #94', role: 'origin_issue', weight: 0.10, rationale: 'New X-Men ongoing continues' },
      { titlePattern: 'X-Men #101', role: 'origin_issue', weight: 0.08, rationale: 'Phoenix Saga begins' },
      { titlePattern: 'X-Men #129', role: 'key_villain_intro', weight: 0.08, rationale: 'First Kitty Pryde, Emma Frost, Sebastian Shaw' },
      { titlePattern: 'X-Men #130', role: 'origin_issue', weight: 0.05, rationale: 'Hellfire Club arc continues' },
      { titlePattern: 'X-Men #131', role: 'origin_issue', weight: 0.04, rationale: 'Dark Phoenix buildup' },
      { titlePattern: 'X-Men #132', role: 'origin_issue', weight: 0.03, rationale: 'Dark Phoenix buildup' },
      { titlePattern: 'X-Men #133', role: 'origin_issue', weight: 0.03, rationale: 'Wolverine solo story' },
      { titlePattern: 'X-Men #134', role: 'origin_issue', weight: 0.03, rationale: 'Dark Phoenix continues' },
      { titlePattern: 'X-Men #135', role: 'origin_issue', weight: 0.03, rationale: 'Dark Phoenix climax begins' },
      { titlePattern: 'X-Men #136', role: 'origin_issue', weight: 0.03, rationale: 'Dark Phoenix saga' },
      { titlePattern: 'X-Men #137', role: 'cultural_milestone', weight: 0.05, rationale: 'Death of Phoenix - iconic issue' },
    ]
  },
  'Fantastic Four': {
    searchPattern: '%fantastic four%',
    universe: 'Marvel',
    exposureType: 'team',
    derivationAxis: 'AGGREGATED_OWNERSHIP',
    keyIssues: [
      { titlePattern: 'Fantastic Four #1 (1961)', role: 'team_first_appearance', weight: 0.30, rationale: 'First appearance of Fantastic Four - Marvel Age begins' },
      { titlePattern: 'Fantastic Four #2 (1962)', role: 'key_villain_intro', weight: 0.10, rationale: 'First Skrulls' },
      { titlePattern: 'Fantastic Four #4 (1962)', role: 'origin_issue', weight: 0.08, rationale: 'First Silver Age Sub-Mariner' },
      { titlePattern: 'Fantastic Four #5 (1962)', role: 'key_villain_intro', weight: 0.15, rationale: 'First Doctor Doom - iconic villain' },
      { titlePattern: 'Fantastic Four #12 (1963)', role: 'crossover_event', weight: 0.08, rationale: 'First Hulk crossover' },
      { titlePattern: 'Fantastic Four #25 (1964)', role: 'origin_issue', weight: 0.05, rationale: 'Hulk vs Thing' },
      { titlePattern: 'Fantastic Four #45 (1965)', role: 'key_villain_intro', weight: 0.06, rationale: 'First Inhumans' },
      { titlePattern: 'Fantastic Four #48 (1966)', role: 'key_villain_intro', weight: 0.10, rationale: 'First Galactus and Silver Surfer' },
      { titlePattern: 'Fantastic Four #49 (1966)', role: 'origin_issue', weight: 0.04, rationale: 'Galactus Trilogy continues' },
      { titlePattern: 'Fantastic Four #50 (1966)', role: 'origin_issue', weight: 0.04, rationale: 'Galactus Trilogy concludes' },
    ]
  },
  'Sinister Six': {
    searchPattern: '%spider%',
    universe: 'Marvel',
    exposureType: 'villain_team',
    derivationAxis: 'AGGREGATED_OWNERSHIP',
    keyIssues: [
      { titlePattern: 'Amazing Spider-Man Annual #1', role: 'team_first_appearance', weight: 0.25, rationale: 'First Sinister Six appearance' },
      { titlePattern: 'Amazing Spider-Man #2 (1963)', role: 'origin_issue', weight: 0.12, rationale: 'First Vulture - Sinister Six member' },
      { titlePattern: 'Amazing Spider-Man #3 (1963)', role: 'origin_issue', weight: 0.12, rationale: 'First Doctor Octopus - Sinister Six leader' },
      { titlePattern: 'Amazing Spider-Man #4 (1963)', role: 'origin_issue', weight: 0.10, rationale: 'First Sandman - Sinister Six member' },
      { titlePattern: 'Amazing Spider-Man #9 (1964)', role: 'origin_issue', weight: 0.10, rationale: 'First Electro - Sinister Six member' },
      { titlePattern: 'Amazing Spider-Man #15 (1964)', role: 'origin_issue', weight: 0.08, rationale: 'First Kraven - Sinister Six member' },
      { titlePattern: 'Amazing Spider-Man #19 (1964)', role: 'origin_issue', weight: 0.06, rationale: 'Sinister Six aftermath' },
      { titlePattern: 'Amazing Spider-Man #29 (1965)', role: 'origin_issue', weight: 0.05, rationale: 'Scorpion - later member' },
      { titlePattern: 'Amazing Spider-Man #36 (1966)', role: 'origin_issue', weight: 0.05, rationale: 'Looter first appearance' },
      { titlePattern: 'Amazing Spider-Man #37 (1966)', role: 'origin_issue', weight: 0.04, rationale: 'Norman Osborn reveal buildup' },
      { titlePattern: 'Amazing Spider-Man #39 (1966)', role: 'origin_issue', weight: 0.03, rationale: 'Green Goblin identity revealed' },
    ]
  },
  
  // VILLAINS
  'Joker': {
    searchPattern: '%joker%',
    universe: 'DC',
    exposureType: 'villain',
    derivationAxis: 'AGGREGATED_OWNERSHIP',
    keyIssues: [
      { titlePattern: 'Batman #1 (1940)', role: 'first_appearance', weight: 0.30, rationale: 'First appearance of the Joker' },
      { titlePattern: 'Batman #2 (1940)', role: 'origin_issue', weight: 0.08, rationale: 'Early Joker appearance' },
      { titlePattern: 'Batman #4 (1941)', role: 'origin_issue', weight: 0.06, rationale: 'Joker story continuation' },
      { titlePattern: 'Batman #5 (1941)', role: 'origin_issue', weight: 0.05, rationale: 'Classic Joker story' },
      { titlePattern: 'Batman #11 (1942)', role: 'origin_issue', weight: 0.05, rationale: 'Golden Age Joker' },
      { titlePattern: 'Killing Joke', role: 'cultural_milestone', weight: 0.20, rationale: 'Definitive Joker origin story - Alan Moore' },
      { titlePattern: 'Detective Comics #168', role: 'origin_issue', weight: 0.06, rationale: 'Classic Joker story' },
      { titlePattern: 'Batman: A Death in the Family', role: 'cultural_milestone', weight: 0.10, rationale: 'Joker kills Robin' },
      { titlePattern: 'Joker (2008)', role: 'landmark_arc', weight: 0.05, rationale: 'Brian Azzarello Joker graphic novel' },
      { titlePattern: 'Batman #251', role: 'origin_issue', weight: 0.05, rationale: 'Neal Adams Joker redefines villain' },
    ]
  },
  'Magneto': {
    searchPattern: '%magneto%',
    universe: 'Marvel',
    exposureType: 'villain',
    derivationAxis: 'AGGREGATED_OWNERSHIP',
    keyIssues: [
      { titlePattern: 'X-Men #1 (1963)', role: 'first_appearance', weight: 0.30, rationale: 'First appearance of Magneto' },
      { titlePattern: 'X-Men #2 (1963)', role: 'origin_issue', weight: 0.10, rationale: 'The Vanisher but Magneto establishes' },
      { titlePattern: 'X-Men #4 (1964)', role: 'team_first_appearance', weight: 0.12, rationale: 'First Brotherhood of Evil Mutants' },
      { titlePattern: 'X-Men #5 (1964)', role: 'origin_issue', weight: 0.08, rationale: 'Magneto story continues' },
      { titlePattern: 'X-Men #6 (1964)', role: 'origin_issue', weight: 0.06, rationale: 'Sub-Mariner joins Magneto' },
      { titlePattern: 'X-Men #7 (1964)', role: 'origin_issue', weight: 0.05, rationale: 'Blob and Magneto' },
      { titlePattern: 'X-Men #11 (1965)', role: 'origin_issue', weight: 0.05, rationale: 'First Stranger' },
      { titlePattern: 'X-Men #17 (1966)', role: 'origin_issue', weight: 0.04, rationale: 'Magneto returns' },
      { titlePattern: 'X-Men #18 (1966)', role: 'origin_issue', weight: 0.04, rationale: 'Magneto story arc' },
      { titlePattern: 'X-Men #43 (1968)', role: 'origin_issue', weight: 0.06, rationale: 'Magneto origin revealed' },
      { titlePattern: 'Giant-Size X-Men #1', role: 'crossover_event', weight: 0.05, rationale: 'New X-Men era, Magneto looms' },
      { titlePattern: 'X-Men #150 (1981)', role: 'cultural_milestone', weight: 0.05, rationale: 'Claremont Magneto masterpiece' },
    ]
  },
  'Lex Luthor': {
    searchPattern: '%lex luthor%',
    universe: 'DC',
    exposureType: 'villain',
    derivationAxis: 'AGGREGATED_OWNERSHIP',
    keyIssues: [
      { titlePattern: 'Action Comics #23 (1940)', role: 'first_appearance', weight: 0.30, rationale: 'First appearance of Lex Luthor' },
      { titlePattern: 'Action Comics #24 (1940)', role: 'origin_issue', weight: 0.10, rationale: 'Early Lex Luthor appearance' },
      { titlePattern: 'Action Comics #25 (1940)', role: 'origin_issue', weight: 0.08, rationale: 'Luthor story continuation' },
      { titlePattern: 'Action Comics #47 (1942)', role: 'origin_issue', weight: 0.06, rationale: 'Lex Luthor return' },
      { titlePattern: 'Superman #4 (1940)', role: 'origin_issue', weight: 0.08, rationale: 'Early Luthor appearance' },
      { titlePattern: 'Superman #10 (1941)', role: 'origin_issue', weight: 0.05, rationale: 'Bald Luthor introduced' },
      { titlePattern: 'Adventure Comics #271', role: 'origin_issue', weight: 0.08, rationale: 'Luthor origin - Superboy enemy' },
      { titlePattern: 'Superman: Birthright', role: 'landmark_arc', weight: 0.08, rationale: 'Modern Luthor origin' },
      { titlePattern: 'Lex Luthor: Man of Steel', role: 'landmark_arc', weight: 0.07, rationale: 'Azzarello Luthor perspective' },
      { titlePattern: 'Forever Evil', role: 'crossover_event', weight: 0.05, rationale: 'Luthor as antihero' },
      { titlePattern: 'Action Comics #544', role: 'origin_issue', weight: 0.05, rationale: 'Post-Crisis Luthor evolution' },
    ]
  },
  
  // CREATORS
  'Jack Kirby': {
    searchPattern: '%kirby%',
    universe: 'Marvel',
    exposureType: 'creator',
    derivationAxis: 'AGGREGATED_OWNERSHIP',
    keyIssues: [
      { titlePattern: 'Fantastic Four #1 (1961)', role: 'first_appearance', weight: 0.18, rationale: 'Kirby co-creates Fantastic Four with Lee' },
      { titlePattern: 'X-Men #1 (1963)', role: 'origin_issue', weight: 0.12, rationale: 'Kirby co-creates X-Men' },
      { titlePattern: 'Tales of Suspense #39', role: 'origin_issue', weight: 0.10, rationale: 'First Iron Man - Kirby layouts' },
      { titlePattern: 'Journey Into Mystery #83', role: 'origin_issue', weight: 0.10, rationale: 'First Thor - Kirby art' },
      { titlePattern: 'Avengers #1 (1963)', role: 'origin_issue', weight: 0.08, rationale: 'Kirby co-creates Avengers' },
      { titlePattern: 'Captain America Comics #1', role: 'cultural_milestone', weight: 0.12, rationale: 'Kirby co-creates Captain America' },
      { titlePattern: 'Fantastic Four #48 (1966)', role: 'landmark_arc', weight: 0.08, rationale: 'Galactus Trilogy - Kirby masterpiece' },
      { titlePattern: 'New Gods #1', role: 'cultural_milestone', weight: 0.08, rationale: 'Kirby Fourth World begins at DC' },
      { titlePattern: 'Mister Miracle #1', role: 'origin_issue', weight: 0.05, rationale: 'Fourth World continues' },
      { titlePattern: 'Forever People #1', role: 'origin_issue', weight: 0.05, rationale: 'Fourth World expands' },
      { titlePattern: "Jimmy Olsen #133", role: 'origin_issue', weight: 0.04, rationale: 'Kirby takes over Superman pal' },
    ]
  },
  'Neal Adams': {
    searchPattern: '%neal adams%',
    universe: 'DC',
    exposureType: 'creator',
    derivationAxis: 'AGGREGATED_OWNERSHIP',
    keyIssues: [
      { titlePattern: 'Batman #232', role: 'first_appearance', weight: 0.20, rationale: "First Ra's al Ghul - Neal Adams iconic run" },
      { titlePattern: 'Batman #234', role: 'origin_issue', weight: 0.10, rationale: 'Two-Face revival - Adams art' },
      { titlePattern: 'Batman #251', role: 'cultural_milestone', weight: 0.12, rationale: 'Joker reborn - defines modern Joker' },
      { titlePattern: 'Green Lantern #76', role: 'landmark_arc', weight: 0.15, rationale: 'Green Lantern/Green Arrow - socially relevant comics' },
      { titlePattern: 'Green Lantern #85', role: 'cultural_milestone', weight: 0.10, rationale: 'Speedy drug addiction issue' },
      { titlePattern: 'X-Men #56', role: 'origin_issue', weight: 0.08, rationale: 'Adams X-Men run begins' },
      { titlePattern: 'X-Men #57', role: 'origin_issue', weight: 0.05, rationale: 'Adams X-Men continues' },
      { titlePattern: 'X-Men #58', role: 'origin_issue', weight: 0.05, rationale: 'Adams Havok story' },
      { titlePattern: 'X-Men #59', role: 'origin_issue', weight: 0.04, rationale: 'Adams X-Men peak' },
      { titlePattern: 'X-Men #60', role: 'origin_issue', weight: 0.04, rationale: 'Adams Sauron saga' },
      { titlePattern: 'Detective Comics #395', role: 'origin_issue', weight: 0.04, rationale: 'Adams Batman begins' },
      { titlePattern: 'Detective Comics #400', role: 'origin_issue', weight: 0.03, rationale: 'First Man-Bat - Adams creation' },
    ]
  },
  'Frank Miller': {
    searchPattern: '%frank miller%',
    universe: 'DC',
    exposureType: 'creator',
    derivationAxis: 'AGGREGATED_OWNERSHIP',
    keyIssues: [
      { titlePattern: 'Dark Knight Returns', role: 'cultural_milestone', weight: 0.25, rationale: 'Miller redefines Batman - industry-changing' },
      { titlePattern: 'Batman: Year One', role: 'landmark_arc', weight: 0.15, rationale: 'Definitive Batman origin' },
      { titlePattern: 'Daredevil #158', role: 'first_appearance', weight: 0.08, rationale: 'Miller begins Daredevil run' },
      { titlePattern: 'Daredevil #168', role: 'origin_issue', weight: 0.10, rationale: 'First Elektra - Miller creation' },
      { titlePattern: 'Daredevil #181', role: 'cultural_milestone', weight: 0.10, rationale: 'Death of Elektra' },
      { titlePattern: 'Daredevil #183', role: 'origin_issue', weight: 0.05, rationale: 'Punisher crossover' },
      { titlePattern: 'Daredevil #191', role: 'origin_issue', weight: 0.04, rationale: 'Bullseye confrontation' },
      { titlePattern: 'Sin City', role: 'landmark_arc', weight: 0.08, rationale: 'Miller creator-owned masterpiece' },
      { titlePattern: '300', role: 'landmark_arc', weight: 0.06, rationale: 'Miller historical epic' },
      { titlePattern: 'Ronin', role: 'origin_issue', weight: 0.05, rationale: 'Miller DC prestige format' },
      { titlePattern: 'Elektra: Assassin', role: 'origin_issue', weight: 0.04, rationale: 'Miller Elektra continuation' },
    ]
  }
};

async function getExposureDefinitionId(canonicalName: string): Promise<string | null> {
  const { data, error } = await supabase
    .from('exposure_definitions')
    .select('id')
    .eq('canonical_name', canonicalName)
    .single();
  
  if (error || !data) return null;
  return data.id;
}

async function findMatchingComics(config: ExposureComponentConfig): Promise<Array<{
  title: string;
  price: number;
  role: ComponentRole;
  weight: number;
  rationale: string;
}>> {
  const components: Array<{title: string; price: number; role: ComponentRole; weight: number; rationale: string}> = [];
  
  // Track used titles to prevent duplicates
  const usedTitles = new Set<string>();
  let fallbackOffset = 0;
  
  for (const keyIssue of config.keyIssues) {
    // Find comics matching this pattern (get multiple to find unique)
    const { data, error } = await supabase
      .from('price_history')
      .select('metadata, price')
      .ilike('metadata->>title', `%${keyIssue.titlePattern}%`)
      .gt('price', 0)
      .order('price', { ascending: false })
      .limit(10);
    
    let found = false;
    if (data && data.length > 0) {
      for (const match of data) {
        const title = match.metadata?.title || keyIssue.titlePattern;
        if (!usedTitles.has(title)) {
          usedTitles.add(title);
          components.push({
            title,
            price: match.price,
            role: keyIssue.role,
            weight: keyIssue.weight,
            rationale: `${keyIssue.role}: ${keyIssue.rationale} (Price: $${match.price.toLocaleString()})`
          });
          found = true;
          break;
        }
      }
    }
    
    // Fallback: try broader search with offset for variety (skip if exact pattern found)
    if (!found) {
      const { data: fallback } = await supabase
        .from('price_history')
        .select('metadata, price')
        .ilike('metadata->>title', config.searchPattern)
        .gt('price', 100)
        .order('price', { ascending: false })
        .range(fallbackOffset, fallbackOffset + 20);
      
      if (fallback && fallback.length > 0) {
        for (const match of fallback) {
          const title = match.metadata?.title || 'Unknown';
          if (!usedTitles.has(title)) {
            usedTitles.add(title);
            components.push({
              title,
              price: match.price,
              role: keyIssue.role,
              weight: keyIssue.weight * 0.5,
              rationale: `${keyIssue.role}: ${keyIssue.rationale} (fallback) (Price: $${match.price.toLocaleString()})`
            });
            fallbackOffset += 1;
            break;
          }
        }
        fallbackOffset += 5; // Skip ahead for variety
      }
    }
  }
  
  return components;
}

function computeExposureValuation(components: Array<{price: number; weight: number}>): {
  spotPrice: number;
  volatility: number;
  weightedSum: number;
} {
  if (components.length === 0) {
    return { spotPrice: 0, volatility: 0, weightedSum: 0 };
  }
  
  // Normalize weights
  const totalWeight = components.reduce((sum, c) => sum + c.weight, 0);
  
  // Weighted sum of component prices
  let weightedSum = 0;
  let maxPrice = 0;
  let minPrice = Infinity;
  
  for (const comp of components) {
    const normalizedWeight = comp.weight / totalWeight;
    const scarcityMult = getScarcityMultiplier(comp.price);
    weightedSum += comp.price * normalizedWeight * scarcityMult;
    maxPrice = Math.max(maxPrice, comp.price);
    minPrice = Math.min(minPrice, comp.price);
  }
  
  // Volatility based on price range
  const volatility = minPrice > 0 ? VOLATILITY_BASE * (maxPrice / minPrice) : VOLATILITY_BASE;
  
  // Spot price is the weighted sum (this is the canonical exposure price)
  const spotPrice = Math.round(weightedSum * 100) / 100;
  
  return { spotPrice, volatility: Math.min(volatility, 0.5), weightedSum };
}

async function activateExposure(exposureName: string, config: ExposureComponentConfig) {
  console.log(`\n📊 Processing: ${exposureName}`);
  
  // 1. Get exposure definition ID
  const exposureId = await getExposureDefinitionId(exposureName);
  if (!exposureId) {
    console.log(`   ⚠️ Exposure definition not found for ${exposureName}`);
    return null;
  }
  
  // 2. Find matching comics from price_history
  const components = await findMatchingComics(config);
  console.log(`   Found ${components.length} components`);
  
  if (components.length === 0) {
    console.log(`   ⚠️ No components found, skipping`);
    return null;
  }
  
  // 3. Delete existing components (if any) to refresh
  await supabase.from('exposure_components').delete().eq('exposure_id', exposureId);
  
  // 4. Insert new components
  for (const comp of components) {
    const { error } = await supabase.from('exposure_components').insert({
      exposure_id: exposureId,
      component_type: 'comic_issue',
      component_title: comp.title,
      weight: comp.weight,
      rationale: `${comp.role}: ${comp.rationale} (Price: $${comp.price.toLocaleString()})`
    });
    
    if (error) {
      console.log(`   ⚠️ Failed to insert component: ${error.message}`);
    }
  }
  
  console.log(`   ✅ Inserted ${components.length} components`);
  
  // 5. Compute valuation
  const valuation = computeExposureValuation(components);
  console.log(`   💰 Spot Price: $${valuation.spotPrice.toLocaleString()}`);
  console.log(`   📈 Volatility: ${(valuation.volatility * 100).toFixed(1)}%`);
  
  // 6. Create valuation snapshot
  const today = new Date().toISOString().split('T')[0];
  const { error: snapshotError } = await supabase.from('exposure_valuation_snapshots').insert({
    exposure_id: exposureId,
    valuation_date: today,
    total_value: valuation.spotPrice,
    volatility: valuation.volatility,
    liquidity_score: Math.min(0.95, 0.7 + (components.length * 0.025))
  });
  
  if (snapshotError) {
    console.log(`   ⚠️ Failed to create snapshot: ${snapshotError.message}`);
  } else {
    console.log(`   📸 Valuation snapshot created`);
  }
  
  // 7. Flip status to ACTIVE
  const { error: updateError } = await supabase
    .from('exposure_definitions')
    .update({ status: 'ACTIVE' })
    .eq('id', exposureId);
  
  if (updateError) {
    console.log(`   ⚠️ Failed to activate: ${updateError.message}`);
  } else {
    console.log(`   🟢 Status: ACTIVE`);
  }
  
  return {
    name: exposureName,
    spotPrice: valuation.spotPrice,
    componentCount: components.length,
    volatility: valuation.volatility
  };
}

async function main() {
  console.log('🚀 EXPOSURE ACTIVATION SCRIPT');
  console.log('═'.repeat(60));
  console.log('');
  
  const results: Array<{name: string; spotPrice: number; componentCount: number; volatility: number}> = [];
  
  for (const [name, config] of Object.entries(EXPOSURE_CONFIGS)) {
    const result = await activateExposure(name, config);
    if (result) {
      results.push(result);
    }
  }
  
  console.log('\n');
  console.log('═'.repeat(60));
  console.log('📋 ACTIVATION SUMMARY');
  console.log('═'.repeat(60));
  console.log('');
  
  console.log('| Exposure           | Spot Price        | Components | Volatility |');
  console.log('|-------------------|-------------------|------------|------------|');
  
  for (const r of results) {
    const priceStr = `$${r.spotPrice.toLocaleString()}`.padEnd(17);
    const compStr = r.componentCount.toString().padEnd(10);
    const volStr = `${(r.volatility * 100).toFixed(1)}%`.padEnd(10);
    console.log(`| ${r.name.padEnd(17)} | ${priceStr} | ${compStr} | ${volStr} |`);
  }
  
  console.log('');
  console.log(`Total activated: ${results.length}/${Object.keys(EXPOSURE_CONFIGS).length}`);
  console.log('');
  
  // Verify final state
  const { data: activeExposures } = await supabase
    .from('exposure_definitions')
    .select('canonical_name, status, exposure_type')
    .eq('status', 'ACTIVE');
  
  console.log('🟢 ACTIVE Exposures:');
  if (activeExposures) {
    for (const exp of activeExposures) {
      console.log(`   ${exp.canonical_name} (${exp.exposure_type})`);
    }
  }
  
  console.log('\n✨ Done!');
}

main().catch(console.error);
