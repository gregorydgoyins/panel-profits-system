import { useEffect, useState, useRef } from "react";
import { ReplayRunner } from "./engine/ReplayRunner";
import { TimeController } from "./engine/TimeController";
import { TIERS, TIER_LABELS, type Tier, type ReplayFrame } from "./replay-types";
import { NightOwlSandbox } from "./components/NightOwlSandbox";
import { PPIBSandbox } from "./components/PPIBSandbox";
import { StockTickerSandbox } from "./components/StockTickerSandbox";
import { DepthPanelSandbox } from "./components/DepthPanelSandbox";
import { CoverArtSandbox } from "./components/CoverArtSandbox";
import { SandboxBanner } from "./components/SandboxBanner";

const SPEEDS = [
  { value: 500, label: "Fast (0.5s)" },
  { value: 1500, label: "Normal (1.5s)" },
  { value: 3000, label: "Slow (3s)" },
];

export default function SandboxDashboard() {
  const [frame, setFrame] = useState<ReplayFrame | null>(null);
  const [timestep, setTimestep] = useState(0);
  const [maxTimestep, setMaxTimestep] = useState(0);
  const [speed, setSpeed] = useState(1500);
  const [tier, setTier] = useState<Tier>("15");
  const [isPlaying, setIsPlaying] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const runnerRef = useRef<ReplayRunner | null>(null);
  const timeControllerRef = useRef<TimeController | null>(null);

  useEffect(() => {
    const runner = new ReplayRunner();
    const timeController = new TimeController();
    runnerRef.current = runner;
    timeControllerRef.current = timeController;

    runner.onFrame((f) => {
      setFrame(f);
      setTimestep(f.timestep);
      setLoading(false);
    });

    runner.init().then(() => {
      setMaxTimestep(runner.getMaxTimestep());
      runner.load(0);
    }).catch((err) => {
      setError(err.message);
      setLoading(false);
    });

    return () => {
      timeController.stop();
    };
  }, []);

  const handlePlay = () => {
    if (!runnerRef.current || !timeControllerRef.current) return;
    setIsPlaying(true);
    timeControllerRef.current.play(() => {
      runnerRef.current?.next();
    }, speed);
  };

  const handlePause = () => {
    timeControllerRef.current?.stop();
    setIsPlaying(false);
  };

  const handlePrev = () => {
    runnerRef.current?.prev();
  };

  const handleNext = () => {
    runnerRef.current?.next();
  };

  const handleFirst = () => {
    runnerRef.current?.first();
  };

  const handleLast = () => {
    runnerRef.current?.last();
  };

  const handleSpeedChange = (newSpeed: number) => {
    setSpeed(newSpeed);
    if (isPlaying && timeControllerRef.current && runnerRef.current) {
      timeControllerRef.current.play(() => {
        runnerRef.current?.next();
      }, newSpeed);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0c] text-[#e0e0e0] font-mono">
        <SandboxBanner />
        <div className="p-8 text-center text-[#666] italic">Loading sandbox frames...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#0a0a0c] text-[#e0e0e0] font-mono">
        <SandboxBanner />
        <div className="p-8 text-center text-red-500">Error: {error}</div>
      </div>
    );
  }

  if (!frame) {
    return (
      <div className="min-h-screen bg-[#0a0a0c] text-[#e0e0e0] font-mono">
        <SandboxBanner />
        <div className="p-8 text-center text-[#666] italic">No frame loaded</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0c] text-[#e0e0e0] font-mono">
      <SandboxBanner />
      
      <div className="flex gap-3 p-3 bg-[#141418] border-b border-[#2a2a30] items-center flex-wrap">
        <button 
          onClick={handleFirst} 
          disabled={timestep === 0}
          className="bg-[#1a1a20] border border-[#3a3a44] text-[#e0e0e0] px-4 py-2 text-sm hover:bg-[#2a2a30] disabled:opacity-50 disabled:cursor-not-allowed"
        >
          ⏮ First
        </button>
        <button 
          onClick={handlePrev} 
          disabled={timestep === 0}
          className="bg-[#1a1a20] border border-[#3a3a44] text-[#e0e0e0] px-4 py-2 text-sm hover:bg-[#2a2a30] disabled:opacity-50 disabled:cursor-not-allowed"
        >
          ◀ Prev
        </button>
        {isPlaying ? (
          <button 
            onClick={handlePause}
            className="bg-[#1a1a20] border border-[#3a3a44] text-[#e0e0e0] px-4 py-2 text-sm hover:bg-[#2a2a30]"
          >
            ⏸ Pause
          </button>
        ) : (
          <button 
            onClick={handlePlay} 
            disabled={timestep === maxTimestep}
            className="bg-[#1a1a20] border border-[#3a3a44] text-[#e0e0e0] px-4 py-2 text-sm hover:bg-[#2a2a30] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            ▶ Play
          </button>
        )}
        <button 
          onClick={handleNext} 
          disabled={timestep === maxTimestep}
          className="bg-[#1a1a20] border border-[#3a3a44] text-[#e0e0e0] px-4 py-2 text-sm hover:bg-[#2a2a30] disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Next ▶
        </button>
        <button 
          onClick={handleLast} 
          disabled={timestep === maxTimestep}
          className="bg-[#1a1a20] border border-[#3a3a44] text-[#e0e0e0] px-4 py-2 text-sm hover:bg-[#2a2a30] disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Last ⏭
        </button>

        <select
          value={speed}
          onChange={(e) => handleSpeedChange(Number(e.target.value))}
          className="bg-[#1a1a20] border border-[#3a3a44] text-[#e0e0e0] px-3 py-2 text-sm"
        >
          {SPEEDS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>

        <select 
          value={tier} 
          onChange={(e) => setTier(e.target.value as Tier)}
          className="bg-[#1a1a20] border border-[#3a3a44] text-[#e0e0e0] px-3 py-2 text-sm"
        >
          {TIERS.map((t) => (
            <option key={t} value={t}>
              {TIER_LABELS[t]}
            </option>
          ))}
        </select>

        <span className="text-xs text-[#888]">
          Frame {timestep} / {maxTimestep}
        </span>

        {frame.annotations?.length ? (
          <span className="text-xs text-[#ffd700] italic">{frame.annotations[0]}</span>
        ) : null}
      </div>

      <div className="grid grid-cols-[3fr_1fr] gap-3 p-4">
        <StockTickerSandbox tickers={frame.tickers} />
        
        <div className="col-span-1">
          <NightOwlSandbox
            interpretations={frame.oracle_interpretations}
            narratives={frame.oracle_narratives}
          />
          {!frame.oracle_interpretations?.length && !frame.oracle_narratives?.length && (
            <div className="bg-[#0d0d10] border border-[#1a1a20] p-6 text-center text-[#444] italic">
              No interpretations or narratives
            </div>
          )}
        </div>

        <div className="col-span-1 flex flex-col gap-3">
          <DepthPanelSandbox depth={frame.depth} />
          <PPIBSandbox signals={frame.oracle_signals} />
          {!frame.oracle_signals?.length && (
            <div className="bg-[#0d0d10] border border-[#1a1a20] p-6 text-center text-[#444] italic">
              No signals
            </div>
          )}
        </div>

        <CoverArtSandbox covers={frame.covers} />
      </div>
    </div>
  );
}
