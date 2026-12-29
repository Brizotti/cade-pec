'use strict';
// O pintor 3D: desenha a fase como um cômodo de verdade, com o mesmo traço. Passo 1 pinta cor, número do objeto e direção; passo 2 faz o contorno a tinta.
const T3 = (() => {
const $ = i => document.getElementById(i), lim = (v, a, b) => Math.max(a, Math.min(b, v)), calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tela = $('cena3'), gl = tela.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
if (!gl || !window.DecompressionStream) return { pode: false };
const VS = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec3 p; layout(location=1) in uint mt; layout(location=2) in vec3 n; layout(location=3) in uint lado; layout(location=4) in vec3 o; layout(location=5) in uint id; layout(location=6) in vec4 l;
uniform mat4 PV, SM; uniform float q; uniform vec4 lugar; uniform float giro, tam, base, some; uniform float par[9]; uniform float cresce;
out vec3 vo, vn, vw; out vec4 vs; out float vl, vz; flat out uint vm, vi; flat out float vp;
void main(){ vec3 w=p*q, nn=n; float s=sin(giro), c=cos(giro); w=mat3(c,s,0,-s,c,0,0,0,1)*w*tam+lugar.xyz; nn=mat3(c,s,0,-s,c,0,0,0,1)*n;
 int ld=int(lado); bool meio=ld>8; float h=par[meio?ld-8:ld]; vec3 wr=w; w.z=mix(min(w.z,meio?11.4:.35),w.z,h); w+=nn*cresce;
 vo=o*q; vn=nn; vw=wr; vl=l.x; vp=l.y; vm=mt; vi=base>0.?uint(base):id; gl_Position=PV*vec4(w,1); vz=gl_Position.w; vs=SM*vec4(wr+nn*.12,1); if(!meio&&h<.02) gl_Position=vec4(2,2,2,0); }`;
const FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DArray; precision highp sampler2DShadow;
in vec3 vo, vn, vw; in vec4 vs; in float vl, vz; flat in uint vm, vi; flat in float vp;
uniform sampler2D M; uniform sampler3D R; uniform sampler2DArray I; uniform sampler2DShadow D; uniform vec3 olho; uniform float realce;
layout(location=0) out vec4 A; layout(location=1) out vec4 B; layout(location=2) out vec4 C;
float rr(vec3 p){ return texture(R,p/16.).r*.62+texture(R,p/7.3+.37).r*.38; }
vec3 rampa(vec3 c, float f){ return f<.40?c*mix(.70,.93,smoothstep(.33,.40,f)):f<.47?c*mix(.93,1.,smoothstep(.40,.47,f)):f<.52?c*mix(1.,.84,smoothstep(.47,.52,f)):f<.57?c*mix(.84,1.05,smoothstep(.52,.57,f)):c*mix(1.05,1.12,smoothstep(.57,.7,f)); }
void main(){
 vec4 a=texelFetch(M,ivec2(0,vm),0), b=texelFetch(M,ivec2(1,vm),0), e=texelFetch(M,ivec2(2,vm),0); int K=int(a.w+.5), P=int(b.w+.5); vec3 c=a.rgb; float s=e.x;
 if(P==1) c*=mix(.9,1.07,smoothstep(.3,.72,rr(vo*3.*s)));
 else if(P==2) c=rampa(c,rr(vec3(vo.x*.55,vo.y*6.,vo.z*6.)*s)); else if(P==3) c=rampa(c,rr(vec3(vo.x*6.,vo.y*6.,vo.z*.55)*s));
 else if(P==4) c=mix(c,b.rgb,smoothstep(.45,.55,rr(vo*4.*s)));
 else if(P==5) c=(.5+.5*sin(vo.x*s*20.))<.62?c:b.rgb;
 else if(P==6){ vec2 k=floor(vo.xy*s+1e-4); c=mod(k.x+k.y,2.)<.5?c:b.rgb; }
 else if(P==7){ vec2 k=vo.xy/3.6, g=fract(k), t=floor(k); float h=fract(sin(dot(t,vec2(12.9,78.2)))*43758.5); c=mix(c,b.rgb,h); vec2 f=min(g,1.-g)*3.6; c=mix(vec3(.90,.70,.55),c,smoothstep(.03,.12,min(f.x,f.y))); c*=mix(.86,1.,smoothstep(.3,.55,rr(vo*1.6))); }
 else if(P==8){ float r=floor(vo.y/1.8); vec2 k=vec2(vo.x/7.2+mod(r,2.)*.5,vo.y/1.8), g=fract(k); float h=fract(sin(dot(floor(k),vec2(12.9,78.2)))*43758.5); c=rampa(mix(c,b.rgb,h),rr(vec3(vo.x*.5,vo.y*5.,1.))); vec2 f=min(g,1.-g)*vec2(7.2,1.8); c*=mix(.55,1.,smoothstep(.02,.07,min(f.x,f.y))); }
 else if(P==9) c=texture(I,vec3(vo.xy,e.y)).rgb;
 vec3 N=normalize(vn), S=normalize(vec3(.42,.55,1.25)); 
 vec3 q=vs.xyz/vs.w*.5+.5; float z=0.; for(int i=0;i<4;i++) z+=texture(D,vec3(q.xy+(vec2(i&1,i>>1)-.5)*.0011,q.z-.0016)); z*=.25; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) z=1.;
 float L=(.30+.55*max(dot(N,S),0.)*z+.16*(N.z*.5+.5)+.07*max(dot(N,normalize(olho-vw)),0.))*mix(.42,1.08,vl); L+=.02*(rr(vw*1.3)-.5);
 float t=.45*smoothstep(.12,.90,L)+.30*smoothstep(.38,.54,L)+.25*smoothstep(.58,.72,L);
 vec3 k=K==6?c*.97:c*mix(vec3(.63,.535,.52),vec3(1.,.975,.95),t);
 vec3 H=normalize(normalize(olho-vw)+S); float sp=dot(N,H), lit=.35+.65*smoothstep(.35,.7,L);
 if(K==2) k=mix(k,vec3(1.,.985,.94),smoothstep(.972,.986,sp)*.62*lit); if(K==5) k=mix(k,vec3(1.,.985,.94),smoothstep(.955,.99,sp)*.22*lit); if(K==4) k=mix(k,vec3(1.,.985,.94),smoothstep(.965,.98,sp)*.7*lit);
 if(K==3||K==7){ float m=.5+.5*sin(dot(N,vec3(-.7,.7,.05))*7.5+N.z*2.2+.6); k=mix(k,vec3(1.,.98,.93),smoothstep(.6,.85,m)*.38); k=mix(k,vec3(.25,.19,.19),(1.-smoothstep(.1,.32,m))*.3); k=mix(k,vec3(1.),smoothstep(.94,.97,sp)*.6); }
 k=mix(k,vec3(1.,.93,.6),realce);
 A=vec4(k,1.); float d=clamp(vz/220.,0.,.99999)*255.; B=vec4(float(vi&255u)/255.,float(vi>>8)/255.,floor(d)/255.,fract(d)); C=vec4(N*.5+.5,vp); }`;
const FSS = `#version 300 es
precision mediump float; void main(){}`;
const VQ = `#version 300 es
void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.; gl_Position=vec4(p,0,1); }`;
const FQ = `#version 300 es
precision highp float; precision highp sampler3D; uniform sampler2D A,B,C; uniform sampler3D R; uniform float g; uniform vec2 T; out vec4 o;
float prof(vec4 b){ return (b.z*255.+b.w)/255.*220.; }
void main(){ vec2 px=gl_FragCoord.xy; vec3 r3=vec3(px/(34.*g*16.),.3); vec2 w=(vec2(texture(R,r3).r,texture(R,r3+.41).r)-.5)*2.4*g; ivec2 lm=ivec2(T)-1; ivec2 p=clamp(ivec2(px+w),ivec2(0),lm);
 vec4 b=texelFetch(B,p,0), c=texelFetch(C,p,0); float z=prof(b), e=0., v=0.; vec3 n=c.xyz*2.-1.; bool fundo=b.x+b.y<.001; vec3 cor=texelFetch(A,p,0).rgb;
 float gr=g*(.85+.5*texture(R,vec3(px/(60.*g*16.),.7)).r);
 for(int i=0;i<12;i++){ float a=float(i)*2.0944+(i>5?.52:0.)+(i>8?1.05:0.); float ra=i<6?gr*.75:gr*1.45; if(i>=3&&i<6) a+=1.047; ivec2 q=clamp(p+ivec2(round(vec2(cos(a),sin(a))*ra)),ivec2(0),lm); vec4 b2=texelFetch(B,q,0), c2=texelFetch(C,q,0); float z2=prof(b2);
  if(b.xy!=b2.xy){ float pw=z<z2?c.w:c2.w; e+=pw; } else if(!fundo){ vec3 n2=c2.xyz*2.-1.; if(dot(n,n2)<.62) v+=c.w*.8; if(abs(z-z2)>1.1) v+=c.w*.7; } }
 float k=max(smoothstep(.8,5.2,e),smoothstep(1.5,7.,v)*.8); vec3 ik=vec3(.205,.115,.08)*.75+cor*.11; cor=mix(cor,ik,k*.94);
 float s=texture(R,vec3(px/(7.*g*16.),.1)).r-.5, s2=texture(R,vec3(px/(90.*g*16.),.55)).r-.5; cor*=1.+.05*s+.05*s2; float m=dot(cor,vec3(.333)); cor=m+(cor-m)*.98; cor=cor*vec3(.99,.97,.957)+vec3(.016,.010,.008); o=vec4(clamp(cor,0.,1.),1); }`;
function prog(v, f) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); } return { p, u }; }
// ---------- contas de matriz ----------
const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; };
const nor = a => { const l = Math.hypot(...a); return a.map(x => x / l); }, cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], pon = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function mira(o, c) { const f = nor(c.map((x, i) => x - o[i])), r = nor(cruz(f, [0, 0, 1])), u = cruz(r, f); return new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -pon(r, o), -pon(u, o), pon(f, o), 1]); }
const persp = (fy, a, n, f) => { const t = 1 / Math.tan(fy / 2); return new Float32Array([t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); }, orto = (r, n, f) => new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);

