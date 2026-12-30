'use strict';
// Cada fase é uma pasta em fases/: fase.json (vagas), 0.jpg a 9.jpg (a volta inteira, sem os objetos), tapa.webp (o que fica na frente de cada vaga) e capa.jpg.
// Os objetos procurados são sorteados e colados nas vagas a cada partida, então nunca voltam ao mesmo lugar.
const FASES = [
  { id: 'cozinha', nome: 'Cozinha', em: 'na cozinha', lib: 'liberada' }, { id: 'quartos', nome: 'Quartos', em: 'nos quartos', lib: 'liberados' }, { id: 'jardim', nome: 'Jardim', em: 'no jardim', lib: 'liberado' }, { id: 'banheiro', nome: 'Banheiro', em: 'no banheiro', lib: 'liberado' }, { id: 'sala', nome: 'Sala de estar', em: 'na sala', lib: 'liberada' },
  { id: 'estacionamento', nome: 'Estacionamento', em: 'no estacionamento', lib: 'liberado', m: 1 }, { id: 'piscina', nome: 'Piscina', em: 'na piscina', lib: 'liberada', m: 1 }, { id: 'musculacao', nome: 'Musculação', em: 'na musculação', lib: 'liberada', m: 1 }, { id: 'yoga', nome: 'Yoga', em: 'na yoga', lib: 'liberada', m: 1 }, { id: 'luta', nome: 'Luta', em: 'na luta', lib: 'liberada', m: 1 }, { id: 'lanchonete', nome: 'Lanchonete', em: 'na lanchonete', lib: 'liberada', m: 1 }
];
const MUNDOS = [{ id: 'casa', nome: 'Casa', a: 'a casa' }, { id: 'academia', nome: 'PEC FIT', a: 'a academia' }], doMundo = m => FASES.filter(f => (f.m || 0) === m), mundoDe = id => FASES.find(f => f.id === id)?.m || 0;
const PRONTAS = ['cozinha', 'quartos', 'jardim', 'banheiro', 'sala', 'estacionamento', 'piscina', 'musculacao', 'yoga', 'luta', 'lanchonete'];
const ANIMADAS = ['estacionamento'];   // fases com alguma coisa se mexendo no cenário
const TOTAL = 100, METAS = [40, 70, 100];   // objetos para 1, 2 e 3 estrelas; a primeira libera a próxima fase
const DICAS = 5, DICAS_MAIS = 2, DICAS_CADA = 10;   // dicas no começo, quantas ganha e a cada quantos achados
const url = s => window.VERSAO ? `${s}?v=${window.VERSAO}` : s;   // na versão da internet, força o celular a pegar os arquivos novos
const $ = id => document.getElementById(id);
const tela = $('cena'), pt = tela.getContext('2d', { alpha: false }), fx = $('fx'), pinta = fx.getContext('2d');
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lim = (v, a, b) => Math.max(a, Math.min(b, v)), mod = (a, n) => ((a % n) + n) % n;
let fase, atual, W = 6000, H = 1944, tiles = [], O, O1, atlas, grosso, tapa, itens = [], achados = new Set(), saiu = new Map(), jogando = false;

// ---------- progresso guardado neste aparelho ----------
const le = (k, v) => { try { return JSON.parse(localStorage.getItem(k)) ?? v; } catch { return v; } };
const grava = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const recordes = (() => { const r = le('cade-recordes', {}), o = {}; if (r && typeof r === 'object') for (const f of FASES) { const n = Math.floor(+r[f.id]); if (n > 0) o[f.id] = Math.min(TOTAL, n); } return o; })();   // melhor resultado de cada fase
const estrelasDe = n => METAS.filter(m => n >= m).length;
const liberada = id => { if (window.TUDO) return true; const i = FASES.findIndex(f => f.id === id); return i === 0 || (recordes[FASES[i - 1].id] || 0) >= METAS[0] || (recordes[id] || 0) > 0; };
const pronta = id => !!window.TUDO || PRONTAS.includes(id);
const seguinte = id => FASES[FASES.findIndex(f => f.id === id) + 1];
function guarda() {
  if (achados.size > (recordes[atual] || 0)) { recordes[atual] = achados.size; grava('cade-recordes', recordes); }
  grava('cade-partida-' + atual, { v: fase.versao, i: itens.map(i => [i.v, i.t]), a: [...achados], d: dicasUsadas });
}
const embaralha = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; };

// ---------- sorteio: que objeto vai em cada vaga ----------
function sorteia(antes) {
  const N = fase.tipos, V = fase.vagas, usado = new Map((antes || []).map(([v, t]) => [v, t])), gosta = new Set(fase.gosta);
  const cabe = {}; V.forEach(v => v.k.forEach(k => cabe[N[k]] = (cabe[N[k]] || 0) + 1));
  const tipos = embaralha(Object.keys(cabe).filter(t => cabe[t] > 5)).sort((a, b) => (gosta.has(b) ? Math.random() + .55 : Math.random()) - (gosta.has(a) ? Math.random() + .55 : Math.random())).slice(0, 46), meus = new Set(tipos), q = {}, feito = [];
  const caixa = (v, t) => { const o = O[t]; return [v.x - o.o[0], v.y - o.o[1], o.w, o.h]; };
  const colide = (v, t) => { const [x, y, w, h] = caixa(v, t); return feito.some(([i, u]) => { const b = caixa(V[i], u), dx = mod(b[0] - x + W / 2, W) - W / 2, iw = Math.min(w, dx + b[2]) - Math.max(0, dx), ih = Math.min(y + h, b[1] + b[3]) - Math.max(y, b[1]); return iw > 0 && ih > 0 && iw * ih > .22 * Math.min(w * h, b[2] * b[3]); }); };
  const ordem = embaralha(V.map((_, i) => i)).sort((a, b) => Math.min(20, V[a].k.length) - Math.min(20, V[b].k.length));
  for (const volta of [1, 2]) for (const i of ordem) {
    if (feito.length >= TOTAL) break; if (feito.some(f => f[0] === i)) continue;
    const op = embaralha(V[i].k.map(k => N[k]).filter(t => usado.get(i) !== t && (volta > 1 || meus.has(t)))).sort((a, b) => (q[a] || 0) - (q[b] || 0)), t = op.find(t => (q[t] || 0) < (volta > 1 ? 5 : 4) && !colide(V[i], t));
    if (t) { q[t] = (q[t] || 0) + 1; feito.push([i, t]); }
  }
  return feito;
}
/** recorta do objeto o que está atrás de alguma coisa e escurece conforme a luz do lugar */
function monta(lista) {
  const seg = lista.map(([v, t], n) => {
    const V = fase.vagas[v], o = O[t], k = fase.k, f = 16, c = document.createElement('canvas'), x = c.getContext('2d'), w = o.w + f * 2, h = o.h + f * 2; c.width = Math.ceil(w * k); c.height = Math.ceil(h * k);
    const ox = f + o.o[0], oy = f + o.o[1]; x.scale(k, k);
    x.drawImage(atlas, o.a[0], o.a[1], o.a[2], o.a[3], f, f, o.w, o.h); x.globalCompositeOperation = 'source-atop'; x.fillStyle = `rgba(66,28,26,${(.42 * (1 - V.l)).toFixed(3)})`; x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'destination-over'; const R = Math.min(o.r * 54, o.w * .56), g = x.createRadialGradient(0, 0, 0, 0, 0, R); g.addColorStop(0, 'rgba(60,24,18,.5)'); g.addColorStop(.6, 'rgba(60,24,18,.32)'); g.addColorStop(1, 'rgba(60,24,18,0)'); x.save(); x.translate(ox + 2, Math.min(oy, h - R * .5 - 1)); x.scale(1, .5); x.fillStyle = g; x.beginPath(); x.arc(0, 0, R, 0, 7); x.fill(); x.restore();
    if (V.m) { x.globalCompositeOperation = 'destination-out'; x.drawImage(tapa, V.a[0], V.a[1], V.a[2], V.a[3], ox + V.m[0], oy + V.m[1], V.a[2] / k, V.a[3] / k); }
    const p = []; for (let i = 0; i < o.p.length; i += 2) { const a = o.p[i], b = o.p[i + 1]; if (V.m) { const gx = Math.floor((a - V.m[0]) * k / 15), gy = Math.floor((b - V.m[1]) * k / 15); if (gx >= 0 && gy >= 0 && gx < V.g[0] && V.g[1][gy * V.g[0] + gx] === '1') continue; } p.push(mod(V.x + a, W), V.y + b); }
    let sx = 0, sy = 0; for (let i = 0; i < p.length; i += 2) { sx += mod(p[i] - V.x + W / 2, W) - W / 2; sy += p[i + 1]; } const m = Math.max(1, p.length / 2);
    return { id: n, v, t, d: V.d, c: [mod(V.x + sx / m, W), sy / m], cheio: [mod(V.x - o.o[0] + o.w / 2, W), V.y - o.o[1] + o.h / 2], p, bmp: c, x: V.x - ox, y: V.y - oy, w, h };
  });
  return seg;
}
/** quem estava no meio da cozinha 3D continua na desenhada com os mesmos objetos e achados; os que faltam achar escolhem lugar primeiro */
function muda(lista, achou) {
  const V = fase.vagas, N = fase.tipos, livres = new Set(V.keys()), feito = Array(TOTAL), ja = new Set(achou), postos = [];
  const caixa = (v, t) => { const o = O[t]; return [V[v].x - o.o[0], V[v].y - o.o[1], o.w, o.h]; };
  const colide = (v, t) => { const [x, y, w, h] = caixa(v, t); return postos.some(b => { const dx = mod(b[0] - x + W / 2, W) - W / 2, iw = Math.min(w, dx + b[2]) - Math.max(0, dx), ih = Math.min(y + h, b[1] + b[3]) - Math.max(y, b[1]); return iw > 0 && ih > 0 && iw * ih > .22 * Math.min(w * h, b[2] * b[3]); }); };
  const cabem = t => { const k = N.indexOf(t); return k < 0 ? [] : embaralha([...livres].filter(v => V[v].k.includes(k))); };
  const ordem = lista.map((_, n) => n).sort((a, b) => ja.has(a) - ja.has(b) || cabem(lista[a][1]).length - cabem(lista[b][1]).length);
  for (const n of ordem) {
    let t = lista[n][1], v = cabem(t).find(v => ja.has(n) || !colide(v, t));
    if (v === undefined) for (const w of embaralha([...livres])) { const u = embaralha(V[w].k.map(k => N[k])).find(u => O[u] && !colide(w, u)); if (u) { v = w; t = u; break; } }
    if (v === undefined) { v = [...livres][0]; if (v === undefined) return null; t = N[V[v].k[0]]; }
    livres.delete(v); feito[n] = [v, t]; if (!ja.has(n)) postos.push(caixa(v, t));
  }
  return feito;
}
const naFrente = () => itens.slice().sort((a, b) => a.d - b.d); let ordemPinta = [];
const tiposDe = () => [...new Set(itens.map(i => i.t))];

