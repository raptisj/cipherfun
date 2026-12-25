import { block } from './instruments.js';
import { group, oval, honey, cream, mint, coral } from './story-cast.js';

// The little model delivered in each room becomes the centerpiece at the fountain.
export function souvenir(parent, chapter, x, y, z) {
  const prop = group(parent, x, y, z);
  const ink = 0x20324b;
  switch (chapter.start) {
    case 9:
      block(prop, coral, 2, 0.48, 0.75, 0, -0.55, 0, 0.2);
      block(prop, cream, 1.34, 0.5, 0.61, -0.13, -0.11, 0);
      block(prop, ink, 0.31, 0.65, 0.31, -0.42, 0.37, 0);
      for (const i of [-1, 0, 1]) oval(prop, ink, i * 0.41 - 0.13, -0.11, 0.32, 0.12);
      oval(prop, cream, -0.55, 0.91, 0, 0.23);
      break;
    case 17:
      block(prop, mint, 1.34, 1.34, 1, 0, 0, 0, 0.1).rotateZ(0.785).rotateY(0.33);
      block(prop, cream, 0.46, 0.12, 0.1, -0.28, 0.25, 0.65).rotateZ(0.785);
      break;
    case 25:
      block(prop, honey, 0.32, 1.25, 0.36, 0.48, -0.47, 0, 0.13).rotateZ(0.785);
      oval(prop, ink, -0.22, 0.25, 0, 0.76, 0.76, 0.25);
      oval(prop, 0x88dafa, -0.22, 0.25, 0.13, 0.61, 0.61, 0.24);
      oval(prop, cream, -0.46, 0.51, 0.38, 0.14);
      break;
    case 33:
      block(prop, honey, 1.9, 0.76, 0.8, 0, -0.24, 0, 0.13);
      for (const s of [-1, 0, 1]) {
        block(prop, honey, 0.43, 0.98, 0.66, s * 0.69, 0.28, 0).rotateZ(-s * 0.27);
        oval(prop, coral, s * 0.81, 0.82, 0, 0.17);
        oval(prop, mint, s * 0.6, -0.26, 0.42, 0.14);
      }
      break;
    case 41:
      block(prop, cream, 1.84, 1.34, 0.44, 0, 0, 0);
      block(prop, ink, 1.64, 1.14, 0.24, 0, 0, 0.22);
      block(prop, cream, 2.1, 0.19, 0.81, 0, -0.68, 0.22);
      for (const s of [-1, 1]) oval(prop, mint, s * 0.33, 0.11, 0.4, 0.11, 0.2, 0.11);
      block(prop, mint, 0.39, 0.09, 0.08, 0, -0.22, 0.41);
      break;
    case 49:
      block(prop, coral, 1.96, 0.79, 0.92, 0, -0.18, 0);
      block(prop, cream, 0.89, 0.75, 0.88, -0.53, 0.39, 0);
      block(prop, ink, 0.57, 0.45, 0.12, -0.53, 0.4, 0.45);
      block(prop, honey, 0.37, 0.52, 0.45, 0.57, 0.41, 0);
      for (const s of [-1, 0, 1]) oval(prop, ink, s * 0.65, -0.61, 0.39, 0.31);
      break;
    case 57:
      oval(prop, mint, 0, -0.28, 0, 0.75, 0.72, 0.68);
      block(prop, cream, 0.63, 0.89, 0.58, 0, 0.48, 0, 0.17);
      block(prop, coral, 0.89, 0.21, 0.76, 0, 0.88, 0);
      for (const s of [-1, 1]) oval(prop, cream, s * 0.28, s * 0.19 - 0.32, 0.65, 0.12);
      break;
    case 64:
      for (const s of [-1, 1]) block(prop, cream, 0.18, 1.34, 0.19, s * 0.34, -0.32, 0).rotateZ(s * 0.49);
      block(prop, ink, 1.8, 0.61, 0.64, 0, 0.34, 0).rotateZ(0.42);
      block(prop, honey, 0.3, 0.89, 0.86, 0.81, 0.7, 0).rotateZ(0.42);
      break;
    case 70:
      oval(prop, cream, 0, 0.1, 0, 0.53, 1.05, 0.53);
      oval(prop, ink, 0, 0.32, 0.45, 0.31);
      oval(prop, mint, 0, 0.32, 0.52, 0.22);
      for (const s of [-1, 1]) oval(prop, coral, s * 0.49, -0.48, 0, 0.24, 0.52, 0.25).rotateZ(s * 0.39);
      oval(prop, honey, 0, -0.97, 0, 0.26, 0.42, 0.25);
  }
  return prop;
}
