import * as THREE from "three";

/**
 * Santa, his sleigh and nine reindeer, modelled in code as stylised low-poly
 * meshes (no external assets). Local frame: +Z is forward, +Y is up, 1 unit is
 * roughly one reindeer body. The returned `update` animates the gallop.
 */

export const REINDEER_NAMES = [
  "Dasher",
  "Dancer",
  "Prancer",
  "Vixen",
  "Comet",
  "Cupid",
  "Donner",
  "Blitzen",
  "Rudolph",
] as const;

type Mats = ReturnType<typeof makeMaterials>;

function makeMaterials() {
  const std = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, flatShading: true, ...extra });
  return {
    fur: std("#9a6238"),
    furDark: std("#6e4024"),
    belly: std("#efd9b4"),
    antler: std("#e8cf9c", { roughness: 0.6 }),
    hoof: std("#2b1b12"),
    eye: std("#140d09", { roughness: 0.3 }),
    nose: std("#24140f", { roughness: 0.4 }),
    rudolph: new THREE.MeshStandardMaterial({
      color: "#ff3b30",
      emissive: "#ff1d12",
      emissiveIntensity: 3,
      roughness: 0.35,
    }),
    harness: std("#c8282e", { roughness: 0.55 }),
    gold: new THREE.MeshStandardMaterial({ color: "#f0c24b", metalness: 0.75, roughness: 0.28, flatShading: true }),
    sleigh: std("#c71f2b", { roughness: 0.45, metalness: 0.1 }),
    sleighDark: std("#7a1f1f", { roughness: 0.6 }),
    suit: std("#d4262c", { roughness: 0.6 }),
    white: std("#fbf7ef", { roughness: 0.9 }),
    skin: std("#f4c7a1", { roughness: 0.8 }),
    black: std("#1c1512", { roughness: 0.5 }),
    sack: std("#2d6b4a", { roughness: 0.85 }),
    giftRed: std("#e0313a"),
    giftCream: std("#fff3d6"),
    giftBlue: std("#2f6fd6"),
    rein: std("#7a1f1f", { roughness: 0.6 }),
  };
}

const ico = (r = 0.5, detail = 1) => new THREE.IcosahedronGeometry(r, detail);

function blob(
  mat: THREE.Material,
  scale: [number, number, number],
  pos: [number, number, number],
  detail = 1,
) {
  const m = new THREE.Mesh(ico(0.5, detail), mat);
  m.scale.set(...scale);
  m.position.set(...pos);
  return m;
}

const UP = new THREE.Vector3(0, 1, 0);
const tmpA = new THREE.Vector3();

/** A unit cylinder (height 1 along Y) that `stretch` places between two points. */
function rod(mat: THREE.Material, r0: number, r1 = r0, sides = 6) {
  const g = new THREE.CylinderGeometry(r1, r0, 1, sides);
  g.translate(0, 0.5, 0);
  return new THREE.Mesh(g, mat);
}

function stretch(mesh: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) {
  tmpA.subVectors(b, a);
  const len = tmpA.length();
  mesh.position.copy(a);
  mesh.quaternion.setFromUnitVectors(UP, tmpA.normalize());
  mesh.scale.set(1, len, 1);
}

function limb(mat: THREE.Material, a: [number, number, number], b: [number, number, number], r0: number, r1 = r0) {
  const m = rod(mat, r0, r1);
  stretch(m, new THREE.Vector3(...a), new THREE.Vector3(...b));
  return m;
}

/* -------------------------------------------------------------------------- */
/* Reindeer                                                                    */
/* -------------------------------------------------------------------------- */

type Leg = { hip: THREE.Group; knee: THREE.Group; front: boolean; side: number };

type Reindeer = {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  legs: Leg[];
  phase: number;
  /** harness hook-up point in body space */
  hitch: THREE.Vector3;
  noseGlow?: THREE.Sprite;
};

