
/* =========================================================
   Divine Ego — Database Helper (db.js)
   - Supabase Auth (real email + password)
   - CRUD helpers for all tables+ Challenge Requests
   ========================================================= */

   

   
 

/* =========================================================
   Divine Ego — Database Helper (db.js)
   ========================================================= */

   const SUPABASE_URL = 'https://ypgmhcmgagriwyzgdadr.supabase.co';
   const SUPABASE_ANON_KEY = 'sb_publishable_iGYz93OdirtWubKCVTH12Q_xf4r_B6v';
   
   window.supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
   
   const MEMBER_COLS = [
     'id','username','email','role','avatar','rank',
     'glory','war_points','kills','wins','losses','mvps',
     'matches_count','favorite_mode','bio','auth_user_id'
   ];
   const ADMIN_COLS = ['id','username','email','role','auth_user_id'];
   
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
     _saveLS(key, data) { localStorage.setItem(key, JSON.stringify(data)); },
   
     /* AUTH */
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
       const { data: authData, error: authErr } = await window.supabaseClient.auth.signUp({ email, password });
       if (authErr) throw authErr;
       const authUser = authData?.user;
       if (!authUser) throw new Error('Auth user not created');
       const row = {
         username, email, role, rank,
         glory: 0, war_points: 0, kills: 0, wins: 0, losses: 0, mvps: 0, matches_count: 0,
         favorite_mode, bio, auth_user_id: authUser.id
       };
       const { data: member, error: memErr } = await window.supabaseClient
         .from('members').insert(row).select().single();
       if (memErr) throw memErr;
       return member;
     },
   
     /* GENERIC */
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
   
     /* TABLES */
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
   
   window.DB = DB;