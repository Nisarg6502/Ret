// Vegetation: procedural meshes (dead acacia-like trees, dry shrubs, palms, grass tufts) built once,
// then instanced around the camera. Placement is by 200 m blocks, cached, a few blocks per frame:
// dead trees and shrubs in wadis and rocky desert (rare lone trees in the sand seas), palms and grass
// around oases. Everything sways with the wind; tips move most.
import { gl, program, texture } from './gl.js';
import shadowmap from './glsl/shadowmap.glsl';
import { terrain, ergAt, wadi, oasisNear } from './world.js';
import { rng } from './math.js';
import src from './glsl/veg.glsl';

const BLOCK = 200;

function builder() {
  const v = [], idx = [];
  const vert = (p, n, c, w) => v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], w);
  // tapered n-sided tube from a to b
  function tube(a, b, ra, rb, c, wa, wb, sides = 5) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d);
    const z = d.map((x) => x / l), up = Math.abs(z[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const x = norm(cross(up, z)), y = cross(z, x), base = v.length / 10;
    for (let i = 0; i <= sides; i++) {
      const t = (i / sides) * Math.PI * 2, n = [0, 1, 2].map((k) => x[k] * Math.cos(t) + y[k] * Math.sin(t));
      vert(a.map((q, k) => q + n[k] * ra), n, c, wa);
      vert(b.map((q, k) => q + n[k] * rb), n, c, wb);
    }
    for (let i = 0; i < sides; i++) {
      const o = base + i * 2;
      idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
  }
  // flat double-sided quad strip along a polyline (fronds, blades)
  function strip(pts, widths, side, c, ws) {
    const base = v.length / 10;
    pts.forEach((p, i) => {
      const n = [0, 1, 0];
      vert(p.map((q, k) => q + side[k] * widths[i]), n, c[i] || c[0], ws[i]);
      vert(p.map((q, k) => q - side[k] * widths[i]), n, c[i] || c[0], ws[i]);
    });
    for (let i = 0; i < pts.length - 1; i++) {
      const o = base + i * 2;
      idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
  }
  return { tube, strip, v, idx };
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => {
  const l = Math.hypot(...a) || 1;
  return a.map((x) => x / l);
};
const rot = (d, ax, ang) => {
  // Rodrigues rotation of d about unit axis ax
  const c = Math.cos(ang), s = Math.sin(ang), k = ax[0] * d[0] + ax[1] * d[1] + ax[2] * d[2], x = cross(ax, d);
  return [0, 1, 2].map((i) => d[i] * c + x[i] * s + ax[i] * k * (1 - c));
};

// Dead tree: a leaning trunk forking into an umbrella of bare, sun-bleached branches.
function deadTree(seed) {
  const B = builder(), R = rng(seed), wood = [0.42, 0.36, 0.3], H = 3 + R() * 2.5;
  function branch(p, d, len, rad, depth, w) {
    const e = p.map((q, k) => q + d[k] * len), we = Math.min(1, w + len / (H * 1.6));
    B.tube(p, e, rad, rad * 0.65, wood.map((c) => c * (0.85 + 0.3 * R())), w, we, depth < 2 ? 5 : 3);
    if (depth >= 4 || rad < 0.012) return;
    const n = 2 + (R() < 0.35 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const ax = norm(cross(d, [R() - 0.5, R() * 0.2, R() - 0.5]));
      let nd = rot(d, ax, 0.45 + R() * 0.55);
      nd = norm([nd[0], nd[1] * (depth > 1 ? 0.55 : 1) + 0.1, nd[2]]);
      branch(e, nd, len * (0.62 + R() * 0.2), rad * 0.62, depth + 1, we);
    }
  }
  branch([0, -0.3, 0], norm([R() - 0.5, 4, R() - 0.5]), H * 0.55, 0.12 + R() * 0.06, 0, 0);
  return B;
}
// Dry shrub: a low dome of thin grey twigs.
function shrub(seed) {
  const B = builder(), R = rng(seed);
  for (let i = 0; i < 14; i++) {
    const a = R() * 6.283, d = norm([Math.cos(a) * (0.4 + R()), 0.8 + R() * 0.6, Math.sin(a) * (0.4 + R())]), l = 0.5 + R() * 0.7;
    const e = d.map((x) => x * l), c = [0.4 + R() * 0.1, 0.34, 0.27];
    B.tube([0, -0.05, 0], e, 0.018, 0.008, c, 0, 0.7, 3);
    const d2 = norm(rot(d, [0, 1, 0], 0.6).map((x, k) => x + (k === 1 ? 0.3 : 0)));
    B.tube(e.map((x) => x * 0.6), e.map((x, k) => x * 0.6 + d2[k] * l * 0.5), 0.01, 0.005, c, 0.4, 1, 3);
  }
  return B;
}
// Palm: a curving ringed trunk and a crown of drooping fronds.
function palm(seed) {
  const B = builder(), R = rng(seed), H = 6 + R() * 5, lean = [R() - 0.5, 0, R() - 0.5].map((x) => x * 0.25);
  let p = [0, -0.4, 0];
  for (let i = 0; i < 8; i++) {
    const t = (i + 1) / 8, q = [lean[0] * H * t * t, H * t - 0.4, lean[2] * H * t * t];
    B.tube(p, q, 0.22 - 0.07 * (i / 8), 0.22 - 0.07 * ((i + 1) / 8), [0.36, 0.28, 0.2], (i / 8) * 0.5, ((i + 1) / 8) * 0.5, 6);
    p = q;
  }
  for (let f = 0; f < 13; f++) {
    const a = (f / 13) * 6.283 + R() * 0.3, dir = [Math.cos(a), 0, Math.sin(a)], side = [-dir[2], 0, dir[0]];
    const L = 3 + R() * 1.6, pts = [], wid = [], col = [], ws = [];
    for (let s = 0; s <= 6; s++) {
      const t = s / 6, droop = t * t * (1.6 + R() * 0.4) - t * (0.6 + R() * 0.4);
      pts.push([p[0] + dir[0] * L * t, p[1] - droop * L * 0.5, p[2] + dir[2] * L * t]);
      wid.push(0.42 * Math.sin(Math.PI * Math.min(t * 1.15, 1)) + 0.03);
      col.push(t < 0.15 ? [0.3, 0.26, 0.12] : [0.13 + 0.08 * t, 0.24 + 0.04 * R(), 0.06]);
      ws.push(0.5 + 0.5 * t);
    }
    B.strip(pts, wid, side, col, ws);
  }
  return B;
}
// Grass tuft: a fan of bending blades.
function grass(seed) {
  const B = builder(), R = rng(seed);
  for (let i = 0; i < 9; i++) {
    const a = R() * 6.283, d = [Math.cos(a), 0, Math.sin(a)], h = 0.35 + R() * 0.45, lean = 0.2 + R() * 0.35, pts = [], wid = [], ws = [];
    for (let s = 0; s <= 3; s++) {
      const t = s / 3;
      pts.push([d[0] * lean * h * t * t, h * t, d[2] * lean * h * t * t]);
      wid.push(0.025 * (1 - t) + 0.003);
      ws.push(t);
    }
    B.strip(pts, wid, [-d[2], 0, d[0]], [[0.16 + R() * 0.1, 0.26 + R() * 0.08, 0.07]], ws);
  }
  return B;
}

export function createVeg() {
  const prog = program('#define VERT\n' + src, shadowmap + src);
  const pDepth = program('#define VERT\n' + src, '#define DEPTH\n' + src);
  // shadow maps: depth only, from the key light, around the camera (near and far cascades)
  const SM = 2048, DEPTHR = 900, CASC = [50, 250];
  const sm = CASC.map(() => {
    const tex = texture([SM, SM], gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex.tex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    return { tex, fb, LVP: new Array(16).fill(0) };
  });
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  let shOn = 0;
  const kinds = [
    { b: deadTree(11), r: 1400, cell: 26 },
    { b: shrub(5), r: 380, cell: 8 },
    { b: palm(3), r: 2500, cell: 0 },
    { b: grass(9), r: 260, cell: 0 },
  ];
  for (const k of kinds) {
    k.vao = gl.createVertexArray();
    gl.bindVertexArray(k.vao);
    const vb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(k.b.v), gl.STATIC_DRAW);
    const st = 40;
    [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 1, 36]].forEach(([loc, n, off]) => {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, n, gl.FLOAT, false, st, off);
    });
    k.ib = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, k.ib);
    [[4, 4, 0], [5, 2, 16]].forEach(([loc, n, off]) => {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 24, off);
      gl.vertexAttribDivisor(loc, 1);
    });
    const eb = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, eb);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(k.b.idx), gl.STATIC_DRAW);
    k.count = k.b.idx.length;
    k.n = 0;
    gl.bindVertexArray(null);
  }
  const blocks = new Map(); // key -> [[...tree insts], [...shrub], [...palm], [...grass]]
  const O = [0, 0];
  let dirty = true;
  const hash = (x, z, s) => {
    let h = Math.imul(x, 0x8da6b343) ^ Math.imul(z, 0xd8163841) ^ Math.imul(s, 0xcb1ab31f);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
  };

  function fill(bx, bz) {
    const out = [[], [], [], []], x0 = bx * BLOCK, z0 = bz * BLOCK;
    const add = (k, x, y, z, s, r) => out[k].push(x, y, z, r * 6.283, s, r);
    // dead trees and shrubs: wadis and rocky desert, rare lone trees among the dunes
    for (const [k, cell] of [[0, kinds[0].cell], [1, kinds[1].cell]]) {
      for (let i = 0; i < BLOCK / cell; i++)
        for (let j = 0; j < BLOCK / cell; j++) {
          const gx = bx * (BLOCK / cell) + i, gz = bz * (BLOCK / cell) + j;
          const x = (gx + hash(gx, gz, k * 7 + 1)) * cell, z = (gz + hash(gx, gz, k * 7 + 2)) * cell;
          const E = ergAt(x, z), w = wadi(x, z) * (1 - E);
          const p = k === 0 ? 0.5 * w + 0.035 * (1 - E) + 0.0025 * E : 0.6 * w + 0.12 * (1 - E) + 0.008 * E;
          if (hash(gx, gz, k * 7 + 3) > p) continue;
          const y = terrain(x, z, 2), dx = terrain(x + 3, z, 8) - terrain(x - 3, z, 8), dz = terrain(x, z + 3, 8) - terrain(x, z - 3, 8);
          if (Math.hypot(dx, dz) / 6 > 0.35) continue;
          const r = hash(gx, gz, k * 7 + 4);
          add(k, x - O[0], y, z - O[1], k === 0 ? 0.7 + r * 0.7 : 0.6 + r * 0.9, r);
        }
    }
    // palms and grass in a ring around an oasis (heights from the bank cone)
    const oa = oasisNear(x0 + BLOCK / 2, z0 + BLOCK / 2);
    if (oa.d < oa.r + 260) {
      const R = rng((bx * 73856093) ^ (bz * 19349663));
      const inBlock = (x, z) => x >= x0 && x < x0 + BLOCK && z >= z0 && z < z0 + BLOCK;
      const placeRing = (k, n, d0, d1) => {
        for (let i = 0; i < n; i++) {
          const a = R() * 6.283, d = oa.r + d0 + (d1 - d0) * Math.pow(R(), 1.5), x = oa.x + Math.cos(a) * d, z = oa.z + Math.sin(a) * d;
          if (!inBlock(x, z)) continue;
          const y = Math.min(terrain(x, z, 2), oa.wl + Math.max(d - oa.r, 0) * 0.36);
          add(k, x - O[0], y, z - O[1], k === 2 ? 0.8 + R() * 0.5 : 0.8 + R() * 0.8, R());
        }
      };
      placeRing(2, Math.round((oa.r * 6.283) / 9), 2, 30);
      placeRing(3, Math.round(oa.r * 14), -1, 45);
    }
    return out;
  }

  function update(cam) {
    if (Math.hypot(cam[0] - O[0], cam[2] - O[1]) > 2000) {
      O[0] = Math.round(cam[0] / 256) * 256;
      O[1] = Math.round(cam[2] / 256) * 256;
      blocks.clear();
    }
    const R = 2500, cx = Math.floor(cam[0] / BLOCK), cz = Math.floor(cam[2] / BLOCK), n = Math.ceil(R / BLOCK);
    const want = [];
    for (let i = -n; i <= n; i++)
      for (let j = -n; j <= n; j++) {
        const d = Math.hypot(i, j) * BLOCK;
        if (d <= R) want.push([d, cx + i, cz + j]);
      }
    want.sort((a, b) => a[0] - b[0]);
    const keep = new Set();
    let made = 0, t0 = performance.now();
    for (const [, bx, bz] of want) {
      const key = bx + ',' + bz;
      keep.add(key);
      if (!blocks.has(key) && made < 6 && performance.now() - t0 < 6) (blocks.set(key, fill(bx, bz))), made++, (dirty = true);
    }
    for (const key of blocks.keys()) if (!keep.has(key)) blocks.delete(key), (dirty = true);
    if (!dirty) return;
    dirty = false;
    kinds.forEach((k, t) => {
      const arr = [];
      const r2 = k.r * k.r;
      for (const b of blocks.values()) {
        const a = b[t];
        for (let i = 0; i < a.length; i += 6) {
          const dx = a[i] + O[0] - cam[0], dz = a[i + 2] + O[1] - cam[2];
          if (dx * dx + dz * dz < r2) arr.push(a[i], a[i + 1], a[i + 2], a[i + 3], a[i + 4], a[i + 5]);
        }
      }
      k.n = arr.length / 6;
      gl.bindBuffer(gl.ARRAY_BUFFER, k.ib);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.DYNAMIC_DRAW);
    });
    lastCam = cam.slice();
  }
  let lastCam = [0, 0, 0];

  function draw(VP, cam, uniforms) {
    // instance lists are trimmed to each kind's radius; refresh them as the camera moves
    if (Math.hypot(cam[0] - lastCam[0], cam[2] - lastCam[2]) > 60) dirty = true;
    prog.use({ ...uniforms, uVP: VP, uCamO: [cam[0] - O[0], cam[1], cam[2] - O[1]] });
    kinds.forEach((k, t) => {
      if (!k.n) return;
      prog.set({ uKind: t });
      gl.bindVertexArray(k.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, k.count, gl.UNSIGNED_SHORT, 0, k.n);
    });
    gl.bindVertexArray(null);
  }
  // Render plant depth from the key light L into the shadow map. Light space is texel-snapped in
  // world coordinates so shadows do not crawl as the camera moves.
  function shadows(cam, L, uniforms) {
    shOn = L[1] > 0.03 ? 1 : 0;
    if (!shOn) return;
    const up0 = Math.abs(L[1]) < 0.99 ? [0, 1, 0] : [1, 0, 0];
    const r = norm(cross(up0, L)), u = cross(L, r);
    const cx = r[0] * cam[0] + r[1] * cam[1] + r[2] * cam[2], cy = u[0] * cam[0] + u[1] * cam[1] + u[2] * cam[2];
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clearDepth(1);
    pDepth.use({ ...uniforms, uCamO: [cam[0] - O[0], cam[1], cam[2] - O[1]] });
    sm.forEach((c, ci) => {
      const H = CASC[ci], tex = (2 * H) / SM;
      const ox = cx - Math.round(cx / tex) * tex, oy = cy - Math.round(cy / tex) * tex;
      // column-major: X=(r.P+ox)/H, Y=(u.P+oy)/H, Z=-(L.P)/D
      c.LVP = [r[0] / H, u[0] / H, -L[0] / DEPTHR, 0, r[1] / H, u[1] / H, -L[1] / DEPTHR, 0,
        r[2] / H, u[2] / H, -L[2] / DEPTHR, 0, ox / H, oy / H, 0, 1];
      gl.bindFramebuffer(gl.FRAMEBUFFER, c.fb);
      gl.viewport(0, 0, SM, SM);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      pDepth.set({ uVP: c.LVP });
      kinds.forEach((k, t) => {
        if (!k.n || (t === 3 && ci === 1)) return; // grass only in the near cascade
        pDepth.set({ uKind: t });
        gl.bindVertexArray(k.vao);
        gl.drawElementsInstanced(gl.TRIANGLES, k.count, gl.UNSIGNED_SHORT, 0, k.n);
      });
    });
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  const shadowUniforms = () => ({ uShM: sm[0].tex, uLVP: sm[0].LVP, uShM2: sm[1].tex, uLVP2: sm[1].LVP, uShOn: shOn });
  return { update, draw, shadows, shadowUniforms, progs: [prog, pDepth] };
}
