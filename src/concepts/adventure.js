import * as T from 'three';
import { button, el } from './framework.js';
import { createStage } from './story.js';
import { interior } from './interiors.js';
import { block } from './instruments.js';
import { group, oval, label, cream, honey, coral, mint, friend, confettiShower } from './story-cast.js';
import { caesar } from '../crypto/toy.js';
import { alphabet, shapes, pattern, ticketRoll } from './party-plan.js';
import './adventure.css';

const navy = 0x193653,
  plum = 0x67395b,
  purple = 0xab86ff;
const colors = [coral, honey, mint, purple];

const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const rooms = [
  [
    'The secret invitation',
    'Bob reads every postcard. Can you send Charlie the party plans in secret?',
    'Encryption turns readable plaintext into ciphertext. Charlie’s key turns it back.',
    post,
  ],
  [
    'The treehouse bakery',
    'The cake is behind a magic door. Turn its alphabet dial until the sign says CAKE.',
    'A Caesar cipher moves every letter the same number of places.',
    tree,
  ],
  [
    'Wrap it for Bob',
    'Hide Bob’s name on his present. Stamp BOB using the shop’s secret alphabet.',
    'Substitution gives each letter a fixed symbol. Both Bs get the same stamp.',
    gift,
  ],
  [
    'The badge election',
    'Everyone voted for a party badge. Which design should we make for the guests?',
    'Frequency means how often something appears. Counting reveals patterns even in symbols.',
    vote,
  ],
  [
    'A missing robot',
    'Bob’s little robot rolled into a toy drawer. Can you find it before the party?',
    'Trying every possibility is called brute force. Luck decides how soon you find the prize.',
    depot,
  ],
  [
    'The ticket press',
    'Eight guests need different tickets. How many spaces for stars or dots will you need?',
    'The keyspace is the set of possible keys. Each extra two-way choice doubles its size.',
    printer,
  ],
  [
    'A handful of surprises',
    'Bob always guesses the next sweet. Fill six spots so every flavor has the same chance.',
    'Entropy measures uncertainty. With three flavors, an even mix makes each draw hardest to predict.',
    candy,
  ],
  [
    'The lantern machine',
    'Charlie loved the rehearsal lights. Can you make the machine play that exact pattern again?',
    'A seed starts a sequence. The same machine with the same seed repeats the whole show.',
    lights,
  ],
];

