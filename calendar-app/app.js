const daysGrid = document.getElementById('daysGrid');
const monthLabel = document.getElementById('currentMonthLabel');
const prevBtn = document.getElementById('prevMonthBtn');
const nextBtn = document.getElementById('nextMonthBtn');
const todayBtn = document.getElementById('todayBtn');
const searchInput = document.getElementById('searchInput');
const exportIcsBtn = document.getElementById('exportIcsBtn');

const eventDialog = document.getElementById('eventDialog');
const eventForm = document.getElementById('eventForm');
const dialogTitle = document.getElementById('dialogTitle');
const closeDialogBtn = document.getElementById('closeDialogBtn');
const cancelBtn = document.getElementById('cancelBtn');
const deleteEventBtn = document.getElementById('deleteEventBtn');

const eventIdInput = document.getElementById('eventId');
const eventDateInput = document.getElementById('eventDate');
const eventTitleInput = document.getElementById('eventTitle');
const eventStartInput = document.getElementById('eventStart');
const eventEndInput = document.getElementById('eventEnd');

const STORAGE_KEY = 'calendar.events.v1';

function formatYearMonth(date) {
  return new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(date);
}
function pad2(n) { return String(n).padStart(2, '0'); }
function toIsoDate(d) { return `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`; }
function fromIsoDate(s) { const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d); }

function sortEvents(a, b) {
  const at = a.startTime || '24:00';
  const bt = b.startTime || '24:00';
  if (at === bt) return a.title.localeCompare(b.title);
  return at.localeCompare(bt);
}

class EventStore {
  constructor(storageKey) {
    this.storageKey = storageKey;
    this.dateToEvents = {};
    this.load();
  }
  load() {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (raw) this.dateToEvents = JSON.parse(raw);
    } catch (e) {
      console.warn('Failed to load events', e);
    }
  }
  persist() {
    localStorage.setItem(this.storageKey, JSON.stringify(this.dateToEvents));
  }
  list(dateIso) {
    return (this.dateToEvents[dateIso] || []).slice().sort(sortEvents);
  }
  upsert(event) {
    const dateIso = event.date;
    const list = this.dateToEvents[dateIso] || [];
    const idx = list.findIndex(e => e.id === event.id);
    if (idx >= 0) list[idx] = event; else list.push(event);
    this.dateToEvents[dateIso] = list;
    this.persist();
  }
  delete(dateIso, eventId) {
    const list = this.dateToEvents[dateIso] || [];
    this.dateToEvents[dateIso] = list.filter(e => e.id !== eventId);
    this.persist();
  }
}

const store = new EventStore(STORAGE_KEY);

let viewYear = new Date().getFullYear();
let viewMonth = new Date().getMonth(); // 0-based

function buildMonthMatrix(year, monthIndex, weekStartsOn = 0 /* 0 Sun */) {
  const firstOfMonth = new Date(year, monthIndex, 1);
  const lastOfMonth = new Date(year, monthIndex + 1, 0);

  const firstWeekday = firstOfMonth.getDay(); // 0-6 Sun-Sat
  const daysInMonth = lastOfMonth.getDate();

  const leading = (firstWeekday - weekStartsOn + 7) % 7;
  const totalCells = 42; // 6 weeks x 7 days

  const days = [];
  for (let i = 0; i < totalCells; i++) {
    const dayOffset = i - leading + 1;
    const date = new Date(year, monthIndex, dayOffset);
    const inMonth = date.getMonth() === monthIndex;
    days.push({ date, inMonth });
  }
  return days;
}

function render() {
  const current = new Date(viewYear, viewMonth, 1);
  monthLabel.textContent = formatYearMonth(current);

  const days = buildMonthMatrix(viewYear, viewMonth);
  daysGrid.innerHTML = '';
  const todayIso = toIsoDate(new Date());

  for (const { date, inMonth } of days) {
    const dateIso = toIsoDate(date);
    const cell = document.createElement('div');
    cell.className = 'day-cell' + (inMonth ? '' : ' outside') + (dateIso === todayIso ? ' today' : '');
    cell.setAttribute('role', 'gridcell');
    cell.dataset.date = dateIso;

    const head = document.createElement('div');
    head.className = 'day-head';

    const dateNum = document.createElement('div');
    dateNum.className = 'date-num';
    dateNum.textContent = String(date.getDate());

    const addBtn = document.createElement('button');
    addBtn.className = 'add-btn';
    addBtn.type = 'button';
    addBtn.textContent = '+';
    addBtn.title = 'Add event';
    addBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openDialogForCreate(dateIso);
    });

    head.appendChild(dateNum);
    head.appendChild(addBtn);

    const eventsWrap = document.createElement('div');
    eventsWrap.className = 'events';

    const events = store.list(dateIso);
    for (const ev of events) {
      if (!matchesSearch(ev)) continue;
      const chip = document.createElement('div');
      chip.className = 'event-chip';
      chip.title = 'Click to edit';
      chip.dataset.eventId = ev.id;

      const time = document.createElement('span');
      time.className = 'event-time';
      time.textContent = ev.startTime ? (ev.endTime ? `${ev.startTime}–${ev.endTime}` : ev.startTime) : '';

      const title = document.createElement('span');
      title.textContent = ev.title;

      if (time.textContent) chip.appendChild(time);
      chip.appendChild(title);
      chip.addEventListener('click', (e) => {
        e.stopPropagation();
        openDialogForEdit(dateIso, ev);
      });

      eventsWrap.appendChild(chip);
    }

    cell.appendChild(head);
    cell.appendChild(eventsWrap);

    cell.addEventListener('dblclick', () => openDialogForCreate(dateIso));
    cell.addEventListener('click', (e) => {
      // Single click focuses day, double click adds
    });

    daysGrid.appendChild(cell);
  }
}

