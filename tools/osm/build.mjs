// Turns OpenStreetMap data of Marina Bay and the business district into what the game reads:
//   src/world/data/city.json   buildings, bridges, trees, shoreline, and who-is-where grids
//   assets/city/land.webp       ground map, 0.5 m a texel: distance to road (R), lawn (G), water (B)
//   assets/city/horizon.webp   the tall buildings and hills 3 to 14 km away, as they stand round the horizon
//   assets/city/farland.webp    8 km round it, 4 m a texel: roads (R), parks (G), distance to water (B)
// node tools/osm/build.mjs [--fetch]     raw answers are kept in .tools/osm (not in git)
// Data (c) OpenStreetMap contributors, ODbL 1.0. The origin is the Merlion; +X east, +Z south, metres.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const store = readdirSync("node_modules/.pnpm").find((d) => d.startsWith("sharp@"));
const sharp = createRequire(import.meta.url)(resolve(`node_modules/.pnpm/${store}/node_modules/sharp`));
const RAW = ".tools/osm";
const CORE = "1.2765,103.8465,1.2945,103.8705";
const WIDE = "1.262,103.825,1.312,103.900";
const AROUND = "1.268,103.835,1.310,103.885";
const QUERIES = {
  core: `way["building"](B);relation["building"](B);way["building:part"](B);relation["building:part"](B);way["natural"="water"](B);relation["natural"="water"](B);way["natural"="coastline"](B);way["highway"~"^(motorway|trunk|primary|secondary|tertiary|pedestrian|footway)$"](B);way["leisure"="park"](B);nwr["tourism"~"attraction|artwork"](B);way["man_made"](B);way["attraction"](B);`,
  green: `node["natural"="tree"](B);way["natural"~"^(tree_row|wood|scrub|grassland)$"](B);way["leisure"~"^(garden|pitch|park|playground|swimming_pool)$"](B);relation["leisure"~"^(garden|pitch|park)$"](B);way["landuse"~"^(grass|forest|flowerbed|village_green|recreation_ground)$"](B);relation["landuse"~"^(grass|forest)$"](B);way["highway"~"^(residential|unclassified|service|living_street|motorway_link|trunk_link|primary_link|secondary_link|steps|cycleway)$"](B);way["place"="square"](B);`,
  far: `way["building"]["building:levels"~"^([2-9][0-9]|1[5-9])$"](B);way["building"]["height"~"^([6-9][0-9]|[1-3][0-9][0-9])"](B);way["natural"="coastline"](B);relation["natural"="water"](B);way["natural"="water"](B);`,
  horizon: `way["building"]["building:levels"~"^([2-9][0-9]|1[0-9])$"](1.215,103.68,1.42,103.98);way["building"]["height"~"^([3-9][0-9]|[1-3][0-9][0-9])"](1.215,103.68,1.42,103.98);`,
  around: `way["building"](${AROUND});way["highway"~"^(motorway|trunk|primary|secondary|tertiary)$"](B);way["leisure"~"^(park|golf_course|pitch|garden)$"](B);way["landuse"~"^(forest|grass|recreation_ground|cemetery)$"](B);way["natural"~"^(wood|scrub)$"](B);`,
};
mkdirSync(RAW, { recursive: true });
const raw = {};
for (const [name, q] of Object.entries(QUERIES)) {
  const file = `${RAW}/${name}.json`;
  if (!existsSync(file) || process.argv.includes("--fetch")) {
    const data = `[out:json][timeout:120];(${q.replaceAll("B", name === "far" || name === "around" ? WIDE : CORE).replaceAll("(1.", "(1.")});out ${name === "horizon" ? "tags bb" : "body geom"};`;
    const answer = await fetch("https://overpass-api.de/api/interpreter", {
      body: new URLSearchParams({ data }), headers: { "User-Agent": "city-map-script" }, method: "POST" });
    if (!answer.ok) throw new Error(`Overpass answered ${answer.status} for ${name}`);
    writeFileSync(file, await answer.text());
  }
  raw[name] = JSON.parse(readFileSync(file, "utf8")).elements;
}