// ---------- câmera: a cena dá a volta (x sem fim), y preso, gira para qualquer lado ----------
// cam.x, cam.y = ponto da cena que está no meio da área livre; cam.a = giro em radianos
const cam = { x: 0, y: 0, z: .4, a: 0 }; let vw = 0, vh = 0, area = { t: 0, b: 0 }, meio = [0, 0], zIni = .4, dpr = 1, sujo = true, anim = 0, vel = { x: 0, y: 0 }, andando = false;
function medir() {
  vw = innerWidth; vh = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2);
  for (const c of [tela, fx]) { c.width = Math.round(vw * dpr); c.height = Math.round(vh * dpr); }
  pinta.setTransform(dpr, 0, 0, dpr, 0, 0);
  const P = document.querySelector('header').getBoundingClientRect(), B = $('baixo').getBoundingClientRect();
  area = { t: Math.round(P.bottom + 4), b: Math.round(B.top) }; meio = [vw / 2, (area.t + area.b) / 2];
  zIni = Math.max(zMin(0) * 1.12, vw < 600 ? .36 : .45);
}
/** quanto da cena cabe na área livre com este giro, em pixels da tela: [largura, altura] */
const vao = a => { const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), h = area.b - area.t; return [vw * c + h * s, vw * s + h * c]; };
const zMin = a => { const [x, y] = vao(a); return Math.max(y / H, x * 1.02 / W); }, zMax = () => zIni * 4;
const volta = a => Math.atan2(Math.sin(a), Math.cos(a));
function prende() { cam.a = volta(cam.a); cam.z = lim(cam.z, zMin(cam.a), zMax()); cam.x = mod(cam.x, W); const m = vao(cam.a)[1] / 2 / cam.z; cam.y = m * 2 >= H ? H / 2 : lim(cam.y, m, H - m); }
const mostra = () => { prende(); sujo = true; $('norte').hidden = Math.abs(cam.a) < .03; $('norte').firstElementChild.style.transform = `rotate(${cam.a}rad)`; };
/** da tela para a cena e da cena para a tela (na cópia mais perto do meio) */
const passo = (dx, dy) => { const c = Math.cos(cam.a) / cam.z, s = Math.sin(cam.a) / cam.z; return [dx * c + dy * s, dy * c - dx * s]; };
const naCena = (px, py) => { const [x, y] = passo(px - meio[0], py - meio[1]); return [cam.x + x, cam.y + y]; };
function naTela(x, y) { const dx = (mod(x - cam.x + W / 2, W) - W / 2) * cam.z, dy = (y - cam.y) * cam.z, c = Math.cos(cam.a), s = Math.sin(cam.a); return [meio[0] + dx * c - dy * s, meio[1] + dx * s + dy * c]; }
/** muda zoom e giro mantendo parado o ponto que está embaixo do dedo */
function mexe(px, py, z, a) { const [x, y] = naCena(px, py); cam.a = volta(a); cam.z = lim(z, zMin(cam.a), zMax()); const [dx, dy] = passo(px - meio[0], py - meio[1]); cam.x = x - dx; cam.y = y - dy; mostra(); }
const zoomEm = (px, py, z) => mexe(px, py, z, cam.a);
/** com este giro, o ponto cabe na tela sem encostar nas pontas? (perto do teto ou do chão, girado, ele pode ficar no canto) */
function alcanca(x, y, z, a) { const g = { ...cam }; Object.assign(cam, { x, y, z, a }); prende(); const [px, py] = naTela(x, y); Object.assign(cam, g); return px > 40 && px < vw - 40 && py > area.t + 40 && py < area.b - 40; }
let destino = null;
function voa(x, y, z, ms = 620, g = cam.a) {
  para(); const a = { ...cam }, dx = mod(x - a.x + W / 2, W) - W / 2, da = volta(g - a.a), t0 = performance.now(); if (calmo) ms = 1; destino = [x, y, z, g];
  (function f(t) { let k = lim((t - t0) / ms, 0, 1); k = k * k * (3 - 2 * k); cam.a = a.a + da * k; cam.x = a.x + dx * k; cam.y = a.y + (y - a.y) * k; cam.z = a.z + (z - a.z) * k; mostra(); if (k < 1) anim = requestAnimationFrame(f); else destino = null; })(t0);
}
function para() { cancelAnimationFrame(anim); vel.x = vel.y = 0; destino = null; andando = false; }
function desliza() { let u = performance.now(); (function f(t) { const dt = Math.min(40, Math.max(0, t - u)); u = t; const q = Math.exp(-dt / 330), [x, y] = passo(vel.x * dt, vel.y * dt); cam.x -= x; cam.y -= y; vel.x *= q; vel.y *= q; mostra(); const v = Math.hypot(vel.x, vel.y); andando = v > .05; if (v > .015) anim = requestAnimationFrame(f); })(u); }
const endireita = () => voa(cam.x, cam.y, cam.z, 380, 0);
$('norte').onclick = () => { sons.guarda(); endireita(); };

