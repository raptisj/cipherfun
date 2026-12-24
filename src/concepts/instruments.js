import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const gold = 0xffbb47,
  brass = 0xad6029,
  dark = 0x122338,
  teal = 0x279caa;
const step = Math.PI / 13;

export function place(parent, obj, x, y, z) {
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}
function part(parent, geometry, color, ...pos) {
  const mat = new T.MeshStandardMaterial({ color, roughness: 0.36, metalness: 0.23 });
  return place(parent, new T.Mesh(geometry, mat), ...pos);
}
export function block(parent, color, w, h, depth, x, y, z, bevel = 0.08) {
  return part(parent, new RoundedBoxGeometry(w, h, depth, 3, bevel), color, x, y, z);
}
function disc(parent, color, radius, depth, ...pos) {
  return part(parent, new T.CylinderGeometry(radius, radius, depth, 96), color, ...pos).rotateX(Math.PI / 2);
}
function rim(parent, color, radius, tube, ...pos) {
  return part(parent, new T.TorusGeometry(radius, tube, 12, 96), color, ...pos);
}
function screw(parent, x, y, z) {
  disc(parent, brass, 0.109, 0.06, x, y, z);
  disc(parent, gold, 0.09, 0.06, x, y, z + 0.03);
  block(parent, brass, 0.13, 0.025, 0.02, x, y, z + 0.06).rotation.z = 0.7 * x;
}

