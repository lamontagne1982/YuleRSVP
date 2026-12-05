import * as THREE from "three";
import { toVec, type Vec3 } from "@/lib/santa/timeline";

/* -------------------------------------------------------------------------- */
/* Atmosphere: back-face glow plus a front rim light on the globe              */
/* -------------------------------------------------------------------------- */
export function buildAtmosphere() {
  const group = new THREE.Group();
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(1.16, 64, 48),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color("#5fb2ff") } },
      vertexShader: /* glsl */ `
        varying vec3 vN;
        void main() {
          vN = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        varying vec3 vN;
        void main() {
          float i = pow(clamp(0.72 - dot(vN, vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 3.2);
          gl_FragColor = vec4(uColor * i * 1.7, i);
        }`,
    }),
  );
  const rim = new THREE.Mesh(
    new THREE.SphereGeometry(1.002, 96, 64),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color("#8fd0ff") } },
      vertexShader: /* glsl */ `
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          float f = pow(1.0 - max(dot(vN, vV), 0.0), 3.0);
          gl_FragColor = vec4(uColor * f * 0.55, f);
        }`,
    }),
  );
  group.add(halo, rim);
  return group;
}

/* -------------------------------------------------------------------------- */
/* Starfield with twinkle                                                      */
/* -------------------------------------------------------------------------- */
export function buildStars(count = 2600) {
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  const size = new Float32Array(count);
  let s = 77;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < count; i++) {
    const u = rand() * 2 - 1;
    const th = rand() * Math.PI * 2;
    const r = 40 + rand() * 40;
    const q = Math.sqrt(1 - u * u);
    pos.set([r * q * Math.cos(th), r * u, r * q * Math.sin(th)], i * 3);
    seed[i] = rand() * 100;
    size[i] = rand() < 0.04 ? 3.2 + rand() * 2 : 0.9 + rand() * 1.6;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPixel: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      attribute float aSize;
      uniform float uTime;
      uniform float uPixel;
      varying float vA;
      varying float vWarm;
      void main() {
        vA = 0.55 + 0.45 * sin(uTime * (0.6 + fract(aSeed) * 1.8) + aSeed);
        vWarm = fract(aSeed * 3.7);
        gl_PointSize = aSize * uPixel;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      varying float vWarm;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p);
        float core = smoothstep(0.5, 0.0, d);
        float spikes = max(0.0, 1.0 - abs(p.x) * 14.0) * max(0.0, 1.0 - abs(p.y) * 2.2)
                     + max(0.0, 1.0 - abs(p.y) * 14.0) * max(0.0, 1.0 - abs(p.x) * 2.2);
        float a = (core * core + spikes * 0.35) * vA;
        vec3 col = mix(vec3(0.8, 0.88, 1.0), vec3(1.0, 0.9, 0.7), step(0.8, vWarm));
        gl_FragColor = vec4(col * a, a);
      }`,
  });
  return new THREE.Points(g, mat);
}

/* -------------------------------------------------------------------------- */
/* Aurora curtains circling the North Pole                                     */
/* -------------------------------------------------------------------------- */
export function buildAurora() {
  const group = new THREE.Group();
  const layers = [
    { lat: 70, height: 0.16, phase: 0, intensity: 1.0 },
    { lat: 74.5, height: 0.11, phase: 2.3, intensity: 0.7 },
  ];
  const mats: THREE.ShaderMaterial[] = [];
  for (const layer of layers) {
    const N = 240;
    const pos = new Float32Array((N + 1) * 2 * 3);
    const uv = new Float32Array((N + 1) * 2 * 2);
    const idx: number[] = [];
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * 360;
      const ar = (a * Math.PI) / 180;
      const lat = layer.lat + 3.2 * Math.sin(3 * ar + layer.phase) + 1.4 * Math.sin(7 * ar + 1);
      const b = toVec(lat, a);
      const top = toVec(lat + 2.5, a);
      const base = b.map((c) => c * 1.012) as Vec3;
      const tip = top.map((c) => c * (1.012 + layer.height)) as Vec3;
      pos.set(base, i * 6);
      pos.set(tip, i * 6 + 3);
      uv.set([i / N, 0, i / N, 1], i * 4);
      if (i < N) {
        const k = i * 2;
        idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPhase: { value: layer.phase }, uIntensity: { value: layer.intensity } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uPhase;
        uniform float uIntensity;
        varying vec2 vUv;
        void main() {
          float x = vUv.x * 6.2831 + uPhase;
          float rays = 0.5 + 0.5 * sin(x * 38.0 + sin(x * 5.0 + uTime * 0.35) * 4.0 + uTime * 0.7);
          rays *= 0.55 + 0.45 * sin(x * 11.0 - uTime * 0.45 + uPhase);
          float folds = 0.6 + 0.4 * sin(x * 3.0 + uTime * 0.2);
          float v = vUv.y;
          float vertical = smoothstep(0.0, 0.12, v) * pow(1.0 - v, 1.8);
          vec3 green = vec3(0.25, 1.0, 0.62);
          vec3 violet = vec3(0.62, 0.32, 1.0);
          vec3 col = mix(green, violet, smoothstep(0.35, 1.0, v));
          float a = rays * folds * vertical * uIntensity * 0.85;
          gl_FragColor = vec4(col * a, a);
        }`,
    });
    mats.push(mat);
    group.add(new THREE.Mesh(g, mat));
  }
  return {
    group,
    update: (t: number) => mats.forEach((m) => (m.uniforms.uTime.value = t)),
  };
}

