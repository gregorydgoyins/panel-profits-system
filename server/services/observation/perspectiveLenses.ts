/**
 * PANEL PROFITS — PERSPECTIVE LENSES
 * Module: observation/lenses
 * 
 * Epistemological filters — same data, different voice.
 * 
 * ALLOWED LENSES (LOCKED):
 * - The Auditor
 * - The Poet
 * - The Archivist
 * - The Child
 * - The Prosecutor
 * 
 * RULES:
 * - Lenses never mix
 * - Switching lenses never changes data
 * - Tone changes, content does not
 * 
 * This is epistemology, not content.
 */

import type { CrimebustersDossier } from './crimebustersDossier';
import type { Stratum, Fossil, CoreSample } from './coreSample';
import type { ClockFace } from './bloodstainClock';
import * as Stenographer from './stenographer';

export type LensType = 
  | 'auditor'     // Hyper-precise, every decimal
  | 'poet'        // Minimal, sparse, one image per entry
  | 'archivist'   // Ancient history, formal record-keeping
  | 'child'       // Simple language, no jargon
  | 'prosecutor'; // Interrogative, accusatory phrasing

export interface LensedView<T> {
  lens: LensType;
  originalData: T;
  renderedContent: string;
  readonly: true;
}

export interface LensConfiguration {
  lens: LensType;
  name: string;
  description: string;
  toneGuide: string;
  readonly: true;
}

export const LENS_CONFIGURATIONS: Record<LensType, LensConfiguration> = {
  auditor: {
    lens: 'auditor',
    name: 'The Auditor',
    description: 'Every decimal. Every timestamp. No narrative flourish.',
    toneGuide: 'Hyper-precise, clinical, exhaustive detail',
    readonly: true,
  },
  poet: {
    lens: 'poet',
    name: 'The Poet',
    description: 'Minimal. Sparse. One image per entry.',
    toneGuide: 'Minimalist, fragmented, evocative',
    readonly: true,
  },
  archivist: {
    lens: 'archivist',
    name: 'The Archivist',
    description: 'As if recording for future historians.',
    toneGuide: 'Formal, antiquated language, third-person distant',
    readonly: true,
  },
  child: {
    lens: 'child',
    name: 'The Child',
    description: 'Simple words. No jargon. Clear.',
    toneGuide: 'Plain language, short sentences, no technical terms',
    readonly: true,
  },
  prosecutor: {
    lens: 'prosecutor',
    name: 'The Prosecutor',
    description: 'Interrogative. Accusatory. Still factual.',
    toneGuide: 'Questions, implications, cross-examination style',
    readonly: true,
  },
};

function renderAsAuditor(data: unknown): string {
  if (typeof data === 'number') {
    return data.toFixed(10);
  }
  if (data instanceof Date) {
    return data.toISOString();
  }
  if (typeof data === 'object' && data !== null) {
    return JSON.stringify(data, null, 2);
  }
  return String(data);
}

function renderAsPoet(data: unknown): string {
  if (typeof data === 'number') {
    if (data < 0.01) return 'almost nothing';
    if (data < 0.1) return 'a whisper';
    if (data < 0.5) return 'half-light';
    if (data < 1) return 'nearly whole';
    return 'complete';
  }
  if (data instanceof Date) {
    const now = new Date();
    const diff = now.getTime() - data.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    if (days === 0) return 'today';
    if (days === 1) return 'yesterday';
    if (days < 7) return 'days ago';
    if (days < 30) return 'weeks past';
    return 'long ago';
  }
  return String(data).split(' ').slice(0, 5).join(' ') + '...';
}

function renderAsArchivist(data: unknown): string {
  if (typeof data === 'number') {
    return `the quantity of ${data.toFixed(4)} was recorded`;
  }
  if (data instanceof Date) {
    const options: Intl.DateTimeFormatOptions = {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      era: 'short',
    };
    return `in the year of ${data.getFullYear()}, on the ${data.getDate()}th day of ${data.toLocaleString('en-US', { month: 'long' })}`;
  }
  return `It was written: "${String(data)}"`;
}

function renderAsChild(data: unknown): string {
  if (typeof data === 'number') {
    if (data < 0.01) return 'very small';
    if (data < 0.1) return 'small';
    if (data < 0.5) return 'medium';
    if (data < 1) return 'big';
    return 'very big';
  }
  if (data instanceof Date) {
    const now = new Date();
    const diff = now.getTime() - data.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    if (days === 0) return 'today';
    if (days === 1) return 'yesterday';
    if (days < 7) return 'a few days ago';
    if (days < 30) return 'a while ago';
    return 'a long time ago';
  }
  return String(data).replace(/[A-Z_]{2,}/g, 'something');
}

