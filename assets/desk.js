/* The desk: seven objects that stand on, lean on and hang from the letters of the name. */
(() => {
'use strict';
const stage = document.getElementById('desk'), canvas = document.getElementById('things'), name = document.getElementById('name');
if (!stage || !canvas || !window.Phys || !window.OBJECTS) return;
const reduce = matchMedia('(prefers-reduced-motion: reduce)'), still = { get matches() { return reduce.matches && !document.documentElement.classList.contains('motion'); } };
const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true });
if (!gl) return; // the still picture stays in place

/* ---------- surfaces ---------- */
const VS = `#version 300 es
uniform vec2 uView, uPos, uSize, uOff; uniform float uAng, uK; out vec2 vL; out vec2 vP;
void main(){ vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vL = q * uSize; float c = cos(uAng), s = sin(uAng);
 vP = uPos + uOff + vec2(vL.x*c - vL.y*s, vL.x*s + vL.y*c) * uK; gl_Position = vec4(vP / uView * vec2(2,-2) + vec2(-1,1), 0, 1); }`;
const LIGHT = `
vec3 room(vec3 r, float ro){ float s = .05 + ro*.6;
 float v = .30 + .35*smoothstep(-.6,.9,r.y) + .22*smoothstep(-.1,-.9,r.y);
 v += 2.6*smoothstep(-s,s,.30-abs(r.x+.52))*smoothstep(-s,s,.34-abs(r.y-.50))*(1.-.6*ro);
 v += 1.1*smoothstep(-s,s,.10-abs(r.x-.80))*smoothstep(-s,s,.7-abs(r.y-.1))*(1.-.5*ro);
 v -= .22*smoothstep(-s,s,.16-abs(r.y+.12))*(1.-ro); return vec3(v); }
vec3 light(vec3 n, vec3 c, float ro, float me, vec2 p){ vec3 L = normalize(vec3(-.42,.70,.58));
 float e = .30 + .13*n.y + .66*max(dot(n,L),0.); vec3 V = normalize(vec3((uView*.5-p)*vec2(1,-1)/900.,1.));
 vec3 r = reflect(-V,n); vec3 sp = room(r,ro); float g = 1.-max(dot(n,V),0.); float f = .035 + .34*g*g*g*(1.-smoothstep(.72,1.,g))*(1.-ro*.8);
 return mix(c*e + sp*f, c*sp, me); }`;
const FS = `#version 300 es
precision highp float; in vec2 vL, vP; uniform vec2 uView, uSize; uniform float uAng, uShadow, uLod, uRad, uDim; uniform vec4 uScr; uniform sampler2D uC, uM, uS; out vec4 o; ${LIGHT}
void main(){ vec2 uv = vL/uSize*.5+.5;
 if(uShadow > 0.){ vec2 t = vL; float a=0.; for(int i=0;i<22;i++){ float g=float(i)*2.39996, q=sqrt((float(i)+.5)/22.); vec2 d=vec2(cos(g),sin(g))*uLod*q*1.15; vec2 u=(t+d)/(uSize-uLod*2.5)*.5+.5; a+=textureLod(uM,u,max(0.,log2(uLod*.75))).a*step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.);} o = vec4(.07,.07,.08,1)*(a/22.*uShadow); return; }
 vec4 m = texture(uM,uv); if(m.a < .004) discard; vec3 c = texture(uC,uv).rgb; c *= c;
 vec2 n2 = m.xy*2.-1.; if(dot(n2,n2) < .0012) n2 = vec2(0); float cs=cos(uAng), sn=sin(uAng); n2 = vec2(n2.x*cs + n2.y*sn, -n2.x*sn + n2.y*cs);
 float me = smoothstep(.45,.55,m.z), ro = clamp(me>.5?(m.z-.6)/.4:m.z/.4,0.,1.);
 vec3 n = vec3(n2, sqrt(max(0.,1.-dot(n2,n2)))); vec3 l = light(n,c,ro,me,vP);
 if(uScr.z > 0.){ vec2 q = abs(vL-uScr.xy)-uScr.zw+uRad; float d = length(max(q,0.))+min(max(q.x,q.y),0.)-uRad; float k = smoothstep(.4,-.4,d);
  vec3 s = texture(uS,(vL-uScr.xy)/uScr.zw*.5+.5).rgb; s = s*s*uDim; l = mix(l, s + light(n,vec3(0),.05,0.,vP)*.55, k); }
 o = vec4(pow(clamp(l,0.,1.),vec3(1./2.2)),1.)*m.a; }`;
const RVS = `#version 300 es
layout(location=0) in vec4 aP; uniform vec2 uView, uOff; uniform float uW; out vec2 vP; out float vS; out vec2 vN;
void main(){ vS = aP.w; float a = aP.z; vN = vec2(-sin(a),cos(a)); vP = aP.xy + uOff + vN*vS*uW; gl_Position = vec4(vP/uView*vec2(2,-2)+vec2(-1,1),0,1); }`;
const RFS = `#version 300 es
precision highp float; in vec2 vP, vN; in float vS; uniform vec2 uView; uniform float uW; out vec4 o; ${LIGHT}
void main(){
 float r = vS*uW/(uW-1.), z = sqrt(max(0.,1.-r*r)); vec2 q = normalize(vN)*r; vec3 l = light(normalize(vec3(q.x,-q.y,z+.001)),vec3(0,.24,.155),.36,0.,vP);
 o = vec4(pow(clamp(l,0.,1.),vec3(1./2.2)),1.)*clamp((1.-abs(vS))*uW,0.,1.); }`;
