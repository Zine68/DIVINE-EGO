/* =========================================================
   Divine Ego — Social Share Helper
   ========================================================= */
window.Share = {
  async share(title, text, url) {
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return true;
      } catch { return false; }
    }
    const wa = `https://wa.me/?text=${encodeURIComponent(`${title}\n${text}\n${url}`)}`;
    const tw = `https://twitter.com/intent/tweet?text=${encodeURIComponent(`${title} — ${text}`)}&url=${encodeURIComponent(url)}`;
    const choice = prompt(`Share via:\n1 = WhatsApp\n2 = X / Twitter\n3 = Copy link\n\n${url}`, '1');
    if (choice === '1') window.open(wa, '_blank');
    else if (choice === '2') window.open(tw, '_blank');
    else if (choice === '3') {
      try { await navigator.clipboard.writeText(url); alert('Link copied!'); }
      catch { prompt('Copy link:', url); }
    }
    return true;
  },
  renderButtons({ title, text, url, className = 'share-row' }) {
    return `
      <div class="${className}" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
        <button type="button" class="share-btn" data-share-wa style="padding:7px 12px;border-radius:999px;background:rgba(37,211,102,.16);border:1px solid rgba(37,211,102,.35);color:#25d366;font-weight:700;font-size:.76rem;cursor:pointer;">WhatsApp</button>
        <button type="button" class="share-btn" data-share-x style="padding:7px 12px;border-radius:999px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.18);color:#fff;font-weight:700;font-size:.76rem;cursor:pointer;">X / Twitter</button>
        <button type="button" class="share-btn" data-share-copy style="padding:7px 12px;border-radius:999px;background:rgba(255,122,24,.16);border:1px solid rgba(255,122,24,.35);color:#ffb347;font-weight:700;font-size:.76rem;cursor:pointer;">Copy Link</button>
      </div>
    `;
  },
  bindButtons(rootEl, { title, text, url }) {
    if (!rootEl) return;
    rootEl.querySelectorAll('[data-share-wa]').forEach(btn =>
      btn.addEventListener('click', () => {
        window.open(`https://wa.me/?text=${encodeURIComponent(`${title}\n${text}\n${url}`)}`, '_blank');
      })
    );
    rootEl.querySelectorAll('[data-share-x]').forEach(btn =>
      btn.addEventListener('click', () => {
        window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(`${title} — ${text}`)}&url=${encodeURIComponent(url)}`, '_blank');
      })
    );
    rootEl.querySelectorAll('[data-share-copy]').forEach(btn =>
      btn.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(url); alert('Link copied!'); }
        catch { prompt('Copy link:', url); }
      })
    );
  }
};