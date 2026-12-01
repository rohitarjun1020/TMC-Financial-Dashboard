/* "FY27 Outlook" (accrual P&L, rolling forecast) and "3-Year Plan" (investor view) pages.
   Each page reads ONE generated data file only: assets/outlook-data.js (TMC_OUTLOOK, from the Integrated
   P&L workbook) and assets/plan-data.js (TMC_PLAN, from the 3-year projections workbook). Every figure
   shown is a workbook value or a plain sum / ratio of workbook values; nothing is typed in here. */
(function (root) {
  'use strict';

  function create(H) {
    const { esc, icon, CH, tableToggle, store, mShort, mLong } = H;
    const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];

    /* ---------- number formats ---------- */
    const grp = (n, dp) => n.toLocaleString('en-IN', { minimumFractionDigits: dp, maximumFractionDigits: dp });
    const money = v => { // headline: lakh below 1 crore, crore above
      if (v == null || isNaN(v)) return '—';
      const a = Math.abs(v), s = a >= 1e7 ? '₹' + (a / 1e7).toFixed(2) + ' Cr' : '₹' + (a / 1e5).toFixed(2) + 'L';
      return v < 0 ? '(' + s + ')' : s;
    };
    const lk = (v, dp) => { if (v == null || isNaN(v)) return '—'; const s = grp(Math.abs(v) / 1e5, dp == null ? 2 : dp); return Math.round(Math.abs(v) / 10 ** (5 - (dp == null ? 2 : dp))) === 0 ? '–' : (v < 0 ? '(' + s + ')' : s); };
    const full = v => { if (v == null || isNaN(v)) return '—'; const r = Math.round(Math.abs(v)); if (!r) return '–'; const s = r.toLocaleString('en-IN'); return v < 0 ? '(' + s + ')' : s; };
    const pc = (v, dp) => (v == null || isNaN(v) || !isFinite(v)) ? '—' : (v < 0 ? '(' + (Math.abs(v) * 100).toFixed(dp == null ? 1 : dp) + '%)' : (v * 100).toFixed(dp == null ? 1 : dp) + '%');
    const negC = v => (v < -0.004 ? ' neg' : '');
    const ax = v => { const a = Math.abs(v); return a >= 1e7 ? (a / 1e7).toFixed(a % 1e7 ? 1 : 0) + 'Cr' : (a / 1e5 % 1 ? (a / 1e5).toFixed(1) : (a / 1e5).toFixed(0)) + 'L'; };
    const axS = v => (v < 0 ? '−' : '') + ax(v);
    const FYL = f => { const y = +String(f).replace(/\D/g, ''); return `FY 20${y - 1}-${y}`; };
    const FYS = f => 'FY' + String(f).replace(/\D/g, '');
    const KEEP = /^(EBITDA|SG&A|RTD|B2B|CCT|PAT|MIS|S&M|G&A|TMC|POS|FY)$/;
    const sentence = l => l === l.toUpperCase() ? l.toLowerCase().replace(/\S+/g, w => KEEP.test(w.toUpperCase()) ? w.toUpperCase() : w).replace(/^./, c => c.toUpperCase()) : l;

    function field(label, value, sub, o) {
      o = o || {};
      return `<div class="field ${o.lead ? 'lead' : ''}"><label>${esc(label)}</label><span class="v${negC(o.raw != null ? o.raw : value)} ${o.text ? 'txt' : ''}">${esc(o.text || money(value))}</span>${sub ? `<small>${sub}</small>` : ''}</div>`;
    }
    function seg(items, cur, attr) {
      return `<div class="seg" role="group">${items.map(([k, l, c]) => `<button type="button" data-${attr}="${esc(k)}" aria-pressed="${String(k) === String(cur)}">${c ? `<i class="key" style="background:var(${c})"></i>` : ''}${esc(l)}</button>`).join('')}</div>`;
    }
    const legend = items => `<div class="legend">${items.map(([l, c, box]) => `<span><i class="${box === false ? '' : 'box'}" style="background:var(${c})"></i>${esc(l)}</span>`).join('')}</div>`;
    const statusName = s => ({ actual: 'Actual', forecast: 'Forecast', progress: 'In progress' }[s] || s);

    /* wide statement table: sticky first column, month columns scroll */
    function statement(cols, rows, o) {
      o = o || {};
      return `<div class="tbl-wrap wide"><table class="t st">${o.caption ? `<caption class="sr">${esc(o.caption)}</caption>` : ''}<thead>${o.tags ? `<tr class="tags"><th></th>${o.tags.map(t => `<th class="n">${t ? `<span class="tag ${t.toLowerCase()}">${esc(t)}</span>` : ''}</th>`).join('')}</tr>` : ''}<tr><th scope="col">${esc(cols[0])}</th>${cols.slice(1).map((c, i) => `<th scope="col" class="n${o.sep && o.sep.includes(i) ? ' sep' : ''}">${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr class="${r.cls || ''}"><th scope="row">${esc(r.l)}</th>${r.c.map((c, i) => `<td class="n${o.sep && o.sep.includes(i) ? ' sep' : ''}${c.neg ? ' neg' : ''}">${c.t}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    }

    /* ======================================================================================
       FY27 OUTLOOK  (TMC_OUTLOOK)
       ====================================================================================== */
    const O = root.TMC_OUTLOOK;
    const LV = ['none', 'high', 'med', 'all'];
    const LVL = { none: 'No pipeline', high: 'Highly Likely', med: '+ Medium Likely', all: '+ Low Likely' };
    const SCN = { none: 'Base', high: 'Scenario 1', med: 'Scenario 2', all: 'Scenario 3' };
    const SCOL = { none: '--s-none', high: '--s-high', med: '--s-med', all: '--s-all' };
    const SO = O ? { b: O.saved[0], r: O.saved[1], split: O.saved[0] !== O.saved[1], unit: store.get('olUnit', 'L'), metric: 'ebitda' } : null;

    function OL() {
      const by = {};
      O.lines.forEach(l => { if (!l.v) return; const k = (l.sec === 'split' ? 'split:' : '') + l.l.toLowerCase(); if (!by[k]) by[k] = l; });
      const need = k => { if (!by[k]) throw new Error('Outlook data: line "' + k + '" missing'); return by[k]; };
      const v = (k, b, r) => { const l = typeof k === 'string' ? need(k) : k; return l.v.length > 1 ? l.v[b * 4 + r] : l.v[0]; };
      return { by, need, v };
    }

    function renderOutlook(p) {
      if (!O) { p.innerHTML = '<p class="lede">The FY27 Outlook data file is missing.</p>'; return; }
      const X = OL(), b = SO.b, r = SO.r, V = k => X.v(k, b, r);
      const ci = O.months.indexOf(O.cutoff), nM = O.months.length;
      const rev = V('revenue from operations'), cm = V('contribution margin'), gp = V('gross profit'), eb = V('ebitda'), pat = V('profit / (loss) after tax');
      const FY = 12, YTD = 13, FC = 14;
      const lastAct = O.months[ci], firstFc = O.months[ci + 1], lastM = O.months[nM - 1];
      const scenTxt = b === r ? `${SCN[LV[b]]} (${b ? 'B2B and RTD pipeline: ' + LVL[LV[b]].replace('+ ', 'up to ') : 'confirmed business only'})` : `B2B pipeline ${LVL[LV[b]].replace('+ ', 'up to ')}, RTD pipeline ${LVL[LV[r]].replace('+ ', 'up to ')}`;
      const fyName = 'FY 2026-27';
      const lead = b === r ? (b ? `On ${SCN[LV[b]]} (B2B and RTD pipeline ${LVL[LV[b]].replace('+ ', 'up to ')})` : 'On confirmed business only, with no pipeline') : `With B2B pipeline ${LVL[LV[b]].replace('+ ', 'up to ')} and RTD pipeline ${LVL[LV[r]].replace('+ ', 'up to ')}`;
      const verdict = `${esc(lead)}, ${fyName} revenue is <strong>${esc(money(rev[FY]))}</strong> and EBITDA is <strong class="${negC(eb[FY])}">${esc(money(eb[FY]))}</strong>, an EBITDA margin of ${esc(pc(eb[FY] / rev[FY]))}. ${mShort(O.months[0])}–${mShort(lastAct)} actual EBITDA was ${esc(money(eb[YTD]))}; the ${mShort(firstFc)}–${mShort(lastM)} forecast adds ${esc(money(eb[FC]))}.`;
      const optSel = (k, cur) => `<select data-k="${k}" aria-label="${k === 'b' ? 'B2B pipeline' : 'RTD pipeline'}">${(k === 'b' ? O.optsB2B : O.optsRTD).map((o, i) => `<option value="${i}" ${i === cur ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;

      p.innerHTML = `
      <div class="toolbar">
        <div class="seg" role="group" aria-label="Pipeline scenario">${LV.map((k, i) => `<button type="button" class="two" data-lv="${i}" aria-pressed="${!SO.split && b === i && r === i}" title="${esc(O.optsB2B[i] + ' · ' + O.optsRTD[i])}"><i class="key" style="background:var(${SCOL[k]})"></i><span>${esc(SCN[k])}<small>${esc(LVL[k])}</small></span></button>`).join('')}</div>
        <button type="button" class="switch" role="switch" aria-checked="${SO.split}" id="ol-split"><i></i>Set B2B and RTD separately</button>
        <span id="ol-sel" style="display:${SO.split ? 'inline-flex' : 'none'};gap:10px;flex-wrap:wrap"><label>B2B pipeline${optSel('b', b)}</label><label>RTD pipeline${optSel('r', r)}</label></span>
      </div>
      <section class="dp" aria-labelledby="h-ol">
        <div class="dp-head"><div><h1 class="title" id="h-ol">FY27 Outlook</h1><span class="dp-meta">Profit &amp; loss · accrual basis · actuals ${esc(mShort(O.months[0]))} – ${esc(mShort(lastAct))}, forecast ${esc(mShort(firstFc))} – ${esc(mShort(lastM))}</span></div>
          <span class="dp-proof">${icon('check')}Ties to ${esc(O.source)} · all workbook checks read 0 in every scenario</span></div>
        <p class="verdict">${verdict}</p>
        <div class="fields" style="--cols:5">
          ${field('Revenue · ' + fyName, rev[FY], esc(`${money(rev[YTD])} actual · ${money(rev[FC])} forecast`), { lead: true })}
          ${field('Contribution margin', cm[FY], esc(`${pc(cm[FY] / rev[FY])} of revenue, after direct costs`))}
          ${field('Gross profit', gp[FY], esc(`${pc(gp[FY] / rev[FY])} margin, after operations staff`))}
          ${field('EBITDA', eb[FY], esc(`${pc(eb[FY] / rev[FY])} of revenue`))}
          ${field('Profit after tax', pat[FY], esc(`${pc(pat[FY] / rev[FY])} of revenue`))}
        </div>
      </section>
      <div class="note-line">${icon('info')}<span><b>Accrual basis:</b> revenue is spread over the months a course runs, and costs sit in the month they relate to, so this differs from the Cash flow pages, which follow the bank. Pipeline deals are counted at 100% of their value; the Cash flow pages weight them by likelihood instead.</span></div>
      <section class="panel"><div class="panel-h"><div><h2 class="h2">Revenue by month</h2><p>Actual to ${esc(mLong(lastAct))}, forecast after. Pipeline shows only when a scenario includes it.</p></div>
        ${legend([['B2B language training', '--st-1'], ['CCT videos project', '--st-2'], ['RTD', '--st-3'], ['Pipeline (B2B + RTD)', '--st-4']])}</div><div id="ol-rev"></div></section>
      <div class="grid g-2e">
        <section class="panel"><div class="panel-h"><div><h2 class="h2">EBITDA by month</h2><p>Profit above the line, loss below</p></div>${legend([['Profit', '--pos'], ['Loss', '--neg']])}</div><div id="ol-eb"></div></section>
        <section class="panel"><div class="panel-h"><div><h2 class="h2">Every pipeline combination</h2><p>${fyName}, ₹ lakh. Pick a cell to see that scenario.</p></div>
          ${seg([['revenue', 'Revenue'], ['ebitda', 'EBITDA'], ['pat', 'PAT']], SO.metric, 'm')}</div><div id="ol-grid"></div></section>
      </div>
      <section class="panel"><div class="panel-h"><div><h2 class="h2">Statement of profit &amp; loss</h2><p>${esc(fyName)} by month · ${esc(scenTxt)}</p></div>
        ${seg([['L', '₹ lakh'], ['full', '₹ in full']], SO.unit, 'u')}</div><div id="ol-st"></div></section>
      <section class="panel"><details class="method"><summary><h2 class="h2">How this forecast is built</h2><span>Sources and method, as written in the workbook</span></summary><div id="ol-notes"></div></details></section>`;

      CH.guilloche($('.dp', p));
      const rerender = () => { renderOutlook(p); };
      $$('[data-lv]', p).forEach(x => x.addEventListener('click', () => { SO.b = SO.r = +x.dataset.lv; SO.split = false; rerender(); }));
      $('#ol-split', p).addEventListener('click', () => { SO.split = !SO.split; rerender(); });
      $$('#ol-sel select', p).forEach(s => s.addEventListener('change', () => { SO[s.dataset.k] = +s.value; rerender(); }));
      $$('[data-u]', p).forEach(x => x.addEventListener('click', () => { SO.unit = x.dataset.u; store.set('olUnit', SO.unit); rerender(); }));
      $$('[data-m]', p).forEach(x => x.addEventListener('click', () => { SO.metric = x.dataset.m; rerender(); }));

      // revenue chart: B2B confirmed / CCT / RTD confirmed / pipeline. Every month sums to revenue from operations.
      const b2bT = V('revenue from b2b language training'), cct = V('income from projects – cct videos'), rtdTr = V('revenue from rtd – training'), rtdPl = V('revenue from rtd – placement');
      const pB = V('split:b2b – pipeline (per scenario)'), pR = V('split:rtd – pipeline (per scenario)');
      const sB = O.months.map((m, i) => b2bT[i] - pB[i]), sC = O.months.map((m, i) => cct[i]), sR = O.months.map((m, i) => rtdTr[i] + rtdPl[i] - pR[i]), sP = O.months.map((m, i) => pB[i] + pR[i]);
      const st = m => O.status[O.months.indexOf(m)].toLowerCase();
      CH.columns($('#ol-rev', p), { months: O.months, height: 300, label: 'Revenue by month', barMax: 40, statusOf: st, statusName,
        up: [{ label: 'B2B language training', color: '--st-1', values: sB }, { label: 'CCT videos project', color: '--st-2', values: sC }, { label: 'RTD', color: '--st-3', values: sR }, { label: 'Pipeline (B2B + RTD)', color: '--st-4', values: sP }],
        total: 'Revenue', fmtAxis: ax, fmtTip: money, fmtMonth: mShort, fmtTipHead: mLong });
      tableToggle($('#ol-rev', p), ['Month', 'B2B confirmed', 'CCT videos', 'RTD confirmed', 'B2B pipeline', 'RTD pipeline', 'Revenue'],
        O.months.map((m, i) => ({ cells: [esc(mLong(m)) + ` <span class="tag ${st(m)}">${esc(statusName(st(m)))}</span>`, full(sB[i]), full(sC[i]), full(sR[i]), full(pB[i]), full(pR[i]), `<b>${full(rev[i])}</b>`] })), [0, 1, 1, 1, 1, 1, 1]);

      // EBITDA chart
      const ebm = O.months.map((m, i) => eb[i]);
      CH.columns($('#ol-eb', p), { months: O.months, height: 260, label: 'EBITDA by month', barMax: 28, statusOf: st, statusName,
        up: [{ label: 'Profit', color: '--pos', values: ebm.map(v => Math.max(0, v)) }], down: [{ label: 'Loss', color: '--neg', values: ebm.map(v => Math.max(0, -v)) }],
        signedAxis: true, fmtAxis: axS, fmtTip: money, fmtMonth: mShort, fmtTipHead: mLong });
      tableToggle($('#ol-eb', p), ['Month', 'Revenue', 'EBITDA', 'EBITDA margin'], O.months.map((m, i) => ({ cells: [esc(mLong(m)), full(rev[i]), `<span class="${negC(eb[i])}">${full(eb[i])}</span>`, `<span class="${negC(eb[i])}">${rev[i] ? pc(eb[i] / rev[i]) : '—'}</span>`] })), [0, 1, 1, 1]);

      // 4x4 scenario grid
      const mk = { revenue: 'revenue from operations', ebitda: 'ebitda', pat: 'profit / (loss) after tax' }[SO.metric];
      const all = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) all.push(X.v(mk, i, j)[FY]);
      const lo = Math.min(...all), hi = Math.max(...all);
      $('#ol-grid', p).innerHTML = `<div class="tbl-wrap"><table class="t sgrid"><caption class="sr">${esc(SO.metric)} by B2B and RTD pipeline</caption><thead><tr><th scope="col"><span>B2B ↓ · RTD →</span></th>${LV.map(k => `<th scope="col" class="n">${esc(LVL[k])}</th>`).join('')}</tr></thead><tbody>${LV.map((kb, i) => `<tr><th scope="row">${esc(LVL[kb])}</th>${LV.map((kr, j) => { const v = X.v(mk, i, j)[FY], t = hi > lo ? (v - lo) / (hi - lo) : 1, on = i === b && j === r; return `<td class="n"><button type="button" data-g="${i},${j}" aria-pressed="${on}" style="--t:${(0.06 + 0.3 * t).toFixed(3)}" title="B2B: ${esc(O.optsB2B[i])} · RTD: ${esc(O.optsRTD[j])}"><span class="${negC(v)}">${esc(lk(v))}</span></button></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>
        <p class="lede">Shading runs from the lowest to the highest value in the grid. The outlined cell is the scenario shown on this page.</p>`;
      $$('[data-g]', p).forEach(x => x.addEventListener('click', () => { const [i, j] = x.dataset.g.split(',').map(Number); SO.b = i; SO.r = j; SO.split = i !== j; rerender(); }));

      // statement
      const f = SO.unit === 'full' ? full : (v => lk(v));
      const cols = [SO.unit === 'full' ? '₹' : '₹ lakh'].concat(O.months.map(mShort), [fyName.replace('FY ', 'FY '), 'Actual YTD', 'Forecast']);
      const tags = O.status.concat(['', '', '']);
      const rows = [];
      O.lines.forEach(l => {
        if (l.k === 'h') { rows.push({ cls: 'hd', l: sentence(l.l), c: cols.slice(1).map(() => ({ t: '' })) }); return; }
        const v = X.v(l, b, r);
        const isP = l.k === 'p', split = l.sec === 'split';
        const c = v.map((x, i) => {
          if (split && i === YTD) return { t: '' };
          return { t: isP ? pc(x, 0) : f(x), neg: x < -0.004 };
        });
        rows.push({ cls: l.k === 't' ? 'tot' : isP ? 'pct' : '', l: sentence(l.l), c });
      });
      $('#ol-st', p).innerHTML = statement(cols, rows, { tags, sep: [12], caption: 'Statement of profit and loss' });

      // notes
      const groups = {}; O.notes.forEach(n => { (groups[n.s] = groups[n.s] || []).push(n); });
      $('#ol-notes', p).innerHTML = Object.keys(groups).map(g => `<h3 class="h3">${esc(g)}</h3><dl class="notes">${groups[g].map(n => `<div><dt>${esc(n.k)}</dt><dd>${esc(n.t)}</dd></div>`).join('')}</dl>`).join('') +
        `<p class="lede">Source: ${esc(O.source)} (${esc(O.title.split('|')[0].trim())}${O.prepared ? ', prepared ' + esc(O.prepared) : ''}). Every pipeline combination is recalculated in Excel from this workbook; the recalculation matches the saved file exactly.</p>`;
    }

    /* ======================================================================================
       3-YEAR PLAN  (TMC_PLAN)
       ====================================================================================== */
    const RAW = root.TMC_PLAN;
    // the data file stores figures that change with the pipeline switches as {$s: [16 values]} (index b*4+r)
    const pickS = (n, i) => n && typeof n === 'object' ? (Array.isArray(n) ? n.map(x => pickS(x, i)) : ('$s' in n ? n.$s[i] : Object.fromEntries(Object.entries(n).map(([k, v]) => [k, pickS(v, i)])))) : n;
    const HAS_S = !!(RAW && RAW.scen);
    const PCACHE = {};
    const planAt = i => PCACHE[i] || (PCACHE[i] = HAS_S ? pickS(RAW, i) : RAW);
    const PLV = ['No pipeline (baseline)', 'Highly Likely', '+ Medium Likely', '+ Low Likely'];
    const SP = { cash: 0, view: 'fy', fy: 3, plFy: -1, cfFy: -1, metric: 'r0',
      b: HAS_S ? RAW.scen.saved[0] : 0, r: HAS_S ? RAW.scen.saved[1] : 0, split: HAS_S ? RAW.scen.saved[0] !== RAW.scen.saved[1] : false };
    const STREAMS = [['RTD placement & training', '--st-1', ['Revenue from RTD Placement', 'Revenue from RTD Training']], ['B2B language training', '--st-2', ['Revenue from B2B Training']], ['POS product', '--st-3', ['Revenue from POS Product']], ['Doctors training', '--st-4', ['Revenue from Doctors Training']]];
    const CASHC = ['--s-high', '--s-none', '--neg'];

    function PL(P) {
      const by = {}; P.pl.forEach(l => { if (l.k === 'v' && !by[l.l]) by[l.l] = l.v; });
      const g = n => { if (!by[n]) throw new Error('Plan data: line "' + n + '" missing'); return by[n]; };
      return g;
    }

    function renderPlan(p) {
      if (!RAW) { p.innerHTML = '<p class="lede">The 3-Year Plan data file is missing.</p>'; return; }
      const P = planAt(SP.b * 4 + SP.r);
      const g = PL(P), nF = P.fy.length, nM = P.months.length;
      const rev = g('Total Revenue'), eb = g('EBITDA'), pat = g('Profit After Tax'), pbt = g('Profit Before Tax'), tax = g('Income Tax'), fin = g('Finance Cost (interest)');
      const last = nF - 1, first = 0;
      const cagr = Math.pow(rev[last] / rev[first], 1 / (nF - 1)) - 1;
      const posFY = P.fy.findIndex((f, k) => eb[k] > 0);
      const base = P.cash[0], post = base.close;
      const minI = post.slice(nF).reduce((a, v, i, s) => v < s[a] ? i : a, 0);
      const minV = post[nF + minI], minM = P.months[minI];
      const below = post.slice(nF).map((v, i) => v < 0 ? P.months[i] : null).filter(Boolean);
      const capital = P.tranches.reduce((a, t) => a + t.amt, 0);
      const paid = base.outLines.find(l => /^Payback/.test(l.l)).v.slice(nF);
      const paidT = paid.reduce((a, v) => a + v, 0), lastPay = P.months[paid.map((v, i) => v > 0 ? i : -1).filter(i => i >= 0).pop()];
      const draws = P.tranches.map(t => t.draw);
      const actTo = P.months[P.status.lastIndexOf('Actual')];
      const st = m => (P.status[P.months.indexOf(m)] || 'Forecast').toLowerCase();

      const b = SP.b, r = SP.r;
      const scenTxt = !HAS_S ? '' : b === r ? (b ? `${SCN[LV[b]]}: B2B and RTD pipeline ${LVL[LV[b]].replace('+ ', 'up to ')}` : 'Base: confirmed business only, no pipeline') : `B2B pipeline ${PLV[b].replace('+ ', 'up to ')}, RTD pipeline ${PLV[r].replace('+ ', 'up to ')}`;
      const sv = STREAMS.map(s => s[2].map(g).reduce((a, v) => a.map((x, i) => x + v[i])));
      const topAt = k => STREAMS.map((s, j) => [j, sv[j][k]]).sort((x, y) => y[1] - x[1])[0][0];
      const topL = topAt(last); let topFrom = last; while (topFrom > 0 && topAt(topFrom - 1) === topL) topFrom--;
      const newS = STREAMS.map((s, j) => [s[0], sv[j].slice(0, nF).findIndex(v => Math.abs(v) > 0.5)]).filter(x => x[1] > 0);
      const revSub = `${STREAMS[topL][0]} is the largest stream ${topFrom ? 'from ' + FYL(P.fy[topFrom]) : 'in every year'}` +
        (newS.length ? `; ${newS.map(x => `${x[0].toLowerCase()} starts in ${FYL(P.fy[x[1]])}`).join(', ')}.` : '.');
      const payIdx = P.months.findIndex((m, i) => paid[i] > 0);
      const payTxt = `Paybacks come out of the base plan's cash from ${payIdx >= 0 ? mLong(P.months[payIdx]) : '—'}. ` + (below.length ? `After paybacks, cash is below zero in ${below.length} month${below.length > 1 ? 's' : ''}, first in ${mLong(below[0])}.` : 'In this scenario cash stays above zero after them.');
      const facTxt = P.cash.slice(1).map(c => Math.round(c.factor * 100) + '%').join(' and ');
      const verdict = (scenTxt ? `<span class="scen-lead">${esc(scenTxt)}.</span> ` : '') + `Revenue grows from <strong>${esc(money(rev[first]))}</strong> in ${FYL(P.fy[first])} to <strong>${esc(money(rev[last]))}</strong> in ${FYL(P.fy[last])}, ${esc(pc(cagr))} a year. EBITDA ${posFY >= 0 ? `turns positive in ${FYL(P.fy[posFY])} (${esc(money(eb[posFY]))}) and reaches <strong>${esc(money(eb[last]))}</strong> in ${FYL(P.fy[last])}, a ${esc(pc(eb[last] / rev[last]))} margin.` : 'stays negative over the plan.'}`;

      const opt = (k, cur) => `<select data-pk="${k}" aria-label="${k === 'b' ? 'B2B pipeline' : 'RTD pipeline'}">${PLV.map((o, i) => `<option value="${i}" ${i === cur ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
      p.innerHTML = `
      ${HAS_S ? `<div class="toolbar">
        <div class="seg" role="group" aria-label="Pipeline scenario">${LV.map((k, i) => `<button type="button" class="two" data-plv="${i}" aria-pressed="${!SP.split && b === i && r === i}"><i class="key" style="background:var(${SCOL[k]})"></i><span>${esc(SCN[k])}<small>${esc(LVL[k])}</small></span></button>`).join('')}</div>
        <button type="button" class="switch" role="switch" aria-checked="${SP.split}" id="pl-split"><i></i>Set B2B and RTD separately</button>
        <span id="pl-sel" style="display:${SP.split ? 'inline-flex' : 'none'};gap:10px;flex-wrap:wrap"><label>B2B pipeline${opt('b', b)}</label><label>RTD pipeline${opt('r', r)}</label></span>
      </div>` : ''}
      <section class="dp" aria-labelledby="h-pl3">
        <div class="dp-head"><div><h1 class="title" id="h-pl3">3-Year Plan</h1><span class="dp-meta">${esc(FYL(P.fy[0]))} to ${esc(FYL(P.fy[last]))} · profit &amp; loss and cash flow · actuals to ${esc(mLong(actTo))}${HAS_S ? ' · pipeline at 100% of value' : ''}</span></div>
          <span class="dp-proof">${icon('check')}Ties to ${esc(P.source)} · ${HAS_S ? 'all 16 pipeline combinations recalculated in Excel, every check passed' : P.checks.length + ' checks passed'}</span></div>
        <p class="verdict">${verdict}</p>
        <div class="fields" style="--cols:5">
          ${field('Revenue · ' + FYS(P.fy[last]), rev[last], esc(`from ${money(rev[first])} in ${FYS(P.fy[first])} · ${pc(cagr)} a year`), { lead: true })}
          ${field('EBITDA · ' + FYS(P.fy[last]), eb[last], esc(`${pc(eb[last] / rev[last])} margin${posFY >= 0 ? ' · positive from ' + FYS(P.fy[posFY]) : ''}`))}
          ${field('Profit after tax · ' + FYS(P.fy[last]), pat[last], esc(`after ${money(tax[last])} income tax`))}
          ${field('Investor capital', capital, esc(`${P.tranches.length} tranches, ${mShort(draws[0])} – ${mShort(draws[draws.length - 1])} · ${money(paidT)} paid back by ${mShort(lastPay)}`))}
          ${field('Lowest cash balance', minV, esc(`${mLong(minM)}${P.status[minI] === 'Actual' ? ' (an actual month)' : ''}, base plan, after paying investors back`))}
        </div>
      </section>
      <section class="panel"><div class="panel-h"><div><h2 class="h2">Revenue by stream</h2><p>${esc(revSub)}</p></div>
        <div class="ph-tools">${seg([['fy', 'By year'], ['month', 'By month']], SP.view, 'v')}</div></div>
        ${legend(STREAMS.map(s => [s[0], s[1]]))}<div id="p-rev"></div></section>
      <div class="grid g-2e">
        <section class="panel"><div class="panel-h"><div><h2 class="h2">Path to profit</h2><p>EBITDA by month · profit above the line, loss below</p></div>${legend([['Profit', '--pos'], ['Loss', '--neg']])}</div><div id="p-eb"></div></section>
        <section class="panel"><div class="panel-h"><div><h2 class="h2">Margins by year</h2><p>Each margin as a share of total revenue</p></div></div><div id="p-mg"></div></section>
      </div>
      <section class="panel"><div class="panel-h"><div><h2 class="h2">Cash and funding</h2><p>Closing cash by month after paying investors back. Two cases test RTD falling short.</p></div>
        <div class="ph-tools">${seg(P.cash.map((c, i) => [i, i ? c.name.replace(/^Scenario \d+ – /, '').replace(/ \(forecast months\)/, '') : 'Base plan', CASHC[i]]), SP.cash, 'c')}</div></div>
        ${legend(P.cash.map((c, i) => [i ? c.name.replace(/^Scenario \d+ – /, '').replace(/ \(forecast months\)/, '') : 'Base plan', CASHC[i], false]))}
        <div id="p-cash"></div><div id="p-cash-f" class="cash-f"></div>
        <p class="lede">The two RTD cases scale RTD collections and RTD delivery costs in the forecast months (to ${esc(facTxt)}). Every other line, including tax and the investor paybacks, is the base plan's.</p>
        <div id="p-cf"></div></section>
      ${P.note ? `<section class="panel"><div class="panel-h"><div><h2 class="h2">Proposed new note</h2><p>The model's funding plan for a new ${esc(money(P.note.amount))} note, not yet raised. It sits on top of the base plan above and is not included in its P&amp;L or cash flow.</p></div>${P.note.needed ? legend([['Without the note', '--s-none', false], ['With the note', '--s-high', false]]) : ''}</div><div id="p-note"></div></section>` : ''}
      ${HAS_S ? `<section class="panel"><div class="panel-h"><div><h2 class="h2">Every pipeline combination</h2><p id="pg-sub"></p></div>
        ${seg([['r0', 'Revenue ' + FYS(P.fy[0])], ['r1', 'Revenue ' + FYS(P.fy[1])], ['e1', 'EBITDA ' + FYS(P.fy[1])], ['cash', 'Lowest cash']], SP.metric, 'pm')}</div><div id="p-grid"></div></section>` : ''}
      <section class="panel"><div class="panel-h"><div><h2 class="h2">Investor capital and paybacks</h2><p>Tranches, simple interest and the payback schedule from the model's repayment schedule</p></div></div><div id="p-inv"></div></section>
      <div class="grid g-2e">
        <section class="panel"><div class="panel-h"><div><h2 class="h2">Where the money goes</h2><p>Operating costs by type</p></div>${seg(P.fy.map((f, i) => [i, FYS(f)]), SP.fy, 'f')}</div><div id="p-burn"></div></section>
        <section class="panel"><div class="panel-h"><div><h2 class="h2">Marketing budget by stream</h2><p>₹ lakh. A brand &amp; common share first; the rest is split by each stream's pipeline-weighted revenue and its marketing intensity.</p></div></div><div id="p-mkt"></div></section>
      </div>
      <section class="panel"><div class="panel-h"><div><h2 class="h2">Statement of profit &amp; loss</h2><p>₹ lakh by year. Pick a year to see its months.</p></div>
        <label class="plain">Months of<select id="p-plfy"><option value="-1">— years only —</option>${P.fy.map((f, i) => `<option value="${i}" ${SP.plFy === i ? 'selected' : ''}>${esc(FYL(f))}</option>`).join('')}</select></label></div><div id="p-pl"></div></section>
      <section class="panel"><div class="panel-h"><div><h2 class="h2">Key assumptions</h2><p>As written in the model</p></div></div><div id="p-asm"></div></section>`;

      CH.guilloche($('.dp', p));
      const rerender = () => renderPlan(p);
      $$('[data-v]', p).forEach(x => x.addEventListener('click', () => { SP.view = x.dataset.v; rerender(); }));
      $$('[data-c]', p).forEach(x => x.addEventListener('click', () => { SP.cash = +x.dataset.c; rerender(); }));
      $$('[data-f]', p).forEach(x => x.addEventListener('click', () => { SP.fy = +x.dataset.f; rerender(); }));
      $('#p-plfy', p).addEventListener('change', e => { SP.plFy = +e.target.value; rerender(); });
      $$('[data-plv]', p).forEach(x => x.addEventListener('click', () => { SP.b = SP.r = +x.dataset.plv; SP.split = false; rerender(); }));
      const sw = $('#pl-split', p); if (sw) sw.addEventListener('click', () => { SP.split = !SP.split; rerender(); });
      $$('#pl-sel select', p).forEach(x => x.addEventListener('change', () => { SP[x.dataset.pk] = +x.value; rerender(); }));
      $$('[data-pm]', p).forEach(x => x.addEventListener('click', () => { SP.metric = x.dataset.pm; rerender(); }));

      // revenue by stream
      const yr = SP.view === 'fy';
      const xs = yr ? P.fy : P.months, off = yr ? 0 : nF;
      CH.columns($('#p-rev', p), { months: xs, height: 300, label: 'Revenue by stream', barMax: yr ? 64 : 14, statusOf: yr ? null : st, statusName,
        up: STREAMS.map((s, k) => ({ label: s[0], color: s[1], values: xs.map((_, i) => sv[k][off + i]) })), total: 'Total revenue',
        fmtAxis: ax, fmtTip: money, fmtMonth: yr ? FYS : mShort, fmtTipHead: yr ? FYL : mLong });
      tableToggle($('#p-rev', p), [yr ? 'Year' : 'Month'].concat(STREAMS.map(s => s[0]), ['Total revenue']),
        xs.map((x, i) => ({ cells: [esc(yr ? FYL(x) : mLong(x))].concat(STREAMS.map((s, k) => full(sv[k][off + i])), [`<b>${full(rev[off + i])}</b>`]) })), [0, 1, 1, 1, 1, 1]);

      // EBITDA by month
      const ebm = eb.slice(nF);
      CH.columns($('#p-eb', p), { months: P.months, height: 260, label: 'EBITDA by month', barMax: 10, statusOf: st, statusName,
        up: [{ label: 'Profit', color: '--pos', values: ebm.map(v => Math.max(0, v)) }], down: [{ label: 'Loss', color: '--neg', values: ebm.map(v => Math.max(0, -v)) }],
        signedAxis: true, fmtAxis: axS, fmtTip: money, fmtMonth: mShort, fmtTipHead: mLong });
      tableToggle($('#p-eb', p), ['Month', 'Revenue', 'EBITDA'], P.months.map((m, i) => ({ cells: [esc(mLong(m)), full(rev[nF + i]), `<span class="${negC(ebm[i])}">${full(ebm[i])}</span>`] })), [0, 1, 1]);

      // margins table with bars
      const cmv = g('Contribution Margin'), gpv = g('Gross Profit');
      const mrows = [['Contribution margin', cmv, 'Revenue less direct delivery costs'], ['Gross margin', gpv, 'After fixed operations salaries'], ['EBITDA margin', eb, 'After sales, marketing and admin'], ['PAT margin', pat, 'After interest, depreciation and tax']];
      $('#p-mg', p).innerHTML = `<div class="tbl-wrap"><table class="t mg"><thead><tr><th scope="col">Margin</th>${P.fy.map(f => `<th scope="col" class="n">${esc(FYS(f))}</th>`).join('')}</tr></thead><tbody>${mrows.map(([l, v, d]) => `<tr><th scope="row">${esc(l)}<small>${esc(d)}</small></th>${P.fy.map((f, k) => { const m = v[k] / rev[k]; return `<td class="n"><span class="${negC(m)}">${pc(m)}</span><i class="mbar ${m < 0 ? 'n' : ''}" style="--w:${Math.min(100, Math.abs(m) * 100).toFixed(1)}%"></i></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>
        <p class="lede">Finance cost is the interest on investor capital: ${P.fy.map((f, k) => `${FYS(f)} ${money(fin[k])}`).join(' · ')}.</p>`;

      // cash chart: all three cases, selected one emphasised
      const lab = (c, i) => i ? c.name.replace(/^Scenario \d+ – /, '').replace(/ \(forecast months\)/, '') : 'Base plan';
      CH.line($('#p-cash', p), { months: P.months, height: 320, label: 'Closing cash by month', statusOf: st, statusName,
        series: P.cash.map((c, i) => ({ label: lab(c, i), color: CASHC[i], values: c.close.slice(nF), emph: i === SP.cash, dim: i !== SP.cash })),
        fmtAxis: axS, fmtTip: money, fmtEnd: money, fmtMonth: mShort, fmtTipHead: mLong });
      const C = P.cash[SP.cash], cc = C.close.slice(nF);
      const cMin = cc.reduce((a, v, i) => v < cc[a] ? i : a, 0), cBelow = cc.filter(v => v < 0).length;
      const fb = C.extraFunding;
      $('#p-cash-f', p).innerHTML = `<div class="fields" style="--cols:4;padding:18px 0 6px">
        ${field('Lowest cash', cc[cMin], esc(mLong(P.months[cMin])))}
        ${field('Months below zero', 0, esc(cBelow ? `first ${mLong(P.months[cc.findIndex(v => v < 0)])}` : 'Cash stays above zero'), { text: String(cBelow), raw: cBelow ? -1 : 1 })}
        ${field('Cash at ' + mShort(P.months[nM - 1]), cc[nM - 1], esc('end of ' + FYL(P.fy[last])))}
        ${fb ? field('Extra funding the model flags', fb.reduce((a, v) => a + v, 0), esc(P.fy.map((f, k) => fb[k] ? `${FYS(f)} ${money(fb[k])}` : '').filter(Boolean).join(' · '))) : field('Extra funding the model flags', 0, esc('None flagged for the base plan'), { text: 'None' })}
      </div>`;
      // cash flow statement by year (and months of a picked year)
      const cfRows = [];
      const cfAdd = (l, v, cls) => cfRows.push({ l, cls, c: v.map(x => ({ t: lk(x), neg: x < -0.004 })) });
      const pickCols = v => (SP.cfFy >= 0 ? v.slice(nF + SP.cfFy * 12, nF + SP.cfFy * 12 + 12) : v.slice(0, nF));
      cfAdd('Opening balance', pickCols(C.open), 'sub');
      cfRows.push({ l: 'Money in', cls: 'hd', c: pickCols(C.open).map(() => ({ t: '' })) });
      C.inLines.forEach(x => cfAdd(x.l, pickCols(x.v)));
      cfAdd('Total money in', pickCols(C.in), 'tot');
      cfRows.push({ l: 'Money out', cls: 'hd', c: pickCols(C.open).map(() => ({ t: '' })) });
      C.outLines.forEach(x => cfAdd(x.l, pickCols(x.v)));
      cfAdd('Total money out', pickCols(C.out), 'tot');
      cfAdd('Closing balance', pickCols(C.close), 'tot');
      const cfCols = ['₹ lakh · ' + lab(C, SP.cash)].concat(SP.cfFy >= 0 ? P.months.slice(SP.cfFy * 12, SP.cfFy * 12 + 12).map(mShort) : P.fy.map(FYS));
      $('#p-cf', p).innerHTML = `<div class="panel-h" style="margin:18px 0 8px"><h3 class="h3">Cash flow statement</h3><label class="plain">Months of<select id="p-cffy"><option value="-1">— years only —</option>${P.fy.map((f, i) => `<option value="${i}" ${SP.cfFy === i ? 'selected' : ''}>${esc(FYL(f))}</option>`).join('')}</select></label></div>` + statement(cfCols, cfRows, { caption: 'Cash flow statement' });
      $('#p-cffy', p).addEventListener('change', e => { SP.cfFy = +e.target.value; rerender(); });

      // investors
      const pbLines = [['1st investment', P.payback.p1], ['2nd investment', P.payback.p2], ['Delay interest, 1st', P.payback.d1], ['Delay interest, 2nd', P.payback.d2]].filter(x => x[1].slice(nF).some(v => Math.abs(v) > 0.5));
      const inst = P.payback.pct1.slice(nF).map((v, i) => [i, v]).filter(x => x[1] > 0);
      const pbNotes = [
        inst.length > 1 ? `The first investment is paid back in ${inst.length} instalments, ${inst.map(x => Math.round(x[1] * 100) + '% in ' + mShort(P.months[x[0]])).join(', ')}, with ${money(P.payback.d1.slice(nF).reduce((a, v) => a + v, 0))} of delay interest for paying after the due date.` : '',
        'Interest is simple interest, counted on actual days ÷ 365 up to the due date.',
        P.notes.some(n => /not drawn/i.test(n)) ? 'A second tranche of the second investment is in the model but not drawn in the current plan, so it is left out.' : ''
      ].filter(Boolean);
      const pbMonths = P.months.map((m, i) => i).filter(i => P.payback.tot[nF + i] > 0);
      const tTot = P.tranches.reduce((a, t) => a + t.amt, 0), rTot = P.tranches.reduce((a, t) => a + t.repaid, 0);
      $('#p-inv', p).innerHTML = `<div class="grid g-2e">
        <div><h3 class="h3">Tranches</h3><div class="tbl-wrap"><table class="t"><thead><tr><th scope="col">Investment</th><th scope="col">Tranche</th><th scope="col" class="n">Amount</th><th scope="col">Drawn</th><th scope="col">Due</th><th scope="col" class="n">Interest</th><th scope="col" class="n">Repaid with interest</th></tr></thead><tbody>
          ${P.tranches.map(t => `<tr><td>${esc(t.inv)}</td><td>${esc(t.tr)}</td><td class="n">${esc(money(t.amt))}</td><td>${esc(mShort(t.draw))}</td><td>${esc(mShort(t.due))}</td><td class="n">${esc((t.rate * 100).toFixed(2))}%</td><td class="n">${esc(money(t.repaid))}</td></tr>`).join('')}
          <tr class="tot"><td>Total</td><td></td><td class="n">${esc(money(tTot))}</td><td></td><td></td><td></td><td class="n">${esc(money(rTot))}</td></tr></tbody></table></div>
          <ul class="fine">${pbNotes.map(n => `<li>${esc(n)}</li>`).join('')}</ul></div>
        <div><h3 class="h3">Payback schedule <small style="font:400 var(--t-xs) var(--font);color:var(--ink-3)">₹ in full</small></h3><div class="tbl-wrap"><table class="t"><thead><tr><th scope="col">Month</th>${pbLines.map(x => `<th scope="col" class="n">${esc(x[0])}</th>`).join('')}<th scope="col" class="n">Total</th></tr></thead><tbody>
          ${pbMonths.map(i => `<tr><td style="white-space:nowrap">${esc(mShort(P.months[i]))}</td>${pbLines.map(x => `<td class="n">${esc(full(x[1][nF + i]))}</td>`).join('')}<td class="n"><b>${esc(full(P.payback.tot[nF + i]))}</b></td></tr>`).join('')}
          <tr class="tot"><td>Total</td>${pbLines.map(x => `<td class="n">${esc(full(x[1].slice(nF).reduce((a, v) => a + v, 0)))}</td>`).join('')}<td class="n">${esc(full(paidT))}</td></tr></tbody></table></div>
          <p class="lede">${esc(payTxt)}</p></div></div>`;

      // proposed new note (overlay on the base plan's cash)
      if (P.note) {
        const N = P.note;
        const bufTxt = money(N.buffer);
        if (N.needed) {
          $('#p-note', p).innerHTML = `<div class="fields" style="--cols:4;padding:4px 0 14px">
            ${field('Note', N.amount, esc(`${pc(N.rate, 2)} simple interest a year`))}
            ${field('Drawn', 0, esc(`${N.lead} month before cash first falls below the ${bufTxt} buffer (${mLong(N.firstBelow)})`), { text: mLong(N.draw), raw: 1 })}
            ${field('Repaid', N.total, esc(`${mLong(N.repay)} · ${money(N.interest)} interest over ${N.term} months`))}
            ${field('Lowest forecast cash with the note', N.lowAfter.v, esc(`${mLong(N.lowAfter.m)} · ${money(N.lowBefore.v)} without it`))}
          </div><div id="p-note-ch"></div>
          <p class="lede">${N.lowAfter.v < N.buffer ? esc(`Even with the note, forecast cash falls to ${money(N.lowAfter.v)} in ${mLong(N.lowAfter.m)}, below the ${bufTxt} buffer. The model puts the note size needed to stay above the buffer at ${money(N.minSize)}.`) : esc(`With the note, forecast cash stays above the ${bufTxt} buffer in every month.`)} The model repays the note in the first month after which cash stays above the buffer.</p>`;
          CH.line($('#p-note-ch', p), { months: P.months, height: 280, label: 'Closing cash with and without the new note', statusOf: st, statusName,
            series: [{ label: 'Without the note', color: '--s-none', values: N.before }, { label: 'With the note', color: '--s-high', values: N.after, emph: true }],
            fmtAxis: axS, fmtTip: money, fmtEnd: money, fmtMonth: mShort, fmtTipHead: mLong });
          tableToggle($('#p-note-ch', p), ['Month', 'Without the note', 'Drawdown', 'Repayment', 'With the note'], P.months.map((m, i) => ({ cells: [esc(mLong(m)), `<span class="${negC(N.before[i])}">${full(N.before[i])}</span>`, full(N.drawdown[i]), full(N.repayment[i]), `<span class="${negC(N.after[i])}">${full(N.after[i])}</span>`] })), [0, 1, 1, 1, 1]);
        } else {
          $('#p-note', p).innerHTML = `<div class="fields" style="--cols:2;padding:4px 0 14px">
            ${field('Note', 0, esc('not needed in this scenario'), { text: 'Not needed', raw: 1 })}
            ${field('Lowest forecast cash', N.lowBefore.v, esc(N.lowBefore.m ? mLong(N.lowBefore.m) : ''))}
          </div><p class="lede">${esc(`In this pipeline scenario forecast cash stays above the ${bufTxt} buffer in every month, so the model does not call for the note.`)}</p>`;
        }
      }

      // every pipeline combination
      if (HAS_S) {
        const met = { r0: [Q => PL(Q)('Total Revenue')[0], 'Revenue ' + FYL(P.fy[0])], r1: [Q => PL(Q)('Total Revenue')[1], 'Revenue ' + FYL(P.fy[1])], e1: [Q => PL(Q)('EBITDA')[1], 'EBITDA ' + FYL(P.fy[1])], cash: [Q => Q.minCash.v, 'Lowest cash after paybacks'] }[SP.metric];
        const val = (i, j) => met[0](planAt(i * 4 + j));
        const all = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) all.push(val(i, j));
        const lo = Math.min(...all), hi = Math.max(...all);
        const spread = (name, k) => { const xs = []; for (let i = 0; i < 16; i++) xs.push(PL(planAt(i))(name)[k]); return Math.max(...xs) - Math.min(...xs); };
        const vf = P.fy.map((f, k) => spread('Total Revenue', k) > 1 || spread('EBITDA', k) > 1), same = P.fy.filter((f, k) => !vf[k]).map(FYS);
        $('#pg-sub', p).textContent = `${met[1]}, ₹ lakh. Pick a cell to see that scenario.` + (same.length ? ` The switches change ${P.fy.filter((f, k) => vf[k]).map(FYS).join(' and ')} revenue and EBITDA only; ${same.join(' and ')} are the same in every combination.` : '');
        $('#p-grid', p).innerHTML = `<div class="tbl-wrap"><table class="t sgrid"><caption class="sr">${esc(met[1])} by B2B and RTD pipeline</caption><thead><tr><th scope="col"><span>B2B ↓ · RTD →</span></th>${PLV.map(l => `<th scope="col" class="n">${esc(l)}</th>`).join('')}</tr></thead><tbody>${PLV.map((lb, i) => `<tr><th scope="row">${esc(lb)}</th>${PLV.map((lr, j) => { const v = val(i, j), t = hi > lo ? (v - lo) / (hi - lo) : 1, on = i === b && j === r; return `<td class="n"><button type="button" data-pg="${i},${j}" aria-pressed="${on}" style="--t:${(0.06 + 0.3 * t).toFixed(3)}" title="B2B: ${esc(PLV[i])} · RTD: ${esc(PLV[j])}"><span class="${negC(v)}">${esc(lk(v))}</span></button></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>
          <p class="lede">Shading runs from the lowest to the highest value in the grid. The outlined cell is the scenario shown on this page.</p>`;
        $$('[data-pg]', p).forEach(x => x.addEventListener('click', () => { const [i, j] = x.dataset.pg.split(',').map(Number); SP.b = i; SP.r = j; SP.split = i !== j; rerender(); }));
      }

      // where the money goes (operating costs by type, selected year)
      const burnL = ['Total Salaries', 'Total Consultant Expenses', 'Travel', 'Software & Rental Expenses', 'Other Expenses'];
      const burnN = { 'Total Salaries': 'Salaries', 'Total Consultant Expenses': 'Consultants', 'Travel': 'Travel', 'Software & Rental Expenses': 'Software and rent', 'Other Expenses': 'Other costs' };
      const k = SP.fy, burnT = g('Total Burn')[k];
      const items = burnL.map(l => ({ l: burnN[l], a: g(l)[k] })).sort((a, b) => b.a - a.a), mx = Math.max(...items.map(i => i.a));
      $('#p-burn', p).innerHTML = `<p class="big">${esc(money(burnT))} <span>operating costs in ${esc(FYL(P.fy[k]))}, ${esc(pc(burnT / rev[k], 0))} of revenue</span></p><div class="rank">${items.map(i => `<div class="rank-row"><span class="l">${esc(i.l)}</span><span class="track"><i style="width:${(i.a / mx * 100).toFixed(1)}%;--c:var(--brand)"></i></span><span class="a">${esc(money(i.a))} · ${esc(pc(i.a / burnT, 0))}</span></div>`).join('')}</div>`;

      // marketing
      const mk = P.marketing, d0 = mk.findIndex(x => /^D\. Marketing Budget Schedule/.test(x.l)), d1 = mk.findIndex(x => /^Total Marketing Budget/.test(x.l));
      const mrowsK = mk.slice(d0 + 1, d1 + 1), rpm = mk.find(x => /^Revenue per ₹1 of marketing/.test(x.l));
      $('#p-mkt', p).innerHTML = statement(['₹ lakh'].concat(P.fy.map(FYS)), mrowsK.map(x => ({ l: x.l, cls: /^Total/.test(x.l) ? 'tot' : '', c: x.v.map(v => ({ t: lk(v) })) }))
        .concat(rpm ? [{ l: 'Revenue per ₹1 of marketing', cls: 'sub', c: rpm.v.map(v => ({ t: v == null ? '—' : Math.round(v) + '×' })) }] : []), { caption: 'Marketing budget by stream' });

      // P&L statement
      const yrs = SP.plFy < 0;
      const sl = v => (yrs ? v.slice(0, nF) : v.slice(nF + SP.plFy * 12, nF + SP.plFy * 12 + 12));
      const plCols = ['₹ lakh'].concat(yrs ? P.fy.map(FYS) : P.months.slice(SP.plFy * 12, SP.plFy * 12 + 12).map(mShort));
      const TOT = /^(Total Revenue|Contribution Margin|Gross Profit|S&M Costs|G&A Expenses|EBITDA|Profit Before Tax|Profit After Tax)$/;
      const plRows = [];
      let inMemo = false;
      P.pl.forEach(l => {
        if (l.l === 'Total Burn') { inMemo = true; plRows.push({ l: 'Operating costs by type (memo)', cls: 'hd', c: plCols.slice(1).map(() => ({ t: '' })) }); }
        if (l.k === 'h') { plRows.push({ l: l.l, cls: 'hd', c: plCols.slice(1).map(() => ({ t: '' })) }); return; }
        if (l.l === 'Tax losses brought forward') { if (yrs) plRows.push({ l: l.l, cls: 'sub', c: sl(l.v).map(x => ({ t: lk(x) })) }); return; }
        const isP = /%/.test(l.l);
        plRows.push({ l: l.l, cls: isP ? 'pct' : TOT.test(l.l) ? 'tot' : (inMemo ? 'sub' : ''), c: sl(l.v).map(x => ({ t: isP ? pc(x, 0) : lk(x), neg: x < -0.004 })) });
      });
      $('#p-pl', p).innerHTML = statement(plCols, plRows, { tags: yrs ? null : P.status.slice(SP.plFy * 12, SP.plFy * 12 + 12), caption: '3-year profit and loss' }) +
        (P.pl.some(l => l.l === 'Income Tax') && !yrs ? '<p class="lede">Income tax is booked in March, so March shows the whole year\'s tax.</p>' : '');

      // assumptions
      const pct2 = v => (v * 100).toFixed(v * 100 % 1 ? 2 : 0) + '%';
      const inp = P.inputs.map(x => [x.l, typeof x.v === 'number' ? (x.v < 1 && x.v > 0 ? pct2(x.v) : /INR/.test(x.l) ? '₹' + x.v : String(x.v)) : (/^[A-Z][a-z]{2}-\d{4}$/.test(x.v) ? mLong(x.v) : x.v)]);
      const fmtU = (l, v) => v == null ? '—' : /%|share|signed/i.test(l) && v <= 1 ? pct2(v) : /₹|Revenue/i.test(l) ? '₹' + Number(v).toLocaleString('en-IN') : Number(v).toLocaleString('en-IN');
      const groups = {}; P.narrative.forEach(n => { const k2 = n.g + (n.k ? ' · ' + (n.k === 'Rev' ? 'revenue' : n.k.toLowerCase()) : ''); (groups[k2] = groups[k2] || []).push(n.t); });
      $('#p-asm', p).innerHTML = `<div class="asm">
        ${Object.keys(groups).map(k2 => `<div class="asm-c"><h3 class="h3">${esc(k2)}</h3><ul>${groups[k2].map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`).join('')}
        <div class="asm-c"><h3 class="h3">Model inputs</h3><dl class="kv">${inp.map(([l, v]) => `<div><dt>${esc(l)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div>
        <div class="asm-c"><h3 class="h3">Annual cost increases</h3><dl class="kv">${P.escalation.map(x => `<div><dt>${esc(x.l)}</dt><dd>${esc(pct2(x.v))} a year</dd></div>`).join('')}</dl></div>
      </div>
      ${Object.keys(P.units).map(u => `<h3 class="h3" style="margin-top:18px">${esc(u)}</h3>` + statement(['Assumption'].concat(P.fy.map(FYS)), P.units[u].map(x => ({ l: x.l, c: x.v.map(v => ({ t: esc(fmtU(x.l, v)) })) })), { caption: u })).join('')}
      <p class="lede">Source: ${esc(P.source)}. The workbook's separate "3 year JV model" (a joint-venture model kept outside TMC's P&L) is not shown.</p>`;
    }

    return { outlook: renderOutlook, plan: renderPlan };
  }

  root.TMCPlanPages = { create };
})(window);
