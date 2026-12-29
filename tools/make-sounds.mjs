// node tools/make-sounds.mjs : computes every sound of the game into assets/audio. No recordings, no downloads.
import { mkdirSync, writeFileSync } from "node:fs";

const RATE = 44100;
const OUT = "assets/audio";
mkdirSync(OUT, { recursive: true });
let seed = 90210;
const rnd = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};
const noise = () => rnd() * 2 - 1;
const make = (seconds, fn) => {
  const out = new Float32Array(Math.round(seconds * RATE));
  for (let i = 0; i < out.length; i += 1) out[i] = fn(i / RATE, i);
  return out;
};
const add = (to, from, at = 0, gain = 1) => {
  const start = Math.round(at * RATE);
  for (let i = 0; i < from.length && start + i < to.length; i += 1) to[start + i] += from[i] * gain;
  return to;
};
/** Two-pole band-pass over a buffer; `freq` may move with time. */
const band = (input, freq, q) => {
  const out = new Float32Array(input.length);
  let low = 0;
  let mid = 0;
  for (let i = 0; i < input.length; i += 1) {
    const f = 2 * Math.sin((Math.PI * Math.min(9000, typeof freq === "function" ? freq(i / RATE) : freq)) / RATE);
    low += f * mid;
    const high = input[i] - low - mid / q;
    mid += f * high;
    out[i] = mid;
  }
  return out;
};
const env = (t, attack, length, release) => Math.min(1, t / attack) * Math.min(1, Math.max(0, (length - t) / release));
/** Open-air echo off blocks of flats: a few late, dull repeats. */
const estate = (dry, wet = 0.22) => {
  const out = new Float32Array(dry.length + Math.round(0.7 * RATE));
  add(out, dry);
  for (const [at, gain] of [[0.093, 1], [0.151, 0.7], [0.237, 0.55], [0.346, 0.35], [0.47, 0.2]]) add(out, band(dry, 1300, 0.6), at, gain * wet);
  return out;
};
const save = (name, data, peak = 0.89) => {
  let top = 1e-6;
  for (const v of data) top = Math.max(top, Math.abs(v));
  const wav = Buffer.alloc(44 + data.length * 2);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + data.length * 2, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(data.length * 2, 40);
  for (let i = 0; i < data.length; i += 1) wav.writeInt16LE(Math.round((data[i] / top) * peak * 32767), 44 + i * 2);
  writeFileSync(`${OUT}/${name}.wav`, wav);
  console.log(`${name}.wav ${(data.length / RATE).toFixed(2)} s`);
};

/**
 * "ko-EL": a short low note, then a long one that sweeps up and hangs. Nearly a pure whistle with a
 * little second and third harmonic; higher, longer and rougher as the song climbs.
 */
