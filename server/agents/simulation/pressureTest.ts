import { runSimulationTick, logDriftEvents } from './driftEngine.js';

interface PressureScenario {
  name: string;
  description: string;
  config: Parameters<typeof runSimulationTick>[1];
}

const SCENARIOS: PressureScenario[] = [
  {
    name: 'DORMANT_BASELINE',
    description: 'All forces at rest. System should decay slowly and uniformly.',
    config: {
      activeNarratives: [],
      memberEvents: [],
      villainStates: {
        magneto: 'neutral',
        doom: 'dormant',
        galactus: 'dormant',
      },
    },
  },
  {
    name: 'MAGNETO_FLIP',
    description: 'Magneto transitions from neutral to hostile. X-Men correlation stress test.',
    config: {
      activeNarratives: [],
      memberEvents: [],
      villainStates: {
        magneto: 'hostile',
        doom: 'dormant',
        galactus: 'dormant',
      },
    },
  },
  {
    name: 'DOOM_CONSOLIDATION',
    description: 'Doom consolidating power. Wakanda/FF anti-correlation test.',
    config: {
      activeNarratives: [],
      memberEvents: [],
      villainStates: {
        magneto: 'neutral',
        doom: 'consolidating',
        galactus: 'dormant',
      },
    },
  },
  {
    name: 'GALACTUS_APPROACH',
    description: 'SYSTEMIC SHOCK. Galactus approaching Earth. All defensive assets reprice.',
    config: {
      activeNarratives: [],
      memberEvents: [],
      villainStates: {
        magneto: 'neutral',
        doom: 'dormant',
        galactus: 'approaching',
      },
    },
  },
  {
    name: 'KIRBY_RESURGENCE',
    description: 'Fourth World narrative active. Creator resurgence test.',
    config: {
      activeNarratives: ['Fourth World anniversary celebration', 'New Gods reprint edition'],
      memberEvents: [],
      villainStates: {
        magneto: 'neutral',
        doom: 'dormant',
        galactus: 'dormant',
      },
    },
  },
  {
    name: 'TEAM_FRACTURE',
    description: 'X-Men internal conflict. Team drift under ideological pressure.',
    config: {
      activeNarratives: [],
      memberEvents: [
        { team: 'X-Men', member: 'Cyclops', event: 'conflict' },
        { team: 'X-Men', member: 'Wolverine', event: 'departure' },
      ],
      villainStates: {
        magneto: 'neutral',
        doom: 'dormant',
        galactus: 'dormant',
      },
    },
  },
  {
    name: 'COMBINED_STRESS',
    description: 'Multiple forces active. System stability under compound pressure.',
    config: {
      activeNarratives: ['Watchmen anniversary'],
      memberEvents: [
        { team: 'Fantastic Four', member: 'Human Torch', event: 'return' },
      ],
      villainStates: {
        magneto: 'allied',
        doom: 'expanding',
        galactus: 'dormant',
      },
    },
  },
];

async function runPressureTests() {
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║           PHASE 4 - PRESSURE TEST SUITE                      ║');
  console.log('║           Stability Under Motion                             ║');
  console.log('╚══════════════════════════════════════════════════════════════╝\n');
  
  const scenarioArg = process.argv[2];
  const scenariosToRun = scenarioArg 
    ? SCENARIOS.filter(s => s.name === scenarioArg)
    : SCENARIOS;
  
  if (scenariosToRun.length === 0) {
    console.log(`Unknown scenario: ${scenarioArg}`);
    console.log(`Available: ${SCENARIOS.map(s => s.name).join(', ')}`);
    return;
  }
  
  const results: Array<{
    scenario: string;
    eventCount: number;
    netDelta: number;
    maxSwing: number;
    absorbers: string[];
    amplifiers: string[];
  }> = [];
  
  for (const scenario of scenariosToRun) {
    console.log(`\n${'═'.repeat(64)}`);
    console.log(`SCENARIO: ${scenario.name}`);
    console.log(`${scenario.description}`);
    console.log('═'.repeat(64));
    
    const events = await runSimulationTick(1, scenario.config);
    await logDriftEvents(events);
    
    const netDelta = events.reduce((sum, e) => sum + e.delta_percent, 0);
    const maxSwing = Math.max(...events.map(e => Math.abs(e.delta_percent)), 0);
    
    const absorbers = events
      .filter(e => e.delta_percent < 0 && Math.abs(e.delta_percent) > 0.01)
      .map(e => e.exposure_name);
    
    const amplifiers = events
      .filter(e => e.delta_percent > 0 && e.delta_percent > 0.01)
      .map(e => e.exposure_name);
    
    results.push({
      scenario: scenario.name,
      eventCount: events.length,
      netDelta,
      maxSwing,
      absorbers: [...new Set(absorbers)],
      amplifiers: [...new Set(amplifiers)],
    });
  }
  
  console.log('\n\n');
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║                    ANALYSIS SUMMARY                          ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');
  
  console.log('\n┌────────────────────┬────────┬──────────┬──────────┐');
  console.log('│ Scenario           │ Events │ Net Δ    │ Max Swing│');
  console.log('├────────────────────┼────────┼──────────┼──────────┤');
  
  for (const r of results) {
    const name = r.scenario.substring(0, 18).padEnd(18);
    const events = String(r.eventCount).padStart(6);
    const net = `${(r.netDelta * 100) >= 0 ? '+' : ''}${(r.netDelta * 100).toFixed(2)}%`.padStart(8);
    const swing = `${(r.maxSwing * 100).toFixed(2)}%`.padStart(8);
    console.log(`│ ${name} │${events} │${net} │${swing} │`);
  }
  
  console.log('└────────────────────┴────────┴──────────┴──────────┘');
  
  console.log('\n[SHOCK ABSORBERS] (Exposures that lose value under pressure)');
  const allAbsorbers = results.flatMap(r => r.absorbers);
  const absorberCounts = allAbsorbers.reduce((acc, a) => {
    acc[a] = (acc[a] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  
  for (const [name, count] of Object.entries(absorberCounts).sort((a, b) => b[1] - a[1])) {
    console.log(`  ${name}: appears in ${count} scenario(s)`);
  }
  
  console.log('\n[AMPLIFIERS] (Exposures that gain value under pressure)');
  const allAmplifiers = results.flatMap(r => r.amplifiers);
  const amplifierCounts = allAmplifiers.reduce((acc, a) => {
    acc[a] = (acc[a] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  
  for (const [name, count] of Object.entries(amplifierCounts).sort((a, b) => b[1] - a[1])) {
    console.log(`  ${name}: appears in ${count} scenario(s)`);
  }
  
  const galactusScenario = results.find(r => r.scenario === 'GALACTUS_APPROACH');
  if (galactusScenario && galactusScenario.maxSwing > 0.05) {
    console.log('\n⚠️  SYSTEMIC RISK DETECTED: Galactus approach creates >5% single-event swing');
    console.log('    This is expected behavior - cosmic extinction risk should reprice aggressively.');
  }
  
  const stableCount = results.filter(r => Math.abs(r.netDelta) < 0.05).length;
  console.log(`\n[STABILITY] ${stableCount}/${results.length} scenarios remain within ±5% net delta`);
  
  if (stableCount === results.length) {
    console.log('\n✓ SYSTEM STABLE UNDER MOTION. Ready for Phase 5 (Artifact Binary Test).');
  } else {
    console.log('\n⚠ System shows high volatility in some scenarios. Review before Phase 5.');
  }
}

runPressureTests();
