import * as T from 'three';
import { buildMachine, buildWheel } from './instruments.js';
import { el, button } from './framework.js';
import { aesEncrypt, aesDecrypt, generateAesKey, hasSubtle, toHex } from '../crypto/webcrypto.js';
import { caesar } from '../crypto/toy.js';
import './intro.css';

function intro({ world, hud, settings, onNext }, num, title, explanation) {
  hud.setMission(`Concept #${num} — ${title}`, '');
  hud.setObjectives([]);
  hud.say(null);
  const overlay = document.getElementById('hud');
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
  header.append(el('small', null, 'CONCEPT LAB   /   0' + num), el('h1', null, title), info);
  const stage = el('div', 'instrument-stage');
  const controls = el('div', 'instrument-controls');
  const hint = el('div', 'instrument-hint');
  hint.setAttribute('role', 'status');
  const next = button('Next →', onNext);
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
  return {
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
        dialog.close();
        world.setLabCamera(null);
        overlay.classList.remove('intro');
        hud.clearActions();
      },
    },
  };
}

export function messageLab(ctx) {
  const { stage, controls, hint, input, reduce, point, mission } = intro(
    ctx,
    1,
    'Plaintext & ciphertext',
    'Plaintext is the original message. Encryption turns it into ciphertext. The receiver uses the same secret key to recover the message. This machine uses AES-GCM and shows the first few bytes in hexadecimal.',
  );
  const machine = buildMachine(ctx.world.root);
  const views = el('div', 'instrument-row');
  const row = el('div', 'instrument-row');
  const act = button('Encrypt', transform);
  act.classList.add('primary');
  input.maxLength = 12;
  const output = el('output');
  row.append(input, output, act);
  controls.append(hint, views, row);
  let parcel,
    key,
    decoded,
    busy = false,
    drag;
  const tabs = ['Sender', 'Spy', 'Receiver'].map((name, i) => {
    const tab = button(name, () => show(i));
    views.append(tab);
    return tab;
  });
  let view = 0;
  function show(index) {
    view = index;
    const locked = index === 1 || (index === 2 && decoded === undefined);
    const text = locked
      ? toHex(parcel.ciphertext).slice(0, 8).toUpperCase() + '…'
      : index === 2
        ? decoded
        : input.value;
    machine.print(text, locked ? 'CIPHERTEXT' : 'PLAINTEXT', locked && index === 2);
    output.textContent = text;
    output.hidden = index === 0;
    input.hidden = index !== 0;
    views.hidden = !parcel;
    tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String(i === index)));
    act.textContent =
      index === 0 ? 'Encrypt' : index === 1 ? 'Receiver →' : locked ? 'Decrypt' : 'New message';
    act.disabled = !hasSubtle() || !input.value.trim();
    hint.textContent = !hasSubtle()
      ? 'Open over HTTPS or localhost to encrypt.'
      : index === 0
        ? 'Type a message, then encrypt it.'
        : index === 1
          ? 'The spy sees ciphertext without the key.'
          : locked
            ? 'Drag the key to the lock or tap Decrypt.'
            : 'Unlocked! The original message is back.';
  }
  input.oninput = () => {
    parcel = null;
    decoded = undefined;
    show(0);
  };
  input.onkeydown = (e) => {
    if (e.key === 'Enter') act.click();
  };
  async function transform() {
    if (busy || act.disabled) return;
    if (view === 1) return show(2);
    if (view === 2 && decoded !== undefined) {
      parcel = null;
      decoded = undefined;
      show(0);
      input.select();
      return;
    }
    busy = true;
    input.disabled = act.disabled = true;
    tabs.forEach((t) => (t.disabled = true));
    const finish = () => {
      busy = false;
      input.disabled = false;
      tabs.forEach((t) => (t.disabled = false));
      mission.update = null;
    };
    try {
      const encrypt = view === 0;
      if (encrypt) {
        key = await generateAesKey();
        parcel = await aesEncrypt(key, input.value);
        decoded = undefined;
      } else decoded = await aesDecrypt(key, parcel.iv, parcel.ciphertext);
      let t = 0,
        changed = false;
      mission.update = (dt) => {
        t = reduce ? 1 : Math.min(1, t + dt * 1.35);
        machine.feed(t);
        if (t >= 0.5 && !changed) {
          show(encrypt ? 1 : 2);
          act.disabled = true;
          changed = true;
        }
        if (t === 1) {
          finish();
          act.disabled = false;
        }
      };
    } catch {
      finish();
      show(view);
      hint.textContent = 'Could not process the message. Try again.';
    }
  }
  stage.onpointerdown = (e) => {
    if (busy || drag || !e.isPrimary) return;
    const { x, y } = point(e);
    if (view === 0 && y > 1 && Math.abs(x) < 2.7) return input.focus();
    if (!machine.key.visible || y > -2.72 || Math.abs(x) > 2) return;
    stage.setPointerCapture(e.pointerId);
    drag = { x, y };
  };
  stage.onpointermove = (e) => {
    if (!drag || !stage.hasPointerCapture(e.pointerId)) return;
    const { x, y } = point(e);
    machine.key.position.set(x - drag.x, y - drag.y - 3.78, 2.5);
  };
  stage.onpointerup = stage.onpointercancel = (e) => {
    if (!drag || !stage.hasPointerCapture(e.pointerId)) return;
    const { x, y } = point(e);
    const tap = Math.hypot(x - drag.x, y - drag.y) < 0.28;
    drag = null;
    machine.key.position.set(0, -3.78, 2);
    if (e.type === 'pointerup' && view === 2 && machine.key.visible && (tap || Math.hypot(x, y + 1) < 1.65))
      act.click();
  };
  show(0);
  return mission;
}

