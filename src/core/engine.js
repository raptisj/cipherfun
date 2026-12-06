import { Clock } from './clock.js';
import { EV } from './events.js';

// Deterministic discrete-event engine. Authoritative state is plain JS data;
// Three.js meshes are only views and never decide security outcomes.
export class Engine {
  constructor() {
    this.clock = new Clock();
    this.generation = 0;
    this.listeners = new Set();
    this.reset();
  }

  reset(initialState = null) {
    this.generation += 1;
    this.clock.reset();
    this.queue = [];
    this.history = [];
    this.seq = 0;
    this.state = initialState;
    this.emit({ id: 0, at: 0, type: EV.RESET, data: { generation: this.generation } });
  }

  // Schedule an event `delay` simulated seconds from now.
  // Equal-time events fire in insertion order (stable ordering).
  schedule(delay, type, data = {}) {
    const ev = { id: ++this.seq, at: this.clock.time + Math.max(0, delay), type, data };
    let i = this.queue.length;
    while (i > 0 && this.queue[i - 1].at > ev.at) i--;
    this.queue.splice(i, 0, ev);
    return ev;
  }

  cancel(ev) {
    const i = this.queue.indexOf(ev);
    if (i !== -1) this.queue.splice(i, 1);
  }

  // Process all events with at <= t, in chronological order, then land on t.
  advanceTo(t) {
    while (this.queue.length > 0 && this.queue[0].at <= t) {
      const ev = this.queue.shift();
      this.clock.time = ev.at;
      this.history.push(ev);
      this.emit(ev);
    }
    if (t > this.clock.time) this.clock.time = t;
  }

  // Advance by a render delta; frame rate never affects outcomes, only pacing.
  tick(dtSeconds) {
    if (!this.clock.playing) return;
    this.advanceTo(this.clock.time + dtSeconds * this.clock.speed);
  }

  step() {
    if (this.queue.length > 0) this.advanceTo(this.queue[0].at);
  }

  get nextEventAt() {
    return this.queue.length > 0 ? this.queue[0].at : null;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit(ev) {
    for (const l of [...this.listeners]) l(ev, this);
  }

  getSnapshot() {
    return {
      time: this.clock.time,
      playing: this.clock.playing,
      speed: this.clock.speed,
      generation: this.generation,
      pending: this.queue.length,
      state: this.state,
    };
  }
}
