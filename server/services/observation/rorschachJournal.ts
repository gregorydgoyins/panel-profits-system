/**
 * PANEL PROFITS — RORSCHACH'S JOURNAL
 * Module: observation/journal
 * 
 * Personal noir reflection. Private. Immutable. Non-actionable.
 * 
 * LANGUAGE RULES (SACRED):
 * - Past tense preferred
 * - Noir present allowed ("The clock waits.")
 * - No future tense
 * - No numbers not already visible elsewhere
 * - No advice verbs ("should", "will", "expect")
 * 
 * TRIGGER EVENTS:
 * - Rebalance completion
 * - Drift approaching threshold
 * - Stress test execution
 * - Long inactivity ("system shrug")
 * 
 * This is not analysis. It's confession.
 */

import * as Stenographer from './stenographer';

export interface JournalEntry {
  id: string;
  userId: string;
  timestamp: Date;
  trigger: JournalTrigger;
  system: Stenographer.SystemSource;
  content: string;
  stenographerRef?: string;
  readonly: true;
}

export type JournalTrigger = 
  | 'rebalance_complete'
  | 'drift_approaching'
  | 'stress_test'
  | 'system_shrug'
  | 'threshold_breach'
  | 'constituent_change';

export interface UserJournal {
  userId: string;
  entries: JournalEntry[];
  firstEntry: Date | null;
  lastEntry: Date | null;
  entryCount: number;
  readonly: true;
}

const journals: Map<string, JournalEntry[]> = new Map();
let entryCounter = 0;

function generateEntryId(): string {
  entryCounter++;
  return `JOURNAL-${Date.now()}-${entryCounter.toString().padStart(6, '0')}`;
}

const REBALANCE_TEMPLATES = [
  "The weights shifted. {system} corrected itself. The clock reset.",
  "Rebalance complete. {system} settled into its new shape. Nothing more to do but wait.",
  "It happened quietly. {system} moved. The hand returned to stillness.",
  "{system} rebalanced. The drift that had been accumulating was absorbed. Gone.",
  "Watched {system} restore itself. The allocations aligned. Discipline enforced.",
];

const DRIFT_APPROACHING_TEMPLATES = [
  "{system} drifts. Not yet at threshold. But close.",
  "The hand moves. {system} creeps toward the line. Patience.",
  "Drift accumulates in {system}. The threshold waits, indifferent.",
  "Almost there. {system} approaches the edge. Nothing to do.",
  "Observed {system} nearing its limit. The clock knows.",
];

const STRESS_TEST_TEMPLATES = [
  "{system} was tested. {result}. The scenario played out.",
  "Stress test on {system}. {result}. Numbers revealed themselves.",
  "They ran the scenario. {system} {result}. That's all there was.",
  "{system} faced {scenario}. {result}. The infrastructure held. Or didn't.",
  "The test completed. {system} {result}. No interpretation needed.",
];

const SHRUG_TEMPLATES = [
  "Days passed. {system} did nothing. The market shrugged.",
  "Quiet. {system} unchanged. Sometimes nothing is the answer.",
  "No movement in {system}. The system waited. So did I.",
  "{days} days. {system} unchanged. Stillness has its own rhythm.",
  "The shrug continued. {system} held steady. Nothing wrong with that.",
];

const THRESHOLD_BREACH_TEMPLATES = [
  "{system} crossed the line. Threshold breached. The clock struck.",
  "It happened. {system} exceeded its limit. Observation recorded.",
  "The threshold was not enough. {system} pushed past. Now we watch.",
  "{system} breached. The numbers spoke. The system responded.",
];

const CONSTITUENT_CHANGE_TEMPLATES = [
  "Something was added to {system}. Something removed. The composition shifted.",
  "{system} reconstituted. New faces among the associates.",
  "The index changed. {system} absorbed new constituents. Others departed.",
  "Reconstitution complete. {system} wore a slightly different face.",
];

function selectTemplate(templates: string[]): string {
  return templates[Math.floor(Math.random() * templates.length)];
}

function fillTemplate(
  template: string,
  system: Stenographer.SystemSource,
  vars?: Record<string, string>
): string {
  let result = template.replace(/{system}/g, system);
  
  if (vars) {
    for (const [key, value] of Object.entries(vars)) {
      result = result.replace(new RegExp(`{${key}}`, 'g'), value);
    }
  }
  
  return result;
}

