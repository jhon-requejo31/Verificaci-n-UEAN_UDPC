'use strict';
/* ============================================================
   Vertientes Pisqui y Ucayali · IIEE de comunidades nativas (PAE)
   Datos: window.DATA (data.js) · Ríos: window.RIOS (data.js)
   ============================================================ */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fmt = n => (n ?? 0).toLocaleString('es-PE');
const f1 = n => n == null ? '—' : n.toLocaleString('es-PE', {minimumFractionDigits: 1, maximumFractionDigits: 1});
const pc = (a, b) => b ? f1(100 * a / b) + '%' : '—';
const med = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/* ---------- preparación de registros ---------- */
const BANDS = ['≤ 1 km', '1–5 km', '5–10 km', '10–20 km', '> 20 km'];
const BAND_C = ['#0ea5e9', '#22c55e', '#eab308', '#f97316', '#ef4444'];
const band = d => d == null ? null : d <= 1 ? 0 : d <= 5 ? 1 : d <= 10 ? 2 : d <= 20 ? 3 : 4;
const R = DATA.r.map((r, i) => {
  r.i = i;
  r.dmin = Math.min(r.dU ?? 1e9, r.dP ?? 1e9);
  r.bd = BANDS[band(r.dmin)];
  r.rDecl = r.rU || r.rE || 'Sin río declarado';
  r.capa = r.udpc && r.uean ? 'UDPC y UEAN' : r.udpc ? 'Solo UDPC' : r.uean ? 'Solo UEAN' : 'CCNN Listado 2026 II (sin capa)';
  r.capS = r.uean ? (r.cap > 0 ? 'Sí' : 'No') : 'No';
  r.txt = [r.cm, r.ie, r.cp, r.com, r.dist, r.dirL, r.dirE, r.loc].join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return r;
});
const MAXU = Math.ceil(Math.max(...R.map(r => r.dU || 0))), MAXP = Math.ceil(Math.max(...R.map(r => r.dP || 0)));

/* ---------- estado de filtros ---------- */
const LAYERS = [
  ['udpc', 'Capa UDPC', 'Listado SSEE ríos Pisqui y Ucayali'],
  ['uean', 'Capa UEAN', 'CAE capacitados (SIGO)'],
  ['ref', 'CCNN Listado 2026 II', 'Referencia: pueblos indígenas amazónicos']
];
const BASIC = [
  ['dep', 'Departamento'], ['prov', 'Provincia'], ['dist', 'Distrito'], ['niv', 'Nivel / modalidad'],
  ['rDecl', 'Río declarado (UDPC/UEAN)'], ['rc', 'Río más cercano'], ['bd', 'Distancia al río más cercano']
];
const ADV = [
  ['inter', 'Cruce de capas'], ['rD', 'Río mencionado en la dirección'], ['mg', 'Margen del Ucayali'],
  ['coh', 'Coherencia río declarado vs. cercano'], ['est', 'Estado en ESCALE'], ['capS', 'Con integrantes CAE capacitados']
];
const ORDER = {bd: BANDS, rc: ['Ucayali', 'Pisqui'], rDecl: ['Ucayali', 'Pisqui', 'Sin río declarado'], coh: ['Coherente', 'Discrepa', 'Sin río declarado']};
const INTER = {'Todas': () => 1, 'En UDPC y UEAN a la vez': r => r.udpc && r.uean, 'Solo UDPC (no capacitadas)': r => r.udpc && !r.uean,
  'Solo UEAN (fuera del listado UDPC)': r => r.uean && !r.udpc, 'CCNN sin UDPC ni UEAN': r => !r.udpc && !r.uean};
const F0 = () => ({lay: {udpc: 1, uean: 1, ref: 0}, q: '', maxU: MAXU, maxP: MAXP, mode: 'and', inter: 'Todas'});
let F = F0();

function pass(r, skip) {
  const L = F.lay;
  if (!((L.udpc && r.udpc) || (L.uean && r.uean) || (L.ref && r.ref))) return false;
  if (skip !== 'inter' && !INTER[F.inter](r)) return false;
  for (const [k] of [...BASIC, ...ADV]) {
    if (k === 'inter' || k === skip || F[k] == null || F[k] === '') continue;
    if (r[k] !== F[k]) return false;
  }
  const uOK = F.maxU >= MAXU || (r.dU != null && r.dU <= F.maxU);
  const pOK = F.maxP >= MAXP || (r.dP != null && r.dP <= F.maxP);
  const uAct = F.maxU < MAXU, pAct = F.maxP < MAXP;
  if (F.mode === 'and' ? !(uOK && pOK) : (uAct || pAct) && !((uAct && uOK) || (pAct && pOK))) return false;
  if (F.q) { const q = F.q.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); if (!q.split(/\s+/).every(w => r.txt.includes(w))) return false; }
  return true;
}
let ROWS = [];
const filt = () => (ROWS = R.filter(r => pass(r)));

/* ---------- construcción de controles ---------- */
function buildControls() {
  $('#layers').innerHTML = LAYERS.map(([k, t, s]) =>
    `<div class="lay l-${k} ${F.lay[k] ? 'on' : ''}" data-l="${k}" title="${esc(s)}"><span class="dot" style="background:currentColor"></span><span class="t">${t}</span><small id="ln-${k}"></small></div>`).join('');
  $$('.lay').forEach(el => el.onclick = () => { F.lay[el.dataset.l] = F.lay[el.dataset.l] ? 0 : 1; el.classList.toggle('on'); update(); });
  const sel = ([k, t]) => `<label>${t}<select data-f="${k}"></select></label>`;
  $('#fBasic').innerHTML = BASIC.map(sel).join('') + `<label style="flex:1.6">Buscar (IE, código, CP, comunidad, dirección)<input type="search" id="q" placeholder="Ej.: Paoyhan, 0271098, Pisqui…"></label>`;
  $('#fAdv').innerHTML = ADV.map(sel).join('');
  $$('select[data-f]').forEach(s => s.onchange = () => { const k = s.dataset.f; F[k] = s.value === '' ? null : s.value; if (k === 'inter' && !F[k]) F.inter = 'Todas';
    if (k === 'dep') { F.prov = F.dist = null; } if (k === 'prov') F.dist = null; update(); });
  let t; $('#q').oninput = e => { clearTimeout(t); t = setTimeout(() => { F.q = e.target.value.trim(); update(); }, 200); };
  const sU = $('#sU'), sP = $('#sP'); sU.max = MAXU; sP.max = MAXP; sU.value = F.maxU; sP.value = F.maxP;
  let st; const sl = () => { F.maxU = +sU.value; F.maxP = +sP.value; lblS(); clearTimeout(st); st = setTimeout(update, 120); };
  sU.oninput = sP.oninput = sl; lblS();
  $$('#segMode button').forEach(b => b.onclick = () => { $$('#segMode button').forEach(x => x.classList.remove('on')); b.classList.add('on'); F.mode = b.dataset.m; update(); });
  $('#reset').onclick = () => { F = F0(); $('#q').value = ''; sU.value = MAXU; sP.value = MAXP; lblS(); $$('#segMode button').forEach(x => x.classList.toggle('on', x.dataset.m === 'and'));
    $$('.lay').forEach(el => el.classList.toggle('on', !!F.lay[el.dataset.l])); update(); };
}
const lblS = () => { $('#vU').textContent = F.maxU >= MAXU ? 'sin límite' : '≤ ' + f1(F.maxU) + ' km'; $('#vP').textContent = F.maxP >= MAXP ? 'sin límite' : '≤ ' + f1(F.maxP) + ' km'; };

