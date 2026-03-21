export type ReplayIndexEntry = {
  timestep: number;
  file: string;
  label?: string;
};

export type ReplayIndex = {
  frames: ReplayIndexEntry[];
};
