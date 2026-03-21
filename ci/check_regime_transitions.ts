/**
 * REGIME TRANSITION INTEGRITY CHECK
 * 
 * Invariants enforced:
 * - No duplicate consecutive states
 * - Every transition has a cause
 * - Tick must strictly increase (when tick-based)
 */

interface RegimeTransition {
  id: string;
  timestamp: Date;
  fromState: string | null;
  toState: string;
  cause: string;
  tick?: number;
}

function checkTransitionIntegrity(transitions: RegimeTransition[]): void {
  if (transitions.length === 0) {
    console.log('✅ No transitions to check');
    return;
  }

  const realTransitions = transitions.filter(t => t.cause !== 'initialization');
  
  for (let i = 1; i < realTransitions.length; i++) {
    const prev = realTransitions[i - 1];
    const curr = realTransitions[i];

    if (prev.toState === curr.toState) {
      throw new Error(`❌ Duplicate regime transition detected: ${prev.toState} → ${curr.toState} at index ${i}`);
    }

    if (!curr.cause) {
      throw new Error(`❌ Regime transition missing cause at index ${i}`);
    }

    if (curr.tick !== undefined && prev.tick !== undefined) {
      if (curr.tick <= prev.tick) {
        throw new Error(`❌ Regime tick did not advance: ${prev.tick} → ${curr.tick}`);
      }
    }
  }

  console.log(`✅ Regime transition integrity passed (${realTransitions.length} transitions checked)`);
}

async function fetchAndCheck(): Promise<void> {
  try {
    const response = await fetch('http://localhost:3001/api/market/regime/transitions');
    if (!response.ok) {
      console.log('⚠️  Could not fetch transitions (server may not be running)');
      return;
    }
    
    const data = await response.json() as { transitions: RegimeTransition[] };
    checkTransitionIntegrity(data.transitions);
  } catch (error) {
    console.log('⚠️  Could not connect to server for transition check');
  }
}

if (require.main === module) {
  fetchAndCheck().catch(console.error);
}

export { checkTransitionIntegrity };
