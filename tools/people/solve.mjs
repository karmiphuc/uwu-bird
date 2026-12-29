// Poses are written as plain "specs" (where the hips, feet and hands are, which way the palms face,
// how far the lids are closed) and solved here to joint rotations. All rest rotations are identity,
// so a joint's world rotation is simply how far it turned from the standing rest pose.
import { Matrix4, Quaternion, Vector3 } from "three";

const V = (a) => new Vector3(a[0], a[1], a[2]);
const D = Math.PI / 180;
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);
const BONE = { chest: "spine_03", belly: "spine_01", hips: "pelvis", head: "head" };
const FINGERS = ["index", "middle", "ring", "pinky"];

/** Degrees: [nod forward, turn to its left, lean to its right]. */
export const euler = ([p = 0, y = 0, r = 0]) =>
  new Quaternion()
    .setFromAxisAngle(Y, y * D)
    .multiply(new Quaternion().setFromAxisAngle(X, p * D))
    .multiply(new Quaternion().setFromAxisAngle(Z, r * D));
/** A frame with `a` kept exactly and `b` made square to it. */
const basis = (a, b) => {
  const x = a.clone().normalize();
  const y = b.clone().addScaledVector(x, -b.dot(x)).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, x.clone().cross(y)));
};
const between = (a0, b0, a1, b1) => basis(a1, b1).multiply(basis(a0, b0).invert());
export const smooth = (x) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
/** Blends two specs number by number. */
export function mix(a, b, t) {
  if (typeof a === "number" && typeof b === "number") return a + (b - a) * t;
  if (Array.isArray(a) && Array.isArray(b)) return a.map((x, i) => mix(x, b[i], t));
  if (a && b && typeof a === "object" && typeof b === "object" && !Array.isArray(a) && !Array.isArray(b)) {
    const o = {};
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o[k] = k in a && k in b ? mix(a[k], b[k], t) : (a[k] ?? b[k]);
    return o;
  }
  return t < 0.5 ? a : b;
}

export class Body {
  constructor(p, height) {
    this.p = p;
    this.H = height;
    this.s = height / 1.7;
    this.rest = new Map(p.joints.map((j) => [j.name, V(j.pos)]));
    this.parent = new Map(p.joints.map((j) => [j.name, j.parent]));
    this.warn = new Map();
    const r = (n) => this.rest.get(n);
    this.sole = -p.soles; // shoes reach this much lower than the bare foot
    this.palm = {};
    for (const s of ["l", "r"]) {
      const point = r(`middle_01_${s}`).clone().sub(r(`hand_${s}`)).normalize();
      const across = r(`index_01_${s}`).clone().sub(r(`pinky_01_${s}`)).normalize();
      const n = point.clone().cross(across).normalize();
      if (n.y > 0) n.negate();
      const at = r(`hand_${s}`).clone().lerp(r(`middle_01_${s}`), 0.8).addScaledVector(n, 0.018 * this.s);
      this.palm[s] = { point, n, across: across.addScaledVector(point, -across.dot(point)).normalize(), at };
    }
    this.measure();
  }