let quieto = 0;
function desenha(t) {
  requestAnimationFrame(desenha); if (!fase) return; if (anima && jogando && !calmo && !sujo && momento(t).mexe && pistaVista()) sujo = true; if (!sujo) { if (quieto && t - quieto > 140) { quieto = 0; pintaCena('high'); } return; } sujo = false; quieto = t; pintaCena('medium');
}
// ---------- estacionamento: o carro sai, a cancela abre, ele passa e ela fecha ----------
let anima = null;
const CICLO = 11000, suave = k => { k = lim(k, 0, 1); return k * k * (3 - 2 * k); };
/** onde está o carro (posição na pista) e quanto a cancela subiu (0 a 1) neste instante */
function momento(t) {
  const c = Math.floor(t / CICLO), s = (t % CICLO) / 1000, A = anima, sai = lim((s - 2.5) / 4.2, 0, 1);
  const x = s < 2.5 ? -10 + (A.para + 10) * suave((s - .2) / 1.3) : A.para + (A.fim - A.para) * sai ** 1.7, tp = 2.5 + 4.2 * ((A.passa - A.para) / (A.fim - A.para)) ** (1 / 1.7), b = suave((s - 1.6) / .85) - suave((s - tp - .15) / .85);
  return { carro: c % A.n, x, b, passando: s > 2.5, mexe: s > .2 && s < Math.max(6.8, tp + 1.1) };
}
const pistaVista = () => { const A = anima, m = Math.hypot(vw, vh) / 2 / cam.z, d = mod(A.o[0] - 700 - cam.x + W / 2, W) - W / 2; return Math.abs(d) < m + 1300 && cam.y + m > A.vao[1][1]; };
function pintaPista(x0, x1, y0, y1) {
  const A = anima, m = calmo ? { x: -10, b: 0 } : momento(performance.now()), K = fase.k, poe = (n, x, y) => { const f = A.s[n], a = f.a; pt.drawImage(A.im, a[0], a[1], a[2], a[3], x - f.o[0], y - f.o[1], a[2] / f.k, a[3] / f.k); };
  const ex = A.o[0] - A.fim * -A.dx[0] - 500, dir = A.o[0] + 700;
  for (let v = W * Math.ceil((x0 - dir) / W); ex + v < x1; v += W) {
    pt.save(); pt.translate(v - cam.x, -cam.y); const cx = A.o[0] + m.x * A.dx[0], cy = A.o[1] + m.x * A.dx[1], braco = () => poe('b' + Math.round(m.b * 7), A.braco[0], A.braco[1]);
    const carro = () => { if (m.x <= -9.5 || m.x >= A.fim) return; pt.save(); pt.beginPath(); const D = 70, q = [A.vao[1], A.vao[2], A.vao[3], [A.vao[3][0] + D * A.dx[0], A.vao[3][1] + D * A.dx[1]], [A.vao[1][0] + D * A.dx[0], A.vao[1][1] + D * A.dx[1]]]; q.forEach((p, i) => i ? pt.lineTo(...p) : pt.moveTo(...p)); pt.closePath(); pt.clip();
      const P = (a, b) => [cx + a * A.dx[0] + b * A.dy[0], cy + a * A.dx[1] + b * A.dy[1]]; for (const [g, al] of [[1.1, .1], [.6, .12], [0, .16]]) { pt.fillStyle = `rgba(40,20,24,${al})`; pt.beginPath(); [P(-7.2 - g, -3 - g), P(7.6 + g, -3 - g), P(7.6 + g, 4 + g), P(-7.2 - g, 4 + g)].forEach((p, i) => i ? pt.lineTo(...p) : pt.moveTo(...p)); pt.closePath(); pt.fill(); }
      poe('c' + m.carro, cx, cy); pt.restore(); };
    if (m.passando) { braco(); carro(); } else { carro(); braco(); }
    const f = A.s.frente; pt.drawImage(A.im, f.a[0], f.a[1], f.a[2], f.a[3], f.x, f.y, f.a[2] / K, f.a[3] / K); pt.restore();
  }
}
function pintaCena(q) {
  const n = fase.n, tw = W / n, cantos = [[0, 0], [vw, 0], [0, area.b], [vw, area.b]].map(p => naCena(...p)), x0 = Math.min(...cantos.map(c => c[0])), x1 = Math.max(...cantos.map(c => c[0])), y0 = Math.min(...cantos.map(c => c[1])), y1 = Math.max(...cantos.map(c => c[1]));
  const e = cam.z * dpr, c = Math.cos(cam.a) * e, s = Math.sin(cam.a) * e, mx = meio[0] * dpr, my = meio[1] * dpr, sobra = 1.3 / e;
  pt.setTransform(1, 0, 0, 1, 0, 0); pt.imageSmoothingEnabled = true; pt.imageSmoothingQuality = q; pt.fillStyle = '#e9d8b8'; pt.fillRect(0, 0, tela.width, tela.height); pt.setTransform(c, s, -s, c, mx, my);
  for (let i = Math.floor(x0 / tw); i * tw < x1; i++) {
    const im = tiles[mod(i, n)]; if (!im) continue; const a = i * tw - cam.x;
    pt.drawImage(im, a, -cam.y, tw + sobra, H);
    for (const [ve, eixo] of [[y0 < 0, 0], [y1 > H, H]]) if (ve) { pt.save(); pt.translate(0, 2 * (eixo - cam.y)); pt.scale(1, -1); pt.drawImage(im, a, -cam.y - (eixo ? 0 : 0), tw + sobra, H); pt.restore(); }   // espelha a beirada, para nunca aparecer vazio
  }
  const agora = performance.now(); let pista = !!anima;
  for (const it of ordemPinta) {
    if (pista && it.perto) { pista = false; pintaPista(x0, x1, y0, y1); }
    if (it.y > y1 || it.y + it.h < y0) continue;
    let f = 1; if (saiu.has(it.id)) { f = 1 - (agora - saiu.get(it.id)) / 160; if (f <= 0) continue; sujo = true; }
    pt.globalAlpha = f; for (let x = it.x + W * Math.ceil((x0 - it.x - it.w) / W); x < x1; x += W) pt.drawImage(it.bmp, x - cam.x, it.y - cam.y, it.w, it.h);
  }
  pt.globalAlpha = 1; if (pista) pintaPista(x0, x1, y0, y1);
  const [p, r] = $('volta').children, lw = Math.min(1, vao(cam.a)[0] / cam.z / W), px = mod(cam.x / W - lw / 2, 1) * vw; p.style.width = r.style.width = lw * vw + 'px'; p.style.transform = `translateX(${px}px)`; r.style.transform = `translateX(${px - vw}px)`;
}

// ---------- dedos, mouse e teclado ----------
// um dedo arrasta; dois dedos aproximam e giram; no computador: rodinha aproxima, botão direito gira
const dedos = new Map(); let pin = null, rastroDedo = [], giraMouse = null; const FOLGA_GIRO = .14;   // torção mínima antes de começar a girar
tela.addEventListener('contextmenu', e => e.preventDefault());
tela.addEventListener('pointerdown', e => {
  ligaSom(); const vinha = andando; para(); try { tela.setPointerCapture(e.pointerId); } catch {} rastroDedo = []; tela.classList.add('pega');
  if (e.pointerType === 'mouse' && e.button) { giraMouse = { id: e.pointerId, a: cam.a, x: e.clientX }; return; }
  dedos.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, mexeu: vinha }); pin = null; if (dedos.size > 1) { juiz.multi = e.timeStamp; for (const d of dedos.values()) d.mexeu = true; }
});
tela.addEventListener('pointermove', e => {
  if (giraMouse?.id === e.pointerId) { $('guia').hidden = true; let a = volta(giraMouse.a + (e.clientX - giraMouse.x) * .006); if (Math.abs(a) < .06) a = 0; mexe(...meio, cam.z, a); return; }
  const d = dedos.get(e.pointerId); if (!d) return; const ax = d.x, ay = d.y, ja = d.mexeu; d.x = e.clientX; d.y = e.clientY;
  if (!ja && Math.hypot(d.x - d.x0, d.y - d.y0) < 9) return; d.mexeu = true; $('guia').hidden = true;
  if (dedos.size === 1) {
    const [mx, my] = passo(d.x - (ja ? ax : d.x0), d.y - (ja ? ay : d.y0)); cam.x -= mx; cam.y -= my; mostra();
    rastroDedo.push([e.timeStamp, d.x, d.y]); while (rastroDedo.length > 2 && e.timeStamp - rastroDedo[0][0] > 90) rastroDedo.shift();
  } else if (dedos.size === 2) {
    const [p, q] = [...dedos.values()], m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, d: Math.max(20, Math.hypot(p.x - q.x, p.y - q.y)), g: Math.atan2(q.y - p.y, q.x - p.x) };
    if (!pin) { pin = { ...m, z0: cam.z, d0: m.d, a0: cam.a, giro: 0, solto: Math.abs(cam.a) > .03 }; return; }
    pin.giro += volta(m.g - pin.g); if (!pin.solto && Math.abs(pin.giro) > FOLGA_GIRO) { pin.solto = true; pin.giro -= Math.sign(pin.giro) * FOLGA_GIRO; }
    const [mx, my] = passo(m.x - pin.x, m.y - pin.y); cam.x -= mx; cam.y -= my; mexe(m.x, m.y, pin.z0 * m.d / pin.d0, pin.a0 + (pin.solto ? pin.giro : 0)); Object.assign(pin, { x: m.x, y: m.y, g: m.g });
  }
});
const solta = e => {
  if (giraMouse?.id === e.pointerId) { giraMouse = null; tela.classList.remove('pega'); return; }
  const d = dedos.get(e.pointerId); if (!d) return; if (dedos.size > 1) juiz.multi = e.timeStamp; dedos.delete(e.pointerId); const eraDois = !!pin; pin = null; if (!dedos.size) tela.classList.remove('pega');
  if (!d.mexeu) { if (e.type === 'pointerup' && e.timeStamp - juiz.multi > 250) tocou(e.clientX, e.clientY); return; }
  if (eraDois && cam.a && Math.abs(cam.a) < .12) { endireita(); rastroDedo = []; return; }
  const a = rastroDedo[0], b = rastroDedo.at(-1);
  if (!dedos.size && !calmo && rastroDedo.length > 1 && e.timeStamp - b[0] < 60 && b[0] > a[0]) { vel.x = lim((b[1] - a[1]) / (b[0] - a[0]), -4, 4); vel.y = lim((b[2] - a[2]) / (b[0] - a[0]), -4, 4); if (Math.hypot(vel.x, vel.y) > .08) desliza(); }
  rastroDedo = [];
};
tela.addEventListener('pointerup', solta); tela.addEventListener('pointercancel', solta);
tela.addEventListener('wheel', e => { e.preventDefault(); para(); $('guia').hidden = true; if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) { const [x, y] = passo(e.deltaX || e.deltaY, 0); cam.x += x; cam.y += y; mostra(); } else zoomEm(e.clientX, e.clientY, cam.z * Math.exp(-lim(e.deltaY, -120, 120) * .0018)); }, { passive: false });
const aberto = () => ['aula', 'certeza', 'painel', 'fim', 'abre'].find(i => !$(i).hidden);
addEventListener('keydown', e => {
  const s = aberto(); if (e.key === 'Escape') { if (s === 'painel') fechaPainel(); if (s === 'certeza') $('certeza').hidden = true; if (s === 'aula') fechaAula(); return; } if (!jogando || s) return;
  const g = { q: -1, e: 1 }[e.key.toLowerCase()]; if (g) { voa(cam.x, cam.y, cam.z, 260, cam.a + g * Math.PI / 12); return; }
  const p = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (p) { e.preventDefault(); para(); $('guia').hidden = true; vel.x = -p[0] * 1.3; vel.y = -p[1] * .9; desliza(); }
});
$('lista').addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) $('lista').scrollLeft += e.deltaY; }, { passive: true });
addEventListener('resize', () => { if (!fase) return medir(); const d = destino, q = cam.z / zIni, z0 = zIni; para(); medir(); cam.z = zIni * q; mostra(); if (d) voa(d[0], d[1], d[2] * zIni / z0, 400, d[3]); });

