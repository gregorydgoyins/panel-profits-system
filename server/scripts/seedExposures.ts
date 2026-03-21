/**
 * EXPOSURE SEEDING SCRIPT
 * Panel Profits Intelligence Bureau
 * 
 * This script seeds the 10 canonical exposure definitions into Supabase.
 * Run with: npx tsx server/scripts/seedExposures.ts
 * 
 * PREREQUISITES:
 * 1. Run the SQL migration (server/migrations/001_exposure_layer.sql) in Supabase first
 * 2. Ensure VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing Supabase credentials');
  console.error('   Required: VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// 10 Canonical Exposure Definitions (from the architectural guidance)
const CANONICAL_EXPOSURES = [
  {
    exposure_type: 'character',
    canonical_name: 'Batman',
    universe: 'DC',
    description: 'Bruce Wayne. Core DC character with continuous publication since 1939, extensive media adaptations, and sustained licensing revenue.',
    canonical_source: 'DC Canon / Detective Comics #27',
    status: 'DECLARED'
  },
  {
    exposure_type: 'character',
    canonical_name: 'Superman',
    universe: 'DC',
    description: 'Kal-El / Clark Kent. Foundational superhero with global cultural and licensing footprint.',
    canonical_source: 'DC Canon / Action Comics #1',
    status: 'DECLARED'
  },
  {
    exposure_type: 'character',
    canonical_name: 'Spider-Man',
    universe: 'Marvel',
    description: 'Peter Parker. Marvel\'s highest liquidity character asset with deep comic, film, and merchandising exposure.',
    canonical_source: 'Marvel Canon / Amazing Fantasy #15',
    status: 'DECLARED'
  },
  {
    exposure_type: 'team',
    canonical_name: 'Avengers',
    universe: 'Marvel',
    description: 'Composite team exposure representing aggregated value of core Avengers members and team-based storylines.',
    canonical_source: 'Marvel Canon / Avengers #1',
    status: 'DECLARED'
  },
  {
    exposure_type: 'team',
    canonical_name: 'Justice League',
    universe: 'DC',
    description: 'Composite exposure of DC\'s primary hero coalition including Superman, Batman, Wonder Woman, and others.',
    canonical_source: 'DC Canon / Justice League of America #1',
    status: 'DECLARED'
  },
  {
    exposure_type: 'location',
    canonical_name: 'Gotham City',
    universe: 'DC',
    description: 'Fictional city strongly linked to Batman narratives, villains, and multiple story arcs across media.',
    canonical_source: 'DC Canon',
    status: 'DECLARED'
  },
  {
    exposure_type: 'location',
    canonical_name: 'Metropolis',
    universe: 'DC',
    description: 'Primary setting for Superman narratives and related storylines.',
    canonical_source: 'DC Canon',
    status: 'DECLARED'
  },
  {
    exposure_type: 'location',
    canonical_name: 'Wakanda',
    universe: 'Marvel',
    description: 'Fictional nation tied to Black Panther with strong modern media impact.',
    canonical_source: 'Marvel Canon / Fantastic Four #52',
    status: 'DECLARED'
  },
  {
    exposure_type: 'artifact',
    canonical_name: 'Batmobile',
    universe: 'DC',
    description: 'Iconic vehicle associated with Batman, appearing across comics, film, and merchandising.',
    canonical_source: 'DC Canon',
    status: 'DECLARED'
  },
  {
    exposure_type: 'artifact',
    canonical_name: 'Infinity Gauntlet',
    universe: 'Marvel',
    description: 'Central artifact tied to major crossover events and cinematic adaptations.',
    canonical_source: 'Marvel Canon / Thanos Quest',
    status: 'DECLARED'
  },
  // ============================================================================
  // PHASE 2: NEW EXPOSURES - Canon Enforcement Directive
  // Teams, Villains, Creators - required by directive
  // ============================================================================
  
  // TEAMS
  {
    exposure_type: 'team',
    canonical_name: 'X-Men',
    universe: 'Marvel',
    description: 'Mutant superhero team. Core Marvel property with extensive publication history since 1963, media adaptations, and cultural significance.',
    canonical_source: 'Marvel Canon / X-Men #1 (1963)',
    status: 'DECLARED'
  },
  {
    exposure_type: 'team',
    canonical_name: 'Fantastic Four',
    universe: 'Marvel',
    description: 'Marvel\'s first family. Foundational Marvel Age property that launched the modern superhero era.',
    canonical_source: 'Marvel Canon / Fantastic Four #1 (1961)',
    status: 'DECLARED'
  },
  {
    exposure_type: 'team',
    canonical_name: 'Sinister Six',
    universe: 'Marvel',
    description: 'Spider-Man\'s primary villain team. Coalition of iconic Spider-Man rogues gallery members.',
    canonical_source: 'Marvel Canon / Amazing Spider-Man Annual #1',
    status: 'DECLARED'
  },
  
  // VILLAINS
  {
    exposure_type: 'character',
    canonical_name: 'Joker',
    universe: 'DC',
    description: 'Batman\'s arch-nemesis. Most iconic comic book villain with extensive solo publications and media adaptations.',
    canonical_source: 'DC Canon / Batman #1 (1940)',
    status: 'DECLARED'
  },
  {
    exposure_type: 'character',
    canonical_name: 'Magneto',
    universe: 'Marvel',
    description: 'Master of magnetism. X-Men\'s primary antagonist with complex anti-hero arc and Holocaust survivor backstory.',
    canonical_source: 'Marvel Canon / X-Men #1 (1963)',
    status: 'DECLARED'
  },
  {
    exposure_type: 'character',
    canonical_name: 'Lex Luthor',
    universe: 'DC',
    description: 'Superman\'s arch-nemesis. Genius billionaire representing human opposition to superhuman power.',
    canonical_source: 'DC Canon / Action Comics #23 (1940)',
    status: 'DECLARED'
  },
  
  // CREATORS
  {
    exposure_type: 'creator',
    canonical_name: 'Jack Kirby',
    universe: 'Marvel',
    description: 'The King. Co-creator of Captain America, Fantastic Four, X-Men, Thor, Iron Man, Hulk, Black Panther, and the DC Fourth World.',
    canonical_source: 'Industry Canon',
    status: 'DECLARED'
  },
  {
    exposure_type: 'creator',
    canonical_name: 'Neal Adams',
    universe: 'DC',
    description: 'Definitive Batman artist. Revolutionized comic book art in the 1970s with realistic, dynamic style.',
    canonical_source: 'Industry Canon',
    status: 'DECLARED'
  },
  {
    exposure_type: 'creator',
    canonical_name: 'Frank Miller',
    universe: 'DC',
    description: 'Dark Knight architect. Creator of The Dark Knight Returns, Batman: Year One, Sin City, and definitive Daredevil run.',
    canonical_source: 'Industry Canon',
    status: 'DECLARED'
  }
];

async function seedExposures() {
  console.log('🚀 Starting canonical exposure seeding...\n');
  
  // Check if table exists first
  const { error: tableError } = await supabase
    .from('exposure_definitions')
    .select('id')
    .limit(1);
  
  if (tableError) {
    console.error('❌ exposure_definitions table not found');
    console.error('   Run the migration first: server/migrations/001_exposure_layer.sql');
    console.error('   Error:', tableError.message);
    process.exit(1);
  }
  
  let inserted = 0;
  let skipped = 0;
  
  for (const exposure of CANONICAL_EXPOSURES) {
    // Check if already exists
    const { data: existing } = await supabase
      .from('exposure_definitions')
      .select('id, status')
      .eq('canonical_name', exposure.canonical_name)
      .eq('universe', exposure.universe)
      .single();
    
    if (existing) {
      console.log(`⏭️  ${exposure.canonical_name} (${exposure.universe}) already exists [${existing.status}]`);
      skipped++;
      continue;
    }
    
    const { data, error } = await supabase
      .from('exposure_definitions')
      .insert(exposure)
      .select()
      .single();
    
    if (error) {
      console.error(`❌ Failed to insert ${exposure.canonical_name}:`, error.message);
      continue;
    }
    
    console.log(`✅ Inserted: ${exposure.canonical_name} (${exposure.universe}) [${exposure.exposure_type}]`);
    inserted++;
  }
  
  console.log('\n📊 Seeding Summary:');
  console.log(`   Inserted: ${inserted}`);
  console.log(`   Skipped:  ${skipped}`);
  console.log(`   Total:    ${CANONICAL_EXPOSURES.length}`);
  
  // Show current state
  const { data: all } = await supabase
    .from('exposure_definitions')
    .select('canonical_name, universe, exposure_type, status')
    .order('canonical_name');
  
  if (all && all.length > 0) {
    console.log('\n📋 Current Exposure Definitions:');
    console.log('   ' + '-'.repeat(60));
    for (const exp of all) {
      console.log(`   ${exp.canonical_name.padEnd(20)} ${exp.universe.padEnd(12)} ${exp.exposure_type.padEnd(12)} [${exp.status}]`);
    }
  }
  
  console.log('\n✨ Done!');
}

seedExposures().catch(console.error);
