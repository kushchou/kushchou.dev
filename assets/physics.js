/* A small rigid-body solver: convex polygons, circles, and distance joints for the stethoscope tube.
   Substepped sequential impulses with soft contacts. Units are design pixels, y points down. */
(() => {
'use strict';
const cross = (ax, ay, bx, by) => ax * by - ay * bx;

class Body {
  constructor(o) {
    Object.assign(this, { x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0, fr: .5, re: .1, r: 0, polys: null, m: 1, damp: 0, group: 0, px: 0, py: 0, pa: 0 }, o);
    this.im = this.m ? 1 / this.m : 0;
    if (this.polys) {
      let A = 0, I = 0; this.rad = 0;
      this.polys = this.polys.map(v => Array.isArray(v) ? hull(v) : v);
      for (const p of this.polys) for (let i = 0; i < p.v.length; i++) {
        const a = p.v[i], b = p.v[(i + 1) % p.v.length], c = cross(a[0], a[1], b[0], b[1]);
        A += c / 2; I += c * (a[0] * a[0] + a[0] * b[0] + b[0] * b[0] + a[1] * a[1] + a[1] * b[1] + b[1] * b[1]) / 12;
        this.rad = Math.max(this.rad, Math.hypot(a[0], a[1]));
      }
      this.iI = this.m ? 1 / (this.m * Math.abs(I / A)) : 0;
    } else { this.iI = 0; this.rad = this.r; }
    this.dx = this.dy = 0; this.a0 = 0;
  }
}
function hull(v) {
  let A = 0; for (let i = 0; i < v.length; i++) { const b = v[(i + 1) % v.length]; A += cross(v[i][0], v[i][1], b[0], b[1]); }
  if (A < 0) v = v.slice().reverse();
  const n = v.map((a, i) => { const b = v[(i + 1) % v.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
  return { v, n, skip: null };
}
const place = (p, b) => {
  const c = Math.cos(b.a), s = Math.sin(b.a), o = p.w || (p.w = { v: p.v.map(() => [0, 0]), n: p.n.map(() => [0, 0]) });
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < p.v.length; i++) {
    const v = p.v[i], n = p.n[i], x = b.x + v[0] * c - v[1] * s, y = b.y + v[0] * s + v[1] * c;
    o.v[i][0] = x; o.v[i][1] = y; o.n[i][0] = n[0] * c - n[1] * s; o.n[i][1] = n[0] * s + n[1] * c;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  o.x0 = x0; o.x1 = x1; o.y0 = y0; o.y1 = y1;
};
const SLOP = 3; // contacts are made a little early so that things never sink in
function maxSep(A, B, skip) {
  let best = -1e9, bi = -1;
  for (let i = 0; i < A.v.length; i++) {
    const n = A.n[i], v = A.v[i]; let m = 1e9;
    for (const u of B.v) { const d = (u[0] - v[0]) * n[0] + (u[1] - v[1]) * n[1]; if (d < m) m = d; }
    if (m > SLOP) return null;
    if (skip && skip[i]) continue;
    if (m > best) { best = m; bi = i; }
  }
  return [best, bi];
}

class World {
  constructor() { this.bodies = []; this.stat = []; this.joints = []; this.cache = new Map(); this.contacts = []; this.g = 2500; this.hit = null; this.mouse = null; this.pairs = null; }
  add(o) { const b = new Body(o); b.id = this.bodies.length + 1; this.bodies.push(b); return b; }
  setStatic(polys, walls) { // the letters and the shelf grip; the edges of the window don't
    this.stat = [[polys, .75], [walls, 0]].map(([polys, fr]) => { const g = new Body({ polys, m: 0, fr, re: .05 }); g.id = 0; for (const p of g.polys) place(p, g); return g; });
  }
  polyPoly(A, B, a, b, key) {
    const P = a.w, Q = b.w;
    if (P.x0 > Q.x1 + SLOP || Q.x0 > P.x1 + SLOP || P.y0 > Q.y1 + SLOP || Q.y0 > P.y1 + SLOP) return;
    const s1 = maxSep(P, Q, a.skip); if (!s1) return; const s2 = maxSep(Q, P, b.skip); if (!s2) return;
    if (s1[1] < 0 && s2[1] < 0) return;
    let R = P, I = Q, ri = s1[1], flip = false;
    if (s2[0] > s1[0] + .1) { R = Q; I = P; ri = s2[1]; flip = true; }
    if ((flip ? s2[0] : s1[0]) < -60) return;
    const n = R.n[ri], r1 = R.v[ri], r2 = R.v[(ri + 1) % R.v.length];
    let ii = 0, m = 1e9; for (let i = 0; i < I.n.length; i++) { const d = I.n[i][0] * n[0] + I.n[i][1] * n[1]; if (d < m) { m = d; ii = i; } }
    let c1 = I.v[ii], c2 = I.v[(ii + 1) % I.v.length];
    const tx = -n[1], ty = n[0];
    const o1 = r1[0] * tx + r1[1] * ty, o2 = r2[0] * tx + r2[1] * ty;
    let t1 = c1[0] * tx + c1[1] * ty, t2 = c2[0] * tx + c2[1] * ty;
    const lo = Math.min(o1, o2), hi = Math.max(o1, o2);
    const at = t => { const k = (t - t1) / ((t2 - t1) || 1e-9); return [c1[0] + (c2[0] - c1[0]) * k, c1[1] + (c2[1] - c1[1]) * k]; };
    if (Math.max(t1, t2) < lo || Math.min(t1, t2) > hi) return;
    const p1 = t1 < lo ? at(lo) : t1 > hi ? at(hi) : c1, p2 = t2 < lo ? at(lo) : t2 > hi ? at(hi) : c2;
    let k = 0;
    for (const p of [p1, p2]) {
      const s = (p[0] - r1[0]) * n[0] + (p[1] - r1[1]) * n[1];
      if (s < SLOP) this.contact(A, B, p[0] - n[0] * s / 2, p[1] - n[1] * s / 2, flip ? -n[0] : n[0], flip ? -n[1] : n[1], s, key * 64 + (flip ? 32 : 0) + (ri & 15) * 2 + k);
      k++;
    }
  }
  circlePoly(C, B, b, key) { // C is the circle. The normal points from B to C.
    const Q = b.w, x = C.x, y = C.y, r = C.r + SLOP;
    if (x + r < Q.x0 || x - r > Q.x1 || y + r < Q.y0 || y - r > Q.y1) return;
    let best = -1e9, bi = 0;
    for (let i = 0; i < Q.v.length; i++) { const d = (x - Q.v[i][0]) * Q.n[i][0] + (y - Q.v[i][1]) * Q.n[i][1]; if (d > r) return; if (b.skip && b.skip[i] && d <= 0) continue; if (d > best) { best = d; bi = i; } }
    let nx = Q.n[bi][0], ny = Q.n[bi][1], s = best - C.r;
    if (best > 0) {
      const a = Q.v[bi], c = Q.v[(bi + 1) % Q.v.length], ex = c[0] - a[0], ey = c[1] - a[1];
      const t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey)));
      const qx = x - a[0] - ex * t, qy = y - a[1] - ey * t, l = Math.hypot(qx, qy);
      if (l > r) return; if (l > 1e-6) { nx = qx / l; ny = qy / l; s = l - C.r; }
    }
    this.contact(B, C, x - nx * (C.r + s / 2), y - ny * (C.r + s / 2), nx, ny, s, key * 64 + 63);
  }
  contact(A, B, x, y, nx, ny, s, id) {
    const rax = x - A.x, ray = y - A.y, rbx = x - B.x, rby = y - B.y;
    const c = { A, B, nx, ny, rax, ray, rbx, rby, s0: s, jn: 0, jt: 0, id, fr: (B.slick && !A.m) ? 0 : Math.sqrt(A.fr * B.fr), re: Math.max(A.re, B.re), mx: 0 };
    const ra = cross(rax, ray, nx, ny), rb = cross(rbx, rby, nx, ny), ta = cross(rax, ray, -ny, nx), tb = cross(rbx, rby, -ny, nx), im = A.im + B.im;
    c.mn = 1 / (im + A.iI * ra * ra + B.iI * rb * rb); c.mt = 1 / (im + A.iI * ta * ta + B.iI * tb * tb);
    c.vn = (B.vx - B.w * rby - A.vx + A.w * ray) * nx + (B.vy + B.w * rbx - A.vy - A.w * rax) * ny;
    const o = this.cache.get(id); if (o) { c.jn = o.jn; c.jt = o.jt; }
    this.contacts.push(c);
  }
  detect() {
    const old = this.contacts; this.cache.clear(); for (const c of old) this.cache.set(c.id, c); this.contacts = [];
    const L = this.bodies;
    for (const b of L) if (b.polys) for (const p of b.polys) place(p, b);
    for (let i = 0; i < L.length; i++) {
      const A = L[i];
      let gi = 0; for (const G of this.stat) G.polys.forEach(g => { gi++; if (A.polys) A.polys.forEach((p, pi) => this.polyPoly(G, A, g, p, (gi * 32 + pi) * 256 + A.id)); else this.circlePoly(A, G, g, gi * 256 * 32 + A.id); });
      for (let j = i + 1; j < L.length; j++) {
        const B = L[j]; if (A.group && A.group === B.group) continue;
        const d = A.rad + B.rad + SLOP; if ((A.x - B.x) ** 2 + (A.y - B.y) ** 2 > d * d) continue;
        const k = 1e9 + (A.id * 128 + B.id) * 1024;
        if (A.polys && B.polys) A.polys.forEach((p, pi) => B.polys.forEach((q, qi) => this.polyPoly(A, B, p, q, k + pi * 32 + qi)));
        else if (A.polys) A.polys.forEach((p, pi) => this.circlePoly(B, A, p, k + pi));
        else if (B.polys) B.polys.forEach((q, qi) => this.circlePoly(A, B, q, k + qi));
      }
    }
  }
  step(dt, sub = 5) {
    this.detect();
    const h = dt / sub, L = this.bodies, soft = (hz, z) => { const w = 6.2832 * hz, a1 = 2 * z + h * w, a2 = h * w * a1, a3 = 1 / (1 + a2); return [w / a1, a2 * a3, a3]; };
    const cs = soft(Math.min(40, .25 / h), 10), M = this.mouse;
    for (const b of L) { b.dx = b.dy = 0; b.a0 = b.a; }
    if (M) { M.ix = M.iy = M.ia = 0; }
    for (const c of this.contacts) c.jn0 = c.jn;
    for (let k = 0; k < sub; k++) {
      for (const b of L) {
        b.vy += this.g * h; const d = 1 / (1 + h * b.damp), e = 1 / (1 + h * (b.adamp || .4)); b.vx *= d; b.vy *= d; b.w *= e;
        const v = Math.hypot(b.vx, b.vy); if (v > 3400) { b.vx *= 3400 / v; b.vy *= 3400 / v; } b.w = Math.max(-22, Math.min(22, b.w));
      }
      if (M) this.solveMouse(M, h);
      for (const c of this.contacts) this.apply(c, c.nx * c.jn - c.ny * c.jt, c.ny * c.jn + c.nx * c.jt);
      this.solve(h, cs, true); 
      for (const b of L) { b.x += b.vx * h; b.y += b.vy * h; b.dx += b.vx * h; b.dy += b.vy * h; b.a += b.w * h; }
      this.solve(h, cs, false);
    }
    for (const c of this.contacts) if (c.vn < -90 && c.mx > 0) {
      if (c.re) { const v = this.vn(c), t = c.jn; c.jn = Math.max(0, c.jn - c.mn * (v + c.re * c.vn)); this.apply(c, c.nx * (c.jn - t), c.ny * (c.jn - t)); }
      if (this.hit && c.vn < -140) this.hit(c);
    }
  }
  vn(c) { const A = c.A, B = c.B; return (B.vx - B.w * c.rby - A.vx + A.w * c.ray) * c.nx + (B.vy + B.w * c.rbx - A.vy - A.w * c.rax) * c.ny; }
  apply(c, x, y) { const A = c.A, B = c.B; A.vx -= x * A.im; A.vy -= y * A.im; A.w -= A.iI * cross(c.rax, c.ray, x, y); B.vx += x * B.im; B.vy += y * B.im; B.w += B.iI * cross(c.rbx, c.rby, x, y); }
  solveMouse(M, h) {
    const b = M.b, w = 6.2832 * M.hz, z = 1, a1 = 2 * z + h * w, a2 = h * w * a1, a3 = 1 / (1 + a2), c = Math.cos(b.a), s = Math.sin(b.a);
    const rx = M.lx * c - M.ly * s, ry = M.lx * s + M.ly * c, ex = b.x + rx - M.x, ey = b.y + ry - M.y;
    if (b.iI) { // turn gently towards the nearest side, so that things can be stood up
      const q = Math.PI / 2, up = Math.round(b.a / q / 4) * q * 4, t = Math.abs(b.a - up) < 1.25 ? up : Math.round(b.a / q) * q, hz = 2.8, ww = 6.2832 * hz, s1 = 1.6 + h * ww, s2 = h * ww * s1, s3 = 1 / (1 + s2);
      const j = -(1 / b.iI) * s2 * s3 * (b.w + ww / s1 * (b.a - t)) - s3 * M.ia; M.ia += j; b.w += b.iI * j;
    }
    const cx = b.vx - b.w * ry + ex * w / a1, cy = b.vy + b.w * rx + ey * w / a1;
    const k11 = b.im + b.iI * ry * ry, k12 = -b.iI * rx * ry, k22 = b.im + b.iI * rx * rx, det = 1 / (k11 * k22 - k12 * k12);
    let jx = -a2 * a3 * det * (k22 * cx - k12 * cy) - a3 * M.ix, jy = -a2 * a3 * det * (k11 * cy - k12 * cx) - a3 * M.iy;
    const ox = M.ix, oy = M.iy; M.ix += jx; M.iy += jy; const f = Math.hypot(M.ix, M.iy), mx = M.max * h; if (f > mx) { M.ix *= mx / f; M.iy *= mx / f; }
    jx = M.ix - ox; jy = M.iy - oy; b.vx += jx * b.im; b.vy += jy * b.im; b.w += b.iI * cross(rx, ry, jx, jy);
  }
  solve(h, cs, bias) {
    const J = this.joints, n = J.length;
    for (let k = 0; k < 2; k++) for (let q = 0; q < n; q++) {
      const j = J[k ? n - 1 - q : q], A = j.A, B = j.B; let ax = 0, ay = 0, bx = 0, by = 0;
      if (j.la) { const c = Math.cos(A.a), s = Math.sin(A.a); ax = j.la[0] * c - j.la[1] * s; ay = j.la[0] * s + j.la[1] * c; }
      if (j.lb) { const c = Math.cos(B.a), s = Math.sin(B.a); bx = j.lb[0] * c - j.lb[1] * s; by = j.lb[0] * s + j.lb[1] * c; }
      let dx = B.x + bx - A.x - ax, dy = B.y + by - A.y - ay, l = Math.hypot(dx, dy) || 1e-6; dx /= l; dy /= l;
      const C = l - j.L; if (j.min && C > 0) continue;
      const ra = cross(ax, ay, dx, dy), rb = cross(bx, by, dx, dy), m = 1 / (A.im + B.im + A.iI * ra * ra + B.iI * rb * rb);
      const v = (B.vx - B.w * by - A.vx + A.w * ay) * dx + (B.vy + B.w * bx - A.vy - A.w * ax) * dy;
      let i = -m * (v + (bias ? Math.max(-900, Math.min(900, C * .22 / h)) : 0)); if (j.min && i < 0) i = 0; if (j.min) i *= .5;
      const x = dx * i, y = dy * i; A.vx -= x * A.im; A.vy -= y * A.im; A.w -= A.iI * cross(ax, ay, x, y); B.vx += x * B.im; B.vy += y * B.im; B.w += B.iI * cross(bx, by, x, y);
    }
    for (let k = 0; k < 2; k++) for (const c of this.contacts) {
      const A = c.A, B = c.B;
      { const tx = -c.ny, ty = c.nx, v = (B.vx - B.w * c.rby - A.vx + A.w * c.ray) * tx + (B.vy + B.w * c.rbx - A.vy - A.w * c.rax) * ty, m = c.fr * c.jn, t = c.jt; c.jt = Math.max(-m, Math.min(m, t - c.mt * v)); this.apply(c, tx * (c.jt - t), ty * (c.jt - t)); }
      const da = B.a - B.a0, db = A.a - A.a0; // small-angle update of the contact arms
      const s = c.s0 + (B.dx - da * c.rby - A.dx + db * c.ray) * c.nx + (B.dy + da * c.rbx - A.dy - db * c.rax) * c.ny;
      let b = 0, ms = 1, is = 0; if (s > 0) b = s / h; else if (bias) { b = Math.max(cs[0] * s, -260); ms = cs[1]; is = cs[2]; }
      const v = this.vn(c), t = c.jn; c.jn = Math.max(0, t - c.mn * ms * (v + b) - is * t); if (c.jn > c.mx) c.mx = c.jn; this.apply(c, c.nx * (c.jn - t), c.ny * (c.jn - t));
    }
  }
}
window.Phys = { World, hull };
})();
