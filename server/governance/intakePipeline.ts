/**
 * GOVERNANCE INTAKE PIPELINE
 * 
 * Wires: PPiB → Rorschach → Event State → Oracle → Shield
 * 
 * The pipeline is read-only until Oracle speaks.
 * Even then, Shield may block.
 * 
 * This is the only entry point for reality into the system.
 */

import { createClient } from '@supabase/supabase-js';
import { analyzeStory, RorschachResult } from '../ppib/rorschachLayer.js';
import { 
  qualifyObservation, 
  persistQualifiedEvent, 
  getEventStats,
  QualifiedEvent 
} from './eventGovernance.js';
import { processOracleQueue } from './oracleGate.js';
import { processShieldQueue } from './shieldGate.js';

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

interface IntakeResult {
  storiesProcessed: number;
  eventsQualified: {
    noise: number;
    signal: number;
    event: number;
    shockRequest: number;
  };
  oracleProcessed: number;
  shieldProcessed: number;
  timestamp: Date;
}

async function fetchUnprocessedStories(limit: number = 50): Promise<Array<{
  id: string;
  headline: string;
  normalizedSummary: string | null;
  entities: Array<{
    id: string;
    entityTicker: string;
    entityType: string;
    entityName: string;
    mentionType: string;
    matchConfidence: number;
  }>;
}>> {
  const { data: stories, error } = await supabase
    .from('ppib_stories')
    .select(`
      id,
      headline,
      normalized_summary,
      ppib_story_entities (
        id,
        entity_ticker,
        entity_type,
        entity_name,
        mention_type,
        match_confidence
      )
    `)
    .eq('is_processed', false)
    .order('published_at', { ascending: false })
    .limit(limit);
  
  if (error || !stories) {
    console.error('[INTAKE] Failed to fetch stories:', error?.message);
    return [];
  }
  
  return stories.map(story => ({
    id: story.id,
    headline: story.headline,
    normalizedSummary: story.normalized_summary,
    entities: (story.ppib_story_entities || []).map((e: any) => ({
      id: e.id,
      entityTicker: e.entity_ticker,
      entityType: e.entity_type,
      entityName: e.entity_name,
      mentionType: e.mention_type,
      matchConfidence: e.match_confidence,
    })),
  }));
}

async function markStoriesProcessed(storyIds: string[]): Promise<void> {
  if (storyIds.length === 0) return;
  
  const { error } = await supabase
    .from('ppib_stories')
    .update({ is_processed: true })
    .in('id', storyIds);
  
  if (error) {
    console.error('[INTAKE] Failed to mark stories processed:', error.message);
  }
}

export async function runIntakeCycle(): Promise<IntakeResult> {
  console.log('\n╔══════════════════════════════════════════════════════════════╗');
  console.log('║                  GOVERNANCE INTAKE CYCLE                     ║');
  console.log('╚══════════════════════════════════════════════════════════════╝\n');
  
  const result: IntakeResult = {
    storiesProcessed: 0,
    eventsQualified: {
      noise: 0,
      signal: 0,
      event: 0,
      shockRequest: 0,
    },
    oracleProcessed: 0,
    shieldProcessed: 0,
    timestamp: new Date(),
  };
  
  console.log('[INTAKE] Phase 1: Fetching unprocessed stories...');
  const stories = await fetchUnprocessedStories();
  console.log(`[INTAKE] Found ${stories.length} unprocessed stories`);
  
  if (stories.length === 0) {
    console.log('[INTAKE] No stories to process');
    return result;
  }
  
  console.log('[INTAKE] Phase 2: Running Rorschach analysis...');
  const rorschachResults: RorschachResult[] = [];
  
  for (const story of stories) {
    if (story.entities.length === 0) continue;
    
    const analysis = analyzeStory(
      story.id,
      story.headline,
      story.normalizedSummary,
      story.entities
    );
    
    rorschachResults.push(analysis);
    result.storiesProcessed++;
  }
  
  console.log(`[INTAKE] Analyzed ${rorschachResults.length} stories with entities`);
  
  console.log('[INTAKE] Phase 3: Qualifying observations...');
  const qualifiedEvents = await qualifyObservation(rorschachResults);
  
  for (const [eventId, event] of qualifiedEvents) {
    switch (event.qualificationState) {
      case 'NOISE':
        result.eventsQualified.noise++;
        break;
      case 'SIGNAL':
        result.eventsQualified.signal++;
        break;
      case 'EVENT':
        result.eventsQualified.event++;
        break;
      case 'SHOCK_REQUEST':
        result.eventsQualified.shockRequest++;
        break;
    }
    
    if (event.qualificationState !== 'NOISE') {
      await persistQualifiedEvent(event);
      console.log(`[INTAKE] ${event.qualificationState}: ${event.headline.substring(0, 60)}...`);
    }
  }
  
  console.log(`[INTAKE] Qualified: ${result.eventsQualified.noise} NOISE, ${result.eventsQualified.signal} SIGNAL, ${result.eventsQualified.event} EVENT, ${result.eventsQualified.shockRequest} SHOCK_REQUEST`);
  
  console.log('[INTAKE] Phase 4: Processing Oracle queue...');
  result.oracleProcessed = await processOracleQueue();
  console.log(`[INTAKE] Oracle processed ${result.oracleProcessed} events`);
  
  console.log('[INTAKE] Phase 5: Processing Shield queue...');
  result.shieldProcessed = await processShieldQueue();
  console.log(`[INTAKE] Shield processed ${result.shieldProcessed} events`);
  
  await markStoriesProcessed(stories.map(s => s.id));
  
  console.log('\n[INTAKE] Cycle complete');
  console.log(`[INTAKE] Summary: ${result.storiesProcessed} stories → ${result.eventsQualified.event + result.eventsQualified.shockRequest} events → ${result.oracleProcessed} oracle decisions → ${result.shieldProcessed} shield decisions`);
  
  return result;
}

export async function getGovernanceStatus(): Promise<{
  intake: IntakeResult;
  stats: Awaited<ReturnType<typeof getEventStats>>;
}> {
  const stats = await getEventStats();
  
  return {
    intake: {
      storiesProcessed: 0,
      eventsQualified: {
        noise: stats.noise,
        signal: stats.signal,
        event: stats.event,
        shockRequest: stats.shockRequest,
      },
      oracleProcessed: stats.approved + stats.rejected,
      shieldProcessed: stats.executed,
      timestamp: new Date(),
    },
    stats,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runIntakeCycle()
    .then(result => {
      console.log('\n[INTAKE] Final result:', JSON.stringify(result, null, 2));
      process.exit(0);
    })
    .catch(err => {
      console.error('[INTAKE] Error:', err);
      process.exit(1);
    });
}
