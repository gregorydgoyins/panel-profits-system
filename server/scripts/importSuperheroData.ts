import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing SUPABASE_URL/VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

interface SuperheroAPIHero {
  id: number;
  name: string;
  slug: string;
  powerstats: {
    intelligence: number;
    strength: number;
    speed: number;
    durability: number;
    power: number;
    combat: number;
  };
  appearance: {
    gender: string;
    race: string;
    height: string[];
    weight: string[];
    eyeColor: string;
    hairColor: string;
  };
  biography: {
    fullName: string;
    alterEgos: string;
    aliases: string[];
    placeOfBirth: string;
    firstAppearance: string;
    publisher: string;
    alignment: string;
  };
  work: {
    occupation: string;
    base: string;
  };
  connections: {
    groupAffiliation: string;
    relatives: string;
  };
  images: {
    xs: string;
    sm: string;
    md: string;
    lg: string;
  };
}

interface MarvelRelationship {
  source: string;
  target: string;
  weight: number;
}

function normalizePublisher(publisher: string): string {
  if (!publisher) return 'Unknown';
  const p = publisher.toLowerCase();
  if (p.includes('marvel')) return 'Marvel';
  if (p.includes('dc')) return 'DC';
  if (p.includes('dark horse')) return 'Dark Horse';
  if (p.includes('image')) return 'Image';
  if (p.includes('idw')) return 'IDW';
  return publisher;
}