let J, P1, PS, PQ, vao, vaoS, bufs = [], fb, tx = [], ds, pw = 0, ph = 0, vw = 0, vh = 0, esc = 1, sombra, SM, SMt, par = new Float32Array(9).fill(1), sujo = true, sombraSuja = true, ativo = false, jogo;
const cam = { x: 0, y: 0, a: -.55, i: .72, d: 74, h: 6 }, FOV = .5, texs = {};   // a: giro em volta; i: inclinação; d: distância; h: altura para onde olha
const ret = () => vw < vh, fov = () => FOV * (ret() ? 1.15 : 1);
function medir() {
  if (!gl || !J) return; vw = innerWidth; vh = innerHeight; const d = Math.min(devicePixelRatio || 1, 2) * esc; pw = Math.round(vw * d); ph = Math.round(vh * d); tela.width = pw; tela.height = ph;
  tx.forEach(t => gl.deleteTexture(t)); if (ds) gl.deleteRenderbuffer(ds); fb ||= gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  tx = [0, 1, 2].map(i => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, pw, ph); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); return t; });
  ds = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, ds); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, pw, ph); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, ds); gl.drawBuffers([0, 1, 2].map(i => gl.COLOR_ATTACHMENT0 + i)); sujo = true;
}
let olho, PV;
function prende(c = cam) { const R = J.L * .82; c.x = lim(c.x, -R, R); c.y = lim(c.y, -R, R); c.i = lim(c.i, .34, 1.25); c.h = lim(c.h, 4, 23); c.d = lim(c.d, 16, ret() ? 128 : 92); }
function matriz() { prende(); const r = Math.cos(cam.i) * cam.d; olho = [cam.x + Math.cos(cam.a) * r, cam.y + Math.sin(cam.a) * r, cam.h + Math.sin(cam.i) * cam.d]; PV = mul(persp(fov(), vw / vh, 3, 220), mira(olho, [cam.x, cam.y, cam.h])); }
/** parede que está entre você e o cômodo abaixa sozinha, com tudo o que está preso nela */
const alvoPar = (i, a) => { const k = (i - 1) >> 1, w = (i - 1) % 2 + 1, t = k * Math.PI / 2, n = w === 1 ? [0, -1] : [-1, 0], f = [Math.cos(t) * n[0] - Math.sin(t) * n[1], Math.sin(t) * n[0] + Math.cos(t) * n[1]]; return f[0] * Math.cos(a) + f[1] * Math.sin(a) > .02 ? 0 : 1; };
function paredes(dt) { let mexe = false; for (let i = 1; i < 9; i++) { const alvo = alvoPar(i, cam.a), a = par[i]; par[i] += (alvo - a) * Math.min(1, dt * 9); if (Math.abs(alvo - par[i]) < .01) par[i] = alvo; if (par[i] !== a) mexe = true; } return mexe; }
function projeta(p) { const o = [0, 0, 0, 0]; for (let i = 0; i < 4; i++) o[i] = PV[i] * p[0] + PV[4 + i] * p[1] + PV[8 + i] * p[2] + PV[12 + i]; return [(o[0] / o[3] * .5 + .5) * vw, (.5 - o[1] / o[3] * .5) * vh, o[3]]; }
const porUnidade = z => vh / 2 / Math.tan(fov() / 2) / z;   // quantos pixels vale 1 da cena naquela distância
function cena(u, soSombra) {
  gl.uniform4f(u.lugar, 0, 0, 0, 0); gl.uniform1f(u.giro, 0); gl.uniform1f(u.tam, 1); gl.uniform1f(u.base, 0); gl.uniform1f(u.cresce, 0); if (u.realce) gl.uniform1f(u.realce, 0); gl.uniform1f(u.par, 1); gl.drawElements(gl.TRIANGLES, J.cena + J.chao, gl.UNSIGNED_INT, 0); let vivo = false;
  for (const it of jogo.itens()) { const f = jogo.some(it); if (f <= 0) continue; if (f < 1) vivo = true; const a = J.alvos[it.t]; gl.uniform4f(u.lugar, it.p3[0], it.p3[1], it.p3[2], 0); gl.uniform1f(u.giro, it.g); gl.uniform1f(u.tam, f); gl.uniform1f(u.base, 61000 + it.id); gl.uniform1f(u.par, soSombra ? 1 : par[it.lado]); gl.drawElements(gl.TRIANGLES, a[1], gl.UNSIGNED_INT, a[0] * 4); }
  return vivo;
}
function fazSombra() { sombraSuja = false; const S = nor([.42, .55, 1.25]); SM = mul(orto(37, 1, 160), mira(S.map(x => x * 80), [0, 0, 4])); gl.bindFramebuffer(gl.FRAMEBUFFER, sombra.f); gl.viewport(0, 0, 2048, 2048); gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(PS.p); gl.uniformMatrix4fv(PS.u.PV, false, SM); if (PS.u.SM) gl.uniformMatrix4fv(PS.u.SM, false, SM); gl.uniform1f(PS.u.q, 1 / J.Q); const z = new Float32Array(9); z[0] = 1; gl.uniform1fv(PS.u.par, z); gl.bindVertexArray(vao); cena(PS.u, true); }
let ultimo = 0, media = 16, quadros = 0;
function quadro(t) {
  if (!ativo || !J) return; const passou = t - ultimo, dt = Math.min(.05, Math.max(0, passou) / 1000); if (sujo && passou < 200) { media += (passou - media) * .06; quadros++; } ultimo = t; const m1 = paredes(dt), m2 = anda(dt); if (!sujo && !m1 && !m2) return; sujo = m1 || m2;
  if (quadros > 45 && media > 30 && esc > .55) { esc = Math.max(.55, esc * .8); quadros = 0; medir(); }   // aparelho mais lento: desenha com menos pontos
  if (pinta()) sujo = sombraSuja = true;
}
function pinta() {
  matriz(); if (sombraSuja) fazSombra(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, pw, ph); gl.enable(gl.DEPTH_TEST); gl.clearBufferfv(gl.COLOR, 0, [...J.fundo, 1]); gl.clearBufferfv(gl.COLOR, 1, [0, 0, 1, 1]); gl.clearBufferfv(gl.COLOR, 2, [.5, .5, 1, 1]); gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.useProgram(P1.p); const u = P1.u; gl.uniformMatrix4fv(u.PV, false, PV); gl.uniformMatrix4fv(u.SM, false, SM); gl.uniform1f(u.q, 1 / J.Q); gl.uniform1fv(u.par, par); gl.uniform3fv(u.olho, olho); gl.uniform1i(u.M, 0); gl.uniform1i(u.R, 1); gl.uniform1i(u.I, 2); gl.uniform1i(u.D, 3); gl.bindVertexArray(vao); const vivo = cena(u);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, pw, ph); gl.disable(gl.DEPTH_TEST); gl.useProgram(PQ.p); tx.forEach((t, i) => { gl.activeTexture(gl.TEXTURE4 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(PQ.u['ABC'[i]], 4 + i); }); gl.uniform1i(PQ.u.R, 1); gl.uniform1f(PQ.u.g, Math.max(.8, pw / vw * lim(56 / cam.d, .62, 1.25))); gl.uniform2f(PQ.u.T, pw, ph); gl.bindVertexArray(vaoS); gl.drawArrays(gl.TRIANGLES, 0, 3); return vivo;
}
const tex = (u, alvo) => { gl.activeTexture(gl.TEXTURE0 + u); if (texs[u]) gl.deleteTexture(texs[u]); gl.bindTexture(alvo, texs[u] = gl.createTexture()); }, param = (a, f, w) => { gl.texParameteri(a, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(a, gl.TEXTURE_MAG_FILTER, f === gl.NEAREST ? f : gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) if (k !== gl.TEXTURE_WRAP_R || a !== gl.TEXTURE_2D) gl.texParameteri(a, k, w); };
function base() {   // o que serve para todas as fases
  P1 = prog(VS, FS); PS = prog(VS, FSS); PQ = prog(VQ, FQ); vaoS = gl.createVertexArray(); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const N = 32, d = new Uint8Array(N ** 3), z = new Float32Array(N ** 3).map(() => Math.random()), g = (x, y, k) => z[(x & 31) + (y & 31) * 32 + (k & 31) * 1024]; for (let k = 0; k < N; k++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) d[x + y * N + k * N * N] = lim(((g(x, y, k) + g(x + 1, y, k) + g(x, y + 1, k) + g(x, y, k + 1)) / 4 - .5) * 1.5 + .5, 0, 1) * 255; tex(1, gl.TEXTURE_3D); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, N, N, N, 0, gl.RED, gl.UNSIGNED_BYTE, d); param(gl.TEXTURE_3D, gl.LINEAR, gl.REPEAT);
  tex(3, gl.TEXTURE_2D); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 2048, 2048); param(gl.TEXTURE_2D, gl.LINEAR, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); sombra = { f: gl.createFramebuffer() }; gl.bindFramebuffer(gl.FRAMEBUFFER, sombra.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texs[3], 0); gl.drawBuffers([gl.NONE]);
}
/** busca os dados da fase; anda(k) recebe de 0 a 1 */
async function abre(id, mostraBarra) {
  if (!P1) base(); const p = `tres/${id}/`, nova = await json(p + 'cena.json'), r = await fetch(url(p + 'cena.bin')); if (!r.ok) throw 0; const L = r.body.getReader(), ps = []; let n = 0; for (;;) { const { done, value } = await L.read(); if (done) break; ps.push(value); n += value.length; mostraBarra(Math.min(1, n / nova.peso)); }
  const cru = new Uint8Array(await new Response(new Blob(ps).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), nv = nova.nv, nt = nova.nt; if (cru.length !== nv * 24 + nt * 4) throw 0;
  const buf = new Uint8Array(cru.length); for (let c = 0; c < 24; c++) { let v = 0; const q = c * nv; for (let i = 0, o = c; i < nv; i++, o += 24) buf[o] = v = v + cru[q + i] & 255; } { const T = new Uint32Array(buf.buffer, nv * 24, nt), q = nv * 24; let v = 0; for (let i = 0; i < nt; i++) { const z = (cru[q + i] | cru[q + nt + i] << 8 | cru[q + 2 * nt + i] << 16 | cru[q + 3 * nt + i] << 24) >>> 0; T[i] = v = v + ((z >>> 1) ^ -(z & 1)) >>> 0; } }
  const ri = await fetch(url(p + 'tex.webp')); if (!ri.ok) throw 0; const im = await createImageBitmap(await ri.blob());
  bufs.forEach(b => gl.deleteBuffer(b)); if (vao) gl.deleteVertexArray(vao); J = nova; vao = gl.createVertexArray(); gl.bindVertexArray(vao); bufs = [gl.createBuffer(), gl.createBuffer()]; gl.bindBuffer(gl.ARRAY_BUFFER, bufs[0]); gl.bufferData(gl.ARRAY_BUFFER, buf.subarray(0, J.nv * 24), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufs[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, buf.subarray(J.nv * 24), gl.STATIC_DRAW);
  for (const [i, k, t, nm, o] of [[0, 3, gl.SHORT, false, 0], [2, 3, gl.BYTE, true, 8], [4, 3, gl.SHORT, false, 12], [6, 4, gl.UNSIGNED_BYTE, true, 20]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, t, nm, 24, o); } for (const [i, t, o] of [[1, gl.UNSIGNED_SHORT, 6], [3, gl.UNSIGNED_BYTE, 11], [5, gl.UNSIGNED_SHORT, 18]]) { gl.enableVertexAttribArray(i); gl.vertexAttribIPointer(i, 1, t, 24, o); }
  tex(0, gl.TEXTURE_2D); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 3, J.mats.length, 0, gl.RGBA, gl.FLOAT, new Float32Array(J.mats.flat())); param(gl.TEXTURE_2D, gl.NEAREST, gl.CLAMP_TO_EDGE);
  const ni = Math.max(1, J.imgs), cv = document.createElement('canvas'); cv.width = 512; cv.height = 512 * ni; const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); tex(2, gl.TEXTURE_2D_ARRAY); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 10, gl.RGBA8, 512, 512, ni); for (let i = 0; i < ni; i++) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, 512, 512, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(x.getImageData(0, 512 * i, 512, 512).data.buffer)); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); param(gl.TEXTURE_2D_ARRAY, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT);
  esc = 1; media = 16; quadros = 0; J.fundo ||= [.93, .86, .73]; return J;
}
// ---------- câmera andando ----------
let filme = null, vel = { a: 0, i: 0, x: 0, y: 0 };
const parado = () => { vel = { a: 0, i: 0, x: 0, y: 0 }; }, para = () => { filme = null; parado(); };
function vai(p, ms) { para(); const o = { ...cam }, d = { ...cam, ...p }; delete d.volta; if ('a' in p) d.a = o.a + Math.atan2(Math.sin(p.a - o.a), Math.cos(p.a - o.a)); if (p.volta) d.a = o.a + p.volta; prende(d); filme = { o, d, t: 0, ms: calmo ? 1 : ms }; sujo = true; }
function anda(dt) {
  if (filme) { filme.t += dt * 1000; let k = lim(filme.t / filme.ms, 0, 1); k = k * k * (3 - 2 * k); for (const e of ['x', 'y', 'a', 'i', 'd', 'h']) cam[e] = filme.o[e] + (filme.d[e] - filme.o[e]) * k; if (k >= 1) filme = null; return true; }
  if (Math.abs(vel.a) + Math.abs(vel.i) + Math.abs(vel.x) + Math.abs(vel.y) > .0004) { cam.a += vel.a; cam.i += vel.i; anda1(vel.x, vel.y); for (const e in vel) { vel[e] *= Math.exp(-dt / .28); if (Math.abs(vel[e]) < (e === 'x' || e === 'y' ? .05 : .0003)) vel[e] = 0; } return true; }
  return false;
}
/** começo da fase: dá uma voltinha para mostrar que dá para andar em volta */
function chega(comVolta) { par.fill(1); Object.assign(cam, { x: 0, y: 0, h: 6, i: .74, d: ret() ? 96 : 74, a: -.55 }); if (comVolta && !calmo) { cam.a = -2.3; vai({ volta: 1.75 }, 2600); } for (let i = 1; i < 9; i++) par[i] = alvoPar(i, cam.a); sujo = sombraSuja = true; }
/** número do objeto que se vê em cada ponto perto do dedo: acerta exatamente o que aparece, de qualquer lado */
function embaixo(px, py, raio) { const e = pw / vw, r = Math.round(raio * e), w = r * 2 + 1, b = new Uint8Array(w * w * 4), X = Math.round(px * e), Y = Math.round((vh - py) * e); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.readBuffer(gl.COLOR_ATTACHMENT1); gl.readPixels(X - r, Y - r, w, w, gl.RGBA, gl.UNSIGNED_BYTE, b); let m = null, md = 1e9; const its = jogo.itens(); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, id = b[i] + b[i + 1] * 256 - 61000, d = Math.hypot(x - r, y - r); if (id >= 0 && id < its.length && d < md && d <= r && jogo.some(its[id]) >= 1) { md = d; m = its[id]; } } return m && { it: m, d: md / e }; }
/** leva a câmera até onde o objeto aparece melhor (lado conferido de antemão para cada lugar) */
function levaAte(it, ms) { const v = it.olha; vai({ x: it.p3[0], y: it.p3[1], h: Math.max(6, it.p3[2]), a: v[0], i: v[1], d: Math.min(cam.d, ret() ? 46 : 38) }, ms); }
// ---------- dedos: um anda, dois giram em volta, aproximam e inclinam ----------
/** anda pelo chão; encostou na parede do fundo, o olhar sobe pelas prateleiras, e desce de novo na volta */
function anda1(dx, dy) { if (dy < 0 && cam.h > 6) { const k = cam.d * 2 * Math.tan(fov() / 2) / vh / Math.max(.4, Math.cos(cam.i)), sobra = cam.h - 6, usa = Math.min(sobra, -dy * k); cam.h -= usa; dy += usa / k; } const [x, y] = chao(dx, dy), X = cam.x + x, Y = cam.y + y; cam.x = X; cam.y = Y; prende(); const perdeu = -((X - cam.x) * Math.cos(cam.a) + (Y - cam.y) * Math.sin(cam.a)); if (dy > 0 && perdeu > 0) cam.h = Math.min(23, cam.h + perdeu * .9); }
const dedos = new Map(); let pin = null, multi = -1e9; const chao = (dx, dy) => { const k = cam.d * 2 * Math.tan(fov() / 2) / vh, s = Math.sin(cam.a), c = Math.cos(cam.a), v = dy / Math.max(.45, Math.sin(cam.i)); return [(dx * s - v * c) * k, (-dx * c - v * s) * k]; };
tela.addEventListener('contextmenu', e => e.preventDefault());
tela.addEventListener('pointerdown', e => { ligaSom(); const vinha = Math.abs(vel.x) + Math.abs(vel.y) > 2 || !!filme; para(); try { tela.setPointerCapture(e.pointerId); } catch {} dedos.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, b: e.button || e.shiftKey, m: vinha || dedos.size > 0 }); if (dedos.size > 1) { multi = e.timeStamp; for (const d of dedos.values()) d.m = true; } pin = null; });
tela.addEventListener('pointermove', e => { const d = dedos.get(e.pointerId); if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.m && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 9) return; $('guia').hidden = true; d.m = true; d.x = e.clientX; d.y = e.clientY; sujo = true;
  if (dedos.size === 1) { if (d.b) { vel = { a: -dx * .008, i: dy * .005, x: 0, y: 0 }; cam.a += vel.a; cam.i += vel.i; } else { anda1(dx, dy); vel = { a: 0, i: 0, x: dx * .8, y: dy * .8 }; } }
  else if (dedos.size === 2) { const [p, q] = [...dedos.values()], m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, d: Math.max(20, Math.hypot(p.x - q.x, p.y - q.y)), g: Math.atan2(q.y - p.y, q.x - p.x) }; if (pin) { const g = Math.atan2(Math.sin(m.g - pin.g), Math.cos(m.g - pin.g)), a = g - (m.x - pin.x) * .0075, i = (m.y - pin.y) * .005; cam.a += a; cam.i += i; cam.d *= pin.d / m.d; vel = { a: a * .7, i: i * .7, x: 0, y: 0 }; } pin = m; } prende(); });
