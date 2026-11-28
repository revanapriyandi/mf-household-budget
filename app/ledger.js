import { categoryById, monthLength } from './book.js';
import { categoryOptions, centsToInput, escapeHtml, formatDay, formatMoney, readAmount } from './format.js';
import { addTransaction, removeTransaction, updateTransaction } from './store.js';

function ledgerHash(params) {
  const query = new URLSearchParams();
  if (params.category) query.set('category', params.category);
  if (params.q) query.set('q', params.q);
  if (params.sort === 'new') query.set('sort', 'new');
  if (params.edit) query.set('edit', params.edit);
  if (params.confirm) query.set('confirm', params.confirm);
  const text = query.toString();
  return '#/ledger' + (text ? '?' + text : '');
}

function readParams(params) {
  return {
    category: params.get('category') || '',
    q: params.get('q') || '',
    sort: params.get('sort') === 'new' ? 'new' : 'old',
    edit: params.get('edit') || '',
    confirm: params.get('confirm') || '',
  };
}

export function renderLedger(state, params) {
  const route = readParams(params);
  const editing = state.transactions.find((row) => row.id === route.edit) || null;
  const needle = route.q.trim().toLowerCase();
  const rows = state.transactions.filter((row) => {
    if (route.category && row.categoryId !== route.category) return false;
    if (!needle) return true;
    const cat = categoryById(state, row.categoryId);
    const hay = (row.payee + ' ' + (row.note || '') + ' ' + (cat ? cat.name : '')).toLowerCase();
    return hay.includes(needle);
  }).sort((a, b) => {
    const cmp = a.date.localeCompare(b.date) || a.id.localeCompare(b.id);
    return route.sort === 'new' ? -cmp : cmp;
  });
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  const end = state.month + '-' + String(monthLength(state.month)).padStart(2, '0');
  const dateValue = editing ? editing.date : state.asOf;
  const payeeValue = editing ? editing.payee : '';
  const noteValue = editing ? editing.note : '';
  const amountValue = editing ? centsToInput(editing.amount) : '';
  const categoryValue = editing ? editing.categoryId : (route.category || (state.categories[0] ? state.categories[0].id : ''));
  const heading = editing ? 'Edit this line' : 'Add a line';
  const submit = editing ? 'Save this line' : 'Add this line';
  const error = state.formError ? '<p class="form-error" role="alert">' + escapeHtml(state.formError) + '</p>' : '<p class="form-error" role="alert"></p>';
  const cancel = editing ? '<a class="text-link" href="' + ledgerHash({ ...route, edit: '' }) + '">Cancel edit</a>' : '';
  const payees = [...new Set(state.transactions.map((row) => row.payee))].sort();
  const datalist = '<datalist id="payees">' + payees.map((name) => '<option value="' + escapeHtml(name) + '"></option>').join('') + '</datalist>';
  const filterAll = route.category ? '' : ' selected';
  const sortLabel = route.sort === 'new' ? 'Oldest first' : 'Newest first';
  const countLabel = rows.length === 1 ? '1 line' : rows.length + ' lines';
  const empty = rows.length === 0
    ? '<p class="empty">No lines match. Clear the filter or add a line.</p>'
    : '';
  const list = rows.map((row) => lineMarkup(state, row, route)).join('');
  return '<form id="line-form" class="panel" autocomplete="off"><h2>' + heading + '</h2><div class="fields"><label>Date<input id="line-date" name="date" type="date" required min="' + state.month + '-01" max="' + end + '" value="' + escapeHtml(dateValue) + '"></label><label>Payee<input id="line-payee" name="payee" required maxlength="60" list="payees" value="' + escapeHtml(payeeValue) + '"></label><label>Envelope<select id="line-category" name="categoryId">' + categoryOptions(state.categories, categoryValue) + '</select></label><label>Amount<input id="line-amount" name="amount" inputmode="decimal" required value="' + escapeHtml(amountValue) + '" placeholder="0.00"></label><label>Note<input id="line-note" name="note" maxlength="80" value="' + escapeHtml(noteValue) + '"></label></div><div class="form-row"><button class="primary" type="submit">' + submit + '</button>' + cancel + '</div>' + error + datalist + (editing ? '<input type="hidden" name="id" value="' + escapeHtml(editing.id) + '">' : '') + '</form><form id="filter-form" class="filters" role="search" autocomplete="off"><label>Show<select id="category-filter">' + '<option value=""' + filterAll + '>All envelopes</option>' + categoryOptions(state.categories, route.category) + '</select></label><label>Find<input id="search" type="search" value="' + escapeHtml(route.q) + '" placeholder="Payee or note"></label><button type="button" id="sort-toggle">' + sortLabel + '</button></form><p class="result" aria-live="polite">' + countLabel + ', ' + formatMoney(total) + '</p>' + empty + '<ol class="lines">' + list + '</ol>';
}

