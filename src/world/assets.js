import * as THREE from 'three';

// Procedural low-poly assets. Shared material cache keeps GPU resources small.
const matCache = new Map();

export function mat(color, opts = {}) {
  const key = `${color}|${opts.flat ? 1 : 0}`;
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshLambertMaterial({ color }));
  }
  return matCache.get(key);
}

function shadow(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function ground(w, d) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, d), mat(0x3f7a44));
  m.position.y = -0.25;
  m.receiveShadow = true;
  return m;
}

export function road(length, width = 2) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(length, 0.06, width), mat(0x5a5f6b));
  m.position.y = 0.03;
  m.receiveShadow = true;
  return m;
}

export function makeLabel(text, color = '#ffffff') {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const fontSize = 42;
  ctx.font = `700 ${fontSize}px system-ui, sans-serif`;
  const w = Math.ceil(ctx.measureText(text).width) + 36;
  canvas.width = w;
  canvas.height = 72;
  ctx.font = `700 ${fontSize}px system-ui, sans-serif`;
  ctx.fillStyle = 'rgba(10,15,24,0.72)';
  ctx.beginPath();
  ctx.roundRect(0, 0, w, 72, 16);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, 38);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false }));
  const scale = 0.011;
  sprite.scale.set(w * scale, 72 * scale, 1);
  return sprite;
}

export function house(color, labelText) {
  const g = new THREE.Group();
  const body = shadow(new THREE.Mesh(new THREE.BoxGeometry(3, 2.2, 3), mat(color)));
  body.position.y = 1.1;
  const roof = shadow(new THREE.Mesh(new THREE.ConeGeometry(2.5, 1.6, 4), mat(0x8c4a3c)));
  roof.position.y = 3.0;
  roof.rotation.y = Math.PI / 4;
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.2, 0.1), mat(0x4a3220));
  door.position.set(0, 0.6, 1.53);
  g.add(body, roof, door);
  if (labelText) {
    const label = makeLabel(labelText);
    label.position.y = 4.4;
    g.add(label);
  }
  return g;
}

function person(bodyColor, headColor = 0xf2c89a) {
  const g = new THREE.Group();
  const body = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.0, 10), mat(bodyColor)));
  body.position.y = 0.5;
  const head = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), mat(headColor)));
  head.position.y = 1.3;
  g.add(body, head);
  return g;
}

export function courier() {
  const g = person(0xd9534f);
  const hat = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.4, 10), mat(0x2c3e50)));
  hat.position.y = 1.65;
  g.add(hat);
  const bag = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.3), mat(0x8a6d3b)));
  bag.position.set(0, 0.7, -0.45);
  g.add(bag);
  return g;
}

export function spy() {
  const g = person(0x2b2b33, 0xcbb6a0);
  const brim = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 12), mat(0x17171d)));
  brim.position.y = 1.5;
  const top = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.35, 12), mat(0x17171d)));
  top.position.y = 1.7;
  g.add(brim, top);
  return g;
}

export function bush() {
  const g = new THREE.Group();
  for (const [x, y, z, r] of [[0, 0.5, 0, 0.8], [0.6, 0.4, 0.2, 0.55], [-0.55, 0.42, 0.1, 0.6]]) {
    const s = shadow(new THREE.Mesh(new THREE.SphereGeometry(r, 9, 7), mat(0x2d5a30)));
    s.position.set(x, y, z);
    g.add(s);
  }
  return g;
}

export function tree() {
  const g = new THREE.Group();
  const trunk = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.1, 8), mat(0x6b4a2f)));
  trunk.position.y = 0.55;
  const crown = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.8, 8), mat(0x2f6e3a)));
  crown.position.y = 2.0;
  g.add(trunk, crown);
  return g;
}

// Open letter (plaintext) — readable by anyone who grabs it.
export function letter() {
  const m = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 0.4), mat(0xf5f1e3)));
  return m;
}

// Locked box (ciphertext) — closed, contents hidden.
export function lockedBox() {
  const g = new THREE.Group();
  const box = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.4, 0.4), mat(0x7a5cc7)));
  box.position.y = 0.2;
  const lock = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.1), mat(0xf0c419)));
  lock.position.set(0, 0.22, 0.25);
  g.add(box, lock);
  return g;
}

