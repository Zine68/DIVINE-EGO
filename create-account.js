/* =========================================================
   Divine Ego — Create Account page
   Reached via create-account.html?app=DE-XXXX (only for approved)
   Storage: localStorage for now (swap to Supabase later)
   ========================================================= */

   document.getElementById('year').textContent = new Date().getFullYear();

   const APPS_KEY = 'divine_ego_applications';
   const MEMBERS_KEY = 'divine_ego_members';
   
   /* ---------- storage helpers ---------- */
   function loadApplications() {
     try { return JSON.parse(localStorage.getItem(APPS_KEY)) || []; }
     catch { return []; }
   }
   function saveApplications(apps) {
     localStorage.setItem(APPS_KEY, JSON.stringify(apps));
   }
   function loadMembers() {
     try { return JSON.parse(localStorage.getItem(MEMBERS_KEY)) || []; }
     catch { return []; }
   }
   function saveMembers(members) {
     localStorage.setItem(MEMBERS_KEY, JSON.stringify(members));
   }
   
   /* simple password hash (demo only — replace with Supabase auth) */
   function hashPassword(pw) {
     let hash = 0;
     for (let i = 0; i < pw.length; i++) {
       const ch = pw.charCodeAt(i);
       hash = ((hash << 5) - hash) + ch;
       hash |= 0;
     }
     return 'h' + Math.abs(hash).toString(36);
   }
   
   /* ---------- get ?app= param ---------- */
   const params = new URLSearchParams(window.location.search);
   const appNumber = (params.get('app') || '').toUpperCase();
   
   /* ---------- elements ---------- */
   const formView = document.getElementById('formView');
   const invalidView = document.getElementById('invalidView');
   const successView = document.getElementById('successView');
   const invalidMessage = document.getElementById('invalidMessage');
   
   /* ---------- lookup application ---------- */
   function findApplication(num) {
     return loadApplications().find(a => a.appNumber.toUpperCase() === num);
   }
   
   function showInvalid(msg) {
     invalidMessage.textContent = msg;
     formView.classList.add('hidden');
     successView.classList.add('hidden');
     invalidView.classList.remove('hidden');
   }
   
   /* ---------- init ---------- */
   let currentApp = null;
   
   (function init() {
     if (!appNumber) {
       showInvalid('No application number provided. Go to the status page and use your Create Account button.');
       return;
     }
   
     const app = findApplication(appNumber);
     if (!app) {
       showInvalid('We couldn\'t find an application with that number.');
       return;
     }
   
     if (app.status !== 'approved') {
       showInvalid(app.status === 'pending'
         ? 'Your application is still pending review. You can create an account once it\'s approved.'
         : 'This application was not approved, so an account cannot be created.');
       return;
     }
   
     // already has an account?
     const existingMember = loadMembers().find(m => m.appNumber === app.appNumber);
     if (existingMember) {
       showInvalid('An account has already been created for this application. Try logging in instead.');
       return;
     }
   
     // all good — populate summary
     currentApp = app;
     document.getElementById('summaryAppNumber').textContent = app.appNumber;
     document.getElementById('summaryUsername').textContent = app.username;
     document.getElementById('summaryEmail').textContent = app.email;
   })();
   
   /* ---------- password show/hide ---------- */
   const pwInput = document.getElementById('password');
   const confirmInput = document.getElementById('confirmPassword');
   const pwToggle = document.getElementById('pwToggle');
   const eyeOpen = pwToggle.querySelector('.eye-open');
   const eyeClosed = pwToggle.querySelector('.eye-closed');
   
   pwToggle.addEventListener('click', () => {
     const isHidden = pwInput.type === 'password';
     pwInput.type = isHidden ? 'text' : 'password';
     confirmInput.type = isHidden ? 'text' : 'password';
     eyeOpen.classList.toggle('hidden', isHidden);
     eyeClosed.classList.toggle('hidden', !isHidden);
     pwToggle.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
   });
   
   /* ---------- password strength ---------- */
   const pwStrength = document.getElementById('pwStrength');
   const pwLabel = document.getElementById('pwLabel');
   
   function scorePassword(pw) {
     if (!pw) return 0;
     let score = 0;
     if (pw.length >= 6) score++;
     if (pw.length >= 10) score++;
     if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
     if (/\d/.test(pw)) score++;
     if (/[^A-Za-z0-9]/.test(pw)) score++;
     return score; // 0..5
   }
   
   pwInput.addEventListener('input', () => {
     const pw = pwInput.value;
     const score = scorePassword(pw);
     pwStrength.classList.remove('weak', 'fair', 'strong');
   
     if (!pw) {
       pwLabel.textContent = 'Enter a password';
       return;
     }
     if (pw.length < 6) {
       pwStrength.classList.add('weak');
       pwLabel.textContent = 'Too short';
     } else if (score <= 2) {
       pwStrength.classList.add('weak');
       pwLabel.textContent = 'Weak';
     } else if (score <= 3) {
       pwStrength.classList.add('fair');
       pwLabel.textContent = 'Fair';
     } else {
       pwStrength.classList.add('strong');
       pwLabel.textContent = 'Strong';
     }
   });
   
   /* ---------- form submit ---------- */
   const form = document.getElementById('createForm');
   const formError = document.getElementById('formError');
   
   function showError(msg) {
     formError.textContent = msg;
     formError.classList.add('show');
   }
   function clearError() {
     formError.textContent = '';
     formError.classList.remove('show');
   }
   
   form.addEventListener('submit', (e) => {
     e.preventDefault();
     clearError();
   
     if (!currentApp) return;
   
     const pw = pwInput.value;
     const confirm = confirmInput.value;
   
     pwInput.classList.remove('invalid');
     confirmInput.classList.remove('invalid');
   
     if (pw.length < 6) {
       pwInput.classList.add('invalid');
       showError('Password must be at least 6 characters long.');
       pwInput.focus();
       return;
     }
   
     if (pw !== confirm) {
       confirmInput.classList.add('invalid');
       showError('Passwords do not match.');
       confirmInput.focus();
       return;
     }
   
     // create member account
     const member = {
        id: 'M-' + Date.now().toString(36).toUpperCase(),
        appNumber: currentApp.appNumber,
        username: currentApp.username,
        email: currentApp.email,
        ffUid: currentApp.ffUid,
        discord: currentApp.discord || null,
        favoriteMode: currentApp.favoriteMode,
        rank: currentApp.rank,
        region: currentApp.region || null,
        hours: currentApp.hours || null,
        isContentCreator: currentApp.isContentCreator || false,
        creatorLink: currentApp.creatorLink || null,
        passwordHash: hashPassword(pw),
        role: 'member',
        glory: 0,
        createdAt: new Date().toISOString()
      };
     members.push(member);
     saveMembers(members);
   
     // mark application as account-created (keeps status approved)
     const apps = loadApplications();
     const app = apps.find(a => a.appNumber === currentApp.appNumber);
     if (app) {
       app.accountCreated = true;
       app.accountCreatedAt = new Date().toISOString();
       saveApplications(apps);
     }
   
     // show success
     formView.classList.add('hidden');
     successView.classList.remove('hidden');
     document.getElementById('successUsername').textContent = member.username;
     window.scrollTo({ top: 0, behavior: 'smooth' });
   });