import * as m01 from './m01.js';
import * as m02 from './m02.js';
import * as m03 from './m03.js';
import * as m04 from './m04.js';
import * as m05 from './m05.js';
import * as m06 from './m06.js';
import * as m07 from './m07.js';
import * as m08 from './m08.js';

export const MISSIONS = [
  { ...m01.meta, create: m01.create },
  { ...m02.meta, create: m02.create },
  { ...m03.meta, create: m03.create },
  { ...m04.meta, create: m04.create },
  { ...m05.meta, create: m05.create },
  { ...m06.meta, create: m06.create },
  { ...m07.meta, create: m07.create },
  { ...m08.meta, create: m08.create },
];

export function getMission(id) {
  return MISSIONS.find((m) => m.id === id) ?? null;
}

export function firstPlayable() {
  return MISSIONS.find((m) => !m.soon);
}
