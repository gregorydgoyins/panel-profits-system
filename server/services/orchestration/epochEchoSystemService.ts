/**
 * EPOCH ECHO SYSTEM SERVICE
 * 
 * Timezone-aware news propagation across global firms.
 * Events cascade through time zones, creating echoes that higher-tier
 * players can observe before lower-tier players realize the impact.
 * 
 * TONAL COVENANT COMPLIANCE:
 * - Echoes reveal the interconnectedness of global markets
 * - Lower tiers see "Market conditions shifting" - NOT "Access denied"
 * - Higher tiers see the echo map - revealing how little control anyone has
 * - The market is bigger than any single participant
 * 
 * ECHO PROPAGATION:
 * 1. News hits origin timezone (e.g., Tokyo 9 AM JST)
 * 2. Affected firms in that timezone react immediately
 * 3. Echo propagates to overlapping timezones over hours
 * 4. NY-relative scheduling shows when echoes arrive at each firm
 * 5. Lower tiers see delayed, simplified versions
 * 
 * VISIBILITY BY TIER:
 * - T0-T2: See nothing until echo arrives at their firm
 * - T3-T4: See "Conditions shifting in [region]" 6 hours before
 * - T5-T6: See firm names preparing, stress directions
 * - T7-T8: See echo map with timing, can see specific preparations
 * - T9: Full echo map with Titan-level anticipation
 */

import { 
  CANONICAL_FIRMS, 
  FirmDefinition, 
  getFirmById,
  AssetClass 
} from '../../data/canonicalFirms.js';

export type EchoOriginRegion = 'ASIA_PACIFIC' | 'EUROPE' | 'AMERICAS' | 'GLOBAL';

export type EchoStatus = 'PROPAGATING' | 'ARRIVING' | 'ACTIVE' | 'FADING' | 'RESOLVED';

export interface NewsEcho {
  id: string;
  originEventId: string;
  headline: string;
  originRegion: EchoOriginRegion;
  originFirmIds: string[];
  originTime: Date;
  assetClassAffected: AssetClass | 'ALL';
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  propagationPath: EchoPropagationNode[];
  currentStatus: EchoStatus;
  createdAt: Date;
  resolvedAt: Date | null;
}

export interface EchoPropagationNode {
  firmId: string;
  firmName: string;
  region: EchoOriginRegion;
  arrivalTimeNY: Date;
  localArrivalTime: Date;
  hoursFromOrigin: number;
  status: 'PENDING' | 'PREPARING' | 'IMPACTED' | 'RECOVERING';
  stressDirection: 'UP' | 'DOWN' | 'VOLATILE';
  preparationActions: string[];
  visibilityMinTier: number;
}

export interface EchoMapView {
  echoId: string;
  headline: string;
  originRegion: EchoOriginRegion;
  playerTier: number;
  visibleNodes: EchoNodeView[];
  hiddenNodeCount: number;
  summaryMessage: string;
  hoursUntilPlayerImpact: number | null;
}

export interface EchoNodeView {
  firmId: string;
  firmName: string;
  region: EchoOriginRegion;
  status: string;
  stressIndicator: string;
  hoursFromNow: number;
  isPlayerFirm: boolean;
}

const REGION_TIMEZONE_RANGES: Record<EchoOriginRegion, { min: number; max: number }> = {
  'ASIA_PACIFIC': { min: 8, max: 14 },
  'EUROPE': { min: 0, max: 3 },
  'AMERICAS': { min: -8, max: -4 },
  'GLOBAL': { min: -12, max: 14 }
};

const REGION_LABELS: Record<EchoOriginRegion, string> = {
  'ASIA_PACIFIC': 'Asia-Pacific markets',
  'EUROPE': 'European markets',
  'AMERICAS': 'Americas markets',
  'GLOBAL': 'Global markets'
};