// ---------- brilhos ----------
let ps = [], rodando = false;
const CORES = ['#fff6c8', '#ffe27a', '#ffffff', '#ffc23d', '#ff8a5c', '#7fd0c4'];
function pontas(r) { pinta.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * .32 : r; pinta.lineTo(Math.cos(a) * q, Math.sin(a) * q); } pinta.closePath(); }
function brilha(x, y, n, v = 1, conf = false) {
  if (calmo) n = Math.min(n, 8);
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = (90 + Math.random() * 300) * v; ps.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (conf ? 260 : 60), g: conf ? 520 : 240, r: conf ? 8 + Math.random() * 7 : 4 + Math.random() * 10, a: Math.random() * 6, va: (Math.random() - .5) * 9, t: 0, d: (conf ? 1.8 : .65) + Math.random() * .6, c: CORES[Math.random() * CORES.length | 0], conf }); }
  liga();
}
const anel = (x, y, r0, r1, d, c, l = 5, seg) => { ps.push({ anel: 1, seg, x, y, r0, r1, t: 0, d, c, l }); liga(); };
function liga() { if (!rodando) { rodando = true; let u = performance.now(); requestAnimationFrame(function f(t) {
  const dt = Math.min(.04, Math.max(0, t - u) / 1000); u = t; pinta.clearRect(0, 0, vw, vh); ps = ps.filter(p => (p.t += dt) < p.d);
  for (const p of ps) { const k = p.t / p.d; pinta.save();
    if (p.xis) { const s = calmo ? 0 : Math.sin(k * 22) * 4 * (1 - k); pinta.globalAlpha = Math.min(1, (1 - k) * 2); pinta.translate(p.x + s, p.y); pinta.lineCap = 'round'; for (const [c, l] of [['#3a2118', 8], ['#fff', 4]]) { pinta.strokeStyle = c; pinta.lineWidth = l; pinta.beginPath(); pinta.moveTo(-6, -6); pinta.lineTo(6, 6); pinta.moveTo(6, -6); pinta.lineTo(-6, 6); pinta.stroke(); } }
    else if (p.anel) { if (p.seg) [p.x, p.y] = naTela(...p.seg); const q = 1 - (1 - k) ** 3; pinta.globalAlpha = 1 - k; pinta.lineWidth = p.l * (1 - k * .6); pinta.strokeStyle = p.c; pinta.beginPath(); pinta.arc(p.x, p.y, p.r0 + (p.r1 - p.r0) * q, 0, 7); pinta.stroke(); }
    else { const f = Math.exp(-2.2 * dt); p.vx *= f; p.vy = p.vy * f + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; pinta.translate(p.x, p.y); pinta.rotate(p.a); pinta.globalAlpha = Math.min(1, (1 - k) * 2.5); pinta.fillStyle = p.c; pinta.strokeStyle = '#3a2118'; pinta.lineWidth = 1.2;
      if (p.conf) { pinta.scale(1, Math.cos(p.t * 9 + p.r)); pinta.fillRect(-p.r / 2, -p.r / 3, p.r, p.r * .66); } else { pontas(p.r * (1 - k * .5)); pinta.fill(); pinta.stroke(); } }
    pinta.restore(); }
  if (ps.length) requestAnimationFrame(f); else { rodando = false; pinta.clearRect(0, 0, vw, vh); }
}); } }

