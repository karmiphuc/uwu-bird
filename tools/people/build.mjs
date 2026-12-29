// node tools/people/build.mjs [kind ...]   Writes assets/people/<kind>.glb and the runtime's table
// src/entities/people/rig.generated.ts. Without names it builds all kinds, four at a time.
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Matrix4, Quaternion, Vector3 } from "three";
import { clipsFor } from "./clips.mjs";
import { gait } from "./gait.mjs";
import { KINDS } from "./kinds.mjs";
import { HERE } from "./mh.mjs";
import { buildPerson, lighter, sharp } from "./person.mjs";
import { Body, smooth } from "./solve.mjs";

const ROOT = join(HERE, "../..");
const OUT = join(ROOT, "assets/people");
const TABLE = join(HERE, "data/rig");
mkdirSync(OUT, { recursive: true });
mkdirSync(TABLE, { recursive: true });

const names = process.argv.slice(2);
if (names.length !== 1) {
  const queue = names.length ? names : Object.keys(KINDS);
  let failed = 0;
  await Promise.all([0, 1, 2, 3].map(async () => {
    while (queue.length) {
      const n = queue.shift();
      const code = await new Promise((done) => spawn(process.execPath, [join(HERE, "build.mjs"), n], { stdio: "inherit" }).on("exit", done));
      if (code) failed++;
    }
  }));
  process.exit(failed ? 1 : 0);
}
await one(names[0]);

async function one(kind) {
  const k = structuredClone(KINDS[kind]);
  const p = await buildPerson(kind, k);
  const B = new Body(p, k.height);
  atTheTable(B);
  const clips = clipsFor(B);
  const baked = [], props = {};
  for (const [name, c] of Object.entries(clips)) {
    const fps = c.fps ?? 20;
    const n = Math.max(1, Math.round(c.dur * fps));
    let shift = 0;
    const calm = c.keys ? c.keys.at(-1)[1] : c.spec ? c.spec(0) : null;
    let spec = c.spec;
    if (c.settle && calm) shift = B.settle(calm, c.settle);
    if (c.make) {
      if (c.settle) shift = B.settle(c.base, c.settle);
      spec = c.make(shift);
      shift = 0;
    }
    const lift = (o) => (shift ? { ...o, hips: [o.hips[0], o.hips[1] + shift, o.hips[2]] } : o);
    const frames = [];
    if (c.keys) {
      const first = c.settle ? B.settle(c.keys[0][1], name === "startle_bed" ? { ...c.settle, on: /pelvis|spine/ } : c.settle) : 0;
      const keys = c.keys.map(([t, o], i) => { const up = i ? shift : first; return [t, B.solve({ ...o, hips: [o.hips[0], o.hips[1] + up, o.hips[2]] }, name)]; });
      for (let i = 0; i <= n; i++) {
        const t = (i / n) * c.dur;
        let a = 0;
        while (a + 2 < keys.length && keys[a + 1][0] <= t) a++;
        frames.push(blend(B, keys[a][1], keys[a + 1][1], smooth((t - keys[a][0]) / (keys[a + 1][0] - keys[a][0]))));
      }
    } else for (let i = 0; i <= n; i++) frames.push(B.solve(lift(spec(i / n)), name));
    baked.push({ name, dur: c.dur, frames });
    if (c.prop) props[name] = c.prop[0];
    if (c.prop?.[0] === "paper") props.paperAt = between(B, frames[0]);
    if (c.prop?.[0] === "camera") props.cameraAt = atTheEye(B, frames[0]);
  }
  const speed = {};
  for (const [name, from, curl] of [["walk", "Walk_Loop", 0.35], ["run", "Jog_Fwd_Loop", 0.9]]) {
    const g = gait(B, from, 20, curl);
    baked.push({ name, dur: g.dur, frames: g.frames });
    speed[name] = +g.speed.toFixed(2);
  }
  const lint = check(B, baked);
  const blanket = cover(B, baked);
  const size = await write(kind, k, p, B, baked, blanket);
  const m = (s) => { const { at, point, n } = B.palm[s], h = B.rest.get(`hand_${s}`); return new Matrix4().makeBasis(point.clone().cross(n), point, n).setPosition(at.clone().sub(h)).toArray().map((x) => +x.toFixed(4)); };
  writeFileSync(join(TABLE, `${kind}.json`), JSON.stringify({ height: k.height, palm: { l: m("l"), r: m("r") }, top: +(B.top - B.rest.get("head").y).toFixed(3), speed, paper: props.paperAt, camera: props.cameraAt, tints: k.tints }));
  table();
  const tris = (p.opaque.idx.length + p.hair.idx.length) / 3;
  console.log(`${kind}: ${tris} triangles (far ${p.far.map((x) => (x[0].length + x[1].length) / 3).join(", ")}), ${(size / 1e6).toFixed(2)} MB, walk ${speed.walk} run ${speed.run} m/s, atlas ${p.factor.toFixed(2)}\n  ${[...lint, ...[...B.warn].map(([a, b]) => `${a} ${b}`)].join("\n  ")}`);
}

