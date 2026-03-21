import React, { createContext, useContext, useEffect, useState } from "react";

type SystemState = {
  systemState: {
    id: string;
    velocity: number;
    motion: string;
    narrative: boolean;
  };
  roles: Record<string, any>;
};

const SystemContext = createContext<SystemState | null>(null);

export function SystemProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<SystemState | null>(null);

  useEffect(() => {
    fetch("/WORLD_STATE_STEP16.json")
      .then(res => res.json())
      .then(setState)
      .catch(err => console.error("System state load failed", err));
  }, []);

  if (!state) return null; // intentional silence until state exists

  return (
    <SystemContext.Provider value={state}>
      {children}
    </SystemContext.Provider>
  );
}

export function useSystem() {
  const ctx = useContext(SystemContext);
  if (!ctx) throw new Error("SystemContext missing");
  return ctx;
}
