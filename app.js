const $ = s => document.querySelector(s);
const cv = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const fmt = n => Math.round(n).toLocaleString('ar-EG');
const dec = n => n.toLocaleString('ar-EG', { maximumFractionDigits: 1 });
const compact = n => n >= 1e6 ? dec(n / 1e6) + ' مليون' : n >= 1e3 ? dec(n / 1e3) + ' ألف' : fmt(n);
const PREVIEW = !!window.PREVIEW;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const USE = { 'إسكان فندقى': '--c-hotel', 'إسكان سياحى': '--c-tour', 'سكنى': '--c-res' };
const EXEC = { 'مكتمل': '--c-ok', 'جارٍ': '--c-run', 'متوقف': '--c-stop', 'غير محدد': '--c-na' };
const COLS = [['id', 'م'], ['owner', 'المرخص له'], ['city', 'المدينة'], ['loc', 'الموقع'], ['usage', 'الاستخدام'],
              ['area', 'المساحة (م²)'], ['year', 'السنة'], ['exec', 'التنفيذ']];
const CHIP = { city: 'المدينة', usage: 'الاستخدام', own: 'الملكية', exec: 'التنفيذ', dec: 'العقد', q: 'بحث', view: 'حدود الخريطة الحالية' };
const decade = p => { const d = Math.floor(p.year / 10) * 10; return `${d}–${d + 9}`; };
const blank = () => ({ city: '', usage: '', own: '', exec: '', dec: '', q: '', view: false, sel: null });
let data = [], rows = [], f = blank(), sort = { k: 'area', d: -1 };
const charts = {}, markers = {}, byId = {};

/* ---------- الخريطة (Esri) ---------- */
const esri = (p, z = 17) => L.tileLayer(`https://server.arcgisonline.com/ArcGIS/rest/services/${p}/MapServer/tile/{z}/{y}/{x}`,
  { attribution: 'Tiles © Esri', maxNativeZoom: z, maxZoom: 18 });
const base = { topo: esri('World_Topo_Map'), dark: esri('Canvas/World_Dark_Gray_Base', 16), streets: esri('World_Street_Map'), sat: esri('World_Imagery') };
const map = L.map('map', { center: [28.5, 34.1], zoom: 7, maxZoom: 18 });
if (!PREVIEW) L.control.layers({ 'طبوغرافية': base.topo, 'شوارع': base.streets, 'أقمار صناعية': base.sat, 'رمادي داكن': base.dark }).addTo(map);
let cur = null;
map.on('baselayerchange', e => cur = e.layer);
map.on('moveend', () => { if (f.view) render(false); });
const layer = L.layerGroup().addTo(map);