/** Where the lips and the chin are when somebody leans over the table. */
function atTheTable(B) {
  const base = { hips: [0, 0.55, -0.03], hipsRot: [4, 0, 0] };
  const spots = {};
  B.eatY = B.eatZ = B.chinY = B.chinZ = 1;
  for (const [key, spine, head, down] of [["eat", 24, 8, 0], ["chin", 24, 18, 0.045]]) {
    const o = { ...base, spine: [spine, 0, 0], head: [head, 0, 0], hand_l: { at: [0.2, 0.8, 0.3], point: [0, 0, 1], palm: [0, -1, 0] }, hand_r: { at: [-0.2, 0.8, 0.3], point: [0, 0, 1], palm: [0, -1, 0] }, foot_l: { at: [0.15, 0.24] }, foot_r: { at: [-0.15, 0.24] } };
    const up = B.settle(o, { y: 0.45, maxZ: 0.2 });
    const s = B.solve({ ...o, hips: [0, 0.55 + up, -0.03] }, "settle");
    const v = new Vector3(B.mouth[0], B.mouth[1] - down, B.mouth[2]).sub(B.rest.get("head")).applyQuaternion(s.q.get("head")).add(s.pos.get("head"));
    spots[key] = v;
  }
  B.eatY = spots.eat.y - 0.03;
  B.eatZ = spots.eat.z;
  B.chinY = spots.chin.y - 0.035;
  B.chinZ = spots.chin.z + 0.02;
  B.warn.clear();
}
function blend(B, a, b, t) {
  const q = new Map(), pos = new Map();
  for (const j of B.p.joints) {
    const pa = j.parent;
    const local = (o) => (pa ? o.q.get(pa).clone().invert().multiply(o.q.get(j.name)) : o.q.get(j.name).clone());
    const off = (o) => (pa ? o.pos.get(j.name).clone().sub(o.pos.get(pa)).applyQuaternion(o.q.get(pa).clone().invert()) : o.pos.get(j.name).clone());
    const l = local(a).slerp(local(b), t), d = off(a).lerp(off(b), t);
    q.set(j.name, pa ? q.get(pa).clone().multiply(l) : l);
    pos.set(j.name, pa ? d.applyQuaternion(q.get(pa)).add(pos.get(pa)) : d);
  }
  return { q, pos };
}
/** The newspaper lies between both palms; stored as seen from the right hand. */
function between(B, f) {
  const palm = (s) => B.palm[s].at.clone().sub(B.rest.get(`hand_${s}`)).applyQuaternion(f.q.get(`hand_${s}`)).add(f.pos.get(`hand_${s}`));
  const a = palm("r"), b = palm("l");
  const x = b.clone().sub(a).normalize(), up = new Vector3(0, 0.72, 0.68);
  const y = up.addScaledVector(x, -up.dot(x)).normalize();
  const world = new Matrix4().makeBasis(x, y, x.clone().cross(y)).setPosition(a.lerp(b, 0.5).addScaledVector(y, 0.07));
  const hand = new Matrix4().makeRotationFromQuaternion(f.q.get("hand_r")).setPosition(f.pos.get("hand_r"));
  return hand.invert().multiply(world).toArray().map((v) => +v.toFixed(4));
}
/** The camera sits before the right eye; stored as seen from the right hand. */
function atTheEye(B, f) {
  const e = B.rest.get("eye_r"), head = B.rest.get("head");
  const p = new Vector3(e.x * 0.6, e.y - 0.012, B.mouth[2] + 0.045).sub(head).applyQuaternion(f.q.get("head")).add(f.pos.get("head"));
  const world = new Matrix4().makeRotationFromQuaternion(f.q.get("head")).setPosition(p);
  const hand = new Matrix4().makeRotationFromQuaternion(f.q.get("hand_r")).setPosition(f.pos.get("hand_r"));
  return hand.invert().multiply(world).toArray().map((v) => +v.toFixed(4));
}
/** Numbers a picture may hide: soles under the floor, hands inside the head or the table, broken values. */
function check(B, baked) {
  const out = [];
  for (const { name, frames } of baked) {
    let low = 9, high = -9, bad = 0;
    for (const f of [frames[0], frames[frames.length >> 1], frames.at(-1)])
      for (const v of B.skin(f)) {
        if (!Number.isFinite(v[0] + v[1] + v[2])) bad++;
        low = Math.min(low, v[1]);
        high = Math.max(high, v[1]);
      }
    if (bad) out.push(`${name}: ${bad} broken numbers`);
    const floor = /bed/.test(name) ? 0.5 : 0;
    if (low < floor - 0.025 || low > floor + 0.09) out.push(`${name}: lowest point ${low.toFixed(3)}`);
  }
  return out;
}
/** A light blanket from the hips to the feet, laid over the legs as they lie in every bed clip. */
function cover(B, baked) {
  const f = baked.find((c) => c.name === "sleep_bed").frames[0];
  const pts = B.skin(f, (w) => w.reduce((s, [b, x]) => s + (/thigh|calf|foot|ball|pelvis/.test(b) ? x : 0), 0) > 0.5);
  const BED = 0.55, X0 = 0.63, Z0 = B.bedHip + 0.05, Z1 = Math.min(1.0, Math.max(...pts.map((v) => v[2])) + 0.1);
  const nx = 44, nz = 40;
  const at = (i, j) => [-X0 + (2 * X0 * i) / nx, Z0 + ((Z1 - Z0) * j) / nz];
  const floor = new Float64Array((nx + 1) * (nz + 1)).fill(BED + 0.012);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const [x, z] = at(i, j), o = j * (nx + 1) + i;
    for (const v of pts) if (Math.hypot(v[0] - x, v[2] - z) < 0.045) floor[o] = Math.max(floor[o], v[1] + 0.016);
  }
  // Pull the cloth tight like a skin, never below what lies under it.
  let h = floor.slice();
  for (let n = 0; n < 60; n++) {
    const g = h.slice();
    for (let j = 0; j <= nz; j++) for (let i = 1; i < nx; i++) {
      const o = j * (nx + 1) + i;
      const sum = h[o - 1] + h[o + 1] + h[Math.max(0, j - 1) * (nx + 1) + i] + h[Math.min(nz, j + 1) * (nx + 1) + i];
      g[o] = Math.max(floor[o], sum / 4 - 0.0012);
    }
    h = g;
  }
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nz; j++) for (let i = -3; i <= nx + 3; i++) {
    const c = Math.min(nx, Math.max(0, i)), over = Math.abs(i - c);
    const [x, z] = at(c, j);
    const fold = 0.004 * Math.sin(z * 31 + x * 9) * Math.sin(x * 17 - z * 6) + 0.003 * Math.sin(x * 43 + z * 11);
    const side = Math.sign(i - c);
    pos.push(x + side * (over ? 0.012 + 0.012 * Math.sin(z * 24) : 0), h[j * (nx + 1) + c] + Math.max(0, fold) - over * 0.085, z);
    uv.push((i + 3) / (nx + 6), j / nz);
  }
  const w = nx + 7;
  for (let j = 0; j < nz; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
  const nor = new Float64Array(pos.length);
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((q) => new Vector3().fromArray(pos, idx[t + q] * 3));
    const n = b.sub(a).cross(c.sub(a));
    for (let q = 0; q < 3; q++) for (let e = 0; e < 3; e++) nor[idx[t + q] * 3 + e] += n.getComponent(e);
  }
  for (let i = 0; i < nor.length; i += 3) { const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; for (let e = 0; e < 3; e++) nor[i + e] /= l; }
  return { pos, uv, nor, idx };
}

