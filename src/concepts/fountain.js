import { button, el } from './framework.js';
import { finales } from './finales.js';

export function fountainChallenge(app, chapter, onWin) {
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