const store = { get: (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
const dq = matchMedia('(prefers-color-scheme: dark)');
let mode = store.get('mode', 'dark');
const pressed = (g, v) => document.querySelectorAll(g + ' button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
function setMode(m) {
  mode = m; store.set('mode', m);
  const root = document.documentElement;
  if (m === 'auto') root.removeAttribute('data-theme'); else root.dataset.theme = m;
  const want = (m === 'auto' ? dq.matches : m === 'dark') ? base.dark : base.topo;
  if (!PREVIEW && (!cur || cur === base.topo || cur === base.dark)) { if (cur) map.removeLayer(cur); want.addTo(map); cur = want; }
  pressed('#modeG', m);
  if (data.length) render(false);
}
function setView(v) {
  store.set('view', v); document.body.dataset.view = v; pressed('#viewG', v);
  setTimeout(() => { map.invalidateSize(); if (data.length) render(false); }, 60);
}
dq.addEventListener('change', () => { if (mode === 'auto') setMode('auto'); });
document.querySelectorAll('#modeG button').forEach(b => b.onclick = () => setMode(b.dataset.v));
document.querySelectorAll('#viewG button').forEach(b => b.onclick = () => setView(b.dataset.v));

/* ---------- التصفية ---------- */
function filtered(skip) {
  const b = f.view ? map.getBounds() : null, q = f.q;
  return data.filter(p => (skip === 'city' || !f.city || p.city === f.city) && (skip === 'usage' || !f.usage || p.usage === f.usage) &&
    (!f.own || p.own === f.own) && (skip === 'exec' || !f.exec || p.exec === f.exec) && (skip === 'dec' || !f.dec || decade(p) === f.dec) &&
    (!q || (p.owner + ' ' + p.loc).includes(q)) && (!b || b.contains([p.lat, p.lon])));
}
const toggle = (k, v) => { f[k] = f[k] === v ? '' : v; render(true); };
const uniq = k => [...new Set(data.map(p => p[k]))].sort((a, b) => a.localeCompare(b, 'ar'));
const fill = (sel, label, vals) => $(sel).innerHTML = `<option value="">${label}</option>` + vals.map(v => `<option>${esc(v)}</option>`).join('');
function bind() {
  fill('#fCity', 'كل المدن', uniq('city')); fill('#fUse', 'الكل', uniq('usage')); fill('#fOwn', 'الكل', uniq('own')); fill('#fExec', 'الكل', Object.keys(EXEC));
  [['#fCity', 'city'], ['#fUse', 'usage'], ['#fOwn', 'own'], ['#fExec', 'exec']].forEach(([s, k]) => $(s).onchange = e => { f[k] = e.target.value; render(true); });
  $('#fQ').oninput = e => { f.q = e.target.value.trim(); render(true); };
  $('#fView').onchange = e => { f.view = e.target.checked; render(false); };
  $('#reset').onclick = () => { f = blank(); render(true); };
  $('#legend').innerHTML = Object.entries(USE).map(([k, v]) => `<div><i style="background:var(${v})"></i>${k}</div>`).join('') + '<div style="color:var(--muted)">حجم الدائرة = المساحة</div>' + (PREVIEW ? '<div style="color:var(--muted)">معاينة بدون خلفية Esri</div>' : '');
}

/* ---------- الرسوم (التصفية بالضغط) ---------- */
const by = (r, fn) => r.reduce((a, p) => { const k = fn(p); a[k] = (a[k] || 0) + 1; return a; }, {});
function chart(id, type, obj, colors, key, horiz) {
  charts[id]?.destroy();
  const line = cv('--line'), d = type === 'doughnut', labels = Object.keys(obj);
  const cols = labels.map((l, i) => { const c = Array.isArray(colors) ? colors[i] : colors; return f[key] && f[key] !== l ? c + '55' : c; });
  Chart.defaults.color = cv('--muted'); Chart.defaults.font.family = '"IBM Plex Sans Arabic",Tahoma,sans-serif';
  charts[id] = new Chart($('#' + id), {
    type, data: { labels, datasets: [{ data: Object.values(obj), backgroundColor: cols, borderWidth: d ? 2 : 0, borderColor: cv('--surface'), borderRadius: d ? 0 : 3 }] },
    options: { responsive: true, maintainAspectRatio: false, indexAxis: horiz ? 'y' : 'x', animation: { duration: 250 },
      onClick: (e, els, ch) => { if (els.length) toggle(key, ch.data.labels[els[0].index]); },
      plugins: { legend: { display: d, position: 'bottom', rtl: true, labels: { boxWidth: 10 }, onClick: (e, it, lg) => toggle(key, lg.chart.data.labels[it.index]) } },
      scales: d ? {} : horiz ? { x: { grid: { color: line }, beginAtZero: true }, y: { grid: { display: false } } }
                            : { x: { grid: { display: false } }, y: { grid: { color: line }, beginAtZero: true } } }
  });
}

/* ---------- العرض ---------- */
const mStyle = p => p.id === f.sel ? { color: cv('--focus'), weight: 3 } : { color: '#fff', weight: 1 };
function setSel(id, fromMap) {
  f.sel = id;
  Object.entries(markers).forEach(([k, m]) => m.setStyle(mStyle(byId[k])));
  markers[id]?.bringToFront();
  document.querySelectorAll('#tbody tr').forEach(tr => tr.classList.toggle('sel', +tr.dataset.id === id));
  if (fromMap) document.querySelector(`#tbody tr[data-id="${id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function render(fit) {
  rows = filtered();
  $('#fCity').value = f.city; $('#fUse').value = f.usage; $('#fOwn').value = f.own; $('#fExec').value = f.exec; $('#fQ').value = f.q; $('#fView').checked = f.view;
  $('#chips').innerHTML = Object.keys(CHIP).filter(k => f[k]).map(k => `<button class="chip" data-k="${k}">${CHIP[k]}${k === 'view' ? '' : ': ' + esc(f[k])}</button>`).join('');
  document.querySelectorAll('.chip').forEach(c => c.onclick = () => { f[c.dataset.k] = c.dataset.k === 'view' ? false : ''; render(true); });

  const sum = k => rows.reduce((s, p) => s + (p[k] || 0), 0), area = sum('area');
  $('#sub').textContent = `${fmt(rows.length)} من ${fmt(data.length)} مشروع`;
  $('#kpis').innerHTML = [[fmt(rows.length), 'عدد المشروعات'], [compact(area) + ' م²', 'إجمالي المساحة'],
    [rows.length ? compact(area / rows.length) + ' م²' : '—', 'متوسط المساحة'], [compact(sum('fee')) + ' ج.م', 'رسوم التراخيص المسجلة'],
    [fmt(rows.filter(p => p.exec === 'مكتمل').length), 'مشروعات مكتملة التنفيذ']].map(([v, l]) => `<div class="kpi"><b>${v}</b><span>${l}</span></div>`).join('');

  layer.clearLayers();
  [...rows].sort((a, b) => b.area - a.area).forEach(p => {
    const m = L.circleMarker([p.lat, p.lon], { radius: Math.min(18, Math.max(5, Math.sqrt(p.area) / 35)), fillColor: cv(USE[p.usage]), fillOpacity: .85, ...mStyle(p) })
      .bindTooltip(esc(p.owner), { sticky: true })
      .bindPopup(`<b>${esc(p.owner)}</b><br>${esc(p.city)} — ${esc(p.usage)}<br>المساحة: ${fmt(p.area)} م²<br>سنة الترخيص: ${p.year}<br>التنفيذ: ${p.exec}${p.pct ? ' (' + fmt(p.pct) + '٪)' : ''}<br><small>الموقع تقريبي (${p.geo})</small>`)
      .on('click', () => setSel(p.id, true));
    markers[p.id] = m; byId[p.id] = p; layer.addLayer(m);
  });
  if (fit && !f.view && rows.length) map.fitBounds(L.latLngBounds(rows.map(p => [p.lat, p.lon])).pad(.2), { maxZoom: 12 });

  const city = Object.fromEntries(Object.entries(by(filtered('city'), p => p.city)).sort((a, b) => b[1] - a[1]));
  chart('cCity', 'bar', city, cv('--brand'), 'city', true);
  const u = by(filtered('usage'), p => p.usage); chart('cUse', 'doughnut', u, Object.keys(u).map(k => cv(USE[k])), 'usage');
  chart('cYear', 'bar', Object.fromEntries(Object.entries(by(filtered('dec'), decade)).sort()), cv('--brand'), 'dec');
  const ex = by(filtered('exec'), p => p.exec), eo = Object.keys(EXEC).filter(k => ex[k]);
  chart('cExec', 'doughnut', Object.fromEntries(eo.map(k => [k, ex[k]])), eo.map(k => cv(EXEC[k])), 'exec');
  table();
  if (f.sel && markers[f.sel]) { setSel(f.sel); if (f.view) markers[f.sel].openPopup(); }
}
function table() {
  $('#thead').innerHTML = '<tr>' + COLS.map(([k, l]) => `<th data-k="${k}">${l}${sort.k === k ? (sort.d > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('') + '</tr>';
  document.querySelectorAll('th').forEach(th => th.onclick = () => { const k = th.dataset.k; sort = { k, d: sort.k === k ? -sort.d : -1 }; table(); });
  const s = [...rows].sort((a, b) => ((a[sort.k] ?? -1) > (b[sort.k] ?? -1) ? 1 : -1) * sort.d);
  $('#tbody').innerHTML = s.map(p => `<tr data-id="${p.id}" class="${p.id === f.sel ? 'sel' : ''}"><td>${p.id}</td><td>${esc(p.owner)}</td><td>${esc(p.city)}</td><td class="loc">${esc(p.loc)}</td>` +
    `<td><span class="dot" style="background:var(${USE[p.usage]})"></span>${esc(p.usage)}</td><td>${fmt(p.area)}</td><td>${p.year}</td>` +
    `<td><span class="dot" style="background:var(${EXEC[p.exec]})"></span>${p.exec}${p.pct ? ' ' + fmt(p.pct) + '٪' : ''}</td></tr>`).join('');
  document.querySelectorAll('#tbody tr').forEach(tr => tr.onclick = () => {
    const id = +tr.dataset.id, m = markers[id]; if (!m) return;
    setSel(id); $('#map').scrollIntoView({ behavior: 'smooth', block: 'center' }); map.flyTo(m.getLatLng(), 12); m.openPopup();
  });
}

const lab = L.layerGroup().addTo(map);
function cityLabels() {
  const g = {}; data.forEach(p => (g[p.city] ||= []).push(p));
  Object.entries(g).forEach(([c, r]) => L.marker([r.reduce((s, p) => s + p.lat, 0) / r.length, r.reduce((s, p) => s + p.lon, 0) / r.length],
    { icon: L.divIcon({ className: 'clbl', html: c, iconSize: [90, 16], iconAnchor: [45, -12] }), interactive: false, keyboard: false }).addTo(lab));
}
const boot = d => { data = d; bind(); cityLabels(); render(true); };
if (window.DATA) boot(window.DATA);
else fetch('data/projects.json').then(r => r.json()).then(boot)
  .catch(() => { $('#sub').textContent = 'تعذّر تحميل البيانات. شغّل الموقع من خادم (GitHub Pages أو python -m http.server).'; });
setMode(mode); setView(store.get('view', 'all'));