function refreshOptions() {
  for (const [k, t] of [...BASIC, ...ADV]) {
    const s = $(`select[data-f="${k}"]`), base = R.filter(r => pass(r, k)), cnt = {};
    if (k === 'inter') {
      s.innerHTML = Object.keys(INTER).map(o => `<option ${F.inter === o ? 'selected' : ''}>${o}</option>`).join('');
      s.classList.toggle('act', F.inter !== 'Todas'); continue;
    }
    base.forEach(r => { const v = r[k] || ''; cnt[v] = (cnt[v] || 0) + 1; });
    let keys = Object.keys(cnt).filter(x => x !== '');
    if (F[k] && !keys.includes(F[k])) keys.push(F[k]);
    const ord = ORDER[k]; keys.sort((a, b) => ord ? ord.indexOf(a) - ord.indexOf(b) : a.localeCompare(b, 'es'));
    s.innerHTML = `<option value="">Todos (${fmt(base.length)})</option>` + keys.map(v => `<option value="${esc(v)}" ${F[k] === v ? 'selected' : ''}>${esc(v)} (${fmt(cnt[v] || 0)})</option>`).join('');
    s.classList.toggle('act', !!F[k]);
  }
  LAYERS.forEach(([k]) => { $('#ln-' + k).textContent = fmt(R.filter(r => r[k]).length); });
}

function chips() {
  const c = [];
  [...BASIC, ...ADV].forEach(([k, t]) => { if (k === 'inter' ? F.inter !== 'Todas' : F[k]) c.push([k, t + ': ' + (k === 'inter' ? F.inter : F[k])]); });
  if (F.maxU < MAXU) c.push(['maxU', 'Ucayali ≤ ' + f1(F.maxU) + ' km']);
  if (F.maxP < MAXP) c.push(['maxP', 'Pisqui ≤ ' + f1(F.maxP) + ' km']);
  if ((F.maxU < MAXU) && (F.maxP < MAXP)) c.push(['mode', F.mode === 'and' ? 'Ambas condiciones' : 'Cualquiera de las dos']);
  if (F.q) c.push(['q', 'Búsqueda: “' + F.q + '”']);
  $('#chips').innerHTML = c.map(([k, t]) => `<span class="chip">${esc(t)}<button data-c="${k}" title="Quitar">✕</button></span>`).join('');
  $$('#chips button').forEach(b => b.onclick = () => { const k = b.dataset.c;
    if (k === 'maxU') { F.maxU = MAXU; $('#sU').value = MAXU; } else if (k === 'maxP') { F.maxP = MAXP; $('#sP').value = MAXP; }
    else if (k === 'q') { F.q = ''; $('#q').value = ''; } else if (k === 'inter') F.inter = 'Todas'; else if (k === 'mode') return; else F[k] = null;
    lblS(); update(); });
  const nAdv = ADV.filter(([k]) => k === 'inter' ? F.inter !== 'Todas' : F[k]).length + (F.maxU < MAXU) + (F.maxP < MAXP);
  $('#advN').textContent = nAdv || '';
}

/* ---------- utilidades de gráficos ---------- */
const count = (rows, k, ord) => { const m = {}; rows.forEach(r => { const v = (typeof k === 'function' ? k(r) : r[k]) || 'Sin dato'; m[v] = (m[v] || 0) + 1; });
  let e = Object.entries(m); return ord ? e.sort((a, b) => ord.indexOf(a[0]) - ord.indexOf(b[0])) : e.sort((a, b) => b[1] - a[1]); };
const bars = (rows, tot, col, lim) => { rows = lim ? rows.slice(0, lim) : rows; const mx = Math.max(1, ...rows.map(r => r[1]));
  return rows.map(([l, n], i) => `<div class="b" style="--c:${typeof col === 'function' ? col(l, i) : col || 'var(--p)'}"><span title="${esc(l)}">${esc(l)}</span><div><i style="width:${100 * n / mx}%"></i></div><b>${fmt(n)} · ${pc(n, tot)}</b></div>`).join(''); };
const stackRow = (lab, rows, cats, cols) => { const t = rows.length, c = cats.map(k => rows.filter(r => r.bd === k).length);
  return `<div class="stkRow"><span>${lab}</span><div class="stk">${c.map((n, i) => n ? `<i style="width:${100 * n / t}%;background:${cols[i]}" title="${cats[i]}: ${n} (${pc(n, t)})"></i>` : '').join('')}</div><b>${fmt(t)}</b></div>`; };
const legend = (cats, cols) => `<div class="lg">${cats.map((c, i) => `<span><i style="background:${cols[i]}"></i>${c}</span>`).join('')}</div>`;
const RC = {Ucayali: 'var(--uca)', Pisqui: 'var(--pis)'};
const tagR = v => v === 'Pisqui' ? `<span class="tag2 t-pis">Pisqui</span>` : v === 'Ucayali' ? `<span class="tag2 t-uca">Ucayali</span>` : `<span class="tag2 t-mut">${esc(v || '—')}</span>`;
const tagC = v => v === 'Coherente' ? `<span class="tag2 t-ok">Coherente</span>` : v === 'Discrepa' ? `<span class="tag2 t-bad">Discrepa</span>` : `<span class="tag2 t-mut">${esc(v)}</span>`;
const tagL = r => (r.udpc ? '<span class="tag2 t-udpc">UDPC</span> ' : '') + (r.uean ? '<span class="tag2 t-uean">UEAN</span> ' : '') + (r.ref ? '<span class="tag2 t-ref">CCNN</span>' : '');
const km = v => v == null ? '—' : f1(v);