function makeLeg(m: Mats, front: boolean, side: number, pos: [number, number, number]): Leg {
  const hip = new THREE.Group();
  hip.position.set(...pos);
  const upper = rod(m.fur, 0.07, front ? 0.05 : 0.06);
  upper.scale.y = 0.3;
  upper.rotation.x = Math.PI; // hang down
  hip.add(upper);
  // Thigh muscle
  hip.add(blob(m.fur, front ? [0.15, 0.26, 0.17] : [0.17, 0.3, 0.22], [0, -0.06, 0]));
  const knee = new THREE.Group();
  knee.position.set(0, -0.3, 0);
  const lower = rod(m.furDark, 0.042, 0.034);
  lower.scale.y = 0.27;
  lower.rotation.x = Math.PI;
  knee.add(lower);
  const hoof = blob(m.hoof, [0.08, 0.07, 0.1], [0, -0.29, 0.01], 0);
  knee.add(hoof);
  hip.add(knee);
  return { hip, knee, front, side };
}

function makeAntler(m: Mats, side: number) {
  const g = new THREE.Group();
  const s = side;
  const pts: [number, number, number][] = [
    [0, 0, 0],
    [0.1 * s, 0.16, -0.05],
    [0.2 * s, 0.3, -0.04],
    [0.26 * s, 0.42, 0.04],
  ];
  for (let i = 0; i < pts.length - 1; i++) g.add(limb(m.antler, pts[i], pts[i + 1], 0.028 - i * 0.005, 0.022 - i * 0.005));
  // tines
  g.add(limb(m.antler, pts[1], [0.08 * s, 0.3, 0.08], 0.018, 0.012));
  g.add(limb(m.antler, pts[2], [0.16 * s, 0.44, 0.1], 0.016, 0.01));
  g.add(limb(m.antler, pts[2], [0.32 * s, 0.36, -0.1], 0.016, 0.01));
  return g;
}

let glowTexture: THREE.Texture | null = null;
export function getGlowTexture() {
  if (glowTexture) return glowTexture;
  const size = 128;
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  const ctx = cv.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.18, "rgba(255,255,255,0.75)");
  g.addColorStop(0.45, "rgba(255,255,255,0.2)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  glowTexture = new THREE.CanvasTexture(cv);
  glowTexture.colorSpace = THREE.SRGBColorSpace;
  return glowTexture;
}

