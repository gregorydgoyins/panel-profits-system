import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation } from 'wouter';

interface TestStatus {
  completed: boolean;
  houseId: string | null;
  requiresTest: boolean;
}

interface EntryTestGuardProps {
  children: React.ReactNode;
}

export function EntryTestGuard({ children }: EntryTestGuardProps) {
  // BYPASSED: Entry test guard disabled - allowing direct access to app
  // The backend entry-test endpoints are not available in current routes
  // Re-enable this guard when entry-test API is restored
  return <>{children}</>;
}
