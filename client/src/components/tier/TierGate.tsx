/**
 * TIER GATE COMPONENT — GRACEFUL DEGRADATION
 * 
 * ENFORCEMENT RULES (NON-NEGOTIABLE):
 * - No hard blocks
 * - No error screens
 * - No fake data
 * 
 * Instead:
 * - Numbers fade
 * - Controls disable
 * - Narratives collapse
 * - Signals downgrade tier
 */

import { ReactNode } from 'react';
import { useTierAccess, TierFeatures } from '@/hooks/useTierAccess';
import { UpgradeNudge } from './UpgradeNudge';

interface TierGateProps {
  feature: keyof TierFeatures;
  children: ReactNode;
  fallback?: ReactNode;
  showNudge?: boolean;
  fadeWhenLocked?: boolean;
  disableWhenLocked?: boolean;
  className?: string;
}

export function TierGate({
  feature,
  children,
  fallback,
  showNudge = true,
  fadeWhenLocked = true,
  disableWhenLocked = false,
  className = '',
}: TierGateProps) {
  const { canAccess, isLocked } = useTierAccess();
  
  const hasAccess = canAccess(feature);
  
  if (hasAccess) {
    return <>{children}</>;
  }

  if (fallback) {
    return (
      <div className={className}>
        {fallback}
        {showNudge && <UpgradeNudge feature={feature} />}
      </div>
    );
  }

  if (fadeWhenLocked || disableWhenLocked) {
    return (
      <div 
        className={`
          ${fadeWhenLocked ? 'opacity-30' : ''} 
          ${disableWhenLocked ? 'pointer-events-none select-none' : ''}
          ${className}
        `}
      >
        {children}
        {showNudge && <UpgradeNudge feature={feature} />}
      </div>
    );
  }

  return showNudge ? <UpgradeNudge feature={feature} /> : null;
}

interface TierValueProps {
  feature: keyof TierFeatures;
  value: ReactNode;
  lockedPlaceholder?: ReactNode;
  className?: string;
}

export function TierValue({
  feature,
  value,
  lockedPlaceholder = '—',
  className = '',
}: TierValueProps) {
  const { canAccess, nextTierLabel } = useTierAccess();
  
  if (canAccess(feature)) {
    return <span className={className}>{value}</span>;
  }
  
  return (
    <span 
      className={`text-zinc-600 cursor-help ${className}`}
      title={`Unlock in ${nextTierLabel}`}
    >
      {lockedPlaceholder}
    </span>
  );
}

interface NarrativeGateProps {
  children: ReactNode;
  previewLength?: number;
  className?: string;
}

export function NarrativeGate({
  children,
  previewLength = 100,
  className = '',
}: NarrativeGateProps) {
  const { getAccessLevel, nextTierLabel } = useTierAccess();
  const narrativeAccess = getAccessLevel('oracleNarrative');
  
  if (narrativeAccess === 'full') {
    return <div className={className}>{children}</div>;
  }
  
  const text = typeof children === 'string' ? children : '';
  
  if (narrativeAccess === 'partial') {
    return (
      <div className={className}>
        <span>{text.slice(0, previewLength * 2)}...</span>
        <span className="text-zinc-500 text-xs ml-2">
          Full narrative at Architect →
        </span>
      </div>
    );
  }
  
  if (narrativeAccess === 'preview') {
    return (
      <div className={className}>
        <span className="opacity-70">{text.slice(0, previewLength)}...</span>
        <span className="text-zinc-500 text-xs ml-2">
          Expand in Strategist →
        </span>
      </div>
    );
  }
  
  return (
    <div className={`${className} text-zinc-500 italic`}>
      Narrative available in Analyst →
    </div>
  );
}

interface SignalGateProps {
  truthTier: 'canonical' | 'verified' | 'probable' | 'speculative' | 'unknown';
  children: ReactNode;
  className?: string;
}

export function SignalGate({
  truthTier,
  children,
  className = '',
}: SignalGateProps) {
  const { canAccess, getAccessLevel, nextTierLabel } = useTierAccess();
  
  if (truthTier === 'speculative' || truthTier === 'unknown') {
    return <div className={className}>{children}</div>;
  }
  
  if (truthTier === 'probable' && canAccess('ppibProbable')) {
    return <div className={className}>{children}</div>;
  }
  
  if (truthTier === 'verified' && canAccess('ppibVerified')) {
    return <div className={className}>{children}</div>;
  }
  
  if (truthTier === 'canonical') {
    const canonicalAccess = getAccessLevel('ppibCanonical');
    if (canonicalAccess === 'full') {
      return <div className={className}>{children}</div>;
    }
    if (canonicalAccess === 'preview') {
      return (
        <div className={`${className} opacity-60`}>
          {children}
          <span className="text-zinc-500 text-xs block mt-1">
            Canonical signal — unlock full detail →
          </span>
        </div>
      );
    }
  }
  
  return (
    <div className={`${className} opacity-30`}>
      {children}
      <span className="text-zinc-500 text-xs block mt-1">
        Signal tier locked — upgrade to view →
      </span>
    </div>
  );
}