const solta = e => { const d = dedos.get(e.pointerId); if (!d) return; if (dedos.size > 1) multi = e.timeStamp; dedos.delete(e.pointerId); pin = null; if (!d.m) { parado(); if (e.type === 'pointerup' && e.timeStamp - multi > 250) jogo.toque(e.clientX, e.clientY); } else if (calmo) parado(); sujo = true; };
tela.addEventListener('pointerup', solta); tela.addEventListener('pointercancel', solta); tela.addEventListener('wheel', e => { e.preventDefault(); para(); $('guia').hidden = true; cam.d *= Math.exp(lim(e.deltaY, -120, 120) * .0016); sujo = true; }, { passive: false });
let girando = 0; const gira = s => { $('guia').hidden = true; const b = filme ? filme.d.a : cam.a; vai({ a: cam.a, volta: b - cam.a + s * Math.PI / 4 }, 520); };
let perdeu = false; tela.addEventListener('webglcontextlost', e => { e.preventDefault(); perdeu = true; jogo?.perdeu(); });
return { pode: !!gl, cam, abre, medir, quadro, chega, para, vai, gira, embaixo, levaAte, projeta: p => { matriz(); return projeta(p); }, porUnidade, anda: (dx, dy) => { para(); vel.x = dx; vel.y = dy; sujo = true; }, liga(v, j) { ativo = v; if (j) jogo = j; if (!v) para(); tela.hidden = !v; sujo = sombraSuja = true; }, suja() { sujo = sombraSuja = true; }, get J() { return J; }, get perdeu() { return perdeu; },
  prova: { pinta, paredes, medir, get v() { return { pw, ph, vw, vh, esc, media }; }, le() { const b = new Uint8Array(pw * ph * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.readBuffer(gl.COLOR_ATTACHMENT1); gl.readPixels(0, 0, pw, ph, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; } } };
})();
