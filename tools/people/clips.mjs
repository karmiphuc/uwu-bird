// Every PersonClip as a function of time. Metres and degrees; the person faces +Z, its left is +X.
// Furniture sizes are the ones promised in src/world/layout.ts.
import { Vector3 } from "three";
import { mix, smooth } from "./solve.mjs";

const SEAT = 0.45, TABLE = 0.74, BED = 0.55, APART = 0.26;
const TAU = Math.PI * 2;
const wave = (t, n = 1, ph = 0) => Math.sin(TAU * (t * n + ph));
/** Rises to 1 between a and b, falls back between c and d. */
const bump = (t, a, b, c, d) => smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c)));
const sides = (f) => ({ hand_l: f("l", 1), hand_r: f("r", -1) });
const feet = (f) => ({ foot_l: f("l", 1), foot_r: f("r", -1) });

export function clipsFor(B) {
  const s = B.s;
  const R = (n) => B.rest.get(n);
  const standY = R("pelvis").y + B.sole - 0.012;
  const eyeY = R("eye_l").y;
  const { sh } = B;

  // ---- building blocks
  const hang = (side, m, sway = 0) => ({ space: "hips", dirs: "world", at: [m * (B.hipX + 0.06), B.hangY, 0.035 + sway], point: [m * 0.04, -1, 0.12], palm: [-m, 0, -0.28], elbow: [m * 0.25, 0, -1], curl: 0.3, thumb: 0.25 });
  const onLap = (side, m, f = 0.62) => ({ space: `thigh_${side}`, at: B.lap(side, f), point: [-m * 0.22, -1, 0], palm: [0, 0, -1], elbow: [m * 0.7, -0.3, -0.6], curl: 0.16, thumb: 0.2 });
  const fist = { curl: [0.95, 0.95, 0.97, 1], thumb: 0.95 };
  const stand = { hips: [0, standY, 0], hipsRot: [0, 0, 0], spine: [2, 0, 0], head: [2, 0, 0], ...feet((q, m) => ({ at: [m * 0.115, 0], yaw: 9 })), ...sides(hang) };
  const sit = { hips: [0, 0.55, -0.07], hipsRot: [-10, 0, 0], spine: [14, 0, 0], head: [2, 0, 0], ...feet((q, m) => ({ at: [m * 0.14, 0.36], yaw: 10 })), ...sides(onLap) };
  const atTable = { ...sit, hips: [0, 0.55, -0.03], hipsRot: [4, 0, 0], spine: [16, 0, 0], ...feet((q, m) => ({ at: [m * 0.15, 0.24], yaw: 10 })) };
  const mat = { hips: [0, 0.1, -0.1], hipsRot: [-6, 0, 0], spine: [16, 0, 0], head: [2, 0, 0], ...feet((q, m) => (B.p.gender === "female" ? { at: [m * 0.07, 0.47 * s], yaw: 3, knee: [m * 0.06, 0.5, 1] } : { at: [m * 0.13, 0.44 * s], yaw: 8 })), ...sides((q, m) => onLap(q, m, 0.85)) };
  const crossed = {
    foot_l: { ankle: [-0.1, 0.085, 0.28], toe: [-0.62, -0.12, 0.78], sole: [-0.78, -0.1, -0.62], knee: [1, 0.28, 0.55] },
    foot_r: { ankle: [0.08, 0.075, 0.17], toe: [0.62, -0.12, 0.78], sole: [0.78, -0.1, -0.62], knee: [-1, 0.28, 0.55] },
  };
  const legsInBed = feet((q, m) => ({ ankle: [m * 0.13, BED + 0.075, B.bedHip + (R("thigh_l").y - R("foot_l").y) * 0.985], toe: [m * 0.45, 0.88, 0.2], sole: [-m * 0.05, -0.22, 0.97], knee: [m * 0.35, 1, 0] }));
  const lying = {
    hips: [0, BED + 0.1, B.bedHip], hipsRot: [-90, 0, 0], spine: [5, 0, 0], head: [16, 0, 0], ...legsInBed,
    hand_r: { space: "belly", at: [-0.03, B.navelY + 0.05, B.bellyZ + 0.012], point: [0.95, 0.12, 0.1], palm: [0, 0, -1], elbow: [-1, -0.1, -0.35], curl: 0.2 },
    hand_l: { at: [B.hipX + 0.17, BED + 0.022, B.bedHip + 0.08], point: [0.18, 0, 1], palm: [0, -1, 0], elbow: [1, 0.15, 0], elbowIn: "world", curl: 0.25 },
  };
  const sitInBed = {
    hips: [0, BED + 0.1, B.bedHip], hipsRot: [-14, 0, 0], spine: [18, 0, 0], head: [0, 0, 0], ...legsInBed,
    ...sides((q, m) => ({ at: [m * (B.hipX + 0.13), BED + 0.022, B.bedHip - 0.1], point: [m * 0.6, 0, 0.6], palm: [0, -1, 0], elbow: [m, 0.1, -0.7], elbowIn: "world", curl: 0.1 })),
  };
  const asleep = { lid: 1, brow: 0.1, jaw: 0.1, smile: 0 };
  const cross = { lid: 0.12, brow: -1, browTilt: 9, frown: 1, smile: -0.7 };
  const phone = { point: [0.22, 0.86, 0.38], palm: [0.12, 0.42, -0.9], elbow: [-0.6, -1, -0.25], curl: [0.3, 0.34, 0.38, 0.42], thumb: 0.45 };

  // ---- reactions shared by seated, standing, bed and mat
  const alarm = (m) => ({ space: "chest", at: sh(m * 0.27, 0.05, 0.2), point: [m * 0.25, 0.95, 0.1], palm: [-m * 0.15, 0.05, 1], elbow: [m, -0.8, -0.1], curl: 0.08, spread: 9, thumb: 0 });
  const shock = { lid: -0.35, brow: 1, jaw: 0.75, smile: -0.2 };
  const startle = (calm, o = {}) => ({
    dur: 1.1, loop: false, settle: o.settle,
    keys: [
      [0, calm],
      [0.16, { ...(o.up ?? calm), spine: [(calm.spine[0] ?? 0) * 0.3 - 8, 0, 0], head: [-10, 0, 0], face: shock, ...sides((q, m) => alarm(m)), ...(o.jump ?? {}) }],
      [0.45, { ...(o.up ?? calm), spine: [6, 14, 0], head: [-20, 26, 0], face: { ...shock, jaw: 0.4 }, ...sides((q, m) => alarm(m)) }],
      [1.1, { ...(o.up ?? calm), spine: [6, -6, 0], head: [-22, -12, 0], face: { lid: -0.1, brow: -0.3, browTilt: 4, jaw: 0.12, smile: -0.4 }, ...(o.rest ?? sides((q, m) => ({ ...alarm(m), at: sh(m * 0.25, -0.1, 0.2) }))) }],
    ],
  });
  // Shakes a fist at the sky and shouts.
  const angry = (base, settle) => ({
    dur: 2.4, loop: true, settle,
    spec: (t) => {
      const shout = 0.35 + 0.35 * Math.abs(wave(t, 3)) * (0.6 + 0.4 * wave(t, 1));
      const k = wave(t, 6);
      return {
        ...base, spine: [4 + 2 * wave(t, 3), 8 + 5 * wave(t), 2 * wave(t, 1, 0.2)], head: [-20 + 4 * wave(t, 3, 0.1), -6 + 7 * wave(t), 0], face: { ...cross, jaw: shout },
        hand_r: { space: "chest", at: sh(-0.25, 0.17 + 0.035 * k, 0.21 + 0.05 * k), point: [0.05, 0.93, 0.25], palm: [0.55, -0.1, 0.8], elbow: [-0.8, -1, 0.1], ...fist },
      };
    },
  });
  const ears = (base, settle) => ({
    dur: 2.4, loop: true, settle,
    spec: (t) => ({
      ...base, spine: [16 + 1.5 * wave(t, 2), 0, 3 * wave(t)], head: [12 + 3 * wave(t, 2), 9 * wave(t), 0], face: { lid: 0.82, brow: -0.9, browTilt: 6, frown: 1, jaw: 0.12 + 0.08 * wave(t, 2), smile: -0.8 },
      ...sides((q, m) => ({ space: "head", at: [B.ear[q][0] + m * 0.006, B.ear[q][1], B.ear[q][2] + 0.005], point: [m * 0.06, 0.82, -0.55], palm: [-m, 0.06, 0], elbow: [m, -0.55, 0.35], curl: 0.12, thumb: 0.1, shrug: 8 })),
    }),
  });

  // ---- lovers: the pair's middle is APART to one side, the lips meet there
  const lean = (m, base, height, settle, free, near) => {
    const apart = { ...base, spine: [10, -m * 8, 0], head: [2, -m * 22, 0], face: { smile: 0.55, lid: 0.12, brow: 0.2 } };
    const towards = (x) => ({
      ...base, ...(x[3] > 0 ? feet((q) => ({ ...base[`foot_${q}`], pitch: x[3] * 430 })) : {}), hips: [base.hips[0], base.hips[1] + x[3], base.hips[2]], hipsRot: [base.hipsRot[0], -m * near.hips, 0],
      spine: [near.pitch + x[0], -m * near.spine, m * x[1]], head: [x[2], -m * near.head, 14], face: { smile: 0.3, lid: 0.96, brow: 0.15 }, ...near.hands,
    });
    return {
      dur: 1, loop: false, settle, base: apart,
      make: (shift) => {
        const lift = (o) => ({ ...o, hips: [o.hips[0], o.hips[1] + shift, o.hips[2]] });
        const x = meet(B, (p) => lift(towards(p)), free, [-m * (APART - 0.004), height, near.z]);
        // Hands are given in different frames at the two ends: compare them where they really are.
        const end = B.handsInWorld(lift(towards(x))), start = B.handsInWorld(lift(apart));
        const round = near.round ?? 0.13;
        return (t) => {
          const o = mix(start, end, smooth(t)), out = round * Math.sin(Math.PI * smooth(t));
          for (const h of ["hand_l", "hand_r"]) o[h] = { ...o[h], at: [o[h].at[0], o[h].at[1], o[h].at[2] + out] };
          return { ...o, face: { ...o.face, lid: mix(0.12, 0.96, smooth((t - 0.55) / 0.35)) } };
        };
      },
    };
  };
  const bothWays = (name, make) => ({ [`${name}_l`]: make(1, "r", "l"), [`${name}_r`]: make(-1, "l", "r") });
  const free = (knees) => [{ step: 1, give: 20, min: -30, max: 40 }, { step: 1, give: 20, min: -35, max: 35 }, { step: 1, give: 9, min: -25, max: 25 }, { step: 0.005, give: knees ? 0.05 : 1e-6, min: knees ? -0.16 : 0, max: knees ? 0.055 : 0 }];
  // Inner hand to the partner's arm, outer hand to the partner's shoulder.
  const hold = (m, inner, outer, y, z) => ({
    [`hand_${inner}`]: { at: [-m * 0.36, y - 0.36 * s, z + 0.1], point: [-m * 0.75, 0.15, 0.55], palm: [-m * 0.3, -0.9, 0.1], elbow: [m * 0.2, -1, -0.3], curl: 0.3 },
    [`hand_${outer}`]: { at: [-m * 0.37, y - 0.17 * s, z + 0.12], point: [-m * 0.8, 0.45, -0.3], palm: [-m * 0.45, -0.2, -0.85], elbow: [m * 0.3, -0.8, 0.7], curl: 0.22 },
  });

  // On the mat: one hand on the ground behind, the other arm draped over the knee.
  const onMat = (m, inner, outer) => ({
    [`hand_${inner}`]: { at: [-m * 0.13, 0.026, -0.4], bend: 86, point: [-m * 0.35, 0.03, -1], palm: [0, -1, 0], elbow: [-m * 0.3, 0.1, -1], elbowIn: "world", curl: 0.08 },
    [`hand_${outer}`]: { space: `calf_${outer}`, dirs: "world", at: [R(`calf_${outer}`).x, R(`calf_${outer}`).y + 0.07, R(`calf_${outer}`).z + 0.12], point: [-m * 0.15, -0.6, 0.78], palm: [0, -0.78, -0.62], elbow: [m, 0.02, -0.35], elbowIn: "world", curl: 0.3 },
  });

  const spoon = (t) => {
    const up = bump(t, 0.2, 0.42, 0.52, 0.74);
    return { up, open: bump(t, 0.34, 0.43, 0.47, 0.54) };
  };

  return {
    sleep_bed: { dur: 5, loop: true, fps: 8, settle: { y: BED, on: /pelvis|spine/ }, spec: (t) => ({ ...lying, spine: [5 + 1.6 * wave(t), 0, 0], head: [16 - 1.2 * wave(t), 14, 0], face: { ...asleep, jaw: 0.22 + 0.14 * wave(t) } }) },
    sleep_bench: { dur: 5, loop: true, fps: 8, settle: { y: SEAT, maxZ: 0.2 }, spec: (t) => ({
      ...sit, hips: [0, 0.55, 0.0], hipsRot: [-26, 0, 0], spine: [14 - 2 * wave(t), 0, 4], head: [-20 + 2 * wave(t), 10, 10], face: { ...asleep, jaw: 0.34 + 0.2 * wave(t) }, ...feet((q, m) => ({ at: [m * 0.19, 0.5], yaw: 20 })),
      ...sides((q, m) => ({ space: "belly", at: [-m * 0.02, B.navelY + (m > 0 ? 0.075 : 0.02), B.bellyZ + (m > 0 ? 0.036 : 0.01)], point: [-m, m > 0 ? 0.12 : -0.05, 0.05], palm: [0, 0, -1], elbow: [m, -0.4, -0.35], curl: 0.24 })),
    }) },
    sit_idle: { dur: 6, loop: true, fps: 8, settle: { y: SEAT, maxZ: 0.2 }, spec: (t) => ({ ...sit, spine: [14 + wave(t, 2), 3 * wave(t), 0], head: [1, 13 * wave(t), 1.5 * wave(t, 1, 0.2)], face: { smile: 0.15, lid: blink(t, [0.2, 0.7]) } }) },
    sit_read: { dur: 6, loop: true, fps: 8, settle: { y: SEAT, maxZ: 0.2 }, prop: ["paper", "r"], spec: (t) => ({
      ...sit, spine: [16 + wave(t, 2), 0, 0], head: [22, 4 * wave(t), 0], face: { eyes: [7 * wave(t, 3), 10], lid: 0.24 },
      ...sides((q, m) => ({ space: "chest", at: sh(m * 0.2, -0.31, 0.24), point: [-m * 0.15, 0.72, 0.68], palm: [-m * 0.86, 0.2, -0.4], elbow: [m * 0.8, -1, -0.2], curl: 0.45, thumb: 0.5 })),
    }) },
    sit_phone: { dur: 5, loop: true, fps: 8, settle: { y: SEAT, maxZ: 0.2 }, prop: ["phone", "r"], spec: (t) => ({ ...sit, spine: [24 + wave(t), 0, 0], head: [24, 0, 2], face: { eyes: [0, 12], lid: 0.28, smile: 0.2 }, hand_r: { space: "chest", at: sh(-0.05, -0.27 + 0.004 * wave(t), 0.22), ...phone, thumb: 0.45 + 0.25 * Math.max(0, wave(t, 5)) } }) },
    sit_eat: { dur: 4, loop: true, fps: 12, settle: { y: SEAT, maxZ: 0.2 }, prop: ["spoon", "r"], spec: (t) => {
      const { up, open } = spoon(t);
      const bowl = { at: [-0.1, TABLE + 0.13, 0.33 + 0.01 * wave(t, 3)], point: [0.72, -0.3, 0.6], palm: [0.5, -0.5, -0.7], elbow: [-1, -0.5, 0], elbowIn: "world" };
      const lips = { at: [-0.12, B.eatY, B.eatZ + 0.05], point: [0.88, 0.25, -0.1], palm: [0.05, -0.25, -0.95], elbow: [-1, -0.75, 0.1], elbowIn: "world" };
      return { ...atTable, spine: [18 + 6 * up, 0, 0], head: [16 - 8 * up, 0, 0], face: { jaw: 0.42 * open + 0.09 * bump(t, 0.6, 0.66, 0.95, 1) * (1 + wave(t, 9)), lid: 0.22, eyes: [0, 8] }, hand_r: { ...mix(bowl, lips, up), curl: [0.62, 0.7, 0.8, 0.85], thumb: 0.75 }, hand_l: { at: [0.19, TABLE + 0.022, 0.33], point: [-0.75, 0, 0.65], palm: [0, -1, 0], elbow: [1, -0.4, -0.2], elbowIn: "world", curl: 0.18 } };
    } },
    sit_study: { dur: 5, loop: true, fps: 12, settle: { y: SEAT, maxZ: 0.2 }, prop: ["pen", "r"], spec: (t) => ({
      ...atTable, spine: [24 + wave(t), 0, 0], head: [24, 5 * wave(t), 0], face: { eyes: [6 * wave(t, 2), 12], lid: 0.28, brow: -0.25 },
      hand_r: { at: [-0.1 + 0.035 * wave(t) + 0.004 * wave(t, 14), TABLE + 0.045, 0.36 + 0.005 * wave(t, 17)], point: [0.42, -0.32, 0.85], palm: [0.72, -0.65, -0.1], elbow: [-1, -0.4, -0.2], elbowIn: "world", curl: [0.55, 0.62, 0.75, 0.8], thumb: 0.6 },
      hand_l: { at: [0.17, TABLE + 0.022, 0.37], point: [-0.6, 0, 0.8], palm: [0, -1, 0], elbow: [1, -0.4, -0.2], elbowIn: "world", curl: 0.12 },
    }) },
    sit_chess: { dur: 8, loop: true, fps: 10, settle: { y: SEAT, maxZ: 0.2 }, spec: (t) => {
      const go = bump(t, 0.56, 0.68, 0.76, 0.9);
      const chin = { at: [-0.012, B.chinY, B.chinZ], point: [0.45, 0.75, -0.2], palm: [0.1, 0.35, -0.9], elbow: [-0.9, -1, 0.3], elbowIn: "world", curl: 0.72, thumb: 0.35 };
      const board = { at: [-0.07, TABLE + 0.1, 0.5], point: [0.25, -0.62, 0.75], palm: [0.15, -0.75, -0.6], elbow: [-1, -0.3, 0], elbowIn: "world", curl: 0.42, thumb: 0.5 };
      return { ...atTable, spine: [24 + 4 * go, -6 * go, 0], head: [18, 5 * wave(t), 0], face: { eyes: [6 * wave(t, 2), 10], lid: 0.2, brow: -0.4 }, hand_r: mix(chin, board, go), hand_l: { at: [0.17, TABLE + 0.022, 0.32], point: [-0.8, 0, 0.6], palm: [0, -1, 0], elbow: [1, -0.4, -0.2], elbowIn: "world", curl: 0.2 } };
    } },
    zen: { dur: 7, loop: true, fps: 8, settle: { y: 0 }, spec: (t) => ({ ...mat, ...crossed, hips: [0, 0.1, -0.06], hipsRot: [4, 0, 0], spine: [-4 - 2 * wave(t), 0, 0], head: [6 + wave(t), 0, 0], face: { lid: 1, smile: 0.25 }, ...sides((q, m) => ({ space: `calf_${q}`, dirs: "world", at: B.kneeTop(q), point: [m * 0.35, -0.15, 0.95], palm: [0, 1, 0.1], elbow: [m, -0.6, -0.4], curl: [0.55, 0.2, 0.22, 0.25], thumb: 0.6 })) }) },
    taichi: { dur: 12, loop: true, fps: 10, spec: (t) => {
      const x = 0.11 * wave(t);
      return { ...stand, hips: [x, standY - 0.13, 0], spine: [3, 22 * wave(t), 0], head: [3, 14 * wave(t), 0], face: { smile: 0.1, lid: 0.2 }, ...feet((q, m) => ({ at: [m * 0.27, 0], yaw: 14, knee: [m * 0.42, 0, 1] })), ...sides((q, m) => { const a = TAU * t + (m > 0 ? 0 : Math.PI); return { space: "chest", at: sh(m * 0.13 + 0.17 * Math.sin(a), -0.24 + 0.21 * Math.cos(a), 0.3), point: [-m * 0.72, 0.42 * Math.cos(a), 0.5], palm: [-m * 0.35, -0.15 - 0.35 * Math.cos(a), -0.8], elbow: [m, -0.75, 0], curl: 0.14 }; }) };
    } },
    stand_idle: { dur: 6, loop: true, fps: 8, spec: (t) => ({ ...stand, hips: [0.022 * wave(t), standY - 0.004, 0], hipsRot: [0, 0, 1.6 * wave(t)], spine: [2 + 0.8 * wave(t, 2), 0, -2 * wave(t)], head: [1, 14 * wave(t, 1, 0.1), 0], face: { smile: 0.12, lid: blink(t, [0.3, 0.8]) } }) },
    stand_phone: { dur: 5, loop: true, fps: 8, prop: ["phone", "r"], spec: (t) => ({ ...stand, hips: [0.012 * wave(t), standY, 0], spine: [6 + 0.8 * wave(t), 0, 0], head: [22, 0, 0], face: { eyes: [0, 12], lid: 0.28, smile: 0.15 }, hand_r: { space: "chest", at: sh(-0.05, -0.2 + 0.003 * wave(t), 0.23), ...phone, thumb: 0.45 + 0.25 * Math.max(0, wave(t, 5)) } }) },
    stand_camera: { dur: 4, loop: true, fps: 8, prop: ["camera", "r"], spec: (t) => ({ ...stand, hips: [0.01 * wave(t), standY - 0.01, 0], spine: [5 + 0.6 * wave(t), 0, 0], head: [3, 0, 0], face: { lid: 0.2, brow: -0.2 },
      hand_r: { space: "head", at: [-0.075, eyeY - 0.03, B.mouth[2] + 0.055], point: [0.3, 0.62, 0.72], palm: [0.95, 0, -0.25], elbow: [-0.9, -1, 0], curl: 0.5, thumb: 0.45 },
      hand_l: { space: "head", at: [0.045, eyeY - 0.075, B.mouth[2] + 0.095], point: [-0.42, 0.2, 0.88], palm: [-0.35, 0.92, 0], elbow: [0.7, -1, 0], curl: 0.4, thumb: 0.4 } }) },
    startle_sit: startle(sit, { settle: { y: SEAT, maxZ: 0.2 } }),
    startle_stand: startle(stand, { jump: { hips: [0, standY - 0.03, -0.03] } }),
    startle_bed: startle(lying, { settle: { y: BED, on: /pelvis/ }, up: sitInBed }),
    startle_mat: startle(mat, { settle: { y: 0 } }),
    angry_sit: angry(sit, { y: SEAT, maxZ: 0.2 }),
    angry_stand: angry({ ...stand, hand_l: { space: "hips", at: [B.hipX + 0.03, R("pelvis").y + 0.1 * s, 0.0], point: [-0.35, -0.35, 0.85], palm: [-0.9, 0, -0.35], elbow: [1, 0, -0.55], curl: 0.3 } }),
    angry_bed: angry(sitInBed, { y: BED, on: /pelvis/ }),
    angry_mat: angry(mat, { y: 0 }),
    cover_ears_sit: ears(sit, { y: SEAT, maxZ: 0.2 }),
    cover_ears_stand: ears(stand),
    throw_stand: { dur: 1.2, loop: false, keys: [
      [0, stand],
      [0.26, { ...stand, hips: [-0.03, standY - 0.03, -0.05], spine: [-8, -34, 0], head: [-16, 26, 0], face: { ...cross, jaw: 0.2 }, foot_l: { at: [0.13, 0.16], yaw: 4 }, foot_r: { at: [-0.13, -0.12], yaw: 30 }, hand_r: { space: "chest", at: sh(-0.33, 0.2, -0.16), point: [-0.1, 0.8, -0.6], palm: [0.1, 0.6, 0.8], elbow: [-1, 0.1, -0.2], curl: 0.6 }, hand_l: { space: "chest", at: sh(0.2, 0.02, 0.42), point: [0, 0.35, 0.95], palm: [-0.4, -0.9, 0.3], elbow: [1, -0.6, 0], curl: 0.15 } }],
      [0.45, { ...stand, hips: [0.01, standY - 0.04, 0.07], spine: [6, 14, 0], head: [-18, -8, 0], face: { ...cross, jaw: 0.6 }, foot_l: { at: [0.13, 0.16], yaw: 4 }, foot_r: { at: [-0.13, -0.12], yaw: 30, pitch: 14 }, hand_r: { space: "chest", at: sh(-0.17, 0.3, 0.42), point: [0, 0.75, 0.66], palm: [0.1, -0.62, 0.75], elbow: [-1, -0.2, 0], curl: 0.15 }, hand_l: { space: "chest", at: sh(0.24, -0.25, 0.15), point: [0, 0.1, 1], palm: [-0.9, -0.3, 0], elbow: [1, -0.6, -0.5], curl: 0.3 } }],
      [0.68, { ...stand, hips: [0.02, standY - 0.05, 0.09], spine: [18, 26, 0], head: [-26, -20, 0], face: { ...cross, jaw: 0.5 }, foot_l: { at: [0.13, 0.16], yaw: 4 }, foot_r: { at: [-0.13, -0.12], yaw: 30, pitch: 18 }, hand_r: { space: "chest", at: sh(0.06, -0.24, 0.4), point: [0.35, -0.35, 0.85], palm: [0.1, -0.9, -0.35], elbow: [-1, -0.3, 0], curl: 0.2 } }],
      [1.2, { ...stand, head: [-14, 0, 0], face: { ...cross, jaw: 0.1 } }],
    ] },
    film_bird: { dur: 4, loop: false, fps: 12, prop: ["phone", "r"], spec: (t) => {
      const up = smooth(t / 0.14), hold = Math.max(0, t - 0.14);
      const a = { ...stand, hand_r: { space: "chest", at: sh(-0.05, -0.2, 0.23), ...phone } };
      const b = { ...stand, spine: [-3, 10 * wave(hold), 0], head: [-20, 5 * wave(hold), 0], face: { lid: -0.05, brow: 0.6, smile: 0.5, jaw: 0.08 }, hand_r: { space: "chest", at: sh(-0.07, 0.13, 0.36), ...phone, point: [0.15, 0.93, -0.3], palm: [0.1, -0.28, -0.95] }, hand_l: { space: "chest", at: sh(0.02, 0.08, 0.355), point: [-0.3, 0.9, -0.2], palm: [-0.7, -0.1, -0.7], elbow: [0.8, -1, 0], curl: 0.35, thumb: 0.4 } };
      return mix(a, b, up);
    } },
    ...bothWays("lean_bench", (m, i, o) => lean(m, sit, 1.08, { y: SEAT, maxZ: 0.2 }, free(false), { hips: 12, spine: 34, head: 34, pitch: 14, z: 0.06, hands: hold(m, i, o, 1.0, 0.06) })),
    ...bothWays("lean_mat", (m, i, o) => lean(m, { ...mat, ...onMat(m, i, o) }, 0.63, { y: 0 }, free(false), { hips: 10, spine: 34, head: 36, pitch: 14, z: 0.06, round: 0, hands: onMat(m, i, o) })),
    ...bothWays("lean_stand", (m, i, o) => lean(m, { ...stand, ...feet((q, n) => ({ at: [n * 0.1, n * m * 0.05], yaw: 8 - n * m * 24 })) }, 1.475, undefined, free(true), { hips: 34, spine: 24, head: 24, pitch: 4, z: 0.05, hands: hold(m, i, o, 1.42, 0.05) })),
  };
}
const blink = (t, at) => at.reduce((a, x) => Math.max(a, bump(t, x, x + 0.012, x + 0.014, x + 0.03)), 0.08);

