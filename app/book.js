export function monthLength(month) {
  const [year, m] = month.split('-').map(Number);
  return new Date(Date.UTC(year, m, 0)).getUTCDate();
}

export function dateInMonth(month, iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  if (!iso.startsWith(month + '-')) return false;
  const day = Number(iso.slice(8, 10));
  return day >= 1 && day <= monthLength(month);
}

export function summarize(state) {
  const income = state.income.reduce((sum, row) => sum + row.amount, 0);
  const spentBy = new Map();
  for (const row of state.transactions) {
    spentBy.set(row.categoryId, (spentBy.get(row.categoryId) || 0) + row.amount);
  }
  const categories = state.categories.map((cat) => {
    const spent = spentBy.get(cat.id) || 0;
    return { id: cat.id, name: cat.name, planned: cat.planned, spent, left: cat.planned - spent };
  });
  const spent = categories.reduce((sum, cat) => sum + cat.spent, 0);
  const planned = categories.reduce((sum, cat) => sum + cat.planned, 0);
  return { income, spent, planned, cashLeft: income - spent, unassigned: income - planned, categories };
}

export function savingsRow(summary) {
  return summary.categories.find((cat) => cat.id === 'savings') || null;
}

export function spendableCents(summary) {
  const savings = savingsRow(summary);
  const reserved = savings ? Math.max(0, savings.left) : 0;
  return summary.cashLeft - reserved;
}

export function pace(state, summary) {
  const length = monthLength(state.month);
  const opened = Number(String(state.asOf).slice(8, 10));
  const day = Math.min(length, Math.max(1, opened || 1));
  const savings = savingsRow(summary);
  const livingPlanned = summary.planned - (savings ? savings.planned : 0);
  const livingSpent = summary.spent - (savings ? savings.spent : 0);
  const expected = Math.round(livingPlanned * day / length);
  return {
    length,
    elapsed: day,
    daysLeft: Math.max(0, length - day),
    livingPlanned,
    livingSpent,
    expected,
    underPace: expected - livingSpent,
  };
}

export function billStatus(state) {
  const paidIds = new Set(state.transactions.map((row) => row.billId).filter(Boolean));
  return state.bills
    .map((bill) => ({ ...bill, paid: paidIds.has(bill.id) }))
    .sort((a, b) => a.due.localeCompare(b.due) || a.name.localeCompare(b.name));
}

export function goalBalances(state) {
  const added = new Map();
  for (const row of state.transactions) {
    if (!row.goalId) continue;
    added.set(row.goalId, (added.get(row.goalId) || 0) + row.amount);
  }
  return state.goals.map((goal) => {
    const now = goal.saved + (added.get(goal.id) || 0);
    const percent = goal.target > 0 ? Math.round(now * 100 / goal.target) : 0;
    return { ...goal, now, left: goal.target - now, percent };
  });
}

export function categoryById(state, id) {
  return state.categories.find((cat) => cat.id === id) || null;
}