export function castle(color, labelText) {
  const g = new THREE.Group();
  const keep = shadow(new THREE.Mesh(new THREE.BoxGeometry(4, 2.6, 4), mat(color)));
  keep.position.y = 1.3;
  g.add(keep);
  for (const [x, z] of [[-1.9, -1.9], [1.9, -1.9], [-1.9, 1.9], [1.9, 1.9]]) {
    const tower = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 3.4, 10), mat(color)));
    tower.position.set(x, 1.7, z);
    const cap = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.7, 0.9, 10), mat(0x8c3c4a)));
    cap.position.set(x, 3.85, z);
    g.add(tower, cap);
  }
  const gate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.5, 0.12), mat(0x3a2a1a));
  gate.position.set(0, 0.75, 2.03);
  g.add(gate);
  if (labelText) {
    const label = makeLabel(labelText);
    label.position.y = 5.3;
    g.add(label);
  }
  return g;
}

export function workshop() {
  const g = new THREE.Group();
  const counter = shadow(new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.0, 1.0), mat(0x8a6d3b)));
  counter.position.y = 0.5;
  for (const x of [-1.05, 1.05]) {
    const post = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.3, 8), mat(0x4a3220)));
    post.position.set(x, 1.15, 0.4);
    g.add(post);
  }
  const awning = shadow(new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 1.6), mat(0x7a5cc7)));
  awning.position.set(0, 2.35, 0.2);
  awning.rotation.x = -0.18;
  g.add(counter, awning);
  const lock = padlock();
  lock.scale.setScalar(1.2);
  lock.position.set(0, 1.0, 0.2);
  g.add(lock);
  return g;
}

export function padlock(color = 0xf0c419) {
  const g = new THREE.Group();
  const body = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.18), mat(color)));
  body.position.y = 0.21;
  const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.045, 8, 14, Math.PI), mat(0x9aa2ad));
  shackle.position.y = 0.44;
  g.add(body, shackle);
  return g;
}

export function keyItem(color = 0xf0c419) {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 8), mat(color));
  shaft.rotation.z = Math.PI / 2;
  shaft.position.x = 0.1;
  const head = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.05, 8, 14), mat(color));
  head.position.x = -0.25;
  const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.08), mat(color));
  tooth.position.set(0.32, -0.12, 0);
  g.add(shaft, head, tooth);
  return g;
}

export function gremlin() {
  const g = new THREE.Group();
  const body = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), mat(0x8a4fc7)));
  body.position.y = 0.45;
  for (const x of [-0.16, 0.16]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), mat(0xffe066));
    eye.position.set(x, 0.62, 0.36);
    g.add(eye);
  }
  for (const x of [-0.22, 0.22]) {
    const horn = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 8), mat(0x5b2d8a)));
    horn.position.set(x, 0.95, 0);
    horn.rotation.z = x < 0 ? 0.35 : -0.35;
    g.add(horn);
  }
  return g;
}

export function pigeon() {
  const g = new THREE.Group();
  const body = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), mat(0xe8e8ee)));
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), mat(0xe8e8ee));
  head.position.set(0, 0.17, 0.2);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 6), mat(0xe08f3c));
  beak.position.set(0, 0.15, 0.36);
  beak.rotation.x = Math.PI / 2;
  for (const x of [-0.22, 0.22]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.3), mat(0xc9c9d4));
    wing.position.set(x, 0.05, 0);
    g.add(wing);
  }
  g.add(body, head, beak);
  return g;
}

export function conveyor(length) {
  const g = new THREE.Group();
  const base = shadow(new THREE.Mesh(new THREE.BoxGeometry(length, 0.5, 1.7), mat(0x454c57)));
  base.position.y = 0.25;
  const belt = new THREE.Mesh(new THREE.BoxGeometry(length, 0.08, 1.2), mat(0x23262c));
  belt.position.y = 0.54;
  for (const z of [-0.75, 0.75]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.14, 0.1), mat(0x6e7681));
    rail.position.set(0, 0.62, z);
    g.add(rail);
  }
  g.add(base, belt);
  return g;
}

export function hashMachine() {
  const g = new THREE.Group();
  const body = shadow(new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.0, 1.9), mat(0x2e8b8b)));
  body.position.y = 1.0;
  const hopper = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.0, 12), mat(0x256d6d)));
  hopper.position.y = 2.5;
  hopper.rotation.x = Math.PI;
  const slot = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.18, 0.1), mat(0x10141c));
  slot.position.set(0, 0.9, 0.98);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), mat(0x58d68d));
  lamp.position.set(0.85, 2.05, 0.8);
  g.add(body, hopper, slot, lamp);
  return g;
}

