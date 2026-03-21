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
      if (char === '"') inQuotes = !inQuotes;
      else if (char === ',' && !inQuotes) {
        values.push(current.trim());
        current = '';
      } else current += char;
    }
    values.push(current.trim());
    
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => row[h] = values[idx] || '');
    rows.push(row);
  }
  return rows;
}

async function batchInsert(table: string, records: any[], batchSize = 100) {
  let inserted = 0, errors = 0;
  for (let i = 0; i < records.length; i += batchSize) {
    const batch = records.slice(i, i + batchSize);
    const { error } = await supabase.from(table).insert(batch);
    if (error) {
      errors += batch.length;
      if (errors <= 3) console.error(`   Error:`, error.message);
    } else inserted += batch.length;
    if ((i + batchSize) % 1000 === 0) process.stdout.write(`\r   Progress: ${Math.min(i + batchSize, records.length)}/${records.length}`);
  }
  console.log(`\r   ✅ Inserted ${inserted}, ${errors} errors                    `);
  return { inserted, errors };
}

function categorizePower(power: string): string {
  const p = power.toLowerCase();
  if (p.includes('strength') || p.includes('durability') || p.includes('stamina') || p.includes('reflexes')) return 'Physical';
  if (p.includes('telepathy') || p.includes('telekinesis') || p.includes('mind') || p.includes('psychic')) return 'Psychic';
  if (p.includes('energy') || p.includes('blast') || p.includes('beam') || p.includes('radiation')) return 'Energy';
  if (p.includes('magic') || p.includes('sorcery') || p.includes('dimensional')) return 'Magical';
  if (p.includes('speed') || p.includes('flight') || p.includes('teleport') || p.includes('jump')) return 'Movement';
  if (p.includes('intelligence') || p.includes('genius') || p.includes('omniscient')) return 'Mental';
  if (p.includes('vision') || p.includes('sense') || p.includes('hearing') || p.includes('awareness')) return 'Sensory';
  if (p.includes('healing') || p.includes('immortal') || p.includes('regenerat')) return 'Regeneration';
  if (p.includes('shape') || p.includes('morph') || p.includes('elastic') || p.includes('size')) return 'Shapeshifting';
  if (p.includes('element') || p.includes('fire') || p.includes('ice') || p.includes('water') || p.includes('electric')) return 'Elemental';
  if (p.includes('weapon') || p.includes('claw') || p.includes('natural')) return 'Weapon';
  if (p.includes('invisibl') || p.includes('intangib') || p.includes('phasing')) return 'Stealth';
  return 'Other';
}

async function importPowers() {
  console.log('\n⚡ IMPORTING POWERS...');
  
  const powersCSV = fs.readFileSync(path.join(DATA_DIR, 'kaggle/super_hero_powers.csv'), 'utf-8');
  const lines = powersCSV.split('\n').filter(l => l.trim());
  const headers = lines[0].split(',');
  const powerNames = headers.slice(1);
  
  const heroToPowers: Map<string, string[]> = new Map();
  const powerCounts: Map<string, number> = new Map();
  
  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(',');
    const heroName = values[0]?.trim();
    if (!heroName) continue;
    
    const powers: string[] = [];
    for (let j = 1; j < values.length; j++) {
      if (values[j]?.trim().toLowerCase() === 'true') {
        const powerName = powerNames[j - 1]?.trim();
        if (powerName) {
          powers.push(powerName);
          powerCounts.set(powerName, (powerCounts.get(powerName) || 0) + 1);
        }
      }
    }
    if (powers.length > 0) heroToPowers.set(heroName, powers);
  }
  
  console.log(`   Found ${powerNames.length} powers across ${heroToPowers.size} heroes`);
  
  const totalHeroes = heroToPowers.size;
  const powerRecords = powerNames.map(name => {
    const count = powerCounts.get(name) || 0;
    const rarity = 1 - (count / totalHeroes);
    return {
      name: name.trim(),
      category: categorizePower(name),
      description: `${name} - ${categorizePower(name)} ability`,
      rarity_score: Math.round(rarity * 100) / 100,
      hero_count: count,
    };
  });
  
  await batchInsert('powers', powerRecords);
  
  const { data: powers } = await supabase.from('powers').select('id, name');
  const { data: characters } = await supabase.from('characters').select('id, name');
  
  if (!powers || !characters) return;
  
  const powerMap = new Map(powers.map(p => [p.name.toLowerCase(), p.id]));
  const charMap = new Map(characters.map(c => [c.name.toLowerCase(), c.id]));
  
  console.log('   Mapping powers to characters...');
  
  const mappings: any[] = [];
  for (const [heroName, heroPowers] of heroToPowers) {
    const charId = charMap.get(heroName.toLowerCase());
    if (!charId) continue;
    
    for (const powerName of heroPowers) {
      const powerId = powerMap.get(powerName.toLowerCase());
      if (powerId) {
        mappings.push({
          character_id: charId,
          power_id: powerId,
          power_level: 1.0,
        });
      }
    }
  }
  
  console.log(`   Found ${mappings.length} character-power mappings`);
  await batchInsert('character_powers', mappings);
}

