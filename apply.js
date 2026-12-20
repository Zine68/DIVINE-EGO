/* =========================================================
   Divine Ego — Apply Page (Supabase connected + Duplicate Check)
   - Creates application row in `applications`
   - Blocks duplicate email, username, or FF UID
   ========================================================= */
(function () {
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  const creatorCheck = document.getElementById('appCreator');
  const creatorLinkField = document.getElementById('creatorLinkField');
  creatorCheck?.addEventListener('change', () => {
    creatorLinkField.style.display = creatorCheck.checked ? '' : 'none';
  });

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function genAppNumber() {
    return 'DE-' + Date.now().toString(36).toUpperCase().slice(-6) + Math.floor(Math.random() * 90 + 10);
  }

  const form = document.getElementById('applyForm');
  const msg = document.getElementById('applyMsg');
  const btn = document.getElementById('applyBtn');

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    msg.textContent = '';

    const username = document.getElementById('appUsername').value.trim();
    const email = document.getElementById('appEmail').value.trim().toLowerCase();
    const password = document.getElementById('appPassword').value;
    const ffUid = document.getElementById('appUid').value.trim();
    const discord = document.getElementById('appDiscord').value.trim();
    const favoriteMode = document.getElementById('appMode').value;
    const rank = document.getElementById('appRank').value;
    const region = document.getElementById('appRegion').value.trim();
    const hours = document.getElementById('appHours').value.trim();
    const age = document.getElementById('appAge').value.trim();
    const why = document.getElementById('appWhy').value.trim();
    const isCreator = creatorCheck?.checked || false;
    const creatorLink = document.getElementById('appCreatorLink')?.value.trim() || '';

    if (!username || !email || !password) {
      msg.textContent = 'IGN, email, and password are required.';
      return;
    }
    if (password.length < 4) {
      msg.textContent = 'Password must be at least 4 characters.';
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Checking…';

    try {
      if (window.DB && window.supabaseClient) {
        // 1. Check duplicate in applications table
        const { data: dupApps, error: dupErr } = await window.supabaseClient
          .from('applications')
          .select('id, email, username, ff_uid')
          .or(`email.ilike.${email},username.ilike.${username}${ffUid ? `,ff_uid.eq.${ffUid}` : ''}`)
          .limit(1);

        if (dupErr) throw dupErr;

        if (dupApps && dupApps.length > 0) {
          const d = dupApps[0];
          if (d.email && d.email.toLowerCase() === email)
            throw new Error('This email has already been used to apply.');
          if (d.username && d.username.toLowerCase() === username.toLowerCase())
            throw new Error('This IGN / username has already been used to apply.');
          if (ffUid && d.ff_uid === ffUid)
            throw new Error('This FF UID has already been used to apply.');
        }

        // 2. Check duplicate in members table (already approved)
        const { data: dupMem, error: memDupErr } = await window.supabaseClient
          .from('members')
          .select('id, email, username')
          .or(`email.ilike.${email},username.ilike.${username}`)
          .limit(1);

        if (memDupErr) throw memDupErr;

        if (dupMem && dupMem.length > 0) {
          const m = dupMem[0];
          if (m.email && m.email.toLowerCase() === email)
            throw new Error('A member with this email already exists.');
          if (m.username && m.username.toLowerCase() === username.toLowerCase())
            throw new Error('This IGN / username is already taken by a member.');
        }
      }

      btn.textContent = 'Submitting…';

      const appNumber = genAppNumber();
      const payload = {
        app_number: appNumber,
        username,
        email,
        password_hash: password,
        ff_uid: ffUid,
        discord,
        favorite_mode: favoriteMode,
        rank,
        region,
        hours,
        age,
        why,
        is_content_creator: isCreator,
        creator_link: creatorLink,
        status: 'pending',
        created_at: new Date().toISOString()
      };

      if (window.DB && window.supabaseClient) {
        const { error } = await window.supabaseClient.from('applications').insert(payload);
        if (error) throw error;
      } else {
        const apps = JSON.parse(localStorage.getItem('divine_ego_applications') || '[]');
        apps.push({ id: 'APP-' + Date.now(), ...payload });
        localStorage.setItem('divine_ego_applications', JSON.stringify(apps));
      }

      form.classList.add('hidden');
      document.getElementById('applyResult').classList.remove('hidden');
      document.getElementById('appNumberBox').textContent = appNumber;

    } catch (err) {
      console.error(err);
      msg.textContent = err.message || 'Could not submit application.';
      btn.disabled = false;
      btn.textContent = 'Submit Application';
    }
  });
})();