// ---- geometry -----------------------------------------------------------------------------------
const LAT = 1.28685;
const LON = 103.85452;
const KX = 111320 * Math.cos((LAT * Math.PI) / 180);
const xz = (p) => [(p.lon - LON) * KX, -(p.lat - LAT) * 110574];
const r1 = (n) => Math.round(n * 10) / 10;
const area = (ring) => ring.reduce((s, [x, z], i) => { const [a, b] = ring[(i + 1) % ring.length]; return s + x * b - a * z; }, 0) / 2;
const centre = (ring) => [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
const inside = (x, z, ring) => {
  let yes = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [ax, az] = ring[i]; const [bx, bz] = ring[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) yes = !yes;
  }
  return yes;
};
const same = (a, b) => Math.abs(a[0] - b[0]) < 0.02 && Math.abs(a[1] - b[1]) < 0.02;
const open = (pts) => (pts.length > 1 && same(pts[0], pts.at(-1)) ? pts.slice(0, -1) : pts);
/** Ways end to end into closed rings; what never closes comes back as it is. */
function join(lines) {
  const left = lines.map((l) => [...l]);
  const rings = [];
  while (left.length) {
    let line = left.pop();
    for (let again = true; again && !same(line[0], line.at(-1)); ) {
      again = false;
      for (let i = 0; i < left.length; i += 1) {
        const o = left[i];
        if (same(line.at(-1), o[0])) line = line.concat(o.slice(1));
        else if (same(line.at(-1), o.at(-1))) line = line.concat([...o].reverse().slice(1));
        else if (same(line[0], o.at(-1))) line = o.concat(line.slice(1));
        else if (same(line[0], o[0])) line = [...o].reverse().concat(line.slice(1));
        else continue;
        left.splice(i, 1); again = true; break;
      }
    }
    rings.push(line);
  }
  return rings;
}
/** Drops points that move the outline less than `tol` metres. */
function thin(ring, tol) {
  let pts = [...ring];
  for (let i = 0; pts.length > 3 && i < pts.length; ) {
    const [a, b, c] = [pts.at(i - 1), pts[i], pts[(i + 1) % pts.length]];
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const off = len < 1e-6 ? 0 : Math.abs((c[0] - a[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (c[1] - a[1])) / len;
    if (off < tol || Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.12) pts.splice(i, 1); else i += 1;
  }
  return pts;
}
const all = [...raw.core, ...raw.green];
const once = new Map(all.map((e) => [`${e.type}${e.id}`, e]));
const things = [...once.values()];
const line = (e) => (e.geometry ?? []).map(xz);
/** Outer rings and holes of a way or a multipolygon. */
function shape(e) {
  if (e.type === "way") return { holes: [], outers: [open(line(e))] };
  const of = (role) => join((e.members ?? []).filter((m) => m.type === "way" && m.geometry && (m.role === role || (role === "outer" && m.role === "outline"))).map((m) => m.geometry.map(xz))).map(open);
  return { holes: of("inner"), outers: of("outer") };
}
const num = (v) => { const n = Number.parseFloat(v); return Number.isFinite(n) ? n : 0; };

// ---- buildings ----------------------------------------------------------------------------------
// Real heights where the map has none or a wrong one (council, architects' and Wikipedia figures).
const HEIGHT = {
  "Asia Square Tower 1": 229, "Asia Square Tower 2": 221, "West Tower": 229, "CapitaGreen": 242, "CapitaSpring": 280, "Republic Plaza": 22, "Republic Plaza Tower 1": 280,
  "Robinson Suites": 155, "The Arcade": 82, "Shenton House": 92, "TAHIR Building": 85, "Robinson Point": 87, "Robinson Centre": 90,
  "Ascott Raffles Place": 88, "18 Robinson": 180, "Capital Tower": 254, "Suntec Tower 4": 181, "UOB Plaza 1": 280, "UOB Plaza Two": 162,
  "Mapletree Anson": 90, "Lau Pa Sat": 8, "Clifford Pier": 9, "Prudential Tower": 12.5, "City House": 98, "Marina Bay Link Mall": 9,
  "Supreme Court of Singapore": 27, "Millenia Walk": 22, 4039936: 4.5, "Malacca Centre": 65, "Excelsior Hotel": 84,
  // Measured in photographs whose camera was solved from the towers round them: Tung Centre, HSBC,
  // Hitachi Tower, NTUC Centre, Maybank (three parts), Bank of China, Financial Centre Tower 3.
  46595385: 95, 510820055: 95,
  172915353: 158, 463857957: 158, 325793730: 178, 1075240988: 178, 1075553558: 178, 172916312: 178, 509003529: 244,
};
// Outlines the map has wrong or as one lump, redrawn from the same photographs: [bottom, top, outline].
const REDRAWN = {
  325793771: [ // The Sail's taller tower: a pointed blade and a lower curved body
    [0, 245, [[-148.2, 634.2], [-158.5, 620.4], [-167.1, 612.8], [-170, 610.8], [-183, 631.3], [-174, 637], [-169.2, 639.2], [-168.7, 638.4], [-163.7, 641.2], [-158, 637], [-156.5, 638.8]]],
    [0, 229, [[-170, 610.8], [-178, 605.3], [-187.6, 600.1], [-197.7, 596.4], [-212.3, 594.2], [-211.3, 603.3], [-212.2, 611.4], [-207, 614.6], [-207.6, 615.6], [-205.4, 617.2], [-183, 631.3]]],
  ],
  679032154: [[0, 100, [[-187, 396], [-160, 386], [-158, 471], [-180, 471], [-214, 453]]]], // OUE Bayfront
  // Marina Bay's blue towers: every corner stands where its columns in two photographs, taken from
  // solved cameras at the Merlion and on the hotel's roof, cross; both give the same heights to 2 m.
  116905045: [ // Marina Bay Residences: a glass wing and a lower one of balconies
    [0, 227, [[99.8, 782.1], [72.7, 798.7], [55.1, 790.7], [82.2, 774.1]]],
    [0, 207, [[79.4, 769.6], [89.5, 789], [45.6, 811.8], [35.5, 792.4]]],
  ],
  116905047: [], // a tower that is not there
  116905040: [ // Financial Centre Tower 1: a slab laid against a shaft with a slanting glass crown
    [0, 138, [[-0.5, 718.3], [-10.5, 740.3], [-46.5, 727.9], [-36.5, 706.2]]],
    [0, 150, [[-9.3, 719.3], [-19.7, 740], [-60.4, 721.9], [-50, 701.2]]],
    [150, 189, [[-9.3, 719.3], [-19.7, 740], [-60.4, 721.9], [-50, 701.2]]],
  ],
  116905042: [ // Financial Centre Tower 2 with its two lower slabs
    [0, 239, [[-42.1, 787.9], [-60.6, 807.5], [-102, 773.7], [-83.5, 754.1]]],
    [0, 202, [[-53.7, 773.7], [-72, 794], [-102.6, 769.4], [-83.9, 749]]],
    [0, 163, [[-82, 767], [-99, 783], [-112.6, 770.9], [-95.9, 755.3]]],
  ],
  116905041: [ // Financial Centre Tower 3 and the wing behind it
    [0, 240, [[8.2, 814.6], [-1.7, 853.6], [-40.3, 843.8], [-30.4, 804.8]]],
    [0, 222, [[26.1, 831.6], [17, 868], [-6, 862], [4, 826]]],
  ],
  509003526: [], 509003527: [], 509003528: [], 509003529: [],
};
// Sculpted by hand in src/render/city; the outline still goes into the data as a marker.
const HERO = new Set([46595394, 46595395, 256163011, 256163012, 171142595, 171142597, 45098520, 821764692, 116800998, 172931401, 51761904, 230082125, 182819157, 406900756, 14314416, 13262097, 3899820, 46595597, 170960936, 155980025]);
const HERO_NAMES = /^Marina Bay Sands Tower/;
// Facade pictures, in the order of tools/textures/make.mjs.
const S = { curtain: 0, dark: 1, bands: 2, punched: 3, fins: 4, grid: 5, hotel: 6, flats: 7, green: 8, colonial: 9, mall: 10, louvre: 11, classic: 12, brick: 13, mullion: 14, plain: 15 };
const STYLE = [
  [/UOB Plaza|One Raffles Place Tower 1|OUB|Bank of China/i, S.punched, "#d8d2c6"], [/One Raffles Place Tower 2/i, S.dark, "#8c9cb0"], [/Republic Plaza/i, S.dark, "#a8a9ad"],
  [/OCBC Centre/i, S.grid, "#cfcabd"], [/CapitaGreen/i, S.green, "#dfeadf"], [/CapitaSpring/i, S.mullion, "#c9ccd0"], [/Maybank/i, S.bands, "#b9cfe6"], [/HSBC/i, S.bands, "#cfd8da"],
  [/Chevron|Singapore Land Tower/i, S.bands, "#eef0f0"], [/Ocean Financial|One Raffles Quay|Asia Square|Westin|Mizuho|East Tower|West Tower/i, S.curtain, "#a9c4d2"],
  [/Marina Bay Financial|Marina Bay Residences|Marina Bay Tower|Central Park Tower|Marina One|OUE Bayfront/i, S.curtain, "#9fb8c9"], [/OUE Downtown|Capital Tower/i, S.mullion, "#bccbd8"],
  [/Shenton Tower|Robinson Suites/i, S.curtain, "#b9c6cc"], [/Swiss|Raffles City|Fairmont/i, S.hotel, "#dfe2e6"], [/Mandarin Oriental|Pan Pacific|Marina Mandarin|Parkroyal|Hotel|Ascott/i, S.hotel, "#ece6da"],
  [/Millenia|Centennial/i, S.fins, "#d6c6bd"], [/Suntec/i, S.bands, "#d9d5cc"], [/Fullerton Bay/i, S.mall, "#c9c9c4"], [/Parliament|Museum|Arts House|Victoria|City Hall|Customs|Adelphi/i, S.colonial, "#efe9dc"],
  [/Tung|Hong Leong|Samsung|Prudential|18 Robinson|Frasers|Finlayson/i, S.dark, "#b4bcc2"], [/GSH|Straits Trading|Arcade|AIA|NTUC|City House/i, S.fins, "#d8cfbf"],
];
const colourOf = (v) => {
  const names = { white: "#f2f0ea", grey: "#b5b5b2", gray: "#b5b5b2", teal: "#8fb0ae", brown: "#a88468", beige: "#e0d4bd", red: "#b5553f", blue: "#8aa6c4", black: "#50545a", silver: "#c6cacc", yellow: "#e6cf8a", green: "#8fae8c", maroon: "#7a3b33", tan: "#d2b48c" };
  const s = names[(v ?? "").toLowerCase()] ?? v ?? "";
  return /^#[0-9a-f]{6}$/i.test(s) ? s : /^#[0-9a-f]{3}$/i.test(s) ? `#${[...s.slice(1)].map((c) => c + c).join("")}` : undefined;
};
const hash = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
const lighten = (hex) => { // map colours are the whole front seen from afar; the picture already holds the dark glass
  const c = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)); const m = Math.max(...c, 1); const k = Math.max(1, 214 / m);
  return `#${c.map((v) => Math.min(255, Math.round(v * k)).toString(16).padStart(2, "0")).join("")}`; };

