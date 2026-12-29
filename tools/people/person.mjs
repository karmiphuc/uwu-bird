// Turns one entry of kinds.mjs into a single skinned person: skeleton with face joints, body with
// the covered skin cut away, clothes, shoes, hair, and one packed texture set.
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { ASSETS, HERE, baseWeights, centre, fit, groupOf, joints, loadBase, normals, readTarget, shapeBody } from "./mh.mjs";

const store = join(HERE, "../../node_modules/.pnpm");
const need = createRequire(import.meta.url);
const pick = (p) => join(store, readdirSync(store).find((d) => d.startsWith(p)), "node_modules");
export const sharp = need(join(pick("sharp@"), "sharp"));
const { MeshoptSimplifier } = need(join(pick("meshoptimizer@"), "meshoptimizer"));
await MeshoptSimplifier.ready;

const SIDES = ["l", "r"];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// ---------------------------------------------------------------- face joints
/** Expression shapes become joints: a lid turns about its eyeball, the jaw about its hinge. */
function faceRig(v, list, scale) {
  const w = baseWeights().map((l) => l.map((x) => [...x]));
  const add = Array.from({ length: w.length }, () => []);
  const face = {};
  const head = "head";
  const disp = (name, side) => {
    const t = readTarget(`expression/units/asian/${name}`);
    return t.map(([i, x, y, z]) => [i, x * scale, y * scale, z * scale]).filter(([i]) => !side || Math.sign(v[i * 3]) === (side === "l" ? 1 : -1));
  };
  const turning = (name, bone, pivot, side) => {
    const d = disp(name, side);
    let best = [0, 0];
    for (const [i, x, y, z] of d) {
      const m = Math.hypot(y, z), r = Math.hypot(v[i * 3 + 1] - pivot[1], v[i * 3 + 2] - pivot[2]);
      if (m > best[0]) best = [m, 2 * Math.asin(clamp(m / 2 / Math.max(r, 1e-3)))];
    }
    const a = best[1], c = Math.cos(a), s = Math.sin(a);
    for (const [i, , y, z] of d) {
      const py = v[i * 3 + 1] - pivot[1], pz = v[i * 3 + 2] - pivot[2];
      const uy = py * c - pz * s - py, uz = py * s + pz * c - pz;
      const q = clamp((y * uy + z * uz) / Math.max(uy * uy + uz * uz, 1e-10));
      if (q > 0.02) add[i].push([bone, q]);
    }
    face[bone] = a;
    list.push({ name: bone, parent: head, pos: pivot });
  };
  const sliding = (names, bone, side) => {
    const best = new Map();
    let centreOf = [0, 0, 0], sum = 0, max = 0;
    for (const name of names) {
      const d = disp(name, side);
      let t = [0, 0, 0], m = 0;
      for (const [, x, y, z] of d) if (Math.hypot(x, y, z) > m) (m = Math.hypot(x, y, z)), (t = [x, y, z]);
      max = Math.max(max, m);
      for (const [i, x, y, z] of d) {
        const q = clamp((x * t[0] + y * t[1] + z * t[2]) / (m * m));
        if (q > 0.02) best.set(i, Math.max(best.get(i) ?? 0, q));
        for (let a = 0; a < 3; a++) centreOf[a] += v[i * 3 + a] * q;
        sum += q;
      }
    }
    for (const [i, q] of best) add[i].push([bone, q]);
    face[bone] = max;
    list.push({ name: bone, parent: head, pos: centreOf.map((x) => x / sum) });
  };
  turning("mouth-open", "jaw", centre(v, "joint-jaw").map((x, a) => (a === 2 ? x - 0.055 * scale * 10 : a === 1 ? x + 0.03 * scale * 10 : x)));
  for (const s of SIDES) {
    const eye = centre(v, `joint-${s}-eye`);
    turning(`eye-${s === "l" ? "left" : "right"}-closure`, `lid_${s}`, eye, s);
    list.push({ name: `eye_${s}`, parent: head, pos: eye });
    const n = s === "l" ? "left" : "right";
    sliding([`eyebrows-${n}-down`, `eyebrows-${n}-up`], `brow_${s}`, s);
    sliding(["mouth-corner-puller"], `mouth_${s}`, s);
  }
  for (let i = 0; i < w.length; i++) {
    if (!add[i].length) continue;
    const total = add[i].reduce((a, [, x]) => a + x, 0);
    const k = total > 1 ? 1 / total : 1;
    const left = 1 - Math.min(1, total);
    w[i] = [...w[i].map(([b, x]) => [b, x * left]), ...add[i].map(([b, x]) => [b, x * k])];
  }
  return { weights: w, face };
}

// ---------------------------------------------------------------- pictures
const cache = new Map();
async function raw(path, size, channels = 3) {
  const key = `${path}|${size}|${channels}`;
  if (!cache.has(key)) {
    let s = sharp(path);
    if (size) s = s.resize(size, size, { fit: "fill" });
    s = channels === 4 ? s.ensureAlpha() : s.removeAlpha();
    const { data, info } = await s.toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
    cache.set(key, { data, w: info.width, h: info.height, c: channels });
  }
  return cache.get(key);
}
const file = (dir, re) => {
  const f = readdirSync(join(ASSETS, dir)).find((n) => re.test(n));
  return f && join(ASSETS, dir, f);
};
export const toSrgb = (x) => (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055);
const blank = (w, h, c, fill) => {
  const data = Buffer.alloc(w * h * c);
  for (let i = 0; i < data.length; i++) data[i] = fill[i % c];
  return { data, w, h, c };
};