function matchesSearch(ev) {
  const q = searchInput.value.trim().toLowerCase();
  if (!q) return true;
  return (
    (ev.title && ev.title.toLowerCase().includes(q)) ||
    (ev.startTime && ev.startTime.toLowerCase().includes(q)) ||
    (ev.endTime && ev.endTime.toLowerCase().includes(q))
  );
}

function openDialogForCreate(dateIso) {
  dialogTitle.textContent = 'Add event';
  deleteEventBtn.hidden = true;
  eventIdInput.value = '';
  eventDateInput.value = dateIso;
  eventTitleInput.value = '';
  eventStartInput.value = '';
  eventEndInput.value = '';
  showDialog();
  eventTitleInput.focus();
}

function openDialogForEdit(dateIso, ev) {
  dialogTitle.textContent = 'Edit event';
  deleteEventBtn.hidden = false;
  eventIdInput.value = ev.id;
  eventDateInput.value = dateIso;
  eventTitleInput.value = ev.title;
  eventStartInput.value = ev.startTime || '';
  eventEndInput.value = ev.endTime || '';
  showDialog();
  eventTitleInput.select();
}

function showDialog() {
  if (typeof eventDialog.showModal === 'function') {
    eventDialog.showModal();
  } else {
    // Fallback
    eventDialog.setAttribute('open', '');
  }
}
function closeDialog() {
  if (typeof eventDialog.close === 'function') {
    eventDialog.close();
  } else {
    eventDialog.removeAttribute('open');
  }
}

function createEventObjectFromForm() {
  const id = eventIdInput.value || crypto.randomUUID();
  const date = eventDateInput.value;
  const title = eventTitleInput.value.trim();
  const startTime = eventStartInput.value || undefined;
  const endTime = eventEndInput.value || undefined;
  return { id, date, title, startTime, endTime };
}

function validateEvent(ev) {
  if (!ev.title) return 'Title is required';
  if (ev.endTime && ev.startTime && ev.endTime < ev.startTime) return 'End time must be after start time';
  return null;
}

// Event listeners
prevBtn.addEventListener('click', () => { changeMonth(-1); });
nextBtn.addEventListener('click', () => { changeMonth(1); });
todayBtn.addEventListener('click', () => { const d = new Date(); viewYear = d.getFullYear(); viewMonth = d.getMonth(); render(); });

searchInput.addEventListener('input', () => render());

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') { e.preventDefault(); changeMonth(-1); }
  if (e.key === 'ArrowRight') { e.preventDefault(); changeMonth(1); }
  if (e.key.toLowerCase() === 't') { e.preventDefault(); const d = new Date(); viewYear = d.getFullYear(); viewMonth = d.getMonth(); render(); }
  if (e.key === '/' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); searchInput.focus(); searchInput.select(); }
});

function changeMonth(delta) {
  viewMonth += delta;
  if (viewMonth < 0) { viewMonth = 11; viewYear -= 1; }
  if (viewMonth > 11) { viewMonth = 0; viewYear += 1; }
  render();
}

// Dialog controls
closeDialogBtn.addEventListener('click', () => closeDialog());
cancelBtn.addEventListener('click', () => closeDialog());

eventForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const ev = createEventObjectFromForm();
  const err = validateEvent(ev);
  if (err) { alert(err); return; }
  store.upsert(ev);
  closeDialog();
  // Ensure month view renders the event. If date moved months, still fine.
  render();
});

deleteEventBtn.addEventListener('click', (e) => {
  e.preventDefault();
  const id = eventIdInput.value;
  const date = eventDateInput.value;
  if (!id) return;
  if (!confirm('Delete this event?')) return;
  store.delete(date, id);
  closeDialog();
  render();
});

// Export ICS
exportIcsBtn.addEventListener('click', () => {
  const ics = generateIcs(store.dateToEvents);
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'events.ics';
  a.click();
  URL.revokeObjectURL(url);
});

function escapeIcsText(text) {
  return text.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}
function toIcsDate(dateIso, time) {
  const d = fromIsoDate(dateIso);
  const y = d.getFullYear();
  const m = pad2(d.getMonth()+1);
  const da = pad2(d.getDate());
  if (time) {
    const [hh, mm] = time.split(':');
    return `${y}${m}${da}T${hh}${mm}00`;
  }
  // All day
  return `${y}${m}${da}`;
}
function generateIcs(dateToEvents) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Cursor Calendar//EN'
  ];
  for (const [dateIso, events] of Object.entries(dateToEvents)) {
    for (const ev of events) {
      lines.push('BEGIN:VEVENT');
      lines.push(`UID:${ev.id}@cursor-calendar`);
      if (ev.startTime) {
        lines.push(`DTSTART:${toIcsDate(dateIso, ev.startTime)}`);
        if (ev.endTime) lines.push(`DTEND:${toIcsDate(dateIso, ev.endTime)}`);
      } else {
        // All day event
        lines.push(`DTSTART;VALUE=DATE:${toIcsDate(dateIso)}`);
      }
      lines.push(`SUMMARY:${escapeIcsText(ev.title)}`);
      lines.push('END:VEVENT');
    }
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

// Initial render
render();