/* ---------- tablas genéricas con orden ---------- */
const TBL = {};
function table(id, cols, rows, opt = {}) {
  const st = TBL[id] || (TBL[id] = {k: opt.sort || null, asc: opt.asc ?? false, page: 0});
  let rs = rows;
  if (st.k != null) { const c = cols.find(c => c[0] === st.k); const g = c && (c[3] || (r => r[c[0]]));
    rs = [...rows].sort((a, b) => { const x = g(a), y = g(b); const r = (x == null) - (y == null) || (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'es')); return st.asc ? r : -r; }); }
  const ps = opt.page || 1e9, np = Math.max(1, Math.ceil(rs.length / ps)); if (st.page >= np) st.page = 0;
  const view = rs.slice(st.page * ps, st.page * ps + ps);
  const h = `<div class="tw"><table id="${id}"><thead><tr>${cols.map(([k, t, n]) => `<th data-k="${k}" class="${n ? 'n' : ''} ${st.k === k ? 's' + (st.asc ? ' asc' : '') : ''}">${t}</th>`).join('')}</tr></thead><tbody>${
    view.map(r => `<tr data-i="${r.i ?? ''}">${cols.map(([k, t, n, g, h]) => `<td class="${n ? 'n' : ''}">${h ? h(r) : esc((g || (r => r[k]))(r) ?? '')}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length}" class="empty">Sin registros con los filtros actuales</td></tr>`}</tbody></table></div>` +
    (opt.page ? `<div class="pager">${fmt(rs.length)} registros · página ${st.page + 1} de ${np} <button class="btn sm ghost" data-pg="${id}" data-d="-1">‹</button><button class="btn sm ghost" data-pg="${id}" data-d="1">›</button></div>` : '');
  return h;
}
function bindTables() {
  $$('th[data-k]').forEach(th => th.onclick = () => { const id = th.closest('table').id, st = TBL[id], k = th.dataset.k; if (st.k === k) st.asc = !st.asc; else { st.k = k; st.asc = true; } render(); });
  $$('[data-pg]').forEach(b => b.onclick = () => { const st = TBL[b.dataset.pg]; st.page = Math.max(0, st.page + +b.dataset.d); render(); });
  $$('tbody tr[data-i]').forEach(tr => { if (tr.dataset.i !== '') tr.onclick = () => goTo(+tr.dataset.i); });
}

/* ---------- vistas ---------- */
const TT = {res: 'Resumen ejecutivo', map: 'Mapa interactivo', cap: 'Capas UDPC y UEAN', dis: 'Distancia a los ríos', dir: 'Direcciones de las IIEE', qa: 'Control de calidad', tab: 'Base de datos', met: 'Metodología'};
let tab = 'res';

function vRes() {
  const r = ROWS, n = r.length, u = r.filter(x => x.udpc), e = r.filter(x => x.uean), c = r.filter(x => x.ref && !x.udpc && !x.uean);
  const near5 = r.filter(x => x.dmin <= 5).length, pis = r.filter(x => x.rc === 'Pisqui').length, dis = r.filter(x => x.coh === 'Discrepa');
  const kp = (l, v, d, c) => `<div class="card kpi s3 fadein" style="--c:${c}"><div class="l">${l}</div><div class="v">${v}</div><div class="d">${d}</div></div>`;
  const decl = r.filter(x => x.rDecl !== 'Sin río declarado');
  const ins = [];
  if (decl.length) ins.push(`De <b>${fmt(decl.length)}</b> IIEE con río declarado, <b>${fmt(decl.filter(x => x.coh === 'Coherente').length)}</b> (${pc(decl.filter(x => x.coh === 'Coherente').length, decl.length)}) tienen como río más cercano el mismo que declara su base.`);
  if (dis.length) ins.push(`<b>${fmt(dis.length)}</b> IIEE están declaradas en un río, pero sus coordenadas las ubican junto al otro: ${dis.slice(0, 6).map(x => esc(x.cp) + ' (' + esc(x.cm) + ')').join(', ')}${dis.length > 6 ? '…' : ''}. Revisa “Control de calidad”.`);
  ins.push(`<b>${pc(near5, n)}</b> de las IIEE filtradas está a 5 km o menos de uno de los dos ríos; la mediana de distancia al Ucayali es <b>${km(med(r.filter(x => x.dU != null).map(x => x.dU)))} km</b>.`);
  if (pis) ins.push(`<b>${fmt(pis)}</b> IIEE quedan más cerca del Pisqui que del Ucayali; ${fmt(r.filter(x => x.rc === 'Pisqui' && x.dP <= 2).length)} de ellas a 2 km o menos del cauce del Pisqui.`);
  const beyond = r.filter(x => x.dmin > 20).length; if (beyond) ins.push(`<b>${fmt(beyond)}</b> IIEE están a más de 20 km de ambos ríos: probablemente pertenecen a otros afluentes (Tamaya, Urubamba, Aguaytía, Inuya, etc.).`);
  return kp('IIEE filtradas', fmt(n), `${fmt(new Set(r.map(x => x.cp)).size)} centros poblados · ${fmt(new Set(r.map(x => x.dist)).size)} distritos`, 'var(--p)') +
    kp('Capa UDPC', fmt(u.length), `${fmt(u.filter(x => x.rU === 'Pisqui').length)} declaradas Pisqui · ${fmt(u.filter(x => x.rU === 'Ucayali').length)} Ucayali`, 'var(--udpc)') +
    kp('Capa UEAN', fmt(e.length), `<b>${fmt(e.reduce((a, x) => a + x.cap, 0))}</b> integrantes CAE capacitados`, 'var(--uean)') +
    kp('Cerca de un río (≤ 5 km)', pc(near5, n), `${fmt(near5)} IIEE · ${fmt(dis.length)} con río discrepante`, 'var(--pis)') +
    `<div class="card insight s12 fadein"><h3>Hallazgos clave <small>se recalculan con cada filtro</small></h3><ul>${ins.map(x => `<li>${x}</li>`).join('')}</ul></div>` +
    `<div class="card s7 fadein"><h3>Distancia al río más cercano por capa <small>Pisqui o Ucayali, el que quede más cerca</small></h3>` +
      stackRow('Capa UDPC', u, BANDS, BAND_C) + stackRow('Capa UEAN', e, BANDS, BAND_C) + stackRow('En ambas capas', r.filter(x => x.udpc && x.uean), BANDS, BAND_C) + (c.length ? stackRow('CCNN sin capa', c, BANDS, BAND_C) : '') + legend(BANDS, BAND_C) + `</div>` +
    `<div class="card s5 fadein"><h3>Río más cercano según coordenadas</h3>${bars(count(r, 'rc', ['Ucayali', 'Pisqui']), n, l => RC[l])}
      <h3 style="margin-top:18px">Coherencia con el río declarado</h3>${bars(count(r, 'coh', ORDER.coh), n, l => l === 'Coherente' ? 'var(--ok)' : l === 'Discrepa' ? 'var(--bad)' : 'var(--ref)')}</div>` +
    `<div class="card s6 fadein"><h3>Río declarado vs. río más cercano <small>clic en la celda para filtrar</small></h3>${xtab(r, 'rDecl', 'rc', ORDER.rDecl, ['Ucayali', 'Pisqui'])}</div>` +
    `<div class="card s6 fadein"><h3>IIEE por distrito</h3>${bars(count(r, 'dist'), n, 'var(--p)', 12)}</div>`;
}
function xtab(rows, a, b, A, B) {
  const t = {}; rows.forEach(r => { const k = r[a] + '|' + r[b]; t[k] = (t[k] || 0) + 1; });
  const As = A.filter(x => rows.some(r => r[a] === x)), Bs = B.filter(x => rows.some(r => r[b] === x));
  return `<table class="xt"><thead><tr><th>${a === 'rDecl' ? 'Declarado ↓ / Cercano →' : 'Dirección ↓ / Cercano →'}</th>${Bs.map(x => `<th>${x}</th>`).join('')}<th>Total</th></tr></thead><tbody>${
    As.map(x => `<tr>${'<td>' + esc(x) + '</td>'}${Bs.map(y => { const v = t[x + '|' + y] || 0; const bad = a === 'rDecl' && x !== 'Sin río declarado' && x !== y && v;
      return `<td class="${x === y ? 'hl' : ''}" style="cursor:pointer;${bad ? 'color:var(--bad);font-weight:700' : ''}" data-xa="${a}" data-xv="${esc(x)}" data-xb="${b}" data-xw="${esc(y)}">${fmt(v)}</td>`; }).join('')}<td><b>${fmt(Bs.reduce((s, y) => s + (t[x + '|' + y] || 0), 0))}</b></td></tr>`).join('')}</tbody></table>`;
}

function vCap() {
  const r = ROWS, u = r.filter(x => x.udpc), e = r.filter(x => x.uean), both = r.filter(x => x.udpc && x.uean);
  const ou = u.length - both.length, oe = e.length - both.length, cc = r.filter(x => x.ref && !x.udpc && !x.uean);
  const venn = `<svg viewBox="0 0 420 200" style="width:100%;max-width:520px;display:block;margin:auto">
    <circle cx="160" cy="100" r="88" fill="var(--udpc)" fill-opacity=".16" stroke="var(--udpc)" stroke-width="2"/>
    <circle cx="260" cy="100" r="88" fill="var(--uean)" fill-opacity=".16" stroke="var(--uean)" stroke-width="2"/>
    <text x="110" y="96" text-anchor="middle" font-size="30" font-weight="800" fill="var(--udpc)">${fmt(ou)}</text><text x="110" y="118" text-anchor="middle" font-size="11" fill="var(--mut)">solo UDPC</text>
    <text x="210" y="96" text-anchor="middle" font-size="30" font-weight="800" fill="var(--ink)">${fmt(both.length)}</text><text x="210" y="118" text-anchor="middle" font-size="11" fill="var(--mut)">en ambas</text>
    <text x="310" y="96" text-anchor="middle" font-size="30" font-weight="800" fill="var(--uean)">${fmt(oe)}</text><text x="310" y="118" text-anchor="middle" font-size="11" fill="var(--mut)">solo UEAN</text></svg>`;
  const byP = {}; r.forEach(x => { const k = x.dep + ' · ' + x.prov; byP[k] = byP[k] || {k, u: 0, e: 0, b: 0, c: 0, cap: 0}; byP[k].u += x.udpc; byP[k].e += x.uean; byP[k].b += x.udpc && x.uean ? 1 : 0; byP[k].c += x.ref && !x.udpc && !x.uean ? 1 : 0; byP[k].cap += x.cap; });
  const byD = {}; r.forEach(x => { const k = x.dist; byD[k] = byD[k] || {k, p: x.prov, u: 0, e: 0, b: 0, pu: 0, pe: 0, du: [], dp: []}; const o = byD[k]; o.u += x.udpc; o.e += x.uean; o.b += x.udpc && x.uean ? 1 : 0; o.pu += x.udpc && x.rU === 'Pisqui' ? 1 : 0; o.pe += x.uean && x.rE === 'Pisqui' ? 1 : 0; });
  return `<div class="card s5 fadein"><h3>Cruce de capas por código modular</h3>${venn}<p class="note">UDPC: Listado SSEE de los ríos Pisqui y Ucayali (provincia de Ucayali, Loreto). UEAN: IIEE con integrantes CAE capacitados (SIGO), que abarca además Requena, Coronel Portillo y Atalaya. ${cc.length ? `Hay <b>${fmt(cc.length)}</b> IIEE de CCNN del Listado 2026 II (capa de referencia activa) que no están en ninguna de las dos.` : 'Activa la capa “CCNN Listado 2026 II” para ver las IIEE indígenas que no figuran en ninguna capa.'}</p></div>` +
  `<div class="card s7 fadein"><h3>Río declarado por cada capa</h3>
     <div class="stkRow"><span>UDPC · Pisqui</span><div class="b" style="margin:0;grid-template-columns:1fr 90px;--c:var(--pis)"><div><i style="width:${100 * u.filter(x => x.rU === 'Pisqui').length / Math.max(1, u.length)}%"></i></div><b>${fmt(u.filter(x => x.rU === 'Pisqui').length)}</b></div><b></b></div>
     <div class="stkRow"><span>UDPC · Ucayali</span><div class="b" style="margin:0;grid-template-columns:1fr 90px;--c:var(--uca)"><div><i style="width:${100 * u.filter(x => x.rU === 'Ucayali').length / Math.max(1, u.length)}%"></i></div><b>${fmt(u.filter(x => x.rU === 'Ucayali').length)}</b></div><b></b></div>
     <div class="stkRow"><span>UEAN · Pisqui</span><div class="b" style="margin:0;grid-template-columns:1fr 90px;--c:var(--pis)"><div><i style="width:${100 * e.filter(x => x.rE === 'Pisqui').length / Math.max(1, e.length)}%"></i></div><b>${fmt(e.filter(x => x.rE === 'Pisqui').length)}</b></div><b></b></div>
     <div class="stkRow"><span>UEAN · Ucayali</span><div class="b" style="margin:0;grid-template-columns:1fr 90px;--c:var(--uca)"><div><i style="width:${100 * e.filter(x => x.rE === 'Ucayali').length / Math.max(1, e.length)}%"></i></div><b>${fmt(e.filter(x => x.rE === 'Ucayali').length)}</b></div><b></b></div>
     <p class="note">En las ${fmt(both.length)} IIEE presentes en ambas capas, UDPC y UEAN declaran ${both.filter(x => x.rU === x.rE).length === both.length ? '<b>el mismo río en todos los casos</b>' : `el mismo río en ${fmt(both.filter(x => x.rU === x.rE).length)}`}. Las diferencias aparecen al contrastar con las coordenadas (ver Control de calidad).</p></div>` +
  `<div class="card s12 fadein"><h3>Por provincia</h3>${table('tProv', [['k', 'Departamento · provincia'], ['u', 'UDPC', 1], ['e', 'UEAN', 1], ['b', 'En ambas', 1], ['c', 'CCNN sin capa', 1], ['cap', 'Capacitados CAE', 1, x => x.cap, x => fmt(x.cap)]], Object.values(byP), {sort: 'e'})}</div>` +
  `<div class="card s12 fadein"><h3>Por distrito</h3>${table('tDist', [['k', 'Distrito'], ['p', 'Provincia'], ['u', 'UDPC', 1], ['e', 'UEAN', 1], ['b', 'En ambas', 1], ['pu', 'UDPC Pisqui', 1], ['pe', 'UEAN Pisqui', 1]], Object.values(byD), {sort: 'e'})}</div>`;
}

function vDis() {
  const r = ROWS;
  const hist = (k, col, max) => { const B = 30, w = max / B, h = new Array(B + 1).fill(0); r.forEach(x => { if (x[k] == null) return; h[Math.min(B, Math.floor(x[k] / w))]++; }); const mx = Math.max(1, ...h);
    return `<div class="hist">${h.map((n, i) => `<div class="col" title="${i === B ? '> ' + f1(max) : f1(i * w) + '–' + f1((i + 1) * w)} km: ${n} IIEE"><i style="height:${100 * n / mx}%;background:${col};border-radius:4px 4px 0 0"></i>${n ? `<em>${n}</em>` : ''}</div>`).join('')}</div><div class="hx">${h.map((_, i) => `<span>${i % 5 === 0 ? (i === B ? '>' + Math.round(max) : Math.round(i * w)) : ''}</span>`).join('')}</div>`; };
  const byD = {}; r.forEach(x => { const o = byD[x.dist] || (byD[x.dist] = {k: x.dist, p: x.prov, n: 0, du: [], dp: [], c1: 0, c5: 0, c10: 0, pis: 0}); o.n++; o.du.push(x.dU); o.dp.push(x.dP); o.c1 += x.dmin <= 1; o.c5 += x.dmin <= 5; o.c10 += x.dmin <= 10; o.pis += x.rc === 'Pisqui'; });
  const rows = Object.values(byD).map(o => ({...o, mu: med(o.du), mp: med(o.dp)}));
  return `<div class="card s6 fadein"><h3>Distribución de la distancia al Ucayali <small>km, barras de 1 km</small></h3>${hist('dU', 'var(--uca)', 30)}<p class="note">Mediana: <b>${km(med(r.map(x => x.dU).filter(v => v != null)))} km</b>. La última barra agrupa las IIEE a más de 30 km.</p></div>` +
    `<div class="card s6 fadein"><h3>Distribución de la distancia al Pisqui <small>km, barras de 2 km</small></h3>${hist('dP', 'var(--pis)', 60)}<p class="note">Mediana: <b>${km(med(r.map(x => x.dP).filter(v => v != null)))} km</b>. La última barra agrupa las IIEE a más de 60 km.</p></div>` +
    `<div class="card s12 fadein"><h3>Proximidad por distrito <small>mediana en km y % de IIEE dentro de cada radio del río más cercano</small></h3>${table('tProx', [['k', 'Distrito'], ['p', 'Provincia'], ['n', 'IIEE', 1], ['mu', 'Mediana Ucayali', 1, o => o.mu, o => km(o.mu)], ['mp', 'Mediana Pisqui', 1, o => o.mp, o => km(o.mp)], ['c1', '≤ 1 km', 1, o => o.c1 / o.n, o => pc(o.c1, o.n)], ['c5', '≤ 5 km', 1, o => o.c5 / o.n, o => pc(o.c5, o.n)], ['c10', '≤ 10 km', 1, o => o.c10 / o.n, o => pc(o.c10, o.n)], ['pis', 'Más cerca del Pisqui', 1]], rows, {sort: 'n'})}</div>` +
    `<div class="card s12 fadein"><h3>IIEE más alejadas de ambos ríos <small>las 40 con mayor distancia al río más cercano</small></h3>${table('tFar', [['cm', 'Código'], ['ie', 'IE'], ['cp', 'Centro poblado'], ['dist', 'Distrito'], ['rD', 'Río en la dirección'], ['dU', 'Dist. Ucayali', 1, x => x.dU, x => km(x.dU)], ['dP', 'Dist. Pisqui', 1, x => x.dP, x => km(x.dP)], ['capa', 'Capa', 0, x => x.capa, tagL]], [...r].sort((a, b) => b.dmin - a.dmin).slice(0, 40))}</div>`;
}

function vDir() {
  const r = ROWS, n = r.length;
  const alert = r.filter(x => (x.rD === 'Pisqui' && x.rc !== 'Pisqui') || (x.rD === 'Ucayali' && x.dU > 10) || (x.rD === 'Pisqui' && x.dP > 5));
  return `<div class="card s5 fadein"><h3>Río o cuerpo de agua mencionado en la dirección <small>Listado PAE + ESCALE</small></h3>${bars(count(r, 'rD'), n, l => l === 'Pisqui' ? 'var(--pis)' : l.includes('Ucayali') ? 'var(--uca)' : l.startsWith('Sin') ? 'var(--ref)' : '#8b5cf6')}</div>` +
    `<div class="card s7 fadein"><h3>Dirección vs. río más cercano</h3>${xtab(r, 'rD', 'rc', count(r, 'rD').map(x => x[0]), ['Ucayali', 'Pisqui'])}<p class="note">Una IE cuya dirección dice “Río Tamaya” o “Río Urubamba” puede quedar más cerca del Ucayali y aun así pertenecer a la cuenca de ese afluente: la distancia mide cercanía al cauce, no la vertiente hidrográfica.</p></div>` +
    `<div class="card s12 fadein"><h3>Direcciones que no calzan con la ubicación <small>${fmt(alert.length)} casos: dice Pisqui pero está lejos del Pisqui, o dice Ucayali y está a más de 10 km</small></h3>${table('tAl', [['cm', 'Código'], ['ie', 'IE'], ['cp', 'Centro poblado'], ['dirL', 'Dirección (Listado PAE)'], ['dirE', 'Dirección (ESCALE)'], ['rD', 'Río en dirección'], ['dU', 'Dist. Ucayali', 1, x => x.dU, x => km(x.dU)], ['dP', 'Dist. Pisqui', 1, x => x.dP, x => km(x.dP)]], alert, {sort: 'dU'})}</div>` +
    `<div class="card s12 fadein"><h3>Todas las direcciones</h3>${table('tDirs', [['cm', 'Código'], ['an', 'Anexo'], ['ie', 'IE'], ['cp', 'Centro poblado'], ['com', 'Comunidad (UEAN)'], ['dirL', 'Dirección (Listado PAE)'], ['dirE', 'Dirección (ESCALE)'], ['loc', 'Localidad (ESCALE)'], ['rD', 'Río en dirección']], r, {page: 50, sort: 'cp', asc: true})}</div>`;
}

function vQA() {
  const r = ROWS, d = r.filter(x => x.coh === 'Discrepa'), dc = r.filter(x => x.dce > 1), ina = r.filter(x => x.est !== 'Activo' && (x.udpc || x.uean)), noE = r.filter(x => x.est === 'No figura en padrón');
  return `<div class="card kpi s3" style="--c:var(--bad)"><div class="l">Río declarado ≠ río cercano</div><div class="v">${fmt(d.length)}</div><div class="d">IIEE con etiqueta a corregir</div></div>` +
    `<div class="card kpi s3" style="--c:var(--warn)"><div class="l">Coordenadas PAE ≠ ESCALE</div><div class="v">${fmt(dc.length)}</div><div class="d">diferencia mayor a 1 km</div></div>` +
    `<div class="card kpi s3" style="--c:var(--a)"><div class="l">Inactivas en ESCALE</div><div class="v">${fmt(ina.length)}</div><div class="d">dentro de UDPC o UEAN</div></div>` +
    `<div class="card kpi s3" style="--c:var(--ref)"><div class="l">No figuran en el padrón</div><div class="v">${fmt(noE.length)}</div><div class="d">padrón ESCALE 03/12/2026</div></div>` +
    `<div class="card s12 fadein"><h3>IIEE cuyo río declarado no coincide con su ubicación</h3>${table('tDis', [['cm', 'Código'], ['ie', 'IE'], ['niv', 'Nivel'], ['cp', 'Centro poblado'], ['dirL', 'Dirección'], ['rDecl', 'Declarado', 0, x => x.rDecl, x => tagR(x.rDecl)], ['rc', 'Más cercano', 0, x => x.rc, x => tagR(x.rc)], ['dU', 'Dist. Ucayali', 1, x => x.dU, x => km(x.dU)], ['dP', 'Dist. Pisqui', 1, x => x.dP, x => km(x.dP)], ['capa', 'Capa', 0, x => x.capa, tagL]], d, {sort: 'dU'})}
      <p class="note">Patrón común: la dirección solo repite el nombre del centro poblado (no dice “Río Pisqui”), por lo que la IE quedó por defecto en “Ucayali”. Las coordenadas y el código de centro poblado coinciden con otras IIEE del mismo CP clasificadas como Pisqui.</p></div>` +
    `<div class="card s6 fadein"><h3>Coordenadas que difieren entre Listado PAE y ESCALE</h3>${table('tDc', [['cm', 'Código'], ['cp', 'Centro poblado'], ['dce', 'Diferencia (km)', 1, x => x.dce, x => km(x.dce)]], dc, {sort: 'dce'})}</div>` +
    `<div class="card s6 fadein"><h3>IIEE de las capas inactivas o sin registro en ESCALE</h3>${table('tIna', [['cm', 'Código'], ['ie', 'IE'], ['cp', 'Centro poblado'], ['est', 'Estado'], ['capa', 'Capa', 0, x => x.capa, tagL]], [...ina])}</div>`;
}

function vTab() {
  return `<div class="card s12 fadein"><h3>Base de datos integrada <small>${fmt(ROWS.length)} IIEE · clic en una fila para verla en el mapa · los filtros de arriba aplican aquí</small></h3>${table('tAll', [
    ['cm', 'Código'], ['an', 'Anexo'], ['ie', 'IE'], ['niv', 'Nivel'], ['prov', 'Provincia'], ['dist', 'Distrito'], ['cp', 'Centro poblado'], ['com', 'Comunidad (UEAN)'], ['dirL', 'Dirección'],
    ['lat', 'Latitud', 1], ['lon', 'Longitud', 1], ['capa', 'Capa', 0, x => x.capa, tagL], ['rDecl', 'Río declarado', 0, x => x.rDecl, x => tagR(x.rDecl)],
    ['rc', 'Río cercano', 0, x => x.rc, x => tagR(x.rc)], ['dU', 'Dist. Ucayali (km)', 1, x => x.dU, x => km(x.dU)], ['dP', 'Dist. Pisqui (km)', 1, x => x.dP, x => km(x.dP)],
    ['mg', 'Margen'], ['rD', 'Río en dirección'], ['coh', 'Coherencia', 0, x => x.coh, x => tagC(x.coh)], ['est', 'ESCALE'], ['usu', 'Usuarios 2026 II', 1], ['cap', 'Capacitados CAE', 1]], ROWS, {page: 60, sort: 'dU', asc: true})}</div>`;
}

function vMet() {
  const M = DATA.meta.fuentes;
  return `<div class="card s12 prose fadein"><h3>Cómo se construyó esta base</h3>
  <h4>1. Capas</h4><ul><li><b>UDPC (${fmt(R.filter(r => r.udpc).length)} IIEE):</b> ${esc(M.udpc)}.</li><li><b>UEAN (${fmt(R.filter(r => r.uean).length)} IIEE):</b> ${esc(M.uean)}.</li><li><b>Referencia (${fmt(R.filter(r => r.ref).length)} IIEE):</b> ${esc(M.ref)}.</li></ul>
  <p>Las tres se unen por <b>código modular y anexo</b>; una IE puede pertenecer a más de una capa.</p>
  <h4>2. Direcciones y coordenadas</h4><p>Se tomó la dirección y la latitud y longitud del Listado PAE 2026 II y, para contrastar, la dirección, la localidad y las coordenadas del ${esc(M.escale)}. Las coordenadas de ambas fuentes coinciden en ${pc(R.filter(r => r.dce != null && r.dce <= 1).length, R.filter(r => r.dce != null).length)} de los casos (diferencia ≤ 1 km). De la dirección se extrae el río o cuerpo de agua mencionado (Pisqui, Ucayali, Tamaya, Urubamba, quebradas, lagos, cochas…).</p>
  <h4>3. Ríos</h4><ul><li><b>Ucayali:</b> ${esc(M.ucayali)}.</li><li><b>Pisqui:</b> ${esc(M.pisqui)} (confluencia aprox. ${RIOS.confluencia[0].toFixed(3)}, ${RIOS.confluencia[1].toFixed(3)}).</li></ul>
  <h4>4. Distancias y clasificación</h4><p>Para cada IE se calcula la distancia más corta (km) a cada cauce en proyección UTM 18S, el <b>río más cercano</b>, la <b>margen</b> del Ucayali (según el sentido de la corriente) y la <b>coherencia</b>: si el río declarado por UDPC o UEAN coincide con el río más cercano.</p>
  <h4>5. Alcances y límites</h4><ul><li>El trazo del Ucayali está generalizado (escala 1:10 millones): en promedio queda a unos 2 a 3 km de las IIEE ribereñas, por los meandros. Conviene leer las distancias en bandas (≤ 1, 1–5, 5–10 km) y no como valores exactos.</li><li>El trazo del Pisqui se reconstruyó uniendo las IIEE ribereñas georreferenciadas; sirve para distinguir el valle del Pisqui del cauce principal, no como cartografía oficial.</li><li>La cercanía a un cauce no equivale a la vertiente hidrográfica: el Pisqui es afluente del Ucayali, por lo que toda su subcuenca forma parte de la cuenca del Ucayali. La etiqueta “Pisqui” identifica esa subcuenca.</li><li>Para una delimitación oficial de vertientes, cruzar con las unidades hidrográficas de la ANA (Pfafstetter).</li></ul>
  <h4>Archivos</h4><p><code>data.js</code> alimenta la página. En la carpeta <code>datos/</code> están la base completa en CSV, Excel y GeoJSON (con los trazos de ambos ríos) para QGIS o ArcGIS.</p></div>`;
}

/* ---------- mapa ---------- */
let MAP, mk = [], LG, BUF, NEAR, base;
const COLOR_BY = {
  capa: {t: 'Capa', cats: ['UDPC y UEAN', 'Solo UDPC', 'Solo UEAN', 'CCNN Listado 2026 II (sin capa)'], cols: ['#be185d', '#7c3aed', '#ea580c', '#94a3b8'], f: r => r.capa},
  rc: {t: 'Río más cercano', cats: ['Ucayali', 'Pisqui'], cols: ['#2563eb', '#0d9488'], f: r => r.rc},
  rDecl: {t: 'Río declarado', cats: ['Ucayali', 'Pisqui', 'Sin río declarado'], cols: ['#2563eb', '#0d9488', '#94a3b8'], f: r => r.rDecl},
  coh: {t: 'Coherencia', cats: ['Coherente', 'Discrepa', 'Sin río declarado'], cols: ['#059669', '#e11d48', '#94a3b8'], f: r => r.coh},
  bd: {t: 'Distancia al río más cercano', cats: BANDS, cols: BAND_C, f: r => r.bd},
  mg: {t: 'Margen del Ucayali', cats: ['Izquierda', 'Derecha'], cols: ['#9333ea', '#0891b2'], f: r => r.mg}
};
let CB = 'capa', SHOW = {buf: 1, lbl: 1};
function initMap() {
  if (MAP) return;
  if (!window.L) { $('#map').innerHTML = '<div class="empty">No se pudo cargar Leaflet (revisa la conexión a internet).</div>'; return; }
  MAP = L.map('map', {preferCanvas: true, zoomControl: true}).setView([-8.2, -74.8], 7);
  const T = {
    'Claro (CARTO)': L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {attribution: '© OpenStreetMap © CARTO', maxZoom: 19}),
    'Satélite (Esri)': L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {attribution: 'Esri, Maxar, Earthstar', maxZoom: 19}),
    'OpenStreetMap': L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {attribution: '© OpenStreetMap', maxZoom: 19}),
    'Oscuro (CARTO)': L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {attribution: '© OpenStreetMap © CARTO', maxZoom: 19})
  };
  base = T[document.documentElement.dataset.theme === 'dark' ? 'Oscuro (CARTO)' : 'Claro (CARTO)'].addTo(MAP);
  const ll = c => c.map(p => [p[1], p[0]]);
  const rU = L.layerGroup([L.polyline(ll(RIOS.ucayali), {color: '#fff', weight: 9, opacity: .7}), L.polyline(ll(RIOS.ucayali), {color: '#2563eb', weight: 5, opacity: .9})]).addTo(MAP);
  const rP = L.layerGroup([L.polyline(ll(RIOS.pisqui), {color: '#fff', weight: 7, opacity: .7}), L.polyline(ll(RIOS.pisqui), {color: '#0d9488', weight: 4, dashArray: '9 6'})]).addTo(MAP);
  L.marker([RIOS.confluencia[0], RIOS.confluencia[1]], {icon: L.divIcon({className: '', html: '<div style="width:12px;height:12px;border-radius:50%;background:#0d9488;border:3px solid #fff;box-shadow:0 0 0 2px #2563eb"></div>', iconSize: [12, 12]})})
    .bindTooltip('Confluencia Pisqui – Ucayali (aprox.)').addTo(rP);
  const lu = RIOS.ucayali[Math.floor(RIOS.ucayali.length * .62)], lp = RIOS.pisqui[Math.floor(RIOS.pisqui.length * .3)];
  LG = L.layerGroup([L.tooltip({permanent: true, direction: 'right', className: 'rlbl'}).setLatLng([lu[1], lu[0]]).setContent('<span style="color:#2563eb">Río Ucayali</span>'),
    L.tooltip({permanent: true, direction: 'left', className: 'rlbl'}).setLatLng([lp[1], lp[0]]).setContent('<span style="color:#0d9488">Río Pisqui</span>')]).addTo(MAP);
  BUF = L.layerGroup().addTo(MAP); NEAR = L.layerGroup().addTo(MAP);
  L.control.layers(T, {'Río Ucayali': rU, 'Río Pisqui (trazo aprox.)': rP, 'Radios de distancia': BUF, 'Etiquetas de ríos': LG}, {collapsed: true}).addTo(MAP);
  L.control.scale({imperial: false}).addTo(MAP);
  MAP.on('click', () => NEAR.clearLayers());
}
function drawBuffers() {
  if (!MAP) return; BUF.clearLayers();
  if (!window.turf) return;
  const add = (c, km, col) => { try { const b = turf.buffer(turf.lineString(c), km, {units: 'kilometers'}); L.geoJSON(b, {style: {color: col, weight: 1, fillColor: col, fillOpacity: .1, dashArray: '4 4'}, interactive: false}).addTo(BUF); } catch (e) {} };
  if (F.maxU < MAXU && F.maxU > 0) add(RIOS.ucayali, F.maxU, '#2563eb');
  if (F.maxP < MAXP && F.maxP > 0) add(RIOS.pisqui, F.maxP, '#0d9488');
}
function drawMarkers(fit) {
  if (!MAP) return;
  mk.forEach(m => m.remove()); mk = [];
  const cb = COLOR_BY[CB], cmap = Object.fromEntries(cb.cats.map((c, i) => [c, cb.cols[i]]));
  const rs = [...ROWS].sort((a, b) => (b.ref && !b.udpc && !b.uean) - (a.ref && !a.udpc && !a.uean));
  rs.forEach(r => { if (r.lat == null) return;
    const ctx = r.ref && !r.udpc && !r.uean;
    const m = L.circleMarker([r.lat, r.lon], {radius: ctx ? 4 : 6.5, color: r.coh === 'Discrepa' ? '#e11d48' : '#fff', weight: r.coh === 'Discrepa' ? 2.5 : 1.3, fillColor: cmap[cb.f(r)] || '#94a3b8', fillOpacity: ctx ? .55 : .92});
    m.bindTooltip(`<b>${esc(r.cp)}</b> · ${esc(r.ie)}<br>${esc(r.niv)} · Ucayali ${km(r.dU)} km · Pisqui ${km(r.dP)} km`, {direction: 'top'});
    m.on('click', e => { L.DomEvent.stopPropagation(e); focus(r); });
    m.addTo(MAP); mk.push(m); });
  if (fit && mk.length) MAP.fitBounds(L.featureGroup(mk).getBounds().pad(.08), {maxZoom: 12});
  panel();
}
function panel(sel) {
  const cb = COLOR_BY[CB], cnt = {}; ROWS.forEach(r => { const v = cb.f(r); cnt[v] = (cnt[v] || 0) + 1; });
  $('#mapPanel').innerHTML = `<h4>Colorear por</h4><select id="cb">${Object.entries(COLOR_BY).map(([k, v]) => `<option value="${k}" ${k === CB ? 'selected' : ''}>${v.t}</option>`).join('')}</select>
    <h4>Leyenda</h4><div class="legend">${cb.cats.map((c, i) => `<div><i style="background:${cb.cols[i]}"></i>${esc(c)}<span class="n">${fmt(cnt[c] || 0)}</span></div>`).join('')}
      <div><i style="background:#fff;border-color:#e11d48;box-shadow:0 0 0 1px #e11d48"></i>Borde rojo: río discrepante</div>
      <div><em style="border-color:#2563eb"></em>Río Ucayali</div><div><em class="dash" style="border-color:#0d9488"></em>Río Pisqui (trazo aprox.)</div></div>
    <h4>Acciones</h4><div class="opt"><button class="btn sm" id="fitB">⤢ Encuadrar lo filtrado</button></div>
    <p class="note">Mueve los deslizadores de distancia en “Filtros avanzados” para dibujar el radio alrededor de cada río y quedarte solo con las IIEE dentro de él.</p>
    <div class="ficha" id="ficha">${sel ? ficha(sel) : '<h4>Ficha</h4><p class="note">Haz clic en una IE del mapa o de cualquier tabla para ver su ficha y la línea más corta a cada río.</p>'}</div>`;
  $('#cb').onchange = e => { CB = e.target.value; drawMarkers(); };
  $('#fitB').onclick = () => mk.length && MAP.fitBounds(L.featureGroup(mk).getBounds().pad(.08), {maxZoom: 12});
}
function ficha(r) {
  const g = `https://www.google.com/maps?q=${r.lat},${r.lon}`;
  return `<h4>Ficha de la IE</h4><h5>${esc(r.ie)} <small style="color:var(--mut)">${esc(r.cm)}-${esc(r.an)}</small></h5><div>${tagL(r)} ${tagC(r.coh)}</div>
   <div class="dd"><div><small>Ucayali</small><b style="color:var(--uca)">${km(r.dU)} km</b></div><div><small>Pisqui</small><b style="color:var(--pis)">${km(r.dP)} km</b></div></div>
   <div class="kv"><span>Nivel</span><b>${esc(r.niv)}</b><span>Ubicación</span><b>${esc(r.dist)}, ${esc(r.prov)} (${esc(r.dep)})</b><span>Centro poblado</span><b>${esc(r.cp)}</b>
   ${r.com ? `<span>Comunidad (UEAN)</span><b>${esc(r.com)}</b>` : ''}<span>Dirección PAE</span><b>${esc(r.dirL || '—')}</b><span>Dirección ESCALE</span><b>${esc(r.dirE || '—')}</b>
   <span>Río en dirección</span><b>${esc(r.rD)}</b><span>Río declarado</span><b>${tagR(r.rDecl)}</b><span>Río más cercano</span><b>${tagR(r.rc)} · margen ${esc(r.mg.toLowerCase())}</b>
   <span>Coordenadas</span><b>${r.lat}, ${r.lon}</b><span>Estado ESCALE</span><b>${esc(r.est)}</b>
   ${r.usu ? `<span>Usuarios 2026 II</span><b>${fmt(r.usu)}</b>` : ''}${r.uean ? `<span>Capacitados CAE</span><b>${fmt(r.cap)}</b>` : ''}${r.item ? `<span>Ítem</span><b>${esc(r.item)}</b>` : ''}</div>
   <div class="opt" style="margin-top:10px"><a class="btn sm" href="${g}" target="_blank" rel="noopener" style="text-align:center;text-decoration:none">Abrir en Google Maps ↗</a></div>`;
}
function focus(r) {
  if (!MAP) return;
  NEAR.clearLayers();
  if (window.turf && r.lat != null) {
    const p = turf.point([r.lon, r.lat]);
    [[RIOS.ucayali, '#2563eb'], [RIOS.pisqui, '#0d9488']].forEach(([c, col]) => {
      const n = turf.nearestPointOnLine(turf.lineString(c), p, {units: 'kilometers'}), q = n.geometry.coordinates;
      L.polyline([[r.lat, r.lon], [q[1], q[0]]], {color: col, weight: 2.5, dashArray: '5 5'}).addTo(NEAR);
      L.circleMarker([q[1], q[0]], {radius: 4, color: col, fillColor: '#fff', fillOpacity: 1, weight: 2}).addTo(NEAR)
        .bindTooltip(f1(n.properties.dist) + ' km', {permanent: true, className: 'dlbl', direction: 'right'});
    });
  }
  L.circleMarker([r.lat, r.lon], {radius: 13, color: '#f59e0b', weight: 3, fill: false}).addTo(NEAR);
  L.popup({offset: [0, -6]}).setLatLng([r.lat, r.lon]).setContent(`<b>${esc(r.ie)}</b><br>${esc(r.cp)} · ${esc(r.dist)}<br>Ucayali <b>${km(r.dU)} km</b> · Pisqui <b>${km(r.dP)} km</b>`).openOn(MAP);
  panel(r);
}
function goTo(i) {
  const r = R[i]; show('map');
  setTimeout(() => { MAP.invalidateSize(); MAP.setView([r.lat, r.lon], 12); focus(r); }, 60);
}

