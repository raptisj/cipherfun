import { buildMachine, buildWheel } from './instruments.js';
import { el, button } from './framework.js';
import { aesEncrypt, aesDecrypt, generateAesKey, hasSubtle, toHex } from '../crypto/webcrypto.js';
import { caesar } from '../crypto/toy.js';
import { createStage, createStory } from './story.js';
import { birthdaySet } from './birthday.js';

export function messageLab(ctx) {
  const lab = createStage(
    ctx,
    1,
    'Plaintext & ciphertext',
    'Plaintext is the original message. Encryption turns it into ciphertext. The receiver uses the same secret key to recover the message. This machine uses AES-GCM and shows the first few bytes in hexadecimal.',
  );
  const { stage, controls, hint, input, reduce, point, mission } = lab;
  const machine = buildMachine(lab.tool);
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
  const story = createStory(lab, {
    title: 'The secret invitation',
    steps: ['Send', 'Rewind', 'Encrypt', 'Deliver', 'Unlock', 'Celebrate'],
    build: birthdaySet,
    onNext: ctx.onNext,
    onExplore() {
      drag = null;
      machine.feed(0);
      machine.key.position.set(0, -3.78, 2);
      input.value = 'HELLO';
      input.readOnly = false;
      parcel = null;
      decoded = undefined;
      show(0);
    },
  });
  const { set, beat, animate } = story;
  function send() {
    animate(
      0.82,
      (t) => {
        set.note.position.x = -2.8 * (1 - t);
        set.note.position.y = 0.04 + Math.sin(t * Math.PI) * 0.65;
      },
      () => {
        set.show('caught', 'TREEHOUSE!');
        beat(1, 'Bob', 'A party at the treehouse? I saw that!', 'Rewind ↶', rewind);
      },
    );
  }
  function rewind() {
    animate(
      0.52,
      (t) => (set.note.position.x = -2.8 * t),
      () => {
        input.value = 'TREEHOUSE';
        input.readOnly = true;
        show(0);
        beat(2, 'Alice', 'Hide the address before Bob peeks.', null, null, {
          tool: true,
          hint: 'Slide the invitation down or tap Encrypt.',
        });
      },
    );
  }
  function delivered() {
    set.show('puzzled', output.textContent);
    beat(3, 'Alice', 'Sending the locked invitation…');
    animate(
      0.86,
      (t) => {
        set.note.position.x = -2.8 * (1 - t);
        set.note.position.y = 0.04 + Math.sin(t * Math.PI) * 0.65;
      },
      actionsReady,
    );
    function actionsReady() {
      beat(3, 'Bob', 'What does that even say?', 'Deliver to Charlie', () => {
        animate(
          0.58,
          (t) => (set.note.position.x = 2.8 * t),
          () => {
            show(2);
            beat(4, 'Charlie', 'I have the secret key!', null, null, {
              tool: true,
              hint: 'Slide the gold key up to the lock.',
            });
          },
        );
      });
    }
  }
  function saved() {
    set.show('saved', decoded);
    beat(
      5,
      'Surprise saved!',
      'Charlie unlocked TREEHOUSE. Bob saw ciphertext.',
      'Find the cake →',
      ctx.onNext,
      { complete: true },
    );
  }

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
    views.hidden = story.playing || !parcel;
    if (story.playing && hasSubtle()) {
      hint.hidden = true;
      input.hidden = true;
      output.hidden = true;
    } else hint.hidden = false;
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
    lab.next.disabled = true;
    input.disabled = act.disabled = true;
    tabs.forEach((t) => (t.disabled = true));
    const finish = () => {
      busy = false;
      lab.next.disabled = false;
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
          if (story.playing) {
            if (encrypt) delivered();
            else saved();
          }
        }
      };
    } catch {
      finish();
      show(view);
      hint.hidden = false;
      hint.textContent = 'Could not process the message. Try again.';
    }
  }
  stage.onpointerdown = (e) => {
    if (controls.hidden || busy || drag || !e.isPrimary) return;
    const { x, y } = point(e);
    if (view === 0 && y > 1 && Math.abs(x) < 2.7) {
      if (!story.playing) return input.focus();
      stage.setPointerCapture(e.pointerId);
      drag = { x, y, paper: true };
      return;
    }
    if (!machine.key.visible || y > -2.72 || Math.abs(x) > 2) return;
    stage.setPointerCapture(e.pointerId);
    drag = { x, y };
  };
  stage.onpointermove = (e) => {
    if (!drag || !stage.hasPointerCapture(e.pointerId)) return;
    const { x, y } = point(e);
    if (drag.paper) return machine.feed(Math.max(0, Math.min(0.46, (drag.y - y) * 0.2)));
    machine.key.position.set(x - drag.x, y - drag.y - 3.78, 2.5);
  };
  stage.onpointerup = stage.onpointercancel = (e) => {
    if (!drag || !stage.hasPointerCapture(e.pointerId)) return;
    const { x, y } = point(e);
    const tap = Math.hypot(x - drag.x, y - drag.y) < 0.28;
    if (drag.paper) {
      const dropped = drag.y - y > 0.8;
      drag = null;
      machine.feed(0);
      if (e.type === 'pointerup' && (tap || dropped)) act.click();
      return;
    }
    drag = null;
    machine.key.position.set(0, -3.78, 2);
    if (e.type === 'pointerup' && view === 2 && machine.key.visible && (tap || Math.hypot(x, y + 1) < 1.65))
      act.click();
  };
  set.show('send', 'TREEHOUSE');
  beat(
    0,
    'Alice',
    {
      problem: 'Bob might read the invitation and spoil his surprise party.',
      goal: 'Encrypt the address so only Charlie can read it.',
    },
    'Send invitation',
    send,
  );
  return story.mission;
}

