/**
 * KAGGLE CHARACTER IMPORT SCRIPT
 * Imports 23,000+ comic characters from FiveThirtyEight dataset into Supabase
 * 
 * Data source: https://github.com/fivethirtyeight/data/tree/master/comic-characters
 * 
 * CSV Columns:
 * - page_id, name, urlslug, ID (identity), ALIGN, EYE, HAIR, SEX, GSM, ALIVE, APPEARANCES, FIRST APPEARANCE, Year
 */

import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing SUPABASE_URL/VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  console.error('Available env vars:', Object.keys(process.env).filter(k => k.includes('SUPA')));
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

interface RawCharacter {
  page_id: string;
  name: string;
  urlslug: string;
  ID: string; // Identity type
  ALIGN: string;
  EYE: string;
  HAIR: string;
  SEX: string;
  GSM: string;
  ALIVE: string;
  APPEARANCES: string;
  'FIRST APPEARANCE': string;
  Year: string;
}

function parseCSV(content: string): RawCharacter[] {
  const lines = content.split('\n');
  const headers = lines[0].split(',').map(h => h.trim());
  
  const records: RawCharacter[] = [];
  
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    
    // Handle quoted fields with commas
    const values: string[] = [];
    let current = '';
    let inQuotes = false;
    
    for (const char of line) {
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
    
    const record: any = {};
    headers.forEach((header, idx) => {
      record[header] = values[idx] || '';
    });
    
    records.push(record as RawCharacter);
  }
  
  return records;
}

function parseFirstAppearanceYear(raw: string, yearField: string): number | null {
  // Try yearField first (e.g., "1962")
  const year = parseInt(yearField);
  if (!isNaN(year) && year > 1900 && year < 2030) {
    return year;
  }
  
  // Try parsing from first appearance field (e.g., "Aug-62" or "1939, May")
  const match = raw.match(/(\d{4})|(\d{2})$/);
  if (match) {
    const num = parseInt(match[0]);
    if (num > 100) return num; // Full year
    if (num > 30) return 1900 + num; // 62 -> 1962
    return 2000 + num; // 05 -> 2005
  }
  
  return null;
}

function cleanAlignment(raw: string): string {
  if (!raw) return 'Neutral';
  const lower = raw.toLowerCase();
  if (lower.includes('good')) return 'Good';
  if (lower.includes('bad') || lower.includes('villain')) return 'Bad';
  return 'Neutral';
}

function cleanIdentity(raw: string): string {
  if (!raw) return 'Unknown';
  const lower = raw.toLowerCase();
  if (lower.includes('secret')) return 'Secret';
  if (lower.includes('public')) return 'Public';
  if (lower.includes('no dual')) return 'No Dual Identity';
  return 'Unknown';
}

function cleanStatus(raw: string): string {
  if (!raw) return 'Unknown';
  const lower = raw.toLowerCase();
  if (lower.includes('living')) return 'Living';
  if (lower.includes('deceased') || lower.includes('dead')) return 'Deceased';
  return 'Unknown';
}

function cleanGender(raw: string): string {
  if (!raw) return 'Unknown';
  const lower = raw.toLowerCase();
  if (lower.includes('male') && !lower.includes('female')) return 'Male';
  if (lower.includes('female')) return 'Female';
  return 'Other';
}

function calculateBaseValuation(appearances: number, publisher: string, firstYear: number | null): number {
  // Base value from appearances: $10 per appearance
  let value = appearances * 10;
  
  // Publisher multiplier
  const pubMultiplier = publisher === 'Marvel' ? 1.2 : publisher === 'DC' ? 1.15 : 1.0;
  value *= pubMultiplier;
  
  // First appearance year bonus (older = more valuable)
  if (firstYear) {
    const age = 2025 - firstYear;
    const ageBonusMultiplier = 1 + (age / 100); // +1% per year of age
    value *= ageBonusMultiplier;
  }
  
  // Minimum value floor
  return Math.max(value, 50);
}

