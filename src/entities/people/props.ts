// What people hold: phone, newspaper, spoon, pen, camera. Shown only in the clips that use them.
import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  PlaneGeometry,
  SphereGeometry,
} from "three";
import type { PersonClip } from "../../world/contracts.js";
import type { IRigRow } from "./rig.generated.js";

export type PropName = "phone" | "paper" | "spoon" | "pen" | "camera";
export const CLIP_PROPS: Partial<Record<PersonClip, PropName>> = {
  film_bird: "phone",
  sit_eat: "spoon",
  sit_phone: "phone",
  sit_read: "paper",
  sit_study: "pen",
  stand_camera: "camera",
  stand_phone: "phone",
};
export interface IProps {
  show(name: PropName | undefined): void;
}

const black = new MeshStandardMaterial({ color: 0x111214, metalness: 0.2, roughness: 0.35 });
const screen = new MeshStandardMaterial({
  color: 0x0b1420,
  emissive: 0x7fa8d8,
  emissiveIntensity: 0.55,
  roughness: 0.15,
});
const steel = new MeshStandardMaterial({ color: 0xc8ccd0, metalness: 1, roughness: 0.25 });
const paper = new MeshStandardMaterial({ color: 0xd9d4c7, roughness: 0.95, side: 2 });
const ink = new MeshStandardMaterial({ color: 0x8d8a83, roughness: 0.95, side: 2 });

function part(
  geometry: Mesh["geometry"],
  material: MeshStandardMaterial,
  x = 0,
  y = 0,
  z = 0,
): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  return mesh;
}
/** Two pages with a slight curl, and grey blocks of print. */
function newspaper(): Group {
  const g = new Group();
  for (const side of [-1, 1]) {
    const sheet = new PlaneGeometry(0.29, 0.4, 8, 1);
    const p = sheet.getAttribute("position");
    for (let i = 0; i < p.count; i += 1) {
      const x = p.getX(i) + side * 0.145;
      p.setXYZ(i, x, p.getY(i), -0.02 * Math.cos((Math.abs(x) / 0.29) * Math.PI));
    }
    sheet.computeVertexNormals();
    g.add(part(sheet, paper));
    // A headline bar and lines of print in three columns.
    for (let row = 0; row < 16; row += 1)
      for (let col = 0; col < 3; col += 1) {
        const wide = row === 0;
        if (wide && col > 0) continue;
        const x = wide ? 0.15 : 0.065 + col * 0.084;
        const print = part(
          new PlaneGeometry(wide ? 0.23 : 0.072, wide ? 0.022 : 0.008),
          ink,
          side * x,
          0.17 - row * 0.022,
          0,
        );
        print.position.z = -0.02 * Math.cos((Math.abs(print.position.x) / 0.29) * Math.PI) - 0.0025;
        print.castShadow = false;
        const again = print.clone();
        again.position.z += 0.005;
        g.add(print, again);
      }
  }
  return g;
}
// In the palm's frame: +Y along the fingers, +Z out of the palm.
const make: Record<PropName, () => Object3D> = {
  phone: () => {
    const g = new Group();
    g.add(part(new BoxGeometry(0.074, 0.154, 0.008), black, 0, 0, 0));
    const glass = part(new PlaneGeometry(0.068, 0.146), screen, 0, 0, 0.0045);
    glass.castShadow = false;
    g.add(glass);
    g.position.set(0, 0.035, 0.012);
    return g;
  },
  spoon: () => {
    const g = new Group();
    const handle = part(new CylinderGeometry(0.0028, 0.0035, 0.15, 6), steel, 0, 0.09, 0.02);
    const bowl = part(new SphereGeometry(0.017, 10, 6), steel, 0, 0.175, 0.02);
    bowl.scale.set(1, 1.35, 0.35);
    g.add(handle, bowl);
    return g;
  },
  pen: () => {
    const pen = part(new CylinderGeometry(0.004, 0.002, 0.14, 7), black, 0.012, 0.075, 0.035);
    pen.rotation.x = -0.9;
    return pen;
  },
  paper: newspaper,
  camera: () => {
    const g = new Group();
    const lens = part(new CylinderGeometry(0.031, 0.034, 0.075, 18), black, 0, -0.005, 0.06);
    lens.rotation.x = Math.PI / 2;
    const glass = part(new CylinderGeometry(0.026, 0.026, 0.004, 18), screen, 0, -0.005, 0.098);
    glass.rotation.x = Math.PI / 2;
    g.add(
      part(new BoxGeometry(0.128, 0.082, 0.05), black),
      part(new BoxGeometry(0.045, 0.026, 0.045), black, 0, 0.05, 0),
      lens,
      glass,
    );
    return g;
  },
};

export function createProps(rig: IRigRow, hand: Object3D): IProps {
  const made = new Map<PropName, Object3D>();
  let now: Object3D | undefined;
  return {
    show(name) {
      if (now !== undefined) now.visible = false;
      now = undefined;
      if (name === undefined) return;
      let prop = made.get(name);
      if (prop === undefined) {
        prop = new Group();
        prop.name = `prop ${name}`;
        prop.add(make[name]());
        const frame = name === "paper" ? rig.paper : name === "camera" ? rig.camera : rig.palm.r;
        new Matrix4().fromArray(frame).decompose(prop.position, prop.quaternion, prop.scale);
        hand.add(prop);
        made.set(name, prop);
      }
      prop.visible = true;
      now = prop;
    },
  };
}
