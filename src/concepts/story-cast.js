import * as T from 'three';
import { block, display, place } from './instruments.js';

export const coral = 0xff6272,
  mint = 0x40dbbc,
  honey = 0xffc64a,
  cream = 0xfff0cc,
  ink = 0x281e38;
export const group = (root, ...pos) => place(root, new T.Group(), ...pos);
export function oval(root, color, x, y, z, w, h = w, d = w) {
  const mesh = place(
    root,
    new T.Mesh(new T.SphereGeometry(1, 16, 12), new T.MeshStandardMaterial({ color })),
    x,
    y,
    z,
  );
  mesh.scale.set(w, h, d);
  return mesh;
}
export function label(root, text, w, h, x, y, z, bg, fg) {
  const draw = display(root, w, h, x, y, z, 384);
  return (value) =>
    draw((c) => {
      c.fillStyle = bg;
      c.beginPath();
      c.roundRect(-w / 2, -h / 2, w, h, h * 0.28);
      c.fill();
      c.fillStyle = fg;
      c.font = 'bold ' + h * 0.62 + 'px sans-serif';
      c.fillText(value ?? text, 0, h * 0.045, w * 0.88);
    });
}

const cast = {
  Alice: { shirt: coral, skin: 0xffbd8a, hair: 0x603043 },
  Bob: { shirt: honey, skin: 0xba6746, hair: ink },
  Charlie: { shirt: mint, skin: 0xffcd94, hair: 0x7d3924 },
};

export function friend(root, x, name, showName = true) {
  const { shirt, skin, hair } = cast[name];
  const base = group(root, x, -3.04, 2);
  const body = group(base, 0, 0, 0);
  oval(base, 0x144940, 0, -0.04, -0.2, 0.84, 0.15, 0.25);
  oval(body, shirt, 0, 0.62, 0, 0.51, 0.6, 0.4);
  const head = group(body, 0, 1.58, 0);
  oval(head, hair, 0, 0.13, -0.1, 0.79, 0.78, 0.62);
  oval(head, skin, 0, 0, 0.05, 0.72, 0.69, 0.64);
  const hands = [],
    feet = [];
  for (const side of [-1, 1]) {
    feet.push(oval(body, ink, side * 0.26, 0.13, 0.06, 0.24, 0.18, 0.31));
    const arm = group(body, side * 0.42, 0.85, 0);
    oval(arm, shirt, 0, -0.15, 0, 0.16, 0.29, 0.17);
    oval(arm, skin, 0, -0.41, 0, 0.15);
    hands.push(arm);
    oval(head, skin, side * 0.685, 0, 0, 0.144);
    oval(head, ink, side * 0.25, 0.015, 0.66, 0.073, 0.113, 0.048);
    oval(head, 0xffffff, side * 0.25 - 0.017, 0.06, 0.7, 0.024);
    oval(head, 0xf57e72, side * 0.43, -0.13, 0.554, 0.104, 0.047, 0.03);
    if (name === 'Alice') oval(head, hair, side * 0.66, 0.6, -0.1, 0.33);
    oval(head, hair, side * 0.31, 0.54, 0.39, 0.39, 0.185, 0.25).rotation.z = side * -0.35;
  }
  const smile = place(
    head,
    new T.Mesh(new T.TorusGeometry(0.117, 0.028, 6, 16, Math.PI), new T.MeshBasicMaterial({ color: ink })),
    0,
    -0.19,
    0.67,
  );
  smile.rotation.z = Math.PI;
  if (name === 'Bob') {
    oval(head, honey, 0, 0.65, 0, 0.81, 0.38, 0.77);
    oval(head, honey, 0.15, 0.55, 0.57, 0.79, 0.099, 0.46);
  }
  if (name === 'Charlie') {
    for (const s of [-1, 1])
      place(
        head,
        new T.Mesh(new T.TorusGeometry(0.195, 0.029, 6, 20), new T.MeshBasicMaterial({ color: ink })),
        s * 0.25,
        0.018,
        0.72,
      );
    block(head, ink, 0.14, 0.05, 0.04, 0, 0.04, 0.72);
  }
  if (showName) label(base, name, 2, 0.56, 0, -0.47, 0.9, '#12253e', '#ffffff')();
  return { base, body, head, hands, feet, smile };
}

export function confettiShower(party) {
  const confetti = new T.InstancedMesh(new T.BoxGeometry(0.115, 0.23, 0.04), new T.MeshBasicMaterial(), 56);
  for (let i = 0; i < confetti.count; i++)
    confetti.setColorAt(i, new T.Color([mint, coral, honey, cream][i % 4]));
  party.add(confetti);
  const chip = new T.Object3D();
  function update(time) {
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
  return { mesh: confetti, update, dispose: () => confetti.dispose() };
}
