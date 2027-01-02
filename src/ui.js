const $ = id => document.getElementById(id);
const THEME_KEY = 'audio-memory.theme';

// Menü (oben links), Hell-/Dunkel-Umschalter (oben rechts) und Ansichtswechsel Scannen/Karten bearbeiten.
export function initUi({ onView }) {
  const root = document.documentElement;
  const menu = $('menu');
  const btn = $('menuBtn');

  function applyTheme(t) {
    root.dataset.theme = t;
    $('themeBtn').setAttribute('aria-label', t === 'dark' ? 'Zum hellen Modus wechseln' : 'Zum dunklen Modus wechseln');
  }
  applyTheme(root.dataset.theme === 'dark' ? 'dark' : 'light');

  $('themeBtn').addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try { localStorage.setItem(THEME_KEY, next); } catch (err) { /* kein Speicher */ }
  });

  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  if (mq.addEventListener) {
    mq.addEventListener('change', ev => {
      let stored = null;
      try { stored = localStorage.getItem(THEME_KEY); } catch (err) { /* kein Speicher */ }
      if (!stored) applyTheme(ev.matches ? 'dark' : 'light');
    });
  }

  function setMenu(open) {
    if (open) {
      const opt = $('sets').selectedOptions[0];
      $('menuSet').textContent = `Set: ${opt ? opt.textContent : 'keines'}`;
    }
    menu.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
  }

  btn.addEventListener('click', ev => {
    ev.stopPropagation();
    setMenu(menu.hidden);
  });
  document.addEventListener('click', ev => {
    if (!menu.hidden && !menu.contains(ev.target)) setMenu(false);
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') setMenu(false);
  });
  menu.addEventListener('click', ev => {
    if (ev.target.closest('button')) setMenu(false);
  });

  function showView(v) {
    $('viewScan').hidden = v !== 'scan';
    $('viewEdit').hidden = v !== 'edit';
    $('title').textContent = v === 'edit' ? 'Karten bearbeiten' : 'Audio-Memory';
    setMenu(false);
    window.scrollTo(0, 0);
    onView(v);
  }

  $('menuEdit').addEventListener('click', () => showView('edit'));
  $('backBtn').addEventListener('click', () => showView('scan'));
  $('menuImport').addEventListener('click', () => $('import').click());

  return { showView };
}
