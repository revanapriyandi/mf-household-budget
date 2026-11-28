import { monthLength, summarize } from './book.js';
import { centsToInput, escapeHtml, formatDay, formatMoney, monthTitle, readAmount } from './format.js';
import { addCategory, addIncome, putLeftoverInSavings, removeCategory, removeIncome, renameHousehold, restoreSample, saveIncomeAmounts, savePlanned, setOpened } from './store.js';

function readPlanned(text) {
  const cleaned = String(text ?? '').trim().replace(/[$,\s]/g, '');
  if (cleaned === '0' || cleaned === '0.0' || cleaned === '0.00') return { cents: 0 };
  return readAmount(cleaned);
}

function lastDay(state) {
  return state.month + '-' + String(monthLength(state.month)).padStart(2, '0');
}

export function renderPlan(state, params) {
  const summary = summarize(state);
  const opened = formatDay(state.asOf);
  const end = lastDay(state);
  let assign = 'Every dollar of income is assigned.';
  if (summary.unassigned > 0) assign = formatMoney(summary.unassigned) + ' is not in an envelope yet.';
  if (summary.unassigned < 0) assign = 'Assigned is ' + formatMoney(-summary.unassigned) + ' past income. Lower an envelope or add a paycheck.';
  const leftover = summary.unassigned > 0 && summary.categories.some((cat) => cat.id === 'savings')
    ? '<button type="button" id="leftover">Put ' + formatMoney(summary.unassigned) + ' into savings</button>'
    : '';
  const error = state.formError ? '<p class="form-error" role="alert">' + escapeHtml(state.formError) + '</p>' : '<p class="form-error" role="alert"></p>';
  const confirming = params.get('confirm') === 'restore';
  const restoreBox = confirming
    ? '<div class="confirm-box"><p>Replace this browser\'s book with the November sample?</p><button type="button" id="restore-yes">Restore sample</button><a class="text-link" href="#/plan">Keep my changes</a></div>'
    : '<p><a class="text-link" href="#/plan?confirm=restore">Restore the November sample</a></p>';
  const incomeRows = state.income.map((row) => {
    const day = formatDay(row.date);
    return '<li class="plan-row"><span>' + escapeHtml(row.who) + ', ' + escapeHtml(row.kind) + '</span><span>' + day.label + '</span><label>Amount<input name="income-' + escapeHtml(row.id) + '" value="' + centsToInput(row.amount) + '" inputmode="decimal"></label><button type="button" data-drop-income="' + escapeHtml(row.id) + '">Remove</button></li>';
  }).join('');
  const envelopeRows = summary.categories.map((cat) => {
    return '<li class="plan-row"><span class="env-name">' + escapeHtml(cat.name) + '</span><span>Spent ' + formatMoney(cat.spent) + '</span><label>Planned<input name="planned-' + escapeHtml(cat.id) + '" value="' + centsToInput(cat.planned) + '" inputmode="decimal"></label><button type="button" data-drop-envelope="' + escapeHtml(cat.id) + '">Remove</button></li>';
  }).join('');
  return '<section class="panel"><h2>Household</h2><p class="lede">Sam and Riley are the two earners in this November sample. Rename the household and edit the paychecks to make the book yours. Changes stay in this browser.</p><form id="name-form" class="fields" autocomplete="off"><label>Household name<input id="household-name" name="household" maxlength="40" required value="' + escapeHtml(state.household) + '"></label><button type="submit">Rename household</button></form><form id="opened-form" class="fields" autocomplete="off"><label>Book opened<input name="asOf" type="date" required min="' + state.month + '-01" max="' + end + '" value="' + escapeHtml(state.asOf) + '"></label><button type="submit">Set opened date</button></form><p class="aside">Opened ' + opened.shortWeekday + ' ' + opened.label + '. Pace on the month page uses this day.</p></section><section class="panel"><h2>Income for ' + escapeHtml(monthTitle(state.month)) + '</h2><p class="assign">' + escapeHtml(assign) + '</p><form id="income-form" autocomplete="off"><ol class="plan-list">' + incomeRows + '</ol><div class="form-row"><button class="primary" type="submit">Save paychecks</button></div></form><form id="add-income" class="fields" autocomplete="off"><label>Date<input name="date" type="date" required min="' + state.month + '-01" max="' + end + '" value="' + escapeHtml(state.asOf) + '"></label><label>Who<input name="who" required maxlength="40"></label><label>Kind<input name="kind" value="Paycheck" maxlength="40"></label><label>Amount<input name="amount" inputmode="decimal" required placeholder="0.00"></label><button type="submit">Add a paycheck</button></form></section><section class="panel"><h2>Envelopes</h2><p class="lede">Each envelope is the amount set aside for that job this month.</p><form id="plan-form" autocomplete="off"><ol class="plan-list">' + envelopeRows + '</ol><div class="form-row"><button class="primary" type="submit">Save envelopes</button>' + leftover + '</div></form><form id="add-envelope" class="fields" autocomplete="off"><label>Envelope<input name="name" required maxlength="32"></label><label>Planned<input name="planned" inputmode="decimal" required placeholder="0.00"></label><button type="submit">Add an envelope</button></form>' + error + '</section><section class="panel"><h2>Sample</h2><p>Restore the November sample replaces every change stored in this browser.</p>' + restoreBox + '</section>';
}

