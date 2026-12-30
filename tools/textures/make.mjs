// Paints the city's own textures into assets/city/ and copies the bundled photo textures it uses.
// node tools/textures/make.mjs [name ...]     (no name = all; about ten seconds)
// Uses the sharp that the asset compiler already installed; no new package. Same seed, same picture.
import { copyFileSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const store = readdirSync("node_modules/.pnpm").find((d) => d.startsWith("sharp@"));
const sharp = createRequire(import.meta.url)(resolve(`node_modules/.pnpm/${store}/node_modules/sharp`));
const OUT = "assets/city";
const KIT = "node_modules/create-threenative/template-assets/assets";
mkdirSync(OUT, { recursive: true });

let seed = 1;
const reseed = (n) => {
  seed = n >>> 0;
};
const rnd = () => {
  seed = (seed + 0x6d2b79f5) >>> 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const range = (a, b) => a + (b - a) * rnd();
const pick = (list) => list[Math.floor(rnd() * list.length)];
const f = (n) => n.toFixed(1);
const svg = (w, h, body, defs = "") =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs}</defs>${body}</svg>`);
const esc = (s) => s.replace(/&/g, "&amp;");

/** Periodic value noise in 0..1, `k` cells across a tile of n texels. */
function noiseTile(n, octaves, s = 7) {
  const out = new Float32Array(n * n);
  let total = 0;
  for (const [k, w] of octaves) {
    total += w;
    reseed(s * 1013 + k * 31);
    const lat = Float32Array.from({ length: k * k }, rnd);
    for (let y = 0; y < n; y += 1)
      for (let x = 0; x < n; x += 1) {
        const u = (x / n) * k;
        const v = (y / n) * k;
        const i = Math.floor(u);
        const j = Math.floor(v);
        const a = (u - i) ** 2 * (3 - 2 * (u - i));
        const b = (v - j) ** 2 * (3 - 2 * (v - j));
        const h = (p, q) => lat[(q % k) * k + (p % k)];
        out[y * n + x] +=
          w * ((h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b);
      }
  }
  return out.map((v) => v / total);
}
const saveRaw = (data, n, name, channels = 3) =>
  sharp(Buffer.from(data), { raw: { width: n, height: n, channels } }).webp({ quality: 90 }).toFile(`${OUT}/${name}.webp`);

/** Cut-out art: transparent texels take the mean leaf colour, so mip levels never go dark at the rim. */
async function saveCutout(buffer, name) {
  const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let r = 0;
  let g = 0;
  let b = 0;
  let c = 0;
  for (let i = 0; i < data.length; i += 4)
    if (data[i + 3] > 200) {
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
      c += 1;
    }
  for (let i = 0; i < data.length; i += 4)
    if (data[i + 3] < 128) {
      data[i] = r / c;
      data[i + 1] = g / c;
      data[i + 2] = b / c;
    }
  await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toFile(`${OUT}/${name}.png`);
}

const hsl = (h, s, l) => `hsl(${f(h)},${f(s)}%,${f(l)}%)`;
/** One pointed leaf from (x, y) at an angle in degrees. */
function leaf(x, y, angle, length, width, fill, vein = "rgba(225,235,150,.35)") {
  const w = width / 2;
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(angle)})"><path d="M0 0C${f(length * 0.2)} ${f(-w * 1.25)} ${f(length * 0.65)} ${f(-w * 1.15)} ${f(length)} 0C${f(length * 0.65)} ${f(w * 1.15)} ${f(length * 0.2)} ${f(w * 1.25)} 0 0Z" fill="${fill}"/><path d="M0 0L${f(length * 0.94)} 0" stroke="${vein}" stroke-width="${f(Math.max(0.8, width * 0.06))}" fill="none"/></g>`;
}

/** A far crown is a leaf picture made tiny: single leaves melt into one flat green. Heads of leaves in the light, others
 * in the shade and gaps between them are large enough to be left. Gives the light at a point, 0 for a gap. */
function heads(n, s, gap) {
  const noise = noiseTile(n, [[11, 0.6], [22, 0.4]], s);
  const at = (v) => Math.min(n - 1, Math.max(0, Math.round(v)));
  return (x, y) => {
    const v = noise[at(y) * n + at(x)];
    return v < gap ? 0 : Math.min(1.45, Math.max(0.4, 1 + (v - 0.55) * 4.2));
  };
}

