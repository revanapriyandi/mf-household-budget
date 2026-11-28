import { monthTitle } from './format.js';
import { loadBook, saveBook } from './store.js';

const views = {
  month: () => import('./month.js'),
  plan: () => import('./plan.js'),
  ledger: () => import('./ledger.js'),
  bills: () => import('./bills.js'),
  goals: () => import('./goals.js'),
};

const viewFns = {
  month: ['renderMonth', 'bindMonth'],
  plan: ['renderPlan', 'bindPlan'],
  ledger: ['renderLedger', 'bindLedger'],
  bills: ['renderBills', 'bindBills'],
  goals: ['renderGoals', 'bindGoals'],
};

const loaded = loadBook();
let state = loaded.state;
let notice = loaded.notice;
let renderToken = 0;
let shownOn = '';

function parseRoute() {
  const raw = location.hash.replace(/^#\/?/, '') || 'month';
  const [path, query = ''] = raw.split('?');
  const name = Object.prototype.hasOwnProperty.call(views, path) ? path : 'month';
  return { name, params: new URLSearchParams(query) };
}

function rememberFocus(screen) {
  const active = document.activeElement;
  if (!active || !active.id || !screen.contains(active)) return null;
  return { id: active.id, start: active.selectionStart, end: active.selectionEnd };
}

function restoreFocus(snapshot, route) {
  if (snapshot) {
    const el = document.getElementById(snapshot.id);
    if (!el) return;
    el.focus();
    if (typeof snapshot.start === 'number' && el.setSelectionRange) {
      try { el.setSelectionRange(snapshot.start, snapshot.end); } catch { /* date inputs */ }
    }
    return;
  }
  if (route.name === 'ledger' && route.params.get('edit')) {
    const payee = document.getElementById('line-payee');
    if (payee) payee.focus();
  }
}

function paintChrome(route) {
  document.querySelector('#household').textContent = state.household || 'Household';
  document.querySelector('#month-label').textContent = monthTitle(state.month || '2026-11');
  document.title = (state.household || 'Household') + ' household book';
  document.querySelectorAll('[data-nav]').forEach((link) => {
    const on = link.getAttribute('data-nav') === route.name;
    if (on) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  const note = document.querySelector('#notice');
  if (notice) {
    note.hidden = false;
    note.textContent = notice;
  } else {
    note.hidden = true;
    note.textContent = '';
  }
}

async function renderScreen() {
  const route = parseRoute();
  const token = ++renderToken;
  if (shownOn && shownOn !== route.name) state = { ...state, formError: '' };
  shownOn = route.name;
  const screen = document.querySelector('#screen');
  const focus = rememberFocus(screen);
  const [renderName, bindName] = viewFns[route.name];
  let mod;
  try {
    mod = await views[route.name]();
    if (token !== renderToken) return;
    screen.innerHTML = mod[renderName](state, route.params);
  } catch {
    if (token !== renderToken) return;
    screen.innerHTML = '<p class="empty">This page did not open. <a href="#/month">Return to the month</a>.</p>';
    paintChrome(route);
    return;
  }
  const api = {
    params: route.params,
    commit(mutator) {
      state = mutator(state);
      saveBook(state);
      renderScreen();
      return state;
    },
    replace(next) {
      state = next;
      saveBook(state);
    },
    go(hash) {
      if (location.hash === hash) renderScreen();
      else location.hash = hash;
    },
  };
  mod[bindName](screen, api);
  paintChrome(route);
  restoreFocus(focus, route);
}

function boot() {
  window.addEventListener('hashchange', () => { renderScreen(); });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const route = parseRoute();
    if (route.params.get('edit') || route.params.get('confirm') || route.params.get('q')) {
      location.hash = '#/' + route.name;
    }
  });
  if (!location.hash || location.hash === '#') location.hash = '#/month';
  else renderScreen();
}

boot();
