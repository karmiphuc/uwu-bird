// The city's materials. Photo textures give the grain; a world-wide stain map breaks up every
// repeat and runs dirt down the walls; the vertex colour is the paint.
import {
  ClampToEdgeWrapping,
  Color,
  DoubleSide,
  FrontSide,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
  Vector2,
} from "three";
import {
  abs,
  attribute,
  dot,
  float,
  mix,
  normalWorld,
  positionWorld,
  smoothstep,
  texture,
  uv,
  vec2,
  vec3,
} from "three/tsl";
import { MeshPhysicalNodeMaterial, MeshStandardNodeMaterial } from "three/webgpu";
import type { ISurface } from "./builder.js";
import { facadeMaterial } from "./facade.js";

/** What the city needs from `ctx.assets`. */
export interface ITextureSource {
  texture(path: string): Promise<Texture>;
}

const COLOUR = [
  "asphalt.webp",
  "bay-ground.webp",
  "bay-metal.webp",
  "bay-pavement.webp",
  "bay-plaster.webp",
  "bay-wood.webp",
  "laundry.png",
  "leaf-broad.png",
  "leaf-frangipani.png",
  "leaf-palm.png",
  "leaf-rain.png",
  "logos.png",
  "shutters.webp",
  "signs.png",
  "tex-bark.webp",
  "palm-bark.webp",
  "tex-grass.webp",
  "tex-planks.webp",
  "tex-roof-tiles.webp",
  "tex-stone-wall.webp",
  "tiles-floor.webp",
  "tiles-peranakan.webp",
  "windows.webp",
] as const;
const LINEAR = [
  "bay-pavement-normal.webp",
  "bay-plaster-normal.webp",
  "bay-wood-normal.webp",
  "farland.webp",
  "horizon.webp",
  "grime.webp",
  "land.webp",
  "ripples.png",
  "tex-bark-normal.webp",
  "tex-planks-normal.webp",
  "tex-roof-tiles-normal.webp",
  "tex-stone-wall-normal.webp",
] as const;
type TextureName = (typeof COLOUR)[number] | (typeof LINEAR)[number];
export type CityTextures = Readonly<Record<TextureName, Texture>>;

export async function loadTextures(source: ITextureSource): Promise<CityTextures> {
  const load = async (name: TextureName, colour: boolean): Promise<[TextureName, Texture]> => {
    const map = await source.texture(`city/${name}`);
    map.wrapS = RepeatWrapping;
    map.wrapT = RepeatWrapping;
    map.anisotropy = 8;
    if (name.endsWith("land.webp")) {
      map.wrapS = ClampToEdgeWrapping;
      map.wrapT = ClampToEdgeWrapping;
    }
    if (colour) map.colorSpace = SRGBColorSpace;
    return [name, map];
  };
  const all = await Promise.all([
    ...COLOUR.map((name) => load(name, true)),
    ...LINEAR.map((name) => load(name, false)),
  ]);
  return Object.fromEntries(all) as CityTextures;
}

interface ILook {
  roughness: number;
  metalness?: number;
  color?: number;
  normal?: Texture;
  bump?: number;
  /** 0..1: how much dirt and rain streaks show. */
  dirt?: number;
  /** Break up a tiling picture with a larger copy of itself. */
  readonly macro?: boolean;
  /** Strength of the reflection, 0..1. Lawns need little, or the low sun turns them white. */
  readonly gloss?: number;
  /** 0..1: how far the sun has bleached the colour out of it. */
  readonly fade?: number;
}

function stained(map: Texture | undefined, grime: Texture, look: ILook): MeshStandardNodeMaterial {
  const basic = {
    color: look.color ?? 0xffffff,
    metalness: look.metalness ?? 0,
    roughness: look.roughness,
    vertexColors: true,
  };
  // Dust and pores swallow most of the sky that a clean surface would mirror. Without this the dark
  // paints, the clothes and the shade under the piers were all lifted to the same pale grey.
  const matt = look.roughness > 0.55 && look.metalness === undefined ? 0.25 : undefined;
  const gloss = look.gloss ?? matt;
  const material =
    gloss === undefined
      ? new MeshStandardNodeMaterial(basic)
      : new MeshPhysicalNodeMaterial({ ...basic, specularIntensity: gloss });
  if (look.normal !== undefined) {
    material.normalMap = look.normal;
    material.normalScale = new Vector2(look.bump ?? 1, look.bump ?? 1);
  }
  const dirt = look.dirt ?? 0;
  const at = uv();
  const own = map === undefined ? vec3(1, 1, 1) : texture(map, at).rgb;
  // Years of sun take the red out of clay and leave it light.
  const near =
    look.fade === undefined
      ? own
      : mix(own, vec3(dot(own, vec3(0.3, 0.6, 0.1))), look.fade).mul(1 + look.fade * 2);
  // The same picture again, larger and turned: from above no tile repeats.
  const broad = vec2(at.x.mul(0.21).sub(at.y.mul(0.08)), at.y.mul(0.21).add(at.x.mul(0.08)));
  const base =
    look.macro && map !== undefined ? near.mul(0.45).add(texture(map, broad).rgb.mul(0.55)) : near;
  const paint = new Color(look.color ?? 0xffffff);
  const painted = base.mul(vec3(paint.r, paint.g, paint.b));
  if (dirt === 0) {
    material.colorNode = painted;
    return material;
  }
  const flat = smoothstep(0.5, 0.8, abs(normalWorld.y));
  const along = positionWorld.x.add(positionWorld.z);
  const wall = texture(grime, vec2(along.div(17), positionWorld.y.div(37)));
  const floor = texture(grime, vec2(positionWorld.x.div(23), positionWorld.z.div(19)));
  const patches = mix(wall.r, floor.r, flat);
  const streaks = wall.g.mul(float(1).sub(flat));
  const shade = float(1)
    .sub(smoothstep(0.42, 0.75, patches).mul(0.34 * dirt))
    .sub(streaks.mul(0.3 * dirt));
  material.colorNode = painted.mul(mix(vec3(0.62, 0.58, 0.5), vec3(1, 1, 1), shade));
  material.roughnessNode = float(look.roughness).sub(patches.sub(0.5).mul(0.22));
  return material;
}