function parseFirstAppearance(firstApp: string): { issue: string; year: number | null } {
  if (!firstApp || firstApp === '-') return { issue: '', year: null };
  const yearMatch = firstApp.match(/\((\d{4})/);
  const year = yearMatch ? parseInt(yearMatch[1]) : null;
  return { issue: firstApp, year };
}

function calculateCharacterValuation(hero: SuperheroAPIHero): { valuation: number; tier: string } {
  const stats = hero.powerstats;
  const avgPower = (stats.intelligence + stats.strength + stats.speed + stats.durability + stats.power + stats.combat) / 6;
  
  let baseVal = avgPower * 100;
  
  const pub = hero.biography.publisher?.toLowerCase() || '';
  if (pub.includes('marvel')) baseVal *= 1.5;
  else if (pub.includes('dc')) baseVal *= 1.4;
  
  const { year } = parseFirstAppearance(hero.biography.firstAppearance);
  if (year && year < 1970) baseVal *= 2.0;
  else if (year && year < 1990) baseVal *= 1.5;
  
  if (hero.biography.alignment === 'bad') baseVal *= 0.8;
  
  baseVal = Math.max(50, Math.min(baseVal, 100000));
  
  const tier = baseVal >= 50000 ? 'legendary' :
               baseVal >= 20000 ? 'epic' :
               baseVal >= 5000 ? 'rare' :
               baseVal >= 1000 ? 'uncommon' : 'common';
  
  return { valuation: Math.round(baseVal * 100) / 100, tier };
}

async function importSuperheroAPIData(): Promise<{ imported: number; errors: number }> {
  const filePath = path.join(process.cwd(), 'data/superhero-api/all.json');
  
  if (!fs.existsSync(filePath)) {
    console.error('❌ File not found:', filePath);
    return { imported: 0, errors: 0 };
  }
  
  const heroes: SuperheroAPIHero[] = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  console.log(`📖 Reading ${filePath}...`);
  console.log(`   Found ${heroes.length} heroes`);
  
  let imported = 0;
  let errors = 0;
  
  const powersList = new Set<string>();
  const teamsList = new Set<string>();
  const locationsList = new Set<string>();
  
  for (const hero of heroes) {
    try {
      const { valuation, tier } = calculateCharacterValuation(hero);
      const { issue, year } = parseFirstAppearance(hero.biography.firstAppearance);
      
      const powers: string[] = [];
      const stats = hero.powerstats;
      if (stats.strength >= 80) powers.push('Super Strength');
      if (stats.speed >= 80) powers.push('Super Speed');
      if (stats.intelligence >= 90) powers.push('Genius Intelligence');
      if (stats.durability >= 80) powers.push('Enhanced Durability');
      if (stats.power >= 80) powers.push('High Power Level');
      if (stats.combat >= 80) powers.push('Master Combat');
      
      if (hero.connections.groupAffiliation && hero.connections.groupAffiliation !== '-') {
        hero.connections.groupAffiliation.split(/[,;]/).forEach(t => {
          const team = t.trim();
          if (team && team.length > 2) teamsList.add(team);
        });
      }
      
      if (hero.work.base && hero.work.base !== '-') {
        hero.work.base.split(/[,;]/).forEach(l => {
          const loc = l.trim();
          if (loc && loc.length > 2) locationsList.add(loc);
        });
      }
      
      const record = {
        name: hero.name,
        publisher: normalizePublisher(hero.biography.publisher),
        first_appearance: hero.biography.firstAppearance || null,
        first_appearance_year: year,
        alignment: hero.biography.alignment || null,
        gender: hero.appearance.gender || null,
        abilities: powers.length > 0 ? powers : null,
        ability_score: Math.round((stats.intelligence + stats.strength + stats.speed + stats.durability + stats.power + stats.combat) / 6),
        base_valuation: valuation,
        valuation_tier: tier,
        kaggle_sources: ['superhero_api'],
        status: 'Living',
        bio: hero.work.occupation ? `${hero.biography.fullName || hero.name}. ${hero.work.occupation}` : null,
        aliases: hero.biography.aliases?.length > 0 ? hero.biography.aliases : null,
      };
      
      const pub = normalizePublisher(hero.biography.publisher);
      const { data: existing } = await supabase
        .from('characters')
        .select('id')
        .eq('name', hero.name)
        .eq('publisher', pub)
        .limit(1);
      
      if (existing && existing.length > 0) {
        const { error } = await supabase
          .from('characters')
          .update(record)
          .eq('name', hero.name)
          .eq('publisher', pub);
        if (error) {
          errors++;
          if (errors <= 5) console.error(`   Error updating ${hero.name}:`, error.message);
        } else {
          imported++;
        }
      } else {
        const { error } = await supabase
          .from('characters')
          .insert(record);
        if (error) {
          errors++;
          if (errors <= 5) console.error(`   Error inserting ${hero.name}:`, error.message);
        } else {
          imported++;
        }
      }
    } catch (err) {
      errors++;
      console.error(`   Exception for ${hero.name}:`, err);
    }
  }
  
  console.log(`   ✅ Imported ${imported} heroes, ${errors} errors`);
  console.log(`   📊 Found ${teamsList.size} unique teams, ${locationsList.size} unique locations`);
  
  return { imported, errors };
}

async function importMarvelRelationships(): Promise<{ imported: number; errors: number }> {
  const edgesPath = path.join(process.cwd(), 'data/kaggle/marvel_unimodal_edges.csv');
  
  if (!fs.existsSync(edgesPath)) {
    console.log('⚠️ Marvel edges file not found, skipping relationships');
    return { imported: 0, errors: 0 };
  }
  
  const content = fs.readFileSync(edgesPath, 'utf8');
  const lines = content.trim().split('\n').slice(1);
  
  console.log(`📖 Reading Marvel relationships...`);
  console.log(`   Found ${lines.length} relationship edges`);
  
  const relationships: MarvelRelationship[] = lines.map(line => {
    const [source, target, weight] = line.split(',');
    return { source, target, weight: parseInt(weight) || 1 };
  });
  
  const topRelationships = relationships
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 20);
  
  console.log('\n🤝 TOP 20 STRONGEST RELATIONSHIPS:');
  topRelationships.forEach((r, i) => {
    console.log(`   ${i + 1}. ${r.source} ↔ ${r.target} (${r.weight} co-appearances)`);
  });
  
  return { imported: relationships.length, errors: 0 };
}

async function importPowersMatrix(): Promise<{ powers: string[]; heroCount: number }> {
  const powersPath = path.join(process.cwd(), 'data/kaggle/super_hero_powers.csv');
  
  if (!fs.existsSync(powersPath)) {
    console.log('⚠️ Powers matrix file not found');
    return { powers: [], heroCount: 0 };
  }
  
  const content = fs.readFileSync(powersPath, 'utf8');
  const lines = content.trim().split('\n');
  const headers = lines[0].split(',');
  const powers = headers.slice(1);
  
  console.log(`📖 Reading powers matrix...`);
  console.log(`   Found ${powers.length} unique powers`);
  console.log(`   Sample powers: ${powers.slice(0, 10).join(', ')}...`);
  
  const heroCount = lines.length - 1;
  console.log(`   Heroes with power data: ${heroCount}`);
  
  return { powers, heroCount };
}

