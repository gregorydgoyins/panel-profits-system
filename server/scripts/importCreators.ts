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

interface LegendaryCreator {
  name: string;
  role: string;
  publisher: string;
  first_year: number;
  issues: number;
  notable: string;
  status: string;
}

interface CreatorRecord {
  name: string;
  role: string | null;
  bio: string | null;
  birth_year: number | null;
  total_issues: number;
  base_valuation: number;
  valuation_tier: string;
  publisher: string | null;
  notable_works: string | null;
  career_status: string | null;
  first_credit_year: number | null;
}

function calculateCreatorValuation(creator: LegendaryCreator): { valuation: number; tier: string } {
  const basePerIssue = 50;
  let multiplier = 1.0;
  
  if (creator.role.includes('writer') && creator.role.includes('artist')) {
    multiplier = 2.0;
  } else if (creator.role === 'writer') {
    multiplier = 1.2;
  } else if (creator.role === 'artist') {
    multiplier = 1.5;
  } else if (creator.role === 'inker') {
    multiplier = 0.8;
  }
  
  const careerYears = 2025 - creator.first_year;
  const legacyBonus = careerYears > 50 ? 1.5 : careerYears > 30 ? 1.25 : 1.0;
  
  const statusMultiplier = creator.status === 'deceased' ? 1.3 : 
                           creator.status === 'retired' ? 1.1 : 1.0;
  
  const publisherMultiplier = creator.publisher.includes('Marvel') || creator.publisher.includes('DC') ? 1.2 : 1.0;
  
  let valuation = creator.issues * basePerIssue * multiplier * legacyBonus * statusMultiplier * publisherMultiplier;
  
  valuation = Math.max(5000, Math.min(valuation, 500000));
  
  const tier = valuation >= 200000 ? 'legendary' :
               valuation >= 100000 ? 'epic' :
               valuation >= 50000 ? 'rare' :
               valuation >= 20000 ? 'uncommon' : 'common';
  
  return { valuation: Math.round(valuation * 100) / 100, tier };
}

async function importLegendaryCreators(): Promise<{ imported: number; errors: number; topCreators: any[] }> {
  const filePath = path.join(process.cwd(), 'data/kaggle/legendary_creators.json');
  
  if (!fs.existsSync(filePath)) {
    console.error('❌ File not found:', filePath);
    return { imported: 0, errors: 0, topCreators: [] };
  }
  
  const rawData = fs.readFileSync(filePath, 'utf8');
  const data = JSON.parse(rawData);
  const creators: LegendaryCreator[] = data.creators;
  
  console.log(`📖 Reading ${filePath}...`);
  console.log(`   Found ${creators.length} legendary creators`);
  
  let imported = 0;
  let errors = 0;
  const processedCreators: CreatorRecord[] = [];
  
  for (const creator of creators) {
    try {
      const { valuation, tier } = calculateCreatorValuation(creator);
      
      const record: CreatorRecord = {
        name: creator.name,
        role: creator.role,
        bio: `Legendary ${creator.role} known for ${creator.notable}. Career spanning from ${creator.first_year} with ${creator.issues}+ issues.`,
        birth_year: null,
        total_issues: creator.issues,
        base_valuation: valuation,
        valuation_tier: tier,
        publisher: creator.publisher,
        notable_works: creator.notable,
        career_status: creator.status,
        first_credit_year: creator.first_year
      };
      
      processedCreators.push(record);
    } catch (err) {
      errors++;
      console.error(`   Error processing ${creator.name}:`, err);
    }
  }
  
  const { error } = await supabase
    .from('creators')
    .upsert(processedCreators, { 
      onConflict: 'name',
      ignoreDuplicates: false 
    });
  
  if (error) {
    console.error('❌ Supabase upsert error:', error);
    
    console.log('   Falling back to individual inserts...');
    for (const record of processedCreators) {
      const { error: insertError } = await supabase
        .from('creators')
        .upsert(record, { onConflict: 'name' });
      
      if (insertError) {
        console.error(`   Failed to insert ${record.name}:`, insertError.message);
        errors++;
      } else {
        imported++;
      }
    }
  } else {
    imported = processedCreators.length;
  }
  
  const topCreators = processedCreators
    .sort((a, b) => b.base_valuation - a.base_valuation)
    .slice(0, 10);
  
  return { imported, errors, topCreators };
}

async function main() {
  console.log('🎨 CREATOR IMPORT');
  console.log('========================\n');
  
  const { imported, errors, topCreators } = await importLegendaryCreators();
  
  console.log(`   Imported ${imported} creators (${errors} errors)`);
  console.log(`   ✅ Legendary Creators: ${imported} imported, ${errors} errors\n`);
  
  console.log('========================');
  console.log(`✅ TOTAL: ${imported} creators imported`);
  console.log(`❌ ERRORS: ${errors}\n`);
  
  console.log('🏆 TOP 10 BY VALUATION:');
  topCreators.forEach((c, i) => {
    console.log(`   ${i + 1}. ${c.name} (${c.role}) - $${c.base_valuation.toFixed(2)} [${c.total_issues} issues]`);
  });
}

main().catch(console.error);
