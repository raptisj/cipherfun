import { quayAdventure } from './concepts/adventure.js';
import { welcome } from './concepts/welcome.js';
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
import { installTools } from './concepts/freeplay.js';
import { walkable } from './concepts/streets.js';
import { CONCEPTS, getConcept } from './concepts/registry.js';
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
  let active = null;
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

  // --- World (created once, shared by streets and rooms) ---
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
      active?.update?.(dt);
    });
    applySettings();
    // Test/diagnostics hook: GPU resource counters for the perf harness.
    window.cipherfunDebug = {
      renderInfo: () => ({ ...world.renderer.info.memory, programs: world.renderer.info.programs.length }),
    };
    return world;
  }

  let removeTools;
  function leave() {
    removeTools?.();
    removeTools = null;
    active?.dispose();
    const menu = $('btn-menu');
    menu.hidden = false;
    menu.textContent = 'Menu';
    menu.setAttribute('aria-label', 'Back to menu');
    active = null;
    inspector.hide();
    mover.clear();
    world?.clearRoot();
  }

  function showMenu(panelName = 'main') {
    engine.clock.playing = false;
    leave();
    currentConceptNum = null;
    hud.hide();
    $('start-screen').hidden = false;
    showPanel(panelName);
    if (panelName === 'main') active = welcome(ensureWorld(), $('welcome-scene'), progress.settings);
    refreshMenu();
  }

  const saved = progress.city;
  let chapter =
    chapters.find((c) => c.start === saved?.start) ??
    chapterFor(progress.finishedStories.at(-1)) ??
    chapters[0];
  let cityPosition =
    saved && Number.isFinite(saved.x) && Number.isFinite(saved.z) && walkable(saved.x, saved.z)
      ? new Vector3(saved.x, 0.07, saved.z)
      : null;
  const cityRoute = () => (chapter.id ? 'district/' + chapter.start : 'city');
  function rememberStreet() {
    if (!cityPosition) return;
    progress.city = { start: chapter.start, x: cityPosition.x, z: cityPosition.z };
    save();
  }
  window.addEventListener('pagehide', rememberStreet);

  function startCity(destination) {
    if (chapter !== destination) cityPosition = null;
    chapter = destination;
    const local = chapter.id
      ? newStops
          .filter((s) => chapterFor(s.num) === chapter)
          .map((s) => ({ ...s, lesson: getConcept(s.num).title }))
      : stops;
    leave();
    currentConceptNum = null;
    hud.hide();
    ensureWorld();
    engine.reset();
    $('start-screen').hidden = true;
    cityPosition ??= new Vector3(local[0].x, 0.07, 3.4);
    rememberStreet();
    active = cityWalk(world, progress, cityPosition, chapter, local, save);
  }
  function startConcept(num, fromCity = false, free = false) {
    const concept = getConcept(num);
    if (!concept?.create) return;

    ensureWorld();
    leave();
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
      onMenu: () => {
        window.location.hash = fromCity ? cityRoute() : 'concepts';
      },
    });

    const showTools = () => {
      removeTools = installTools(num, () => {
        if (num <= 8 && !fromCity) startConcept(num);
        else location.hash = 'city/' + num;
      });
    };
    const ctx = {
      onFreePlay: showTools,
      fromCity,
      onStoryComplete: () => {
        if (!progress.finishedStories.includes(num)) {
          progress.finishedStories.push(num);
          save();
        }
      },
      onNext: () => {
        window.location.hash = fromCity ? cityRoute() : `concept/${num + 1}`;
      },
      engine,
      world,
      hud,
      inspector,
      timeline,
      mover,
      settings: progress.settings,
      onComplete: () => {},
    };
    if (num <= 8 && !free) {
      active = quayAdventure(ctx, concept, () => {
        if (fromCity) location.hash = 'free/' + num;
        else startConcept(num, false, true);
      });
    } else if (fromCity && num > 8 && !free) {
      active = workshop(ctx, concept, () => {
        location.hash = 'free/' + num;
      });
    } else {
      active = concept.create(ctx);
      if (num > 8) showTools();
      else if (free) active.explore();
    }
    if (free && num > 8) {
      active.fromCity = true;
      const menu = $('btn-menu');
      menu.textContent = 'Back to city';
      menu.setAttribute('aria-label', 'Back to city');
    }
  }

  function showLocation() {
    if (active?.street) rememberStreet();
    const hash = window.location.hash;
    if (hash === '#city') return startCity(chapters[0]);
    const area = chapters.find((c) => hash === '#district/' + c.start);
    if (area) return startCity(area);
    const visit = [...stops, ...newStops].find(
      (stop) => hash === '#city/' + stop.num || hash === '#free/' + stop.num,
    );
    if (visit) {
      chapter = chapterFor(visit.num);
      cityPosition = new Vector3(visit.x, 0.07, visit.z + 2.1);
      rememberStreet();
      startConcept(visit.num, true, hash.startsWith('#free/'));
      return;
    }
    const match = /^#concept\/(\d+)$/.exec(hash);
    const concept = match && getConcept(Number(match[1]));
    if (concept?.create) {
      if (currentConceptNum !== concept.num || active?.fromCity) {
        startConcept(concept.num);
        $('mission-title').focus();
      }
    } else if (hash === '#concepts' || hash.startsWith('#concept/')) {
      const previous = currentConceptNum;
      showMenu('concepts');
      const list = $('concept-list');
      (list.querySelector(`a[data-num="${previous}"]`) ?? list.querySelector('a'))?.focus();
    } else {
      showMenu();
      $('btn-play-game').focus();
    }
  }

  function showPanel(which) {
    $('welcome').hidden = which !== 'main';
    $('concept-panel').hidden = which !== 'concepts';
    $('settings-panel').hidden = which !== 'settings';
  }

  function refreshConceptList() {
    const list = $('concept-list');
    const query = $('lesson-search').value.toLowerCase().trim();
    list.replaceChildren();
    for (const c of CONCEPTS) {
      const area = chapterFor(c.num);
      if (![c.title, c.mechanic, area.name, String(c.num)].some((t) => t.toLowerCase().includes(query)))
        continue;
      const li = document.createElement('li');
      const item = document.createElement('a');
      item.href = '#city/' + c.num;
      item.dataset.num = c.num;
      const num = document.createElement('span');
      num.className = 'c-num';
      num.textContent = c.num;
      const name = document.createElement('span');
      name.textContent = c.title;
      if (progress.finishedStories.includes(c.num)) {
        name.classList.add('c-done');
        name.append(' ✓');
      }
      const place = document.createElement('small');
      place.textContent = area.name + ' · Story';
      name.append(place);
      item.append(num, name);
      const play = document.createElement('a');
      play.href = '#free/' + c.num;
      play.className = 'story-link';
      play.textContent = 'Free play';
      play.setAttribute('aria-label', 'Free play · ' + c.title);
      li.append(item, play);
      list.append(li);
    }
    if (!list.childElementCount) list.textContent = 'No lessons found. Try a shorter search.';
  }
  $('lesson-search').addEventListener('input', refreshConceptList);

  function refreshMenu() {
    const completed = progress.finishedStories.length;
    $('btn-play-game').querySelector('span').textContent = progress.city || completed ? 'Continue' : 'Play';
    $('city-summary').textContent = chapter.name;
    $('story-count').textContent = completed + ' / ' + CONCEPTS.length + ' stories';
    $('city-progress').max = CONCEPTS.length;
    $('city-progress').value = completed;
    $('opt-reduced-motion').checked = !!progress.settings.reducedMotion;
    $('opt-high-contrast').checked = !!progress.settings.highContrast;
    $('opt-low-quality').checked = !!progress.settings.lowQuality;
    $('opt-tech-inspector').checked = !!progress.settings.techInspector;
    if (!$('concept-panel').hidden) refreshConceptList();
  }

  for (const id of ['btn-play-game', 'btn-city']) {
    $(id).addEventListener('click', () => {
      location.hash = cityRoute();
    });
  }
  $('btn-settings').addEventListener('click', () => showPanel('settings'));
  $('btn-settings-back').addEventListener('click', () => {
    showMenu();
    $('btn-settings').focus();
  });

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
    if (window.confirm('Reset all city progress and settings? This only clears CipherFun data.')) {
      progress = resetProgress();
      $('lesson-search').value = '';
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
