/**
 * INGEST SUPERVISOR
 * 
 * Keeps ingest processes running by auto-restarting them when they die.
 * Each era runs as a separate child process.
 */

import { spawn, ChildProcess } from 'child_process';
import { Pool } from 'pg';

const pool = new Pool({ connectionString: process.env.SUPABASE_DIRECT_URL || process.env.SUPABASE_POOLER_URL });

interface EraConfig {
  name: string;
  arg: string;
  target: number;
}

const ERAS: EraConfig[] = [
  { name: 'Copper', arg: 'copper', target: 400000 },
  { name: 'Modern', arg: 'modern', target: 500000 },
  { name: 'Independent', arg: 'independent', target: 100000 },
  { name: 'Post-Modern', arg: 'postmodern', target: 100000 },
];

const processes: Map<string, ChildProcess | null> = new Map();
const restartCounts: Map<string, number> = new Map();

async function getCount(table: string): Promise<number> {
  const result = await pool.query(`SELECT COUNT(*) FROM ${table}`);
  return parseInt(result.rows[0].count);
}

function startProcess(era: EraConfig): void {
  console.log(`\n🚀 Starting ${era.name} ingest...`);
  
  const child = spawn('npx', ['tsx', 'simpleCatalogIngest.ts', era.arg], {
    cwd: '/home/runner/workspace/server',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: process.env,
  });
  
  processes.set(era.arg, child);
  
  child.stdout?.on('data', (data) => {
    const lines = data.toString().split('\n').filter((l: string) => l.trim());
    lines.forEach((line: string) => console.log(`[${era.name}] ${line}`));
  });
  
  child.stderr?.on('data', (data) => {
    console.error(`[${era.name} ERR] ${data}`);
  });
  
  child.on('exit', (code) => {
    console.log(`[${era.name}] Process exited with code ${code}`);
    processes.set(era.arg, null);
    
    const count = restartCounts.get(era.arg) || 0;
    restartCounts.set(era.arg, count + 1);
    
    // Restart after a short delay (max 10 restarts per era)
    if (count < 50) {
      const delay = Math.min(5000, 1000 * (count + 1));
      console.log(`[${era.name}] Will restart in ${delay/1000}s (restart #${count + 1})`);
      setTimeout(() => startProcess(era), delay);
    } else {
      console.log(`[${era.name}] Max restarts reached, stopping`);
    }
  });
}

async function printStatus(): Promise<void> {
  console.log('\n═══════════════════════════════════════════════════════════');
  console.log(`  STATUS - ${new Date().toLocaleTimeString()}`);
  console.log('═══════════════════════════════════════════════════════════');
  
  for (const era of ERAS) {
    const table = era.arg === 'postmodern' ? 'post_modern_comics' : 
                  era.arg === 'independent' ? 'independent_era_comics' :
                  `${era.arg}_age_comics`;
    const count = await getCount(table);
    const pct = Math.round(100 * count / era.target);
    const running = processes.get(era.arg) !== null ? '🟢' : '🔴';
    console.log(`${running} ${era.name}: ${count.toLocaleString()} / ${era.target.toLocaleString()} (${pct}%)`);
  }
}

async function main(): Promise<void> {
  console.log('═══════════════════════════════════════════════════════════');
  console.log('  INGEST SUPERVISOR');
  console.log('  Auto-restarts ingest processes when they die');
  console.log('═══════════════════════════════════════════════════════════');
  
  // Start all eras
  for (const era of ERAS) {
    startProcess(era);
    await new Promise(r => setTimeout(r, 2000)); // Stagger starts
  }
  
  // Print status every 2 minutes
  setInterval(printStatus, 120000);
  
  // Initial status after 30 seconds
  setTimeout(printStatus, 30000);
  
  // Keep running
  process.on('SIGINT', () => {
    console.log('\nShutting down...');
    for (const [name, child] of processes) {
      if (child) {
        console.log(`Killing ${name}...`);
        child.kill();
      }
    }
    process.exit(0);
  });
}

main().catch(console.error);
