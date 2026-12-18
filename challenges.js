/* =========================================================
   Divine Ego — Direct Challenge Inbox
   Incoming / Outgoing / Completed
   Accept / Decline → adds to Challenge Rankings on accept
   ========================================================= */
   (function () {
    const yearEl = document.getElementById('year');
    if (yearEl) yearEl.textContent = new Date().getFullYear();
  
    const session = (() => {
      try { return JSON.parse(localStorage.getItem('divine_ego_session') || 'null'); }
      catch { return null; }
    })();
  
    if (!session || !session.id) {
      window.location.href = 'login.html';
      return;
    }
  
    let requests = [];
    let currentTab = 'incoming';
  
    function esc(s) {
      return String(s ?? '').replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      }[c]));
    }
    function formatDate(iso) {
      try { return new Date(iso).toLocaleString(); } catch { return '—'; }
    }
  
    async function loadRequests() {
      requests = await DB.getChallengeRequests();
      if (!Array.isArray(requests)) requests = [];
    }
  
    function renderList() {
      const el = document.getElementById('challengeList');
      if (!el) return;
  
      const myId = String(session.id);
      let list = [];
  
      if (currentTab === 'incoming') {
        list = requests.filter(r => String(r.to_id) === myId && r.status === 'pending');
      } else if (currentTab === 'outgoing') {
        list = requests.filter(r => String(r.from_id) === myId && r.status === 'pending');
      } else {
        list = requests.filter(r =>
          (String(r.to_id) === myId || String(r.from_id) === myId) &&
          (r.status === 'completed' || r.status === 'accepted' || r.status === 'declined')
        );
      }
  
      if (!list.length) {
        el.innerHTML = `<div class="challenge-empty">No ${currentTab} challenges right now.</div>`;
        return;
      }
  
      el.innerHTML = list.map(r => {
        const status = (r.status || 'pending').toLowerCase();
        const isIncoming = String(r.to_id) === myId && status === 'pending';
        const actionHtml = isIncoming
          ? `<button class="btn btn-outline" data-chal-accept="${esc(r.id)}">Accept</button>
             <button class="btn btn-outline" data-chal-decline="${esc(r.id)}">Decline</button>`
          : '';
  
        return `
          <div class="challenge-item ${esc(status)}">
            <div>
              <div class="challenge-title">
                ${esc(r.from_name)} <span style="opacity:.5">vs</span> ${esc(r.to_name)}
                <span class="challenge-type-pill">${esc((r.type || '1v1').toUpperCase())}</span>
                <span class="challenge-status-pill ${esc(status)}">${esc(status)}</span>
              </div>
              <div class="challenge-meta">${formatDate(r.created_at)}</div>
            </div>
            <div class="challenge-actions">${actionHtml}</div>
          </div>
        `;
      }).join('');
  
      el.querySelectorAll('[data-chal-accept]').forEach(btn =>
        btn.addEventListener('click', () => respondRequest(btn.dataset.chalAccept, 'accepted'))
      );
      el.querySelectorAll('[data-chal-decline]').forEach(btn =>
        btn.addEventListener('click', () => respondRequest(btn.dataset.chalDecline, 'declined'))
      );
    }
  
    async function respondRequest(id, status) {
      const req = requests.find(r => String(r.id) === String(id));
      if (!req) return;
      req.status = status;
      req.responded_at = new Date().toISOString();
      await DB.saveChallengeRequest(req);
  
      if (status === 'accepted') {
        // Add to challenges so it appears in Challenge Rankings
        const challenge = {
          name: `${req.from_name} vs ${req.to_name}`,
          type: req.type || '1v1',
          player_a: req.from_name,
          player_b: req.to_name,
          points: 0,
          wins: 0,
          losses: 0,
          streak: 0,
          notes: `Challenge request ${req.id}`,
          request_id: req.id,
          created_at: new Date().toISOString()
        };
        await DB.saveChallenge(challenge);
  
        if (window.Notifications) {
          await window.Notifications.add({
            userId: req.from_id,
            type: 'success',
            title: '✅ Challenge accepted',
            text: `${req.to_name} accepted your ${req.type.toUpperCase()} challenge!`,
            icon: '✅'
          });
        }
      } else if (status === 'declined' && window.Notifications) {
        await window.Notifications.add({
          userId: req.from_id,
          type: 'warning',
          title: 'Challenge declined',
          text: `${req.to_name} declined your ${req.type.toUpperCase()} challenge.`,
          icon: '⚠️'
        });
      }
  
      await loadRequests();
      renderList();
    }
  
    document.querySelectorAll('.ctab').forEach(tab => {
      tab.addEventListener('click', () => {
        currentTab = tab.dataset.ctab;
        document.querySelectorAll('.ctab').forEach(t => t.classList.toggle('active', t === tab));
        renderList();
      });
    });
  
    async function init() {
      await loadRequests();
      renderList();
    }
  
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  
    window.addEventListener('storage', (e) => {
      if (e.key === 'divine_ego_challenge_requests') { loadRequests().then(renderList); }
    });
  })();