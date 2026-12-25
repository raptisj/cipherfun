import { button, el } from './framework.js';
import { createStage, createStory } from './story.js';
import { birthdaySet } from './birthday.js';
import { block, display } from './instruments.js';
import { group, oval, label, cream, honey, coral, mint, ink } from './story-cast.js';
import { substitutionLab } from './labs.js';

const motifs = [
  { name: 'Star', glyph: '★', color: honey },
  { name: 'Heart', glyph: '♥', color: coral },
  { name: 'Diamond', glyph: '◆', color: mint },
];
const columns = [-2.85, 0, 2.85];
const navy = 0x193653;

function board(root) {
  block(root, 0x85402b, 9.24, 8.75, 0.72, 0, -0.17, -0.76, 0.35);
  block(root, honey, 9.16, 8.55, 0.59, 0, 0, -0.49, 0.29);
  block(root, navy, 8.89, 8.27, 0.54, 0, 0, -0.36, 0.26);
  for (const x of [-4.06, 4.06])
    for (const y of [-3.75, 3.75]) {
      oval(root, honey, x, y, 0, 0.135, 0.135, 0.07);
      block(root, 0x954d2b, 0.168, 0.034, 0.02, x, y, 0.07).rotation.z = 0.7;
    }
}

// A raised token with a separate dark rim and a high-contrast face.
function token(root, index, x, y, size) {
  const item = group(root, x, y, 0.5);
  const { color, glyph } = motifs[index];
  block(item, ink, size, size, 0.32, 0, -0.065, 0, 0.16);
  block(item, color, size, size, 0.34, 0, 0, 0.1, 0.16);
  display(
    item,
    size,
    size,
    0,
    0,
    0.29,
    128,
  )((c) => {
    c.fillStyle = '#18273b';
    c.font = 'bold ' + size * 0.8 + 'px sans-serif';
    c.fillText(glyph, 0, 0.03 * size);
  });
  return item;
}

function choices(lab, pick) {
  const row = el('div', 'instrument-row party-choices');
  motifs.forEach(({ name, glyph, color }, index) => {
    const choice = button(glyph, () => pick(index));
    choice.setAttribute('aria-label', name);
    choice.style.color = '#' + color.toString(16).padStart(6, '0');
    row.append(choice);
  });
  lab.controls.append(row);
  return row;
}

function gift(root) {
  const box = group(root, 0, 0, 3);
  block(box, mint, 3.26, 1.9, 0.95, 0, 0.88, 0, 0.15);
  block(box, 0x1c7978, 3.29, 0.21, 1, 0, 1.4, 0.02);
  block(box, coral, 3.51, 0.49, 1.12, 0, 1.69, 0.04);
  block(box, honey, 0.44, 2.04, 0.1, 0, 0.94, 0.58);
  for (const side of [-1, 1]) {
    oval(box, honey, side * 0.44, 2.16, 0.13, 0.54, 0.27, 0.25).rotation.z = side * 0.45;
  }
  oval(box, coral, 0, 2.07, 0.33, 0.28);

  return box;
}

