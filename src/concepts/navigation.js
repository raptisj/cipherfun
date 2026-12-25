import { el } from './framework.js';

const paths = {
  Home: 'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1ZM1.5 11 12 2.5 22.5 11',
  Map: 'M2 5l6-3 8 3 6-3v17l-6 3-8-3-6 3ZM8 2v17M16 5v17',
  World: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2c-6 6-6 14 0 20 6-6 6-14 0-20Z',
  Lessons: 'M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
};
function tab(button, name) {
  const ns = 'http://www.w3.org/2000/svg';
  const icon = document.createElementNS(ns, 'svg');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', paths[name]);
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('aria-hidden', 'true');
  icon.append(path);
  button.replaceChildren(icon, el('span', null, name));
  return button;
}

export function navigation({ home, map, world, lessons, locationName, count, total }) {
  const nav = el('nav', 'city-top');
  nav.setAttribute('aria-label', 'City navigation');
  const street = el('div', 'street-info');
  street.append(locationName, el('span', null, count + ' / ' + total + ' stories'));
  const routes = el('div', 'city-routes');
  map.setAttribute('aria-label', 'Open city map');
  map.setAttribute('aria-haspopup', 'dialog');
  world.setAttribute('aria-haspopup', 'dialog');
  lessons.setAttribute('aria-label', 'All lessons');
  routes.append(tab(map, 'Map'), tab(world, 'World'), tab(lessons, 'Lessons'));
  nav.append(tab(home, 'Home'), street, routes);
  return nav;
}
