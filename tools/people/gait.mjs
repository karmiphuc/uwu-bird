// Walk and run: the starter mannequin's own cycles (Quaternius, CC0) carried over to our bodies.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Matrix4, Quaternion, Vector3 } from "three";
import { HERE } from "./mh.mjs";

let source;
function load() {
  if (source) return source;
  const d = readFileSync(join(HERE, "../../assets/mannequin.glb"));
  const n = d.readUInt32LE(12);
  const j = JSON.parse(d.subarray(20, 20 + n).toString());
  const bin = d.subarray(28 + n);
  const read = (i) => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView];
    if (a.componentType !== 5126) throw new Error("mannequin: expected float tracks");
    const size = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type];
    const step = (v.byteStride ?? size * 4) / 4;
    const at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    return Array.from({ length: a.count }, (_, k) => Array.from({ length: size }, (_, c) => bin.readFloatLE(at + (k * step + c) * 4)));
  };
  const parent = new Map();
  j.nodes.forEach((o, i) => (o.children ?? []).forEach((c) => parent.set(c, i)));
  const clips = new Map(j.animations.map((a) => [a.name, a.channels.map((c) => ({ node: c.target.node, path: c.target.path, t: read(a.samplers[c.sampler].input).flat(), v: read(a.samplers[c.sampler].output) }))]));
  const id = new Map(j.nodes.map((o, i) => [o.name?.toLowerCase(), i]));
  source = { j, parent, clips, id };
  return source;
}
function pose(clip, time) {
  const { j, parent, clips } = load();
  const over = new Map();
  if (clip)
    for (const c of clips.get(clip)) {
      let k = 0;
      while (k + 1 < c.t.length && c.t[k + 1] <= time) k++;
      const n = Math.min(k + 1, c.t.length - 1);
      const f = n === k ? 0 : (time - c.t[k]) / (c.t[n] - c.t[k]);
      const o = over.get(c.node) ?? {};
      o[c.path] = c.path === "rotation" ? new Quaternion(...c.v[k]).slerp(new Quaternion(...c.v[n]), f) : new Vector3(...c.v[k]).lerp(new Vector3(...c.v[n]), f);
      over.set(c.node, o);
    }
  const world = new Map();
  const get = (i) => {
    if (world.has(i)) return world.get(i);
    const o = j.nodes[i], a = over.get(i) ?? {};
    const m = new Matrix4().compose(a.translation ?? new Vector3(...(o.translation ?? [0, 0, 0])), a.rotation ?? new Quaternion(...(o.rotation ?? [0, 0, 0, 1])), a.scale ?? new Vector3(...(o.scale ?? [1, 1, 1])));
    if (parent.has(i)) m.premultiply(get(parent.get(i)));
    world.set(i, m);
    return m;
  };
  return { get };
}
const frame = (a, b) => {
  const x = a.clone().normalize(), y = b.clone().addScaledVector(x, -b.dot(x)).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, x.clone().cross(y)));
};

/** World rotations and hip position per frame, in the same form as Body.solve gives. */
export function gait(B, name, fps, curl) {
  const { clips, id } = load();
  const dur = Math.max(...clips.get(name).map((c) => c.t.at(-1)));
  const bind = pose(null, 0);
  const where = (p, n) => new Vector3().setFromMatrixPosition(p.get(id.get(n.toLowerCase())));
  const turn = (p, n) => new Quaternion().setFromRotationMatrix(p.get(id.get(n.toLowerCase())));
  const R = (n) => B.rest.get(n);
  // How each of our limbs must turn first to lie as the mannequin's does at rest.
  const first = new Map();
  const fold = { arm: new Vector3(0, 0, 1), leg: new Vector3(0, 0, -1) };
  for (const s of ["l", "r"]) {
    for (const [a, b, f] of [["upperarm", "lowerarm", "arm"], ["lowerarm", "hand", "arm"], ["thigh", "calf", "leg"], ["calf", "foot", "leg"]]) {
      const ours = R(`${b}_${s}`).clone().sub(R(`${a}_${s}`)), theirs = where(bind, `${b}_${s}`).sub(where(bind, `${a}_${s}`));
      first.set(`${a}_${s}`, frame(theirs, fold[f]).multiply(frame(ours, fold[f]).invert()));
    }
    const point = where(bind, `middle_01_${s}`).sub(where(bind, `hand_${s}`));
    const across = where(bind, `index_01_${s}`).sub(where(bind, `pinky_01_${s}`));
    first.set(`hand_${s}`, frame(point, across).multiply(frame(B.palm[s].point, B.palm[s].across).invert()));
  }
  const legs = (R("thigh_l").y - R("foot_l").y) / (where(bind, "thigh_l").y - where(bind, "foot_l").y);
  const count = Math.round(dur * fps);
  const frames = [];
  for (let k = 0; k <= count; k++) {
    const p = pose(name, (k / count) * dur);
    const q = new Map([["Root", new Quaternion()]]), pos = new Map([["Root", R("Root").clone()]]);
    const hip = where(p, "pelvis").sub(where(bind, "pelvis")).multiplyScalar(legs);
    for (const j of B.p.joints) {
      if (j.name === "Root") continue;
      const pa = q.get(j.parent);
      pos.set(j.name, j.name === "pelvis" ? R("pelvis").clone().add(hip) : R(j.name).clone().sub(R(j.parent)).applyQuaternion(pa).add(pos.get(j.parent)));
      const finger = /^(thumb|index|middle|ring|pinky)_0\d_([lr])$/.exec(j.name);
      if (finger) {
        const { point, n } = B.palm[finger[2]];
        const bend = finger[1] === "thumb" ? 0.1 : curl;
        q.set(j.name, pa.clone().multiply(new Quaternion().setFromAxisAngle(point.clone().cross(n).normalize(), bend)));
      } else if (id.has(j.name.toLowerCase())) {
        const delta = turn(p, j.name).multiply(turn(bind, j.name).invert());
        q.set(j.name, first.has(j.name) ? delta.multiply(first.get(j.name)) : delta);
      } else q.set(j.name, pa.clone());
    }
    frames.push({ q, pos });
  }
  // Put the lowest sole of the cycle on the ground.
  const isFoot = (w) => w.reduce((s, [b, x]) => s + (/foot|ball/.test(b) ? x : 0), 0) > 0.5;
  const lows = frames.map((f) => Math.min(...B.skin(f, isFoot).map((v) => v[1])));
  const low = lows.slice().sort((a, b) => a - b)[Math.floor(lows.length * 0.2)];
  for (const f of frames) for (const [n, v] of f.pos) if (n !== "Root") v.y -= low;
  // Speed of the foot that is on the ground: how fast the body must travel for it not to slide.
  let sum = 0, n = 0;
  for (let k = 0; k < count; k++)
    for (const s of ["l", "r"]) {
      const a = frames[k].pos.get(`ball_${s}`), b = frames[k + 1].pos.get(`ball_${s}`), o = frames[k].pos.get(`ball_${s === "l" ? "r" : "l"}`);
      if (a.y < o.y - 0.02 && a.z > b.z) (sum += ((a.z - b.z) * count) / dur), n++;
    }
  return { dur, frames, speed: sum / Math.max(1, n) };
}
