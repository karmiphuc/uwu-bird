// Fronts of the real towers, drawn by rule and not from a picture: windows, mullions, spandrels and
// blinds stay sharp at any distance, and melt into their own average colour before they can shimmer.
// The texture coordinate counts bays and storeys; the style rides on it in steps of STRIDE.
import { Color, DataTexture, NearestFilter, type Texture } from "three";
import {
  abs,
  attribute,
  cameraPosition,
  float,
  floor,
  fract,
  fwidth,
  max,
  min,
  mix,
  normalLocal,
  normalWorld,
  positionWorld,
  saturate,
  sin,
  smoothstep,
  step,
  texture,
  transformNormalToView,
  uv,
  vec2,
  vec3,
} from "three/tsl";
import { MeshPhysicalNodeMaterial, type Node } from "three/webgpu";

type Num = Node<"float">;

export const STRIDE = 128;
/** Added to the storey of a part that does not stand on the street, so it gets no lobby. */
export const ALOFT = 96;
interface IStyle {
  /** Metres: one bay and one storey. */
  readonly bay: number;
  readonly floor: number;
  /** Share of the bay and of the storey that is window. */
  readonly w: number;
  readonly h: number;
  /** Panes across one window, and the frame between them as a share of a pane. */
  readonly panes: number;
  readonly frame: number;
  /** 1 = the wall between the windows is coated glass or metal too. */
  readonly gloss: number;
  /** How much of the sky the glass gives back. */
  readonly mirror: number;
  /** What the glass makes of a white sky. */
  readonly glass: number;
  /** Share of the panes that are closed by a panel in the colour of the wall. */
  readonly dash: number;
}
const style = (
  bay: number,
  storey: number,
  w: number,
  h: number,
  panes: number,
  frame: number,
  gloss: number,
  mirror: number,
  glass = 0x55636a,
  dash = 0,
): IStyle => ({ bay, dash, floor: storey, frame, glass, gloss, h, mirror, panes, w });
/** In the order tools/osm/build.mjs numbers them; looks.ts adds the towers known from photographs. */
export const STYLES: IStyle[] = [
  style(3, 4.1, 0.97, 0.74, 2, 0.045, 1, 0.9, 0x5f8296), // curtain
  style(3, 4, 0.96, 0.7, 2, 0.05, 1, 0.85, 0x4a5a64), // dark
  style(6, 3.9, 1, 0.48, 4, 0.04, 0, 0.7), // bands
  style(3.2, 3.8, 0.56, 0.52, 1, 0.06, 0, 0.6), // punched
  style(1.6, 3.9, 0.62, 0.86, 1, 0.05, 0, 0.6), // fins
  style(5.4, 3.9, 0.8, 0.72, 3, 0.05, 0, 0.6), // grid
  style(4.2, 3.3, 0.72, 0.62, 2, 0.05, 0, 0.5), // hotel
  style(3.6, 3, 0.6, 0.48, 3, 0.07, 0, 0.4), // flats
  style(4, 4.2, 0.9, 0.7, 2, 0.05, 0.3, 0.6), // green
  style(2, 3.9, 0.5, 0.6, 2, 0.1, 0, 0.12), // colonial
  style(7, 5, 0.72, 0.5, 4, 0.04, 0, 0.35), // mall
  style(3, 3.8, 0.84, 0.82, 5, 0.3, 0, 0.2), // louvre
  style(3.4, 4.4, 0.42, 0.58, 2, 0.1, 0, 0.15), // classic
  style(3.2, 3.8, 0.46, 0.5, 2, 0.09, 0, 0.2), // brick
  style(1.5, 4, 0.86, 0.8, 1, 0.05, 0.75, 0.85, 0x6b8390), // mullion
  style(6, 4, 0.3, 0.3, 2, 0.06, 0, 0.2), // plain
];
/** Adds a front of its own and gives its number. */
export const glaze = (...of: Parameters<typeof style>): number => STYLES.push(style(...of)) - 1;

