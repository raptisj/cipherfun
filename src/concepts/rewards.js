import { giftTag, pattern } from './party-plan.js';
import { souvenir } from './souvenirs.js';
import { confettiShower, group, oval, label, cream, honey, mint, coral } from './story-cast.js';
import { block } from './instruments.js';
import { streets } from './streets.js';

const navy = 0x253456;
const palette = [coral, honey, mint, 0xb08aff];

// Completed stories add props to the existing district batches. Only moving
// pieces get their own meshes. A single time of zero also frames reduced motion.
export function decorate(root, stops, done, box, ball, chapter) {
  const motions = [];
  let shower, flames, launch, writeWin, cakeLights;
  for (const { num, x, z } of stops) {
    if (!done.includes(num)) continue;
    if (num === 1) {
      const bird = group(root, x, 5, z);
      oval(bird, cream, 0, 0, 0, 0.53, 0.33, 0.31);
      oval(bird, cream, 0.39, 0.2, 0, 0.29);
      oval(bird, navy, 0.49, 0.28, 0.25, 0.056);
      oval(bird, honey, 0.7, 0.18, 0, 0.16, 0.07, 0.07);
      const wings = [-1, 1].map((s) => oval(bird, 0xc0e1ff, 0, 0.08, s * 0.43, 0.37, 0.11, 0.65));
      label(bird, '✉', 0.95, 0.68, 0, -0.43, 0.2, '#15455f', '#fffad5')();
      motions.push((t) => {
        bird.position.set(
          x + 4 * Math.sin(t * 0.85 + 1),
          4.4 + 0.42 * Math.cos(t * 2),
          z + 0.35 + Math.cos(t * 0.85 + 1),
        );
        bird.rotation.y = Math.cos(t * 0.85 + 1) < 0 ? Math.PI : 0;
        wings.forEach((wing, i) => (wing.rotation.x = (i ? 1 : -1) * (0.36 + 0.46 * Math.sin(t * 9))));
      });
    }
    if (num === 2) {
      for (let j = -5; j <= 5; j++) {
        const y = 4.36 + j * j * 0.047;
        box(navy, x + j * 0.55, y, z - 2.33, 0.63, 0.055, 0.05, j * 0.16);
        box(palette[(j + 5) % 4], x + j * 0.55, y - 0.28, z - 2.28, 0.39, 0.5, 0.09, j * 0.08);
      }
    }
    if (num === 3) {
      for (const s of [-1, 1])
        for (let j = 0; j < 2; j++) {
          const px = x + s * (1.56 + j * 0.76),
            py = 0.94 + j * 0.14;
          box(j ? mint : coral, px, py, z - 2.12, 0.73, 0.72 + j * 0.26, 0.66);
          box(honey, px, py, z - 1.77, 0.16, 0.74 + j * 0.26, 0.08);
          for (const k of [-1, 1])
            ball(honey, px + k * 0.13, py + 0.45 + j * 0.13, z - 2.1, 0.18, 0.1, 0.13, k * 0.34);
        }
    }
    if (num === 4 || num === 6) {
      for (const s of [-1, 1]) {
        const px = x + s * 2;
        box(honey, px, 1.52, z - 2.31, 1.47, 1.81, 0.1);
        label(
          root,
          num === 4 ? '♥' : s === 1 ? '★●★' : '●★●',
          1.36,
          1.62,
          px,
          1.52,
          z - 2.24,
          num === 4 ? '#812555' : '#173753',
          '#fff2ab',
        )();
      }
    }
    if (num === 5) {
      const bot = group(root, x, 1, z);
      block(bot, cream, 1.32, 0.93, 0.84, 0, 0, 0, 0.15);
      block(bot, navy, 1.14, 0.68, 0.2, 0, 0, 0.42);
      for (const s of [-1, 1]) {
        oval(bot, mint, s * 0.25, 0, 0.54, 0.11, 0.18, 0.06);
        oval(bot, navy, s * 0.42, -0.49, 0, 0.22);
      }
      oval(bot, coral, 0, 0.57, 0, 0.15);
      motions.push((t) => {
        bot.position.set(x + 2.25 * Math.cos(t), 0.82 + 0.08 * Math.sin(5 * t), z + 4.4);
        bot.rotation.y = -0.7 * Math.sin(t);
      });
    }
    if (num === 7) {
      for (const side of [-1, 1]) {
        const px = x + side * 2.36;
        box(cream, px, 1.09, z - 1.84, 0.12, 2.1, 0.12);
        ball(side === 1 ? coral : mint, px, 2.05, z - 1.84, 0.68, 0.69, 0.19);
        ball(cream, px, 2.05, z - 1.65, 0.43, 0.43, 0.07);
        ball(side === 1 ? coral : mint, px, 2.05, z - 1.56, 0.23, 0.23, 0.08);
      }
    }
    if (num === 8) {
      for (const stop of stops) {
        for (let i = -5; i <= 5; i++) {
          ball(
            palette[(i + 5) % 4],
            stop.x + i * 0.56,
            2.51 + 0.009 * i * i,
            stop.z - 1.72,
            0.126,
            0.17,
            0.13,
          );
        }
      }
    }
  }
  if (stops.every((s) => done.includes(s.num))) {
    const z = streets[1].z - 2.09;
    flames = group(root, 0, 0, z);
    shower = confettiShower(root);
    shower.mesh.position.set(0, 4, z - 0.5);
    shower.mesh.visible = false;
    motions.push((t) => {
      if (shower.mesh.visible) shower.update(t);
    });
    if (chapter.id) {
      const trophy = souvenir(root, chapter, 0, 3, z);
      trophy.scale.setScalar(1.35);
      writeWin = label(root, chapter.name, 5.65, 1.14, 0, 1.39, z + 0.5, '#182c49', '#fff1ad');
      writeWin();
      motions.push((t) => {
        trophy.position.y = 3 + 0.18 * Math.sin(t * 3);
        if (shower.mesh.visible && chapter.start === 70 && t) {
          launch ??= t;
          trophy.position.y += Math.min(14, (t - launch) ** 2 * 2);
        }
        trophy.rotation.y = 0.35 * Math.sin(t * 2);
      });
    } else {
      box(0xe1456d, 0, 0.63, z, 4.6, 1.2, 1.45);
      box(cream, 0, 1.24, z, 4.8, 0.14, 1.6);
      for (let i = 0; i < 2; i++) {
        ball(coral, 0, 1.58 + i * 0.5, z, 1.06 - i * 0.32, 0.38, 0.84 - i * 0.18);
        ball(cream, 0, 1.78 + i * 0.5, z, 1.05 - i * 0.32, 0.21, 0.79 - i * 0.18);
      }
      for (const i of [-1, 0, 1]) {
        box(mint, i * 0.36, 2.62, z, 0.106, 0.54, 0.106);
        oval(flames, honey, i * 0.36, 3, 0, 0.1, 0.19, 0.1);
      }
      for (const s of [-1, 1])
        for (let i = 0; i < 3; i++) {
          const x = s * (2.68 + i * 0.57),
            y = 3.1 + (i % 2) * 0.94;
          box(cream, x, y / 2, z, 0.04, y, 0.04);
          ball(palette[i + (s === 1 ? 1 : 0)], x, y, z, 0.51, 0.73, 0.49);
          ball(cream, x - 0.16, y + 0.34, z + 0.38, 0.08, 0.14, 0.08);
        }
      cakeLights = group(root, 0, 0, z);
      cakeLights.visible = false;
      label(cakeLights, giftTag('BOB'), 2.45, 0.96, 0, 0.69, 0.81, '#642556', '#ffefae')();
      pattern(42).forEach((color, i) => {
        const lamp = oval(cakeLights, palette[color], (i - 2.5) * 0.91, 3.28, 0.5, 0.29);
        lamp.material.emissive.copy(lamp.material.color).multiplyScalar(0.35);
      });
      label(root, 'Happy birthday, Bob!', 5.65, 1.14, 0, 4.08, z, '#642556', '#ffefae')();
    }
  }
  return {
    animate: (time) => motions.forEach((move) => move(time)),
    celebrate() {
      writeWin?.(chapter.win);
      flames.visible = false;
      if (cakeLights) cakeLights.visible = true;
      shower.mesh.visible = true;
    },
    dispose: () => shower?.dispose(),
  };
}
