/**
 * Bond Provenance Service
 * 
 * PURPOSE: Add narrative depth without affecting pricing
 * 
 * This layer tracks:
 * - Streaks of uninterrupted coupons
 * - Time since last WAV shock
 * - "Anchor-grade" vs "speculative survivor" classification
 * - Historical stability badges
 * 
 * LOCKED: Read-only narrative layer. NO price, yield, or risk impact.
 */

export type ProvenanceGrade = 
  | 'anchor_grade'      // Highest stability, unbroken history
  | 'investment_grade'  // Solid track record, minor issues
  | 'speculative_survivor' // Survived stress but with scars
  | 'unrated';          // New or insufficient history

export interface CouponHistory {
  paymentDate: Date;
  amount: number;
  paid: boolean;
  late: boolean;
}

export interface ProvenanceRecord {
  bondId: string;
  issuerId: string;
  issueDate: Date;
  couponStreak: number;
  longestStreak: number;
  missedPayments: number;
  latePayments: number;
  wavShocksSurvived: number;
  daysSinceLastShock: number | null;
  provenanceGrade: ProvenanceGrade;
  badges: StabilityBadge[];
  couponHistory: CouponHistory[];
  lastUpdated: Date;
}

export interface StabilityBadge {
  badgeId: string;
  name: string;
  description: string;
  awardedDate: Date;
  tier: 'gold' | 'silver' | 'bronze';
}

export const PROVENANCE_THRESHOLDS = {
  ANCHOR_GRADE_MIN_STREAK: 20,
  ANCHOR_GRADE_MAX_SHOCKS: 0,
  INVESTMENT_GRADE_MIN_STREAK: 10,
  INVESTMENT_GRADE_MAX_MISSED: 1,
  SPECULATIVE_MIN_SHOCKS_SURVIVED: 2,
  BADGE_PERFECT_STREAK: 12,
  BADGE_DECADE_SURVIVOR: 10,
  BADGE_SHOCK_SURVIVOR: 3,
} as const;

const AVAILABLE_BADGES: Record<string, Omit<StabilityBadge, 'awardedDate'>> = {
  perfect_year: {
    badgeId: 'perfect_year',
    name: 'Perfect Year',
    description: '12 consecutive coupon payments without delay',
    tier: 'gold'
  },
  decade_survivor: {
    badgeId: 'decade_survivor',
    name: 'Decade Survivor',
    description: 'Bond has been active for 10+ years',
    tier: 'gold'
  },
  shock_survivor: {
    badgeId: 'shock_survivor',
    name: 'Shock Survivor',
    description: 'Survived 3+ significant WAV shocks',
    tier: 'silver'
  },
  never_late: {
    badgeId: 'never_late',
    name: 'Never Late',
    description: 'Zero late payments in history',
    tier: 'bronze'
  },
  golden_anchor: {
    badgeId: 'golden_anchor',
    name: 'Golden Anchor',
    description: 'Anchor-grade bond from Golden Age era',
    tier: 'gold'
  },
  indie_stalwart: {
    badgeId: 'indie_stalwart',
    name: 'Indie Stalwart',
    description: 'Independent era bond that achieved investment grade',
    tier: 'silver'
  }
};

export function createEmptyProvenance(
  bondId: string,
  issuerId: string,
  issueDate: Date
): ProvenanceRecord {
  return {
    bondId,
    issuerId,
    issueDate,
    couponStreak: 0,
    longestStreak: 0,
    missedPayments: 0,
    latePayments: 0,
    wavShocksSurvived: 0,
    daysSinceLastShock: null,
    provenanceGrade: 'unrated',
    badges: [],
    couponHistory: [],
    lastUpdated: new Date()
  };
}

export function recordCouponPayment(
  record: ProvenanceRecord,
  payment: CouponHistory
): ProvenanceRecord {
  const newHistory = [...record.couponHistory, payment];
  
  let newStreak = record.couponStreak;
  let newLongestStreak = record.longestStreak;
  let newMissed = record.missedPayments;
  let newLate = record.latePayments;
  
  if (payment.paid && !payment.late) {
    newStreak += 1;
    newLongestStreak = Math.max(newLongestStreak, newStreak);
  } else if (payment.paid && payment.late) {
    newStreak = 0;
    newLate += 1;
  } else {
    newStreak = 0;
    newMissed += 1;
  }
  
  const updated: ProvenanceRecord = {
    ...record,
    couponStreak: newStreak,
    longestStreak: newLongestStreak,
    missedPayments: newMissed,
    latePayments: newLate,
    couponHistory: newHistory,
    lastUpdated: new Date()
  };
  
  return updateGradeAndBadges(updated);
}

export function recordWAVShock(
  record: ProvenanceRecord,
  shockDate: Date
): ProvenanceRecord {
  const updated: ProvenanceRecord = {
    ...record,
    wavShocksSurvived: record.wavShocksSurvived + 1,
    daysSinceLastShock: 0,
    lastUpdated: new Date()
  };
  
  return updateGradeAndBadges(updated);
}