const DVS = `#version 300 es
layout(location=0) in vec4 aP; uniform vec2 uView, uOff; uniform float uSize; void main(){ gl_Position = vec4((aP.xy+uOff)/uView*vec2(2,-2)+vec2(-1,1),0,1); gl_PointSize = uSize; }`;
const DFS = `#version 300 es
precision highp float; uniform float uShadow; out vec4 o; void main(){ float d = 1.-smoothstep(0.,1.,length(gl_PointCoord*2.-1.)); o = vec4(.07,.07,.08,1)*d*uShadow; }`;
const program = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); }
  gl.linkProgram(p); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k] = gl.getUniformLocation(p, k); } return { p, u }; };
let SP, RP, DP, ropeBuf, ropeVao, quadVao;
const tex = {}, live = {};
function texture(w, h, data, mip) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); if (data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); if (mip) gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
const pixels = {};
async function load() {
  await Promise.all(Object.entries(OBJECTS).map(async ([k, o]) => {
    const [c, m] = await Promise.all([o.c, o.m].map(async s => { const i = new Image(); i.src = s; await i.decode(); return i; }));
    const w = c.width, h = c.height, cv = document.createElement('canvas'), x = cv.getContext('2d', { willReadFrequently: true });
    cv.width = w * 2; cv.height = h * 2; x.drawImage(m, 0, 0); const G = x.getImageData(0, 0, w * 2, h * 2).data; x.drawImage(c, 0, 0); const C = x.getImageData(0, 0, w, h).data, M = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const d = (y * w + i) * 4, a = (y * w * 2 + i) * 4; M[d] = G[a]; M[d + 1] = G[a + w * 4]; M[d + 2] = G[a + h * w * 8]; M[d + 3] = G[a + h * w * 8 + w * 4]; }
    pixels[k] = { w, h, C: new Uint8Array(C.buffer), M };
  }));
}
function context() {
  SP = program(VS, FS); RP = program(RVS, RFS); DP = program(DVS, DFS); quadVao = gl.createVertexArray(); ropeVao = gl.createVertexArray(); ropeBuf = gl.createBuffer();
  gl.bindVertexArray(ropeVao); gl.bindBuffer(gl.ARRAY_BUFFER, ropeBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  for (const k in pixels) { const p = pixels[k]; tex[k] = { c: texture(p.w, p.h, p.C, true), m: texture(p.w, p.h, p.M, true) }; }
  for (const k in live) live[k].tex = texture(0, 0, null, false), live[k].dirty = true;
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
}

/* ---------- the three screens ---------- */
const screen = (k, w, h, r, box, paint) => { const c = document.createElement('canvas'); c.width = w; c.height = h; live[k] = { c, x: c.getContext('2d'), r, box, paint, dirty: true }; };
const SANS = '"Special Gothic", "Helvetica Neue", Arial, sans-serif';
const parts = [[0, '#2B417A', '#1B284A', '#A8C8D8', 'Quiet reflections\nunder the stars'], [4, '#6E3246', '#4A2031', '#DC9FA9', 'First morning thoughts\nin dawn’s quiet light'], [6, '#2C5944', '#213B2E', '#AED4C8', 'A fresh morning check-in\nfor your thoughts'], [9, '#6E5522', '#42331A', '#F2C78A', 'A mindful space as\nthe morning unfolds'], [12, '#75411E', '#4A2B18', '#F2C78A', 'A quiet pause\nin the afternoon'], [15, '#7A3820', '#522418', '#F2B097', 'Checking in as the\nafternoon winds down'], [18, '#5E367D', '#3B2152', '#C2C0EE', 'A calm space to\nunwind this evening'], [21, '#4A2B73', '#301B47', '#D0C4DF', 'Reflecting on the day\nbefore tonight ends'], [23, '#2B417A', '#1B284A', '#A8C8D8', 'Quiet reflections\nunder the stars']];
let journal = 0;
const cards = [['#DC9FA9', 'Calm · Family', 'A call from Dad', 'He rang just to talk.\nYou said it felt easy.'], ['#C2C0EE', 'Reflect · Mindset', 'What do you want to\nstop thinking about?', '']];
screen('phone', 320, 696, 38, [0, 0, 39, 86], (x, w, h) => {
  const d = new Date(), H = d.getHours(), p = parts.findLast(q => H >= q[0]), g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, p[1]); g.addColorStop(.3, p[2]); g.addColorStop(.66, '#141414'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.globalAlpha = .9; x.fillStyle = p[3]; x.beginPath(); x.arc(w / 2, 158, 58, 0, 7); x.fill(); x.globalAlpha = 1;
  x.fillStyle = '#0b0b0b'; x.beginPath(); x.arc(w / 2, 30, 9, 0, 7); x.fill();
  x.fillStyle = '#F2F0EB'; x.font = '600 21px ' + SANS; x.textAlign = 'left'; x.fillText(d.toTimeString().slice(0, 5), 26, 37);
  x.textAlign = 'center'; x.font = '42px "Libertinus Serif", Georgia, serif'; x.fillText('Good ' + (H >= 5 && H < 12 ? 'morning' : H >= 12 && H < 18 ? 'afternoon' : 'evening'), w / 2, 280);
  x.fillStyle = '#C9C5BE'; x.font = '19px ' + SANS; p[4].split('\n').forEach((t, i) => x.fillText(t, w / 2, 314 + i * 25));
  x.textAlign = 'left'; let y = 384; for (let i = 0; i < 2; i++) { const c = cards[(i + journal) % 2], hh = i ? 200 : 158; x.fillStyle = '#26211f'; x.beginPath(); x.roundRect(20, y, w - 40, hh, 26); x.fill(); x.strokeStyle = c[0] + '88'; x.lineWidth = 2; x.stroke();
    x.fillStyle = c[0]; x.font = '600 16px ' + SANS; x.fillText(c[1], 40, y + 34); x.fillStyle = '#F5EFE6'; x.font = '25px "Libertinus Serif", Georgia, serif'; const L = c[2].split('\n'); L.forEach((t, k) => x.fillText(t, 40, y + 68 + k * 29));
    x.fillStyle = '#B9B5AE'; x.font = '17px ' + SANS; c[3].split('\n').forEach((t, k) => x.fillText(t, 40, y + 70 + L.length * 27 + k * 22)); y += hh + 16; }
});
let turned = false;
screen('watch', 300, 300, 37, [0, 0, 37.2, 37.2], (x, w) => {
  x.fillStyle = '#000'; x.fillRect(0, 0, w, w); x.textAlign = 'center'; x.fillStyle = '#9b9b98'; x.font = '19px ' + SANS; x.fillText('Anatomy', w / 2, 46);
  x.fillStyle = '#fff'; x.font = '600 29px ' + SANS; x.fillText('The', w / 2, 92); x.fillText('nerve supplies', w / 2, 168); x.fillText('the diaphragm', w / 2, 202);
  if (turned) { x.fillStyle = '#5fe0a8'; x.fillText('phrenic', w / 2, 131); } else { x.strokeStyle = '#5fe0a8'; x.lineWidth = 2.5; x.beginPath(); x.roundRect(w / 2 - 54, 105, 108, 33, 8); x.stroke(); x.fillStyle = '#5fe0a8'; for (const k of [-14, 0, 14]) { x.beginPath(); x.arc(w / 2 + k, 121.500, 3, 0, 7); x.fill(); } }
  x.font = '600 21px ' + SANS; x.fillStyle = turned ? '#fff' : '#9b9b98'; x.fillText(turned ? 'Good' : 'Show answer', w / 2, 256);
});
const GL = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789Z:*+<>', CW = 17, COLS = 21, ROWS = 20;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rain = Array.from({ length: COLS }, () => ({ y: rnd() * 34 - 6, v: 7 + rnd() * 9, n: 7 + rnd() * 11 | 0, k: rnd() * 1e4 | 0 })); let splash = null;
screen('fold', 360, 372, 10, [0, 0, 61, 63], (x, w, h) => {
  x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.font = '17px ui-monospace, Menlo, monospace'; x.textAlign = 'center';
  rain.forEach((c, i) => { for (let j = 0; j < c.n; j++) { const row = Math.floor(c.y) - j; if (row < -1 || row > ROWS) continue; let X = (i + .5) * w / COLS, Y = row * h / ROWS + 16;
    if (splash) { const dx = X - w / 2, dy = Y - h / 2, l = Math.hypot(dx, dy) || 1, b = Math.max(0, 1 - Math.abs(l - splash.r) / 60) * 34 * splash.k; X += dx / l * b; Y += dy / l * b; }
    x.fillStyle = j ? `rgba(${40 - j},${255 - j * 6},${110},${Math.max(.06, 1 - j / c.n)})` : '#eafff2'; x.fillText(GL[(c.k * 31 + row * 17 + (row % 5) * c.k) % GL.length | 0] || 'ｱ', X, Y); } });
});
function rainStep(dt) { for (const c of rain) { c.y += c.v * dt; if (c.y - c.n > ROWS) { c.y = -rnd() * 8; c.v = 7 + rnd() * 9; c.k = rnd() * 1e4 | 0; } } if (splash) { splash.r += 420 * dt; splash.k *= 1 - dt * 1.4; if (splash.r > 420) splash = null; } live.fold.dirty = true; }

/* ---------- the objects ---------- */
const mirror = p => p.map(([x, y]) => [-x, y]);
const round = (r, n) => Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * 6.28319; return [Math.cos(a) * r, Math.sin(a) * r]; });
const slab = (w, h, c) => [[-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c]];
const arm = [[2, 72], [27, 58], [43, 36], [50, 8], [46, -34], [35, -61], [13, -75]], arms = [];
for (let i = 0; i < arm.length - 1; i++) { const [a, b] = [arm[i], arm[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = i < 3 ? 6 : 4.2, nx = -(b[1] - a[1]) / l * t, ny = (b[0] - a[0]) / l * t, q = [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]]; arms.push(q, mirror(q)); }
arms.push([[-6.5, 64], [6.5, 64], [6.5, 93], [-6.5, 93]]);
const KIND = {
  book: { m: 30, fr: .62, polys: [slab(117, 23, 2)] },
  cat: { m: 26, fr: .5, re: .12, polys: [[[-46, 75], [52, 75], [60, 62], [40, 24], [-40, 24], [-54, 62]], [[-41, 26], [41, 26], [29, -16], [-29, -16]], [[-30, -14], [30, -14], [36, -36], [33, -60], [-33, -60], [-36, -36]], [[-33, -58], [-10, -58], [-20, -80], [-26, -82]], mirror([[-33, -58], [-10, -58], [-20, -80], [-26, -82]])] },
  phone: { m: 15, fr: .42, polys: [slab(42, 89, 6)] },
  fold: { m: 17, fr: .42, polys: [slab(64, 66, 4)] },
  watch: { m: 9, fr: .5, polys: [round(42.5, 12), [[-20, -34], [20, -34], [16, -63], [-16, -63]], [[-20, 34], [20, 34], [16, 63], [-16, 63]], [[38, -7], [50, -7], [50, 7], [38, 7]]] },
  probe: { m: 14, fr: .55, polys: [[[-24.500, 88], [24.500, 88], [22, 8], [-22, 8]], [[-22, 10], [22, 10], [37, -48], [-37, -48]], [[-37, -46], [37, -46], [37, -72], [22, -83], [0, -88], [-22, -83], [-37, -72]]] },
  chest: { m: 8, fr: .6, re: .15, polys: [round(35, 12), [[-7, -52], [7, -52], [9, -28], [-9, -28]]] },
  head: { m: 6, fr: .5, polys: arms }
};
const THINGS = [...stage.querySelectorAll('.thing')]; // the buttons, in tab order
const body = {}, rope = []; const SEG = 12, LINKS = 31;
let W, H, U = 1, world, order = ['book', 'probe', 'phone', 'fold', 'cat', 'watch', 'steth'], chosen = null, moved = false;

/* The letters are solid. Read the top edge of the name from the drawn type and build ground from it. */
function letters() {
  const r0 = stage.getBoundingClientRect(), cs = getComputedStyle(name), fs = parseFloat(cs.fontSize), w = Math.ceil(r0.width), top = new Float32Array(w).fill(1e6), ends = [];
  let shelf = 0;
  for (const line of name.querySelectorAll('.line')) { if (!line.offsetWidth) continue;
    const r = line.getBoundingClientRect(), base = line.querySelector('i').getBoundingClientRect().bottom - r0.top, c = document.createElement('canvas'), h = Math.ceil(fs * 1.1); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true }); x.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; x.letterSpacing = cs.letterSpacing; x.fontKerning = 'normal'; x.fillText(line.dataset.t, r.left - r0.left, h);
    const D = x.getImageData(0, 0, w, h).data; ends.push([r.left - r0.left, r.right - r0.left]);
    for (let i = 0; i < w; i++) for (let y = 0; y < h; y++) if (D[(y * w + i) * 4 + 3] > 127) { top[i] = Math.min(top[i], base - h + y); break; }
    shelf = Math.max(shelf, base);
  }
  // close the slits between neighbouring letters
  for (let i = 1; i < w; i++) if (top[i] > 1e5 && top[i - 1] < 1e5) { let j = i; while (j < w && top[j] > 1e5) j++; if (j < w && j - i < 16 * U) { const t = Math.max(top[i - 1], top[j]); while (i < j) top[i++] = t; } }
  const P = [], big = (a, b) => { // Douglas-Peucker
    let m = 0, k = 0; for (let i = a + 1; i < b; i++) { const d = Math.abs(top[a] + (top[b] - top[a]) * (i - a) / (b - a) - top[i]); if (d > m) { m = d; k = i; } } if (m > .7 && b - a > 1) { big(a, k); big(k, b); } else P.push([a, b, top[a], top[b]]); };
  for (let i = 0; i < w; i++) if (top[i] < 1e5) { let j = i; while (j + 1 < w && top[j + 1] < 1e5) j++; if (j > i) big(i, j); i = j; }
  const k = 1 / U, B = (shelf + 60) * k, polys = [], S = P.filter(p => !(p[1] - p[0] < 2 && Math.abs(p[2] - p[3]) > 2.5));
  S.forEach((p, n) => { const v = [[p[0] * k, p[2] * k], [(p[1] + (S[n + 1] && S[n + 1][0] - p[1] < 2 ? S[n + 1][0] - p[1] : 0)) * k, p[3] * k], [p[1] * k, B], [p[0] * k, B]], q = Phys.hull(v), a = S[n - 1], b = S[n + 1];
    q.skip = q.n.map(m => m[1] > .5 || (m[0] < -.9 && !!a && p[0] - a[1] < 2.5 && a[3] <= p[2] + 1.5) || (m[0] > .9 && !!b && b[0] - p[1] < 2.5 && b[2] <= p[3] + 1.5)); polys.push(q); });
  const w1 = w * k, s = shelf * k, box = (a, b, c, d) => { const q = Phys.hull([[a, b], [c, b], [c, d], [a, d]]); return q; };
  polys.push(box(-400, s, w1 + 400, s + 300)); const walls = [box(-400, -6000, 0, s + 10), box(w1, -6000, w1 + 400, s + 10)];
  return { polys, walls, shelf, ends, top };
}
function build() {
  const r = stage.getBoundingClientRect(); W = r.width; H = r.height; U = W < 700 ? W / 700 : Math.max(.56, Math.min(1.35, W / 1440));
  const d = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(W * d); canvas.height = Math.round(H * d);
  const L = letters(); world = new Phys.World(); world.setStatic(L.polys, L.walls); world.hit = knock; body.L = L;
  const l = L.ends[0][0] / U, e = L.ends[0][1] / U, w = e - l, narrow = W < 700, put = narrow ? NARROW : WIDE, tops = L.top;
  const surface = (x, hw) => { let t = 1e6; for (let i = Math.max(0, (x - hw) * U | 0); i <= Math.min(tops.length - 1, (x + hw) * U); i++) t = Math.min(t, tops[i]); return Math.min(t, L.shelf) / U; };
  let gid = 1; for (const k of ['book', 'phone', 'fold', 'probe', 'cat', 'watch']) { const [u, up, a = 0, hw = 30] = put[k], x = l + w * u; body[k] = world.add({ ...KIND[k], x, y: surface(x, hw) - up, a, k }); }
  const [cu, cy, hu, hy, ha] = put.steth, cx = l + w * cu, hx = l + w * hu, g = 77; void gid;
  body.chest = world.add({ ...KIND.chest, x: cx, y: surface(cx, 5) - cy, group: g, k: 'steth' }); body.head = world.add({ ...KIND.head, x: hx, y: surface(hx, 5) - hy, a: ha, group: g, k: 'steth' });
  rope.length = 0; const c = body.chest, h = body.head, ax = c.x, ay = c.y - 50, sa = Math.sin(ha), ca = Math.cos(ha), bx = h.x - 92 * sa, by = h.y + 92 * ca, over = put.steth[5];
  const arc = t => { const u = 1 - t, p = [[ax, ay], [ax, ay - over], [bx - Math.sin(-ha) * over * .8, by + over * .8], [bx, by]], w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; return [0, 1].map(k => p.reduce((a, q, i) => a + q[k] * w[i], 0)); };
  for (let i = 1; i < LINKS; i++) { const q = arc(i / LINKS); rope.push(world.add({ r: 6.5, m: .9, fr: .75, re: 0, damp: 1.2, group: g, k: 'steth', x: q[0], y: q[1] })); }
  const J = world.joints, R = rope, n = R.length;
  J.push({ A: c, la: [0, -50], B: R[0], L: SEG }, { A: h, la: [0, 92], B: R[n - 1], L: SEG }); for (let i = 1; i < n; i++) J.push({ A: R[i - 1], B: R[i], L: SEG });
  const bend = SEG * 1.92; for (let i = 2; i < n; i++) J.push({ A: R[i - 2], B: R[i], L: bend, min: true }); for (let i = 4; i < n; i++) J.push({ A: R[i - 4], B: R[i], L: SEG * 3.55, min: true });
  J.push({ A: c, la: [0, -38], B: R[0], L: bend, min: true }, { A: h, la: [0, 80], B: R[n - 1], L: bend, min: true }, { A: c, la: [0, -50], B: R[1], L: bend, min: true }, { A: h, la: [0, 92], B: R[n - 2], L: bend, min: true });
  if (home) world.bodies.forEach((b, i) => { [b.x, b.y, b.a] = home[i]; b.px = b.x; b.py = b.y; b.pa = b.a; }); else { settle(420); home = world.bodies.map(b => [b.x, b.y, b.a]); }
  moved = false; stage.classList.remove('moved');
}
// Where each thing starts: [place along the name, height above the letter, turn, half-width to clear]
const WIDE = { book: [.40, 60, 0, 110], cat: [.40, 260, 0, 40], watch: [.5655, 70, 0, 14], phone: [.66, 120, 0, 30], fold: [.758, 70, 0, 50], probe: [.980, 90, 0, 18], steth: [-.05, 60, .125, 60, .9, 150] };
const NARROW = { book: [.52, 26, 0, 60], cat: [.395, 128, 0, 30], watch: [.047, 68, 0, 12], phone: [.918, 91, 0, 20], fold: [.628, 118, 0, 20], probe: [.69, 330, 1.5708, 0], steth: [-.12, 60, .05, 200, .9, 150] };
let quiet = true, home = null; // home: where everything came to rest at this window size
function settle(n) { quiet = true; for (let i = 0; i < n; i++) { if (i > n * .6) calm(.985); world.step(1 / 120); } for (const b of world.bodies) { b.vx = b.vy = b.w = 0; b.px = b.x; b.py = b.y; b.pa = b.a; } quiet = false; }
const calm = k => { for (const b of world.bodies) { b.vx *= k; b.vy *= k; b.w *= k; } };