export function quayAdventure(ctx, { num, title }, explore) {
  const [name, problem, lesson, build] = rooms[num - 1];
  const lab = createStage(ctx, num, title, lesson);
  const { tool, stage, header, controls, next, reduce, mission } = lab;
  header.querySelector('h1').textContent = name;
  header.querySelector('small').textContent = 'BIRTHDAY QUAY   /   ' + num + ' OF 8';
  next.textContent = 'Free play';
  next.onclick = explore;
  stage.classList.add('adventure');
  controls.classList.add('adventure-panel');
  const caption = el('div', 'story-caption'),
    actions = el('div', 'instrument-row');
  caption.setAttribute('role', 'status');
  controls.append(caption, actions);
  const { shade } = interior(lab.root, num);
  shade.material.opacity = 0.16;
  const buddy = friend(tool, -3.31, num === 1 ? 'Bob' : 'Alice', false);
  buddy.base.position.y = -1.05;
  buddy.base.scale.setScalar(1.13);
  const charlie = friend(tool, 3.31, 'Charlie', false);
  charlie.base.position.y = -1.05;
  charlie.base.scale.setScalar(1.13);
  // A low workbench leaves the shop and both faces visible behind the toys.
  block(tool, 0x603741, 9.12, 2.77, 1.3, 0, -2.62, 2.4, 0.22);
  block(tool, 0xcf794b, 9.4, 2.66, 1.28, 0, -2.43, 2.6, 0.24);
  block(tool, honey, 9.2, 0.09, 0.1, 0, -3.57, 3.24);
  for (const s of [-1, 1]) oval(tool, cream, s * 4.4, -3.57, 3.31, 0.087);
  const shower = confettiShower(tool);
  shower.mesh.position.z = 5;
  shower.mesh.visible = false;
  let time = 0,
    reaction = -2,
    won = false,
    animation;
  function say(text, wrong = false) {
    caption.replaceChildren(el('span', null, text));
    if (wrong) reaction = time;
  }
  function bar(hint, ...items) {
    const help = button('Hint', () => say(hint));
    const buttons = items.map(([text, fn]) => button(text, fn));
    buttons.at(-1)?.classList.add('primary');
    actions.replaceChildren(help, ...buttons);
  }
  function finish(text) {
    if (won) return;
    won = shower.mesh.visible = true;
    stage.replaceChildren();
    caption.replaceChildren(el('strong', null, text), el('span', null, lesson));
    header.querySelector('h1').textContent = title;
    const back = button(ctx.fromCity ? 'Back to city' : 'Next story →', ctx.onNext);
    back.classList.add('primary');
    actions.replaceChildren(button('Free play', explore), back);
    next.hidden = true;
    ctx.onStoryComplete();
    back.focus({ preventScroll: true });
  }
  function animate(frame, end = () => {}) {
    const start = time;
    stage.inert = actions.inert = true;
    animation = () => {
      const t = reduce ? 1 : Math.min(1, (time - start) / 0.62);
      frame(t);
      if (t >= 1) {
        animation = null;
        stage.inert = actions.inert = false;
        end();
      }
    };
  }
  // The orthographic stage always spans ten units. Native buttons give every
  // model a keyboard action and a generous touch target in either orientation.
  function hit(name, x, y, w, h, act, drag) {
    const b = el('button', 'prop-hit');
    b.setAttribute('aria-label', name);
    Object.assign(b.style, {
      left: 50 + x * 10 + '%',
      top: 50 - y * 10 + '%',
      width: w * 10 + '%',
      height: h * 10 + '%',
    });
    b.onclick = act;
    if (drag) {
      const start = drag.position.clone();
      b.onpointerdown = (e) => {
        b.setPointerCapture(e.pointerId);
        b.onpointermove = (event) => {
          const p = lab.point(event);
          drag.position.set(T.MathUtils.clamp(p.x, -4, 4), T.MathUtils.clamp(p.y, -3, 3), 7);
        };
      };
      b.onlostpointercapture = () => {
        b.onpointermove = null;
        drag.position.copy(start);
      };
    }
    stage.append(b);
    return b;
  }
  say(problem);
  build({ tool, hit, say, bar, finish, animate, buddy, charlie });
  return {
    ...mission,
    fromCity: ctx.fromCity,
    dispose() {
      shower.dispose();
      mission.dispose();
    },
    update(dt) {
      time += dt;
      animation?.();
      const t = reduce ? 0 : time;
      const puzzled = !won && time - reaction < 1.6;
      for (const [i, pal] of [buddy, charlie].entries()) {
        pal.smile.rotation.z = puzzled ? 0 : Math.PI;
        pal.head.rotation.z = puzzled ? 0.27 : Math.sin(t * 2 + i) * 0.055;
        pal.body.position.y = won ? Math.abs(Math.sin(t * 5)) * 0.35 : 0;
        pal.hands.forEach(
          (hand, j) => (hand.rotation.z = (j ? 1 : -1) * (won ? 2.45 + 0.32 * Math.sin(t * 6) : 0.24)),
        );
      }
      if (won) shower.update(t);
    },
  };
}

function tag(root, text, x, y, w, h = 0.82, z = 5, bg = '#142943', fg = '#fff0c8') {
  const write = label(root, text, w, h, x, y, z, bg, fg);
  write();
  return write;
}
function ball(root, i, x, y, r = 0.48) {
  const g = group(root, x, y, 4);
  oval(g, colors[i], 0, 0, 0, r);
  oval(g, cream, -r * 0.42, r * 0.52, r * 0.71, r * 0.16);
  tag(g, shapes[i], 0, 0, r * 1.35, r * 1.35, r + 0.01, 'transparent', '#17233b');
  return g;
}

