/* =========================================================
   Divine Ego — Hall of Fame (Season Archive)
   ========================================================= */
   (function () {
    const yearEl = document.getElementById('year');
    if (yearEl) yearEl.textContent = new Date().getFullYear();
  
    function esc(s) {
      return String(s ?? '').replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      }[c]));
    }
  
    function formatDate(iso) {
      try { return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }); }
      catch { return '—'; }
    }
  
    async function loadAll() {
      let seasons = [], archive = [];
      try {
        if (window.DB) {
          [seasons, archive] = await Promise.all([DB.getSeasons(), DB.getSeasonArchive()]);
        }
      } catch (e) { console.warn('Hall of Fame load failed:', e); }
  
      if (!seasons.length) seasons = JSON.parse(localStorage.getItem('divine_ego_seasons') || '[]');
      if (!archive.length) archive = JSON.parse(localStorage.getItem('divine_ego_season_archive') || '[]');
  
      const active = (seasons || []).find(s => (s.status || '').toLowerCase() === 'active');
      const banner = document.getElementById('hofCurrentBanner');
      if (active && banner) {
        banner.style.display = 'block';
        document.getElementById('hofCurrentName').textContent = active.name || 'Current Season';
      }
  
      const listEl = document.getElementById('hofList');
      if (!listEl) return;
  
      if (!archive.length) {
        listEl.innerHTML = `<div class="hof-empty">No past seasons yet. The first season's champions will appear here when Admin ends it.</div>`;
        return;
      }
  
      listEl.innerHTML = archive
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .map(a => `
          <div class="hof-season-card">
            <div class="hof-season-head">
              <div class="hof-season-name">${esc(a.season_name || 'Season')}</div>
              <span class="hof-season-badge">Ended ${formatDate(a.created_at)}</span>
            </div>
            <div class="hof-champion-grid">
              <div class="hof-champion">
                <div class="hof-champion-label">🏆 Glory Champion</div>
                <div class="hof-champion-name">${esc(a.glory_champion || '—')}</div>
                <div class="hof-champion-score">${Number(a.glory_champion_score) || 0} glory</div>
              </div>
              <div class="hof-champion">
                <div class="hof-champion-label">⚔️ War Champion</div>
                <div class="hof-champion-name">${esc(a.war_champion || '—')}</div>
                <div class="hof-champion-score">${Number(a.war_champion_score) || 0} war pts</div>
              </div>
              <div class="hof-champion">
                <div class="hof-champion-label">💀 Best Killer</div>
                <div class="hof-champion-name">${esc(a.best_killer || '—')}</div>
                <div class="hof-champion-score">${Number(a.best_killer_score) || 0} kills</div>
              </div>
              <div class="hof-champion">
                <div class="hof-champion-label">🏅 Best MVP</div>
                <div class="hof-champion-name">${esc(a.best_mvp || '—')}</div>
                <div class="hof-champion-score">${Number(a.best_mvp_score) || 0} MVPs</div>
              </div>
              <div class="hof-champion">
                <div class="hof-champion-label">🔥 Player of the Season</div>
                <div class="hof-champion-name">${esc(a.player_of_month || '—')}</div>
                <div class="hof-champion-score">${Number(a.player_of_month_score) || 0} pts</div>
              </div>
            </div>
          </div>
        `).join('');
    }
  
    async function init() {
      await loadAll();
    }
  
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  
    window.addEventListener('storage', (e) => {
      if (['divine_ego_seasons', 'divine_ego_season_archive'].includes(e.key)) init();
    });
  })();