async function skinPicture(k, body, bodyFaces, weights) {
  const S = 2048;
  const layers = await Promise.all(k.skin.map(async ([dir, a]) => [await raw(file(dir, /\.png$/), S), a]));
  const out = Buffer.alloc(S * S * 3);
  for (let i = 0; i < out.length; i++) {
    let x = 0;
    for (const [l, a] of layers) x += l.data[i] * a;
    out[i] = clamp(x * k.gain[i % 3], 0, 255);
  }
  // The source skins are rosier than people look in daylight.
  for (let i = 0; i < out.length; i += 3) {
    const l = 0.3 * out[i] + 0.59 * out[i + 1] + 0.11 * out[i + 2];
    for (let c = 0; c < 3; c++) out[i + c] = clamp(l + (out[i + c] - l) * (k.sat ?? 0.84), 0, 255);
  }
  const pic = { data: out, w: S, h: S, c: 3 };
  await paintBrows(k, pic, body, bodyFaces, weights);
  return pic;
}

/** The brow cards are laid into the skin picture: soft edges and nothing extra to draw. */
async function paintBrows(k, pic, body, bodyFaces, weights) {
  const card = fit(`eyebrows/${k.brow}`, body, weights);
  const img = await raw(file(`eyebrows/${k.brow}`, /\.png$/), 0, 4);
  const tris = [];
  let lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const [, vi, ti] of card.faces)
    for (let j = 1; j + 1 < vi.length; j++) {
      const t = [0, j, j + 1].map((q) => ({ p: [0, 1, 2].map((a) => card.v[vi[q] * 3 + a]), u: card.vt[ti[q] * 2], v: card.vt[ti[q] * 2 + 1] }));
      tris.push(t);
      for (const c of t) for (let a = 0; a < 3; a++) (lo[a] = Math.min(lo[a], c.p[a])), (hi[a] = Math.max(hi[a], c.p[a]));
    }
  const rgb = (k.browRgb ?? [0.05, 0.035, 0.03]).map((x) => toSrgb(x) * 255);
  const { vt } = loadBase();
  for (const [g, vi, ti] of bodyFaces) {
    if (g !== "body") continue;
    if (!vi.some((i) => [0, 1, 2].every((a) => body[i * 3 + a] > lo[a] - 0.01 && body[i * 3 + a] < hi[a] + 0.01))) continue;
    for (let j = 1; j + 1 < vi.length; j++) {
      const idx = [0, j, j + 1];
      rasterise(idx.map((q) => [vt[ti[q] * 2] * pic.w, (1 - vt[ti[q] * 2 + 1]) * pic.h]), pic.w, pic.h, (x, y, b) => {
        const p = [0, 1, 2].map((a) => idx.reduce((s, q, n) => s + body[vi[q] * 3 + a] * b[n], 0));
        // Seen from the front: drop the depth, the card lies flat on the brow.
        let hit = null, near = 0.02;
        for (const t of tris) {
          const bc = bary([p[0], p[1]], t.map((c) => [c.p[0], c.p[1]]));
          if (!bc || bc.some((q) => q < -0.001)) continue;
          const dz = Math.abs(t.reduce((s, c, n) => s + c.p[2] * bc[n], 0) - p[2]);
          if (dz < near) (near = dz), (hit = [t, bc]);
        }
        if (!hit) return;
        const u = hit[0].reduce((s, c, n) => s + c.u * hit[1][n], 0), w = hit[0].reduce((s, c, n) => s + c.v * hit[1][n], 0);
        const q = (clamp(Math.floor((1 - w) * img.h), 0, img.h - 1) * img.w + clamp(Math.floor(u * img.w), 0, img.w - 1)) * 4;
        const a = (img.data[q + 3] / 255) * 0.88;
        const o = (y * pic.w + x) * 3;
        for (let c = 0; c < 3; c++) pic.data[o + c] = pic.data[o + c] * (1 - a) + rgb[c] * a;
      });
    }
  }
}
function bary(p, [a, b, c]) {
  const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
  if (Math.abs(d) < 1e-14) return null;
  const x = ((b[1] - c[1]) * (p[0] - c[0]) + (c[0] - b[0]) * (p[1] - c[1])) / d;
  const y = ((c[1] - a[1]) * (p[0] - c[0]) + (a[0] - c[0]) * (p[1] - c[1])) / d;
  return [x, y, 1 - x - y];
}
function rasterise(t, W, H, put, grow = 0) {
  const x0 = clamp(Math.floor(Math.min(...t.map((q) => q[0])) - grow), 0, W - 1), x1 = clamp(Math.ceil(Math.max(...t.map((q) => q[0])) + grow), 0, W - 1);
  const y0 = clamp(Math.floor(Math.min(...t.map((q) => q[1])) - grow), 0, H - 1), y1 = clamp(Math.ceil(Math.max(...t.map((q) => q[1])) + grow), 0, H - 1);
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const b = bary([x + 0.5, y + 0.5], t);
      if (b && b.every((q) => q >= -1e-4)) put(x, y, b);
    }
}

