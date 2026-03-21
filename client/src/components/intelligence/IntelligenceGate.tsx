import React from 'react';
import { useAccessMatrix, CAREER_LEVEL_NAMES, getProgressionMessage, canAccessFeature, IntelligenceAccessMatrix } from '@/hooks/useCareerAccess';
import { AlertTriangle, Eye, Lock, Shield } from 'lucide-react';

interface IntelligenceGateProps {
  children: React.ReactNode;
  requiredLevel?: number;
  feature?: keyof IntelligenceAccessMatrix;
  playerId?: string;
}

export function IntelligenceGate({ 
  children, 
  requiredLevel = 3, 
  feature = 'bureauVisible',
  playerId 
}: IntelligenceGateProps) {
  const { data: accessData, isLoading, error } = useAccessMatrix(playerId);
  
  if (isLoading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center space-y-4">
          <Eye className="w-12 h-12 text-indigo-500 mx-auto animate-pulse" />
          <p className="text-zinc-500 font-light tracking-wide text-sm">
            Verifying observation clearance...
          </p>
        </div>
      </div>
    );
  }
  
  if (error) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center space-y-4 max-w-md mx-auto px-6">
          <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto" />
          <p className="text-zinc-400 font-light tracking-wide">
            Unable to verify access credentials.
          </p>
        </div>
      </div>
    );
  }
  
  const careerLevel = accessData?.careerLevel || 0;
  const isAdmin = accessData?.isAdmin || false;
  const accessMatrix = accessData?.accessMatrix || null;
  
  if (!accessData?.accessGranted) {
    return <LockedState 
      reason={accessData?.reason} 
      careerLevel={careerLevel}
      requiredLevel={requiredLevel}
    />;
  }
  
  const featureAccess = canAccessFeature(accessMatrix, feature, isAdmin);
  
  if (!featureAccess.allowed) {
    return <LockedState 
      reason="Inference depth insufficient for this view."
      careerLevel={careerLevel}
      requiredLevel={requiredLevel}
    />;
  }
  
  if (careerLevel < requiredLevel && !isAdmin) {
    return <LockedState 
      careerLevel={careerLevel}
      requiredLevel={requiredLevel}
    />;
  }
  
  return <>{children}</>;
}

interface LockedStateProps {
  reason?: string;
  careerLevel: number;
  requiredLevel: number;
}

function LockedState({ reason, careerLevel, requiredLevel }: LockedStateProps) {
  const currentLevelName = CAREER_LEVEL_NAMES[careerLevel] || 'Uncommitted';
  const requiredLevelName = CAREER_LEVEL_NAMES[requiredLevel] || 'Broker';
  const progressionMessage = getProgressionMessage(careerLevel, requiredLevel);
  
  return (
    <div className="min-h-screen bg-black flex items-center justify-center">
      <div className="max-w-lg mx-auto px-8 text-center space-y-8">
        <div className="relative">
          <div className="absolute inset-0 bg-indigo-500/10 blur-3xl rounded-full" />
          <div className="relative bg-zinc-900/80 border border-zinc-800 rounded-lg p-8">
            <Lock className="w-16 h-16 text-zinc-600 mx-auto mb-6" />
            
            <h1 className="text-xl font-light text-zinc-300 tracking-wide mb-4">
              Intelligence Bureau
            </h1>
            
            <div className="border-t border-zinc-800 pt-6 mb-6">
              <p className="text-sm text-zinc-500 font-light tracking-wide leading-relaxed">
                {reason || 'Inference depth insufficient for this context.'}
              </p>
            </div>
            
            <div className="bg-zinc-950/50 rounded border border-zinc-800/50 p-4 mb-6">
              <div className="flex items-center justify-between text-xs mb-3">
                <span className="text-zinc-600">Current Position</span>
                <span className="text-zinc-400 font-light">{currentLevelName}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-600">Required Position</span>
                <span className="text-amber-500/80 font-light">{requiredLevelName}</span>
              </div>
            </div>
            
            {progressionMessage && (
              <p className="text-xs text-zinc-600 font-light tracking-wide">
                {progressionMessage}
              </p>
            )}
            
            <div className="mt-8 pt-6 border-t border-zinc-800/50">
              <div className="flex items-center justify-center gap-2 text-xs text-zinc-600">
                <Shield className="w-3 h-3" />
                <span className="font-light tracking-wider uppercase">
                  Observation privileges are earned, not granted
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function IntelligenceWarningBanner() {
  return (
    <div className="bg-zinc-900/50 border-b border-amber-500/20 px-4 py-3">
      <div className="flex items-center gap-3">
        <AlertTriangle className="w-4 h-4 text-amber-500/70 flex-shrink-0" />
        <p className="text-xs text-zinc-400 font-light tracking-wide">
          <span className="text-amber-500/80">Observation Only</span>
          {' — '}
          Intelligence views display behavioral patterns derived from NPC cognition. 
          These signals do not move prices, execute trades, or affect liquidity. 
          All data is read-only and informational.
        </p>
      </div>
    </div>
  );
}

export function InferenceWarningBanner() {
  return (
    <div className="bg-zinc-900/30 border border-zinc-800/50 rounded px-4 py-2 mb-4">
      <div className="flex items-center gap-2">
        <Eye className="w-3 h-3 text-indigo-400/70" />
        <p className="text-xs text-zinc-500 font-light tracking-wide">
          Inference, not certainty. Patterns observed may not reflect future behavior.
        </p>
      </div>
    </div>
  );
}