export function bin(color) {
  const g = new THREE.Group();
  const outer = shadow(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, 1.1), mat(color)));
  outer.position.y = 0.4;
  const inner = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.1, 0.85), mat(0x10141c));
  inner.position.y = 0.76;
  g.add(outer, inner);
  return g;
}

export function parcel(color = 0xb08a5a) {
  const g = new THREE.Group();
  const box = shadow(new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.6, 0.6),
    new THREE.MeshLambertMaterial({ color }), // own material: tint changes on tamper
  ));
  box.position.y = 0.3;
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.62, 0.12), mat(0x6b4a2f));
  strap.position.y = 0.3;
  g.add(box, strap);
  g.userData.box = box;
  return g;
}

export function vault() {
  const g = new THREE.Group();
  const body = shadow(new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.2, 3.2), mat(0x6e7681)));
  body.position.y = 1.6;
  const frame = shadow(new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.25, 24), mat(0x4a515b)));
  frame.rotation.z = Math.PI / 2;
  frame.position.set(-1.65, 1.6, 0);
  const dial = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 16), mat(0xc9a227)));
  dial.rotation.z = Math.PI / 2;
  dial.position.set(-1.78, 1.6, 0);
  const spoke = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.12), mat(0x2c3e50)));
  spoke.position.set(-1.95, 1.6, 0);
  g.add(body, frame, dial, spoke);
  g.userData.dial = dial;
  return g;
}

export function factory() {
  const g = new THREE.Group();
  const hall = shadow(new THREE.Mesh(new THREE.BoxGeometry(4, 2.4, 3), mat(0x7b5b8f)));
  hall.position.y = 1.2;
  const roof = shadow(new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.3, 3.2), mat(0x3a2f45)));
  roof.position.y = 2.55;
  const chimney = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.35, 1.4, 10), mat(0x3a2f45)));
  chimney.position.set(1.3, 3.2, -0.8);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.6, 0.1), mat(0x2b2b33));
  door.position.set(0, 0.8, 1.53);
  g.add(hall, roof, chimney, door);
  return g;
}

export function robot(color = 0x58a6d6) {
  const g = new THREE.Group();
  const body = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.65, 0.4), mat(color)));
  body.position.y = 0.55;
  const head = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.32, 0.34), mat(color)));
  head.position.y = 1.05;
  const eye = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.05), mat(0xffe066));
  eye.position.set(0, 1.07, 0.18);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 6), mat(0x2c3e50));
  antenna.position.y = 1.35;
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), mat(0xd9534f));
  tip.position.y = 1.5;
  const wheels = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.5, 10), mat(0x2c3e50)));
  wheels.rotation.z = Math.PI / 2;
  wheels.position.y = 0.18;
  g.add(body, head, eye, antenna, tip, wheels);
  return g;
}

// A board whose text can be redrawn (attempts counters, live stats).
export function textBoard(worldWidth = 5) {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  const g = new THREE.Group();
  const panel = new THREE.Mesh(
    new THREE.PlaneGeometry(worldWidth, worldWidth / 2),
    new THREE.MeshBasicMaterial({ map: texture }),
  );
  panel.position.y = worldWidth / 4;
  const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 6), mat(0x2c3e50));
  legL.position.set(-worldWidth / 3, -0.5, -0.02);
  const legR = legL.clone();
  legR.position.x = worldWidth / 3;
  panel.add(legL, legR);
  g.add(panel);

  g.userData.update = (lines) => {
    ctx.fillStyle = '#10141c';
    ctx.fillRect(0, 0, 640, 320);
    ctx.strokeStyle = '#3d4a5c';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 632, 312);
    ctx.font = '700 44px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    lines.forEach((line, i) => {
      ctx.fillStyle = typeof line === 'object' ? line.color : '#ffc83d';
      ctx.fillText(typeof line === 'object' ? line.text : line, 320, 80 + i * 72, 600);
    });
    texture.needsUpdate = true;
  };
  g.userData.update(['']);
  return g;
}

export function cipherWheel() {
  const g = new THREE.Group();
  const base = shadow(new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.2, 0.5, 20), mat(0x51616e)));
  base.position.y = 0.25;
  const outer = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.25, 26), mat(0xc9a227)));
  outer.position.y = 0.65;
  const inner = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.3, 26), mat(0xe3c04b)));
  inner.position.y = 0.78;
  const pointer = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.5), mat(0xd9534f)));
  pointer.position.set(0, 0.95, 0.5);
  g.add(base, outer, inner, pointer);
  g.userData.innerDisc = inner;
  return g;
}