export function wheelLab(ctx) {
  const { stage, controls, hint, input, reduce, point, mission } = intro(
    ctx,
    2,
    'Caesar cipher',
    'Each letter moves the same number of places. After Z comes A. Turn back to zero to undo the shift. This historical cipher has only 26 settings and is unsafe for secrets.',
  );
  const paint = buildWheel(ctx.world.root);
  const row = el('div', 'instrument-row');
  const pairs = el('div', 'instrument-row pairs');
  const minus = button('−', () => move(-1)),
    plus = button('+', () => move(1));
  minus.setAttribute('aria-label', 'Decrease shift');
  plus.setAttribute('aria-label', 'Increase shift');
  input.maxLength = 7;
  input.autocapitalize = 'characters';
  row.append(minus, input, plus);
  controls.append(hint, pairs, row);
  const step = Math.PI / 13;
  let position = 0,
    moved = false,
    angle = 0,
    selected = 'H',
    drag;
  function refresh() {
    const shift = ((position % 26) + 26) % 26;
    hint.textContent = !moved
      ? 'Turn the wheel or tap + to shift.'
      : shift === 0
        ? 'Back to the original message!'
        : shift < 3
          ? 'Try +3. Watch both rows.'
          : 'Turn back to 0 to undo the shift.';
    const cipher = caesar(input.value, shift);
    pairs.replaceChildren(
      ...Array.from(input.value, (letter, i) => {
        const pair = button('', () => select(letter));
        pair.append(el('b', null, letter), el('span', null, '↓'), el('b', null, cipher[i]));
        pair.setAttribute('aria-label', letter + ' becomes ' + cipher[i]);
        pair.onpointerenter = (e) => {
          if (e.pointerType === 'mouse') select(letter);
        };
        return pair;
      }),
    );
    const target = position * step;
    if (reduce || drag) angle = target;
    select(selected);
    function select(letter) {
      selected = letter;
      Array.from(pairs.children).forEach((b, i) =>
        b.setAttribute('aria-pressed', String(input.value[i] === selected)),
      );
      paint(shift, selected.charCodeAt(0) - 65, angle);
    }
    if (angle === target) {
      mission.update = null;
      return;
    }
    mission.update = (dt) => {
      angle += (target - angle) * Math.min(1, dt * 18);
      if (Math.abs(target - angle) < 0.002) {
        angle = target;
        mission.update = null;
      }
      paint(shift, selected.charCodeAt(0) - 65, angle);
    };
  }
  function move(delta) {
    moved = true;
    position += delta;
    refresh();
  }
  input.oninput = () => {
    input.value = input.value.toUpperCase().replace(/[^A-Z]/g, '');
    selected = input.value[0] || 'A';
    refresh();
  };
  stage.onpointerdown = (e) => {
    if (drag || !e.isPrimary) return;
    const { x, y } = point(e);
    if (Math.hypot(x, y) < 0.7) return;
    stage.setPointerCapture(e.pointerId);
    drag = { last: Math.atan2(y, x), fraction: position };
  };
  stage.onpointermove = (e) => {
    if (!drag || !stage.hasPointerCapture(e.pointerId)) return;
    const { x, y } = point(e);
    if (Math.hypot(x, y) < 0.7) return;
    const a = Math.atan2(y, x);
    const delta = a - drag.last;
    drag.last = a;
    drag.fraction += Math.atan2(Math.sin(delta), Math.cos(delta)) / step;
    const next = Math.round(drag.fraction);
    if (next !== position) move(next - position);
  };
  stage.onpointerup = stage.onpointercancel = (e) => {
    if (e.isPrimary) drag = null;
  };
  refresh();
  return mission;
}
