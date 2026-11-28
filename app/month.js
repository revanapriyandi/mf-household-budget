import { billStatus, pace, savingsRow, spendableCents, summarize } from './book.js';
import { barMarkup, escapeHtml, formatDay, formatMoney, monthName } from './format.js';

function daysClause(daysLeft, name) {
  if (daysLeft <= 0) return name + ' ends today.';
  if (daysLeft === 1) return 'One day remains in ' + name + '.';
  const words = [null, null, 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
  const word = words[daysLeft] || String(daysLeft);
  return word + ' days remain in ' + name + '.';
}

export function monthStory(state, summary) {
  const paceInfo = pace(state, summary);
  const name = monthName(state.month);
  const parts = [daysClause(paceInfo.daysLeft, name)];
  if (paceInfo.underPace > 0) {
    parts.push('Living costs are ' + formatMoney(paceInfo.underPace) + ' under a flat pace.');
  } else if (paceInfo.underPace < 0) {
    parts.push('Living costs are ' + formatMoney(-paceInfo.underPace) + ' over a flat pace.');
  } else {
    parts.push('Living costs match a flat pace.');
  }
  const open = summary.categories
    .filter((cat) => cat.id !== 'savings' && cat.left > 0)
    .sort((a, b) => b.left - a.left);
  if (open[0]) parts.push(open[0].name + ' has the most room left, ' + formatMoney(open[0].left) + '.');
  const overs = summary.categories.filter((cat) => cat.left < 0);
  if (overs.length) {
    parts.push(overs.map((cat) => cat.name + ' is ' + formatMoney(-cat.left) + ' over').join(', ') + '.');
  }
  const unpaid = billStatus(state).filter((bill) => !bill.paid);
  if (unpaid[0]) {
    const when = formatDay(unpaid[0].due);
    parts.push(unpaid[0].payee + ', ' + formatMoney(unpaid[0].amount) + ', is due ' + when.weekday + ' and is not paid.');
  }
  return parts.join(' ');
}

function envelopeRow(cat) {
  const over = cat.left < 0;
  const percent = cat.planned > 0 ? (cat.spent * 100) / cat.planned : (cat.spent > 0 ? 100 : 0);
  let leftLabel = formatMoney(Math.abs(cat.left)) + (over ? ' over' : ' left');
  if (cat.id === 'savings') {
    leftLabel = over
      ? formatMoney(-cat.left) + ' past plan'
      : formatMoney(cat.left) + ' to move';
  }
  const cls = 'envelope' + (over ? ' over' : '') + (cat.id === 'savings' ? ' is-savings' : '');
  return '<li class="' + cls + '"><span class="env-name">' + escapeHtml(cat.name) + '</span><span class="env-mid">' + formatMoney(cat.spent) + ' of ' + formatMoney(cat.planned) + '</span><span class="env-left">' + leftLabel + '</span>' + barMarkup(percent, over) + '</li>';
}

export function renderMonth(state) {
  const summary = summarize(state);
  const spendable = spendableCents(summary);
  const savings = savingsRow(summary);
  const story = monthStory(state, summary);
  const opened = formatDay(state.asOf);
  const used = summary.categories.filter((cat) => cat.id !== 'savings' && cat.planned > 0 && cat.left <= 0);
  const unpaid = billStatus(state).filter((bill) => !bill.paid);
  const billLink = unpaid[0]
    ? '<a href="#/bills">Pay ' + escapeHtml(unpaid[0].payee) + '</a>'
    : '<a href="#/bills">Bills</a>';
  const figureClass = spendable < 0 ? 'figure over' : 'figure';
  const savingsLine = savings
    ? formatMoney(Math.max(0, savings.left)) + ' still to set aside in savings.'
    : 'No savings envelope is set aside.';
  const usedLine = used.length
    ? '<p class="used">Used up: ' + used.map((cat) => escapeHtml(cat.name)).join(', ') + '.</p>'
    : '';
  return '<div class="month-grid"><section class="spend-panel" aria-labelledby="spend-heading"><p class="kicker" id="spend-heading">Left to spend</p><p class="' + figureClass + '">' + formatMoney(spendable) + '</p><p class="aside">' + savingsLine + '</p><p class="story">' + escapeHtml(story) + '</p><dl class="facts"><div><dt>Income</dt><dd>' + formatMoney(summary.income) + '</dd></div><div><dt>Out so far</dt><dd>' + formatMoney(summary.spent) + '</dd></div><div><dt>Opened</dt><dd>' + opened.shortWeekday + ' ' + opened.label + '</dd></div></dl>' + usedLine + '<p class="jumps"><a href="#/plan">Plan the envelopes</a><a href="#/ledger">Check the ledger</a>' + billLink + '<a href="#/goals">See the jars</a></p></section><section class="envelopes" aria-labelledby="env-heading"><h2 id="env-heading">Envelopes</h2><ol class="env-list">' + summary.categories.map(envelopeRow).join('') + '</ol></section></div>';
}

export function bindMonth() {}