export function wheelLab(ctx) {
  const lab = createStage(
    ctx,
    2,
    'Caesar cipher',
    'Each letter moves the same number of places. After Z comes A. Turn back to zero to undo the shift. This historical cipher has only 26 settings and is unsafe for secrets.',
  );
  const { stage, controls, hint, input, reduce, point, mission } = lab;
  const paint = buildWheel(lab.tool);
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
  const story = createStory(lab, {
    title: 'The treehouse clue',
    steps: ['Clue', 'Turn', 'Solve', 'Celebrate'],
    build: birthdaySet,
    onNext: ctx.onNext,
    onExplore() {
      row.hidden = false;
      input.value = 'HELLO';
      input.readOnly = false;
      input.hidden = false;
      hint.hidden = false;
      position = angle = 0;
      selected = 'H';
      moved = false;
      drag = null;
      refresh();
    },
  });
  const { set, beat } = story;
  function puzzle() {
    input.value = 'FDNH';
    input.readOnly = true;
    input.hidden = true;
    hint.hidden = true;
    selected = 'F';
    beat(1, 'Charlie', 'Turn back until the letters spell a treat.', null, null, {
      tool: true,
      hint: 'Tap − to move each letter back one place.',
    });
    refresh();
  }
  function celebrate() {
    set.show('win');
    beat(3, 'Surprise, Bob!', 'CAKE  →  +3  →  FDNH  →  −3  →  CAKE', 'Next →', ctx.onNext, {
      complete: true,
    });
  }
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
    const signed = story.playing && shift > 12 ? shift - 26 : shift;
    if (story.playing && moved) {
      if (cipher === 'CAKE') {
        row.hidden = true;
        drag = null;
        beat(2, 'Charlie', 'CAKE! Every letter moved back three.', 'Open the door', celebrate, {
          tool: true,
        });
      } else {
        beat(1, 'Charlie', 'What sweet treat is hiding here?', null, null, {
          tool: true,
          hint: 'Try three steps back from FDNH.',
        });
      }
    }
    pairs.classList.toggle('solved', story.playing && cipher === 'CAKE');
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
      paint(shift, selected.charCodeAt(0) - 65, angle, signed);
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
      paint(shift, selected.charCodeAt(0) - 65, angle, signed);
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
    if (row.hidden || controls.hidden || drag || !e.isPrimary) return;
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
  paint(0,5,0);
  set.show('clue', 'FDNH');
  beat(
    0,
    'Charlie',
    {
      problem: 'The party room is locked, and our only clue is FDNH.',
      goal: 'Turn the wheel to shift all four letters back and reveal the password.',
    },
    'Try the wheel',
    puzzle,
  );
  return story.mission;
}