/* ---------- navegación y render ---------- */
function show(t) {
  tab = t; $$('#nav button').forEach(b => b.classList.toggle('on', b.dataset.t === t)); $('#ttl').textContent = TT[t];
  const m = t === 'map'; $('#mapView').hidden = !m; $('#out').hidden = m;
  if (m) { initMap(); setTimeout(() => { MAP && MAP.invalidateSize(); drawBuffers(); drawMarkers(!show.fitted); show.fitted = 1; }, 30); }
  else render();
  window.scrollTo({top: 0});
}
function render() {
  if (tab === 'map') { drawBuffers(); drawMarkers(); return; }
  const V = {res: vRes, cap: vCap, dis: vDis, dir: vDir, qa: vQA, tab: vTab, met: vMet};
  $('#out').innerHTML = V[tab]();
  bindTables();
  $$('td[data-xa]').forEach(td => td.onclick = () => { F[td.dataset.xa] = td.dataset.xv; F[td.dataset.xb] = td.dataset.xw; update(); toast('Filtro aplicado desde la tabla cruzada'); });
}
function update() {
  filt(); refreshOptions(); chips();
  const lay = LAYERS.filter(([k]) => F.lay[k]).map(([, t]) => t).join(' + ') || 'ninguna capa';
  $('#meta').innerHTML = `<b>${fmt(ROWS.length)}</b> IIEE de <b>${fmt(R.length)}</b> · capas: ${esc(lay)}`;
  render();
}
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2200); }

