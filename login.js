/* =========================================================
   Divine Ego — Member Login (Supabase connected)
   - Accepts email OR username
   - Checks password_hash (demo plain text)
   - Saves session + updates nav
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
        let member = null;
  
        if (window.DB && window.supabaseClient) {
          const { data, error } = await window.supabaseClient
            .from('members')
            .select('*')
            .or(`email.eq.${login},username.eq.${login}`)
            .limit(1);
  
          if (error) throw error;
          member = Array.isArray(data) && data.length ? data[0] : null;
        }
  
        // Offline fallback → localStorage members
        if (!member) {
          const localMembers = JSON.parse(localStorage.getItem('divine_ego_members') || '[]');
          member = localMembers.find(m =>
            (m.email && m.email.toLowerCase() === login.toLowerCase()) ||
            (m.username && m.username.toLowerCase() === login.toLowerCase())
          ) || null;
        }
  
        if (!member) {
          emailEl.classList.add('invalid');
          msg.textContent = 'No account found with that email/username.';
          btn.disabled = false;
          btn.textContent = 'Login';
          return;
        }
  
        const storedPass = member.password_hash || member.password || '';
        if (storedPass !== pass) {
          passEl.classList.add('invalid');
          msg.textContent = 'Incorrect password.';
          btn.disabled = false;
          btn.textContent = 'Login';
          return;
        }
  
        // Save member session
        localStorage.setItem('divine_ego_session', JSON.stringify({
          role: member.role || 'member',
          id: member.id,
          userId: member.id,
          username: member.username,
          email: member.email,
          avatar: member.avatar || '',
          loggedInAt: Date.now()
        }));
  
        // Keep localStorage members list fresh for auth-nav profile lookup
        if (window.DB) {
          const all = await DB.getMembers();
          localStorage.setItem('divine_ego_members', JSON.stringify(all));
        }
  
        window.location.href = 'profile.html';
  
      } catch (err) {
        console.error(err);
        msg.textContent = 'Login failed. Check your connection.';
        btn.disabled = false;
        btn.textContent = 'Login';
      }
    });
  })();