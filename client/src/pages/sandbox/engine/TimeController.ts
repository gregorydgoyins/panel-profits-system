export class TimeController {
  private interval: ReturnType<typeof setInterval> | null = null;
  private isPlaying = false;

  play(fn: () => void, speedMs: number): void {
    this.stop();
    this.isPlaying = true;
    this.interval = setInterval(fn, speedMs);
  }

  stop(): void {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
    this.isPlaying = false;
  }

  getIsPlaying(): boolean {
    return this.isPlaying;
  }
}
