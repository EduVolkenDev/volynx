/* VOLYNX Lab — Converter app.js */

const FREE_LIMIT = 5;
const STORAGE_KEY = "volynx_converter_usage";
const MAX_CONVERTER_PIXELS = 50_000_000;
const MAX_CONVERTER_BYTES = 80 * 1024 * 1024;

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function getLocalUsage() {
  const raw = localStorage.getItem(STORAGE_KEY);
  const today = todayKey();
  if (!raw) { const data = { date: today, used: 0 }; localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); return data; }
  try {
    const data = JSON.parse(raw);
    if (data.date !== today) { const reset = { date: today, used: 0 }; localStorage.setItem(STORAGE_KEY, JSON.stringify(reset)); return reset; }
    return data;
  } catch { const reset = { date: today, used: 0 }; localStorage.setItem(STORAGE_KEY, JSON.stringify(reset)); return reset; }
}

function incrementLocalUsage(n) {
  const data = getLocalUsage();
  data.used += n;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

async function getConfig() {
  try { return await fetch('/config.json', { cache: 'no-store' }).then(r => r.json()); }
  catch { return {}; }
}

async function checkPermission(toolName, count) {
  const cfg = await getConfig();
  const apiBase = (cfg.functionsUrl || cfg.apiBaseUrl || '').replace(/\/$/, '');
  const token = localStorage.getItem('volynx_access_token') || '';

  // Anonymous Converter is local/free. Do not hit the remote permission API
  // without a token because production correctly answers 401 and that noise
  // can be mistaken for a broken gated flow.
  if (apiBase && token) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 3500);
      const res = await fetch(`${apiBase}/check-permission`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ tool: toolName }),
        signal: ctrl.signal,
      });
      clearTimeout(t);
      if (res.ok) {
        const perm = await res.json();
        if (!perm.useLocalStorage) {
          return { allowed: perm.remaining === -1 || perm.remaining >= count, plan: perm.plan, remaining: perm.remaining, limit: perm.limit, source: 'server' };
        }
        return { allowed: false, plan: 'unknown', remaining: 0, limit: 0, source: 'error', error: 'permission_unavailable' };
      }
    } catch (_) {
      return { allowed: false, plan: 'unknown', remaining: 0, limit: 0, source: 'error', error: 'permission_unavailable' };
    }
  }

  if (token) return { allowed: false, plan: 'unknown', remaining: 0, limit: 0, source: 'error', error: 'permission_unavailable' };

  // Fallback: localStorage
  const usage = getLocalUsage();
  const remaining = Math.max(0, FREE_LIMIT - usage.used);
  return { allowed: remaining >= count, plan: 'free', remaining, limit: FREE_LIMIT, source: 'local' };
}

