import * as T from 'three';
import { button, el } from './framework.js';
import './intro.css';

export function createStage({ world, hud, settings, fromCity, onStoryComplete }, num, title, explanation) {
  hud.setMission(`Concept #${num} — ${title}`, '');
  hud.setObjectives([]);
  hud.say(null);
  const overlay = document.getElementById('hud');
  const menu = document.getElementById('btn-menu');
  if (fromCity) {
    menu.textContent = 'City';
    menu.setAttribute('aria-label', 'Return to city');
  }
  overlay.classList.add('intro');
  const panel = el('section', 'model-panel instrument');
  const header = el('div', 'instrument-title');
  const info = button('ⓘ', () => dialog.showModal());
  info.setAttribute('aria-label', 'About this concept');
  const dialog = el('dialog');
  dialog.append(
    el('h2', null, title),
    el('p', null, explanation),
    button('Got it', () => dialog.close()),
  );
  header.append(
    el('small', null, 'CONCEPT LAB   /   ' + String(num).padStart(2, '0')),
    el('h1', null, title),
    info,
  );
  const stage = el('div', 'instrument-stage');
  const controls = el('div', 'instrument-controls');
  const hint = el('div', 'instrument-hint');
  hint.setAttribute('role', 'status');
  const next = el('button', null, 'Next →');
  next.className = 'instrument-next';
  const frame = el('div', 'instrument-frame');
  frame.append(stage);
  panel.append(header, frame, controls, next, dialog);
  hud.setActions([{ element: panel }]);

  const camera = new T.OrthographicCamera(-5, 5, 5, -5, 0.1, 80);
  camera.position.z = 20;
  world.setLabCamera(camera);
  const light = new T.DirectionalLight(0xfff4dd, 2.25);
  light.position.set(-5, 6, 9);
  const edge = new T.DirectionalLight(0x84cdff, 2);
  edge.position.set(3, 3, -4);
  world.root.add(light, edge);
  const reduce = settings.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Match ten world units to the square play area, including after orientation changes.
  function fit() {
    const rect = stage.getBoundingClientRect();
    if (!rect.width) return;
    const scale = 10 / rect.width;
    const x = rect.left + rect.width / 2,
      y = rect.top + rect.height / 2;
    camera.left = -x * scale;
    camera.right = (innerWidth - x) * scale;
    camera.top = y * scale;
    camera.bottom = (y - innerHeight) * scale;
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(fit);
  observer.observe(frame);
  observer.observe(stage);
  observer.observe(panel);
  fit();
  function point(e) {
    const rect = stage.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * 10) / rect.width - 5,
      y: 5 - ((e.clientY - rect.top) * 10) / rect.height,
    };
  }
  const input = el('input');
  input.value = 'HELLO';
  input.placeholder = 'Message';
  input.setAttribute('aria-label', 'Message');
  input.autocomplete = 'off';
  input.spellcheck = false;
  const tool = new T.Group();
  world.root.add(tool);
  return {
    fromCity,
    onStoryComplete,
    num,
    root: world.root,
    tool,
    header,
    next,
    stage,
    controls,
    hint,
    input,
    reduce,
    point,
    mission: {
      meta: { id: 'c' + num, title },
      dispose() {
        observer.disconnect();
        if (fromCity) {
          menu.textContent = 'Menu';
          menu.setAttribute('aria-label', 'Back to menu');
        }
        dialog.close();
        world.setLabCamera(null);
        overlay.classList.remove('intro');
        hud.clearActions();
      },
    },
  };
}

// All stories use the same square stage. A beat can show a diorama, hand
// control to the lesson's instrument, or offer the next lesson and free play.
export function createStory(lab, { title, steps, build, onNext, onExplore }) {
  const { root, controls, stage, header, next, reduce, mission } = lab;
  const scene = new T.Group();
  root.add(scene);
  const set = build(scene, lab);
  const heading = header.querySelector('h1');
  const original = heading.textContent;
  const progress = el('div', 'story-progress');
  progress.append(...steps.map(() => el('i')));
  progress.setAttribute('role', 'img');
  header.append(progress);
  const caption = el('div', 'story-caption');
  caption.setAttribute('role', 'status');
  const actions = el('div', 'instrument-row');
  const story = el('div', 'story-controls');
  story.append(caption, actions);
  const dock = el('div', 'story-dock');
  controls.replaceWith(dock);
  dock.append(story, controls);
  heading.textContent = title;
  let playing = true,
    elapsed = 0,
    motion,
    idle,
    active,
    entered = 0,
    transition = 0;
  next.textContent = 'Free play';
  next.onclick = explore;
  function explore() {
    if (!playing) return;
    playing = false;
    motion = idle = null;
    scene.visible = false;
    if (set.shade) set.shade.visible = true;
    lab.tool.visible = true;
    lab.tool.scale.setScalar(1);
    controls.hidden = false;
    progress.hidden = story.hidden = true;
    stage.classList.remove('story-stage');
    heading.textContent = original;
    next.hidden = false;
    next.textContent = lab.fromCity ? 'Back to city' : 'Next →';
    next.onclick = onNext;
    onExplore();
  }
  function beat(index, speaker, message, label, action, { tool = false, hint, complete = false } = {}) {
    if (!playing) return;
    motion = null;
    idle = hint;
    entered = elapsed;
    const target = tool ? lab.tool : scene;
    if (active !== target) transition = elapsed;
    active = target;
    scene.visible = !tool;
    if (set.shade) set.shade.visible = tool;
    lab.tool.visible = tool;
    stage.classList.toggle('story-stage', !tool);
    controls.hidden = !tool;
    for (const [i, dot] of Array.from(progress.children).entries()) dot.classList.toggle('lit', i <= index);
    progress.setAttribute('aria-label', steps[index]);
    caption.replaceChildren(el('strong', null, speaker), el('span', null, message));
    actions.replaceChildren();
    if (label) {
      const primary = button(complete && lab.fromCity ? 'Back to city' : label, action);
      primary.classList.add('primary');
      if (complete) actions.append(button('Free play', explore));
      actions.append(primary);
    }
    actions.inert = false;
    actions.hidden = !label;
    next.hidden = complete;
    if (complete) {
      lab.onStoryComplete?.();
      primaryFocus();
    }
  }
  function primaryFocus() {
    actions.querySelector('.primary')?.focus({ preventScroll: true });
  }
  function animate(seconds, frame, done) {
    actions.inert = true;
    idle = null;
    const start = elapsed;
    motion = () => {
      const t = reduce ? 1 : Math.min(1, (elapsed - start) / seconds);
      frame(t);
      if (t === 1) {
        motion = null;
        done();
      }
    };
  }
  const update = (dt) => {
    elapsed += dt;
    mission.update?.(dt);
    if (!playing) return;
    motion?.();
    if (scene.visible) set.update(reduce ? 0 : elapsed);
    if (active)
      active.scale.setScalar(reduce ? 1 : 1 - 0.09 * Math.max(0, 1 - (elapsed - transition) * 4) ** 2);
    if (idle && elapsed - entered > 5) {
      caption.lastChild.textContent = idle;
      idle = null;
    }
  };
  return {
    beat,
    animate,
    set,
    get playing() {
      return playing;
    },
    mission: {
      ...mission,
      fromCity: lab.fromCity,
      update,
      dispose() {
        set.dispose?.();
        mission.dispose();
      },
    },
  };
}