/* ---------- drawing ---------- */
const lift = {}; let alpha = 1;
const lerp = b => [b.px + (b.x - b.px) * alpha, b.py + (b.y - b.py) * alpha, b.pa + (b.a - b.pa) * alpha];
function sprite(k, b, sh) {
  const o = OBJECTS[k], [x, y, a] = lerp(b), u = SP.u, z = lift[b.k] || 0; const lod = sh === 1 ? 9 + z * 16 : sh === 2 ? 3 : 0, off = sh === 1 ? [10 + z * 22, 15 + z * 34] : sh === 2 ? [1.5, 3] : [0, 0], pad = lod * 2.5;
  gl.uniform2f(u.uPos, x * U, y * U); gl.uniform2f(u.uOff, off[0] * U, off[1] * U); gl.uniform2f(u.uSize, o.w / 2 + pad, o.h / 2 + pad); gl.uniform1f(u.uAng, a); gl.uniform1f(u.uK, U); gl.uniform1f(u.uLod, lod); gl.uniform1f(u.uShadow, sh === 1 ? .30 - z * .1 : sh === 2 ? .22 : 0);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[k].c); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex[k].m);
  const s = !sh && live[k]; if (s) { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, s.tex); if (s.dirty) { s.paint(s.x, s.c.width, s.c.height); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s.c); s.dirty = false; } gl.uniform4f(u.uScr, ...s.box); gl.uniform1f(u.uRad, k === 'phone' ? 10.5 : k === 'watch' ? 37.2 : 6); gl.uniform1f(u.uDim, 1); } else gl.uniform4f(u.uScr, 0, 0, 0, 0);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