  /** Landmarks on the real surface, in rest coordinates. */
  measure() {
    const { pos, wei } = this.p.opaque;
    const count = pos.length / 3;
    const share = (i, re) => wei[i].reduce((a, [b, w]) => a + (re.test(b) ? w : 0), 0);
    const r = (n) => this.rest.get(n);
    this.ear = { l: [0, 0, 0], r: [0, 0, 0] };
    this.top = -1;
    const front = (y, half, re) => {
      let z = -1;
      for (let i = 0; i < count; i++)
        if (Math.abs(pos[i * 3]) < 0.05 && Math.abs(pos[i * 3 + 1] - y) < half && share(i, re) > 0.5) z = Math.max(z, pos[i * 3 + 2]);
      return z;
    };
    const eyeY = r("eye_l").y;
    const lipY = (r("mouth_l").y + r("mouth_r").y) / 2;
    let lip = -1;
    for (let i = 0; i < count; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      if (share(i, /^(head|jaw|lid|brow|mouth)/) < 0.6) continue;
      this.top = Math.max(this.top, y);
      if (Math.abs(y - eyeY) < 0.035) {
        if (x > this.ear.l[0]) this.ear.l = [x, y - 0.015, z];
        if (x < this.ear.r[0]) this.ear.r = [x, y - 0.015, z];
      }
      if (Math.abs(x) < 0.012 && Math.abs(y - lipY) < 0.012) lip = Math.max(lip, z);
    }
    this.mouth = [0, lipY, lip];
    this.shoulderY = (r("upperarm_l").y + r("upperarm_r").y) / 2;
    this.chestZ = front(this.shoulderY - 0.12 * this.s, 0.06, /spine|pelvis/);
    this.navelY = r("spine_01").y + 0.02;
    this.bellyZ = front(this.navelY, 0.08, /spine|pelvis/);
    /** A point on top of the thigh once seated; use with space `thigh_l` or `thigh_r`. */
    this.lap = (s, f, side = 0) => {
      const c = r(`thigh_${s}`).clone().lerp(r(`calf_${s}`), f);
      const mine = new RegExp(`(thigh|calf)_${s}`);
      let z = -1;
      for (let i = 0; i < count; i++)
        if (Math.abs(pos[i * 3 + 1] - c.y) < 0.03 && Math.abs(pos[i * 3] - c.x) < 0.05 && share(i, mine) > 0.5) z = Math.max(z, pos[i * 3 + 2]);
      return [c.x + side, c.y, z + 0.004];
    };
    /** Top of the bent knee, for a hand resting there; space `calf_*`. */
    this.kneeTop = (s) => {
      const k = r(`calf_${s}`);
      return [k.x, k.y - 0.03, this.lap(s, 0.97)[2] + 0.012];
    };
    // Where the palm ends up on a loosely hanging arm.
    const arm = r("upperarm_l").distanceTo(r("lowerarm_l")) + r("lowerarm_l").distanceTo(r("hand_l")) + r("hand_l").distanceTo(this.palm.l.at);
    this.hangY = this.shoulderY - arm * 0.965;
    this.hipX = 0;
    const hipY = r("pelvis").y;
    for (let i = 0; i < count; i++)
      if (Math.abs(pos[i * 3 + 1] - hipY + 0.05) < 0.06 && share(i, /pelvis|thigh|spine/) > 0.6) this.hipX = Math.max(this.hipX, pos[i * 3]);
    // Hips in bed: crown of the head 0.1 m from the head end.
    this.bedHip = -0.9 + (this.top - hipY);
    /** In front of the chest: x to its left, y from the shoulders, z from the breastbone. */
    this.sh = (x, y, z) => [x * this.s, this.shoulderY + y * this.s, this.chestZ + z * this.s];
  }

  note(clip, text, amount) {
    const k = `${clip}: ${text}`;
    if (amount > (this.warn.get(k) ?? 0)) this.warn.set(k, amount);
  }