function makeReindeer(m: Mats, opts: { rudolph?: boolean; phase: number }): Reindeer {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Torso: barrel + chest + rump, with a pale belly.
  body.add(blob(m.fur, [0.4, 0.38, 0.78], [0, 0, 0]));
  body.add(blob(m.fur, [0.38, 0.42, 0.4], [0, 0.04, 0.34]));
  body.add(blob(m.fur, [0.37, 0.38, 0.36], [0, 0.03, -0.36]));
  body.add(blob(m.belly, [0.3, 0.2, 0.62], [0, -0.12, 0.04]));
  body.add(blob(m.belly, [0.24, 0.26, 0.2], [0, 0.0, 0.52])); // chest ruff
  const tail = blob(m.belly, [0.1, 0.16, 0.1], [0, 0.14, -0.55], 0);
  tail.rotation.x = -0.6;
  body.add(tail);

  // Harness: collar, girth band, bells and a gold saddle pad.
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 6, 16), m.harness);
  collar.position.set(0, 0.2, 0.5);
  collar.rotation.x = -0.55;
  body.add(collar);
  const girth = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.03, 6, 16), m.harness);
  girth.position.set(0, 0, 0.02);
  girth.scale.set(1, 1.0, 1);
  body.add(girth);
  for (const [x, y] of [
    [0, -0.21],
    [0.15, -0.15],
    [-0.15, -0.15],
  ] as const) {
    body.add(blob(m.gold, [0.075, 0.075, 0.075], [x, y + 0.2, 0.5 - (y + 0.21) * 0.25], 1));
  }
  body.add(blob(m.gold, [0.22, 0.05, 0.2], [0, 0.2, 0.02], 0));

  // Neck and head.
  const neck = limb(m.fur, [0, 0.12, 0.42], [0, 0.42, 0.62], 0.13, 0.1);
  body.add(neck);
  const head = new THREE.Group();
  head.position.set(0, 0.48, 0.66);
  body.add(head);
  head.add(blob(m.fur, [0.24, 0.24, 0.3], [0, 0, 0]));
  head.add(blob(m.belly, [0.16, 0.15, 0.22], [0, -0.05, 0.17]));
  head.add(blob(m.furDark, [0.1, 0.06, 0.06], [0, 0.07, 0.08], 0)); // brow
  for (const s of [-1, 1]) {
    head.add(blob(m.eye, [0.05, 0.055, 0.04], [0.085 * s, 0.05, 0.08], 1));
    head.add(blob(m.white, [0.016, 0.016, 0.012], [0.095 * s, 0.065, 0.1], 0));
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.17, 5), m.fur);
    ear.position.set(0.13 * s, 0.07, -0.06);
    ear.rotation.z = -1.25 * s;
    ear.rotation.x = -0.3;
    head.add(ear);
    const antler = makeAntler(m, s);
    antler.position.set(0.06 * s, 0.1, -0.05);
    head.add(antler);
  }

  let noseGlow: THREE.Sprite | undefined;
  if (opts.rudolph) {
    head.add(blob(m.rudolph, [0.1, 0.09, 0.09], [0, -0.02, 0.29], 1));
    noseGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getGlowTexture(),
        color: "#ff3a2a",
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    );
    noseGlow.position.set(0, -0.02, 0.32);
    noseGlow.scale.setScalar(0.9);
    head.add(noseGlow);
  } else {
    head.add(blob(m.nose, [0.07, 0.055, 0.05], [0, -0.01, 0.28], 0));
  }

  const legs = [
    makeLeg(m, true, -1, [-0.14, -0.1, 0.36]),
    makeLeg(m, true, 1, [0.14, -0.1, 0.36]),
    makeLeg(m, false, -1, [-0.14, -0.08, -0.36]),
    makeLeg(m, false, 1, [0.14, -0.08, -0.36]),
  ];
  legs.forEach((l) => body.add(l.hip));

  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = false;
  });

  return { root, body, head, legs, phase: opts.phase, hitch: new THREE.Vector3(0, 0.0, 0.0), noseGlow };
}

/** Flying gallop: front legs reach and tuck, hind legs drive back. */
function animateReindeer(r: Reindeer, t: number, intensity: number) {
  const p = t * 9 + r.phase;
  r.body.position.y = Math.sin(p * 1) * 0.07 * intensity;
  r.body.rotation.x = Math.cos(p) * 0.1 * intensity - 0.04;
  r.head.rotation.x = Math.sin(p + 0.8) * 0.1 * intensity;
  for (const leg of r.legs) {
    const q = p + (leg.side > 0 ? 0.35 : 0);
    if (leg.front) {
      leg.hip.rotation.x = (-0.55 + 0.75 * Math.sin(q)) * intensity + (1 - intensity) * -0.4;
      leg.knee.rotation.x = (0.9 + 0.75 * Math.sin(q - 1.1)) * intensity + (1 - intensity) * 1.2;
    } else {
      leg.hip.rotation.x = (0.55 + 0.6 * Math.sin(q + Math.PI)) * intensity + (1 - intensity) * 0.6;
      leg.knee.rotation.x = (-0.55 + 0.5 * Math.sin(q + Math.PI - 0.9)) * intensity + (1 - intensity) * -0.7;
    }
  }
  if (r.noseGlow) {
    const pulse = 0.85 + 0.25 * Math.sin(t * 4.2);
    r.noseGlow.scale.setScalar(0.85 * pulse);
  }
}

/* -------------------------------------------------------------------------- */
/* Sleigh and Santa                                                            */
/* -------------------------------------------------------------------------- */