const SUB = 5, strip = new Float32Array((LINKS + 4) * SUB * 8);
function tube(sh) {
  const c = lerp(body.chest), h = lerp(body.head), at = (b, x, y) => [b[0] + x * Math.cos(b[2]) - y * Math.sin(b[2]), b[1] + x * Math.sin(b[2]) + y * Math.cos(b[2])];
  const P = [at(c, 0, -38), at(c, 0, -46), at(c, 0, -56), ...rope.map(lerp), at(h, 0, 91), at(h, 0, 80)]; for (let k = 0; k < 2; k++) for (let i = 2, q = P[1]; i < P.length - 2; i++) { const a = q, b = P[i], c = P[i + 1]; q = b; P[i] = [(a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4]; }
  let n = 0;
  for (let i = 1; i < P.length - 2; i++) for (let j = 0; j < SUB + (i === P.length - 3 ? 1 : 0); j++) { // Catmull-Rom through the links
    const t = j / SUB, [a, b, d, e] = [P[i - 1], P[i], P[i + 1], P[i + 2]], f = k => .5 * (2 * b[k] + (d[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * t * t * t), g = k => .5 * ((d[k] - a[k]) + 2 * (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * t + 3 * (3 * b[k] - a[k] - 3 * d[k] + e[k]) * t * t);
    const X = f(0) * U, Y = f(1) * U, A = Math.atan2(g(1), g(0)); strip.set([X, Y, A, -1, X, Y, A, 1], n); n += 8; }
  const z = lift.steth || 0; if (sh) { const D = canvas.width / W; gl.useProgram(DP.p); gl.bindVertexArray(ropeVao); gl.bindBuffer(gl.ARRAY_BUFFER, ropeBuf); gl.bufferData(gl.ARRAY_BUFFER, strip.subarray(0, n), gl.DYNAMIC_DRAW); gl.uniform2f(DP.u.uView, W, H); gl.uniform2f(DP.u.uOff, (10 + z * 22) * U, (15 + z * 34) * U); gl.uniform1f(DP.u.uSize, (34 + z * 30) * U * D); gl.uniform1f(DP.u.uShadow, .3 - z * .1); gl.blendEquation(gl.MAX); gl.drawArrays(gl.POINTS, 0, n / 4); gl.blendEquation(gl.FUNC_ADD); gl.useProgram(SP.p); gl.bindVertexArray(quadVao); return; }
  gl.useProgram(RP.p); gl.bindVertexArray(ropeVao); gl.bindBuffer(gl.ARRAY_BUFFER, ropeBuf); gl.bufferData(gl.ARRAY_BUFFER, strip.subarray(0, n), gl.DYNAMIC_DRAW); gl.uniform2f(RP.u.uView, W, H);
  gl.uniform2f(RP.u.uOff, 0, 0); gl.uniform1f(RP.u.uW, 7.3 * U); gl.drawArrays(gl.TRIANGLE_STRIP, 0, n / 4);
  gl.useProgram(SP.p); gl.bindVertexArray(quadVao);
}
function draw() {
  gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(SP.p); gl.bindVertexArray(quadVao);
  gl.uniform2f(SP.u.uView, W, H); gl.uniform1i(SP.u.uC, 0); gl.uniform1i(SP.u.uM, 1); gl.uniform1i(SP.u.uS, 2);
  for (const k of order) if (k === 'steth') { tube(1); sprite('chest', body.chest, 1); sprite('head', body.head, 1); } else sprite(k, body[k], 1);
  for (const k of order) if (k === 'steth') { sprite('chest', body.chest, 2); sprite('head', body.head, 2); tube(0); sprite('chest', body.chest, 0); sprite('head', body.head, 0); } else { sprite(k, body[k], 2); sprite(k, body[k], 0); }
}
function buttons() { for (const b of THINGS) { const k = b.dataset.k, o = k === 'steth' ? body.chest : body[k], s = OBJECTS[k === 'steth' ? 'chest' : k]; b.style.width = Math.max(44, s.w * U) + 'px'; b.style.height = Math.max(44, s.h * U) + 'px'; b.style.transform = `translate(${o.x * U}px,${o.y * U}px) translate(-50%,-50%) rotate(${o.a}rad)`; } }

/* ---------- running, only while something moves ---------- */
let raf = 0, last = 0, acc = 0, rest = 0, since = 0, rainT = 0, seen = true, ready = false;
function wake() { endGlide(); rest = 0; since = 0; if (!raf && seen && ready) { last = performance.now(); raf = requestAnimationFrame(tick); } }
function tick(t) {
  const dt = Math.min(.05, (t - last) / 1000); last = t; acc += dt; since += dt; const S = 1 / 120;
  while (acc >= S) { acc -= S; for (const b of world.bodies) { b.px = b.x; b.py = b.y; b.pa = b.a; } if (!drag && since > 3) calm(1 - Math.min(.12, (since - 3) * .02)); world.step(S); }
  alpha = acc / S; let v = 0; for (const b of world.bodies) v = Math.max(v, Math.abs(b.vx), Math.abs(b.vy), Math.abs(b.w) * 40);
  let busy = !!drag; for (const k of order) { const g = drag && drag.k === k ? 1 : 0, z = lift[k] || 0; lift[k] = still.matches ? g : z + (g - z) * Math.min(1, dt * 12); if (Math.abs(lift[k] - g) > .01) busy = true; else lift[k] = g; }
  if (!still.matches) { rainT += dt; if (rainT > .033) { rainStep(rainT); rainT = 0; } } if (splash) busy = true;
  rest = v < 7 && !busy ? rest + dt : 0; draw(); buttons();
  if (rest > .7) { for (const b of world.bodies) { b.vx = b.vy = b.w = 0; b.px = b.x; b.py = b.y; b.pa = b.a; } raf = 0; acc = 0; alpha = 1; return; }
  raf = seen ? requestAnimationFrame(tick) : 0;
}

/* ---------- hands ---------- */
let drag = null;
const inside = (p, x, y) => { for (let i = 0; i < p.v.length; i++) if ((x - p.v[i][0]) * p.n[i][0] + (y - p.v[i][1]) * p.n[i][1] > 0) return false; return true; };
function pick(cx, cy, touch) {
  const r = canvas.getBoundingClientRect(), x = (cx - r.left) / U, y = (cy - r.top) / U, slop = touch ? 16 : 5; let near = null, nd = 1e9;
  const test = (k, b) => { const c = Math.cos(b.a), s = Math.sin(b.a), dx = x - b.x, dy = y - b.y, lx = dx * c + dy * s, ly = -dx * s + dy * c; if (b.polys) { if (b.polys.some(p => inside(p, lx, ly))) return { k, b, lx, ly, x, y }; } else if (Math.hypot(dx, dy) < b.r + slop) return { k, b, lx: dx, ly: dy, x, y };
    if (touch && b.polys) for (const p of b.polys) for (const q of p.v) { const d = Math.hypot(q[0] - lx, q[1] - ly); if (d < 18 && d < nd) { nd = d; near = { k, b, lx, ly, x, y }; } } };
  for (const k of [...order].reverse()) { const L = k === 'steth' ? [body.chest, body.head, ...rope] : [body[k]]; for (const b of L) { const h = test(k, b); if (h) return h; } }
  return near;
}
function grab(h, e) {
  drag = { ...h, id: e.pointerId, sx: e.clientX, sy: e.clientY, t: performance.now(), far: false }; const m = h.k === 'steth' ? 40 : h.b.m;
  world.mouse = { b: h.b, lx: h.lx, ly: h.ly, x: h.x, y: h.y, hz: h.b.polys ? Math.max(4.2, 7.5 - h.b.m * .09) : 26, max: 34000 * Math.pow(m, .8), ix: 0, iy: 0, ia: 0 }; h.b.adamp = 3; for (const b of world.bodies) b.slick = b.k === h.k; // what you hold slides over the letters
  order = order.filter(k => k !== h.k).concat(h.k); stage.classList.add('holding'); choose(h.k); wake();
}
function release() {
  if (!drag) return; const d = drag; drag.b.adamp = 0; for (const b of world.bodies) b.slick = false; drag = null; world.mouse = null; stage.classList.remove('holding'); if (d.far) { moved = true; stage.classList.add('moved'); } else tap(d.k); wake();
}
function tap(k) {
  if (k === 'watch') { turned = !turned; live.watch.dirty = true; } if (k === 'phone') { journal++; live.phone.dirty = true; } if (k === 'fold') splash = { r: 0, k: 1 };
  for (const b of k === 'steth' ? [body.chest] : [body[k]]) if (!still.matches) { b.vy -= 210; } wake();
}
stage.addEventListener('pointerdown', e => { if (!ready || e.button > 0 || drag) return; const h = pick(e.clientX, e.clientY, e.pointerType !== 'mouse'); if (!h) return; e.preventDefault(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); getSelection().removeAllRanges(); grab(h, e); swallow = true; });
let swallow = false; stage.addEventListener('click', e => { if (swallow && e.detail) { e.preventDefault(); e.stopPropagation(); } swallow = false; }, true);
stage.addEventListener('touchstart', e => { if (ready && e.touches.length === 1 && pick(e.touches[0].clientX, e.touches[0].clientY, true)) e.preventDefault(); }, { passive: false });
stage.addEventListener('mousedown', e => { if (drag) e.preventDefault(); });
stage.addEventListener('dragstart', e => e.preventDefault());
addEventListener('pointermove', e => {
  if (drag && e.pointerId === drag.id) { const r = canvas.getBoundingClientRect(); world.mouse.x = Math.max(10, Math.min(W - 10, e.clientX - r.left)) / U; world.mouse.y = Math.max(-40, Math.min(body.L.shelf, e.clientY - r.top)) / U; if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) drag.far = true; wake(); }
  else if (!drag && ready && e.pointerType === 'mouse') stage.classList.toggle('over', stage.contains(e.target) && !!pick(e.clientX, e.clientY, false));
});
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (drag && e.pointerId === drag.id) release(); });
addEventListener('blur', release);

/* keyboard: arrows nudge, Enter or Space does what a tap does */
for (const b of THINGS) {
  const k = b.dataset.k, main = () => k === 'steth' ? body.chest : body[k];
  b.addEventListener('focus', () => { if (b.matches(':focus-visible')) choose(k); });
  b.addEventListener('click', e => { if (e.detail) return; choose(k); tap(k); });
  b.addEventListener('keydown', e => { const v = { ArrowLeft: [-330, -260], ArrowRight: [330, -260], ArrowUp: [0, -950], ArrowDown: [0, 500] }[e.key]; if (!v || !ready) return; e.preventDefault(); const o = main(); if (still.matches) { o.x += Math.sign(v[0]) * 40; if (v[0]) { o.y -= 30; } settle(300); draw(); buttons(); } else { o.vx += v[0]; o.vy += v[1]; } moved = true; stage.classList.add('moved'); choose(k); wake(); });
}
function choose(k) { if (chosen === k) return; chosen = k; stage.dispatchEvent(new CustomEvent('choose', { detail: k })); }
document.getElementById('tidy').addEventListener('click', () => { if (!ready) return; release(); cancelAnimationFrame(raf); raf = 0; endGlide(); const old = world.bodies.map(b => [b.x, b.y, b.a]); order = ['book', 'probe', 'phone', 'fold', 'cat', 'watch', 'steth']; build(); choose(null); buttons(); glideFrom(old); });

/* Tidy up: everything travels back to its place, rather than jumping there */
let glide = 0;
function endGlide() { if (!glide) return; cancelAnimationFrame(glide); glide = 0; alpha = 1; for (const b of world.bodies) { b.px = b.x; b.py = b.y; b.pa = b.a; } }
function glideFrom(old) {
  for (const k in lift) lift[k] = 0; splash = null; alpha = 1; if (still.matches) { draw(); return; }
  world.bodies.forEach((b, i) => { b.px = old[i][0]; b.py = old[i][1]; b.pa = b.polys ? b.a + Math.atan2(Math.sin(old[i][2] - b.a), Math.cos(old[i][2] - b.a)) : b.a; });
  const t0 = performance.now(), go = t => { const k = Math.min(1, Math.max(0, t - t0) / 520); alpha = k < .5 ? 4 * k * k * k : 1 - Math.pow(2 - 2 * k, 3) / 2; draw(); if (k < 1) glide = requestAnimationFrame(go); else endGlide(); }; glide = requestAnimationFrame(go);
}

/* where the visitor's system asks for less motion, offer the full version */
const mb = document.getElementById('motion'), offer = () => { mb.hidden = !reduce.matches; }; offer(); reduce.addEventListener('change', offer);
mb.addEventListener('click', () => { const on = document.documentElement.classList.toggle('motion'); mb.setAttribute('aria-pressed', on); mb.textContent = on ? 'Turn motion off' : 'Turn motion on'; wake(); });

/* ---------- sound, off until asked for ---------- */
let ac = null, sound = false, lastHit = 0; const VOICE = { cat: [2100, .09, .5], book: [120, .09, .9], phone: [520, .05, .5], fold: [430, .05, .5], watch: [1500, .06, .4], probe: [640, .05, .5], steth: [900, .05, .35] };
const sb = document.getElementById('sound'); sb.addEventListener('click', () => { sound = !sound; sb.setAttribute('aria-pressed', sound); sb.textContent = sound ? 'Turn sound off' : 'Turn sound on'; if (sound) { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } });
function knock(c) {
  if (quiet || !sound || !ac) return; const now = ac.currentTime; if (now - lastHit < .035) return; const b = c.B.polys ? c.B : c.A.polys && c.A.m ? c.A : null; if (!b) return; lastHit = now;
  const [f, d, g] = VOICE[b.k], v = Math.min(1, (-c.vn - 100) / 1400) * g * .5, out = ac.createGain(); out.gain.setValueAtTime(v, now); out.gain.exponentialRampToValueAtTime(.0004, now + d * 2.2); out.connect(ac.destination);
  for (const [m, a] of [[1, 1], [2.76, .35], [.42, .8]]) { const o = ac.createOscillator(), q = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f * m * (1 + Math.random() * .04), now); q.gain.value = a * .5; o.connect(q).connect(out); o.start(now); o.stop(now + d * 2.3); }
}

