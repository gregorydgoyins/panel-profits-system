import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';

const supabaseUrl = process.env.VITE_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

const DATA_DIR = path.join(process.cwd(), 'data');

function parseCSV(content: string): Record<string, string>[] {
  const lines = content.split('\n').filter(l => l.trim());
  if (lines.length < 2) return [];
  
  const headers = lines[0].split(',').map(h => h.replace(/^"|"$/g, '').trim());
  const rows: Record<string, string>[] = [];
  
  for (let i = 1; i < lines.length; i++) {
    const values: string[] = [];
    let current = '';
    let inQuotes = false;
    
    for (const char of lines[i]) {
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        values.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    values.push(current.trim());
    
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = values[idx] || '';
    });
    rows.push(row);
  }
  return rows;
}

function normalizePublisher(pub: string | null): string {
  if (!pub) return 'Independent';
  const p = pub.toLowerCase().trim();
  if (p.includes('marvel')) return 'Marvel';
  if (p.includes('dc')) return 'DC';
  if (p.includes('image')) return 'Image';
  if (p.includes('dark horse')) return 'Dark Horse';
  if (p.includes('idw')) return 'IDW';
  if (p.includes('valiant')) return 'Valiant';
  if (p.includes('boom')) return 'Boom! Studios';
  return pub;
}

function calculateTier(total: number): string {
  if (total >= 500) return 'S';
  if (total >= 400) return 'A';
  if (total >= 300) return 'B';
  if (total >= 200) return 'C';
  if (total >= 100) return 'D';
  return 'F';
}

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

async function batchInsert(table: string, records: any[], batchSize = 50) {
  let inserted = 0;
  let errors = 0;
  
  for (let i = 0; i < records.length; i += batchSize) {
    const batch = records.slice(i, i + batchSize);
    const { error } = await supabase.from(table).insert(batch);
    if (error) {
      errors += batch.length;
      if (errors <= 5) console.error(`   Batch error:`, error.message);
    } else {
      inserted += batch.length;
    }
    if ((i + batchSize) % 500 === 0) {
      process.stdout.write(`\r   Progress: ${Math.min(i + batchSize, records.length)}/${records.length}`);
    }
  }
  console.log(`\r   ✅ Inserted ${inserted}, ${errors} errors                    `);
  return { inserted, errors };
}

async function clearTable(table: string) {
  const { error } = await supabase.from(table).delete().neq('id', '___impossible___');
  if (error) {
    const { error: err2 } = await supabase.from(table).delete().gte('created_at', '1900-01-01');
    if (err2) {
      console.error(`   Could not clear ${table}:`, err2.message);
    } else {
      console.log(`   Cleared ${table}`);
    }
  } else {
    console.log(`   Cleared ${table}`);
  }
}