async function importRelationships() {
  console.log('\n🤝 IMPORTING RELATIONSHIPS...');
  
  const edgesCSV = fs.readFileSync(path.join(DATA_DIR, 'kaggle/marvel_unimodal_edges.csv'), 'utf-8');
  const edges = parseCSV(edgesCSV);
  
  console.log(`   Found ${edges.length} relationship edges`);
  
  const { data: characters } = await supabase.from('characters').select('id, name');
  if (!characters) return;
  
  const charMap = new Map<string, string>();
  for (const c of characters) {
    const lowerName = c.name.toLowerCase();
    charMap.set(lowerName, c.id);
    const parts = c.name.split(/[\s\-]/);
    if (parts[0]) charMap.set(parts[0].toLowerCase(), c.id);
    if (lowerName.includes('spider-man')) charMap.set('spider-man', c.id);
    if (lowerName.includes('iron man')) charMap.set('iron man', c.id);
  }
  
  charMap.set('wolverine', charMap.get('wolverine') || '');
  charMap.set('thing', charMap.get('thing') || '');
  charMap.set('hulk', charMap.get('hulk') || '');
  
  const relationships: any[] = [];
  const seen = new Set<string>();
  
  for (const edge of edges) {
    const source = edge.Source || edge.hero1 || '';
    const target = edge.Target || edge.hero2 || '';
    const weight = parseInt(edge.Weight || edge.weight) || 1;
    
    const extractName = (raw: string): string => {
      let name = raw.split('/')[0].trim().toLowerCase();
      name = name.replace(/\s*\[.*\]/, '').replace(/,.*/, '').trim();
      return name;
    };
    
    const hero1Name = extractName(source);
    const hero2Name = extractName(target);
    
    if (!hero1Name || !hero2Name) continue;
    
    const char1Id = charMap.get(hero1Name) || charMap.get(hero1Name.split(' ')[0]);
    const char2Id = charMap.get(hero2Name) || charMap.get(hero2Name.split(' ')[0]);
    
    if (char1Id && char2Id && char1Id !== char2Id) {
      const key = [char1Id, char2Id].sort().join('-');
      if (seen.has(key)) continue;
      seen.add(key);
      
      let relType = 'acquaintance';
      if (weight > 300) relType = 'close_ally';
      else if (weight > 100) relType = 'ally';
      else if (weight > 50) relType = 'associate';
      
      relationships.push({
        character_id: char1Id,
        related_character_id: char2Id,
        relationship_type: relType,
        strength: Math.min(weight / 100, 10),
        co_appearances: weight,
      });
    }
  }
  
  console.log(`   Matched ${relationships.length} unique relationships`);
  await batchInsert('character_relationships', relationships);
}

async function importAppearances() {
  console.log('\n📚 IMPORTING CHARACTER APPEARANCES...');
  
  const nodesCSV = fs.readFileSync(path.join(DATA_DIR, 'kaggle/marvel_bimodal_nodes.csv'), 'utf-8');
  const edgesCSV = fs.readFileSync(path.join(DATA_DIR, 'kaggle/marvel_bimodal_edges.csv'), 'utf-8');
  
  const nodes = parseCSV(nodesCSV);
  const edges = parseCSV(edgesCSV);
  
  const nodeMap = new Map<string, { type: string; label: string }>();
  for (const node of nodes) {
    nodeMap.set(node.ID, { type: node.type, label: node.Label });
  }
  
  console.log(`   Found ${nodes.length} nodes, ${edges.length} edges`);
  console.log(`   Sample nodes: ${Array.from(nodeMap.entries()).slice(0, 3).map(([k, v]) => `${k}=${v.type}`).join(', ')}`);
  
  const { data: characters } = await supabase.from('characters').select('id, name');
  if (!characters) return;
  
  const charMap = new Map<string, string>();
  for (const c of characters) {
    const lowerName = c.name.toLowerCase();
    charMap.set(lowerName, c.id);
    const firstName = c.name.split(/[\s\/\-]/)[0].toLowerCase();
    if (!charMap.has(firstName)) charMap.set(firstName, c.id);
  }
  
  const appearances: any[] = [];
  let matchCount = 0;
  
  for (const edge of edges) {
    const source = edge.Source || '';
    const target = edge.Target || '';
    
    const node1 = nodeMap.get(source);
    const node2 = nodeMap.get(target);
    
    if (!node1 || !node2) continue;
    
    let heroId: string = '';
    let heroLabel: string = '';
    let comicLabel: string = '';
    
    if (node1.type === 'hero' && node2.type === 'comic') {
      heroLabel = node1.label;
      comicLabel = node2.label;
    } else if (node1.type === 'comic' && node2.type === 'hero') {
      heroLabel = node2.label;
      comicLabel = node1.label;
    } else {
      continue;
    }
    
    const heroName = heroLabel.split('/')[0]?.trim().toLowerCase();
    const charId = charMap.get(heroName) || charMap.get(heroName.split(' ')[0]);
    
    if (charId) {
      appearances.push({
        character_id: charId,
        comic_id: target,
        comic_title: comicLabel,
        appearance_type: 'featured',
      });
      matchCount++;
      
      if (appearances.length >= 5000) {
        await batchInsert('character_appearances', appearances);
        appearances.length = 0;
      }
    }
  }
  
  if (appearances.length > 0) {
    await batchInsert('character_appearances', appearances);
  }
  
  console.log(`   Total matched: ${matchCount} appearances`);
}

