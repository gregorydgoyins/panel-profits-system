export type ReplayEnvelope<T> = {
  meta: {
    mode: "SANDBOX_REPLAY";
    canonical: false;
    source: "hammer-sim" | "signal-sim" | "media-dissect" | "manual";
    description?: string;
  };
  data: T;
};
