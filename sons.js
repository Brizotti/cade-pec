'use strict';
// Sons feitos na hora, sem arquivos. TONS são as opções de "achou!".
let ac; const cfg = { som: true, vibra: true, tom: 'sininho' };
try { Object.assign(cfg, JSON.parse(localStorage.getItem('cade-cfg') || '{}')); } catch {}
const guardaCfg = () => { try { localStorage.setItem('cade-cfg', JSON.stringify(cfg)); } catch {} };
function ligaSom() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch {} }
let sai; function saida() { if (!sai) { sai = ac.createDynamicsCompressor(); sai.threshold.value = -14; sai.ratio.value = 5; sai.connect(ac.destination); } return sai; }   // segura o volume quando vários sons se juntam
function nota(f, t = 0, d = .5, v = .16, tipo = 'sine', f2 = 0, ataque = .008) {
  if (!ac || !cfg.som) return;
  const a = ac.currentTime + t, o = ac.createOscillator(), g = ac.createGain();
  o.type = tipo; o.frequency.setValueAtTime(f, a); if (f2) o.frequency.exponentialRampToValueAtTime(f2, a + d * .7);
  g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(v, a + ataque); g.gain.exponentialRampToValueAtTime(.0008, a + d);
  o.connect(g).connect(saida()); o.start(a); o.stop(a + d + .05);
}
const sino = (f, t, v = .15) => { nota(f, t, .75, v); nota(f * 4, t, .16, v * .35); nota(f * 2.01, t, .4, v * .3); };
const caixinha = (f, t, v = .13) => { nota(f, t, 1.1, v, 'triangle', 0, .003); nota(f * 3, t, .35, v * .28); nota(f * 5.4, t, .09, v * .2); };
const bolha = (f, t, v = .24) => nota(f, t, .13, v, 'sine', f * 2.3, .004);
const ESC = [523.25, 587.33, 659.25, 783.99, 880];
const TONS = {
  sininho: { nome: 'Sininho', achou(n) { const b = ESC[n % 5] * (n % 10 > 4 ? 1.5 : 1); nota(190, 0, .12, .25, 'triangle'); [1, 1.25, 1.5, 2].forEach((k, i) => sino(b * k, .05 + i * .075)); }, guarda() { sino(1318.5, 0, .1); sino(1760, .06, .08); } },
  bolhas: { nome: 'Bolhas', achou(n) { const b = 300 + 30 * (n % 6); [1, 1.35, 1.1, 1.7, 2.2].forEach((k, i) => bolha(b * k, i * .07, .33 - i * .03)); nota(b * 4, .36, .4, .11); nota(b * 6, .42, .5, .06); }, guarda() { bolha(520, 0, .22); bolha(820, .07, .16); } },
  caixinha: { nome: 'Caixinha de música', achou(n) { const m = [[0, 4, 7, 12, 16], [7, 4, 9, 12, 19], [0, 5, 9, 12, 17], [2, 7, 11, 14, 19]][n % 4]; m.forEach((s, i) => caixinha(587.33 * 2 ** (s / 12), i * .105)); }, guarda() { caixinha(1174.7, 0, .09); caixinha(1480, .08, .08); } }
};
const tom = () => TONS[cfg.tom] || TONS.sininho;
const LAT = []; let latN = 0, latAgora;
const sons = {
  // latidos de verdade (gravações de uso livre, CC0: davidmenke e UnderlinedDesigns, freesound.org), só com os graves
  au() { if (!ac || !cfg.som) return; const i = latN++ % 3; (LAT[i] ||= fetch(url(`sons/pec${i}.mp3`)).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b))).then(b => { latAgora?.stop(); const o = latAgora = ac.createBufferSource(), g = ac.createGain(); o.buffer = b; g.gain.value = .8; o.connect(g).connect(saida()); o.start(); }).catch(() => { LAT[i] = null; }); },
  achou: n => tom().achou(n), guarda: () => tom().guarda(),
  errou() { nota(170, 0, .13, .2, 'triangle'); nota(120, .05, .15, .16, 'triangle'); },
  estrela(e) { [659, 880, 1108, 1318, 1760].slice(0, 2 + e).forEach((f, i) => { sino(f, i * .09, .13); }); nota(330, 0, .5, .1, 'triangle'); },
  dica() { [880, 1108, 1318].forEach((f, i) => sino(f, i * .11, .08)); },
  fim() { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => sino(f, i * .13, .14)); [523, 659, 784, 1046].forEach(f => sino(f, 1.05, .1)); }
};
const podeVibrar = 'vibrate' in navigator;
const treme = p => { if (cfg.vibra) try { navigator.vibrate?.(p); } catch {} };