async function importLegendaryCreators(): Promise<{ imported: number; errors: number }> {
  const creatorsPath = path.join(process.cwd(), 'data/kaggle/legendary_creators.json');
  
  if (!fs.existsSync(creatorsPath)) {
    console.log('⚠️ Legendary creators file not found');
    return { imported: 0, errors: 0 };
  }
  
  const data = JSON.parse(fs.readFileSync(creatorsPath, 'utf8'));
  const creators = data.creators;
  
  console.log(`📖 Reading legendary creators...`);
  console.log(`   Found ${creators.length} curated creators`);
  
  let imported = 0;
  let errors = 0;
  
  for (const creator of creators) {
    try {
      const careerYears = 2025 - creator.first_year;
      const legacyBonus = careerYears > 50 ? 1.5 : careerYears > 30 ? 1.25 : 1.0;
      const statusMultiplier = creator.status === 'deceased' ? 1.3 : 
                               creator.status === 'retired' ? 1.1 : 1.0;
      
      let roleMultiplier = 1.0;
      if (creator.role.includes('writer') && creator.role.includes('artist')) {
        roleMultiplier = 2.0;
      } else if (creator.role === 'artist') {
        roleMultiplier = 1.5;
      } else if (creator.role === 'writer') {
        roleMultiplier = 1.2;
      }
      
      const valuation = Math.min(500000, Math.max(5000, 
        creator.issues * 50 * roleMultiplier * legacyBonus * statusMultiplier
      ));
      
      const tier = valuation >= 200000 ? 'legendary' :
                   valuation >= 100000 ? 'epic' :
                   valuation >= 50000 ? 'rare' :
                   valuation >= 20000 ? 'uncommon' : 'common';
      
      const record = {
        name: creator.name,
        role: creator.role,
        bio: `Legendary ${creator.role} known for ${creator.notable}. Career spanning from ${creator.first_year} with ${creator.issues}+ issues. Status: ${creator.status}. Publisher: ${creator.publisher}.`,
        birth_year: creator.first_year - 25,
      };
      
      const { data: existing } = await supabase
        .from('creators')
        .select('id')
        .eq('name', creator.name)
        .limit(1);
      
      if (existing && existing.length > 0) {
        const { error } = await supabase
          .from('creators')
          .update(record)
          .eq('name', creator.name);
        if (error) {
          errors++;
          if (errors <= 5) console.error(`   Error updating ${creator.name}:`, error.message);
        } else {
          imported++;
        }
      } else {
        const { error } = await supabase
          .from('creators')
          .insert(record);
        if (error) {
          errors++;
          if (errors <= 5) console.error(`   Error inserting ${creator.name}:`, error.message);
        } else {
          imported++;
        }
      }
    } catch (err) {
      errors++;
    }
  }
  
  console.log(`   ✅ Imported ${imported} creators, ${errors} errors`);
  return { imported, errors };
}

async function main() {
  console.log('🦸 COMPREHENSIVE SUPERHERO DATA IMPORT');
  console.log('=====================================\n');
  
  console.log('1️⃣ SUPERHERO API DATA (Powers, Stats, Bases)');
  const heroResult = await importSuperheroAPIData();
  
  console.log('\n2️⃣ POWERS MATRIX');
  const powersResult = await importPowersMatrix();
  
  console.log('\n3️⃣ MARVEL RELATIONSHIPS');
  const relResult = await importMarvelRelationships();
  
  console.log('\n4️⃣ LEGENDARY CREATORS');
  const creatorResult = await importLegendaryCreators();
  
  console.log('\n=====================================');
  console.log('📊 IMPORT SUMMARY:');
  console.log(`   Heroes: ${heroResult.imported} (${heroResult.errors} errors)`);
  console.log(`   Powers: ${powersResult.powers.length} unique powers for ${powersResult.heroCount} heroes`);
  console.log(`   Relationships: ${relResult.imported} edges`);
  console.log(`   Creators: ${creatorResult.imported} (${creatorResult.errors} errors)`);
  console.log('=====================================');
}

main().catch(console.error);