/** Leaves: cut out by the picture's alpha, sun shining through them, shadowed like anything else. */
export function leafMaterial(map: Texture, through: number, cut = 0.4): MeshPhysicalNodeMaterial {
  const material = new MeshPhysicalNodeMaterial({
    alphaTest: cut,
    // Tropical leaves in the sun are deep olive; the pictures are brighter than that.
    color: 0xb8a2b4,
    map,
    roughness: 1,
    side: DoubleSide,
    // Against the low sun a full mirror edge burned the leaves white.
    specularIntensity: 0.22,
    vertexColors: true,
  });
  material.shadowSide = DoubleSide;
  material.twoSidedFoliage = true;
  // The engine adds this light without dividing by pi, so the leaf colour goes in small.
  material.subsurfaceColor = new Color(through).multiplyScalar(0.052);
  // Light goes from leaf to leaf inside a crown: its shade is a deep green and never black.
  if (through > 0)
    material.emissiveNode = texture(map).rgb.mul(attribute("color", "vec3")).mul(0.075);
  return material;
}

export function createSurfaces(t: CityTextures) {
  const grime = t["grime.webp"];
  const cloth = leafMaterial(t["laundry.png"], 0x5a5448, 0.5);
  cloth.roughness = 0.9;
  const signs = new MeshStandardNodeMaterial({
    alphaTest: 0.5,
    map: t["signs.png"],
    roughness: 0.42,
    vertexColors: true,
  });
  const marble = stained(t["bay-plaster.webp"], grime, {
    bump: 0.4,
    fade: 0.16,
    gloss: 0,
    normal: t["bay-plaster-normal.webp"],
    roughness: 1,
    dirt: 0.22,
  });
  // The spray has left ochre on the fish's body, in runs that thin out toward the lion's head.
  const run = texture(
    grime,
    vec2(positionWorld.x.add(positionWorld.z).div(5), positionWorld.y.div(16)),
  ).g;
  const ochre = float(1)
    .sub(smoothstep(2.6, 7, positionWorld.y))
    .mul(run.mul(0.7).add(0.35));
  marble.colorNode = (marble.colorNode as ReturnType<typeof vec3>).mul(
    mix(vec3(1.01, 0.985, 0.94), vec3(1.02, 0.9, 0.7), ochre),
  );
  // Blended, not cut: letters a few pixels high must stay whole in the small mip levels.
  const logos = new MeshPhysicalNodeMaterial({
    depthWrite: false,
    transparent: true,
    map: t["logos.png"],
    // Black ink must not shine grey.
    roughness: 1,
    specularIntensity: 0,
    vertexColors: true,
  });
  // The small mip levels thin the strokes; a far sign still has to be as dark as a near one.
  logos.opacityNode = texture(t["logos.png"]).a.mul(1.8).min(1);
  const windows = new MeshStandardNodeMaterial({
    map: t["windows.webp"],
    roughness: 0.08,
    vertexColors: true,
  });
  const glass = new MeshStandardNodeMaterial({
    color: 0x6f868c,
    metalness: 0.78,
    roughness: 0.07,
    vertexColors: true,
  });
  const lit = new MeshStandardNodeMaterial({
    color: 0xffffff,
    emissive: 0xffe2b8,
    emissiveIntensity: 1.6,
    roughness: 0.5,
    vertexColors: true,
  });
  // Paper with the sun behind it.
  const lantern = new MeshStandardNodeMaterial({
    emissive: 0x3a0d06,
    roughness: 0.55,
    vertexColors: true,
  });
  const facade = facadeMaterial(grime);
  // Road paint lies on the asphalt: a nudge toward the lens keeps the two from flickering.
  const paint = stained(undefined, grime, { roughness: 0.75, dirt: 1 });
  paint.polygonOffset = true;
  paint.polygonOffsetFactor = -2;
  paint.polygonOffsetUnits = -4;
  const plain = stained(undefined, grime, { roughness: 0.62, dirt: 0.5 });
  const gloss = stained(undefined, grime, { roughness: 0.22 });
  for (const m of [plain, gloss, lit, glass]) m.side = FrontSide;
  const surface = (
    material: MeshStandardNodeMaterial,
    tile: number,
    rest: Partial<ISurface> = {},
  ): ISurface => ({
    material,
    tile,
    ...rest,
  });
  return {
    asphalt: surface(
      stained(t["asphalt.webp"], grime, { roughness: 0.9, dirt: 0.7, fade: 0.3 }),
      4,
      {
        castShadow: false,
      },
    ),
    bark: surface(
      stained(t["tex-bark.webp"], grime, {
        bump: 1.3,
        normal: t["tex-bark-normal.webp"],
        roughness: 0.92,
      }),
      1.3,
    ),
    palmBark: surface(stained(t["palm-bark.webp"], grime, { roughness: 0.9, dirt: 0.8 }), 1.2),
    broadLeaf: surface(leafMaterial(t["leaf-broad.png"], 0x7f9a28), 1, { atlas: [1024, 1024] }),
    cloth: surface(cloth, 1, { atlas: [1024, 1024] }),
    concrete: surface(stained(t["bay-ground.webp"], grime, { roughness: 0.88, dirt: 1 }), 3.4),
    facade: surface(facade, 1),
    floor: surface(stained(t["tiles-floor.webp"], grime, { roughness: 0.38, dirt: 0.5 }), 2.4, {
      castShadow: false,
    }),
    glass: surface(glass, 2),
    gloss: surface(gloss, 1),
    grassGround: surface(
      stained(t["tex-grass.webp"], grime, {
        color: 0xe4ceba,
        macro: true,
        gloss: 0.12,
        roughness: 0.95,
        dirt: 0.9,
      }),
      1.7,
      { castShadow: false },
    ),
    lantern: surface(lantern, 1),
    lit: surface(lit, 1, { castShadow: false }),
    // The statue is washed often: hardly a streak on it.
    marble: surface(marble, 3.1),
    metal: surface(
      stained(t["bay-metal.webp"], grime, { metalness: 0.35, roughness: 0.42, dirt: 0.5 }),
      2,
    ),
    paint: surface(paint, 1, { castShadow: false }),
    paving: surface(
      stained(t["bay-pavement.webp"], grime, {
        bump: 0.8,
        normal: t["bay-pavement-normal.webp"],
        roughness: 0.82,
        dirt: 0.8,
      }),
      2.2,
      { castShadow: false },
    ),
    plain: surface(plain, 1),
    planks: surface(
      stained(t["tex-planks.webp"], grime, {
        bump: 0.8,
        normal: t["tex-planks-normal.webp"],
        roughness: 0.68,
        dirt: 0.4,
      }),
      0.62,
    ),
    plaster: surface(
      stained(t["bay-plaster.webp"], grime, {
        bump: 0.6,
        normal: t["bay-plaster-normal.webp"],
        roughness: 0.86,
        dirt: 1,
      }),
      3.1,
    ),
    peranakan: surface(stained(t["tiles-peranakan.webp"], grime, { roughness: 0.16 }), 1.2, {
      atlas: [1024, 1024],
    }),
    roof: surface(
      stained(t["tex-roof-tiles.webp"], grime, {
        bump: 1.2,
        normal: t["tex-roof-tiles-normal.webp"],
        color: 0xf6e0f4,
        fade: 0.45,
        roughness: 0.8,
        dirt: 0.8,
      }),
      2.6,
    ),
    shutters: surface(stained(t["shutters.webp"], grime, { roughness: 0.55, dirt: 0.5 }), 1, {
      atlas: [1024, 1024],
    }),
    logos: surface(logos, 1, { atlas: [2048, 2048], castShadow: false }),
    signs: surface(signs, 1, { atlas: [2048, 2048] }),
    steel: surface(stained(t["bay-metal.webp"], grime, { metalness: 0.9, roughness: 0.28 }), 2),
    stone: surface(
      stained(t["tex-stone-wall.webp"], grime, {
        normal: t["tex-stone-wall-normal.webp"],
        gloss: 0.8,
        roughness: 0.9,
        dirt: 0.6,
      }),
      2.4,
    ),
    windows: surface(windows, 1, { atlas: [2048, 1024] }),
    wood: surface(
      stained(t["bay-wood.webp"], grime, {
        bump: 0.22,
        normal: t["bay-wood-normal.webp"],
        roughness: 0.7,
        dirt: 0.4,
      }),
      1.4,
    ),
  };
}
export type Surfaces = ReturnType<typeof createSurfaces>;
export type SurfaceKey = keyof Surfaces;
