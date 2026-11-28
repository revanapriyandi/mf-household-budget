import {
  dayText,
  dollarsInput,
  escapeHtml,
  formatMoney,
  incomeCents,
  parseDollars,
  plannedCents,
  spentOn,
  unassignedCents,
} from "./money.js";
import { addCategory, removeCategory, setCategoryName, setPayAmount, setPayName, setPlannedAmount } from "./store.js";

export function renderPlan(root, book, _params, redraw) {
  const free = unassignedCents(book);
  const payRows = book.transactions
    .filter((row) => row.flow === "in")
    .sort((a, b) => a.day - b.day || a.id.localeCompare(b.id));
  root.innerHTML = `
    <section class="plan">
      <div class="page-head">
        <div>
          <p class="kicker">${escapeHtml(book.monthLabel)}</p>
          <h1>Still no job</h1>
          <p class="pace">Give every dollar of pay an envelope. What is left here has not been given one.</p>
        </div>
        <p class="hero-figure${free < 0 ? " over" : ""}" id="unassigned">${formatMoney(free)}</p>
      </div>
      <p class="reconcile" id="plan-totals">Pay ${formatMoney(incomeCents(book))}. Assigned ${formatMoney(plannedCents(book))}.</p>
      <section>
        <h2>Pay</h2>
        <div class="edit-list" id="pay-list">
          ${payRows.map((row) => `
            <label class="edit-row pay-row">
              <span class="when">${escapeHtml(dayText(book.month, row.day))}</span>
              <span class="edit-label">Name</span>
              <input type="text" data-pay-name="${escapeHtml(row.id)}" value="${escapeHtml(row.payee)}" autocomplete="off">
              <span class="edit-label">Amount</span>
              <input type="text" inputmode="decimal" data-pay-amount="${escapeHtml(row.id)}" value="${dollarsInput(row.cents)}" autocomplete="off">
              <span class="kept" role="status"></span>
            </label>`).join("")}
        </div>
      </section>
      ${groupEditor(book, "Committed", "committed")}
      ${groupEditor(book, "Week to week", "week")}
      <form class="add-block" id="add-envelope">
        <h2>Add an envelope</h2>
        <label>Name <input type="text" name="name" autocomplete="off" required></label>
        <label>Planned <input type="text" name="planned" inputmode="decimal" value="0.00" autocomplete="off" required></label>
        <button class="primary" type="submit">Add the envelope</button>
        <p class="form-error" id="add-envelope-error" role="status"></p>
      </form>
    </section>`;

  const figure = root.querySelector("#unassigned");
  const totals = root.querySelector("#plan-totals");
  const refresh = () => {
    const next = unassignedCents(book);
    figure.textContent = formatMoney(next);
    figure.classList.toggle("over", next < 0);
    totals.textContent = "Pay " + formatMoney(incomeCents(book)) + ". Assigned " + formatMoney(plannedCents(book)) + ".";
  };
  root.querySelectorAll("[data-pay-name]").forEach((input) => {
      input.addEventListener("change", () => {
      if (!input.value.trim()) {
        markKept(input, "Name it");
        return;
      }
      setPayName(book, input.dataset.payName, input.value);
      markKept(input, "Kept");
    });
  });
  root.querySelectorAll("[data-pay-amount]").forEach((input) => {
    input.addEventListener("change", () => {
      const cents = parseDollars(input.value);
      if (cents === null) {
        markKept(input, "Use dollars and cents");
        return;
      }
      setPayAmount(book, input.dataset.payAmount, cents);
      input.value = dollarsInput(cents);
      markKept(input, "Kept");
      refresh();
    });
  });
  root.querySelectorAll("[data-cat-name]").forEach((input) => {
    input.addEventListener("change", () => {
      if (!input.value.trim()) {
        markKept(input, "Name it");
        return;
      }
      setCategoryName(book, input.dataset.catName, input.value);
      markKept(input, "Kept");
    });
  });
  root.querySelectorAll("[data-cat-planned]").forEach((input) => {
    input.addEventListener("change", () => {
      const cents = parseDollars(input.value);
      if (cents === null) {
        markKept(input, "Use dollars and cents");
        return;
      }
      setPlannedAmount(book, input.dataset.catPlanned, cents);
      input.value = dollarsInput(cents);
      markKept(input, "Kept");
      refresh();
    });
  });
  root.querySelectorAll("[data-remove]").forEach((button) => {
    button.addEventListener("click", () => {
      removeCategory(book, button.dataset.remove);
      redraw(book);
    });
  });
  root.querySelector("#add-envelope").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const error = root.querySelector("#add-envelope-error");
    const name = form.name.value.trim();
    const planned = parseDollars(form.planned.value);
    if (!name) {
      error.textContent = "Name the envelope.";
      return;
    }
    if (planned === null) {
      error.textContent = "Use dollars and cents for the planned amount.";
      return;
    }
    addCategory(book, name, planned);
    redraw(book);
  });
}

function groupEditor(book, title, kind) {
  const rows = book.categories.filter((category) => category.kind === kind).map((category) => {
    const spent = spentOn(book, category.id);
    const removable = spent === 0 && !book.bills.some((bill) => bill.category === category.id);
    return `<div class="edit-row">
      <label><span class="edit-label">Envelope</span><input type="text" data-cat-name="${escapeHtml(category.id)}" value="${escapeHtml(category.name)}" autocomplete="off"></label>
      <label><span class="edit-label">Planned</span><input type="text" inputmode="decimal" data-cat-planned="${escapeHtml(category.id)}" value="${dollarsInput(category.planned)}" autocomplete="off"></label>
      <span class="spent-note">${formatMoney(spent)} spent</span>
      <span class="kept" role="status"></span>
      ${removable ? `<button type="button" class="quiet" data-remove="${escapeHtml(category.id)}">Remove</button>` : ""}
    </div>`;
  }).join("");
  return `<section><h2>${title}</h2><div class="edit-list">${rows}</div></section>`;
}

function markKept(input, text) {
  const row = input.closest(".edit-row");
  const slot = row && row.querySelector(".kept");
  if (slot) slot.textContent = text;
}
