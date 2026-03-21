/**
 * FIRM REGISTRY
 * 
 * Central registry for all 5 top-tier mythological firms.
 * 
 * All firms carry the same gods. All markets obey the same Titans.
 * What differs is who learned which lessons, and how much blood it cost them.
 */

import { FirmSchema, MythologicalFrame, RealWorldAnalog } from './schemas';
import { HELIOS } from './firms/helios';
import { GM_FINANCIAL } from './firms/gmFinancial';
import { HUAXIA_CAPITAL } from './firms/huaxiaCapital';
import { KINTSUGI_CAPITAL } from './firms/kintsugiCapital';
import { SKALDIC } from './firms/skaldic';

export const FIRMS: Record<string, FirmSchema> = {
  'helios': HELIOS,
  'gm-financial': GM_FINANCIAL,
  'huaxia-capital': HUAXIA_CAPITAL,
  'kintsugi-capital': KINTSUGI_CAPITAL,
  'skaldic': SKALDIC
};

export const FIRMS_BY_FRAME: Record<MythologicalFrame, FirmSchema> = {
  'GREEK': HELIOS,
  'ROMAN': GM_FINANCIAL,
  'CHINESE': HUAXIA_CAPITAL,
  'JAPANESE': KINTSUGI_CAPITAL,
  'NORSE': SKALDIC
};

export const FIRMS_BY_ANALOG: Record<RealWorldAnalog, FirmSchema> = {
  'BLACKROCK': HELIOS,
  'VANGUARD': GM_FINANCIAL,
  'STATE_STREET': HUAXIA_CAPITAL,
  'FIDELITY': KINTSUGI_CAPITAL,
  'JPMORGAN': SKALDIC
};

export function getFirm(id: string): FirmSchema | undefined {
  return FIRMS[id];
}

export function getFirmByFrame(frame: MythologicalFrame): FirmSchema {
  return FIRMS_BY_FRAME[frame];
}

export function getFirmByAnalog(analog: RealWorldAnalog): FirmSchema {
  return FIRMS_BY_ANALOG[analog];
}

export function getAllFirms(): FirmSchema[] {
  return Object.values(FIRMS);
}

export function getFirmIds(): string[] {
  return Object.keys(FIRMS);
}

export interface PublicFirmInfo {
  id: string;
  name: string;
  shortName: string;
  founded: number;
  headquarters: string;
  aum: string;
  executiveCount: number;
  boardMemberCount: number;
}

export function getPublicFirmInfo(firm: FirmSchema): PublicFirmInfo {
  return {
    id: firm.id,
    name: firm.name,
    shortName: firm.shortName,
    founded: firm.founded,
    headquarters: firm.headquarters,
    aum: firm.aum,
    executiveCount: firm.gods.length,
    boardMemberCount: firm.titans.length
  };
}

export interface PublicExecutive {
  name: string;
  title: string;
  operationalPurpose: string;
}

export function getPublicExecutives(firm: FirmSchema): PublicExecutive[] {
  return firm.gods.map(god => ({
    name: god.humanName,
    title: god.title,
    operationalPurpose: god.operationalPurpose
  }));
}

export interface PublicBoardMember {
  name: string;
  title: string;
  house: string;
}

export function getPublicBoardMembers(firm: FirmSchema): PublicBoardMember[] {
  return firm.titans.map(titan => ({
    name: titan.humanName,
    title: titan.title,
    house: titan.house
  }));
}

export function getFirmSummary(): {
  totalFirms: number;
  totalAUM: string;
  frames: MythologicalFrame[];
  firms: PublicFirmInfo[];
} {
  const firms = getAllFirms();
  const totalAUM = firms.reduce((sum, f) => {
    const numStr = f.aum.replace(/[$T,]/g, '');
    return sum + parseFloat(numStr);
  }, 0);
  
  return {
    totalFirms: firms.length,
    totalAUM: `$${totalAUM.toFixed(2)}T`,
    frames: ['GREEK', 'ROMAN', 'CHINESE', 'JAPANESE', 'NORSE'],
    firms: firms.map(getPublicFirmInfo)
  };
}

export function compareFirmMatrices(): {
  firmId: string;
  frame: MythologicalFrame;
  matrix: {
    continuity: number;
    timing: number;
    delay: number;
    irreversibility: number;
    clearing: number;
  };
  behavioralFlavor: string;
}[] {
  return getAllFirms().map(firm => ({
    firmId: firm.id,
    frame: firm.frame,
    matrix: {
      continuity: firm.titanMatrix.continuity_threshold,
      timing: firm.titanMatrix.timing_window,
      delay: firm.titanMatrix.delay_floor,
      irreversibility: firm.titanMatrix.irreversibility_gate,
      clearing: firm.titanMatrix.clearing_reserve
    },
    behavioralFlavor: firm.firmBehavioralFlavor
  }));
}
