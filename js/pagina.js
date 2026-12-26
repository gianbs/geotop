(function () {
  const { br, dms, calc, sides, toLatLon, crosses } = window.Geo;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- botão principal: ver js/config.js ---------- */
  const cfg = window.GEOTOP || {};
  $$('[data-acesso]').forEach(a => {
    if (cfg.link) {
      a.href = cfg.link;
      a.toggleAttribute('download', /\.apk$/i.test(cfg.link));
    }
    if (cfg.textoBotao) a.querySelector('.rotulo').textContent = cfg.textoBotao;
    a.querySelector('.detalhe').textContent = cfg.detalhe || '';
  });

  const zap = String(cfg.whatsapp || '').replace(/\D/g, '');
  if (zap) {
    $$('[data-zap]').forEach(a => { a.href = `https://wa.me/${zap}?text=${encodeURIComponent(cfg.mensagem || '')}`; });
    $$('[data-zap-numero]').forEach(x => { x.textContent = zap.replace(/^55(\d\d)(\d{4,5})(\d{4})$/, '($1) $2-$3'); });
  }

  /* ---------- tutorial de instalação: abre junto com o download ---------- */
  const tutorial = $('#tutorial');
  if (/\.apk$/i.test(cfg.link || '') && tutorial.showModal) {
    const aviso = $('#tut-aviso'), baixando = aviso.textContent, android = /Android/i.test(navigator.userAgent);
    const abrirTutorial = baixou => {
      aviso.textContent = !android ? `O GeoTop funciona em celulares Android. Abra ${location.host}${location.pathname.replace(/index\.html$/, '')} no navegador do celular e baixe por lá.`
        : baixou ? baixando : 'Baixe o arquivo e siga estes passos no celular. Os nomes mudam um pouco conforme a marca.';
      tutorial.showModal();
      $('.tut-corpo').scrollTop = 0;
      $('#t-tut').focus();
    };
    $('#de-novo').href = cfg.link;
    $('#ver-tutorial').hidden = false;
    $('#ver-tutorial').addEventListener('click', () => abrirTutorial(false));
    $$('[data-acesso]').forEach(a => a.addEventListener('click', () => abrirTutorial(true)));
    $('#fechar-tutorial').addEventListener('click', () => tutorial.close());
    tutorial.addEventListener('click', e => { if (e.target === tutorial) tutorial.close(); });
  }

  /* ---------- menu no celular (sem JavaScript, os links ficam à vista) ---------- */
  const menu = $('#menu');
  const abrirMenu = on => {
    menu.setAttribute('aria-expanded', on);
    menu.firstElementChild.textContent = on ? 'Fechar' : 'Menu';
  };
  menu.hidden = false;
  menu.addEventListener('click', () => abrirMenu(menu.getAttribute('aria-expanded') !== 'true'));
  $('#secoes').addEventListener('click', e => { if (e.target.closest('a')) abrirMenu(false); });
  $('.topo').addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') { abrirMenu(false); menu.focus(); }
  });

  /* ---------- folhas (inclusive o memorial) e CSV só para leitura ---------- */
  for (const el of $$('.doc, .csv'))
    for (const t of ['copy', 'cut', 'contextmenu', 'dragstart', 'selectstart'])
      el.addEventListener(t, e => e.preventDefault());

  /* ---------- levantamento de exemplo do app ---------- */
  const nomes = ['Estrada Vicinal da Boa Esperança', 'Terras de José Alves Pereira', 'Riacho Fundo', 'Terras de Maria do Carmo Lima'];
  const original = [
    [455218.45, 9389731.21, 0], [455270.44, 9389720.24, 0], [455296.31, 9389709.64, 0], [455311.09, 9389698.53, 1],
    [455331.30, 9389587.53, 2], [455242.80, 9389561.90, 3], [455196.30, 9389612.40, 3], [455188.70, 9389684.10, 3]
  ];
  const novo = () => original.map(([e, n, c]) => ({ e, n, conf: c }));
  let v = novo(), sel = -1, formato = 'pontos', aba = 'planta';

  /* ---------- memorial ---------- */
  const coord = i => `<span class="pt" data-p="${i}">P${i}, de coordenadas N ${br(v[i].n)} m e E ${br(v[i].e)} m</span>`;
  function textoPontos(c) {
    let t = `<p>Inicia-se a descrição deste perímetro no vértice ${coord(0)}`, last = -1;
    for (const s of c.segs) {
      t += `<span>`;
      if (v[s.i].conf !== last) {
        last = v[s.i].conf;
        t += `; deste, segue confrontando com ${nomes[last]}, com os seguintes azimutes e distâncias: `;
      } else t += '; ';
      t += `<span class="md" data-a="${s.i}" data-b="${s.j}">${dms(s.az)} e ${br(s.dist)} m</span> até o vértice `;
      t += s.j === 0 ? 'P0, ponto inicial da descrição deste perímetro.' : coord(s.j);
      t += '</span>';
    }
    return t + '</p>';
  }
  function textoLados(c) {
    return '<p>O imóvel possui os seguintes limites e confrontações:</p>' + sides(v, c.segs).map(l =>
      `<p>Ao ${l.side}, confronta com ${nomes[l.conf]}, ` + l.parts.map(t =>
        `do vértice ${coord(t.from)}, ao vértice ${coord(t.to)}, na extensão de ${br(t.dist)} m`).join('; e ') + '.</p>').join('');
  }
  const campos = c => [
    ['Imóvel', 'Sítio Boa Esperança'], ['Município/UF', 'Senador Pompeu/CE'], ['Comarca', 'Senador Pompeu'], ['Matrícula', '12.483'],
    ['Área', `${br(c.area / 1e4, 4)} ha (${br(c.area)} m²)`], ['Perímetro', `${br(c.per)} m`],
    ['Sistema', 'SIRGAS 2000, UTM fuso 24 Sul, MC 39° W']
  ].map(([k, x]) => `<div><dt>${k}:</dt><dd>${x}</dd></div>`).join('');
  const hoje = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());

  /* ---------- medidas ao lado do mapa ---------- */
  function pintarMedidas(c) {
    $('#t-area').textContent = $('#r-area').textContent = `${br(c.area / 1e4, 4)} ha`;
    $('#t-m2').textContent = `${br(c.area)} m²`;
    $('#t-per').textContent = $('#r-per').textContent = `${br(c.per)} m`;
    $('#vizinhos').innerHTML = nomes.map((nome, k) => {
      const lados = c.segs.filter(s => v[s.i].conf === k);
      return `<li><p><span>${nome}</span><b>${br(lados.reduce((t, s) => t + s.dist, 0))} m</b></p><p class="lados">` +
        lados.map(s => `<span class="lado${s.i === sel || s.j === sel ? ' on' : ''}" data-s="${s.i}">P${s.i} a P${s.j}: ${br(s.dist)} m</span>`).join('') + '</p></li>';
    }).join('');
  }

  /* ---------- carta ---------- */
  const NS = 'http://www.w3.org/2000/svg', carta = $('#carta'), mapa = $('#mapa');
  const E0 = 455260, N0 = 9389646;
  const rio = [[-760, -205], [-420, -120], [-190, -152], [-85, -112], [-15, -92], [38, -78], [78, -68], [140, -28], [290, -62], [470, 5], [760, -30]];
  const via = [[-760, 190], [-470, 118], [-230, 142], [-95, 108], [-40, 99], [12, 89], [44, 77], [66, 62], [112, 58], [260, 104], [460, 76], [760, 130]];
  const clareiras = [[-250, 30, 95, 60], [190, 150, 120, 55], [230, -130, 110, 50], [-560, 20, 130, 80], [520, 160, 120, 70]];

  // Catmull-Rom para bézier
  function curva(p, fecha) {
    let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i - 1] || (fecha ? p[p.length - 2] : p[i]), b = p[i], c = p[i + 1], e = p[i + 2] || (fecha ? p[1] : c);
      d += `C${[b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]].map(x => x.toFixed(1)).join(' ')}`;
    }
    return d;
  }
  const yRio = x => { let i = 1; while (i < rio.length - 1 && rio[i][0] < x) i++; const [a, b] = [rio[i - 1], rio[i]]; let t = Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))); t = t * t * (3 - 2 * t); return a[1] + (b[1] - a[1]) * t; };
  const morros = [[-330, 190, 150, 46], [330, 235, 170, 52], [90, 40, 120, 9], [-150, -300, 160, 40], [430, -260, 190, 44], [-640, -40, 130, 26], [640, 60, 120, 24]];
  function altura(x, y) {
    let h = 34 * Math.tanh(Math.abs(y - yRio(x)) / 190) + 3 * Math.sin(x / 71 + y / 130) + 2.2 * Math.sin(y / 47 - x / 160);
    for (const [a, b, r, k] of morros) h += k * Math.exp(-((x - a) ** 2 + (y - b) ** 2) / (r * r));
    return h;
  }
  // Curvas de nível por marching squares; segmentos encadeados por célula.
  function curvas() {
    const X = 760, Y = 330, p = 10, nx = 2 * X / p, ny = 2 * Y / p, h = [];
    for (let j = 0; j <= ny; j++) { h.push([]); for (let i = 0; i <= nx; i++) h[j].push(altura(-X + i * p, -Y + j * p)); }
    let fina = '', mestra = '';
    for (let nv = 5, k = 0; nv < 110; nv += 5, k++) {
      const prox = new Map(), segs = [];
      const pt = (i, j, lado) => {
        const [a, b, c, d] = lado === 0 ? [i, j, i + 1, j] : lado === 1 ? [i + 1, j, i + 1, j + 1] : lado === 2 ? [i, j + 1, i + 1, j + 1] : [i, j, i, j + 1];
        const t = (nv - h[b][a]) / (h[d][c] - h[b][a]);
        return ((-X + (a + (c - a) * t) * p).toFixed(1)) + ' ' + ((-Y + (b + (d - b) * t) * p).toFixed(1));
      };
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const q = (h[j][i] > nv) | (h[j][i + 1] > nv) << 1 | (h[j + 1][i + 1] > nv) << 2 | (h[j + 1][i] > nv) << 3;
        const l = { 1: [3, 0], 2: [0, 1], 3: [3, 1], 4: [1, 2], 5: [3, 0, 1, 2], 6: [0, 2], 7: [3, 2], 8: [2, 3], 9: [0, 2], 10: [0, 1, 2, 3], 11: [1, 2], 12: [1, 3], 13: [0, 1], 14: [3, 0] }[q];
        if (l) for (let z = 0; z < l.length; z += 2) {
          const s = { a: pt(i, j, l[z]), b: pt(i, j, l[z + 1]) };
          segs.push(s);
          for (const e of [s.a, s.b]) prox.has(e) ? prox.get(e).push(s) : prox.set(e, [s]);
        }
      }
      let d = '';
      for (const s of segs) {
        if (s.ok) continue;
        s.ok = true;
        const linha = [s.a, s.b];
        for (const fim of [1, 0]) for (;;) {
          const e = fim ? linha[linha.length - 1] : linha[0], o = prox.get(e).find(x => !x.ok);
          if (!o) break;
          o.ok = true;
          const w = o.a === e ? o.b : o.a;
          fim ? linha.push(w) : linha.unshift(w);
        }
        if (linha.length > 5) d += 'M' + linha.join('L');
      }
      k % 5 === 4 ? mestra += d : fina += d;
    }
    return [fina, mestra];
  }

  const [fina, mestra] = curvas();
  carta.innerHTML = `
    <g id="terreno">
      ${clareiras.map(([x, y, a, b], i) => `<path class="campo-aberto" d="${curva([...Array(9)].map((_, k) => { const t = k / 8 * 2 * Math.PI, r = 1 + .16 * Math.sin(3 * t + i); return [x + a * r * Math.cos(t), y + b * r * Math.sin(t)]; }), true)}Z"/>`).join('')}
      <path class="curva" d="${fina}"/><path class="curva mestra" d="${mestra}"/>
      <path class="agua" d="${curva(rio)}"/><path class="estrada-b" d="${curva(via)}"/><path class="estrada" d="${curva(via)}"/>
    </g>
    <path id="p-via" fill="none"/><path id="p-rio" fill="none"/>
    <g id="nomes"></g>
    <path class="lote" id="lote"/><path class="divisa-b" id="divisa-b"/><path class="divisa" id="divisa"/>
    <g id="rotulos" aria-hidden="true"></g><g id="verts"></g>`;

  let S = 2, ox = 0, oy = 0, W = 0, H = 0, livre = 0, avanco = calmo ? 1 : 0;
  const px = p => [(p.e - E0) * S + ox, -(p.n - N0) * S + oy];
  const lx = ([x, y]) => [x * S + ox, -y * S + oy];

  const verts = $('#verts');
  verts.innerHTML = v.map((_, i) => `<g class="vert" data-i="${i}" tabindex="0" role="button"><circle class="alvo" r="24"/><circle class="halo" r="17"/><circle class="foco" r="15"/><circle class="bola" r="8.5"/></g>`).join('');

  function medir() {
    const r = carta.getBoundingClientRect(), f = $('#medidas').getBoundingClientRect();
    W = r.width; H = r.height;
    const lado = f.top < r.bottom - 20;
    livre = lado ? f.left : W;
    // entre celular e computador a leitura vira uma faixa sob o lote
    const caixa = $('.leitura').getBoundingClientRect(), faixa = lado && caixa.width > livre * .8 ? caixa.height : 0;
    const margem = lado ? 230 : 130;
    S = Math.min((H - faixa - (lado ? 170 : 110)) / 170, (livre - margem) / 143);
    S = Math.max(1.1, Math.min(S, 2.7));
    // no computador o lote desvia da caixa de leitura, à esquerda
    ox = faixa ? livre / 2 : lado ? livre / 2 + Math.min(60, livre * .07) : W / 2;
    oy = (H - faixa) / 2 + (lado ? 4 : 2);
    carta.setAttribute('viewBox', `0 0 ${W} ${H}`);
    $('#terreno').setAttribute('transform', `translate(${ox} ${oy}) scale(${S} ${-S})`);
    $('#p-via').setAttribute('d', curva(via.slice(3, 8).map(lx)));
    $('#p-rio').setAttribute('d', curva(rio.slice(3, 8).map(lx)));
    const t = (x, y, ls, anc) => { const [a, b] = lx([x, y]); return `<text class="nome" text-anchor="${anc}" x="${a}" y="${b}">${ls.map((l, i) => `<tspan x="${a}" dy="${i ? 16 : 0}">${l}</tspan>`).join('')}</text>`; };
    $('#nomes').innerHTML =
      `<text class="nome" dy="${-S * 3.5 - 7}"><textPath href="#p-via" startOffset="46%" text-anchor="middle">Estrada Vicinal da Boa Esperança</textPath></text>` +
      `<text class="nome-agua" dy="${S * 2.5 + 17}"><textPath href="#p-rio" startOffset="52%" text-anchor="middle">Riacho Fundo</textPath></text>` +
      t(lado ? 84 : 72, 14, lado ? ['Terras de José', 'Alves Pereira'] : ['José', 'Alves', 'Pereira'], 'start') +
      t(lado ? -88 : -76, 8, lado ? ['Terras de Maria', 'do Carmo Lima'] : ['Maria', 'do Carmo', 'Lima'], 'end');
  }

  function pintarCarta(c) {
    const P = v.map(px), n = P.length;
    let d = `M${P[0]}`, resto = avanco * c.per, feitos = 0;
    for (const s of c.segs) {
      if (resto <= 0) break;
      const k = Math.min(1, resto / s.dist), a = P[s.i], b = P[s.j];
      d += `L${a[0] + (b[0] - a[0]) * k} ${a[1] + (b[1] - a[1]) * k}`;
      resto -= s.dist;
      if (k >= .999) feitos++;
    }
    if (avanco >= 1) { d += 'Z'; feitos = n; }
    $('#divisa').setAttribute('d', d); $('#divisa-b').setAttribute('d', d);
    $('#lote').setAttribute('d', `M${P.join('L')}Z`);
    $('#lote').style.opacity = avanco >= 1 ? 1 : 0;

    const cx = P.reduce((t, p) => t + p[0], 0) / n, cy = P.reduce((t, p) => t + p[1], 0) / n;
    let rot = '';
    if (avanco >= 1) for (const s of c.segs) {
      const a = P[s.i], b = P[s.j], len = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (len < 74) continue;
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, q = Math.hypot(cx - mx, cy - my) || 1;
      rot += `<text text-anchor="middle" x="${mx + (cx - mx) / q * 34}" y="${my + (cy - my) / q * 20 + 5}">${br(s.dist)} m</text>`;
    }
    [...verts.children].forEach((g, i) => {
      g.setAttribute('transform', `translate(${P[i]})`);
      g.style.visibility = i <= feitos ? 'visible' : 'hidden';
      g.classList.toggle('on', i === sel);
      g.setAttribute('aria-label', `Vértice P${i}, E ${br(v[i].e)}, N ${br(v[i].n)}. Use as setas para mover.`);
      if (i <= feitos) {
        const q = Math.hypot(P[i][0] - cx, P[i][1] - cy) || 1;
        rot += `<text text-anchor="middle" x="${P[i][0] - (P[i][0] - cx) / q * 24}" y="${P[i][1] - (P[i][1] - cy) / q * 22 + 5}">P${i}</text>`;
      }
    });
    $('#rotulos').innerHTML = rot;
    $$('.lado').forEach(x => x.classList.toggle('feito', +x.dataset.s < feitos));
  }

  function pintar() {
    const c = calc(v);
    pintarMedidas(c); pintarCarta(c);
    $('#voltar').hidden = v.every((p, i) => p.e === original[i][0] && p.n === original[i][1]);
    pintarDoc(c);
    $('#csv').textContent = 'PONTOS,X,Y\n' + v.map((p, i) => `P${i},${p.e.toFixed(2)},${p.n.toFixed(2)}`).join('\n');
  }

  /* ---------- mover vértices ---------- */
  function mover(i, x, y) {
    x = Math.max(16, Math.min(livre - 16, x)); y = Math.max(16, Math.min(H - 16, y));
    const antes = v[i];
    v[i] = { ...antes, e: +(E0 + (x - ox) / S).toFixed(2), n: +(N0 - (y - oy) / S).toFixed(2) };
    if (crosses(v)) { v[i] = antes; return; } // a divisa não pode cruzar a si mesma
    pintar();
  }
  let arrasto = null;
  verts.addEventListener('pointerdown', e => {
    const g = e.target.closest('.vert');
    if (!g) return;
    terminarAbertura();
    sel = +g.dataset.i;
    const r = carta.getBoundingClientRect(), [x, y] = px(v[sel]);
    arrasto = { dx: e.clientX - r.left - x, dy: e.clientY - r.top - y };
    g.setPointerCapture(e.pointerId);
    pintar();
  });
  verts.addEventListener('pointermove', e => {
    if (!arrasto) return;
    const r = carta.getBoundingClientRect();
    mover(sel, e.clientX - r.left - arrasto.dx, e.clientY - r.top - arrasto.dy);
  });
  for (const t of ['pointerup', 'pointercancel']) verts.addEventListener(t, () => { arrasto = null; });
  verts.addEventListener('focusin', e => {
    const g = e.target.closest('.vert');
    if (!g || arrasto) return;
    terminarAbertura(); sel = +g.dataset.i; pintar();
  });
  verts.addEventListener('keydown', e => {
    const k = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (!k) return;
    e.preventDefault();
    terminarAbertura();
    sel = +e.target.closest('.vert').dataset.i;
    const [x, y] = px(v[sel]), passo = S * (e.shiftKey ? 10 : 1);
    mover(sel, x + k[0] * passo, y + k[1] * passo);
  });
  $('#voltar').addEventListener('click', () => { v = novo(); sel = -1; pintar(); verts.children[0].focus({ preventScroll: true }); });

  $('#folha-doc').addEventListener('click', e => {
    const b = e.target.closest('[data-formato]');
    if (!b) return;
    formato = b.dataset.formato;
    pintarDoc();
    $(`[data-formato=${formato}]`).focus({ preventScroll: true });
  });

  /* ---------- documentos ---------- */
  const tabela = (h, l) => `<table><thead><tr>${h.map(x => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${l.map(r => `<tr>${r.map((x, i) => `<td${i < r.length - 1 || /^[\d-]/.test(x) ? ' class="n"' : ''}>${x}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const cab = c => `<dl class="campos">${campos(c)}</dl>`;

  function planta(c) {
    const w = 497, h = 440, pad = 62;
    const es = v.map(p => p.e), ns = v.map(p => p.n);
    const e0 = Math.min(...es), e1 = Math.max(...es), n0 = Math.min(...ns), n1 = Math.max(...ns);
    const escala = (m, pts) => { const q = m / (pts * .0254 / 72); for (let k = 1; ; k *= 10) for (const s of [100, 200, 250, 500, 750]) if (s * k >= q) return s * k; };
    const esc = Math.max(escala(e1 - e0, w - 2 * pad), escala(n1 - n0, h - 2 * pad)), k = 72 / .0254 / esc;
    const P = v.map(p => [w / 2 + (p.e - (e0 + e1) / 2) * k, h / 2 - (p.n - (n0 + n1) / 2) * k]);
    const cx = P.reduce((t, p) => t + p[0], 0) / P.length, cy = P.reduce((t, p) => t + p[1], 0) / P.length;
    const fora = { NORTE: [0, -1], SUL: [0, 1], LESTE: [1, 0], OESTE: [-1, 0] };
    const txt = (x, y, t, z, b) => `<text x="${x}" y="${y}" font-size="${z}" ${b ? 'font-weight="700"' : ''} text-anchor="middle">${t}</text>`;
    let r = '';
    P.forEach((p, i) => { const q = Math.hypot(p[0] - cx, p[1] - cy) || 1; r += txt(p[0] + (p[0] - cx) / q * 12, p[1] + (p[1] - cy) / q * 11 + 3, 'P' + i, 9, 1); });
    const ditos = {};
    for (const s of c.segs) {
      const a = P[s.i], b = P[s.j], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, [x, y] = fora[s.side], id = v[s.i].conf;
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) >= 40) r += txt(mx - x * 21, my - y * 10 + 3, br(s.dist), 8.5);
      if (!ditos[id] || ditos[id].d < s.dist) ditos[id] = { d: s.dist, x: Math.max(48, Math.min(w - 48, mx + x * 54)), y: my + y * 30 };
    }
    for (const id in ditos) {
      const t = nomes[id].split(' '), m = Math.ceil(t.length / 2), o = ditos[id];
      r += txt(o.x, o.y, t.slice(0, m).join(' '), 9) + (t.length > m ? txt(o.x, o.y + 11, t.slice(m).join(' '), 9) : '');
    }
    return `<h3>PLANTA DO IMÓVEL</h3>
      <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Planta do Sítio Boa Esperança em escala 1 para ${esc}" font-family="Noto Sans, sans-serif" fill="#1a1a1a">
      <rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" fill="none" stroke="#1a1a1a"/>
      <path d="M${P.join('L')}Z" fill="none" stroke="#FF5A14" stroke-width="1.8"/>${P.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="2.2"/>`).join('')}
      <path d="M${w - 24} 24l-6 22 6-5 6 5z"/>${txt(w - 24, 18, 'N', 11, 1)}${r}</svg>
      <p>Escala 1:${esc} (imprimir em A4, tamanho real). Norte de quadrícula UTM, distâncias em metros.</p>${cab(c)}`;
  }
  const docs = {
    planta,
    areas(c) {
      const t = {};
      c.segs.forEach(s => { const n = nomes[v[s.i].conf]; t[n] = (t[n] || 0) + s.dist; });
      return `<h3>QUADRO DE ÁREAS E MEDIDAS</h3>${cab(c)}<h4>LADOS DO PERÍMETRO</h4>` +
        tabela(['Lado', 'Azimute', 'Distância (m)', 'Confrontante'], c.segs.map(s => [`P${s.i} - P${s.j}`, dms(s.az), br(s.dist), nomes[v[s.i].conf]])) +
        '<h4>EXTENSÃO POR CONFRONTANTE</h4>' + tabela(['Confrontante', 'Extensão (m)'], Object.entries(t).map(([a, b]) => [`<span style="white-space:normal">${a}</span>`, br(b)]));
    },
    coord(c) {
      return `<h3>PLANILHA DE COORDENADAS</h3>${cab(c)}<h4>PONTOS</h4>` + tabela(['Ponto', 'X (E) m', 'Y (N) m', 'Latitude', 'Longitude'],
        v.map((p, i) => { const g = toLatLon(p.e, p.n, 24); return ['P' + i, br(p.e), br(p.n), br(g.lat, 7), br(g.lon, 7)]; }));
    },
    memorial(c) {
      const botao = (id, t) => `<button type="button" data-formato="${id}" aria-pressed="${formato === id}">${t}</button>`;
      return `<div class="formato" role="group" aria-label="Formato do memorial">${botao('pontos', 'Todos os pontos')}${botao('lados', 'Por lados')}</div>
        <h3>MEMORIAL DESCRITIVO</h3>${cab(c)}<h4>DESCRIÇÃO DO PERÍMETRO</h4>${formato === 'pontos' ? textoPontos(c) : textoLados(c)}
        <p>Todas as coordenadas aqui descritas estão georreferenciadas ao Sistema Geodésico Brasileiro e encontram-se representadas no Sistema UTM, referenciadas ao Meridiano Central 39° WGr, fuso 24 Sul, tendo como Datum o SIRGAS 2000. Todos os azimutes e distâncias, área e perímetro foram calculados no plano de projeção UTM.</p>
        <p style="text-align:right">Senador Pompeu, ${hoje}.</p>`;
    },
    anuencia(c) {
      const s = c.segs.filter(x => v[x.i].conf === 1), nome = nomes[1];
      return `<h3>DECLARAÇÃO DE ANUÊNCIA DE CONFRONTANTE</h3><dl class="campos"><div><dt>Imóvel:</dt><dd>Sítio Boa Esperança</dd></div><div><dt>Município/UF:</dt><dd>Senador Pompeu/CE</dd></div><div><dt>Confrontação:</dt><dd>${nome}</dd></div></dl>
        <p>Eu, ______________________________, CPF/CNPJ ____________________, na qualidade de proprietário(a) ou possuidor(a) do imóvel confrontante identificado neste documento como "${nome}", declaro que conheço os limites indicados no levantamento topográfico do imóvel "Sítio Boa Esperança", e que concordo com a divisa comum descrita abaixo, nada tendo a opor quanto a ela.</p>
        <h4>DIVISA COMUM</h4>` + tabela(['Do ponto', 'Ao ponto', 'Azimute', 'Distância (m)'], s.map(x => [...[x.i, x.j].map(i => `P${i} (E ${br(v[i].e)};<br>N ${br(v[i].n)})`), dms(x.az), br(x.dist)])) +
        `<p>Extensão total: ${br(s.reduce((a, x) => a + x.dist, 0))} m. Sistema: SIRGAS 2000, UTM fuso 24 Sul, MC 39° W.</p><p style="text-align:right">Senador Pompeu, ____ de ________________ de ______.</p>
        <div class="assina"><span>Confrontante</span><span>Proprietário(a)</span></div>`;
    }
  };
  function pintarDoc(c) { $('#folha-doc').classList.toggle('coord', aba === 'coord'); $('#folha-doc').innerHTML = docs[aba](c || calc(v));
    // marca no memorial o que mudou com o ponto movido
    $$('.doc .pt').forEach(x => x.classList.toggle('on', +x.dataset.p === sel));
    $$('.doc .md').forEach(x => x.classList.toggle('on', +x.dataset.a === sel || +x.dataset.b === sel));
  }
  const abas = $$('[role=tab]');
  function abrirAba(b, foco) {
    aba = b.id.slice(4);
    abas.forEach(x => { x.setAttribute('aria-selected', x === b); x.tabIndex = x === b ? 0 : -1; });
    $('#folha-doc').setAttribute('aria-labelledby', b.id);
    if (foco) b.focus();
    pintarDoc();
  }
  abas.forEach((b, i) => {
    b.addEventListener('click', () => abrirAba(b));
    b.addEventListener('keydown', e => {
      const p = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: abas.length - 1 }[e.key];
      if (p === undefined) return;
      e.preventDefault(); abrirAba(abas[(p + abas.length) % abas.length], true);
    });
  });

  /* ---------- caminhamento das etapas ---------- */
  function caminhar() {
    const s = $('.caminho-caixa svg'), r = s.getBoundingClientRect();
    if (!r.width) return;
    const p = $$('.caminho li').map((li, i) => [(li.offsetLeft + 10) / r.width * 100, 92 + [-36, -78, -46, -86][i] + 10]);
    s.querySelector('path').setAttribute('d', 'M' + p.join('L'));
  }

  /* ---------- abertura: o perímetro é percorrido uma vez ---------- */
  let quadro = 0;
  function terminarAbertura() {
    if (avanco >= 1) return;
    cancelAnimationFrame(quadro); avanco = 1;
    $('#medidas').classList.remove('andando');
    pintarCarta(calc(v));
  }
  medir(); pintar(); caminhar();
  if (!calmo) {
    $('#medidas').classList.add('andando');
    let t0;
    const passo = t => {
      t0 ??= t;
      avanco = Math.min(.9999, (t - t0) / 3400);
      if (t - t0 >= 3400) return terminarAbertura();
      pintarCarta(calc(v)); quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
  }
  let espera;
  addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(() => { medir(); pintarCarta(calc(v)); caminhar(); }, 80); });
})();
