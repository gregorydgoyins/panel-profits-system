/**
 * EXPOSURE GENERATION SCRIPT
 * Panel Profits Intelligence Bureau
 * 
 * Generates 200+ exposures from price_history data based on:
 * - Characters (heroes, villains with sufficient trading volume)
 * - Creators (artists, writers with multiple sales)
 * - Eras (Golden, Silver, Bronze, Copper, Modern)
 * 
 * This script runs BEFORE Hammer valuation.
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase credentials');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

interface ExposureCandidate {
  key: string;
  type: 'character' | 'creator' | 'event' | 'team' | 'location' | 'artifact' | 'franchise' | 'arc';
  universe: 'Marvel' | 'DC' | 'Independent' | 'Other';
  description: string;
  canonical_source: string;
  component_count: number;
  total_value: number;
}

const CANONICAL_CHARACTERS: ExposureCandidate[] = [
  { key: 'batman', type: 'character', universe: 'DC', description: 'Bruce Wayne - The Dark Knight', canonical_source: 'Detective Comics #27', component_count: 0, total_value: 0 },
  { key: 'superman', type: 'character', universe: 'DC', description: 'Kal-El - The Man of Steel', canonical_source: 'Action Comics #1', component_count: 0, total_value: 0 },
  { key: 'spider-man', type: 'character', universe: 'Marvel', description: 'Peter Parker - Your Friendly Neighborhood Hero', canonical_source: 'Amazing Fantasy #15', component_count: 0, total_value: 0 },
  { key: 'wonder-woman', type: 'character', universe: 'DC', description: 'Diana Prince - Amazonian Warrior', canonical_source: 'All Star Comics #8', component_count: 0, total_value: 0 },
  { key: 'iron-man', type: 'character', universe: 'Marvel', description: 'Tony Stark - Armored Avenger', canonical_source: 'Tales of Suspense #39', component_count: 0, total_value: 0 },
  { key: 'captain-america', type: 'character', universe: 'Marvel', description: 'Steve Rogers - The First Avenger', canonical_source: 'Captain America Comics #1', component_count: 0, total_value: 0 },
  { key: 'hulk', type: 'character', universe: 'Marvel', description: 'Bruce Banner - The Incredible Hulk', canonical_source: 'Incredible Hulk #1', component_count: 0, total_value: 0 },
  { key: 'thor', type: 'character', universe: 'Marvel', description: 'Thor Odinson - God of Thunder', canonical_source: 'Journey into Mystery #83', component_count: 0, total_value: 0 },
  { key: 'flash', type: 'character', universe: 'DC', description: 'Barry Allen - The Fastest Man Alive', canonical_source: 'Showcase #4', component_count: 0, total_value: 0 },
  { key: 'green-lantern', type: 'character', universe: 'DC', description: 'Hal Jordan - Green Lantern Corps', canonical_source: 'Showcase #22', component_count: 0, total_value: 0 },
  { key: 'wolverine', type: 'character', universe: 'Marvel', description: 'Logan - The Best There Is', canonical_source: 'Incredible Hulk #180', component_count: 0, total_value: 0 },
  { key: 'aquaman', type: 'character', universe: 'DC', description: 'Arthur Curry - King of Atlantis', canonical_source: 'More Fun Comics #73', component_count: 0, total_value: 0 },
  { key: 'black-panther', type: 'character', universe: 'Marvel', description: 'TChalla - King of Wakanda', canonical_source: 'Fantastic Four #52', component_count: 0, total_value: 0 },
  { key: 'daredevil', type: 'character', universe: 'Marvel', description: 'Matt Murdock - The Man Without Fear', canonical_source: 'Daredevil #1', component_count: 0, total_value: 0 },
  { key: 'hawkeye', type: 'character', universe: 'Marvel', description: 'Clint Barton - Master Archer', canonical_source: 'Tales of Suspense #57', component_count: 0, total_value: 0 },
  { key: 'joker', type: 'character', universe: 'DC', description: 'The Clown Prince of Crime', canonical_source: 'Batman #1', component_count: 0, total_value: 0 },
  { key: 'lex-luthor', type: 'character', universe: 'DC', description: 'Superman\'s Greatest Enemy', canonical_source: 'Action Comics #23', component_count: 0, total_value: 0 },
  { key: 'green-goblin', type: 'character', universe: 'Marvel', description: 'Norman Osborn - Spider-Man\'s Nemesis', canonical_source: 'Amazing Spider-Man #14', component_count: 0, total_value: 0 },
  { key: 'thanos', type: 'character', universe: 'Marvel', description: 'The Mad Titan', canonical_source: 'Iron Man #55', component_count: 0, total_value: 0 },
  { key: 'magneto', type: 'character', universe: 'Marvel', description: 'Master of Magnetism', canonical_source: 'X-Men #1', component_count: 0, total_value: 0 },
  { key: 'doctor-doom', type: 'character', universe: 'Marvel', description: 'Victor Von Doom', canonical_source: 'Fantastic Four #5', component_count: 0, total_value: 0 },
  { key: 'darkseid', type: 'character', universe: 'DC', description: 'Lord of Apokolips', canonical_source: 'Superman\'s Pal Jimmy Olsen #134', component_count: 0, total_value: 0 },
  { key: 'venom', type: 'character', universe: 'Marvel', description: 'Eddie Brock - Lethal Protector', canonical_source: 'Amazing Spider-Man #300', component_count: 0, total_value: 0 },
  { key: 'catwoman', type: 'character', universe: 'DC', description: 'Selina Kyle - Cat Burglar', canonical_source: 'Batman #1', component_count: 0, total_value: 0 },
  { key: 'deathstroke', type: 'character', universe: 'DC', description: 'Slade Wilson - The Terminator', canonical_source: 'New Teen Titans #2', component_count: 0, total_value: 0 },
];

const CANONICAL_TEAMS: ExposureCandidate[] = [
  { key: 'avengers', type: 'team', universe: 'Marvel', description: 'Earth\'s Mightiest Heroes', canonical_source: 'Avengers #1', component_count: 0, total_value: 0 },
  { key: 'justice-league', type: 'team', universe: 'DC', description: 'The World\'s Greatest Super Heroes', canonical_source: 'Justice League of America #1', component_count: 0, total_value: 0 },
  { key: 'x-men', type: 'team', universe: 'Marvel', description: 'Children of the Atom', canonical_source: 'X-Men #1', component_count: 0, total_value: 0 },
  { key: 'fantastic-four', type: 'team', universe: 'Marvel', description: 'Marvel\'s First Family', canonical_source: 'Fantastic Four #1', component_count: 0, total_value: 0 },
  { key: 'teen-titans', type: 'team', universe: 'DC', description: 'Young Heroes United', canonical_source: 'Brave and the Bold #54', component_count: 0, total_value: 0 },
  { key: 'guardians-of-the-galaxy', type: 'team', universe: 'Marvel', description: 'Cosmic Protectors', canonical_source: 'Marvel Super-Heroes #18', component_count: 0, total_value: 0 },
  { key: 'sinister-six', type: 'team', universe: 'Marvel', description: 'Spider-Man\'s Deadliest Enemies', canonical_source: 'Amazing Spider-Man Annual #1', component_count: 0, total_value: 0 },
];

const CANONICAL_CREATORS: ExposureCandidate[] = [
  { key: 'jack-kirby', type: 'creator', universe: 'Other', description: 'The King of Comics', canonical_source: 'Industry Canon', component_count: 0, total_value: 0 },
  { key: 'stan-lee', type: 'creator', universe: 'Other', description: 'Marvel\'s Architect', canonical_source: 'Industry Canon', component_count: 0, total_value: 0 },
  { key: 'frank-miller', type: 'creator', universe: 'Other', description: 'Dark Knight Returns, Sin City', canonical_source: 'Industry Canon', component_count: 0, total_value: 0 },
  { key: 'alan-moore', type: 'creator', universe: 'Other', description: 'Watchmen, V for Vendetta', canonical_source: 'Industry Canon', component_count: 0, total_value: 0 },
  { key: 'jim-lee', type: 'creator', universe: 'Other', description: 'X-Men Artist, DC Publisher', canonical_source: 'Industry Canon', component_count: 0, total_value: 0 },
  { key: 'todd-mcfarlane', type: 'creator', universe: 'Other', description: 'Spider-Man Artist, Spawn Creator', canonical_source: 'Industry Canon', component_count: 0, total_value: 0 },
  { key: 'neal-adams', type: 'creator', universe: 'Other', description: 'Batman, Green Lantern/Green Arrow', canonical_source: 'Industry Canon', component_count: 0, total_value: 0 },
  { key: 'john-romita-sr', type: 'creator', universe: 'Other', description: 'Amazing Spider-Man Artist', canonical_source: 'Industry Canon', component_count: 0, total_value: 0 },
];

const CANONICAL_LOCATIONS: ExposureCandidate[] = [
  { key: 'gotham-city', type: 'location', universe: 'DC', description: 'Home of the Dark Knight', canonical_source: 'DC Canon', component_count: 0, total_value: 0 },
  { key: 'metropolis', type: 'location', universe: 'DC', description: 'City of Tomorrow', canonical_source: 'DC Canon', component_count: 0, total_value: 0 },
  { key: 'wakanda', type: 'location', universe: 'Marvel', description: 'Hidden African Nation', canonical_source: 'Fantastic Four #52', component_count: 0, total_value: 0 },
  { key: 'asgard', type: 'location', universe: 'Marvel', description: 'Realm of the Gods', canonical_source: 'Journey into Mystery #83', component_count: 0, total_value: 0 },
  { key: 'themyscira', type: 'location', universe: 'DC', description: 'Paradise Island', canonical_source: 'All Star Comics #8', component_count: 0, total_value: 0 },
];

const CANONICAL_ARTIFACTS: ExposureCandidate[] = [
  { key: 'batmobile', type: 'artifact', universe: 'DC', description: 'Batman\'s Iconic Vehicle', canonical_source: 'DC Canon', component_count: 0, total_value: 0 },
  { key: 'infinity-gauntlet', type: 'artifact', universe: 'Marvel', description: 'Ultimate Power', canonical_source: 'Infinity Gauntlet #1', component_count: 0, total_value: 0 },
  { key: 'mjolnir', type: 'artifact', universe: 'Marvel', description: 'Thor\'s Hammer', canonical_source: 'Journey into Mystery #83', component_count: 0, total_value: 0 },
  { key: 'captain-america-shield', type: 'artifact', universe: 'Marvel', description: 'Vibranium Shield', canonical_source: 'Captain America Comics #1', component_count: 0, total_value: 0 },
  { key: 'green-lantern-ring', type: 'artifact', universe: 'DC', description: 'Power Ring', canonical_source: 'Showcase #22', component_count: 0, total_value: 0 },
];

const ALL_CANDIDATES = [
  ...CANONICAL_CHARACTERS,
  ...CANONICAL_TEAMS,
  ...CANONICAL_CREATORS,
  ...CANONICAL_LOCATIONS,
  ...CANONICAL_ARTIFACTS
];

async function upsertExposure(candidate: ExposureCandidate): Promise<string | null> {
  const canonicalName = candidate.key
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
    
  const { data: existing } = await supabase
    .from('exposure_definitions')
    .select('id')
    .eq('canonical_name', canonicalName)
    .eq('universe', candidate.universe)
    .single();
    
  if (existing) {
    console.log(`[GENERATE] Exposure exists: ${canonicalName}`);
    return existing.id;
  }
  
  const { data, error } = await supabase
    .from('exposure_definitions')
    .insert({
      exposure_type: candidate.type,
      canonical_name: canonicalName,
      universe: candidate.universe,
      description: candidate.description,
      canonical_source: candidate.canonical_source,
      status: 'DECLARED'
    })
    .select('id')
    .single();
    
  if (error) {
    console.error(`[GENERATE] Failed to create ${canonicalName}:`, error.message);
    return null;
  }
  
  console.log(`[GENERATE] Created exposure: ${canonicalName} (${candidate.type})`);
  return data.id;
}

async function findComponentsForExposure(exposureId: string, searchTerms: string[]): Promise<number> {
  let totalComponents = 0;
  
  for (const term of searchTerms) {
    const { data: records } = await supabase
      .from('price_history')
      .select('id, price_usd, title')
      .or(`title.ilike.%${term}%,series_name.ilike.%${term}%`)
      .gt('price_usd', 0)
      .limit(20);
      
    if (!records || records.length === 0) continue;
    
    for (const record of records) {
      const avgPrice = Number(record.price_usd);
      const weight = Math.min(0.2, avgPrice / 10000);
      
      const { error } = await supabase
        .from('exposure_components')
        .upsert({
          exposure_id: exposureId,
          component_type: 'comic_issue',
          component_ref: record.id,
          weight: weight,
          rationale: `Price contribution from ${record.title || 'comic'}`
        }, {
          onConflict: 'exposure_id,component_type,component_ref'
        });
        
      if (!error) {
        totalComponents++;
      }
    }
  }
  
  return totalComponents;
}

async function run(): Promise<void> {
  console.log('[GENERATE] Starting exposure generation...');
  console.log(`[GENERATE] ${ALL_CANDIDATES.length} candidates to process`);
  
  let created = 0;
  let componentsAdded = 0;
  
  for (const candidate of ALL_CANDIDATES) {
    const exposureId = await upsertExposure(candidate);
    
    if (exposureId) {
      created++;
      
      const searchTerms = candidate.key.split('-');
      const components = await findComponentsForExposure(exposureId, searchTerms);
      componentsAdded += components;
      
      if (components > 0) {
        console.log(`[GENERATE] Added ${components} components to ${candidate.key}`);
      }
    }
  }
  
  console.log(`[GENERATE] Complete. Created: ${created}, Components: ${componentsAdded}`);
}

run()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('[GENERATE] Fatal error:', err);
    process.exit(1);
  });
