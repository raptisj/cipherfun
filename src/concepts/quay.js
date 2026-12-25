import { button, el } from './framework.js';
import { createStage, createStory } from './story.js';
import { birthdaySet } from './birthday.js';
import { block } from './instruments.js';
import { group, oval, label, cream, honey, coral, mint } from './story-cast.js';
import { seededRng } from '../core/rng.js';

const navy = 0x193653;
const colors = [coral, honey, mint, 0x9980ff];
const symbols = ['♥', '★', '◆', '●'];
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
function sign(root, text, w, h, x, y, z = 0.6) {
  const write = label(root, text, w, h, x, y, z, '#102038', '#ffefbc');
  write();
  return write;
}

// A single control row serves both the guided challenge and the replayable toy.
function challenge(ctx, num, concept, title, about, request, start, reward, lesson, build) {
  const lab = createStage(ctx, num, concept, about);
  const { tool, controls, hint, stage } = lab;
  const row = el('div', 'quay-actions');
  controls.append(hint, row);
  stage.classList.add('party-board');
  const story = createStory(lab, {
    title,
    steps: ['The task', 'Experiment', 'Discovery', 'Party'],
    build: birthdaySet,
    onExplore: () => game.reset(),
  });
  const { beat, set } = story;
  block(tool, honey, 9.38, 8.64, 0.52, 0, 0, -0.52, 0.25);
  block(tool, navy, 9.15, 8.4, 0.51, 0, 0, -0.34, 0.23);
  const display = sign(tool, '', 8.52, 1, 0, 3.35);
  function status(text, description = text) {
    display(text);
    stage.setAttribute('aria-label', description);
  }
  let opening = true,
    begin;
  function prompt(message, choices, ready = false) {
    if (opening) {
      begin = () => prompt(message, choices, ready);
      return;
    }
    if (story.playing) {
      beat(ready ? 2 : 1, 'Charlie', message, null, null, { tool: true });
      hint.hidden = true;
    } else {
      hint.hidden = false;
      hint.textContent = message;
    }
    const actions = choices.map(([name, fn]) => button(name, fn));
    if (ready && story.playing) actions.push(button(reward, finish));
    actions.at(-1)?.classList.add('primary');
    row.replaceChildren(...actions);
  }
  function finish() {
    set.show('badges', ['★ Found!', '8 tickets', 'Mix ready!', 'Showtime!'][num - 5]);
    game.finish?.();
    beat(3, concept, lesson, 'Next →', ctx.onNext, { complete: true });
  }
  const game = build({ tool, prompt, status, set, controls });
  let age = 0;
  lab.mission.update = (dt) => {
    if (!tool.visible) return;
    age += dt;
    game.update?.(lab.reduce ? 0 : age, dt);
  };
  stage.addEventListener('click', (e) => {
    if (!controls.hidden) game.tap?.(lab.point(e));
  });
  game.reset();
  opening = false;
  set.show('ready');
  beat(0, 'Alice', request, start, begin);
  return story.mission;
}

