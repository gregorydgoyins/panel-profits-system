/**
 * CANON STATUS BADGE
 * Panel Profits Intelligence Bureau
 * 
 * Displays the canon validation status for an asset:
 * - Green: Canon Verified (ROBUST/STABLE coverage)
 * - Yellow: Low Confidence (EMERGING/THIN coverage)
 * - Red: Canon Violation (INVALID or blocked)
 */

import { ShieldCheck, AlertTriangle, ShieldOff, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export type CanonStatus = 
  | 'verified'        // Green - passed all validation
  | 'low_confidence'  // Yellow - warnings but valid
  | 'violation'       // Red - failed validation
  | 'loading'
  | 'unknown';

export interface CanonStatusBadgeProps {
  status: CanonStatus;
  tier?: string;
  componentCount?: number;
  confidenceScore?: number;
  showLabel?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const CONFIG = {
  verified: {
    icon: ShieldCheck,
    label: 'Canon Verified',
    bgColor: 'bg-emerald-500/20',
    borderColor: 'border-emerald-500/40',
    textColor: 'text-emerald-400',
    iconColor: 'text-emerald-400',
    glow: '0 0 12px rgba(16, 185, 129, 0.3)'
  },
  low_confidence: {
    icon: AlertTriangle,
    label: 'Low Confidence',
    bgColor: 'bg-amber-500/20',
    borderColor: 'border-amber-500/40',
    textColor: 'text-amber-400',
    iconColor: 'text-amber-400',
    glow: '0 0 12px rgba(245, 158, 11, 0.3)'
  },
  violation: {
    icon: ShieldOff,
    label: 'Canon Violation',
    bgColor: 'bg-red-500/20',
    borderColor: 'border-red-500/40',
    textColor: 'text-red-400',
    iconColor: 'text-red-400',
    glow: '0 0 12px rgba(239, 68, 68, 0.3)'
  },
  loading: {
    icon: Loader2,
    label: 'Checking...',
    bgColor: 'bg-slate-500/20',
    borderColor: 'border-slate-500/40',
    textColor: 'text-slate-400',
    iconColor: 'text-slate-400',
    glow: 'none'
  },
  unknown: {
    icon: ShieldOff,
    label: 'Unknown',
    bgColor: 'bg-slate-500/20',
    borderColor: 'border-slate-500/40',
    textColor: 'text-slate-400',
    iconColor: 'text-slate-400',
    glow: 'none'
  }
};

const SIZES = {
  sm: { icon: 12, padding: 'px-1.5 py-0.5', text: 'text-xs', gap: 'gap-1' },
  md: { icon: 14, padding: 'px-2 py-1', text: 'text-xs', gap: 'gap-1.5' },
  lg: { icon: 16, padding: 'px-2.5 py-1.5', text: 'text-sm', gap: 'gap-2' }
};

export function CanonStatusBadge({
  status,
  tier,
  componentCount,
  confidenceScore,
  showLabel = true,
  size = 'md',
  className
}: CanonStatusBadgeProps) {
  const config = CONFIG[status];
  const sizeConfig = SIZES[size];
  const Icon = config.icon;
  
  const tooltip = [
    tier && `Tier: ${tier}`,
    componentCount !== undefined && `Components: ${componentCount}`,
    confidenceScore !== undefined && `Confidence: ${confidenceScore}%`
  ].filter(Boolean).join(' | ');
  
  return (
    <div
      className={cn(
        'inline-flex items-center rounded-md border',
        sizeConfig.padding,
        sizeConfig.gap,
        config.bgColor,
        config.borderColor,
        className
      )}
      style={{ boxShadow: config.glow }}
      title={tooltip || config.label}
    >
      <Icon 
        size={sizeConfig.icon} 
        className={cn(
          config.iconColor,
          status === 'loading' && 'animate-spin'
        )} 
      />
      {showLabel && (
        <span className={cn(sizeConfig.text, config.textColor, 'font-medium')}>
          {config.label}
        </span>
      )}
    </div>
  );
}

export function determineCanonStatus(
  isValid: boolean,
  tier?: string,
  componentCount?: number,
  confidenceScore?: number
): CanonStatus {
  if (!isValid) {
    return 'violation';
  }
  
  if (tier === 'INVALID' || componentCount === 0) {
    return 'violation';
  }
  
  if (tier === 'THIN' || (confidenceScore !== undefined && confidenceScore < 50)) {
    return 'low_confidence';
  }
  
  return 'verified';
}