const koel = (step) => {
  const k = (step - 1) / 6;
  const base = 640 * 2 ** (k * 0.62);
  const length = 0.52 + k * 0.08;
  let phase = 0;
  let breath = 0;
  return estate(
    make(length, (t) => {
      const first = t < 0.13;
      const u = first ? t / 0.13 : (t - 0.13) / (length - 0.13);
      const f = first ? base * (0.8 + 0.12 * u) : base * (0.98 + 0.5 * Math.min(1, u * 1.7) ** 0.7 - 0.1 * Math.max(0, u - 0.75) * 4);
      phase += (f * (1 + Math.sin(t * 190) * 0.004 * (1 + k * 3)) * Math.PI * 2) / RATE;
      breath += (noise() - breath) * 0.25;
      const loud = first ? 0.42 * Math.sin(Math.PI * Math.min(1, u * 1.05)) ** 0.6 : env(t - 0.13, 0.035, length - 0.13, 0.12);
      const voice = Math.sin(phase) + (0.16 + k * 0.2) * Math.sin(phase * 2) + (0.05 + k * 0.12) * Math.sin(phase * 3) + breath * (0.03 + k * 0.08);
      return Math.tanh(voice * (1 + k * 0.7)) * loud;
    }),
  );
};
for (let step = 1; step <= 7; step += 1) save(`koel-${step}`, koel(step), 0.5 + step * 0.055);
{
  const full = new Float32Array(Math.round(2.3 * RATE));
  [0, 0.42, 0.8].forEach((at, i) => add(full, koel(7), at, 0.8 + i * 0.1));
  save("koel-full", full, 0.95);
}
{
  let phase = 0;
  save("crack", make(0.36, (t) => {
    const f = 900 - 520 * (t / 0.36) + (t > 0.09 ? noise() * 260 : 0) + Math.sin(t * 260) * 90;
    phase += (f * Math.PI * 2) / RATE;
    return Math.tanh(Math.sin(phase) * 2.2) * env(t, 0.01, 0.36, 0.16);
  }), 0.6);
}
{
  const hen = new Float32Array(Math.round(1.3 * RATE));
  for (let i = 0; i < 7; i += 1) {
    let phase = 0;
    add(hen, make(0.09, (t) => {
      phase += ((1750 + 900 * Math.sin((t / 0.09) * Math.PI)) * Math.PI * 2) / RATE;
      return (Math.sin(phase) + 0.4 * Math.sin(phase * 2)) * env(t, 0.008, 0.09, 0.04);
    }), i * 0.15 + rnd() * 0.012, 0.75 + rnd() * 0.25);
  }
  save("hen", hen, 0.7);
}
{
  let phase = 0;
  save("coo", make(1.15, (t) => {
    const f = 285 + 60 * Math.sin(Math.min(1, t / 0.7) * Math.PI) + 11 * Math.sin(t * 150);
    phase += (f * Math.PI * 2) / RATE;
    return (Math.sin(phase) + 0.25 * Math.sin(phase * 2)) * (0.6 + 0.4 * Math.sin(t * 150)) * env(t, 0.09, 1.15, 0.4) * (t > 0.24 && t < 0.31 ? 0.25 : 1);
  }), 0.55);
}
{
  let phase = 0;
  const raw = make(0.46, (t) => {
    phase += (490 - 120 * t + noise() * 60) / RATE;
    return ((phase % 1) * 2 - 1 + noise() * 0.55) * env(t, 0.025, 0.46, 0.17);
  });
  save("caw", add(band(raw, 1350, 2.2), band(raw, 2500, 3), 0, 0.6), 0.75);
}
for (let i = 1; i <= 3; i += 1) {
  const puff = band(make(0.15, (t) => noise() * Math.sin(Math.min(1, t / 0.15) * Math.PI) ** 2), 330 + i * 60, 0.9);
  save(`flap-${i}`, puff, 0.5);
}
const loop = (data, seconds) => {
  // The tail is folded under the head, so the end runs into the beginning without a click.
  const n = Math.round(seconds * RATE);
  const out = data.slice(0, data.length - n);
  for (let i = 0; i < n; i += 1) {
    const k = i / n;
    out[i] = data[i] * Math.sqrt(k) + data[out.length + i] * Math.sqrt(1 - k);
  }
  return out;
};
save("wind", loop(band(make(7, () => noise()), (t) => 420 + 160 * Math.sin((t / 6) * Math.PI * 4), 0.8), 1), 0.6);
save("whoosh", band(make(0.5, (t) => noise() * Math.sin(Math.min(1, t / 0.5) * Math.PI) ** 2), (t) => 500 + 1900 * Math.sin((t / 0.5) * Math.PI), 1.6), 0.7);
save("slap", add(band(make(0.24, (t) => noise() * Math.exp(-t * 48)), 1250, 0.8), make(0.24, (t) => Math.sin(t * 2 * Math.PI * (150 - 200 * t)) * Math.exp(-t * 30)), 0, 0.7), 0.85);
save("splat", add(band(make(0.3, (t) => noise() * Math.exp(-t * 26)), (t) => 1500 - 3600 * t, 1.4), band(make(0.3, (t) => noise() * Math.exp(-((t - 0.06) ** 2) * 1800)), 700, 3), 0, 0.7), 0.7);
save("peck", make(0.09, (t) => (Math.sin(t * 2 * Math.PI * 2100) + noise() * 0.5) * Math.exp(-t * 90)), 0.5);
{
  const plates = new Float32Array(Math.round(0.9 * RATE));
  for (let i = 0; i < 6; i += 1) {
    const f = 2100 + rnd() * 2400;
    add(plates, make(0.35, (t) => [1, 2.32, 4.25].reduce((s, m, j) => s + Math.sin(t * 2 * Math.PI * f * m) * Math.exp(-t * (16 + j * 12)) / (j + 1), 0)), rnd() * 0.4, 0.4 + rnd() * 0.6);
  }
  save("plates", plates, 0.6);
}
{
  // Points: a small wooden bell. Task done: three of them, rising.
  const bell = (f, d) => make(d, (t) => (Math.sin(t * 2 * Math.PI * f) + 0.35 * Math.sin(t * 2 * Math.PI * f * 3.93) * Math.exp(-t * 22)) * Math.exp(-t * 7) * Math.min(1, t / 0.003));
  save("point", bell(1046.5, 0.5), 0.45);
  const done = new Float32Array(Math.round(1.5 * RATE));
  [659.3, 784, 1046.5, 1318.5].forEach((f, i) => add(done, bell(f, 1), i * 0.11));
  save("done", done, 0.6);
}
{
  // Morning in the estate: far traffic, cicadas that swell, small birds now and then.
  const length = 25;
  const bed = band(make(length, () => noise()), 170, 0.5);
  const cicada = band(make(length, (t) => noise() * (0.5 + 0.5 * Math.sin(t * 2 * Math.PI * 38)) * (0.35 + 0.65 * Math.sin((t / 12) * Math.PI) ** 2)), 5200, 7);
  const all = new Float32Array(bed.length);
  add(all, bed, 0, 0.9);
  add(all, cicada, 0, 0.16);
  for (let i = 0; i < 30; i += 1) {
    const f = 2600 + rnd() * 2300;
    const turn = noise() * 1500;
    let phase = 0;
    const chirp = make(0.07 + rnd() * 0.09, (t) => {
      phase += ((f + turn * Math.sin(t * 40)) * Math.PI * 2) / RATE;
      return Math.sin(phase) * Math.sin(Math.min(1, t / 0.08) * Math.PI);
    });
    const at = rnd() * (length - 1.5);
    const gain = 0.02 + rnd() * 0.06;
    for (let j = 0; j < 1 + rnd() * 4; j += 1) add(all, chirp, at + j * 0.17, gain);
  }
  save("morning", loop(all, 1), 0.4);
}
