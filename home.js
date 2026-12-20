/* =========================================================
   Divine Ego — Home Page (Supabase connected + Profile Links)
   ========================================================= */
(function () {
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function num(v) { const x = Number(v); return Number.isFinite(x) ? x : 0; }

  function normalizeUrl(url) {
    const u = String(url || '').trim();
    if (!u) return '';
    if (/^https?:\/\//i.test(u)) return u;
    return 'https://' + u;
  }

  function formatDate(iso) {
    try { return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }); }
    catch { return ''; }
  }

  async function loadStats() {
    let members = [], events = [], applications = [];
    try {
      if (window.DB) {
        [members, events, applications] = await Promise.all([
          DB.getMembers(),
          DB.getEvents(),
          DB.getApplications()
        ]);
      }
    } catch (e) { console.warn('Home stats Supabase load failed:', e); }

    if (!members.length) members = JSON.parse(localStorage.getItem('divine_ego_members') || '[]');
    if (!events.length) events = JSON.parse(localStorage.getItem('divine_ego_events') || '[]');
    if (!applications.length) applications = JSON.parse(localStorage.getItem('divine_ego_applications') || '[]');

    const sm = document.getElementById('stat-members');
    const se = document.getElementById('stat-events');
    const sa = document.getElementById('stat-applications');
    if (sm) sm.textContent = members.length;
    if (se) se.textContent = events.length;
    if (sa) sa.textContent = applications.length;

    return { members, events, applications };
  }

  async function loadAnnouncements() {
    let anns = [];
    try {
      if (window.DB) anns = await DB.getAnnouncements();
    } catch (e) { console.warn('Announcements load failed:', e); }

    if (!anns.length) anns = JSON.parse(localStorage.getItem('divine_ego_announcements') || '[]');

    anns.sort((a, b) => {
      if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
      return new Date(b.created_at || b.createdAt) - new Date(a.created_at || a.createdAt);
    });

    const grid = document.getElementById('announcementsGrid');
    const empty = document.getElementById('announcementsEmpty');
    if (!grid || !empty) return;

    if (!anns.length) {
      grid.innerHTML = '';
      empty.classList.remove('hidden');
      return;
    }

    empty.classList.add('hidden');
    grid.innerHTML = anns.slice(0, 6).map(a => `
      <div class="ann-card ${a.pinned ? 'pinned' : ''}">
        <div class="ann-title">
          ${esc(a.title || 'Announcement')}
          ${a.pinned ? '<span class="ann-pin">Pinned</span>' : ''}
        </div>
        <div class="ann-meta">${formatDate(a.created_at || a.createdAt)}</div>
        <div class="ann-body">${esc(a.body || '')}</div>
      </div>
    `).join('');
  }

  function renderPodium(members) {
    const el = document.getElementById('homePodium');
    if (!el) return;

    const top3 = (members || [])
      .slice()
      .sort((a, b) => num(b.glory) - num(a.glory))
      .slice(0, 3);

    if (!top3.length) {
      el.innerHTML = `<div class="podium-empty">No champions yet. Be the first to earn glory.</div>`;
      return;
    }

    const order = [top3[1], top3[0], top3[2]].filter(Boolean);
    el.innerHTML = order.map(m => {
      const rank = top3.indexOf(m) + 1;
      const cls = rank === 1 ? 'first' : rank === 2 ? 'second' : 'third';
      const initial = (m.username || '?').trim().charAt(0).toUpperCase();
      const avatar = m.avatar ? `<img src="${m.avatar}" alt="" />` : initial;
      const link = normalizeUrl(m.profile_link || '');

      return `
        <div class="podium-card ${cls}" ${link ? `onclick="window.open('${esc(link)}', '_blank')" style="cursor:pointer;"` : ''}>
          ${rank === 1 ? '<div class="podium-crown">👑</div>' : ''}
          <span class="podium-rank-tag">#${rank}</span>
          <div class="podium-avatar">${avatar}</div>
          <div class="podium-name">${esc(m.username || 'Anonymous')}</div>
          <div class="podium-metric">${num(m.glory).toLocaleString()}</div>
          <div class="podium-metric-label">Glory</div>
          ${link ? `<div style="margin-top:6px;"><a href="${esc(link)}" target="_blank" rel="noopener noreferrer" class="podium-link-btn" onclick="event.stopPropagation()">▶ Link</a></div>` : ''}
        </div>
      `;
    }).join('');
  }

  async function init() {
    const { members } = await loadStats();
    await loadAnnouncements();
    renderPodium(members);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.addEventListener('storage', (e) => {
    if (['divine_ego_members', 'divine_ego_announcements', 'divine_ego_events', 'divine_ego_applications'].includes(e.key)) {
      init();
    }
  });
})();

async function loadSeasonBanner() {
  try {
    const seasons = window.DB ? await DB.getSeasons() : [];
    const active = (seasons || []).find(s => (s.status || '').toLowerCase() === 'active');
    if (active) {
      const badge = document.querySelector('.hero-badge');
      if (badge) badge.innerHTML = `<span class="dot"></span>${active.name} · Recruitment open`;
    }
  } catch {}
}
loadSeasonBanner();