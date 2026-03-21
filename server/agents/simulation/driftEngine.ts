import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

interface DriftEvent {
  exposure_id: string;
  exposure_name: string;
  force_type: 'creator_decay' | 'creator_resurgence' | 'team_drift' | 'villain_pressure';
  delta_percent: number;
  reason: string;
  timestamp: Date;
}

interface ExposureSnapshot {
  id: string;
  canonical_name: string;
  exposure_type: string;
  base_value?: number;
  components?: Array<{
    component_title: string;
    weight: number;
    rationale: string;
  }>;
}

const CREATOR_ERA_DECAY: Record<string, number> = {
  'Jack Kirby': -0.002,
  'Stan Lee': -0.0015,
  'Frank Miller': -0.001,
  'Alan Moore': -0.0008,
  'Neal Adams': -0.0012,
};

const CREATOR_RESURGENCE_TRIGGERS: Record<string, string[]> = {
  'Jack Kirby': ['Fourth World', 'New Gods', 'cosmic'],
  'Stan Lee': ['anniversary', 'memorial', 'MCU'],
  'Frank Miller': ['Batman', 'Daredevil', 'noir'],
  'Alan Moore': ['Watchmen', 'anniversary', 'adaptation'],
  'Neal Adams': ['Batman', 'Green Lantern', 'art'],
};

async function getExposures(): Promise<ExposureSnapshot[]> {
  const { data: exposures } = await supabase
    .from('exposure_definitions')
    .select('id, canonical_name, exposure_type')
    .eq('exposure_state', 'CAPITALIZED');
  
  if (!exposures) return [];
  
  const withComponents = await Promise.all(
    exposures.map(async (exp) => {
      const { data: components } = await supabase
        .from('exposure_components')
        .select('component_title, weight, rationale')
        .eq('exposure_id', exp.id);
      
      return {
        ...exp,
        components: components || [],
      };
    })
  );
  
  return withComponents;
}

export async function computeCreatorDrift(
  simulationTick: number,
  activeNarratives: string[] = []
): Promise<DriftEvent[]> {
  const exposures = await getExposures();
  const creators = exposures.filter(e => e.exposure_type === 'creator');
  const events: DriftEvent[] = [];
  
  for (const creator of creators) {
    const baseDecay = CREATOR_ERA_DECAY[creator.canonical_name] || -0.001;
    const triggers = CREATOR_RESURGENCE_TRIGGERS[creator.canonical_name] || [];
    
    const hasResurgence = triggers.some(t => 
      activeNarratives.some(n => n.toLowerCase().includes(t.toLowerCase()))
    );
    
    if (hasResurgence) {
      events.push({
        exposure_id: creator.id,
        exposure_name: creator.canonical_name,
        force_type: 'creator_resurgence',
        delta_percent: Math.abs(baseDecay) * 3,
        reason: `Resurgence trigger: ${activeNarratives.find(n => 
          triggers.some(t => n.toLowerCase().includes(t.toLowerCase()))
        )}`,
        timestamp: new Date(),
      });
    } else {
      events.push({
        exposure_id: creator.id,
        exposure_name: creator.canonical_name,
        force_type: 'creator_decay',
        delta_percent: baseDecay,
        reason: `Era-based decay: legacy creator, natural attention drift`,
        timestamp: new Date(),
      });
    }
  }
  
  return events;
}

export async function computeTeamDrift(
  simulationTick: number,
  memberEvents: Array<{ team: string; member: string; event: 'departure' | 'return' | 'conflict' }>
): Promise<DriftEvent[]> {
  const exposures = await getExposures();
  const teams = exposures.filter(e => e.exposure_type === 'team');
  const events: DriftEvent[] = [];
  
  for (const team of teams) {
    const relevantEvents = memberEvents.filter(e => 
      e.team.toLowerCase() === team.canonical_name.toLowerCase()
    );
    
    for (const memberEvent of relevantEvents) {
      let delta = 0;
      let reason = '';
      
      switch (memberEvent.event) {
        case 'departure':
          delta = -0.015;
          reason = `Member departure: ${memberEvent.member} leaves ${team.canonical_name} - roster instability`;
          break;
        case 'return':
          delta = 0.012;
          reason = `Member return: ${memberEvent.member} rejoins ${team.canonical_name} - roster stabilization`;
          break;
        case 'conflict':
          delta = -0.008;
          reason = `Internal conflict: ${memberEvent.member} in ideological fracture with ${team.canonical_name}`;
          break;
      }
      
      if (delta !== 0) {
        events.push({
          exposure_id: team.id,
          exposure_name: team.canonical_name,
          force_type: 'team_drift',
          delta_percent: delta,
          reason,
          timestamp: new Date(),
        });
      }
    }
    
  }
  
  return events;
}

