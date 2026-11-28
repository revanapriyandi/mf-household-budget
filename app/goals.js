import { goalBalances } from './book.js';
import { barMarkup, escapeHtml, formatMoney, readAmount } from './format.js';
import { addGoal, contribute, removeGoal } from './store.js';

export function renderGoals(state, params) {
  const goals = goalBalances(state).sort((a, b) => b.target - a.target || a.name.localeCompare(b.name));
  const confirm = params.get('confirm') || '';
  const error = state.formError ? '<p class="form-error" role="alert">' + escapeHtml(state.formError) + '</p>' : '<p class="form-error" role="alert"></p>';
  if (!goals.length) {
    return '<section class="panel"><h2>Jars</h2><p class="empty">No jars yet. Name one below and set the amount you are aiming for.</p>' + addForm() + error + '</section>';
  }
  const [lead, ...rest] = goals;
  const pair = rest.length ? '<div class="jar-pair">' + rest.map((goal) => jarMarkup(goal, false, confirm)).join('') + '</div>' : '';
  return '<section class="jars"><p class="lede">Adding to a jar writes a savings line, dated the day the book was opened.</p>' + jarMarkup(lead, true, confirm) + pair + '<section class="panel"><h2>Add a jar</h2>' + addForm() + error + '</section></section>';
}

function jarMarkup(goal, lead, confirm) {
  const over = goal.now > goal.target;
  const width = goal.target > 0 ? Math.min(100, (goal.now * 100) / goal.target) : 0;
  let status = formatMoney(Math.max(0, goal.left)) + ' still to reach.';
  if (goal.left === 0) status = 'This jar is at its target.';
  if (goal.left < 0) status = formatMoney(-goal.left) + ' past the target.';
  const buttonClass = lead ? ' class="primary"' : '';
  const drop = confirm === goal.id
    ? '<span class="confirm-copy">Remove this jar?</span><button type="button" data-drop-goal="' + escapeHtml(goal.id) + '">Yes, remove</button><a class="text-link" href="#/goals">Keep</a>'
    : '<a class="text-link" href="#/goals?confirm=' + encodeURIComponent(goal.id) + '">Remove jar</a>';
  return '<article class="' + (lead ? 'jar jar-main' : 'jar') + '"><h2>' + escapeHtml(goal.name) + '</h2><p>' + escapeHtml(goal.detail) + '</p><p class="jar-figure">' + formatMoney(goal.now) + ' <span>of ' + formatMoney(goal.target) + '</span></p>' + barMarkup(width, over) + '<p class="aside">' + goal.percent + '% of the target. ' + status + '</p><form class="jar-form fields" data-goal="' + escapeHtml(goal.id) + '" autocomplete="off"><label>Amount to add<input name="amount" inputmode="decimal" placeholder="0.00"></label><button' + buttonClass + ' type="submit">Add to this jar</button></form><p class="form-row">' + drop + '</p></article>';
}

function addForm() {
  return '<form id="goal-form" class="fields" autocomplete="off"><label>Name<input name="name" required maxlength="40"></label><label>Target<input name="target" inputmode="decimal" required placeholder="0.00"></label><label>Already saved<input name="saved" inputmode="decimal" placeholder="0.00"></label><label>What it is for<input name="detail" maxlength="120"></label><button type="submit">Add this jar</button></form>';
}

export function bindGoals(screen, api) {
  screen.querySelectorAll('.jar-form').forEach((form) => {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const amount = readAmount(new FormData(form).get('amount'));
      if (amount.error) {
        api.commit((state) => ({ ...state, formError: amount.error }));
        return;
      }
      api.commit((state) => contribute(state, form.getAttribute('data-goal'), amount.cents));
    });
  });
  screen.querySelectorAll('[data-drop-goal]').forEach((button) => {
    button.addEventListener('click', () => {
      api.commit((state) => removeGoal(state, button.getAttribute('data-drop-goal')));
      api.go('#/goals');
    });
  });
  const form = screen.querySelector('#goal-form');
  if (!form) return;
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const target = readAmount(data.get('target'));
    if (target.error) {
      api.commit((state) => ({ ...state, formError: 'Target: ' + target.error }));
      return;
    }
    const savedText = String(data.get('saved') || '').trim();
    let saved = 0;
    if (savedText) {
      const parsed = readAmount(savedText);
      if (parsed.error) {
        api.commit((state) => ({ ...state, formError: 'Already saved: ' + parsed.error }));
        return;
      }
      saved = parsed.cents;
    }
    api.commit((state) => addGoal(state, {
      name: data.get('name'),
      target: target.cents,
      saved,
      detail: data.get('detail'),
    }));
  });
}