  /** Spec to world rotations and positions of all joints. */
  solve(spec, clip = "") {
    const q = new Map();
    const pos = new Map();
    const R = (n) => this.rest.get(n);
    const place = (n) => {
      const pa = this.parent.get(n);
      const out = R(n).clone().sub(R(pa)).applyQuaternion(q.get(pa)).add(pos.get(pa));
      pos.set(n, out);
      return out;
    };
    const set = (n, rot) => {
      place(n);
      q.set(n, rot);
    };
    q.set("Root", new Quaternion());
    pos.set("Root", R("Root").clone());
    let turn = euler(spec.hipsRot ?? [0, 0, 0]);
    q.set("pelvis", turn);
    pos.set("pelvis", V(spec.hips));
    const sp = spec.spine ?? [0, 0, 0];
    for (const [n, f] of [["spine_01", 0.3], ["spine_02", 0.35], ["spine_03", 0.35]]) {
      turn = turn.clone().multiply(euler(sp.map((x) => x * f)));
      set(n, turn);
    }
    const nk = spec.head ?? [0, 0, 0];
    const nq = turn.clone().multiply(euler(nk.map((x) => x * 0.45)));
    set("neck_01", nq);
    const hq = nq.clone().multiply(euler(nk.map((x) => x * 0.55)));
    set("head", hq);

    // Face. lid 0 open 1 closed, brow -1 down 1 up, jaw 0..1, smile -1..1, eyes [left, down] degrees.
    const f = { lid: 0.05, brow: 0.3, browTilt: -3, frown: 0, jaw: 0, smile: 0.14, eyes: [0, 0], ...spec.face };
    const size = this.p.face;
    const slide = (n, d) => pos.get(n).add(d.applyQuaternion(hq));
    set("jaw", hq.clone().multiply(euler([(f.jaw * size.jaw) / D, 0, 0])));
    for (const s of ["l", "r"]) {
      const m = s === "l" ? 1 : -1;
      set(`lid_${s}`, hq.clone().multiply(euler([(f.lid * size[`lid_${s}`]) / D, 0, 0])));
      set(`eye_${s}`, hq.clone().multiply(euler([f.eyes[1], f.eyes[0], 0])));
      set(`brow_${s}`, hq.clone().multiply(euler([0, 0, m * f.browTilt])));
      set(`mouth_${s}`, hq.clone());
      slide(`brow_${s}`, new Vector3(-m * f.frown * 0.004, size[`brow_${s}`] * f.brow, 0));
      const k = size[`mouth_${s}`] * f.smile;
      slide(`mouth_${s}`, new Vector3(m * k * 0.45, k * 0.8, -Math.abs(k) * 0.3));
    }

    for (const s of ["l", "r"]) {
      const m = s === "l" ? 1 : -1;
      const L = { yaw: 8, pitch: 0, knee: [m * 0.12, 0.2, 1], y: 0, ...spec[`foot_${s}`] };
      const hip = place(`thigh_${s}`);
      const rf = R(`foot_${s}`);
      const fq = L.toe ? between(Z, Y.clone().negate(), V(L.toe), V(L.sole)) : euler([L.pitch, m * L.yaw, 0]);
      const at = L.at ?? [rf.x, rf.z];
      const ankle = L.ankle ? V(L.ankle) : new Vector3(at[0], rf.y + this.sole + L.y, at[1]);
      if (!L.toe && L.pitch > 0) {
        // Heel up: the ball stays where it was.
        const ball = R(`ball_${s}`).clone().sub(rf);
        ankle.add(ball.clone().applyQuaternion(euler([0, m * L.yaw, 0]))).sub(ball.applyQuaternion(fq));
      }
      const k = this.limb(hip, ankle, [R(`thigh_${s}`), R(`calf_${s}`), rf], V(L.knee), Z.clone().negate(), clip, `foot_${s}`);
      q.set(`thigh_${s}`, k.upper);
      pos.set(`calf_${s}`, k.mid);
      q.set(`calf_${s}`, k.lower);
      set(`foot_${s}`, fq);
      set(`ball_${s}`, L.toe || L.pitch <= 0 ? fq.clone() : euler([Math.max(0, L.pitch - 55), m * L.yaw, 0]));
    }

    for (const s of ["l", "r"]) this.arm(s, spec[`hand_${s}`], { q, pos, R, place, set }, clip);
    return { q, pos };
  }

  /** The same pose with both hands written as world positions and directions. */
  handsInWorld(spec) {
    const { q, pos } = this.solve(spec, "");
    const o = { ...spec };
    for (const s of ["l", "r"]) {
      const h = q.get(`hand_${s}`), p = this.palm[s], v = (x) => x.clone().applyQuaternion(h).toArray();
      const { elbowIn, ...rest } = spec[`hand_${s}`];
      const at = p.at.clone().sub(this.rest.get(`hand_${s}`)).applyQuaternion(h).add(pos.get(`hand_${s}`)).toArray();
      o[`hand_${s}`] = { ...rest, ...(elbowIn ? { elbowIn } : {}), space: "world", dirs: "world", at, point: v(p.point), palm: v(p.n), elbow: rest.elbow, ...(elbowIn || !rest.space ? {} : { elbowIn: "chest" }) };
    }
    return o;
  }