function post({ tool, hit, bar, say, animate, finish }) {
  const card = group(tool, 0, 0.62, 3);
  block(card, cream, 3.95, 2.24, 0.2, 0, 0, 0, 0.1);
  block(card, coral, 0.52, 0.52, 0.1, 1.49, 0.64, 0.14);
  tag(card, '✉', 0, 0.54, 1, 0.8, 0.2, 'transparent', '#933744');
  const note = tag(card, 'Party at 6', 0, -0.39, 3.6, 0.94, 0.18, '#ffecbd', '#442039');
  const lock = group(tool, -2, -2.38, 4);
  const hoop = new T.Mesh(
    new T.TorusGeometry(0.45, 0.14, 10, 32),
    new T.MeshStandardMaterial({ color: cream }),
  );
  hoop.position.y = 0.32;
  lock.add(hoop);
  block(lock, honey, 1.46, 1.1, 0.37, 0, -0.34, 0, 0.16);
  oval(lock, navy, 0, -0.24, 0.23, 0.15);
  block(lock, navy, 0.14, 0.33, 0.06, 0, -0.45, 0.25);
  let locked = false;
  const key = hit(
    'Lock invitation',
    -2,
    -2.38,
    2.15,
    2.1,
    () => {
      locked = true;
      key.disabled = true;
      animate(
        (t) => {
          lock.position.set(-2 + 2 * t, -2.38 + 1.64 * t, 5);
          lock.scale.setScalar(1 - 0.48 * t);
        },
        () => {
          note(caesar('Party at 6', 7));
          say('Bob sees only scrambled text. Send it to Charlie, who has the key.');
        },
      );
    },
    lock,
  );
  const send = tag(tool, 'Send →', 1.8, -2.38, 2.85, 1.22);
  hit('Send to Charlie', 1.8, -2.38, 3.05, 1.65, () => {
    const dir = locked ? 1 : -1;
    animate(
      (t) => {
        const x = dir * 3.25 * Math.sin(t * Math.PI);
        card.position.x = x;
        card.position.y = 0.62 + 1.6 * Math.sin(t * Math.PI);
        if (locked) {
          lock.position.x = x;
          lock.position.y = card.position.y - 1.36;
        }
      },
      () => {
        if (!locked)
          return say('“A party at six?” Bob read the postcard! How could you hide the words?', true);
        lock.visible = false;
        send('Delivered');
        note('Party at 6');
        finish('Charlie unlocked the invitation!');
      },
    );
  });
  bar('Tap the padlock before you send the invitation.');
}

function tree({ tool, hit, bar, say, animate, finish }) {
  const door = group(tool, 0, 0.62, 2);
  block(door, plum, 4.27, 3.37, 0.46, 0, 0, 0, 0.2);
  for (let i = -2; i <= 2; i++) block(door, 0xa65832, 0.75, 3, 0.2, i * 0.78, 0, 0.26);
  oval(door, honey, 1.49, -0.96, 0.5, 0.21);
  const word = tag(door, 'FDNH', 0, 0, 3.6, 1.19, 0.47);
  const wheel = group(tool, 0, -2.32, 4);
  oval(wheel, navy, 0, 0, 0, 1.34, 1.34, 0.32);
  range(12, (i) =>
    oval(wheel, honey, 1.13 * Math.sin((i * Math.PI) / 6), 1.13 * Math.cos((i * Math.PI) / 6), 0.2, 0.112),
  );
  const dial = tag(tool, '0', 0, -2.32, 1.66, 1);
  let shift = 0;
  for (const s of [-1, 1]) {
    tag(tool, s < 0 ? '−' : '+', s * 2.7, -2.32, 1.45, 1.35);
    hit(s < 0 ? 'Turn back' : 'Turn forward', s * 2.7, -2.32, 1.8, 1.75, () => {
      shift = (shift + s + 26) % 26;
      wheel.rotation.z -= (s * Math.PI) / 12;
      const decoded = caesar('FDNH', shift);
      word(decoded);
      dial(shift > 13 ? shift - 26 : shift);
      say(
        decoded === 'CAKE'
          ? 'CAKE! Try the door.'
          : 'F → ' + decoded[0] + '   ·   The sign now reads ' + decoded + '.',
      );
    });
  }
  bar('Move F back to C. Watch the other letters move with it.', [
    'Open door',
    () => {
      if (shift !== 23) return say('It’s still shut. The first letter needs to be C.', true);
      animate(
        (t) => (door.rotation.y = t * 1.54),
        () => {
          door.visible = false;
          finish('The cake is ready!');
        },
      );
    },
  ]);
  block(tool, coral, 2.5, 1.14, 0.6, 0, 0.29, 0, 0.18);
  block(tool, cream, 2.64, 0.42, 0.67, 0, 0.78, 0, 0.18);
  for (let i = -1; i <= 1; i++) {
    block(tool, mint, 0.12, 0.52, 0.14, i * 0.62, 1.16, 0);
    oval(tool, honey, i * 0.62, 1.58, 0, 0.12, 0.22, 0.11);
  }
}

