/* =========================================================
   Divine Ego — Database Helper (db.js)
   ========================================================= */

const SUPABASE_URL = 'https://ypgmhcmgagriwyzgdadr.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_iGYz93OdirtWubKCVTH12Q_xf4r_B6v';

window.supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const MEMBER_COLS = [
  'id','username','email','role','avatar','rank',
  'glory','weekly_glory','war_points','kills','wins','losses','mvps',
  'matches_count','favorite_mode','bio','auth_user_id',
  'profile_link','link_1','link_2','link_3','achievements',
  'last_seen'
];
const ADMIN_COLS = ['id','username','email','role','auth_user_id','password_hash','created_at'];

function pickCols(obj, keys) {
  const out = {};
  keys.forEach(k => { if (obj[k] !== undefined) out[k] = obj[k]; });
  return out;
}

const DB = {
  _ls(key, fallback = []) {
    try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; }
    catch { return fallback; }
  },
  _saveLS(key, data) {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch (e) {
      if (e.name === 'QuotaExceededError') {
        console.warn(`localStorage quota exceeded for ${key}, clearing old data`);
        localStorage.removeItem(key);
        try { localStorage.setItem(key, JSON.stringify(data)); } catch {}
      }
    }
  },

  async signUp(email, password) {
    const { data, error } = await window.supabaseClient.auth.signUp({ email, password });
    if (error) throw error; return data;
  },
  async signIn(email, password) {
    const { data, error } = await window.supabaseClient.auth.signInWithPassword({ email, password });
    if (error) throw error; return data;
  },
  async signOut() {
    await window.supabaseClient.auth.signOut();
    localStorage.removeItem('divine_ego_session');
  },
  async getCurrentUser() {
    const { data } = await window.supabaseClient.auth.getUser();
    return data?.user || null;
  },

  async createMemberAccount({ email, password, username, role = 'member', rank = 'Bronze', favorite_mode = '', bio = '' }) {
    const { data: { session } } = await window.supabaseClient.auth.getSession();
    const res = await fetch(`${SUPABASE_URL}/functions/v1/approve-application`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session?.access_token || SUPABASE_ANON_KEY}`,
        'apikey': SUPABASE_ANON_KEY,
      },
      body: JSON.stringify({ email, password, username, rank, favorite_mode, bio }),
    });
    const result = await res.json();
    if (!res.ok || result.error) throw new Error(result.error || 'Approve failed');
    return result.member;
  },

  /* NEW: creates a Supabase Auth user + admins row via the edge function */
  async createAdminAccount({ email, password, username }) {
    const { data: { session } } = await window.supabaseClient.auth.getSession();
    const res = await fetch(`${SUPABASE_URL}/functions/v1/approve-application`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session?.access_token || SUPABASE_ANON_KEY}`,
        'apikey': SUPABASE_ANON_KEY,
      },
      body: JSON.stringify({ email, password, username, make_admin: true }),
    });
    const result = await res.json();
    if (!res.ok || result.error) throw new Error(result.error || 'Create admin failed');
    return result.admin;
  },

  async _get(table, lsKey) {
    try {
      const { data, error } = await window.supabaseClient.from(table).select('*');
      if (error) throw error;
      if (Array.isArray(data)) return data;
    } catch (e) { console.warn(`DB ${table} fallback:`, e.message); }
    return this._ls(lsKey, []);
  },
  async _save(table, lsKey, row, matchField = 'id', allowedCols = null) {
    const clean = allowedCols ? pickCols(row, allowedCols) : row;
    const list = this._ls(lsKey, []);
    const idx = list.findIndex(x => String(x[matchField]) === String(clean[matchField]));
    if (idx !== -1) list[idx] = { ...list[idx], ...clean };
    else list.push(clean);
    this._saveLS(lsKey, list);
    try {
      const { data, error } = await window.supabaseClient
        .from(table).upsert(clean, { onConflict: matchField }).select().single();
      if (error) throw error;
      return data;
    } catch (e) {
      console.warn(`DB save ${table}:`, e.message);
      return clean;
    }
  },
  async _delete(table, lsKey, id) {
    const list = this._ls(lsKey, []).filter(x => String(x.id) !== String(id));
    this._saveLS(lsKey, list);
    try {
      if (window.supabaseClient && id) {
        const { error } = await window.supabaseClient.from(table).delete().eq('id', id);
        if (error) throw error;
      }
    } catch (e) { console.warn(`DB delete ${table}:`, e.message); }
  },

  getMembers()  { return this._get('members', 'divine_ego_members'); },
  saveMember(m) { return this._save('members', 'divine_ego_members', m, 'id', MEMBER_COLS); },
  deleteMember(id) { return this._delete('members', 'divine_ego_members', id); },

  getAdmins() { return this._get('admins', 'divine_ego_admins'); },
  saveAdmin(a) { return this._save('admins', 'divine_ego_admins', a, 'id', ADMIN_COLS); },
  deleteAdmin(id) { return this._delete('admins', 'divine_ego_admins', id); },

  getApplications() { return this._get('applications', 'divine_ego_applications'); },
  saveApplication(a) { return this._save('applications', 'divine_ego_applications', a, 'id'); },

  getEvents() { return this._get('events', 'divine_ego_events'); },
  saveEvent(ev) { return this._save('events', 'divine_ego_events', ev, 'id'); },
  deleteEvent(id) { return this._delete('events', 'divine_ego_events', id); },

  getAnnouncements() { return this._get('announcements', 'divine_ego_announcements'); },
  saveAnnouncement(a) { return this._save('announcements', 'divine_ego_announcements', a, 'id'); },
  deleteAnnouncement(id) { return this._delete('announcements', 'divine_ego_announcements', id); },

  getMatchSubmissions() { return this._get('match_submissions', 'divine_ego_match_submissions'); },
  saveMatchSubmission(s) { return this._save('match_submissions', 'divine_ego_match_submissions', s, 'id'); },

  getTournaments() { return this._get('tournaments', 'divine_ego_tournaments'); },
  saveTournament(t) { return this._save('tournaments', 'divine_ego_tournaments', t, 'id'); },
  deleteTournament(id) { return this._delete('tournaments', 'divine_ego_tournaments', id); },

  getSeasons() { return this._get('seasons', 'divine_ego_seasons'); },
  saveSeason(s) { return this._save('seasons', 'divine_ego_seasons', s, 'id'); },
  deleteSeason(id) { return this._delete('seasons', 'divine_ego_seasons', id); },

  getSeasonArchive() { return this._get('season_archive', 'divine_ego_season_archive'); },
  saveSeasonArchive(a) { return this._save('season_archive', 'divine_ego_season_archive', a, 'id'); },
  deleteSeasonArchive(id) { return this._delete('season_archive', 'divine_ego_season_archive', id); },

  getWars() { return this._get('wars', 'divine_ego_wars'); },
  saveWar(w) { return this._save('wars', 'divine_ego_wars', w, 'id'); },
  deleteWar(id) { return this._delete('wars', 'divine_ego_wars', id); },

  getChallenges() { return this._get('challenges', 'divine_ego_challenges'); },
  saveChallenge(c) { return this._save('challenges', 'divine_ego_challenges', c, 'id'); },
  deleteChallenge(id) { return this._delete('challenges', 'divine_ego_challenges', id); },

  getChallengeRequests() { return this._get('challenge_requests', 'divine_ego_challenge_requests'); },
  saveChallengeRequest(r) { return this._save('challenge_requests', 'divine_ego_challenge_requests', r, 'id'); },
  deleteChallengeRequest(id) { return this._delete('challenge_requests', 'divine_ego_challenge_requests', id); },

  getNotifications() { return this._get('notifications', 'divine_ego_notifications'); },
  saveNotification(n) { return this._save('notifications', 'divine_ego_notifications', n, 'id'); },
  deleteNotification(id) { return this._delete('notifications', 'divine_ego_notifications', id); },

  getGloryLog() { return this._get('glory_log', 'divine_ego_glory_log'); },
  addGloryLog(entry) { return this._save('glory_log', 'divine_ego_glory_log', entry, 'id'); },

  getAuditLog() { return this._get('audit_log', 'divine_ego_lb_audit_log'); },
  addAuditLog(entry) { return this._save('audit_log', 'divine_ego_lb_audit_log', entry, 'id'); }
};

