import { defaultDay, escapeHtml, formatMoney, goalSaved, parseDollars } from "./money.js";
import { addToGoal } from "./store.js";

export function renderGoals(root, book, _params, redraw) {
  const lead = book.goals[0];
  const leadSaved = lead ? goalSaved(book, lead) : 0;
  const cards = book.goals.map((goal) => {
    const saved = goalSaved(book, goal);
    const left = goal.target - saved;
    const width = goal.target > 0 ? Math.min(100, Math.round((saved / goal.target) * 100)) : 0;
    const status = left > 0 ? formatMoney(left) + " still to go" : "Reached";
    return `<article class="goal">
      <header>
        <h2>${escapeHtml(goal.name)}</h2>
        <p>${escapeHtml(goal.note)}</p>
      </header>
      <p class="goal-figure">${formatMoney(saved)} <span>of ${formatMoney(goal.target)}</span></p>
      <span class="track" aria-hidden="true"><span class="fill" style="width:${width}%"></span></span>
      <p class="hint">${status}</p>
      <form class="add-block" data-goal="${escapeHtml(goal.id)}">
        <label>Add from this month
          <input name="amount" type="text" inputmode="decimal" autocomplete="off">
        </label>
        <button class="primary" type="submit">Add to this goal</button>
        <p class="form-error" role="status"></p>
      </form>
    </article>`;
  }).join("");
  root.innerHTML = `
    <section class="goals">
      <div class="page-head">
        <div>
          <p class="kicker">${escapeHtml(book.monthLabel)}</p>
          <h1>${lead ? escapeHtml(lead.name) : "Goals"}</h1>
          <p class="pace">Money added here leaves the month as a savings transfer and raises the goal.</p>
        </div>
        <p class="hero-figure">${formatMoney(leadSaved)}</p>
      </div>
      <div class="goal-list">${cards}</div>
    </section>`;
  root.querySelectorAll("[data-goal]").forEach((form) => {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const cents = parseDollars(form.amount.value);
      const error = form.querySelector(".form-error");
      if (cents === null || cents <= 0) {
        error.textContent = "Use a dollar amount greater than zero.";
        return;
      }
      addToGoal(book, form.dataset.goal, cents, defaultDay(book.month));
      redraw(book);
    });
  });
}
