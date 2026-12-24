import * as T from 'three';
import { buildDistrict, stops } from './district.js';
import { el, button } from './framework.js';
import './city.css';

const boundary = stops.at(-1).x + 4;
const clamp = T.MathUtils.clamp;
export function cityWalk(world, progress, position) {
  const done = progress.finishedStories;
  const reduced = progress.settings.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const district = buildDistrict(world.root, done);
  const { player, doors, boat, residents, trail } = district;
  const pos = player.base.position;
  pos.copy(position);
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 95);
  world.setLabCamera(camera);
  const background = world.scene.background;
  world.scene.background = new T.Color(0xffb7a3);
  const app = el('section', 'city');
  const field = el('div', 'city-field');
  field.tabIndex = 0;
  field.setAttribute('aria-label', 'Walk with arrow keys or WASD, drag to steer, or tap a destination.');
  const top = el('div', 'city-top');
  const title = el('div', 'city-title');
  title.append(
    el('strong', null, 'Cipher City'),
    el(
      'span',
      null,
      'Birthday Quay  ·  ' + stops.filter((s) => done.includes(s.num)).length + ' / ' + stops.length,
    ),
  );
  const back = button('Home', () => (location.hash = ''));
  const list = button('All lessons', () => (location.hash = 'concepts'));
  top.append(back, title, list);
  const pad = el('div', 'city-pad');
  const thumb = el('div');
  pad.append(thumb);
  const dock = el('div', 'city-dock');
  const route = el('div', 'city-route');
  const hint = el('p', null, 'Tap a shop or drag to walk');
  hint.setAttribute('role', 'status');
  const go = button('', () => walkTo(suggested));
  go.classList.add('primary');
  dock.append(hint, route, go);
  const pins = stops.map((s) => {
    const pin = button((done.includes(s.num) ? '✓ ' : s.num + ' ') + s.name, () => walkTo(s));
    pin.classList.toggle('visited', done.includes(s.num));
    route.append(pin);
    return pin;
  });
  let welcome = !done.length;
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
  let suggested = stops.find((s) => !done.includes(s.num)) ?? stops[0];
  const focus = new T.Vector3(pos.x, 0, 0);
  const projected = new T.Vector3();
  const direction = new T.Vector2();
  const ray = new T.Raycaster();
  const yPlane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  const shopPlane = new T.Plane(new T.Vector3(0, 0, 1), 2.5);
  function fit() {
    const aspect = innerWidth / innerHeight;
    const h = Math.max(17, 11.8 / aspect);
    camera.top = h / 2;
    camera.bottom = -h / 2;
    camera.left = (-h * aspect) / 2;
    camera.right = -camera.left;
    camera.updateProjectionMatrix();
  }
  fit();
  listen(window, 'resize', fit);
  function walkTo(stop) {
    if (entering) return;
    target = { x: stop.x, z: -1.6, stop };
    welcome = false;
    field.focus({ preventScroll: true });
  }
  function tap(e) {
    const bounds = marker.getBoundingClientRect();
    if (
      !marker.hidden &&
      Math.hypot(e.clientX - bounds.x - bounds.width / 2, e.clientY - bounds.y - bounds.height / 2) < 25
    )
      return walkTo(suggested);
    ray.setFromCamera({ x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2 }, camera);
    const facade = ray.ray.intersectPlane(shopPlane, new T.Vector3());
    if (facade && facade.y > -0.6 && facade.y < 6) {
      const shop = stops.find((s) => Math.abs(s.x - facade.x) < 3.54);
      if (shop) return walkTo(shop);
    }
    const ground = ray.ray.intersectPlane(yPlane, new T.Vector3());
    if (ground) target = { x: clamp(ground.x, -boundary, boundary), z: clamp(ground.z, -1.7, 6.45) };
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
    field.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, moved: false };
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
    if (!drag.moved) tap(e);
    release();
  });
  listen(field, 'lostpointercapture', release);
  listen(window, 'blur', () => {
    keys.clear();
    release();
  });
  listen(window, 'keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey || entering) return;
    const key = e.key.toLowerCase();
    if (['arrowleft', 'arrowup', 'arrowright', 'arrowdown', 'a', 'w', 's', 'd'].includes(key)) {
      keys.add(key);
      e.preventDefault();
      target = null;
      welcome = false;
    } else if (key === 'enter' && e.target === field) walkTo(suggested);
    else if (key === 'escape') location.hash = 'concepts';
  });
  listen(window, 'keyup', (e) => keys.delete(e.key.toLowerCase()));
  function axis(a, b) {
    return Number(keys.has(a) || keys.has(b));
  }
  const travel = new T.Vector2();
  function update(dt) {
    clock += dt;
    const stride = dt * 5.6;
    if (target) {
      const crossStreet = target.stop && Math.abs(target.x - pos.x) > 1.4;
      travel.set(target.x - pos.x, (crossStreet ? 0.3 : target.z) - pos.z).clampLength(0, stride);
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
      doors[entering.num - 1].rotation.y = -Math.min(1, arrival * 4) * 1.46;
      pos.z = -1.52 - Math.min(1, arrival * 2) * 1.15;
      if (reduced || arrival > 0.48) location.hash = 'city/' + entering.num;
    } else {
      pos.x = clamp(pos.x + travel.x, -boundary, boundary);
      pos.z = clamp(pos.z + travel.y, -1.7, 6.45);
      if (target && Math.hypot(target.x - pos.x, target.z - pos.z) < 0.04) target = null;
      if (pos.z <= -1.42)
        entering = stops.find((s) => Math.abs(s.x - pos.x) < 0.85 && (!target?.stop || target.stop === s));
    }
    if (entering) {
      pos.x += (entering.x - pos.x) * Math.min(1, dt * 12);
      travel.set(0, -stride);
    }
    const moving = travel.length() > 0.001;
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
    boat.position.x = reduced ? 0 : ((clock * 1.6 + 7) % 44) - 22;
    boat.rotation.z = reduced ? 0 : Math.sin(clock * 2) * 0.054;
    residents.forEach(({ base, body, hands, feet, head }, i) => {
      const time = reduced ? 0 : clock;
      const t = time * 0.36 + i * 2.7;
      const close = base.position.distanceTo(pos) < 3;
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
    trail.forEach((dot, i) => {
      const t = (i + 1) / 11;
      dot.visible = !!target && !entering;
      if (!dot.visible) return;
      dot.position.x = pos.x + (target.x - pos.x) * t;
      dot.position.z = pos.z + (target.z - pos.z) * t;
      dot.scale.y = 0.02;
    });
    const nearest = stops.find((s) => Math.abs(pos.x - s.x) < 2.9 && pos.z < 1.6);
    suggested = target?.stop ?? nearest ?? stops.find((s) => !done.includes(s.num)) ?? stops[0];
    const action = (target?.stop ? 'Walking to ' : nearest ? 'Enter ' : 'Visit ') + suggested.name;
    if (go.textContent !== action) {
      go.textContent = action;
      pins.forEach((pin, i) => pin.classList.toggle('current', stops[i] === suggested));
      const pin = pins[suggested.num - 1];
      route.scrollLeft = pin.offsetLeft - route.offsetLeft + (pin.offsetWidth - route.clientWidth) / 2;
    }
    const text =
      nearest || target?.stop
        ? suggested.lesson + ' · ' + suggested.task
        : done.length === stops.length
          ? 'All stops complete! The party is ready.'
          : welcome
            ? 'Help Alice plan Bob’s party. Tap a shop to walk there.'
            : 'Drag to walk · Tap a shop to enter';
    if (hint.textContent !== text) hint.textContent = text;
    const edge = Math.max(0, boundary + 1 - camera.right * 0.66);
    focus.x = clamp(pos.x, -edge, edge);
    focus.z = pos.z * 0.49 - 1.99;
    camera.position.set(focus.x, 16, focus.z + 20);
    camera.lookAt(focus);
    camera.updateMatrixWorld();
    projected.set(suggested.x, 0.18, -1.18).project(camera);
    marker.style.left = clamp(((projected.x + 1) * innerWidth) / 2, 24, innerWidth - 24) + 'px';
    marker.style.top = ((1 - projected.y) * innerHeight) / 2 + (reduced ? 0 : Math.sin(clock * 4) * 5) + 'px';
    const arrow = projected.x > 1 ? '›' : projected.x < -1 ? '‹' : '⌄';
    if (marker.textContent !== arrow) marker.textContent = arrow;
    marker.hidden = !!entering || (nearest === suggested && Math.abs(pos.x - nearest.x) < 1.1);
    if (clock > 7) welcome = false;
  }
  update(0);
  return {
    update,
    dispose() {
      abort.abort();
      app.remove();
      world.scene.background = background;
      world.setLabCamera(null);
      district.dispose();
      world.clearRoot();
    },
  };
}
