import {
  dayText,
  escapeHtml,
  formatMoney,
  goalSaved,
  incomeCents,
  leftOfPay,
  paceSentence,
  plannedCents,
  spentCents,
  spentOn,
  unassignedCents,
} from "./money.js";

export function renderMonth(root, book) {
  const pay = incomeCents(book);
  const spent = spentCents(book);
  const left = leftOfPay(book);
  const free = unassignedCents(book);
  const savings = book.categories.find((row) => row.id === "savings");
  const savingsGap = savings ? savings.planned - spentOn(book, savings.id) : 0;
  const unpaid = book.bills.filter((bill) => !bill.paid).sort((a, b) => a.day - b.day);
  const groups = [
    ["Committed", "These leave on a date.", "committed"],
    ["Week to week", "These you can still steer.", "week"],
  ];
  const groupHtml = groups.map(([title, hint, kind]) => {
    const rows = book.categories.filter((row) => row.kind === kind).map((category) => envelopeRow(book, category)).join("");
    return `<section class="group"><h2>${title}</h2><p class="hint">${hint}</p><div class="envelopes">${rows}</div></section>`;
  }).join("");
  const billHtml = unpaid.length
    ? unpaid.map((bill) => `<li><a href="#/bills"><span>${escapeHtml(bill.name)}<small>${escapeHtml(dayText(book.month, bill.day))}</small></span><strong>${formatMoney(bill.cents)}</strong></a></li>`).join("")
    : `<li class="quiet-line">Nothing unpaid before the month ends.</li>`;
  const goalHtml = book.goals.map((goal) => {
    const saved = goalSaved(book, goal);
    const width = goal.target > 0 ? Math.min(100, Math.round((saved / goal.target) * 100)) : 0;
    return `<li><a href="#/goals"><span>${escapeHtml(goal.name)}</span><strong>${formatMoney(saved)} <span>of ${formatMoney(goal.target)}</span></strong><span class="track" aria-hidden="true"><span class="fill" style="width:${width}%"></span></span></a></li>`;
  }).join("");
  const freeClass = free < 0 ? "over" : "";
  const gapClass = savingsGap > 0 ? "" : "met";
  root.innerHTML = `
    <section class="month">
      <div class="month-head">
        <div>
          <p class="kicker">${escapeHtml(book.monthLabel)}, ${escapeHtml(book.people)}</p>
          <h1>Left of this month's pay</h1>
          <p class="pace">${escapeHtml(paceSentence(book))}</p>
        </div>
        <p class="hero-figure">${formatMoney(left)}</p>
      </div>
      <ul class="facts">
        <li><span>Pay received</span><strong>${formatMoney(pay)}</strong></li>
        <li><span>Spent</span><strong>${formatMoney(spent)}</strong></li>
        <li><a href="#/plan"><span>Still no job</span><strong class="${freeClass}">${formatMoney(free)}</strong></a></li>
        <li><a href="#/goals"><span>Savings gap</span><strong class="${gapClass}">${formatMoney(Math.max(0, savingsGap))}</strong></a></li>
      </ul>
      <p class="reconcile">Planned ${formatMoney(plannedCents(book))}. Spent ${formatMoney(spent)}. The figure above is pay minus what has already left the account.</p>
      <div class="split">
        <div>${groupHtml}</div>
        <aside>
          <section class="rail">
            <h2>Before the month ends</h2>
            <ul class="due-list">${billHtml}</ul>
          </section>
          <section class="rail">
            <h2>Goals</h2>
            <ul class="goal-mini">${goalHtml}</ul>
          </section>
        </aside>
      </div>
    </section>`;
}

function envelopeRow(book, category) {
  const spent = spentOn(book, category.id);
  const left = category.planned - spent;
  const over = left < 0;
  const width = category.planned > 0 ? Math.min(100, Math.round((spent / category.planned) * 100)) : spent > 0 ? 100 : 0;
  const status = over ? `over by ${formatMoney(Math.abs(left))}` : `${formatMoney(left)} left`;
  return `<a class="envelope" href="#/ledger?cat=${encodeURIComponent(category.id)}">
    <span class="name">${escapeHtml(category.name)}</span>
    <span class="track" aria-hidden="true"><span class="fill${over ? " over" : ""}" style="width:${width}%"></span></span>
    <span class="spent-of">${formatMoney(spent)} of ${formatMoney(category.planned)}</span>
    <span class="left${over ? " over" : ""}">${status}</span>
  </a>`;
}