async function importCharacters() {
  console.log('\n📦 IMPORTING CHARACTERS...');
  
  await clearTable('characters');
  
  const superheroApi = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'superhero-api/all.json'), 'utf-8'));
  const superheroDataset = parseCSV(fs.readFileSync(path.join(DATA_DIR, 'kaggle/SuperheroDataset.csv'), 'utf-8'));
  const marvelWikia = parseCSV(fs.readFileSync(path.join(DATA_DIR, 'kaggle/marvel-wikia-data.csv'), 'utf-8'));
  const dcWikia = parseCSV(fs.readFileSync(path.join(DATA_DIR, 'kaggle/dc-wikia-data.csv'), 'utf-8'));
  
  const characterMap = new Map<string, any>();
  
  for (const hero of superheroApi) {
    const stats = hero.powerstats || {};
    const intel = parseInt(stats.intelligence) || 0;
    const str = parseInt(stats.strength) || 0;
    const spd = parseInt(stats.speed) || 0;
    const dur = parseInt(stats.durability) || 0;
    const pow = parseInt(stats.power) || 0;
    const cbt = parseInt(stats.combat) || 0;
    const total = intel + str + spd + dur + pow + cbt;
    
    const pub = normalizePublisher(hero.biography?.publisher);
    const key = `${hero.name}|${pub}`;
    
    characterMap.set(key, {
      name: hero.name,
      slug: slugify(hero.name),
      publisher: pub,
      universe: pub === 'Marvel' ? 'Marvel-616' : pub === 'DC' ? 'DC-Prime' : null,
      first_appearance: hero.biography?.firstAppearance || null,
      alignment: hero.biography?.alignment === 'good' ? 'hero' : 
                 hero.biography?.alignment === 'bad' ? 'villain' : 'neutral',
      ability_score: total,
      valuation_tier: calculateTier(total),
      base_valuation: total * 10,
      bio: hero.work?.occupation ? { occupation: hero.work.occupation, fullName: hero.biography?.fullName } : null,
      aliases: hero.biography?.aliases?.filter((a: string) => a !== '-') || null,
      abilities: { intelligence: intel, strength: str, speed: spd, durability: dur, power: pow, combat: cbt },
      status: hero.biography?.alignment === 'good' ? 'active' : 'active',
      gender: hero.appearance?.gender || null,
    });
  }
  
  for (const row of superheroDataset) {
    const intel = parseInt(row.Intelligence) || 0;
    const str = parseInt(row.Strength) || 0;
    const spd = parseInt(row.Speed) || 0;
    const dur = parseInt(row.Durability) || 0;
    const pow = parseInt(row.Power) || 0;
    const cbt = parseInt(row.Combat) || 0;
    const total = intel + str + spd + dur + pow + cbt;
    
    const pub = normalizePublisher(row['Team Affiliation']?.includes('DC') ? 'DC' : 
                                    row['Team Affiliation']?.includes('Marvel') ? 'Marvel' : null);
    const key = `${row.Name}|${pub}`;
    
    if (!characterMap.has(key) && row.Name) {
      characterMap.set(key, {
        name: row.Name,
        slug: slugify(row.Name),
        publisher: pub,
        universe: pub === 'Marvel' ? 'Marvel-616' : pub === 'DC' ? 'DC-Prime' : null,
        first_appearance: row['First appearance'] || null,
        alignment: row.Alignment === 'good' ? 'hero' : row.Alignment === 'bad' ? 'villain' : 'neutral',
        ability_score: total,
        valuation_tier: calculateTier(total),
        base_valuation: total * 10,
        bio: row.Occupation ? { occupation: row.Occupation } : null,
        aliases: row.Aliases ? row.Aliases.split(/[,;]/).map((a: string) => a.trim()).filter((a: string) => a) : null,
        abilities: { intelligence: intel, strength: str, speed: spd, durability: dur, power: pow, combat: cbt },
        status: 'active',
        gender: row.Gender || null,
      });
    }
  }
  
  for (const row of marvelWikia) {
    const name = row.name?.replace(/\s*\(.*\)$/, '').trim();
    if (!name) continue;
    const key = `${name}|Marvel`;
    if (!characterMap.has(key)) {
      const appearances = parseInt(row.APPEARANCES) || 0;
      characterMap.set(key, {
        name: name,
        slug: slugify(name),
        publisher: 'Marvel',
        universe: 'Marvel-616',
        first_appearance: row['FIRST APPEARANCE'] || null,
        first_appearance_year: parseInt(row.Year) || null,
        alignment: row.ALIGN === 'Good Characters' ? 'hero' : 
                   row.ALIGN === 'Bad Characters' ? 'villain' : 'neutral',
        total_appearances: appearances,
        ability_score: Math.min(appearances, 600),
        valuation_tier: calculateTier(Math.min(appearances, 600)),
        base_valuation: appearances * 5,
        status: row.ALIVE === 'Living Characters' ? 'active' : 'deceased',
        gender: row.SEX === 'Male Characters' ? 'Male' : row.SEX === 'Female Characters' ? 'Female' : null,
      });
    }
  }
  
  for (const row of dcWikia) {
    const name = row.name?.replace(/\s*\(.*\)$/, '').trim();
    if (!name) continue;
    const key = `${name}|DC`;
    if (!characterMap.has(key)) {
      const appearances = parseInt(row.APPEARANCES) || 0;
      characterMap.set(key, {
        name: name,
        slug: slugify(name),
        publisher: 'DC',
        universe: 'DC-Prime',
        first_appearance: row['FIRST APPEARANCE'] || null,
        first_appearance_year: parseInt(row.YEAR) || null,
        alignment: row.ALIGN === 'Good Characters' ? 'hero' : 
                   row.ALIGN === 'Bad Characters' ? 'villain' : 'neutral',
        total_appearances: appearances,
        ability_score: Math.min(appearances, 600),
        valuation_tier: calculateTier(Math.min(appearances, 600)),
        base_valuation: appearances * 5,
        status: row.ALIVE === 'Living Characters' ? 'active' : 'deceased',
        gender: row.SEX === 'Male Characters' ? 'Male' : row.SEX === 'Female Characters' ? 'Female' : null,
      });
    }
  }
  
  console.log(`   Found ${characterMap.size} unique characters`);
  const records = Array.from(characterMap.values());
  await batchInsert('characters', records);
}