// ---------- jogo ----------
let avisoT, fimT = [];
function avisa(t, ms = 1300) { const a = $('aviso'); a.textContent = t; a.classList.add('v'); clearTimeout(avisoT); avisoT = setTimeout(() => a.classList.remove('v'), ms); }
const nomeDe = t => O[t].nome;
/** desenho do objeto com traço grosso, para a lista e para a animação */
function figura(t) { const [x, y, w, h] = O[t].a, c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(grosso, x, y, w, h, 0, 0, w, h); return c; }
const faltam = t => itens.filter(i => i.t === t && !achados.has(i.id)).length;
// ---------- toque a esmo não vale ----------
// Só um dedo por vez. Erros seguidos enchem a paciência da Pec (que esvazia com o tempo); cheia, ela pede calma e nada conta por uns segundos.
// Acerto logo depois de um erro longe dali é sorte de quem está batendo na tela, então também não vale. Acertos seguidos nunca são punidos.
const juiz = { erros: 0, t: 0, ate: 0, nivel: 0, teimou: 0, ultimo: null, multi: -1e9 };
function julga(acertou, px, py, t) {
  juiz.erros = Math.max(0, juiz.erros - Math.max(0, t - juiz.t) / 2000); if (t - juiz.ate > 45000) juiz.nivel = 0; juiz.t = t;
  const u = juiz.ultimo, sorte = acertou && u && t - u.t < 480 && Math.hypot(px - u.x, py - u.y) > 70;
  if (acertou && !sorte) { juiz.erros = Math.max(0, juiz.erros - .5); juiz.ultimo = null; return 'vale'; }
  juiz.ultimo = { t, x: px, y: py }; juiz.erros += 1; if (juiz.erros < 4.5) return 'errou';
  juiz.nivel++; pausa(Math.min(20, 2 + 2 * 2 ** (juiz.nivel - 1)) * 1000, t); return 'calma';
}
function pausa(ms, t = performance.now()) { juiz.ate = t + ms; juiz.erros = 0; juiz.teimou = 0; juiz.ultimo = null; grava('cade-calma', { ate: Date.now() + ms, n: juiz.nivel }); pecDiz(juiz.nivel > 1 ? 'Um dedo só, olhando bem!' : 'Calma! Procure com os olhos.', ms, true); }
{ const c = le('cade-calma', null), falta = c && +c.ate - Date.now(); if (falta > 0) { juiz.ate = performance.now() + Math.min(20000, falta); juiz.nivel = lim(+c.n || 1, 1, 9); } }
function tocou(px, py, t = performance.now()) {
  if (!jogando || aberto() || py < area.t - 56 || py > area.b) return;
  if (t < juiz.ate) { anel(px, py, 4, 14, .35, '#fff', 3); if (++juiz.teimou > 6) { juiz.nivel++; pausa(Math.min(20, 2 + 2 * 2 ** (juiz.nivel - 1)) * 1000, t); } return; }
  const [x, y] = naCena(px, py), folga = 5 + 12 / cam.z, perto = folga + 9 / cam.z; let m = null, md = perto;
  for (const it of itens) if (!achados.has(it.id)) { const p = it.p; if (Math.abs(mod(it.c[0] - x + W / 2, W) - W / 2) > 260) continue; let d = 1e9; for (let i = 0; i < p.length; i += 2) d = Math.min(d, Math.hypot(mod(p[i] - x + W / 2, W) - W / 2, p[i + 1] - y)); if (d < 8) d = 0; if (d < md || (d === 0 && md === 0 && it.d > m.d)) { md = d; m = it; } }
  const certo = m && md <= folga, v = certo || !m ? julga(certo, px, py, t) : 'quase'; if (v === 'calma') return;
  if (v === 'vale') achou(m); else if (v === 'quase') { anel(px, py, 5, 24, .5, '#3a2118', 8); anel(px, py, 5, 24, .5, '#fff', 4); }   // quase: só um aro, sem reclamar
  else { sons.errou(); anel(px, py, 5, 24, .5, '#3a2118', 8); anel(px, py, 5, 24, .5, '#fff', 4); ps.push({ xis: 1, x: px, y: py, t: 0, d: .5 }); liga(); treme(8); }
}
let correndo = null, voando = 0;        // animação do último achado, para adiantar se vier outro
function achou(it) {
  correndo?.(); $('guia').hidden = true;
  const n = achados.size, minha = itens; achados.add(it.id); saiu.set(it.id, performance.now()); sujo = true; guarda(); conta(); sons.achou(n); treme([18, 45, 28, 40, 14]); voando++;
  if (n % DICAS_CADA === DICAS_CADA - 1) ganhaDica(); if (it.id === dicaDe) dicaDe = null; pintaDica();
  const resta = faltam(it.t); avisa(resta ? `${nomeDe(it.t)}! Falta${resta > 1 ? 'm' : ''} ${resta}` : nomeDe(it.t) + '!');
  const [x, y] = naTela(...it.cheio), T = O[it.t], li = $('li-' + it.t), L = $('lista');
  L.scrollTo({ left: li.offsetLeft - (L.clientWidth - li.offsetWidth) / 2, behavior: calmo ? 'auto' : 'smooth' });
  const im = figura(it.t); im.className = 'solto'; const w0 = T.w * cam.z, h0 = T.h * cam.z; im.style.width = w0 + 'px'; im.style.height = h0 + 'px'; document.body.append(im);
  const g = lim(150 / Math.max(w0, h0), 1.15, 6), f = Math.min(44 / Math.max(w0, h0), g), P = (X, Y, e, r) => `translate(${X - w0 / 2}px,${Y - h0 / 2}px) rotate(${r}deg) scale(${e})`;
  const m = 86, bx = lim(x, m, vw - m), by = lim(y - 14, Math.min(area.t + m + 58, area.b - m), Math.max(area.t + m, area.b - m));
  brilha(x, y, 26); anel(x, y, 10, 95, .55, '#fff7cf', 9); anel(x, y, 4, 60, .45, '#ffc23d', 5);
  const raios = document.createElement('div'); raios.className = 'raios'; document.body.append(raios);
  const R = `translate(${bx}px,${by}px) `, ra = raios.animate([{ transform: R + 'scale(0) rotate(0)', opacity: 0 }, { transform: R + 'scale(1) rotate(25deg)', opacity: .85, offset: .25 }, { transform: R + 'scale(1.05) rotate(70deg)', opacity: .8, offset: .75 }, { transform: R + 'scale(.3) rotate(95deg)', opacity: 0 }], { duration: 900, fill: 'both' }); ra.onfinish = () => raios.remove();
  setTimeout(() => brilha(bx, by, 12, .7), 330);
  const giro = cam.a * 180 / Math.PI, balanca = calmo ? [{ transform: P(x, y, 1, giro) }, { transform: P(bx, by, g, 0) }] : [
    { transform: P(x, y, 1, giro), easing: 'cubic-bezier(.2,.9,.3,1)' }, { transform: P(bx, by, g * 1.18, -13), offset: .2 }, { transform: P(bx, by, g * .94, 11), offset: .36 }, { transform: P(bx, by, g * 1.05, -8), offset: .52 }, { transform: P(bx, by, g * .99, 5), offset: .68 }, { transform: P(bx, by, g * 1.01, -2), offset: .84 }, { transform: P(bx, by, g, 0) }];
  const an = im.animate(balanca, { duration: 820, easing: 'ease-in-out', fill: 'both' }), pressa = () => { an.finish(); ra.finish(); }; correndo = pressa;
  an.onfinish = () => {
    if (correndo === pressa) correndo = null; if (minha !== itens) { im.remove(); voando--; return; }
    const alvo = () => { const b = li.querySelector('canvas').getBoundingClientRect(); return [lim(b.left + b.width / 2, 20, vw - 20), b.top + b.height / 2]; }; let tx, ty; [tx, ty] = alvo(); const lado = bx < tx ? -40 : 40, t0 = performance.now(), dur = calmo ? 1 : 470;
    const rastro = setInterval(() => { const r = im.getBoundingClientRect(); brilha(r.left + r.width / 2, r.top + r.height / 2, 2, .25); }, 45); an.cancel();
    const chega = () => {
      clearInterval(rastro); im.remove(); voando--; if (minha !== itens) return;
      li.classList.remove('pulo', 'acertou'); void li.offsetWidth; li.classList.add('pulo', 'acertou'); pintaItem(it.t); setTimeout(() => { li.classList.remove('acertou'); if (!faltam(it.t)) li.classList.add('ok'); }, 750);
      sons.guarda(); treme(12); brilha(tx, ty, 10, .85); anel(tx, ty, 8, 38, .4, '#f3bd35', 5); if (achados.size === itens.length && !voando) fimT = [setTimeout(fim, 700)];
    };
    (function leva(t) { const k = lim((t - t0) / dur, 0, 1), u = k < .5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k); [tx, ty] = alvo(); const cx = (bx + tx) / 2 + lado * 2, cy = Math.min(by, ty) + Math.abs(ty - by) * .15, X = (1 - u) ** 2 * bx + 2 * u * (1 - u) * cx + u * u * tx, Y = (1 - u) ** 2 * by + 2 * u * (1 - u) * cy + u * u * ty; im.style.transform = P(X, Y, g + (f - g) * u, 14 * Math.sin(u * Math.PI)); if (k < 1) requestAnimationFrame(leva); else chega(); })(t0);
  };
}
// ---------- marcador do cantinho: estrelas, contagem e fase liberada ----------
const ESTRELA = '<svg viewBox="0 0 24 24"><path d="M12 2.6l2.9 6 6.500.900-4.700 4.600 1.100 6.500L12 17.500l-5.800 3.100 1.100-6.500L2.600 9.500l6.500-.9z"/></svg>';
let estrelasAntes = 0;
function conta(primeira) {
  const n = achados.size, e = estrelasDe(n); $('conta').textContent = `${n}/${itens.length}`;
  if (!$('estrelas').children.length) $('estrelas').innerHTML = METAS.map(() => `<i>${ESTRELA}</i>`).join('');
  [...$('estrelas').children].forEach((el, i) => { const de = i ? METAS[i - 1] : 0; el.style.setProperty('--p', lim((n - de) / (METAS[i] - de), 0, 1)); el.classList.toggle('cheia', i < e); });
  const prox = seguinte(atual); $('segue').hidden = !(e > 0 && prox); $('segue').classList.toggle('breve', !!prox && !pronta(prox.id)); $('segue').querySelector('b').textContent = prox ? prox.nome : '';
  if (!primeira && e > estrelasAntes) festeja(e, prox); estrelasAntes = e;
}
function festeja(e, prox) {
  setTimeout(() => { if (!jogando) return; const el = $('estrelas').children[e - 1], b = el.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
    if (!calmo) el.animate([{ transform: 'scale(.2) rotate(-60deg)' }, { transform: 'scale(2.1) rotate(12deg)', offset: .45 }, { transform: 'scale(.9)', offset: .75 }, { transform: 'none' }], 800); brilha(x, y, 34, .9); anel(x, y, 8, 80, .7, '#ffe27a', 6); sons.estrela(e); treme([20, 40, 60]);
    if (e < 3) avisa(e === 1 && prox && pronta(prox.id) ? `1 estrela! ${prox.nome} ${prox.lib}` : `${e} estrela${e > 1 ? 's' : ''}!`, 2600); if (e === 1 && !$('segue').hidden && !calmo) $('segue').animate([{ transform: 'translateY(-14px) scale(.6)', opacity: 0 }, { transform: 'scale(1.1)', opacity: 1, offset: .6 }, { transform: 'none' }], 650); }, 1500);
}
const pintaItem = t => { const n = faltam(t), b = $('li-' + t).querySelector('b'); b.textContent = n; b.hidden = n < 2; };
// ---------- dicas: 5 no começo e mais 2 a cada 10 achados ----------
let dicasUsadas = 0, dicaDe = null, dicaAte = 0;
const dicasTem = () => Math.max(0, DICAS + DICAS_MAIS * Math.floor(achados.size / DICAS_CADA) - dicasUsadas);
function pintaDica() { const n = dicasTem(), d = $('dica'); d.querySelector('b').textContent = n; d.classList.toggle('vazia', !n && dicaDe === null); d.setAttribute('aria-label', `Dica, você tem ${n}`); }
function ganhaDica() { setTimeout(() => { if (!jogando) return; const d = $('dica'), b = d.getBoundingClientRect(), m = $('ganhou'); m.style.left = b.left + b.width / 2 + 'px'; m.style.top = b.bottom + 4 + 'px'; m.classList.remove('v'); void m.offsetWidth; m.classList.add('v'); if (!calmo) d.animate([{ transform: 'none' }, { transform: 'scale(1.22,.84)' }, { transform: 'scale(.92,1.14)' }, { transform: 'none' }], 520); brilha(b.left + b.width / 2, b.top + b.height / 2, 16, .7); sons.dica(); }, 900); }
function daDica() {
  if (!jogando || performance.now() < dicaAte) return; let it = itens.find(i => i.id === dicaDe && !achados.has(i.id));
  if (!it) {
    if (!dicasTem()) { const f = DICAS_CADA - achados.size % DICAS_CADA; sons.errou(); return avisa(`Ache mais ${f} e ganhe ${DICAS_MAIS} dicas`, 2200); }
    const falta = itens.filter(i => !achados.has(i.id)); if (!falta.length) return; it = falta[Math.random() * falta.length | 0]; dicaDe = it.id; dicasUsadas++; guarda(); pintaDica();
  }
  dicaAte = performance.now() + 1500; const [x, y] = it.c, z = Math.max(cam.z, zIni * 1.4);
  $('guia').hidden = true; voa(x, y, z, 800, alcanca(x, y, z, cam.a) ? cam.a : 0); sons.dica(); avisa('Procure: ' + nomeDe(it.t), 2600); const li = $('li-' + it.t), L = $('lista'); L.scrollTo({ left: li.offsetLeft - (L.clientWidth - li.offsetWidth) / 2, behavior: 'smooth' }); li.classList.remove('pulo'); void li.offsetWidth; li.classList.add('pulo');
  let k = 0; const minha = itens, pulsa = () => { if (minha !== itens || achados.has(it.id) || k++ > 3) return; for (const [c, l] of [['#3a2118', 14], ['#ffc23d', 8]]) anel(0, 0, 105 * cam.z + 40, 40 * cam.z + 26, .9, c, l, [x, y]); setTimeout(pulsa, 620); }; setTimeout(pulsa, 760);
}
$('dica').onclick = () => { ligaSom(); daDica(); };
function limpa() { fimT.forEach(clearTimeout); fimT = []; ps = []; fx.style.zIndex = ''; }
const estrelonas = n => METAS.map((_, i) => `<i class="${i < estrelasDe(n) ? 'cheia' : ''}" style="--i:${i};--p:${i < estrelasDe(n) ? 1 : 0}">${ESTRELA}</i>`).join('');
function fim() {
  if (!jogando || aberto() === 'abre' || achados.size < itens.length) return; for (const i of ['certeza', 'painel', 'aula']) $(i).hidden = true;
  jogando = false; $('fimestrelas').innerHTML = estrelonas(achados.size); const prox = seguinte(atual), da = prox && pronta(prox.id);
  $('fimtxt').textContent = `Você achou os ${itens.length} objetos perdidos na bagunça.` + (prox && !da ? ` A próxima fase (${prox.nome}) chega em breve.` : ''); $('proxima').hidden = !da; if (da) $('proxima').textContent = 'Ir para: ' + prox.nome;
  $('fim').hidden = false; fx.style.zIndex = 11; sons.fim(); treme([30, 60, 30, 60, 80]); grava('cade-partida-' + atual, { v: fase.versao, i: itens.map(i => [i.v, i.t]), a: null });
  for (let i = 0; i < 6; i++) fimT.push(setTimeout(() => brilha(vw * (.1 + Math.random() * .8), vh * (.1 + Math.random() * .3), 38, 1, true), i * 260));
}
function comeca(lista, a, d = 0) { dicasUsadas = d; dicaDe = null; itens = monta(lista); if (anima) { const A = anima, z = A.dx[0] * A.dy[1] - A.dx[1] * A.dy[0]; for (const it of itens) { const V = fase.vagas[it.v], px = V.x - A.o[0], py = V.y - A.o[1]; it.perto = px < 650 && px > -1100 && py > 0 && (A.dx[0] * py - A.dx[1] * px) * z > 0; } } ordemPinta = naFrente(); if (anima) ordemPinta.sort((a, b) => !!a.perto - !!b.perto); achados = new Set(a); saiu = new Map([...achados].map(i => [i, 0])); montaLista(); pintaDica(); sujo = true; }
function zera() { limpa(); const antes = itens.map(i => [i.v, i.t]); comeca(sorteia(antes), []); guarda(); $('fim').hidden = true; jogando = true; saudacao(); }
$('denovo').onclick = zera; $('proxima').onclick = () => { limpa(); $('fim').hidden = true; mapa(seguinte(atual).id); };
// sair da fase no meio: avisa que a busca recomeça do zero
let aoSair = null;
function pergunta(texto, sim, fn) { para(); $('guia').hidden = true; $('certezatxt').textContent = texto; $('certezasim').textContent = sim; aoSair = fn; $('certezaestrelas').innerHTML = estrelonas(achados.size); $('certeza').hidden = false; sons.guarda(); }
const larga = () => { grava('cade-partida-' + atual, { v: fase.versao, i: itens.map(i => [i.v, i.t]), a: null }); };
const localizou = () => `Você localizou ${achados.size} objeto${achados.size === 1 ? '' : 's'}`;
$('segue').onclick = () => { ligaSom(); const p = seguinte(atual); if (!p) return; if (!pronta(p.id)) return avisa(p.nome + ': em breve', 1800); pergunta(`${localizou()}. Ao voltar para este lugar, você vai procurar do zero.`, 'Sim, ir para ' + p.nome, () => { larga(); mapa(p.id); }); };
$('certezasim').onclick = () => { $('certeza').hidden = true; aoSair?.(); }; $('certezanao').onclick = () => { $('certeza').hidden = true; };
function montaLista() {
  $('lista').innerHTML = tiposDe().map(t => `<li id="li-${t}">${nomeDe(t)}<b></b></li>`).join(''); for (const t of tiposDe()) $('li-' + t).prepend(figura(t)); $('lista').scrollLeft = 0;
  for (const t of tiposDe()) { pintaItem(t); if (!faltam(t)) $('li-' + t).classList.add('ok'); } estrelasAntes = estrelasDe(achados.size); conta(true);
}