async function validateGalactusTopLevel(): Promise<string | null> {
  const { data: galactusAsComponent } = await supabase
    .from('exposure_components')
    .select('exposure_id')
    .eq('component_title', 'Galactus')
    .limit(1);
  
  if (galactusAsComponent && galactusAsComponent.length > 0) {
    return 'INVARIANT VIOLATION: Galactus found as component in another exposure. Galactus must be top-level only.';
  }
  return null;
}

export async function computeVillainPressure(
  simulationTick: number,
  villainStates: {
    magneto?: 'allied' | 'hostile' | 'neutral';
    doom?: 'consolidating' | 'expanding' | 'dormant';
    galactus?: 'approaching' | 'dormant' | 'feeding';
  }
): Promise<DriftEvent[]> {
  const galactusViolation = await validateGalactusTopLevel();
  if (galactusViolation) {
    console.error(`[DRIFT ENGINE] ${galactusViolation}`);
    throw new Error(galactusViolation);
  }
  
  const exposures = await getExposures();
  const events: DriftEvent[] = [];
  
  const magneto = exposures.find(e => e.canonical_name === 'Magneto');
  const doom = exposures.find(e => e.canonical_name === 'Doctor Doom');
  const galactus = exposures.find(e => e.canonical_name === 'Galactus');
  const xmen = exposures.find(e => e.canonical_name === 'X-Men');
  const wakanda = exposures.find(e => e.canonical_name === 'Wakanda');
  const ff = exposures.find(e => e.canonical_name === 'Fantastic Four');
  
  const magnetoState = villainStates.magneto ?? 'neutral';
  
  if (magneto) {
    let magnetoDelta = 0;
    let magnetoReason = '';
    let xmenDelta = 0;
    let xmenReason = '';
    
    switch (magnetoState) {
      case 'allied':
        magnetoDelta = 0.02;
        magnetoReason = 'Magneto allied with X-Men - ideological alignment premium';
        xmenDelta = 0.015;
        xmenReason = 'X-Men gains Magneto alliance - power consolidation';
        break;
      case 'hostile':
        magnetoDelta = 0.025;
        magnetoReason = 'Magneto hostile - maximum threat premium';
        xmenDelta = -0.01;
        xmenReason = 'X-Men faces Magneto threat - resource drain';
        break;
      case 'neutral':
        magnetoDelta = -0.005;
        magnetoReason = 'Magneto neutral - attention decay';
        break;
    }
    
    if (magnetoDelta !== 0) {
      events.push({
        exposure_id: magneto.id,
        exposure_name: magneto.canonical_name,
        force_type: 'villain_pressure',
        delta_percent: magnetoDelta,
        reason: magnetoReason,
        timestamp: new Date(),
      });
    }
    
    if (xmen && xmenDelta !== 0) {
      events.push({
        exposure_id: xmen.id,
        exposure_name: xmen.canonical_name,
        force_type: 'villain_pressure',
        delta_percent: xmenDelta,
        reason: xmenReason,
        timestamp: new Date(),
      });
    }
  }
  
  if (doom && villainStates.doom) {
    let doomDelta = 0;
    let doomReason = '';
    
    switch (villainStates.doom) {
      case 'consolidating':
        doomDelta = 0.018;
        doomReason = 'Doom consolidating Latverian power - sovereign stability premium';
        if (wakanda) {
          events.push({
            exposure_id: wakanda.id,
            exposure_name: wakanda.canonical_name,
            force_type: 'villain_pressure',
            delta_percent: -0.008,
            reason: 'Wakanda faces Latverian pressure - geopolitical tension',
            timestamp: new Date(),
          });
        }
        break;
      case 'expanding':
        doomDelta = 0.03;
        doomReason = 'Doom expanding - maximum threat mode';
        if (ff) {
          events.push({
            exposure_id: ff.id,
            exposure_name: ff.canonical_name,
            force_type: 'villain_pressure',
            delta_percent: 0.012,
            reason: 'Fantastic Four mobilizes against Doom expansion',
            timestamp: new Date(),
          });
        }
        break;
      case 'dormant':
        doomDelta = -0.003;
        doomReason = 'Doom dormant - threat premium decay';
        break;
    }
    
    if (doomDelta !== 0) {
      events.push({
        exposure_id: doom.id,
        exposure_name: doom.canonical_name,
        force_type: 'villain_pressure',
        delta_percent: doomDelta,
        reason: doomReason,
        timestamp: new Date(),
      });
    }
  }
  
  if (galactus && villainStates.galactus) {
    let galactusDelta = 0;
    let galactusReason = '';
    
    switch (villainStates.galactus) {
      case 'approaching':
        galactusDelta = 0.08;
        galactusReason = 'Galactus approaching Earth - SYSTEMIC SHOCK WINDOW OPEN';
        for (const exp of exposures.filter(e => 
          ['Fantastic Four', 'Avengers', 'Thor', 'X-Men', 'Spider-Man'].includes(e.canonical_name)
        )) {
          events.push({
            exposure_id: exp.id,
            exposure_name: exp.canonical_name,
            force_type: 'villain_pressure',
            delta_percent: -0.025,
            reason: 'Galactus approach - systemic extinction risk repricing',
            timestamp: new Date(),
          });
        }
        break;
      case 'feeding':
        galactusDelta = -0.04;
        galactusReason = 'Galactus feeding elsewhere - Earth threat reduced';
        break;
      case 'dormant':
        galactusDelta = -0.01;
        galactusReason = 'Galactus dormant - cosmic threat decay';
        break;
    }
    
    if (galactusDelta !== 0) {
      events.push({
        exposure_id: galactus.id,
        exposure_name: galactus.canonical_name,
        force_type: 'villain_pressure',
        delta_percent: galactusDelta,
        reason: galactusReason,
        timestamp: new Date(),
      });
    }
  }
  
  return events;
}