export const depotStory = (ctx) =>
  challenge(
    ctx,
    5,
    'Brute force',
    'The missing prize',
    'Brute force means checking possibilities one by one. With no clues, the prize could be in the first drawer or the very last.',
    {
      problem: 'We hid Bob’s prize star in one of eight drawers and forgot which one.',
      goal: 'Check the drawers one by one until you find the star.',
    },
    'Start the hunt',
    'Take star',
    'We checked one drawer at a time until we found the star. That’s brute force.',
    ({ tool, prompt, status }) => {
      const drawers = range(8, (i) => {
        const x = ((i % 4) - 1.5) * 2.12,
          y = 1.48 - Math.floor(i / 4) * 2.19;
        const drawer = group(tool, x, y, 0);
        block(drawer, 0x305475, 1.94, 1.93, 0.44, 0, 0, 0.12, 0.19);
        const write = sign(drawer, String(i + 1), 1.55, 1.06, 0, 0.2);
        const handle = block(drawer, honey, 0.89, 0.19, 0.25, 0, -0.55, 0.65);
        return { drawer, handle, write, x, y };
      });
      const bot = group(tool, 0, -2.94, 1);
      block(bot, cream, 1.66, 1.09, 0.61, 0, 0, 0, 0.23);
      block(bot, navy, 1.4, 0.77, 0.26, 0, 0, 0.34, 0.12);
      for (const s of [-1, 1]) oval(bot, mint, s * 0.32, 0, 0.51, 0.12, 0.19, 0.09);
      oval(bot, coral, 0, 0.66, 0, 0.13);
      let star, seen, auto, delay, last;
      function reset() {
        star = Math.floor(Math.random() * 8);
        seen = new Set();
        auto = false;
        last = null;
        bot.position.x = 0;
        drawers.forEach(({ write, handle }, i) => {
          write(String(i + 1));
          handle.material.color.setHex(honey);
        });
        show();
      }
      function show() {
        const won = seen.has(star);
        status(won ? '★  Found!  ' + seen.size + ' / 8 checked' : seen.size + ' / 8 checked');
        if (won)
          prompt(
            'The star was in drawer ' + (star + 1) + '. Another hunt might take more tries.',
            [['Hide again', reset]],
            true,
          );
        else
          prompt('Tap a drawer or let the robot check each unopened one in order.', [
            ['Check next', next],
            [
              auto ? 'Pause' : 'Run robot',
              () => {
                auto = !auto;
                delay = 0;
                show();
              },
            ],
          ]);
      }
      function check(i) {
        if (seen.has(star) || seen.has(i)) return;
        seen.add(i);
        last = drawers[i];
        last.write(i === star ? '★' : '×');
        last.handle.material.color.setHex(i === star ? mint : coral);
        if (i === star) auto = false;
        delay = 0.55;
        show();
      }
      function next() {
        check(drawers.findIndex((_, i) => !seen.has(i)));
      }
      return {
        reset,
        tap({ x, y }) {
          const i = drawers.findIndex((d) => Math.abs(x - d.x) < 1.04 && Math.abs(y - d.y) < 1.08);
          if (i >= 0) check(i);
        },
        update(time, dt) {
          if (auto && (delay -= dt) <= 0) next();
          if (last) bot.position.x += (last.x - bot.position.x) * (time ? Math.min(1, dt * 13) : 1);
          bot.position.y = -2.94 + 0.08 * Math.sin(time * 5);
        },
      };
    },
  );

export const printStory = (ctx) =>
  challenge(
    ctx,
    6,
    'Keyspace',
    'Eight party tickets',
    'A keyspace is the set of all possible keys. Each ticket slot has two choices, like one bit. With n independent slots there are 2ⁿ patterns.',
    {
      problem: 'Eight guests need unique party tickets, but each slot prints only ● or ★.',
      goal: 'Find the fewest slots that give us eight different patterns.',
    },
    'Try the printer',
    'Print tickets',
    'Three slots give 2 × 2 × 2 = 8 tickets. Each extra bit doubles the keyspace.',
    ({ tool, prompt, status }) => {
      const tickets = range(16, (i) => {
        const card = group(tool, 0, 0, 0);
        block(card, colors[i % 4], 1.98, 1.31, 0.45, 0, 0, 0.17, 0.13);
        const write = sign(card, '', 1.8, 0.84, 0, 0);
        return { card, write };
      });
      let slots, age;
      function draw(n) {
        slots = n;
        age = 0;
        const count = 2 ** n;
        tickets.forEach(({ card, write }, i) => {
          card.visible = i < count;
          card.position.x = ((i % 4) - (Math.min(count, 4) - 1) / 2) * 2.14;
          card.position.y = -0.5 + ((Math.ceil(count / 4) - 1) / 2 - Math.floor(i / 4)) * 1.58;
          if (card.visible) write(i.toString(2).padStart(n, '0').replaceAll('0', '●').replaceAll('1', '★'));
        });
        status(n + (n === 1 ? ' slot' : ' slots') + '  →  ' + count + ' tickets');
        const choices = [];
        if (n > 1) choices.push(['− Slot', () => draw(n - 1)]);
        if (n < 4) choices.push(['+ Slot', () => draw(n + 1)]);
        prompt(
          n === 3
            ? 'Exactly eight! Every ticket has its own pattern.'
            : n === 4
              ? 'Sixteen is twice what we need. Remove a slot.'
              : 'We need eight. Add a slot to double the patterns.',
          choices,
          n === 3,
        );
      }
      return {
        reset: () => draw(1),
        tap: () => draw((slots % 4) + 1),
        update(time, dt) {
          age += dt;
          tickets.forEach(({ card }, i) =>
            card.scale.setScalar(time ? Math.min(1, Math.max(0.01, (age - i * 0.015) * 6)) : 1),
          );
        },
      };
    },
  );

