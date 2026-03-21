import { loadFrame, getFrameCount } from "./FrameLoader";
import type { ReplayFrame } from "../replay-types";

type FrameListener = (frame: ReplayFrame) => void;

export class ReplayRunner {
  private timestep = 0;
  private maxTimestep = 0;
  private listeners: FrameListener[] = [];
  private initialized = false;

  async init(): Promise<void> {
    if (this.initialized) return;
    this.maxTimestep = (await getFrameCount()) - 1;
    this.initialized = true;
  }

  async load(timestep: number): Promise<void> {
    await this.init();
    
    if (timestep < 0 || timestep > this.maxTimestep) {
      return;
    }
    
    this.timestep = timestep;
    const frame = await loadFrame(timestep);
    this.emit(frame);
  }

  onFrame(cb: FrameListener): () => void {
    this.listeners.push(cb);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== cb);
    };
  }

  private emit(frame: ReplayFrame): void {
    for (const cb of this.listeners) {
      cb(frame);
    }
  }

  async next(): Promise<void> {
    await this.load(this.timestep + 1);
  }

  async prev(): Promise<void> {
    await this.load(Math.max(0, this.timestep - 1));
  }

  async first(): Promise<void> {
    await this.load(0);
  }

  async last(): Promise<void> {
    await this.init();
    await this.load(this.maxTimestep);
  }

  getCurrentTimestep(): number {
    return this.timestep;
  }

  getMaxTimestep(): number {
    return this.maxTimestep;
  }
}