/** Mean brightness round each texel of one part, counting only that part. */
function blurred(mask, id, lum, S, r) {
  let v = new Float32Array(S * S), n = new Float32Array(S * S);
  for (let i = 0; i < v.length; i++) if (mask[i] === id) (v[i] = lum(i)), (n[i] = 1);
  const pass = (a, step, line) => {
    const o = new Float32Array(a.length);
    for (let l = 0; l < S; l++) {
      let sum = 0;
      for (let k = -r; k < S; k++) {
        if (k + r < S) sum += a[l * line + (k + r) * step];
        if (k - r - 1 >= 0) sum -= a[l * line + (k - r - 1) * step];
        if (k >= 0) o[l * line + k * step] = sum;
      }
    }
    return o;
  };
  for (const [step, line] of [[1, S], [S, 1]]) (v = pass(v, step, line)), (n = pass(n, step, line));
  return v.map((x, i) => Math.max(1, x / Math.max(1, n[i])));
}

/** Outfit pictures: colour, normal, and a mask of the texels the shirt tint may change. */
async function clothPicture(k, part, kindOfFace) {
  const S = 1024;
  const dir = part.dir;
  const col = await raw(file(dir, /diffuse.*\.png$/i), S);
  const aoFile = file(dir, /_ao\.png$/i);
  const ao = aoFile ? await raw(aoFile, S) : null;
  const nFile = file(dir, /_normal\.png$/i);
  const nor = nFile ? await raw(nFile, S) : blank(S, S, 3, [128, 128, 255]);
  // Which texel belongs to what, grown by a few texels so filtering never picks up a neighbour.
  let mask = new Uint8Array(S * S);
  part.faces.forEach(([, vi, ti], f) => {
    for (let j = 1; j + 1 < vi.length; j++)
      rasterise([0, j, j + 1].map((q) => [part.vt[ti[q] * 2] * S, (1 - part.vt[ti[q] * 2 + 1]) * S]), S, S, (x, y) => { mask[y * S + x] = kindOfFace[f]; });
  });
  for (let r = 0; r < 6; r++) {
    const m = mask.slice();
    for (let y = 1; y < S - 1; y++)
      for (let x = 1; x < S - 1; x++) {
        const i = y * S + x;
        if (!mask[i]) m[i] = mask[i - 1] || mask[i + 1] || mask[i - S] || mask[i + S];
      }
    mask = m;
  }
  const lum = (i) => 0.3 * col.data[i * 3] + 0.59 * col.data[i * 3 + 1] + 0.11 * col.data[i * 3 + 2];
  const mean = [0, 0, 0], n = [0, 0, 0];
  for (let i = 0; i < mask.length; i++) (mean[mask[i]] += lum(i)), n[mask[i]]++;
  const out = Buffer.from(col.data), tint = Buffer.alloc(S * S);
  const LEGS = 2, TOP = 1;
  // Plain trousers keep the seams and folds of the jeans picture, not its broad faded patches.
  const broad = part.legs ? blurred(mask, LEGS, lum, S, 28) : null;
  for (let i = 0; i < mask.length; i++) {
    const shade = ao ? 0.35 + 0.65 * (ao.data[i * 3] / 255) : 1;
    if (mask[i] === TOP && part.recolour !== "none") {
      tint[i] = 255;
      const weave = 0.97 + 0.03 * Math.sin(i * 1.7) * Math.sin(Math.floor(i / S) * 1.9);
      for (let c = 0; c < 3; c++) out[i * 3 + c] = 236 * shade ** 0.75 * weave;
    } else if (mask[i] === LEGS && part.legs) {
      const d = clamp(lum(i) / broad[i], 0.4, 1.2) ** 0.6;
      for (let c = 0; c < 3; c++) out[i * 3 + c] = clamp(toSrgb(part.legs[c]) * 255 * d * shade ** 0.7, 0, 255);
    } else if (part.recolour === "all") {
      const d = clamp(lum(i) / (mean[0] / n[0]), 0.45, 1.5) ** 0.45;
      for (let c = 0; c < 3; c++) out[i * 3 + c] = clamp(toSrgb(part.rgb[c]) * 255 * d, 0, 255);
    }
  }
  return { colour: { data: out, w: S, h: S, c: 3 }, normal: nor, tint: { data: tint, w: S, h: S, c: 1 } };
}

