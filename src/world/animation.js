import * as THREE from 'three';

// Movement is a pure projection of simulated time: objects are positioned
// from engine clock time each frame, so pausing the simulation freezes them
// and speed changes just re-pace the same deterministic motion.
export class Mover {
  constructor() {
    this.items = [];
  }

  // Move obj along waypoints [[x,y,z],...] from simTime `start` over `duration` sim-seconds.
  move(obj, waypoints, start, duration) {
    const points = waypoints.map((p) => new THREE.Vector3(...p));
    const lengths = [];
    let total = 0;
    for (let i = 1; i < points.length; i++) {
      const l = points[i].distanceTo(points[i - 1]);
      lengths.push(l);
      total += l;
    }
    this.items.push({ obj, points, lengths, total, start, duration });
  }

  clearFor(obj) {
    this.items = this.items.filter((it) => it.obj !== obj);
  }

  clear() {
    this.items = [];
  }

  update(simTime) {
    const keep = [];
    for (const it of this.items) {
      const raw = (simTime - it.start) / it.duration;
      if (raw < 0) {
        keep.push(it); // not started yet — don't touch the object
        continue;
      }
      const t = Math.min(raw, 1);
      this.place(it, t);
      if (t < 1) keep.push(it);
    }
    this.items = keep;
  }

  place(it, t) {
    const { obj, points, lengths, total } = it;
    if (total === 0) {
      obj.position.copy(points[points.length - 1]);
      return;
    }
    let dist = t * total;
    for (let i = 0; i < lengths.length; i++) {
      if (dist <= lengths[i] || i === lengths.length - 1) {
        const f = lengths[i] === 0 ? 1 : Math.min(dist / lengths[i], 1);
        obj.position.lerpVectors(points[i], points[i + 1], f);
        const dir = new THREE.Vector3().subVectors(points[i + 1], points[i]);
        if (dir.lengthSq() > 0.0001) {
          obj.rotation.y = Math.atan2(dir.x, dir.z);
        }
        return;
      }
      dist -= lengths[i];
    }
  }
}