/** Share of a pixel `wide` that lies on [0, on] of every unit: a box filter, exact at any size. */
const pulse = (x: Num, on: Num, wide: Num) => {
  const upTo = (t: Num) =>
    floor(t)
      .mul(on)
      .add(min(fract(t), on));
  return upTo(x.add(wide.mul(0.5)))
    .sub(upTo(x.sub(wide.mul(0.5))))
    .div(wide);
};
const hash = (a: Num, b: Num, salt: number) =>
  fract(sin(a.mul(12.9898).add(b.mul(78.233)).add(salt)).mul(43758.5453));

function table(): DataTexture {
  const n = STYLES.length;
  const data = new Uint8Array(n * 3 * 4);
  const c = new Color();
  STYLES.forEach((s, i) => {
    c.set(s.glass);
    // Roots, so that dark glass keeps its colour in a byte.
    const rows = [
      [s.w, s.h, s.panes / 8, s.frame],
      [s.gloss, s.mirror, s.dash, s.bay / 10],
      [Math.sqrt(c.r), Math.sqrt(c.g), Math.sqrt(c.b), s.floor / 10],
    ];
    rows.forEach((row, j) =>
      row.forEach((v, k) => (data[(j * n + i) * 4 + k] = Math.round(v * 255))),
    );
  });
  const t = new DataTexture(data, n, 3);
  t.minFilter = NearestFilter;
  t.magFilter = NearestFilter;
  t.needsUpdate = true;
  return t;
}

