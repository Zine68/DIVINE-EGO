/* =========================================================
   Divine Ego — Check Application Status (Email or Game ID)
   ========================================================= */
(function () {
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function formatDate(iso) {
    try {
      return new Date(iso).toLocaleDateString(undefined, {
        month: 'short', day: 'numeric', year: 'numeric'
      });
    } catch { return '—'; }
  }

  const form = document.getElementById('statusForm');
  const input = document.getElementById('statusCode');
  const msg = document.getElementById('statusMsg');
  const resultBox = document.getElementById('statusResult');

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const query = (input?.value || '').trim();
    if (!query) {
      if (msg) msg.textContent = 'Please enter your Email or Game ID (FF UID).';
      return;
    }

    if (msg) msg.textContent = 'Checking status…';
    if (resultBox) resultBox.innerHTML = '';

    let app = null;
    try {
      if (window.supabaseClient) {
        const clean = query.replace(/'/g, '');
        // Matches email OR FF UID (and also username/app_number as fallback)
        const { data, error } = await window.supabaseClient
          .from('applications')
          .select('*')
          .or(`email.ilike.${clean},ff_uid.eq.${clean},username.ilike.${clean},app_number.eq.${clean}`)
          .limit(1);

        if (error) throw error;
        if (Array.isArray(data) && data.length) app = data[0];
      }
    } catch (err) {
      console.warn('Supabase status check failed:', err);
    }

    // Fallback: localStorage
    if (!app) {
      const localApps = JSON.parse(localStorage.getItem('divine_ego_applications') || '[]');
      const q = query.toLowerCase();
      app = localApps.find(a =>
        (a.email && a.email.toLowerCase() === q) ||
        (a.ff_uid && String(a.ff_uid).toLowerCase() === q) ||
        (a.username && a.username.toLowerCase() === q) ||
        (a.app_number && a.app_number.toLowerCase() === q)
      ) || null;
    }

    if (!app) {
      if (msg) msg.textContent = 'No application found for that Email or Game ID.';
      return;
    }

    const status = (app.status || 'pending').toLowerCase();
    if (msg) msg.textContent = '';

    if (resultBox) {
      resultBox.innerHTML = `
        <div class="status-card status-${esc(status)}" style="margin-top:18px;padding:20px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
            <div>
              <div style="font-size:.78rem;color:#9b93ae;text-transform:uppercase;letter-spacing:.08em;">Application ${esc(app.app_number || '')}</div>
              <div style="font-size:1.2rem;font-weight:800;margin-top:4px;">${esc(app.username || 'Member')}</div>
              <div style="font-size:.86rem;color:#b9b2c9;">${esc(app.email || '')}</div>
            </div>
            <span class="status-pill ${esc(status)}" style="padding:6px 14px;border-radius:999px;font-weight:800;font-size:.8rem;text-transform:uppercase;background:${status === 'approved' ? 'rgba(46,204,113,.18)' : status === 'rejected' ? 'rgba(231,76,60,.18)' : 'rgba(255,170,0,.18)'};color:${status === 'approved' ? '#2ecc71' : status === 'rejected' ? '#e74c3c' : '#ffaa00'};">
              ${esc(status)}
            </span>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-top:16px;font-size:.82rem;">
            <div><span style="color:#9b93ae;">Game ID (FF UID):</span> <strong>${esc(app.ff_uid || '—')}</strong></div>
            <div><span style="color:#9b93ae;">Mode:</span> <strong>${esc(app.favorite_mode || '—')}</strong></div>
            <div><span style="color:#9b93ae;">Rank:</span> <strong>${esc(app.rank || '—')}</strong></div>
            <div><span style="color:#9b93ae;">Submitted:</span> <strong>${formatDate(app.created_at || app.createdAt)}</strong></div>
          </div>

          <div style="margin-top:16px;padding-top:14px;border-top:1px solid rgba(255,255,255,.08);font-size:.86rem;color:#d8d2e8;">
            ${status === 'approved'
              ? `🎉 Your application has been <strong>approved</strong>! You can now log in on the <a href="login.html" style="color:#ff9a3c;font-weight:700;">Login page</a> using your email and the password you applied with.`
              : status === 'rejected'
                ? `❌ Your application was not approved at this time.`
                : `⏳ Your application is still <strong>pending admin review</strong>. Please check back later.`}
          </div>
        </div>
      `;
    }
  });
})();