import { souvenir } from './souvenirs.js';
import { createStage, createStory } from './story.js';
import { birthdaySet } from './birthday.js';
import { block } from './instruments.js';
import { group, oval, label, honey, mint, cream, coral } from './story-cast.js';
import { chapterFor } from './chapters.js';
import { journeys, accepts } from './journeys.js';
import { button, el } from './framework.js';

const navy = 0x172b45;
const verbs = { route: 'Sort', link: 'Match', build: 'Assemble', gather: 'Collect' };
export function workshop(ctx, { num, title }, onExplore) {
  const task = journeys[num],
    chapter = chapterFor(num);
  const { items, choices, kind } = task;
  const lab = createStage(ctx, num, title, task.lesson);
  const { tool, controls, stage } = lab;
  const story = createStory(lab, {
    title: task.name,
    steps: ['The problem', ...items.map(([name], i) => name || 'Pick ' + (i + 1)), 'Complete'],
    build: birthdaySet,
    onExplore,
    onNext: ctx.onNext,
  });
  const picks = [];
  const row = el('div', 'workshop-actions');
  lab.hint.classList.add('workshop-status');
  controls.append(row, lab.hint);
  block(tool, chapter.ground, 9.5, 8.2, 0.7, 0, 0, -0.8, 0.34);
  block(tool, honey, 9.22, 7.92, 0.34, 0, 0, -0.48, 0.17);
  block(tool, navy, 9, 7.7, 0.32, 0, 0, -0.3, 0.16);
  const lights = items.map((_, i) =>
    oval(tool, 0x405778, (i - (items.length - 1) / 2) * 0.82, 3.28, 0, 0.24, 0.24, 0.13),
  );
  const token = group(tool, 0, 1.72, 0.8);
  const face = block(token, cream, 8.04, 1.76, 0.36, 0, 0, 0, 0.18);
  souvenir(token, chapter, -3.04, 0, 0.52).scale.setScalar(0.69);
  const print = label(token, '', 6.18, 1.4, 0.84, 0, 0.2, '#fff0cc', '#172b45');
  // The sorting carriage drops cargo. Assembly and collection lift parts into sockets.
  const lifting = kind === 'gather' || kind === 'build';
  if (lifting) {
    block(tool, 0x405778, 7.6, 0.19, 0.3, 0, 0.12, 0);
    for (let i = 0; i < items.length; i++)
      oval(tool, honey, (i - (items.length - 1) / 2) * 2.65, 0.12, 0.17, 0.23);
  } else {
    for (const s of [-1, 1]) block(tool, 0x537797, 3.7, 0.16, 0.13, s * 1.65, -0.3, 0).rotateZ(-s * 0.4);
  }
  const order = choices.map((_, i) => (i + 1 + (num % (choices.length - 1))) % choices.length);
  const width = 8.65 / choices.length;
  const tiles = order.map((index, i) => {
    const x = (i - (choices.length - 1) / 2) * width;
    const base = group(tool, x, -2.16, 0.4);
    const color = [mint, honey, coral][i];
    block(base, color, width - 0.17, 2.52, 0.47, 0, 0, 0, 0.2);
    if (kind === 'route') {
      block(base, navy, width - 0.55, 0.42, 0.12, 0, 0.73, 0.25);
      block(base, cream, width - 0.6, 0.08, 0.14, 0, 0.48, 0.29);
    } else if (kind === 'link') {
      for (const side of [-1, 1]) {
        oval(base, navy, side * 0.26, 0.65, 0.26, 0.45, 0.32, 0.1);
        oval(base, color, side * 0.26, 0.65, 0.34, 0.29, 0.16, 0.06);
      }
    } else if (kind === 'build') {
      for (const side of [-1, 1]) block(base, color, 0.55, 0.3, 0.36, side * 0.61, 1.31, 0);
    } else oval(base, cream, 0, 0.68, 0.26, 0.42, 0.42, 0.18).rotation.z = 0.5;
    label(
      base,
      choices[index],
      width - 0.36,
      1.09,
      0,
      kind === 'build' ? 0 : -0.4,
      0.28,
      '#192e48',
      '#fff4ce',
    )();
    const btn = button(choices[index], () => pick(index));
    btn.style.borderColor = ['#40dbbc', '#ffc64a', '#ff6272'][i];
    row.append(btn);
    return { index, base, x, btn };
  });
  let busy = false;
  function prompt() {
    const item = items[picks.length][0] || (picks.length ? 'One more' : 'Choose two');
    print(item);
    story.beat(1 + picks.length, null, task.goal, null, null, { tool: true });
    row.setAttribute('aria-label', item);
    lab.hint.textContent = item;
    row.setAttribute('role', 'group');
    for (const { btn, index } of tiles) btn.disabled = kind !== 'route' && picks.includes(index);
  }
  print(items[0][0] || 'Choose two');
  story.set.show('puzzled');
  story.beat(0, null, task, verbs[kind], prompt);
  stage.addEventListener('click', (e) => {
    if (controls.hidden) return;
    const { x, y } = lab.point(e);
    if (Math.abs(y + 2.16) < 1.4) tiles.find((t) => Math.abs(x - t.x) < width / 2)?.btn.click();
  });
  function pick(index) {
    if (busy || controls.hidden) return;
    busy = true;
    const { base, x } = tiles.find((t) => t.index === index);
    if (!accepts(task, picks, index)) {
      const hint = choices.find((_, i) => accepts(task, picks, i));
      face.material.color.setHex(coral);
      story.beat(picks.length + 1, null, 'Try “' + hint + '”. ' + task.goal, null, null, { tool: true });
      story.animate(
        0.33,
        (t) => (base.position.x = x + 0.16 * Math.sin(t * Math.PI * 4)),
        () => {
          face.material.color.setHex(cream);
          busy = false;
        },
      );
      return;
    }
    const piece = lifting ? base : token;
    const start = piece.position.clone();
    const destination = lifting ? (picks.length - (items.length - 1) / 2) * 2.65 : x;
    lights[picks.length].material.color.setHex(mint);
    picks.push(index);
    story.animate(
      0.48,
      (t) => {
        piece.position.x = start.x + (destination - start.x) * t;
        piece.position.y = start.y + ((lifting ? -0.06 : -1.55) - start.y) * t + 0.4 * Math.sin(Math.PI * t);
        piece.scale.setScalar(1 - t * (lifting ? 0.46 : 0.67));
      },
      () => {
        if (!lifting) {
          token.position.copy(start);
          token.scale.setScalar(1);
          if (kind === 'link') base.visible = false;
        }
        if (picks.length === items.length) {
          story.set.show('badges', chapter.icon + '  ' + task.name + '  ✓');
          story.beat(items.length + 1, null, task.lesson, 'Back to city', ctx.onNext, { complete: true });
        } else prompt();
        busy = false;
      },
    );
  }
  return story.mission;
}