const jobs = {
  async copies() {
    for (const name of [
      "bay-ground", "bay-metal", "bay-pavement", "bay-pavement-normal", "bay-plaster", "bay-plaster-normal", "bay-wood",
      "bay-wood-normal", "tex-bark", "tex-bark-normal", "tex-grass", "tex-planks", "tex-planks-normal",
      "tex-roof-tiles", "tex-roof-tiles-normal", "tex-stone-wall", "tex-stone-wall-normal",
    ])
      copyFileSync(`${KIT}/${name}.webp`, `${OUT}/${name}.webp`);
    copyFileSync(`${KIT}/bay-PROVENANCE.md`, `${OUT}/bay-PROVENANCE.md`);
    copyFileSync(`${KIT}/tex-PROVENANCE.md`, `${OUT}/tex-PROVENANCE.md`);
  },

  /** Rain tree: feathery twice-divided leaves on forking twigs. */
  async "leaf-rain"() {
    const n = 1024;
    const light = heads(n, 7, 0.3);
    reseed(11);
    let twigs = "";
    let leaves = "";
    const frond = (x, y, angle, length) => {
      const a = (angle * Math.PI) / 180;
      twigs += `<path d="M${f(x)} ${f(y)}l${f(Math.cos(a) * length)} ${f(Math.sin(a) * length)}" stroke="#5d6a2c" stroke-width="3"/>`;
      const pairs = 13;
      for (let i = 1; i <= pairs; i += 1) {
        const t = i / pairs;
        const size = (18 + 13 * Math.sin(t * 2.4)) * range(0.85, 1.15);
        for (const side of [-1, 1]) {
          const [u, v, turn] = [x + Math.cos(a) * length * t, y + Math.sin(a) * length * t, angle + side * range(48, 68)];
          const [color, bright] = [[range(78, 98), range(46, 62), range(24, 40)], light(u, v)];
          if (bright > 0) leaves += leaf(u, v, turn, size, size * 0.52, hsl(color[0], color[1], color[2] * bright));
        }
      }
    };
    for (let k = 0; k < 7; k += 1) {
      const base = -90 + (k - 3) * 25 + range(-6, 6);
      const a = (base * Math.PI) / 180;
      const reach = range(300, 430);
      twigs += `<path d="M512 960Q${f(512 + Math.cos(a) * reach * 0.5)} ${f(900 + Math.sin(a) * reach * 0.6)} ${f(512 + Math.cos(a) * reach)} ${f(930 + Math.sin(a) * reach)}" stroke="#57452f" stroke-width="7" fill="none"/>`;
      for (let i = 1; i <= 8; i += 1) {
        const t = i / 8;
        const x = 512 + Math.cos(a) * reach * t;
        const y = 935 + Math.sin(a) * reach * t;
        frond(x, y, base + range(-12, 12) + (i % 2 ? 42 : -42), range(130, 210));
        if (i === 8) frond(x, y, base, range(200, 260));
      }
    }
    await saveCutout(svg(n, n, `<g fill="none">${twigs}</g>${leaves}`), "leaf-rain");
  },

  /** Angsana and hedge plants: a spray of broad glossy leaves. */
  async "leaf-broad"() {
    const n = 1024;
    const light = heads(n, 9, 0.36);
    reseed(23);
    let twigs = "";
    let leaves = "";
    // Small leaves on side twigs in loose heads, with holes for the sky between the heads.
    for (let k = 0; k < 13; k += 1) {
      const base = -90 + (k - 6) * 15 + range(-5, 5);
      const a = (base * Math.PI) / 180;
      const reach = range(520, 860) * (1 - Math.abs(k - 6) * 0.05);
      twigs += `<path d="M512 985L${f(512 + Math.cos(a) * reach)} ${f(985 + Math.sin(a) * reach)}" stroke="#5b4a30" stroke-width="4"/>`;
      for (let i = 2; i <= 14; i += 1) {
        const t = i / 14;
        const [x, y] = [512 + Math.cos(a) * reach * t, 985 + Math.sin(a) * reach * t];
        const turn = base + (i === 14 ? 0 : (i % 2 ? 1 : -1) * range(28, 60));
        const b = (turn * Math.PI) / 180;
        const long = range(70, 135);
        twigs += `<path d="M${f(x)} ${f(y)}l${f(Math.cos(b) * long)} ${f(Math.sin(b) * long)}" stroke="#5b4a30" stroke-width="2.5"/>`;
        for (let m = 1; m <= 8; m += 1) {
          const size = range(30, 46);
          const [u, v] = [x + Math.cos(b) * long * (m / 8), y + Math.sin(b) * long * (m / 8)];
          const lean = turn + (m === 8 ? 0 : (m % 2 ? 1 : -1) * range(30, 70));
          const [color, bright] = [[range(80, 106), range(38, 56), range(20, 38)], light(u, v)];
          if (bright > 0) leaves += leaf(u, v, lean, size, size * 0.56, hsl(color[0], color[1], color[2] * bright));
        }
      }
    }
    await saveCutout(svg(n, n, twigs + leaves), "leaf-broad");
  },

  /** One palm frond along the texture's length: stalk at the left, tip at the right. */
  async "leaf-palm"() {
    reseed(31);
    let body = "";
    for (let i = 0; i < 74; i += 1) {
      const t = i / 74;
      const x = 40 + t * 930;
      const length = 122 * Math.min(1, 0.45 + t * 2.4) * (1 - Math.max(0, t - 0.72) * 2.1);
      for (const side of [-1, 1])
        body += leaf(x, 128, side * range(34, 50) * (1 - t * 0.45), length * range(1.05, 1.25), 11.5, hsl(range(76, 100), range(38, 56), range(25, 42)));
    }
    body += `<path d="M0 128L1000 128" stroke="#8d9447" stroke-width="7"/>`;
    await saveCutout(svg(1024, 256, body), "leaf-palm");
  },

  /** Frangipani: a rosette of long leaves with white and yellow flowers. */
  async "leaf-frangipani"() {
    reseed(41);
    let body = "";
    for (let i = 0; i < 17; i += 1) {
      const angle = i * 137.5;
      const size = range(170, 240);
      body += leaf(256, 256, angle, size, size * 0.3, hsl(range(92, 112), range(38, 52), range(22, 36)));
    }
    for (const [cx, cy, s] of [[230, 236, 40], [292, 262, 36], [252, 300, 38], [300, 208, 32]])
      for (let p = 0; p < 5; p += 1)
        body += `<ellipse cx="${s * 0.62}" cy="0" rx="${s * 0.62}" ry="${s * 0.36}" fill="url(#p)" transform="translate(${cx} ${cy}) rotate(${p * 72 + s})"/>`;
    const defs = `<radialGradient id="p" cx="0" cy=".5" r="1"><stop offset="0" stop-color="#f7b52c"/><stop offset=".45" stop-color="#fff3c9"/><stop offset="1" stop-color="#fffdf6"/></radialGradient>`;
    await saveCutout(svg(512, 512, body, defs), "leaf-frangipani");
  },

  /** 8 x 4 windows seen from outside in the morning: curtains, blinds, dark rooms. */
  async windows() {
    reseed(51);
    const colours = ["#d9cbb0", "#b9c9d6", "#d9a9a0", "#a8bf9b", "#e8e0d2", "#8b9fc0", "#caa66a", "#b98fb0", "#e6d9a8", "#7fa3a0"];
    let body = "";
    let defs = `<linearGradient id="room" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2d2d"/><stop offset=".6" stop-color="#1b1c1d"/><stop offset="1" stop-color="#101112"/></linearGradient>`;
    for (let row = 0; row < 4; row += 1)
      for (let col = 0; col < 8; col += 1) {
        const x = col * 256;
        const y = row * 256;
        let cell = `<rect width="256" height="256" fill="url(#room)"/>`;
        const kind = (row * 8 + col) % 8;
        if (kind === 3 || kind === 6) {
          const c = pick(["#e4dfd2", "#cfc8b4", "#c4ccd0"]);
          const drop = kind === 3 ? 256 : range(90, 180);
          for (let s = 0; s < drop; s += 9) cell += `<rect y="${f(s)}" width="256" height="7" fill="${c}"/><rect y="${f(s + 5.4)}" width="256" height="1.8" fill="#8f897b"/>`;
          cell += `<path d="M60 0V${f(drop)}M196 0V${f(drop)}" stroke="#a39c8a" stroke-width="2"/>`;
        } else {
          const c = pick(colours);
          const patterned = rnd() < 0.4;
          const open = kind === 1 || kind === 5 ? range(60, 130) : range(0, 26);
          cell += `<rect x="150" y="150" width="70" height="106" fill="#3a3026" opacity=".7"/><rect x="40" y="60" width="50" height="38" fill="#4a4a44" opacity=".6"/>`;
          for (const side of [0, 1]) {
            const w = (256 - open) / 2;
            const x0 = side ? 256 - w : 0;
            const folds = Math.max(3, Math.round(w / 17));
            for (let k = 0; k < folds; k += 1) {
              const fw = w / folds;
              cell += `<rect x="${f(x0 + k * fw)}" width="${f(fw + 0.6)}" height="256" fill="${c}"/><rect x="${f(x0 + k * fw)}" width="${f(fw * 0.42)}" height="256" fill="#000" opacity="${f(range(0.18, 0.4))}"/><rect x="${f(x0 + (k + 0.66) * fw)}" width="${f(fw * 0.22)}" height="256" fill="#fff" opacity=".2"/>`;
            }
            if (patterned)
              for (let q = 0; q < 26; q += 1)
                cell += `<circle cx="${f(x0 + range(6, w - 6))}" cy="${f(range(6, 250))}" r="${f(range(4, 8))}" fill="${pick(colours)}" opacity=".75"/>`;
          }
          cell += `<rect width="256" height="9" fill="#cfc9ba"/>`;
        }
        // Glass: a soft shade from the reveal above, a pale sheen of sky.
        cell += `<rect width="256" height="256" fill="url(#shade)"/>`;
        body += `<svg x="${x}" y="${y}" width="256" height="256" viewBox="0 0 256 256">${cell}</svg>`;
      }
    defs += `<linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset=".35" stop-color="#000" stop-opacity=".2"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient>`;
    await sharp(svg(2048, 1024, body, defs)).webp({ quality: 90 }).toFile(`${OUT}/windows.webp`);
  },

  /** 4 x 4 things on a laundry pole, hung from the top edge. */
  async laundry() {
    reseed(61);
    const c = ["#e9e6dd", "#c44a3f", "#2f5d8c", "#e0b23d", "#3f7f6b", "#d98aa0", "#4b4b55", "#8fb7d1", "#7a4f8a", "#f1f1ee"];
    let body = "";
    const folds = (w) => Array.from({ length: 7 }, (_, i) => `<path d="M${f(30 + (i * (w - 60)) / 6)} 26q${f(range(-7, 7))} 90 ${f(range(-9, 9))} 168" stroke="#000" stroke-opacity=".13" stroke-width="${f(range(4, 9))}" fill="none"/>`).join("");
    for (let i = 0; i < 16; i += 1) {
      const fill = c[i % c.length];
      const second = c[(i * 3 + 4) % c.length];
      let art;
      const kind = i % 5;
      if (kind === 0) art = `<path d="M88 14Q128 40 168 14L240 52 214 98 188 84V232Q128 242 68 232V84L42 98 16 52Z" fill="${fill}"/><path d="M68 130H188V160H68Z" fill="${second}"/>`;
      else if (kind === 1) art = `<path d="M22 8H234V236Q128 246 22 236Z" fill="${fill}"/>${[40, 60, 190, 210].map((y) => `<rect x="22" y="${y}" width="212" height="9" fill="${second}"/>`).join("")}`;
      else if (kind === 2) art = `<path d="M58 8H198L214 238H142L128 80 114 238H42Z" fill="${fill}"/>`;
      else if (kind === 3) art = `<path d="M8 8H248V200Q128 212 8 200Z" fill="${fill}"/>${Array.from({ length: 30 }, () => `<circle cx="${f(range(18, 238))}" cy="${f(range(18, 192))}" r="${f(range(5, 11))}" fill="${pick(c)}"/>`).join("")}`;
      else art = `<path d="M100 10L104 60 60 236Q128 250 196 236L152 60 156 10H138Q128 40 118 10Z" fill="${fill}"/><path d="M92 110H164" stroke="${second}" stroke-width="9"/>`;
      body += `<svg x="${(i % 4) * 256}" y="${Math.floor(i / 4) * 256}" width="256" height="256" viewBox="0 0 256 256"><defs><clipPath id="k${i}"><rect x="4" y="4" width="248" height="248"/></clipPath></defs><g clip-path="url(#k${i})">${art}</g></svg>`;
      body += `<g transform="translate(${(i % 4) * 256} ${Math.floor(i / 4) * 256})" opacity=".9" clip-path="url(#none)">${kind === 1 || kind === 3 ? folds(256) : ""}</g>`;
    }
    await saveCutout(svg(1024, 1024, body), "laundry");
  },

  /** 2 x 2 Peranakan tile designs, each a panel of 4 x 4 glazed tiles. */
  async "tiles-peranakan"() {
    const sets = [
      ["#e9efe2", "#2f8f83", "#d9587a", "#f1c84b"], ["#f3e6d3", "#c2503c", "#2d6a9f", "#7fae6d"],
      ["#dfe9f0", "#3a6ea5", "#e8a13a", "#ffffff"], ["#eef0d8", "#5e8c3a", "#c75b8f", "#f4d35e"],
    ];
    let body = "";
    sets.forEach(([bg, a, b, d], s) => {
      const ox = (s % 2) * 512;
      const oy = Math.floor(s / 2) * 512;
      for (let i = 0; i < 16; i += 1) {
        const x = ox + (i % 4) * 128;
        const y = oy + Math.floor(i / 4) * 128;
        const petals = Array.from({ length: 8 }, (_, k) => `<ellipse cx="0" cy="-25" rx="9" ry="19" fill="${k % 2 ? a : b}" transform="rotate(${k * 45})"/>`).join("");
        const corner = [0, 90, 180, 270].map((r) => `<path d="M-62 -62H-22Q-26 -26 -62 -22Z" fill="${a}" transform="rotate(${r})"/><circle cx="-46" cy="-46" r="7" fill="${d}" transform="rotate(${r})"/>`).join("");
        body += `<g transform="translate(${x + 64} ${y + 64})"><rect x="-64" y="-64" width="128" height="128" fill="#a9a79c"/><rect x="-62" y="-62" width="124" height="124" rx="2" fill="${bg}"/>${corner}${petals}<circle r="11" fill="${d}"/><path d="M-60 -60H60" stroke="#fff" stroke-opacity=".6" stroke-width="3"/></g>`;
      }
    });
    await sharp(svg(1024, 1024, body)).webp({ quality: 92 }).toFile(`${OUT}/tiles-peranakan.webp`);
  },

  /** Floor of void decks and the hawker centre: 30 cm quarry tiles, 8 x 8 on the texture. */
  async "tiles-floor"() {
    reseed(71);
    let body = `<rect width="1024" height="1024" fill="#8b8579"/>`;
    for (let y = 0; y < 8; y += 1)
      for (let x = 0; x < 8; x += 1) {
        const l = range(66, 73);
        body += `<rect x="${x * 128 + 2}" y="${y * 128 + 2}" width="124" height="124" rx="2" fill="${hsl(range(28, 38), 14, l)}"/>`;
        for (let q = 0; q < 24; q += 1)
          body += `<circle cx="${f(x * 128 + range(6, 122))}" cy="${f(y * 128 + range(6, 122))}" r="${f(range(0.8, 2.4))}" fill="${pick(["#6f675b", "#f3eee2", "#9a7d62"])}" opacity=".5"/>`;
      }
    await sharp(svg(1024, 1024, body)).webp({ quality: 90 }).toFile(`${OUT}/tiles-floor.webp`);
  },

  /** 4 x 2 shutters and doors, near white so the vertex colour paints them. */
  async shutters() {
    let body = "";
    for (let i = 0; i < 8; i += 1) {
      const x = (i % 4) * 256;
      const y = Math.floor(i / 4) * 512;
      let art = `<rect width="256" height="512" fill="#e4e4e0"/>`;
      if (i < 4) {
        for (const lx of [10, 134]) {
          art += `<rect x="${lx}" y="12" width="112" height="488" fill="#f2f2ee" stroke="#77776f" stroke-width="3"/>`;
          for (const [y0, y1] of i % 2 ? [[34, 236], [270, 480]] : [[34, 330], [362, 480]])
            for (let s = y0; s < y1; s += 13) art += `<rect x="${lx + 14}" y="${s}" width="84" height="8" fill="#fbfbf8"/><rect x="${lx + 14}" y="${s + 8}" width="84" height="5" fill="#63635c"/>`;
        }
        art += `<rect x="124" y="12" width="8" height="488" fill="#4b4b46"/><circle cx="118" cy="262" r="5" fill="#8d7a3e"/><circle cx="138" cy="262" r="5" fill="#8d7a3e"/>`;
      } else if (i === 4) {
        // Roller shutter.
        for (let s = 0; s < 512; s += 16) art += `<rect y="${s}" width="256" height="10" fill="#d9d9d5"/><rect y="${s + 10}" width="256" height="6" fill="#84847e"/>`;
        art += `<rect x="112" y="470" width="32" height="14" fill="#55554f"/>`;
      } else if (i === 5) {
        // Pintu pagar: carved half doors.
        for (const lx of [10, 134]) art += `<rect x="${lx}" y="12" width="112" height="488" fill="#efefe9" stroke="#6b6b62" stroke-width="4"/><rect x="${lx + 16}" y="40" width="80" height="150" fill="#3a3a36"/><path d="M${lx + 56} 46l34 68-34 68-34-68z" fill="#e9e9e2"/><rect x="${lx + 16}" y="220" width="80" height="250" fill="#dcdcd4" stroke="#77776c" stroke-width="4"/><circle cx="${lx + 56}" cy="345" r="26" fill="#c9b26a"/>`;
      } else if (i === 6) {
        // Flat door with a grille gate in front.
        art = `<rect width="256" height="512" fill="#c8c8c2"/><rect x="14" y="10" width="228" height="502" fill="#e8e8e2"/>`;
        for (let g = 24; g < 240; g += 22) art += `<rect x="${g}" y="16" width="6" height="490" fill="#6c6c68"/>`;
        for (const gy of [20, 130, 250, 370, 490]) art += `<rect x="18" y="${gy}" width="220" height="7" fill="#5d5d59"/>`;
        art += `<rect x="196" y="256" width="24" height="40" fill="#8d8468"/>`;
      } else {
        // Shopfront glass with frames and posters.
        art = `<rect width="256" height="512" fill="#2a2c2b"/><rect y="0" width="256" height="70" fill="#3c4040"/><rect x="24" y="250" width="70" height="96" fill="#c9b27a"/><rect x="140" y="230" width="88" height="60" fill="#a95a48"/><rect x="0" y="380" width="256" height="132" fill="#c9c6bb"/>`;
        for (const g of [0, 124, 248]) art += `<rect x="${g}" width="8" height="512" fill="#dcd9cf"/>`;
        art += `<rect y="66" width="256" height="8" fill="#dcd9cf"/><rect y="376" width="256" height="8" fill="#dcd9cf"/>`;
      }
      body += `<svg x="${x}" y="${y}" width="256" height="512" viewBox="0 0 256 512">${art}</svg>`;
    }
    await sharp(svg(1024, 1024, body)).webp({ quality: 92 }).toFile(`${OUT}/shutters.webp`);
  },

  /** Asphalt with patches, and a grey stain map used over every wall and floor. */
  async asphalt() {
    const n = 512;
    const big = noiseTile(n, [[4, 1], [9, 0.6], [21, 0.4]], 3);
    reseed(81);
    const data = new Uint8Array(n * n * 3);
    for (let i = 0; i < n * n; i += 1) {
      const g = 74 + (big[i] - 0.5) * 34 + (rnd() - 0.5) * 34 + (rnd() < 0.02 ? 38 : 0);
      data.set([g, g * 0.985, g * 0.95], i * 3);
    }
    await saveRaw(data, n, "asphalt");
  },
  async grime() {
    const n = 512;
    const a = noiseTile(n, [[3, 1], [7, 0.8], [15, 0.5], [37, 0.35], [83, 0.2]], 5);
    const b = noiseTile(n, [[5, 1], [11, 0.7], [29, 0.5]], 9);
    // Runs of dirty water: noise that is fine across and long down the wall.
    reseed(91);
    const columns = Float32Array.from({ length: n }, rnd);
    const smooth = columns.map((_, i) => (columns[i] * 2 + columns[(i + 1) % n] + columns[(i + n - 1) % n]) / 4);
    const data = new Uint8Array(n * n * 3);
    for (let y = 0; y < n; y += 1)
      for (let x = 0; x < n; x += 1) {
        const i = y * n + x;
        const streak = Math.max(0, smooth[x] - 0.42) * 1.9 * (0.35 + b[i]);
        data.set([a[i] * 255, Math.min(255, streak * 255), b[i] * 255], i * 3);
      }
    await saveRaw(data, n, "grime");
  },

  /** Palm trunk: grey-brown, a ring where every old frond sat, fine cracks up the stem. */
  async "palm-bark"() {
    const n = 512;
    const a = noiseTile(n, [[4, 1], [9, 0.7], [31, 0.5], [90, 0.35]], 41);
    const c = noiseTile(n, [[64, 1], [128, 0.8]], 43);
    const data = new Uint8Array(n * n * 3);
    for (let y = 0; y < n; y += 1)
      for (let x = 0; x < n; x += 1) {
        const i = y * n + x;
        const ring = ((y + a[(((y >> 5) << 5) % n) * n + x] * 26) % 64) / 64;
        const scar = Math.exp(-(((ring - 0.1) / 0.07) ** 2));
        const lip = Math.exp(-(((ring - 0.24) / 0.09) ** 2));
        const crack = Math.max(0, c[((y >> 3) % n) * n + x] - 0.6) * 1.6;
        const v = 0.62 + (a[i] - 0.5) * 0.34 - scar * 0.13 + lip * 0.06 - crack * 0.4;
        data.set([v * 212, v * 203, v * 188].map((k) => Math.max(0, Math.min(255, k))), i * 3);
      }
    await saveRaw(data, n, "palm-bark");
  },

  /** The bay's ripples: slope in red and green, height in blue; tiles. */
  async ripples() {
    const n = 512;
    const h = noiseTile(n, [[8, 0.55], [17, 0.3], [37, 0.14], [71, 0.06]], 13);
    const data = new Uint8Array(n * n * 3);
    const at = (x, y) => h[((y + n) % n) * n + ((x + n) % n)];
    for (let y = 0; y < n; y += 1)
      for (let x = 0; x < n; x += 1) {
        const c = (v) => Math.max(0, Math.min(255, 127.5 + v * 2600));
        data.set([c(at(x + 1, y) - at(x - 1, y)), c(at(x, y - 1) - at(x, y + 1)), at(x, y) * 255], (y * n + x) * 3);
      }
    await sharp(Buffer.from(data), { raw: { width: n, height: n, channels: 3 } }).png().toFile(`${OUT}/ripples.png`);
  },

  /** Far buildings: 2 x 2 facades (glass tower, stone-fin tower, flats, hotel), 48 x 52 m and 16 floors each.
   *  Glass is darker than 25% and walls lighter: the material tells them apart by that. */
  async facades() {
    reseed(101);
    let body = "";
    const R = (x, y, w, h, fill, more = "") => { body += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${more}/>`; };
    const cell = (ox, oy, w, paint) => {
      for (let f = 0; f < 16; f += 1) for (let i = 0; i < 1024 / w; i += 1) paint(ox + i * w, oy + f * 64, f, i);
    };
    // A pane: dark room, now and then a blind part way down, the reveal's shadow on top and at the side.
    const pane = (x, y, w, h, hue = 205) => {
      R(x, y, w, h, hsl(hue, range(14, 30), range(9, 20)));
      if (range(0, 1) < 0.34) R(x, y, w, h * range(0.2, 0.85), hsl(range(30, 48), 12, range(38, 58)));
      R(x, y, w, 5, "#06090b", 'opacity="0.75"');
      R(x, y, 4, h, "#06090b", 'opacity="0.55"');
    };
    // Glass tower: panes of 1.5 m, a dull band at each floor, one floor of machine louvres.
    cell(0, 0, 32, (x, y, f, i) => {
      if (f === 5) { R(x, y, 32, 64, "#23282b"); for (let k = 4; k < 64; k += 8) R(x, y + k, 32, 3, "#565e62"); return; }
      R(x, y, 32, 64, hsl(range(198, 210), range(22, 36), range(11, 19)));
      if (range(0, 1) < 0.16) R(x, y, 32, range(12, 44), hsl(42, 10, range(34, 50)));
      R(x, y + 48, 32, 16, hsl(205, 14, range(21, 25)));
      R(x, y + 47, 32, 2, "#8d989e");
      R(x, y, i % 4 === 0 ? 5 : 2, 64, i % 4 === 0 ? "#a9b3b8" : "#69747a");
    });
    // Stone fins, 3 m apart, joints in the stone.
    cell(1024, 0, 64, (x, y) => {
      R(x, y, 64, 64, hsl(38, 14, range(70, 75)));
      R(x, y + 62, 64, 2, "#8f8877");
      pane(x + 16, y + 8, 34, 44);
      R(x + 32, y + 8, 2, 44, "#59605f");
      R(x + 13, y + 52, 40, 4, "#ece6d8");
      R(x + 50, y, 7, 64, "#f0eadc"); R(x + 57, y, 5, 64, "#8c8474");
    });
    // Flats: two windows, a ledge with the cooler and its shadow, here and there washing.
    cell(0, 1024, 128, (x, y) => {
      R(x, y, 128, 64, "#dcd6ca");
      R(x, y + 56, 128, 5, "#f1ece2"); R(x, y + 61, 128, 3, "#8e887c");
      pane(x + 12, y + 12, 42, 32); R(x + 32, y + 12, 2, 32, "#c9c5bc"); R(x + 10, y + 44, 46, 3, "#f3f0e8");
      pane(x + 78, y + 14, 34, 28); R(x + 94, y + 14, 2, 28, "#c9c5bc"); R(x + 76, y + 42, 38, 3, "#f3f0e8");
      R(x + 59, y + 38, 15, 13, "#eeeeea"); R(x + 62, y + 41, 8, 8, "#5d6264"); R(x + 59, y + 51, 15, 4, "#817b70");
      if (range(0, 1) < 0.22) for (let k = 0; k < 4; k += 1) R(x + 14 + k * 10, y + 46, 8, range(8, 14), hsl(range(0, 360), 34, range(45, 72)));
    });
    // Hotel: deep balconies. Slab edge in the sun, the shade below it, a glass rail, a wall between rooms.
    cell(1024, 1024, 128, (x, y) => {
      pane(x, y + 8, 128, 56, 202);
      R(x + 40, y + 10, 3, 54, "#5d666a"); R(x + 84, y + 10, 3, 54, "#5d666a");
      R(x, y + 8, 128, 15, "#040607", 'opacity="0.6"');
      R(x, y + 42, 128, 22, "#4e6470", 'opacity="0.55"'); R(x, y + 41, 128, 2, "#c9d1d3");
      R(x, y, 128, 8, "#e9e8e2");
      R(x, y, 8, 64, "#dedcd4"); R(x + 8, y + 8, 7, 56, "#040607", 'opacity="0.6"');
    });
    await sharp(svg(2048, 2048, body)).webp({ quality: 90 }).toFile(`${OUT}/facades.webp`);
  },

  /** Signs with invented names. See src/render/city/atlas.ts for the slots. */
  async signs() {
    reseed(111);
    let body = "";
    const plate = (x, y, w, h, inner) => {
      body += `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${inner}</svg>`;
    };
    const text = (s, x, y, size, fill, font, extra = "") =>
      `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-family="${font}" text-anchor="middle" ${extra}>${esc(s)}</text>`;
    const zh = "Hiragino Sans GB, STHeiti, sans-serif";
    // 18 shopfront signs, 512 x 128, slots 0-19.
    const shops = [
      ["TIONG HUAT TRADING", "中发贸易", "#7d1c1a", "#f3d27a", "Georgia"], ["Kopi Pagi", "早晨咖啡店", "#f2ead6", "#7b2d1d", "Cooper Black, Georgia"],
      ["AH LOONG HARDWARE", "亚龙五金", "#1f4f86", "#ffffff", "Arial Black"], ["Bunga Raya Florist", "大红花花店", "#f7dfe5", "#9c2551", "Snell Roundhand, Georgia"],
      ["SELERA NASI PADANG", "", "#1d6a45", "#fff3c4", "Arial Black"], ["Merpati Records", "白鸽唱片", "#1c1c1f", "#f29e38", "Futura"],
      ["WING ON TAILOR", "永安洋服", "#27313f", "#e9dfc6", "Didot, Georgia"], ["Little Lorong Books", "小巷书店", "#e8e2cf", "#2d4a3b", "Baskerville, Georgia"],
      ["SRI MELATI FLOWERS", "", "#f3b52f", "#7a1f3d", "Arial Black"], ["Old Durian Stand", "老榴莲", "#315c2b", "#f6e58d", "Impact"],
      ["PASAR CLAY POTS", "巴刹陶瓷", "#8b4a2b", "#f7ead2", "Futura"], ["Fan Fan Lamps", "凡凡灯饰", "#ffffff", "#c43a2e", "Arial Rounded MT Bold, Arial"],
      ["CHIN SENG CLOCKS", "振成钟表", "#3c2415", "#e6c06b", "Georgia"], ["Umbrella & Sons", "伞记", "#264653", "#f4e8c1", "Baskerville, Georgia"],
      ["RUMAH KUEH", "娘惹糕", "#f6d7c3", "#0f6b63", "Arial Rounded MT Bold, Arial"], ["Two Cats Kopitiam", "双猫咖啡店", "#fff8e6", "#253a5e", "Chalkboard, Arial"],
      ["HOCK LEE MEDICAL HALL", "福利药行", "#5b1212", "#f7cf66", "Georgia"], ["Seaside Kite Shop", "海边风筝", "#cfe8ef", "#c5422f", "Futura"],
      ["LORONG BARBER", "巷口理发", "#ffffff", "#1d3f8a", "Arial Black"], ["Mynah Provision Shop", "八哥杂货", "#ffd84d", "#a01f1f", "Arial Black"],
    ];
    shops.forEach(([en, cn, bg, ink, font], i) => {
      const size = Math.min(50, 640 / en.length);
      plate((i % 4) * 512, Math.floor(i / 4) * 128, 512, 128,
        `<rect width="512" height="128" fill="${bg}"/><rect x="7" y="7" width="498" height="114" fill="none" stroke="${ink}" stroke-width="4"/>${cn ? text(cn, 256, 52, 38, ink, zh, 'letter-spacing="10" font-weight="700"') + text(en, 256, 102, size * 0.86, ink, font) : text(en, 256, 80, size, ink, font)}`);
    });
    // 8 hawker stall signs, slots at y 640.
    const stalls = [
      ["AUNTIE MEI CHICKEN RICE", "美姨鸡饭", "#c8281e", "#fff6d8"], ["WOK HEI FRIED NOODLES", "镬气炒粿条", "#f4c21f", "#8a1414"],
      ["LAKSA CORNER", "叻沙角落", "#e8641b", "#fff"], ["PRATA PAGI", "", "#1a5fa8", "#ffe45e"],
      ["SATAY SENJA", "", "#1f7a3d", "#fff2b0"], ["FISH SOUP LAU", "刘记鱼汤", "#0f7f8c", "#fff"],
      ["KOPI TEH COLD DRINKS", "咖啡茶冷饮", "#ffffff", "#c1261c"], ["ICE KACANG & CHENDOL", "红豆冰", "#d94f8a", "#fff"],
    ];
    stalls.forEach(([en, cn, bg, ink], i) => {
      const size = Math.min(40, 470 / en.length);
      plate((i % 4) * 512, 640 + Math.floor(i / 4) * 128, 512, 128,
        `<rect width="512" height="128" fill="${bg}"/><circle cx="58" cy="64" r="44" fill="#fbf6ea"/><circle cx="58" cy="64" r="33" fill="${["#e7c98f", "#6d3a1c", "#e58a3a", "#dba95a", "#8c4a22", "#e9ead9", "#5a2f1a", "#e76aa0"][i]}"/><circle cx="48" cy="56" r="11" fill="#7fae4b"/><circle cx="68" cy="72" r="9" fill="#d8472f"/>${text(`${String(i + 1).padStart(2, "0")}`, 474, 80, 44, ink, "Arial Black")}${cn ? text(cn, 276, 52, 38, ink, zh, 'font-weight="700" letter-spacing="8"') + text(en, 276, 100, size * 0.82, ink, "Arial Black") : text(en, 276, 80, size, ink, "Arial Black")}`);
    });
    // 256 x 256 plates at y 896: block numbers, notices.
    const plates = [
      `<rect width="256" height="256" fill="#ffffff" fill-opacity="0"/>${text("118", 128, 176, 142, "#7b3f1d", "Helvetica Neue, Arial", 'font-weight="700"')}`,
      `${text("119", 128, 176, 142, "#1f5561", "Helvetica Neue, Arial", 'font-weight="700"')}`,
      `${text("120", 128, 176, 142, "#8a3a2b", "Helvetica Neue, Arial", 'font-weight="700"')}`,
      `<rect width="256" height="256" fill="#fff"/><rect x="8" y="8" width="240" height="240" fill="none" stroke="#c81f1f" stroke-width="10"/><circle cx="128" cy="100" r="62" fill="none" stroke="#c81f1f" stroke-width="13"/><path d="M92 112q10-34 44-30l24 6-16 12q-4 26-30 26z" fill="#222"/><path d="M84 56l88 88" stroke="#c81f1f" stroke-width="13"/>${text("DO NOT FEED THE BIRDS", 128, 200, 17, "#222", "Arial Black")}${text("请勿喂鸟", 128, 230, 24, "#222", zh)}`,
      `<rect width="256" height="256" fill="#fff"/><rect x="8" y="8" width="240" height="240" fill="none" stroke="#c81f1f" stroke-width="10"/><circle cx="128" cy="96" r="56" fill="none" stroke="#c81f1f" stroke-width="13"/><circle cx="128" cy="96" r="24" fill="#333"/><path d="M89 57l78 78" stroke="#c81f1f" stroke-width="13"/>${text("NO BALL GAMES", 128, 192, 25, "#222", "Arial Black")}${text("KEEP QUIET 10PM - 7AM", 128, 226, 16, "#222", "Arial Black")}`,
      `<rect width="256" height="256" fill="#1c5b3a"/>${text("THE GREEN", 128, 96, 34, "#fff", "Futura")}${text("NEIGHBOURHOOD PARK", 128, 130, 17, "#dfeedd", "Futura")}<path d="M60 170h136M176 154l20 16-20 16" stroke="#fff" stroke-width="7" fill="none"/>${text("BAY 250 m", 128, 222, 24, "#fff", "Futura")}`,
      `<rect width="256" height="256" fill="#f4efe1"/>${text("RESIDENTS' CORNER", 128, 40, 20, "#7a2f1b", "Arial Black")}${Array.from({ length: 6 }, (_, i) => `<rect x="${18 + (i % 3) * 76}" y="${58 + Math.floor(i / 3) * 96}" width="66" height="84" fill="${["#fff", "#ffe7a3", "#d6e9ff", "#ffd4cf", "#fff", "#dcf2d4"][i]}" stroke="#999"/><path d="M${26 + (i % 3) * 76} ${76 + Math.floor(i / 3) * 96}h48m-48 14h40m-40 14h48m-48 14h30" stroke="#666" stroke-width="4"/>`).join("")}`,
      `<rect width="256" height="256" fill="#0f6fb5"/>${text("MULTI-PURPOSE", 128, 110, 26, "#fff", "Arial Black")}${text("COURT", 128, 150, 34, "#fff", "Arial Black")}<rect x="16" y="16" width="224" height="224" fill="none" stroke="#fff" stroke-width="6"/>`,
    ];
    // Vertical signs, 128 x 512, at y 1152.
    const tall = [["永发", "#a51d1d", "#ffe08a"], ["茶室", "#0f5e4f", "#fff"], ["五金", "#1f4f86", "#fff"], ["花店", "#b23a6f", "#fff"], ["洋服", "#222b3a", "#f1dfae"], ["书局", "#3b5a2d", "#fff"], ["药行", "#7d1414", "#ffd257"], ["灯饰", "#f7f1df", "#a02a1c"], ["钟表", "#3c2415", "#e6c06b"], ["餐室", "#d9531e", "#fff"], ["唱片", "#171719", "#f29e38"], ["理发", "#f4f4f4", "#1d3f8a"], ["杂货", "#f2c230", "#8a1414"], ["糕点", "#0f6b63", "#fbe6c8"], ["伞记", "#264653", "#f4e8c1"], ["陶瓷", "#8b4a2b", "#f7ead2"]];
    tall.forEach(([cn, bg, ink], i) =>
      plate(i * 128, 1152, 128, 512, `<rect width="128" height="512" fill="${bg}"/><rect x="7" y="7" width="114" height="498" fill="none" stroke="${ink}" stroke-width="4"/>${text(cn[0], 64, 210, 96, ink, zh, 'font-weight="700"')}${text(cn[1], 64, 370, 96, ink, zh, 'font-weight="700"')}`));
    // Menu boards, 512 x 384, at y 1664.
    const dish = (x, y, c1, c2) => `<rect x="${x}" y="${y}" width="112" height="86" fill="#2b1c14"/><ellipse cx="${x + 56}" cy="${y + 46}" rx="46" ry="32" fill="#f5f0e4"/><ellipse cx="${x + 56}" cy="${y + 44}" rx="34" ry="22" fill="${c1}"/><circle cx="${x + 44}" cy="${y + 38}" r="9" fill="${c2}"/><circle cx="${x + 68}" cy="${y + 50}" r="8" fill="#7fae4b"/>`;
    for (let m = 0; m < 4; m += 1) {
      const bg = ["#fff4d6", "#7a1712", "#12372a", "#ffffff"][m];
      const ink = ["#7a1712", "#ffe9b0", "#fff3c4", "#1d3f8a"][m];
      let art = `<rect width="512" height="384" fill="${bg}"/>`;
      for (let i = 0; i < 8; i += 1) art += dish(12 + (i % 4) * 124, 14 + Math.floor(i / 4) * 128, pick(["#e2b46b", "#b5642c", "#d9882f", "#8c4a22", "#e8d9a8", "#c23b26"]), pick(["#f7e27a", "#d8472f", "#fff"])) + text(`$${pick(["3.50", "4.00", "4.50", "5.00", "2.80"])}`, 68 + (i % 4) * 124, 122 + Math.floor(i / 4) * 128, 20, ink, "Arial Black");
      for (let i = 0; i < 4; i += 1) art += `<path d="M20 ${288 + i * 24}h${f(range(200, 300))}M410 ${288 + i * 24}h70" stroke="${ink}" stroke-width="8"/>`;
      plate(m * 512, 1664, 512, 384, art);
    }
    plates.forEach((inner, i) => plate(i * 256, 896, 256, 256, inner));
    await sharp(svg(2048, 2048, body)).png().toFile(`${OUT}/signs.png`);
  },

  /**
   * The names and emblems that stand on the real towers round the bay, drawn afresh after photographs.
   * Each is cut to its own size and packed; the places go to src/world/data/logos.json.
   */
  async logos() {
    const draw = async (inner, high) => {
      const art = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="5000" height="500" viewBox="0 0 5000 500">${inner}</svg>`)).png().toBuffer();
      const cut = await sharp(art).trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 1 }).png().toBuffer();
      return sharp(cut).resize({ height: Math.round(high * 0.8) }).png().toBuffer({ resolveWithObject: true });
    };
    const word = (s, ink, font, extra = "") => `<text x="60" y="330" font-size="260" fill="${ink}" font-family="${font}" ${extra}>${esc(s)}</text>`;
    /** Pieces side by side, or one below the other; each is [drawing, height]. */
    const join = async (pieces, gap, down = false) => {
      const art = await Promise.all(pieces.map(([inner, high]) => draw(inner, high)));
      const size = (key) => art.map((a) => a.info[key]);
      const sum = (list) => list.reduce((a, b) => a + b, gap * (list.length - 1));
      const [w, h] = down ? [Math.max(...size("width")), sum(size("height"))] : [sum(size("width")), Math.max(...size("height"))];
      let at = 0;
      const placed = art.map((a) => {
        const spot = down ? { left: Math.round((w - a.info.width) / 2), top: at } : { left: at, top: Math.round((h - a.info.height) / 2) };
        at += (down ? a.info.height : a.info.width) + gap;
        return { input: a.data, ...spot };
      });
      return sharp({ create: { width: w, height: h, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(placed).png().toBuffer({ resolveWithObject: true });
    };
    const hexagon = '<path d="M0 100L100 0H300L400 100 300 200H100Z" fill="#fff"/><path d="M0 100L100 0V200ZM400 100L300 0V200ZM100 0H300L200 100ZM100 200H300L200 100Z" fill="#db0011"/>';
    const spark = '<path d="M20 26Q110 8 200 20 290 8 380 26 394 110 382 200 394 290 380 374 290 392 200 380 110 392 20 374 6 290 18 200 6 110 20 26Z" fill="#d9261c"/><path d="M92 100Q170 158 200 158 230 158 308 100 244 170 244 200 244 230 308 300 230 244 200 244 170 244 92 300 156 230 156 200 156 170 92 100Z" fill="#fff"/><path d="M200 172L228 200 200 228 172 200Z" fill="#d9261c"/>';
    const strokes = '<path d="M70 0H112V400H70ZM160 0H202V400H160ZM250 0H292V400H250ZM340 0H382V400H340ZM0 232L452 150V194L0 276Z" fill="#c8202c"/>';
    const coin = '<path fill-rule="evenodd" fill="#a71930" d="M200 0A200 200 0 1 0 200 400 200 200 0 1 0 200 0ZM200 40A160 160 0 1 1 200 360 160 160 0 1 1 200 40Z"/><path fill="#a71930" fill-rule="evenodd" d="M180 20H220V110H270Q300 110 300 140V260Q300 290 270 290H220V380H180V290H130Q100 290 100 260V140Q100 110 130 110H180ZM145 150V250H255V150Z"/>';
    const sail = '<circle cx="200" cy="200" r="200" fill="#d8232a"/><path d="M90 236H214Q262 236 262 192 262 146 212 140 300 136 306 206 306 286 214 286H130Q104 268 90 236Z" fill="#fff"/><path d="M60 196H196M70 164L190 178M94 128L188 158M128 98L192 140M170 82L204 122" stroke="#fff" stroke-width="9"/>';
    const keys = [0, 60, 120].map((a) => `<g transform="rotate(${a} 200 200)"><path d="M188 60H212V400H188Z"/><path fill-rule="evenodd" d="M200 0A36 36 0 1 0 200 72 36 36 0 1 0 200 0ZM200 20A16 16 0 1 1 200 52 16 16 0 1 1 200 20Z"/><path d="M212 330H250V382H212Z"/></g>`).join("");
    const tiger = '<circle cx="200" cy="200" r="184" fill="none" stroke="#1b1a17" stroke-width="22"/><path d="M110 120Q90 70 140 92 200 66 260 92 310 70 290 120 318 200 276 262 200 340 124 262 82 200 110 120Z" fill="none" stroke="#1b1a17" stroke-width="20"/><path d="M200 86V150M160 100L176 150M240 100L224 150M140 188L180 200M260 188L220 200M178 236H222L200 262ZM104 220L150 228M296 220L250 228M150 284Q200 306 250 284" fill="none" stroke="#1b1a17" stroke-width="16"/>';
    const ribbon = '<g fill="none" stroke-width="84" stroke-linecap="round" stroke-linejoin="round"><path d="M190 52L70 150Q40 178 76 204L230 306" stroke="#1f7ed0"/><path d="M80 300L222 390" stroke="#58b947"/><path d="M208 150L240 126" stroke="#58b947"/><path d="M62 440L92 418" stroke="#1f7ed0"/></g>';
    const union = (ink) => `<path fill="${ink}" d="M96 6H176Q112 150 130 262 142 330 214 350L190 400Q30 396 18 262 10 130 96 6ZM262 40H346Q354 180 262 318L200 296Q270 170 262 40Z"/>`;
    const dots = [[40, 86, 15], [92, 52, 20], [156, 30, 25], [232, 26, 31], [318, 42, 38]].map(([x, y, r]) => `<circle cx="${x}" cy="${y + 20}" r="${r}" fill="#e3262d"/>`).join("");
    const sans = "Gill Sans, Avenir Next";
    const zh = "Hiragino Sans GB, STHeiti";
    const logos = {
      hsbc: await join([[word("HSBC", "#16181a", "Times New Roman", 'font-weight="700" letter-spacing="-12" stroke="#16181a" stroke-width="3"'), 168], [hexagon, 176]], 18),
      maybank: await join([[tiger, 150], [word("Maybank", "#1b1a17", sans, 'font-weight="700"'), 168]], 20),
      dbs: await join([[spark, 190], [word("DBS", "#f4f5f6", "Times New Roman", 'font-weight="700" letter-spacing="-6"'), 178]], 14),
      chartered: await draw(ribbon, 400),
      ubs: await join([[`<g fill="#d8dcdc">${keys}</g>`, 176], [word("UBS", "#d22630", "Times New Roman", 'font-weight="700" stroke="#d22630" stroke-width="5"'), 160]], 20),
      union: await draw(union("#f2f1ec"), 360),
      ntucMark: await draw(union("#e8372c"), 250),
      ntuc: await draw(word("ntuc", "#e8372c", "Avenir Next", 'font-weight="800" font-style="italic" letter-spacing="-8"'), 150),
      oue: await draw('<g fill="none" stroke="#f4f5f2" stroke-width="30"><rect x="40" y="40" width="260" height="180" rx="80"/><path d="M356 26V130Q356 220 446 220H510Q600 220 600 130V26"/><path d="M896 40H760Q664 40 664 130 664 220 760 220H896M672 130H880"/></g>', 170),
      merrill: await join([[word("Bank of America", "#eceff0", "Helvetica Neue", 'font-weight="700"'), 58], [word("Merrill Lynch", "#eceff0", "Helvetica Neue", 'font-weight="700"'), 58]], 12, true),
      straits: await join([[word("STRAITS", "#4a1219", "Avenir Next", 'font-weight="700" letter-spacing="14" stroke="#4a1219" stroke-width="8"'), 120], [word("TRADING", "#4a1219", "Avenir Next", 'font-weight="700" letter-spacing="6" stroke="#4a1219" stroke-width="8"'), 120]], 34, true),
      raffles: await draw(word("onerafflesplace", "#6d6c67", "Futura", 'letter-spacing="26" stroke="#6d6c67" stroke-width="4"'), 170),
      uob: await join([[strokes, 210], [word("UOB", "#e9e8e2", "Avenir Next", 'font-weight="600" letter-spacing="10" stroke="#e9e8e2" stroke-width="4"'), 96]], 34, true),
      ocbc: await join([[sail, 180], [word("OCBC", "#b81c26", "Avenir Next", 'font-weight="800" letter-spacing="2" stroke="#b81c26" stroke-width="14"'), 140]], 34),
      china: await join([[coin, 190], [`${word("中国银行", "#141313", zh, 'font-weight="700" letter-spacing="18" stroke="#141313" stroke-width="12"')}<text x="66" y="450" font-size="112" fill="#1d1c1c" font-family="Times New Roman" font-weight="700" letter-spacing="4">BANK OF CHINA</text>`, 186]], 22),
      coin: await draw(coin, 200),
      boc: await join([[coin, 190], [word("BOC", "#262626", "Times New Roman", 'letter-spacing="6" stroke="#262626" stroke-width="4"'), 170]], 60),
      fwd: await draw('<g fill="none" stroke="#f6f6f3" stroke-width="52"><path d="M66 400V126H270M66 262H240"/><path d="M296 100L372 372 460 150 548 372 624 100" stroke-linejoin="bevel"/><path d="M690 180V126H770Q900 126 900 250 900 374 770 374H690V320"/></g><path d="M640 160L800 250 640 340Z" fill="#e87722"/>', 190),
      bnp: await join([['<path d="M0 0H200V200H0Z" fill="#0f9b62"/><path d="M40 130L80 100 70 60 104 86 140 56 128 104 168 130 118 132 100 172 84 134Z" fill="#fff"/>', 120], [word("BNP PARIBAS", "#f3e3b4", "Avenir Next", 'font-weight="700" letter-spacing="4"'), 84]], 20),
      heritage: await join([['<g fill="none" stroke="#d9c79a" stroke-width="16"><path d="M10 10H70V120L150 180 230 120V10H290V290H230V200L150 260 70 200V290H10Z"/><path d="M70 60L150 120 230 60"/></g>', 170], [word("HERITAGE", "#eeeae2", "Avenir Next", 'font-weight="600" letter-spacing="14"'), 62], [word("COLLECTION", "#eeeae2", "Avenir Next", 'font-weight="600" letter-spacing="14"'), 62], [word("APARTHOTEL", "#cfc6b8", "Avenir Next", 'letter-spacing="40"'), 26]], 14, true),
      ascott: await draw(word("ASCOTT", "#2d6fc4", "Avenir Next", 'font-weight="600" letter-spacing="16"'), 90),
      commercial: await draw(`<text x="60" y="280" font-size="260" font-family="${sans}" font-weight="700" fill="#1397c4" stroke="#1397c4" stroke-width="12" letter-spacing="2">CapitaCommercial</text><path d="M80 372Q420 268 900 330 460 306 80 372Z" fill="#4aa63c" stroke="#4aa63c" stroke-width="12"/><text x="900" y="440" font-size="140" font-family="${sans}" font-weight="700" fill="#dfe6e8">Trust</text>`, 230),
      capita: await draw(`<text x="60" y="280" font-size="260" font-family="${sans}" font-weight="700" fill="#2f8fc4" letter-spacing="-6">CapitaLand</text><path d="M80 372Q420 268 1150 330 460 306 80 372Z" fill="#4aa63c" stroke="#4aa63c" stroke-width="12"/>`, 170),
      spring: await draw(word("CapitaLand", "#dfe4e8", sans, 'font-weight="700"'), 170),
      fullerton: await draw('<g fill="#94651a" font-family="Avenir Next" font-weight="700" stroke="#94651a" stroke-width="9"><text x="40" y="330" letter-spacing="8"><tspan font-size="260">T</tspan><tspan font-size="205">HE</tspan><tspan font-size="260" dx="70">F</tspan><tspan font-size="205">ULLERTON</tspan><tspan font-size="260" dx="70">H</tspan><tspan font-size="205">OTEL</tspan></text></g>', 104),
      onefullerton: await draw(word("ONE FULLERTON", "#e8e9e4", "Avenir Next Condensed", 'font-weight="600" letter-spacing="16"'), 96),
      singtel: await join([[dots, 80], [word("Singtel", "#2b2d31", sans, 'font-weight="700"'), 160]], 4, true),
      anz: await draw(word("ANZ", "#f2f4f4", "Avenir Next", 'font-weight="800" letter-spacing="2"'), 140),
      keppel: await draw('<path d="M0 60H980V450H0Z" fill="#39424a"/>' + word("Keppel", "#eef0ef", "Helvetica Neue", 'font-weight="700"'), 140),
      pwc: await draw(word("pwc", "#f1f1ee", "Georgia", 'font-weight="700" font-style="italic"'), 130),
      land: await draw('<path d="M150 0H270V230H390V400H60V230H150Z" fill="#1457c8"/><path d="M270 230H390V400H270Z" fill="#0e44a4"/>', 260),
      parkroyal: await join([[word("PARKROYAL COLLECTION", "#2c2f34", "Optima", 'font-weight="700" letter-spacing="8" stroke="#2c2f34" stroke-width="3"'), 90], ['<path d="M0 0H2000V20H0Z" fill="#c23a3a"/>', 14]], 12, true),
      pacific: await draw('<g fill="#2b2a27" font-family="Optima" font-weight="700"><text x="40" y="330" letter-spacing="12"><tspan font-size="260">P</tspan><tspan font-size="205">AN</tspan><tspan font-size="260" dx="70">P</tspan><tspan font-size="205">ACIFIC</tspan></text></g>', 120),
    };
    const [W, H, GAP] = [2048, 2048, 12];
    const places = {};
    const layers = [];
    let [x, y, row] = [0, 0, 0];
    for (const [name, { data, info }] of Object.entries(logos).sort((a, b) => b[1].info.height - a[1].info.height)) {
      if (x + info.width > W) [x, y, row] = [0, y + row + GAP, 0];
      if (info.width > W || y + info.height > H) throw new Error(`${name} does not fit`);
      places[name] = [x, y, info.width, info.height];
      layers.push({ input: data, left: x, top: y });
      x += info.width + GAP;
      row = Math.max(row, info.height);
    }
    const sheet = await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(layers).png().toBuffer();
    // The clear texels take the ink beside them, so the small mip levels never get a dark rim.
    const art = await sharp(sheet).raw().toBuffer();
    const near = await sharp(sheet).blur(7).raw().toBuffer();
    for (let i = 0; i < art.length; i += 4)
      if (art[i + 3] < 250 && near[i + 3] > 0) for (let k = 0; k < 3; k += 1) art[i + k] = near[i + k];
    await sharp(art, { raw: { width: W, height: H, channels: 4 } }).png().toFile(`${OUT}/logos.png`);
    writeFileSync("src/world/data/logos.json", `${JSON.stringify(places)}\n`);
  },
};

const wanted = process.argv.slice(2);
await Promise.all(Object.entries(jobs).filter(([name]) => wanted.length === 0 || wanted.includes(name)).map(async ([name, run]) => {
  await run();
  console.log("painted", name);
}));