export function substitutionStory(ctx) {
  const lab = createStage(
    ctx,
    3,
    'Substitution cipher',
    'A substitution gives each letter its own replacement. Every B on this tag gets the same stamp. In free play, shuffle the alphabet and watch both copies of a word change together.',
  );
  const press = group(lab.tool, 0, 0, 0);
  board(press);
  const word = 'BOB';
  const key = { B: 0, O: 1 };
  const stamps = [],
    slots = [];
  const recipe = label(press, '', 7.23, 1.17, 0, 3.09, 0.4, '#fff0cc', '#172539');
  recipe('B → ★      O → ♥');
  for (const [i, letter] of [...word].entries()) {
    const x = columns[i];
    label(press, letter, 1.88, 1.66, x, 1.16, 0.4, '#295479', '#ffffff')();
    label(press, '↓', 1, 0.84, x, -0.22, 0.4, '#193653', '#9ad9ef')();
    slots.push(block(press, ink, 2.19, 2.19, 0.25, x, -1.98, 0.2, 0.125));
    const badge = token(press, key[letter], x, -1.98, 1.88);
    badge.visible = false;
    stamps.push(badge);
  }
  let cursor = 0;
  const row = choices(lab, stamp);
  lab.stage.classList.add('party-board');
  lab.stage.onclick = (e) => {
    const { x, y } = lab.point(e);
    if (lab.tool.visible && y > 2.42 && y < 3.8 && Math.abs(x) < 3.6) stamp(x < 0 ? 0 : 1);
  };
  const story = createStory(lab, {
    title: 'Bob’s gift tag',
    steps: ['Unwrap', 'B', 'O', 'B', 'Wrap', 'Celebrate'],
    build: birthdaySet,
    onNext: ctx.onNext,
    onExplore() {
      press.visible = false;
      row.hidden = true;
      board(lab.tool);
      const screen = display(lab.tool, 8.15, 7.85, 0, 0, 0.2);
      const panel = substitutionLab({
        onChange({ ciphertext, pairs, showDesign }) {
          screen((c) => {
            c.fillStyle = '#ffd585';
            c.font = 'bold .52px sans-serif';
            c.fillText(showDesign ? 'ALPHABET' : 'CIPHERTEXT', 0, -3.18);
            c.fillStyle = '#d3f8ff';
            c.font = 'bold .62px monospace';
            const lines = showDesign
              ? Array.from({ length: 7 }, (_, i) => pairs.slice(i * 4, i * 4 + 4).join('  '))
              : (ciphertext.match(/.{1,12}/gs) ?? ['—']);
            lines.forEach((s, i) => c.fillText(s, 0, (i - (lines.length - 1) / 2) * 0.84 + 0.4, 7.68));
          });
        },
      });
      lab.controls.append(panel.element);
      lab.stage.onclick = () => panel.toggleDesign();
    },
  });
  const present = gift(story.set.root);
  const { beat, set } = story;
  set.show('gift');
  beat(
    0,
    'Alice',
    {
      problem: 'Bob’s gift needs a name tag, but the shop only has shape stamps.',
      goal: 'Stamp BOB using the same shape each time a letter repeats.',
    },
    'Make a tag',
    () => ask(),
  );
  function ask(message) {
    slots.forEach((slot, i) => slot.material.color.setHex(i === cursor ? cream : ink));
    const letter = word[cursor];
    const prompt = ['Which stamp goes with B?', 'Now stamp the O.', 'Another B! Which stamp goes here?'][
      cursor
    ];
    beat(cursor + 1, 'Alice', message ?? prompt, null, null, {
      tool: true,
      hint: 'Tap the ' + motifs[key[letter]].name.toLowerCase() + ' for ' + letter + '.',
    });
  }
  function stamp(index) {
    if (cursor >= word.length || !story.playing) return;
    const letter = word[cursor];
    if (index !== key[letter]) return ask('Check the key for ' + letter + '. Try again!');
    if (cursor) stamps[cursor - 1].position.y = -1.98;
    const badge = stamps[cursor];
    badge.visible = true;
    slots[cursor].material.color.setHex(ink);
    let elapsed = 0;
    lab.mission.update = (dt) => {
      elapsed = lab.reduce ? 1 : Math.min(1, elapsed + dt * 4);
      badge.position.y = -1.98 + 2.7 * (1 - elapsed) ** 2;
      if (elapsed === 1) lab.mission.update = null;
    };
    cursor++;
    if (cursor < word.length) return ask();
    row.hidden = true;
    beat(
      4,
      'Alice',
      'Two Bs, two stars. Same letter, same stamp!',
      'Wrap it',
      () => {
        set.show('wrapped');
        label(present, '★ ♥ ★', 2.52, 0.88, 0, 0.76, 0.8, '#fff0cc', '#1b3045')();
        beat(5, 'Gift ready!', 'Substitution turned BOB into ★ ♥ ★.', 'Party vote →', ctx.onNext, {
          complete: true,
        });
      },
      { tool: true },
    );
  }
  return story.mission;
}

