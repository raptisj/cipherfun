import { Vector3 } from 'three';
import { button, el } from './framework.js';
import { nextFact } from './facts.js';
import './chat.css';

export function residentChat(app, field, residents, progress, save, pause) {
  const dialog = el('dialog', 'resident-chat');
  const name = el('strong');
  const topic = el('span');
  const header = el('header');
  header.append(name, topic);
  const message = el('p');
  message.setAttribute('aria-live', 'polite');
  const actions = el('div');
  const more = button('Another fact', tell);
  const done = button('Keep walking', () => dialog.close());
  done.classList.add('primary');
  actions.append(more, done);
  dialog.append(header, message, actions);
  app.append(dialog);
  let speaker;
  function tell() {
    message.textContent = nextFact(progress, speaker.topic);
    save();
  }
  function talk(person) {
    if (dialog.open) return;
    pause();
    speaker = person;
    person.base.rotation.y = 0;
    name.textContent = person.name;
    topic.textContent = person.topic === 'history' ? 'Crypto history' : 'Everyday crypto';
    dialog.setAttribute('aria-label', 'Talking to ' + person.name);
    dialog.classList.toggle('history', person.topic === 'history');
    const rect = bubbles[residents.indexOf(person)].getBoundingClientRect();
    dialog.classList.toggle('above', rect.top + rect.height / 2 > innerHeight / 2);
    tell();
    dialog.showModal();
  }
  dialog.addEventListener('close', () => field.focus({ preventScroll: true }));
  const bubbles = residents.map((person) => {
    const bubble = button('', () => talk(person));
    bubble.className = 'talk-bubble';
    bubble.setAttribute('aria-label', 'Talk to ' + person.name);
    bubble.append(el('span', null, '•••'));
    field.append(bubble);
    return bubble;
  });
  const point = new Vector3();
  function place(camera, entering) {
    for (const [i, person] of residents.entries()) {
      const bubble = bubbles[i];
      point.copy(person.base.position).project(camera);
      const x = ((1 + point.x) * innerWidth) / 2;
      const bottom = ((1 - point.y) * innerHeight) / 2;
      // Keep the entire character tappable while the camera follows the player.
      point.copy(person.base.position).setY(2.16).project(camera);
      const head = ((1 - point.y) * innerHeight) / 2;
      bubble.hidden = !!entering || x < 12 || x > innerWidth - 12 || bottom < 90 || head > innerHeight - 30;
      if (bubble.hidden) continue;
      bubble.style.transform = 'translate(' + Math.round(x - 23) + 'px,' + Math.round(head - 36) + 'px)';
      bubble.style.height = Math.round(bottom - head + 41) + 'px';
    }
  }
  return { dialog, place };
}
