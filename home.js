/* =========================================================
   Divine Ego — Home Page (Auto-refresh + Sound + Live Counters)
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

  function formatDate(iso) {
    try { return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }); }
    catch { return ''; }
  }

  function iconsFor(m) {
    if (!window.SocialLinks) return '';
    const html = SocialLinks.renderIcons(m, { size: 15 });
    if (!html) return '';
    return `<div class="podium-social-icons">${html}</div>`;
  }

  function animateCount(el, target, duration = 900) {
    if (!el) return;
    const start = 0;
    const end = Number(target) || 0;
    const startTime = performance.now();
    function step(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.round(start + (end - start) * eased);
      if (progress < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  let lastMembers = -1;
  let lastApps = -1;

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

    if (lastMembers !== -1 && members.length > lastMembers && window.SoundFX) SoundFX.pop();
    if (lastApps !== -1 && applications.length > lastApps && window.SoundFX) SoundFX.bell();
    lastMembers = members.length;
    lastApps = applications.length;

    animateCount(document.getElementById('stat-members'), members.length);
    animateCount(document.getElementById('stat-events'), events.length);
    animateCount(document.getElementById('stat-applications'), applications.length);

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

      return `
        <div class="podium-card ${cls}" data-player-id="${esc(m.id || '')}">
          ${rank === 1 ? '<div class="podium-crown">👑</div>' : ''}
          <span class="podium-rank-tag">#${rank}</span>
          <div class="podium-avatar">${avatar}</div>
          <div class="podium-name">${esc(m.username || 'Anonymous')}</div>
          <div class="podium-metric">${num(m.glory).toLocaleString()}</div>
          <div class="podium-metric-label">Glory</div>
          ${iconsFor(m)}
        </div>
      `;
    }).join('');

    el.querySelectorAll('.podium-card').forEach(card => {
      card.style.cursor = 'pointer';
      card.addEventListener('click', () => {
        const id = card.dataset.playerId;
        if (id) window.location.href = `view-profile.html?id=${encodeURIComponent(id)}`;
      });
    });
  }

  async function init() {
    const { members } = await loadStats();
    await loadAnnouncements();
    renderPodium(members);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  /* #9 Live Auto-Refresh every 30s */
  setInterval(() => {
    init();
  }, 30000);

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