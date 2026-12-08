// The app's in-game FPS card, redrawn on the page with made-up numbers (same formula as FpsStats.Demo in the app).
(function () {
  const canvases = [...document.querySelectorAll('canvas.hud')];
  if (!canvases.length) return;
  const still = /[?&]still/.test(location.search);
  const GOOD = '124,240,180', FAIR = '255,210,122', POOR = '255,122,138', HITCH = '255,176,92', MUTED = '142,151,168';
  const colorFor = f => f >= 60 ? GOOD : f >= 30 ? FAIR : POOR;
  const FONT = '"Segoe UI Variable Display","Segoe UI",system-ui,sans-serif';

  function demo(t) {
    const graph = [], hitch = [];
    for (let b = 0; b < 120; b++) {
      const x = t - (119 - b) * 0.25;
      let v = 150 + 14 * Math.sin(x * 0.9) + 8 * Math.sin(x * 2.7 + 1) + 5 * Math.sin(x * 6.1);
      let h = false;
      if (Math.abs((((x % 12) + 12) % 12) - 6) < 0.13) { v -= 70; h = true; }
      graph.push(Math.round(v)); hitch.push(h);
    }
    const fps = graph[119];
    return { fps, frameMs: 1000 / fps, low1: Math.round(fps * 0.74), graph, hitch, hitches: hitch.filter(Boolean).length };
  }

  function round(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  function glass(g, w, h, r, c) {
    round(g, 0, 0, w, h, r);
    const body = g.createLinearGradient(0, 0, 0, h);
    body.addColorStop(0, 'rgba(18,21,31,.86)'); body.addColorStop(1, 'rgba(7,8,13,.9)');
    g.fillStyle = body; g.fill();
    g.save(); g.clip();
    const pool = g.createRadialGradient(22, 26, 0, 22, 26, h * 1.05);
    pool.addColorStop(0, `rgba(${c},.2)`); pool.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = pool; g.fillRect(0, 0, w, h);
    g.restore();
    round(g, .5, .5, w - 1, h - 1, r - .5);
    g.strokeStyle = 'rgba(255,255,255,.15)'; g.lineWidth = 1; g.stroke();
    const shine = g.createLinearGradient(r, 0, w - r, 0);
    shine.addColorStop(0, 'rgba(255,255,255,0)'); shine.addColorStop(.35, 'rgba(255,255,255,.35)'); shine.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = shine; g.fillRect(r, .5, w - 2 * r, 1.2);
  }

  function dot(g, x, y, r, c) {
    const halo = g.createRadialGradient(x, y, 0, x, y, r * 3.2);
    halo.addColorStop(0, `rgba(${c},.55)`); halo.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = halo; g.beginPath(); g.arc(x, y, r * 3.2, 0, 7); g.fill();
    g.fillStyle = `rgb(${c})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(x, y, r * .45, 0, 7); g.fill();
  }

  function detailed(g, s, shown) {
    const w = 252, h = 124, c = colorFor(s.fps);
    g.save(); g.translate(10, 10);
    glass(g, w, h, 14, c);
    dot(g, 17, 27, 3.6, c);
    g.textBaseline = 'alphabetic';
    g.font = `700 31px ${FONT}`; g.fillStyle = '#f6f8fc';
    const num = String(shown); g.fillText(num, 27, 40);
    const nw = g.measureText(num).width;
    g.font = `700 11px ${FONT}`; g.fillStyle = `rgb(${c})`; g.fillText('FPS', 27 + nw + 4, 40);
    g.textAlign = 'right';
    g.font = `700 8.5px ${FONT}`; g.fillStyle = `rgb(${MUTED})`;
    g.fillText('KARE', w - 14, 20); g.fillText('%1 DÜŞÜK', w - 86, 20);
    g.font = `700 14px ${FONT}`; g.fillStyle = '#e8ecf4'; g.fillText(`${s.frameMs.toFixed(1).replace('.', ',')} ms`, w - 14, 38);
    g.fillStyle = `rgb(${colorFor(s.low1)})`; g.fillText(String(s.low1), w - 86, 38);
    g.textAlign = 'left';

    const ax = 12, ay = 54, aw = w - 24, ah = 46;
    round(g, ax, ay, aw, ah, 7); g.fillStyle = 'rgba(255,255,255,.04)'; g.fill();
    const max = Math.max(60, ...s.graph), top = max * 1.18;
    const X = i => ax + aw * i / 119, Y = v => ay + ah - 3 - (ah - 8) * Math.min(1, v / top);
    g.setLineDash([3, 4]); g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 1;
    [60, 144].forEach(l => { if (l < top * .92 && (l === 60 || max > 150)) { g.beginPath(); g.moveTo(ax + 6, Y(l)); g.lineTo(ax + aw - 22, Y(l)); g.stroke();
      g.font = `700 7.5px ${FONT}`; g.fillStyle = 'rgba(255,255,255,.28)'; g.fillText(String(l), ax + aw - 18, Y(l) + 3); } });
    g.setLineDash([]);
    g.strokeStyle = `rgba(${HITCH},.47)`; g.lineWidth = 1.4;
    s.hitch.forEach((hh, i) => { if (hh) { g.beginPath(); g.moveTo(X(i), ay + 4); g.lineTo(X(i), ay + ah - 3); g.stroke(); } });
    g.save(); round(g, ax, ay, aw, ah, 7); g.clip();
    g.beginPath(); s.graph.forEach((v, i) => i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v)));
    g.lineTo(X(119), ay + ah); g.lineTo(X(0), ay + ah); g.closePath();
    const under = g.createLinearGradient(0, ay, 0, ay + ah);
    under.addColorStop(0, `rgba(${c},.36)`); under.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = under; g.fill();
    g.beginPath(); s.graph.forEach((v, i) => i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v)));
    g.lineJoin = 'round'; g.strokeStyle = `rgba(${c},.18)`; g.lineWidth = 4.5; g.stroke();
    g.strokeStyle = `rgb(${c})`; g.lineWidth = 1.7; g.stroke();
    g.restore();
    dot(g, X(119), Y(s.graph[119]), 2.6, c);

    g.font = `700 8.5px ${FONT}`; g.fillStyle = `rgba(${MUTED},.6)`; g.fillText('SON 30 SN', ax + 2, ay + ah + 15);
    const ht = s.hitches ? `${s.hitches} takılma` : 'takılma yok', hc = s.hitches ? `rgb(${HITCH})` : `rgba(${GOOD},.67)`;
    g.textAlign = 'right'; g.fillStyle = hc; g.fillText(ht, ax + aw - 2, ay + ah + 15);
    const tw = g.measureText(ht).width;
    g.beginPath(); g.arc(ax + aw - 2 - tw - 6, ay + ah + 12, 2.2, 0, 7); g.fill();
    g.textAlign = 'left';
    g.restore();
  }

  function compact(g, s, shown) {
    const c = colorFor(s.fps), h = 38;
    g.font = `700 19px ${FONT}`; const nw = g.measureText(String(shown)).width;
    g.font = `700 9.5px ${FONT}`; const uw = g.measureText('FPS').width;
    g.font = `700 10px ${FONT}`; const low = `%1 ${s.low1}`, lw = g.measureText(low).width;
    const w = 30 + nw + 4 + uw + 21 + lw + 14;
    g.save(); g.translate(10, 10);
    glass(g, w, h, h / 2, c);
    dot(g, 17, h / 2, 3.6, c);
    g.textBaseline = 'middle';
    g.font = `700 19px ${FONT}`; g.fillStyle = '#f6f8fc'; g.fillText(String(shown), 29, h / 2 + 1);
    g.font = `700 9.5px ${FONT}`; g.fillStyle = `rgb(${c})`; g.fillText('FPS', 29 + nw + 4, h / 2 + 3);
    const x = 29 + nw + 4 + uw;
    g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x + 10, h * .28, 1, h * .44);
    g.font = `700 10px ${FONT}`; g.fillStyle = `rgb(${colorFor(s.low1)})`; g.fillText(low, x + 21, h / 2 + 1);
    g.restore();
  }

  const state = canvases.map(cv => ({ cv, g: cv.getContext('2d'), shown: NaN, w: +cv.getAttribute('width'), h: +cv.getAttribute('height') }));
  function size() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    state.forEach(st => {
      st.cv.style.width = st.w + 'px'; st.cv.style.height = st.h + 'px';
      st.cv.width = Math.round(st.w * dpr); st.cv.height = Math.round(st.h * dpr); st.dpr = dpr;
    });
  }
  // Resizing a canvas clears it, so draw again at once.
  addEventListener('resize', () => { size(); draw(); }); size();

  const t0 = performance.now();
  function draw() {
    const s = demo(still ? 9.5 : 9.5 + (performance.now() - t0) / 1000);
    state.forEach(st => {
      const r = st.cv.getBoundingClientRect();
      if (r.bottom < -50 || r.top > innerHeight + 50) return;
      st.shown = isNaN(st.shown) ? s.fps : st.shown + (s.fps - st.shown) * 0.35;
      const g = st.g;
      g.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
      g.clearRect(0, 0, st.w, st.h);
      (st.cv.dataset.style === 'compact' ? compact : detailed)(g, s, Math.round(st.shown));
    });
  }
  draw();
  if (!still) setInterval(draw, 100);
})();
