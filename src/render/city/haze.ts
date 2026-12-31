// Tropical haze: the starter's height fog, thicker and paler. `setupSky` gives its fog the deep blue
// of the zenith, which turns far land into sea. Call once after `setupSky`, before the first frame.
// A soft ring of the same air closes the horizon, where the land ends and the sky's own dark blue
// "ground" would show. It moves with the camera, whose far plane must reach past RING metres.
import { BackSide, Color, CylinderGeometry, FogExp2, Mesh, type Scene, type Vector3 } from "three";
import { cameraPosition, positionLocal, positionWorld, smoothstep, vec3 } from "three/tsl";
import { MeshBasicNodeMaterial } from "three/webgpu";
import { HEIGHT_FOG, heightFogNode } from "../heightFog.js";

const RING = 3400;
export function tropicalHaze(
  scene: Scene,
  sun: Vector3,
  thickness = 0.078,
  startDistance = 300,
): () => void {
  const own = scene.fog;
  if (!(own instanceof FogExp2)) return () => undefined;
  const { r, g, b } = own.color;
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const pale = new Color(light * 2.85, light * 3.25, light * 3.57);
  const before = scene.fogNode;
  const fog = new FogExp2(0xffffff, 0);
  fog.color.copy(pale);
  scene.fogNode = heightFogNode(
    fog,
    {
      ...HEIGHT_FOG,
      density: 0.00436 * Math.LN2 * thickness,
      fogHeight: -68.5,
      heightFalloff: 0.006,
      startDistance,
    },
    sun,
  );
  const material = new MeshBasicNodeMaterial({
    depthWrite: false,
    fog: false,
    side: BackSide,
    transparent: true,
  });
  const ray = positionWorld.sub(cameraPosition).normalize();
  material.colorNode = vec3(pale.r, pale.g, pale.b).mul(1.18);
  material.opacityNode = smoothstep(-0.01, 0.085, ray.y).oneMinus();
  material.positionNode = positionLocal.add(vec3(cameraPosition.x, 0, cameraPosition.z));
  const ring = new Mesh(new CylinderGeometry(RING, RING, 900, 64, 1, true), material);
  ring.name = "horizon-haze";
  ring.position.y = 60;
  ring.frustumCulled = false;
  ring.renderOrder = -1;
  scene.add(ring);
  return () => {
    scene.fogNode = before;
    ring.removeFromParent();
    ring.geometry.dispose();
    material.dispose();
  };
}