function gift({ tool, hit, bar, say, animate, finish }) {
  block(tool, coral, 4.18, 2.46, 1, 0, 0.39, 1, 0.21);
  block(tool, honey, 0.6, 2.48, 1.06, 0, 0.39, 1);
  block(tool, coral, 4.42, 0.51, 1.22, 0, 1.62, 1);
  for (const s of [-1, 1]) oval(tool, honey, s * 0.41, 2.09, 1, 0.58, 0.29, 0.26).rotation.z = s * 0.48;
  const letters = 'BOB';
  const slots = range(3, (i) => tag(tool, letters[i], (i - 1) * 1.23, 0.33, 1.15, 1.25, 2));
  let index = 0;
  range(3, (i) => {
    const x = (i - 1) * 2.8,
      letter = alphabet[i];
    const stamp = group(tool, x, -2.41, 4);
    block(stamp, colors[i], 1.85, 0.47, 0.74, 0, -0.61, 0);
    oval(stamp, colors[i], 0, 0.31, 0, 0.58, 0.7, 0.5);
    tag(stamp, letter + ' ' + shapes[i], 0, -0.1, 1.74, 1, 0.56);
    hit(
      'Stamp ' + letter,
      x,
      -2.41,
      2.27,
      2.21,
      () => {
        if (letter !== letters[index])
          return say('That stamp replaces ' + letter + '. The next letter is ' + letters[index] + '.', true);
        animate(
          (t) => {
            const jump = Math.sin(t * Math.PI);
            stamp.position.set(x + ((index - 1) * 1.23 - x) * jump, -2.41 + 2.74 * jump, 5);
          },
          () => {
            slots[index++](shapes[i]);
            if (index === 3) finish('A secret tag for Bob!');
            else say(index === 2 ? 'One more B. Which stamp did you use before?' : 'Now stamp the O.');
          },
        );
      },
      stamp,
    );
  });
  bar('Read the tag from left to right. Find the stamp with the next letter.');
}

function vote({ tool, hit, say, bar, animate, finish }) {
  const votes = [1, 0, 2, 0, 1, 0, 2, 1, 0];
  const counts = [0, 0, 0];
  const chips = votes.map((v, i) => ball(tool, v, (i % 3) - 1, 1.72 - Math.floor(i / 3) * 1.02));
  range(3, (i) => {
    const x = (i - 1) * 2.8;
    ball(tool, i, x, -2.36, 0.79);
    hit('Choose ' + shapes[i], x, -2.36, 2, 2, () => {
      if (i === 0) return finish('Four hearts! The winning badge is up outside.');
      say(
        shapes[i] + ' got ' + votes.filter((n) => n === i).length + ' votes. Can you spot a bigger pile?',
        true,
      );
    });
  });
  bar('Stack the votes, then tap the badge with the tallest stack.', [
    'Stack votes',
    (b) => {
      b.disabled = true;
      const dest = votes.map((n) => [1.26 * (n - 1), -0.56 + 0.86 * counts[n]++]);
      animate(
        (t) =>
          chips.forEach((g, i) => {
            const [x, y] = dest[i];
            g.position.x = T.MathUtils.lerp((i % 3) - 1, x, t);
            g.position.y = T.MathUtils.lerp(1.72 - Math.floor(i / 3) * 1.02, y, t);
            g.scale.setScalar(1 - 0.12 * t);
          }),
        () => {
          say('♥ × 4     ★ × 3     ◆ × 2   ·   Tap the most popular badge.');
        },
      );
    },
  ]);
}

function depot({ tool, hit, say, bar, animate, finish }) {
  const prize = Math.floor(Math.random() * 6);
  const bot = group(tool, 0, -2.39, 4);
  block(bot, cream, 1.86, 1.24, 0.6, 0, 0, 0, 0.22);
  block(bot, navy, 1.66, 0.94, 0.18, 0, 0, 0.31, 0.16);
  for (const s of [-1, 1]) {
    oval(bot, mint, s * 0.35, 0, 0.43, 0.14, 0.26, 0.1);
    oval(bot, navy, s * 0.56, -0.63, 0, 0.25);
  }
  oval(bot, coral, 0, 0.75, 0, 0.18);
  bot.visible = false;
  let tried = 0;
  const counter = group(tool, 0, -2.39, 4);
  const count = tag(counter, '0 / 6', 0, 0, 3, 1.24, 1);
  range(6, (i) => {
    const x = ((i % 3) - 1) * 1.57,
      y = i < 3 ? 1.57 : -0.16;
    block(tool, navy, 1.54, 1.66, 0.6, x, y, 0);
    const drawer = group(tool, x, y, 1);
    block(drawer, colors[i % 4], 1.38, 1.49, 0.73, 0, 0, 0, 0.13);
    oval(drawer, honey, 0, -0.31, 0.44, 0.28, 0.16, 0.17);
    tag(drawer, i + 1, 0, 0.24, 0.87, 0.79, 0.41);
    const b = hit('Drawer ' + (i + 1), x, y, 1.48, 1.58, () => {
      tried++;
      b.disabled = true;
      animate(
        (t) => {
          drawer.scale.y = 1 - t;
          drawer.position.y = y - t * 0.75;
        },
        () => {
          drawer.visible = false;
          if (i !== prize) {
            count(tried + ' / 6');
            return say('Empty! ' + (6 - tried) + ' drawers left to check.', true);
          }
          counter.visible = false;
          bot.visible = true;
          finish('Beep! Found in ' + tried + (tried === 1 ? ' try!' : ' tries!'));
        },
      );
    });
  });
  bar('Check each drawer once. Open drawers stay dark.');
}