function makeSleigh(m: Mats) {
  const g = new THREE.Group();

  // Side profile (x = forward, y = up), extruded across the width.
  const s = new THREE.Shape();
  s.moveTo(-0.95, 0.02);
  s.lineTo(0.55, 0.02);
  s.bezierCurveTo(0.95, 0.02, 1.12, 0.3, 1.02, 0.6);
  s.bezierCurveTo(0.96, 0.78, 0.74, 0.78, 0.72, 0.62);
  s.bezierCurveTo(0.7, 0.5, 0.82, 0.46, 0.84, 0.52);
  s.bezierCurveTo(0.8, 0.38, 0.6, 0.36, 0.45, 0.38);
  s.lineTo(-0.5, 0.38);
  s.bezierCurveTo(-0.6, 0.4, -0.62, 0.7, -0.66, 0.92);
  s.bezierCurveTo(-0.7, 1.12, -0.98, 1.16, -1.06, 1.0);
  s.bezierCurveTo(-1.12, 0.88, -1.02, 0.76, -0.94, 0.84);
  s.bezierCurveTo(-1.06, 0.6, -1.08, 0.2, -0.95, 0.02);

  const width = 0.86;
  const body = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.045,
    bevelSegments: 2,
    curveSegments: 14,
  });
  body.rotateY(-Math.PI / 2);
  body.translate(width / 2, 0, 0);
  body.computeVertexNormals();
  const bodyMesh = new THREE.Mesh(body, m.sleigh);
  g.add(bodyMesh);

  // Gold scroll trim along both sides.
  const trimPts = [
    [0.96, 0.62],
    [0.92, 0.42],
    [0.6, 0.3],
    [0.0, 0.3],
    [-0.6, 0.32],
    [-0.8, 0.58],
    [-0.86, 0.86],
  ];
  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3(
      trimPts.map(([x, y]) => new THREE.Vector3((width / 2 + 0.06) * side, y, x)),
    );
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.028, 6, false), m.gold));
    // swirl ornament
    const swirl = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 6, 18, Math.PI * 1.6), m.gold);
    swirl.position.set((width / 2 + 0.06) * side, 0.14, 0.15);
    swirl.rotation.y = Math.PI / 2;
    g.add(swirl);
    const swirl2 = swirl.clone();
    swirl2.position.z = -0.35;
    swirl2.rotation.z = Math.PI;
    g.add(swirl2);
  }

  // Velvet seat.
  const seat = new THREE.Mesh(new THREE.BoxGeometry(width - 0.04, 0.08, 0.95), m.sleighDark);
  seat.position.set(0, 0.42, -0.05);
  g.add(seat);

  // Runners with curled fronts and struts.
  for (const side of [-1, 1]) {
    const x = 0.36 * side;
    const runner = new THREE.CatmullRomCurve3(
      [
        [-1.15, -0.3],
        [-0.5, -0.36],
        [0.6, -0.36],
        [1.15, -0.3],
        [1.38, -0.12],
        [1.36, 0.08],
        [1.22, 0.1],
        [1.18, -0.02],
      ].map(([z, y]) => new THREE.Vector3(x, y, z)),
    );
    g.add(new THREE.Mesh(new THREE.TubeGeometry(runner, 64, 0.04, 7, false), m.gold));
    for (const z of [-0.7, 0, 0.6]) {
      g.add(limb(m.gold, [x, -0.34, z], [x * 1.05, 0.04, z], 0.025));
    }
  }
  return g;
}

