import * as THREE from "three";
import type { SleighTeam } from "./sleigh-team";

/**
 * v6.13 Easter Bunny for the globe: the same contract as the sleigh team (group, trail
 * origin, update, dispose), so the globe scene flies it along the same far-side route.
 * A white bunny hopping along with a basket of painted eggs. Built from simple shapes.
 */
export function buildBunny(): SleighTeam {
  const std = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, flatShading: true, ...extra });
  const mats = {
    fur: std("#fbf8f4", { roughness: 0.95 }),
    pink: std("#f4a7b9"),
    eye: std("#24161f", { roughness: 0.3 }),
    basket: std("#c58a4a"),
    eggs: ["#f4a7b9", "#a9d6f5", "#f6d77a", "#b9e3a8", "#c9a7f0"].map((c) => std(c, { roughness: 0.5 })),
  };
  const geos: THREE.BufferGeometry[] = [];
  const sphere = (r: number) => {
    const g = new THREE.SphereGeometry(r, 14, 10);
    geos.push(g);
    return g;
  };
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, pos: [number, number, number], scale: [number, number, number] = [1, 1, 1]) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(...pos);
    o.scale.set(...scale);
    return o;
  };

  const group = new THREE.Group();
  const inner = new THREE.Group();
  group.add(inner);
  const body = new THREE.Group();
  inner.add(body);

  body.add(mesh(sphere(1), mats.fur, [0, 1.2, 0], [1, 1.05, 1.25]));
  body.add(mesh(sphere(0.62), mats.fur, [0, 2.15, 0.95]));
  body.add(mesh(sphere(0.34), mats.fur, [0, 1.35, -1.25])); // tail
  const earL = new THREE.Group();
  const earR = new THREE.Group();
  [earL, earR].forEach((ear, i) => {
    const side = i === 0 ? -1 : 1;
    ear.position.set(0.24 * side, 2.6, 0.85);
    ear.rotation.z = -0.18 * side;
    ear.add(mesh(sphere(0.2), mats.fur, [0, 0.55, 0], [1, 3.1, 0.6]));
    ear.add(mesh(sphere(0.1), mats.pink, [0, 0.55, 0.07], [1, 3.1, 0.4]));
    body.add(ear);
  });
  body.add(mesh(sphere(0.07), mats.eye, [-0.24, 2.3, 1.48]));
  body.add(mesh(sphere(0.07), mats.eye, [0.24, 2.3, 1.48]));
  body.add(mesh(sphere(0.08), mats.pink, [0, 2.1, 1.56]));
  const feet = [-0.45, 0.45].map((x) => mesh(sphere(0.3), mats.fur, [x, 0.3, 0.55], [1, 0.6, 1.6]));
  feet.forEach((f) => body.add(f));

  // Basket of eggs in front, held out.
  const basket = new THREE.Group();
  basket.position.set(0, 1.0, 2.0);
  const bowl = new THREE.CylinderGeometry(0.75, 0.5, 0.6, 12, 1, true);
  geos.push(bowl);
  const bowlMesh = new THREE.Mesh(bowl, mats.basket);
  (bowlMesh.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  basket.add(bowlMesh);
  const handle = new THREE.TorusGeometry(0.62, 0.06, 6, 16, Math.PI);
  geos.push(handle);
  basket.add(new THREE.Mesh(handle, mats.basket));
  [
    [-0.32, 0.3, 0],
    [0.3, 0.32, 0.1],
    [0, 0.36, -0.28],
    [0.05, 0.3, 0.3],
    [-0.2, 0.32, -0.2],
  ].forEach((p, i) => basket.add(mesh(sphere(0.2), mats.eggs[i], p as [number, number, number], [0.85, 1.15, 0.85])));
  body.add(basket);

  inner.position.z = -0.6;
  inner.scale.setScalar(3.6);

  const update = (t: number, intensity: number) => {
    // A hop every ~0.7 s: up, tuck the feet, land.
    const h = Math.abs(Math.sin(t * 4.5));
    body.position.y = h * 0.55 * intensity;
    body.rotation.x = Math.cos(t * 4.5) * 0.12 * intensity;
    earL.rotation.x = earR.rotation.x = -0.25 * h * intensity;
    feet.forEach((f) => (f.scale.z = 1.6 - h * 0.6 * intensity));
  };

  return {
    group,
    trailOrigin: new THREE.Vector3(0, 1.2, -3.5),
    update,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      [mats.fur, mats.pink, mats.eye, mats.basket, ...mats.eggs].forEach((m) => m.dispose());
    },
  };
}
