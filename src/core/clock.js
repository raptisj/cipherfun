// Simulated clock: time is in simulated seconds, never wall-clock timestamps.
export class Clock {
  constructor() {
    this.time = 0;
    this.speed = 1;
    this.playing = false;
  }

  reset() {
    this.time = 0;
    this.speed = 1;
    this.playing = false;
  }
}

export const SPEEDS = [1, 4, 16];