/* ---------- start ---------- */
new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && drag === null && !raf && rest < .7) wake(); }).observe(stage);
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ready = false; stage.classList.remove('live'); }); canvas.addEventListener('webglcontextrestored', () => { context(); ready = true; stage.classList.add('live'); draw(); });
let size = ''; const resize = () => { const s = stage.clientWidth + 'x' + stage.clientHeight; if (s === size || !ready) return; const w = size.split('x')[0]; size = s; if (+w === stage.clientWidth && matchMedia('(pointer: coarse)').matches && Math.abs(canvas.height / Math.min(2, devicePixelRatio || 1) - stage.clientHeight) < 1) return; release(); endGlide(); home = null; build(); draw(); buttons(); };
const fonts = document.fonts, want = ['400 100px "Special Gothic Expanded One"', '400 20px "Special Gothic"', '600 20px "Special Gothic"'];
Promise.all([load(), Promise.race([Promise.all(want.map(f => fonts.load(f, 'KushChou').catch(() => 0))), new Promise(r => setTimeout(r, 2500))])]).then(() => {
  context(); size = stage.clientWidth + 'x' + stage.clientHeight; build(); ready = true; draw(); buttons(); stage.classList.add('live'); addEventListener('resize', resize);
  fonts.addEventListener && fonts.addEventListener('loadingdone', () => { if (!moved && ready) { endGlide(); home = null; build(); live.watch.dirty = live.phone.dirty = true; draw(); buttons(); } });
}).catch(e => console.warn('The desk could not start:', e.message));
window.desk = { get world() { return world; }, body, get awake() { return !!raf; }, live, still() { draw(); return canvas.toDataURL('image/png'); }, get U() { return U; } };
})();
