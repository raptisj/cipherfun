const MAX_ITEMS = 60;

export function createTimeline() {
  const list = document.getElementById('timeline-list');

  return {
    add(at, text) {
      const li = document.createElement('li');
      const t = document.createElement('span');
      t.className = 't';
      t.textContent = `${at.toFixed(1)}s`;
      li.append(t, text);
      list.prepend(li);
      while (list.children.length > MAX_ITEMS) list.lastChild.remove();
    },

    clear() { list.replaceChildren(); },
  };
}
