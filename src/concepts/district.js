import { decorate } from './rewards.js';
import { shops, streets, lanes, blocks } from './streets.js';
import * as T from 'three';
import { group, label, oval, friend, cream, honey, mint, coral } from './story-cast.js';
import { place } from './instruments.js';

export const stops = [
  {
    name: 'Post Office',
    lesson: 'Plaintext & ciphertext',
    task: 'Send the secret invitation',
    color: 0x28a8ad,
    icon: '✉',
  },
  { name: 'Treehouse', lesson: 'Caesar cipher', task: 'Open the treehouse', color: 0x69ac58, icon: '☀' },
  {
    name: 'Gift Shop',
    lesson: 'Substitution cipher',
    task: 'Stamp the gift tag',
    color: 0xe75f78,
    icon: '★',
  },
  {
    name: 'Town Hall',
    lesson: 'Frequency analysis',
    task: 'Count the badge votes',
    color: 0x8976cf,
    icon: '♥',
  },
  { name: 'Toy Depot', lesson: 'Brute force', task: 'Find the prize', color: 0x418ecb, icon: '⚙' },
  { name: 'Print Shop', lesson: 'Keyspace', task: 'Print eight tickets', color: 0xd77932, icon: '◆' },
  { name: 'Candy Bar', lesson: 'Entropy', task: 'Mix a surprise', color: 0xc55398, icon: '●' },
  { name: 'Light Lab', lesson: 'Random generation', task: 'Light up the party', color: 0x397e85, icon: '✦' },
].map((s, i) => ({ ...s, ...shops[i], num: i + 1 }));

const wood = 0x663953,
  blue = 0x213452,
  glass = 0xffce81;
