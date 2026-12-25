import * as T from 'three';
import { friend, group, oval, honey, cream, mint, coral, ink } from './story-cast.js';
import { block, place } from './instruments.js';
import '@fontsource-variable/fredoka';
import './welcome.css';

// The cast and props share the game's renderer. Frame the model in the
// empty part of the layout, even when the phone turns sideways.
export function welcome(world, slot, settings) {
  const { root, scene } = world;
  const background = scene.background;
  scene.background = null;
  const camera = new T.OrthographicCamera(-5, 5, 4, -4, 0.1, 65);
  camera.position.set(0, 5, 21);
  camera.lookAt(0, 0, 0);
  world.setLabCamera(camera);
  function fit() {
    const rect = slot.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const scale = Math.max(9.4 / rect.width, 6.65 / rect.height);
    const x = rect.left + rect.width / 2,
      y = rect.top + rect.height / 2;
    camera.left = -x * scale;
    camera.right = (innerWidth - x) * scale;
    camera.top = y * scale;
    camera.bottom = -(innerHeight - y) * scale;
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(fit);
  observer.observe(slot);
  observer.observe(document.getElementById('app'));
  fit();
  const fill = new T.DirectionalLight(0xffe6cb, 2.4);
  fill.position.set(-5, 6, 9);
  const rim = new T.DirectionalLight(0x61e8ff, 3.8);
  rim.position.set(1, 4, -5);
  root.add(fill, rim);
  const island = group(root, 0, -1.62, 0);
  for (const [color, y, r, h] of [
    [0x15244c, -0.43, 4.05, 0.46],
    [0x3bbec7, -0.23, 4.18, 0.15],
    [0x244273, -0.13, 4.24, 0.19],
    [0x498fa4, 0, 4.14, 0.14],
  ]) {
    const disc = place(
      island,
      new T.Mesh(new T.CylinderGeometry(r, r - 0.09, h, 64), new T.MeshStandardMaterial({ color })),
      0,
      y,
      0,
    );
    disc.scale.z = 0.82;
  }
  oval(island, 0x88c8cd, 0, 0.07, 0.45, 3.4, 0.05, 2.42);
  for (let i = -5; i <= 5; i++) {
    const a = i * 0.225;
    oval(
      island,
      i % 3 === 0 ? honey : cream,
      4.02 * Math.sin(a),
      0.09,
      3.27 * Math.cos(a),
      0.09,
      0.035,
      0.075,
    );
  }
  // Painted little shopfronts behind the three couriers.
  for (const side of [-1, 1]) {
    const house = group(island, side * 2.52, 0, -1.47);
    house.rotation.y = -side * 0.38;
    const red = side === 1;
    const paint = red ? 0xe87966 : 0x787aca;
    block(house, paint, 1.83, 2.27, 1.4, 0, 1.15, 0, 0.1);
    block(house, cream, 1.96, 0.14, 1.52, 0, 2.23, 0);
    for (const s of [-1, 1]) {
      block(house, red ? 0xb63d53 : 0x4156a4, 1.23, 0.24, 1.66, s * 0.49, 2.53, 0).rotateZ(-s * 0.5);
      block(house, ink, 0.5, 0.56, 0.14, s * 0.45, 1.68, 0.7);
      block(house, honey, 0.36, 0.43, 0.09, s * 0.45, 1.68, 0.78);
    }
    for (let j = -3; j <= 3; j++)
      block(house, j % 2 ? cream : paint, 0.26, 0.25, 0.58, j * 0.26, 1.12, 0.86).rotateX(0.24);
    block(house, 0x253259, 0.67, 1, 0.16, 0, 0.53, 0.74);
    block(house, 0x2d4466, 0.36, 0.78, 0.37, 0.57, 2.72, -0.3);
    const tree = group(island, side * 3.59, 0, -0.17);
    block(tree, 0x624254, 0.2, 0.9, 0.2, 0, 0.51, 0);
    for (const s of [-1, 1])
      oval(tree, s > 0 ? 0x227e81 : 0x31ad8d, 0.18 * s, 1.17 + 0.12 * s, 0, 0.45, 0.67, 0.43);
    for (let i = 0; i < 4; i++)
      oval(
        island,
        i % 2 ? 0x27987a : 0x47c595,
        side * (3.46 - i * 0.28),
        0.3,
        1 + i * 0.24,
        0.34,
        0.31,
        0.32,
      );
  }
  const cast = ['Bob', 'Alice', 'Charlie'].map((name, i) => {
    const actor = friend(island, (i - 1) * 1.99, name, false);
    actor.base.position.set((i - 1) * 1.99, 0.2, i === 1 ? 1.46 : 0.72);
    actor.base.rotation.y = (1 - i) * 0.26;
    actor.base.scale.setScalar(i === 1 ? 1.27 : 1.04);
    actor.hands[0].rotation.z = -0.42;
    actor.hands[1].rotation.z = 0.42;
    return actor;
  });
  const letter = group(cast[1].body, 0, 0.69, 0.5);
  block(letter, cream, 1, 0.58, 0.1, 0, 0, 0, 0.05);
  for (const s of [-1, 1]) {
    block(letter, 0xc48355, 0.53, 0.036, 0.03, s * 0.22, 0.115, 0.06).rotateZ(s * 0.54);
    oval(letter, 0xffbd8a, s * 0.495, -0.04, 0.04, 0.12);
  }
  oval(letter, coral, 0, -0.02, 0.08, 0.105, 0.105, 0.05);
  const lock = group(root, 0, 2.28, 0);
  place(
    lock,
    new T.Mesh(
      new T.TorusGeometry(0.36, 0.11, 10, 32),
      new T.MeshStandardMaterial({ color: cream, metalness: 0.25 }),
    ),
    0,
    0.32,
    0,
  );
  block(lock, honey, 1.19, 0.88, 0.46, 0, -0.14, 0, 0.17);
  oval(lock, ink, 0, -0.08, 0.24, 0.14, 0.14, 0.035);
  block(lock, ink, 0.115, 0.27, 0.06, 0, -0.22, 0.24);
  const sparks = [
    [-3.97, 1.28],
    [-1.53, 2.25],
    [1.11, 1.96],
    [3.93, 1.71],
    [2.43, 2.42],
    [-2.9, 2.07],
  ].map(([x, y], i) => {
    const star = group(root, x, y, 0);
    for (const angle of [0, Math.PI / 2])
      oval(star, i % 2 ? mint : honey, 0, 0, 0, 0.043, 0.19, 0.04).rotateZ(angle);
    return star;
  });
  let time = 0;
  function pose(t) {
    lock.rotation.y = 0.35 * Math.sin(t * 1.25);
    lock.rotation.z = -0.14 + 0.09 * Math.sin(t);
    lock.position.y = 2.28 + 0.11 * Math.sin(t * 2);
    cast[0].hands[0].rotation.z = -2.18 + 0.26 * Math.sin(t * 4);
    cast[2].hands[1].rotation.z = 1.27 + 0.24 * Math.cos(t * 3);
    cast.forEach(({ head, body }, i) => {
      head.rotation.z = (i - 1) * 0.09 + 0.045 * Math.sin(t * 2 + i);
      body.position.y = 0.045 * Math.sin(t * 2 + i);
    });
    sparks.forEach((star, i) => star.scale.setScalar(0.79 + 0.33 * Math.sin(t * 2.8 + i * 5)));
  }
  pose(0);
  return {
    update(dt) {
      if (!settings.reducedMotion && !slot.parentElement.hidden) pose((time += dt));
    },
    dispose() {
      observer.disconnect();
      scene.background = background;
      world.setLabCamera(null);
    },
  };
}
