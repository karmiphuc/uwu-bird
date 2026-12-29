// Reads the MakeHuman CC0 data files (base mesh, body shapes, clothes, joint weights) and returns
// one fitted person as plain arrays. No MakeHuman or MPFB code is used, only their CC0 data.
// Units in here are metres, +Y up, the person faces +Z, its left hand is at +X, feet on y = 0.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

export const HERE = dirname(fileURLToPath(import.meta.url));
export const DATA = join(HERE, "data");
export const ASSETS = join(DATA, "assets");
const CORE = join(DATA, "data");
const DM = 0.1;

/** v: flat positions, vt: flat uvs, faces: [group, [vi...], [ti...]] */
export function readObj(path) {
  const v = [];
  const vt = [];
  const faces = [];
  let group = "";
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const p = line.trim().split(/\s+/);
    if (p[0] === "v") v.push(+p[1], +p[2], +p[3]);
    else if (p[0] === "vt") vt.push(+p[1], +p[2]);
    else if (p[0] === "g") group = p[1] ?? "";
    else if (p[0] === "f") {
      const vi = [];
      const ti = [];
      for (const c of p.slice(1)) {
        const [a, b] = c.split("/");
        vi.push(a - 1);
        ti.push(b ? b - 1 : -1);
      }
      faces.push([group, vi, ti]);
    }
  }
  return { v: Float64Array.from(v), vt: Float64Array.from(vt), faces };
}

let base;
let groupVerts;
let rig;
let weightTable;
export function loadBase() {
  if (base) return base;
  base = readObj(join(CORE, "3dobjs/base.obj"));
  groupVerts = new Map();
  for (const [g, vi] of base.faces) {
    if (!groupVerts.has(g)) groupVerts.set(g, new Set());
    for (const i of vi) groupVerts.get(g).add(i);
  }
  rig = JSON.parse(readFileSync(join(CORE, "rigs/standard/rig.game_engine.json"), "utf8"));
  const w = JSON.parse(readFileSync(join(CORE, "rigs/standard/weights.game_engine.json"), "utf8")).weights;
  weightTable = Array.from({ length: base.v.length / 3 }, () => []);
  for (const [bone, list] of Object.entries(w)) for (const [i, x] of list) if (x > 1e-4) weightTable[i].push([bone, x]);
  return base;
}

export function readTarget(rel) {
  const path = join(CORE, "targets", `${rel}.target.gz`);
  if (!existsSync(path)) throw new Error(`no target ${rel}`);
  const out = [];
  for (const line of gunzipSync(readFileSync(path)).toString().split("\n")) {
    if (!line || line[0] === "#") continue;
    const p = line.trim().split(/\s+/);
    if (p.length === 4) out.push([+p[0], +p[1], +p[2], +p[3]]);
  }
  return out;
}
function addTarget(v, rel, amount) {
  if (Math.abs(amount) < 1e-4) return;
  for (const [i, x, y, z] of readTarget(rel)) {
    v[i * 3] += x * amount;
    v[i * 3 + 1] += y * amount;
    v[i * 3 + 2] += z * amount;
  }
}
const ladder = (x, names) =>
  x < 0.5 ? [[names[0], 1 - 2 * x], [names[1], 2 * x]] : [[names[1], 2 - 2 * x], [names[2], 2 * x - 1]];

/** Body shape from sliders, all 0..1. `extra` adds expression units: { "mouth-corner-puller": 0.2 }. */
export function shapeBody(k) {
  const v = Float64Array.from(loadBase().v);
  const g = k.gender;
  const ages = [["young", 1 - k.age], ["old", k.age]];
  for (const [age, wa] of ages) {
    for (const [race, wr] of Object.entries(k.race)) addTarget(v, `macrodetails/${race}-${g}-${age}`, wa * wr);
    for (const [m, wm] of ladder(k.muscle ?? 0.5, ["minmuscle", "averagemuscle", "maxmuscle"]))
      for (const [w, ww] of ladder(k.weight ?? 0.5, ["minweight", "averageweight", "maxweight"])) {
        const a = wa * wm * ww;
        if (a < 1e-4) continue;
        addTarget(v, `macrodetails/universal-${g}-${age}-${m}-${w}`, a);
        const p = k.proportions ?? 0.6;
        const kind = p >= 0.5 ? "idealproportions" : "uncommonproportions";
        addTarget(v, `macrodetails/proportions/${g}-${age}-${m}-${w}-${kind}`, a * Math.abs(p - 0.5) * 2);
      }
  }
  for (const [n, a] of Object.entries(k.extra ?? {})) addTarget(v, `expression/units/asian/${n}`, a);
  // To metres, feet on the ground, middle over the origin, scaled to the wanted height.
  const ground = centre(v, "joint-ground")[1];
  let top = -1e9;
  for (const i of groupVerts.get("body")) top = Math.max(top, v[i * 3 + 1]);
  const s = k.height ? k.height / (top - ground) : DM;
  for (let i = 0; i < v.length; i += 3) {
    v[i] *= s;
    v[i + 1] = (v[i + 1] - ground) * s;
    v[i + 2] *= s;
  }
  k.scaleUsed = s / DM;
  return v;
}