export async function runSimulationTick(
  tick: number,
  config: {
    activeNarratives?: string[];
    memberEvents?: Array<{ team: string; member: string; event: 'departure' | 'return' | 'conflict' }>;
    villainStates?: {
      magneto?: 'allied' | 'hostile' | 'neutral';
      doom?: 'consolidating' | 'expanding' | 'dormant';
      galactus?: 'approaching' | 'dormant' | 'feeding';
    };
  }
): Promise<DriftEvent[]> {
  const allEvents: DriftEvent[] = [];
  
  const [creatorEvents, teamEvents, villainEvents] = await Promise.all([
    computeCreatorDrift(tick, config.activeNarratives || []),
    computeTeamDrift(tick, config.memberEvents || []),
    computeVillainPressure(tick, config.villainStates || {}),
  ]);
  
  allEvents.push(...creatorEvents, ...teamEvents, ...villainEvents);
  
  return allEvents;
}

export async function logDriftEvents(events: DriftEvent[]): Promise<void> {
  console.log('\n[DRIFT ENGINE] Simulation Tick Results');
  console.log('━'.repeat(60));
  
  const byForce = {
    creator_decay: events.filter(e => e.force_type === 'creator_decay'),
    creator_resurgence: events.filter(e => e.force_type === 'creator_resurgence'),
    team_drift: events.filter(e => e.force_type === 'team_drift'),
    villain_pressure: events.filter(e => e.force_type === 'villain_pressure'),
  };
  
  if (byForce.creator_decay.length > 0 || byForce.creator_resurgence.length > 0) {
    console.log('\n[CREATOR FORCES]');
    for (const e of [...byForce.creator_decay, ...byForce.creator_resurgence]) {
      const sign = e.delta_percent >= 0 ? '+' : '';
      console.log(`  ${e.exposure_name}: ${sign}${(e.delta_percent * 100).toFixed(2)}%`);
      console.log(`    → ${e.reason}`);
    }
  }
  
  if (byForce.team_drift.length > 0) {
    console.log('\n[TEAM DRIFT]');
    for (const e of byForce.team_drift) {
      const sign = e.delta_percent >= 0 ? '+' : '';
      console.log(`  ${e.exposure_name}: ${sign}${(e.delta_percent * 100).toFixed(2)}%`);
      console.log(`    → ${e.reason}`);
    }
  }
  
  if (byForce.villain_pressure.length > 0) {
    console.log('\n[VILLAIN PRESSURE]');
    for (const e of byForce.villain_pressure) {
      const sign = e.delta_percent >= 0 ? '+' : '';
      console.log(`  ${e.exposure_name}: ${sign}${(e.delta_percent * 100).toFixed(2)}%`);
      console.log(`    → ${e.reason}`);
    }
  }
  
  console.log('\n' + '━'.repeat(60));
  console.log(`Total drift events: ${events.length}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  (async () => {
    console.log('[DRIFT ENGINE] Phase 4 - Stability Under Motion');
    console.log('Running conservative simulation tick...\n');
    
    const events = await runSimulationTick(1, {
      activeNarratives: [],
      memberEvents: [],
      villainStates: {
        magneto: 'neutral',
        doom: 'dormant',
        galactus: 'dormant',
      },
    });
    
    await logDriftEvents(events);
    
    console.log('\n[DRIFT ENGINE] Dormant state baseline complete.');
    console.log('System stable. Ready for pressure tests.');
  })();
}
