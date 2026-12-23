/* Grafieken en rekenhulp. Eigen code, geen externe scripts. */
(() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const $ = (q, r = document) => r.querySelector(q);
  const $$ = (q, r = document) => [...r.querySelectorAll(q)];
  const rustig = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const getal = (n, d = 0) => n.toLocaleString('nl-NL', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '\u2212');
  const vorm = (v, g, kort) => {
    if (v == null) return 'geen cijfer';
    if (g.maand) { const j = Math.floor(v + .01), m = Math.round((v - j) * 12); return m > 0 ? `${j} + ${m} mnd` : j + (kort ? '' : ' jaar'); }
    const e = g.eenheid || {};
    if (kort && e.duizend && Math.abs(v) >= 1000) return (e.voor || '') + getal(v / 1000, v % 1000 ? 1 : 0) + 'k' + (e.naKort || '');
    return (e.voor || '') + getal(v, kort ? (Number.isInteger(v) ? 0 : 1) : (e.d ?? 0)) + (kort ? (e.naKort ?? e.na ?? '') : (e.na || ''));
  };
  const s = (tag, attrs, ouder) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (ouder) ouder.append(e);
    return e;
  };
  const t = (ouder, x, y, tekst, attrs = {}) => { const e = s('text', { x, y, ...attrs }, ouder); e.textContent = tekst; return e; };
  const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const kleur = i => `var(--c${i})`;

  /* ---------- Tooltip ---------- */
  const tip = h('div', { className: 'tip' });
  tip.setAttribute('role', 'status');
  document.body.append(tip);
  const toon = (ev, kop, rijen, stijl) => {
    tip.replaceChildren(h('b', { textContent: kop }), ...rijen.map(r => {
      const d = h('div', {}, ...(r.k ? [h('i')] : []), h('span', { textContent: r.n }), h('strong', { textContent: r.w }));
      if (r.k) d.firstChild.style.background = getComputedStyle(stijl).getPropertyValue(r.k.slice(4, -1)).trim();
      return d;
    }));
    tip.classList.add('aan');
    const b = tip.getBoundingClientRect();
    let x = ev.clientX + 16, y = ev.clientY - b.height - 14;
    if (x + b.width > innerWidth - 10) x = ev.clientX - b.width - 16;
    tip.style.transform = `translate(${Math.max(8, x)}px, ${Math.max(72, y)}px)`;
  };
  const weg = () => tip.classList.remove('aan');
  addEventListener('scroll', weg, { passive: true });

  /* ---------- Assen ---------- */
  const stap = (min, max, n) => {
    const ruw = (max - min) / n, m = 10 ** Math.floor(Math.log10(ruw)), f = ruw / m;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * m;
  };
  const schaal = (g, lo, hi, n) => {
    let min = g.min ?? Math.min(0, lo), max = g.max ?? hi;
    const st = g.stap || stap(min, max, n);
    if (g.min == null) min = Math.floor(min / st) * st;
    if (g.max == null) max = Math.ceil(max / st) * st;
    const ticks = [];
    for (let v = min; v <= max + st / 1e6; v += st) ticks.push(+v.toFixed(6));
    return { min, max, ticks };
  };

  const rechts = (lab, W, x, minGat) => {
    lab.sort((a, b) => a.y - b.y);
    for (let i = 1; i < lab.length; i++) if (lab[i].ly - lab[i - 1].ly < minGat) lab[i].ly = lab[i - 1].ly + minGat;
    return lab;
  };

  /* ---------- Lijn ---------- */
  function lijn(svg, g, W) {
    const smal = W < 600, veel = g.series.length > 1;
    const H = g.hoogte || (smal ? 260 : 350);
    const m = { t: 22, r: smal ? 10 : (veel ? (g.ruimte || 132) : Math.max(62, vorm([...g.series[0].w].reverse().find(v => v != null), g).length * 8.6 + 14)), b: 28, l: g.links || 42 };
    svg.setAttribute('height', H); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const alle = g.series.flatMap(r => r.w).filter(v => v != null).concat(g.ref ? [g.ref.v] : []);
    const { min, max, ticks } = schaal(g, Math.min(...alle), Math.max(...alle), 4);
    const x0 = +g.x[0], x1 = +g.x[g.x.length - 1];
    const X = i => m.l + (W - m.l - m.r) * (g.x.length < 2 ? 0 : (+g.x[i] - x0) / (x1 - x0));
    const Y = v => m.t + (H - m.t - m.b) * (1 - (v - min) / (max - min));
    ticks.forEach(v => {
      s('line', { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), stroke: v === 0 ? 'var(--c4)' : 'var(--l)' }, svg);
      t(svg, m.l - 8, Y(v) + 4.5, vorm(v, g, true), { 'text-anchor': 'end' });
    });
    const plek = Math.max(1, Math.ceil(g.x.length / ((W - m.l - m.r) / 52)));
    g.x.forEach((j, i) => {
      const uit = g.toonX ? g.toonX.includes(+j) : ((g.x.length - 1 - i) % plek === 0);
      if (uit) t(svg, X(i), H - 7, String(g.xNaam?.[i] ?? j), { 'text-anchor': i === g.x.length - 1 && smal ? 'end' : 'middle' });
    });
    if (g.ref) {
      s('line', { x1: m.l, x2: W - m.r, y1: Y(g.ref.v), y2: Y(g.ref.v), stroke: 'var(--i2)', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' }, svg);
      t(svg, m.l + 6, Y(g.ref.v) - 7, g.ref.n, { class: 'naam' });
    }
    const labels = [];
    g.series.forEach((r, n) => {
      const k = kleur(r.k || n + 1), kap = g.raming ?? Infinity;
      const pad = (van, tot) => {
        let d = '', pen = false;
        r.w.forEach((v, i) => { if (v == null) { if (!g.brug) pen = false; return; } if (i < van || i > tot) return; d += (pen ? 'L' : 'M') + X(i).toFixed(1) + ',' + Y(v).toFixed(1); pen = true; });
        return d;
      };
      if ((g.series.length === 1 || r.vlak) && min <= 0) {
        const eerste = r.w.findIndex(v => v != null), laatste = Math.min(r.w.length - 1, kap === Infinity ? r.w.length - 1 : kap);
        s('path', { d: pad(0, laatste) + `L${X(laatste).toFixed(1)},${Y(0)}L${X(eerste).toFixed(1)},${Y(0)}Z`, fill: k, opacity: .13 }, svg);
      }
      s('path', { d: pad(0, kap), fill: 'none', stroke: k, 'stroke-width': r.dun ? 2.5 : 3.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg);
      if (kap !== Infinity) s('path', { d: pad(kap, 1e9), fill: 'none', stroke: k, 'stroke-width': 3, 'stroke-dasharray': '2 7', 'stroke-linecap': 'round' }, svg);
      let li = r.w.length - 1; while (li > 0 && r.w[li] == null) li--;
      s('circle', { cx: X(li), cy: Y(r.w[li]), r: 5, fill: k, stroke: 'var(--g)', 'stroke-width': 2 }, svg);
      labels.push({ y: Y(r.w[li]), ly: Y(r.w[li]), x: X(li), n: r.n, v: vorm(r.w[li], g) });
      (r.stip || []).forEach(j => { const i = g.x.indexOf(j); if (i < 0) return; s('circle', { cx: X(i), cy: Y(r.w[i]), r: 5, fill: k, stroke: 'var(--g)', 'stroke-width': 2 }, svg); t(svg, X(i), Y(r.w[i]) - (i < 2 ? 18 : 12), vorm(r.w[i], g), { 'text-anchor': i < 2 ? 'start' : 'middle', class: 'sterk' }); });
    });
    if (smal || !veel) labels.forEach(l => { if (!veel || !smal) t(svg, smal ? l.x : l.x + 10, smal ? l.y - 13 : l.y + 5, l.v, { class: 'sterk', 'text-anchor': smal ? 'end' : 'start' }); });
    else rechts(labels, W, 0, 34).forEach(l => {
      if (Math.abs(l.ly - l.y) > 4) s('path', { d: `M${l.x + 7},${l.y}L${l.x + 15},${l.ly}`, stroke: 'var(--c4)', fill: 'none' }, svg);
      t(svg, l.x + 18, l.ly - 2, l.v, { class: 'sterk' }); t(svg, l.x + 18, l.ly + 14, l.n, {});
    });
    if (g.raming != null) t(svg, X(g.raming) + 8, m.t - 8, g.ramingNaam || 'raming', {});
    const staaf = s('line', { y1: m.t, y2: H - m.b, stroke: 'var(--i2)', visibility: 'hidden' }, svg);
    const punten = g.series.map((r, n) => s('circle', { r: 5, fill: kleur(r.k || n + 1), stroke: 'var(--g)', 'stroke-width': 2, visibility: 'hidden' }, svg));
    return {
      wijs(i, ev) {
        staaf.setAttribute('x1', X(i)); staaf.setAttribute('x2', X(i)); staaf.setAttribute('visibility', 'visible');
        punten.forEach((p, n) => { const v = g.series[n].w[i]; if (v == null) return p.setAttribute('visibility', 'hidden'); p.setAttribute('cx', X(i)); p.setAttribute('cy', Y(v)); p.setAttribute('visibility', 'visible'); });
        toon(ev, String(g.xNaam?.[i] ?? g.x[i]) + (g.raming != null && i > g.raming ? ' (' + (g.ramingNaam || 'raming') + ')' : ''), g.series.filter(r => r.w[i] != null).map(r => ({ n: r.n, w: vorm(r.w[i], g), k: kleur(r.k || g.series.indexOf(r) + 1) })), svg);
      },
      uit() { staaf.setAttribute('visibility', 'hidden'); punten.forEach(p => p.setAttribute('visibility', 'hidden')); weg(); },
      dichtst: px => { let b = 0, d = 1e9; g.x.forEach((_, i) => { const a = Math.abs(X(i) - px); if (a < d) { d = a; b = i; } }); return b; },
      midden: i => X(i)
    };
  }

  /* ---------- Staven (ook tegenover elkaar, met saldolijn) ---------- */
  function staaf(svg, g, W) {
    const smal = W < 600, H = g.hoogte || (smal ? 260 : 350), m = { t: 26, r: 6, b: 28, l: g.links || 42 };
    svg.setAttribute('height', H); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const alle = g.series.flatMap(r => r.w).filter(v => v != null);
    const { min, max, ticks } = schaal(g, Math.min(...alle), Math.max(...alle), 4);
    const n = g.x.length, band = (W - m.l - m.r) / n, br = Math.min(band * .66, 40);
    const X = i => m.l + band * (i + .5), Y = v => m.t + (H - m.t - m.b) * (1 - (v - min) / (max - min));
    ticks.forEach(v => {
      s('line', { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), stroke: 'var(--l)' }, svg);
      t(svg, m.l - 8, Y(v) + 4.5, vorm(g.abs ? Math.abs(v) : v, g, true), { 'text-anchor': 'end' });
    });
    const vormStaaf = (x, v) => {
      const y0 = Y(0), y1 = Y(v), r = Math.min(6, br / 3, Math.abs(y1 - y0)), d = v >= 0 ? 1 : -1;
      return `M${x - br / 2},${y0}V${y1 + r * d}Q${x - br / 2},${y1} ${x - br / 2 + r},${y1}H${x + br / 2 - r}Q${x + br / 2},${y1} ${x + br / 2},${y1 + r * d}V${y0}Z`;
    };
    const groepen = g.x.map(() => s('g', {}, svg));
    g.series.filter(r => !r.lijn).forEach((r, k) => r.w.forEach((v, i) => {
      if (v == null) return;
      const nadruk = r.nadruk == null ? true : r.nadruk === 'laatste' ? i === n - 1 : [].concat(r.nadruk).includes(+g.x[i]);
      const p = s('path', { d: vormStaaf(X(i), v), fill: kleur(nadruk ? (r.k || k + 1) : (r.rust || 3)) }, groepen[i]);
      if (g.deels && g.deels.includes(+g.x[i])) p.setAttribute('opacity', '.55');
    }));
    s('line', { x1: m.l, x2: W - m.r, y1: Y(0), y2: Y(0), stroke: 'var(--i2)' }, svg);
    g.series.filter(r => r.lijn).forEach(r => {
      s('path', { d: r.w.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join(''), fill: 'none', stroke: 'var(--g)', 'stroke-width': 7 }, svg);
      s('path', { d: r.w.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join(''), fill: 'none', stroke: kleur(r.k), 'stroke-width': 3, 'stroke-linejoin': 'round' }, svg);
      s('circle', { cx: X(n - 1), cy: Y(r.w[n - 1]), r: 5, fill: kleur(r.k), stroke: 'var(--g)', 'stroke-width': 2 }, svg);
    });
    if (g.ref) {
      s('line', { x1: m.l, x2: W - m.r, y1: Y(g.ref.v), y2: Y(g.ref.v), stroke: 'var(--i)', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' }, svg);
      t(svg, m.l + 4, Y(g.ref.v) - 8, g.ref.n, { class: 'naam' });
    }
    const plek = Math.ceil(38 / band);
    g.x.forEach((j, i) => { if ((n - 1 - i) % plek === 0) t(svg, X(i), H - 7, String(g.xNaam?.[i] ?? j), { 'text-anchor': 'middle' }); });
    const eerste = g.series[0];
    const toonBij = g.label || [g.x[n - 1]];
    toonBij.forEach(j => { const i = g.x.indexOf(j); if (i >= 0 && eerste.w[i] != null) t(svg, Math.min(X(i), W - 26), Y(eerste.w[i]) + (eerste.w[i] >= 0 ? -9 : 20), vorm(eerste.w[i], g), { 'text-anchor': 'middle', class: 'sterk' }); });
    return {
      wijs(i, ev) {
        groepen.forEach((e, k) => e.setAttribute('opacity', k === i ? 1 : .45));
        toon(ev, String(g.xNaam?.[i] ?? g.x[i]) + (g.deels?.includes(+g.x[i]) ? ' ' + (g.deelsNaam || '(voorlopig)') : ''), g.series.filter(r => r.w[i] != null).map(r => ({ n: r.n, w: vorm(g.abs && !r.lijn ? Math.abs(r.w[i]) : r.w[i], g), k: kleur(r.k || g.series.indexOf(r) + 1) })), svg);
      },
      uit() { groepen.forEach(e => e.removeAttribute('opacity')); weg(); },
      dichtst: px => Math.max(0, Math.min(n - 1, Math.floor((px - m.l) / band))),
      midden: X
    };
  }

  /* ---------- Rangorde: gewone HTML, leest overal goed ---------- */
  function rang(vak, g) {
    const max = Math.max(...g.rijen.map(r => Math.abs(r[1])));
    const ol = h('ol', { className: 'rang' });
    if (g.naamBreed) ol.style.setProperty('--naam', g.naamBreed);
    g.rijen.forEach(([naam, v, soort]) => {
      const balk = h('div', { className: 'balk' });
      balk.style.width = `calc((100% - ${g.waardeBreed || 74}px) * ${(Math.abs(v) / max).toFixed(4)})`;
      const li = h('li', { className: soort || '' }, h('span', { textContent: naam }), h('div', { className: 'baan' }, balk, h('span', { className: 'w', textContent: vorm(v, g) })));
      ol.append(li);
    });
    vak.append(ol);
  }

  /* ---------- Figuur opbouwen ---------- */
  function tabel(g) {
    const tb = h('table');
    const kop = h('tr'), th = (x, n) => h('th', { textContent: x, className: n ? 'n' : '', scope: 'col' });
    if (g.soort === 'rang') {
      kop.append(th(g.kolom || 'Land'), th(g.waarde || 'Waarde', 1));
      tb.append(h('thead', {}, kop), h('tbody', {}, ...(g.alle || g.rijen).map(r => h('tr', {}, h('td', { textContent: r[0] }), h('td', { className: 'n', textContent: vorm(r[1], g) })))));
    } else {
      kop.append(th(g.kolom || 'Jaar'), ...g.series.map(r => th(r.n, 1)));
      tb.append(h('thead', {}, kop), h('tbody', {}, ...g.x.map((x, i) => h('tr', {}, h('td', { textContent: String(g.xNaam?.[i] ?? x) + (g.raming != null && i > g.raming ? '*' : '') }), ...g.series.map(r => h('td', { className: 'n', textContent: r.w[i] == null ? '' : vorm(g.abs && !r.lijn ? Math.abs(r.w[i]) : r.w[i], g) }))))));
    }
    return h('div', { className: 'tabel', hidden: true, tabIndex: 0 }, tb);
  }

  function figuur(fig) {
    const g = window.G && window.G[fig.dataset.g];
    if (!g) { fig.remove(); return; }
    fig.classList.add('fig');
    const kop = h('h3', { textContent: g.titel }), sub = h('p', { className: 'sub', textContent: g.sub }), plot = h('div', { className: 'plot' });
    fig.append(kop, sub);
    if (g.soort !== 'rang' && g.series.length > 1) {
      fig.append(h('div', { className: 'legenda' }, ...g.series.map((r, i) => { const b = h('i', { className: g.soort === 'staaf' && !r.lijn ? 'blok' : '' }); b.style.setProperty('--k', kleur(r.k || i + 1)); return h('span', {}, b, document.createTextNode(r.n)); })));
    }
    fig.append(plot);
    const tab = tabel(g), knop = h('button', { type: 'button', textContent: 'Toon de cijfers' });
    knop.setAttribute('aria-expanded', 'false');
    knop.onclick = () => { tab.hidden = !tab.hidden; knop.textContent = tab.hidden ? 'Toon de cijfers' : 'Verberg de cijfers'; knop.setAttribute('aria-expanded', String(!tab.hidden)); };
    const bron = h('span', {}, document.createTextNode('Bron: '));
    g.bron.forEach(([n, u], i) => { if (i) bron.append('; '); bron.append(u ? h('a', { href: u, textContent: n, rel: 'noopener', target: '_blank' }) : document.createTextNode(n)); });
    if (g.noot) bron.append('. ' + g.noot);
    fig.append(h('div', { className: 'bron' }, bron, knop), tab);

    if (g.soort === 'rang') { rang(plot, g); return; }
    const svg = s('svg', { role: 'img', tabindex: 0, 'aria-label': `${g.titel}. ${g.sub}. Gebruik de pijltjestoetsen om langs de cijfers te lopen.` }, plot);
    let api, W = 0, actief = -1;
    const teken = () => { const w = Math.round(plot.clientWidth); if (!w || w === W) return; W = w; svg.replaceChildren(); api = (g.soort === 'staaf' ? staaf : lijn)(svg, g, W); };
    new ResizeObserver(teken).observe(plot); teken();
    svg.addEventListener('pointermove', ev => { const b = svg.getBoundingClientRect(); actief = api.dichtst(ev.clientX - b.left); api.wijs(actief, ev); });
    svg.addEventListener('pointerleave', () => api.uit());
    svg.addEventListener('blur', () => api.uit());
    svg.addEventListener('keydown', ev => {
      const d = { ArrowLeft: -1, ArrowRight: 1 }[ev.key]; if (!d) return; ev.preventDefault();
      actief = Math.max(0, Math.min(g.x.length - 1, (actief < 0 ? g.x.length : actief) + d));
      const b = svg.getBoundingClientRect(); api.wijs(actief, { clientX: b.left + api.midden(actief), clientY: b.top + 90 });
    });
  }
  $$('figure[data-g]').forEach(figuur);

  /* ---------- Vonklijntjes in de muur ---------- */
  $$('[data-vonk]').forEach(vak => {
    const w = vak.dataset.vonk.split(',').map(Number), svg = s('svg', { 'aria-hidden': 'true', width: '100%', height: 30 }, vak);
    const teken = () => {
      const W = vak.clientWidth, lo = Math.min(...w), hi = Math.max(...w), X = i => 3 + (W - 10) * i / (w.length - 1), Y = v => 26 - 21 * (v - lo) / (hi - lo || 1);
      svg.replaceChildren(); svg.setAttribute('viewBox', `0 0 ${W} 30`);
      s('path', { d: w.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join(''), fill: 'none', stroke: 'var(--c4)', 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
      s('circle', { cx: X(w.length - 1), cy: Y(w[w.length - 1]), r: 4.5, fill: 'var(--c1)' }, svg);
    };
    new ResizeObserver(teken).observe(vak); teken();
  });

  /* ---------- Opening: het water en de dijk ---------- */
  const water = $('#water');
  if (water && window.G) {
    const D = window.G.opening, svg = $('svg', water), lh = $('.lh', water), ll = $('.ll', water);
    const teken = () => {
      const W = water.clientWidth, H = water.clientHeight, laag = W < 700, max = laag ? 600 : 585;
      const X = i => W * (D.x[i] - D.x[0]) / (D.x[D.x.length - 1] - D.x[0]), Y = v => H - 26 - (H - 26) * v / max;
      svg.replaceChildren(); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const span = D.x[D.x.length - 1] - D.x[0], P = (w, f = 1) => w.map((v, i) => [X(i), Y(D.loon[i] + (v - D.loon[i]) * f)]);
      /* vloeiende lijn door alle punten, zonder uitschieters */
      const glad = p => {
        const h = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0]));
        const m = p.map((_, i) => !i ? h[0] : i === p.length - 1 ? h[i - 1] : h[i - 1] * h[i] <= 0 ? 0 : 2 * h[i - 1] * h[i] / (h[i - 1] + h[i]));
        return p.reduce((d, [x, y], i) => { if (!i) return `M${x.toFixed(1)},${y.toFixed(1)}`; const [a, b] = p[i - 1], w = (x - a) / 3; return d + `C${(a + w).toFixed(1)},${(b + m[i - 1] * w).toFixed(1)} ${(x - w).toFixed(1)},${(y - m[i] * w).toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}`; }, '');
      };
      const vlak = (w, f) => glad(P(w, f)) + `L${W},${H}L0,${H}Z`;
      const op = (j, w = D.loon) => { let i = D.x.findIndex(v => v >= j); const a = (j - D.x[i - 1]) / (D.x[i] - D.x[i - 1]); return [(j - D.x[0]) / span * W, Y(w[i - 1] + (w[i] - w[i - 1]) * a) + 2]; };
      const k = Math.min(1.35, H / 600) * (laag ? .72 : 1);
      const zet = (j, f = 1, w, o = svg) => { const [x, y] = op(j, w); return s('g', { transform: `translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${(k * f).toFixed(3)})` }, o); };
      /* zon en wolken */
      s('circle', { cx: W * (laag ? .5 : .635), cy: H * (laag ? .4 : .36), r: Math.min(W, H) * (laag ? .13 : .135), fill: '#ff7a1a' }, svg);
      [[laag ? .72 : .75, laag ? .2 : .15, .8]].forEach(([x, y, f]) => s('path', { transform: `translate(${W * x},${H * y}) scale(${k * f * 1.5})`, d: 'M-50,0a15,15 0 0 1 14,-20a23,23 0 0 1 43,-7a17,17 0 0 1 26,14a11,11 0 0 1 13,13Z', fill: '#fff' }, svg));
      /* zee achteraan */
      s('path', { d: vlak(D.huis), fill: '#5b93ff' }, svg);
      s('path', { d: vlak(D.huis, .84), fill: '#3a6ff0' }, svg);
      s('path', { d: vlak(D.huis, .62), fill: '#2559e3' }, svg);
      s('path', { d: vlak(D.huis, .36), fill: '#1c49d8' }, svg);
      /* land */
      s('path', { d: vlak(D.loon), fill: '#0a6b4e' }, svg);
      const huis = (j, f, muur, dak, trap) => {
        const e = zet(j, f);
        s('path', { d: trap ? 'M-20,4V-62H-15V-72H-9V-82H-4V-90H4V-82H9V-72H15V-62H20V4Z' : 'M-20,4V-58L0,-84L20,-58V4Z', fill: muur }, e);
        s('path', { d: trap ? 'M4,4V-90V-82H9V-72H15V-62H20V4Z' : 'M4,4V-79L20,-58V4Z', fill: '#0d1f5c', opacity: .13 }, e);
        if (!trap) s('path', { d: 'M-24,-54L0,-87L24,-54L20,-51L0,-77L-20,-51Z', fill: dak }, e);
        [[-13, -48], [4, -48], [-13, -27]].forEach(([x, y]) => { s('rect', { x, y, width: 9, height: 13, fill: '#fff' }, e); s('rect', { x: x + 1.5, y: y + 1.500, width: 6, height: 10, fill: '#ffcd1c' }, e); });
        s('path', { d: 'M4,4V-19a4.500,4.500 0 0 1 9,0V4Z', fill: '#0d1f5c' }, e);
      };
      const rijtje = laag ? [[2014.6, 1], [2016.4, .9], [2018.2, 1.02]] : [[2017.9, 1], [2018.85, .88], [2019.8, 1.06], [2020.75, .92]];
      const verf = [['#ff8a5c', '#a8330a', 0], ['#ffe07a', '#c23d06', 1], ['#ffd9c9', '#c23d06', 0], ['#ff9f77', '#a8330a', 1]];
      rijtje.forEach(([j, f], i) => huis(j, f * 1.15, ...verf[i]));
      const boom = (j, f) => { const e = zet(j, f); s('rect', { x: -2.500, y: -26, width: 5, height: 30, fill: '#5b3a22' }, e); s('ellipse', { cx: 0, cy: -48, rx: 14, ry: 28, fill: '#17a673' }, e); s('path', { d: 'M0,-76A14,28 0 0 1 0,-20Z', fill: '#0c8259' }, e); };
      (laag ? [2004.5, 2011.6] : [2009, 2009.8, 2015.7, 2016.5]).forEach((j, i) => boom(j, [.95, 1.15, .85, .9][i]));
      /* molen */
      const mo = zet(laag ? 2008.7 : 2006.6, laag ? 1 : 1.02);
      s('path', { d: 'M-19,4L-11,-58H11L19,4Z', fill: '#fff' }, mo); s('path', { d: 'M3,4V-58H11L19,4Z', fill: '#c9d5f3' }, mo);
      s('path', { d: 'M-25,-17H25V-12H-25Z', fill: '#0d1f5c' }, mo); s('path', { d: 'M-13,-57C-11,-72 11,-72 13,-57Z', fill: '#c23d06' }, mo); s('path', { d: 'M-5,4V-9H5V4Z', fill: '#0d1f5c' }, mo);
      const wi = s('g', { class: 'wieken' }, s('g', { transform: 'translate(0,-61)' }, mo)); s('circle', { r: 54, fill: 'none' }, wi);
      for (let n = 0; n < 4; n++) { const a = s('g', { transform: `rotate(${n * 90 + 24})` }, wi); s('path', { d: 'M-1.500,0V-54H1.500V0Z', fill: '#0d1f5c' }, a); s('path', { d: 'M2,-52H12V-13H2Z', fill: '#fff', stroke: '#0d1f5c', 'stroke-width': 1.2 }, a); }
      s('circle', { r: 3.500, fill: '#0d1f5c' }, wi);
      /* het water staat voor de huizen langs */
      s('path', { d: glad(P(D.huis)) + 'L' + P(D.loon).reverse().map(q => q.map(v => v.toFixed(1)).join(',')).join('L') + 'Z', fill: '#1c49d8', opacity: .2, 'pointer-events': 'none' }, svg);
      s('path', { d: glad(P(D.huis)), fill: 'none', stroke: '#fff', 'stroke-width': laag ? 3 : 5, 'stroke-linecap': 'round' }, svg);
      /* bootje */
      const bo = s('g', { class: 'boot' }, zet(2013.3, laag ? .85 : 1.1, D.huis));
      s('path', { d: 'M-2,-12V-72H1V-12Z', fill: '#0d1f5c' }, bo); s('path', { d: 'M3,-70C22,-52 30,-34 32,-18H3Z', fill: '#fff' }, bo); s('path', { d: 'M-4,-62C-16,-46 -22,-32 -24,-18H-4Z', fill: '#ffe9e0' }, bo);
      s('path', { d: 'M-34,-12H38C34,4 24,10 14,10H-14C-24,10 -31,2 -34,-12Z', fill: '#f2560d' }, bo); s('path', { d: 'M-34,-12H38L36.500,-6H-32Z', fill: '#fff' }, bo);
      (laag ? [2000, 2010, 2020] : [2000, 2005, 2010, 2015, 2020, 2025]).forEach(j => t(svg, (j - 1995) / span * W, H - 12, String(j), { 'text-anchor': 'middle', fill: '#dcf3e9' }));
      const n = D.x.length - 1;
      lh.style.top = Y(D.huis[n]) + (W < 560 ? 175 : laag ? 110 : 128) * (H / 760) + 'px'; ll.style.top = Y(D.loon[n]) + 14 + 'px';
      lh.style.right = ll.style.right = laag ? '20px' : 'max(5vw, 44px)';
    };
    new ResizeObserver(teken).observe(water); teken();
    svg.addEventListener('pointermove', ev => {
      const b = svg.getBoundingClientRect(), j = D.x[0] + (ev.clientX - b.left) / b.width * (D.x[D.x.length - 1] - D.x[0]);
      let i = 0; D.x.forEach((v, n) => { if (Math.abs(v - j) < Math.abs(D.x[i] - j)) i = n; });
      toon(ev, D.namen[i], [{ n: 'Huizenprijs', w: getal(D.huis[i]) }, { n: 'Cao-loon', w: getal(D.loon[i]) }, { n: '1995 = 100', w: '' }], svg);
    });
    svg.addEventListener('pointerleave', weg);
  }

  /* ---------- Scrollen: navigatie en peilschaal ---------- */
  const balk = $('.voortgang'), menu = $('.menu'), links = $$('.paneel a'), nuNaam = $('#nu');
  const delen = links.map(a => document.getElementById(a.hash.slice(1)));
  let bezig = false, vorige = -2;
  const scrol = () => {
    bezig = false;
    const d = document.documentElement, p = Math.min(1, d.scrollTop / Math.max(1, d.scrollHeight - innerHeight));
    balk.style.transform = `scaleX(${p})`;
    let nu = -1, top = -1e9; delen.forEach((e, i) => { const y = e.getBoundingClientRect().top; if (y < 140 && y > top) { top = y; nu = i; } });
    if (nu !== vorige) {
      links.forEach((a, i) => i === nu ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
      nuNaam.textContent = nu < 0 ? 'Menu' : links[nu].textContent; vorige = nu;
    }
  };
  links.forEach(a => a.addEventListener('click', () => { menu.open = false; }));
  document.addEventListener('click', ev => { if (menu.open && !menu.contains(ev.target)) menu.open = false; });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && menu.open) { menu.open = false; $('summary', menu).focus(); } });
  addEventListener('scroll', () => { if (!bezig) { bezig = true; requestAnimationFrame(scrol); } }, { passive: true });
  scrol();

  /* ---------- Rekenhulp Box 3 ---------- */
  const vorm3 = $('#box3reken');
  if (vorm3 && window.BOX3) {
    const f = vorm3.elements, breed = (id, v, m) => { $(id).style.width = Math.max(0, Math.min(100, 100 * v / m)) + '%'; };
    const eur = n => (n < -.5 ? '\u2212' : '') + '\u20AC\u00A0' + getal(Math.abs(Math.round(n)));
    const reken = () => {
      const jaar = f.jaar.value, B = window.BOX3.jaren[jaar], verm = +f.vermogen.value, r = +f.rendement.value / 100;
      const gok = verm * B.forfait, belastGok = Math.max(0, verm - B.vrij) * B.forfait * B.tarief;
      const echt = verm * r, belastEcht = Math.max(0, echt) * B.tarief;
      $('#uVermogen').textContent = eur(verm); $('#uRendement').textContent = (r > 0 ? '+' : r < 0 ? '\u2212' : '') + getal(Math.abs(r * 100)) + '%';
      $('#oEcht').textContent = eur(echt); $('#oGok').textContent = eur(gok); $('#oStil').textContent = eur(belastGok); $('#oBewijs').textContent = eur(Math.min(belastGok, belastEcht));
      const m = Math.max(Math.abs(echt), gok, 1);
      breed('#mEcht', Math.abs(echt), m); breed('#mGok', gok, m); breed('#mStil', belastGok, m); breed('#mBewijs', Math.min(belastGok, belastEcht), m);
      $('#mEcht').className = echt < 0 ? 'min' : '';
      let z;
      if (verm <= B.vrij) z = `Je zit onder de vrijstelling van ${eur(B.vrij)}. Je betaalt niets.`;
      else if (echt <= 0) z = `Je ${echt < 0 ? 'verloor ' + eur(-echt) : 'verdiende niets'}, en toch krijg je een aanslag van ${eur(belastGok)}. Pas als je zelf bewijst dat de gok fout was, gaat die naar nul.`;
      else if (belastEcht < belastGok) z = `Doe je niets, dan gaat ${getal(Math.min(999, belastGok / echt * 100))} procent van je winst naar de fiscus. Bewijs je zelf wat je echt verdiende, dan scheelt dat ${eur(belastGok - belastEcht)}.`;
      else if (echt < gok) z = `Door de vrijstelling is de gok hier goedkoper dan belasting over je echte winst. Bewijzen heeft dan geen zin.`;
      else z = `Dit is een jaar waarin je beter verdiende dan de gok. Dan is de gok goedkoper en hoef je niets te bewijzen.`;
      $('#slotzin').textContent = z;
    };
    vorm3.addEventListener('input', reken); vorm3.addEventListener('submit', e => e.preventDefault()); reken();
  }
})();
