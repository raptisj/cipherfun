import { residentChat } from './chat.js';
import { navigation } from './navigation.js';
import * as T from 'three';
import { buildDistrict } from './district.js';
import { el, button } from './framework.js';
import { chapters, numbers } from './chapters.js';
import { conversationRoute, lanes, routeBetween, walkable } from './streets.js';
import { fountainChallenge } from './fountain.js';
import './city.css';

const clamp = T.MathUtils.clamp;
export function cityWalk(world, progress, position, chapter, stops, save) {
  const { streets } = chapter;
  const nextChapter = chapters[chapter.id + 1];
  const done = progress.finishedStories;
  const reduced = progress.settings.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const district = buildDistrict(world.root, done, stops, chapter);
  const { player, doors, boat, residents, trail } = district;
  const pos = player.base.position;
  pos.copy(position);
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 95);
  world.setLabCamera(camera);
  const background = world.scene.background;
  world.scene.background = new T.Color(chapter.sky);
  const app = el('section', 'city');
  const field = el('div', 'city-field');
  field.tabIndex = 0;
  field.setAttribute('aria-label', 'Walk with arrow keys or WASD, drag to steer, or tap a destination.');
  const map = el('dialog', 'street-map');
  map.setAttribute('aria-label', 'Cipher City map');
  const mapBoard = el('div', 'street-plan');
  const mapClose = button('Close', () => map.close());
  map.append(
    el('strong', null, chapter.name),
    mapBoard,
    el('p', null, 'Tap a destination to walk there.'),
    mapClose,
  );
  app.append(map);
  const nextStop = stops.find((s) => !done.includes(s.num));
  const openMap = button('', () => {
    if (entering) return;
    release();
    keys.clear();
    target = null;
    here.style.left = mapX(pos.x);
    here.style.top = mapZ(pos.z);
    map.showModal();
  });
  const locationName = el('strong');
  const count = stops.filter((s) => done.includes(s.num)).length;
  const mapX = (x) => ((x + 21) / 42) * 100 + '%';
  const mapZ = (z) => ((z + 46) / 54) * 100 + '%';
  for (const x of lanes) {
    const road = el('div', 'lane');
    road.style.left = mapX(x);
    mapBoard.append(road);
  }
  for (const { z, name } of streets) {
    const street = el('div', 'street');
    street.style.top = mapZ(z + 2);
    street.textContent = name;
    mapBoard.append(street);
  }
  for (const s of stops) {
    const shop = button((done.includes(s.num) ? '✓ ' : s.num + ' ') + s.name, () => {
      map.close();
      walkTo(s);
    });
    shop.style.left = mapX(s.x);
    shop.style.top = mapZ(s.z - 3.6);
    shop.style.borderColor = '#' + s.color.toString(16).padStart(6, '0');
    mapBoard.append(shop);
  }
  if (nextStop) mapBoard.append(el('span', 'map-fountain', 'Fountain'));
  else {
    const party = button(chapter.id ? 'Finale' : 'Party', () => {
      map.close();
      walkToParty();
    });
    party.classList.add('map-fountain');
    mapBoard.append(party);
  }
  const here = el('i', 'map-player');
  here.setAttribute('aria-label', 'You are here');
  mapBoard.append(here);
  const back = button('Home', () => (location.hash = ''));
  const list = button('All lessons', () => (location.hash = 'concepts'));
  const atlas = el('dialog', 'street-map atlas');
  atlas.setAttribute('aria-label', 'Neighborhoods');
  atlas.append(
    el('strong', null, 'Cipher City · ' + done.length + ' / 75'),
    button('Close', () => atlas.close()),
  );
  const destinations = el('div', 'destinations');
  atlas.append(destinations);
  for (const area of chapters) {
    const ids = numbers(area);
    const finished = ids.filter((n) => done.includes(n)).length;
    const travel = button('', () => {
      atlas.close();
      if (chapter !== area) location.hash = area.id ? 'district/' + area.start : 'city';
    });
    travel.append(
      el('span', null, area.icon + '  ' + area.name),
      el(
        'small',
        null,
        finished +
          ' / ' +
          ids.length +
          (progress.completedFinales.includes(area.start) ? ' ★' : finished === ids.length ? ' ✓' : ''),
      ),
    );
    if (chapter === area) travel.setAttribute('aria-current', 'location');
    destinations.append(travel);
  }
  app.append(atlas);
  const worldMap = button('World', () => {
    if (entering) return;
    release();
    keys.clear();
    target = null;
    atlas.showModal();
    destinations.querySelector('[aria-current]').scrollIntoView({ block: 'center' });
  });
  const top = navigation({
    home: back,
    map: openMap,
    world: worldMap,
    lessons: list,
    locationName,
    count,
    total: stops.length,
  });
  const pad = el('div', 'city-pad');
  const thumb = el('div');
  pad.append(thumb);
  const dock = el('div', 'city-dock');
  let atParty = false,
    celebrated = false;
  const won = () => progress.completedFinales.includes(chapter.start);
  const challenge = fountainChallenge(app, chapter, () => {
    if (!won()) {
      progress.completedFinales.push(chapter.start);
      destinations.querySelector('[aria-current] small').textContent = count + ' / ' + stops.length + ' ★';
      save();
    }
    celebrated = true;
    district.rewards.celebrate();
  });
  const hint = el('p', null, 'Tap a shop or drag to walk');
  hint.setAttribute('role', 'status');
  const go = button('', () => {
    if (target) target = null;
    else if (atParty && celebrated) {
      if (nextChapter) location.hash = 'district/' + nextChapter.start;
      else worldMap.click();
    } else if (atParty) celebrate();
    else if (suggested) walkTo(suggested);
    else walkToParty();
  });
  go.classList.add('primary');
  dock.append(hint, go);
  let welcome = !count;
  app.append(field, top, pad, dock);
  document.getElementById('app').append(app);
  field.focus();
  const marker = el('div', 'city-marker', '⌄');
  field.append(marker);
  const abort = new AbortController();
  const keys = new Set();
  const listen = (target, type, fn) => target.addEventListener(type, fn, { signal: abort.signal });
  let target = null,
    drag = null,
    entering = null,
    clock = 0,
    phase = 0,
    arrival = 0;
  let suggested = nextStop;
  const focus = new T.Vector3(pos.x, 0, 0);
  const projected = new T.Vector3();
  const direction = new T.Vector2();
  const ray = new T.Raycaster();
  const yPlane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  const storefronts = stops.map(
    (s) => new T.Box3(new T.Vector3(s.x - 3.18, 0, s.z - 6.8), new T.Vector3(s.x + 3.18, 4.4, s.z - 2.28)),
  );
  const patrolTime = residents.map(() => 0);
  const chat = residentChat(app, field, residents, progress, save, (person) => {
    if (entering || chat.dialog.open) return;
    keys.clear();
    release();
    target = { person, path: conversationRoute(pos, person.base.position) };
    welcome = false;
    field.focus({ preventScroll: true });
  });
  function fit() {
    const aspect = innerWidth / innerHeight;
    const h = Math.max(21, 16 / aspect);
    camera.top = h / 2;
    camera.bottom = -h / 2;
    camera.left = (-h * aspect) / 2;
    camera.right = -camera.left;
    camera.updateProjectionMatrix();
    if (chat.dialog.open) frameConversation();
  }
  // Keep the pair visible above the dialogue, or beside it on short screens.
  function frameConversation() {
    const other = chat.speaker.base.position;
    const rect = chat.dialog.getBoundingClientRect();
    const beside = rect.left > innerWidth - rect.right + 1;
    const w = beside ? rect.left : innerWidth;
    const h = beside ? innerHeight : rect.top;
    camera.zoom = (Math.min(w / 6, h / 4) * 2 * camera.top) / innerHeight;
    focus.copy(pos).lerp(other, 0.5);
    focus.y = 1;
    // Look across the line between the two friends. On the south curb,
    // shoot from the street side to keep trees and railings out of view.
    const side = Math.sign(pos.x - other.x) * (nextStop ? -1 : 1);
    camera.position.set(focus.x - side * 10 * (pos.z - other.z), 12, focus.z + side * 10 * (pos.x - other.x));
    // Clip the roofs across the street before they can cover the speakers.
    camera.near = camera.position.distanceTo(focus) - 5;
    camera.setViewOffset(
      innerWidth,
      innerHeight,
      (innerWidth - w) / 2,
      (innerHeight - h) / 2,
      innerWidth,
      innerHeight,
    );
    camera.lookAt(focus);
    camera.updateMatrixWorld();
  }
  const chatSize = new ResizeObserver(() => {
    if (chat.dialog.open) frameConversation();
  });
  chatSize.observe(chat.dialog);
  listen(chat.dialog, 'close', () => {
    camera.near = 0.1;
    camera.clearViewOffset();
    camera.zoom = 1;
    fit();
    update(0);
  });
  fit();
  listen(window, 'resize', fit);
  function walkTo(stop) {
    if (entering) return;
    target = { path: routeBetween(pos, { x: stop.x, z: stop.z - 1.6 }), stop };
    welcome = false;
    field.focus({ preventScroll: true });
  }
  function celebrate() {
    if (!atParty || celebrated) return;
    release();
    keys.clear();
    target = null;
    if (won()) {
      celebrated = true;
      district.rewards.celebrate();
    } else challenge.open();
  }
  function walkToParty() {
    if (entering) return;
    target = { path: routeBetween(pos, { x: 0, z: streets[1].z + 1 }), party: true };
    field.focus({ preventScroll: true });
  }
  function tap(e) {
    const bounds = marker.getBoundingClientRect();
    if (
      !marker.hidden &&
      Math.hypot(e.clientX - bounds.x - bounds.width / 2, e.clientY - bounds.y - bounds.height / 2) < 25
    )
      return suggested ? walkTo(suggested) : walkToParty();
    ray.setFromCamera({ x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2 }, camera);
    if (atParty && !celebrated && ray.ray.distanceToPoint(new T.Vector3(0, 2.4, streets[1].z - 2.09)) < 1.6) {
      celebrate();
      return;
    }
    const index = storefronts.findIndex((bounds) => ray.ray.intersectsBox(bounds));
    if (index >= 0) return walkTo(stops[index]);
    const ground = ray.ray.intersectPlane(yPlane, new T.Vector3());
    if (!ground) return;
    const step = stops.find((s) => Math.abs(s.x - ground.x) < 1.1 && Math.abs(ground.z - s.z + 1.84) < 0.6);
    if (step) return walkTo(step);
    if (walkable(ground.x, ground.z)) target = { path: routeBetween(pos, ground) };
  }
  function release() {
    drag = null;
    pad.hidden = true;
    direction.set(0, 0);
  }
  release();
  listen(field, 'pointerdown', (e) => {
    if (!e.isPrimary || entering || e.button !== 0) return;
    welcome = false;
    const bubble = e.target.closest('.talk-bubble');
    field.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, moved: false, bubble };
    target = null;
  });
  listen(field, 'pointermove', (e) => {
    if (!drag || !e.isPrimary) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 7) return;
    drag.moved = true;
    direction.set(dx / 37, dy / 37).clampLength(0, 1);
    pad.hidden = false;
    pad.style.left = drag.x + 'px';
    pad.style.top = drag.y + 'px';
    thumb.style.transform = 'translate(' + direction.x * 32 + 'px,' + direction.y * 32 + 'px)';
  });
  listen(field, 'pointerup', (e) => {
    if (!drag || !e.isPrimary) return;
    if (!drag.moved) {
      if (drag.bubble) drag.bubble.click();
      else tap(e);
    }
    release();
  });
  listen(field, 'lostpointercapture', release);
  listen(window, 'blur', () => {
    keys.clear();
    release();
  });
  listen(window, 'keydown', (e) => {
    if (
      chat.dialog.open ||
      map.open ||
      atlas.open ||
      challenge.dialog.open ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      entering
    )
      return;
    const key = e.key.toLowerCase();
    if (['arrowleft', 'arrowup', 'arrowright', 'arrowdown', 'a', 'w', 's', 'd'].includes(key)) {
      keys.add(key);
      e.preventDefault();
      target = null;
      welcome = false;
    } else if (key === 'enter' && e.target === field) go.click();
    else if (key === 'escape') location.hash = 'concepts';
  });
  listen(window, 'keyup', (e) => keys.delete(e.key.toLowerCase()));
  function axis(a, b) {
    return Number(keys.has(a) || keys.has(b));
  }
  const travel = new T.Vector2();
  function update(dt) {
    if (chat.dialog.open) return;
    let arrived;
    clock += dt;
    const stride = dt * 5.6;
    if (!target?.path.length) target = null;
    if (target) {
      const next = target.path[0];
      travel.set(next.x - pos.x, next.z - pos.z).clampLength(0, stride);
    } else
      travel
        .set(
          direction.x + axis('d', 'arrowright') - axis('a', 'arrowleft'),
          direction.y + axis('s', 'arrowdown') - axis('w', 'arrowup'),
        )
        .clampLength(0, 1)
        .multiplyScalar(stride);
    if (entering) {
      arrival += dt;
      if (!reduced) {
        camera.zoom = 1 + Math.min(1, arrival * 2) * 0.22;
        camera.updateProjectionMatrix();
        app.style.opacity = String(Math.max(0, 1 - arrival * 3));
      }
      doors[stops.indexOf(entering)].rotation.y = -Math.min(1, arrival * 4) * 1.46;
      pos.z = entering.z - 1.52 - Math.min(1, arrival * 2) * 1.15;
      if (reduced || arrival > 0.48) location.hash = 'city/' + entering.num;
    } else {
      if (target) {
        pos.x += travel.x;
        pos.z += travel.y;
        const next = target.path[0];
        if (Math.hypot(next.x - pos.x, next.z - pos.z) < 0.001) {
          pos.x = next.x;
          pos.z = next.z;
          target.path.shift();
          if (!target.path.length) {
            arrived = target.person;
            entering = target.stop;
            target = null;
          }
        }
      } else {
        // Slide along the curb when steering diagonally into a garden.
        if (!walkable(pos.x + travel.x, pos.z)) travel.x = 0;
        pos.x += travel.x;
        // Check the attempted step before blocking movement at the curb.
        if (travel.y < 0)
          entering = stops.find(
            (s) => Math.abs(s.x - pos.x) < 0.85 && pos.z >= s.z - 1.7 && pos.z + travel.y <= s.z - 1.4,
          );
        if (!walkable(pos.x, pos.z + travel.y)) travel.y = 0;
        pos.z += travel.y;
      }
    }
    if (entering) {
      pos.x += (entering.x - pos.x) * Math.min(1, dt * 12);
      travel.set(0, -stride);
    }
    if (!entering) position.copy(pos);
    const moving = !arrived && travel.length() > 0.001;
    if (moving) {
      player.base.rotation.y = Math.atan2(travel.x, travel.y);
      phase += travel.length() * 3;
    }
    const swing = moving && !reduced ? Math.sin(phase) : 0;
    player.body.position.y = 0.12 * Math.abs(swing);
    player.hands.forEach((hand, i) => {
      const sign = i ? 1 : -1;
      hand.rotation.z = sign * 0.29;
      hand.rotation.x = sign * swing * 0.96;
      player.feet[i].position.z = 0.06 + sign * swing * 0.3;
      player.feet[i].position.y = 0.13 + Math.max(0, sign * swing) * 0.21;
    });
    district.rewards.animate(reduced ? 0 : clock);
    boat.position.x = reduced ? 0 : ((clock * 1.6 + 7) % 44) - 22;
    boat.rotation.z = reduced ? 0 : Math.sin(clock * 2) * 0.054;
    residents.forEach(({ base, body, hands, feet, head }, i) => {
      if (residents[i] === (arrived ?? target?.person)) {
        // Freeze this patrol's phase so walking resumes here even after a long detour.
        base.rotation.y = Math.atan2(pos.x - base.position.x, pos.z - base.position.z);
        head.rotation.z = body.position.y = 0;
        feet[0].position.z = feet[1].position.z = 0.06;
        hands[0].rotation.z = -0.4;
        hands[1].rotation.z = 0.4;
        return;
      }
      const time = reduced ? 0 : (patrolTime[i] += dt);
      const t = time * 0.36 + i * 2.7;
      const close = base.position.distanceTo(pos) < 3;
      if (!nextStop) {
        base.position.set(i ? 1.88 : -1.88, 0.07, streets[1].z - 0.44);
        base.rotation.y = i ? -0.4 : 0.4;
        body.position.y = 0.2 * Math.abs(Math.sin(time * 4 + i));
        hands[0].rotation.z = -2.5 + 0.25 * Math.sin(time * 6);
        hands[1].rotation.z = 2.5;
        return;
      }
      base.position.x = (i ? 7 : -8) + Math.sin(t) * 5.5;
      base.rotation.y = close ? 0 : Math.cos(t) * 1.47;
      head.rotation.z = Math.sin(t * 5) * 0.11;
      hands[0].rotation.z = close ? -2.5 + 0.32 * Math.sin(time * 8) : -0.4;
      hands[1].rotation.z = 0.82;
      const walk = Math.sin(time * 7) * Math.cos(t);
      feet[0].position.z = walk * 0.32;
      feet[1].position.z = -walk * 0.32;
      body.position.y = Math.abs(walk) * 0.1;
    });
    let from = pos,
      segment = 0,
      passed = 0;
    trail.forEach((dot, i) => {
      dot.visible = !!target && !entering;
      if (!dot.visible) return;
      const distance = (i + 1) * 0.52;
      while (segment < target.path.length) {
        const to = target.path[segment];
        const length = Math.hypot(to.x - from.x, to.z - from.z);
        if (passed + length >= distance) {
          const t = (distance - passed) / length;
          dot.position.set(from.x + (to.x - from.x) * t, 0.082, from.z + (to.z - from.z) * t);
          return;
        }
        passed += length;
        from = to;
        segment++;
      }
      dot.visible = false;
    });
    const nearest = stops.find((s) => Math.abs(pos.x - s.x) < 2.9 && Math.abs(pos.z - s.z) < 1.7);
    const street = streets.find((s) => Math.abs(pos.z - s.z - 2) < 5)?.name ?? 'Garden Path';
    if (locationName.textContent !== street) locationName.textContent = street;
    suggested = target?.party ? null : (target?.stop ?? nearest ?? nextStop);
    atParty = !nextStop && Math.hypot(pos.x, pos.z - streets[1].z - 1) < 2;
    if (atParty && !moving) player.base.rotation.y = Math.PI;
    if (arrived && pos.distanceTo(arrived.base.position) <= 2.2) {
      player.base.rotation.y = arrived.base.rotation.y + Math.PI;
      chat.talk(arrived);
      frameConversation();
      return;
    }
    const action = target
      ? 'Stop walking'
      : atParty
        ? celebrated
          ? nextChapter
            ? 'Next · ' + nextChapter.name
            : 'View progress'
          : won()
            ? chapter.action
            : 'Final challenge'
        : nearest
          ? 'Enter ' + nearest.name
          : nextStop
            ? 'Visit ' + nextStop.name
            : chapter.id
              ? 'Visit fountain'
              : 'Join the party';
    if (go.textContent !== action) go.textContent = action;

    const text = target?.person
      ? 'Walking to ' + target.person.name
      : target?.stop
        ? 'Walking to ' + target.stop.name
        : target?.party
          ? 'Meet at the fountain'
          : nearest
            ? nearest.lesson + ' · ' + nearest.task
            : atParty
              ? celebrated
                ? chapter.win
                : chapter.id
                  ? chapter.name + ' complete!'
                  : 'Make a wish with Bob!'
              : !nextStop
                ? 'All stops complete! Meet at the fountain.'
                : welcome
                  ? chapter.goal
                  : 'Drag to walk · Tap a speech bubble to chat';
    if (hint.textContent !== text) hint.textContent = text;
    const edge = Math.max(0, 22 - camera.right * 0.5);
    focus.x = clamp(pos.x, -edge, edge);
    focus.z = pos.z - 3.1;
    camera.position.set(focus.x, 23, focus.z + 20);
    camera.lookAt(focus);
    camera.updateMatrixWorld();
    field.classList.toggle('at-cake', !chapter.id && atParty);
    chat.place(camera, entering);
    projected.set(suggested?.x ?? 0, 0.18, (suggested?.z ?? streets[1].z) - 1.18).project(camera);
    marker.style.left = clamp(((projected.x + 1) * innerWidth) / 2, 24, innerWidth - 24) + 'px';
    const y = ((1 - projected.y) * innerHeight) / 2;
    marker.style.top =
      clamp(y + (reduced ? 0 : Math.sin(clock * 4) * 5), 92, innerHeight - (innerHeight < 520 ? 94 : 144)) +
      'px';
    const arrow =
      projected.y > 0.8
        ? '↑'
        : projected.y < -0.55
          ? '↓'
          : projected.x > 1
            ? '›'
            : projected.x < -1
              ? '‹'
              : '⌄';
    if (marker.textContent !== arrow) marker.textContent = arrow;
    marker.hidden =
      !!target?.person ||
      !!entering ||
      atParty ||
      (!!nearest && nearest === suggested && Math.abs(pos.x - nearest.x) < 1.1);
    if (clock > 7) welcome = false;
  }
  update(0);
  return {
    street: true,
    update,
    dispose() {
      chatSize.disconnect();
      abort.abort();
      app.remove();
      world.scene.background = background;
      world.setLabCamera(null);
      district.dispose();
      world.clearRoot();
    },
  };
}