function lineMarkup(state, row, route) {
  const cat = categoryById(state, row.categoryId);
  const day = formatDay(row.date);
  const editing = route.edit === row.id ? ' is-editing' : '';
  const actions = route.confirm === row.id
    ? '<div class="line-actions"><span class="confirm-copy">Remove this line?</span><button type="button" data-remove="' + escapeHtml(row.id) + '">Yes, remove</button><a class="text-link" href="' + ledgerHash({ ...route, confirm: '' }) + '">Keep</a></div>'
    : '<div class="line-actions"><a class="text-link" href="' + ledgerHash({ ...route, edit: row.id, confirm: '' }) + '">Edit</a><a class="text-link" href="' + ledgerHash({ ...route, confirm: row.id, edit: '' }) + '">Remove</a></div>';
  return '<li class="line' + editing + '"><time datetime="' + row.date + '">' + day.label + '</time><span class="payee">' + escapeHtml(row.payee) + '</span><span class="cat">' + escapeHtml(cat ? cat.name : 'Missing envelope') + '</span><span class="note">' + escapeHtml(row.note || '') + '</span><span class="amt">' + formatMoney(row.amount) + '</span>' + actions + '</li>';
}

export function bindLedger(screen, api) {
  const route = readParams(api.params);
  const form = screen.querySelector('#line-form');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const amount = readAmount(data.get('amount'));
    if (amount.error) {
      api.commit((state) => ({ ...state, formError: amount.error }));
      return;
    }
    const draft = {
      date: String(data.get('date') || ''),
      payee: String(data.get('payee') || ''),
      categoryId: String(data.get('categoryId') || ''),
      amount: amount.cents,
      note: String(data.get('note') || ''),
    };
    const id = String(data.get('id') || '');
    const next = api.commit((state) => (id ? updateTransaction(state, id, draft) : addTransaction(state, draft)));
    if (!next.formError) api.go(ledgerHash({ ...route, edit: '', confirm: '' }));
  });
  screen.querySelector('#filter-form').addEventListener('submit', (event) => {
    event.preventDefault();
  });
  screen.querySelector('#category-filter').addEventListener('change', (event) => {
    api.go(ledgerHash({ ...route, category: event.target.value, edit: '', confirm: '' }));
  });
  screen.querySelector('#search').addEventListener('input', (event) => {
    api.go(ledgerHash({ ...route, q: event.target.value }));
  });
  screen.querySelector('#sort-toggle').addEventListener('click', () => {
    api.go(ledgerHash({ ...route, sort: route.sort === 'new' ? 'old' : 'new' }));
  });
  screen.querySelectorAll('[data-remove]').forEach((button) => {
    button.addEventListener('click', () => {
      const id = button.getAttribute('data-remove');
      api.commit((state) => removeTransaction(state, id));
      api.go(ledgerHash({ ...route, confirm: '', edit: route.edit === id ? '' : route.edit }));
    });
  });
}
