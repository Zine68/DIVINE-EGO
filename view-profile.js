/* =========================================================
   Divine Ego — Public Read-Only Player Profile
   URL: view-profile.html?id=MEMBER_ID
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
    catch { return '—'; }
  }

  const params = new URLSearchParams(window.location.search);
  const targetId = params.get('id');

  const session = (() => {
    try { return JSON.parse(localStorage.getItem('divine_ego_session') || 'null'); }
    catch { return null; }
  })();

  let member = null;

  async function loadProfile() {
    if (!targetId) {
      document.getElementById('vpHeading').textContent = 'No player selected';
      return;
    }

    try {
      if (window.DB) {
        const all = await DB.getMembers();
        member = (all || []).find(m => String(m.id) === String(targetId)) || null;
      }
    } catch (e) { console.warn('Load profile failed:', e); }

    if (!member) {
      document.getElementById('vpHeading').textContent = 'Player not found';
      return;
    }

    renderProfile();
    loadMatches();
  }

  function renderProfile() {
    const name = member.username || 'Anonymous';
    document.title = `${name} — Divine Ego`;

    const heading = document.getElementById('vpHeading');
    if (heading) heading.textContent = name;

    const sub = document.getElementById('vpSub');
    if (sub) sub.textContent = (member.role || 'member').toUpperCase() + ' · Divine Ego';

    const rolePill = document.getElementById('vpRole');
    if (rolePill) rolePill.textContent = member.role || 'member';

    const rankPill = document.getElementById('vpRank');
    if (rankPill) rankPill.textContent = member.rank || 'Bronze';

    // Avatar
    const av = document.getElementById('vpAvatar');
    if (av) {
      if (member.avatar) av.innerHTML = `<img src="${member.avatar}" alt="Profile" />`;
      else av.textContent = name.trim().charAt(0).toUpperCase();
    }

    // Social icons
    const soc = document.getElementById('vpSocialIcons');
    if (soc) soc.innerHTML = window.SocialLinks ? SocialLinks.renderIcons(member, { size: 18 }) : '';

    // Stats
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set('vpGlory', num(member.glory).toLocaleString());
    set('vpWar', num(member.war_points).toLocaleString());
    set('vpKills', num(member.kills).toLocaleString());
    set('vpWins', num(member.wins).toLocaleString());
    set('vpLosses', num(member.losses).toLocaleString());
    set('vpMvps', num(member.mvps).toLocaleString());

    const total = num(member.wins) + num(member.losses);
    const wr = total > 0 ? (num(member.wins) / total * 100).toFixed(1) : '0.0';
    set('vpWinRate', wr + '%');
    set('vpRoleTile', member.role || 'member');
    set('vpMode', member.favorite_mode || '—');
    set('vpMatchesCount', total);

    const bio = document.getElementById('vpBio');
    if (bio) bio.textContent = member.bio || 'No bio added yet.';

    // Achievements
    const achGrid = document.getElementById('vpAchievements');
    const achCount = document.getElementById('vpAchCount');
    if (achGrid && window.Achievements) {
      const list = window.Achievements.evaluate(member);
      const unlocked = list.filter(x => x.unlocked).length;
      if (achCount) achCount.textContent = `${unlocked} / ${list.length} Unlocked`;
      achGrid.innerHTML = list.map(a => `
        <div class="ach-badge ${a.unlocked ? 'unlocked' : 'locked'}">
          <div class="ach-icon">${a.icon}</div>
          <div>
            <div class="ach-name">${esc(a.name)}</div>
            <div class="ach-req">${esc(a.req)}</div>
          </div>
        </div>
      `).join('');
    }

    // Show Challenge button if logged in and not viewing self
    const challengeBtn = document.getElementById('vpChallengeBtn');
    if (challengeBtn && session && session.id && String(session.id) !== String(member.id)) {
      challengeBtn.style.display = 'inline-flex';
      challengeBtn.addEventListener('click', async () => {
        const type = prompt('Challenge type? (1v1 / duo / squad / cs)', '1v1') || '1v1';
        if (!['1v1','duo','squad','cs'].includes(type.toLowerCase())) return;

        const me = { id: session.id, username: session.username || 'Member' };
        const req = {
          from_id: me.id,
          from_name: me.username,
          to_id: member.id,
          to_name: member.username,
          type: type.toLowerCase(),
          status: 'pending',
          created_at: new Date().toISOString()
        };

        try {
          await DB.saveChallengeRequest(req);
          if (window.Notifications) {
            await window.Notifications.add({
              userId: member.id,
              type: 'info',
              title: `⚔️ Challenge from ${me.username}`,
              text: `${me.username} challenged you to a ${type.toUpperCase()} match.`,
              icon: '⚔️'
            });
          }
          alert(`Challenge sent to ${member.username}!`);
        } catch (err) {
          console.error(err);
          alert('Could not send challenge.');
        }
      });
    }
  }

  async function loadMatches() {
    const wrap = document.getElementById('vpMatchesList');
    if (!wrap) return;

    let subs = [];
    try {
      if (window.DB) subs = await DB.getMatchSubmissions();
    } catch {}

    const myId = String(member.id);
    const mine = (subs || []).filter(s =>
      String(s.member_id || s.memberId) === myId ||
      String(s.opponent_id || s.opponentId) === myId
    ).sort((a, b) => new Date(b.created_at || b.createdAt) - new Date(a.created_at || a.createdAt)).slice(0, 5);

    if (!mine.length) {
      wrap.innerHTML = `<div style="color:var(--muted);font-size:.86rem;">No 1v1 matches recorded yet.</div>`;
      return;
    }

    wrap.innerHTML = mine.map(s => {
      const isMe = String(s.member_id || s.memberId) === myId;
      const opp = isMe ? (s.opponent_name || 'Opponent') : (s.member_name || 'Opponent');
      const baseResult = (s.result || '').toLowerCase() === 'win';
      const won = isMe ? baseResult : !baseResult;
      const status = (s.status || 'pending').toLowerCase();
      const shot = s.screenshot;
      return `
        <div class="sub-item">
          <div>
            <div class="sub-top">
              <span class="sub-opponent">vs ${esc(opp)}</span>
              <span class="sub-badge ${won ? 'win' : 'loss'}">${won ? 'WIN' : 'LOSS'}</span>
              <span class="sub-status-pill">${esc(status)}</span>
            </div>
            <div class="sub-meta">
              <strong>1v1</strong> · ${formatDate(s.date || s.created_at || s.createdAt)}
            </div>
          </div>
          <div class="sub-screenshot">
            ${shot ? `<img src="${shot}" alt="Proof" />` : ''}
          </div>
        </div>
      `;
    }).join('');

    wrap.querySelectorAll('.sub-screenshot img').forEach(img => {
      img.addEventListener('click', () => {
        const lb = document.getElementById('subLightbox');
        const lbImg = document.getElementById('subLightboxImg');
        if (!lb || !lbImg) return;
        lbImg.src = img.src;
        lb.classList.add('open');
      });
    });

    document.getElementById('subLightbox')?.addEventListener('click', () => {
      document.getElementById('subLightbox')?.classList.remove('open');
    });
  }

  document.getElementById('vpCopyLinkBtn')?.addEventListener('click', async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      alert('Profile link copied!');
    } catch {
      prompt('Copy this link:', url);
    }
  });

  loadProfile();
})();