const lonlat = ([x, z]) => ({ lat: LAT - z / 110574, lon: LON + x / KX });
for (const [id, pieces] of Object.entries(REDRAWN)) {
  const at = things.findIndex((e) => e.id === Number(id));
  if (at < 0) throw new Error(`The map lost ${id}, which is redrawn here`);
  const [old] = things.splice(at, 1);
  for (const [low, top, ring] of pieces)
    things.push({ ...old, redrawn: true, geometry: [...ring, ring[0]].map(lonlat), tags: { ...old.tags, height: `${top}`, min_height: `${low}` } });
}
const outlines = [];
const parts = [];
const heroes = {};
for (const e of things) {
  const t = e.tags ?? {};
  const part = t["building:part"] !== undefined && t["building:part"] !== "no";
  if (!part && (t.building === undefined || t.building === "no") && !HERO.has(e.id)) continue;
  if ((num(t.layer) < 0 && !part) || t.location === "underground") continue;
  const s = shape(e);
  for (const outer of s.outers) {
    if (outer.length < 3 || Math.abs(area(outer)) < 6) continue;
    const [cx, cz] = centre(outer);
    const item = { area: Math.abs(area(outer)), cx, cz, e, holes: s.holes.filter((h) => inside(h[0][0], h[0][1], outer)), outer, t };
    (part ? parts : outlines).push(item);
  }
}
for (const o of outlines) {
  o.hero = HERO.has(o.e.id) || HERO_NAMES.test(o.t.name ?? "");
  o.parts = parts.filter((p) => inside(p.cx, p.cz, o.outer));
  for (const p of o.parts) p.of = o;
  if (o.hero) heroes[`${o.t.name ?? o.e.id}`] = thin(o.outer, 0.15).flat().map(r1);
}
const buildings = [];
const flat = (ring, tol) => thin(ring, tol).flat().map((n) => Math.round(n * 10));
const add = (item, ground) => {
  const { t, outer, holes, cx, cz } = item;
  const name = t.name ?? item.of?.t.name ?? "";
  const known = HEIGHT[t.name ?? ""] ?? HEIGHT[item.e.id];
  const levels = num(t["building:levels"]) || num(item.of?.t["building:levels"]) * (ground ? 1 : 0);
  const base = num(t.min_height) || num(t["building:min_level"]) * 4;
  let top = known ?? num(t.height);
  if (top <= base) top = levels ? levels * (levels > 25 ? 4.2 : 3.8) : item.area < 260 ? 9 + hash(cx, cz) * 3 : 10 + hash(cx, cz) * 8;
  if (top <= base) top = base + 4;
  const roof = { flat: 0, skillion: 1, gabled: 2, hipped: 3, pyramidal: 3, dome: 4, round: 5, mansard: 3, onion: 4, cone: 3 }[t["roof:shape"]] ?? 0;
  const found = STYLE.find(([re]) => re.test(name));
  const mat = t["building:material"] ?? item.of?.t["building:material"] ?? "";
  const tall = top > 40;
  const kind = t.building ?? "";
  const pick = hash(cx, cz + 7);
  // Old terraces: small, low, long and narrow. They get tiled gables.
  // Two plots at the river's bend carry one tall house, built by hand in quayside.ts.
  if (cx > -600 && cx < -590 && cz > -173 && cz < -162 && item.area < 420) return;
  const terrace = !found && top <= 17 && item.area < 420 && item.area > 40 && outer.length <= 14 && (cx < -330 || kind === "shophouse") && item.e.type === "way" && !item.of;
  if (terrace) top = 7.4 + Math.floor(pick * 3) * 1.6;
  const style = found?.[1] ?? (terrace ? S.colonial : /apart|resid/.test(kind) ? S.flats : kind === "hotel" ? S.hotel : mat === "glass" ? (pick < 0.5 ? S.curtain : S.mullion) : tall ? [S.bands, S.punched, S.fins, S.grid, S.mullion, S.dark][Math.floor(pick * 6)] : top < 7 || item.area < 90 ? S.plain : [S.mall, S.fins, S.punched, S.bands][Math.floor(pick * 4)]);
  const paint = cx > -616 && cx < -585 && cz > -200 && cz < -173 ? "#cbcac2" : ["#f0dcc4", "#dfe9e4", "#f4ead0", "#e9cfc4", "#dfe6f0", "#f3efe6", "#e6dcc0", "#cfe0dc"][Math.floor(pick * 8)];
  const tag = colourOf(t["building:colour"] ?? item.of?.t["building:colour"]);
  const tint = found?.[2] ?? (tag !== undefined ? lighten(tag) : terrace ? paint : ["#e6e0d4", "#d9dcdc", "#efe9dd", "#cfd6d8", "#e2d4c2"][Math.floor(pick * 5)]);
  // Which building a part belongs to: src/render/city/looks.ts knows the towers by this name.
  const owner = item.of === undefined ? (t.name ? "" : top > 30 ? `w${item.e.id}` : "") : (item.of.t.name ?? `w${item.of.e.id}`);
  buildings.push({ n: t.name ?? "", ...(owner && owner !== t.name ? { o: owner } : {}), b: Math.round(base * 10) / 10, t: r1(top), s: style, c: Number.parseInt(tint.slice(1), 16), r: terrace ? 2 : roof, ...(roof > 0 && num(t["roof:height"]) ? { rh: num(t["roof:height"]) } : {}), ...(t["roof:direction"] ? { rd: num(t["roof:direction"]) } : {}),
    ...(terrace ? { old: 1 } : {}), ...(colourOf(t["roof:colour"]) ? { rc: Number.parseInt(colourOf(t["roof:colour"]).slice(1), 16) } : {}), p: flat(outer, top > 60 ? 0.12 : 0.2), ...(holes.length ? { h: holes.map((h) => flat(h, 0.2)) } : {}) });
};
for (const o of outlines) {
  if (o.hero || o.t.building === "roof" && num(o.t.height) === 0) continue;
  const covered = o.parts.reduce((s, p) => s + ((num(p.t.min_height) || num(p.t["building:min_level"])) < 1 ? p.area : 0), 0);
  if (covered < o.area * 0.5 || o.e.redrawn) add(o, true);
}
for (const p of parts) if (!p.of?.hero && !(p.t["building:part"] === "roof" && num(p.t.height) === 0)) add(p, false);

