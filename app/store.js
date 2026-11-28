import { dateInMonth, sampleBook } from './book.js';

const KEY = 'north-elm-book-v1';

function nextId(state, prefix) {
  const seq = (state.seq || 100) + 1;
  return { seq, id: prefix + String(seq) };
}

export function loadBook() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { state: sampleBook(), notice: '' };
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.transactions) || !Array.isArray(parsed.categories) || !Array.isArray(parsed.income)) {
      return { state: sampleBook(), notice: 'The saved book could not be read. The November sample is open instead.' };
    }
    delete parsed.formError;
    return { state: parsed, notice: '' };
  } catch {
    return { state: sampleBook(), notice: 'The saved book could not be read. The November sample is open instead.' };
  }
}

export function saveBook(state) {
  const copy = { ...state };
  delete copy.formError;
  localStorage.setItem(KEY, JSON.stringify(copy));
}

export function restoreSample() {
  localStorage.removeItem(KEY);
  return sampleBook();
}

export function withError(state, formError) {
  return { ...state, formError };
}

export function addTransaction(state, draft) {
  if (!dateInMonth(state.month, draft.date)) {
    return withError(state, 'Use a date inside this month.');
  }
  const payee = String(draft.payee || '').trim();
  if (!payee) return withError(state, 'Name the payee.');
  if (!state.categories.some((cat) => cat.id === draft.categoryId)) {
    return withError(state, 'Choose an envelope.');
  }
  const { seq, id } = nextId(state, 't');
  const transactions = state.transactions.concat([{
    id,
    date: draft.date,
    payee,
    categoryId: draft.categoryId,
    amount: draft.amount,
    note: String(draft.note || '').trim(),
    goalId: draft.goalId || '',
    billId: draft.billId || '',
  }]);
  return { ...state, seq, transactions, formError: '' };
}

export function updateTransaction(state, id, draft) {
  if (!state.transactions.some((row) => row.id === id)) {
    return withError(state, 'That line is no longer in the ledger.');
  }
  if (!dateInMonth(state.month, draft.date)) return withError(state, 'Use a date inside this month.');
  const payee = String(draft.payee || '').trim();
  if (!payee) return withError(state, 'Name the payee.');
  if (!state.categories.some((cat) => cat.id === draft.categoryId)) {
    return withError(state, 'Choose an envelope.');
  }
  const transactions = state.transactions.map((row) => {
    if (row.id !== id) return row;
    return {
      ...row,
      date: draft.date,
      payee,
      categoryId: draft.categoryId,
      amount: draft.amount,
      note: String(draft.note || '').trim(),
    };
  });
  return { ...state, transactions, formError: '' };
}

export function removeTransaction(state, id) {
  if (!state.transactions.some((row) => row.id === id)) return state;
  return { ...state, transactions: state.transactions.filter((row) => row.id !== id), formError: '' };
}

export function renameHousehold(state, name) {
  const household = String(name || '').trim();
  if (!household) return withError(state, 'The household needs a name.');
  return { ...state, household: household.slice(0, 40), formError: '' };
}

export function setOpened(state, iso) {
  if (!dateInMonth(state.month, iso)) return withError(state, 'The opened date has to sit inside this month.');
  return { ...state, asOf: iso, formError: '' };
}

export function saveIncomeAmounts(state, amounts) {
  const income = state.income.map((row) => (
    Object.prototype.hasOwnProperty.call(amounts, row.id) ? { ...row, amount: amounts[row.id] } : row
  ));
  return { ...state, income, formError: '' };
}

export function addIncome(state, draft) {
  if (!dateInMonth(state.month, draft.date)) return withError(state, 'Use a date inside this month.');
  const who = String(draft.who || '').trim();
  if (!who) return withError(state, 'Name who was paid.');
  const { seq, id } = nextId(state, 'i');
  const income = state.income.concat([{
    id,
    date: draft.date,
    who: who.slice(0, 40),
    kind: String(draft.kind || 'Paycheck').trim().slice(0, 40) || 'Paycheck',
    amount: draft.amount,
  }]);
  return { ...state, seq, income, formError: '' };
}

export function removeIncome(state, id) {
  return { ...state, income: state.income.filter((row) => row.id !== id), formError: '' };
}

export function savePlanned(state, amounts) {
  const categories = state.categories.map((cat) => (
    Object.prototype.hasOwnProperty.call(amounts, cat.id) ? { ...cat, planned: amounts[cat.id] } : cat
  ));
  return { ...state, categories, formError: '' };
}