// ---------------------------------------------------------------- atlas
function pack(items, W, H) {
  const pad = 4;
  const attempt = (f) => {
    const list = items.map((it) => ({ it, w: Math.max(8, Math.round(it.want[0] * f)), h: Math.max(8, Math.round(it.want[1] * f)) })).sort((a, b) => b.h - a.h);
    // Skyline: keep the height reached in every column, put each box where it ends lowest.
    const sky = new Int32Array(W);
    for (const b of list) {
      const w = b.w + pad * 2, h = b.h + pad * 2;
      if (w > W) return null;
      let best = null;
      for (let x = 0; x + w <= W; x += 4) {
        let y = 0;
        for (let q = x; q < x + w; q++) if (sky[q] > y) y = sky[q];
        if (!best || y < best[1]) best = [x, y];
      }
      if (best[1] + h > H) return null;
      sky.fill(best[1] + h, best[0], best[0] + w);
      b.x = best[0] + pad;
      b.y = best[1] + pad;
    }
    return list;
  };
  let lo = 0.02, hi = 4, good = null;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2, r = attempt(mid);
    if (r) (good = r), (lo = mid);
    else hi = mid;
  }
  for (const b of good) b.it.at = { x: b.x, y: b.y, w: b.w, h: b.h };
  return { pad, factor: lo };
}
async function draw(items, W, H, channels, get, fill, pad) {
  const out = blank(W, H, channels, fill);
  for (const it of items) {
    const src = get(it);
    if (!src) continue;
    const { x, y, w, h } = it.at;
    // Crop with a margin so the texels round the island are real ones.
    const sx = it.crop[0] * src.w, sy = it.crop[1] * src.h, sw = it.crop[2] * src.w, sh = it.crop[3] * src.h;
    const mx = (sw / w) * pad, my = (sh / h) * pad;
    const L = Math.floor(sx - mx), T = Math.floor(sy - my), R = Math.ceil(sx + sw + mx), B = Math.ceil(sy + sh + my);
    const cw = R - L, ch = B - T;
    const crop = Buffer.alloc(cw * ch * src.c);
    for (let j = 0; j < ch; j++)
      for (let i = 0; i < cw; i++) {
        const p = (clamp(T + j, 0, src.h - 1) * src.w + clamp(L + i, 0, src.w - 1)) * src.c;
        for (let c = 0; c < src.c; c++) crop[(j * cw + i) * src.c + c] = src.data[p + c];
      }
    const { data } = await sharp(crop, { raw: { width: cw, height: ch, channels: src.c } }).resize(w + pad * 2, h + pad * 2, { fit: "fill", kernel: "lanczos3" }).raw().toBuffer({ resolveWithObject: true });
    const dc = data.length / ((w + pad * 2) * (h + pad * 2));
    for (let j = 0; j < h + pad * 2; j++)
      for (let i = 0; i < w + pad * 2; i++) {
        const p = ((y - pad + j) * W + x - pad + i) * channels, q = (j * (w + pad * 2) + i) * dc;
        for (let c = 0; c < channels; c++) out.data[p + c] = data[q + Math.min(c, dc - 1)];
      }
  }
  return out;
}

// ---------------------------------------------------------------- the person
const regionOf = (list) => {
  let best = ["", 0];
  const sum = new Map();
  for (const [b, w] of list) {
    const s = b.endsWith("_l") ? "_l" : b.endsWith("_r") ? "_r" : "";
    let r = "torso";
    if (/^(head|neck|jaw|lid|brow|mouth|eye)/.test(b)) r = "head";
    else if (/^(hand|thumb|index|middle|ring|pinky)/.test(b)) r = `hand${s}`;
    else if (/^(upperarm|lowerarm|clavicle)/.test(b)) r = `arm${s}`;
    else if (/^(thigh|calf|foot|ball)/.test(b)) r = `leg${s}`;
    sum.set(r, (sum.get(r) ?? 0) + w);
  }
  for (const [r, w] of sum) if (w > best[1]) best = [r, w];
  return best[0];
};