export function buildDistrict(root, completed, stops, chapter) {
  // Batch the repeated facade details, paving stones and distant windows by shape.
  const shapes = [[], []];
  function piece(type, color, x, y, z, w, h, d, angle = 0) {
    const o = new T.Object3D();
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    o.rotation.z = angle;
    o.updateMatrix();
    shapes[type].push([o.matrix, new T.Color(color)]);
  }
  const box = (...args) => piece(0, ...args);
  const ball = (...args) => piece(1, ...args);
  function tree(x, z, y = 0, size = 1) {
    box(wood, x, y + 1, z, 0.34, 2, 0.34);
    for (const s of [-1, 0, 1])
      ball(
        s ? 0x32877b : 0x69b86e,
        x + s * 0.63 * size,
        y + 2.25 + (!s ? 0.8 : 0),
        z,
        1.08 * size,
        1.33 * size,
        1.05 * size,
      );
  }
  box(chapter.ground, 0, -0.55, -26, 100, 1, 69);
  box(0x2a879f, 0, -1.15, 21, 100, 0.5, 26);
  for (let i = 0; i < 94; i++)
    box(
      i % 2 ? 0x72d9c5 : 0x529cb5,
      Math.sin(i * 26) * 28,
      -0.885,
      9 + (i % 9) + 0.29 * Math.sin(i),
      0.48 + (i % 4) * 0.44,
      0.02,
      0.08,
    );
  for (let i = -22; i <= 22; i++) {
    const h = 4.8 + 3.1 * Math.cos(i * 47);
    box(i % 2 ? 0x525781 : 0x706597, i * 2.7, h / 2, -51, 2.65, h, 3);
    for (let j = 1; j < h - 0.5; j += 1.2)
      for (const s of [-1, 1])
        box(j % 2 > 1 ? glass : 0x95a3c4, i * 2.7 + s * 0.53, j, -49.47, 0.38, 0.61, 0.09);
    if (i % 2 === 0) tree(i * 2.25, -46);
    box(0xb77a68, i * 2, -0.55, 7.99, 1.95, 1, 0.62);
  }
  // The connecting lanes use cool stone, with gold crossing stripes.
  for (const [row, { z }] of streets.entries()) {
    const paving = chapter.id ? chapter.sky : [0xffdbad, 0xffccb9, 0xffe6b5][row];
    for (let i = -13; i <= 13; i++)
      for (let j = -1; j < 5; j++) {
        const x = i * 1.5;
        const junction = lanes.includes(x);
        box(junction ? 0xf9bd70 : (i + j) % 2 ? paving : 0xecc39f, x, 0.005, z + j * 1.54, 1.48, 0.09, 1.515);
      }
    if (!row) continue;
    for (const x of lanes) {
      for (let j = 0; j < 7; j++)
        for (let i = -1; i <= 1; i++) {
          box((i + j) % 2 ? 0xa9d6d3 : 0x96c3cb, x + i * 1.5, 0.005, z + 7.7 + j * 1.395, 1.48, 0.09, 1.37);
        }
      for (const end of [7.2, 16.5])
        for (let i = -2; i <= 2; i++) box(cream, x + i * 0.81, 0.065, z + end, 0.48, 0.025, 0.78);
    }
  }
  for (const side of [-1, 1])
    for (let i = 0; i < 14; i++) {
      tree(side * 22, -i * 3.6);
      tree(side * 25, -i * 3.6 - 1, 0, 1.3);
    }
  for (let i = -23; i <= 23; i++) {
    box(0x89534a, i * 1.6, 0.48, 7.45, 0.16, 0.94, 0.18);
    box(honey, i * 1.6, 0.99, 7.45, 0.24, 0.14, 0.24);
  }
  box(wood, 0, 0.78, 7.45, 75, 0.1, 0.13);
  box(wood, 0, 0.35, 7.45, 75, 0.09, 0.09);
  for (const { x, z } of blocks) {
    for (const side of [-1, 1]) {
      const pole = x + side * 3.43;
      box(blue, pole, 1.53, z - 2.85, 0.13, 3, 0.13);
      box(blue, pole, 0.27, z - 2.85, 0.45, 0.54, 0.45);
      box(glass, pole, 3.2, z - 2.85, 0.48, 0.77, 0.48);
      box(blue, pole, 3.68, z - 2.85, 0.68, 0.18, 0.68);
      ball(honey, pole, 3.85, z - 2.85, 0.14, 0.18, 0.14);
      tree(x + side * 2.35, z - 9.35);
      box(0x397d66, x + side * 3.26, 0.31, z - 8.94, 0.76, 0.65, 4.52);
      for (let j = -3; j <= 3; j++)
        ball(j % 2 ? coral : honey, x + side * 3.26, 0.7, z - 8.94 + j * 0.6, 0.16, 0.17, 0.16);
    }
    box(0x397d66, x, 0.28, z - 11.35, 7, 0.6, 0.7);
    if (x === 0 && z === streets[1].z) {
      ball(cream, x, 0.32, z - 5, 3.1, 0.56, 2.52);
      ball(0x4abbd8, x, 0.58, z - 5, 2.79, 0.39, 2.2);
      box(cream, x, 1.28, z - 5, 0.55, 1.6, 0.55);
      ball(honey, x, 2.03, z - 5, 1.43, 0.29, 1.25);
      ball(0x49cde4, x, 2.17, z - 5, 1.28, 0.21, 1.1);
      for (let j = -2; j <= 2; j++)
        ball(0x90eeff, x + j * 0.26, 2.55, z - 5, 0.105, 1.25 - Math.abs(j) * 0.34, 0.12, j * -0.24);
      label(root, chapter.streets[1].name, 5, 0.9, x, 1.05, z - 2.48, '#14283e', '#fff3ce')();
    }
  }
  const doors = stops.map(({ x, z, name, num, color, icon }) => {
    // Each facade uses local depth, including its ornaments and swinging door.
    const box = (tint, x, y, depth, ...size) => piece(0, tint, x, y, z + depth, ...size);
    const ball = (tint, x, y, depth, ...size) => piece(1, tint, x, y, z + depth, ...size);
    const done = completed.includes(num);
    if (num === 2) for (const side of [-1, 1]) tree(x + side * 2.1, z - 5.7, 3.2, 1.54);
    const wall = num === 2 ? 0xd4864b : color;
    box(wall, x, 1.95, -4.75, 6.12, 3.9, 3.86);
    box(wood, x, 0.27, -4.75, 6.3, 0.52, 4);
    box(cream, x, 3.83, -4.75, 6.54, 0.34, 4.23);
    if (num % 2 === 1) {
      box(blue, x, 4.23, -4.8, 6.4, 0.53, 4.1);
      box(color, x, 4.53, -4.8, 6.62, 0.17, 4.3);
      box(wood, x + 1.94, 4.95, -5, 0.63, 1.27, 0.64);
      box(cream, x + 1.94, 5.62, -5, 0.78, 0.25, 0.78);
    }
    for (const s of [-1, 1]) {
      const wx = x + s * 1.91;
      box(cream, wx, 1.6, -2.74, 1.62, 1.95, 0.22);
      box(blue, wx, 1.6, -2.6, 1.42, 1.74, 0.13);
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          box(done ? 0xffef99 : glass, wx + a * 0.35, 1.6 + b * 0.42, -2.52, 0.61, 0.75, 0.08);
      box(wood, wx, 0.64, -2.52, 1.83, 0.18, 0.52);
      if (num % 2 === 0) {
        box(num === 2 ? coral : blue, x + s * 1.63, 4.42, -4.75, 3.66, 0.35, 4.58, -s * 0.34);
        for (let i = 0; i < 7; i++)
          box(wall, x + s * (0.13 + i * 0.235), 4.09 + i * -0.044, -4.8, 0.26, 1.66 - i * 0.16, 3.83);
      }
    }
    for (let j = -7; j <= 7; j++) {
      const stripe = j % 2 === 0 ? cream : num === 2 ? 0x228566 : color;
      box(stripe, x + j * 0.42, 2.9, -2.38, 0.42, 0.25, 1.04);
      ball(stripe, x + j * 0.42, 2.75, -1.89, 0.215, 0.24, 0.15);
    }
    box(blue, x, 1.35, -2.67, 1.77, 2.72, 0.27);
    box(done ? mint : honey, x, 0.09, -1.84, 2.1, 0.08, 1.04);
    if (num === 1) {
      box(cream, x, 5.13, -4, 2.4, 1.32, 0.42);
      for (const side of [-1, 1]) box(coral, x + side * 0.55, 5.41, -3.76, 1.34, 0.12, 0.08, side * 0.56);
      ball(coral, x, 5.03, -3.69, 0.2, 0.2, 0.09);
    } else if (num === 3) {
      box(mint, x, 5.13, -4, 2.25, 1.55, 1.34);
      box(coral, x, 5.78, -4, 2.5, 0.4, 1.55);
      box(honey, x, 5.18, -3.2, 0.37, 1.72, 0.1);
      for (const side of [-1, 1]) ball(honey, x + side * 0.34, 6.13, -4, 0.56, 0.27, 0.25, side * 0.37);
    } else if (num === 4) {
      box(cream, x, 5.8, -4.6, 1.92, 2.5, 1.78);
      box(blue, x, 7.13, -4.6, 2.24, 0.32, 2.08);
      ball(blue, x, 5.89, -3.65, 0.78, 0.78, 0.13);
      ball(cream, x, 5.89, -3.51, 0.66, 0.66, 0.07);
      box(blue, x, 6.1, -3.41, 0.09, 0.55, 0.09);
      box(blue, x + 0.17, 5.8, -3.41, 0.48, 0.09, 0.09, -0.42);
    }
    if (num === 5) {
      box(blue, x, 5.25, -4, 2.1, 1.42, 1);
      box(cream, x, 6.12, -4, 0.09, 0.55, 0.09);
      ball(coral, x, 6.47, -4, 0.23, 0.23, 0.23);
      for (const s of [-1, 1]) ball(mint, x + s * 0.47, 5.3, -3.47, 0.22, 0.29, 0.12);
    } else if (num === 6) {
      for (const s of [-1, 1]) {
        box(cream, x + s * 0.52, 5.7, -4, 1.88, 1.13, 0.25, s * 0.28);
        box(blue, x + s * 0.52, 5.7, -3.85, 0.94, 0.18, 0.1, s * 0.28);
      }
    } else if (num === 7) {
      ball(coral, x, 5.33, -4, 0.95, 0.95, 0.92);
      for (const s of [-1, 1]) box(honey, x + s * 1.22, 5.33, -4, 0.66, 1.04, 0.71, s * 0.5);
    } else if (num === 8) {
      box(blue, x, 5.25, -4, 1.08, 0.88, 0.93);
      ball(glass, x, 6.2, -4, 0.94, 0.99, 0.94);
      for (const s of [-1, 0, 1])
        box(cream, x + s * 1.26, 7.66 - Math.abs(s) * 0.54, -4, 0.12, 0.58, 0.12, -s * 0.75);
    }
    if (chapter.id) {
      const roof = num % 2 ? 4.65 : 5.12;
      const accent = done ? mint : honey;
      // Silhouettes remain visible above the awnings when the camera follows the player.
      switch (chapter.id) {
        case 1: // lighthouse
          for (let j = 0; j < 4; j++) box(j % 2 ? cream : coral, x, roof + j * 0.43, -4, 0.92, 0.44, 0.92);
          box(blue, x, roof + 1.6, -4, 1.43, 0.2, 1.43);
          ball(accent, x, roof + 2, -4, 0.52, 0.52, 0.52);
          break;
        case 2:
          for (let j = -1; j <= 1; j++)
            box(j ? mint : accent, x + j, roof + 0.62 - Math.abs(j) * 0.25, -4, 0.85, 0.85, 0.85, 0.785);
          break;
        case 3: // magnifier
          box(wood, x + 0.76, roof + 0.28, -4, 0.33, 1.36, 0.34, 0.78);
          ball(honey, x, roof + 1, -4, 0.92, 0.92, 0.19);
          ball(chapter.sky, x, roof + 1, -3.9, 0.75, 0.75, 0.19);
          break;
        case 4:
          for (let j = -3; j <= 3; j++) box(cream, x + j, roof, -3.6, 0.59, 0.97, 0.65);
          for (const s of [-1, 1]) box(color, x + s * 2.7, roof, -4, 1.16, 2.1, 1.16);
          break;
        case 5:
          for (let j = -2; j <= 2; j++)
            box(j % 2 ? mint : coral, x + j, roof, -4, 0.51, 1.25 + Math.cos(j + num), 0.5);
          break;
        case 6:
          ball(blue, x, roof + 0.52, -4, 1, 1, 0.2);
          ball(cream, x, roof + 0.52, -3.95, 0.84, 0.84, 0.22);
          box(wood, x, roof + 0.79, -3.7, 0.12, 0.58, 0.1);
          box(wood, x + 0.23, roof + 0.52, -3.7, 0.56, 0.11, 0.1);
          break;
        case 7:
          for (const j of [-1, 0, 1])
            ball(j ? mint : accent, x + j * 0.61, roof + 0.5, -4, 0.45, 1.17, 0.43, -j * 0.65);
          break;
        case 8:
          ball(blue, x, roof, -4, 1.87, 1.6, 1.6);
          box(cream, x + 0.76, roof + 1.16, -4, 2.64, 0.63, 0.63, 0.54);
          box(accent, x + 1.87, roof + 1.84, -4, 0.32, 0.94, 0.94, 0.54);
          break;
        case 9:
          ball(cream, x, roof + 0.79, -4, 0.58, 1.58, 0.58);
          ball(blue, x, roof + 1, -3.54, 0.34, 0.34, 0.22);
          for (const j of [-1, 1]) box(coral, x + j * 0.54, roof, -4, 0.38, 1.36, 0.42, j * 0.38);
      }
      if (done) for (let j = -2; j <= 2; j++) ball(mint, x + j, 4.23, -2.36, 0.15, 0.15, 0.15);
    }
    const door = group(root, x - 0.75, 0, z - 2.47);
    const slab = place(
      door,
      new T.Mesh(
        new T.BoxGeometry(1.5, 2.51, 0.13),
        new T.MeshStandardMaterial({ color: done ? 0x19866f : 0x793f56 }),
      ),
      0.75,
      1.27,
      0,
    );
    oval(slab, honey, 0.49, 0, 0.12, 0.099);
    label(slab, done ? '✓' : icon, 1, 1, 0, 0.39, 0.09, '#162b40', done ? '#69ffcc' : '#ffe6a0')();
    label(root, name, 5.36, 0.98, x, 3.68, z - 2.29, '#14283e', '#fff3ce')();
    for (let i = 0; i < 10; i++) {
      ball(done ? 0x76ffc9 : i % 2 ? 0xffc169 : cream, x - 2.85 + i * 0.63, 3.16, -1.85, 0.077, 0.077, 0.074);
    }
    return door;
  });
  const rewards = decorate(root, stops, completed, box, ball, chapter);
  const batches = shapes.map((pieces, i) => {
    const geometry = i ? new T.SphereGeometry(1, 10, 8) : new T.BoxGeometry();
    const batch = new T.InstancedMesh(
      geometry,
      new T.MeshStandardMaterial({ roughness: 0.85 }),
      pieces.length,
    );
    pieces.forEach(([matrix, color], j) => {
      batch.setMatrixAt(j, matrix);
      batch.setColorAt(j, color);
    });
    root.add(batch);
    return batch;
  });
  const player = friend(root, 0, 'Alice', false);
  player.base.scale.setScalar(0.87);

  oval(player.body, 0x85402b, 0, 0.68, -0.38, 0.45, 0.46, 0.25);
  oval(player.body, honey, 0, 0.8, -0.52, 0.39, 0.24, 0.18);
  const residents = ['Charlie', 'Bob'].map((name, i) => {
    const person = friend(root, 0, name, false);
    person.base.scale.setScalar(0.76);
    person.base.position.set(i ? 6 : -9, 0.07, streets[i].z + 5.92);
    const balloon = group(person.body, 0.82, 3.8, 0);
    oval(balloon, i ? honey : coral, 0, 0, 0, 0.49, 0.61, 0.49);
    oval(balloon, cream, -0.17, 0.23, 0.39, 0.066, 0.11, 0.08);
    oval(balloon, cream, 0, -1.59, 0, 0.018, 1.18, 0.018);
    return person;
  });
  const trail = Array.from({ length: 10 }, () => oval(root, 0x218080, 0, 0.07, 0, 0.09, 0.02, 0.09));
  const boat = group(root, 0, -0.78, 10);
  oval(boat, coral, 0, 0, 0, 1.7, 0.54, 0.72);
  oval(boat, cream, 0, 0.37, 0, 1.27, 0.22, 0.59);
  oval(boat, blue, 0, 1.33, 0, 0.044, 1.12, 0.044);
  place(
    boat,
    new T.Mesh(new T.ConeGeometry(0.65, 1.74, 3), new T.MeshStandardMaterial({ color: cream })),
    0.38,
    1.47,
    0,
  );
  const sun = new T.DirectionalLight(0xffdfb8, 1.55);
  sun.position.set(-6, 10, 6);
  root.add(sun);
  return {
    rewards,
    doors,
    player,
    residents,
    trail,
    boat,
    dispose() {
      rewards.dispose();
      batches.forEach((b) => b.dispose());
    },
  };
}