/* ---------- exportación ---------- */
const XCOLS = [['cm', 'COD_MODULAR'], ['an', 'ANEXO'], ['ie', 'NOMBRE_IE'], ['niv', 'NIVEL'], ['dep', 'DEPARTAMENTO'], ['prov', 'PROVINCIA'], ['dist', 'DISTRITO'], ['cp', 'CENTRO_POBLADO'], ['com', 'COMUNIDAD_NATIVA_UEAN'],
  ['dirL', 'DIRECCION_LISTADO_PAE'], ['dirE', 'DIRECCION_ESCALE'], ['loc', 'LOCALIDAD_ESCALE'], ['est', 'ESTADO_ESCALE'], ['lat', 'LATITUD'], ['lon', 'LONGITUD'], ['dce', 'DIF_COORD_PAE_ESCALE_KM'],
  ['udpc', 'CAPA_UDPC'], ['uean', 'CAPA_UEAN'], ['ref', 'CCNN_LISTADO_2026_II'], ['rU', 'RIO_DECLARADO_UDPC'], ['rE', 'RIO_DECLARADO_UEAN'], ['rD', 'RIO_EN_DIRECCION'],
  ['dU', 'DIST_UCAYALI_KM'], ['dP', 'DIST_PISQUI_KM'], ['rc', 'RIO_MAS_CERCANO'], ['bd', 'BANDA_DISTANCIA'], ['mg', 'MARGEN_UCAYALI'], ['coh', 'COHERENCIA'], ['cap', 'CAE_CAPACITADOS'], ['usu', 'USUARIOS_2026_II'], ['item', 'ITEM'], ['forma', 'FORMA_ATENCION']];