export function facadeMaterial(grime: Texture): MeshPhysicalNodeMaterial {
  const material = new MeshPhysicalNodeMaterial();
  const at = uv();
  const kind = floor(at.x.div(STRIDE));
  const u = at.x.sub(kind.mul(STRIDE));
  const v = at.y;
  const look = table();
  const row = (k: number) => texture(look, vec2(kind.add(0.5).div(STYLES.length), (k + 0.5) / 3));
  const a = row(0);
  const c = row(1);
  const size = row(2);
  const root = size.rgb;
  const pure = root.mul(root);
  const du = max(fwidth(at.x), 0.002);
  const dv = max(fwidth(v), 0.002);
  // The street storey is a tall lobby behind clear glass.
  const lobby = step(v, 1);
  const w = mix(a.r, float(0.9), lobby);
  const h = mix(a.g, float(0.86), lobby);
  const gloss = c.r;
  const tinted = mix(vec3(pure.dot(vec3(0.24, 0.66, 0.1))), pure, 0.76)
    .mul(c.g.mul(0.5).add(0.65))
    .add(vec3(0.043, 0.056, 0.072).mul(float(1).sub(c.g)));
  const x = u.sub(float(1).sub(w).mul(0.5));
  const y = v.sub(float(1).sub(h).mul(0.42));
  const panes = max(a.b.mul(8), 1);
  const px = fract(x).div(w).mul(panes);
  const bars = pulse(px.add(a.a.mul(0.5)), a.a, du.div(w).mul(panes));
  // One number for each pane; far away, where a pane is less than a pixel, its average.
  // A room behind a window is one unit; a curtain wall is cut into single panes, two to a storey.
  const curtain = step(0.5, gloss).mul(float(1).sub(lobby));
  const far = smoothstep(
    0.35,
    1.1,
    max(du.mul(mix(float(1), panes, curtain)), dv.mul(curtain.add(1))),
  );
  const roomU = floor(x).add(floor(px).div(panes).mul(curtain));
  const half = floor(fract(y).mul(2)).mul(0.5).mul(curtain);
  const roomV = floor(y).add(half);
  const shut = step(hash(roomU, roomV, 8.3), c.b.sub(0.002)).mul(float(1).sub(lobby));
  const open = pulse(x, w, du)
    .mul(pulse(y, h, dv))
    .mul(float(1).sub(mix(shut, c.b, far)));
  const luck = mix(hash(roomU.add(kind.mul(7)), roomV, 1.7), float(0.5), far);
  const blind = mix(
    step(float(1).sub(luck.mul(luck).mul(0.85)), fract(y).div(h)),
    float(0.2),
    far,
  ).mul(float(1).sub(lobby));
  const paint = attribute("color", "vec3");
  const wallDirt = texture(
    grime,
    vec2(positionWorld.x.add(positionWorld.z).div(17), positionWorld.y.div(37)),
  );
  const worn = float(1)
    .sub(smoothstep(0.42, 0.75, wallDirt.r).mul(0.16))
    .sub(wallDirt.g.mul(0.14));
  // Cladding comes in panels: a thin dark joint runs round each bay and storey.
  const joint = max(pulse(u.add(0.012), float(0.024), du), pulse(v.add(0.008), float(0.016), dv));
  // Blocks of flats show columns of loggias in shade between their bays, from very far off too.
  const flats = step(abs(kind.sub(7)), 0.5);
  const recess = mix(float(1), float(0.55), pulse(u.div(3), float(0.34), du.div(3)).mul(flats));
  // A clean white wall still swallows a third of the light.
  const wall = mix(
    paint
      .mul(worn)
      .mul(recess)
      .mul(0.68)
      .mul(float(1).sub(joint.mul(0.4))),
    paint,
    gloss,
  ).toVar();
  // Glass is a tinted mirror; behind clear panes some rooms are lighter than others.
  // Looking down, it gives back the streets and not the sky: a real city is dark there.
  const look3 = positionWorld.sub(cameraPosition).normalize();
  const falling = look3.y;
  const streets = mix(float(0.72), float(1.85), smoothstep(-0.04, 0.14, falling));
  // At eye level a mirror wall gives back the towers across the street: darker shapes with a skyline
  // of their own, broken by panes that hang askew. Above them it is all sky.
  const mirrored = saturate(c.g.mul(1.25)).mul(float(1).sub(lobby));
  const lean = hash(roomU, roomV, 3.1);
  const askew = lean.sub(0.5).mul(float(1).sub(far));
  // Whole storeys of glass hang askew together, so the picture in them is ragged from afar too.
  const bent = hash(floor(y), kind, 4.7).sub(0.5).mul(float(1).sub(far));
  // The picture in the glass runs on over the whole wall; every pane shifts its own bit of it a little.
  const wallwards = step(normalWorld.z.abs(), normalWorld.x.abs());
  const [along, high] = [
    mix(positionWorld.x, positionWorld.z, wallwards).add(askew.mul(1.6)),
    positionWorld.y.add(hash(roomU, roomV, 6.6).sub(0.5).mul(float(1).sub(far)).mul(2.2)),
  ];
  const swim = texture(grime, vec2(along.div(43), high.div(19)));
  const across = along
    .add(bent.mul(5))
    .add(swim.r.sub(0.5).mul(1.8))
    .div(24)
    .add(hash(kind, float(3), 5.5));
  const tower = floor(across);
  const wing = floor(fract(across).mul(4));
  // Each has a tall middle and lower shoulders.
  const rooftop = hash(tower, kind, 2.2)
    .mul(125)
    .sub(
      abs(wing.sub(1.5))
        .mul(hash(tower, kind, 6.4))
        .mul(26),
    )
    .add(48);
  // The edge of the picture runs like water: long drips and islands, not a clean cut.
  const drip = texture(grime, vec2(along.div(11), high.div(47))).r.sub(0.5);
  const over = high.add(drip.mul(15)).sub(rooftop);
  // Break up the reflected towers even below the skyline, where the whole pane faces a neighbour.
  const block = mix(float(0.43), float(0.68), hash(tower.mul(5).add(wing), kind, 7.9)).mul(
    mix(float(0.75), float(1.25), smoothstep(0.25, 0.75, swim.r)),
  );
  const drift = texture(
    grime,
    vec2(positionWorld.x.sub(positionWorld.z).div(260), positionWorld.y.div(330)),
  ).r;
  const heaven = mix(float(0.62), float(1.12), smoothstep(10, 215, positionWorld.y))
    .mul(mix(float(0.8), float(1.18), smoothstep(0.25, 0.75, drift)))
    // The sun stands in the east: what looks away from it mirrors the darker half of the sky.
    .mul(mix(float(0.55), float(1), smoothstep(-0.95, -0.35, normalWorld.x)))
    // So does what looks north, where the sky is deepest.
    .mul(mix(float(0.82), float(1), smoothstep(-0.98, -0.6, normalWorld.z)));
  const sky = mix(float(1), mix(block, heaven, smoothstep(-7, 7, over)), mirrored);
  // From the water the panes catch more sky. Strong mirrors already reflect the sky directly.
  const lit = sky.mul(mix(streets, float(1), c.g.mul(c.g)));
  const hue = tinted.div(max(max(tinted.r, tinted.g), max(tinted.b, 0.001)));
  const inside = tinted
    .mul(lit)
    .mul(
      luck
        .sub(0.5)
        .mul(mix(float(0.34), float(0.08), gloss))
        .add(1)
        // Curtain walls differ by whole storeys more than from pane to pane.
        .add(bent.mul(gloss).mul(0.1))
        // Here and there a blind is down behind the glass.
        .add(step(0.965, luck).mul(gloss).mul(0.07)),
    )
    // The sill panel of every storey is a shade darker than the pane above it.
    .mul(float(1).sub(pulse(y.div(h).add(0.02), float(0.24), dv.div(h)).mul(curtain).mul(0.26)));
  const shaded = mix(inside, vec3(0.3, 0.29, 0.27), blind.mul(float(1).sub(gloss)).mul(0.2));
  // A deep reveal: the lintel's shade lies on the top of the pane.
  const reveal = float(1).sub(
    smoothstep(0.78, 1, fract(y).div(h)).mul(float(1).sub(gloss)).mul(float(1).sub(far)).mul(0.55),
  );
  const pane = mix(shaded.mul(reveal), paint.mul(0.6), bars);
  // Between the storeys of a curtain wall lies glass too, backed with metal.
  const between = mix(wall, wall.mul(hue).mul(1.25), gloss.mul(0.7));
  const glass = open.mul(float(1).sub(bars));
  // Seen along the wall, a tower's glass gives back its neighbours and not the bright sky: there it
  // keeps its own colour and its storeys instead of paling to one grey sheet.
  const facing = look3.dot(normalWorld).abs();
  const slant = float(1)
    .sub(smoothstep(0.05, 0.6, facing))
    .mul(max(gloss, glass));
  // Behind clear glass lies a room, found by following the look through the pane to its back, side,
  // floor or ceiling: shops, lobbies and offices with their lamps on, and a row of furniture.
  const clear = glass
    .mul(float(1).sub(blind))
    .mul(float(1).sub(far))
    .mul(max(lobby, float(1).sub(step(0.5, gloss))))
    .toVar();
  const flat = normalWorld.xz.normalize();
  const go = vec3(
    look3.x.mul(flat.y).sub(look3.z.mul(flat.x)),
    look3.y,
    max(look3.x.mul(flat.x).add(look3.z.mul(flat.y)).negate(), 0.05),
  ).toVar();
  // Measured in the world and not in bays: a wall's bays are stretched to fit, and that bends a room.
  const wide = mix(float(3.4), float(8.5), lobby);
  const tall = mix(size.a.mul(10), float(4.4), lobby);
  const run = positionWorld.x.mul(flat.y).sub(positionWorld.z.mul(flat.x)).div(wide);
  const deep = mix(float(3.4), float(5.5), lobby);
  const from = vec2(
    fract(run).mul(wide),
    mix(fract(v).mul(tall), min(positionWorld.y, 4.3), lobby),
  ).toVar();
  const side = mix(from.x, wide.sub(from.x), step(0, go.x)).div(max(abs(go.x), 0.001));
  const level = mix(from.y, tall.sub(from.y), step(0, go.y)).div(max(abs(go.y), 0.001));
  const back = deep.div(go.z);
  const way = min(side, min(level, back)).toVar();
  const hit = vec3(from, 0).add(go.mul(way)).toVar();
  const [room, storey] = [floor(run).add(flat.x.mul(9).round().mul(17)), floor(v)];
  const taste = hash(room, storey, 21.7).toVar();
  const paper = mix(vec3(0.4, 0.24, 0.13), vec3(0.24, 0.29, 0.28), taste);
  // Shelves, bottles and frames on the back wall, over a dark counter.
  const goods = hash(floor(hit.x.mul(4.6)), floor(hit.y.mul(2.6)).add(room), 4.4);
  const shelf = mix(
    paper.mul(0.45),
    mix(vec3(0.75, 0.4, 0.2), vec3(0.5, 0.62, 0.6), goods),
    goods.mul(goods),
  )
    .mul(mix(float(0.35), float(1), step(0.14, fract(hit.y.mul(2.6)))))
    .mul(step(1.05, hit.y).mul(0.8).add(0.2));
  const lamp = smoothstep(
    0.2,
    0.08,
    vec2(fract(hit.x.div(1.4)).sub(0.5), fract(hit.z.div(1.5)).sub(0.5)).length(),
  );
  const above = step(0, go.y);
  const onLevel = step(level, min(side, back));
  const onBack = step(back, min(side, level));
  const seen = mix(
    mix(paper.mul(hit.y.div(tall).mul(0.7).add(0.4)), shelf, onBack),
    mix(vec3(0.2, 0.13, 0.08), vec3(0.34, 0.3, 0.26).add(vec3(7, 5.6, 3.9).mul(lamp)), above),
    onLevel,
  );
  // Tables and chairs a little way in, dark against the light behind them.
  const row2 = from.add(go.xy.mul(float(1.5).div(go.z)));
  const seat = hash(floor(row2.x.mul(1.7)), room, 9.1);
  const stuff = step(row2.y, seat.mul(0.75).add(0.35))
    .mul(step(0.3, seat))
    .mul(step(float(1.5).div(go.z), way));
  const lampsOn = max(lobby, step(0.62, hash(room, storey, 15.3)));
  const glow = seen
    .mul(mix(float(1), float(0.14), stuff))
    .mul(vec3(1, 0.8, 0.56))
    .mul(float(1).div(hit.z.mul(hit.z).mul(0.035).add(1)))
    .mul(mix(float(0.04), taste.mul(0.1).add(0.17), lampsOn))
    // Seen aslant the pane shows the street, not the room.
    .mul(smoothstep(0.04, 0.5, go.z));
  // A faint blue-grey reflection on the outer pane fills in where the mirror is weak.
  const haze = glass.mul(float(1).sub(lobby)).mul(float(1).sub(mirrored)).mul(sky);
  material.emissiveNode = glow.mul(clear).add(vec3(0.028, 0.046, 0.065).mul(haze));
  material.colorNode = mix(between.mul(mix(float(1), sky.mul(0.6).add(0.4), gloss)), pane, open)
    .mul(slant.mul(0.7).add(1))
    .mul(float(1).sub(clear.mul(mix(float(0.18), float(0.75), lobby))));
  material.roughnessNode = mix(mix(float(0.8), float(0.2), gloss), float(0.06), glass);
  // Mirror strength colours the reflection. Even dark glass scatters almost no sunlight.
  material.metalnessNode = mix(gloss, float(1), glass).mul(
    float(1).sub(clear.mul(lobby).mul(0.85)),
  );
  material.aoNode = float(1).sub(slant.mul(0.84));
  // No two panes hang quite true: each gives back its own bit of sky.
  const tilt = vec3(lean, hash(roomU, roomV, 5.3), hash(roomU, roomV, 9.7))
    .sub(0.5)
    .mul(0.028)
    .mul(float(1).sub(far));
  material.normalNode = transformNormalToView(normalLocal.add(tilt.mul(glass)).normalize());
  return material;
}
