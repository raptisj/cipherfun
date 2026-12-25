import * as T from 'three';
import { place } from './instruments.js';
import { group, label, oval, honey, cream, mint, coral } from './story-cast.js';
import { newStops, chapterFor } from './chapters.js';
import { stops } from './district.js';

const walnut = 0x613a38,
  oak = 0xad6240,
  navy = 0x20304a;
const wallColors = [0x88cfc7, 0xd99051, 0xffb49d, 0xa9a4da, 0x93c6f4, 0xffdb94, 0xffbace, 0x5577a2];

// The story camera faces forward. Splay the sides of the room so the floor,
// ceiling and side walls are visible without tilting the touch controls.
export function interior(parent, num) {
  const room = group(parent, 0, 0, -7);
  const { name, color, icon } = [...stops, ...newStops].find((stop) => stop.num === num);
  const wall = wallColors[num - 1] ?? chapterFor(num).sky;
  const cube = new T.BoxGeometry();
  const finishes = new Map();
  function finish(tint) {
    if (!finishes.has(tint))
      finishes.set(tint, new T.MeshStandardMaterial({ color: tint, roughness: 0.83, side: T.DoubleSide }));
    return finishes.get(tint);
  }
  function box(root, tint, x, y, z, w, h, d) {
    const mesh = place(root, new T.Mesh(cube, finish(tint)), x, y, z);
    mesh.scale.set(w, h, d);
    return mesh;
  }
  function panel(tint, a, b, c, d) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...d], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.computeVertexNormals();
    room.add(new T.Mesh(geo, finish(tint)));
  }
  box(room, wall, 0, 1.22, -0.11, 7.3, 5.1, 0.22);
  box(room, walnut, 0, -0.8, 0.04, 7.32, 1.16, 0.11);
  for (let i = -8; i <= 8; i++) box(room, num === 2 ? oak : color, i * 0.426, -0.81, 0.12, 0.397, 1.04, 0.1);
  box(room, cream, 0, -0.25, 0.18, 7.34, 0.1, 0.1);
  box(room, walnut, 0, 3.7, 0.1, 7.36, 0.22, 0.33);
  panel(oak, [-3.65, 3.78, 0], [3.65, 3.78, 0], [4.8, 4.52, 4], [-4.8, 4.52, 4]);
  for (const s of [-1, 1]) {
    const x = 3.65 * s,
      edge = 4.8 * s;
    panel(wall, [x, -1.34, 0], [edge, -4.32, 4], [edge, 4.52, 4], [x, 3.78, 0]);
    panel(walnut, [x, -1.33, 0.02], [edge, -4.32, 4.02], [edge, -2.62, 4.02], [x, -0.22, 0.02]);
    box(room, walnut, x, 1.21, 0.17, 0.17, 5.1, 0.32);
    box(room, walnut, edge, 0.1, 4.08, 0.22, 8.94, 0.26);
    box(room, honey, edge, 3.98, 4.23, 0.24, 0.1, 0.06);
    // Warm pendant lights on either side of the shop sign.
    box(room, navy, s * 2.88, 3.56, 1.4, 0.045, 1.08, 0.06);
    const bulb = oval(room, cream, s * 2.88, 2.88, 1.4, 0.18, 0.21, 0.18);
    bulb.material.emissive.setHex(0xffc258);
    place(room, new T.Mesh(new T.CylinderGeometry(0.13, 0.41, 0.33, 20), finish(color)), s * 2.88, 3.1, 1.4);
  }
  box(room, walnut, 0, 4.48, 4.09, 9.78, 0.24, 0.3);
  box(room, walnut, 0, -4.37, 4.08, 9.78, 0.26, 0.34);
  // Floorboards and an inset rug under the cast.
  const floor = (t, x) => [x * (3.65 + t * 1.15), -1.34 - t * 2.98, t * 4];
  for (let i = 0; i < 7; i++) {
    const a = i / 7,
      b = (i + 1) / 7;
    panel(i % 2 ? 0xe8a970 : 0xd9915f, floor(a, -1), floor(a, 1), floor(b, 1), floor(b, -1));
  }
  for (const [width, height, tint, z] of [
    [4.13, 1.18, cream, 3.75],
    [4.02, 1.08, color, 3.85],
    [3.72, 0.92, navy, 3.95],
  ]) {
    oval(room, tint, 0, -2.84, z, width, height, 0.025);
  }
  box(room, walnut, 0, 3.12, 0.24, 4.47, 0.93, 0.27);
  label(room, name, 4.24, 0.74, 0, 3.12, 0.39, '#1b2c43', '#ffefbc')();
  function windowAt(x) {
    box(room, walnut, x, 1.44, 0.15, 1.6, 2.04, 0.24);
    box(room, 0x93dfff, x, 1.44, 0.3, 1.38, 1.84, 0.11);
    box(room, cream, x, 1.44, 0.4, 0.09, 1.83, 0.1);
    box(room, cream, x, 1.53, 0.4, 1.43, 0.09, 0.1);
    box(room, cream, x, 0.43, 0.45, 1.87, 0.14, 0.53);
  }
  function counter() {
    box(room, walnut, 0, -0.49, 1.46, 6.65, 1.74, 1.15);
    box(room, color, 0, -0.48, 2.06, 6.32, 1.45, 0.09);
    box(room, oak, 0, 0.4, 1.54, 6.94, 0.19, 1.54);
    box(room, honey, 0, 0.32, 2.32, 6.96, 0.07, 0.07);
  }
  let door;
  if (num > 8) {
    counter();
    for (const s of [-1, 1]) {
      const x = s * 2.39;
      if ((num + s + 1) % 3 === 0) windowAt(x);
      else {
        box(room, walnut, x, 1.48, 0.24, 1.76, 2.1, 0.22);
        box(room, honey, x, 1.48, 0.38, 1.61, 1.94, 0.09);
        label(room, icon, 1.49, 1.8, x, 1.48, 0.45, '#172b45', '#ffe798')();
      }
      for (let j = 0; j < 3; j++) {
        const h = 0.38 + 0.1 * ((num + j) % 4);
        box(room, [color, coral, mint][j], x + 0.26 * (j - 1), 0.5 + h / 2, 1.6, 0.24, h, 0.48);
        box(room, cream, x + 0.26 * (j - 1), 0.43 + h, 1.86, 0.19, 0.05, 0.04);
      }
    }
  } else if (num === 1) {
    // Sorting cubbies, letters and the collection slot.
    windowAt(0);
    for (const s of [-1, 1]) {
      const x = s * 2.26;
      box(room, walnut, x, 1.48, 0.21, 2.29, 2.16, 0.33);
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          const cx = x + i * 0.7,
            cy = 1.48 + j * 0.64;
          box(room, navy, cx, cy, 0.41, 0.61, 0.52, 0.06);
          if ((i + j + s) % 3 !== 0) {
            box(room, cream, cx, cy - 0.06, 0.47, 0.51, 0.31, 0.05);
            box(room, coral, cx + 0.15, cy + 0.01, 0.51, 0.11, 0.11, 0.02);
          }
        }
    }
    counter();
    box(room, coral, 0, 1.03, 1.5, 1.4, 1.12, 0.78);
    box(room, navy, 0, 1.21, 1.91, 1, 0.16, 0.08);
    label(room, '✉', 0.68, 0.46, 0, 0.82, 1.94, '#bc3f4b', '#fff5cd')();
  } else if (num === 2) {
    for (let i = 0; i < 8; i++) box(room, oak, 0, 0.01 + i * 0.48, 0.06, 7.13, 0.028, 0.06);
    windowAt(-2.39);
    windowAt(2.39);
    box(room, walnut, 0, 0.58, 0.21, 2.68, 3.92, 0.34);
    box(room, navy, 0, 0.58, 0.42, 2.36, 3.74, 0.12);
    door = group(room, -1.15, 0.58, 0.61);
    for (let i = 0; i < 6; i++) box(door, 0x1b897f, 0.19 + i * 0.382, 0, 0, 0.37, 3.63, 0.18);
    for (const y of [-1.46, 1.46]) box(door, 0x125961, 1.14, y, 0.13, 2.32, 0.19, 0.12);
    oval(door, honey, 2.01, -0.16, 0.31, 0.16);
  } else if (num === 3) {
    for (const s of [-1, 1]) {
      const x = s * 2.48;
      box(room, walnut, x, 1.01, 0.18, 2.04, 3.08, 0.32);
      for (let j = 0; j < 3; j++) {
        const y = -0.35 + j;
        box(room, cream, x, y, 0.5, 2.07, 0.1, 0.73);
        for (let i = 0; i < 2; i++) {
          const cx = x + (i - 0.5) * 0.88;
          const wrap = [mint, coral, 0x9481ed, honey][(j + 2 * i + s + 1) % 4];
          box(room, wrap, cx, y + 0.39, 0.56, 0.73, 0.62, 0.56);
          box(room, cream, cx, y + 0.41, 0.86, 0.12, 0.66, 0.05);
          for (const k of [-1, 1]) oval(room, honey, cx + k * 0.1, y + 0.77, 0.62, 0.13, 0.084, 0.085);
        }
      }
    }
    counter();
  } else if (num === 4) {
    for (const s of [-1, 1]) {
      windowAt(2.08 * s);
      for (const x of [1.06, 3.14]) {
        box(room, cream, s * x, 1.02, 0.52, 0.27, 3.29, 0.43);
        box(room, honey, s * x, 2.63, 0.52, 0.51, 0.19, 0.54);
      }
    }
    oval(room, honey, 0, 1.78, 0.24, 0.72, 0.72, 0.12);
    label(room, '★', 0.99, 0.99, 0, 1.78, 0.4, '#42376a', '#ffd56b')();
    box(room, walnut, 0, -0.25, 1.4, 2.64, 1.98, 1);
    box(room, color, 0, -0.22, 1.94, 2.29, 1.61, 0.12);
    box(room, honey, 0, 0.73, 1.45, 2.89, 0.16, 1.26);
  } else {
    counter();
    windowAt(0);
    for (const side of [-1, 1]) {
      const x = side * 2.28;
      box(room, walnut, x, 1.5, 0.18, 2.34, 2.11, 0.3);
      box(room, navy, x, 1.5, 0.37, 2.17, 1.96, 0.14);
      if (num === 5) {
        box(room, color, x, 1.45, 0.65, 1.63, 1.17, 0.71);
        box(room, navy, x, 1.51, 1.03, 1.31, 0.69, 0.1);
        oval(room, coral, x, 2.22, 0.65, 0.16);
        for (const s of [-1, 1]) oval(room, mint, x + s * 0.32, 1.54, 1.12, 0.13, 0.19, 0.09);
      } else if (num === 6) {
        for (let i = 0; i < 4; i++) {
          const px = x + (i - 1.5) * 0.49;
          box(room, [cream, mint, coral, honey][i], px, 1.39, 0.63, 0.4, 1.49, 0.45);
          oval(room, cream, px, 2.13, 0.63, 0.2, 0.1, 0.22);
          box(room, oak, px, 1.97, 0.88, 0.4, 0.14, 0.06);
        }
      } else if (num === 7) {
        for (let i = -1; i <= 1; i++) {
          const px = x + i * 0.65;
          box(room, cream, px, 1.14, 0.6, 0.055, 1, 0.08);
          oval(room, [coral, mint, honey][i + 1], px, 1.8, 0.6, 0.33, 0.41, 0.26);
          oval(room, cream, px - 0.09, 1.93, 0.84, 0.065);
        }
      } else {
        for (let i = -1; i <= 1; i++)
          for (let j = -1; j <= 1; j++) {
            const bulb = oval(
              room,
              [honey, mint, coral][(i + j + 3) % 3],
              x + i * 0.66,
              1.5 + j * 0.58,
              0.57,
              0.21,
            );
            bulb.material.emissive.copy(bulb.material.color).multiplyScalar(0.5);
          }
      }
    }
  }
  const shade = place(
    room,
    new T.Mesh(
      new T.PlaneGeometry(9.84, 9.3),
      new T.MeshBasicMaterial({ color: 0x071323, transparent: true, opacity: 0.8, depthWrite: false }),
    ),
    0,
    0.05,
    4.45,
  );
  return { door, shade };
}
