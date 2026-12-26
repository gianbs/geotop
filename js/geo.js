// Mesmos cálculos e textos do aplicativo (survey_calc.dart, geo.dart, memorial.dart), no plano UTM.
(function () {
  const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
  const br = (v, d = 2) => v.toFixed(d).replace('.', ',');

  function dms(az) {
    let t = Math.round(az * 360000) % (360 * 360000);
    const d = Math.floor(t / 360000); t -= d * 360000;
    const m = Math.floor(t / 6000), s = (t - m * 6000) / 100;
    return `${String(d).padStart(3, '0')}°${String(m).padStart(2, '0')}'${s.toFixed(2).padStart(5, '0').replace('.', ',')}"`;
  }

  function calc(v) {
    const n = v.length, segs = [];
    let a2 = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = v[i], b = v[j];
      const dist = Math.hypot(b.e - a.e, b.n - a.n);
      const az = (deg(Math.atan2(b.e - a.e, b.n - a.n)) + 360) % 360;
      segs.push({ i, j, az, dist });
      a2 += (a.e - v[0].e) * (b.n - v[0].n) - (b.e - v[0].e) * (a.n - v[0].n);
    }
    const turn = a2 > 0 ? 90 : -90;
    for (const s of segs) {
      const x = (s.az + turn + 360) % 360;
      s.side = x >= 45 && x < 135 ? 'LESTE' : x >= 135 && x < 225 ? 'SUL' : x >= 225 && x < 315 ? 'OESTE' : 'NORTE';
    }
    return { segs, area: Math.abs(a2) / 2, per: segs.reduce((t, s) => t + s.dist, 0) };
  }

  // Trechos vizinhos com o mesmo lado e o mesmo confrontante viram um só.
  function sides(v, segs) {
    const n = segs.length, same = (a, b) => segs[a].side === segs[b].side && v[a].conf === v[b].conf;
    let start = 0;
    while (start < n && same(start, (start - 1 + n) % n)) start++;
    if (start === n) start = 0;
    const out = [];
    for (let x = 0; x < n; x++) {
      const k = (start + x) % n, s = segs[k];
      let l = out.find(o => o.side === s.side && o.conf === v[k].conf);
      if (!l) out.push(l = { side: s.side, conf: v[k].conf, parts: [] });
      if (x > 0 && same(k, (k - 1 + n) % n)) {
        const t = l.parts[l.parts.length - 1]; t.to = s.j; t.dist += s.dist; t.segs.push(k);
      } else l.parts.push({ from: s.i, to: s.j, dist: s.dist, segs: [k] });
    }
    return ['NORTE', 'SUL', 'LESTE', 'OESTE'].flatMap(d => out.filter(o => o.side === d));
  }

  // UTM (SIRGAS 2000 / GRS80) para latitude e longitude, série de Krüger.
  function toLatLon(E, N, zone) {
    const f = 1 / 298.257222101, n = f / (2 - f), n2 = n * n, n3 = n2 * n;
    const A = 6378137 / (1 + n) * (1 + n2 / 4 + n2 * n2 / 64);
    const beta = [n / 2 - 2 / 3 * n2 + 37 / 96 * n3, n2 / 48 + n3 / 15, 17 / 480 * n3];
    const delta = [2 * n - 2 / 3 * n2 - 2 * n3, 7 / 3 * n2 - 8 / 5 * n3, 56 / 15 * n3];
    const xi = (N - 1e7) / (0.9996 * A), eta = (E - 5e5) / (0.9996 * A);
    let x = xi, y = eta;
    beta.forEach((b, k) => {
      const j = 2 * (k + 1);
      x -= b * Math.sin(j * xi) * Math.cosh(j * eta);
      y -= b * Math.cos(j * xi) * Math.sinh(j * eta);
    });
    const chi = Math.asin(Math.sin(x) / Math.cosh(y));
    let phi = chi;
    delta.forEach((d, k) => { phi += d * Math.sin(2 * (k + 1) * chi); });
    return { lat: deg(phi), lon: zone * 6 - 183 + deg(Math.atan2(Math.sinh(y), Math.cos(x))) };
  }

  function crosses(v) {
    const o = (a, b, c) => Math.sign((b.e - a.e) * (c.n - a.n) - (b.n - a.n) * (c.e - a.e));
    const n = v.length;
    for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const a = v[i], b = v[i + 1], c = v[j], d = v[(j + 1) % n];
      if (o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b)) return true;
    }
    return false;
  }

  window.Geo = { br, dms, calc, sides, toLatLon, crosses };
})();