async function logUsage(toolName, amount) {
  const cfg = await getConfig();
  const apiBase = (cfg.functionsUrl || cfg.apiBaseUrl || '').replace(/\/$/, '');
  const token = localStorage.getItem('volynx_access_token') || '';

  if (apiBase && token) {
    try {
      fetch(`${apiBase}/log-usage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ tool: toolName, amount }),
      }).catch(() => {});
    } catch (_) {}
  }

  // Always also track locally
  incrementLocalUsage(amount);

  // Notify usage counter component
  window.dispatchEvent(new Event('vx:usage-updated'));
}

function isHeic(file) {
  if (file.type === 'image/heic' || file.type === 'image/heif') return true;
  const ext = file.name.split('.').pop().toLowerCase();
  return ext === 'heic' || ext === 'heif';
}

function labNotify(title, message, tone = 'warn') {
  if (window.VxLab?.notify) {
    VxLab.notify({
      tool: 'converter',
      event: tone === 'error' ? 'error_notice' : 'notice',
      tone,
      icon: tone === 'error' ? '!' : 'i',
      title,
      message,
    });
  } else {
    alert(message || title);
  }
}

const fileInput  = document.getElementById('file');
const dropZone   = document.getElementById('drop');
const formatSel  = document.getElementById('format');
const qualityIn  = document.getElementById('quality');
const qualityVal = document.getElementById('qualityVal');
const maxwSel    = document.getElementById('maxw');
const convertBtn = document.getElementById('convert');
const zipBtn     = document.getElementById('zip');
const clearBtn   = document.getElementById('clear');
const list       = document.getElementById('list');
const stats      = document.getElementById('stats');

let files = [];
let converted = [];
let converting = false;
const resultUrls = new Set();
function releaseResultUrls() { for (const url of resultUrls) URL.revokeObjectURL(url); resultUrls.clear(); }

/* ===== Quality label ===== */
qualityIn.addEventListener('input', () => {
  qualityVal.textContent = qualityIn.value;
});

/* ===== Drop zone ===== */
dropZone.addEventListener('click', (e) => {
  if (e.target !== fileInput) fileInput.click();
});

dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('drag');
});

dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag'));

dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('drag');
  addFiles(Array.from(e.dataTransfer.files).filter(f =>
    f.type.startsWith('image/') || isHeic(f)
  ));
});

fileInput.addEventListener('change', () => {
  addFiles(Array.from(fileInput.files));
  fileInput.value = '';
});

function addFiles(incoming) {
  if (converting) return;
  incoming.forEach(f => {
    if (!files.find(x => x.name === f.name && x.size === f.size)) files.push(f);
  });
  if (incoming.length && window.VxLab) {
    VxLab.recordEvent('converter', 'upload', `${incoming.length} file(s) selected`);
  }
  renderList();
}

/* ===== Render file list ===== */
function renderList() {
  releaseResultUrls();
  list.innerHTML = '';
  converted = [];
  zipBtn.disabled = true;

  files.forEach((f, i) => {
    const li = document.createElement('li');
    li.className = 'item';
    li.dataset.index = i;
    li.innerHTML = `
      <span class="item__name"></span>
      <div class="item__actions">
        <span class="item__meta">${formatSize(f.size)}</span>
        <span class="item__status" id="status-${i}">—</span>
        <button class="item__remove" aria-label="Remover">✕</button>
      </div>
    `;
    li.querySelector('.item__name').textContent = f.name;
    li.querySelector('.item__remove').addEventListener('click', () => {
      if (converting) return;
      files.splice(i, 1);
      renderList();
    });
    list.appendChild(li);
  });

  updateStats();
}

list.addEventListener('click', (event) => {
  const downloadLink = event.target.closest('a[download]');
  if (!downloadLink || !window.VxLab) return;
  VxLab.recordEvent('converter', 'download', downloadLink.getAttribute('download') || 'Converted file downloaded');
  window.setTimeout(() => {
    VxLab.notifySuccess?.({ kind: 'download', tool: 'converter', event: 'converted_file_download_success' });
  }, 0);
});

function formatSize(bytes) {
  if (window.VxFileMetrics) return window.VxFileMetrics.formatBytes(bytes);
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1048576).toFixed(2) + ' MB';
}

function updateStats() {
  stats.textContent = files.length ? `${files.length} file(s)` : '';
}

function applyConverterPreset(values = {}) {
  if (values.format && Array.from(formatSel.options).some(option => option.value === values.format)) {
    formatSel.value = values.format;
  }
  if (values.quality) {
    qualityIn.value = String(values.quality);
    qualityVal.textContent = qualityIn.value;
  }
  if (values.maxWidth) {
    const maxWidth = values.maxWidth === 'original' ? '0' : String(values.maxWidth);
    if (Array.from(maxwSel.options).some(option => option.value === maxWidth)) {
      maxwSel.value = maxWidth;
    }
  }
  formatSel.dispatchEvent(new Event('change', { bubbles: true }));
  qualityIn.dispatchEvent(new Event('input', { bubbles: true }));
  maxwSel.dispatchEvent(new Event('change', { bubbles: true }));
}

if (window.VxLab?.renderToolPresets) {
  VxLab.renderToolPresets('converter', {
    anchor: '.controls',
    apply: applyConverterPreset,
    emptyText: 'Convert an image once and your format recipe appears here.',
  });
}
window.VxLab?.restorePresetFromUrl?.('converter', applyConverterPreset, {
  onSuccess: () => { stats.textContent = 'Saved Converter recipe restored.'; },
  onMissing: () => { stats.textContent = 'Saved Converter recipe was not found in this browser.'; },
});

/* ===== Convert ===== */
convertBtn.addEventListener('click', async () => {
  if (converting || !files.length) return;
  converting = true;
  convertBtn.disabled = true;
  zipBtn.disabled = true;
  releaseResultUrls();
  converted = [];
  try {

  // Check permission with file count
  const perm = await checkPermission('converter', files.length);
  if (!perm.allowed) {
    window.dispatchEvent(new Event('vx:usage-updated'));

    if (perm.error === 'permission_unavailable') {
      labNotify('Permission check unavailable', 'We could not verify your plan. Nothing was converted; please try again in a moment.', 'error');
      convertBtn.disabled = false;
      return;
    }

    if (window.VxLab?.shouldSendToLogin(perm)) {
      VxLab.confirmLogin(
        VxLab.currentReturnPath(),
        'Sign in to continue converting. You will return to Converter with this tool ready.'
      );
      convertBtn.disabled = false;
      return;
    }

    // Offer token bypass if VxTokens is available
    if (window.VxTokens) {
      const tokenResult = await VxTokens.spend('converter', 'medium', {
        description: `Convert ${files.length} files (limit exceeded)`
      });
      if (tokenResult.ok) {
        // Tokens spent successfully — proceed with conversion
      } else {
        convertBtn.disabled = false;
        return;
      }
    } else {
      if (window.VxLab?.shouldSendToLogin(perm)) {
        VxLab.confirmLogin(
          VxLab.currentReturnPath(),
          'Sign in to continue converting. You will return to Converter with this tool ready.'
        );
        convertBtn.disabled = false;
        return;
      }
      const msg = perm.remaining === 0
        ? `Daily limit reached (${perm.limit}). ${(window.VxPlan ? !window.VxPlan.isPaid(perm.plan) : perm.plan === 'free') ? 'Upgrade to Pro for more.' : 'Try again tomorrow.'}`
        : `Limit: ${perm.remaining} remaining today. You selected ${files.length} files.`;
      if ((window.VxPlan ? !window.VxPlan.isPaid(perm.plan) : perm.plan === 'free') && window.VxLab) {
        VxLab.confirmUpgrade(msg + '\n\nClick OK to see upgrade options.');
      } else {
        labNotify('Daily limit reached', msg, 'warn');
      }
      convertBtn.disabled = false;
      return;
    }
  }

  const format  = formatSel.value;
  const quality = parseInt(qualityIn.value, 10) / 100;
  const maxw    = parseInt(maxwSel.value, 10);
  const mime    = format === 'jpg'  ? 'image/jpeg'
                : format === 'avif' ? 'image/avif'
                : format === 'png'  ? 'image/png'
                : 'image/webp';

  for (let i = 0; i < files.length; i++) {
    const statusEl = document.getElementById(`status-${i}`);
    if (!statusEl) continue;
    statusEl.textContent = '⏳';

    try {
      const resolved = await resolveFile(files[i]);
      const blob = await convertImage(resolved, mime, quality, maxw);
      const ext = ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif' })[blob.type];
      if (!ext) throw new Error('Unsupported output format: ' + blob.type);
      const name = files[i].name.replace(/\.[^.]+$/, '') + '.' + ext;

      converted.push({ name, blob });

      const url = URL.createObjectURL(blob);
      resultUrls.add(url);
      statusEl.textContent = `✅ ${formatSize(blob.size)} `;
      const link = document.createElement("a");
      link.href = url; link.download = name; link.className = "link"; link.textContent = "↓ baixar";
      statusEl.appendChild(link);
    } catch (err) {
      statusEl.textContent = '❌ ' + String(err?.message || err);
      console.error(files[i].name, err);
    }
  }

  // Log usage after successful conversion
  if (converted.length > 0) {
    const count = converted.length;
    Promise.resolve().then(() => logUsage('converter', count)).catch(console.warn);
    Promise.resolve().then(() => window.VxLab?.recordUsage?.('converter', 'convert', 'completed', { quantity: count })).catch(console.warn);
    if (window.VxLab) {
      VxLab.recordEvent('converter', 'convert', `${converted.length} file(s) converted to ${format.toUpperCase()}`);
      VxLab.savePreset('converter', {
        format,
        quality: qualityIn.value,
        maxWidth: maxwSel.value === '0' ? 'original' : maxwSel.value,
      });
    }
  }

  } catch (error) { console.error(error); labNotify('Conversion failed', String(error?.message || error), 'error'); }
  finally { converting = false; convertBtn.disabled = false; zipBtn.disabled = converted.length < 2; }
});

async function resolveFile(file) {
  if (!isHeic(file)) return file;
  if (typeof heic2any === 'undefined') throw new Error('heic2any não carregou');
  const result = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.92 });
  return Array.isArray(result) ? result[0] : result;
}

async function convertImage(file, mime, quality, maxw) {
  if (file.size > MAX_CONVERTER_BYTES) {
    throw new Error(`Image exceeds the safe local file limit of ${MAX_CONVERTER_BYTES / 1024 / 1024} MB.`);
  }
  const dimensions = await window.VxImageSafety?.inspectDimensions(file);
  if (dimensions && dimensions.width * dimensions.height > MAX_CONVERTER_PIXELS) {
    throw new Error(`Image exceeds the safe local conversion limit of ${MAX_CONVERTER_PIXELS / 1_000_000} MP. Choose a smaller image.`);
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);

      let w = img.naturalWidth;
      let h = img.naturalHeight;

      if (maxw > 0 && w > maxw) {
        h = Math.round((h * maxw) / w);
        w = maxw;
      }

      if (w * h > MAX_CONVERTER_PIXELS) {
        reject(new Error(`Image exceeds the safe local conversion limit of ${MAX_CONVERTER_PIXELS / 1_000_000} MP. Choose a smaller maximum width.`));
        return;
      }

      const canvas = document.createElement('canvas');
      try {
      canvas.width  = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);

      canvas.toBlob(
        (blob) => { canvas.width = canvas.height = 0; img.removeAttribute('src'); if (blob) resolve(blob); else reject(new Error('Image encoding failed')); },
        mime,
        quality
      );
      } catch (error) { canvas.width = canvas.height = 0; img.removeAttribute('src'); reject(error); }
    };

    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Error loading image')); };
    img.src = url;
  });
}

/* ===== ZIP download ===== */
zipBtn.addEventListener('click', async () => {
  if (!converted.length || typeof JSZip === 'undefined') return;

  zipBtn.disabled = true;
  zipBtn.textContent = 'Gerando ZIP…';

  try {
  const zip = new JSZip();
  const names = new Set();
  converted.forEach(({ name, blob }) => { const dot = name.lastIndexOf('.'); const stem = name.slice(0,dot), ext = name.slice(dot); let unique = name, n = 2; while (names.has(unique.toLowerCase())) unique = stem + '-' + n++ + ext; names.add(unique.toLowerCase()); zip.file(unique, blob); });

  const content = await zip.generateAsync({ type: 'blob', streamFiles: true });
  const a = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(content),
    download: 'volynx-converted.zip'
  });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  if (window.VxLab) {
    VxLab.recordEvent('converter', 'download', `${converted.length} file ZIP downloaded`);
    VxLab.notifySuccess?.({ kind: 'download', tool: 'converter', event: 'converted_zip_download_success' });
  }

  } catch (error) { labNotify('ZIP export failed', String(error?.message || error), 'error'); }
  finally { zipBtn.disabled = converted.length < 2; zipBtn.textContent = 'Baixar ZIP'; }
});

/* ===== Clear ===== */
clearBtn.addEventListener('click', () => {
  if (converting) return;
  files = [];
  converted = [];
  zipBtn.disabled = true;
  renderList();
});