  /** hand: { at: palm middle, point: fingers, palm: way the palm faces, elbow, space, dirs, curl, thumb, spread, shrug } */
  arm(s, given, { q, pos, R, place, set }, clip) {
    const m = s === "l" ? 1 : -1;
    const A = { curl: 0.18, thumb: 0.25, spread: 0, shrug: 0, elbow: [m * 0.5, -0.6, -0.6], space: "world", ...given };
    const chest = q.get("spine_03");
    const palm = this.palm[s];
    const bone = BONE[A.space] ?? A.space;
    const dirIn = (v, space) => {
      const d = V(v).normalize();
      return space === "world" ? d : d.applyQuaternion(q.get(BONE[space] ?? space));
    };
    let hand = between(palm.point, palm.n, dirIn(A.point, A.dirs ?? A.space), dirIn(A.palm, A.dirs ?? A.space));
    const at = A.space === "world" ? V(A.at) : V(A.at).sub(R(bone)).applyQuaternion(q.get(bone)).add(pos.get(bone));
    const pole = dirIn(A.elbow, A.elbowIn ?? "chest");
    const reach = (collar) => {
      const wrist = at.clone().sub(palm.at.clone().sub(R(`hand_${s}`)).applyQuaternion(hand));
      set(`clavicle_${s}`, collar);
      const joints = [R(`upperarm_${s}`), R(`lowerarm_${s}`), R(`hand_${s}`)];
      return this.limb(place(`upperarm_${s}`), wrist, joints, pole, Z, clip, `hand_${s}`);
    };
    /** How far the hand is turned against the forearm, split into bending and wringing. */
    const wring = (k) => {
      const fore = k.end.clone().sub(k.mid).normalize();
      const rel = hand.clone().multiply(k.lower.clone().invert());
      let twist = 2 * Math.atan2(new Vector3(rel.x, rel.y, rel.z).dot(fore), rel.w);
      if (twist > Math.PI) twist -= 2 * Math.PI;
      if (twist < -Math.PI) twist += 2 * Math.PI;
      const swing = new Quaternion().setFromAxisAngle(fore, twist).invert().multiply(rel);
      if (swing.w < 0) swing.set(-swing.x, -swing.y, -swing.z, -swing.w);
      return { fore, twist, swing, bend: (2 * Math.acos(Math.min(1, swing.w))) / D };
    };
    // A raised arm lifts its shoulder too.
    let k = reach(chest.clone());
    // A wrist that would bend or wring too far gives way: the palm stays where it is, the hand turns.
    const limit = A.bend ?? 58;
    for (let n = 0; n < 8; n++) {
      const g = wring(k);
      const over = Math.abs(g.twist) - 95 * D;
      if (g.bend <= limit && over <= 0) break;
      const eased = g.bend > limit ? new Quaternion().slerp(g.swing, (limit - 2) / g.bend) : g.swing;
      const twist = over > 0 ? Math.sign(g.twist) * 93 * D : g.twist;
      hand = new Quaternion().setFromAxisAngle(g.fore, twist).multiply(eased).multiply(k.lower);
      k = reach(chest.clone());
    }
    const dir = k.mid.clone().sub(pos.get(`upperarm_${s}`)).normalize().applyQuaternion(chest.clone().invert());
    k = reach(chest.clone().multiply(euler([0, -m * Math.max(0, dir.z) * 10, m * (Math.max(0, dir.y + 0.15) * 26 + A.shrug)])));
    // Share the turn of the hand between forearm and hand so the wrist never wrings.
    const { fore, twist, bend } = wring(k);
    const turned = Math.abs(twist) / D;
    if (turned > 110) this.note(clip, `wrist ${s} twist (deg)`, Math.round(turned));
    if (bend > 75) this.note(clip, `wrist ${s} bend (deg)`, Math.round(bend));
    q.set(`upperarm_${s}`, k.upper);
    pos.set(`lowerarm_${s}`, k.mid);
    q.set(`lowerarm_${s}`, new Quaternion().setFromAxisAngle(fore, twist * 0.55).multiply(k.lower));
    set(`hand_${s}`, hand);
    const axis = palm.point.clone().cross(palm.n).normalize();
    FINGERS.forEach((name, i) => {
      const c = Array.isArray(A.curl) ? A.curl[i] : A.curl + i * 0.04;
      let turn = hand.clone().multiply(new Quaternion().setFromAxisAngle(palm.n, -m * (1.5 - i) * A.spread * D));
      [62, 82, 52].forEach((deg, j) => {
        turn = turn.clone().multiply(new Quaternion().setFromAxisAngle(axis, (c * deg - (j === 0 ? 4 : 0)) * D));
        set(`${name}_0${j + 1}_${s}`, turn);
      });
    });
    const along = R(`thumb_02_${s}`).clone().sub(R(`thumb_01_${s}`)).normalize();
    const into = palm.n.clone().multiplyScalar(0.75).addScaledVector(palm.across, -0.65).normalize();
    const hinge = along.cross(into).normalize();
    let turn = hand.clone();
    [26, 34, 40].forEach((deg, j) => {
      turn = turn.clone().multiply(new Quaternion().setFromAxisAngle(hinge, A.thumb * deg * D));
      set(`thumb_0${j + 1}_${s}`, turn);
    });
  }

