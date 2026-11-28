import { billStatus, categoryById, monthLength } from './book.js';
import { categoryOptions, escapeHtml, formatDay, formatMoney, readAmount } from './format.js';
import { addBill, removeBill, toggleBill } from './store.js';

function lastDay(state) {
  return state.month + '-' + String(monthLength(state.month)).padStart(2, '0');
}

export function renderBills(state, params) {
  const bills = billStatus(state);
  const unpaid = bills.filter((bill) => !bill.paid);
  const paid = bills.filter((bill) => bill.paid);
  const confirm = params.get('confirm') || '';
  const error = state.formError ? '<p class="form-error" role="alert">' + escapeHtml(state.formError) + '</p>' : '<p class="form-error" role="alert"></p>';
  const unpaidHtml = unpaid.length
    ? '<ol class="bills">' + unpaid.map((bill) => billRow(state, bill, confirm)).join('') + '</ol>'
    : '<p class="empty">Every bill in the book is paid.</p>';
  const paidHtml = paid.length
    ? '<ol class="bills">' + paid.map((bill) => billRow(state, bill, confirm)).join('') + '</ol>'
    : '<p class="empty">No paid bills yet. Mark one paid and it lands in the ledger.</p>';
  return '<section class="panel"><h2>Not paid</h2><p class="lede">Marking a bill paid writes a line in the ledger on its due date, in its envelope.</p>' + unpaidHtml + '</section><section class="panel"><h2>Paid</h2>' + paidHtml + '</section><section class="panel"><h2>Add a bill</h2><form id="bill-form" class="fields" autocomplete="off"><label>Due<input name="due" type="date" required min="' + state.month + '-01" max="' + lastDay(state) + '" value="' + escapeHtml(state.asOf) + '"></label><label>Name<input name="name" required maxlength="40"></label><label>Payee<input name="payee" required maxlength="60"></label><label>Envelope<select name="categoryId">' + categoryOptions(state.categories, 'internet') + '</select></label><label>Amount<input name="amount" inputmode="decimal" required placeholder="0.00"></label><button class="primary" type="submit">Add this bill</button></form>' + error + '</section>';
}

function billRow(state, bill, confirm) {
  const day = formatDay(bill.due);
  const cat = categoryById(state, bill.categoryId);
  const envelope = cat ? cat.name : 'Missing envelope';
  const action = bill.paid
    ? '<button type="button" data-toggle-bill="' + escapeHtml(bill.id) + '">Mark not paid</button>'
    : '<button class="primary" type="button" data-toggle-bill="' + escapeHtml(bill.id) + '">Mark paid</button>';
  const drop = confirm === bill.id
    ? '<span class="confirm-copy">Drop this bill?</span><button type="button" data-drop-bill="' + escapeHtml(bill.id) + '">Yes, drop it</button><a class="text-link" href="#/bills">Keep</a>'
    : '<a class="text-link" href="#/bills?confirm=' + encodeURIComponent(bill.id) + '">Drop</a>';
  return '<li class="bill"><div><time datetime="' + bill.due + '">' + day.shortWeekday + ' ' + day.label + '</time><strong>' + escapeHtml(bill.name) + '</strong><span>' + escapeHtml(bill.payee) + '</span></div><div class="bill-meta"><span>' + formatMoney(bill.amount) + '</span><span>' + escapeHtml(envelope) + '</span></div><div class="line-actions">' + action + drop + '</div></li>';
}

export function bindBills(screen, api) {
  screen.querySelectorAll('[data-toggle-bill]').forEach((button) => {
    button.addEventListener('click', () => {
      api.commit((state) => toggleBill(state, button.getAttribute('data-toggle-bill')));
    });
  });
  screen.querySelectorAll('[data-drop-bill]').forEach((button) => {
    button.addEventListener('click', () => {
      api.commit((state) => removeBill(state, button.getAttribute('data-drop-bill')));
      api.go('#/bills');
    });
  });
  screen.querySelector('#bill-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(event.target);
    const amount = readAmount(data.get('amount'));
    if (amount.error) {
      api.commit((state) => ({ ...state, formError: amount.error }));
      return;
    }
    api.commit((state) => addBill(state, {
      due: String(data.get('due') || ''),
      name: String(data.get('name') || ''),
      payee: String(data.get('payee') || ''),
      categoryId: String(data.get('categoryId') || ''),
      amount: amount.cents,
    }));
  });
}
