import { Vector3 } from 'three';
import { cityWalk } from './concepts/city.js';
import { workshop } from './concepts/workshop.js';
import { chapters, chapterFor, newStops } from './concepts/chapters.js';
import { stops } from './concepts/district.js';
import { Engine } from './core/engine.js';
import { EV } from './core/events.js';
import { createWorld, hasWebGL2 } from './world/scene.js';
import { Mover } from './world/animation.js';
import { createHud } from './ui/hud.js';
import { createInspector } from './ui/inspector.js';
import { createTimeline } from './ui/timeline.js';
import { MISSIONS, getMission, firstPlayable } from './missions/registry.js';
import { CONCEPTS, getConcept } from './concepts/registry.js';
import * as sandbox from './sandbox.js';
import { loadProgress, saveProgress, resetProgress } from './storage.js';

const $ = (id) => document.getElementById(id);

if (!hasWebGL2()) {
  $('start-screen').hidden = true;
  $('unsupported').hidden = false;
} else {
  boot();
}

function boot() {
  let progress = loadProgress();

  const engine = new Engine();
  const mover = new Mover();
  const hud = createHud();
  const inspector = createInspector();
  const timeline = createTimeline();

  let world = null;
  let mission = null;
  let currentMissionId = null;
  let currentConceptNum = null;
  applySettings();

  function applySettings() {
    document.documentElement.classList.toggle('high-contrast', !!progress.settings.highContrast);
    if (world) {
      world.setReducedMotion(!!progress.settings.reducedMotion);
      world.setQuality(!!progress.settings.lowQuality);
    }
  }

  function save() {
    saveProgress(progress);
  }

  // --- World (created once, reused across missions) ---
  function ensureWorld() {
    if (world) return world;
    world = createWorld($('game-canvas'));
    world.onPick((info) => {
      if (!info || !progress.settings.techInspector) {
        inspector.hide();
        return;
      }
      inspector.show(typeof info === 'function' ? info() : info);
    });
    world.onFrame((dt) => {
      engine.tick(dt);
      mover.update(engine.clock.time);
      mission?.update?.(dt);
    });
    applySettings();
    // Test/diagnostics hook: GPU resource counters for the perf harness.
    window.cipherfunDebug = {
      renderInfo: () => ({ ...world.renderer.info.memory, programs: world.renderer.info.programs.length }),
    };
    return world;
  }

  // --- Mission lifecycle ---
  function startMission(id) {
    const entry = getMission(id);
    if (!entry || entry.soon) return;

    ensureWorld();
    if (mission) mission.dispose();
    mission = null;
    removeOverlay();
    inspector.hide();
    mover.clear();
    world.clearRoot();
    world.resetCamera();
    timeline.clear();
    engine.reset();

    currentMissionId = id;
    progress.lastMissionId = id;
    save();

    $('start-screen').hidden = true;
    hud.show();
    hud.bind({
      onRestart: () => startMission(currentMissionId),
      onMenu: showMenu,
    });

    mission = entry.create({
      engine,
      world,
      hud,
      inspector,
      timeline,
      mover,
      settings: progress.settings,
      onComplete: handleComplete,
    });
  }

  function showMenu(panelName = 'main') {
    engine.clock.playing = false;
    if (mission) mission.dispose();
    mission = null;
    currentConceptNum = null;
    removeOverlay();
    inspector.hide();
    hud.hide();
    $('start-screen').hidden = false;
    showPanel(panelName);
    refreshMenu();
  }

  function startSandbox() {
    ensureWorld();
    if (mission) mission.dispose();
    mission = null;
    currentConceptNum = null;
    removeOverlay();
    inspector.hide();
    mover.clear();
    world.clearRoot();
    world.resetCamera();
    timeline.clear();
    engine.reset();

    $('start-screen').hidden = true;
    hud.show();
    hud.bind({
      onRestart: startSandbox,
      onMenu: () => showMenu(),
    });

    mission = sandbox.create({
      engine,
      world,
      hud,
      inspector,
      timeline,
      mover,
      settings: progress.settings,
      onComplete: () => {},
    });
  }

  // --- Concept experiences (standalone 3D encyclopedia entries) ---
  let cityPosition = null;
  let chapter = chapters[0];
  const cityRoute = () => chapter.id ? 'district/' + chapter.start : 'city';
  function startCity(destination) {
    if (chapter !== destination) cityPosition = null;
    chapter = destination;
    const local = chapter.id ? newStops.filter(s => chapterFor(s.num) === chapter)
      .map(s => ({ ...s, lesson: getConcept(s.num).title })) : stops;
    showMenu();
    ensureWorld();
    world.clearRoot();
    mover.clear();
    engine.reset();
    $('start-screen').hidden = true;
    cityPosition ??= new Vector3(local[0].x, 0.07, 3.4);
    mission = cityWalk(world, progress, cityPosition, chapter, local);
  }
  function startConcept(num, fromCity = false, free = false) {
    const concept = getConcept(num);
    if (!concept?.create) return;

    ensureWorld();
    if (mission) mission.dispose();
    mission = null;
    removeOverlay();
    inspector.hide();
    mover.clear();
    world.clearRoot();
    world.resetCamera();
    timeline.clear();
    engine.reset();

    currentConceptNum = num;
    if (!progress.exploredConceptNums.includes(num)) {
      progress.exploredConceptNums.push(num);
      save();
    }

    $('start-screen').hidden = true;
    hud.show();
    hud.bind({
      onRestart: () => startConcept(num, fromCity, free),
      onMenu: () => { window.location.hash = fromCity ? cityRoute() : 'concepts'; },
    });

    const ctx = {
      fromCity,
      onStoryComplete: () => {
        if (!progress.finishedStories.includes(num)) {
          progress.finishedStories.push(num);
          save();
        }
      },
      onNext: () => { window.location.hash = fromCity ? cityRoute() : `concept/${num + 1}`; },
      engine,
      world,
      hud,
      inspector,
      timeline,
      mover,
      settings: progress.settings,
      onComplete: () => {},
    };
    mission = fromCity && num > 8 && !free
      ? workshop(ctx, concept, () => startConcept(num, true, true))
      : concept.create(ctx);
    if (free) {
      mission.fromCity = true;
      const menu = $('btn-menu');
      menu.textContent = 'Back to city';
      menu.setAttribute('aria-label', 'Back to city');
      const dispose = mission.dispose;
      mission.dispose = () => {
        menu.textContent = 'Menu';
        menu.setAttribute('aria-label', 'Back to menu');
        dispose();
      };
    }
  }

  function showLocation() {
    const hash = window.location.hash;
    if (hash === '#city') return startCity(chapters[0]);
    const area = chapters.find(c => hash === '#district/' + c.start);
    if (area) return startCity(area);
    const visit = [...stops, ...newStops].find((stop) => hash === '#city/' + stop.num);
    if (visit) {
      chapter = chapterFor(visit.num);
      cityPosition = new Vector3(visit.x, 0.07, visit.z + 2.1);
      startConcept(visit.num, true);
      return;
    }
    const match = /^#concept\/(\d+)$/.exec(hash);
    const concept = match && getConcept(Number(match[1]));
    if (concept?.create) {
      if (currentConceptNum !== concept.num || mission?.fromCity) {
        startConcept(concept.num);
        $('mission-title').focus();
      }
    } else if (hash === '#concepts' || hash.startsWith('#concept/')) {
      const previous = currentConceptNum;
      showMenu('concepts');
      const list = $('concept-list');
      (list.querySelector(`a[href="#concept/${previous}"]`) ?? list.querySelector('a'))?.focus();
    } else {
      showMenu();
      $('btn-play-game').focus();
    }
  }

  function handleComplete(meta) {
    if (!progress.completedMissionIds.includes(meta.id)) {
      progress.completedMissionIds.push(meta.id);
    }
    save();
    showCompletionOverlay(meta);
  }

  // --- Completion overlay ---
  function removeOverlay() {
    $('complete-overlay')?.remove();
  }

  function showCompletionOverlay(meta) {
    removeOverlay();
    const overlay = document.createElement('div');
    overlay.id = 'complete-overlay';
    const panel = document.createElement('div');
    panel.className = 'menu-panel';

    const h = document.createElement('h2');
    h.textContent = 'Mission complete!';
    const sub = document.createElement('p');
    sub.className = 'tagline';
    sub.textContent = meta.title;
    const learned = document.createElement('p');
    learned.textContent = 'What you discovered:';
    const ul = document.createElement('ul');
    for (const c of meta.concepts) {
      const li = document.createElement('li');
      li.textContent = c;
      ul.append(li);
    }

    const replay = document.createElement('button');
    replay.textContent = 'Replay mission';
    replay.addEventListener('click', () => startMission(meta.id));
    const menu = document.createElement('button');
    menu.className = 'primary';
    menu.textContent = 'Back to menu';
    menu.addEventListener('click', () => showMenu());

    panel.append(h, sub, learned, ul, replay, document.createElement('br'), document.createElement('br'), menu);
    overlay.append(panel);
    $('hud').append(overlay);
    menu.focus();
  }

  // --- Menus ---
  function showPanel(which) {
    $('main-menu').parentElement.hidden = which !== 'main';
    $('mission-list-panel').hidden = which !== 'missions';
    $('concept-panel').hidden = which !== 'concepts';
    $('settings-panel').hidden = which !== 'settings';
  }

  function refreshConceptList() {
    const list = $('concept-list');
    list.replaceChildren(
      ...CONCEPTS.map((c) => {
        const li = document.createElement('li');
        const item = document.createElement(c.create ? 'a' : 'button');
        const num = document.createElement('span');
        num.className = 'c-num';
        num.textContent = String(c.num);
        const name = document.createElement('span');
        name.textContent = c.title;
        if (c.create && progress.exploredConceptNums.includes(c.num)) {
          name.classList.add('c-done');
        }
        item.append(num, name);
        if (c.create) {
          item.href = `#concept/${c.num}`;
        } else {
          const badge = document.createElement('span');
          const inMission = Boolean(c.mission);
          badge.className = inMission ? 'c-badge in-mission' : 'c-badge planned';
          badge.textContent = inMission ? `IN ${c.mission.toUpperCase()}` : 'PLANNED';
          item.append(badge);
          item.disabled = !inMission;
        }
        if (!c.create && c.mission) {
          item.addEventListener('click', () => {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
            startMission(c.mission);
          });
        }
        const mech = document.createElement('span');
        mech.className = 'c-mech';
        mech.textContent = c.create && c.mission ? `${c.mechanic} · also in ${c.mission.toUpperCase()}` : c.mechanic;
        item.append(mech);
        li.append(item);
        if (c.num > 8) {
          const story = document.createElement('a');
          story.href = '#city/' + c.num;
          story.className = 'story-link';
          story.textContent = progress.finishedStories.includes(c.num) ? '✓ Story' : 'Story';
          story.setAttribute('aria-label', 'Play story for lesson ' + c.num);
          li.append(story);
        }
        return li;
      }),
    );
  }

  function refreshMenu() {
    const hasSave = !!progress.lastMissionId || progress.completedMissionIds.length > 0;
    $('btn-continue').hidden = !hasSave;

    const list = $('mission-list');
    list.replaceChildren(
      ...MISSIONS.map((m) => {
        const li = document.createElement('li');
        const btn = document.createElement('button');
        const name = document.createElement('span');
        name.textContent = m.title;
        const mark = document.createElement('span');
        if (m.soon) {
          mark.className = 'soon';
          mark.textContent = 'coming soon';
          btn.disabled = true;
        } else if (progress.completedMissionIds.includes(m.id)) {
          mark.className = 'done-mark';
          mark.textContent = '✓ done';
        } else {
          mark.className = 'soon';
          mark.textContent = m.minutes ?? '';
        }
        btn.append(name, mark);
        btn.addEventListener('click', () => startMission(m.id));
        li.append(btn);
        return li;
      }),
    );

    $('opt-reduced-motion').checked = !!progress.settings.reducedMotion;
    $('opt-high-contrast').checked = !!progress.settings.highContrast;
    $('opt-low-quality').checked = !!progress.settings.lowQuality;
    $('opt-tech-inspector').checked = !!progress.settings.techInspector;
    refreshConceptList();
  }

  $('btn-play-game').addEventListener('click', () => {
    const next = MISSIONS.find((m) => !m.soon && !progress.completedMissionIds.includes(m.id));
    startMission((next ?? firstPlayable()).id);
  });
  $('btn-continue').addEventListener('click', () => {
    const target = getMission(progress.lastMissionId);
    startMission(target && !target.soon ? target.id : firstPlayable().id);
  });
  $('btn-missions').addEventListener('click', () => showPanel('missions'));
  $('btn-missions-back').addEventListener('click', () => showPanel('main'));
  $('btn-concepts').addEventListener('click', () => { window.location.hash = cityRoute(); });
  $('btn-city').addEventListener('click', () => { window.location.hash = cityRoute(); });
  $('btn-concepts-back').addEventListener('click', () => { window.location.hash = ''; });
  $('btn-sandbox').addEventListener('click', startSandbox);
  $('btn-settings').addEventListener('click', () => showPanel('settings'));
  $('btn-settings-back').addEventListener('click', () => showPanel('main'));

  const settingToggle = (id, key) => {
    $(id).addEventListener('change', (e) => {
      progress.settings[key] = e.target.checked;
      applySettings();
      save();
    });
  };
  settingToggle('opt-reduced-motion', 'reducedMotion');
  settingToggle('opt-high-contrast', 'highContrast');
  settingToggle('opt-low-quality', 'lowQuality');
  settingToggle('opt-tech-inspector', 'techInspector');
  $('btn-reset-progress').addEventListener('click', () => {
    if (window.confirm('Reset all mission progress and settings? This only clears CipherFun data.')) {
      progress = resetProgress();
      chapter = chapters[0];
      cityPosition = null;
      applySettings();
      refreshMenu();
    }
  });

  // Keep the timeline clean across engine resets.
  engine.subscribe((ev) => {
    if (ev.type === EV.RESET) timeline.clear();
  });

  window.addEventListener('hashchange', showLocation);
  showLocation();
}