const TIER_VISIBILITY: Record<number, {
  hoursAhead: number;
  canSeeFirmNames: boolean;
  canSeePreparations: boolean;
  canSeeStressDirection: boolean;
}> = {
  0: { hoursAhead: 0, canSeeFirmNames: false, canSeePreparations: false, canSeeStressDirection: false },
  1: { hoursAhead: 0, canSeeFirmNames: false, canSeePreparations: false, canSeeStressDirection: false },
  2: { hoursAhead: 0, canSeeFirmNames: false, canSeePreparations: false, canSeeStressDirection: false },
  3: { hoursAhead: 6, canSeeFirmNames: false, canSeePreparations: false, canSeeStressDirection: false },
  4: { hoursAhead: 6, canSeeFirmNames: false, canSeePreparations: false, canSeeStressDirection: true },
  5: { hoursAhead: 12, canSeeFirmNames: true, canSeePreparations: false, canSeeStressDirection: true },
  6: { hoursAhead: 12, canSeeFirmNames: true, canSeePreparations: true, canSeeStressDirection: true },
  7: { hoursAhead: 18, canSeeFirmNames: true, canSeePreparations: true, canSeeStressDirection: true },
  8: { hoursAhead: 24, canSeeFirmNames: true, canSeePreparations: true, canSeeStressDirection: true },
  9: { hoursAhead: 48, canSeeFirmNames: true, canSeePreparations: true, canSeeStressDirection: true }
};

const PREPARATION_ACTIONS = [
  'Reviewing margin positions',
  'Adjusting hedge ratios',
  'Preparing liquidity buffers',
  'Consulting risk committee',
  'Monitoring exposure levels',
  'Repositioning portfolios',
  'Alerting key clients',
  'Updating stress models'
];

class EpochEchoSystemService {
  private activeEchoes: Map<string, NewsEcho> = new Map();
  private resolvedEchoes: NewsEcho[] = [];
  