/** Finds the bend that brings the lips to `goal`: damped least squares over a few free numbers. */
function meet(B, make, free, goal) {
  const x = free.map(() => 0);
  const target = new Vector3(...goal);
  const lips = new Vector3(...B.mouth).sub(B.rest.get("head"));
  const miss = (p) => { const o = B.solve(make(p), "meet"); return lips.clone().applyQuaternion(o.q.get("head")).add(o.pos.get("head")).sub(target).toArray(); };
  let e = miss(x);
  for (let n = 0; n < 40 && Math.hypot(...e) > 0.001; n++) {
    const J = free.map((f, i) => { const p = x.slice(); p[i] += f.step; return miss(p).map((v, a) => (v - e[a]) / f.step); });
    // y = (J G J^T + k)^-1 e, solved by elimination
    const M = [0, 1, 2].map((r) => [...[0, 1, 2].map((c) => J.reduce((q, j, i) => q + j[r] * j[c] * free[i].give ** 2, r === c ? 1e-5 : 0)), e[r]]);
    for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) if (q !== r) { const f = M[q][r] / M[r][r]; for (let c = r; c < 4; c++) M[q][c] -= f * M[r][c]; }
    const y = M.map((row, r) => row[3] / row[r]);
    free.forEach((f, i) => { x[i] = Math.min(f.max, Math.max(f.min, x[i] - 0.7 * f.give ** 2 * J[i].reduce((q, v, a) => q + v * y[a], 0))); });
    e = miss(x);
  }
  for (const k of [...B.warn.keys()]) if (k.startsWith("meet:")) B.warn.delete(k);
  if (Math.hypot(...e) > 0.008) B.note("kiss", `lips miss [${goal.map((v) => v.toFixed(2))}] by (mm)`, Math.round(Math.hypot(...e) * 1000));
  return x;
}