export function sampleBook() {
  return {
    household: 'North Elm',
    month: '2026-11',
    asOf: '2026-11-28',
    seq: 100,
    income: [
      { id: 'i1', date: '2026-11-01', who: 'Riley', kind: 'Paycheck', amount: 195500 },
      { id: 'i2', date: '2026-11-06', who: 'Sam', kind: 'Paycheck', amount: 168000 },
      { id: 'i3', date: '2026-11-20', who: 'Sam', kind: 'Paycheck', amount: 168000 },
    ],
    categories: [
      { id: 'rent', name: 'Rent', planned: 165000 },
      { id: 'groceries', name: 'Groceries', planned: 54000 },
      { id: 'utilities', name: 'Utilities', planned: 18500 },
      { id: 'transit', name: 'Transit', planned: 14000 },
      { id: 'dining', name: 'Dining', planned: 12000 },
      { id: 'health', name: 'Health', planned: 7500 },
      { id: 'childcare', name: 'Childcare', planned: 42000 },
      { id: 'household', name: 'Household', planned: 7000 },
      { id: 'fun', name: 'Fun', planned: 9000 },
      { id: 'phone', name: 'Phone', planned: 8500 },
      { id: 'giving', name: 'Giving', planned: 4000 },
      { id: 'internet', name: 'Internet', planned: 4000 },
      { id: 'savings', name: 'Savings', planned: 186000 },
    ],
    transactions: [
      { id: 't01', date: '2026-11-01', payee: 'Oak Court Apartments', categoryId: 'rent', amount: 165000, note: 'November rent', billId: 'b-rent', goalId: '' },
      { id: 't02', date: '2026-11-02', payee: 'Corner Market', categoryId: 'groceries', amount: 8640, note: 'Produce and oats', billId: '', goalId: '' },
      { id: 't03', date: '2026-11-03', payee: 'Maple After School', categoryId: 'childcare', amount: 42000, note: 'November', billId: 'b-care', goalId: '' },
      { id: 't04', date: '2026-11-04', payee: 'Harbor Mobile', categoryId: 'phone', amount: 8500, note: 'Two lines', billId: 'b-phone', goalId: '' },
      { id: 't05', date: '2026-11-05', payee: 'City Transit', categoryId: 'transit', amount: 7000, note: 'Monthly pass', billId: '', goalId: '' },
      { id: 't06', date: '2026-11-07', payee: 'Corner Market', categoryId: 'groceries', amount: 6415, note: 'Milk and bread', billId: '', goalId: '' },
      { id: 't07', date: '2026-11-08', payee: 'Noodle House', categoryId: 'dining', amount: 2850, note: 'Sunday dinner', billId: '', goalId: '' },
      { id: 't08', date: '2026-11-09', payee: 'Elm Hardware', categoryId: 'household', amount: 1820, note: 'Bulbs', billId: '', goalId: '' },
      { id: 't09', date: '2026-11-10', payee: 'City Power', categoryId: 'utilities', amount: 13200, note: 'Electric', billId: 'b-power', goalId: '' },
      { id: 't10', date: '2026-11-12', payee: 'Corner Market', categoryId: 'groceries', amount: 9130, note: 'Mid-month shop', billId: '', goalId: '' },
      { id: 't11', date: '2026-11-13', payee: 'Elm Cinema', categoryId: 'fun', amount: 2400, note: 'Matinee', billId: '', goalId: '' },
      { id: 't12', date: '2026-11-14', payee: 'Pine Pharmacy', categoryId: 'health', amount: 1875, note: 'Prescription', billId: '', goalId: '' },
      { id: 't13', date: '2026-11-15', payee: 'City Water', categoryId: 'utilities', amount: 3500, note: 'Water', billId: 'b-water', goalId: '' },
      { id: 't14', date: '2026-11-16', payee: 'City Transit', categoryId: 'transit', amount: 3500, note: 'Card top-up', billId: '', goalId: '' },
      { id: 't15', date: '2026-11-18', payee: 'Corner Market', categoryId: 'groceries', amount: 7280, note: 'Produce', billId: '', goalId: '' },
      { id: 't16', date: '2026-11-19', payee: 'Depot Lunch', categoryId: 'dining', amount: 1640, note: 'Two bowls', billId: '', goalId: '' },
      { id: 't17', date: '2026-11-21', payee: 'Corner Market', categoryId: 'groceries', amount: 5820, note: 'School snacks', billId: '', goalId: '' },
      { id: 't18', date: '2026-11-22', payee: 'Elm Hardware', categoryId: 'household', amount: 2210, note: 'Soap and paper', billId: '', goalId: '' },
      { id: 't19', date: '2026-11-23', payee: 'Tabletop', categoryId: 'fun', amount: 3100, note: 'Game night', billId: '', goalId: '' },
      { id: 't20', date: '2026-11-24', payee: 'Emergency jar', categoryId: 'savings', amount: 40000, note: 'Moved from checking', billId: '', goalId: 'emergency' },
      { id: 't21', date: '2026-11-25', payee: 'Corner Pizza', categoryId: 'dining', amount: 3400, note: 'Friday night', billId: '', goalId: '' },
      { id: 't22', date: '2026-11-26', payee: 'Corner Market', categoryId: 'groceries', amount: 3915, note: 'Eggs and rice', billId: '', goalId: '' },
      { id: 't23', date: '2026-11-27', payee: 'Neighborhood pantry', categoryId: 'giving', amount: 4000, note: 'November gift', billId: '', goalId: '' },
    ],
    goals: [
      { id: 'emergency', name: 'Emergency jar', target: 300000, saved: 184000, detail: 'Three months of rent and groceries, kept at the credit union.' },
      { id: 'coats', name: 'Winter coats', target: 28000, saved: 12000, detail: 'Two coats before the December cold.' },
      { id: 'trip', name: 'December train', target: 60000, saved: 21000, detail: 'Train fare and two nights, paid from this jar, not a card.' },
    ],
    bills: [
      { id: 'b-rent', due: '2026-11-01', name: 'Rent', payee: 'Oak Court Apartments', amount: 165000, categoryId: 'rent' },
      { id: 'b-care', due: '2026-11-03', name: 'After school', payee: 'Maple After School', amount: 42000, categoryId: 'childcare' },
      { id: 'b-phone', due: '2026-11-04', name: 'Phones', payee: 'Harbor Mobile', amount: 8500, categoryId: 'phone' },
      { id: 'b-power', due: '2026-11-10', name: 'Electric', payee: 'City Power', amount: 13200, categoryId: 'utilities' },
      { id: 'b-water', due: '2026-11-15', name: 'Water', payee: 'City Water', amount: 3500, categoryId: 'utilities' },
      { id: 'b-net', due: '2026-11-30', name: 'Internet', payee: 'Harbor Fiber', amount: 4000, categoryId: 'internet' },
    ],
  };
}