export function voteStory(ctx) {
  const lab = createStage(
    ctx,
    4,
    'Frequency analysis',
    'Frequency means how often something appears. Each token is one vote. A taller stack means more votes. Equal stacks mean a tie.',
  );
  board(lab.tool);
  const votes = [1, 0, 2, 0, 1, 2, 0, 1, 0];
  const stacks = columns.map((x, index) => {
    const items = Array.from({ length: 6 }, (_, i) => token(lab.tool, index, x, -2.14 + i * 0.96, 0.88));
    const count = label(lab.tool, '', 1.8, 0.85, x, 3.49, 0.64, '#294c67', '#ffffff');
    label(lab.tool, motifs[index].glyph, 1.8, 0.85, x, -3.34, 0.4, '#fff0cc', '#172539')();
    return { items, count };
  });
  const status = el('div', 'instrument-hint');
  status.setAttribute('role', 'status');
  lab.controls.append(status);
  const row = choices(lab, choose);
  lab.stage.classList.add('party-board');
  lab.stage.onclick = (e) => {
    if (row.hidden || !lab.tool.visible) return;
    const { x } = lab.point(e);
    row.children[Math.max(0, Math.min(2, Math.round(x / 2.85) + 1))].click();
  };
  const clear = button('Clear votes', () => {
    votes.length = 0;
    render();
  });
  lab.controls.append(clear);
  clear.hidden = status.hidden = true;
  const story = createStory(lab, {
    title: 'The party vote',
    steps: ['Vote', 'Sort', 'Count', 'Recount', 'Celebrate'],
    build: birthdaySet,
    onNext: ctx.onNext,
    onExplore() {
      lab.mission.update = null;
      row.hidden = clear.hidden = status.hidden = false;
      render();
    },
  });
  const { beat, set } = story;
  let round = 0;
  function render(scatter = false) {
    const counts = [0, 0, 0];
    stacks.forEach(({ items }) => items.forEach((item) => (item.visible = false)));
    votes.forEach((choice, i) => {
      const level = counts[choice]++;
      const item = stacks[choice].items[level];
      item.visible = true;
      item.position.x = scatter ? columns[i % 3] : columns[choice];
      item.position.y = scatter ? 1.88 - Math.floor(i / 3) * 1.78 : -2.14 + level * 0.96;
      item.rotation.z = scatter ? 0.26 * Math.sin(i * 9) : 0;
    });
    stacks.forEach(({ count }, i) => {
      count(scatter ? '?' : String(counts[i]));
      const b = row.children[i];
      b.disabled = !story.playing && counts[i] >= 6;
      b.setAttribute(
        'aria-label',
        motifs[i].name + (scatter ? '' : ', ' + counts[i] + (counts[i] === 1 ? ' vote' : ' votes')),
      );
    });
    if (!story.playing) {
      const leaders = motifs.filter((_, i) => counts[i] === Math.max(...counts));
      status.textContent = !votes.length
        ? 'Tap a symbol to vote.'
        : (leaders.length > 1 ? 'Tie' : leaders[0].name + ' leads') +
          ' · ' +
          votes.length +
          (votes.length === 1 ? ' vote' : ' votes') +
          ' · up to 6 each';
    }
    return counts;
  }
  function sort() {
    const origins = stacks.map(({ items }) => items.map((item) => item.position.clone()));
    render();
    const flight = stacks.flatMap(({ items }, i) =>
      items.map((item, j) => ({ item, from: origins[i][j], to: item.position.clone() })),
    );
    story.animate(
      0.72,
      (t) => {
        for (const { item, from, to } of flight) item.position.lerpVectors(from, to, t * t * (3 - 2 * t));
      },
      () => {
        row.hidden = false;
        ask();
      },
    );
  }
  function ask(message) {
    beat(
      round ? 3 : 2,
      'Bob',
      message ?? (round ? 'Two more hearts! Who leads now?' : 'Which symbol got the most votes?'),
      null,
      null,
      { tool: true, hint: 'Tap the symbol with the tallest stack.' },
    );
  }
  function choose(index) {
    if (!story.playing) {
      votes.push(index);
      render();
      return;
    }
    const counts = render();
    if (counts[index] !== Math.max(...counts))
      return ask(counts[index] + ' votes. Can you spot a taller stack?');
    row.hidden = true;
    if (!round) {
      beat(
        2,
        'Bob',
        'Four stars! Wait, two votes just arrived.',
        'Add two hearts',
        () => {
          round++;
          votes.push(1, 1);
          render();
          row.hidden = false;
          ask();
        },
        { tool: true },
      );
    } else {
      set.show('badges');
      for (const { body } of set.friends) token(body, 1, 0, 0.62, 0.48);
      token(set.root, 1, 0, 1.4, 1.56).position.z = 3;
      beat(4, 'Hearts win!', 'Hearts had the highest frequency (5 of 11).', 'Next →', ctx.onNext, {
        complete: true,
      });
    }
  }
  row.hidden = true;
  render(true);
  set.show('vote');
  beat(
    0,
    'Bob',
    {
      problem: 'The guests voted on a party badge, but the votes are all mixed up.',
      goal: 'Group the votes by shape and find the most popular badge.',
    },
    'See the votes',
    () => {
      row.hidden = true;
      render(true);
      beat(1, 'Bob', 'One badge, one vote. Let’s sort them.', 'Stack votes', sort, { tool: true });
    },
  );
  return story.mission;
}