export function addCategory(state, name, planned) {
  const label = String(name || '').trim();
  if (!label) return withError(state, 'Name the envelope.');
  if (state.categories.some((cat) => cat.name.toLowerCase() === label.toLowerCase())) {
    return withError(state, 'That envelope already exists.');
  }
  const { seq, id } = nextId(state, 'c');
  const categories = state.categories.concat([{ id, name: label.slice(0, 32), planned }]);
  return { ...state, seq, categories, formError: '' };
}

export function removeCategory(state, id) {
  if (id === 'savings') return withError(state, 'Savings stays. It is how jars leave checking.');
  if (state.transactions.some((row) => row.categoryId === id)) {
    const cat = state.categories.find((row) => row.id === id);
    const name = cat ? cat.name : 'That envelope';
    return withError(state, name + ' still has lines in the ledger, so it stays.');
  }
  if (state.bills.some((bill) => bill.categoryId === id)) {
    return withError(state, 'A bill still uses this envelope.');
  }
  return { ...state, categories: state.categories.filter((cat) => cat.id !== id), formError: '' };
}

export function putLeftoverInSavings(state, unassigned) {
  if (unassigned <= 0) return withError(state, 'There is no leftover to assign.');
  if (!state.categories.some((cat) => cat.id === 'savings')) {
    return withError(state, 'Add a Savings envelope first.');
  }
  const categories = state.categories.map((cat) => (
    cat.id === 'savings' ? { ...cat, planned: cat.planned + unassigned } : cat
  ));
  return { ...state, categories, formError: '' };
}

export function addBill(state, draft) {
  if (!dateInMonth(state.month, draft.due)) return withError(state, 'Use a due date inside this month.');
  const name = String(draft.name || '').trim();
  const payee = String(draft.payee || '').trim();
  if (!name || !payee) return withError(state, 'Name the bill and who gets paid.');
  if (!state.categories.some((cat) => cat.id === draft.categoryId)) return withError(state, 'Choose an envelope.');
  const { seq, id } = nextId(state, 'b');
  const bills = state.bills.concat([{
    id,
    due: draft.due,
    name: name.slice(0, 40),
    payee: payee.slice(0, 60),
    amount: draft.amount,
    categoryId: draft.categoryId,
  }]);
  return { ...state, seq, bills, formError: '' };
}

export function toggleBill(state, billId) {
  const bill = state.bills.find((row) => row.id === billId);
  if (!bill) return withError(state, 'That bill is not in the book.');
  const existing = state.transactions.find((row) => row.billId === billId);
  if (existing) {
    return { ...state, transactions: state.transactions.filter((row) => row.id !== existing.id), formError: '' };
  }
  const { seq, id } = nextId(state, 't');
  const transactions = state.transactions.concat([{
    id,
    date: bill.due,
    payee: bill.payee,
    categoryId: bill.categoryId,
    amount: bill.amount,
    note: bill.name,
    goalId: '',
    billId: bill.id,
  }]);
  return { ...state, seq, transactions, formError: '' };
}

export function removeBill(state, billId) {
  const bills = state.bills.filter((row) => row.id !== billId);
  const transactions = state.transactions.map((row) => (
    row.billId === billId ? { ...row, billId: '' } : row
  ));
  return { ...state, bills, transactions, formError: '' };
}

export function contribute(state, goalId, cents) {
  const goal = state.goals.find((row) => row.id === goalId);
  if (!goal) return withError(state, 'That jar is not in the book.');
  if (!state.categories.some((cat) => cat.id === 'savings')) {
    return withError(state, 'Add a Savings envelope on the Plan page before putting money in a jar.');
  }
  const { seq, id } = nextId(state, 't');
  const transactions = state.transactions.concat([{
    id,
    date: state.asOf,
    payee: goal.name,
    categoryId: 'savings',
    amount: cents,
    note: 'Added to the jar',
    goalId: goal.id,
    billId: '',
  }]);
  return { ...state, seq, transactions, formError: '' };
}

export function addGoal(state, draft) {
  const name = String(draft.name || '').trim();
  if (!name) return withError(state, 'Name the jar.');
  const { seq, id } = nextId(state, 'g');
  const goals = state.goals.concat([{
    id,
    name: name.slice(0, 40),
    target: draft.target,
    saved: draft.saved > 0 ? draft.saved : 0,
    detail: String(draft.detail || '').trim().slice(0, 120) || 'Set aside in this jar.',
  }]);
  return { ...state, seq, goals, formError: '' };
}

export function removeGoal(state, goalId) {
  if (state.transactions.some((row) => row.goalId === goalId)) {
    return withError(state, 'This jar has money moved in this month. Remove those lines in the ledger first.');
  }
  return { ...state, goals: state.goals.filter((row) => row.id !== goalId), formError: '' };
}
