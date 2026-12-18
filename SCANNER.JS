/* =========================================================
   Divine Ego — Scanner (Tesseract OCR + CSV fallback)
   - scan(fileData)              → used by Admin Bulk Upload (CSV/Excel/Image)
   - extractText(fileOrDataUrl)  → used by Profile Match Submission
   ========================================================= */
   (function () {
    const TESS_CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
    let tessLoaded = false;
  
    function loadTesseract() {
      return new Promise((resolve, reject) => {
        if (tessLoaded && window.Tesseract) return resolve(window.Tesseract);
        if (window.Tesseract) { tessLoaded = true; return resolve(window.Tesseract); }
  
        const s = document.createElement('script');
        s.src = TESS_CDN;
        s.async = true;
        s.onload = () => { tessLoaded = true; resolve(window.Tesseract); };
        s.onerror = () => reject(new Error('Could not load OCR engine'));
        document.head.appendChild(s);
      });
    }
  
    async function ocrImage(imageLike, onStatus) {
      const Tesseract = await loadTesseract();
      if (onStatus) onStatus('Loading OCR engine…');
  
      const result = await Tesseract.recognize(imageLike, 'eng', {
        logger: (m) => {
          if (!onStatus || !m) return;
          if (m.status === 'recognizing text') {
            onStatus(`Reading screenshot… ${Math.round((m.progress || 0) * 100)}%`);
          } else if (m.status) {
            onStatus(m.status);
          }
        }
      });
  
      const text = (result?.data?.text || '').trim();
      return text;
    }
  
    /* ===== CSV / Text row parser (Admin bulk upload) ===== */
    function parseTextRows(text) {
      const lines = String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      const out = [];
      for (const line of lines) {
        const parts = line.split(/[,\t;|]/).map(p => p.trim());
        if (parts.length >= 2 && !/player|ign|glory|points/i.test(parts[0])) {
          const name = parts[0];
          const val = Number(String(parts[1]).replace(/[^\d.]/g, '')) || 0;
          if (name && val) out.push({ name, glory: val });
        }
      }
      return out;
    }
  
    /* ===== Main scanner for Admin bulk upload ===== */
    async function scan(fileData, { onStatus } = {}) {
      const kind = fileData?.kind || 'text';
  
      if (kind === 'image' || (fileData?.previewUrl && /^data:image|^blob:/.test(fileData.previewUrl))) {
        if (onStatus) onStatus('Running OCR on image…');
        const text = await ocrImage(fileData.previewUrl, onStatus);
        const rows = [];
        // Try to find "Name number" pairs line-by-line from OCR text
        const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        for (const line of lines) {
          const m = line.match(/^(.{2,40}?)\s+([\d,\.]+)\s*$/);
          if (m) {
            const name = m[1].trim();
            const val = Number(m[2].replace(/[^\d.]/g, '')) || 0;
            if (name && val) rows.push({ name, glory: val });
          }
        }
        if (onStatus) onStatus(`OCR found ${rows.length} rows`);
        return { engine: 'tesseract', rows, text };
      }
  
      // CSV / text / excel fallback
      if (onStatus) onStatus('Reading CSV/text rows…');
      const text = fileData?.text || '';
      const rows = parseTextRows(text);
      if (onStatus) onStatus(`Found ${rows.length} rows`);
      return { engine: 'csv', rows, text };
    }
  
    /* ===== extractText for Profile match submission ===== */
    async function extractText(fileOrDataUrl) {
      if (!fileOrDataUrl) return '';
  
      // Accept File / Blob
      if (typeof File !== 'undefined' && fileOrDataUrl instanceof File) {
        const isImage = (fileOrDataUrl.type || '').startsWith('image/');
        if (isImage) {
          const dataUrl = await new Promise((resolve, reject) => {
            const r = new FileReader();
            r.onload = () => resolve(r.result);
            r.onerror = () => reject(new Error('File read error'));
            r.readAsDataURL(fileOrDataUrl);
          });
          return await ocrImage(dataUrl);
        }
        return await fileOrDataUrl.text();
      }
  
      // Accept data URL / blob URL image string
      if (typeof fileOrDataUrl === 'string') {
        if (/^data:image|^blob:/.test(fileOrDataUrl)) {
          return await ocrImage(fileOrDataUrl);
        }
        return fileOrDataUrl; // plain text
      }
  
      return '';
    }
  
    window.Scanner = { scan, extractText, ocrImage };
  })();