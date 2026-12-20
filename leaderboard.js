/* =========================================================
   Divine Ego — Leaderboard (Supabase, all players + Link support)
   ========================================================= */
(function () {
  const state = {
    mainTab: 'guild', guildCat: 'glory', playerCat: 'kills',
    tournamentCat: 'squad', challengeCat: '1v1',
    period: 'all', mode: 'all', search: '', sort: 'desc'
  };

  let members = [];
  let tournaments = [];
  let challenges = [];

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }
  function n(v) { const x = Number(v); return Number.isFinite(x) ? x : 0; }
  function winRate(m) { const w = n(m.wins), l = n(m.losses), t = w + l; return t ? (w / t) * 100 : 0; }
  function kd(m) { const k = n(m.kills), l = n(m.losses), d = n(m.deaths); const den = d > 0 ? d : l; return den > 0 ? k / den : k; }

  function normalizeUrl(url) {
    const u = String(url || '').trim();
    if (!u) return '';
    if (/^https?:\/\//i.test(u)) return u;
    return 'https://' + u;
  }

  function getLink(m) {
    return normalizeUrl(m?.profile_link || m?.link || m?.youtube || m?.social_link || '');
  }

  function getMembers() {
    return members
      .filter(m => m && (m.username || m.email))
      .filter(m => !state.search || (m.username || '').toLowerCase().includes(state.search.toLowerCase()));
  }

  function renderPodium() {
    const el = document.getElementById('lbPodium');
    if (!el) return;
    const top3 = getMembers().slice().sort((a, b) => n(b.glory) - n(a.glory)).slice(0, 3);
    if (!top3.length) { el.innerHTML = `<div class="lb-empty">No champions yet.</div>`; return; }

    const order = [top3[1], top3[0], top3[2]].filter(Boolean);
    el.innerHTML = order.map(m => {
      const rank = top3.indexOf(m) + 1;
      const cls = rank === 1 ? 'first' : rank === 2 ? 'second' : 'third';
      const initial = (m.username || '?').charAt(0).toUpperCase();
      const avatar = m.avatar ? `<img src="${m.avatar}" alt="" />` : initial;
      const link = getLink(m);
      return `
        <div class="podium-card ${cls}" data-player-id="${esc(m.id || '')}">
          ${rank === 1 ? '<div class="podium-crown">👑</div>' : ''}
          <span class="podium-rank-tag">#${rank}</span>
          <div class="podium-avatar">${avatar}</div>
          <div class="podium-name">${esc(m.username || 'Anonymous')}</div>
          <div class="podium-role">${esc((m.role || 'member').toUpperCase())}</div>
          <div class="podium-metric">${n(m.glory).toLocaleString()}</div>
          <div class="podium-metric-label">Glory</div>
          ${link ? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer" class="podium-link-btn" onclick="event.stopPropagation()">▶ YouTube / Link</a>` : ''}
        </div>
      `;
    }).join('');
    el.querySelectorAll('.podium-card').forEach(c => c.addEventListener('click', () => openDrawer(c.dataset.playerId)));
  }

  function setupTabs() {
    document.querySelectorAll('.main-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        state.mainTab = btn.dataset.tab;
        document.querySelectorAll('.main-tab').forEach(b => b.classList.toggle('active', b === btn));
        ['guild', 'player', 'tournament', 'challenge'].forEach(t => {
          document.getElementById('panel-' + t)?.classList.toggle('hidden', t !== state.mainTab);
        });
        renderCurrent();
      });
    });
    setupPills('guildCatPills', 'guildCat');
    setupPills('playerCatPills', 'playerCat');
    setupPills('tournamentCatPills', 'tournamentCat');
    setupPills('challengeCatPills', 'challengeCat');
  }

  function setupPills(id, stateKey) {
    const wrap = document.getElementById(id);
    if (!wrap) return;
    wrap.querySelectorAll('.pill').forEach(btn => {
      btn.addEventListener('click', () => {
        state[stateKey] = btn.dataset.cat;
        wrap.querySelectorAll('.pill').forEach(b => b.classList.toggle('active', b === btn));
        renderCurrent();
      });
    });
  }

  function setupFilters() {
    document.getElementById('filterPeriod')?.addEventListener('change', e => { state.period = e.target.value; renderCurrent(); });
    document.getElementById('filterMode')?.addEventListener('change', e => { state.mode = e.target.value; renderCurrent(); });
    document.getElementById('filterSearch')?.addEventListener('input', e => { state.search = e.target.value.trim(); renderPodium(); renderCurrent(); });
    document.getElementById('filterSort')?.addEventListener('change', e => { state.sort = e.target.value; renderCurrent(); });
  }

  function metricFor(m, cat) {
    switch (cat) {
      case 'glory': return n(m.glory);
      case 'warPoints': return n(m.war_points ?? m.warPoints);
      case 'rank': return rankScore(m.rank);
      case 'kills': return n(m.kills);
      case 'wins': return n(m.wins);
      case 'mvp': return n(m.mvps);
      case 'winrate': return winRate(m);
      default: return n(m.glory);
    }
  }
  function metricLabel(cat) {
    return { glory:'Glory', warPoints:'War Points', rank:'Rank Score', kills:'Kills', wins:'Wins', mvp:'MVPs', winrate:'Win Rate' }[cat] || 'Score';
  }
  function rankScore(rank) {
    const order = ['bronze','silver','gold','platinum','diamond','heroic','grandmaster'];
    return order.indexOf(String(rank || '').toLowerCase()) + 1;
  }
  function formatMetric(v, cat) {
    if (cat === 'winrate') return v.toFixed(1) + '%';
    if (cat === 'rank') {
      const order = ['bronze','silver','gold','platinum','diamond','heroic','grandmaster'];
      const i = Math.round(v) - 1;
      return i >= 0 ? order[i].replace(/^./, c => c.toUpperCase()) : '—';
    }
    return Math.round(v).toLocaleString();
  }

  function renderStandardBoard(el, cat) {
    if (!el) return;
    const list = getMembers().map(m => ({ ...m, _v: metricFor(m, cat) }))
      .sort((a, b) => state.sort === 'asc' ? a._v - b._v : b._v - a._v);

    if (!list.length) {
      el.innerHTML = `<div class="lb-empty">No players found. Check Supabase members table & grants.</div>`;
      return;
    }

    const rows = list.map((m, i) => {
      const rank = i + 1;
      const top = rank <= 3 ? `top-${rank}` : '';
      const initial = (m.username || '?').charAt(0).toUpperCase();
      const avatar = m.avatar ? `<img src="${m.avatar}" alt="" />` : initial;
      const wr = winRate(m);
      const link = getLink(m);
      return `
        <div class="lb-row ${top}" data-player-id="${esc(m.id || '')}">
          <div class="lb-rank">#${rank}</div>
          <div class="lb-avatar">${avatar}</div>
          <div class="lb-player">
            <div class="lb-name">${esc(m.username || 'Anonymous')}${m.role ? `<span class="lb-role">${esc(m.role)}</span>` : ''}</div>
            <div class="lb-sub">${n(m.wins)}W · ${n(m.kills)} kills · ${esc(m.rank || 'Unranked')}</div>
            <div class="lb-winbar"><div class="lb-winbar-fill" style="width:${wr.toFixed(0)}%"></div></div>
            ${link ? `<div style="margin-top:6px;"><a href="${esc(link)}" target="_blank" rel="noopener noreferrer" class="lb-link-btn" style="display:inline-block;padding:3px 10px;border-radius:999px;background:rgba(255,122,0,.18);color:#ff9a3c;font-size:.74rem;font-weight:700;text-decoration:none;" onclick="event.stopPropagation()">▶ YouTube / Link</a></div>` : ''}
          </div>
          <div class="lb-metric lb-metric-accent"><span class="lb-metric-label">${esc(metricLabel(cat))}</span>${esc(formatMetric(m._v, cat))}</div>
          <div class="lb-metric"><span class="lb-metric-label">K/D</span>${kd(m).toFixed(2)}</div>
          <div class="lb-metric"><span class="lb-metric-label">MVPs</span>${n(m.mvps)}</div>
        </div>
      `;
    }).join('');

    el.innerHTML = `
      <div class="lb-board-head">
        <div><div class="lb-board-title">${esc(metricLabel(cat))} Ranking</div><div class="lb-board-sub">Click any player to view full stats</div></div>
        <div class="lb-board-sub">${list.length} player${list.length === 1 ? '' : 's'}</div>
      </div>
      <div class="lb-rows">${rows}</div>
    `;
    el.querySelectorAll('.lb-row').forEach(r => r.addEventListener('click', () => openDrawer(r.dataset.playerId)));
  }

  function renderTournamentBoard() {
    const el = document.getElementById('tournamentBoard');
    if (!el) return;
    const mode = state.tournamentCat;
    const list = tournaments.filter(t => !t.mode || String(t.mode).toLowerCase() === mode)
      .sort((a, b) => n(b.total_points ?? b.totalPoints) - n(a.total_points ?? a.totalPoints));
    if (!list.length) { el.innerHTML = `<div class="lb-empty">No ${esc(mode)} tournament results yet.</div>`; return; }

    el.innerHTML = `
      <div class="lb-board-head"><div><div class="lb-board-title">${esc(mode.toUpperCase())} Tournament Standings</div><div class="lb-board-sub">Matches · Booyahs · Kills · Placement + Kill points</div></div></div>
      <div style="overflow-x:auto;"><table class="tour-table">
        <thead><tr><th>Pos</th><th>Team / Player</th><th class="num">Matches</th><th class="num">Booyahs</th><th class="num">Kills</th><th class="num">Placement</th><th class="num">Kill pts</th><th class="num">Total</th></tr></thead>
        <tbody>${list.map((t, i) => `<tr><td>#${i + 1}</td><td>${esc(t.name || t.team || 'Team')}</td><td class="num">${n(t.matches)}</td><td class="num">${n(t.booyahs)}</td><td class="num">${n(t.kills)}</td><td class="num">${n(t.placement_points ?? t.placementPoints)}</td><td class="num">${n(t.kill_points ?? t.killPoints)}</td><td class="num total">${n(t.total_points ?? t.totalPoints)}</td></tr>`).join('')}</tbody>
      </table></div>
    `;
  }

  function renderChallengeBoard() {
    const el = document.getElementById('challengeBoard');
    if (!el) return;
    const cat = state.challengeCat;
    const list = challenges.filter(c => !c.type || String(c.type).toLowerCase() === cat)
      .sort((a, b) => n(b.points) - n(a.points));
    if (!list.length) { el.innerHTML = `<div class="lb-empty">No ${esc(cat.toUpperCase())} challenge rankings yet.</div>`; return; }

    el.innerHTML = `
      <div class="lb-board-head"><div><div class="lb-board-title">${esc(cat.toUpperCase())} Challenges</div><div class="lb-board-sub">Internal Divine Ego competitions</div></div></div>
      <div class="lb-rows">${list.map((c, i) => {
        const rank = i + 1, top = rank <= 3 ? `top-${rank}` : '';
        const initial = (c.name || '?').charAt(0).toUpperCase();
        return `<div class="lb-row ${top}"><div class="lb-rank">#${rank}</div><div class="lb-avatar">${initial}</div><div class="lb-player"><div class="lb-name">${esc(c.name || 'Member')}</div><div class="lb-sub">${n(c.wins)}W · ${n(c.losses)}L</div></div><div class="lb-metric lb-metric-accent"><span class="lb-metric-label">Points</span>${n(c.points).toLocaleString()}</div><div class="lb-metric"><span class="lb-metric-label">Streak</span>${n(c.streak)}</div><div class="lb-metric"><span class="lb-metric-label">Win %</span>${(n(c.wins) + n(c.losses) ? (n(c.wins) / (n(c.wins) + n(c.losses)) * 100).toFixed(0) : '0')}%</div></div>`;
      }).join('')}</div>
    `;
  }

  function renderCurrent() {
    if (state.mainTab === 'guild') renderStandardBoard(document.getElementById('guildBoard'), state.guildCat);
    if (state.mainTab === 'player') renderStandardBoard(document.getElementById('playerBoard'), state.playerCat);
    if (state.mainTab === 'tournament') renderTournamentBoard();
    if (state.mainTab === 'challenge') renderChallengeBoard();
  }

  function openDrawer(id) {
    const m = members.find(x => String(x.id) === String(id));
    if (!m) return;
    const drawer = document.getElementById('playerDrawer');
    const overlay = document.getElementById('playerDrawerOverlay');
    const content = document.getElementById('drawerContent');
    if (!drawer || !overlay || !content) return;

    const initial = (m.username || '?').charAt(0).toUpperCase();
    const avatar = m.avatar ? `<img src="${m.avatar}" alt="" />` : initial;
    const link = getLink(m);

    content.innerHTML = `
      <div class="drawer-hero"><div class="drawer-avatar">${avatar}</div><div class="drawer-name">${esc(m.username || 'Anonymous')}</div><div class="drawer-role">${esc((m.role || 'member').toUpperCase())}</div></div>
      ${link ? `<div style="text-align:center;margin-bottom:16px;"><a href="${esc(link)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:10px 18px;border-radius:999px;background:var(--accent);color:#000;font-weight:800;text-decoration:none;">▶ YouTube / Open Link</a></div>` : ''}
      <div class="drawer-stats">
        <div class="drawer-stat"><div class="drawer-stat-label">Current Rank</div><div class="drawer-stat-value accent">${esc(m.rank || 'Unranked')}</div></div>
        <div class="drawer-stat"><div class="drawer-stat-label">Guild Glory</div><div class="drawer-stat-value accent">${n(m.glory).toLocaleString()}</div></div>
        <div class="drawer-stat"><div class="drawer-stat-label">Guild War Points</div><div class="drawer-stat-value">${n(m.war_points ?? m.warPoints).toLocaleString()}</div></div>
        <div class="drawer-stat"><div class="drawer-stat-label">Total Kills</div><div class="drawer-stat-value">${n(m.kills).toLocaleString()}</div></div>
        <div class="drawer-stat"><div class="drawer-stat-label">Total Wins</div><div class="drawer-stat-value">${n(m.wins).toLocaleString()}</div></div>
        <div class="drawer-stat"><div class="drawer-stat-label">MVP Awards</div><div class="drawer-stat-value">${n(m.mvps).toLocaleString()}</div></div>
        <div class="drawer-stat"><div class="drawer-stat-label">Matches Played</div><div class="drawer-stat-value">${n(m.matches_count ?? m.matchesCount)}</div></div>
        <div class="drawer-stat"><div class="drawer-stat-label">Win Rate</div><div class="drawer-stat-value accent">${winRate(m).toFixed(1)}%</div></div>
      </div>
    `;
    drawer.classList.add('open'); overlay.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
  }

  function closeDrawer() {
    document.getElementById('playerDrawer')?.classList.remove('open');
    document.getElementById('playerDrawerOverlay')?.classList.remove('open');
  }

  function setupDrawer() {
    document.getElementById('drawerClose')?.addEventListener('click', closeDrawer);
    document.getElementById('playerDrawerOverlay')?.addEventListener('click', closeDrawer);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDrawer(); });
  }

  function renderMovements() {
    const el = document.getElementById('lbMovements');
    if (!el) return;
    const list = getMembers().slice().sort((a, b) => n(b.glory) - n(a.glory));
    if (!list.length) { el.innerHTML = `<div class="lb-empty">No ranking movement yet.</div>`; return; }
    el.innerHTML = list.slice(0, 5).map((m, i) => `
      <div class="movement-item"><span class="movement-arrow up">—</span>
        <div class="movement-info"><div class="movement-name">${esc(m.username || 'Member')}</div><div class="movement-detail">Rank #${i + 1} · ${n(m.glory).toLocaleString()} glory</div></div>
      </div>
    `).join('');
  }

  function renderChampions() {
    const el = document.getElementById('lbChampions');
    if (!el) return;
    const list = getMembers();
    if (!list.length) { el.innerHTML = `<div class="lb-empty">No monthly champions yet.</div>`; return; }
    const top = fn => list.slice().sort((a, b) => fn(b) - fn(a))[0];
    const champs = [
      { icon: '🏆', label: 'Glory Champion', m: top(m => n(m.glory)) },
      { icon: '⚔️', label: 'Guild War Champion', m: top(m => n(m.war_points ?? m.warPoints)) },
      { icon: '💀', label: 'Best Killer', m: top(m => n(m.kills)) },
      { icon: '🏅', label: 'Best MVP', m: top(m => n(m.mvps)) },
      { icon: '🔥', label: 'Player of the Month', m: top(m => n(m.glory) + n(m.kills) * 10) }
    ];
    el.innerHTML = champs.map(c => `
      <div class="champion-card"><div class="champion-icon">${c.icon}</div>
        <div><div class="champion-label">${esc(c.label)}</div><div class="champion-name">${esc(c.m?.username || '—')}</div></div>
      </div>
    `).join('');
  }

  async function loadData() {
    let loadedFromDB = false;
    try {
      if (window.DB) {
        members = await DB.getMembers();
        tournaments = await DB.getTournaments();
        challenges = await DB.getChallenges();
        loadedFromDB = true;
        console.log('Leaderboard loaded members from Supabase:', members.length, members);
      }
    } catch (e) { console.warn('Supabase load failed:', e); }

    if (!loadedFromDB) {
      members = JSON.parse(localStorage.getItem('divine_ego_members') || '[]');
      tournaments = JSON.parse(localStorage.getItem('divine_ego_tournaments') || '[]');
      challenges = JSON.parse(localStorage.getItem('divine_ego_challenges') || '[]');
      console.log('Leaderboard loaded from localStorage:', members.length);
    }
  }

  async function init() {
    setupTabs();
    setupFilters();
    setupDrawer();
    await loadData();
    renderPodium();
    renderCurrent();
    renderMovements();
    renderChampions();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();