// The lettering stays crisp at phone sizes without a mesh per glyph.
export function display(parent, w, h, x, y, z, resolution = 768) {
  const canvas = document.createElement('canvas');
  canvas.width = resolution;
  canvas.height = Math.round((resolution * h) / w);
  const ctx = canvas.getContext('2d');
  ctx.scale(resolution / w, resolution / w);
  ctx.translate(w / 2, h / 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const mat = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  place(parent, new T.Mesh(new T.PlaneGeometry(w, h), mat), x, y, z);
  return (paint) => {
    ctx.clearRect(-w / 2, -h / 2, w, h);
    paint(ctx);
    map.needsUpdate = true;
  };
}

export function buildWheel(root) {
  disc(root, dark, 4.66, 0.6, 0, -0.12, -0.45);
  disc(root, brass, 4.59, 0.42, 0, 0, -0.18);
  rim(root, gold, 4.48, 0.105, 0, 0, 0.03);
  disc(root, 0x18446c, 4.4, 0.15, 0, 0, 0.04);
  rim(root, gold, 3.54, 0.045, 0, 0, 0.15);
  disc(root, 0x553784, 3.48, 0.25, 0, 0, 0.16);
  rim(root, 0xbc93fb, 3.38, 0.035, 0, 0, 0.3);
  disc(root, dark, 2.52, 0.32, 0, 0, 0.23);
  rim(root, brass, 2.45, 0.09, 0, 0, 0.41);
  rim(root, gold, 2.42, 0.045, 0, 0, 0.49);
  for (let i = 0; i < 8; i++)
    screw(root, 2.14 * Math.sin((i * Math.PI) / 4), 2.14 * Math.cos((i * Math.PI) / 4), 0.42);
  disc(root, 0x193950, 1.86, 0.2, 0, 0, 0.42);
  rim(root, teal, 1.83, 0.045, 0, 0, 0.52);
  const paint = display(root, 9, 9, 0, 0, 0.56, innerWidth < 600 ? 768 : 1280);
  return (shift, selected, angle, signed = shift) =>
    paint((c) => {
      for (let ring = 0; ring < 2; ring++) {
        const r = ring ? 2.96 : 3.97;
        for (let i = 0; i < 26; i++) {
          const a = i * step - (ring ? angle : 0);
          const active = i === (selected + ring * shift) % 26;
          c.save();
          c.rotate(a);
          c.strokeStyle = '#ffffff46';
          c.lineWidth = 0.016;
          c.beginPath();
          c.moveTo(-r * 0.12, -r + 0.31);
          c.lineTo(-r * 0.12, -r - 0.31);
          c.stroke();
          if (active) {
            c.fillStyle = '#ffcf61';
            c.beginPath();
            c.roundRect(-0.32, -r - 0.35, 0.64, 0.7, 0.1);
            c.fill();
          }
          c.translate(0, -r);
          c.rotate(-a);
          c.fillStyle = active ? '#152039' : ring ? '#f3e5ff' : '#d7f2ff';
          c.font = 'bold 0.46px sans-serif';
          c.fillText(String.fromCharCode(65 + i), 0, 0.025);
          c.restore();
        }
      }
      c.fillStyle = '#a5d6ef';
      c.font = 'bold 0.3px sans-serif';
      c.fillText('SHIFT', 0, -0.87);
      c.fillStyle = '#ffd06a';
      c.font = 'bold 1.04px sans-serif';
      c.fillText((signed < 0 ? '−' : '+') + Math.abs(signed), 0, 0.02);
      c.fillStyle = 'white';
      c.font = 'bold 0.46px sans-serif';
      c.fillText(
        String.fromCharCode(65 + selected) + ' → ' + String.fromCharCode(65 + ((selected + shift) % 26)),
        0,
        0.94,
      );
    });
}

function gear(root, x) {
  const g = place(root, new T.Group(), x, -0.75, 1.22);
  disc(g, brass, 0.61, 0.18, 0, 0, 0);
  for (let i = 0; i < 6; i++)
    block(g, gold, 0.19, 1.48, 0.15, 0, 0, 0.04, 0.035).rotation.z = (i * Math.PI) / 6;
  disc(g, gold, 0.57, 0.16, 0, 0, 0.085);
  disc(g, dark, 0.43, 0.09, 0, 0, 0.14);
  rim(g, brass, 0.34, 0.055, 0, 0, 0.2);
  disc(g, teal, 0.29, 0.12, 0, 0, 0.2);
  screw(g, 0, 0, 0.27);
  return g;
}

export function buildMachine(root) {
  const body = place(root, new T.Group(), 0, 0, 0);
  body.rotation.x = 0.24;
  for (const sign of [-1, 1]) {
    block(body, dark, 1.35, 0.55, 2, sign * 2.35, -2.36, 0, 0.18);
    block(body, brass, 1.4, 0.13, 2.04, sign * 2.35, -2.38, 0);
  }
  block(body, 0x144255, 7.3, 3.55, 2.25, 0, -0.66, 0, 0.48);
  block(body, teal, 7.36, 3.21, 2.38, 0, -0.59, 0, 0.4);
  block(body, 0x123149, 6.85, 2.66, 0.28, 0, -0.63, 1.09, 0.14);
  block(body, brass, 5.95, 0.23, 1.04, 0, 1.02, 0);
  block(body, dark, 5.7, 0.21, 0.65, 0, 1.1, 0);
  const paper = place(body, new T.Group(), 0, 0, 0);
  block(paper, 0xfff3ce, 5.32, 2.94, 0.09, 0, 2.57, 0);
  const print = display(paper, 5.28, 2.88, 0, 2.57, 0.055);
  const lamps = [];
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.34;
    disc(body, dark, 0.14, 0.08, x, 0.68, 1.15);
    const lamp = part(body, new T.SphereGeometry(0.089, 16, 10), 0x215263, x, 0.68, 1.2);
    lamps.push(lamp.material);
  }
  const gears = [];
  for (const sign of [-1, 1]) {
    for (const y of [0.35, -1.62]) screw(body, sign * 3.1, y, 1.24);
    block(body, brass, 0.36, 0.38, 1.15, sign * 3.03, 1, 0);
    block(body, gold, 0.22, 0.41, 1.17, sign * 3.03, 1, 0);
    rim(body, 0x0a1c2a, 0.8, 0.07, sign * 2.18, -0.75, 1.23);
    gears.push(gear(body, sign * 2.18));
    for (let i = 0; i < 3; i++) block(body, 0x0c192c, 0.1, 0.54, 0.07, sign * (1.17 + i * 0.15), -0.76, 1.26);
  }
  block(body, 0x081625, 1.98, 2.22, 0.24, 0, -0.65, 1.28, 0.12);
  const shackle = rim(body, 0xffe6af, 0.43, 0.1, 0, -0.38, 1.52);
  block(body, gold, 1.36, 1, 0.37, 0, -0.95, 1.51, 0.14);
  disc(body, dark, 0.17, 0.08, 0, -0.81, 1.7);
  block(body, dark, 0.15, 0.37, 0.09, 0, -1.04, 1.7);
  const key = place(root, new T.Group(), 0, -3.78, 2);
  rim(key, gold, 0.47, 0.16, -0.87, 0, 0);
  rim(key, brass, 0.47, 0.054, -0.87, 0, 0.15);
  block(key, gold, 1.95, 0.32, 0.32, 0.45, 0, 0);
  for (const x of [0.76, 1.25]) block(key, gold, 0.31, 0.52, 0.32, x, -0.21, 0);
  return {
    key,
    print(text, label, locked) {
      key.visible = locked;
      lamps.forEach((lamp, i) =>
        lamp.emissive.setHex(
          i === (locked ? 2 : label === 'CIPHERTEXT' ? 1 : 0) ? [0x33ff99, 0xad6cff, 0xffac20][i] : 0,
        ),
      );
      shackle.position.x = locked ? 0 : -0.29;
      shackle.position.y = locked ? -0.38 : -0.16;
      print((c) => {
        c.fillStyle = label === 'CIPHERTEXT' ? '#643aa4' : '#155083';
        for (const side of [-1, 1]) {
          for (let i = -2; i <= 2; i++) {
            c.beginPath();
            c.arc(side * 2.46, i * 0.55, 0.061, 0, Math.PI * 2);
            c.fill();
          }
        }
        c.font = 'bold 0.39px sans-serif';
        c.fillText(label, 0, -0.76);
        c.fillRect(-2.28, -0.45, 4.56, 0.025);
        c.font = 'bold 0.85px monospace';
        c.fillText(text, 0, 0.35, 4.55);
        for (let i = -10; i <= 10; i++) c.fillRect(i * 0.22, 1.04, 0.105, 0.04);
      });
    },
    feed(t) {
      paper.scale.y = 1 - 0.71 * Math.sin(t * Math.PI);
      gears.forEach((g, i) => (g.rotation.z = (i ? 1 : -1) * t * Math.PI * 2));
    },
  };
}
