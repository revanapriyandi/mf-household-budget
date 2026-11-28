export function formatMoney(cents) {
  const negative = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const dollars = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  const body = String(dollars).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return (negative ? "-" : "") + "$" + body + "." + frac;
}

export function dollarsInput(cents) {
  const abs = Math.abs(Math.round(cents));
  return Math.floor(abs / 100) + "." + String(abs % 100).padStart(2, "0");
}

export function parseDollars(text) {
  const cleaned = String(text).replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  const [whole, frac = ""] = cleaned.split(".");
  const cents = Number(whole) * 100 + Number((frac + "00").slice(0, 2));
  if (!Number.isSafeInteger(cents)) return null;
  return cents;
}

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[ch]));
}

function total(items, pick) {
  let n = 0;
  for (const item of items) n += pick(item);
  return n;
}

export function incomeCents(book) {
  return total(book.transactions.filter((row) => row.flow === "in"), (row) => row.cents);
}

export function spentCents(book) {
  return total(book.transactions.filter((row) => row.flow === "out"), (row) => row.cents);
}

export function plannedCents(book) {
  return total(book.categories, (row) => row.planned);
}

export function spentOn(book, categoryId) {
  return total(
    book.transactions.filter((row) => row.flow === "out" && row.category === categoryId),
    (row) => row.cents,
  );
}

export function leftOfPay(book) {
  return incomeCents(book) - spentCents(book);
}

export function unassignedCents(book) {
  return incomeCents(book) - plannedCents(book);
}

export function weekEnvelopeLeft(book) {
  let planned = 0;
  let spent = 0;
  for (const category of book.categories) {
    if (category.kind !== "week") continue;
    planned += category.planned;
    spent += spentOn(book, category.id);
  }
  return planned - spent;
}

export function goalSaved(book, goal) {
  const added = total(
    book.transactions.filter((row) => row.flow === "out" && row.goalId === goal.id),
    (row) => row.cents,
  );
  return goal.opening + added;
}

export function categoryName(book, id) {
  if (id === "pay") return "Pay";
  const category = book.categories.find((row) => row.id === id);
  return category ? category.name : "Uncategorized";
}

export function monthParts(month) {
  const [year, monthNumber] = month.split("-").map(Number);
  return { year, monthNumber, last: new Date(year, monthNumber, 0).getDate() };
}

export function daysLeftInMonth(month, today = new Date()) {
  const { year, monthNumber, last } = monthParts(month);
  const ty = today.getFullYear();
  const tm = today.getMonth() + 1;
  if (ty > year || (ty === year && tm > monthNumber)) return 0;
  if (ty < year || (ty === year && tm < monthNumber)) return last;
  return last - today.getDate() + 1;
}

export function defaultDay(month, today = new Date()) {
  const { year, monthNumber, last } = monthParts(month);
  if (today.getFullYear() === year && today.getMonth() + 1 === monthNumber) {
    return Math.min(last, Math.max(1, today.getDate()));
  }
  if (today < new Date(year, monthNumber - 1, 1)) return 1;
  return last;
}

export function dayText(month, day) {
  const { year, monthNumber } = monthParts(month);
  const date = new Date(year, monthNumber - 1, day);
  const weeks = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return weeks[date.getDay()] + " " + day + " " + months[monthNumber - 1];
}

export function paceSentence(book, today = new Date()) {
  const days = daysLeftInMonth(book.month, today);
  const left = weekEnvelopeLeft(book);
  const overs = book.categories
    .filter((category) => category.kind === "week" && spentOn(book, category.id) > category.planned)
    .map((category) => category.name + " is " + formatMoney(spentOn(book, category.id) - category.planned) + " over its envelope");
  const overText = overs.length ? " " + overs.join(". ") + "." : "";
  if (days <= 0) {
    if (left >= 0) return "November is closed. Week-to-week envelopes finished " + formatMoney(left) + " under the plan." + overText;
    return "November is closed. Week-to-week envelopes finished " + formatMoney(Math.abs(left)) + " over the plan.";
  }
  const dayWord = days === 1 ? "day" : "days";
  const per = Math.round(left / days);
  const about = left % days === 0 ? "" : "about ";
  if (left >= 0) {
    return days + " " + dayWord + " left in November, counting today. Week-to-week envelopes still hold " + formatMoney(left) + ", " + about + formatMoney(per) + " a day." + overText;
  }
  return days + " " + dayWord + " left in November, counting today. Week-to-week envelopes are " + formatMoney(Math.abs(left)) + " over the plan." + overText;
}