function getValuationTier(value: number): string {
  if (value >= 100000) return 'mythic';
  if (value >= 25000) return 'legendary';
  if (value >= 5000) return 'epic';
  if (value >= 1000) return 'rare';
  if (value >= 100) return 'uncommon';
  return 'common';
}

async function importFile(filePath: string, publisher: string) {
  console.log(`\n📖 Reading ${filePath}...`);
  
  const content = fs.readFileSync(filePath, 'utf-8');
  const records = parseCSV(content);
  
  console.log(`   Found ${records.length} characters`);
  
  const batchSize = 100;
  let imported = 0;
  let errors = 0;
  
  for (let i = 0; i < records.length; i += batchSize) {
    const batch = records.slice(i, i + batchSize);
    
    const characters = batch.map(raw => {
      const appearances = parseInt(raw.APPEARANCES) || 0;
      const firstYear = parseFirstAppearanceYear(raw['FIRST APPEARANCE'], raw.Year);
      const baseValuation = calculateBaseValuation(appearances, publisher, firstYear);
      
      return {
        name: raw.name,
        publisher: publisher,
        alignment: cleanAlignment(raw.ALIGN),
        identity: cleanIdentity(raw.ID),
        status: cleanStatus(raw.ALIVE),
        gender: cleanGender(raw.SEX),
        total_appearances: appearances,
        first_appearance: raw['FIRST APPEARANCE'] || null,
        first_appearance_year: firstYear,
        base_valuation: baseValuation,
        valuation_tier: getValuationTier(baseValuation),
        slug: raw.urlslug?.replace(/^\//, '') || null,
        kaggle_sources: ['fivethirtyeight'],
      };
    });
    
    const { error } = await supabase
      .from('characters')
      .upsert(characters, { 
        onConflict: 'name,publisher',
        ignoreDuplicates: false 
      });
    
    if (error) {
      // Try individual inserts for duplicates
      for (const char of characters) {
        const { error: singleError } = await supabase
          .from('characters')
          .upsert(char, { onConflict: 'name,publisher', ignoreDuplicates: true });
        
        if (singleError) {
          errors++;
        } else {
          imported++;
        }
      }
    } else {
      imported += batch.length;
    }
    
    process.stdout.write(`\r   Imported ${imported}/${records.length} (${errors} errors)`);
  }
  
  console.log(`\n   ✅ ${publisher}: ${imported} imported, ${errors} errors`);
  return { imported, errors };
}

async function main() {
  console.log('🦸 KAGGLE CHARACTER IMPORT');
  console.log('========================');
  
  const dataDir = path.join(process.cwd(), 'data', 'kaggle');
  
  let totalImported = 0;
  let totalErrors = 0;
  
  // Import Marvel characters
  const marvelFile = path.join(dataDir, 'marvel-wikia-data.csv');
  if (fs.existsSync(marvelFile)) {
    const result = await importFile(marvelFile, 'Marvel');
    totalImported += result.imported;
    totalErrors += result.errors;
  }
  
  // Import DC characters
  const dcFile = path.join(dataDir, 'dc-wikia-data.csv');
  if (fs.existsSync(dcFile)) {
    const result = await importFile(dcFile, 'DC');
    totalImported += result.imported;
    totalErrors += result.errors;
  }
  
  console.log('\n========================');
  console.log(`✅ TOTAL: ${totalImported} characters imported`);
  console.log(`❌ ERRORS: ${totalErrors}`);
  
  // Show top 10 by valuation
  console.log('\n🏆 TOP 10 BY VALUATION:');
  const { data: top10 } = await supabase
    .from('characters')
    .select('name, publisher, total_appearances, base_valuation, valuation_tier')
    .order('base_valuation', { ascending: false })
    .limit(10);
  
  if (top10) {
    top10.forEach((c, i) => {
      console.log(`   ${i + 1}. ${c.name} (${c.publisher}) - $${c.base_valuation?.toFixed(2)} [${c.total_appearances} appearances]`);
    });
  }
}

main().catch(console.error);
