/* =========================================================
   Divine Ego — Notifications (Supabase Realtime + Tap Popup)
   ========================================================= */
   (function () {
    const LS_KEY = 'divine_ego_notifications';
    let cache = [];
    let realtimeChannel = null;
  
    function getSession() {
      try { return JSON.parse(localStorage.getItem('divine_ego_session') || 'null'); }
      catch { return null; }
    }
    function getMemberId(session) {
      return session?.id || session?.userId || session?.email || null;
    }
    function esc(str) {
      return String(str ?? '').replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      }[c]));
    }
    function loadLS() {
      try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); }
      catch { return []; }
    }
    function saveLS(list) { localStorage.setItem(LS_KEY, JSON.stringify(list)); }
  
    async function fetchFromDB() {
      if (window.DB) {
        try {
          const data = await DB.getNotifications();
          if (Array.isArray(data) && data.length) {
            cache = data;
            saveLS(cache);
            return cache;
          }
        } catch (e) { console.warn('Notifications DB load:', e); }
      }
      cache = loadLS();
      return cache;
    }
  
    function forUser(session, all) {
      const uid = getMemberId(session);
      return (all || [])
        .filter(n => {
          const nUser = n.user_id ?? n.userId ?? null;
          const nEmail = n.user_email ?? n.userEmail ?? null;
          if (nUser === null || nUser === '__all__') return true;
          if (uid && String(nUser) === String(uid)) return true;
          if (session?.email && nEmail && nEmail.toLowerCase() === session.email.toLowerCase()) return true;
          return false;
        })
        .sort((a, b) => new Date(b.created_at || b.createdAt) - new Date(a.created_at || a.createdAt));
    }
  
    function timeAgo(iso) {
      const diff = Date.now() - new Date(iso).getTime();
      const mins = Math.floor(diff / 60000);
      if (mins < 1) return 'Just now';
      if (mins < 60) return `${mins}m ago`;
      const hrs = Math.floor(mins / 60);
      if (hrs < 24) return `${hrs}h ago`;
      return `${Math.floor(hrs / 24)}d ago`;
    }
  
    /* ===== Mount Bell ===== */
    function mountBell() {
      const navLinks = document.getElementById('nav-links');
      if (!navLinks || document.getElementById('notifWrap')) return;
  
      const wrap = document.createElement('div');
      wrap.id = 'notifWrap';
      wrap.className = 'notif-wrap';
      wrap.innerHTML = `
        <button class="notif-bell" id="notifBell" type="button" aria-label="Notifications">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/>
            <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
          </svg>
          <span class="notif-badge hidden" id="notifBadge">0</span>
        </button>
        <div class="notif-panel" id="notifPanel">
          <div class="notif-head">
            <h3>Notifications <span class="notif-head-count" id="notifCount">0</span></h3>
            <button class="notif-mark-all" id="notifMarkAll" type="button">Mark all read</button>
          </div>
          <div class="notif-list" id="notifList"></div>
        </div>
      `;
  
      navLinks.insertBefore(wrap, navLinks.firstChild);
  
      const bell = document.getElementById('notifBell');
      const panel = document.getElementById('notifPanel');
      const markAll = document.getElementById('notifMarkAll');
  
      bell.addEventListener('click', (e) => {
        e.stopPropagation();
        panel.classList.toggle('open');
        render();
      });
  
      document.addEventListener('click', (e) => {
        if (!wrap.contains(e.target)) panel.classList.remove('open');
      });
  
      markAll.addEventListener('click', (e) => {
        e.stopPropagation();
        markAllRead();
      });
    }
  
    function render() {
      const session = getSession();
      const listEl = document.getElementById('notifList');
      const badge = document.getElementById('notifBadge');
      const bell = document.getElementById('notifBell');
      const countEl = document.getElementById('notifCount');
      if (!listEl) return;
  
      if (!session) {
        if (badge) badge.classList.add('hidden');
        if (bell) bell.classList.remove('has-unread');
        if (countEl) countEl.textContent = '0';
        listEl.innerHTML = `<div class="notif-empty"><span>Log in to see your notifications.</span></div>`;
        return;
      }
  
      const uid = getMemberId(session);
      const items = forUser(session, cache);
      const unread = items.filter(n => !(n.read_by || n.readBy || []).includes(uid));
  
      if (badge) {
        if (unread.length > 0) {
          badge.textContent = unread.length > 99 ? '99+' : unread.length;
          badge.classList.remove('hidden');
        } else badge.classList.add('hidden');
      }
      if (bell) bell.classList.toggle('has-unread', unread.length > 0);
      if (countEl) countEl.textContent = items.length > 99 ? '99+' : items.length;
  
      if (!items.length) {
        listEl.innerHTML = `<div class="notif-empty"><span>You're all caught up — no notifications.</span></div>`;
        return;
      }
  
      listEl.innerHTML = items.map(n => {
        const readBy = n.read_by || n.readBy || [];
        const isUnread = !readBy.includes(uid);
        const type = n.type || 'info';
        const icon = n.icon || (type === 'success' ? '✅' : type === 'warning' ? '⚠️' : '🔔');
        return `
          <div class="notif-item ${isUnread ? 'unread' : ''} ${type}" data-notif-id="${esc(n.id)}">
            <div class="notif-item-icon">${icon}</div>
            <div class="notif-item-body">
              <div class="notif-item-title">${esc(n.title || 'Notification')}</div>
              <div class="notif-item-text">${esc(n.text || '')}</div>
              <div class="notif-item-time">${timeAgo(n.created_at || n.createdAt)}</div>
            </div>
            ${isUnread ? `<span class="notif-unread-dot"></span>` : ''}
          </div>
        `;
      }).join('');
  
      listEl.querySelectorAll('[data-notif-id]').forEach(el => {
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          const id = el.dataset.notifId;
          const item = cache.find(n => String(n.id) === String(id));
          if (item) openPopup(item);
          markOneRead(id);
          document.getElementById('notifPanel')?.classList.remove('open');
        });
      });
    }
  
    /* ===== Full-message Popup ===== */
    let popupOverlay = null;
    function ensurePopup() {
      if (popupOverlay) return popupOverlay;
      const style = document.createElement('style');
      style.textContent = `
        .notif-popup-overlay {
          position: fixed; inset: 0;
          background: rgba(5, 4, 8, 0.75);
          backdrop-filter: blur(5px);
          display: grid; place-items: center;
          padding: 20px; z-index: 1000;
          opacity: 0; visibility: hidden;
          transition: opacity 0.2s ease, visibility 0.2s ease;
        }
        .notif-popup-overlay.open { opacity: 1; visibility: visible; }
        .notif-popup {
          width: 100%; max-width: 440px;
          background: linear-gradient(180deg, var(--surface,#18151c), var(--bg-elevated,#131116));
          border: 1px solid var(--border-strong,#3a3044);
          border-radius: 20px;
          padding: 26px 24px 22px;
          box-shadow: 0 30px 80px -20px rgba(0,0,0,0.85);
          transform: translateY(10px) scale(0.96);
          transition: transform 0.2s ease;
          color: var(--text,#f5f1f7);
        }
        .notif-popup-overlay.open .notif-popup { transform: translateY(0) scale(1); }
        .notif-popup-icon {
          width: 48px; height: 48px; border-radius: 14px;
          display: grid; place-items: center; font-size: 1.4rem;
          background: rgba(255,107,53,0.16);
          border: 1px solid rgba(255,107,53,0.35);
          margin-bottom: 14px;
        }
        .notif-popup-title { font-family: 'Sora', sans-serif; font-size: 1.15rem; font-weight: 800; margin-bottom: 6px; }
        .notif-popup-time { font-size: 0.76rem; color: var(--muted,#7a7085); margin-bottom: 14px; }
        .notif-popup-text { font-size: 0.94rem; line-height: 1.6; color: var(--text-dim,#b3a9bd); margin-bottom: 20px; white-space: pre-wrap; }
        .notif-popup-close {
          width: 100%; padding: 12px; border-radius: 12px; border: none;
          background: linear-gradient(135deg, var(--accent,#ff6b35), var(--accent-2,#ffb347));
          color: #1a0a03; font-weight: 700; font-size: 0.94rem; cursor: pointer;
        }
      `;
      document.head.appendChild(style);
  
      popupOverlay = document.createElement('div');
      popupOverlay.className = 'notif-popup-overlay';
      popupOverlay.innerHTML = `
        <div class="notif-popup">
          <div class="notif-popup-icon" id="notifPopupIcon">🔔</div>
          <div class="notif-popup-title" id="notifPopupTitle">Notification</div>
          <div class="notif-popup-time" id="notifPopupTime"></div>
          <div class="notif-popup-text" id="notifPopupText"></div>
          <button class="notif-popup-close" id="notifPopupClose" type="button">Got it</button>
        </div>
      `;
      document.body.appendChild(popupOverlay);
  
      popupOverlay.addEventListener('click', (e) => { if (e.target === popupOverlay) closePopup(); });
      document.getElementById('notifPopupClose').addEventListener('click', closePopup);
      return popupOverlay;
    }
  
    function openPopup(item) {
      ensurePopup();
      const type = item.type || 'info';
      const icon = item.icon || (type === 'success' ? '✅' : type === 'warning' ? '⚠️' : '🔔');
      document.getElementById('notifPopupIcon').textContent = icon;
      document.getElementById('notifPopupTitle').textContent = item.title || 'Notification';
      document.getElementById('notifPopupTime').textContent = new Date(item.created_at || item.createdAt).toLocaleString();
      document.getElementById('notifPopupText').textContent = item.text || '';
      popupOverlay.classList.add('open');
    }
    function closePopup() { popupOverlay?.classList.remove('open'); }
  
    /* ===== Mark Read ===== */
    async function markOneRead(id) {
      const session = getSession();
      const uid = getMemberId(session);
      if (!uid) return;
  
      const item = cache.find(n => String(n.id) === String(id));
      if (!item) return;
  
      const readBy = Array.isArray(item.read_by) ? item.read_by : (Array.isArray(item.readBy) ? item.readBy : []);
      if (!readBy.includes(uid)) readBy.push(uid);
  
      item.read_by = readBy;
      delete item.readBy;
      saveLS(cache);
      try {
        if (window.supabaseClient) await window.supabaseClient.from('notifications').update({ read_by: readBy }).eq('id', id);
      } catch (e) { console.warn('Mark read sync failed:', e); }
      render();
    }
  
    async function markAllRead() {
      const session = getSession();
      const uid = getMemberId(session);
      if (!uid) return;
  
      const mine = forUser(session, cache);
      for (const item of mine) {
        const readBy = Array.isArray(item.read_by) ? item.read_by : (Array.isArray(item.readBy) ? item.readBy : []);
        if (!readBy.includes(uid)) {
          readBy.push(uid);
          item.read_by = readBy;
          delete item.readBy;
          try {
            if (window.supabaseClient) await window.supabaseClient.from('notifications').update({ read_by: readBy }).eq('id', item.id);
          } catch (e) { console.warn('Mark all read sync failed:', e); }
        }
      }
      saveLS(cache);
      render();
    }
  
    /* ===== Add Notification ===== */
    async function add({ userId = null, userEmail = null, type = 'info', title, text, icon = null }) {
      const row = { user_id: userId || null, user_email: userEmail || null, type, title, text, icon, read_by: [] };
      let saved = null;
      try {
        if (window.supabaseClient) {
          const { data, error } = await window.supabaseClient.from('notifications').insert(row).select().single();
          if (!error && data) saved = data;
        }
      } catch (e) { console.warn('Notification insert failed:', e); }
      const localRow = saved || { id: 'NT-' + Date.now(), created_at: new Date().toISOString(), ...row };
      cache.unshift(localRow);
      saveLS(cache);
      render();
      return localRow;
    }
  
    function notifyNewEvent(ev) {
      add({ type: 'info', title: '📅 New event: ' + (ev.title || 'Guild Event'), text: `${ev.date || ''} ${ev.time || ''} — ${ev.mode || 'Open'}`, icon: '📅' });
    }
    function notifyAnnouncement(a) {
      add({ type: 'info', title: '📢 ' + (a.title || 'Announcement'), text: (a.body || '').slice(0, 140), icon: '📢' });
    }
    function notifyMatchApproved(memberId, { mode, kills }) {
      add({ userId: memberId, type: 'success', title: '⚔️ Match approved', text: `Your ${mode || 'match'} (${kills || 0} kills) was approved.`, icon: '⚔️' });
    }
    function notifyMatchRejected(memberId, { mode }) {
      add({ userId: memberId, type: 'warning', title: 'Match submission rejected', text: `Your ${mode || 'match'} submission was not approved.`, icon: '⚠️' });
    }
    function notifyGloryAdded(memberId, amount, reason) {
      add({ userId: memberId, type: 'success', title: `🔥 +${Number(amount).toLocaleString()} Glory`, text: reason || 'Glory added to your account.', icon: '🔥' });
    }
  
    /* ===== Realtime Subscription ===== */
    function subscribeRealtime() {
      if (!window.supabaseClient || realtimeChannel) return;
      realtimeChannel = window.supabaseClient
        .channel('notifications-live')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, (payload) => {
          if (payload.eventType === 'INSERT' && payload.new) {
            const exists = cache.some(n => String(n.id) === String(payload.new.id));
            if (!exists) {
              cache.unshift(payload.new);
              saveLS(cache);
              render();
            }
          } else if (payload.eventType === 'UPDATE' && payload.new) {
            const idx = cache.findIndex(n => String(n.id) === String(payload.new.id));
            if (idx !== -1) { cache[idx] = payload.new; saveLS(cache); render(); }
          } else if (payload.eventType === 'DELETE' && payload.old) {
            cache = cache.filter(n => String(n.id) !== String(payload.old.id));
            saveLS(cache);
            render();
          }
        })
        .subscribe();
    }
  
    async function init() {
      mountBell();
      await fetchFromDB();
      render();
      subscribeRealtime();
    }
  
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  
    window.addEventListener('storage', (e) => {
      if (e.key === LS_KEY || e.key === 'divine_ego_session') fetchFromDB().then(render);
    });
  
    window.Notifications = {
      add, notifyNewEvent, notifyAnnouncement,
      notifyMatchApproved, notifyMatchRejected, notifyGloryAdded,
      refresh: async () => { await fetchFromDB(); render(); }
    };
  })();