// ---- the ground ---------------------------------------------------------------------------------
const LANE = { motorway: 3, trunk: 3, primary: 3, secondary: 2, tertiary: 2, residential: 2, unclassified: 2, living_street: 1.6, service: 1.3, motorway_link: 1.6, trunk_link: 1.6, primary_link: 1.6, secondary_link: 1.6 };
const under = (t) => t.tunnel !== undefined && t.tunnel !== "no" || num(t.layer) < 0 || t.covered === "yes" && t.highway === "footway" || t.location === "underground" || t.indoor === "yes";
// Before the Fullerton the road already runs at the bridge's height, as two photographs with solved cameras show.
const RAISED = new Set([22919331, 35037537, 173779730, 173779732, 528539591, 634751407, 1124074831, 1215229386]);
for (const e of things) if (RAISED.has(e.id)) e.tags = { ...e.tags, bridge: "yes", name: "Esplanade Drive" };
const bridge = (t) => t.bridge !== undefined && t.bridge !== "no";
const widthOf = (t) => num(t.width) || (t.lanes ? num(t.lanes) * 3.3 + 0.6 : (LANE[t.highway] ?? 0) * 3.3) || { footway: 2.6, cycleway: 2.6, pedestrian: 6, steps: 2.6 }[t.highway] || 0;
const ways = things.filter((e) => e.type === "way" && e.tags?.highway && !under(e.tags) && (e.geometry?.length ?? 0) > 1);
const closed = (e) => e.geometry.length > 3 && same(xz(e.geometry[0]), xz(e.geometry.at(-1)));
const plaza = ways.filter((e) => ["pedestrian", "footway"].includes(e.tags.highway) && closed(e) && (e.tags.area === "yes" || e.tags.highway === "pedestrian"));
const roads = ways.filter((e) => LANE[e.tags.highway] && !bridge(e.tags));
const walks = ways.filter((e) => ["footway", "pedestrian", "cycleway", "steps"].includes(e.tags.highway) && !bridge(e.tags) && !plaza.includes(e));

const d = (ring) => `M${ring.map(([x, z]) => `${x.toFixed(2)} ${z.toFixed(2)}`).join("L")}`;
const poly = (s) => `<path fill-rule="evenodd" d="${[...s.outers, ...s.holes].map((r) => `${d(r)}Z`).join("")}"/>`;
const stroke = (e, extra = 0) => `<path d="${d(line(e))}" fill="none" stroke-width="${widthOf(e.tags) + extra}" stroke-linecap="round" stroke-linejoin="round"/>`;
async function raster(box, size, body) {
  const { data } = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${box.x} ${box.z} ${box.size} ${box.size}"><rect x="${box.x}" y="${box.z}" width="${box.size}" height="${box.size}" fill="#000"/>${body}</svg>`), { limitInputPixels: false, unlimited: true })
    .removeAlpha().extractChannel(0).raw().toBuffer({ resolveWithObject: true });
  return data.map((v) => (v > 127 ? 1 : 0));
}
/** Exact distance, in texels, from every cell to the nearest cell whose value is `want`. */
function distance(grid, size, want) {
  const INF = 1e12;
  const out = new Float32Array(size * size);
  const f = new Float64Array(size); const v = new Int32Array(size); const zed = new Float64Array(size + 1);
  const pass = (get, put) => {
    for (let q = 0; q < size; q += 1) f[q] = get(q);
    let k = 0; v[0] = 0; zed[0] = -INF; zed[1] = INF;
    for (let q = 1; q < size; q += 1) {
      let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= zed[k]) { k -= 1; s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
      k += 1; v[k] = q; zed[k] = s; zed[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < size; q += 1) { while (zed[k + 1] < q) k += 1; put(q, (q - v[k]) ** 2 + f[v[k]]); }
  };
  for (let x = 0; x < size; x += 1) pass((q) => (grid[q * size + x] === want ? 0 : 1e9), (q, val) => { out[q * size + x] = val; });
  const row = new Float64Array(size);
  for (let y = 0; y < size; y += 1) { for (let x = 0; x < size; x += 1) row[x] = out[y * size + x]; pass((q) => row[q], (q, val) => { out[y * size + q] = Math.sqrt(val); }); }
  return out;
}
/** Bytes: 128 is the edge, one step is range/127 metres, brighter is inside. */
function signed(grid, size, metres, range, step) {
  const [to, away] = [distance(grid, size, 1), distance(grid, size, 0)];
  const n = size / step; const out = new Uint8Array(n * n); const real = new Float32Array(n * n);
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) {
    let s = 0;
    for (let a = 0; a < step; a += 1) for (let b = 0; b < step; b += 1) { const i = (y * step + a) * size + x * step + b; s += grid[i] ? away[i] - 0.5 : 0.5 - to[i]; }
    const m = (s / step / step) * metres; real[y * n + x] = m;
    out[y * n + x] = Math.max(0, Math.min(255, Math.round(128 + (m / range) * 127)));
  }
  return { bytes: out, real };
}
/** Kerbs are round where two roads meet: fills the sharp corners between them, but no central reserve. */
function roundCorners(grid, size, r, most) {
  const near = distance(grid, size, 1);
  const wide = grid.map((_, i) => (near[i] <= r ? 1 : 0));
  const back = distance(wide, size, 0);
  const add = grid.map((v, i) => (!v && back[i] > r ? 1 : 0));
  const stack = [];
  for (let i = 0; i < add.length; i += 1) {
    if (add[i] !== 1) continue;
    const patch = [i]; stack.push(i); add[i] = 2;
    while (stack.length) { const c = stack.pop(); for (const n of [c - 1, c + 1, c - size, c + size]) if (add[n] === 1) { add[n] = 2; stack.push(n); patch.push(n); } }
    if (patch.length <= most) for (const c of patch) grid[c] = 1;
  }
}
/** Takes the stairs out of an edge: three passes of a running mean over a finished distance map. */
function smooth(map, n, range) {
  const real = map.real;
  for (let pass = 0; pass < 3; pass += 1) for (const [a, b] of [[1, n], [n, 1]]) for (let y = 0; y < n; y += 1) {
    let last = real[y * b];
    for (let x = 1; x < n - 1; x += 1) { const i = y * b + x * a; const now = real[i]; real[i] = (last + now * 2 + real[i + a]) / 4; last = now; }
  }
  for (let i = 0; i < n * n; i += 1) map.bytes[i] = Math.max(0, Math.min(255, Math.round(128 + (real[i] / range) * 127)));
  return map;
}
const LAND = { size: 2048, x: -700, z: -850 };
const N = 8192;
const waters = things.filter((e) => e.tags?.natural === "water").map(shape);
const piers = things.filter((e) => e.tags?.man_made === "pier" && e.type === "way");
const black = (s) => `<g fill="#000" stroke="#000">${s}</g>`;
const white = (s) => `<g fill="#fff" stroke="none">${s}</g>`;
const pierArt = piers.map((e) => (closed(e) ? poly(shape(e)) : `<path d="${d(line(e))}" fill="none" stroke-width="4"/>`)).join("");
// Boat Quay's bank of old stone climbs inland from the mapped water line; the steps are drawn in ground.ts.
const STONES = [[-583, -222.3], [-580.1, -220.2], [-559, -134.2], [-562.5, -105.2], [-565, -82.7], [-562.5, -48.2], [-559.7, -32.7], [-544.7, 8.3], [-526.2, 41.4]];
// A stair cut into the wall across from there, beside the bridge.
const STAIR = [[-536.5, -236.6], [-536, -227.6], [-533.9, -227.9], [-530.6, -229.9], [-533.2, -234.4]];
// The wall runs straight on to it.
const CORNER = [[-499.5, -179.9], [-533.6, -228.2], [-538, -228], [-535, -223]];
const water = await raster(LAND, N, white(waters.map(poly).join("") + poly({ holes: [], outers: [STAIR] }) + poly({ holes: [], outers: [CORNER] })) + `<path d="${d(STONES)}" fill="none" stroke="#fff" stroke-width="8.4" stroke-linejoin="round"/>` + black(pierArt));
// The wide mouth of the road between the club's car park and the frangipani.
const ROUND = [[-314.6, -282], [-315, -262], [-316, -246], [-317, -237], [-323.5, -236], [-324.4, -250], [-326.5, -262], [-329, -282]];
// The paved court before the gallery, on the other side of its mouth.
const COURT = [[-322.9, -277.4], [-326.2, -272.2], [-329.7, -269.3], [-340.3, -263.3], [-344.6, -261.6], [-352, -281], [-323, -283]];
const road = await raster(LAND, N, `<g fill="none" stroke="#fff">${roads.map((e) => stroke(e)).join("")}</g>` + white(poly({ holes: [], outers: [ROUND] })) + black(poly({ holes: [], outers: [COURT] })));
const greens = things.filter((e) => ["park", "garden", "pitch"].includes(e.tags?.leisure) || ["grass", "forest", "flowerbed", "recreation_ground", "village_green"].includes(e.tags?.landuse) || ["wood", "scrub", "grassland", "park"].includes(e.tags?.natural));
const built = [...outlines, ...parts.filter((p) => !p.of && num(p.t.min_height) < 3)];
const buildingArt = built.map((o) => poly({ holes: o.holes, outers: [o.outer] })).join("");
const notLawn = black(buildingArt + plaza.map((e) => poly(shape(e))).join("") + pierArt) + `<g stroke="#000" fill="none">${roads.map((e) => stroke(e, 5)).join("")}${walks.map((e) => stroke(e)).join("")}</g>`;
// Merlion Park is paved up to the water.
const PARK = [[-34, -26], [36, -26], [36, 14], [14, 30], [-6, 60], [-34, 60]];
// Grass the map does not know, by the Padang: beside the club's car park, under the frangipani, before the museum.
// The last one lies behind the raised walk by the river.
const BEDS = [[[-453.5, -135], [-520.5, -222], [-514, -227], [-447, -140]], [[-307.5, -278], [-313.2, -277], [-314.4, -262], [-313.4, -246], [-311.2, -244], [-311.4, -266]], [[-322.8, -233], [-324.2, -243], [-325.6, -254], [-333, -261], [-347.5, -259], [-347.5, -253], [-335, -254], [-329.4, -249], [-327, -233]], [[-336, -227], [-341, -222], [-351, -216], [-349, -207], [-341, -205], [-334, -212]]];
const lawn = await raster(LAND, N, white(greens.map(shape).map(poly).join("")) + notLawn + black(poly({ holes: [], outers: [PARK] })) + BEDS.map((ring) => white(poly({ holes: [], outers: [ring] }))).join(""));
const solid = await raster(LAND, N, white(buildingArt));
// Empty ground far from any house, road or walk is grass: the reclaimed land south of the towers.
const busy = await raster(LAND, N, white(buildingArt) + `<g stroke="#fff" fill="none">${roads.map((e) => stroke(e)).join("")}</g>` + white(plaza.map((e) => poly(shape(e))).join("")));
const lonely = distance(busy, N, 1);
const waterSide = distance(water, N, 1);
for (let i = 0; i < N * N; i += 1) { if (water[i]) { lawn[i] = 0; road[i] = 0; } else if (lonely[i] > 34 * 4 && waterSide[i] > 9 * 4) lawn[i] = 1; }
roundCorners(road, N, 24, 1600);
const maps = { grass: smooth(signed(lawn, N, 0.25, 8, 2), N / 2, 8), road: smooth(signed(road, N, 0.25, 8, 2), N / 2, 8), water: signed(water, N, 0.25, 8, 2) };
const half = N / 2;
const rgb = Buffer.alloc(half * half * 3);
for (let i = 0; i < half * half; i += 1) { rgb[i * 3] = maps.road.bytes[i]; rgb[i * 3 + 1] = maps.grass.bytes[i]; rgb[i * 3 + 2] = maps.water.bytes[i]; }
await sharp(rgb, { raw: { channels: 3, height: half, width: half } }).webp({ lossless: true }).toFile("assets/city/land.webp");

