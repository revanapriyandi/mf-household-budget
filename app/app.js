import { loadBook, restoreSample } from "./store.js";
import { renderMonth } from "./view-month.js";

const titles = {
  "/": "Month",
  "/plan": "Plan",
  "/ledger": "Ledger",
  "/bills": "Bills",
  "/goals": "Goals",
};

let book = loadBook();

export function openBook() {
  const name = document.querySelector("#household-name");
  if (name) name.textContent = book.household + " household";
  const { path, params } = readHash();
  document.querySelectorAll("#nav a").forEach((link) => {
    const on = link.dataset.route === path;
    if (on) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  document.title = "Hearthbook, " + (titles[path] || "Month");
  const root = document.querySelector("#book");
  const draw = (render) => {
    root.replaceChildren();
    render(root, book, params, (next) => {
      book = next;
      openBook();
    });
  };
  if (path === "/plan") {
    import("./view-plan.js").then((mod) => draw(mod.renderPlan));
    return;
  }
  if (path === "/ledger") {
    import("./view-ledger.js").then((mod) => draw(mod.renderLedger));
    return;
  }
  if (path === "/bills") {
    import("./view-bills.js").then((mod) => draw(mod.renderBills));
    return;
  }
  if (path === "/goals") {
    import("./view-goals.js").then((mod) => draw(mod.renderGoals));
    return;
  }
  draw(renderMonth);
}

function readHash() {
  const raw = (location.hash || "#/").replace(/^#/, "");
  const [pathPart, query = ""] = raw.split("?");
  const path = pathPart === "" ? "/" : pathPart;
  return { path, params: new URLSearchParams(query) };
}

const restore = document.querySelector("#restore-sample");
if (restore) {
  restore.addEventListener("click", () => {
    book = restoreSample();
    if ((location.hash || "#/") !== "#/") location.hash = "#/";
    else openBook();
  });
}

window.addEventListener("hashchange", openBook);
openBook();