function printer({ tool, hit, say, bar, animate, finish }) {
  let slots = 1;
  block(tool, navy, 4.52, 3.54, 0.8, 0, 0.7, 1, 0.28);
  block(tool, honey, 4.12, 0.15, 0.25, 0, 2.2, 1.5);
  const tickets = range(8, (i) => {
    const g = group(tool, ((i % 2) - 0.5) * 2, 0.1 + 1.85 - Math.floor(i / 2) * 0.79, 2);
    const write = tag(g, '', 0, 0, 1.87, 0.71, 0.3, '#ffecb8', '#25324a');
    return { g, write };
  });
  const slotsLabel = tag(tool, '', 0, -2.38, 3.48, 1);
  function refresh() {
    slotsLabel(slots + (slots === 1 ? ' slot' : ' slots'));
    const roll = ticketRoll(slots);
    tickets.forEach(({ g, write }, i) => {
      g.visible = i < roll.length;
      if (g.visible) write(roll[i]);
    });
  }
  refresh();
  for (const s of [-1, 1]) {
    tag(tool, s < 0 ? '−' : '+', s * 3, -2.38, 1.54, 1.38);
    hit(s < 0 ? 'Remove slot' : 'Add slot', s * 3, -2.38, 1.95, 1.84, () => {
      slots = T.MathUtils.clamp(slots + s, 1, 3);
      refresh();
      say(
        slots +
          (slots === 1 ? ' slot' : ' slots') +
          ' for a star or dot. That makes ' +
          2 ** slots +
          ' unique tickets.',
      );
    });
  }
  bar('Tap + to add another space for a star or dot. Watch the number of tickets double.', [
    'Print tickets',
    () => {
      if (slots !== 3)
        return say('Only ' + 2 ** slots + ' different tickets! Some guests would have to share.', true);
      animate(
        (t) => tickets.forEach(({ g }, i) => (g.rotation.z = Math.sin(Math.PI * t) * 0.2 * (i % 2 ? 1 : -1))),
        () => finish('A different ticket for every guest!'),
      );
    },
  ]);
}