export function updateDaysSinceShock(
  record: ProvenanceRecord,
  currentDate: Date,
  lastShockDate: Date | null
): ProvenanceRecord {
  if (!lastShockDate) {
    return record;
  }
  
  const days = Math.floor(
    (currentDate.getTime() - lastShockDate.getTime()) / (1000 * 60 * 60 * 24)
  );
  
  return {
    ...record,
    daysSinceLastShock: days,
    lastUpdated: currentDate
  };
}

function updateGradeAndBadges(record: ProvenanceRecord): ProvenanceRecord {
  const newGrade = calculateGrade(record);
  const newBadges = evaluateBadges(record);
  
  return {
    ...record,
    provenanceGrade: newGrade,
    badges: newBadges
  };
}

function calculateGrade(record: ProvenanceRecord): ProvenanceGrade {
  if (
    record.couponStreak >= PROVENANCE_THRESHOLDS.ANCHOR_GRADE_MIN_STREAK &&
    record.wavShocksSurvived <= PROVENANCE_THRESHOLDS.ANCHOR_GRADE_MAX_SHOCKS &&
    record.missedPayments === 0
  ) {
    return 'anchor_grade';
  }
  
  if (
    record.longestStreak >= PROVENANCE_THRESHOLDS.INVESTMENT_GRADE_MIN_STREAK &&
    record.missedPayments <= PROVENANCE_THRESHOLDS.INVESTMENT_GRADE_MAX_MISSED
  ) {
    return 'investment_grade';
  }
  
  if (record.wavShocksSurvived >= PROVENANCE_THRESHOLDS.SPECULATIVE_MIN_SHOCKS_SURVIVED) {
    return 'speculative_survivor';
  }
  
  if (record.couponHistory.length < 4) {
    return 'unrated';
  }
  
  return 'investment_grade';
}

function evaluateBadges(record: ProvenanceRecord): StabilityBadge[] {
  const badges: StabilityBadge[] = [...record.badges];
  const existingIds = new Set(badges.map(b => b.badgeId));
  const now = new Date();
  
  if (
    record.couponStreak >= PROVENANCE_THRESHOLDS.BADGE_PERFECT_STREAK &&
    !existingIds.has('perfect_year')
  ) {
    badges.push({ ...AVAILABLE_BADGES.perfect_year, awardedDate: now });
  }
  
  const yearsActive = Math.floor(
    (now.getTime() - record.issueDate.getTime()) / (1000 * 60 * 60 * 24 * 365)
  );
  if (
    yearsActive >= PROVENANCE_THRESHOLDS.BADGE_DECADE_SURVIVOR &&
    !existingIds.has('decade_survivor')
  ) {
    badges.push({ ...AVAILABLE_BADGES.decade_survivor, awardedDate: now });
  }
  
  if (
    record.wavShocksSurvived >= PROVENANCE_THRESHOLDS.BADGE_SHOCK_SURVIVOR &&
    !existingIds.has('shock_survivor')
  ) {
    badges.push({ ...AVAILABLE_BADGES.shock_survivor, awardedDate: now });
  }
  
  if (
    record.couponHistory.length >= 12 &&
    record.latePayments === 0 &&
    !existingIds.has('never_late')
  ) {
    badges.push({ ...AVAILABLE_BADGES.never_late, awardedDate: now });
  }
  
  return badges;
}

export function getProvenanceSummary(record: ProvenanceRecord): {
  grade: ProvenanceGrade;
  gradeLabel: string;
  streak: number;
  badges: string[];
  reliability: number;
  narrative: string;
} {
  const gradeLabels: Record<ProvenanceGrade, string> = {
    anchor_grade: 'Anchor Grade',
    investment_grade: 'Investment Grade',
    speculative_survivor: 'Speculative Survivor',
    unrated: 'Unrated'
  };
  
  const totalPayments = record.couponHistory.length;
  const successfulPayments = record.couponHistory.filter(h => h.paid && !h.late).length;
  const reliability = totalPayments > 0 ? successfulPayments / totalPayments : 0;
  
  let narrative = '';
  if (record.provenanceGrade === 'anchor_grade') {
    narrative = `This bond has maintained an impeccable record with ${record.couponStreak} consecutive on-time payments.`;
  } else if (record.provenanceGrade === 'speculative_survivor') {
    narrative = `A battle-tested survivor that has weathered ${record.wavShocksSurvived} significant market shocks.`;
  } else if (record.provenanceGrade === 'investment_grade') {
    narrative = `A solid performer with a longest streak of ${record.longestStreak} consecutive payments.`;
  } else {
    narrative = 'Insufficient history to establish a track record.';
  }
  
  return {
    grade: record.provenanceGrade,
    gradeLabel: gradeLabels[record.provenanceGrade],
    streak: record.couponStreak,
    badges: record.badges.map(b => b.name),
    reliability,
    narrative
  };
}

export function awardCustomBadge(
  record: ProvenanceRecord,
  badgeId: string
): ProvenanceRecord | null {
  const badgeTemplate = AVAILABLE_BADGES[badgeId];
  if (!badgeTemplate) return null;
  
  if (record.badges.some(b => b.badgeId === badgeId)) {
    return record;
  }
  
  return {
    ...record,
    badges: [...record.badges, { ...badgeTemplate, awardedDate: new Date() }],
    lastUpdated: new Date()
  };
}
