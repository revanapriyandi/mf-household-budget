export function formatMoney(cents) {
  const negative = cents < 0;
  const abs = Math.abs(Math.trunc(cents));
  const dollars = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  const grouped = String(dollars).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (negative ? '-' : '') + '$' + grouped + '.' + frac;
}

export function centsToInput(cents) {
  const abs = Math.abs(Math.trunc(cents));
  return Math.floor(abs / 100) + '.' + String(abs % 100).padStart(2, '0');
}

export function readAmount(text) {
  const cleaned = String(text ?? '').trim().replace(/[$,\s]/g, '');
  if (!/^(?:\d+|\d*\.\d{1,2})$/.test(cleaned)) {
    return { error: 'Enter an amount in dollars and cents, such as 12.50.' };
  }
  const [whole, frac = ''] = cleaned.split('.');
  const cents = (whole === '' ? 0 : Number(whole)) * 100 + Number((frac + '00').slice(0, 2));
  if (cents <= 0) return { error: 'Enter an amount above zero.' };
  if (cents > 100000000) return { error: 'Enter an amount under $1,000,000.00.' };
  return { cents };
}

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]));
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function monthTitle(month) {
  const [year, m] = month.split('-').map(Number);
  return MONTHS[m - 1] + ' ' + year;
}

export function monthName(month) {
  return MONTHS[Number(month.slice(5, 7)) - 1];
}

export function formatDay(iso) {
  const [year, m, d] = iso.split('-').map(Number);
  const stamp = new Date(Date.UTC(year, m - 1, d));
  return {
    weekday: WEEKDAYS[stamp.getUTCDay()],
    shortWeekday: WEEKDAYS_SHORT[stamp.getUTCDay()],
    day: d,
    month: MONTHS_SHORT[m - 1],
    label: d + ' ' + MONTHS_SHORT[m - 1],
  };
}

export function barMarkup(percent, over) {
  const width = Math.max(0, Math.min(100, Math.round(percent)));
  const fill = over ? 'fill over' : 'fill';
  return '<svg class="bar" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><rect class="track" x="0" y="0" width="100" height="8"></rect><rect class="' + fill + '" x="0" y="0" width="' + width + '" height="8"></rect></svg>';
}

export function categoryOptions(categories, selectedId) {
  return categories.map((cat) => {
    const selected = cat.id === selectedId ? ' selected' : '';
    return '<option value="' + escapeHtml(cat.id) + '"' + selected + '>' + escapeHtml(cat.name) + '</option>';
  }).join('');
}