// ---------- configurações ----------
const chaveia = (b, v) => b.setAttribute('aria-checked', v);
function pintaCfg() { chaveia($('som'), cfg.som); chaveia($('vibra'), cfg.vibra); $('semvibra').hidden = podeVibrar; $('tons').innerHTML = Object.entries(TONS).map(([k, t]) => `<button role="radio" data-t="${k}" aria-checked="${cfg.tom === k}">${t.nome}</button>`).join(''); }
const abreCfg = () => { ligaSom(); para(); pintaCfg(); $('guia').hidden = true; const noMapa = !$('abre').hidden; $('trocar').hidden = $('zerar').hidden = noMapa; $('zerar').textContent = 'Recomeçar esta fase'; $('painel').hidden = false; };
// atalho na tela do celular (só na versão da internet)
let convite = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); convite = e; });
const jaApp = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone;
$('instalar').hidden = !window.VERSAO || jaApp; $('instalar').onclick = async () => { if (convite) { const c = convite; convite = null; await c.prompt(); return; } $('comoinst').hidden = false; $('comoinst').textContent = /iphone|ipad/i.test(navigator.userAgent) ? 'No Safari, toque no botão de compartilhar (quadradinho com seta) e em "Adicionar à Tela de Início".' : 'No Chrome, toque nos três pontinhos e em "Adicionar à tela inicial".'; };
$('ajustes').onclick = $('ajustes2').onclick = abreCfg; $('como').onclick = () => { fechaPainel(); aula(); };
const fechaPainel = () => { $('painel').hidden = true; };
$('fecha').onclick = fechaPainel; $('painel').onclick = e => { if (e.target === $('painel')) fechaPainel(); };
$('som').onclick = () => { cfg.som = !cfg.som; guardaCfg(); pintaCfg(); sons.guarda(); };
$('vibra').onclick = () => { cfg.vibra = !cfg.vibra; guardaCfg(); pintaCfg(); treme([18, 45, 28]); };
$('tons').onclick = e => { const b = e.target.closest('button'); if (!b) return; cfg.tom = b.dataset.t; guardaCfg(); pintaCfg(); sons.achou(1); };
$('trocar').onclick = () => { fechaPainel(); if (achados.size && achados.size < itens.length) pergunta(`${localizou()}. Ao voltar para este lugar, você vai procurar do zero.`, `Sim, voltar para ${MUNDOS[mundoDe(atual)].a}`, () => { larga(); mapa(); }); else mapa(); };
$('zerar').onclick = e => { if (e.target.textContent.startsWith('Rec')) { e.target.textContent = 'Apagar os achados? Toque de novo'; return; } fechaPainel(); zera(); };

// ---------- tela inicial: a casa aberta, cada cômodo é uma fase ----------
const CELA = { cozinha: [10, 60.8, 80, 17.7], quartos: [10, 42, 80, 17.7], jardim: [4, 79.6, 92, 17], banheiro: [10, 23.2, 37.4, 17.7], sala: [47.9, 23.2, 42.1, 17.7],
  lanchonete: [10, 60.8, 31.2, 17.7], piscina: [41.2, 60.8, 48.8, 17.7], musculacao: [10, 42, 80, 17.7], estacionamento: [4, 79.6, 92, 17], yoga: [10, 23.2, 39.2, 17.7], luta: [49.2, 23.2, 40.8, 17.7] };   // esquerda, topo, largura e altura no desenho, em %