// Runs per metre row, for the rules: [start, length, start, length ...] of cells that are water, lawn or road.
const runs = (m, edge) => Array.from({ length: LAND.size }, (_, z) => {
  const out = []; let from = -1;
  for (let x = 0; x <= LAND.size; x += 1) {
    const yes = x < LAND.size && (m.real[z * 2 * half + x * 2] + m.real[z * 2 * half + x * 2 + 1] + m.real[(z * 2 + 1) * half + x * 2] + m.real[(z * 2 + 1) * half + x * 2 + 1]) / 4 > edge;
    if (yes && from < 0) from = x; else if (!yes && from >= 0) { out.push(from, x - from); from = -1; }
  }
  return out.map((n) => n.toString(36)).join(" ");
}).join(",");

// Wide land: the coast is drawn as a line and the sea filled from a point known to be wet.
const FAR = { size: 8192, x: -3772, z: -3922 };
const F = 2048;
const coast = raw.far.filter((e) => e.tags?.natural === "coastline").map((e) => `<path d="${d(line(e))}" fill="none" stroke="#fff" stroke-width="9"/>`).join("") + `<path d="M-3421 2631L-3900 2650" fill="none" stroke="#fff" stroke-width="9"/>`;
const shore = await raster(FAR, F, coast);
const lakes = await raster(FAR, F, white(raw.far.filter((e) => e.tags?.natural === "water").map(shape).map(poly).join("")));
const sea = Uint8Array.from(lakes);
const start = [Math.round((2400 - FAR.x) / 4), Math.round((2300 - FAR.z) / 4)];
const stack = [start[1] * F + start[0]]; let filled = 0;
const seen = Uint8Array.from(shore);
while (stack.length) { const i = stack.pop(); if (seen[i]) continue; seen[i] = 1; sea[i] = 1; filled += 1; const x = i % F; if (x > 0) stack.push(i - 1); if (x < F - 1) stack.push(i + 1); if (i >= F) stack.push(i - F); if (i < F * (F - 1)) stack.push(i + F); }
const farMap = signed(sea, F, 4, 64, 1).bytes;
const town = (test) => raw.around.filter((e) => (e.geometry?.length ?? 0) > 1 && test(e.tags ?? {}));
const farRoad = await raster(FAR, F, `<g stroke="#fff">${town((t) => t.highway && !under(t)).map((e) => stroke(e, 3)).join("")}</g>`);
const farGreen = await raster(FAR, F, white(town((t) => t.leisure || t.landuse || t.natural).map(shape).map(poly).join("")));
const farBytes = Buffer.alloc(F * F * 3);
for (let i = 0; i < F * F; i += 1) farBytes.set([farRoad[i] * 255, farGreen[i] * 255, farMap[i]], i * 3);
await sharp(farBytes, { raw: { channels: 3, height: F, width: F } }).webp({ lossless: true }).toFile("assets/city/farland.webp");

