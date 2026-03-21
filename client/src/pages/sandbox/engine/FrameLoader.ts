import type { ReplayFrame, ReplayIndex } from "../replay-types";

let cachedIndex: ReplayIndex | null = null;

export async function loadIndex(): Promise<ReplayIndex> {
  if (cachedIndex) return cachedIndex;
  
  const response = await fetch("/sandbox/replay/frames/index.json");
  if (!response.ok) throw new Error("Failed to load frame index");
  
  cachedIndex = await response.json();
  return cachedIndex!;
}

export async function loadFrame(timestep: number): Promise<ReplayFrame> {
  const index = await loadIndex();
  const entry = index.frames.find((f) => f.timestep === timestep);
  
  if (!entry) {
    throw new Error(`Frame not found for timestep ${timestep}`);
  }

  const response = await fetch(`/sandbox/replay/frames/${entry.file}`);
  if (!response.ok) throw new Error(`Failed to load frame ${entry.file}`);
  
  const frame: ReplayFrame = await response.json();
  return frame;
}

export async function getFrameCount(): Promise<number> {
  const index = await loadIndex();
  return index.frames.length;
}
