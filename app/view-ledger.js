import {
  categoryName,
  dayText,
  defaultDay,
  dollarsInput,
  escapeHtml,
  formatMoney,
  monthParts,
  parseDollars,
} from "./money.js";
import { addTransaction, removeTransaction, updateTransaction } from "./store.js";

export function renderLedger(root, book, params, redraw) {
  const state = {
    cat: params.get("cat") || "",
    flow: params.get("flow") || "",
    q: "",
    editing: null,
    confirming: null,
    open: false,
  };
  const categoryOptions = [`<option value="pay">Pay</option>`]
    .concat(book.categories.map((category) => `<option value="${escapeHtml(category.id)}">${escapeHtml(category.name)}</option>`))
    .join("");
  const options = `<option value="">Every envelope</option>` + categoryOptions;
  root.innerHTML = `
    <section class="ledger">
      <div class="page-head">
        <div>
          <p class="kicker" id="ledger-kicker"></p>
          <h1 id="ledger-title">Ledger</h1>
        </div>
        <p class="hero-figure" id="ledger-total"></p>
      </div>
      <div class="filters">
        <label>Envelope
          <select id="filter-cat">${options}</select>
        </label>
        <label>Direction
          <select id="filter-flow">
            <option value="">In and out</option>
            <option value="out">Money out</option>
            <option value="in">Money in</option>
          </select>
        </label>
        <label>Search
          <input id="filter-q" type="search" placeholder="Payee or note" autocomplete="off">
        </label>
        <button type="button" class="quiet" id="clear-filters">Show all</button>
        <button type="button" class="primary" id="add-toggle">Add a line</button>
      </div>
      <form class="add-block" id="line-form" hidden>
        <h2 id="form-title">Add a line</h2>
        <label>Day <input name="day" type="text" inputmode="numeric" autocomplete="off" required></label>
        <label>Payee <input name="payee" type="text" autocomplete="off" required></label>
        <label>Envelope <select name="category">${categoryOptions}</select></label>
        <label>Amount <input name="amount" type="text" inputmode="decimal" autocomplete="off" required></label>
        <label class="wide">Note <input name="note" type="text" autocomplete="off"></label>
        <div class="form-actions">
          <button class="primary" type="submit">Save the line</button>
          <button class="quiet" type="button" id="cancel-line">Cancel</button>
        </div>
        <p class="form-error" id="line-error" role="status"></p>
      </form>
      <ul class="lines" id="lines"></ul>
    </section>`;
  const catSelect = root.querySelector("#filter-cat");
  const flowSelect = root.querySelector("#filter-flow");
  catSelect.value = state.cat;
  flowSelect.value = state.flow;
  const form = root.querySelector("#line-form");
  const list = root.querySelector("#lines");

  function matching() {
    const query = state.q.trim().toLowerCase();
    return book.transactions.filter((row) => {
      if (state.cat && row.category !== state.cat) return false;
      if (state.flow && row.flow !== state.flow) return false;
      if (!query) return true;
      const blob = (row.payee + " " + row.note + " " + categoryName(book, row.category)).toLowerCase();
      return blob.includes(query);
    }).sort((a, b) => a.day - b.day || a.id.localeCompare(b.id));
  }

  function paint() {
    const rows = matching();
    const moneyIn = rows.filter((row) => row.flow === "in").reduce((sum, row) => sum + row.cents, 0);
    const moneyOut = rows.filter((row) => row.flow === "out").reduce((sum, row) => sum + row.cents, 0);
    const title = state.cat ? categoryName(book, state.cat) : "Every line";
    const count = rows.length + " " + (rows.length === 1 ? "line" : "lines");
    let caption = count + " in and out, net";
    let figure = moneyIn - moneyOut;
    if (moneyOut > 0 && moneyIn === 0) {
      caption = count + " out";
      figure = moneyOut;
    } else if (moneyIn > 0 && moneyOut === 0) {
      caption = count + " in";
      figure = moneyIn;
    }
    root.querySelector("#ledger-title").textContent = title;
    root.querySelector("#ledger-kicker").textContent = caption;
    root.querySelector("#ledger-total").textContent = formatMoney(figure);
    if (!rows.length) {
      list.innerHTML = `<li class="empty-lines">No lines match. Show all, or add one.</li>`;
      return;
    }
    list.innerHTML = rows.map((row) => {
      if (state.editing === row.id) return editRow(book, row);
      const sign = row.flow === "in" ? "+" : "−";
      return `<li class="line">
        <span class="when">${escapeHtml(dayText(book.month, row.day))}</span>
        <span class="payee">${escapeHtml(row.payee)}${row.note ? `<small>${escapeHtml(row.note)}</small>` : ""}</span>
        <span class="env">${escapeHtml(categoryName(book, row.category))}</span>
        <span class="amt ${row.flow}">${sign}${formatMoney(row.cents)}</span>
        <button type="button" class="quiet" data-edit="${escapeHtml(row.id)}">Edit</button>
        <button type="button" class="quiet danger" data-remove="${escapeHtml(row.id)}">${state.confirming === row.id ? "Confirm remove" : "Remove"}</button>
      </li>`;
    }).join("");
  }

  function syncHash() {
    const next = new URLSearchParams();
    if (catSelect.value) next.set("cat", catSelect.value);
    if (flowSelect.value) next.set("flow", flowSelect.value);
    const hash = "#/ledger" + (next.toString() ? "?" + next.toString() : "");
    if (location.hash !== hash) location.hash = hash;
    else paint();
  }

  catSelect.addEventListener("change", () => {
    state.cat = catSelect.value;
    syncHash();
  });
  flowSelect.addEventListener("change", () => {
    state.flow = flowSelect.value;
    syncHash();
  });
  root.querySelector("#filter-q").addEventListener("input", (event) => {
    state.q = event.target.value;
    paint();
  });
  root.querySelector("#clear-filters").addEventListener("click", () => {
    state.q = "";
    root.querySelector("#filter-q").value = "";
    if (location.hash !== "#/ledger") location.hash = "#/ledger";
    else {
      state.cat = "";
      state.flow = "";
      catSelect.value = "";
      flowSelect.value = "";
      paint();
    }
  });
  root.querySelector("#add-toggle").addEventListener("click", () => {
    state.editing = null;
    state.open = true;
    form.hidden = false;
    root.querySelector("#form-title").textContent = "Add a line";
    form.dataset.mode = "add";
    form.day.value = String(defaultDay(book.month));
    form.payee.value = "";
    form.category.value = state.cat && state.cat !== "pay" ? state.cat : (book.categories[0] ? book.categories[0].id : "pay");
    form.amount.value = "";
    form.note.value = "";
    root.querySelector("#line-error").textContent = "";
    form.payee.focus();
  });
  root.querySelector("#cancel-line").addEventListener("click", () => {
    state.open = false;
    state.editing = null;
    form.hidden = true;
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const parsed = readForm(book, form);
    const error = root.querySelector("#line-error");
    if (parsed.error) {
      error.textContent = parsed.error;
      return;
    }
    if (form.dataset.mode === "edit" && form.dataset.id) updateTransaction(book, form.dataset.id, parsed.fields);
    else addTransaction(book, parsed.fields);
    redraw(book);
  });
  list.addEventListener("click", (event) => {
    const edit = event.target.closest("[data-edit]");
    const remove = event.target.closest("[data-remove]");
    if (edit) {
      const row = book.transactions.find((item) => item.id === edit.dataset.edit);
      if (!row) return;
      state.editing = row.id;
      state.open = true;
      form.hidden = false;
      form.dataset.mode = "edit";
      form.dataset.id = row.id;
      root.querySelector("#form-title").textContent = "Edit this line";
      form.day.value = String(row.day);
      form.payee.value = row.payee;
      form.category.value = row.category;
      form.amount.value = dollarsInput(row.cents);
      form.note.value = row.note || "";
      root.querySelector("#line-error").textContent = "";
      paint();
      form.payee.focus();
    }
    if (remove) {
      const id = remove.dataset.remove;
      if (state.confirming !== id) {
        state.confirming = id;
        paint();
        return;
      }
      removeTransaction(book, id);
      redraw(book);
    }
  });
  paint();
}

function editRow(book, row) {
  return `<li class="line editing"><span class="when">${escapeHtml(dayText(book.month, row.day))}</span><span class="payee">${escapeHtml(row.payee)}</span><span class="env">Editing above</span><span class="amt"></span></li>`;
}

function readForm(book, form) {
  const last = monthParts(book.month).last;
  const day = Number(form.day.value);
  const payee = form.payee.value.trim();
  const category = form.category.value;
  const cents = parseDollars(form.amount.value);
  if (!Number.isInteger(day) || day < 1 || day > last) return { error: "Day must be from 1 to " + last + "." };
  if (!payee) return { error: "Name the payee." };
  if (!category) return { error: "Choose an envelope." };
  if (cents === null || cents <= 0) return { error: "Use a dollar amount greater than zero." };
  return {
    fields: {
      day,
      payee,
      category,
      flow: category === "pay" ? "in" : "out",
      cents,
      note: form.note.value.trim(),
      goalId: null,
    },
  };
}
