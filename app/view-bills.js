import { categoryName, dayText, escapeHtml, formatMoney } from "./money.js";
import { setBillPaid } from "./store.js";

export function renderBills(root, book, _params, redraw) {
  const unpaid = book.bills.filter((bill) => !bill.paid);
  const due = unpaid.reduce((sum, bill) => sum + bill.cents, 0);
  const rows = book.bills
    .slice()
    .sort((a, b) => a.day - b.day || a.name.localeCompare(b.name))
    .map((bill) => `
      <li class="bill${bill.paid ? " paid" : ""}">
        <span class="when">${escapeHtml(dayText(book.month, bill.day))}</span>
        <span class="payee">${escapeHtml(bill.name)}<small>${escapeHtml(bill.payee)} · ${escapeHtml(categoryName(book, bill.category))}</small></span>
        <span class="amt">${formatMoney(bill.cents)}</span>
        <button type="button" class="${bill.paid ? "quiet" : "primary"}" data-bill="${escapeHtml(bill.id)}" data-paid="${bill.paid ? "1" : "0"}">${bill.paid ? "Mark unpaid" : "Mark paid"}</button>
      </li>`)
    .join("");
  root.innerHTML = `
    <section class="bills">
      <div class="page-head">
        <div>
          <p class="kicker">${unpaid.length} still open</p>
          <h1>Still to pay</h1>
          <p class="pace">Marking a bill paid writes the line into the ledger. Marking it unpaid takes that line back out.</p>
        </div>
        <p class="hero-figure">${formatMoney(due)}</p>
      </div>
      <ul class="lines">${rows}</ul>
    </section>`;
  root.querySelector(".lines").addEventListener("click", (event) => {
    const button = event.target.closest("[data-bill]");
    if (!button) return;
    setBillPaid(book, button.dataset.bill, button.dataset.paid !== "1");
    redraw(book);
  });
}
