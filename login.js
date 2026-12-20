/* =========================================================
   Divine Ego — Member Login (Supabase Auth connected)
   ========================================================= */
(function () {
  // If already logged in → go home
  try {
    const existing = JSON.parse(localStorage.getItem('divine_ego_session') || 'null');
    if (existing && (existing.userId || existing.id || existing.email || existing.role)) {
      window.location.href = 'home.html';
    }
  } catch {}

  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  const form = document.getElementById('loginForm');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const emailEl = document.getElementById('loginEmail');
    const passEl = document.getElementById('loginPass');
    const msg = document.getElementById('loginMsg');
    const btn = document.getElementById('loginBtn');

    const login = emailEl.value.trim();
    const pass = passEl.value;

    emailEl.classList.remove('invalid');
    passEl.classList.remove('invalid');
    msg.textContent = '';

    if (!login || !pass) {
      msg.textContent = 'Please enter your email/username and password.';
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Logging in…';

    try {
      // 1. Resolve email if they typed a username
      let email = login;
      if (!login.includes('@')) {
        const { data: mData } = await window.supabaseClient
          .from('members')
          .select('email')
          .eq('username', login)
          .limit(1);
        if (mData && mData.length) email = mData[0].email;
      }

      // 2. Authenticate with Supabase Auth (checks real password)
      const { data: authData, error: authErr } = await window.supabaseClient.auth.signInWithPassword({
        email,
        password: pass
      });

      if (authErr) {
        passEl.classList.add('invalid');
        msg.textContent = authErr.message || 'Incorrect email or password.';
        btn.disabled = false;
        btn.textContent = 'Login';
        return;
      }

      // 3. Fetch member profile row from members table
      const { data: memberRows, error: memErr } = await window.supabaseClient
        .from('members')
        .select('*')
        .or(`auth_user_id.eq.${authData.user.id},email.eq.${email}`)
        .limit(1);

      const member = (memberRows && memberRows.length) ? memberRows[0] : {
        id: authData.user.id,
        username: email.split('@')[0],
        email: email,
        role: 'member'
      };

      // 4. Save session to localStorage
      localStorage.setItem('divine_ego_session', JSON.stringify({
        role: member.role || 'member',
        id: member.id,
        userId: member.id,
        auth_id: authData.user.id,
        username: member.username,
        email: member.email || email,
        avatar: member.avatar || '',
        loggedInAt: Date.now()
      }));

      // 5. Refresh local members cache for nav/profile
      if (window.DB) {
        const all = await DB.getMembers();
        localStorage.setItem('divine_ego_members', JSON.stringify(all));
      }

      window.location.href = 'profile.html';

    } catch (err) {
      console.error(err);
      msg.textContent = 'Login failed: ' + (err.message || 'Check your connection.');
      btn.disabled = false;
      btn.textContent = 'Login';
    }
  });
})();