async function write(kind, k, p, B, baked, blanket) {
  const chunks = [], views = [], accessors = [];
  let length = 0;
  const view = (buf, target) => {
    const pad = (4 - (length % 4)) % 4;
    if (pad) chunks.push(Buffer.alloc(pad)), (length += pad);
    views.push({ buffer: 0, byteOffset: length, byteLength: buf.length, ...(target ? { target } : {}) });
    chunks.push(buf);
    length += buf.length;
    return views.length - 1;
  };
  const acc = (typed, type, comp, extra = {}, target) => {
    const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
    accessors.push({ bufferView: view(Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength), target), componentType: comp, count: typed.length / size, type, ...extra });
    return accessors.length - 1;
  };
  const range = (a, n) => { const min = Array(n).fill(Infinity), max = Array(n).fill(-Infinity); for (let i = 0; i < a.length; i++) (min[i % n] = Math.min(min[i % n], a[i])), (max[i % n] = Math.max(max[i % n], a[i])); return { min, max }; };
  const joints = p.joints, id = new Map(joints.map((j, i) => [j.name, i]));
  const skinned = (m, material) => {
    const n = m.pos.length / 3, J = new Uint8Array(n * 4), W = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      const top = m.wei[i].slice().sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((a, [, w]) => a + w, 0);
      let left = 255;
      top.forEach(([b, w], c) => { const v = Math.min(left, Math.round((w / sum) * 255)); J[i * 4 + c] = id.get(b); W[i * 4 + c] = v; left -= v; });
      W[i * 4] += left;
    }
    return { attributes: { POSITION: acc(m.pos, "VEC3", 5126, range(m.pos, 3), 34962), NORMAL: acc(m.nor, "VEC3", 5126, {}, 34962), TEXCOORD_0: acc(m.uv, "VEC2", 5126, {}, 34962), JOINTS_0: acc(J, "VEC4", 5121, {}, 34962), WEIGHTS_0: acc(W, "VEC4", 5121, { normalized: true }, 34962) }, indices: acc(m.idx, "SCALAR", 5125, {}, 34963), material };
  };
  const plain = { pos: Float32Array.from(blanket.pos), nor: Float32Array.from(blanket.nor), uv: Float32Array.from(blanket.uv), idx: Uint32Array.from(blanket.idx) };
  const full = [skinned(p.opaque, 0), skinned(p.hair, 1)];
  // Detail 1 from about 10 m, detail 2 from about 32 m: the same vertices, fewer triangles.
  // Without the lashes (the last piece of the hair): thinned out they turn into a bar over the eyes.
  const locks = { ...p.hair, idx: p.hair.idx.slice(0, p.hair.idx.length - p.hair.report.lashes[1] * 3) };
  p.far = [[lighter(p.opaque, 3400, 0.012), lighter(locks, 900, 0.02)], [lighter(p.opaque, 850, 0.05), lighter(locks, 220, 0.08)]];
  const far = p.far.flatMap((pair, d) => pair.map((idx, i) => ({ name: `${i ? "hair" : "body"}_${d + 1}`, primitives: [{ ...full[i], indices: acc(idx, "SCALAR", 5125, {}, 34963) }] })));
  const meshes = [
    { name: "body", primitives: [full[0]] },
    { name: "hair", primitives: [full[1]] },
    { name: "blanket", primitives: [{ attributes: { POSITION: acc(plain.pos, "VEC3", 5126, range(plain.pos, 3), 34962), NORMAL: acc(plain.nor, "VEC3", 5126, {}, 34962), TEXCOORD_0: acc(plain.uv, "VEC2", 5126, {}, 34962) }, indices: acc(plain.idx, "SCALAR", 5125, {}, 34963), material: 2 }] },
    ...far,
  ];
  const pic = async (x, how) => {
    const s = sharp(x.data, { raw: { width: x.w, height: x.h, channels: x.c } });
    const b = how === "png" ? await s.png({ compressionLevel: 9 }).toBuffer() : await s.jpeg({ quality: 92, chromaSubsampling: "4:4:4" }).toBuffer();
    return { bufferView: view(b), mimeType: how === "png" ? "image/png" : "image/jpeg" };
  };
  const images = [await pic(p.pics.colour), await pic(p.pics.normal), await pic(p.pics.orm), await pic(p.pics.hair, "png")];
  const nodes = joints.map((j) => {
    const a = B.rest.get(j.name), b = j.parent ? B.rest.get(j.parent) : new Vector3();
    const kids = joints.filter((c) => c.parent === j.name).map((c) => id.get(c.name));
    return { name: j.name, translation: a.clone().sub(b).toArray(), ...(kids.length ? { children: kids } : {}) };
  });
  const ibm = new Float32Array(joints.length * 16);
  joints.forEach((j, i) => { const a = B.rest.get(j.name); ibm.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -a.x, -a.y, -a.z, 1], i * 16); });
  const skins = [{ joints: joints.map((_, i) => i), skeleton: id.get("Root"), inverseBindMatrices: acc(ibm, "MAT4", 5126) }];
  const base = nodes.length;
  nodes.push({ name: "body", mesh: 0, skin: 0 }, { name: "hair", mesh: 1, skin: 0 }, { name: "blanket", mesh: 2 }, ...far.map((m, i) => ({ name: m.name, mesh: 3 + i, skin: 0 })), { name: `person_${kind}`, children: [id.get("Root"), ...Array.from({ length: 3 + far.length }, (_, i) => base + i)] });

  const animations = baked.map(({ name, dur, frames }) => {
    const n = frames.length, samplers = [], channels = [];
    const all = acc(Float32Array.from(frames, (_, i) => (i / (n - 1)) * dur), "SCALAR", 5126, { min: [0], max: [Math.fround(dur)] });
    const two = acc(Float32Array.from([0, dur]), "SCALAR", 5126, { min: [0], max: [Math.fround(dur)] });
    const add = (node, path, input, output) => { samplers.push({ input, output, interpolation: "LINEAR" }); channels.push({ sampler: samplers.length - 1, target: { node, path } }); };
    for (const j of joints) {
      const q = frames.map((f) => (j.parent ? f.q.get(j.parent).clone().invert().multiply(f.q.get(j.name)) : f.q.get(j.name).clone()));
      for (let i = 1; i < n; i++) if (q[i].dot(q[i - 1]) < 0) q[i].set(-q[i].x, -q[i].y, -q[i].z, -q[i].w);
      const still = q.every((x) => Math.abs(x.dot(q[0])) > 1 - 1e-7);
      const keep = still ? [q[0], q[0]] : q;
      add(id.get(j.name), "rotation", still ? two : all, acc(Int16Array.from(keep.flatMap((x) => x.toArray().map((v) => Math.round(v * 32767)))), "VEC4", 5122, { normalized: true }));
      if (!/^(pelvis|brow_|mouth_)/.test(j.name)) continue;
      const d = frames.map((f) => f.pos.get(j.name).clone().sub(f.pos.get(j.parent)).applyQuaternion(f.q.get(j.parent).clone().invert()));
      const same = d.every((x) => x.distanceTo(d[0]) < 1e-5);
      add(id.get(j.name), "translation", same ? two : all, acc(Float32Array.from((same ? [d[0], d[0]] : d).flatMap((x) => x.toArray())), "VEC3", 5126));
    }
    return { name, samplers, channels };
  });
  const json = {
    asset: { version: "2.0", generator: "uwu-bird tools/people" }, scene: 0, scenes: [{ nodes: [nodes.length - 1] }], nodes, meshes, skins, animations, accessors, bufferViews: views, buffers: [{ byteLength: 0 }],
    images, samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }], textures: images.map((_, i) => ({ source: i, sampler: 0 })),
    materials: [
      { name: "person", doubleSided: true, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicRoughnessTexture: { index: 2 }, metallicFactor: 0, roughnessFactor: 1 }, normalTexture: { index: 1 } },
      { name: "hair", doubleSided: true, alphaMode: "MASK", alphaCutoff: 0.42, pbrMetallicRoughness: { baseColorTexture: { index: 3 }, metallicFactor: 0, roughnessFactor: 0.68 } },
      { name: "blanket", doubleSided: true, pbrMetallicRoughness: { baseColorFactor: [0.62, 0.68, 0.74, 1], metallicFactor: 0, roughnessFactor: 0.95 } },
    ],
  };
  const tail = (4 - (length % 4)) % 4;
  if (tail) chunks.push(Buffer.alloc(tail)), (length += tail);
  json.buffers[0].byteLength = length;
  let text = Buffer.from(JSON.stringify(json));
  text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 32)]);
  const head = Buffer.alloc(20), mid = Buffer.alloc(8);
  head.write("glTF", 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + text.length + length, 8); head.writeUInt32LE(text.length, 12); head.write("JSON", 16);
  mid.writeUInt32LE(length, 0); mid.write("BIN\0", 4);
  const file = Buffer.concat([head, text, mid, ...chunks]);
  writeFileSync(join(OUT, `${kind}.glb`), file);
  return file.length;
}
function table() {
  const rows = readdirSync(TABLE).filter((f) => f.endsWith(".json")).sort().map((f) => `  ${f.slice(0, -5)}: ${readFileSync(join(TABLE, f), "utf8")},`);
  const dir = join(ROOT, "src/entities/people");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "rig.generated.ts"), `// Written by tools/people/build.mjs. Do not edit.\nexport interface IRigRow {\n  height: number;\n  palm: { l: number[]; r: number[] };\n  top: number;\n  speed: { walk: number; run: number };\n  paper: number[];\n  camera: number[];\n  tints: number[];\n}\nexport const RIGS: Record<string, IRigRow> = {\n${rows.join("\n")}\n};\n`);
}