export const candyStory = (ctx) =>
  challenge(
    ctx,
    7,
    'Entropy',
    'A sweet surprise',
    'Entropy measures uncertainty. One certain flavor has zero bits of entropy. Four equally likely flavors have two bits. The odds matter even if a few draws repeat.',
    {
      problem: 'Bob keeps guessing his next candy flavor, and we want to surprise him.',
      goal: 'Try both jars and pick the one that’s harder to predict.',
    },
    'Taste test',
    'Pack sweets',
    'The mixed jar has four equally likely flavors. More uncertainty means more entropy.',
    ({ tool, prompt, status }) => {
      const jars = ['Cherry', 'Mix'].map((name, j) => {
        const jar = group(tool, j ? 2.16 : -2.16, 0.52, 0);
        block(jar, 0x448398, 3.71, 3.66, 0.47, 0, 0, 0.1, 0.23);
        block(jar, honey, 3.24, 0.39, 0.62, 0, 1.87, 0.2, 0.17);
        const candy = range(4, (i) => {
          const x = ((i % 2) - 0.5) * 1.54,
            y = 0.78 - Math.floor(i / 2) * 1.53,
            k = j ? i : 0;
          const ball = oval(jar, colors[k], x, y, 0.52, 0.7, 0.7, 0.32);
          sign(jar, symbols[k], 0.81, 0.81, x, y, 0.87);
          return ball;
        });
        sign(jar, name, 3.12, 0.84, 0, -2.43);
        return candy;
      });
      const history = range(6, (i) => sign(tool, '·', 1.17, 1.02, (i - 2.5) * 1.4, -3.22));
      let samples, choice, age, quiz;
      function draw(j) {
        choice = j;
        age = 0;
        samples[j].push(j ? Math.floor(Math.random() * 4) : 0);
        if (samples[j].length > 6) samples[j].shift();
        const both = samples.every((s) => s.length);
        status(j ? 'Mix  ·  4 equal chances' : 'Cherry  ·  always ♥');
        history.forEach((write, i) => write(symbols[samples[j][i]] ?? '·'));
        if (both) ask('Which jar has more entropy? Pick the one with more uncertainty.');
        else prompt('You put the candy back after each draw. Try the other jar too.', choices());
      }
      function ask(question) {
        quiz = true;
        prompt(question, [
          ['Cherry', wrong],
          ['Mix', win],
        ]);
      }
      function wrong() {
        ask('Cherry always gives a heart. Which jar has four possible flavors?');
      }
      function choices() {
        return [
          ['Draw cherry', () => draw(0)],
          ['Draw mix', () => draw(1)],
        ];
      }
      function win() {
        quiz = false;
        status('Mix  ·  2 bits of entropy');
        prompt(
          'Even if you draw the same flavor twice, all four are possible next time.',
          [['Try again', reset]],
          true,
        );
      }
      function reset() {
        samples = [[], []];
        choice = null;
        quiz = false;
        status('Cherry or mix?');
        history.forEach((write) => write('·'));
        prompt('Draw from each jar. Every candy in a jar has the same chance.', choices());
      }
      return {
        reset,
        tap({ x, y }) {
          if (Math.abs(y - 0.52) > 2.1) return;
          if (quiz) {
            if (x > 0) win();
            else wrong();
          } else draw(Number(x > 0));
        },
        update(time, dt) {
          age += dt;
          jars.forEach((balls, j) =>
            balls.forEach(
              (ball) =>
                (ball.scale.z =
                  0.32 + (time && choice === j ? 0.13 * Math.sin(Math.min(1, age * 3) * Math.PI) : 0)),
            ),
          );
        },
      };
    },
  );

