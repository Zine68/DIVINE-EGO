/* =========================================================
   Divine Ego — Live 1v1 Challenge System (Auto-Refresh + Sound)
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

  const myId = String(session.id);
  let currentTab = 'incoming';
  let requests = [];
  let members = [];

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }
  function formatDate(iso) {
    try { return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }); }
    catch { return '—'; }
  }

  function findName(id, fallback) {
    const m = members.find(x => String(x.id) === String(id));
    return m ? m.username : (fallback || 'Member');
  }

  async function loadData() {
    try {
      const [reqs, mems] = await Promise.all([
        DB.getChallengeRequests(),
        DB.getMembers()
      ]);
      requests = (reqs || []).filter(r => (r.type || '1v1').toLowerCase() === '1v1');
      members = mems || [];
    } catch (e) {
      console.warn('Challenge load failed:', e);
      requests = JSON.parse(localStorage.getItem('divine_ego_challenge_requests') || '[]');
      members = JSON.parse(localStorage.getItem('divine_ego_members') || '[]');
    }
  }

  function renderTabs() {
    document.querySelectorAll('.ch-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        currentTab = tab.dataset.tab;
        document.querySelectorAll('.ch-tab').forEach(t => t.classList.toggle('active', t === tab));
        renderList();
      });
    });
  }

  let lastIncomingCount = -1;

  function renderList() {
    const wrap = document.getElementById('challengeList');
    if (!wrap) return;

    if (currentTab === 'incoming') {
      const list = requests.filter(r => String(r.to_id || r.toId) === myId && (r.status || 'pending') === 'pending');
      if (lastIncomingCount !== -1 && list.length > lastIncomingCount && window.SoundFX) SoundFX.bell();
      lastIncomingCount = list.length;

      if (!list.length) {
        wrap.innerHTML = `<div class="ch-card"><div class="ch-sub">No incoming 1v1 challenges right now.</div></div>`;
        return;
      }
      wrap.innerHTML = list.map(r => `
        <div class="ch-card">
          <div>
            <div class="ch-player">${esc(findName(r.from_id || r.fromId, r.from_name))} <span class="ch-badge pending">Pending</span></div>
            <div class="ch-sub">Challenged you to a 1v1 · ${formatDate(r.created_at || r.createdAt)}</div>
          </div>
          <div class="ch-actions">
            <button class="gp-btn-primary" style="padding:9px 16px;font-size:.82rem;" data-accept="${esc(r.id)}" type="button">Accept</button>
            <button class="gp-btn-outline" style="padding:9px 16px;font-size:.82rem;" data-decline="${esc(r.id)}" type="button">Decline</button>
          </div>
        </div>
      `).join('');
    }

    if (currentTab === 'outgoing') {
      const list = requests.filter(r => String(r.from_id || r.fromId) === myId);
      if (!list.length) {
        wrap.innerHTML = `<div class="ch-card"><div class="ch-sub">You haven't sent any 1v1 challenges yet.</div></div>`;
        return;
      }
      wrap.innerHTML = list.map(r => {
        const st = (r.status || 'pending').toLowerCase();
        return `
          <div class="ch-card">
            <div>
              <div class="ch-player">To: ${esc(findName(r.to_id || r.toId, r.to_name))} <span class="ch-badge ${esc(st)}">${esc(st)}</span></div>
              <div class="ch-sub">1v1 Challenge · ${formatDate(r.created_at || r.createdAt)}</div>
            </div>
          </div>
        `;
      }).join('');
    }

    if (currentTab === 'active') {
      const list = requests.filter(r =>
        (r.status || '').toLowerCase() === 'accepted' &&
        (String(r.from_id || r.fromId) === myId || String(r.to_id || r.toId) === myId)
      );
      if (!list.length) {
        wrap.innerHTML = `<div class="ch-card"><div class="ch-sub">No active 1v1 rooms. Accept a challenge to start one.</div></div>`;
        return;
      }
      wrap.innerHTML = list.map(r => {
        const isMeChallenger = String(r.from_id || r.fromId) === myId;
        const oppId = isMeChallenger ? (r.to_id || r.toId) : (r.from_id || r.fromId);
        const oppName = findName(oppId, isMeChallenger ? r.to_name : r.from_name);
        return `
          <div class="ch-card">
            <div>
              <div class="ch-player">⚔️ ${esc(session.username || 'You')} vs ${esc(oppName)} <span class="ch-badge accepted">Active Room</span></div>
              <div class="ch-sub">1v1 · Ready for match proof</div>
            </div>
            <div class="ch-actions">
              <button class="gp-btn-primary" style="padding:9px 16px;font-size:.82rem;" data-submit-room="${esc(r.id)}" data-opp="${esc(oppName)}" type="button">Submit Proof</button>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  document.getElementById('challengeList')?.addEventListener('click', async (e) => {
    const acceptBtn = e.target.closest('[data-accept]');
    const declineBtn = e.target.closest('[data-decline]');
    const submitRoomBtn = e.target.closest('[data-submit-room]');

    if (acceptBtn) {
      const id = acceptBtn.dataset.accept;
      const req = requests.find(r => String(r.id) === String(id));
      if (!req) return;
      req.status = 'accepted';
      req.accepted_at = new Date().toISOString();
      await DB.saveChallengeRequest(req);
      if (window.SoundFX) SoundFX.success();
      renderList();
      alert('Challenge accepted! Check Active 1v1 Rooms.');
    }

    if (declineBtn) {
      const id = declineBtn.dataset.decline;
      const req = requests.find(r => String(r.id) === String(id));
      if (!req) return;
      req.status = 'declined';
      await DB.saveChallengeRequest(req);
      if (window.SoundFX) SoundFX.pop();
      renderList();
    }

    if (submitRoomBtn) {
      openProofModal(submitRoomBtn.dataset.submitRoom, submitRoomBtn.dataset.opp);
    }
  });

  const modal = document.getElementById('roomProofModal');
  const form = document.getElementById('roomProofForm');
  const msg = document.getElementById('roomMsg');
  const oppInput = document.getElementById('roomOpponentName');
  const chalInput = document.getElementById('roomChallengeId');

  function openProofModal(challengeId, oppName) {
    if (!modal || !form) return;
    form.reset();
    msg.textContent = '';
    chalInput.value = challengeId;
    oppInput.value = oppName || '';
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeProofModal() {
    modal?.classList.add('hidden');
    document.body.style.overflow = '';
  }

  document.getElementById('roomProofClose')?.addEventListener('click', closeProofModal);
  document.getElementById('roomCancelBtn')?.addEventListener('click', closeProofModal);
  modal?.addEventListener('click', (e) => { if (e.target === modal) closeProofModal(); });

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    msg.textContent = '';
    const challengeId = chalInput.value;
    const req = requests.find(r => String(r.id) === String(challengeId));
    if (!req) return;

    const me = members.find(m => String(m.id) === myId);
    if (!me) { msg.textContent = 'Could not load your profile.'; return; }

    const isMeChallenger = String(req.from_id || req.fromId) === myId;
    const oppId = isMeChallenger ? (req.to_id || req.toId) : (req.from_id || req.fromId);
    const opp = members.find(m => String(m.id) === String(oppId));
    if (!opp) { msg.textContent = 'Opponent not found.'; return; }

    const result = document.getElementById('roomResult').value;
    const file = document.getElementById('roomScreenshot').files[0];
    if (!file) { msg.textContent = 'Upload proof screenshot.'; return; }

    msg.textContent = 'Saving match...';

    let screenshotDataUrl = null;
    try {
      screenshotDataUrl = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.readAsDataURL(file);
      });
    } catch {}

    const submission = {
      member_id: me.id,
      member_name: me.username,
      opponent_id: opp.id,
      opponent_name: opp.username,
      mode: '1v1',
      result,
      kills: 0,
      opponent_kills: 0,
      date: new Date().toISOString().slice(0, 10),
      screenshot: screenshotDataUrl,
      scanner_matched: false,
      status: 'pending',
      created_at: new Date().toISOString()
    };

    try {
      if (window.DB) await DB.saveMatchSubmission(submission);
    } catch (err) { console.warn(err); }

    req.status = 'completed';
    req.completed_at = new Date().toISOString();
    await DB.saveChallengeRequest(req);

    if (window.SoundFX) SoundFX.success();
    msg.textContent = 'Proof submitted! Waiting for Admin review.';
    setTimeout(() => {
      closeProofModal();
      renderList();
    }, 700);
  });

  (async () => {
    renderTabs();
    await loadData();
    renderList();
  })();

  /* #9 Live Auto-Refresh every 30s */
  setInterval(async () => {
    await loadData();
    renderList();
  }, 30000);
})();