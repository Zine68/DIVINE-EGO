/* =========================================================
   Divine Ego — Status page
   Reads from localStorage (swap to Supabase later)
   ========================================================= */

   document.getElementById('year').textContent = new Date().getFullYear();

   const STORAGE_KEY = 'divine_ego_applications';
   
   function loadApplications() {
     try {
       return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
     } catch {
       return [];
     }
   }
   
   function findApplication(appNumber) {
     const apps = loadApplications();
     return apps.find(a => a.appNumber.toUpperCase() === appNumber.toUpperCase());
   }
   
   function formatDate(iso) {
     try {
       return new Date(iso).toLocaleDateString(undefined, {
         year: 'numeric', month: 'short', day: 'numeric'
       });
     } catch {
       return '—';
     }
   }
   
   /* ---------- elements ---------- */
   const searchView = document.getElementById('searchView');
   const resultView = document.getElementById('resultView');
   const form = document.getElementById('statusForm');
   const input = document.getElementById('appNumberInput');
   const errorBox = document.getElementById('statusError');
   
   /* ---------- submit ---------- */
   form.addEventListener('submit', (e) => {
     e.preventDefault();
     errorBox.classList.remove('show');
     input.classList.remove('invalid');
   
     const value = input.value.trim().toUpperCase();
   
     // validate format
     if (!/^DE-\d{4}$/.test(value)) {
       input.classList.add('invalid');
       errorBox.textContent = 'Please enter a valid application number (format: DE-1234).';
       errorBox.classList.add('show');
       return;
     }
   
     const app = findApplication(value);
     if (!app) {
       input.classList.add('invalid');
       errorBox.textContent = 'No application found with that number. Double-check and try again.';
       errorBox.classList.add('show');
       return;
     }
   
     renderResult(app);
   });
   
   /* ---------- render result ---------- */
   function renderResult(app) {
     const badge = document.getElementById('resultBadge');
     const badgeText = document.getElementById('resultBadgeText');
     const title = document.getElementById('resultTitle');
     const message = document.getElementById('resultMessage');
     const actions = document.getElementById('resultActions');
   
     // fill details
     document.getElementById('detailAppNumber').textContent = app.appNumber;
     document.getElementById('detailUsername').textContent = app.username;
     document.getElementById('detailMode').textContent = app.favoriteMode;
     document.getElementById('detailRank').textContent = app.rank;
     document.getElementById('detailDate').textContent = formatDate(app.createdAt);
   
     // status-specific
     badge.className = 'result-badge ' + app.status;
     actions.innerHTML = '';
   
     if (app.status === 'pending') {
       badgeText.textContent = 'Pending';
       title.textContent = 'Application under review';
       message.textContent = 'Your application is being reviewed by guild leadership. Check back soon — if approved, you\'ll be able to create your account here.';
     }
   
     else if (app.status === 'approved') {
       badgeText.textContent = 'Approved';
       title.textContent = 'Welcome to Divine Ego';
       message.textContent = 'Your application has been approved. Create your account to become a full member of the guild.';
       actions.innerHTML = `
         <a href="create-account.html?app=${encodeURIComponent(app.appNumber)}" class="btn">
           Create Account
           <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
         </a>
         <a href="home.html" class="btn btn-outline">Back to Home</a>
       `;
     }
   
     else if (app.status === 'rejected') {
       badgeText.textContent = 'Rejected';
       title.textContent = 'Application not accepted';
       message.textContent = 'Unfortunately your application was not accepted at this time. You\'re welcome to stay around and explore the guild — events and the leaderboard are open to everyone.';
       actions.innerHTML = `
         <a href="events.html" class="btn btn-outline">View Events</a>
         <a href="home.html" class="btn btn-outline">Back to Home</a>
       `;
     }
   
     // switch views
     searchView.classList.add('hidden');
     resultView.classList.remove('hidden');
     window.scrollTo({ top: 0, behavior: 'smooth' });
   }
   
   /* ---------- back button ---------- */
   document.getElementById('backBtn').addEventListener('click', () => {
     resultView.classList.add('hidden');
     searchView.classList.remove('hidden');
     input.value = '';
     errorBox.classList.remove('show');
     input.classList.remove('invalid');
     input.focus();
   });