function candy({ tool, hit, say, bar, animate, finish }) {
  block(tool, navy, 4.24, 2.99, 0.74, 0, 0.51, 1, 0.42);
  block(tool, honey, 3.68, 0.46, 0.91, 0, 2, 1, 0.18);
  block(tool, cream, 3.37, 0.1, 0.13, 0, 1.79, 1.48);
  const jar = [],
    pool = [[], [], []];
  function add(i) {
    const j = jar.length;
    const g = pool[i].pop() ?? ball(tool, i, 0, 0, 0.55);
    g.position.set(((j % 3) - 1) * 1.21, j < 3 ? -0.17 : 1.04, 4);
    g.visible = true;
    jar.push({ i, g });
  }
  range(3, () => add(0));
  const names = ['Berry', 'Lemon', 'Lime'];
  function check() {
    const counts = names.map((_, i) => jar.filter((c) => c.i === i).length);
    if (counts.every((n) => n === 2)) {
      const pick = jar[Math.floor(Math.random() * 6)];
      const origin = pick.g.position.clone();
      animate(
        (t) => {
          pick.g.position.set(origin.x * (1 - t), origin.y * (1 - t) - 2.36 * t, 6);
          pick.g.scale.setScalar(1 + t * 0.9);
        },
        () => {
          wrappers.forEach((g) => (g.visible = false));
          finish(names[pick.i] + '! Each flavor had a one-in-three chance.');
        },
      );
    } else
      say('Bob would bet on ' + names[counts.indexOf(Math.max(...counts))] + '. Try swapping a sweet.', true);
  }
  const wrappers = names.map((name, i) => {
    const x = (i - 1) * 2.8;
    const sweet = ball(tool, i, x, -2.32, 0.68);
    for (const s of [-1, 1]) block(sweet, colors[i], 0.5, 0.58, 0.18, 0.73 * s, 0, -0.22).rotation.z = 0.76;
    hit(
      'Add ' + name,
      x,
      -2.32,
      2.35,
      1.96,
      () => {
        if (jar.length === 6) return say('The jar is full. Tap a sweet inside to take it out.');
        add(i);
        say('The jar holds ' + jar.length + ' of 6 sweets. Tap any sweet inside to remove it.');
      },
      sweet,
    );
    return sweet;
  });
  range(6, (j) =>
    hit('Remove sweet ' + (j + 1), ((j % 3) - 1) * 1.21, j < 3 ? -0.17 : 1.04, 1.16, 1.16, () => {
      if (!jar[j]) return say('Tap a wrapped sweet to fill the jar.');
      const [item] = jar.splice(j, 1);
      item.g.visible = false;
      pool[item.i].push(item.g);
      jar.forEach(({ g }, k) => g.position.set(((k % 3) - 1) * 1.21, k < 3 ? -0.17 : 1.04, 4));
      say('Room for ' + (6 - jar.length) + ' more. Fill the jar with an even mix.');
    }),
  );
  bar('Tap sweets in the jar to remove them. Aim for two of each shape.', [
    'Draw a sweet',
    () => {
      if (jar.length !== 6) return say('Fill all six places before the draw.', true);
      check();
    },
  ]);
}

function lights({ tool, hit, say, bar, animate, finish }) {
  block(tool, navy, 4.75, 3.55, 0.8, 0, 0.71, 2, 0.29);
  tag(tool, 'Rehearsal · 42', 0, 2, 4.28, 0.75);
  const row = pattern(42);
  row.forEach((n, i) => ball(tool, n, (i - 2.5) * 0.75, 1.1, 0.37));
  const runs = [40, 41, 42, 43].map((seed) =>
    pattern(seed).map((n, i) => {
      const g = ball(tool, n, (i - 2.5) * 0.75, -0.24, 0.37);
      g.visible = false;
      return g;
    }),
  );
  let index = 0;
  const dial = tag(tool, 'Seed 40', 0, -2.38, 3.57, 1.07);
  const gears = [-1, 1].map((s) => {
    const g = group(tool, s * 3, -2.38, 4);
    range(
      8,
      (i) =>
        (block(
          g,
          honey,
          0.47,
          0.44,
          0.35,
          0.77 * Math.cos((i * Math.PI) / 4),
          0.77 * Math.sin((i * Math.PI) / 4),
          0,
        ).rotation.z = (i * Math.PI) / 4),
    );
    oval(g, honey, 0, 0, 0, 0.86, 0.86, 0.31);
    tag(g, s < 0 ? '−' : '+', 0, 0, 1.19, 1.17, 0.35);
    hit(s < 0 ? 'Previous seed' : 'Next seed', s * 3, -2.38, 2.24, 2.24, () => {
      index = (index + s + 4) % 4;
      dial('Seed ' + (40 + index));
      runs.flat().forEach((g) => (g.visible = false));
      say('Seed ' + (40 + index) + ' is loaded. Drop the balls to see its pattern.');
    });
    return g;
  });
  bar('The rehearsal started at 42. Turn the gears to the same starting number.', [
    'Drop balls',
    () => {
      const run = runs[index];
      animate(
        (t) => {
          gears.forEach((g, i) => (g.rotation.z = (i ? 1 : -1) * t * 2 * Math.PI));
          run.forEach((g, i) => {
            const u = T.MathUtils.clamp(t * 2 - i * 0.19, 0, 1);
            g.visible = u > 0;
            g.position.y = -0.24 + 1.26 * (1 - u) ** 2 + 0.21 * Math.abs(Math.sin(u * 2 * Math.PI)) * (1 - u);
          });
        },
        () => {
          if (index === 2) finish('The lanterns match!');
          else
            say('These lights came from seed ' + (40 + index) + '. Try a different starting number.', true);
        },
      );
    },
  ]);
}