  public createEcho(params: {
    originEventId: string;
    headline: string;
    originFirmIds: string[];
    assetClassAffected: AssetClass | 'ALL';
    severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
    originTime?: Date;
  }): NewsEcho {
    const originTime = params.originTime || new Date();
    const originRegion = this.determineOriginRegion(params.originFirmIds);
    
    const propagationPath = this.calculatePropagationPath(
      params.originFirmIds,
      originTime,
      params.severity
    );
    
    const echo: NewsEcho = {
      id: `echo-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      originEventId: params.originEventId,
      headline: params.headline,
      originRegion,
      originFirmIds: params.originFirmIds,
      originTime,
      assetClassAffected: params.assetClassAffected,
      severity: params.severity,
      propagationPath,
      currentStatus: 'PROPAGATING',
      createdAt: new Date(),
      resolvedAt: null
    };
    
    this.activeEchoes.set(echo.id, echo);
    return echo;
  }
  
  private determineOriginRegion(firmIds: string[]): EchoOriginRegion {
    if (firmIds.length === 0) return 'GLOBAL';
    
    const regions: EchoOriginRegion[] = [];
    
    for (const firmId of firmIds) {
      const firm = getFirmById(firmId);
      if (!firm) continue;
      
      const offset = firm.utcOffset;
      if (offset >= 8) regions.push('ASIA_PACIFIC');
      else if (offset >= 0) regions.push('EUROPE');
      else regions.push('AMERICAS');
    }
    
    if (regions.length === 0) return 'GLOBAL';
    
    const regionCounts = regions.reduce((acc, r) => {
      acc[r] = (acc[r] || 0) + 1;
      return acc;
    }, {} as Record<EchoOriginRegion, number>);
    
    const sorted = Object.entries(regionCounts).sort((a, b) => b[1] - a[1]);
    return sorted[0][0] as EchoOriginRegion;
  }
  
  private calculatePropagationPath(
    originFirmIds: string[],
    originTime: Date,
    severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
  ): EchoPropagationNode[] {
    const path: EchoPropagationNode[] = [];
    const processedFirms = new Set(originFirmIds);
    
    for (const firmId of originFirmIds) {
      const firm = getFirmById(firmId);
      if (!firm) continue;
      
      path.push(this.createPropagationNode(firm, originTime, 0, severity, true));
    }
    
    const firmsByOffset = [...CANONICAL_FIRMS]
      .filter(f => !processedFirms.has(f.id))
      .sort((a, b) => {
        const originOffset = path[0]?.hoursFromOrigin !== undefined ? 
          getFirmById(originFirmIds[0])?.utcOffset || 0 : 0;
        const diffA = Math.abs(a.utcOffset - originOffset);
        const diffB = Math.abs(b.utcOffset - originOffset);
        return diffA - diffB;
      });
    
    let currentHours = 0;
    for (const firm of firmsByOffset) {
      currentHours += this.calculatePropagationDelay(severity, currentHours);
      path.push(this.createPropagationNode(firm, originTime, currentHours, severity, false));
    }
    
    return path;
  }
  
  private calculatePropagationDelay(severity: string, currentHours: number): number {
    const baseDelay: Record<string, number> = {
      'CRITICAL': 0.5,
      'HIGH': 1,
      'MEDIUM': 2,
      'LOW': 4
    };
    
    const delay = baseDelay[severity] || 2;
    const variation = (Math.random() - 0.5) * delay * 0.3;
    return Math.max(0.25, delay + variation);
  }
  
  private createPropagationNode(
    firm: FirmDefinition,
    originTime: Date,
    hoursFromOrigin: number,
    severity: string,
    isOrigin: boolean
  ): EchoPropagationNode {
    const arrivalTimeNY = new Date(originTime.getTime() + hoursFromOrigin * 3600000);
    const localArrivalTime = this.toFirmLocalTime(arrivalTimeNY, firm);
    
    const stressDirections: ('UP' | 'DOWN' | 'VOLATILE')[] = ['UP', 'DOWN', 'VOLATILE'];
    const stressDirection = stressDirections[Math.floor(Math.random() * 3)];
    
    const actionCount = severity === 'CRITICAL' ? 4 : severity === 'HIGH' ? 3 : 2;
    const shuffled = [...PREPARATION_ACTIONS].sort(() => Math.random() - 0.5);
    const preparationActions = shuffled.slice(0, actionCount);
    
    const minTier = isOrigin ? 3 : 
                   hoursFromOrigin < 6 ? 4 :
                   hoursFromOrigin < 12 ? 5 :
                   hoursFromOrigin < 24 ? 6 : 7;
    
    return {
      firmId: firm.id,
      firmName: firm.name,
      region: this.firmToRegion(firm),
      arrivalTimeNY,
      localArrivalTime,
      hoursFromOrigin,
      status: isOrigin ? 'IMPACTED' : 'PENDING',
      stressDirection,
      preparationActions,
      visibilityMinTier: minTier
    };
  }
  
  private toFirmLocalTime(nyTime: Date, firm: FirmDefinition): Date {
    const nyOffset = -5;
    const firmOffset = firm.utcOffset;
    const diff = firmOffset - nyOffset;
    return new Date(nyTime.getTime() + diff * 3600000);
  }
  
  private firmToRegion(firm: FirmDefinition): EchoOriginRegion {
    const offset = firm.utcOffset;
    if (offset >= 8) return 'ASIA_PACIFIC';
    if (offset >= 0) return 'EUROPE';
    return 'AMERICAS';
  }
  
  public getEchoMapView(echoId: string, playerTier: number, playerFirmId?: string): EchoMapView | null {
    const echo = this.activeEchoes.get(echoId);
    if (!echo) return null;
    
    const tierConfig = TIER_VISIBILITY[playerTier] || TIER_VISIBILITY[0];
    const now = new Date();
    
    const visibleNodes: EchoNodeView[] = [];
    let hiddenNodeCount = 0;
    let playerImpactHours: number | null = null;
    
    for (const node of echo.propagationPath) {
      const hoursFromNow = (node.arrivalTimeNY.getTime() - now.getTime()) / 3600000;
      const isPlayerFirm = node.firmId === playerFirmId;
      
      if (isPlayerFirm) {
        playerImpactHours = Math.max(0, hoursFromNow);
      }
      
      if (hoursFromNow <= tierConfig.hoursAhead || node.status === 'IMPACTED' || isPlayerFirm) {
        visibleNodes.push({
          firmId: tierConfig.canSeeFirmNames ? node.firmId : '[Undisclosed]',
          firmName: tierConfig.canSeeFirmNames ? node.firmName : '[Market Participant]',
          region: node.region,
          status: this.formatNodeStatus(node, tierConfig),
          stressIndicator: tierConfig.canSeeStressDirection ? 
            this.formatStressDirection(node.stressDirection) : '[Assessing]',
          hoursFromNow: Math.round(hoursFromNow * 10) / 10,
          isPlayerFirm
        });
      } else {
        hiddenNodeCount++;
      }
    }
    
    const summaryMessage = this.formatSummaryMessage(
      echo,
      visibleNodes.length,
      hiddenNodeCount,
      playerTier,
      playerImpactHours
    );
    
    return {
      echoId: echo.id,
      headline: echo.headline,
      originRegion: echo.originRegion,
      playerTier,
      visibleNodes,
      hiddenNodeCount,
      summaryMessage,
      hoursUntilPlayerImpact: playerImpactHours
    };
  }
  
  private formatNodeStatus(
    node: EchoPropagationNode,
    tierConfig: typeof TIER_VISIBILITY[0]
  ): string {
    if (!tierConfig.canSeePreparations) {
      if (node.status === 'IMPACTED') return 'Conditions shifting';
      if (node.status === 'PREPARING') return 'Monitoring situation';
      return 'Normal operations';
    }
    
    if (node.status === 'IMPACTED') return 'Active response underway';
    if (node.status === 'PREPARING') return node.preparationActions[0] || 'Preparing';
    if (node.status === 'RECOVERING') return 'Stabilizing positions';
    return 'Awaiting developments';
  }
  
  private formatStressDirection(direction: 'UP' | 'DOWN' | 'VOLATILE'): string {
    switch (direction) {
      case 'UP': return '↑ Elevated';
      case 'DOWN': return '↓ Reduced';
      case 'VOLATILE': return '↕ Volatile';
    }
  }
  
  private formatSummaryMessage(
    echo: NewsEcho,
    visibleCount: number,
    hiddenCount: number,
    playerTier: number,
    playerImpactHours: number | null
  ): string {
    if (playerTier < 3) {
      if (playerImpactHours !== null && playerImpactHours < 1) {
        return 'Market conditions shifting.';
      }
      return 'Markets operating normally.';
    }
    
    if (playerTier < 5) {
      return `Conditions shifting in ${REGION_LABELS[echo.originRegion]}. ` +
             `${visibleCount} market${visibleCount > 1 ? 's' : ''} affected.`;
    }
    
    if (playerTier < 7) {
      const impactNote = playerImpactHours !== null && playerImpactHours > 0 ?
        ` Your firm may see effects in approximately ${Math.round(playerImpactHours)} hours.` : '';
      return `${echo.headline} - Propagating through ${visibleCount} firms.${impactNote}`;
    }
    
    return `${echo.headline} - Full echo map: ${visibleCount} visible, ${hiddenCount} additional participants. ` +
           `Origin: ${REGION_LABELS[echo.originRegion]}.`;
  }
  
  public updateEchoStatus(echoId: string, currentTime: Date): void {
    const echo = this.activeEchoes.get(echoId);
    if (!echo) return;
    
    let allImpacted = true;
    let anyActive = false;
    
    for (const node of echo.propagationPath) {
      const hoursFromNow = (node.arrivalTimeNY.getTime() - currentTime.getTime()) / 3600000;
      
      if (hoursFromNow > 0) {
        allImpacted = false;
        if (hoursFromNow < 2) {
          node.status = 'PREPARING';
        }
      } else if (hoursFromNow > -4) {
        node.status = 'IMPACTED';
        anyActive = true;
      } else {
        node.status = 'RECOVERING';
      }
    }
    
    if (allImpacted && !anyActive) {
      echo.currentStatus = 'RESOLVED';
      echo.resolvedAt = currentTime;
      this.activeEchoes.delete(echoId);
      this.resolvedEchoes.push(echo);
      
      if (this.resolvedEchoes.length > 100) {
        this.resolvedEchoes = this.resolvedEchoes.slice(-50);
      }
    } else if (anyActive) {
      echo.currentStatus = 'ACTIVE';
    } else {
      echo.currentStatus = 'FADING';
    }
  }
  
  public getActiveEchoes(): NewsEcho[] {
    return Array.from(this.activeEchoes.values());
  }
  
  public getEchoById(echoId: string): NewsEcho | null {
    return this.activeEchoes.get(echoId) || null;
  }
  
  public getEchoesForFirm(firmId: string): NewsEcho[] {
    return Array.from(this.activeEchoes.values()).filter(echo =>
      echo.propagationPath.some(node => node.firmId === firmId)
    );
  }
  
  public getRecentResolvedEchoes(count: number = 10): NewsEcho[] {
    return this.resolvedEchoes.slice(-count);
  }
  
  public getEchoCount(): { active: number; resolved: number } {
    return {
      active: this.activeEchoes.size,
      resolved: this.resolvedEchoes.length
    };
  }
}

export const epochEchoSystem = new EpochEchoSystemService();

export {
  EpochEchoSystemService,
  TIER_VISIBILITY,
  REGION_LABELS
};
