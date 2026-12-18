/* =========================================================
   Divine Ego — auth-nav.js (Full Fixed)
   - Handles mobile 3-line toggle dropdown
   - Logged out: Login + Apply
   - Logged in on home.html: Admin + Profile avatar + Logout
   - Logged in on other pages: Admin + Back
   ========================================================= */
   (function () {
    function getSession() {
      try {
        const raw = localStorage.getItem('divine_ego_session');
        return raw ? JSON.parse(raw) : null;
      } catch { return null; }
    }
  
    function isLoggedIn(session) {
      return !!(session && (session.userId || session.id || session.email || session.role));
    }
  
    function findMemberRecord(session) {
      if (!session) return null;
      try {
        const members = JSON.parse(localStorage.getItem('divine_ego_members') || '[]');
        if (!Array.isArray(members)) return null;
        return members.find(m =>
          (session.id && m.id === session.id) ||
          (session.userId && m.id === session.userId) ||
          (session.email && m.email && m.email.toLowerCase() === session.email.toLowerCase())
        ) || null;
      } catch { return null; }
    }
  
    function getProfileData(session) {
      const member = findMemberRecord(session);
      const avatar = member?.avatar || session?.avatar || session?.avatarUrl || '';
      const name = member?.username || session?.username || session?.name || (session?.email ? session.email.split('@')[0] : '');
      const initial = String(name || '').trim().charAt(0).toUpperCase();
      return { avatar, initial };
    }
  
    function renderNavAuth() {
      const adminLink   = document.getElementById('navAdminLink');
      const profileLink = document.getElementById('navProfileLink');
      const profileRing = document.getElementById('navProfileAvatar');
      const logoutLink  = document.getElementById('navLogoutLink');
      const backLink    = document.getElementById('navBackLink');
      const loginLink   = document.getElementById('navLoginLink');
      const applyLink   = document.getElementById('navApplyLink');
      const navLinks    = document.getElementById('nav-links');
  
      if (!navLinks) return;
  
      const session = getSession();
      const path = window.location.pathname.toLowerCase();
      const isHome = path.endsWith('home.html') || path.endsWith('/') || path === '';
  
      if (isLoggedIn(session)) {
        if (adminLink)   adminLink.style.display = '';
        if (loginLink)   loginLink.style.display = 'none';
        if (applyLink)   applyLink.style.display = 'none';
  
        if (isHome) {
          if (profileLink) profileLink.style.display = '';
          if (logoutLink)  logoutLink.style.display = '';
          if (backLink)    backLink.style.display = 'none';
  
          if (logoutLink) {
            logoutLink.onclick = (e) => {
              e.preventDefault();
              localStorage.removeItem('divine_ego_session');
              window.location.href = 'home.html';
            };
          }
  
          if (profileRing) {
            const { avatar, initial } = getProfileData(session);
            if (avatar) {
              profileRing.innerHTML = `<img src="${avatar}" alt="Profile" class="nav-profile-img" />`;
              profileRing.classList.add('has-avatar');
              profileRing.classList.remove('has-initial');
            } else if (initial) {
              profileRing.textContent = initial;
              profileRing.classList.add('has-initial');
              profileRing.classList.remove('has-avatar');
            } else {
              profileRing.innerHTML = `
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="8" r="4"/>
                  <path d="M4.5 20.5c.8-3.8 4.2-5.5 7.5-5.5s6.7 1.7 7.5 5.5"/>
                </svg>`;
              profileRing.classList.remove('has-avatar', 'has-initial');
            }
          }
        } else {
          if (profileLink) profileLink.style.display = 'none';
          if (logoutLink)  logoutLink.style.display = 'none';
          if (backLink)    backLink.style.display = '';
        }
      } else {
        if (adminLink)   adminLink.style.display = 'none';
        if (profileLink) profileLink.style.display = 'none';
        if (logoutLink)  logoutLink.style.display = 'none';
        if (backLink)    backLink.style.display = 'none';
        if (loginLink)   loginLink.style.display = '';
        if (applyLink)   applyLink.style.display = '';
      }
    }
  
    function setupNavToggle() {
      const navToggle = document.getElementById('navToggle');
      const navLinks  = document.getElementById('nav-links');
      if (!navToggle || !navLinks) return;
  
      if (navToggle.dataset.bound === '1') return;
      navToggle.dataset.bound = '1';
  
      navToggle.addEventListener('click', (e) => {
        e.stopPropagation();
        const open = navLinks.classList.toggle('open');
        navToggle.classList.toggle('open', open);
        navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
  
      document.addEventListener('click', (e) => {
        if (!navLinks.classList.contains('open')) return;
        if (e.target.closest('nav')) return;
        navLinks.classList.remove('open');
        navToggle.classList.remove('open');
        navToggle.setAttribute('aria-expanded', 'false');
      });
    }
  
    function init() {
      renderNavAuth();
      setupNavToggle();
    }
  
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  
    window.addEventListener('storage', (e) => {
      if (e.key === 'divine_ego_session' || e.key === 'divine_ego_members') {
        renderNavAuth();
      }
    });
  
    window.renderNavAuth = renderNavAuth;
  })();