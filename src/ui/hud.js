import { SPEEDS } from '../core/clock.js';

export function createHud() {
  const el = {
    hud: document.getElementById('hud'),
    title: document.getElementById('mission-title'),
    objective: document.getElementById('mission-objective'),
    objectives: document.getElementById('objectives'),
    descriptionOpen: document.getElementById('concept-description-open'),
    description: document.getElementById('concept-description'),
    descriptionTitle: document.getElementById('concept-description-title'),
    descriptionObjective: document.getElementById('concept-description-objective'),
    descriptionContext: document.getElementById('concept-description-context'),
    dialogue: document.getElementById('dialogue'),
    tray: document.getElementById('action-tray'),
    btnPlay: document.getElementById('btn-play'),
    btnStep: document.getElementById('btn-step'),
    btnSpeed: document.getElementById('btn-speed'),
    btnRestart: document.getElementById('btn-restart'),
    btnMenu: document.getElementById('btn-menu'),
    simTime: document.getElementById('sim-time'),
  };

  let engine = null;
  let handlers = { onRestart: () => {}, onMenu: () => {} };

  el.btnPlay.addEventListener('click', () => {
    if (!engine) return;
    engine.clock.playing = !engine.clock.playing;
  });
  el.btnStep.addEventListener('click', () => engine?.step());
  el.btnSpeed.addEventListener('click', () => {
    if (!engine) return;
    const i = SPEEDS.indexOf(engine.clock.speed);
    engine.clock.speed = SPEEDS[(i + 1) % SPEEDS.length];
  });
  el.btnRestart.addEventListener('click', () => handlers.onRestart());
  el.btnMenu.addEventListener('click', () => handlers.onMenu());
  el.descriptionOpen.addEventListener('click', () => el.description.showModal());

  return {
    show() { el.hud.hidden = false; },
    hide() { el.hud.hidden = true; },

    bind(eng, h) {
      engine = eng;
      handlers = { ...handlers, ...h };
    },

    setMission(title, objective) {
      el.title.textContent = title;
      el.objective.textContent = objective;
    },

    setConcept(title, objective, realWorld) {
      el.hud.classList.add('concept-hud');
      el.title.textContent = title;
      el.objective.textContent = `${objective} Real world: ${realWorld}`;
      el.descriptionTitle.textContent = title;
      el.descriptionObjective.textContent = objective;
      el.descriptionContext.textContent = realWorld;
      el.descriptionOpen.hidden = false;
    },

    clearConcept() {
      el.description.close();
      el.descriptionOpen.hidden = true;
      el.hud.classList.remove('concept-hud');
    },

    setObjectives(list) {
      el.objectives.replaceChildren(
        ...list.map(({ text, done }) => {
          const li = document.createElement('li');
          li.textContent = text;
          if (done) li.classList.add('done');
          return li;
        }),
      );
    },

    // Accepts a string, or array of {speaker?, text} lines, or an HTMLElement.
    say(content) {
      el.dialogue.replaceChildren();
      if (!content) return;
      if (content instanceof HTMLElement) {
        el.dialogue.append(content);
        return;
      }
      const lines = Array.isArray(content) ? content : [{ text: content }];
      for (const line of lines) {
        const p = document.createElement('p');
        p.style.margin = '4px 0';
        if (line.speaker) {
          const s = document.createElement('span');
          s.className = 'speaker';
          s.textContent = `${line.speaker}: `;
          p.append(s);
        }
        p.append(line.text);
        el.dialogue.append(p);
      }
    },

    dialogueEl() { return el.dialogue; },

    // actions: [{label, onClick, primary?, disabled?, element?}]
    setActions(actions) {
      el.tray.replaceChildren(
        ...actions.map((a) => {
          if (a.element) return a.element;
          const b = document.createElement('button');
          b.className = 'action' + (a.primary ? ' primary' : '');
          b.textContent = a.label;
          b.disabled = !!a.disabled;
          b.addEventListener('click', () => a.onClick(b));
          return b;
        }),
      );
    },

    clearActions() { el.tray.replaceChildren(); },

    refreshTimeControls() {
      if (!engine) return;
      el.btnPlay.textContent = engine.clock.playing ? 'Pause' : 'Play';
      el.btnSpeed.textContent = `${engine.clock.speed}×`;
      el.btnStep.disabled = engine.queue.length === 0;
      el.simTime.textContent = `${engine.clock.time.toFixed(1)}s`;
    },
  };
}
