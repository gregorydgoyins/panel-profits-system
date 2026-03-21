import { useQuery } from '@tanstack/react-query';

export const CAREER_LEVELS = {
  PAPER_TRADER: 0,
  ASSOCIATE: 1,
  JUNIOR_BROKER: 2,
  BROKER: 3,
  ANALYST: 4,
  DESK_LEAD: 5,
  SENIOR_BROKER: 6,
  PARTNER: 7,
  C_LEVEL: 8,
  PRINCIPAL: 9,
} as const;

export const CAREER_LEVEL_NAMES: Record<number, string> = {
  0: 'Paper Trader',
  1: 'Associate',
  2: 'Junior Broker',
  3: 'Broker',
  4: 'Analyst',
  5: 'Desk Lead',
  6: 'Senior Broker',
  7: 'Partner',
  8: 'C-Level Executive',
  9: 'Principal',
};

export interface IntelligenceAccessMatrix {
  marketPulse: boolean | string;
  netDemand: boolean | string;
  houseLens: boolean | string;
  storyImpact: boolean | string;
  shadowPressure: boolean | string;
  counterfactuals: boolean | string;
  explainability: boolean | string;
  bureauVisible: boolean | string;
}

export interface CareerState {
  careerLevel: number;
  careerLevelName: string;
  firmId: string | null;
  houseId: string | null;
  pledgeClassId: string | null;
  hasPaperResume: boolean;
  isAdmin: boolean;
  intelligenceAccess: IntelligenceAccessMatrix;
  bureauEnabled: boolean;
  levelAchievedAt?: string;
}

export interface IntelligenceAccessCheck {
  feature: string;
  careerLevel: number;
  careerLevelName: string;
  isAdmin: boolean;
  allowed: boolean;
  accessLevel?: string;
  reason?: string;
  bureauEnabled: boolean;
}

async function fetchCareerStatus(playerId?: string): Promise<CareerState> {
  const url = playerId 
    ? `/api/career/status?player_id=${playerId}`
    : `/api/career/status`;
    
  const response = await fetch(url);
  if (!response.ok) throw new Error('Failed to fetch career status');
  const data = await response.json();
  return data;
}

async function fetchIntelligenceAccess(feature: string, playerId?: string): Promise<IntelligenceAccessCheck> {
  let url = `/api/career/intelligence-access?feature=${feature}`;
  if (playerId) url += `&player_id=${playerId}`;
  
  const response = await fetch(url);
  if (!response.ok) throw new Error('Failed to check intelligence access');
  const data = await response.json();
  return data;
}

async function fetchAccessMatrix(playerId?: string): Promise<{
  bureauEnabled: boolean;
  careerLevel: number;
  careerLevelName: string;
  isAdmin: boolean;
  accessGranted: boolean;
  reason?: string;
  accessMatrix: IntelligenceAccessMatrix | null;
}> {
  const url = playerId
    ? `/api/intelligence/access-matrix?player_id=${playerId}`
    : `/api/intelligence/access-matrix`;
    
  const response = await fetch(url);
  if (!response.ok) throw new Error('Failed to fetch access matrix');
  return response.json();
}

export function useCareerStatus(playerId?: string) {
  return useQuery({
    queryKey: ['career-status', playerId],
    queryFn: () => fetchCareerStatus(playerId),
    staleTime: 30000,
    retry: 1,
  });
}

export function useIntelligenceAccess(feature: string, playerId?: string) {
  return useQuery({
    queryKey: ['intelligence-access', feature, playerId],
    queryFn: () => fetchIntelligenceAccess(feature, playerId),
    staleTime: 30000,
    retry: 1,
  });
}

export function useAccessMatrix(playerId?: string) {
  return useQuery({
    queryKey: ['access-matrix', playerId],
    queryFn: () => fetchAccessMatrix(playerId),
    staleTime: 30000,
    retry: 1,
  });
}

export function canAccessFeature(
  accessMatrix: IntelligenceAccessMatrix | null,
  feature: keyof IntelligenceAccessMatrix,
  isAdmin: boolean = false
): { allowed: boolean; accessLevel: string } {
  if (isAdmin) return { allowed: true, accessLevel: 'full' };
  if (!accessMatrix) return { allowed: false, accessLevel: 'none' };
  
  const access = accessMatrix[feature];
  
  if (access === false) return { allowed: false, accessLevel: 'none' };
  if (access === true) return { allowed: true, accessLevel: 'full' };
  
  return { allowed: true, accessLevel: access as string };
}

export function getProgressionMessage(careerLevel: number, targetLevel: number): string {
  if (careerLevel >= targetLevel) return '';
  
  const targetName = CAREER_LEVEL_NAMES[targetLevel];
  const levelsRemaining = targetLevel - careerLevel;
  
  if (levelsRemaining === 1) {
    return `Advancement to ${targetName} will expand your observation depth.`;
  }
  
  return `${levelsRemaining} career advancements required before this context becomes available.`;
}

export function isPaperTrader(careerLevel: number): boolean {
  return careerLevel === CAREER_LEVELS.PAPER_TRADER;
}

export function isHiredByFirm(careerLevel: number): boolean {
  return careerLevel >= CAREER_LEVELS.ASSOCIATE;
}

export function hasPledgeClass(careerLevel: number): boolean {
  return careerLevel >= CAREER_LEVELS.ASSOCIATE;
}