function renderAsProsecutor(data: unknown): string {
  if (typeof data === 'number') {
    return `And the value was ${data.toFixed(4)}. Is that not correct?`;
  }
  if (data instanceof Date) {
    return `On ${data.toISOString()}, something occurred. Can you explain?`;
  }
  return `You claim "${String(data)}". But is that the whole truth?`;
}

export function applyLens<T>(lens: LensType, data: T): LensedView<T> {
  let rendered: string;
  
  switch (lens) {
    case 'auditor':
      rendered = renderAsAuditor(data);
      break;
    case 'poet':
      rendered = renderAsPoet(data);
      break;
    case 'archivist':
      rendered = renderAsArchivist(data);
      break;
    case 'child':
      rendered = renderAsChild(data);
      break;
    case 'prosecutor':
      rendered = renderAsProsecutor(data);
      break;
  }
  
  return {
    lens,
    originalData: data,
    renderedContent: rendered,
    readonly: true,
  };
}

export function renderClockThroughLens(clock: ClockFace, lens: LensType): string {
  const { handPosition, driftRatio, phase } = clock;
  
  switch (lens) {
    case 'auditor':
      return [
        `Clock State Analysis`,
        `Hand Position: ${handPosition.toFixed(10)}`,
        `Drift Ratio: ${driftRatio.toFixed(10)}`,
        `Temporal Ratio: ${clock.temporalRatio.toFixed(10)}`,
        `Phase Classification: ${phase}`,
        `Last Movement: ${clock.lastMovement?.toISOString() ?? 'NULL'}`,
      ].join('\n');
      
    case 'poet':
      if (phase === 'stillness') return 'The clock sleeps.';
      if (phase === 'waiting') return 'Time drifts.';
      if (phase === 'tension') return 'The hand trembles.';
      return 'Almost.';
      
    case 'archivist':
      return `In the annals of ${clock.system}, the great clock stood at ${(handPosition * 100).toFixed(1)} marks upon the dial. The chroniclers noted the phase as "${phase}", a designation of some import in those times.`;
      
    case 'child':
      if (phase === 'stillness') return 'The clock is pretty still right now.';
      if (phase === 'waiting') return 'The clock is moving a little bit.';
      if (phase === 'tension') return 'The clock is getting close to something.';
      return 'The clock is almost there!';
      
    case 'prosecutor':
      return `The clock reads ${(handPosition * 100).toFixed(2)}%. And you expect us to believe the system is stable? At ${phase} phase? With drift at ${(driftRatio * 100).toFixed(2)}%?`;
  }
}

export function renderStenographerEntryThroughLens(
  entry: Stenographer.StenographerEntry,
  lens: LensType
): string {
  const formatted = Stenographer.formatEntry(entry);
  
  switch (lens) {
    case 'auditor':
      return [
        `Entry ID: ${entry.id}`,
        `Timestamp: ${entry.timestamp.toISOString()}`,
        `System: ${entry.system}`,
        `Event Type: ${entry.event}`,
        `Details: ${entry.details}`,
        `Checksum: ${entry.id.slice(-8)}`,
      ].join('\n');
      
    case 'poet':
      const words = entry.details.split(' ').slice(0, 3).join(' ');
      return `${words}...`;
      
    case 'archivist':
      return `On the date of ${entry.timestamp.toISOString()}, the system designated "${entry.system}" did produce the following record: "${entry.event}". The particulars were thus: ${entry.details}`;
      
    case 'child':
      return `${entry.system} did something called ${entry.event.toLowerCase().replace(/_/g, ' ')}. It was ${entry.details.toLowerCase().slice(0, 30)}...`;
      
    case 'prosecutor':
      return `At precisely ${formatted.split(' — ')[0]}, the system recorded ${entry.event}. "${entry.details}" — those are your words, are they not? What were you trying to hide?`;
  }
}