/** Pores and wrinkles: the fine brightness changes of the skin picture read as height. */
async function skinRelief(pic, strength) {
  const { w, h } = pic;
  const grey = Buffer.alloc(w * h);
  for (let i = 0; i < grey.length; i++) grey[i] = 0.35 * pic.data[i * 3] + 0.55 * pic.data[i * 3 + 1] + 0.1 * pic.data[i * 3 + 2];
  const fine = await sharp(grey, { raw: { width: w, height: h, channels: 1 } }).blur(1.1).toColourspace("b-w").raw().toBuffer();
  const broad = await sharp(grey, { raw: { width: w, height: h, channels: 1 } }).blur(7).toColourspace("b-w").raw().toBuffer();
  const at = (x, y) => { const i = clamp(y, 0, h - 1) * w + clamp(x, 0, w - 1); return clamp(fine[i] - broad[i], -18, 18); };
  const out = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const l = Math.hypot(dx, dy, 1), o = (y * w + x) * 3;
      out[o] = 127.5 - (dx / l) * 127.5;
      out[o + 1] = 127.5 + (dy / l) * 127.5;
      out[o + 2] = 127.5 + 127.5 / l;
    }
  return { data: out, w, h, c: 3 };
}
/** Dark brown irises unless the kind says otherwise; the source brown is close to red. */
function eyePicture(pic, k) {
  const data = Buffer.from(pic.data), to = k.iris ?? [0.62, 0.42, 0.3];
  for (let i = 0; i < data.length; i += 3) {
    const hi = Math.max(data[i], data[i + 1], data[i + 2]), lo = Math.min(data[i], data[i + 1], data[i + 2]);
    const iris = smoothstep(0.35, 0.6, (hi - lo) / Math.max(1, hi));
    const white = 1 - iris;
    for (let c = 0; c < 3; c++) data[i + c] = clamp(data[i + c] * white * 0.93 + hi * to[c] * iris, 0, 255);
  }
  return { ...pic, data };
}
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** A long-sleeved bodice and a flared skirt to the floor, from the helper surfaces of the base mesh. */
function gown(base, body, weights, list, cut) {
  const at = (n) => list.find((j) => j.name === n).pos;
  const neck = at("neck_01"), waist = at("spine_01")[1] + 0.035, hip = at("thigh_l")[1];
  const take = (group, keep) => {
    const used = new Map(), v = [], w = [], faces = [], from = [];
    for (const [g, vi] of base.faces) {
      if (g !== group || !keep(vi)) continue;
      const map = vi.map((i) => {
        if (!used.has(i)) used.set(i, v.length / 3), v.push(body[i * 3], body[i * 3 + 1], body[i * 3 + 2]), w.push(weights[i]), from.push(i);
        return used.get(i);
      });
      faces.push([g, map, map]);
    }
    return { v: Float64Array.from(v), faces, weights: w, from };
  };
  // Round neckline: everything nearer to the throat than this is open.
  const open = (x, y, z) => Math.hypot(x / 1.25, (y - neck[1] - 0.01) * 0.8, z - neck[2] - 0.02) - 0.088;
  const o = (i) => open(body[i * 3], body[i * 3 + 1], body[i * 3 + 2]);
  const top = take("helper-tights", (vi) => vi.every((i) => body[i * 3 + 1] > waist - 0.06 || Math.abs(body[i * 3]) > 0.22) && vi.some((i) => o(i) > 0));
  // The opening is cut exactly along its line: faces that cross it get new corners there.
  {
    const V = [...top.v], P = (i) => [V[i * 3], V[i * 3 + 1], V[i * 3 + 2]], made = new Map(), faces = [];
    const cross = (a, b) => {
      const id = a < b ? `${a}/${b}` : `${b}/${a}`;
      if (!made.has(id)) {
        const p = P(a), q = P(b), da = open(...p), t = da / (da - open(...q));
        made.set(id, V.length / 3);
        V.push(...p.map((x, c) => x + (q[c] - x) * t));
        top.weights.push(top.weights[t < 0.5 ? a : b]);
      }
      return made.get(id);
    };
    for (const [g, vi] of top.faces) {
      const out = [];
      vi.forEach((a, n) => {
        const b = vi[(n + 1) % vi.length], ia = open(...P(a)) >= 0, ib = open(...P(b)) >= 0;
        if (ia) out.push(a);
        if (ia !== ib) out.push(cross(a, b));
      });
      if (out.length > 2) faces.push([g, out, out]);
    }
    top.v = Float64Array.from(V);
    top.faces = faces;
  }
  const n = normals(top.v, top.faces);
  for (let i = 0; i < top.v.length; i++) top.v[i] += n[i] * 0.0035;
  const skirt = take("helper-skirt", () => true);
  let hem = 9;
  for (let i = 1; i < skirt.v.length; i += 3) hem = Math.min(hem, skirt.v[i]);
  const cz = at("pelvis")[2];
  for (let i = 0; i < skirt.v.length; i += 3) {
    const y = skirt.v[i + 1], t = clamp((hip + 0.06 - y) / (hip + 0.06 - hem));
    const x = skirt.v[i], z = skirt.v[i + 2] - cz, r = Math.hypot(x, z) || 1, a = Math.atan2(x, z);
    const out = 1 + (0.17 * t ** 1.25 + 0.014 * t * Math.sin(a * 7 + 0.6) + 0.004) / r;
    skirt.v[i] = x * out;
    skirt.v[i + 2] = cz + z * out;
    if (y < hip) skirt.v[i + 1] = hip - (hip - y) * ((hip - 0.018) / (hip - hem));
  }
  // Skin under the dress goes: the legs, and whatever lies close below the bodice.
  const cells = new Map(), key = (x, y, z) => `${Math.floor(x / 0.03)},${Math.floor(y / 0.03)},${Math.floor(z / 0.03)}`;
  for (let i = 0; i < top.v.length; i += 3) {
    const q = key(top.v[i], top.v[i + 1], top.v[i + 2]);
    if (!cells.has(q)) cells.set(q, []);
    cells.get(q).push(i);
  }
  for (let i = 0; i < 13380; i++) {
    const p = [body[i * 3], body[i * 3 + 1], body[i * 3 + 2]], r = regionOf(weights[i]);
    if (r === "head" || r.startsWith("hand")) continue;
    if (/^(leg|torso)/.test(r) && p[1] < waist && p[1] > 0.13) { cut.add(i); continue; }
    if (o(i) < 0.012) continue;
    let near = 9;
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++)
      for (const j of cells.get(key(p[0] + a * 0.03, p[1] + b * 0.03, p[2] + c * 0.03)) ?? []) near = Math.min(near, Math.hypot(top.v[j] - p[0], top.v[j + 1] - p[1], top.v[j + 2] - p[2]));
    if (near < 0.022) cut.add(i);
  }
  return [["bodice", top, 2600], ["skirt", skirt, 1800]].map(([name, g, budget]) => ({ name, role: "gown", ...g, vt: new Float64Array((g.v.length / 3) * 2).fill(0.5), budget }));
}