/* -------------------------------------------------------------------------- */
/* Sparkle trail (world-space particles that fade out behind the sleigh)       */
/* -------------------------------------------------------------------------- */
export function buildTrail(capacity = 900) {
  const pos = new Float32Array(capacity * 3);
  const birth = new Float32Array(capacity).fill(-1000);
  const seed = new Float32Array(capacity);
  const vel = new Float32Array(capacity * 3);
  const g = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  const birthAttr = new THREE.BufferAttribute(birth, 1).setUsage(THREE.DynamicDrawUsage);
  const seedAttr = new THREE.BufferAttribute(seed, 1).setUsage(THREE.DynamicDrawUsage);
  const velAttr = new THREE.BufferAttribute(vel, 3).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute("position", posAttr);
  g.setAttribute("aBirth", birthAttr);
  g.setAttribute("aSeed", seedAttr);
  g.setAttribute("aVel", velAttr);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3);

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uLife: { value: 2.4 }, uSize: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float aBirth;
      attribute float aSeed;
      attribute vec3 aVel;
      uniform float uTime;
      uniform float uLife;
      uniform float uSize;
      varying float vAge;
      varying float vSeed;
      void main() {
        float age = (uTime - aBirth) / uLife;
        vAge = age;
        vSeed = aSeed;
        vec3 p = position + aVel * (uTime - aBirth);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float s = (0.35 + 0.65 * fract(aSeed * 13.1)) * (1.0 - age * 0.6);
        gl_PointSize = age < 0.0 || age > 1.0 ? 0.0 : uSize * s / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vAge;
      varying float vSeed;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p);
        float core = smoothstep(0.5, 0.0, d);
        float star = max(0.0, 1.0 - abs(p.x) * 10.0) * max(0.0, 1.0 - abs(p.y) * 2.0)
                   + max(0.0, 1.0 - abs(p.y) * 10.0) * max(0.0, 1.0 - abs(p.x) * 2.0);
        float tw = 0.65 + 0.35 * sin(vSeed * 50.0 + vAge * 30.0);
        float a = (core * core * 0.9 + star * 0.7) * pow(1.0 - clamp(vAge, 0.0, 1.0), 1.4) * tw;
        float pick = fract(vSeed * 7.3);
        vec3 col = pick < 0.55 ? vec3(1.0, 0.82, 0.4) : pick < 0.85 ? vec3(1.0, 0.97, 0.9) : vec3(0.6, 0.85, 1.0);
        gl_FragColor = vec4(col * a, a);
      }`,
  });

  const points = new THREE.Points(g, mat);
  points.frustumCulled = false;
  let head = 0;
  let carry = 0;

  const emit = (origin: THREE.Vector3, spread: number, time: number, rate: number, dt: number, drift: THREE.Vector3) => {
    carry += rate * dt;
    const n = Math.floor(carry);
    carry -= n;
    for (let k = 0; k < n; k++) {
      const i = head;
      head = (head + 1) % capacity;
      pos[i * 3] = origin.x + (Math.random() - 0.5) * spread;
      pos[i * 3 + 1] = origin.y + (Math.random() - 0.5) * spread;
      pos[i * 3 + 2] = origin.z + (Math.random() - 0.5) * spread;
      vel[i * 3] = drift.x + (Math.random() - 0.5) * spread * 0.25;
      vel[i * 3 + 1] = drift.y + (Math.random() - 0.5) * spread * 0.25;
      vel[i * 3 + 2] = drift.z + (Math.random() - 0.5) * spread * 0.25;
      birth[i] = time - (k / Math.max(1, n)) * dt;
      seed[i] = Math.random() * 10;
    }
    if (n > 0) {
      posAttr.needsUpdate = true;
      birthAttr.needsUpdate = true;
      seedAttr.needsUpdate = true;
      velAttr.needsUpdate = true;
    }
  };

  return { points, material: mat, emit };
}

/* -------------------------------------------------------------------------- */
/* Route: flown path (bright) and the rest of the night (faint)                */
/* -------------------------------------------------------------------------- */
export function sampleArc(a: Vec3, b: Vec3, radius: number, out: number[]) {
  const omega = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
  const steps = Math.max(2, Math.ceil(omega / (Math.PI / 180)));
  for (let s = 1; s <= steps; s++) {
    const t = s / steps;
    let x: number, y: number, z: number;
    if (omega < 1e-6) [x, y, z] = b;
    else {
      const k1 = Math.sin((1 - t) * omega) / Math.sin(omega);
      const k2 = Math.sin(t * omega) / Math.sin(omega);
      x = a[0] * k1 + b[0] * k2;
      y = a[1] * k1 + b[1] * k2;
      z = a[2] * k1 + b[2] * k2;
    }
    const lift = radius + Math.sin(Math.PI * t) * Math.min(0.012, omega * 0.012);
    out.push(x * lift, y * lift, z * lift);
  }
}
