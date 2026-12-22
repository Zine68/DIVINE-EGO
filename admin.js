/* =========================================================
   Divine Ego — Admin Panel (Weekly/Overall Glory + Live Feed + 1v1 Auto Stats + Achievements)
   ========================================================= */
(function () {
  const raw = localStorage.getItem('divine_ego_session');
  let session = null;
  try { session = JSON.parse(raw); } catch {}

  if (!session || session.role !== 'admin') {
    window.location.href = 'admin-login.html';
    return;
  }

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

  let toastTimeout;
  function showToast(msg, type = '') {
    let toast = document.getElementById('toast');
    if (!toast) { toast = document.createElement('div'); toast.id = 'toast'; document.body.appendChild(toast); }
    toast.textContent = msg;
    toast.className = 'toast show ' + type;
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => toast.classList.remove('show'), 2400);
  }
  function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  document.getElementById('adminLogoutBtn')?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    localStorage.removeItem('divine_ego_session');
    localStorage.removeItem('divine_ego_member_session');
    localStorage.removeItem('divine_ego_admin_session');
    try { if (window.supabaseClient) window.supabaseClient.auth.signOut().catch(() => {}); } catch {}
    window.location.replace('index.html');
  });

  let apps = [], events = [], submissions = [], announcements = [], members = [], admins = [],
      tournaments = [], challenges = [], auditLogs = [], gloryLog = [], notificationsAdmin = [],
      seasons = [], seasonArchive = [];
  let currentFilter = 'pending', currentMatchFilter = 'pending', currentMemberRoleFilter = 'all',
      currentLbTab = 'overview', currentChallengeFilter = 'all', currentTournamentFilter = 'all';

  async function loadAll() {
    if (!window.DB) return;
    const [a, ev, sub, ann, mem, adm, tour, chal, aud, gl, notif, sea, arc] = await Promise.all([
      DB.getApplications(), DB.getEvents(), DB.getMatchSubmissions(), DB.getAnnouncements(),
      DB.getMembers(), DB.getAdmins(), DB.getTournaments(), DB.getChallenges(),
      DB.getAuditLog(), DB.getGloryLog(), DB.getNotifications(),
      DB.getSeasons(), DB.getSeasonArchive()
    ]);
    apps = a || []; events = ev || []; submissions = sub || []; announcements = ann || [];
    members = mem || []; admins = adm || []; tournaments = tour || []; challenges = chal || [];
    auditLogs = aud || []; gloryLog = gl || []; notificationsAdmin = notif || [];
    seasons = sea || []; seasonArchive = arc || [];
  }

  function renderAll() {
    renderDashboardOverview();
    renderApps();
    renderEventsAdmin();
    renderMatchSubmissions();
    renderAnnouncementsAdmin();
    renderMembersAdmin();
    renderAdmins();
    renderLbCounts();
    renderLeaderboardAdminList();
    renderAuditLog();
    renderGloryLog();
    renderLbSettings();
    renderNotifAdminList();
    renderChallengesAdmin();
    renderTournamentsAdmin();
    renderSeasonAdmin();
    renderAchievementsAdmin();
    renderLiveAdminFeed();
  }

  /* ================= LIVE ADMIN LOG FEED (#12) ================= */
  function renderLiveAdminFeed() {
    let box = document.getElementById('adminLiveFeed');
    if (!box) {
      const header = document.querySelector('.admin-header');
      if (!header) return;
      box = document.createElement('section');
      box.id = 'adminLiveFeed';
      box.style.cssText = 'max-width:1120px;margin:16px auto 0;padding:0 24px;';
      header.parentNode.insertBefore(box, header.nextSibling);
    }
    const recent = (auditLogs || []).slice(0, 6);
    if (!recent.length) {
      box.innerHTML = `<div class="eadmin-empty" style="font-size:.84rem;">Live activity will appear here.</div>`;
      return;
    }
    box.innerHTML = `
      <div style="background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:12px 16px;">
        <div style="font-size:.72rem;letter-spacing:.12em;text-transform:uppercase;color:#ff8a2b;font-weight:800;margin-bottom:8px;">● Live Admin Activity</div>
        ${recent.map(l => `
          <div style="display:flex;justify-content:space-between;gap:10px;font-size:.8rem;padding:4px 0;border-bottom:1px solid rgba(255,255,255,.04);">
            <span><strong>${esc(l.admin)}</strong> — ${esc(l.action)} ${l.detail ? `· ${esc(l.detail)}` : ''}</span>
            <span style="color:#777;">${new Date(l.created_at || l.createdAt).toLocaleTimeString()}</span>
          </div>
        `).join('')}
      </div>
    `;
  }

  /* APPLICATIONS */
  function renderApps() {
    const list = document.getElementById('appList');
    if (!list) return;
    const counts = { pending: 0, approved: 0, rejected: 0, total: apps.length };
    apps.forEach(a => { if (counts[a.status] !== undefined) counts[a.status]++; });
    setText('count-pending', counts.pending);
    setText('count-approved', counts.approved);
    setText('count-rejected', counts.rejected);
    setText('count-total', counts.total);

    const filtered = currentFilter === 'all' ? apps : apps.filter(a => a.status === currentFilter);
    if (!filtered.length) {
      list.innerHTML = `<div class="empty-state"><h3>No ${esc(currentFilter)} applications</h3><p>Nothing to review.</p></div>`;
      return;
    }
    list.innerHTML = filtered.map(app => `
      <article class="app-item status-${esc(app.status)}">
        <div class="app-top">
          <div>
            <div class="app-id">${esc(app.app_number || app.appNumber)}</div>
            <div class="app-name">${esc(app.username)}</div>
            <div class="app-email">ID: ${esc(app.id || '—')}</div>
          </div>
          <span class="app-status-pill ${esc(app.status)}"><span class="dot"></span>${esc(app.status)}</span>
        </div>
        <div class="app-meta">
          <div class="meta-item"><span class="meta-label">FF UID</span><span class="meta-value">${esc(app.ff_uid || app.ffUid || '—')}</span></div>
          <div class="meta-item"><span class="meta-label">Discord</span><span class="meta-value">${esc(app.discord || '—')}</span></div>
          <div class="meta-item"><span class="meta-label">Mode</span><span class="meta-value">${esc(app.favorite_mode || app.favoriteMode || '—')}</span></div>
          <div class="meta-item"><span class="meta-label">Rank</span><span class="meta-value">${esc(app.rank || '—')}</span></div>
          <div class="meta-item"><span class="meta-label">Submitted</span><span class="meta-value">${formatDate(app.created_at || app.createdAt)}</span></div>
        </div>
        <div class="app-actions">
          ${app.status !== 'approved' ? `<button class="action-btn approve" data-action="approve" data-id="${esc(app.id)}">Approve</button>` : ''}
          ${app.status !== 'rejected' ? `<button class="action-btn reject" data-action="reject" data-id="${esc(app.id)}">Reject</button>` : ''}
          ${app.status !== 'pending' ? `<button class="action-btn reset" data-action="pending" data-id="${esc(app.id)}">Reset</button>` : ''}
        </div>
      </article>
    `).join('');
  }

  document.getElementById('appList')?.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const { action, id } = btn.dataset;
    const app = apps.find(a => String(a.id) === String(id));
    if (!app) return;

    app.status = action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : 'pending';
    app.reviewed_at = new Date().toISOString();
    await DB.saveApplication(app);

    if (action === 'approve') {
      try {
        const created = await DB.createMemberAccount({
          email: app.email,
          password: app.password_hash || '123456',
          username: app.username || 'Member',
          rank: app.rank || 'Bronze',
          favorite_mode: app.favorite_mode || app.favoriteMode || '',
          bio: app.why || ''
        });
        members.push(created);
        if (window.SoundFX) SoundFX.success();
        showToast(`${app.username} approved — account created`, 'approve');
        await logAudit('Approved application', app.username);
      } catch (err) {
        console.warn('Auth account create failed:', err);
        if (window.SoundFX) SoundFX.error();
        showToast('Account create failed: ' + (err.message || 'error'), 'reject');
      }
    } else {
      if (window.SoundFX) SoundFX.pop();
      showToast(`Application ${app.status}`, action === 'reject' ? 'reject' : '');
      await logAudit(`Application ${app.status}`, app.username);
    }
    renderApps();
    renderMembersAdmin();
    renderAchievementsAdmin();
    renderLiveAdminFeed();
  });

  document.querySelectorAll('[data-filter]').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('[data-filter]').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      currentFilter = tab.dataset.filter;
      renderApps();
    });
  });

  /* EVENTS */
  function renderEventsAdmin() {
    const list = document.getElementById('eventsAdminList');
    if (!list) return;
    if (!events.length) { list.innerHTML = `<div class="eadmin-empty">No events yet. Click "New Event" to create one.</div>`; return; }
    events.sort((a, b) => new Date(a.date) - new Date(b.date));

    list.innerHTML = events.map(ev => `
      <div class="eadmin-item">
        <div class="eadmin-date">
          <div class="eadmin-day">${ev.date ? new Date(ev.date).getDate() : '—'}</div>
          <div class="eadmin-month">${ev.date ? new Date(ev.date).toLocaleDateString(undefined, { month: 'short' }) : ''}</div>
        </div>
        <div class="eadmin-body">
          <div class="eadmin-title">${esc(ev.title || 'Untitled')} ${ev.tag ? `<span class="event-tag">${esc(ev.tag)}</span>` : ''}</div>
          <div class="eadmin-meta">${ev.time ? esc(ev.time) + ' · ' : ''}${esc(ev.mode || 'Any mode')}${ev.location ? ' · ' + esc(ev.location) : ''}</div>
        </div>
        <div class="eadmin-actions">
          <button class="action-btn" data-ev-action="edit" data-ev-id="${esc(ev.id)}">Edit</button>
          <button class="action-btn reject" data-ev-action="delete" data-ev-id="${esc(ev.id)}">Delete</button>
        </div>
      </div>
    `).join('');
  }

  const eventModal = document.getElementById('eventModal');
  const eventForm = document.getElementById('eventForm');
  const eventFormError = document.getElementById('eventFormError');
  const modalTitle = document.getElementById('modalTitle');
  const eventSubmitBtn = document.getElementById('eventSubmitBtn');

  function openEventModal(mode, ev = null) {
    if (!eventModal || !eventForm) return;
    eventFormError.classList.remove('show');
    eventForm.reset();
    if (mode === 'edit' && ev) {
      modalTitle.textContent = 'Edit Event';
      eventSubmitBtn.textContent = 'Update Event';
      document.getElementById('eventId').value = ev.id;
      document.getElementById('eventTitle').value = ev.title || '';
      document.getElementById('eventDate').value = (ev.date || '').slice(0, 10);
      document.getElementById('eventTime').value = ev.time || '';
      document.getElementById('eventTag').value = ev.tag || '';
      document.getElementById('eventMode').value = ev.mode || '';
      document.getElementById('eventLocation').value = ev.location || '';
      document.getElementById('eventDesc').value = ev.description || '';
    } else {
      modalTitle.textContent = 'New Event';
      eventSubmitBtn.textContent = 'Save Event';
      document.getElementById('eventId').value = '';
      document.getElementById('eventDate').value = new Date().toISOString().slice(0, 10);
    }
    eventModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }
  function closeEventModal() { eventModal?.classList.add('hidden'); document.body.style.overflow = ''; }

  document.getElementById('newEventBtn')?.addEventListener('click', () => openEventModal('new'));
  document.getElementById('modalClose')?.addEventListener('click', closeEventModal);
  document.getElementById('eventCancelBtn')?.addEventListener('click', closeEventModal);
  eventModal?.addEventListener('click', (e) => { if (e.target === eventModal) closeEventModal(); });

  document.getElementById('eventsAdminList')?.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-ev-action]');
    if (!btn) return;
    const { evAction: action, evId: id } = btn.dataset;
    if (action === 'edit') {
      const ev = events.find(x => String(x.id) === String(id));
      if (ev) openEventModal('edit', ev);
    } else if (action === 'delete') {
      if (!confirm('Delete this event?')) return;
      await DB.deleteEvent(id);
      events = events.filter(x => String(x.id) !== String(id));
      renderEventsAdmin();
      showToast('Event deleted', 'reject');
      await logAudit('Deleted event', id);
    }
  });

  eventForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    eventFormError.classList.remove('show');
    const id = document.getElementById('eventId').value;
    const titleEl = document.getElementById('eventTitle');
    const dateEl = document.getElementById('eventDate');
    const title = titleEl.value.trim();
    const date = dateEl.value;
    if (!title) { eventFormError.textContent = 'Title is required.'; eventFormError.classList.add('show'); titleEl.focus(); return; }
    if (!date) { eventFormError.textContent = 'Date is required.'; eventFormError.classList.add('show'); dateEl.focus(); return; }

    const eventData = {
      id: id || undefined,
      title, date,
      time: document.getElementById('eventTime').value,
      tag: document.getElementById('eventTag').value,
      mode: document.getElementById('eventMode').value,
      location: document.getElementById('eventLocation').value.trim(),
      description: document.getElementById('eventDesc').value.trim()
    };

    const saved = await DB.saveEvent(eventData);
    if (id) {
      const idx = events.findIndex(x => String(x.id) === String(id));
      if (idx !== -1) events[idx] = saved || eventData;
    } else events.push(saved || eventData);

    closeEventModal();
    renderEventsAdmin();
    if (window.SoundFX) SoundFX.success();
    showToast(id ? 'Event updated' : 'Event created', 'approve');
    await logAudit(id ? 'Updated event' : 'Created event', title);
  });

  /* MATCH SUBMISSIONS */
  function renderMatchSubmissions() {
    const list = document.getElementById('matchSubList');
    if (!list) return;
    const filtered = currentMatchFilter === 'all' ? submissions : submissions.filter(s => s.status === currentMatchFilter);
    if (!filtered.length) { list.innerHTML = `<div class="eadmin-empty">No ${esc(currentMatchFilter)} submissions.</div>`; return; }
    list.innerHTML = filtered.map(sub => `
      <div class="msub-item status-${esc(sub.status)}">
        <div class="msub-info">
          <div class="msub-title">
            ${esc(sub.member_name || sub.memberName)} vs ${esc(sub.opponent_name || sub.opponentName || '—')}
            <span class="msub-badge ${(sub.result || '').toLowerCase() === 'win' ? 'win' : 'loss'}">${esc((sub.result || '').toUpperCase())}</span>
            <span class="msub-status-pill ${esc(sub.status)}">${esc(sub.status)}</span>
          </div>
          <div class="msub-meta"><strong>1v1</strong> · ${formatDate(sub.date || sub.created_at)}</div>
          <div class="msub-actions">
            ${sub.status !== 'approved' ? `<button class="action-btn approve" data-sub-action="approve" data-sub-id="${esc(sub.id)}">Approve</button>` : ''}
            ${sub.status !== 'rejected' ? `<button class="action-btn reject" data-sub-action="reject" data-sub-id="${esc(sub.id)}">Reject</button>` : ''}
          </div>
        </div>
      </div>
    `).join('');
  }

  document.getElementById('matchSubList')?.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-sub-action]');
    if (!btn) return;
    const { subAction: action, subId: id } = btn.dataset;
    const sub = submissions.find(s => String(s.id) === String(id));
    if (!sub) return;

    const prevStatus = (sub.status || 'pending').toLowerCase();
    sub.status = action === 'approve' ? 'approved' : 'rejected';
    sub.reviewed_at = new Date().toISOString();

    if (action === 'approve' && prevStatus !== 'approved') {
      const isMeWinner = (sub.result || '').toLowerCase() === 'win';
      const me = members.find(x => String(x.id) === String(sub.member_id || sub.memberId));
      const opp = members.find(x => String(x.id) === String(sub.opponent_id || sub.opponentId));

      if (me && opp) {
        const winner = isMeWinner ? me : opp;
        const loser = isMeWinner ? opp : me;
        winner.wins = (Number(winner.wins) || 0) + 1;
        loser.losses = (Number(loser.losses) || 0) + 1;
        await DB.saveMember(winner);
        await DB.saveMember(loser);
      } else if (me) {
        if (isMeWinner) me.wins = (Number(me.wins) || 0) + 1;
        else me.losses = (Number(me.losses) || 0) + 1;
        await DB.saveMember(me);
      }
      if (window.SoundFX) SoundFX.success();
    } else if (window.SoundFX) SoundFX.pop();

    await DB.saveMatchSubmission(sub);
    renderMatchSubmissions();
    renderMembersAdmin();
    renderLeaderboardAdminList();
    renderAchievementsAdmin();
    showToast(`Submission ${sub.status}`, action === 'approve' ? 'approve' : 'reject');
    await logAudit(`Match ${sub.status}`, `${sub.member_name} vs ${sub.opponent_name}`);
    renderLiveAdminFeed();
  });

  document.querySelectorAll('[data-mfilter]').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('[data-mfilter]').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      currentMatchFilter = tab.dataset.mfilter;
      renderMatchSubmissions();
    });
  });

  /* ANNOUNCEMENTS */
  function renderAnnouncementsAdmin() {
    const list = document.getElementById('announcementsAdminList');
    if (!list) return;
    if (!announcements.length) { list.innerHTML = `<div class="eadmin-empty">No announcements yet.</div>`; return; }
    list.innerHTML = announcements.map(a => `
      <div class="ann-admin-item ${a.pinned ? 'pinned' : ''}">
        <div class="ann-admin-body">
          <div class="ann-admin-title">${esc(a.title || 'Untitled')} ${a.pinned ? '<span class="ann-admin-pin-tag">Pinned</span>' : ''}</div>
          <div class="ann-admin-meta">${formatDate(a.created_at || a.createdAt)}</div>
          <div class="ann-admin-body-text">${esc(a.body || '')}</div>
        </div>
        <div class="ann-admin-actions">
          <button class="action-btn reject" data-ann-action="delete" data-ann-id="${esc(a.id)}">Delete</button>
        </div>
      </div>
    `).join('');
  }

  document.getElementById('announcementsAdminList')?.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-ann-action]');
    if (!btn) return;
    if (btn.dataset.annAction === 'delete') {
      if (!confirm('Delete this announcement?')) return;
      await DB.deleteAnnouncement(btn.dataset.annId);
      announcements = announcements.filter(x => String(x.id) !== String(btn.dataset.annId));
      renderAnnouncementsAdmin();
      showToast('Announcement deleted', 'reject');
      await logAudit('Deleted announcement', btn.dataset.annId);
      renderLiveAdminFeed();
    }
  });

  const annModal = document.getElementById('announcementModal');
  const annForm = document.getElementById('announcementForm');
  const annFormError = document.getElementById('annFormError');
  const annModalTitle = document.getElementById('annModalTitle');
  const annSubmitBtn = document.getElementById('annSubmitBtn');

  function openAnnModal(mode, item = null) {
    if (!annModal || !annForm) return;
    annFormError.classList.remove('show');
    annForm.reset();
    if (mode === 'edit' && item) {
      annModalTitle.textContent = 'Edit Announcement';
      annSubmitBtn.textContent = 'Update Announcement';
      document.getElementById('annId').value = item.id;
      document.getElementById('annTitle').value = item.title || '';
      document.getElementById('annBody').value = item.body || '';
      document.getElementById('annTag').value = item.tag || '';
      document.getElementById('annDate').value = (item.created_at || item.createdAt || '').slice(0, 10);
      document.getElementById('annLink').value = item.link || '';
      document.getElementById('annLinkText').value = item.link_text || item.linkText || '';
      document.getElementById('annPinned').checked = !!item.pinned;
    } else {
      annModalTitle.textContent = 'New Announcement';
      annSubmitBtn.textContent = 'Save Announcement';
      document.getElementById('annId').value = '';
      document.getElementById('annDate').value = new Date().toISOString().slice(0, 10);
      document.getElementById('annPinned').checked = false;
    }
    annModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }
  function closeAnnModal() { annModal?.classList.add('hidden'); document.body.style.overflow = ''; }

  document.getElementById('newAnnouncementBtn')?.addEventListener('click', () => openAnnModal('new'));
  document.getElementById('annModalClose')?.addEventListener('click', closeAnnModal);
  document.getElementById('annCancelBtn')?.addEventListener('click', closeAnnModal);
  annModal?.addEventListener('click', (e) => { if (e.target === annModal) closeAnnModal(); });

  annForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    annFormError.classList.remove('show');
    const id = document.getElementById('annId').value;
    const title = document.getElementById('annTitle').value.trim();
    const body = document.getElementById('annBody').value.trim();
    if (!title || !body) { annFormError.textContent = 'Title and body are required.'; annFormError.classList.add('show'); return; }
    const dateVal = document.getElementById('annDate').value;
    const createdAt = dateVal ? new Date(dateVal + 'T00:00:00').toISOString() : new Date().toISOString();
    const annData = {
      id: id || undefined,
      title, body,
      tag: document.getElementById('annTag').value,
      link: document.getElementById('annLink').value.trim(),
      link_text: document.getElementById('annLinkText').value.trim(),
      pinned: document.getElementById('annPinned').checked,
      created_at: createdAt
    };
    const saved = await DB.saveAnnouncement(annData);
    if (id) {
      const idx = announcements.findIndex(x => String(x.id) === String(id));
      if (idx !== -1) announcements[idx] = saved || annData;
    } else announcements.push(saved || annData);
    closeAnnModal();
    renderAnnouncementsAdmin();
    showToast(id ? 'Announcement updated' : 'Announcement created', 'approve');
    await logAudit(id ? 'Updated announcement' : 'Created announcement', title);
    renderLiveAdminFeed();
  });

  /* MEMBERS */
  function renderMembersAdmin() {
    const list = document.getElementById('membersAdminList');
    if (!list) return;
    const counts = { total: members.length, leader: 0, 'co-leader': 0, officer: 0, member: 0 };
    members.forEach(m => {
      const r = (m.role || 'member').toLowerCase();
      if (counts[r] !== undefined) counts[r]++;
    });
    setText('mcount-total', counts.total);
    setText('mcount-leader', counts.leader);
    setText('mcount-coleader', counts['co-leader']);
    setText('mcount-officer', counts.officer);

    const filtered = currentMemberRoleFilter === 'all'
      ? members
      : members.filter(m => (m.role || 'member').toLowerCase() === currentMemberRoleFilter);

    if (!filtered.length) { list.innerHTML = `<div class="eadmin-empty">No members yet.</div>`; return; }

    list.innerHTML = filtered.map(m => `
      <div class="member-admin-item" data-role="${esc(m.role || 'member')}">
        <div class="member-admin-avatar">${m.avatar ? `<img src="${m.avatar}" alt="" />` : (m.username || '?').charAt(0).toUpperCase()}</div>
        <div class="member-admin-info">
          <div class="member-admin-name">${esc(m.username)} <span class="member-role-pill ${esc(m.role || 'member')}">${esc(m.role || 'member')}</span></div>
          <div class="member-admin-email">ID: ${esc(m.id || '—')}</div>
          <div class="member-admin-meta">
            <span>Glory: <strong>${(m.glory ?? 0).toLocaleString()}</strong></span>
            <span>Weekly: <strong>${(m.weekly_glory ?? 0).toLocaleString()}</strong></span>
            <span>Wins: <strong>${m.wins || 0}</strong></span>
            <span>Losses: <strong>${m.losses || 0}</strong></span>
          </div>
        </div>
        <div class="member-admin-actions">
          <select class="role-select" data-member-id="${esc(m.id)}">
            ${['leader', 'co-leader', 'officer', 'member'].map(r => `<option value="${r}" ${r === (m.role || 'member') ? 'selected' : ''}>${r}</option>`).join('')}
          </select>
        </div>
      </div>
    `).join('');
  }

  document.getElementById('membersAdminList')?.addEventListener('change', async (e) => {
    const sel = e.target.closest('.role-select');
    if (!sel) return;
    const m = members.find(x => String(x.id) === String(sel.dataset.memberId));
    if (!m) return;
    m.role = sel.value;
    await DB.saveMember(m);
    showToast(`${m.username} → ${sel.value}`, 'approve');
    renderMembersAdmin();
    await logAudit('Changed role', `${m.username} → ${sel.value}`);
    renderLiveAdminFeed();
  });

  document.querySelectorAll('[data-mrole]').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('[data-mrole]').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      currentMemberRoleFilter = tab.dataset.mrole;
      renderMembersAdmin();
    });
  });

  /* ADMINS */
  function renderAdmins() {
    const el = document.getElementById('adminsAdminList');
    if (!el) return;
    if (!admins.length) { el.innerHTML = `<div class="eadmin-empty">No admin accounts yet.</div>`; return; }
    el.innerHTML = admins.map(a => {
      const isLeader = (a.role || '').toLowerCase() === 'leader';
      return `
        <div class="lb-admin-item">
          <div>
            <div class="lb-admin-title">
              ${esc(a.username || 'Admin')}
              <span class="lb-status-pill ${isLeader ? 'approved' : 'pending'}">${isLeader ? 'LEADER · PERMANENT' : 'ADMIN'}</span>
            </div>
            <div class="lb-admin-meta">ID: ${esc(a.id || '—')} · Created ${formatDate(a.created_at || a.createdAt)}</div>
          </div>
          <div class="lb-admin-actions">
            ${isLeader
              ? `<span style="font-size:.76rem;color:var(--muted);font-weight:600;">Cannot remove leader</span>`
              : `<button class="action-btn reject" data-admin-delete="${esc(a.id)}">Delete</button>`}
          </div>
        </div>
      `;
    }).join('');

    el.querySelectorAll('[data-admin-delete]').forEach(btn => btn.addEventListener('click', async () => {
      const id = btn.dataset.adminDelete;
      const target = admins.find(x => String(x.id) === String(id));
      if (target && (target.role || '').toLowerCase() === 'leader') { showToast('Leader cannot be removed', 'reject'); return; }
      if (!confirm('Delete this admin account?')) return;
      await DB.deleteAdmin(id);
      admins = admins.filter(x => String(x.id) !== String(id));
      renderAdmins();
      showToast('Admin deleted', 'reject');
    }));
  }

  document.getElementById('newAdminBtn')?.addEventListener('click', async () => {
    const username = prompt('New admin username:'); if (!username) return;
    const email = prompt('New admin email:'); if (!email) return;
    const password = prompt('New admin password:'); if (!password) return;

    try {
      const created = await DB.createAdminAccount({
        username: username.trim(),
        email: email.trim().toLowerCase(),
        password
      });
      admins.push(created);
      renderAdmins();
      showToast('Admin account created — they can now log in', 'approve');
      await logAudit('Created admin', username.trim());
    } catch (err) {
      console.error('Admin creation failed:', err);
      showToast('Failed: ' + (err.message || 'error'), 'reject');
    }
  });

  /* ACHIEVEMENTS ADMIN */
  function renderAchievementsAdmin() {
    const list = document.getElementById('achievementsAdminList');
    if (!list) return;

    const catalog = window.Achievements ? window.Achievements.getCatalog() : [];
    const totalEl = document.getElementById('achcount-total');
    if (totalEl) totalEl.textContent = catalog.length;
    setText('achcount-members', members.length);

    let totalUnlocked = 0;
    let topPlayer = { name: '—', count: 0 };

    list.innerHTML = members.map(m => {
      const evaluated = window.Achievements ? window.Achievements.evaluate(m) : [];
      const unlocked = evaluated.filter(x => x.unlocked);
      totalUnlocked += unlocked.length;
      if (unlocked.length > topPlayer.count) {
        topPlayer = { name: m.username || 'Member', count: unlocked.length };
      }

      return `
        <div class="lb-admin-item" style="margin-bottom:10px;">
          <div style="width:100%;">
            <div class="lb-admin-title">
              ${esc(m.username || 'Member')}
              <span class="lb-status-pill approved">${unlocked.length} / ${evaluated.length} Badges</span>
            </div>
            <div class="lb-admin-meta">ID: ${esc(m.id || '—')} · Wins: ${Number(m.wins)||0} · Kills: ${Number(m.kills)||0} · Glory: ${Number(m.glory)||0}</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
              ${evaluated.map(a => `
                <button type="button" class="action-btn ${a.unlocked ? 'approve' : ''}"
                  data-ach-toggle="${esc(a.id)}" data-member-id="${esc(m.id)}"
                  title="${esc(a.req)}"
                  style="padding:4px 10px;font-size:.74rem;opacity:${a.unlocked ? 1 : 0.45};">
                  ${a.icon} ${esc(a.name)}
                </button>
              `).join('')}
            </div>
          </div>
        </div>
      `;
    }).join('') || `<div class="eadmin-empty">No members yet.</div>`;

    setText('achcount-unlocked', totalUnlocked);
    setText('achcount-top', topPlayer.name);

    list.querySelectorAll('[data-ach-toggle]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const achId = btn.dataset.achToggle;
        const memberId = btn.dataset.memberId;
        const m = members.find(x => String(x.id) === String(memberId));
        if (!m) return;

        const current = Array.isArray(m.achievements)
          ? m.achievements.slice()
          : (typeof m.achievements === 'string' && m.achievements
              ? m.achievements.split(',').map(x => x.trim()).filter(Boolean)
              : []);

        const idx = current.indexOf(achId);
        if (idx !== -1) current.splice(idx, 1);
        else current.push(achId);

        m.achievements = current;
        await DB.saveMember(m);
        renderAchievementsAdmin();
        showToast('Achievements updated for ' + (m.username || 'member'), 'approve');
      });
    });
  }

  document.getElementById('refreshAchievementsBtn')?.addEventListener('click', () => {
    renderAchievementsAdmin();
    showToast('Achievements refreshed');
  });

  document.getElementById('resetAllAchievementsBtn')?.addEventListener('click', async () => {
    if (!confirm('Reset manual achievements for ALL members?')) return;
    for (const m of members) {
      m.achievements = [];
      await DB.saveMember(m);
    }
    renderAchievementsAdmin();
    showToast('All achievements reset', 'reject');
  });

  /* LEADERBOARD MANAGEMENT */
  function renderLbCounts() {
    setText('lbcount-players', members.length);
    setText('lbcount-tournaments', tournaments.length);
    setText('lbcount-challenges', challenges.length);
    setText('lbcount-pending', submissions.filter(s => (s.status || 'pending').toLowerCase() === 'pending').length);
  }

  async function logAudit(action, detail) {
    const entry = { admin: session?.username || session?.email || 'Admin', action, detail, created_at: new Date().toISOString() };
    await DB.addAuditLog(entry);
    auditLogs.unshift(entry);
    renderAuditLog();
  }

  function renderAuditLog() {
    const el = document.getElementById('lbChangeLog');
    if (!el) return;
    if (!auditLogs.length) { el.innerHTML = `<div class="eadmin-empty">No admin changes yet.</div>`; return; }
    el.innerHTML = auditLogs.map(l => `
      <div class="lb-log-item">
        <strong>${esc(l.admin)}</strong> — ${esc(l.action)}
        <div>${esc(l.detail || '')}</div>
        <div class="log-time">${new Date(l.created_at || l.createdAt).toLocaleString()}</div>
      </div>
    `).join('');
  }

  function renderLeaderboardAdminList() {
    const el = document.getElementById('lbAdminList');
    if (!el) return;

    if (currentLbTab === 'overview') {
      const top = members.slice().sort((a, b) => (b.glory || 0) - (a.glory || 0)).slice(0, 5);
      el.innerHTML = `<div class="lb-admin-item"><div><div class="lb-admin-title">Overview</div><div class="lb-admin-meta">${members.length} players · ${tournaments.length} tournaments · ${challenges.length} challenges</div><div class="lb-admin-meta">Top Glory: ${top.map(m => esc(m.username || '—')).join(', ') || '—'}</div></div></div>`;
      return;
    }

    if (currentLbTab === 'guild' || currentLbTab === 'players') {
      el.innerHTML = members.map(m => `
        <div class="lb-admin-item"><div>
          <div class="lb-admin-title">${esc(m.username)} <span class="lb-status-pill approved">${esc((m.role || 'member').toUpperCase())}</span></div>
          <div class="lb-admin-meta">ID: ${esc(m.id || '—')} · Glory: <strong>${m.glory || 0}</strong> · War Points: <strong>${m.war_points || 0}</strong> · Kills: <strong>${m.kills || 0}</strong> · Wins: <strong>${m.wins || 0}</strong> · MVPs: <strong>${m.mvps || 0}</strong></div>
        </div><div class="lb-admin-actions">
          <button class="action-btn approve" data-lb-edit="player" data-id="${esc(m.id)}">Edit</button>
          <button class="action-btn reject" data-lb-delete="member" data-id="${esc(m.id)}">Delete</button>
        </div></div>
      `).join('') || `<div class="eadmin-empty">No players.</div>`;
    }

    if (currentLbTab === 'tournaments') {
      el.innerHTML = tournaments.map(t => `
        <div class="lb-admin-item"><div>
          <div class="lb-admin-title">${esc(t.name || 'Team')} <span class="lb-status-pill pending">${esc((t.mode || 'Squad').toUpperCase())}</span></div>
          <div class="lb-admin-meta">Total: <strong>${t.total_points || 0}</strong></div>
        </div><div class="lb-admin-actions">
          <button class="action-btn reject" data-lb-delete="tournament" data-id="${esc(t.id)}">Delete</button>
        </div></div>
      `).join('') || `<div class="eadmin-empty">No tournaments.</div>`;
    }

    if (currentLbTab === 'challenges') {
      el.innerHTML = challenges.map(c => `
        <div class="lb-admin-item"><div>
          <div class="lb-admin-title">${esc(c.name || 'Member')} <span class="lb-status-pill pending">${esc((c.type || '1v1').toUpperCase())}</span></div>
          <div class="lb-admin-meta">Points: <strong>${c.points || 0}</strong></div>
        </div><div class="lb-admin-actions">
          <button class="action-btn reject" data-lb-delete="challenge" data-id="${esc(c.id)}">Delete</button>
        </div></div>
      `).join('') || `<div class="eadmin-empty">No challenges.</div>`;
    }

    el.querySelectorAll('[data-lb-edit]').forEach(btn => btn.addEventListener('click', () => openRecordModal(btn.dataset.lbEdit, btn.dataset.id)));
    el.querySelectorAll('[data-lb-delete]').forEach(btn => btn.addEventListener('click', async () => {
      const { lbDelete: type, id } = btn.dataset;
      if (!confirm('Delete this?')) return;
      if (type === 'member') { await DB.deleteMember(id); members = members.filter(x => String(x.id) !== String(id)); }
      if (type === 'tournament') { await DB.deleteTournament(id); tournaments = tournaments.filter(x => String(x.id) !== String(id)); }
      if (type === 'challenge') { await DB.deleteChallenge(id); challenges = challenges.filter(x => String(x.id) !== String(id)); }
      await logAudit('Deleted ' + type, id);
      renderLeaderboardAdminList();
      renderLbCounts();
      renderAchievementsAdmin();
      renderLiveAdminFeed();
    }));
  }

  /* MANUAL RECORD MODAL */
  const recModal = document.getElementById('lbRecordModal');
  const recForm = document.getElementById('lbRecordForm');
  const recError = document.getElementById('lbRecError');
  const recTitle = document.getElementById('lbRecordTitle');

  function openRecordModal(type = 'glory', id = '') {
    if (!recModal || !recForm) return;
    recError.classList.remove('show');
    recForm.reset();
    document.getElementById('lbRecId').value = id || '';
    document.getElementById('lbRecType').value = type;
    if (id) {
      recTitle.textContent = 'Edit Leaderboard Record';
      const m = members.find(x => String(x.id) === String(id));
      if (m) {
        document.getElementById('lbRecName').value = m.username || '';
        document.getElementById('lbRecValue').value = m.glory || 0;
      }
    } else recTitle.textContent = 'Add Leaderboard Record';
    recModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }
  function closeRecordModal() { recModal?.classList.add('hidden'); document.body.style.overflow = ''; }

  document.getElementById('lbRecordClose')?.addEventListener('click', closeRecordModal);
  document.getElementById('lbRecCancelBtn')?.addEventListener('click', closeRecordModal);

  recForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    recError.classList.remove('show');
    const id = document.getElementById('lbRecId').value;
    const type = document.getElementById('lbRecType').value;
    const name = document.getElementById('lbRecName').value.trim();
    const value = Number(document.getElementById('lbRecValue').value) || 0;
    const mode = document.getElementById('lbRecMode')?.value || 'Squad';
    if (!name) { recError.textContent = 'Name is required.'; recError.classList.add('show'); return; }

    if (['glory', 'warPoints', 'kills', 'wins', 'mvps'].includes(type)) {
      let m = id ? members.find(x => String(x.id) === String(id)) : null;
      if (!m) { m = { id: id || ('MB-' + Date.now().toString(36).toUpperCase()), username: name, role: 'member' }; members.push(m); }
      m.username = name;
      const key = type === 'warPoints' ? 'war_points' : type;
      m[key] = value;
      await DB.saveMember(m);
    } else if (type === 'tournament') {
      let t = id ? tournaments.find(x => String(x.id) === String(id)) : null;
      if (!t) { t = { id: id || ('TR-' + Date.now().toString(36).toUpperCase()) }; tournaments.push(t); }
      Object.assign(t, { name, mode, total_points: value });
      await DB.saveTournament(t);
    } else if (type === 'challenge') {
      let c = id ? challenges.find(x => String(x.id) === String(id)) : null;
      if (!c) { c = { id: id || ('CH-' + Date.now().toString(36).toUpperCase()) }; challenges.push(c); }
      Object.assign(c, { name, points: value });
      await DB.saveChallenge(c);
    }
    await logAudit(id ? 'Edited record' : 'Added record', `${type.toUpperCase()} · ${name}`);
    closeRecordModal();
    renderLeaderboardAdminList();
    renderLbCounts();
    renderAchievementsAdmin();
    renderLiveAdminFeed();
  });

  /* BULK UPLOAD */
  const bulkModal = document.getElementById('lbBulkModal');
  const bulkFileInput = document.getElementById('lbBulkFileInput');
  const bulkUploadArea = document.getElementById('lbBulkUploadArea');
  const bulkPlaceholder = document.getElementById('lbBulkPlaceholder');
  const bulkPreview = document.getElementById('lbBulkPreview');
  const bulkPreviewImg = document.getElementById('lbBulkPreviewImg');
  const bulkRemove = document.getElementById('lbBulkRemove');
  const bulkError = document.getElementById('lbBulkError');
  const bulkScanBtn = document.getElementById('lbBulkScanBtn');
  const bulkStatus = document.getElementById('lbBulkStatus');
  const bulkStage1 = document.getElementById('lbBulkStage1');
  const bulkStage2 = document.getElementById('lbBulkStage2');
  const bulkSummary = document.getElementById('lbBulkSummary');
  const bulkDetections = document.getElementById('lbBulkDetections');

  let bulkFileData = null;
  let bulkRows = [];

  function resetBulk() {
    bulkFileData = null; bulkRows = [];
    if (bulkFileInput) bulkFileInput.value = '';
    if (bulkPreviewImg) bulkPreviewImg.src = '';
    bulkPreview?.classList.add('hidden');
    bulkPlaceholder?.classList.remove('hidden');
    if (bulkScanBtn) bulkScanBtn.disabled = true;
    if (bulkStatus) { bulkStatus.textContent = ''; bulkStatus.className = 'scan-status'; }
    bulkStage1?.classList.remove('hidden');
    bulkStage2?.classList.add('hidden');
    bulkError?.classList.remove('show');
  }

  function openBulkModal() { resetBulk(); bulkModal?.classList.remove('hidden'); document.body.style.overflow = 'hidden'; }
  function closeBulkModal() { bulkModal?.classList.add('hidden'); document.body.style.overflow = ''; }

  document.getElementById('lbBulkUploadBtn')?.addEventListener('click', openBulkModal);
  document.getElementById('lbBulkClose')?.addEventListener('click', closeBulkModal);
  document.getElementById('lbBulkCancelBtn')?.addEventListener('click', closeBulkModal);

  bulkUploadArea?.addEventListener('click', (e) => {
    if (e.target === bulkRemove || e.target.closest('.upload-remove')) return;
    if (bulkFileData) return;
    bulkFileInput?.click();
  });

  bulkFileInput?.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    bulkError?.classList.remove('show');
    try {
      const result = window.FileUtils
        ? await window.FileUtils.readAnyFile(file)
        : { kind: 'csv', previewUrl: null, text: await file.text() };
      bulkFileData = result;
      if (result.previewUrl) {
        bulkPreviewImg.src = result.previewUrl;
        bulkPlaceholder?.classList.add('hidden');
        bulkPreview?.classList.remove('hidden');
      } else {
        bulkPreview?.classList.add('hidden');
        bulkPlaceholder?.classList.remove('hidden');
        bulkPlaceholder.innerHTML = `<div class="upload-title">${esc(file.name)}</div><div class="upload-hint">${(result.text || '').length} chars extracted</div>`;
      }
      if (bulkScanBtn) bulkScanBtn.disabled = false;
    } catch (err) {
      bulkError.textContent = err.message || 'Could not read file.';
      bulkError.classList.add('show');
    }
  });

  bulkScanBtn?.addEventListener('click', async () => {
    if (!bulkFileData) return;
    bulkScanBtn.disabled = true;
    if (bulkStatus) { bulkStatus.textContent = 'Scanning…'; bulkStatus.className = 'scan-status active'; }
    try {
      let rows = [];
      if (window.Scanner && window.Scanner.scan) {
        const res = await window.Scanner.scan(bulkFileData, { onStatus: (m) => { if (bulkStatus) bulkStatus.textContent = m; } });
        rows = res.rows || [];
      } else rows = parseTextRows(bulkFileData.text || '');
      if (!rows.length) throw new Error('No rows detected.');
      bulkRows = rows.map(r => {
        const match = members.find(m => (m.username || '').toLowerCase() === String(r.name || '').toLowerCase());
        return { rawName: r.name, value: Number(r.glory || r.value || 0), memberId: match ? match.id : null, memberName: match ? match.username : r.name, matched: !!match, selected: !!match };
      });
      renderBulkResults(bulkRows);
      bulkStage1?.classList.add('hidden');
      bulkStage2?.classList.remove('hidden');
    } catch (err) {
      if (bulkStatus) { bulkStatus.textContent = 'Scan failed: ' + (err.message || ''); bulkStatus.className = 'scan-status error'; }
      bulkScanBtn.disabled = false;
    }
  });

  function parseTextRows(text) {
    const lines = String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const out = [];
    for (const line of lines) {
      const parts = line.split(/[,\t;|]/).map(p => p.trim());
      if (parts.length >= 2 && !/player|ign|glory|points/i.test(parts[0])) {
        const name = parts[0];
        const val = Number(String(parts[1]).replace(/[^\d.]/g, '')) || 0;
        if (name && val) out.push({ name, glory: val });
      }
    }
    return out;
  }

  function renderBulkResults(rows) {
    const matched = rows.filter(r => r.matched).length;
    const unmatched = rows.length - matched;
    if (bulkSummary) bulkSummary.innerHTML = `Detected <strong>${rows.length}</strong> rows · <strong>${matched}</strong> matched · <strong>${unmatched}</strong> unmatched.`;
    if (bulkDetections) {
      bulkDetections.innerHTML = rows.map((r, i) => `
        <div class="scan-row ${r.matched ? 'matched' : 'unmatched'}">
          <input type="checkbox" class="scan-check" data-idx="${i}" ${r.selected ? 'checked' : ''} />
          <div></div>
          <div><div class="scan-row-name">${esc(r.memberName)}</div><div class="scan-row-sub">${r.matched ? 'Matched' : 'Not in guild'}</div></div>
          <input class="scan-row-amount" type="number" data-idx="${i}" value="${r.value}" />
        </div>
      `).join('');
      bulkDetections.querySelectorAll('.scan-check').forEach(cb => cb.addEventListener('change', () => { rows[Number(cb.dataset.idx)].selected = cb.checked; }));
      bulkDetections.querySelectorAll('.scan-row-amount').forEach(inp => inp.addEventListener('input', () => { rows[Number(inp.dataset.idx)].value = Number(inp.value) || 0; }));
    }
  }

  document.getElementById('lbBulkApplyBtn')?.addEventListener('click', async () => {
    const target = document.getElementById('lbBulkTarget')?.value || 'glory';
    const mode = document.getElementById('lbBulkMode')?.value || 'replace';
    const toApply = bulkRows.filter(r => r.selected && r.matched);
    if (!toApply.length) { showToast('Nothing selected', 'reject'); return; }

    for (const r of toApply) {
      const m = members.find(x => String(x.id) === String(r.memberId));
      if (!m) continue;
      const key = target === 'warPoints' ? 'war_points' : target;
      const cur = Number(m[key]) || 0;
      m[key] = mode === 'add' ? cur + r.value : r.value;
      await DB.saveMember(m);
    }

    await logAudit('Bulk upload', `${target.toUpperCase()} · ${toApply.length} records (${mode})`);
    closeBulkModal();
    renderLeaderboardAdminList();
    renderLbCounts();
    renderAchievementsAdmin();
    renderLiveAdminFeed();
    showToast(`Updated ${toApply.length} members`, 'approve');
  });

  document.querySelectorAll('#lbMgmtTabs [data-lbtab]').forEach(tab => {
    tab.addEventListener('click', () => {
      currentLbTab = tab.dataset.lbtab;
      document.querySelectorAll('#lbMgmtTabs [data-lbtab]').forEach(t => t.classList.toggle('active', t === tab));
      renderLeaderboardAdminList();
    });
  });

  document.getElementById('lbAddRecordBtn')?.addEventListener('click', () => openRecordModal('glory'));

  /* GLORY (WEEKLY + OVERALL) */
  function renderGloryLog() {
    const list = document.getElementById('gloryLogList');
    if (!list) return;
    const sorted = gloryLog.slice().sort((a, b) => new Date(b.created_at || b.createdAt) - new Date(a.created_at || a.createdAt));
    if (!sorted.length) {
      list.innerHTML = `<div class="eadmin-empty">No glory entries yet. Use Manual or Scan Screenshot to log the first one.</div>`;
      return;
    }
    list.innerHTML = sorted.map(entry => {
      const initial = (entry.member_name || '?').trim().charAt(0).toUpperCase();
      const scope = (entry.scope || 'overall').toLowerCase();
      return `
        <div class="glory-log-item">
          <div class="glory-log-avatar">${entry.member_avatar ? `<img src="${entry.member_avatar}" alt="" />` : initial}</div>
          <div class="glory-log-info">
            <div class="glory-log-name">${esc(entry.member_name || 'Unknown')}</div>
            <div class="glory-log-reason">${esc(entry.reason || 'Glory awarded')} <span style="font-size:.66rem;font-weight:800;padding:2px 7px;border-radius:999px;background:${scope === 'weekly' ? 'rgba(37,244,238,.15)' : 'rgba(255,122,24,.15)'};color:${scope === 'weekly' ? '#25f4ee' : '#ffb347'};">${scope.toUpperCase()}</span></div>
            <div class="glory-log-date">${formatDate(entry.created_at || entry.createdAt)}</div>
          </div>
          <div class="glory-log-amount">+${Number(entry.amount).toLocaleString()} glory</div>
          <div class="glory-log-shot">${entry.screenshot ? `<img src="${entry.screenshot}" alt="Proof" />` : `<span class="no-shot">No screenshot</span>`}</div>
        </div>
      `;
    }).join('');
  }

  async function addGloryToMember(memberId, amount, reason, screenshot, scope = 'overall') {
    const m = members.find(x => String(x.id) === String(memberId));
    if (!m) return false;
    const amt = Number(amount) || 0;
    m.glory = (Number(m.glory) || 0) + amt;
    if (scope === 'weekly') {
      m.weekly_glory = (Number(m.weekly_glory) || 0) + amt;
    }
    await DB.saveMember(m);

    const entry = {
      member_id: m.id,
      member_name: m.username,
      member_avatar: m.avatar || null,
      amount: amt,
      scope: scope,
      reason: reason || 'Glory awarded',
      screenshot: screenshot || null,
      created_at: new Date().toISOString()
    };
    const saved = await DB.addGloryLog(entry);
    gloryLog.unshift(saved || entry);
    renderGloryLog();
    renderMembersAdmin();
    renderAchievementsAdmin();
    return true;
  }

  const manualGloryModal = document.getElementById('manualGloryModal');
  const manualGloryForm = document.getElementById('manualGloryForm');
  const manualGloryError = document.getElementById('manualGloryError');
  const manualGloryMember = document.getElementById('manualGloryMember');

  function populateManualGloryMembers() {
    if (!manualGloryMember) return;
    const cur = manualGloryMember.value;
    manualGloryMember.innerHTML = '<option value="">Select a member</option>' +
      members.map(m => `<option value="${esc(m.id)}">${esc(m.username || 'Member')}</option>`).join('');
    if (cur) manualGloryMember.value = cur;
  }

  function openManualGlory() {
    if (!manualGloryModal) return;
    manualGloryError?.classList.remove('show');
    manualGloryForm?.reset();
    populateManualGloryMembers();
    manualGloryModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }
  function closeManualGlory() { manualGloryModal?.classList.add('hidden'); document.body.style.overflow = ''; }

  document.getElementById('newManualGloryBtn')?.addEventListener('click', openManualGlory);
  document.getElementById('manualGloryClose')?.addEventListener('click', closeManualGlory);
  document.getElementById('manualGloryCancel')?.addEventListener('click', closeManualGlory);
  manualGloryModal?.addEventListener('click', (e) => { if (e.target === manualGloryModal) closeManualGlory(); });

  manualGloryForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    manualGloryError?.classList.remove('show');
    const scope = document.getElementById('manualGloryScope')?.value || 'overall';
    const memberId = manualGloryMember.value;
    const amountEl = document.getElementById('manualGloryAmount');
    const amount = Number(amountEl.value);
    if (!memberId) { manualGloryError.textContent = 'Pick a member.'; manualGloryError.classList.add('show'); return; }
    if (!amount || amount <= 0) { manualGloryError.textContent = 'Enter amount > 0.'; manualGloryError.classList.add('show'); return; }
    await addGloryToMember(
      memberId,
      amount,
      document.getElementById('manualGloryReason').value.trim() || 'Manual entry',
      null,
      scope
    );
    await logAudit('Added ' + scope + ' glory', `+${amount} to ${members.find(m => m.id === memberId)?.username || memberId}`);
    closeManualGlory();
    showToast(`${scope === 'weekly' ? 'Weekly' : 'Overall'} glory added`, 'approve');
    renderLiveAdminFeed();
  });

  const scanModal = document.getElementById('scanGloryModal');
  const scanStage1 = document.getElementById('scanStage1');
  const scanStage2 = document.getElementById('scanStage2');
  const scanUploadArea = document.getElementById('scanUploadArea');
  const scanScreenshotInput = document.getElementById('scanScreenshotInput');
  const scanUploadPlaceholder = document.getElementById('scanUploadPlaceholder');
  const scanUploadPreview = document.getElementById('scanUploadPreview');
  const scanPreviewImg = document.getElementById('scanPreviewImg');
  const scanUploadRemove = document.getElementById('scanUploadRemove');
  const scanUploadError = document.getElementById('scanUploadError');
  const scanStatus = document.getElementById('scanStatus');
  const scanRunBtn = document.getElementById('scanRunBtn');
  const scanSummary = document.getElementById('scanSummary');
  const scanDetections = document.getElementById('scanDetections');
  const scanApplyBtn = document.getElementById('scanApplyBtn');

  let scanFileObj = null;
  let scanResults = [];

  function resetScan() {
    scanFileObj = null; scanResults = [];
    if (scanScreenshotInput) scanScreenshotInput.value = '';
    if (scanPreviewImg) scanPreviewImg.src = '';
    scanUploadPreview?.classList.add('hidden');
    scanUploadPlaceholder?.classList.remove('hidden');
    if (scanRunBtn) scanRunBtn.disabled = true;
    if (scanStatus) { scanStatus.textContent = ''; scanStatus.className = 'scan-status'; }
    scanStage1?.classList.remove('hidden');
    scanStage2?.classList.add('hidden');
    scanUploadError?.classList.remove('show');
  }

  function openScanGlory() { resetScan(); scanModal?.classList.remove('hidden'); document.body.style.overflow = 'hidden'; }
  function closeScanGlory() { scanModal?.classList.add('hidden'); document.body.style.overflow = ''; }

  document.getElementById('newScanGloryBtn')?.addEventListener('click', openScanGlory);
  document.getElementById('scanGloryClose')?.addEventListener('click', closeScanGlory);
  document.getElementById('scanCancelBtn')?.addEventListener('click', closeScanGlory);
  document.getElementById('scanBackBtn')?.addEventListener('click', () => { scanStage1?.classList.remove('hidden'); scanStage2?.classList.add('hidden'); });
  scanModal?.addEventListener('click', (e) => { if (e.target === scanModal) closeScanGlory(); });

  scanUploadArea?.addEventListener('click', (e) => {
    if (e.target === scanUploadRemove || e.target.closest('.upload-remove')) return;
    if (scanFileObj) return;
    scanScreenshotInput?.click();
  });

  scanScreenshotInput?.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    scanUploadError?.classList.remove('show');
    try {
      const result = window.FileUtils ? await window.FileUtils.readAnyFile(file) : { kind: 'csv', text: await file.text(), previewUrl: null };
      scanFileObj = result;
      if (result.previewUrl) { scanPreviewImg.src = result.previewUrl; scanUploadPlaceholder?.classList.add('hidden'); scanUploadPreview?.classList.remove('hidden'); }
      if (scanRunBtn) scanRunBtn.disabled = false;
    } catch (err) { scanUploadError.textContent = err.message; scanUploadError.classList.add('show'); }
  });

  scanUploadRemove?.addEventListener('click', (e) => {
    e.stopPropagation();
    scanFileObj = null;
    if (scanScreenshotInput) scanScreenshotInput.value = '';
    if (scanPreviewImg) scanPreviewImg.src = '';
    scanUploadPreview?.classList.add('hidden');
    scanUploadPlaceholder?.classList.remove('hidden');
    if (scanRunBtn) scanRunBtn.disabled = true;
  });

  scanRunBtn?.addEventListener('click', async () => {
    if (!scanFileObj) return;
    scanRunBtn.disabled = true;
    if (scanStatus) { scanStatus.textContent = 'Scanning…'; scanStatus.className = 'scan-status active'; }
    try {
      let rows = [];
      if (window.Scanner) {
        const res = await window.Scanner.scan(scanFileObj, { onStatus: (m) => { if (scanStatus) scanStatus.textContent = m; } });
        rows = res.rows || [];
      } else rows = parseTextRows(scanFileObj.text || '');

      if (!rows.length) throw new Error('No players found.');
      scanResults = rows.map(r => {
        const match = members.find(m => (m.username || '').toLowerCase() === String(r.name || '').toLowerCase());
        return { rawName: r.name, memberId: match ? match.id : null, memberName: match ? match.username : r.name, memberAvatar: match?.avatar || null, amount: r.glory || 0, matched: !!match, selected: !!match };
      });
      renderScanResults(scanResults);
      scanStage1?.classList.add('hidden');
      scanStage2?.classList.remove('hidden');
    } catch (err) {
      if (scanStatus) { scanStatus.textContent = 'Scan failed: ' + (err.message || ''); scanStatus.className = 'scan-status error'; }
      scanRunBtn.disabled = false;
    }
  });

  function renderScanResults(rows) {
    const matched = rows.filter(r => r.matched).length;
    if (scanSummary) scanSummary.innerHTML = `Detected <strong>${rows.length}</strong> · <strong>${matched}</strong> matched.`;
    if (scanDetections) {
      scanDetections.innerHTML = rows.map((r, i) => `
        <div class="scan-row ${r.matched ? 'matched' : 'unmatched'}">
          <input type="checkbox" class="scan-check" data-idx="${i}" ${r.selected ? 'checked' : ''} />
          <div></div>
          <div><div class="scan-row-name">${esc(r.memberName)}</div><div class="scan-row-sub">${r.matched ? 'Matched' : 'Not in guild'}</div></div>
          <input class="scan-row-amount" type="number" data-idx="${i}" value="${r.amount}" />
        </div>
      `).join('');
      scanDetections.querySelectorAll('.scan-check').forEach(cb => cb.addEventListener('change', () => { rows[Number(cb.dataset.idx)].selected = cb.checked; }));
      scanDetections.querySelectorAll('.scan-row-amount').forEach(inp => inp.addEventListener('input', () => { rows[Number(inp.dataset.idx)].amount = Number(inp.value) || 0; }));
    }
  }

  scanApplyBtn?.addEventListener('click', async () => {
    const toApply = scanResults.filter(r => r.selected && r.matched && r.amount > 0);
    if (!toApply.length) { showToast('Nothing selected', 'reject'); return; }
    const scope = document.getElementById('scanGloryScope')?.value || 'overall';
    for (const r of toApply) {
      await addGloryToMember(r.memberId, r.amount, 'Screenshot scan', scanFileObj?.previewUrl || null, scope);
    }
    await logAudit('Scan ' + scope + ' glory', `${toApply.length} members`);
    closeScanGlory();
    showToast(`Applied ${scope} glory to ${toApply.length} member(s)`, 'approve');
    renderLiveAdminFeed();
  });

  /* LEADERBOARD SETTINGS */
  const LB_SETTINGS_KEY = 'divine_ego_leaderboard_settings';
  const LB_SNAPSHOT_KEY = 'divine_ego_leaderboard_snapshot';

  const LB_CATEGORY_DEFAULTS = [
    { key: 'overall', label: '🏆 Overall', title: 'Overall Ranking', sub: 'Ranked by total guild glory.', enabled: true, min: 0, minLabel: 'Min glory' },
    { key: 'kills', label: '💀 Most Kills', title: 'Most Kills', sub: 'Total kills across all approved matches.', enabled: true, min: 1, minLabel: 'Min kills' },
    { key: 'wins', label: '⚔️ Most Wins', title: 'Most Wins', sub: 'Total wins across all modes.', enabled: true, min: 1, minLabel: 'Min wins' },
    { key: 'kd', label: '🎯 Best K/D', title: 'Best K/D Ratio', sub: 'Highest kill/death ratio.', enabled: true, min: 5, minLabel: 'Min kills' },
    { key: 'active', label: '🔥 Most Active', title: 'Most Active Players', sub: 'Ranked by approved match submissions.', enabled: true, min: 1, minLabel: 'Min matches' },
    { key: 'clash', label: '💥 Best Clash Squad', title: 'Best Clash Squad', sub: 'Ranked by Clash Squad win rate.', enabled: true, min: 3, minLabel: 'Min matches' },
    { key: 'onevone', label: '🥊 Best 1v1', title: 'Best 1v1 Player', sub: 'Ranked by 1v1 win rate.', enabled: true, min: 3, minLabel: 'Min matches' }
  ];
  const LB_TIER_DEFAULTS = [
    { name: 'bronze', label: 'Bronze', min: 0 }, { name: 'silver', label: 'Silver', min: 500 },
    { name: 'gold', label: 'Gold', min: 2000 }, { name: 'platinum', label: 'Platinum', min: 5000 },
    { name: 'diamond', label: 'Diamond', min: 12000 }, { name: 'heroic', label: 'Heroic', min: 30000 },
    { name: 'grandmaster', label: 'Grandmaster', min: 75000 }
  ];

  function loadLbSettings() {
    try {
      const raw = JSON.parse(localStorage.getItem(LB_SETTINGS_KEY) || 'null');
      if (!raw) return { categories: LB_CATEGORY_DEFAULTS.map(c => ({ ...c })), tiers: LB_TIER_DEFAULTS.map(t => ({ ...t })) };
      return { categories: LB_CATEGORY_DEFAULTS.map(def => ({ ...def, ...(raw.categories || []).find(c => c.key === def.key) })), tiers: LB_TIER_DEFAULTS.map(def => ({ ...def, ...(raw.tiers || []).find(t => t.name === def.name) })) };
    } catch { return { categories: LB_CATEGORY_DEFAULTS.map(c => ({ ...c })), tiers: LB_TIER_DEFAULTS.map(t => ({ ...t })) }; }
  }

  function renderLbSettings() {
    const settings = loadLbSettings();
    const catList = document.getElementById('lbsCatList');
    if (catList) {
      catList.innerHTML = settings.categories.map(c => `
        <div class="lbs-cat-row" data-cat-key="${esc(c.key)}">
          <input type="checkbox" class="lbs-toggle" data-cat-toggle="${esc(c.key)}" ${c.enabled ? 'checked' : ''} />
          <input type="text" data-cat-label="${esc(c.key)}" value="${esc(c.label)}" />
          <input type="text" data-cat-title="${esc(c.key)}" value="${esc(c.title)}" />
          <div class="lbs-min-wrap"><span>${esc(c.minLabel)}</span><input type="number" min="0" data-cat-min="${esc(c.key)}" value="${Number(c.min) || 0}" /></div>
        </div>
      `).join('');
    }
    const tierList = document.getElementById('lbsTierList');
    if (tierList) {
      tierList.innerHTML = settings.tiers.map(t => `
        <div class="lbs-tier-row">
          <span class="lbs-tier-label ${esc(t.name)}">${esc(t.label)}</span>
          <input type="number" min="0" data-tier-min="${esc(t.name)}" value="${Number(t.min) || 0}" />
        </div>
      `).join('');
    }
  }

  document.getElementById('lbSettingsSaveBtn')?.addEventListener('click', () => {
    const settings = loadLbSettings();
    const categories = settings.categories.map(c => {
      const toggle = document.querySelector(`[data-cat-toggle="${c.key}"]`);
      const labelEl = document.querySelector(`[data-cat-label="${c.key}"]`);
      const titleEl = document.querySelector(`[data-cat-title="${c.key}"]`);
      const minEl = document.querySelector(`[data-cat-min="${c.key}"]`);
      return { ...c, enabled: toggle ? toggle.checked : c.enabled, label: labelEl ? labelEl.value.trim() || c.label : c.label, title: titleEl ? titleEl.value.trim() || c.title : c.title, min: minEl ? Number(minEl.value) || 0 : c.min };
    });
    const tiers = settings.tiers.map(t => {
      const el = document.querySelector(`[data-tier-min="${t.name}"]`);
      return { ...t, min: el ? Number(el.value) || 0 : t.min };
    });
    localStorage.setItem(LB_SETTINGS_KEY, JSON.stringify({ categories, tiers }));
    showToast('Leaderboard settings saved', 'approve');
  });

  document.getElementById('lbsResetSnapshot')?.addEventListener('click', () => {
    if (!confirm('Reset rank snapshot?')) return;
    localStorage.removeItem(LB_SNAPSHOT_KEY);
    showToast('Snapshot cleared', 'reject');
  });

  /* NOTIFICATIONS ADMIN */
  function renderNotifAdminList() {
    const el = document.getElementById('notifAdminList');
    if (!el) return;

    const all = notificationsAdmin
      .slice()
      .sort((a, b) => new Date(b.created_at || b.createdAt) - new Date(a.created_at || a.createdAt));

    if (!all.length) {
      el.innerHTML = `<div class="eadmin-empty">No notifications sent yet.</div>`;
      return;
    }

    el.innerHTML = all.slice(0, 80).map(n => `
      <div class="notif-admin-item ${n.user_id || n.userId ? 'direct' : 'global'}">
        <div class="notif-admin-body">
          <div class="notif-admin-title">
            ${esc(n.title || 'Notification')}
            <span class="notif-admin-tag ${n.user_id || n.userId ? 'direct' : 'global'}">${n.user_id || n.userId ? 'Direct' : 'Global'}</span>
          </div>
          <div class="notif-admin-meta">${new Date(n.created_at || n.createdAt).toLocaleString()}</div>
          <div class="notif-admin-body-text">${esc(n.text || '')}</div>
        </div>
        <div class="notif-admin-actions">
          <button class="action-btn approve" data-notif-edit="${esc(n.id)}">Edit</button>
          <button class="action-btn reject" data-notif-delete="${esc(n.id)}">Delete</button>
        </div>
      </div>
    `).join('');

    el.querySelectorAll('[data-notif-edit]').forEach(btn =>
      btn.addEventListener('click', () => openEditNotifModal(btn.dataset.notifEdit))
    );
    el.querySelectorAll('[data-notif-delete]').forEach(btn =>
      btn.addEventListener('click', async () => {
        const id = btn.dataset.notifDelete;
        if (!confirm('Delete this notification?')) return;
        await DB.deleteNotification(id);
        notificationsAdmin = notificationsAdmin.filter(x => String(x.id) !== String(id));
        renderNotifAdminList();
        showToast('Notification deleted', 'reject');
      })
    );
  }

  const editNotifModal = document.getElementById('editNotifModal');
  const editNotifForm = document.getElementById('editNotifForm');
  const editNotifError = document.getElementById('editNotifError');

  function openEditNotifModal(id) {
    if (!editNotifModal || !editNotifForm) return;
    const n = notificationsAdmin.find(x => String(x.id) === String(id));
    if (!n) return;

    editNotifError?.classList.remove('show');
    document.getElementById('editNotifId').value = n.id;
    document.getElementById('editNotifType').value = n.type || 'info';
    document.getElementById('editNotifTitle').value = n.title || '';
    document.getElementById('editNotifText').value = n.text || '';

    editNotifModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeEditNotifModal() {
    editNotifModal?.classList.add('hidden');
    document.body.style.overflow = '';
  }

  document.getElementById('editNotifClose')?.addEventListener('click', closeEditNotifModal);
  document.getElementById('editNotifCancel')?.addEventListener('click', closeEditNotifModal);
  editNotifModal?.addEventListener('click', (e) => { if (e.target === editNotifModal) closeEditNotifModal(); });

  editNotifForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    editNotifError?.classList.remove('show');

    const id = document.getElementById('editNotifId').value;
    const type = document.getElementById('editNotifType').value;
    const title = document.getElementById('editNotifTitle').value.trim();
    const text = document.getElementById('editNotifText').value.trim();

    if (!title || !text) {
      editNotifError.textContent = 'Title and message are required.';
      editNotifError.classList.add('show');
      return;
    }

    const existing = notificationsAdmin.find(x => String(x.id) === String(id));
    if (!existing) return;

    existing.type = type;
    existing.title = title;
    existing.text = text;
    existing.icon = type === 'success' ? '✅' : type === 'warning' ? '⚠️' : '🔔';

    await DB.saveNotification(existing);
    closeEditNotifModal();
    renderNotifAdminList();
    if (window.Notifications) window.Notifications.refresh();
    showToast('Notification updated', 'approve');
  });

  const notifModal = document.getElementById('notifModal');
  const notifForm = document.getElementById('notifForm');
  const notifFormError = document.getElementById('notifFormError');
  const notifRecipient = document.getElementById('notifRecipient');
  const notifPickMemberField = document.getElementById('notifPickMemberField');
  const notifPickMember = document.getElementById('notifPickMember');

  function openNotifModal() {
    if (!notifModal || !notifForm) return;
    notifFormError?.classList.remove('show');
    notifForm.reset();
    if (notifPickMember) {
      notifPickMember.innerHTML = '<option value="">Select member…</option>' +
        members.map(m => `<option value="${esc(m.id)}">${esc(m.username || 'Member')}</option>`).join('');
    }
    notifPickMemberField?.classList.add('hidden');
    notifModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeNotifModal() {
    notifModal?.classList.add('hidden');
    document.body.style.overflow = '';
  }

  document.getElementById('newNotifBtn')?.addEventListener('click', openNotifModal);
  document.getElementById('notifModalClose')?.addEventListener('click', closeNotifModal);
  document.getElementById('notifCancelBtn')?.addEventListener('click', closeNotifModal);
  notifModal?.addEventListener('click', (e) => { if (e.target === notifModal) closeNotifModal(); });

  notifRecipient?.addEventListener('change', () => {
    notifPickMemberField?.classList.toggle('hidden', notifRecipient.value !== '__pick__');
  });

  notifForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    notifFormError?.classList.remove('show');

    const recipient = notifRecipient.value;
    const title = document.getElementById('notifTitle').value.trim();
    const text = document.getElementById('notifText').value.trim();
    const type = document.getElementById('notifType').value;
    if (!title || !text) {
      notifFormError.textContent = 'Title and message are required.';
      notifFormError.classList.add('show');
      return;
    }

    let userId = null;
    let memberName = 'All members';
    if (recipient === '__pick__') {
      userId = notifPickMember.value;
      const m = members.find(x => String(x.id) === String(userId));
      memberName = m?.username || 'member';
      if (!userId) {
        notifFormError.textContent = 'Pick a member.';
        notifFormError.classList.add('show');
        return;
      }
    }

    const row = {
      user_id: userId,
      type, title, text,
      icon: type === 'success' ? '✅' : type === 'warning' ? '⚠️' : '🔔',
      read_by: []
    };

    try {
      if (window.Notifications) {
        await window.Notifications.add({ userId, type, title, text, icon: row.icon });
      }
      const saved = await DB.saveNotification(row);
      notificationsAdmin.unshift(saved || row);
      closeNotifModal();
      renderNotifAdminList();
      showToast(`Notification sent to ${memberName}`, 'approve');
    } catch (err) {
      notifFormError.textContent = 'Failed: ' + (err.message || '');
      notifFormError.classList.add('show');
    }
  });

  /* CHALLENGES */
  function renderChallengesAdmin() {
    const list = document.getElementById('challengesAdminList');
    if (!list) return;

    const counts = { total: challenges.length, '1v1': 0, duo: 0, squad: 0, cs: 0, h2h: 0, streak: 0 };
    challenges.forEach(c => {
      const t = (c.type || '1v1').toLowerCase();
      if (counts[t] !== undefined) counts[t]++;
    });
    setText('ccount-total', counts.total);
    setText('ccount-1v1', counts['1v1']);
    setText('ccount-squad', counts.squad);
    setText('ccount-cs', counts.cs);

    const filtered = currentChallengeFilter === 'all'
      ? challenges
      : challenges.filter(c => (c.type || '1v1').toLowerCase() === currentChallengeFilter);

    if (!filtered.length) {
      list.innerHTML = `<div class="eadmin-empty">No challenges in this category yet. Click "New Challenge" to create one.</div>`;
      return;
    }

    list.innerHTML = filtered.map(c => {
      const type = (c.type || '1v1').toLowerCase();
      const wins = Number(c.wins) || 0;
      const losses = Number(c.losses) || 0;
      const pts = Number(c.points) || 0;
      const streak = Number(c.streak) || 0;
      const date = formatDate(c.created_at || c.createdAt || c.date);

      return `
        <div class="chal-admin-item type-${esc(type)}">
          <div>
            <div class="chal-title">
              ${esc(c.name || 'Challenge')}
              <span class="chal-type-pill">${esc(type.toUpperCase())}</span>
            </div>
            <div class="chal-meta"><strong>${wins}W</strong> · <strong>${losses}L</strong> · Points: <strong>${pts}</strong> · Streak: <strong>${streak}</strong>${date !== '—' ? ' · ' + date : ''}</div>
            ${c.notes ? `<div class="chal-meta">${esc(c.notes)}</div>` : ''}
          </div>
          <div class="chal-actions">
            <button class="action-btn approve" data-chal-edit="${esc(c.id)}">Edit</button>
            <button class="action-btn reject" data-chal-delete="${esc(c.id)}">Delete</button>
          </div>
        </div>
      `;
    }).join('');

    list.querySelectorAll('[data-chal-edit]').forEach(btn =>
      btn.addEventListener('click', () => openChallengeModal(btn.dataset.chalEdit))
    );
    list.querySelectorAll('[data-chal-delete]').forEach(btn =>
      btn.addEventListener('click', async () => {
        const id = btn.dataset.chalDelete;
        if (!confirm('Delete this challenge?')) return;
        await DB.deleteChallenge(id);
        challenges = challenges.filter(x => String(x.id) !== String(id));
        renderChallengesAdmin();
        renderLeaderboardAdminList();
        showToast('Challenge deleted', 'reject');
      })
    );
  }

  const chalModal = document.getElementById('challengeModal');
  const chalForm = document.getElementById('challengeForm');
  const chalError = document.getElementById('chalError');
  const chalModalTitle = document.getElementById('challengeModalTitle');
  const chalPlayerA = document.getElementById('chalPlayerA');
  const chalPlayerB = document.getElementById('chalPlayerB');

  function populateChallengePlayers() {
    if (!chalPlayerA || !chalPlayerB) return;
    const options = members.map(m => `<option value="${esc(m.username || 'Member')}">${esc(m.username || 'Member')}</option>`).join('');
    const curA = chalPlayerA.value;
    const curB = chalPlayerB.value;
    chalPlayerA.innerHTML = options;
    chalPlayerB.innerHTML = '<option value="">— None —</option>' + options;
    if (curA) chalPlayerA.value = curA;
    if (curB) chalPlayerB.value = curB;
  }

  function openChallengeModal(id = '') {
    if (!chalModal || !chalForm) return;
    chalError?.classList.remove('show');
    chalForm.reset();
    populateChallengePlayers();

    if (id) {
      chalModalTitle.textContent = 'Edit Challenge';
      const c = challenges.find(x => String(x.id) === String(id));
      if (c) {
        document.getElementById('chalId').value = c.id;
        document.getElementById('chalType').value = (c.type || '1v1').toLowerCase();
        document.getElementById('chalDate').value = (c.date || '').slice(0, 10);
        document.getElementById('chalPlayerA').value = c.player_a || c.name || '';
        document.getElementById('chalPlayerB').value = c.player_b || '';
        document.getElementById('chalScoreA').value = c.score_a || 0;
        document.getElementById('chalScoreB').value = c.score_b || 0;
        document.getElementById('chalWinner').value = c.winner || 'A';
        document.getElementById('chalPoints').value = c.points || 0;
        document.getElementById('chalNotes').value = c.notes || '';
      }
    } else {
      chalModalTitle.textContent = 'New Challenge';
      document.getElementById('chalId').value = '';
      document.getElementById('chalDate').value = new Date().toISOString().slice(0, 10);
    }

    chalModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeChallengeModal() { chalModal?.classList.add('hidden'); document.body.style.overflow = ''; }

  document.getElementById('newChallengeBtn')?.addEventListener('click', () => openChallengeModal(''));
  document.getElementById('challengeModalClose')?.addEventListener('click', closeChallengeModal);
  document.getElementById('chalCancelBtn')?.addEventListener('click', closeChallengeModal);
  chalModal?.addEventListener('click', (e) => { if (e.target === chalModal) closeChallengeModal(); });

  chalForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    chalError?.classList.remove('show');

    const id = document.getElementById('chalId').value;
    const type = document.getElementById('chalType').value;
    const playerA = document.getElementById('chalPlayerA').value.trim();
    const playerB = document.getElementById('chalPlayerB').value.trim();
    const winner = document.getElementById('chalWinner').value;
    const points = Number(document.getElementById('chalPoints').value) || 0;

    if (!playerA) { chalError.textContent = 'Player A is required.'; chalError.classList.add('show'); return; }

    const winnerName = winner === 'A' ? playerA : winner === 'B' ? playerB : '';
    const row = {
      id: id || undefined,
      name: winnerName || playerA,
      type,
      player_a: playerA,
      player_b: playerB,
      score_a: Number(document.getElementById('chalScoreA').value) || 0,
      score_b: Number(document.getElementById('chalScoreB').value) || 0,
      winner,
      points,
      wins: winner === 'draw' ? 0 : 1,
      losses: winner === 'draw' ? 0 : (playerB ? 1 : 0),
      streak: winner === 'draw' ? 0 : 1,
      notes: document.getElementById('chalNotes').value.trim(),
      date: document.getElementById('chalDate').value,
      created_at: new Date().toISOString()
    };

    const saved = await DB.saveChallenge(row);
    if (id) {
      const idx = challenges.findIndex(x => String(x.id) === String(id));
      if (idx !== -1) challenges[idx] = saved || row;
    } else challenges.push(saved || row);

    await logAudit(id ? 'Edited challenge' : 'Created challenge', `${type.toUpperCase()} · ${playerA}${playerB ? ' vs ' + playerB : ''}`);
    closeChallengeModal();
    renderChallengesAdmin();
    renderLeaderboardAdminList();
    renderLiveAdminFeed();
    showToast(id ? 'Challenge updated' : 'Challenge created', 'approve');
  });

  document.querySelectorAll('#challengeAdminTabs [data-cfilter]').forEach(tab => {
    tab.addEventListener('click', () => {
      currentChallengeFilter = tab.dataset.cfilter;
      document.querySelectorAll('#challengeAdminTabs [data-cfilter]').forEach(t => t.classList.toggle('active', t === tab));
      renderChallengesAdmin();
    });
  });

  document.getElementById('refreshChallengesBtn')?.addEventListener('click', () => {
    renderChallengesAdmin();
    showToast('Challenges refreshed');
  });

  /* TOURNAMENTS */
  function renderTournamentsAdmin() {
    const list = document.getElementById('tournamentsAdminList');
    if (!list) return;

    const counts = { total: tournaments.length, squad: 0, duo: 0, solo: 0 };
    tournaments.forEach(t => {
      const m = (t.mode || 'Squad').toLowerCase();
      if (counts[m] !== undefined) counts[m]++;
    });
    setText('tcount-total', counts.total);
    setText('tcount-squad', counts.squad);
    setText('tcount-duo', counts.duo);
    setText('tcount-solo', counts.solo);

    const filtered = currentTournamentFilter === 'all'
      ? tournaments
      : tournaments.filter(t => (t.mode || 'Squad').toLowerCase() === currentTournamentFilter);

    if (!filtered.length) {
      list.innerHTML = `<div class="eadmin-empty">No tournaments in this mode yet. Click "New Tournament" to create one.</div>`;
      return;
    }

    list.innerHTML = filtered.map(t => {
      const status = (t.status || 'pending').toLowerCase();
      const mode = (t.mode || 'Squad');
      const matches = Number(t.matches) || 0;
      const booyahs = Number(t.booyahs) || 0;
      const kills = Number(t.kills) || 0;
      const placement = Number(t.placement_points ?? t.placementPoints) || 0;
      const killPts = Number(t.kill_points ?? t.killPoints) || 0;
      const total = Number(t.total_points ?? t.totalPoints) || (placement + killPts);

      return `
        <div class="tour-admin-item status-${esc(status)}">
          <div>
            <div class="tour-title">
              ${esc(t.name || 'Team')}
              <span class="tour-mode-pill">${esc(mode.toUpperCase())}</span>
              <span class="tour-status-pill ${esc(status)}">${esc(status)}</span>
            </div>
            <div class="tour-meta">
              Matches: <strong>${matches}</strong> ·
              Booyahs: <strong>${booyahs}</strong> ·
              Kills: <strong>${kills}</strong> ·
              Placement: <strong>${placement}</strong> ·
              Kill pts: <strong>${killPts}</strong> ·
              Total: <strong style="color:var(--accent-2)">${total}</strong>
            </div>
            ${t.notes ? `<div class="tour-meta">${esc(t.notes)}</div>` : ''}
          </div>
          <div class="tour-actions">
            <button class="action-btn approve" data-tour-edit="${esc(t.id)}">Edit</button>
            <button class="action-btn reject" data-tour-delete="${esc(t.id)}">Delete</button>
          </div>
        </div>
      `;
    }).join('');

    list.querySelectorAll('[data-tour-edit]').forEach(btn =>
      btn.addEventListener('click', () => openTournamentModal(btn.dataset.tourEdit))
    );
    list.querySelectorAll('[data-tour-delete]').forEach(btn =>
      btn.addEventListener('click', async () => {
        const id = btn.dataset.tourDelete;
        if (!confirm('Delete this tournament record?')) return;
        await DB.deleteTournament(id);
        tournaments = tournaments.filter(x => String(x.id) !== String(id));
        renderTournamentsAdmin();
        renderLeaderboardAdminList();
        showToast('Tournament deleted', 'reject');
      })
    );
  }

  const tourModal = document.getElementById('tournamentModal');
  const tourForm = document.getElementById('tournamentForm');
  const tourError = document.getElementById('tourError');
  const tourModalTitle = document.getElementById('tournamentModalTitle');

  function recalcTourTotal() {
    const placement = Number(document.getElementById('tourPlacement').value) || 0;
    const killPts = Number(document.getElementById('tourKillPts').value) || 0;
    document.getElementById('tourTotal').value = placement + killPts;
  }

  document.getElementById('tourPlacement')?.addEventListener('input', recalcTourTotal);
  document.getElementById('tourKillPts')?.addEventListener('input', recalcTourTotal);

  function openTournamentModal(id = '') {
    if (!tourModal || !tourForm) return;
    tourError?.classList.remove('show');
    tourForm.reset();

    if (id) {
      tourModalTitle.textContent = 'Edit Tournament';
      const t = tournaments.find(x => String(x.id) === String(id));
      if (t) {
        document.getElementById('tourId').value = t.id;
        document.getElementById('tourName').value = t.name || '';
        document.getElementById('tourMode').value = t.mode || 'Squad';
        document.getElementById('tourStatus').value = t.status || 'pending';
        document.getElementById('tourMatches').value = t.matches || 0;
        document.getElementById('tourBooyahs').value = t.booyahs || 0;
        document.getElementById('tourKills').value = t.kills || 0;
        document.getElementById('tourPlacement').value = t.placement_points ?? t.placementPoints ?? 0;
        document.getElementById('tourKillPts').value = t.kill_points ?? t.killPoints ?? 0;
        document.getElementById('tourTotal').value = t.total_points ?? t.totalPoints ?? 0;
        document.getElementById('tourNotes').value = t.notes || '';
      }
    } else {
      tourModalTitle.textContent = 'New Tournament';
      document.getElementById('tourId').value = '';
      document.getElementById('tourMode').value = 'Squad';
      document.getElementById('tourStatus').value = 'pending';
      recalcTourTotal();
    }

    tourModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeTournamentModal() { tourModal?.classList.add('hidden'); document.body.style.overflow = ''; }

  document.getElementById('newTournamentBtn')?.addEventListener('click', () => openTournamentModal(''));
  document.getElementById('tournamentModalClose')?.addEventListener('click', closeTournamentModal);
  document.getElementById('tourCancelBtn')?.addEventListener('click', closeTournamentModal);
  tourModal?.addEventListener('click', (e) => { if (e.target === tourModal) closeTournamentModal(); });

  tourForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    tourError?.classList.remove('show');

    const id = document.getElementById('tourId').value;
    const name = document.getElementById('tourName').value.trim();
    const mode = document.getElementById('tourMode').value;
    const status = document.getElementById('tourStatus').value;

    if (!name) { tourError.textContent = 'Team / Player name is required.'; tourError.classList.add('show'); return; }

    const placement = Number(document.getElementById('tourPlacement').value) || 0;
    const killPts = Number(document.getElementById('tourKillPts').value) || 0;
    const total = placement + killPts;

    const row = {
      id: id || undefined,
      name, mode, status,
      matches: Number(document.getElementById('tourMatches').value) || 0,
      booyahs: Number(document.getElementById('tourBooyahs').value) || 0,
      kills: Number(document.getElementById('tourKills').value) || 0,
      placement_points: placement,
      kill_points: killPts,
      total_points: total,
      notes: document.getElementById('tourNotes').value.trim(),
      created_at: new Date().toISOString()
    };

    const saved = await DB.saveTournament(row);
    if (id) {
      const idx = tournaments.findIndex(x => String(x.id) === String(id));
      if (idx !== -1) tournaments[idx] = saved || row;
    } else tournaments.push(saved || row);

    await logAudit(id ? 'Edited tournament' : 'Created tournament', `${mode} · ${name} (Total ${total})`);
    closeTournamentModal();
    renderTournamentsAdmin();
    renderLeaderboardAdminList();
    renderLiveAdminFeed();
    showToast(id ? 'Tournament updated' : 'Tournament created', 'approve');
  });

  document.querySelectorAll('#tournamentAdminTabs [data-tfilter]').forEach(tab => {
    tab.addEventListener('click', () => {
      currentTournamentFilter = tab.dataset.tfilter;
      document.querySelectorAll('#tournamentAdminTabs [data-tfilter]').forEach(t => t.classList.toggle('active', t === tab));
      renderTournamentsAdmin();
    });
  });

  document.getElementById('refreshTournamentsBtn')?.addEventListener('click', () => {
    renderTournamentsAdmin();
    showToast('Tournaments refreshed');
  });

  /* SEASON MANAGEMENT */
  function renderSeasonAdmin() {
    const list = document.getElementById('seasonAdminList');
    if (!list) return;
    if (!seasons.length) {
      list.innerHTML = `<div class="eadmin-empty">No seasons yet. Click "Start New Season" to create the first.</div>`;
      return;
    }
    list.innerHTML = seasons
      .slice()
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .map(s => {
        const status = (s.status || 'active').toLowerCase();
        return `
          <div class="season-admin-item ${esc(status)}">
            <div>
              <div class="season-admin-title">${esc(s.name || 'Season')} <span class="lb-status-pill ${status === 'active' ? 'approved' : 'pending'}">${esc(status.toUpperCase())}</span></div>
              <div class="season-admin-meta">
                Started: ${formatDate(s.started_at || s.created_at)}${s.ended_at ? ' · Ended: ' + formatDate(s.ended_at) : ''}
              </div>
            </div>
            <div class="lb-admin-actions">
              ${status === 'active'
                ? `<button class="action-btn reject" data-season-end="${esc(s.id)}">End</button>`
                : `<span style="font-size:.76rem;color:var(--muted);">Archived</span>`}
            </div>
          </div>
        `;
      }).join('');

    list.querySelectorAll('[data-season-end]').forEach(btn =>
      btn.addEventListener('click', () => endSeason(btn.dataset.seasonEnd))
    );
  }

  async function startNewSeason() {
    const name = prompt('Season name (e.g. Season 4 · Flame Reign):');
    if (!name) return;

    const active = seasons.find(s => (s.status || '').toLowerCase() === 'active');
    if (active) {
      if (!confirm(`"${active.name}" is still active. End it first and start "${name}"?`)) return;
      await endSeason(active.id, true);
    }

    const row = {
      name: name.trim(),
      status: 'active',
      started_at: new Date().toISOString(),
      created_at: new Date().toISOString()
    };
    const saved = await DB.saveSeason(row);
    seasons.push(saved || row);
    renderSeasonAdmin();
    showToast('New season started: ' + name, 'approve');
    if (window.Notifications) {
      await window.Notifications.add({
        userId: null, type: 'info',
        title: '🔥 New season: ' + name,
        text: 'Stats reset. A new season begins — climb the leaderboard!',
        icon: '🔥'
      });
    }
  }

  async function endSeason(seasonId, silent = false) {
    const season = seasons.find(s => String(s.id) === String(seasonId));
    if (!season) return;

    if (!silent && !confirm(`End "${season.name}"? This archives champions to Hall of Fame and resets current stats to 0.`)) return;

    const top = fn => members.slice().sort((a, b) => fn(b) - fn(a))[0] || {};
    const gloryChamp = top(m => Number(m.glory) || 0);
    const warChamp = top(m => Number(m.war_points) || 0);
    const killer = top(m => Number(m.kills) || 0);
    const mvp = top(m => Number(m.mvps) || 0);
    const potm = top(m => (Number(m.glory) || 0) + (Number(m.kills) || 0) * 10);

    const archive = {
      season_id: season.id,
      season_name: season.name,
      glory_champion: gloryChamp.username || '—',
      glory_champion_score: Number(gloryChamp.glory) || 0,
      war_champion: warChamp.username || '—',
      war_champion_score: Number(warChamp.war_points) || 0,
      best_killer: killer.username || '—',
      best_killer_score: Number(killer.kills) || 0,
      best_mvp: mvp.username || '—',
      best_mvp_score: Number(mvp.mvps) || 0,
      player_of_month: potm.username || '—',
      player_of_month_score: (Number(potm.glory) || 0) + (Number(potm.kills) || 0) * 10,
      created_at: new Date().toISOString()
    };
    await DB.saveSeasonArchive(archive);

    for (const m of members) {
      m.glory = 0; m.war_points = 0; m.kills = 0; m.wins = 0; m.losses = 0; m.mvps = 0; m.matches_count = 0;
      await DB.saveMember(m);
    }

    season.status = 'ended';
    season.ended_at = new Date().toISOString();
    await DB.saveSeason(season);

    renderSeasonAdmin();
    renderMembersAdmin();
    renderLeaderboardAdminList();
    renderAchievementsAdmin();
    showToast('Season ended & archived', 'approve');

    if (window.Notifications) {
      await window.Notifications.add({
        userId: null, type: 'success',
        title: `🏆 Season "${season.name}" ended!`,
        text: `Glory Champion: ${archive.glory_champion} · Best Killer: ${archive.best_killer} · MVP: ${archive.best_mvp}`,
        icon: '🏆'
      });
    }
  }

  document.getElementById('startSeasonBtn')?.addEventListener('click', startNewSeason);
  document.getElementById('endSeasonBtn')?.addEventListener('click', () => {
    const active = seasons.find(s => (s.status || '').toLowerCase() === 'active');
    if (!active) { alert('No active season.'); return; }
    endSeason(active.id);
  });

  /* DASHBOARD OVERVIEW */
  function renderBarChart(elId, list, metricKey, formatter) {
    const el = document.getElementById(elId);
    if (!el) return;

    if (!list.length) {
      el.innerHTML = `<div class="dash-empty">No data yet.</div>`;
      return;
    }

    const max = Math.max(...list.map(x => Number(x[metricKey]) || 0), 1);

    el.innerHTML = list.slice(0, 5).map(x => {
      const val = Number(x[metricKey]) || 0;
      const pct = Math.round((val / max) * 100);
      return `
        <div class="dash-bar-row">
          <div class="dash-bar-label">
            <span>${esc(x.username || 'Member')}</span>
            <strong>${formatter ? formatter(val) : val.toLocaleString()}</strong>
          </div>
          <div class="dash-bar-track">
            <div class="dash-bar-fill" style="width:${pct}%"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderDashboardOverview() {
    setText('dash-members', members.length);
    setText('dash-pending-apps', apps.filter(a => (a.status || 'pending').toLowerCase() === 'pending').length);
    setText('dash-pending-subs', submissions.filter(s => (s.status || 'pending').toLowerCase() === 'pending').length);

    const activeSeason = (seasons || []).find(s => (s.status || '').toLowerCase() === 'active');
    setText('dash-active-season', activeSeason ? activeSeason.name : '—');

    const byGlory = members.slice().sort((a, b) => (Number(b.glory) || 0) - (Number(a.glory) || 0));
    const byKills = members.slice().sort((a, b) => (Number(b.kills) || 0) - (Number(a.kills) || 0));
    const byWins = members.slice().sort((a, b) => (Number(b.wins) || 0) - (Number(a.wins) || 0));

    renderBarChart('dashTopGlory', byGlory, 'glory');
    renderBarChart('dashTopKills', byKills, 'kills');
    renderBarChart('dashTopWins', byWins, 'wins');
  }

  document.getElementById('dashRefreshBtn')?.addEventListener('click', async () => {
    await loadAll();
    renderDashboardOverview();
    showToast('Dashboard refreshed', 'approve');
  });

  /* INIT */
  async function init() {
    await loadAll();
    renderAll();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  /* #9 Live Auto-Refresh for Admin every 30s */
  setInterval(async () => {
    await loadAll();
    renderDashboardOverview();
    renderMatchSubmissions();
    renderApps();
    renderLbCounts();
    renderLiveAdminFeed();
  }, 30000);
})();