async function importLocations() {
  console.log('\n🌍 IMPORTING LOCATIONS...');
  
  const superheroApi = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'superhero-api/all.json'), 'utf-8'));
  
  const locationMap = new Map<string, { type: string; universe: string }>();
  
  for (const hero of superheroApi) {
    const publisher = hero.biography?.publisher || '';
    const universe = publisher.includes('Marvel') ? 'Marvel-616' : 
                     publisher.includes('DC') ? 'DC-Prime' : 'Various';
    
    if (hero.work?.base && hero.work.base !== '-') {
      const bases = hero.work.base.split(/[,;]/).map((b: string) => b.trim()).filter((b: string) => b.length > 2);
      for (const base of bases) {
        if (!locationMap.has(base)) {
          let type = 'base';
          const b = base.toLowerCase();
          if (b.includes('city') || b.includes('york') || b.includes('gotham') || b.includes('metropolis')) type = 'city';
          else if (b.includes('planet') || b.includes('galaxy') || b.includes('space')) type = 'cosmic';
          else if (b.includes('dimension') || b.includes('realm') || b.includes('asgard')) type = 'dimension';
          else if (b.includes('island') || b.includes('wakanda') || b.includes('atlantis')) type = 'nation';
          locationMap.set(base, { type, universe });
        }
      }
    }
    
    if (hero.biography?.placeOfBirth && hero.biography.placeOfBirth !== '-') {
      const place = hero.biography.placeOfBirth.trim();
      if (!locationMap.has(place) && place.length > 2) {
        locationMap.set(place, { type: 'birthplace', universe });
      }
    }
  }
  
  console.log(`   Found ${locationMap.size} unique locations`);
  
  const locationRecords = Array.from(locationMap.entries()).map(([name, data]) => ({
    name: name,
    location_type: data.type,
    universe: data.universe,
    description: `${name} - ${data.type} in ${data.universe}`,
    significance_score: data.type === 'city' ? 0.9 : data.type === 'nation' ? 0.8 : data.type === 'cosmic' ? 0.7 : 0.5,
  }));
  
  await batchInsert('locations', locationRecords);
}

async function main() {
  console.log('🚀 PANEL PROFITS - REMAINING DATA IMPORT');
  console.log('==========================================\n');
  
  const skipPowers = process.argv.includes('--skip-powers');
  const skipLocations = process.argv.includes('--skip-locations');
  
  try {
    if (!skipPowers) await importPowers();
    else console.log('⏭️  Skipping powers (already imported)');
    
    await importRelationships();
    await importAppearances();
    
    if (!skipLocations) await importLocations();
    else console.log('⏭️  Skipping locations (already imported)');
    
    console.log('\n==========================================');
    console.log('✅ ALL DATA IMPORTED!\n');
    
    const { count: powerCount } = await supabase.from('powers').select('*', { count: 'exact', head: true });
    const { count: charPowerCount } = await supabase.from('character_powers').select('*', { count: 'exact', head: true });
    const { count: relCount } = await supabase.from('character_relationships').select('*', { count: 'exact', head: true });
    const { count: appCount } = await supabase.from('character_appearances').select('*', { count: 'exact', head: true });
    const { count: locCount } = await supabase.from('locations').select('*', { count: 'exact', head: true });
    
    console.log('📊 FINAL COUNTS:');
    console.log(`   Powers: ${powerCount}`);
    console.log(`   Character-Power Mappings: ${charPowerCount}`);
    console.log(`   Character Relationships: ${relCount}`);
    console.log(`   Comic Appearances: ${appCount}`);
    console.log(`   Locations: ${locCount}`);
    
  } catch (error) {
    console.error('Import failed:', error);
    process.exit(1);
  }
}

main();