export function generateEntry(
  userId: string,
  trigger: JournalTrigger,
  system: Stenographer.SystemSource,
  vars?: Record<string, string>,
  stenographerRef?: string
): JournalEntry {
  let templates: string[];
  
  switch (trigger) {
    case 'rebalance_complete':
      templates = REBALANCE_TEMPLATES;
      break;
    case 'drift_approaching':
      templates = DRIFT_APPROACHING_TEMPLATES;
      break;
    case 'stress_test':
      templates = STRESS_TEST_TEMPLATES;
      break;
    case 'system_shrug':
      templates = SHRUG_TEMPLATES;
      break;
    case 'threshold_breach':
      templates = THRESHOLD_BREACH_TEMPLATES;
      break;
    case 'constituent_change':
      templates = CONSTITUENT_CHANGE_TEMPLATES;
      break;
    default:
      templates = ["The system behaved. {system} continued."];
  }
  
  const template = selectTemplate(templates);
  const content = fillTemplate(template, system, vars);
  
  const entry: JournalEntry = {
    id: generateEntryId(),
    userId,
    timestamp: new Date(),
    trigger,
    system,
    content,
    stenographerRef,
    readonly: true,
  };
  
  if (!journals.has(userId)) {
    journals.set(userId, []);
  }
  
  journals.get(userId)!.push(entry);
  
  const userEntries = journals.get(userId)!;
  if (userEntries.length > 1000) {
    journals.set(userId, userEntries.slice(-1000));
  }
  
  return entry;
}

export function getUserJournal(userId: string, limit: number = 100): UserJournal {
  const entries = journals.get(userId) || [];
  const limitedEntries = entries.slice(-limit);
  
  return {
    userId,
    entries: limitedEntries.map(e => ({ ...e })),
    firstEntry: limitedEntries.length > 0 ? limitedEntries[0].timestamp : null,
    lastEntry: limitedEntries.length > 0 ? limitedEntries[limitedEntries.length - 1].timestamp : null,
    entryCount: limitedEntries.length,
    readonly: true,
  };
}

export function getEntriesForSystem(
  userId: string,
  system: Stenographer.SystemSource,
  limit: number = 50
): JournalEntry[] {
  const entries = journals.get(userId) || [];
  return entries
    .filter(e => e.system === system)
    .slice(-limit)
    .map(e => ({ ...e }));
}

export function getEntriesByTrigger(
  userId: string,
  trigger: JournalTrigger,
  limit: number = 50
): JournalEntry[] {
  const entries = journals.get(userId) || [];
  return entries
    .filter(e => e.trigger === trigger)
    .slice(-limit)
    .map(e => ({ ...e }));
}

export function getLatestEntry(userId: string): JournalEntry | null {
  const entries = journals.get(userId) || [];
  if (entries.length === 0) return null;
  
  const last = entries[entries.length - 1];
  return { ...last };
}

export function hasEntryForEvent(
  userId: string,
  stenographerRef: string
): boolean {
  const entries = journals.get(userId) || [];
  return entries.some(e => e.stenographerRef === stenographerRef);
}

export function recordRebalance(
  userId: string,
  system: Stenographer.SystemSource,
  stenographerRef?: string
): JournalEntry {
  return generateEntry(userId, 'rebalance_complete', system, {}, stenographerRef);
}

export function recordDriftApproaching(
  userId: string,
  system: Stenographer.SystemSource,
  stenographerRef?: string
): JournalEntry {
  return generateEntry(userId, 'drift_approaching', system, {}, stenographerRef);
}

export function recordStressTest(
  userId: string,
  system: Stenographer.SystemSource,
  scenario: string,
  passed: boolean,
  stenographerRef?: string
): JournalEntry {
  return generateEntry(
    userId,
    'stress_test',
    system,
    {
      scenario,
      result: passed ? 'survived' : 'faltered',
    },
    stenographerRef
  );
}

export function recordShrug(
  userId: string,
  system: Stenographer.SystemSource,
  days: number,
  stenographerRef?: string
): JournalEntry {
  return generateEntry(
    userId,
    'system_shrug',
    system,
    { days: days.toString() },
    stenographerRef
  );
}

export function recordThresholdBreach(
  userId: string,
  system: Stenographer.SystemSource,
  stenographerRef?: string
): JournalEntry {
  return generateEntry(userId, 'threshold_breach', system, {}, stenographerRef);
}

export function recordConstituentChange(
  userId: string,
  system: Stenographer.SystemSource,
  stenographerRef?: string
): JournalEntry {
  return generateEntry(userId, 'constituent_change', system, {}, stenographerRef);
}

export function formatJournalEntry(entry: JournalEntry): string {
  const dateStr = entry.timestamp.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
  });
  
  const timeStr = entry.timestamp.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  
  return `${dateStr}, ${timeStr}.\n\n${entry.content}`;
}

export function formatFullJournal(userId: string, limit: number = 20): string {
  const journal = getUserJournal(userId, limit);
  
  if (journal.entries.length === 0) {
    return "The journal is empty. Nothing observed yet.";
  }
  
  const lines = [
    "RORSCHACH'S JOURNAL",
    "═══════════════════════════════════════════════════════",
    "",
  ];
  
  for (const entry of journal.entries) {
    lines.push(formatJournalEntry(entry));
    lines.push("");
    lines.push("---");
    lines.push("");
  }
  
  lines.push("═══════════════════════════════════════════════════════");
  
  return lines.join("\n");
}

export function clearUserJournal(userId: string): void {
  journals.delete(userId);
}
