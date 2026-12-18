/* =========================================================
   Divine Ego — Events Page (Supabase connected)
   ========================================================= */
   (function () {
    const yearEl = document.getElementById('year');
    if (yearEl) yearEl.textContent = new Date().getFullYear();
  
    let events = [];
    let currentFilter = 'all';
    let searchTerm = '';
  
    function esc(s) {
      return String(s ?? '').replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      }[c]));
    }
  
    function parseDate(ev) {
      if (!ev.date) return null;
      const d = new Date(ev.date + (ev.time ? 'T' + ev.time : 'T00:00:00'));
      return isNaN(d) ? new Date(ev.date) : d;
    }
  
    function isPast(ev) {
      const d = parseDate(ev);
      if (!d) return false;
      return d.getTime() < Date.now();
    }
  
    function formatTime(t) {
      if (!t) return '';
      const [h, m] = t.split(':');
      const d = new Date();
      d.setHours(Number(h) || 0, Number(m) || 0, 0);
      return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    }
  
    function renderStats() {
      const total = events.length;
      const past = events.filter(isPast).length;
      const upcoming = total - past;
  
      document.getElementById('ecount-total').textContent = total;
      document.getElementById('ecount-upcoming').textContent = upcoming;
      document.getElementById('ecount-past').textContent = past;
  
      const nextEv = events
        .filter(ev => !isPast(ev))
        .sort((a, b) => parseDate(a) - parseDate(b))[0];
  
      document.getElementById('ecount-next').textContent =
        nextEv ? parseDate(nextEv).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '—';
    }
  
    function renderGrid() {
      const grid = document.getElementById('eventsGrid');
      if (!grid) return;
  
      let list = events.slice();
  
      if (currentFilter === 'upcoming') list = list.filter(ev => !isPast(ev));
      else if (currentFilter === 'past') list = list.filter(ev => isPast(ev));
      else if (currentFilter !== 'all') list = list.filter(ev => (ev.tag || '').toLowerCase() === currentFilter.toLowerCase());
  
      if (searchTerm) {
        const s = searchTerm.toLowerCase();
        list = list.filter(ev =>
          (ev.title || '').toLowerCase().includes(s) ||
          (ev.location || '').toLowerCase().includes(s) ||
          (ev.description || '').toLowerCase().includes(s)
        );
      }
  
      list.sort((a, b) => (parseDate(a) || 0) - (parseDate(b) || 0));
  
      if (!list.length) {
        grid.innerHTML = `<div class="events-empty">No events found matching your filter.</div>`;
        return;
      }
  
      grid.innerHTML = list.map(ev => {
        const d = parseDate(ev);
        const past = isPast(ev);
        const day = d ? String(d.getDate()).padStart(2, '0') : '—';
        const month = d ? d.toLocaleDateString(undefined, { month: 'short' }) : '';
        const time = formatTime(ev.time);
  
        return `
          <article class="event-card ${past ? 'past' : ''}">
            <div class="event-date">
              <div class="event-day">${day}</div>
              <div class="event-month">${month}</div>
            </div>
            <div class="event-body">
              <div class="event-title">
                ${esc(ev.title || 'Untitled Event')}
                ${ev.tag ? `<span class="event-tag ${past ? 'completed' : ''}">${esc(ev.tag)}</span>` : ''}
              </div>
              <div class="event-meta">
                ${time ? time + ' · ' : ''}${esc(ev.mode || 'Any mode')}${ev.location ? ' · ' + esc(ev.location) : ''}
              </div>
              ${ev.description ? `<div class="event-desc">${esc(ev.description)}</div>` : ''}
              <div class="event-actions">
                ${!past ? `<button class="event-btn" data-ics="${esc(ev.id)}">+ Add to Calendar</button>` : `<span class="event-btn" style="cursor:default;">Completed</span>`}
              </div>
            </div>
          </article>
        `;
      }).join('');
  
      grid.querySelectorAll('[data-ics]').forEach(btn => {
        btn.addEventListener('click', () => downloadICS(btn.dataset.ics));
      });
    }
  
    function downloadICS(id) {
      const ev = events.find(x => String(x.id) === String(id));
      if (!ev) return;
  
      const d = parseDate(ev) || new Date();
      const end = new Date(d.getTime() + 60 * 60 * 1000);
      const fmt = (dt) => dt.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  
      const ics = [
        'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Divine Ego//Events//EN',
        'BEGIN:VEVENT',
        `UID:${ev.id}@divineego`,
        `DTSTAMP:${fmt(new Date())}`,
        `DTSTART:${fmt(d)}`,
        `DTEND:${fmt(end)}`,
        `SUMMARY:${ev.title || 'Divine Ego Event'}`,
        `DESCRIPTION:${(ev.description || '').replace(/\n/g, '\\n')}`,
        `LOCATION:${ev.location || ''}`,
        'END:VEVENT', 'END:VCALENDAR'
      ].join('\r\n');
  
      const blob = new Blob([ics], { type: 'text/calendar' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `divine-ego-${(ev.title || 'event').replace(/\s+/g, '-').toLowerCase()}.ics`;
      a.click();
      URL.revokeObjectURL(url);
    }
  
    document.querySelectorAll('#eventsTabs .etab').forEach(tab => {
      tab.addEventListener('click', () => {
        currentFilter = tab.dataset.filter;
        document.querySelectorAll('#eventsTabs .etab').forEach(t => t.classList.toggle('active', t === tab));
        renderGrid();
      });
    });
  
    document.getElementById('eventsSearch')?.addEventListener('input', (e) => {
      searchTerm = e.target.value.trim();
      renderGrid();
    });
  
    async function loadEvents() {
      let loadedFromDB = false;
      try {
        if (window.DB) {
          const data = await DB.getEvents();
          if (Array.isArray(data)) {
            events = data;
            loadedFromDB = true;
          }
        }
      } catch (e) { console.warn('Events Supabase load failed:', e); }
  
      if (!loadedFromDB) {
        events = JSON.parse(localStorage.getItem('divine_ego_events') || '[]');
      }
    }
  
    async function init() {
      await loadEvents();
      renderStats();
      renderGrid();
    }
  
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  
    window.addEventListener('storage', (e) => {
      if (e.key === 'divine_ego_events') init();
    });
  })();