export function renderStratumThroughLens(stratum: Stratum, lens: LensType): string {
  switch (lens) {
    case 'auditor':
      return [
        `Stratum ID: ${stratum.id}`,
        `Depth: ${stratum.depth}`,
        `Era Classification: ${stratum.era}`,
        `Timestamp: ${stratum.timestamp.toISOString()}`,
        `Event Type: ${stratum.eventType}`,
        `Fossil Count: ${stratum.fossils.length}`,
        `Compression State: ${stratum.compressed}`,
        `Stenographer References: ${stratum.stenographerRefs.join(', ')}`,
      ].join('\n');
      
    case 'poet':
      const fossilNote = stratum.fossils.length > 0 ? '. Bones inside.' : '.';
      if (stratum.era === 'ancient') return `Deep layer. Compressed${fossilNote}`;
      if (stratum.era === 'distant') return `Fading memory${fossilNote}`;
      if (stratum.era === 'near') return `Still warm${fossilNote}`;
      return `Fresh earth${fossilNote}`;
      
    case 'archivist':
      return `In the ${stratum.era} period, at depth ${stratum.depth} of the geological record, there occurred a ${stratum.eventType}. The stratum bears ${stratum.fossils.length} preserved specimens of note.`;
      
    case 'child':
      const howDeep = stratum.depth < 5 ? 'near the top' : stratum.depth < 20 ? 'kind of deep' : 'really really deep';
      return `This layer is ${howDeep}. It's from ${stratum.era === 'ancient' ? 'a long long time ago' : stratum.era === 'recent' ? 'just now' : 'a while back'}. There are ${stratum.fossils.length} cool things inside.`;
      
    case 'prosecutor':
      return `Layer ${stratum.depth}. Era: ${stratum.era}. You claim this ${stratum.eventType} occurred on ${stratum.timestamp.toISOString()}. But ${stratum.fossils.length} fossils tell a different story. What really happened in that stratum?`;
  }
}

export function renderFossilThroughLens(fossil: Fossil, lens: LensType): string {
  switch (lens) {
    case 'auditor':
      return [
        `Fossil ID: ${fossil.id}`,
        `Type: ${fossil.type}`,
        `Timestamp: ${fossil.timestamp.toISOString()}`,
        `Significance: ${fossil.significance}`,
        `Description: ${fossil.description}`,
      ].join('\n');
      
    case 'poet':
      if (fossil.significance === 'remarkable') return `A scar.`;
      if (fossil.significance === 'notable') return `A mark.`;
      return `Dust.`;
      
    case 'archivist':
      return `Among the preserved specimens was found a ${fossil.type}, deemed ${fossil.significance} by the scholars of that age. Its inscription read: "${fossil.description}"`;
      
    case 'child':
      return `We found a ${fossil.type.replace(/_/g, ' ')}! It's ${fossil.significance === 'remarkable' ? 'really important' : fossil.significance === 'notable' ? 'kind of interesting' : 'just okay'}.`;
      
    case 'prosecutor':
      return `A ${fossil.type} was found. Marked "${fossil.significance}." The description states: "${fossil.description}". Convenient, isn't it? Who classified this fossil, and why?`;
  }
}

export function getLensConfiguration(lens: LensType): LensConfiguration {
  return { ...LENS_CONFIGURATIONS[lens] };
}

export function getAllLenses(): LensConfiguration[] {
  return Object.values(LENS_CONFIGURATIONS).map(c => ({ ...c }));
}

export function renderDossierSummaryThroughLens(
  dossier: CrimebustersDossier,
  lens: LensType
): string {
  const { subjectId, classification, subjectProfile } = dossier;
  
  switch (lens) {
    case 'auditor':
      return [
        `Dossier Summary Report`,
        `Subject ID: ${subjectId}`,
        `Classification: ${classification}`,
        `Type: ${subjectProfile.type}`,
        `Expense Ratio: ${(subjectProfile.expenseRatio * 100).toFixed(4)}%`,
        `Drift Threshold: ${subjectProfile.driftThreshold.toFixed(4)}%`,
        `Associates Count: ${dossier.knownAssociates.length}`,
        `Movement Records: ${dossier.movementHistory.length}`,
        `Stress Tests Passed: ${dossier.riskAssessment.stressTestsPassed}`,
        `Stress Tests Failed: ${dossier.riskAssessment.stressTestsFailed}`,
      ].join('\n');
      
    case 'poet':
      if (classification === 'ROUTINE') return `${subjectId}. Quiet.`;
      if (classification === 'OPEN_FILE') return `${subjectId}. Watching.`;
      return `${subjectId}. Circling.`;
      
    case 'archivist':
      return `In the records of the Bureau, the subject known as "${subjectId}" was classified as "${classification}". Its mandate, as recorded in the ancient texts, was thus: "${subjectProfile.mandate}". ${dossier.knownAssociates.length} associates were documented.`;
      
    case 'child':
      return `This is ${subjectId}. It's a ${subjectProfile.type.toLowerCase().replace(/_/g, ' ')}. Right now it's "${classification.toLowerCase().replace(/_/g, ' ')}". It has ${dossier.knownAssociates.length} friends.`;
      
    case 'prosecutor':
      return `Subject ${subjectId}. Classification: ${classification}. ${dossier.movementHistory.length} movements on record. ${dossier.riskAssessment.stressTestsFailed} stress test failures. And yet, you claim this entity operates within acceptable parameters? Explain yourself.`;
  }
}
