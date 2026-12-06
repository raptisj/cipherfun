export function createInspector() {
  const el = {
    panel: document.getElementById('inspector'),
    title: document.getElementById('inspector-title'),
    badge: document.getElementById('inspector-badge'),
    rows: document.getElementById('inspector-rows'),
    note: document.getElementById('inspector-note'),
    close: document.getElementById('inspector-close'),
  };

  el.close.addEventListener('click', () => { el.panel.hidden = true; });

  return {
    // info: {title, badge?: {text, kind}, rows: [{k, v}], note?}
    show(info) {
      el.title.textContent = info.title;
      if (info.badge) {
        el.badge.hidden = false;
        el.badge.textContent = info.badge.text;
        el.badge.className = info.badge.kind ?? '';
      } else {
        el.badge.hidden = true;
      }
      el.rows.replaceChildren(
        ...info.rows.flatMap(({ k, v }) => {
          const dt = document.createElement('dt');
          dt.textContent = k;
          const dd = document.createElement('dd');
          dd.textContent = v;
          return [dt, dd];
        }),
      );
      if (info.note) {
        el.note.hidden = false;
        el.note.textContent = info.note;
      } else {
        el.note.hidden = true;
      }
      el.panel.hidden = false;
    },

    hide() { el.panel.hidden = true; },
  };
}