  /** Two-bone limb. The middle joint goes toward `pole`; `folds` is where the lower part goes at rest when it bends. */
  limb(a, target, [r0, r1, r2], pole, folds, clip, what) {
    const l1 = r1.distanceTo(r0);
    const l2 = r2.distanceTo(r1);
    const dir = target.clone().sub(a);
    const want = dir.length();
    dir.normalize();
    const max = (l1 + l2) * 0.998;
    if (want - max > 0.008) this.note(clip, `${what} out of reach (mm)`, Math.round((want - max) * 1000));
    const d = Math.min(max, Math.max(Math.abs(l1 - l2) + 0.05, want));
    const end = a.clone().addScaledVector(dir, d);
    const side = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
    const c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
    const mid = a.clone().addScaledVector(dir, l1 * c).addScaledVector(side, l1 * Math.sqrt(Math.max(0, 1 - c * c)));
    const u = mid.clone().sub(a).normalize();
    const w = end.clone().sub(mid).normalize();
    const u0 = r1.clone().sub(r0).normalize();
    const w0 = r2.clone().sub(r1).normalize();
    const h0 = u0.clone().cross(folds).normalize();
    const h1 = u.clone().cross(side.negate()).normalize();
    return { mid, end, upper: between(u0, h0, u, h1), lower: between(w0, h0, w, h1) };
  }

  /** Opaque vertices in a solved pose: [x, y, z, index]. */
  skin(pose, filter, { pos, wei } = this.p.opaque) {
    const out = [];
    const t = new Vector3();
    const a = new Vector3();
    for (let i = 0; i < pos.length / 3; i++) {
      if (filter && !filter(wei[i], i)) continue;
      a.set(0, 0, 0);
      let sum = 0;
      for (const [b, w] of wei[i]) {
        a.addScaledVector(t.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).sub(this.rest.get(b)).applyQuaternion(pose.q.get(b)).add(pose.pos.get(b)), w);
        sum += w;
      }
      out.push([a.x / sum, a.y / sum, a.z / sum, i]);
    }
    return out;
  }

  /** Measured on the bare body: a skirt's hem says nothing about where one sits.
   *  How far the hips must move up so that the parts named rest on a surface at height `y`. */
  settle(spec, { y, on = /pelvis|thigh/, press = 0.006, maxZ = 9 }) {
    let shift = 0;
    for (let n = 0; n < 3; n++) {
      const pose = this.solve({ ...spec, hips: [spec.hips[0], spec.hips[1] + shift, spec.hips[2]] }, "settle");
      let low = 9;
      for (const v of this.skin(pose, (w) => w.reduce((s, [b, x]) => s + (on.test(b) ? x : 0), 0) > 0.6, this.p.bare)) if (v[2] < maxZ) low = Math.min(low, v[1]);
      shift += y - press - low;
    }
    for (const k of [...this.warn.keys()]) if (k.startsWith("settle:")) this.warn.delete(k);
    return shift;
  }
}