export async function buildPerson(kindName, k) {
  const base = loadBase();
  const body = shapeBody(k);
  const list = joints(body);
  const { weights, face } = faceRig(body, list, 0.1 * k.scaleUsed);
  const bodyFaces = base.faces.filter(([g]) => g === "body");
  const bodyNormals = normals(body, bodyFaces);

  // -- clothes
  const parts = [];
  const cut = new Set();
  const wear = (dir, more) => {
    const p = { ...fit(dir, body, weights), dir, ...more };
    for (const i of p.del) cut.add(i);
    parts.push(p);
    return p;
  };
  const outfit = k.outfit && wear(k.outfit, { role: "cloth", budget: 4600, recolour: k.keepCloth ? "none" : "top", legs: k.legs?.rgb });
  wear(k.shoes, { role: "shoes", budget: 1100, recolour: k.shoesRgb ? "all" : "none", rgb: k.shoesRgb });
  if (k.hat) wear(k.hat, { role: "hat", budget: 700, recolour: "all", rgb: k.hatRgb });
  if (k.gown) for (const p of gown(base, body, weights, list, cut)) parts.push(p);
  // A collar stands off the neck: keep the skin a little way down inside it.
  {
    const throat = list.find((j) => j.name === "neck_01").pos;
    const back = new Set();
    for (let ring = 0; ring < 3; ring++) {
      const open = new Set();
      for (const [, vi] of bodyFaces) if (vi.some((i) => !cut.has(i) || back.has(i))) for (const i of vi) if (cut.has(i) && !back.has(i) && Math.hypot(body[i * 3], body[i * 3 + 2] - throat[2]) < 0.1 && body[i * 3 + 1] > throat[1] - 0.09) open.add(i);
      for (const i of open) back.add(i);
    }
    for (const i of back) cut.delete(i);
  }

  // Shirt or legs, per connected piece of the outfit.
  const kinds = new Map();
  for (const p of parts) {
    if (p.role !== "cloth") { kinds.set(p, p.faces.map(() => 0)); continue; }
    const id = Array.from({ length: p.v.length / 3 }, (_, i) => i);
    const root = (i) => { while (id[i] !== i) i = id[i] = id[id[i]]; return i; };
    for (const [, vi] of p.faces) for (const i of vi) id[root(i)] = root(vi[0]);
    const y = new Map();
    for (let i = 0; i < id.length; i++) { const q = y.get(root(i)) ?? [0, 0]; q[0] += p.v[i * 3 + 1]; q[1]++; y.set(root(i), q); }
    const H = k.height;
    kinds.set(p, p.faces.map(([, vi]) => { const q = y.get(root(vi[0])); return q[0] / q[1] / H < 0.54 ? 2 : 1; }));
    p.pieces = [...y.values()].map(([s, n]) => [n, +(s / n / H).toFixed(2)]);
  }

  // -- pieces of the opaque mesh: { faces: [vi, ti], v, n, w, vt, item }
  const skin = await skinPicture(k, body, base.faces, weights);
  const relief = await skinRelief(skin, 0.011 + 0.009 * k.age);
  const pieces = [];
  const items = [];
  const item = (o) => (items.push(o), o);
  const cropOf = (vt, faces) => {
    let a = 1, b = 1, c = 0, d = 0;
    for (const [, , ti] of faces) for (const i of ti) (a = Math.min(a, vt[i * 2])), (c = Math.max(c, vt[i * 2])), (b = Math.min(b, 1 - vt[i * 2 + 1])), (d = Math.max(d, 1 - vt[i * 2 + 1]));
    return [clamp(a), clamp(b), Math.max(clamp(c) - clamp(a), 1e-3), Math.max(clamp(d) - clamp(b), 1e-3)];
  };
  const visible = bodyFaces.filter(([, vi]) => !vi.some((i) => cut.has(i)));
  // body by region and by island
  {
    const id = Array.from({ length: base.vt.length / 2 }, (_, i) => i);
    const root = (i) => { while (id[i] !== i) i = id[i] = id[id[i]]; return i; };
    for (const [, , ti] of bodyFaces) for (const i of ti) id[root(i)] = root(ti[0]);
    const groups = new Map();
    for (const f of visible) {
      const all = f[1].flatMap((i) => weights[i]);
      const r = regionOf(all);
      const key = `${r}|${root(f[2][0])}`;
      if (!groups.has(key)) groups.set(key, { r, faces: [] });
      groups.get(key).faces.push(f);
    }
    const scale = { head: 1, hand: 0.62, arm: 0.6, leg: 0.6, torso: 0.55 };
    const budget = { head: 4400, hand: 1300, arm: 500, leg: 900, torso: 500 };
    const perRegion = new Map();
    for (const g of groups.values()) {
      const c = cropOf(base.vt, g.faces);
      // The red inside of the mouth is hardly ever seen.
      const red = g.r === "head" && c[2] * c[3] < 0.05 ? 0.3 : 1;
      const s = scale[g.r.split("_")[0]] * 2048 * red;
      const it = item({ what: "skin", crop: c, want: [c[2] * s, c[3] * s] });
      if (!perRegion.has(g.r)) perRegion.set(g.r, []);
      perRegion.get(g.r).push(...g.faces.map((f) => [f[1], f[2], it]));
    }
    for (const [r, faces] of perRegion)
      pieces.push({ name: `skin ${r}`, faces, v: body, n: bodyNormals, w: weights, vt: base.vt, budget: budget[r.split("_")[0]] });
  }
  // eyes, teeth, tongue
  const inner = [["eyes/low-poly", "eyes/materials/brown_eye.png", 200, 170], ["teeth/teeth_base", "teeth/teeth_base/teeth.png", 380, 90], ["tongue/tongue01", "tongue/tongue01/tongue01_diffuse.png", 120, 40]];
  for (const [dir, png, budget, px] of inner) {
    const p = fit(dir, body, weights);
    if (dir.startsWith("eyes")) p.weights = p.weights.map((_, i) => [[p.v[i * 3] > 0 ? "eye_l" : "eye_r", 1]]);
    const c = cropOf(p.vt, p.faces);
    const it = item({ what: "inner", role: dir.split("/")[0], pic: dir.startsWith("eyes") ? eyePicture(await raw(join(ASSETS, png), 512), k) : await raw(join(ASSETS, png), 512), crop: c, want: [px * Math.sqrt(c[2] / c[3]), px * Math.sqrt(c[3] / c[2])] });
    pieces.push({ name: dir, faces: p.faces.map((f) => [f[1], f[2], it]), v: p.v, n: normals(p.v, p.faces), w: p.weights, vt: p.vt, budget });
  }
  for (const p of parts) {
    let it;
    if (p.role === "gown") it = item({ what: "gown", role: "gown", crop: [0, 0, 1, 1], want: [16, 16] });
    else {
      p.pics = await clothPicture(k, p, kinds.get(p));
      const c = cropOf(p.vt, p.faces);
      const s = { cloth: 1500, shoes: 480, hat: 380 }[p.role];
      it = item({ what: "cloth", role: p.role, part: p, crop: c, want: [c[2] * s, c[3] * s] });
    }
    pieces.push({ name: p.name, faces: p.faces.map((f) => [f[1], f[2], it]), v: p.v, n: normals(p.v, p.faces), w: p.weights, vt: p.vt, budget: p.budget, twoSided: true });
  }

  const W = 2048, H = 1024;
  const { pad, factor } = pack(items, W, H);
  const colour = await draw(items, W, H, 3, (it) => (it.what === "skin" ? skin : it.what === "inner" ? it.pic : it.what === "gown" ? blank(4, 4, 3, [238, 236, 232]) : it.part.pics.colour), [110, 90, 80], pad);
  const normal = await draw(items, W, H, 3, (it) => (it.what === "cloth" ? it.part.pics.normal : it.what === "skin" ? relief : null), [128, 128, 255], pad);
  const rough = { skin: 142, eyes: 26, teeth: 70, tongue: 70, cloth: 218, gown: 150, shoes: 130, hat: 215 };
  const orm = await draw(items, W, H, 3, (it) => {
    const r = rough[it.what === "skin" ? "skin" : it.role];
    if (it.what !== "cloth") return blank(4, 4, 3, [it.what === "gown" ? 255 : 0, r, 0]);
    const t = it.part.pics.tint, o = blank(t.w, t.h, 3, [0, r, 0]);
    for (let i = 0; i < t.data.length; i++) o.data[i * 3] = t.data[i];
    return o;
  }, [0, 200, 0], pad);
  const uvIn = (it, u, v, A, B) => {
    const s = (u - it.crop[0]) / it.crop[2], t = (1 - v - it.crop[1]) / it.crop[3];
    return [(it.at.x + s * it.at.w) / A, (it.at.y + t * it.at.h) / B];
  };
  const opaque = assemble(pieces, (it, u, v) => uvIn(it, u, v, W, H));

  // -- hair and lashes: cut-out picture
  const hairItems = [], hairPieces = [];
  {
    const h = fit(k.hair, body, weights);
    const chin = centre(body, "joint-jaw")[1] - 0.05;
    const eye = centre(body, "joint-l-eye");
    if (k.fringe) {
      // The source styles hang over one eye: cut them off at the brows, leave the sides alone.
      const line = eye[1] + 0.019;
      for (let i = 0; i < h.v.length; i += 3) {
        if (h.v[i + 2] < eye[2] - 0.045 || h.v[i + 1] > line) continue;
        const t = 1 - smoothstep(0.05, 0.07, Math.abs(h.v[i]));
        h.v[i + 1] += (line - (line - h.v[i + 1]) * 0.1 - h.v[i + 1]) * t;
      }
    }
    const hat = parts.find((p) => p.role === "hat");
    if (hat) {
      let brim = 9;
      for (let i = 1; i < hat.v.length; i += 3) brim = Math.min(brim, hat.v[i]);
      h.faces = h.faces.filter(([, vi]) => vi.some((i) => h.v[i * 3 + 1] < brim - 0.004));
      for (let i = 0; i < h.v.length; i += 3) h.v[i + 1] = Math.min(h.v[i + 1], brim + 0.001);
    }
    h.weights = Array.from({ length: h.v.length / 3 }, (_, i) => {
      // Long hair follows the head at the top and the back lower down.
      const d = clamp((chin - h.v[i * 3 + 1]) / 0.22);
      return d > 0 ? [["head", 1 - d], ["spine_03", d]] : [["head", 1]];
    });
    const src = await raw(file(k.hair, /diffuse.*\.png$/i), 1024, 4);
    const data = Buffer.from(src.data);
    let sum = 0, n = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 128) (sum += data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11), n++;
    const mean = sum / Math.max(1, n);
    const rgb = k.hairRgb.map((x) => toSrgb(x) * 255);
    for (let i = 0; i < data.length; i += 4) {
      // See-through texels hold black in the source; it would bleed into the strand edges.
      const solid = clamp((data[i + 3] - 215) / 40) * (k.age > 0.8 ? 0.55 : 1);
      const d = 1 + (clamp((data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) / mean, 0.4, 1.8) ** 0.8 - 1) * solid;
      for (let c = 0; c < 3; c++) data[i + c] = clamp(rgb[c] * d, 0, 255);
    }
    const c = cropOf(h.vt, h.faces);
    const it = { pic: { data, w: src.w, h: src.h, c: 4 }, crop: c, want: [c[2] * 960, c[3] * 960] };
    hairItems.push(it);
    hairPieces.push({ name: h.name, faces: h.faces.map((f) => [f[1], f[2], it]), v: h.v, n: normals(h.v, h.faces), w: h.weights, vt: h.vt, budget: 2800 });
    const e = fit("eyelashes/eyelashes01", body, weights);
    const es = await raw(file("eyelashes/eyelashes01", /\.png$/), 512, 4);
    const ed = Buffer.from(es.data);
    for (let i = 0; i < ed.length; i += 4) for (let q = 0; q < 3; q++) ed[i + q] = 24;
    const ec = cropOf(e.vt, e.faces);
    const ei = { pic: { data: ed, w: es.w, h: es.h, c: 4 }, crop: ec, want: [ec[2] * 230, ec[3] * 230] };
    hairItems.push(ei);
    hairPieces.push({ name: "lashes", faces: e.faces.map((f) => [f[1], f[2], ei]), v: e.v, n: normals(e.v, e.faces), w: e.weights, vt: e.vt, budget: 400 });
  }
  const hp = pack(hairItems, 1024, 1024);
  const hairPic = await draw(hairItems, 1024, 1024, 4, (it) => it.pic, [30, 26, 24, 0], hp.pad);
  const hair = assemble(hairPieces, (it, u, v) => uvIn(it, u, v, 1024, 1024));

  const soles = Math.min(...parts.filter((p) => p.role === "shoes").flatMap((p) => { let m = 9; for (let i = 1; i < p.v.length; i += 3) m = Math.min(m, p.v[i]); return m; }));
  const bare = { pos: Float32Array.from(body.subarray(0, 13380 * 3)), wei: weights.slice(0, 13380) };
  return { kind: kindName, gender: k.gender, bare, joints: list, face, opaque, hair, pics: { colour, normal, orm, hair: hairPic }, soles, factor, outfitPieces: outfit?.pieces };
}