// The quay walls, traced along the edge of the finished water map so that wall and water always agree.
function contour(real, n, metres, box) {
  const at = (x, z) => real[z * n + x];
  const next = new Map();
  const cut = (a, b, pa, pb) => { const t = a / (a - b); return [pa[0] + (pb[0] - pa[0]) * t, pa[1] + (pb[1] - pa[1]) * t]; };
  // A crossing is named after the grid edge it lies on: where the water map is exactly 0 several edges
  // cross in one point, and naming by the point lost a quarter of the shore.
  const edge = (i, x, z) => (i === 0 ? `h${x},${z}` : i === 2 ? `h${x},${z + 1}` : i === 3 ? `v${x},${z}` : `v${x + 1},${z}`);
  for (let z = 0; z < n - 1; z += 1) for (let x = 0; x < n - 1; x += 1) {
    const c = [at(x, z), at(x + 1, z), at(x + 1, z + 1), at(x, z + 1)];
    const code = c.reduce((s, v, i) => s | (v > 0 ? 1 << i : 0), 0);
    if (code === 0 || code === 15) continue;
    const p = [[x, z], [x + 1, z], [x + 1, z + 1], [x, z + 1]];
    const e = (i) => { const j = (i + 1) % 4; return i < 2 ? cut(c[i], c[j], p[i], p[j]) : cut(c[j], c[i], p[j], p[i]); };
    // Walk with the water on the left hand side of the drawing.
    const table = { 1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 0], [1, 2]], 6: [[0, 2]], 7: [[3, 2]], 8: [[2, 3]], 9: [[2, 0]], 10: [[0, 1], [2, 3]], 11: [[2, 1]], 12: [[1, 3]], 13: [[1, 0]], 14: [[0, 3]] }[code];
    for (const [a, b] of table) next.set(edge(a, x, z), [e(a), e(b), edge(b, x, z)]);
  }
  const lines = [];
  const starts = new Set(next.keys());
  for (const v of next.values()) starts.delete(v[2]);
  for (const from of [...starts, ...next.keys()]) {
    let k = from; if (!next.has(k)) continue;
    const pts = [next.get(k)[0]];
    while (next.has(k)) { const [, b, to] = next.get(k); next.delete(k); pts.push(b); k = to; }
    lines.push(pts.map(([x, z]) => [box.x + (x + 0.5) * metres, box.z + (z + 0.5) * metres]));
  }
  return lines;
}
const quays = contour(maps.water.real, half, 0.5, LAND).filter((l) => l.length > 12).map((l) => { const c = same(l[0], l.at(-1)); const t = thin(open(l), 0.12); return (c ? [...t, t[0]] : t).flat().map(r1); });

// ---- bridges: a deck climbs 4 in 100 from where it leaves the ground, up to its cap -------------------
const decks = ways.filter((e) => bridge(e.tags) && !closed(e) && widthOf(e.tags) > 0 && e.tags.name !== "OCBC Skyway" && !/Helix/.test(e.tags.name ?? "") && e.tags.highway !== "steps" && e.tags.highway !== "service");
const wet = (x, z) => { const [i, j] = [Math.floor((x - LAND.x) * 2), Math.floor((z - LAND.z) * 2)]; return i >= 0 && j >= 0 && i < half && j < half && maps.water.real[j * half + i] > 0; };
const nodeKey = (p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
// (The crossings before the Fullerton lie on the raised road and do not bring it down.)
const grounded = new Set(ways.filter((e) => !bridge(e.tags)).flatMap((e) => line(e).filter(([x, z]) => !(x > -101 && x < -60 && z > 10 && z < 100)).map(nodeKey)));
const dense = decks.map((e) => {
  const pts = line(e); const out = [pts[0]];
  for (let i = 1; i < pts.length; i += 1) { const [a, b] = [pts[i - 1], pts[i]]; const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6); for (let k = 1; k <= n; k += 1) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); }
  return { e, foot: ["footway", "pedestrian", "cycleway"].includes(e.tags.highway), pts: out };
});
const graph = new Map();
for (const b of dense) for (let i = 1; i < b.pts.length; i += 1) { const [p, q] = [b.pts[i - 1], b.pts[i]]; const len = Math.hypot(p[0] - q[0], p[1] - q[1]); for (const [m, n] of [[p, q], [q, p]]) { const k = nodeKey(m); graph.set(k, [...(graph.get(k) ?? []), [nodeKey(n), len]]); } }
const reach = new Map(); let front = [...graph.keys()].filter((k) => grounded.has(k)).map((k) => [k, 0]);
while (front.length) { front.sort((a, b) => a[1] - b[1]); const [k, far] = front.shift(); if (reach.has(k)) continue; reach.set(k, far); for (const [n, len] of graph.get(k) ?? []) if (!reach.has(n)) front.push([n, far + len]); }
const CAP = { motorway: 20, motorway_link: 20, trunk: 6, primary: 6 };
const bridges = dense.map(({ e, foot, pts }) => {
  // The pavements of Esplanade Drive are part of the drive's own deck, not beams beside it.
  if (foot && !e.tags.name && pts.every(([x, z]) => x > -95 && x < 5 && z > -280 && z < 25)) return undefined;
  const overWater = pts.some(([x, z]) => wet(x, z));
  if (foot && !overWater) { return pts.length > 3 ? { f: 1, n: e.tags.name ?? "", w: 3, p: pts.flatMap(([x, z]) => [r1(x), 5.6, r1(z)]) } : undefined; }
  // Esplanade Drive leaves the bank high: the walk by the bay passes under it.
  const steep = e.tags.name === "Esplanade Drive";
  // The Jubilee Bridge climbs to five metres in the middle, measured on two photographs.
  const jubilee = e.tags.name === "Jubilee Bridge";
  const cap = steep ? 5.1 : jubilee ? 5.5 : (CAP[e.tags.highway] ?? 4.5);
  return { ...(foot ? { f: 1 } : {}), n: e.tags.name ?? "", w: r1(widthOf(e.tags)), p: pts.flatMap((p) => { const far = reach.get(nodeKey(p)) ?? 400; const h = far * (steep ? 0.115 : jubilee ? 0.085 : 0.045); return [r1(p[0]), Math.round(100 * cap * Math.tanh(h / cap)) / 100, r1(p[1])]; }) };
}).filter(Boolean);

// ---- road paint: a centre line for every two-way street, lane lines for the wide ones ------------------
const paint = roads.filter((e) => ["motorway", "trunk", "primary", "secondary", "tertiary"].includes(e.tags.highway)).map((e) => ({ l: Math.max(1, Math.round((widthOf(e.tags) - 0.6) / 3.3)), p: line(e).flat().map(r1) }));