const rowsX = () => ROWS.map(r => Object.fromEntries(XCOLS.map(([k, h]) => [h, r[k] ?? ''])));
function dl(name, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
const stamp = () => new Date().toISOString().slice(0, 10);
const ACT = {
  csv: () => { const rs = rowsX(), h = XCOLS.map(c => c[1]); const q = v => /[",;\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : v;
    dl(`iiee_pisqui_ucayali_${stamp()}.csv`, new Blob(['\ufeff' + [h.join(','), ...rs.map(r => h.map(k => q(r[k])).join(','))].join('\n')], {type: 'text/csv;charset=utf-8'})); },
  xls: () => { if (!window.XLSX) return toast('No se pudo cargar la librería de Excel'); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rowsX()), 'IIEE'); XLSX.writeFile(wb, `iiee_pisqui_ucayali_${stamp()}.xlsx`); },
  geo: () => { const fc = {type: 'FeatureCollection', features: rowsX().filter(r => r.LATITUD !== '').map(p => ({type: 'Feature', geometry: {type: 'Point', coordinates: [p.LONGITUD, p.LATITUD]}, properties: p}))
      .concat([{type: 'Feature', geometry: {type: 'LineString', coordinates: RIOS.ucayali}, properties: {rio: 'Ucayali'}}, {type: 'Feature', geometry: {type: 'LineString', coordinates: RIOS.pisqui}, properties: {rio: 'Pisqui (aprox.)'}}])};
    dl(`iiee_pisqui_ucayali_${stamp()}.geojson`, new Blob([JSON.stringify(fc)], {type: 'application/geo+json'})); },
  pdf: () => window.print()
};

/* ---------- arranque ---------- */
function theme(t) { document.documentElement.dataset.theme = t; try { localStorage.setItem('vt-theme', t); } catch (e) {} }
(function init() {
  let t = 'light'; try { t = localStorage.getItem('vt-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); } catch (e) {}
  theme(t);
  $('#theme').onclick = () => theme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  $$('#nav button').forEach(b => b.onclick = () => show(b.dataset.t));
  $$('[data-x]').forEach(b => b.onclick = () => { ACT[b.dataset.x](); if (b.dataset.x !== 'pdf') toast(`Descargando ${fmt(ROWS.length)} IIEE filtradas`); });
  $('#sideFoot').innerHTML = `Base integrada: <b>${fmt(R.length)}</b> IIEE<br>Actualizado: ${DATA.meta.generado}<br>SIC · UDPC · PAE`;
  buildControls(); update();
})();
