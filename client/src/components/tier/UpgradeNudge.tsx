/**
 * UPGRADE NUDGES — SUBTLE, NON-SPAMMY
 * 
 * Rules:
 * - No modals
 * - No banners
 * - No popups
 * - One line
 * - Grey text
 * - No buttons unless hovered
 * 
 * Only contextual copy where data fades.
 */

import { useTierAccess, TierFeatures, TierLabels, getMinimumTierFor } from '@/hooks/useTierAccess';
import React, { useState } from 'react';

const NUDGE_COPY: Partial<Record<keyof TierFeatures, string>> = {
  oracleConfidence: 'Confidence available in Scout tier →',
  oracleStability: 'Stability metrics unlock deeper conviction →',
  oracleNarrative: 'Full Oracle narrative available at Architect →',
  oracleVersioning: 'Interpretation versioning at Architect →',
  ppibProbable: 'Probable signals unlock in Scout →',
  ppibVerified: 'Verified signals available in Analyst →',
  ppibCanonical: 'Canonical signal — unlock full detail →',
  paperTrading: 'Paper trading unlocked in Scout →',
  exports: 'Exports available in Architect →',
  comparisons: 'Asset comparisons unlock in Analyst →',
  historicalDepth: 'Full historical depth in Strategist →',
  tradeReplay: 'Trade replay available in Architect →',
  priorityCompute: 'Priority compute at Architect tier →',
};

interface UpgradeNudgeProps {
  feature: keyof TierFeatures;
  className?: string;
}

export function UpgradeNudge({ feature, className = '' }: UpgradeNudgeProps) {
  const [isHovered, setIsHovered] = useState(false);
  const { isLocked, nextTierLabel, nextTierPrice } = useTierAccess();
  
  if (!isLocked(feature)) return null;
  
  const minimumTier = getMinimumTierFor(feature);
  const copy = NUDGE_COPY[feature] || `Available in ${TierLabels[minimumTier]} →`;
  
  return (
    <div 
      className={`
        text-xs text-zinc-500 mt-1 cursor-pointer
        transition-all duration-200
        ${isHovered ? 'text-amber-400/80' : ''}
        ${className}
      `}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {copy}
      {isHovered && nextTierPrice && (
        <span className="ml-2 text-amber-400/60">
          ${nextTierPrice.toFixed(2)}/mo
        </span>
      )}
    </div>
  );
}

interface TrialExpiryNudgeProps {
  className?: string;
}

export function TrialExpiryNudge({ className = '' }: TrialExpiryNudgeProps) {
  const { tier, isTrialExpired, daysRemaining } = useTierAccess();
  
  if (tier !== 'observer') return null;
  
  if (isTrialExpired) {
    return (
      <div className={`text-xs text-amber-500/70 ${className}`}>
        Trial ended. Upgrade to continue trading →
      </div>
    );
  }
  
  if (daysRemaining <= 3 && daysRemaining > 0) {
    return (
      <div className={`text-xs text-amber-400/60 ${className}`}>
        {daysRemaining} day{daysRemaining !== 1 ? 's' : ''} remaining on trial
      </div>
    );
  }
  
  return null;
}

interface LockedOverlayProps {
  feature: keyof TierFeatures;
  children: React.ReactNode;
  className?: string;
}

export function LockedOverlay({ feature, children, className = '' }: LockedOverlayProps) {
  const { isLocked } = useTierAccess();
  
  if (!isLocked(feature)) {
    return <>{children}</>;
  }
  
  return (
    <div className={`relative ${className}`}>
      <div className="opacity-30 pointer-events-none select-none">
        {children}
      </div>
      <div className="absolute inset-0 flex items-center justify-center">
        <UpgradeNudge feature={feature} />
      </div>
    </div>
  );
}