// ---- trees --------------------------------------------------------------------------------------
const cell = (m, x, z) => { const [i, j] = [Math.floor((x - LAND.x) * 2), Math.floor((z - LAND.z) * 2)]; return i >= 0 && j >= 0 && i < half && j < half ? m.real[j * half + i] : -99; };
const blocked = (x, z) => { const [i, j] = [Math.floor((x - LAND.x) * 4), Math.floor((z - LAND.z) * 4)]; return i < 8 || j < 8 || i >= N - 8 || j >= N - 8 || [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]].some(([a, b]) => solid[(j + b) * N + i + a]); };
const trees = [];
const PADANG = [[-312.6, -256.4], [-346.2, -231.4], [-333.4, -220.8], [-303.4, -230.6], [-287, -204], [-289, -189], [-352, -221], [-318, -207]];
const near = new Map();
const raised = dense.filter(({ e }) => e.tags.name === "Esplanade Drive").flatMap(({ pts }) => pts);
const plant = (x, z, kind, gap) => {
  if (x > -180 && x < -85 && z > 185 && z < 310) kind = 2; // the great dark crowns behind Clifford Square
  if (x > -30 && x < -4 && z > -8 && z < 52 && hash(z, x) < 0.55) kind = 1; // palms flank the Merlion
  // The Padang's near corner is open: four rain trees, and the clubhouse in full view.
  if (x > -372 && x < -235 && z > -338 && z < -192 && !PADANG.some(([a, b]) => Math.hypot(a - x, b - z) < 0.5)) return;
  if (x > 380 && x < 575 && z > -190 && z < -90) return; // the Float's stage is a football pitch
  if (Math.hypot(x + 584, z - 62.5) < 1) return; // an awning hangs there
  if (z > 5 && z < 150 && raised.some(([a, b]) => Math.hypot(a - x, b - z) < 9.5)) return;
  if (cell(maps.water, x, z) > -1.6 || cell(maps.road, x, z) > -0.9 || blocked(x, z)) return;
  const [i, j] = [Math.floor(x / 10), Math.floor(z / 10)];
  for (let a = -1; a <= 1; a += 1) for (let b = -1; b <= 1; b += 1) for (const o of near.get(`${i + a},${j + b}`) ?? []) if (Math.hypot(o[0] - x, o[1] - z) < gap) return;
  const k = `${i},${j}`; near.set(k, [...(near.get(k) ?? []), [x, z]]);
  trees.push(Math.round(x * 10), Math.round(z * 10), kind);
};
const kindOf = (t, x, z) => (/arecaceae|palm|roystonea/i.test(`${t.genus} ${t.species} ${t["leaf_type"]} ${t.taxon}`) ? 1 : /samanea|rain/i.test(`${t.genus} ${t.species} ${t.name}`) ? 2 : hash(x, z) < 0.2 ? 2 : 0);
for (const e of things) if (e.type === "node" && e.tags?.natural === "tree") { const [x, z] = xz(e); plant(x, z, kindOf(e.tags, x, z), 2.5); }
for (const [x, z] of PADANG) plant(x, z, 2, 0);
const mapped = trees.length / 3;
for (let x = -118; x < -84; x += 11) for (let z = 205; z < 300; z += 11) plant(x + hash(x, z) * 4, z + hash(z, x) * 4, 2, 7);
const along = (pts, step, off, use) => { let carry = 0; for (let i = 1; i < pts.length; i += 1) { const [a, b] = [pts[i - 1], pts[i]]; const len = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = step - carry; s < len; s += step) { const t = s / len; use(a[0] + (b[0] - a[0]) * t - ((b[1] - a[1]) / len) * off, a[1] + (b[1] - a[1]) * t + ((b[0] - a[0]) / len) * off); } carry = (carry + len) % step; } };
// The river's banks, as photographs show them: a second row of low trees before the parliament and big
// crowns behind it; small ones along the quay under the towers; bushy ones between the old houses.
const bank = (points, gap, off, kind, most = 1) => along(points, gap, off, (x, z) => { if (hash(x, z) < most) plant(x, z, kind, gap * 0.6); });
const PARLIAMENT = [[-533.9, -223.7], [-455.2, -121.7]];
bank(PARLIAMENT, 9, -12.5, 0); bank(PARLIAMENT, 14, -20, 2);
bank([[-535.2, -236.2], [-546.2, -250.5]], 6.2, -3.4, 0); bank([[-535.2, -236.2], [-546.2, -250.5]], 7, -10, 2);
bank([[-465, 104.8], [-347, 127.8]], 8.5, 5, 0, 0.75);
bank([[-565, -82.7], [-562.5, -48.2], [-559.7, -32.7], [-544.7, 8.3], [-526.2, 41.4], [-488.6, 83.3]], 10, 9, 0, 0.75);
for (const e of things) if (e.tags?.natural === "tree_row") along(line(e), 8, 0, (x, z) => plant(x, z, kindOf(e.tags, x, z), 5));
for (const e of roads) if (["trunk", "primary", "secondary", "tertiary", "unclassified", "residential"].includes(e.tags.highway)) for (const s of [-1, 1]) along(line(e), 9.5, s * (widthOf(e.tags) / 2 + 2.6), (x, z) => plant(x, z, hash(x, z) < 0.3 ? 2 : 0, 7.5));
for (let x = LAND.x; x < LAND.x + LAND.size; x += 9) for (let z = LAND.z; z < LAND.z + LAND.size; z += 9) { const [a, b] = [x + hash(x, z) * 8, z + hash(z, x) * 8]; if (cell(maps.grass, a, b) > 1.4 && cell(maps.grass, a, b) < 14 && hash(a, b) < 0.8) plant(a, b, hash(b, a) < 0.16 ? 1 : hash(b, a) < 0.45 ? 2 : 0, 7.5); }

// ---- the town beyond ----------------------------------------------------------------------------
const beyond = [...new Map([...raw.far, ...raw.around].filter((e) => e.type === "way" && e.tags?.building && e.tags.building !== "roof").map((e) => [e.id, e])).values()].map((e) => ({ ring: thin(open(line(e)), 1.5), t: e.tags })).filter(({ ring }) => { const [x, z] = centre(ring); return ring.length > 2 && Math.abs(area(ring)) > 45 && !(x > -889 && x < 1780 && z > -846 && z < 1144); })
  .map(({ ring, t }) => ({ s: /resid|apart/.test(t.building) ? S.flats : [S.bands, S.punched, S.curtain, S.hotel][Math.floor(hash(ring[0][0], ring[0][1]) * 4)], t: r1(num(t.height) || num(t["building:levels"]) * 3.1 || (/resid|apart/.test(t.building) ? 34 : Math.abs(area(ring)) < 350 ? 10 : 12 + hash(ring[0][1], ring[0][0]) * 14)), p: flat(ring, 1.5) }));