/** Lighter index lists over the same vertices, for people further away. */
export function lighter(m, target, error) {
  const n = m.pos.length / 3, A = new Float32Array(n * 5);
  for (let i = 0; i < n; i++) A.set([m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2], m.uv[i * 2], m.uv[i * 2 + 1]], i * 5);
  const [index] = MeshoptSimplifier.simplifyWithAttributes(m.idx, m.pos, 3, A, 5, [0.2, 0.2, 0.2, 0.5, 0.5], null, target * 3, error, ["Permissive"]);
  return Uint32Array.from(index);
}

/** Joins pieces into one indexed mesh, each reduced to its own triangle budget. */
function assemble(pieces, mapUv) {
  const pos = [], nor = [], uv = [], wei = [], idx = [], report = {};
  for (const p of pieces) {
    const at = new Map(), P = [], N = [], U = [], W = [], I = [];
    const vert = (vi, ti, it) => {
      const key = `${vi}/${ti}/${it.at.x}/${it.at.y}`;
      if (!at.has(key)) {
        at.set(key, P.length / 3);
        P.push(p.v[vi * 3], p.v[vi * 3 + 1], p.v[vi * 3 + 2]);
        N.push(p.n[vi * 3], p.n[vi * 3 + 1], p.n[vi * 3 + 2]);
        U.push(...mapUv(it, p.vt[ti * 2], p.vt[ti * 2 + 1]));
        W.push(p.w[vi]);
      }
      return at.get(key);
    };
    for (const [vi, ti, it] of p.faces) {
      const c = vi.map((v, i) => vert(v, ti[i], it));
      for (let j = 1; j + 1 < c.length; j++) I.push(c[0], c[j], c[j + 1]);
    }
    let index = Uint32Array.from(I);
    if (index.length / 3 > p.budget) {
      const A = new Float32Array((P.length / 3) * 5);
      for (let i = 0; i < P.length / 3; i++) A.set([N[i * 3], N[i * 3 + 1], N[i * 3 + 2], U[i * 2] * 4, U[i * 2 + 1] * 4], i * 5);
      [index] = MeshoptSimplifier.simplifyWithAttributes(index, Float32Array.from(P), 3, A, 5, [0.35, 0.35, 0.35, 0.6, 0.6], null, p.budget * 3, 0.05, p.name.startsWith("skin") ? ["LockBorder"] : []);
    }
    const keep = new Map();
    for (const i of index) {
      if (!keep.has(i)) {
        keep.set(i, pos.length / 3);
        pos.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
        nor.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]);
        uv.push(U[i * 2], U[i * 2 + 1]);
        wei.push(W[i]);
      }
      idx.push(keep.get(i));
    }
    report[p.name] = [I.length / 3, index.length / 3];
  }
  return { pos: Float32Array.from(pos), nor: Float32Array.from(nor), uv: Float32Array.from(uv), wei, idx: Uint32Array.from(idx), report };
}