async function importCreators() {
  console.log('\n🎨 IMPORTING CREATORS...');
  
  await clearTable('creators');
  
  const legendaryFile = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'kaggle/legendary_creators.json'), 'utf-8'));
  const legendaryCreators = legendaryFile.creators || [];
  const superheroDataset = parseCSV(fs.readFileSync(path.join(DATA_DIR, 'kaggle/SuperheroDataset.csv'), 'utf-8'));
  
  const creatorMap = new Map<string, any>();
  
  for (const c of legendaryCreators) {
    creatorMap.set(c.name, {
      name: c.name,
      role: c.role || 'Writer/Artist',
      bio: `${c.name} - ${c.role}. Known for ${c.notable}. ${c.issues || 0}+ issues. Publisher: ${c.publisher}. Status: ${c.status}.`,
      birth_year: c.first_year ? c.first_year - 25 : null,
    });
  }
  
  for (const row of superheroDataset) {
    if (row.Creator && row.Creator.trim()) {
      const creators = row.Creator.split(/[,;&]/).map((c: string) => c.trim()).filter((c: string) => c && c.length > 2);
      for (const name of creators) {
        if (!creatorMap.has(name)) {
          creatorMap.set(name, {
            name: name,
            role: 'Writer/Artist',
            bio: `Creator of ${row.Name}`,
            birth_year: null,
          });
        }
      }
    }
  }
  
  console.log(`   Found ${creatorMap.size} unique creators`);
  const records = Array.from(creatorMap.values());
  await batchInsert('creators', records);
}

async function importTeams() {
  console.log('\n👥 IMPORTING TEAMS...');
  
  await clearTable('teams');
  
  const superheroApi = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'superhero-api/all.json'), 'utf-8'));
  
  const teamSet = new Set<string>();
  for (const hero of superheroApi) {
    if (hero.connections?.groupAffiliation) {
      const teams = hero.connections.groupAffiliation.split(/[,;]/).map((t: string) => t.trim()).filter((t: string) => t.length > 2);
      teams.forEach((t: string) => teamSet.add(t));
    }
  }
  
  console.log(`   Found ${teamSet.size} unique teams`);
  
  const teamRecords = Array.from(teamSet).slice(0, 500).map(name => ({
    name: name,
    slug: slugify(name),
    universe: name.includes('Avengers') || name.includes('X-Men') || name.includes('Fantastic') ? 'Marvel-616' :
              name.includes('Justice') || name.includes('Batman') || name.includes('Teen Titans') ? 'DC-Prime' : null,
    kind: 'team',
    source: 'superhero-api',
  }));
  
  await batchInsert('teams', teamRecords);
}

