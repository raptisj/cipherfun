// Shared scaffolding for standalone 3D concept experiences. Each experience is
// a mini scene built from mission assets plus an interactive control panel,
// with the same contract as missions (create(ctx) → { meta, update?, dispose }).

import * as assets from '../world/assets.js';
import { hasSubtle } from '../crypto/webcrypto.js';

// --- DOM helpers for control panels ---
export const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

export const panelEl = () => el('div', 'shift-control model-panel lab');

export function labeled(labelText, inputEl) {
  const label = el('label', null, `${labelText}: `);
  label.append(inputEl);
  return label;
}

export function button(text, onClick) {
  const b = el('button', 'action', text);
  b.addEventListener('click', () => onClick(b));
  return b;
}

export const mono = (text = '') => el('div', 'lab-mono', text);
export const note = (text = '') => el('div', 'model-note', text);

export function select(options, value) {
  const s = el('select');
  for (const [v, t] of options) {
    const o = el('option', null, t);
    o.value = String(v);
    s.append(o);
  }
  if (value !== undefined) s.value = String(value);
  return s;
}

export function needsSubtle(wrap) {
  if (hasSubtle()) return false;
  wrap.append(note('This lab needs Web Crypto (modern browser over HTTPS or localhost).'));
  return true;
}

// Center the orbit camera in the space left by the controls. Keep the
// projection on the full canvas so ray picking still uses screen coordinates.
function frameExperiment(world, objects) {
  const viewport = el('div', 'experiment-view');
  document.getElementById('hud').append(viewport);
  const { camera } = world;
  const span = Math.max(15, ...objects.map((obj) => 2 * Math.abs(obj.position.x) + 6));
  function fit() {
    const rect = viewport.getBoundingClientRect();
    const { clientWidth: w, clientHeight: h } = world.renderer.domElement;
    if (!rect.width || !rect.height || !w || !h) return;
    const height = 2 * 25 * Math.tan((camera.fov * Math.PI) / 360);
    camera.zoom = Math.min(1, (height * rect.width) / (span * h), (height * rect.height) / (9 * h));
    camera.setViewOffset(w, h, (w - rect.width) / 2 - rect.left, (h - rect.height) / 2 - rect.top, w, h);
  }
  const observer = new ResizeObserver(fit);
  observer.observe(viewport);
  observer.observe(world.renderer.domElement);
  fit();
  return () => {
    observer.disconnect();
    viewport.remove();
    camera.zoom = 1;
    camera.clearViewOffset();
  };
}

export function makeExperience({ num, title, objective, realWorld, buildScene, buildPanel }) {
  return function create(ctx) {
    const { world, hud, engine, mover } = ctx;
    engine.clock.playing = true; // decorative movement runs; Restart = reset
    const root = world.root;
    root.add(assets.ground(30, 18));
    for (const [x, z] of [
      [-12, 5],
      [11, -5],
      [12, 5],
    ]) {
      const t = assets.tree();
      t.position.set(x, 0, z);
      root.add(t);
    }

    const api = { root, hud, engine, mover, world, timeline: ctx.timeline, onUpdate: null };
    const start = root.children.length;
    const props = buildScene(api) ?? {};
    const plaque = props.mainProp ?? root;
    plaque.userData.inspect = () => ({
      title: `Concept #${num} — ${title}`,
      rows: [
        { k: 'Learning objective', v: objective },
        { k: 'Real world', v: realWorld },
      ],
      note: 'Use Restart to reset the experiment. Everything here is replayable.',
    });

    hud.setConcept(`Concept #${num} — ${title}`, objective, realWorld);
    hud.setObjectives([]);
    hud.setActions([{ element: buildPanel(api, props) }]);

    const unframe = frameExperiment(world, root.children.slice(start));
    return {
      meta: { id: `c${num}`, title },
      update: () => api.onUpdate?.(),
      dispose() {
        unframe();
        mover.clear();
        hud.clearConcept();
        hud.clearActions();
      },
    };
  };
}