const CADEADO = '<svg class="cadeado" viewBox="0 0 40 46"><path d="M10 21v-7a10 10 0 0 1 20 0v7" fill="none" stroke="#3a2118" stroke-width="8"/><path d="M10 21v-7a10 10 0 0 1 20 0v7" fill="none" stroke="#f6e6c4" stroke-width="3.500"/><rect x="4" y="19" width="32" height="24" rx="6" fill="#f3bd35" stroke="#3a2118" stroke-width="3"/><circle cx="20" cy="29" r="3.500" fill="#3a2118"/><path d="M20 30v6" stroke="#3a2118" stroke-width="3.500"/></svg>';
const v0 = le('cade-vistas', null); let vistas = new Set(Array.isArray(v0) ? v0 : ['cozinha']), falaT, primeira = !Object.keys(recordes).length;
const fala = t => { const f = $('fala'); f.textContent = t; if (!calmo) f.animate([{ transform: 'scale(.7)', opacity: 0 }, { transform: 'scale(1.05)', opacity: 1, offset: .6 }, { transform: 'none' }], 320); };
const proximaDe = m => { let l = FASES.filter(f => liberada(f.id) && pronta(f.id)); if (m !== undefined && l.some(f => (f.m || 0) === m)) l = l.filter(f => (f.m || 0) === m); return l.filter(f => (recordes[f.id] || 0) < METAS[0])[0] || l.at(-1); };
function contente(el = $('mascote')) { if (!calmo) el.animate([{ transform: 'none' }, { transform: 'scale(1.08,.88)', offset: .18 }, { transform: 'translateY(-16%) scale(.95,1.07) rotate(-3deg)', offset: .45 }, { transform: 'scale(1.07,.92)', offset: .75 }, { transform: 'none' }], 620); el.classList.add('feliz'); setTimeout(() => el.classList.remove('feliz'), 1500); }
let mundo = 0;
const LUZES = [[-1, 1].flatMap(l => Array.from({ length: 14 }, (_, i) => { const u = (i + .7) / 14.5, x = l * u * 21.6, z = 48.55 - u * 10, y = z * .9613 - 2.6 * .2756; return `<i style="left:${50 + x * 2}%;top:${(53.8 - y + .3) / 68.6 * 100}%;--c:${['#ffd23f', '#ff6a5e', '#7ad0ff', '#a4f07c', '#ff9fd6'][i % 5]};animation-delay:${-(i % 3) * .6}s"></i>`; })).join(''),
  [-1, 1].flatMap(l => Array.from({ length: 16 }, (_, i) => [-12 + i * 1.6, l * 4.75])).concat([-1, 1].flatMap(l => [-3.2, -1.6, 0, 1.6, 3.2].map(z => [l * 12.55, z]))).map(([x, z], i) => { const y = (44.5 + z) * .9613 - 1.4 * .2756; return `<i style="left:${50 + x * 2}%;top:${(53.8 - y) / 68.6 * 100}%;--c:#ffe27a;animation-delay:${-(i % 3) * .6}s"></i>`; }).join('')];
function mapa(chega, m) {
  jogando = false; limpa(); $('abre').hidden = false; $('abre').className = 'liga'; $('casa').style.cssText = ''; $('guia').hidden = true; const novas = [], p = chega ? FASES.find(f => f.id === chega) : proximaDe(m);
  mundo = m ?? (p.m || 0); vesteMundo();
  $('fases').innerHTML = doMundo(mundo).map((f, i) => { const n = recordes[f.id] || 0, li = liberada(f.id), ok = li && pronta(f.id), c = CELA[f.id]; if (ok && !vistas.has(f.id)) window.TUDO ? vistas.add(f.id) : novas.push(i);
    return `<button class="no ${ok ? 'aberta' : 'fechada'}" data-f="${f.id}" style="left:${c[0]}%;top:${c[1]}%;width:${c[2]}%;height:${c[3]}%;--i:${i}">${ok ? '' : CADEADO}<span class="faixa"><b>${i + 1}. ${f.nome}</b>${ok ? `<em>${estrelonas(n)}</em><small>${n}/${TOTAL}</small>` : ''}</span></button>`; }).join('');
  novas.forEach(i => { const b = $('fases').children[i]; b.classList.add('chegou'); b.insertAdjacentHTML('afterbegin', CADEADO); vistas.add(b.dataset.f); setTimeout(() => { b.classList.add('abriu'); const r = b.getBoundingClientRect(); fx.style.zIndex = 11; brilha(r.left + r.width / 2, r.top + r.height * .5, 44); sons.estrela(2); contente(); fala(`${doMundo(mundo)[i].nome}: porta aberta!`); }, calmo ? 0 : 1100); }); grava('cade-vistas', [...vistas]);
  $('jogar').dataset.f = p.id; $('jogar').lastElementChild.textContent = p.nome; $('fases').querySelector(`[data-f=${p.id}]`)?.classList.add('vez');
  const soma = Object.values(recordes).reduce((a, b) => a + b, 0); clearTimeout(falaT); fala(novas.length ? 'Olha só, abriu um lugar novo!' : primeira ? 'Oi, eu sou a Pec! Me ajuda a achar minhas coisas?' : soma >= PRONTAS.length * TOTAL ? 'Você achou tudo! Que orgulho!' : mundo && !liberada('estacionamento') ? `Ache ${METAS[0]} objetos na sala para entrar na academia.` : mundo && !doMundo(1).some(f => recordes[f.id]) ? 'Bem-vindo à PEC FIT! Bora procurar?' : `Que bom te ver! Já achamos ${soma} coisas.`);
  falaT = setTimeout(() => contente(), 1200); $('palco').scrollTop = $('casa').offsetHeight * CELA[p.id][1] / 100 - innerHeight * .4;
}
/** troca o prédio da tela inicial: a casa ou a academia */
function vesteMundo() {
  const c = MUNDOS[mundo]; $('casa').classList.toggle('acad', mundo === 1); const s = url(`mapa/${c.id}.webp`); if ($('casaimg').getAttribute('src') !== s) $('casaimg').src = s; $('luzes').innerHTML = LUZES[mundo];
  $('predios').innerHTML = MUNDOS.map((w, i) => `<button role="tab" aria-selected="${i === mundo}" data-m="${i}">${w.nome}</button>`).join('');
}
function vaiMundo(m) { if (m === mundo || m < 0 || m >= MUNDOS.length || $('jogar').disabled) return; ligaSom(); sons.guarda(); const lado = m > mundo ? 1 : -1, casa = $('casa'), abre = () => { mapa(null, m); contente(); if (!calmo) casa.animate([{ transform: `translateX(${lado * 70}%) rotate(${lado * 3}deg)`, opacity: 0 }, { transform: `translateX(${-lado * 3}%)`, opacity: 1, offset: .7 }, { transform: 'none' }], 420); };
  if (calmo) return abre(); casa.animate([{ transform: 'none' }, { transform: `translateX(${-lado * 70}%) rotate(${-lado * 3}deg)`, opacity: 0 }], 190).onfinish = abre; }
$('predios').onclick = e => { const b = e.target.closest('button'); if (b) vaiMundo(+b.dataset.m); };
{ let x0 = null, y0; const pa = $('palco'); let passou = false; pa.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; passou = false; }); addEventListener('pointerup', e => { if (x0 === null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6) { passou = true; vaiMundo(mundo - Math.sign(dx)); } }); addEventListener('pointercancel', () => x0 = null); pa.addEventListener('click', e => { if (passou) { e.stopPropagation(); passou = false; } }, true); }
$('fases').onclick = e => { const b = e.target.closest('button'); if (!b || b.dataset.v) return; ligaSom(); const id = b.dataset.f, i = FASES.findIndex(f => f.id === id);
  if (!b.classList.contains('aberta')) { sons.errou(); if (!calmo) b.querySelector('.cadeado').animate([{ rotate: '0deg' }, { rotate: '-14deg' }, { rotate: '14deg' }, { rotate: '-8deg' }, { rotate: '0deg' }], 380); fala(liberada(id) ? `${FASES[i].nome} chega em breve!` : `Ache ${METAS[0]} objetos ${FASES[i - 1].em} para abrir.`); return; }
  sons.guarda(); contente(); $('fases').querySelector('.vez')?.classList.remove('vez'); b.classList.add('vez'); $('jogar').dataset.f = id; $('jogar').lastElementChild.textContent = FASES[i].nome; fala('Vamos lá!'); entra(id, b); };
$('jogar').onclick = () => { const id = $('jogar').dataset.f, q = () => $('fases').querySelector(`[data-f=${id}]`); if (!q()) mapa(id); q().click(); };
$('mascote').onclick = () => { ligaSom(); contente(); sons.au(); const r = $('mascote').getBoundingClientRect(); fx.style.zIndex = 11; brilha(r.left + r.width * .45, r.top + r.height * .35, 18, .8); fala(['Adoro carinho!', 'Vamos procurar juntos?', 'Meu brinquedo está em algum lugar...', 'Você tem olho bom, eu sei!'][Math.random() * 4 | 0]); };
// enfeites da tela inicial: neve caindo e luzinhas do telhado piscando
$('neve').innerHTML = Array.from({ length: 34 }, (_, i) => { const t = 7 + Math.random() * 9, r = 3 + Math.random() * 6; return `<i style="left:${Math.random() * 100}%;width:${r}px;height:${r}px;animation-duration:${t}s;animation-delay:${-Math.random() * t}s;--d:${(Math.random() * 60 - 30).toFixed(0)}px"></i>`; }).join('');
$('ceu').insertAdjacentHTML('afterbegin', Array.from({ length: 46 }, (_, i) => { const r = 1.5 + Math.random() * 2.5; return `<i class="est" style="left:${Math.random() * 100}%;top:${Math.random() * 48}%;width:${r}px;height:${r}px;animation-delay:${-Math.random() * 3}s"></i>`; }).join(''));