async function importDerivativeAssets() {
  console.log('\n💎 IMPORTING DERIVATIVE ASSETS...');
  
  const { data: characters } = await supabase.from('characters').select('id, name, publisher, ability_score, valuation_tier');
  const { data: teams } = await supabase.from('teams').select('id, name, universe');
  const { data: creators } = await supabase.from('creators').select('id, name, role');
  
  if (!characters || !teams || !creators) {
    console.log('   No base data to create derivatives');
    return;
  }
  
  console.log(`   Characters: ${characters.length}, Teams: ${teams.length}, Creators: ${creators.length}`);
  
  const topCharacters = characters
    .filter(c => c.ability_score && c.ability_score > 200)
    .sort((a, b) => (b.ability_score || 0) - (a.ability_score || 0))
    .slice(0, 100);
  
  console.log(`   Creating derivative assets for top ${topCharacters.length} characters...`);
  
  await clearTable('derivative_assets');
  
  const derivatives: any[] = [];
  let counter = 1;
  
  for (const char of topCharacters) {
    const symbol = `CHR-${char.name.substring(0, 4).toUpperCase().replace(/[^A-Z]/g, '')}${counter}`;
    derivatives.push({
      id: `deriv-char-${counter}`,
      asset_symbol: symbol,
      asset_name: `${char.name} Stock`,
      asset_type: 'character_stock',
      base_character_id: char.id,
      base_character_name: char.name,
      significance_score: (char.ability_score || 100) / 100,
      relationship_strength: 1.0,
      cultural_impact: (char.ability_score || 100) / 200,
      media_momentum: 0.5,
      tradeable: true,
      liquidity_score: 0.8,
    });
    counter++;
  }
  
  for (const team of teams.slice(0, 50)) {
    const symbol = `ETF-${team.name.substring(0, 4).toUpperCase().replace(/[^A-Z]/g, '')}${counter}`;
    derivatives.push({
      id: `deriv-team-${counter}`,
      asset_symbol: symbol,
      asset_name: `${team.name} ETF`,
      asset_type: 'team_etf',
      base_character_id: team.id,
      base_character_name: team.name,
      significance_score: 0.7,
      relationship_strength: 0.9,
      cultural_impact: 0.6,
      media_momentum: 0.5,
      tradeable: true,
      liquidity_score: 0.6,
    });
    counter++;
  }
  
  for (const creator of creators.slice(0, 50)) {
    const symbol = `CRT-${creator.name.substring(0, 4).toUpperCase().replace(/[^A-Z]/g, '')}${counter}`;
    derivatives.push({
      id: `deriv-creator-${counter}`,
      asset_symbol: symbol,
      asset_name: `${creator.name} Creator Stock`,
      asset_type: 'creator_stock',
      base_character_id: creator.id,
      base_character_name: creator.name,
      significance_score: 0.8,
      relationship_strength: 0.7,
      cultural_impact: 0.9,
      media_momentum: 0.4,
      tradeable: true,
      liquidity_score: 0.5,
    });
    counter++;
  }
  
  await batchInsert('derivative_assets', derivatives);
}

async function main() {
  console.log('🚀 PANEL PROFITS BATCH IMPORT');
  console.log('============================\n');
  
  try {
    await importCharacters();
    await importCreators();
    await importTeams();
    await importDerivativeAssets();
    
    console.log('\n============================');
    console.log('✅ IMPORT COMPLETE!');
    
    const { count: charCount } = await supabase.from('characters').select('*', { count: 'exact', head: true });
    const { count: creatorCount } = await supabase.from('creators').select('*', { count: 'exact', head: true });
    const { count: teamCount } = await supabase.from('teams').select('*', { count: 'exact', head: true });
    const { count: derivCount } = await supabase.from('derivative_assets').select('*', { count: 'exact', head: true });
    
    console.log('\n📊 FINAL COUNTS:');
    console.log(`   Characters: ${charCount}`);
    console.log(`   Creators: ${creatorCount}`);
    console.log(`   Teams: ${teamCount}`);
    console.log(`   Derivative Assets: ${derivCount}`);
    
  } catch (error) {
    console.error('Import failed:', error);
    process.exit(1);
  }
}

main();
