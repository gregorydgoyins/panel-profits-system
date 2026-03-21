import { supabase, supabaseAvailable } from './supabaseClient';
import { 
  IndexSlug, 
  IndexComponent, 
  DualIndexPrice,
  computeCanonicalIndexValue,
  computeTradingIndexValue
} from '../pricing/indexTypes';
import { asTSP, asWAV } from '../pricing/types';

const SUPPORTED_INDICES: IndexSlug[] = ['CE50', 'PPIX110'];

export async function getIndexComponents(indexSlug: IndexSlug): Promise<IndexComponent[]> {
  if (!supabaseAvailable || !supabase) {
    console.warn('[IndexService] Supabase not available');
    return [];
  }

  const { data: components, error } = await supabase
    .from('financial_index_components')
    .select('*')
    .eq('index_slug', indexSlug)
    .order('rank', { ascending: true });

  if (error || !components || components.length === 0) {
    return [];
  }

  const issueIds = components.map(c => c.issue_id);
  
  const { data: priceData, error: priceError } = await supabase
    .from('price_history')
    .select('asset_id, price, grade, source')
    .in('asset_id', issueIds)
    .order('asset_id')
    .order('grade', { ascending: false });

  if (priceError) {
    console.error('[IndexService] Error fetching prices:', priceError);
  }

  const priceMap = new Map<string, { wav: number; grade: string }>();
  for (const p of priceData ?? []) {
    const existing = priceMap.get(p.asset_id);
    const isHigherGrade = p.grade && (!existing || 
      (p.grade.includes('9.8') || p.grade.includes('9.6') || p.grade.includes('9.4')));
    
    if (!existing || isHigherGrade) {
      priceMap.set(p.asset_id, { 
        wav: Number(p.price), 
        grade: p.grade || 'ungraded' 
      });
    }
  }

  return components.map(c => {
    const priceInfo = priceMap.get(c.issue_id);
    const wav = priceInfo?.wav ?? 0;
    const tsp = wav / 100;
    
    return {
      issue_id: c.issue_id,
      issue_key: c.issue_key,
      weight: Number(c.weight) || 1,
      rank: c.rank,
      canonical_tsp: asTSP(tsp),
      canonical_wav: asWAV(wav),
      trading_price: undefined,
    };
  });
}

export async function getIndexPrice(indexSlug: IndexSlug): Promise<DualIndexPrice | null> {
  const components = await getIndexComponents(indexSlug);
  
  if (components.length === 0) {
    return null;
  }

  const canonical = computeCanonicalIndexValue(indexSlug, components);
  const trading = computeTradingIndexValue(indexSlug, components, 'OPEN');

  return {
    index_slug: indexSlug,
    canonical,
    trading: trading ?? undefined,
    components,
  };
}

export async function getAllIndices(): Promise<DualIndexPrice[]> {
  const results: DualIndexPrice[] = [];
  
  for (const slug of SUPPORTED_INDICES) {
    const index = await getIndexPrice(slug);
    if (index) {
      results.push(index);
    }
  }
  
  return results;
}

export function getSupportedIndices(): IndexSlug[] {
  return [...SUPPORTED_INDICES];
}
