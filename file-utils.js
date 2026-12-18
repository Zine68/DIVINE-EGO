/* =========================================================
   Divine Ego — File Utils
   ========================================================= */
   window.FileUtils = {
    async readAnyFile(file) {
      const name = (file.name || '').toLowerCase();
      const kind = name.endsWith('.csv') ? 'csv'
        : (name.endsWith('.xlsx') || name.endsWith('.xls')) ? 'excel'
        : file.type.startsWith('image/') ? 'image'
        : 'text';
  
      if (kind === 'image') {
        const previewUrl = URL.createObjectURL(file);
        return { kind, name: file.name, previewUrl, text: '' };
      }
      if (kind === 'csv' || kind === 'text' || kind === 'excel') {
        const text = await file.text();
        return { kind, name: file.name, previewUrl: null, text };
      }
      return { kind: 'unknown', name: file.name, previewUrl: null, text: '' };
    },
  
    validateFile(file, { maxMB = 10 } = {}) {
      if (!file) return 'No file selected.';
      if (file.size > maxMB * 1024 * 1024) return `File too large (max ${maxMB}MB).`;
      return null;
    }
  };