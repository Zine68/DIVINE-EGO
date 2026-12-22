/* =========================================================
   Divine Ego — Profile Page (1v1 Auto-Approve + Share + Sound + Match Detail)
   ========================================================= */
(function () {
  const session = (() => {
    try { return JSON.parse(localStorage.getItem('divine_ego_session') || 'null'); }
    catch { return null; }
  })();

  if (!session || !(session.id || session.userId || session.email || session.username)) {
    window.location.href = 'login.html';
    return;
  }

  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  const memberId = session.id || session.userId || null;
  const memberEmail = session.email || null;

  let member = null;
  let allMembers = [];
  let allSubmissions = [];
  let mySubmissions = [];
  let currentSubFilter = 'all';

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }
  function num(v) { const x = Number(v); return Number.isFinite(x) ? x : 0; }

  function formatDate(iso) {
    try { return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }); }
    catch { return '—'; }
  }

  function setMsg(text, isError = false) {
    const el = document.getElementById('profMsg');
    if (!el) return;
    el.textContent = text;
    el.classList.toggle('error', isError);
  }

  function updateProfileLinkDisplay() {
    const box = document.getElementById('profileLinkDisplay');
    const heroBox = document.getElementById('heroSocialIcons');
    const icons = window.SocialLinks ? SocialLinks.renderIcons(member, { size: 18 }) : '';

    if (box) {
      if (icons) box.innerHTML = icons;
      else box.innerHTML = `<span class="no-link">No link added yet</span>`;
    }
    if (heroBox) heroBox.innerHTML = icons || '';
  }

  function updateAvatarPreview() {
    const wrap = document.getElementById('profileAvatarPreview');
    if (!wrap) return;
    const name = member?.username || session.username || session.email || '?';
    const initial = String(name).trim().charAt(0).toUpperCase();

    if (member?.avatar) wrap.innerHTML = `<img src="${member.avatar}" alt="Profile" />`;
    else wrap.innerHTML = `<span id="profileAvatarInitial">${esc(initial)}</span>`;

    try {
      const members = JSON.parse(localStorage.getItem('divine_ego_members') || '[]');
      const idx = members.findIndex(m => String(m.id) === String(member.id));
      if (idx !== -1) {
        members[idx] = member;
        localStorage.setItem('divine_ego_members', JSON.stringify(members));
      }
    } catch {}

    if (window.renderNavAuth) window.renderNavAuth();
  }

  function renderAchievements() {
    const grid = document.getElementById('achievementsGrid');
    const countEl = document.getElementById('achCount');
    if (!grid || !member) return;

    const list = window.Achievements ? window.Achievements.evaluate(member) : [];
    const unlockedCount = list.filter(x => x.unlocked).length;
    if (countEl) countEl.textContent = `${unlockedCount} / ${list.length} Unlocked`;

    grid.innerHTML = list.map(a => `
      <div class="ach-badge ${a.unlocked ? 'unlocked' : 'locked'}">
        <div class="ach-icon">${a.icon}</div>
        <div>
          <div class="ach-name">${esc(a.name)}</div>
          <div class="ach-req">${esc(a.req)}</div>
        </div>
      </div>
    `).join('');
  }

  async function loadMember() {
    if (window.DB && window.supabaseClient) {
      if (memberId) {
        const { data, error } = await window.supabaseClient
          .from('members').select('*').eq('id', memberId).maybeSingle();
        if (!error && data) { member = data; return; }
      }
      if (memberEmail) {
        const { data, error } = await window.supabaseClient
          .from('members').select('*').eq('email', memberEmail).maybeSingle();
        if (!error && data) { member = data; return; }
      }
    }
    const localMembers = JSON.parse(localStorage.getItem('divine_ego_members') || '[]');
    member = localMembers.find(m =>
      (memberId && String(m.id) === String(memberId)) ||
      (memberEmail && m.email && m.email.toLowerCase() === memberEmail.toLowerCase())
    ) || null;
  }

  async function loadAllMembers() {
    try {
      if (window.DB) allMembers = await DB.getMembers();
      else allMembers = JSON.parse(localStorage.getItem('divine_ego_members') || '[]');
    } catch { allMembers = []; }
  }

  function fillForm() {
    if (!member) return;
    document.getElementById('profUsername').value = member.username || '';
    document.getElementById('profEmail').value = member.email || '';
    document.getElementById('profMode').value = member.favorite_mode || '';
    document.getElementById('profRank').value = member.rank || 'Bronze';
    document.getElementById('profBio').value = member.bio || '';

    const l1 = document.getElementById('profLink');
    const l2 = document.getElementById('profLink2');
    const l3 = document.getElementById('profLink3');
    if (l1) l1.value = member.link_1 || member.profile_link || '';
    if (l2) l2.value = member.link_2 || '';
    if (l3) l3.value = member.link_3 || '';

    const heading = document.getElementById('profileHeading');
    const sub = document.getElementById('profileSub');
    if (heading) heading.textContent = member.username || 'Your Profile';
    if (sub) sub.textContent = (member.role || 'member').toUpperCase() + ' · Divine Ego';

    const coverRank = document.getElementById('coverRank');
    if (coverRank) coverRank.textContent = member.rank || 'Bronze';

    const bioText = document.getElementById('bioText');
    if (bioText) bioText.textContent = member.bio || 'No bio added yet.';

    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    set('statGlory', num(member.glory).toLocaleString());
    set('statWar', num(member.war_points).toLocaleString());
    set('statKills', num(member.kills).toLocaleString());
    set('statWins', num(member.wins).toLocaleString());
    set('statLosses', num(member.losses).toLocaleString());
    set('statMvps', num(member.mvps).toLocaleString());
    const wr = (num(member.wins) + num(member.losses)) > 0
      ? (num(member.wins) / (num(member.wins) + num(member.losses)) * 100).toFixed(1) : '0.0';
    set('statWinRate', wr + '%');
    set('statRole', member.role || 'member');
    set('statRoleTile', member.role || 'member');

    const formBox = document.getElementById('profileFormBadge');
    if (formBox && window.MatchForm) {
      formBox.innerHTML = MatchForm.renderBadge(member.id, allSubmissions);
    }

    updateAvatarPreview();
    updateProfileLinkDisplay();
    renderAchievements();
  }

  document.getElementById('avatarInput')?.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file || !member) return;
    if (file.size > 2 * 1024 * 1024) { setMsg('Avatar must be under 2MB.', true); return; }

    const reader = new FileReader();
    reader.onload = async () => {
      member.avatar = reader.result;
      await DB.saveMember(member);
      updateAvatarPreview();
      setMsg('Profile picture updated!');
    };
    reader.readAsDataURL(file);
  });

  document.getElementById('profileForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!member) return;

    const username = document.getElementById('profUsername').value.trim();
    const email = document.getElementById('profEmail').value.trim();
    const mode = document.getElementById('profMode').value.trim();
    const rank = document.getElementById('profRank').value;
    const bio = document.getElementById('profBio').value.trim();

    const norm = window.SocialLinks ? SocialLinks.normalize.bind(SocialLinks) : (x => x);
    const link1 = norm(document.getElementById('profLink')?.value || '');
    const link2 = norm(document.getElementById('profLink2')?.value || '');
    const link3 = norm(document.getElementById('profLink3')?.value || '');

    if (!username || !email) { setMsg('Username and email are required.', true); return; }

    member.username = username;
    member.email = email;
    member.favorite_mode = mode;
    member.rank = rank;
    member.bio = bio;
    member.link_1 = link1;
    member.link_2 = link2;
    member.link_3 = link3;
    member.profile_link = link1;

    await DB.saveMember(member);

    session.username = username;
    session.email = email;
    localStorage.setItem('divine_ego_session', JSON.stringify(session));

    fillForm();
    setMsg('Profile saved!');
  });

  document.getElementById('changePassBtn')?.addEventListener('click', async () => {
    const passEl = document.getElementById('newPassword');
    const passMsg = document.getElementById('passMsg');
    const newPass = (passEl?.value || '').trim();

    if (passMsg) { passMsg.textContent = ''; passMsg.classList.remove('error'); }
    if (!newPass || newPass.length < 6) {
      if (passMsg) { passMsg.textContent = 'Password must be at least 6 characters.'; passMsg.classList.add('error'); }
      return;
    }

    try {
      if (!window.supabaseClient) throw new Error('Supabase not loaded');
      const { error } = await window.supabaseClient.auth.updateUser({ password: newPass });
      if (error) throw error;
      if (passEl) passEl.value = '';
      if (passMsg) { passMsg.textContent = 'Password updated successfully!'; passMsg.classList.remove('error'); }
    } catch (err) {
      if (passMsg) { passMsg.textContent = err.message || 'Could not update password.'; passMsg.classList.add('error'); }
    }
  });

  document.getElementById('copyProfileLinkBtn')?.addEventListener('click', async () => {
    const url = `${window.location.origin}${window.location.pathname.replace(/profile\.html$/i, 'view-profile.html')}?id=${encodeURIComponent(member?.id || '')}`;
    try {
      await navigator.clipboard.writeText(url);
      alert('Profile link copied!');
    } catch {
      prompt('Copy this link:', url);
    }
  });

  document.getElementById('profLogoutBtn')?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    localStorage.removeItem('divine_ego_session');
    localStorage.removeItem('divine_ego_member_session');
    try { if (window.supabaseClient) window.supabaseClient.auth.signOut().catch(() => {}); } catch {}
    window.location.replace('index.html');
  });

  async function loadMySubmissions() {
    let list = [];
    try {
      if (window.DB) list = await DB.getMatchSubmissions();
    } catch (e) { console.warn('Submissions load failed:', e); }

    if (!list.length) list = JSON.parse(localStorage.getItem('divine_ego_match_submissions') || '[]');

    allSubmissions = Array.isArray(list) ? list : [];

    const myId = String(member?.id || memberId || '');
    const myName = (member?.username || session.username || '').toLowerCase();

    mySubmissions = allSubmissions.filter(s => {
      const sMember = String(s.member_id || s.memberId || '');
      const sName = (s.member_name || s.memberName || '').toLowerCase();
      return (myId && sMember === myId) || (myName && sName === myName);
    }).sort((a, b) => new Date(b.created_at || b.createdAt) - new Date(a.created_at || a.createdAt));

    renderSubmissions();
  }

  function renderSubmissions() {
    const listEl = document.getElementById('submissionsList');
    if (!listEl) return;

    let filtered = mySubmissions.slice();
    if (currentSubFilter !== 'all') {
      filtered = filtered.filter(s => (s.status || 'pending').toLowerCase() === currentSubFilter);
    }

    if (!filtered.length) {
      listEl.innerHTML = `<div class="submissions-empty">No submissions yet${currentSubFilter !== 'all' ? ' in this filter' : ''}.</div>`;
      return;
    }

    listEl.innerHTML = filtered.map(s => {
      const status = (s.status || 'pending').toLowerCase();
      const result = (s.result || '').toLowerCase() === 'win' ? 'win' : 'loss';
      const opponent = s.opponent_name || s.opponentName || '—';
      const shot = s.screenshot;
      return `
        <div class="sub-item status-${esc(status)}">
          <div>
            <div class="sub-top">
              <span class="sub-opponent">vs ${esc(opponent)}</span>
              <span class="sub-badge ${result}">${result.toUpperCase()}</span>
              <span class="sub-status-pill ${esc(status)}">${esc(status)}</span>
            </div>
            <div class="sub-meta">
              <strong>1v1</strong> ·
              ${formatDate(s.date || s.created_at || s.createdAt)}
              ${s.scanner_matched ? ' · <strong>Auto-approved by scanner</strong>' : ''}
            </div>
          </div>
          <div class="sub-screenshot" data-shot="${esc(s.id || '')}">
            ${shot ? `<img src="${shot}" alt="Match screenshot" />` : `<span class="no-shot">No screenshot</span>`}
          </div>
        </div>
      `;
    }).join('');

    listEl.querySelectorAll('.sub-screenshot').forEach(el => {
      el.addEventListener('click', () => {
        const sid = el.dataset.shot;
        if (sid) openMatchDetail(sid);
      });
    });
  }

  function openMatchDetail(subId) {
    const s = allSubmissions.find(x => String(x.id) === String(subId));
    const modal = document.getElementById('matchDetailModal');
    const body = document.getElementById('matchDetailBody');
    if (!s || !modal || !body) return;

    const status = (s.status || 'pending').toLowerCase();
    const result = (s.result || '').toLowerCase() === 'win' ? 'win' : 'loss';
    const opp = s.opponent_name || s.opponentName || '—';
    const shot = s.screenshot;

    body.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
        <div style="font-family:'Rajdhani',sans-serif;font-size:1.3rem;font-weight:700;">
          vs ${esc(opp)}
        </div>
        <div style="display:flex;gap:6px;">
          <span class="sub-badge ${result}">${result.toUpperCase()}</span>
          <span class="sub-status-pill">${esc(status)}</span>
        </div>
      </div>
      <div style="font-size:.82rem;color:var(--muted);">
        Mode: <strong>1v1</strong> · Date: <strong>${formatDate(s.date || s.created_at || s.createdAt)}</strong>
        ${s.scanner_matched ? ' · <strong style="color:#2ecc71;">Auto-approved by scanner</strong>' : ''}
      </div>
      ${shot ? `<img src="${shot}" alt="Match proof" style="width:100%;border-radius:12px;border:1px solid rgba(255,255,255,.1);" />` : `<div style="color:var(--muted);font-size:.84rem;">No screenshot uploaded.</div>`}
      ${window.Share ? Share.renderButtons({ title: 'Divine Ego Match', text: `vs ${opp} · ${result.toUpperCase()}`, url: window.location.href }) : ''}
    `;
    if (window.Share) {
      Share.bindButtons(body, { title: 'Divine Ego Match', text: `vs ${opp} · ${result.toUpperCase()}`, url: window.location.href });
    }

    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeMatchDetail() {
    document.getElementById('matchDetailModal')?.classList.add('hidden');
    document.body.style.overflow = '';
  }

  document.getElementById('matchDetailClose')?.addEventListener('click', closeMatchDetail);
  document.getElementById('matchDetailModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'matchDetailModal') closeMatchDetail();
  });

  document.querySelectorAll('#submissionTabs .subtab').forEach(tab => {
    tab.addEventListener('click', () => {
      currentSubFilter = tab.dataset.filter;
      document.querySelectorAll('#submissionTabs .subtab').forEach(t => t.classList.toggle('active', t === tab));
      renderSubmissions();
    });
  });

  const matchModal = document.getElementById('matchSubmitModal');
  const matchForm = document.getElementById('matchForm');
  const matchMsg = document.getElementById('matchMsg');
  const matchMeSel = document.getElementById('matchMe');
  const matchOppSel = document.getElementById('matchOpponent');

  function populateMatchSelects() {
    if (!matchMeSel || !matchOppSel) return;
    const optionsHtml = allMembers
      .map(m => `<option value="${esc(m.id)}">${esc(m.username || 'Member')}</option>`)
      .join('');

    matchMeSel.innerHTML = optionsHtml;
    matchOppSel.innerHTML = optionsHtml;
    if (member?.id) matchMeSel.value = member.id;
  }

  function openMatchModal() {
    if (!matchModal || !matchForm) return;
    matchForm.reset();
    matchMsg.textContent = '';
    matchMsg.classList.remove('error');
    populateMatchSelects();
    matchModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeMatchModal() {
    matchModal?.classList.add('hidden');
    document.body.style.overflow = '';
  }

  document.getElementById('openMatchModalBtn')?.addEventListener('click', openMatchModal);
  document.getElementById('matchModalClose')?.addEventListener('click', closeMatchModal);
  document.getElementById('matchCancelBtn')?.addEventListener('click', closeMatchModal);
  matchModal?.addEventListener('click', (e) => { if (e.target === matchModal) closeMatchModal(); });

  async function scanScreenshotForPlayers(file, selfName, oppName) {
    let text = (file.name || '').toLowerCase();
    try {
      if (window.Scanner && window.Scanner.extractText) {
        const extracted = await window.Scanner.extractText(file);
        if (extracted) text += ' ' + String(extracted).toLowerCase();
      }
    } catch (e) { console.warn('OCR scan failed:', e); }

    const selfLower = (selfName || '').toLowerCase();
    const oppLower = (oppName || '').toLowerCase();

    return {
      selfMatched: !!selfLower && text.includes(selfLower),
      oppMatched: !!oppLower && text.includes(oppLower)
    };
  }

  matchForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    matchMsg.textContent = '';
    matchMsg.classList.remove('error');

    const meId = matchMeSel.value;
    const oppId = matchOppSel.value;
    const me = allMembers.find(m => String(m.id) === String(meId));
    const opp = allMembers.find(m => String(m.id) === String(oppId));

    if (!me || !opp) { matchMsg.textContent = 'Select both players.'; matchMsg.classList.add('error'); return; }
    if (String(me.id) === String(opp.id)) {
      matchMsg.textContent = 'You cannot select yourself as opponent.';
      matchMsg.classList.add('error');
      return;
    }

    const result = document.getElementById('matchResult').value;
    const file = document.getElementById('matchScreenshot').files[0];

    if (!file) { matchMsg.textContent = 'Upload a screenshot.'; matchMsg.classList.add('error'); return; }

    matchMsg.textContent = 'Reading screenshot…';

    let screenshotDataUrl = null;
    try {
      screenshotDataUrl = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.readAsDataURL(file);
      });
    } catch {}

    const { selfMatched, oppMatched } = await scanScreenshotForPlayers(file, me.username, opp.username);
    const autoApproved = selfMatched && oppMatched;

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
      scanner_matched: autoApproved,
      status: autoApproved ? 'approved' : 'pending',
      reviewed_at: autoApproved ? new Date().toISOString() : null,
      created_at: new Date().toISOString()
    };

    let saved = null;
    try {
      if (window.supabaseClient) {
        const { data, error } = await window.supabaseClient
          .from('match_submissions')
          .insert(submission)
          .select()
          .single();
        if (!error && data) saved = data;
      }
    } catch (err) { console.warn('Match submission save failed:', err); }

    const localSubs = JSON.parse(localStorage.getItem('divine_ego_match_submissions') || '[]');
    localSubs.push(saved || { id: 'SUB-' + Date.now(), ...submission });
    localStorage.setItem('divine_ego_match_submissions', JSON.stringify(localSubs));

    if (autoApproved) {
      const winner = result === 'win' ? me : opp;
      const loser = result === 'win' ? opp : me;

      winner.wins = (Number(winner.wins) || 0) + 1;
      loser.losses = (Number(loser.losses) || 0) + 1;

      await DB.saveMember(me);
      await DB.saveMember(opp);

      if (saved?.id && window.supabaseClient) {
        await window.supabaseClient
          .from('match_submissions')
          .update({ status: 'approved', scanner_matched: true })
          .eq('id', saved.id);
      }

      if (window.SoundFX) SoundFX.success();
      matchMsg.textContent = 'Auto-approved! Win/Loss updated automatically for both players.';
    } else {
      if (window.SoundFX) SoundFX.pop();
      matchMsg.textContent = 'Submitted to Admin Review (scanner could not verify both names on screenshot).';
    }

    closeMatchModal();
    if (member) {
      await loadMember();
      fillForm();
    }
    await loadMySubmissions();
  });

  (async () => {
    await loadMember();
    await loadAllMembers();
    if (!member) {
      window.location.href = 'login.html';
      return;
    }
    fillForm();
    await loadMySubmissions();
  })();
})();