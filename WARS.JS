/* =========================================================
   Divine Ego — Guild War Room (Live Scoreboard)
   - Loads active + past wars from Supabase `wars`
   - Polls every 3s for live updates
   - Admin controls: Start / End / +/- points
   ========================================================= */
   (function () {
    const yearEl = document.getElementById('year');
    if (yearEl) yearEl.textContent = new Date().getFullYear();
  
    const POLL_MS = 3000;
    let wars = [];
    let activeWar = null;
  
    function esc(s) {
      return String(s ?? '').replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      }[c]));
    }
  
    function getSession() {
      try { return JSON.parse(localStorage.getItem('divine_ego_session') || 'null'); }
      catch { return null; }
    }
  
    function formatDate(iso) {
      try { return new Date(iso).toLocaleString(); } catch { return '—'; }
    }
  
    async function loadWars() {
      try {
        if (window.DB) wars = await DB.getWars();
      } catch (e) { console.warn('Wars load failed:', e); }
  
      if (!Array.isArray(wars)) wars = [];
  
      activeWar = wars.find(w => (w.status || '').toLowerCase() === 'live') || null;
      renderLive();
      renderHistory();
      toggleAdminPanel();
    }
  
    function renderLive() {
      const titleEl = document.getElementById('warTitle');
      const oppEl = document.getElementById('warOpponent');
      const ourEl = document.getElementById('warOurScore');
      const enemyEl = document.getElementById('warEnemyScore');
      const enemyLabel = document.getElementById('warEnemyLabel');
      const metaEl = document.getElementById('warMeta');
      const liveLabel = document.getElementById('warLiveLabel');
  
      if (!activeWar) {
        liveLabel.textContent = 'No live war right now';
        titleEl.textContent = 'No active war';
        oppEl.textContent = 'Waiting for the next Guild War.';
        ourEl.textContent = '0';
        enemyEl.textContent = '0';
        metaEl.textContent = '';
        return;
      }
  
      liveLabel.textContent = 'WAR LIVE';
      titleEl.textContent = activeWar.title || 'Guild War';
      oppEl.textContent = 'vs ' + (activeWar.opponent || 'Enemy Guild');
      ourEl.textContent = Number(activeWar.our_score) || 0;
      enemyEl.textContent = Number(activeWar.enemy_score) || 0;
      enemyLabel.textContent = activeWar.opponent || 'Enemy';
      metaEl.textContent = 'Started ' + formatDate(activeWar.started_at || activeWar.created_at);
    }
  
    function renderHistory() {
      const el = document.getElementById('warHistoryList');
      if (!el) return;
  
      const past = wars
        .filter(w => (w.status || '').toLowerCase() !== 'live')
        .sort((a, b) => new Date(b.ended_at || b.created_at) - new Date(a.ended_at || a.created_at));
  
      if (!past.length) {
        el.innerHTML = `<div class="war-history-empty">No past wars yet. Start the first war from Admin.</div>`;
        return;
      }
  
      el.innerHTML = past.map(w => {
        const won = Number(w.our_score) > Number(w.enemy_score);
        return `
          <div class="war-history-item ${won ? 'won' : 'lost'}">
            <div>
              <div class="war-history-title">${esc(w.title || 'Guild War')} vs ${esc(w.opponent || 'Enemy')}</div>
              <div class="war-history-meta">Ended ${formatDate(w.ended_at || w.created_at)}</div>
            </div>
            <div class="war-history-score">${Number(w.our_score) || 0} - ${Number(w.enemy_score) || 0}</div>
          </div>
        `;
      }).join('');
    }
  
    function toggleAdminPanel() {
      const session = getSession();
      const panel = document.getElementById('warAdmin');
      if (!panel) return;
      const isAdmin = session && session.role === 'admin';
      panel.style.display = isAdmin ? 'block' : 'none';
    }
  
    /* ===== Admin controls ===== */
    async function startNewWar() {
      const title = prompt('War title (e.g. Season 4 Guild War):', 'Guild War') || 'Guild War';
      const opponent = prompt('Opponent guild name:', 'Enemy Guild') || 'Enemy Guild';
  
      if (activeWar && (activeWar.status || '').toLowerCase() === 'live') {
        if (!confirm('There is already a live war. End it and start a new one?')) return;
        activeWar.status = 'ended';
        activeWar.ended_at = new Date().toISOString();
        await DB.saveWar(activeWar);
      }
  
      const newWar = {
        title, opponent,
        status: 'live',
        our_score: 0,
        enemy_score: 0,
        started_at: new Date().toISOString()
      };
      await DB.saveWar(newWar);
  
      if (window.Notifications) {
        await window.Notifications.add({
          userId: null,
          type: 'info',
          title: '⚔️ Guild War started!',
          text: `${title} vs ${opponent} — jump into War Room to watch live.`,
          icon: '⚔️'
        });
      }
  
      await loadWars();
    }
  
    async function endCurrentWar() {
      if (!activeWar) { alert('No live war.'); return; }
      if (!confirm('End current war?')) return;
  
      activeWar.status = 'ended';
      activeWar.ended_at = new Date().toISOString();
      await DB.saveWar(activeWar);
  
      const won = Number(activeWar.our_score) > Number(activeWar.enemy_score);
      if (window.Notifications) {
        await window.Notifications.add({
          userId: null,
          type: won ? 'success' : 'warning',
          title: won ? '🏆 War Won!' : 'War Ended',
          text: `${activeWar.title || 'Guild War'} ended ${activeWar.our_score} - ${activeWar.enemy_score}.`,
          icon: won ? '🏆' : '⚔️'
        });
      }
  
      await loadWars();
    }
  
    async function adjustScore(ourDelta, enemyDelta) {
      if (!activeWar) { alert('No live war.'); return; }
      activeWar.our_score = Math.max(0, (Number(activeWar.our_score) || 0) + ourDelta);
      activeWar.enemy_score = Math.max(0, (Number(activeWar.enemy_score) || 0) + enemyDelta);
      await DB.saveWar(activeWar);
      await loadWars();
    }
  
    document.getElementById('startWarBtn')?.addEventListener('click', startNewWar);
    document.getElementById('endWarBtn')?.addEventListener('click', endCurrentWar);
    document.getElementById('addOurBtn')?.addEventListener('click', () => adjustScore(1, 0));
    document.getElementById('subOurBtn')?.addEventListener('click', () => adjustScore(-1, 0));
    document.getElementById('addEnemyBtn')?.addEventListener('click', () => adjustScore(0, 1));
    document.getElementById('subEnemyBtn')?.addEventListener('click', () => adjustScore(0, -1));
  
    /* ===== Init + polling ===== */
    async function init() {
      await loadWars();
      setInterval(loadWars, POLL_MS);
    }
  
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  
    window.addEventListener('storage', (e) => {
      if (e.key === 'divine_ego_session') toggleAdminPanel();
    });
  })();