// ---------- o husky ensina a jogar ----------
const MAO = '<svg class="mao" viewBox="0 0 60 70"><path d="M22 40V12a6 6 0 0 1 12 0v18l14 4c5 1.500 7 5 6 10l-3 14c-1 5-4 8-9 8H30c-4 0-6-1-9-4L7 47c-3-4 2-10 7-7z" fill="#fff8e8" stroke="#3a2118" stroke-width="3.500" stroke-linejoin="round"/></svg>';
const dedoso = matchMedia('(pointer: coarse)').matches;
const PASSOS = [
  ['Eu sou a Pec! Arraste para todos os lados. O cenário dá a volta.', MAO],
  ['Ache os objetos da lista e toque neles.', `${MAO}<span class="alvo"></span><span class="ficha"></span>`],
  [dedoso ? 'Com dois dedos, gire e aproxime a cena.' : 'A rodinha do mouse aproxima. O botão direito gira.', dedoso ? MAO + MAO : MAO],
  ['Travou? São 5 dicas, e você ganha mais 2 a cada 10 achados.', '<span class="dicona">Dica<b>5</b></span>'],
  ['Bom jogo!', '']
];
let aulaN = 0, aulaT;
function passoAula(n) {
  clearTimeout(aulaT); aulaN = n; const [t, h] = PASSOS[n], d = $('demo'), ult = n === PASSOS.length - 1; $('aulatxt').textContent = t; $('aula').querySelector('.cartao').classList.toggle('bom', ult); d.className = 'p' + n; d.querySelector('.camada').innerHTML = h;
  if (n === 1) { const f = tiposDe()[0]; d.querySelector('.alvo').append(figura(f)); d.querySelector('.ficha').append(figura(f)); }
  $('pontos').innerHTML = PASSOS.map((_, i) => `<i class="${i === n ? 'v' : ''}"></i>`).join(''); $('aulasim').textContent = ult ? 'Começar' : 'Próximo'; $('aulanao').hidden = ult; contente($('mestre'));
  if (ult) { sons.estrela(3); fx.style.zIndex = 11; for (let i = 0; i < 4; i++) setTimeout(() => brilha(vw * (.15 + Math.random() * .7), vh * (.12 + Math.random() * .25), 30, 1, true), i * 200); } else { if (n) sons.guarda(); aulaT = setTimeout(() => passoAula(n + 1), 5200); }
}
function aula() { para(); $('guia').hidden = true; $('demo').querySelector('.fundo').innerHTML = [9, 0, 1, 2].map(i => `<img src="${tiles[i]?.src || `fases/cozinha/${i}.jpg`}" alt="">`).join(''); $('aula').hidden = false; passoAula(0); }
function fechaAula() { clearTimeout(aulaT); $('aula').hidden = true; fx.style.zIndex = ''; grava('cade-aula', 1); if (jogando) $('guia').hidden = achados.size > 0; }
$('aulasim').onclick = () => { ligaSom(); if (aulaN < PASSOS.length - 1) passoAula(aulaN + 1); else { sons.guarda(); fechaAula(); } }; $('aulanao').onclick = () => { fechaAula(); if (jogando) saudacao(); };
let oiT;
/** a Pec aparece embaixo e fala; com barra, a barrinha esvazia enquanto ela espera */
function pecDiz(texto, ms, barra = false) { const o = $('oi'), b = o.querySelector('i'); o.querySelector('b').firstChild.data = texto; o.hidden = false; o.classList.toggle('calma', barra); b.style.transition = 'none'; b.style.transform = 'none'; void o.offsetWidth; o.classList.add('v'); if (barra) { b.style.transition = `transform ${ms}ms linear`; b.style.transform = 'scaleX(0)'; $('guia').hidden = true; sons.guarda(); } clearTimeout(oiT); oiT = setTimeout(() => { o.classList.remove('v'); oiT = setTimeout(() => o.hidden = true, 450); }, ms); }
function saudacao() { const f = juiz.ate - performance.now(); if (f > 0) pecDiz('Calma! Procure com os olhos.', f, true); else pecDiz('Bom jogo!', 2100); }

// ---------- carregar ----------
const pega = src => new Promise((ok, ruim) => { const i = new Image(); i.onload = () => (i.decode ? i.decode() : Promise.resolve()).catch(() => {}).then(() => ok(i)); i.onerror = ruim; i.src = url(src); });
/** em fases com o cenário mais longe (esc), os objetos são colados menores */
function tamanho(e) { if (!e || e === 1) return O1; const r = {}; for (const t in O1) { const o = O1[t]; r[t] = { ...o, w: o.w * e, h: o.h * e, o: o.o.map(v => v * e), r: o.r * e, p: o.p.map(v => v * e) }; } return r; }
const json = async u => { const r = await fetch(url(u)); if (!r.ok) throw 0; return r.json(); };
const trava = v => { document.querySelectorAll('#fases button').forEach(b => v ? b.dataset.v = 1 : delete b.dataset.v); $('jogar').disabled = v; };
async function entra(id, botao) {
  let feito = 0; trava(true); const barra = v => $('jogar').style.setProperty('--p', v), mais = i => { barra(++feito / 15); return i; }; $('jogar').classList.add('abrindo');
  try {
    if (!O1) { const o = await json('objetos/objetos.json'), [a, g] = await Promise.all([pega('objetos/cena.webp'), pega('objetos/lista.webp')]); atlas = a; grosso = g; O = O1 = o; } mais(); mais();
    if (atual !== id || !fase) {
      limpa(); fase = null; atual = null; anima = null; itens = []; ordemPinta = []; tiles = []; tapa = null;   // solta a fase anterior antes de abrir outra
      const p = `fases/${id}/`, nova = await json(p + 'fase.json'); mais(); nova.versao = nova.vagas.length + '.' + Math.round(nova.vagas[0].x * 10);
      const [ts, tp] = await Promise.all([Promise.all(Array.from({ length: nova.n }, (_, i) => pega(p + i + '.jpg').then(mais))), pega(p + 'tapa.webp').then(mais)]), an = ANIMADAS.includes(id) ? await Promise.all([json(p + 'anima.json'), pega(p + 'anima.webp')]).then(([a, im]) => ({ ...a, im })).catch(() => null) : null;
      fase = nova; O = tamanho(nova.esc); atual = id; anima = an; tiles = ts; tapa = tp; W = nova.w; H = nova.h; $('nome').textContent = nova.titulo; medir(); cam.a = 0; cam.z = zIni; cam.x = vw / 2 / zIni; cam.y = H * .55;
    }
    let g = le('cade-partida-' + id, null); const de3d = g && String(g.v).startsWith('3d') && Array.isArray(g.i) && g.i.length === TOTAL && g.i.every(Array.isArray) && Array.isArray(g.a) && g.a.length < TOTAL && muda(g.i, g.a); if (de3d) g = { ...g, v: fase.versao, i: de3d };
    const par = g && g.v === fase.versao && Array.isArray(g.i) && g.i.length === TOTAL && new Set(g.i.map(p => p && p[0])).size === TOTAL && g.i.every(p => Array.isArray(p) && fase.vagas[p[0]] && O[p[1]]);
    const ach = par && Array.isArray(g.a) ? [...new Set(g.a)].filter(i => Number.isInteger(i) && i >= 0 && i < TOTAL) : null;
    if (ach && ach.length < TOTAL) comeca(g.i, ach, lim(Math.floor(+g.d) || 0, 0, 99)); else { comeca(sorteia(par ? g.i : null), []); guarda(); }
    $('trocar').textContent = `Voltar para ${MUNDOS[mundoDe(id)].a}`; $('guia').lastChild.data = `Arraste: ${MUNDOS[mundoDe(id)].a} dá a volta inteira`;
    medir(); mostra(); const c = CELA[id], casa = $('casa'); if (!calmo) { casa.style.transformOrigin = `${c[0] + c[2] / 2}% ${c[1] + c[3] / 2}%`; casa.style.transform = 'scale(3.2)'; await new Promise(r => setTimeout(r, 380)); }
    $('abre').classList.add('sai'); setTimeout(() => $('abre').hidden = true, 300); jogando = true; primeira = false;
    if (!le('cade-aula', 0)) setTimeout(aula, 420); else { saudacao(); if (!calmo) { const d = W * .11; cam.x = mod(cam.x - d, W); voa(cam.x + d, cam.y, cam.z, 1500, cam.a); } }
  } catch (e) { if (e) console.warn(e); fala('Não consegui abrir. Toque de novo?'); $('casa').style.cssText = ''; }
  $('jogar').classList.remove('abrindo'); barra(0); trava(false);
}
medir(); mapa(window.TUDO && !primeira ? undefined : window.TUDO); requestAnimationFrame(desenha);
document.fonts?.ready.then(() => fase && (medir(), mostra()));
