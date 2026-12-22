/* =========================================================
   Divine Ego — Apply Page
   - Supabase connected + Duplicate Check
   - Live availability check (IGN / Email / UID)
   - Searchable Country dropdown
   - Rate limit (1 submission / 5 min per browser)
   - Copy App Number + Copy Status Link
   ========================================================= */
(function () {
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  const creatorCheck = document.getElementById('appCreator');
  const creatorLinkField = document.getElementById('creatorLinkField');
  creatorCheck?.addEventListener('change', () => {
    creatorLinkField.style.display = creatorCheck.checked ? '' : 'none';
  });

  const form = document.getElementById('applyForm');
  const msg = document.getElementById('applyMsg');
  const btn = document.getElementById('applyBtn');
  const RATE_KEY = 'divine_ego_last_apply_ts';
  const RATE_MS = 5 * 60 * 1000;

  /* =========================================================
     SEARCHABLE COUNTRY DROPDOWN
     ========================================================= */
  const COUNTRIES = [
    'Afghanistan','Albania','Algeria','Andorra','Angola','Antigua and Barbuda','Argentina','Armenia','Australia','Austria',
    'Azerbaijan','Bahamas','Bahrain','Bangladesh','Barbados','Belarus','Belgium','Belize','Benin','Bhutan',
    'Bolivia','Bosnia and Herzegovina','Botswana','Brazil','Brunei','Bulgaria','Burkina Faso','Burundi','Cambodia','Cameroon',
    'Canada','Cape Verde','Central African Republic','Chad','Chile','China','Colombia','Comoros','Congo','Costa Rica',
    'Croatia','Cuba','Cyprus','Czech Republic','Denmark','Djibouti','Dominica','Dominican Republic','East Timor','Ecuador',
    'Egypt','El Salvador','Equatorial Guinea','Eritrea','Estonia','Eswatini','Ethiopia','Fiji','Finland','France',
    'Gabon','Gambia','Georgia','Germany','Ghana','Greece','Grenada','Guatemala','Guinea','Guinea-Bissau',
    'Guyana','Haiti','Honduras','Hungary','Iceland','India','Indonesia','Iran','Iraq','Ireland',
    'Israel','Italy','Ivory Coast','Jamaica','Japan','Jordan','Kazakhstan','Kenya','Kiribati','Kosovo',
    'Kuwait','Kyrgyzstan','Laos','Latvia','Lebanon','Lesotho','Liberia','Libya','Liechtenstein','Lithuania',
    'Luxembourg','Madagascar','Malawi','Malaysia','Maldives','Mali','Malta','Marshall Islands','Mauritania','Mauritius',
    'Mexico','Micronesia','Moldova','Monaco','Mongolia','Montenegro','Morocco','Mozambique','Myanmar','Namibia',
    'Nauru','Nepal','Netherlands','New Zealand','Nicaragua','Niger','Nigeria','North Korea','North Macedonia','Norway',
    'Oman','Pakistan','Palau','Palestine','Panama','Papua New Guinea','Paraguay','Peru','Philippines','Poland',
    'Portugal','Qatar','Romania','Russia','Rwanda','Saint Kitts and Nevis','Saint Lucia','Saint Vincent and the Grenadines','Samoa','San Marino',
    'Sao Tome and Principe','Saudi Arabia','Senegal','Serbia','Seychelles','Sierra Leone','Singapore','Slovakia','Slovenia','Solomon Islands',
    'Somalia','South Africa','South Korea','South Sudan','Spain','Sri Lanka','Sudan','Suriname','Sweden','Switzerland',
    'Syria','Taiwan','Tajikistan','Tanzania','Thailand','Togo','Tonga','Trinidad and Tobago','Tunisia','Turkey',
    'Turkmenistan','Tuvalu','Uganda','Ukraine','United Arab Emirates','United Kingdom','United States','Uruguay','Uzbekistan','Vanuatu',
    'Vatican City','Venezuela','Vietnam','Yemen','Zambia','Zimbabwe','Other'
  ];

  const countrySearch = document.getElementById('appCountrySearch');
  const countryList = document.getElementById('appCountryList');
  const countryHidden = document.getElementById('appCountry');

  function renderCountryOptions(filter = '') {
    if (!countryList) return;
    const q = filter.trim().toLowerCase();
    const matches = COUNTRIES.filter(c => c.toLowerCase().includes(q));

    if (!matches.length) {
      countryList.innerHTML = `<div class="country-empty">No countries found</div>`;
      return;
    }

    countryList.innerHTML = matches.map(c => {
      const selected = countryHidden?.value === c;
      return `<div class="country-option ${selected ? 'selected' : ''}" data-country="${c}" role="option">${c}</div>`;
    }).join('');

    countryList.querySelectorAll('.country-option').forEach(opt => {
      opt.addEventListener('click', () => selectCountry(opt.dataset.country));
    });
  }

  function selectCountry(name) {
    if (!countrySearch || !countryHidden) return;
    countrySearch.value = name;
    countryHidden.value = name;
    countryList?.classList.remove('open');
    countrySearch.setAttribute('aria-expanded', 'false');
  }

  function openCountryList() {
    if (!countryList) return;
    countryList.classList.add('open');
    countrySearch?.setAttribute('aria-expanded', 'true');
  }
  function closeCountryList() {
    if (!countryList) return;
    countryList.classList.remove('open');
    countrySearch?.setAttribute('aria-expanded', 'false');
  }

  countrySearch?.addEventListener('focus', () => {
    renderCountryOptions(countrySearch.value === countryHidden.value ? '' : countrySearch.value);
    openCountryList();
  });

  countrySearch?.addEventListener('input', () => {
    countryHidden.value = '';
    renderCountryOptions(countrySearch.value);
    openCountryList();
  });

  countrySearch?.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeCountryList();
      countrySearch.blur();
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const first = countryList?.querySelector('.country-option');
      if (first) selectCountry(first.dataset.country);
    }
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.country-wrap')) closeCountryList();
  });

  renderCountryOptions('');

  /* =========================================================
     Helpers
     ========================================================= */
  function genAppNumber() {
    return 'DE-' + Date.now().toString(36).toUpperCase().slice(-6) + Math.floor(Math.random() * 90 + 10);
  }

  function setMsg(text, type = 'error') {
    if (!msg) return;
    msg.textContent = text || '';
    msg.className = 'apply-msg' + (text ? ' ' + (type === 'success' ? 'success-banner' : 'error-banner') : '');
  }

  function setBtnLoading(loading, label = 'Submit Application') {
    if (!btn) return;
    btn.disabled = loading;
    if (loading) btn.innerHTML = `<span class="btn-spinner"></span>${label}`;
    else btn.textContent = label;
  }

  function debounce(fn, wait = 450) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), wait);
    };
  }

  function setHint(elId, text, cls = '') {
    const el = document.getElementById(elId);
    if (!el) return;
    el.textContent = text || '';
    el.className = 'avail-hint' + (cls ? ' ' + cls : '');
  }

  /* =========================================================
     LIVE AVAILABILITY CHECK
     ========================================================= */
  async function checkAvailability(field) {
    if (!window.supabaseClient) return;
    const hintMap = { username: 'hintUsername', email: 'hintEmail', ff_uid: 'hintUid' };
    const hintId = hintMap[field];

    let value = '';
    if (field === 'username') value = document.getElementById('appUsername').value.trim();
    if (field === 'email') value = document.getElementById('appEmail').value.trim().toLowerCase();
    if (field === 'ff_uid') value = document.getElementById('appUid').value.trim();

    if (!value) { setHint(hintId, ''); return; }

    if (field === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setHint(hintId, 'Invalid email format.', 'bad');
      return;
    }
    if (field === 'ff_uid' && !/^\d+$/.test(value)) {
      setHint(hintId, 'UID must be numbers only.', 'bad');
      return;
    }

    setHint(hintId, 'Checking…', 'checking');

    try {
      const { data: apps, error } = await window.supabaseClient
        .from('applications')
        .select('id, ' + field)
        .ilike(field, value)
        .limit(1);
      if (error) throw error;

      if (apps && apps.length) {
        setHint(hintId, 'Already used in an application.', 'bad');
        return;
      }

      if (field !== 'ff_uid') {
        const { data: mems } = await window.supabaseClient
          .from('members')
          .select('id, ' + field)
          .ilike(field, value)
          .limit(1);
        if (mems && mems.length) {
          setHint(hintId, 'Already taken by a member.', 'bad');
          return;
        }
      }

      setHint(hintId, 'Available ✓', 'ok');
    } catch (e) {
      console.warn('Availability check failed:', e.message);
      setHint(hintId, '');
    }
  }

  const debouncedCheck = debounce(checkAvailability, 450);
  document.getElementById('appUsername')?.addEventListener('input', () => debouncedCheck('username'));
  document.getElementById('appEmail')?.addEventListener('input', () => debouncedCheck('email'));
  document.getElementById('appUid')?.addEventListener('input', (e) => {
    e.target.value = e.target.value.replace(/[^\d]/g, '');
    debouncedCheck('ff_uid');
  });

  /* =========================================================
     SUBMIT
     ========================================================= */
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    setMsg('');

    const username = document.getElementById('appUsername').value.trim();
    const email = document.getElementById('appEmail').value.trim().toLowerCase();
    const password = document.getElementById('appPassword').value;
    const ffUid = document.getElementById('appUid').value.trim();
    const discord = document.getElementById('appDiscord').value.trim();
    const favoriteMode = document.getElementById('appMode').value;
    const rank = document.getElementById('appRank').value;
    const country = document.getElementById('appCountry').value;
    const hours = document.getElementById('appHours').value.trim();
    const age = document.getElementById('appAge').value.trim();
    const isCreator = creatorCheck?.checked || false;
    const creatorLink = document.getElementById('appCreatorLink')?.value.trim() || '';
    const agree = document.getElementById('appAgree')?.checked || false;

    if (!username || !email || !password || !ffUid || !favoriteMode || !rank) {
      setMsg('IGN, Email, Password, FF UID, Main Mode, and Rank are required.', 'error');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setMsg('Please enter a valid email address.', 'error');
      return;
    }
    if (!/^\d+$/.test(ffUid)) {
      setMsg('FF UID must contain numbers only.', 'error');
      return;
    }
    if (password.length < 6) {
      setMsg('Password must be at least 6 characters.', 'error');
      return;
    }
    if (!agree) {
      setMsg('Please agree to the guild rules to continue.', 'error');
      return;
    }

    const lastTs = Number(localStorage.getItem(RATE_KEY) || 0);
    const waitLeft = RATE_MS - (Date.now() - lastTs);
    if (lastTs && waitLeft > 0) {
      const mins = Math.ceil(waitLeft / 60000);
      setMsg(`You already applied recently. Please wait ${mins} min before trying again.`, 'error');
      return;
    }

    setBtnLoading(true, 'Checking…');

    try {
      if (window.DB && window.supabaseClient) {
        const { data: dupApps, error: dupErr } = await window.supabaseClient
          .from('applications')
          .select('id, email, username, ff_uid')
          .or(`email.ilike.${email},username.ilike.${username},ff_uid.eq.${ffUid}`)
          .limit(1);
        if (dupErr) throw dupErr;

        if (dupApps && dupApps.length > 0) {
          const d = dupApps[0];
          if (d.email && d.email.toLowerCase() === email)
            throw new Error('This email has already been used to apply.');
          if (d.username && d.username.toLowerCase() === username.toLowerCase())
            throw new Error('This IGN / username has already been used to apply.');
          if (d.ff_uid && String(d.ff_uid) === ffUid)
            throw new Error('This FF UID has already been used to apply.');
        }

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

      setBtnLoading(true, 'Submitting…');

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
        country,
        hours,
        age,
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

      localStorage.setItem(RATE_KEY, String(Date.now()));

      form.classList.add('hidden');
      document.getElementById('applyResult').classList.remove('hidden');
      document.getElementById('appNumberBox').textContent = appNumber;

      const statusLink = location.origin + location.pathname.replace(/apply\.html.*$/, '') +
        'check-status.html?app=' + encodeURIComponent(appNumber);

      document.getElementById('copyAppNumBtn')?.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(appNumber); } catch {}
        document.getElementById('copyFeedback').textContent = 'Application number copied ✓';
      });
      document.getElementById('copyStatusLinkBtn')?.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(statusLink); } catch {}
        document.getElementById('copyFeedback').textContent = 'Status link copied ✓';
      });

    } catch (err) {
      console.error(err);
      setMsg(err.message || 'Could not submit application.', 'error');
      setBtnLoading(false, 'Submit Application');
    }
  });
})();