// Crowns of the woods, parks and streets round the fine map: x, z, radius, height, in metres. The hills stand in the crowns' height.
const woods = [];
{
  const houses = await raster(FAR, F, white(beyond.map(({ p }) => poly({ holes: [], outers: [Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2] / 10, p[i * 2 + 1] / 10])] })).join("")));
  const HILLS = [[1.2945, 103.8465, 42, 190], [1.2848, 103.8393, 34, 130], [1.2957, 103.8402, 16, 160]].map(([lat, lon, h, wide]) => [...xz({ lat, lon }), h, wide]);
  const step = 17;
  for (let x0 = -3400; x0 < 3400; x0 += step) for (let z0 = -3400; z0 < 3400; z0 += step) {
    const [x, z] = [x0 + hash(x0, z0) * step, z0 + hash(z0, x0) * step];
    if (Math.hypot(x, z) > 3400 || (x > LAND.x && x < LAND.x + LAND.size && z > LAND.z && z < LAND.z + LAND.size)) continue;
    const i = Math.floor((z - FAR.z) / 4) * F + Math.floor((x - FAR.x) / 4);
    if (sea[i] || shore[i] || farRoad[i] || houses[i]) continue;
    const hill = HILLS.reduce((s, [hx, hz, h, wide]) => s + h * Math.exp(-((Math.hypot(x - hx, z - hz) / wide) ** 2)), 0);
    if (hash(x, z) > (hill > 5 ? 1 : farGreen[i] ? 0.62 : 0.3)) continue;
    woods.push(Math.round(x), Math.round(z), Math.round(7 + hash(z, x) * 5), Math.round(9 + hash(x + z, x) * 7 + hill));
  }
}

// The tall blocks 2.9 to 11 km away, by their real place and height: x, z, width, depth and height in metres.
const drawnTo = [0, 1].flatMap((k) => { const all = beyond.flatMap(({ p }) => p.filter((_, i) => i % 2 === k)); return [all.reduce((a, b) => Math.min(a, b)) / 10, all.reduce((a, b) => Math.max(a, b)) / 10]; });
const tall = raw.horizon.flatMap((e) => {
  const [a, c] = [xz({ lat: e.bounds.minlat, lon: e.bounds.minlon }), xz({ lat: e.bounds.maxlat, lon: e.bounds.maxlon })];
  const [x, z] = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]; const far = Math.hypot(x, z);
  const h = num(e.tags.height) || num(e.tags["building:levels"]) * 3.1;
  // What stands on the ground we draw is among the far houses already.
  const drawn = x > drawnTo[0] && x < drawnTo[1] && z > drawnTo[2] && z < drawnTo[3];
  if (drawn || far > 20000 || h < (far > 11000 ? 40 : 28)) return [];
  return [x, z, Math.max(12, Math.abs(c[0] - a[0]) * 0.8), Math.max(12, Math.abs(c[1] - a[1]) * 0.8), h].map(Math.round);
});
console.log({ drawnTo, tall: tall.length / 5 });

// ---- the horizon --------------------------------------------------------------------------------
// What stands beyond the ground we draw, seen from the Merlion: u = compass angle, v = height over distance.
// Red: a building and how clear it is in the haze. Green: its brightness. Blue: hills, trees and cranes.
{
  const [W, H, TOP] = [8192, 128, 0.05];
  const px = (x, z) => (((Math.atan2(x, z) / (2 * Math.PI)) % 1) + 1) % 1 * W;
  const row = (up) => H - (up / TOP) * H;
  const blocks = raw.horizon.map((e) => {
    const [ax, az] = xz({ lat: e.bounds.minlat, lon: e.bounds.minlon }); const [bx, bz] = xz({ lat: e.bounds.maxlat, lon: e.bounds.maxlon });
    const [x, z] = [(ax + bx) / 2, (az + bz) / 2]; const far = Math.hypot(x, z);
    return { far, h: num(e.tags.height) || num(e.tags["building:levels"]) * 3.1, u: px(x, z), w: ((Math.hypot(bx - ax, bz - az) * 0.6) / far / (2 * Math.PI)) * W };
  }).filter((o) => o.far > 3350 && o.far < 14000 && o.h > 20).sort((a, b) => b.far - a.far);
  const town = blocks.map((o) => {
    const [clear, light] = [Math.exp(-(o.far - 3000) / 7500), 0.62 + 0.38 * hash(o.u, o.far)];
    const top = row(o.h / o.far);
    return `<rect x="${o.u - o.w / 2}" y="${top}" width="${o.w}" height="${H - top}" fill="rgb(${Math.round(clear * 255)},${Math.round(light * 255)},0)"/><rect x="${o.u - o.w / 2}" y="${top}" width="${o.w * 0.35}" height="${H - top}" fill="rgb(${Math.round(clear * 255)},${Math.round(light * 190)},0)"/>`;
  }).join("");
  // Ridges by their real place and height: Faber, Telok Blangah, Kent Ridge, Bukit Timah, Gombak, Sentosa's two.
  const ridges = [[1.2725, 103.8175, 105, 520], [1.279, 103.805, 88, 420], [1.2815, 103.7885, 72, 650], [1.3546, 103.7764, 163, 900], [1.359, 103.76, 133, 600], [1.2555, 103.8175, 58, 420], [1.249, 103.833, 80, 380]].map(([lat, lon, h, wide]) => { const [x, z] = xz({ lat, lon }); const far = Math.hypot(x, z); return { far, h, u: px(x, z), w: (wide / far / (2 * Math.PI)) * W }; });
  let path = `M0 ${H}`;
  for (let u = 0; u <= W; u += 4) { const wood = 0.0042 + 0.0011 * Math.sin(u * 0.021) + 0.0007 * hash(u, 3); path += `L${u} ${row(Math.max(wood, ...ridges.map((r) => (r.h / r.far) * Math.exp(-(((u - r.u) / r.w) ** 2)) + 0.0006 * hash(u, 5))))}`; }
  const [near, far] = [xz({ lat: 1.272, lon: 103.79 }), xz({ lat: 1.283, lon: 103.765 })];
  const cranes = Array.from({ length: 30 }, (_, i) => { const t = i / 29; const [x, z] = [near[0] + (far[0] - near[0]) * t, near[1] + (far[1] - near[1]) * t]; const [u, y] = [px(x, z), row(118 / Math.hypot(x, z))]; return `<path d="M${u} ${H}V${y}M${u} ${y + 6}L${u + 7} ${y + 2}" stroke="#00f" stroke-width="1.1" fill="none"/>`; }).join("");
  const layer = async (s) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%"/>${s}</svg>`)).removeAlpha().raw().toBuffer();
  const [a, b] = [await layer(town), await layer(`${cranes}<path d="${path}L${W} ${H}Z" fill="#00f"/>`)];
  for (let i = 0; i < a.length; i += 3) a[i + 2] = b[i + 2];
  await sharp(a, { raw: { channels: 3, height: H, width: W } }).webp({ lossless: true }).toFile("assets/city/horizon.webp");
  console.log({ horizon: blocks.length });
}

writeFileSync("src/world/data/city.json", JSON.stringify({ about: "(c) OpenStreetMap contributors, ODbL 1.0. Made by tools/osm/build.mjs", beyond, bridges, buildings, far: FAR, grass: runs(maps.grass, 0), heroes, land: LAND, paint, quays, road: runs(maps.road, 0), tall, trees, water: runs(maps.water, 0), woods }));
console.log({ woods: woods.length / 4, beyond: beyond.length, bridges: bridges.length, buildings: buildings.length, heroes: Object.keys(heroes), quays: quays.length, sea: filled, trees: trees.length / 3, treesOnTheMap: mapped });
