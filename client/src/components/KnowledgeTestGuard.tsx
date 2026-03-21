import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation } from 'wouter';

interface TestStatus {
  hasCompletedTest: boolean;
  requiresTest: boolean;
  lastAttempt?: {
    tier: string;
    tradingFloorAccess: boolean;
  };
}

export default function KnowledgeTestGuard({ children }: { children: React.ReactNode }) {
  // BYPASSED: Knowledge test guard disabled - allowing direct access to app
  // The backend knowledge-test endpoints are not available in current routes
  // Re-enable this guard when knowledge-test API is restored
  return <>{children}</>;
}
