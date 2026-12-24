import * as T from 'three';
import { block, place } from './instruments.js';

import { group, oval, label, friend, coral, mint, honey, cream, ink } from './story-cast.js';

export function birthdaySet(root) {
  const garden = group(root, 0, 0, 0);
  oval(garden, 0x183f61, 0, 0.35, -5, 4.43, 4.42, 0.22);
  oval(garden, 0x905237, 0, -2.61, -1, 4.76, 1.65, 2.4);
  oval(garden, 0x43ac76, 0, -2.24, -1, 4.82, 1.54, 2.46);
  block(garden, 0x83452c, 1.36, 3.54, 0.9, 0, -0.21, -0.85, 0.32);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++)
      oval(
        garden,
        i % 2 ? 0x2a946c : 0x167768,
        side * (3.28 - i * 0.68),
        1.01 + i * 0.78,
        -1.7,
        1.37,
        1.26,
        0.9,
      );
    for (let i = 0; i < 3; i++)
      oval(garden, i % 2 ? 0x92d657 : 0x59bf66, side * (3.95 - i * 0.41), -0.99, -0.38, 0.67, 0.67, 0.58);
    for (let i = 0; i < 4; i++)
      oval(
        garden,
        i % 2 ? cream : honey,
        side * (3.9 - i * 0.33),
        -0.84 + 0.17 * Math.sin(i * 4),
        0.23,
        0.085,
      );
  }
  const house = group(root, 0, 1.56, 0);
  const gable = new T.BufferGeometry();
  gable.setAttribute('position', new T.Float32BufferAttribute([-2.44, 1, 0, 2.44, 1, 0, 0, 1.93, 0], 3));
  gable.computeVertexNormals();
  place(
    house,
    new T.Mesh(gable, new T.MeshStandardMaterial({ color: 0xc46b36, side: T.DoubleSide })),
    0,
    0,
    0.79,
  );
  oval(house, 0x753527, 0, 1.45, 0.84, 0.21, 0.21, 0.05);
  oval(house, honey, 0, 1.45, 0.9, 0.13, 0.13, 0.05);
  block(house, 0xcf7740, 4.8, 2.38, 1.55, 0, 0, 0);
  for (let i = -3; i <= 3; i++)
    block(house, i % 2 ? 0xe9974a : 0xebaa5a, 4.82, 0.31, 0.15, 0, i * 0.32, 0.8, 0.025);
  block(house, 0x793f2c, 5.48, 0.29, 2.28, 0, -1.28, 0);
  for (const side of [-1, 1]) {
    block(house, 0xb63c45, 3.14, 0.42, 2.36, side * 1.33, 1.39, 0, 0.13).rotation.z = -side * 0.37;
    block(house, coral, 3.17, 0.23, 2.4, side * 1.33, 1.55, 0, 0.09).rotation.z = -side * 0.37;
    block(house, 0x713925, 1.1, 1.26, 0.17, side * 1.53, -0.08, 0.96);
    const glass = block(house, honey, 0.88, 1, 0.1, side * 1.53, -0.08, 1.07);
    glass.material.emissive.setHex(0xff9d36);
    block(house, cream, 0.08, 1, 0.12, side * 1.53, -0.08, 1.14);
    block(house, cream, 0.94, 0.08, 0.12, side * 1.53, -0.08, 1.14);
    block(garden, cream, 0.064, 1.76, 0.08, side * 0.42, -0.49, 1);
  }
  for (let i = 0; i < 4; i++) block(garden, 0xe89c53, 1.04, 0.113, 0.14, 0, 0.05 - i * 0.38, 1);
  block(house, ink, 1.47, 1.94, 0.18, 0, -0.17, 0.94);
  const door = group(house, -0.68, -0.18, 1.08);
  block(door, 0x128980, 1.36, 1.86, 0.13, 0.68, 0, 0);
  oval(door, honey, 1.12, -0.15, 0.12, 0.099);
  const friends = [friend(root, -2.85, 'Alice'), friend(root, 0, 'Bob'), friend(root, 2.85, 'Charlie')];
  const bob = friends[1];
  const note = group(root, 0, 0, 3.6);
  const write = label(note, '', 3.38, 0.91, 0, 0, 0, '#fff2cb', '#322442');
  const party = group(root, 0, 0, 0);
  for (let i = -6; i <= 6; i++) {
    const flag = place(
      party,
      new T.Mesh(
        new T.ConeGeometry(0.15, 0.31, 3),
        new T.MeshBasicMaterial({ color: [mint, coral, honey, cream][(i + 6) % 4] }),
      ),
      i * 0.37,
      2.38 + 0.011 * i * i,
      1.33,
    );
    flag.rotation.z = Math.PI;
  }
  const cake = group(party, 0, 0.79, 2);
  oval(cake, cream, 0, 0, 0, 1.07, 0.15, 0.68);
  block(cake, coral, 1.69, 0.75, 0.91, 0, 0.4, 0, 0.17);
  block(cake, cream, 1.78, 0.24, 0.97, 0, 0.74, 0, 0.11);
  for (let i = -1; i <= 1; i++) {
    block(cake, mint, 0.12, 0.43, 0.12, i * 0.42, 1.04, 0);
    oval(cake, honey, i * 0.42, 1.35, 0, 0.096, 0.18, 0.09);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const x = side * (3.28 + i * 0.79),
        y = 3.09 - i * 0.89;
      block(party, cream, 0.028, 2.3, 0.03, x, y - 1.3, 1);
      oval(party, [coral, honey, mint, 0x9775ff][i + (side > 0 ? 2 : 0)], x, y, 1, 0.55, 0.7, 0.53);
      oval(party, cream, x - 0.16, y + 0.28, 1.45, 0.077, 0.14, 0.07);
    }
  }
  const confetti = new T.InstancedMesh(new T.BoxGeometry(0.115, 0.23, 0.04), new T.MeshBasicMaterial(), 56);
  for (let i = 0; i < confetti.count; i++)
    confetti.setColorAt(i, new T.Color([mint, coral, honey, cream][i % 4]));
  party.add(confetti);
  const chip = new T.Object3D();
  let mood, start;
  function show(state, text) {
    mood = state;
    start = null;
    note.visible = !!text;
    if (text) write(text);
    note.position.set(state === 'send' ? -2.8 : 0, state === 'clue' ? 1.5 : 0.04, 3.6);
    party.visible = ['win', 'saved', 'badges', 'wrapped'].includes(state);
    cake.visible = state === 'win';
    bob.smile.rotation.z = state === 'puzzled' ? 0 : Math.PI;
    bob.base.visible = state !== 'clue' && state !== 'saved';
    friends[0].base.visible = state !== 'clue';
    friends[2].base.position.x = state === 'clue' ? 0 : 2.85;
  }
  function update(time) {
    start ??= time;
    const t = time === 0 ? 2 : time - start;
    door.rotation.y = mood === 'win' ? -Math.min(1, t * 1.8) * 1.8 : 0;
    cake.scale.setScalar(Math.min(1, t * 1.7));
    friends.forEach(({ body, head, hands }, i) => {
      const react = i === 1 && ['caught', 'puzzled'].includes(mood);
      head.rotation.z = react ? 0.27 : Math.sin(time * 2 + i) * 0.047;
      body.position.y = party.visible ? 0.39 * Math.abs(Math.sin(5 * time + i)) : 0;
      hands.forEach(
        (arm, j) => (arm.rotation.z = (j ? 1 : -1) * (party.visible ? 2.45 : react && j ? 2.72 : 0.34)),
      );
    });
    if (!party.visible) return;
    for (let i = 0; i < confetti.count; i++) {
      chip.position.set(
        4.5 * Math.sin(i * 12.32 + time * 0.21),
        4.6 - ((i * 3.13 + time * 2.35) % 8.65),
        i % 2 ? 3.5 : 1.55,
      );
      chip.rotation.set(i, time + i, i + time * 2);
      chip.updateMatrix();
      confetti.setMatrixAt(i, chip.matrix);
    }
    confetti.instanceMatrix.needsUpdate = true;
  }
  return { show, update, note, root, friends, dispose: () => confetti.dispose() };
}