function makeSanta(m: Mats) {
  const g = new THREE.Group();
  g.add(blob(m.suit, [0.62, 0.62, 0.52], [0, 0.32, 0]));
  g.add(blob(m.white, [0.62, 0.12, 0.54], [0, 0.06, 0.02])); // fur hem
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.04, 6, 20), m.black);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.28;
  belt.scale.set(1.05, 0.9, 1);
  g.add(belt);
  g.add(blob(m.gold, [0.1, 0.08, 0.04], [0, 0.28, 0.27], 0));
  g.add(blob(m.white, [0.08, 0.36, 0.05], [0, 0.48, 0.26], 0)); // coat placket

  // Head
  const head = new THREE.Group();
  head.position.set(0, 0.78, 0.04);
  g.add(head);
  head.add(blob(m.skin, [0.3, 0.3, 0.28], [0, 0, 0]));
  head.add(blob(m.white, [0.32, 0.3, 0.2], [0, -0.12, 0.08])); // beard
  head.add(blob(m.white, [0.2, 0.26, 0.12], [0, -0.22, 0.1]));
  head.add(blob(m.white, [0.2, 0.06, 0.06], [0, -0.03, 0.15], 0)); // moustache
  head.add(blob(m.skin, [0.07, 0.06, 0.06], [0, 0.0, 0.15])); // nose
  head.add(blob(m.giftRed, [0.06, 0.04, 0.03], [0.08, 0.02, 0.12], 0)); // rosy cheeks
  head.add(blob(m.giftRed, [0.06, 0.04, 0.03], [-0.08, 0.02, 0.12], 0));
  for (const s of [-1, 1]) head.add(blob(m.eye, [0.03, 0.035, 0.02], [0.055 * s, 0.06, 0.13], 0));
  // Hat
  const brim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.05, 6, 16), m.white);
  brim.rotation.x = Math.PI / 2;
  brim.position.y = 0.11;
  head.add(brim);
  const hat = new THREE.Group();
  hat.position.y = 0.13;
  hat.rotation.x = -0.7;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 8), m.suit);
  cone.position.y = 0.2;
  hat.add(cone);
  hat.add(blob(m.white, [0.11, 0.11, 0.11], [0, 0.42, 0]));
  head.add(hat);

  // Arms holding the reins.
  for (const s of [-1, 1]) {
    g.add(limb(m.suit, [0.26 * s, 0.55, 0.02], [0.24 * s, 0.38, 0.32], 0.075, 0.07));
    g.add(blob(m.white, [0.15, 0.1, 0.1], [0.24 * s, 0.38, 0.32], 0));
    g.add(blob(m.black, [0.11, 0.11, 0.12], [0.22 * s, 0.38, 0.4]));
  }
  return g;
}

function makeSack(m: Mats) {
  const g = new THREE.Group();
  g.add(blob(m.sack, [0.78, 0.82, 0.62], [0, 0.0, 0], 1));
  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 6, 14), m.gold);
  tie.rotation.x = Math.PI / 2;
  tie.position.y = 0.34;
  g.add(tie);
  const gifts: [THREE.Material, [number, number, number], [number, number, number], number][] = [
    [m.giftRed, [0.26, 0.24, 0.26], [-0.08, 0.5, 0.02], 0.3],
    [m.giftCream, [0.2, 0.22, 0.2], [0.14, 0.46, -0.06], -0.4],
    [m.giftBlue, [0.18, 0.18, 0.18], [0.02, 0.66, -0.08], 0.8],
  ];
  for (const [mat, size, pos, rot] of gifts) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
    box.position.set(...pos);
    box.rotation.set(rot * 0.3, rot, rot * 0.2);
    // ribbon cross
    const ribbonA = new THREE.Mesh(new THREE.BoxGeometry(size[0] + 0.01, size[1] + 0.01, size[2] * 0.22), m.gold);
    const ribbonB = new THREE.Mesh(new THREE.BoxGeometry(size[0] * 0.22, size[1] + 0.01, size[2] + 0.01), m.gold);
    box.add(ribbonA, ribbonB);
    g.add(box);
  }
  return g;
}

/* -------------------------------------------------------------------------- */
/* Team                                                                        */
/* -------------------------------------------------------------------------- */

export type SleighTeam = {
  group: THREE.Group;
  /** Local point (in team space) where the sparkle trail is emitted. */
  trailOrigin: THREE.Vector3;
  update: (t: number, intensity: number) => void;
  dispose: () => void;
};

