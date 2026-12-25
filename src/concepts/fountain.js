import { alphabet, giftTag, shapes, pattern } from './party-plan.js';
import { button, el } from './framework.js';
import { finales } from './finales.js';

export function fountainChallenge(app, chapter, onWin) {
  if (chapter.start === 1) return birthdayFinale(app, onWin);
  const rounds = finales[chapter.start];
  const dialog = el('dialog', 'street-map finale');
  dialog.setAttribute('aria-label', chapter.name + ' finale');
  app.append(dialog);
  const title = el('strong', null, chapter.name);
  const progress = el('div', 'round-count');
  const prompt = el('h3');
  const choices = el('div', 'decisions');
  const hint = el('p');
  hint.setAttribute('role', 'status');
  dialog.append(
    title,
    progress,
    prompt,
    choices,
    hint,
    button('Later', () => dialog.close()),
  );
  let step = 0;
  function render() {
    const [question, correct, other, why] = rounds[step];
    progress.textContent = 'Finale · ' + (step + 1) + ' / ' + rounds.length;
    prompt.textContent = question;
    hint.textContent = '';
    const options = [correct, other];
    if ((step + chapter.id) % 2) options.reverse();
    choices.replaceChildren(
      ...options.map((option) =>
        button(option, (b) => {
          hint.textContent = why;
          if (option !== correct) {
            b.disabled = true;
            choices.querySelector(':enabled').focus();
            return;
          }
          const last = step === rounds.length - 1;
          const next = button(last ? chapter.action : 'Next', () => {
            if (last) {
              dialog.close();
              onWin();
            } else {
              step++;
              render();
            }
          });
          next.classList.add('primary');
          choices.replaceChildren(next);
          next.focus();
        }),
      ),
    );
    choices.firstChild.focus();
  }
  return {
    dialog,
    open() {
      dialog.showModal();
      render();
    },
  };
}

function birthdayFinale(app, onWin) {
  const dialog = el('dialog', 'street-map finale');
  dialog.setAttribute('aria-label', 'Birthday Quay finale');
  const prompt = el('h3'),
    display = el('div', 'party-pattern'),
    options = el('div', 'party-picks'),
    hint = el('p');
  hint.setAttribute('role', 'status');
  dialog.append(
    el('strong', null, 'Surprise, Bob!'),
    prompt,
    display,
    options,
    hint,
    button('Later', () => dialog.close()),
  );
  app.append(dialog);
  let tag = '',
    seed = 40;
  const show = () => (display.textContent = tag.padEnd(3, '_').split('').join('  '));
  function stamp() {
    prompt.textContent = 'Stamp BOB on the birthday cake.';
    hint.textContent = 'B is ◆ and O is ♥. Tap the stamps in order.';
    show();
    options.replaceChildren(
      ...Array.from(alphabet, (letter, i) =>
        button(letter + ' ' + shapes[i], () => {
          if ('BOB'[tag.length] !== letter) {
            hint.textContent = 'Try the stamp for ' + 'BOB'[tag.length] + '.';
            return;
          }
          hint.textContent = 'Keep stamping from left to right.';
          tag += shapes[i];
          show();
          if (tag === giftTag('BOB')) light();
        }),
      ),
    );
  }
  function light() {
    prompt.textContent = 'Match the rehearsal lights from seed 42.';
    hint.textContent = 'Turn the dial to bring back the same pattern.';
    const lights = (n) =>
      pattern(n)
        .map((i) => shapes[i])
        .join(' ');
    const dial = el('b');
    function turn(by) {
      seed = ((seed - 40 + by + 4) % 4) + 40;
      dial.textContent = 'Seed ' + seed;
      display.textContent = lights(42) + '\n' + lights(seed);
      if (seed === 42) {
        hint.textContent = 'Perfect match! Bob is ready to make a wish.';
        const candles = button('Blow out candles', () => {
          dialog.close();
          onWin();
        });
        candles.classList.add('primary');
        options.replaceChildren(candles);
        candles.focus();
      }
    }
    options.replaceChildren(
      button('−', () => turn(-1)),
      dial,
      button('+', () => turn(1)),
    );
    turn(0);
    options.querySelector('button').focus();
  }
  return {
    dialog,
    open() {
      tag = '';
      seed = 40;
      stamp();
      dialog.showModal();
    },
  };
}
