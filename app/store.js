import { sampleBook } from "./sample.js";

const KEY = "hearthbook.adeyemi.november";

export function loadBook() {
  if (typeof localStorage === "undefined") return sampleBook();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return sampleBook();
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.transactions) || !Array.isArray(parsed.categories)) {
      return sampleBook();
    }
    return parsed;
  } catch {
    return sampleBook();
  }
}

export function saveBook(book) {
  if (typeof localStorage === "undefined") return book;
  localStorage.setItem(KEY, JSON.stringify(book));
  return book;
}

export function restoreSample() {
  return saveBook(sampleBook());
}

export function newId(prefix) {
  return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);
}

export function addTransaction(book, fields) {
  book.transactions.push({
    id: newId("tx"),
    day: fields.day,
    payee: fields.payee,
    category: fields.category,
    flow: fields.flow,
    cents: fields.cents,
    note: fields.note || "",
    goalId: fields.goalId || null,
  });
  return saveBook(book);
}

export function updateTransaction(book, id, fields) {
  const row = book.transactions.find((item) => item.id === id);
  if (!row) return book;
  row.day = fields.day;
  row.payee = fields.payee;
  row.category = fields.category;
  row.flow = fields.flow;
  row.cents = fields.cents;
  row.note = fields.note || "";
  if (fields.flow === "in") row.goalId = null;
  const bill = book.bills.find((item) => item.transactionId === id);
  if (bill) {
    bill.cents = row.cents;
    bill.day = row.day;
    bill.payee = row.payee;
    bill.category = row.category;
  }
  return saveBook(book);
}

export function removeTransaction(book, id) {
  book.transactions = book.transactions.filter((item) => item.id !== id);
  for (const bill of book.bills) {
    if (bill.transactionId === id) {
      bill.paid = false;
      bill.transactionId = null;
    }
  }
  return saveBook(book);
}

export function setPlannedAmount(book, categoryId, cents) {
  const category = book.categories.find((item) => item.id === categoryId);
  if (!category) return book;
  category.planned = Math.max(0, cents);
  return saveBook(book);
}

export function setCategoryName(book, categoryId, name) {
  const category = book.categories.find((item) => item.id === categoryId);
  if (!category) return book;
  const trimmed = name.trim();
  if (!trimmed) return book;
  category.name = trimmed;
  return saveBook(book);
}

export function setPayAmount(book, id, cents) {
  const row = book.transactions.find((item) => item.id === id && item.flow === "in");
  if (!row) return book;
  row.cents = Math.max(0, cents);
  return saveBook(book);
}

export function setPayName(book, id, name) {
  const row = book.transactions.find((item) => item.id === id && item.flow === "in");
  if (!row) return book;
  const trimmed = name.trim();
  if (!trimmed) return book;
  row.payee = trimmed;
  return saveBook(book);
}

export function addCategory(book, name, planned) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "envelope";
  book.categories.push({ id: slug + "-" + newId("cat"), name: name.trim(), planned, kind: "week" });
  return saveBook(book);
}

export function removeCategory(book, categoryId) {
  const used = book.transactions.some((item) => item.category === categoryId);
  const billed = book.bills.some((item) => item.category === categoryId);
  if (used || billed) return book;
  book.categories = book.categories.filter((item) => item.id !== categoryId);
  return saveBook(book);
}

export function setBillPaid(book, billId, paid) {
  const bill = book.bills.find((item) => item.id === billId);
  if (!bill) return book;
  if (paid && !bill.paid) {
    bill.paid = true;
    if (!bill.transactionId || !book.transactions.some((item) => item.id === bill.transactionId)) {
      const id = newId("tx");
      bill.transactionId = id;
      book.transactions.push({
        id,
        day: bill.day,
        payee: bill.payee,
        category: bill.category,
        flow: "out",
        cents: bill.cents,
        note: "Paid from the bills list",
        goalId: null,
      });
    }
  } else if (!paid && bill.paid) {
    bill.paid = false;
    if (bill.transactionId) {
      book.transactions = book.transactions.filter((item) => item.id !== bill.transactionId);
      bill.transactionId = null;
    }
  }
  return saveBook(book);
}

export function addToGoal(book, goalId, cents, day) {
  const goal = book.goals.find((item) => item.id === goalId);
  if (!goal || cents <= 0) return book;
  book.transactions.push({
    id: newId("tx"),
    day,
    payee: goal.name,
    category: "savings",
    flow: "out",
    cents,
    note: "Added from goals",
    goalId,
  });
  return saveBook(book);
}