export function centre(v, group) {
  const c = [0, 0, 0];
  const set = groupVerts.get(group);
  if (!set) throw new Error(`no group ${group}`);
  for (const i of set) for (let a = 0; a < 3; a++) c[a] += v[i * 3 + a] / set.size;
  return c;
}

/** [{name, parent, pos}] parents first. */
export function joints(v) {
  const out = [];
  const add = (name) => {
    if (out.some((b) => b.name === name)) return;
    const b = rig[name];
    if (b.parent) add(b.parent);
    out.push({ name, parent: b.parent || null, pos: centre(v, b.head.cube_name) });
  };
  for (const n of Object.keys(rig)) add(n);
  return out;
}
export const baseWeights = () => (loadBase(), weightTable);
export const groupOf = (n) => (loadBase(), groupVerts.get(n));

/** Smooth normals per position. */
export function normals(v, faces) {
  const n = new Float64Array(v.length);
  for (const [, vi] of faces)
    for (let k = 1; k + 1 < vi.length; k++) {
      const [a, b, c] = [vi[0] * 3, vi[k] * 3, vi[k + 1] * 3];
      const ux = v[b] - v[a], uy = v[b + 1] - v[a + 1], uz = v[b + 2] - v[a + 2];
      const wx = v[c] - v[a], wy = v[c + 1] - v[a + 1], wz = v[c + 2] - v[a + 2];
      const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx;
      for (const i of [a, b, c]) (n[i] += x), (n[i + 1] += y), (n[i + 2] += z);
    }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
    n[i] /= l; n[i + 1] /= l; n[i + 2] /= l;
  }
  return n;
}

/** Fit one clothes/hair/eye file to a body. weights: per vertex [[bone, w]...] taken over from the body. */
export function fit(dir, body, weights) {
  const name = dir.split("/").at(-1);
  const folder = join(ASSETS, dir);
  const lines = readFileSync(join(folder, `${name}.mhclo`), "utf8").split("\n");
  const scale = [1, 1, 1];
  const refs = [];
  const del = new Set();
  let mode = "";
  let objName = `${name}.obj`;
  for (const raw of lines) {
    const p = raw.trim().split(/\s+/);
    if (!p[0] || p[0][0] === "#") continue;
    const axis = ["x_scale", "y_scale", "z_scale"].indexOf(p[0]);
    if (axis >= 0) {
      scale[axis] = Math.abs(body[p[1] * 3 + axis] - body[p[2] * 3 + axis]) / +p[3];
    } else if (p[0] === "obj_file") objName = p[1];
    else if (p[0] === "verts") mode = "verts";
    else if (p[0] === "delete_verts") mode = "delete";
    else if (mode === "verts" && /^\d/.test(p[0])) {
      const n = p.map(Number);
      refs.push(n.length < 6 ? [n[0], n[0], n[0], 1, 0, 0, 0, 0, 0] : [...n.slice(0, 6), n[6] ?? 0, n[7] ?? 0, n[8] ?? 0]);
    } else if (mode === "delete") {
      for (let i = 0; i < p.length; i++) {
        if (p[i + 1] === "-") {
          for (let k = +p[i]; k <= +p[i + 2]; k++) del.add(k);
          i += 2;
        } else if (/^\d/.test(p[i])) del.add(+p[i]);
      }
    }
  }
  const obj = readObj(join(folder, objName));
  if (obj.v.length / 3 !== refs.length) throw new Error(`${name}: ${obj.v.length / 3} verts, ${refs.length} refs`);
  const v = new Float64Array(obj.v.length);
  const w = refs.map((r, i) => {
    const sum = new Map();
    for (let j = 0; j < 3; j++) {
      for (let a = 0; a < 3; a++) v[i * 3 + a] += body[r[j] * 3 + a] * r[3 + j];
      const c = Math.min(1, Math.max(0, r[3 + j]));
      if (c > 0) for (const [b, x] of weights[r[j]]) sum.set(b, (sum.get(b) ?? 0) + x * c);
    }
    for (let a = 0; a < 3; a++) v[i * 3 + a] += r[6 + a] * scale[a];
    return [...sum];
  });
  return { name, folder, v, vt: obj.vt, faces: obj.faces, weights: w, del };
}