export const lightStory = (ctx) =>
  challenge(
    ctx,
    8,
    'Random generation',
    'The light show',
    'A seed starts the whole sequence. Each number in that sequence picks one color. The party row makes six separate picks. Every light can get 0, 1, 2 or 3, even if another light already has that number.',
    {
      problem: 'Bob saw us practice the light show. Now he knows which colors come next!',
      goal: 'Repeat the practice lights, then pick random colors to surprise Bob.',
    },
    'Test lights',
    'Start show',
    'One seed repeats a whole pattern. For the party, we picked a random number for each light!',
    ({ tool, prompt, status, set, controls }) => {
      const showLights = range(6, (i) => oval(set.root, cream, (i - 2.5) * 0.81, 1.15, 2, 0.34));
      showLights.forEach((bulb) => (bulb.visible = false));
      // Describe colors to screen readers while the board shows only the digits.
      const names = ['Red', 'Gold', 'Mint', 'Purple'];
      // Keep practice in view while the player changes the second row.
      const rows = [1.05, -1.75].map((y) => {
        const title = sign(tool, '', 6.4, 0.81, 0, y + 1.06);
        const lights = range(6, (i) => {
          const x = (i - 2.5) * 1.36;
          const bulb = oval(tool, cream, x, y, 0.3, 0.63, 0.63, 0.3);
          const write = sign(tool, '·', 0.81, 0.85, x, y, 0.65);
          return { bulb, write };
        });
        return { title, lights };
      });
      const result = sign(tool, '', 7.6, 0.9, 0, -3.27);
      const seedBar = el('div', 'light-seed');
      const input = el('input');
      input.inputMode = 'numeric';
      input.maxLength = 4;
      input.setAttribute('aria-label', 'Practice seed');
      const down = button('−', () => changeSeed(seed - 1));
      const up = button('+', () => changeSeed(seed + 1));
      down.setAttribute('aria-label', 'Decrease seed');
      up.setAttribute('aria-label', 'Increase seed');
      const restore = button('Back to 42', () => changeSeed(42));
      seedBar.append(el('span', null, 'Seed'), down, input, up, restore);
      controls.insertBefore(seedBar, controls.lastElementChild);
      input.onfocus = () => input.select();
      input.oninput = () => {
        input.value = input.value.replace(/[^0-9]/g, '');
        if (input.value) changeSeed(Number(input.value));
      };
      input.onblur = () => {
        input.value = String(seed);
      };
      input.onkeydown = (e) => {
        if (e.key === 'Enter') input.blur();
      };

      let seed, age, replayed, party;
      function pattern(value) {
        const rng = seededRng(value);
        return range(6, () => Math.floor(rng() * colors.length));
      }
      function light(row, name, values) {
        age = 0;
        row.title(name);
        row.values = values;
        row.description = name + ' ' + values.map((k) => k + ' ' + names[k]).join(', ');
        row.lights.forEach(({ bulb, write }, i) => {
          const k = values[i];
          bulb.material.color.setHex(colors[k] ?? 0x465b75);
          write(k === undefined ? '·' : String(k));
        });
      }
      function compare() {
        const [practice, other] = rows;
        const different = other.values.filter((k, i) => k !== practice.values[i]).length;
        const summary = !replayed
          ? 'One number per light'
          : different
            ? different + ' of 6 positions differ'
            : '✓  All 6 match';
        result(summary);
        status(
          party ? 'Each light picks 0–3' : 'Same seed, same pattern',
          [practice.description, other.description, summary].join('. '),
        );
      }
      function changeSeed(value) {
        seed = value;
        input.value = String(seed);
        down.disabled = seed === 0;
        up.disabled = seed === 9999;
        restore.disabled = seed === 42;
        light(rows[0], 'Practice · seed ' + seed, pattern(seed));
        compare();
        if (replayed && !party) {
          prompt(
            seed === 42
              ? 'A seed is a starting number. Try another seed, then go back to 42 to see the same lights.'
              : 'Only the practice row changed. Go back to 42 to match the replay.',
            [['Pick random colors', finale]],
          );
        }
      }
      function reset() {
        replayed = party = false;
        seedBar.hidden = true;
        light(rows[1], 'Your replay', []);
        changeSeed(42);
        prompt('Starting with 42 gives us six numbers. Each one picks a color. Can you repeat them?', [
          ['Use 42 again', replay],
        ]);
      }
      function replay() {
        replayed = true;
        seedBar.hidden = false;
        light(rows[1], 'Replay · seed 42', pattern(42));
        changeSeed(42);
      }
      function finale() {
        party = true;
        const picks = Array.from(crypto.getRandomValues(new Uint8Array(6)), (v) => v % 4);
        light(rows[1], 'Party · 6 random picks', picks);
        compare();
        // Six picks from four numbers always include a repeat. Prefer a pair
        // of neighboring lights so players can spot it immediately.
        const repeat =
          picks.find((k, i) => k === picks[i - 1]) ?? picks.find((k, i) => picks.indexOf(k) !== i);
        const count = picks.filter((k) => k === repeat).length;
        prompt(
          `See how ${count} party lights got ${repeat}? Each light picks separately, so the same number can come up again.`,
          [['Pick again', finale]],
          true,
        );
      }
      return {
        reset,
        tap({ y }) {
          if (!replayed) replay();
          else if (y < 0) finale();
          else changeSeed(seed === 9999 ? 0 : seed + 1);
        },
        finish() {
          showLights.forEach((lamp, i) => {
            lamp.visible = true;
            lamp.material.color.copy(rows[1].lights[i].bulb.material.color);
            lamp.material.emissive.copy(lamp.material.color).multiplyScalar(0.5);
          });
        },
        update(time, dt) {
          age += dt;
          rows.forEach((row, r) =>
            row.lights.forEach(({ bulb }, i) => {
              bulb.material.emissive
                .copy(bulb.material.color)
                .multiplyScalar((replayed || r === 0) && time && Math.floor(age * 8) === i ? 0.85 : 0.12);
            }),
          );
        },
      };
    },
  );