export function buildSleighTeam(): SleighTeam {
  const m = makeMaterials();
  const group = new THREE.Group();
  const inner = new THREE.Group();
  group.add(inner);

  const sleigh = makeSleigh(m);
  inner.add(sleigh);
  const santa = makeSanta(m);
  santa.position.set(0, 0.42, 0.05);
  santa.scale.setScalar(0.95);
  inner.add(santa);
  const sack = makeSack(m);
  sack.position.set(0, 0.78, -0.68);
  sack.scale.setScalar(0.85);
  inner.add(sack);

  // Pairs (Dasher & Dancer lead the pairs, Donner & Blitzen at the wheel), Rudolph in front.
  const pairZ = [6.0, 4.75, 3.5, 2.25];
  const deer: Reindeer[] = [];
  REINDEER_NAMES.slice(0, 8).forEach((_, i) => {
    const pair = Math.floor(i / 2);
    const side = i % 2 === 0 ? -1 : 1;
    const r = makeReindeer(m, { phase: pair * 0.9 + (side > 0 ? 0.25 : 0) });
    r.root.position.set(0.42 * side, 0.55, pairZ[pair]);
    inner.add(r.root);
    deer.push(r);
  });
  const rudolph = makeReindeer(m, { rudolph: true, phase: 4.1 });
  rudolph.root.position.set(0, 0.62, 7.3);
  inner.add(rudolph.root);
  deer.push(rudolph);

  // Traces: a gang line down the middle and a short trace to each reindeer.
  const gangPts = [1.25, ...pairZ.slice().reverse(), 7.3].map((z) => new THREE.Vector3(0, 0.45, z));
  const gang = gangPts.slice(0, -1).map(() => rod(m.rein, 0.018));
  gang.forEach((g) => inner.add(g));
  const traces = deer.map(() => rod(m.rein, 0.014));
  traces.forEach((t) => inner.add(t));
  const reins = [-1, 1].map(() => rod(m.gold, 0.008));
  reins.forEach((r) => inner.add(r));

  // Lantern on the dashboard: a warm glow sprite (no real lights, so the globe is unaffected).
  const lantern = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: getGlowTexture(),
      color: "#ffcf7a",
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.55,
    }),
  );
  lantern.position.set(0, 0.95, 1.05);
  lantern.scale.setScalar(0.7);
  inner.add(lantern);
  inner.add(blob(m.gold, [0.09, 0.14, 0.09], [0, 0.82, 1.05], 1));

  // Centre the team on its middle so the camera frames the whole thing.
  inner.position.z = -3.2;

  const wp = new THREE.Vector3();
  const hp = new THREE.Vector3();
  const update = (t: number, intensity: number) => {
    deer.forEach((d) => animateReindeer(d, t, intensity));
    sleigh.position.y = Math.sin(t * 9 * 0.5 + 1.3) * 0.04 * intensity;
    sleigh.rotation.x = Math.sin(t * 4.5) * 0.025 * intensity;
    santa.position.y = 0.42 + sleigh.position.y;
    sack.position.y = 0.78 + sleigh.position.y;

    // Gang line follows the pairs' bob.
    const yAt = (i: number) =>
      i === 0 ? 0.45 + sleigh.position.y : 0.45 + deer[i === 5 ? 8 : (4 - i) * 2].body.position.y;
    for (let i = 0; i < gang.length; i++) {
      wp.set(0, yAt(i), gangPts[i].z);
      hp.set(0, yAt(i + 1), gangPts[i + 1].z - (i + 1 === gangPts.length - 1 ? 0.3 : 0));
      stretch(gang[i], wp, hp);
    }
    deer.forEach((d, i) => {
      const z = d.root.position.z;
      wp.set(0, 0.45, z - 0.55);
      hp.set(d.root.position.x * 0.55, d.root.position.y + d.body.position.y - 0.02, z - 0.05);
      if (i === 8) wp.set(0, 0.45, z - 0.55);
      stretch(traces[i], wp, hp);
    });
    reins.forEach((r, i) => {
      const s = i === 0 ? -1 : 1;
      wp.set(0.21 * s, santa.position.y + 0.38 * 0.95, 0.42);
      const d = deer[6 + (s > 0 ? 1 : 0)];
      hp.set(d.root.position.x, d.root.position.y + d.body.position.y + 0.45, d.root.position.z + 0.55);
      stretch(r, wp, hp);
    });
  };
  update(0, 1);

  const trailOrigin = new THREE.Vector3(0, 0.1, -1.3 + inner.position.z);

  const dispose = () => {
    group.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) mesh.geometry.dispose();
    });
    Object.values(m).forEach((mat) => mat.dispose());
  };

  return { group, trailOrigin, update, dispose };
}