window.SocialLinks = {
  normalize(url) {
    const u = String(url || '').trim();
    if (!u) return '';
    if (/^https?:\/\//i.test(u)) return u;
    return 'https://' + u;
  },
  getList(member) {
    if (!member) return [];
    const raw = [member.link_1, member.link_2, member.link_3, member.profile_link];
    const seen = new Set();
    const out = [];
    for (const item of raw) {
      const url = this.normalize(item);
      if (url && !seen.has(url.toLowerCase())) {
        seen.add(url.toLowerCase());
        out.push({ url, platform: this.detectPlatform(url) });
      }
      if (out.length >= 3) break;
    }
    return out;
  },
  detectPlatform(url) {
    const u = String(url || '').toLowerCase();
    if (u.includes('youtube.com') || u.includes('youtu.be')) return 'youtube';
    if (u.includes('tiktok.com')) return 'tiktok';
    if (u.includes('facebook.com') || u.includes('fb.com') || u.includes('fb.me')) return 'facebook';
    if (u.includes('whatsapp.com') || u.includes('wa.me')) return 'whatsapp';
    if (u.includes('instagram.com')) return 'instagram';
    if (u.includes('discord.gg') || u.includes('discord.com')) return 'discord';
    if (u.includes('twitter.com') || u.includes('x.com')) return 'twitter';
    if (u.includes('twitch.tv')) return 'twitch';
    return 'other';
  },
  brandColor(platform) {
    switch (platform) {
      case 'youtube': return '#ff0000';
      case 'tiktok': return '#25f4ee';
      case 'facebook': return '#1877f2';
      case 'whatsapp': return '#25d366';
      case 'instagram': return '#e1306c';
      case 'discord': return '#5865f2';
      case 'twitter': return '#ffffff';
      case 'twitch': return '#9146ff';
      default: return '#ff9a3c';
    }
  },
  iconHtml(platform, size = 16) {
    const s = `width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor"`;
    switch (platform) {
      case 'youtube':
        return `<svg ${s}><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31.5 31.5 0 0 0 0 12a31.5 31.5 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31.5 31.5 0 0 0 24 12a31.5 31.5 0 0 0-.5-5.8ZM9.6 15.6V8.4L15.8 12l-6.2 3.6Z"/></svg>`;
      case 'tiktok':
        return `<svg ${s}><path d="M19.6 7.1a5.1 5.1 0 0 1-3.8-3.8h-3v13.2a2.5 2.5 0 1 1-2.5-2.5c.3 0 .7 0 1 .1V10.9a5.7 5.7 0 0 0-.9-.1 5.7 5.7 0 1 0 5.7 5.7V9.2a8.2 8.2 0 0 0 4.5 1.4V7.5c-.3 0-.7-.1-1-.4Z"/></svg>`;
      case 'facebook':
        return `<svg ${s}><path d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.6 4.5-4.6 1.3 0 2.6.2 2.6.2v2.9h-1.5c-1.5 0-1.9.9-1.9 1.8V12h3.3l-.5 3.5h-2.8v8.4A12 12 0 0 0 24 12Z"/></svg>`;
      case 'whatsapp':
        return `<svg ${s}><path d="M17.5 14.4c-.3-.2-1.8-.9-2.1-1-.3-.1-.5-.2-.7.2-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.2-1.3-.5-2.5-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6.1-.1.3-.3.4-.5.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5 0-.1-.7-1.7-1-2.3-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1.1 1-1.1 2.5s1.1 2.9 1.2 3.1c.2.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.3.2 1.8.1.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.4ZM12 2a10 10 0 0 0-8.6 15L2 22l5.2-1.4A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3.1.8.8-3-.2-.3a8.2 8.2 0 1 1 7.1 4.1Z"/></svg>`;
      case 'instagram':
        return `<svg ${s}><path d="M12 2.2c3.2 0 3.6 0 4.8.1 1.2.1 1.8.3 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1 .4 2.2.1 1.2.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 1.2-.3 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1 .4-2.2.4-1.2.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-1.2-.1-1.8-.3-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.4-1-.4-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.8c.1-1.2.3-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1-.4 2.2-.4C8.4 2.2 8.8 2.2 12 2.2Zm0 3.2a6.6 6.6 0 1 0 0 13.2 6.6 6.6 0 0 0 0-13.2Zm0 10.9a4.3 4.3 0 1 1 0-8.6 4.3 4.3 0 0 1 0 8.6Zm6.8-11.2a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z"/></svg>`;
      case 'discord':
        return `<svg ${s}><path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.2a18.3 18.3 0 0 0-5.6 0L8.6 3a19.8 19.8 0 0 0-4.9 1.4C.6 9.1-.3 13.7.1 18.2a20 20 0 0 0 6 3l1.2-2a13 13 0 0 1-2-1l.5-.4a14.3 14.3 0 0 0 12.4 0l.5.4a13 13 0 0 1-2 1l1.2 2a20 20 0 0 0 6-3c.5-5.2-.8-9.8-3.6-13.8ZM8.2 15.4c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm7.6 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z"/></svg>`;
      case 'twitter':
        return `<svg ${s}><path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-6.4L6.4 22H3.3l7.3-8.3L.8 2h6.4l4.4 5.8L18.9 2Zm-1.1 18h1.7L6.3 3.8H4.5L17.8 20Z"/></svg>`;
      case 'twitch':
        return `<svg ${s}><path d="M4.3 2 2 5.8v13.6h4.7V22h2.9l2.6-2.6h3.9L22 13.6V2H4.3Zm15.8 10.8-2.9 2.9h-4.6l-2.3 2.3v-2.3H6.7V3.9h13.4v8.9ZM15.1 7v4.6h-1.9V7h1.9Zm-4.9 0v4.6H8.3V7h1.9Z"/></svg>`;
      default:
        return `<svg ${s} fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.5 1.5"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.5-1.5"/></svg>`;
    }
  },
  renderIcons(member, opts = {}) {
    const links = this.getList(member);
    if (!links.length) return '';
    const size = opts.size || 15;
    return `<div class="social-icons" style="display:inline-flex;gap:7px;align-items:center;flex-wrap:wrap;">
      ${links.map(l => {
        const color = this.brandColor(l.platform);
        const label = l.platform === 'other' ? 'Link' : l.platform.charAt(0).toUpperCase() + l.platform.slice(1);
        return `<a href="${l.url}" target="_blank" rel="noopener noreferrer" title="${label}" aria-label="${label}"
          class="social-icon-btn social-${l.platform}"
          onclick="event.stopPropagation()"
          style="display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:50%;background:rgba(255,255,255,.08);color:${color};text-decoration:none;transition:transform .15s,background .15s;">
          ${this.iconHtml(l.platform, size)}
        </a>`;
      }).join('')}
    </div>`;
  }
};

window.Achievements = {
  getCatalog() {
    return [
      { id: 'first_blood', name: 'First Blood', icon: '🩸', req: '1+ Kill', stat: 'kills', target: 1 },
      { id: 'killer', name: 'Killer', icon: '💀', req: '100+ Kills', stat: 'kills', target: 100 },
      { id: 'victor', name: 'Victor', icon: '⚔️', req: '10+ Wins', stat: 'wins', target: 10 },
      { id: 'mvp_star', name: 'MVP Star', icon: '🏅', req: '5+ MVPs', stat: 'mvps', target: 5 },
      { id: 'glory_hunter', name: 'Glory Hunter', icon: '🏆', req: '1,000+ Glory', stat: 'glory', target: 1000 },
      { id: 'war_hero', name: 'War Hero', icon: '🔥', req: '500+ War Pts', stat: 'war_points', target: 500 },
      { id: 'sniper', name: 'Sniper', icon: '🎯', req: '50%+ Win Rate (5+ games)', stat: 'winrate', target: 50 },
      { id: 'legend', name: 'Legend', icon: '👑', req: '10,000+ Glory', stat: 'glory', target: 10000 }
    ];
  },
  evaluate(member) {
    const catalog = this.getCatalog();
    const n = v => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
    const totalGames = n(member?.wins) + n(member?.losses);
    const winRate = totalGames > 0 ? (n(member?.wins) / totalGames) * 100 : 0;

    const manual = Array.isArray(member?.achievements)
      ? member.achievements
      : (typeof member?.achievements === 'string' && member.achievements
          ? member.achievements.split(',').map(x => x.trim()).filter(Boolean)
          : []);

    return catalog.map(a => {
      let unlocked = a.stat === 'winrate'
        ? (winRate >= a.target && totalGames >= 5)
        : n(member?.[a.stat]) >= a.target;
      if (manual.includes(a.id)) unlocked = true;
      return { ...a, unlocked };
    });
  }
};

window.Presence = {
  touchLastSeen() {
    try {
      const session = JSON.parse(localStorage.getItem('divine_ego_session') || 'null');
      if (!session || !session.id || !window.DB) return;
      const now = new Date().toISOString();
      DB.saveMember({ id: session.id, last_seen: now }).catch(() => {});
    } catch {}
  },
  isOnline(member) {
    if (!member?.last_seen) return false;
    const diff = Date.now() - new Date(member.last_seen).getTime();
    return diff < 5 * 60 * 1000;
  },
  lastSeenText(member) {
    if (!member?.last_seen) return 'Offline';
    const diff = Date.now() - new Date(member.last_seen).getTime();
    if (diff < 5 * 60 * 1000) return 'Online';
    if (diff < 60 * 60 * 1000) return `Last seen ${Math.round(diff / 60000)}m ago`;
    if (diff < 24 * 60 * 60 * 1000) return `Last seen ${Math.round(diff / 3600000)}h ago`;
    return `Last seen ${Math.round(diff / 86400000)}d ago`;
  },
  dotHtml(member) {
    const online = this.isOnline(member);
    return `<span title="${this.lastSeenText(member)}" style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${online ? '#2ecc71' : '#555'};box-shadow:${online ? '0 0 8px #2ecc71' : 'none'};margin-right:5px;vertical-align:middle;"></span>`;
  }
};

window.MatchForm = {
  getRecentForm(memberId, submissions, limit = 5) {
    const id = String(memberId);
    const list = (submissions || []).filter(s =>
      (s.status || '').toLowerCase() === 'approved' &&
      (String(s.member_id || s.memberId) === id || String(s.opponent_id || s.opponentId) === id)
    ).sort((a, b) => new Date(b.created_at || b.createdAt) - new Date(a.created_at || a.createdAt)).slice(0, limit);

    return list.map(s => {
      const isMe = String(s.member_id || s.memberId) === id;
      const win = isMe ? (s.result || '').toLowerCase() === 'win' : (s.result || '').toLowerCase() === 'loss';
      return win ? 'W' : 'L';
    });
  },
  getStreak(memberId, submissions) {
    const form = this.getRecentForm(memberId, submissions, 10);
    if (!form.length) return { count: 0, type: '' };
    const first = form[0];
    let count = 0;
    for (const f of form) {
      if (f === first) count++;
      else break;
    }
    return { count, type: first === 'W' ? 'win' : 'loss' };
  },
  renderBadge(memberId, submissions) {
    const streak = this.getStreak(memberId, submissions);
    const form = this.getRecentForm(memberId, submissions, 5);
    const formHtml = form.map(f => `<span style="display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:4px;font-size:.62rem;font-weight:800;background:${f === 'W' ? 'rgba(46,204,113,.2)' : 'rgba(231,76,60,.2)'};color:${f === 'W' ? '#2ecc71' : '#e74c3c'};">${f}</span>`).join('');
    const streakHtml = streak.count >= 2
      ? `<span style="font-size:.72rem;font-weight:800;color:${streak.type === 'win' ? '#2ecc71' : '#e74c3c'};">${streak.type === 'win' ? '🔥' : '❄️'} ${streak.count}${streak.type === 'win' ? 'W' : 'L'} Streak</span>`
      : '';
    if (!form.length && !streakHtml) return '';
    return `<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:6px;">${streakHtml}${formHtml ? `<span style="display:inline-flex;gap:3px;">${formHtml}</span>` : ''}</div>`;
  }
};

window.DB = DB;