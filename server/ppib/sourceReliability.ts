/**
 * P.P.I.B. SOURCE RELIABILITY SCORING (MANHATTAN PROMISE RATIO)
 * 
 * Track truth over time, not authority at announcement.
 * PDR = Delivered Outcomes / Announced Outcomes
 * Range: 0.00 → 1.00
 * 
 * This score is descriptive, not punitive. It affects:
 * - story weighting
 * - cascade thresholds  
 * - House visibility filters
 * 
 * It NEVER: suppresses stories, deletes sources, moves prices
 * 
 * LOCKED RULE: News does NOT move prices - only provides context/asymmetry/memory
 */

export interface PDRScore {
  pdr: number; // 0.00 to 1.00
  band: PDRBand;
  totalAnnouncements: number;
  deliveredAnnouncements: number;
  recentWeight: number; // how much recent history affects the score
}

export type PDRBand = 
  | 'historically_reliable'  // 0.80-1.00
  | 'mixed_delivery'         // 0.60-0.79
  | 'speculative'            // 0.40-0.59
  | 'frequently_unfulfilled' // 0.20-0.39
  | 'chronic_non_delivery';  // <0.20

export interface AnnouncementOutcome {
  storyId: string;
  announcedAt: Date;
  expectedDeliveryAt?: Date;
  actualDeliveryAt?: Date;
  status: 'pending' | 'delivered' | 'cancelled' | 'delayed' | 'altered';
}

/**
 * Calculate PDR from announcement outcomes
 * Uses time-weighting: recent history weighs more than legacy reputation
 */
export function calculatePDR(
  totalAnnouncements: number,
  deliveredAnnouncements: number,
  recentOutcomes?: AnnouncementOutcome[]
): PDRScore {
  // New sources start neutral (0.50)
  if (totalAnnouncements === 0) {
    return {
      pdr: 0.50,
      band: 'speculative',
      totalAnnouncements: 0,
      deliveredAnnouncements: 0,
      recentWeight: 0,
    };
  }
  
  // Calculate base PDR
  let basePDR = deliveredAnnouncements / totalAnnouncements;
  
  // Apply time-weighting if recent outcomes are available
  let recentWeight = 0;
  if (recentOutcomes && recentOutcomes.length > 0) {
    const now = new Date();
    const sixMonthsAgo = new Date(now.getTime() - (180 * 24 * 60 * 60 * 1000));
    
    const recentDelivered = recentOutcomes.filter(o => 
      o.announcedAt >= sixMonthsAgo && o.status === 'delivered'
    ).length;
    const recentTotal = recentOutcomes.filter(o => 
      o.announcedAt >= sixMonthsAgo && o.status !== 'pending'
    ).length;
    
    if (recentTotal > 0) {
      const recentPDR = recentDelivered / recentTotal;
      // Recent history gets 60% weight, historical gets 40%
      recentWeight = 0.6;
      basePDR = (recentPDR * recentWeight) + (basePDR * (1 - recentWeight));
    }
  }
  
  // Clamp PDR to 0-1 range
  const pdr = Math.max(0, Math.min(1, basePDR));
  
  return {
    pdr,
    band: getPDRBand(pdr),
    totalAnnouncements,
    deliveredAnnouncements,
    recentWeight,
  };
}

/**
 * Get interpretation band for PDR score (non-editorial)
 */
export function getPDRBand(pdr: number): PDRBand {
  if (pdr >= 0.80) return 'historically_reliable';
  if (pdr >= 0.60) return 'mixed_delivery';
  if (pdr >= 0.40) return 'speculative';
  if (pdr >= 0.20) return 'frequently_unfulfilled';
  return 'chronic_non_delivery';
}

/**
 * Update source PDR after an announcement outcome is resolved
 * Old failures decay slowly (no permanent scars)
 */
export function updatePDRForOutcome(
  currentTotal: number,
  currentDelivered: number,
  outcome: 'delivered' | 'non_delivered'
): { newTotal: number; newDelivered: number; newPDR: number } {
  const newTotal = currentTotal + 1;
  const newDelivered = outcome === 'delivered' ? currentDelivered + 1 : currentDelivered;
  const newPDR = newTotal > 0 ? newDelivered / newTotal : 0.50;
  
  return {
    newTotal,
    newDelivered,
    newPDR: Math.round(newPDR * 100) / 100,
  };
}

/**
 * Apply decay to old failures over time
 * This prevents permanent reputation damage
 * Decay rate: 5% per quarter for non-deliveries older than 1 year
 */
export function applyHistoricalDecay(
  currentTotal: number,
  currentDelivered: number,
  oldestOutcomeDate: Date
): { adjustedTotal: number; adjustedDelivered: number } {
  const now = new Date();
  const oneYearAgo = new Date(now.getTime() - (365 * 24 * 60 * 60 * 1000));
  
  // Only decay if we have old outcomes
  if (oldestOutcomeDate >= oneYearAgo) {
    return { adjustedTotal: currentTotal, adjustedDelivered: currentDelivered };
  }
  
  // Calculate quarters since oldest outcome
  const monthsSinceOldest = (now.getTime() - oldestOutcomeDate.getTime()) / (30 * 24 * 60 * 60 * 1000);
  const quartersDecay = Math.floor(monthsSinceOldest / 3);
  
  // Each quarter, reduce the weight of old failures by 5%
  const decayFactor = Math.pow(0.95, Math.min(quartersDecay - 4, 20)); // Cap at 20 quarters
  
  // Apply decay only to non-deliveries (keeping total constant, increasing effective delivered)
  const nonDelivered = currentTotal - currentDelivered;
  const decayedNonDelivered = Math.round(nonDelivered * decayFactor);
  const adjustedDelivered = currentTotal - decayedNonDelivered;
  
  return {
    adjustedTotal: currentTotal,
    adjustedDelivered: Math.min(adjustedDelivered, currentTotal),
  };
}

/**
 * Calculate story weight based on source PDR
 * Higher PDR = higher weight in cascade calculations
 */
export function calculateStoryWeight(pdr: number): number {
  // Linear weight from 0.3 (low trust) to 1.0 (high trust)
  return 0.3 + (pdr * 0.7);
}

/**
 * Get minimum cascade threshold based on source PDR
 * Lower PDR sources need more corroboration to trigger cascades
 */
export function getCascadeThreshold(pdr: number): number {
  // Higher PDR = lower threshold needed
  // PDR 1.0 = threshold 2 stories
  // PDR 0.5 = threshold 4 stories
  // PDR 0.0 = threshold 6 stories
  return Math.round(6 - (pdr * 4));
}

/**
 * Format PDR for display
 */
export function formatPDR(pdr: number): string {
  return `${Math.round(pdr * 100)}%`;
}

/**
 * Get color class for PDR band (for frontend use)
 */
export function getPDRColorClass(band: PDRBand): string {
  const colorMap: Record<PDRBand, string> = {
    historically_reliable: 'text-green-400',
    mixed_delivery: 'text-yellow-400',
    speculative: 'text-orange-400',
    frequently_unfulfilled: 'text-red-400',
    chronic_non_delivery: 'text-red-600',
  };
  
  return colorMap[band];
}

export default {
  calculatePDR,
  getPDRBand,
  updatePDRForOutcome,
  applyHistoricalDecay,
  calculateStoryWeight,
  getCascadeThreshold,
  formatPDR,
  getPDRColorClass,
};
