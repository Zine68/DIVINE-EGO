/* =========================================================
   Divine Ego — Roster Page (Supabase connected + Direct Challenge)
   ========================================================= */
   (function () {
    const yearEl = document.getElementById('year');
    if (yearEl) yearEl.textContent = new Date().getFullYear();
  
    const ROLE_ORDER = ['leader', 'co-leader', 'officer', 'member'];
  
    let members = [];
    let currentRole = 'all';
    let searchTerm = '';
  
    function esc(s) {
      return String(s ?? '').replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      }[c]));
    }
    function num(v) { const x = Number(v); return Number.isFinite(x) ? x : 0; }
    function normRole(r) {
      const x = String(r || 'member').toLowerCase();
      return ROLE_ORDER.includes(x) ? x : 'member';
    }
    function winRate(m) {
      const w = num(m.wins), l = num(m.losses), t = w + l;
      return t ? (w / t) * 100 : 0;
    }
  
    function renderCounts() {
      const counts = { total: members.length, leader: 0, 'co-leader': 0, officer: 0 };
      members.forEach(m => {
        const r = normRole(m.role);
        if (counts[r] !== undefined) counts[r]++;
      });
      document.getElementById('rcount-total').textContent = counts.total;
      document.getElementById('rcount-leader').textContent = counts.leader;
      document.getElementById('rcount-coleader').textContent = counts['co-leader'];
      document.getElementById('rcount-officer').textContent = counts.officer;
    }
  
    function renderGrid() {
      const grid = document.getElementById('rosterGrid');
      if (!grid) return;
  
      let list = members.slice();
      if (currentRole !== 'all') list = list.filter(m => normRole(m.role) === currentRole);
      if (searchTerm) list = list.filter(m => (m.username || '').toLowerCase().includes(searchTerm));
  
      list.sort((a, b) => {
        const ra = ROLE_ORDER.indexOf(normRole(a.role));
        const rb = ROLE_ORDER.indexOf(normRole(b.role));
        if (ra !== rb) return ra - rb;
        return num(b.glory) - num(a.glory);
      });
  
      if (!list.length) {
        grid.innerHTML = `<div class="roster-empty">No members found in this category.</div>`;
        return;
      }
  
      grid.innerHTML = list.map(m => {
        const role = normRole(m.role);
        const initial = (m.username || '?').trim().charAt(0).toUpperCase();
        const avatar = m.avatar ? `<img src="${m.avatar}" alt="" />` : initial;
        return `
          <div class="roster-card" data-role="${role}" data-member-id="${esc(m.id)}">
            <div class="roster-avatar">${avatar}</div>
            <div class="roster-name">${esc(m.username || 'Anonymous')}</div>
            <div class="roster-role ${role}">${role}</div>
            <div class="roster-meta">${esc(m.rank || 'Unranked')} · ${esc(m.favorite_mode || 'Free Fire')}</div>
            <div class="roster-mini-stats">
              <div class="rms"><span>Glory</span><strong>${num(m.glory).toLocaleString()}</strong></div>
              <div class="rms"><span>Wins</span><strong>${num(m.wins)}</strong></div>
              <div class="rms"><span>Kills</span><strong>${num(m.kills)}</strong></div>
            </div>
            <div class="roster-challenge-row">
              <button class="btn btn-outline" data-challenge="${esc(m.id)}" type="button">⚔️ Challenge</button>
            </div>
          </div>
        `;
      }).join('');
  
      // Open profile detail modal on card click
      grid.querySelectorAll('.roster-card').forEach(card => {
        card.style.cursor = 'pointer';
        card.addEventListener('click', (e) => {
          if (e.target.closest('[data-challenge]')) return;
          openModal(card.dataset.memberId);
        });
      });
  
      // Challenge button
      grid.querySelectorAll('[data-challenge]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          openChallengeRequest(btn.dataset.challenge);
        });
      });
    }
  
    function openModal(id) {
      const m = members.find(x => String(x.id) === String(id));
      if (!m) return;
  
      const modal = document.getElementById('rosterModal');
      const nameEl = document.getElementById('rosterModalName');
      const body = document.getElementById('rosterModalBody');
      if (!modal || !nameEl || !body) return;
  
      const role = normRole(m.role);
      const initial = (m.username || '?').trim().charAt(0).toUpperCase();
      const avatar = m.avatar ? `<img src="${m.avatar}" alt="" />` : initial;
  
      nameEl.textContent = m.username || 'Member';
      body.innerHTML = `
        <div class="roster-modal-hero">
          <div class="roster-modal-avatar">${avatar}</div>
          <div class="roster-role ${role}">${role}</div>
          <p style="color:var(--muted);font-size:.86rem;margin-top:10px;">
            ${esc(m.bio || 'Divine Ego member.')}
          </p>
        </div>
        <div class="roster-modal-stats">
          <div class="rms-card"><span>Rank</span><strong>${esc(m.rank || 'Unranked')}</strong></div>
          <div class="rms-card"><span>Glory</span><strong>${num(m.glory).toLocaleString()}</strong></div>
          <div class="rms-card"><span>War Points</span><strong>${num(m.war_points).toLocaleString()}</strong></div>
          <div class="rms-card"><span>Kills</span><strong>${num(m.kills)}</strong></div>
          <div class="rms-card"><span>Wins</span><strong>${num(m.wins)}</strong></div>
          <div class="rms-card"><span>Losses</span><strong>${num(m.losses)}</strong></div>
          <div class="rms-card"><span>MVPs</span><strong>${num(m.mvps)}</strong></div>
          <div class="rms-card"><span>Win Rate</span><strong>${winRate(m).toFixed(1)}%</strong></div>
        </div>
      `;
      modal.classList.remove('hidden');
      document.body.style.overflow = 'hidden';
    }
  
    function closeModal() {
      document.getElementById('rosterModal')?.classList.add('hidden');
      document.body.style.overflow = '';
    }
  
    function bindModalEvents() {
      document.getElementById('rosterModalClose')?.addEventListener('click', closeModal);
      document.getElementById('rosterModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'rosterModal') closeModal();
      });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
    }
  
    function bindFilters() {
      document.querySelectorAll('#rosterTabs .rtab').forEach(tab => {
        tab.addEventListener('click', () => {
          currentRole = tab.dataset.role;
          document.querySelectorAll('#rosterTabs .rtab').forEach(t => t.classList.toggle('active', t === tab));
          renderGrid();
        });
      });
  
      document.getElementById('rosterSearch')?.addEventListener('input', (e) => {
        searchTerm = e.target.value.trim().toLowerCase();
        renderGrid();
      });
    }
  
    /* ===== Challenge Request ===== */
    async function openChallengeRequest(opponentId) {
      const session = (() => {
        try { return JSON.parse(localStorage.getItem('divine_ego_session') || 'null'); }
        catch { return null; }
      })();
      if (!session || !session.id) {
        alert('Log in to challenge players.');
        window.location.href = 'login.html';
        return;
      }
  
      const me = members.find(m => String(m.id) === String(session.id));
      const opp = members.find(m => String(m.id) === String(opponentId));
      if (!me || !opp) return;
      if (String(me.id) === String(opp.id)) { alert("You can't challenge yourself."); return; }
  
      const type = prompt('Challenge type? (1v1 / duo / squad / cs)', '1v1') || '1v1';
      if (!['1v1','duo','squad','cs'].includes(type.toLowerCase())) return;
  
      const req = {
        from_id: me.id,
        from_name: me.username,
        to_id: opp.id,
        to_name: opp.username,
        type: type.toLowerCase(),
        status: 'pending',
        created_at: new Date().toISOString()
      };
  
      try {
        await DB.saveChallengeRequest(req);
        if (window.Notifications) {
          await window.Notifications.add({
            userId: opp.id,
            type: 'info',
            title: `⚔️ Challenge from ${me.username}`,
            text: `${me.username} challenged you to a ${type.toUpperCase()} match. Open Challenges to accept or decline.`,
            icon: '⚔️'
          });
        }
        alert(`Challenge sent to ${opp.username}!`);
      } catch (err) {
        console.error(err);
        alert('Could not send challenge.');
      }
    }
  
    async function loadMembers() {
      try {
        if (window.DB) members = await DB.getMembers();
      } catch (e) { console.warn('Roster Supabase load failed:', e); }
      if (!members.length) members = JSON.parse(localStorage.getItem('divine_ego_members') || '[]');
    }
  
    async function init() {
      bindModalEvents();
      bindFilters();
      await loadMembers();
      renderCounts();
      renderGrid();
    }
  
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  
    window.addEventListener('storage', (e) => {
      if (e.key === 'divine_ego_members') init();
    });
  })();