export function bindPlan(screen, api) {
  screen.querySelector('#name-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const name = new FormData(event.target).get('household');
    api.commit((state) => renameHousehold(state, name));
  });
  screen.querySelector('#opened-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const iso = new FormData(event.target).get('asOf');
    api.commit((state) => setOpened(state, String(iso || '')));
  });
  screen.querySelector('#income-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(event.target);
    const amounts = {};
    for (const [key, value] of data.entries()) {
      if (!key.startsWith('income-')) continue;
      const parsed = readAmount(value);
      if (parsed.error) {
        api.commit((state) => ({ ...state, formError: parsed.error }));
        return;
      }
      amounts[key.slice(7)] = parsed.cents;
    }
    api.commit((state) => saveIncomeAmounts(state, amounts));
  });
  screen.querySelector('#add-income').addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(event.target);
    const amount = readAmount(data.get('amount'));
    if (amount.error) {
      api.commit((state) => ({ ...state, formError: amount.error }));
      return;
    }
    api.commit((state) => addIncome(state, {
      date: String(data.get('date') || ''),
      who: String(data.get('who') || ''),
      kind: String(data.get('kind') || 'Paycheck'),
      amount: amount.cents,
    }));
  });
  screen.querySelectorAll('[data-drop-income]').forEach((button) => {
    button.addEventListener('click', () => {
      api.commit((state) => removeIncome(state, button.getAttribute('data-drop-income')));
    });
  });
  screen.querySelector('#plan-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(event.target);
    const amounts = {};
    for (const [key, value] of data.entries()) {
      if (!key.startsWith('planned-')) continue;
      const parsed = readPlanned(value);
      if (parsed.error) {
        const id = key.slice(8);
        api.commit((state) => {
          const cat = state.categories.find((row) => row.id === id);
          const name = cat ? cat.name : 'An envelope';
          return { ...state, formError: name + ': ' + parsed.error };
        });
        return;
      }
      amounts[key.slice(8)] = parsed.cents;
    }
    api.commit((state) => savePlanned(state, amounts));
  });
  const leftover = screen.querySelector('#leftover');
  if (leftover) {
    leftover.addEventListener('click', () => {
      api.commit((state) => putLeftoverInSavings(state, summarize(state).unassigned));
    });
  }
  screen.querySelector('#add-envelope').addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(event.target);
    const planned = readPlanned(data.get('planned'));
    if (planned.error) {
      api.commit((state) => ({ ...state, formError: planned.error }));
      return;
    }
    api.commit((state) => addCategory(state, data.get('name'), planned.cents));
  });
  screen.querySelectorAll('[data-drop-envelope]').forEach((button) => {
    button.addEventListener('click', () => {
      api.commit((state) => removeCategory(state, button.getAttribute('data-drop-envelope')));
    });
  });
  const restoreYes = screen.querySelector('#restore-yes');
  if (restoreYes) {
    restoreYes.addEventListener('click', () => {
      api.replace(restoreSample());
      api.go('#/month');
    });
  }
}
