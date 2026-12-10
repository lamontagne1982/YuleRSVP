"use client";

// three.js objects are mutable by design: the frame loop updates meshes, uniforms
// and controls in place (the standard react-three-fiber pattern), so the React
// Compiler immutability rule does not apply to this file.
/* eslint-disable react-hooks/immutability */

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import type { SantaClock } from "@/lib/santa/clock";
import { paintGlobeTextures } from "@/lib/santa/globe-texture";
import { santaAt, toVec, type Vec3 } from "@/lib/santa/timeline";
import { buildAtmosphere, buildAurora, buildStars, buildTrail, sampleArc } from "./three/effects";
import { buildSleighTeam, getGlowTexture } from "./three/sleigh-team";
import { buildBunny } from "./three/bunny";

export type GlobeSceneProps = {
  /** Pixels covered by the header (top) and HUD (bottom), to centre the globe in the gap. */
  insets: { top: number; bottom: number };
  /** DOM chip that floats over Santa when zoomed out ("Santa" label). */
  labelRef?: React.RefObject<HTMLDivElement | null>;
  clock: SantaClock;
  reducedMotion: boolean;
  follow: boolean;
  closeUp: boolean;
  onFollowChange: (follow: boolean) => void;
  onCloseUpChange: (closeUp: boolean) => void;
  onReady: () => void;
  /** v6.13: who flies the route: Santa's sleigh (default) or the Easter Bunny. */
  figure?: "santa" | "bunny";
};

const ALT = 0.04; // flight altitude above the globe (radius 1)
const TEAM_SCALE = 0.022;
const CLOSE_DIST = 0.3;
const POLE: Vec3 = [0, 1, 0];

/** Distance that frames the globe nicely for the current aspect ratio. */
function overviewDistance(width: number, height: number, freeHeight: number, fovDeg: number) {
  const v = (fovDeg * Math.PI) / 360;
  const vFree = Math.atan(Math.tan(v) * (freeHeight / height));
  const h = Math.atan(Math.tan(v) * (width / height));
  // Fit the free band vertically (a touch of overlap is fine), and never exceed the width.
  const half = Math.min(vFree * (width < height ? 1.08 : 1.3), h * (width < height ? 1.1 : 0.95));
  return 1 / Math.sin(half);
}

export default function GlobeScene(props: GlobeSceneProps) {
  return (
    <Canvas
      className="!absolute inset-0"
      dpr={[1, 2]}
      frameloop={props.reducedMotion ? "demand" : "always"}
      gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
      camera={{ fov: 40, near: 0.005, far: 300, position: [0, 0.6, 3.4] }}
      onCreated={({ gl, scene }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.08;
        scene.background = new THREE.Color("#050c1a");
      }}
    >
      <Scene {...props} />
    </Canvas>
  );
}

function Scene({ insets, labelRef, clock, reducedMotion, follow, closeUp, onFollowChange, onCloseUpChange, onReady, figure = "santa" }: GlobeSceneProps) {
  const { gl, camera, size, invalidate } = useThree();
  const cam = camera as THREE.PerspectiveCamera;

  // Latest props for the frame loop without rebuilding anything.
  const live = useRef({ follow, closeUp, reducedMotion, onFollowChange, onCloseUpChange, onReady });
  useEffect(() => {
    live.current = { follow, closeUp, reducedMotion, onFollowChange, onCloseUpChange, onReady };
  });

  /* ------------------------------ build world ------------------------------ */
  const world = useMemo(() => {
    const isSmall = Math.min(window.innerWidth, window.innerHeight) < 700;
    const maxTex = gl.capabilities.maxTextureSize;
    const { color, lights } = paintGlobeTextures(Math.min(isSmall ? 2048 : 4096, maxTex));
    const map = new THREE.CanvasTexture(color);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    const emissiveMap = new THREE.CanvasTexture(lights);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;

    const globe = new THREE.Mesh(
      new THREE.SphereGeometry(1, 128, 96),
      new THREE.MeshStandardMaterial({
        map,
        emissiveMap,
        emissive: new THREE.Color("#ffd9a0"),
        emissiveIntensity: 1.25,
        roughness: 0.92,
        metalness: 0,
      }),
    );

    const atmosphere = buildAtmosphere();
    const stars = buildStars(isSmall ? 1600 : 2600);
    const aurora = buildAurora();
    const trail = buildTrail(isSmall ? 600 : 1000);
    const team = figure === "bunny" ? buildBunny() : buildSleighTeam();

    /* Route polyline: pole -> every stop -> pole, with indices per leg. */
    const tl = clock.timeline;
    const pts: number[] = [...POLE.map((c) => c * 1.004)];
    const legStart: number[] = []; // first sample index of the leg arriving at stop i (i = stops.length is the way home)
    const legSteps: number[] = [];
    let prev: Vec3 = POLE;
    [...tl.stops.map((s) => s.vec), POLE].forEach((v) => {
      const before = pts.length / 3;
      sampleArc(prev, v, 1.004, pts);
      legStart.push(before - 1);
      legSteps.push(pts.length / 3 - before);
      prev = v;
    });
    const routeGeo = new LineGeometry();
    routeGeo.setPositions(pts);
    const ghostMat = new LineMaterial({
      color: 0xcfe6ff,
      linewidth: 1.2,
      transparent: true,
      opacity: 0.35,
      dashed: true,
      dashSize: 0.012,
      gapSize: 0.014,
      depthWrite: false,
    });
    const ghost = new Line2(routeGeo, ghostMat);
    ghost.computeLineDistances();
    const flownGeo = new LineGeometry();
    flownGeo.setPositions(pts);
    const flownMat = new LineMaterial({
      color: 0xffd36b,
      linewidth: 2,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    });
    const flown = new Line2(flownGeo, flownMat);
    flown.renderOrder = 2;

    /* Stop markers */
    const n = tl.stops.length;
    const markerPos = new Float32Array(n * 3);
    const markerState = new Float32Array(n);
    tl.stops.forEach((s, i) => markerPos.set(s.vec.map((c) => c * 1.006), i * 3));
    const markerGeo = new THREE.BufferGeometry();
    markerGeo.setAttribute("position", new THREE.BufferAttribute(markerPos, 3));
    const stateAttr = new THREE.BufferAttribute(markerState, 1).setUsage(THREE.DynamicDrawUsage);
    markerGeo.setAttribute("aState", stateAttr);
    const markerMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPx: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute float aState;
        uniform float uPx;
        uniform float uTime;
        varying float vState;
        varying float vFacing;
        void main() {
          vState = aState;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vec3 nrm = normalize(normalMatrix * position);
          vFacing = smoothstep(-0.05, 0.25, dot(nrm, normalize(-mv.xyz)));
          float s = aState > 1.5 ? 34.0 + 8.0 * sin(uTime * 4.0) : aState > 0.5 ? 18.0 : 11.0;
          gl_PointSize = s * uPx * clamp(2.6 / -mv.z, 0.6, 1.4);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying float vState;
        varying float vFacing;
        void main() {
          vec2 p = gl_PointCoord - 0.5;
          float d = length(p);
          if (d > 0.5) discard;
          float a;
          vec3 col;
          if (vState > 1.5) {
            float ring = smoothstep(0.08, 0.0, abs(d - 0.36));
            float dot_ = smoothstep(0.16, 0.06, d);
            a = ring * 0.9 + dot_;
            col = vec3(1.0, 0.86, 0.45);
          } else if (vState > 0.5) {
            a = smoothstep(0.5, 0.0, d);
            a = a * a * 1.2 + smoothstep(0.12, 0.05, d);
            col = vec3(1.0, 0.8, 0.4);
          } else {
            a = smoothstep(0.22, 0.12, d) * 0.7;
            col = vec3(0.85, 0.92, 1.0);
          }
          a *= vFacing;
          gl_FragColor = vec4(col * a, a);
        }`,
    });
    const markers = new THREE.Points(markerGeo, markerMat);
    markers.renderOrder = 3;

    const beacon = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getGlowTexture(),
        color: "#ffcf6a",
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0.6,
      }),
    );
    beacon.renderOrder = 1;

    return {
      globe,
      atmosphere,
      stars,
      aurora,
      trail,
      team,
      ghost,
      flown,
      flownGeo,
      legStart,
      legSteps,
      totalSegments: pts.length / 3 - 1,
      markers,
      stateAttr,
      markerMat,
      beacon,
      dispose() {
        [map, emissiveMap].forEach((t) => t.dispose());
        globe.geometry.dispose();
        (globe.material as THREE.Material).dispose();
        routeGeo.dispose();
        flownGeo.dispose();
        ghostMat.dispose();
        flownMat.dispose();
        markerGeo.dispose();
        markerMat.dispose();
        team.dispose();
      },
    };
  }, [gl, clock]);

  useEffect(() => () => world.dispose(), [world]);

  /* ------------------------------ lights ------------------------------ */
  const moon = useMemo(() => new THREE.DirectionalLight("#dfe8ff", 2.1), []);
  const fill = useMemo(() => new THREE.DirectionalLight("#7f9cff", 0.6), []);

  /* ------------------------------ controls ------------------------------ */
  const controls = useMemo(() => {
    const c = new OrbitControls(cam, gl.domElement);
    c.enableDamping = true;
    c.dampingFactor = 0.08;
    c.enablePan = false;
    c.minDistance = 0.2;
    c.maxDistance = 7;
    c.zoomSpeed = 0.8;
    c.rotateSpeed = 0.5;
    return c;
  }, [cam, gl]);
  useEffect(() => () => controls.dispose(), [controls]);
  useEffect(() => {
    controls.enableDamping = !reducedMotion;
    // In reduced motion the scene only renders on demand, so redraw on user input.
    let active = false;
    const onStart = () => {
      active = true;
    };
    const onEnd = () => {
      active = false;
      invalidate();
    };
    const onChange = () => {
      if (active) invalidate();
    };
    controls.addEventListener("start", onStart);
    controls.addEventListener("end", onEnd);
    controls.addEventListener("change", onChange);
    return () => {
      controls.removeEventListener("start", onStart);
      controls.removeEventListener("end", onEnd);
      controls.removeEventListener("change", onChange);
    };
  }, [controls, reducedMotion, invalidate]);

  // Initial framing (and re-framing on resize when zoomed out).
  const zoomTo = useRef<number | null>(null);
  const freeH = Math.max(200, size.height - insets.top - insets.bottom);
  const overview = overviewDistance(size.width, size.height, freeH, cam.fov);
  useEffect(() => {
    const shift = (insets.bottom - insets.top) / 2;
    cam.setViewOffset(size.width, size.height, 0, shift, size.width, size.height);
    cam.updateProjectionMatrix();
    invalidate();
  }, [cam, size.width, size.height, insets.top, insets.bottom, invalidate]);
  const overviewRef = useRef(overview);
  useEffect(() => {
    const prev = overviewRef.current;
    overviewRef.current = overview;
    // Re-frame when the layout changes while zoomed out.
    if (!live.current.closeUp && Math.abs(prev - overview) > 0.01) zoomTo.current = overview;
  }, [overview]);
  useEffect(() => {
    const dir = cam.position.clone().normalize();
    cam.position.copy(dir.multiplyScalar(overview));
    controls.update();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Close-up toggle drives an eased zoom.
  useEffect(() => {
    zoomTo.current = closeUp ? (size.width < size.height ? CLOSE_DIST * 1.3 : CLOSE_DIST) : overviewRef.current;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closeUp]);

  // A drag (not a pinch or wheel) hands the camera back to the user.
  useEffect(() => {
    const el = gl.domElement;
    const pointers = new Map<number, { x: number; y: number }>();
    const down = (e: PointerEvent) => pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const move = (e: PointerEvent) => {
      const start = pointers.get(e.pointerId);
      if (!start || pointers.size > 1) return;
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6 && live.current.follow) {
        live.current.onFollowChange(false);
      }
    };
    const up = (e: PointerEvent) => pointers.delete(e.pointerId);
    const wheel = () => {
      zoomTo.current = null;
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: true });
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
    };
  }, [gl]);

  // Reduced motion: no continuous render loop, just a refresh every couple of seconds.
  useEffect(() => {
    if (!reducedMotion) return;
    invalidate();
    const id = window.setInterval(() => invalidate(), 2000);
    return () => window.clearInterval(id);
  }, [reducedMotion, invalidate]);

  /* ------------------------------ frame loop ------------------------------ */
  const s = useRef({
    fwd: new THREE.Vector3(0, 0, -1),
    roll: 0,
    lastIndex: -2,
    ready: false,
    first: true,
  });
  const v = useMemo(
    () => ({
      n: new THREE.Vector3(),
      ahead: new THREE.Vector3(),
      f: new THREE.Vector3(),
      x: new THREE.Vector3(),
      m: new THREE.Matrix4(),
      q: new THREE.Quaternion(),
      rollQ: new THREE.Quaternion(),
      zAxis: new THREE.Vector3(0, 0, 1),
      pos: new THREE.Vector3(),
      emit: new THREE.Vector3(),
      drift: new THREE.Vector3(),
      target: new THREE.Vector3(),
      dir: new THREE.Vector3(),
      want: new THREE.Vector3(),
      up: new THREE.Vector3(),
      right: new THREE.Vector3(),
      prevF: new THREE.Vector3(),
    }),
    [],
  );

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const reduced = live.current.reducedMotion;
    const t = state.clock.elapsedTime;
    const perf = performance.now();
    const sim = clock.sim(perf);
    const santa = santaAt(clock.timeline, sim);
    const st = s.current;

    /* --- position & heading --- */
    let vec: Vec3 = santa.vec;
    let aheadVec: Vec3 = santaAt(clock.timeline, sim + 30_000).vec;
    if (santa.phase === "preparing" || santa.phase === "home") {
      // Lazy laps around the North Pole while waiting.
      const a = reduced ? 30 : -t * 7;
      vec = toVec(86.5, a);
      aheadVec = toVec(86.5, a - 2);
    }
    v.n.set(...vec);
    v.ahead.set(...aheadVec);
    v.f.copy(v.ahead).sub(v.n);
    v.f.addScaledVector(v.n, -v.f.dot(v.n));
    if (v.f.lengthSq() > 1e-14) {
      v.f.normalize();
      v.prevF.copy(st.fwd);
      const k = st.first || reduced ? 1 : 1 - Math.exp(-dt * 5);
      st.fwd.lerp(v.f, k);
    }
    st.fwd.addScaledVector(v.n, -st.fwd.dot(v.n)).normalize();

    // Bank into turns.
    const turn = v.prevF.lengthSq() > 0 ? Math.asin(Math.max(-1, Math.min(1, v.x.crossVectors(v.prevF, st.fwd).dot(v.n)))) : 0;
    const rollTarget = reduced ? 0 : Math.max(-0.45, Math.min(0.45, (-turn / Math.max(dt, 1e-3)) * 0.35));
    st.roll += (rollTarget - st.roll) * (1 - Math.exp(-dt * 3));

    const team = world.team;
    v.pos.copy(v.n).multiplyScalar(1 + ALT);
    team.group.position.copy(v.pos);
    v.x.crossVectors(v.n, st.fwd).normalize();
    v.m.makeBasis(v.x, v.n, st.fwd);
    v.q.setFromRotationMatrix(v.m);
    v.rollQ.setFromAxisAngle(v.zAxis, st.roll);
    team.group.quaternion.copy(v.q).multiply(v.rollQ);

    const camToSanta = cam.position.distanceTo(v.pos);
    const teamScale = TEAM_SCALE * THREE.MathUtils.clamp(camToSanta / 2.4, 0.55, 1.45);
    team.group.scale.setScalar(teamScale);
    team.update(reduced ? 0 : t, reduced ? 0 : 1);

    /* --- trail --- */
    world.trail.material.uniforms.uTime.value = t;
    world.trail.material.uniforms.uSize.value =
      teamScale * 0.6 * (size.height * gl.getPixelRatio()) / (2 * Math.tan((cam.fov * Math.PI) / 360));
    if (!reduced) {
      // Sparkles stream back from the runners (and drift down a little), so the
      // trail reads as motion even when Santa is circling slowly over a city.
      v.emit.copy(team.trailOrigin);
      team.group.localToWorld(v.emit);
      v.drift.copy(st.fwd).multiplyScalar(-teamScale * 2.6).addScaledVector(v.n, -teamScale * 0.35);
      world.trail.emit(v.emit, teamScale * 0.9, t, 110, dt, v.drift);
    }

    /* --- beacon --- */
    world.beacon.position.copy(v.pos);
    const beaconFade = THREE.MathUtils.smoothstep(camToSanta, 0.6, 1.8);
    world.beacon.scale.setScalar(0.05 + camToSanta * 0.05);
    (world.beacon.material as THREE.SpriteMaterial).opacity = 0.32 * beaconFade * (reduced ? 1 : 0.85 + 0.15 * Math.sin(t * 3));

    /* --- route progress & markers --- */
    const tl = clock.timeline;
    let seg: number;
    if (santa.phase === "preparing") seg = 0;
    else if (santa.phase === "home") seg = world.totalSegments;
    else {
      const leg = santa.lastIndex + 1; // leg currently being flown (or just finished)
      const from = santa.lastIndex >= 0 ? tl.stops[santa.lastIndex] : null;
      const legEnd = leg < tl.stops.length ? tl.stops[leg].arrive : tl.landing;
      const legStartTime = from ? from.depart : tl.takeoff;
      const f = santa.phase === "visiting" ? 0 : THREE.MathUtils.clamp((sim - legStartTime) / (legEnd - legStartTime), 0, 1);
      seg = world.legStart[leg] + Math.floor(f * world.legSteps[leg]);
    }
    world.flownGeo.instanceCount = Math.max(0, Math.min(world.totalSegments, seg));
    if (st.lastIndex !== santa.lastIndex) {
      const arr = world.stateAttr.array as Float32Array;
      for (let i = 0; i < arr.length; i++) {
        arr[i] = i <= santa.lastIndex ? 1 : i === santa.lastIndex + 1 ? 2 : 0;
      }
      world.stateAttr.needsUpdate = true;
      st.lastIndex = santa.lastIndex;
    }
    world.markerMat.uniforms.uTime.value = t;
    world.markerMat.uniforms.uPx.value = gl.getPixelRatio();
    (world.stars.material as THREE.ShaderMaterial).uniforms.uTime.value = reduced ? 0 : t;
    (world.stars.material as THREE.ShaderMaterial).uniforms.uPixel.value = gl.getPixelRatio();
    world.aurora.update(reduced ? 3 : t);

    /* --- camera --- */
    const L = live.current;
    const portrait = size.width < size.height;
    const ease = st.first || reduced ? 1 : 1 - Math.exp(-dt * 2.2);
    if (zoomTo.current !== null) {
      const d = cam.position.distanceTo(controls.target);
      const nd = d + (zoomTo.current - d) * (reduced ? 1 : 1 - Math.exp(-dt * 2.5));
      v.dir.copy(cam.position).sub(controls.target).normalize();
      cam.position.copy(controls.target).addScaledVector(v.dir, nd);
      if (Math.abs(nd - zoomTo.current) < 0.005) zoomTo.current = null;
    }
    if (L.follow) {
      const dist = cam.position.distanceTo(controls.target);
      // 0 when zoomed out (orbit the globe centre), 1 when close (orbit Santa).
      const c = THREE.MathUtils.smoothstep(1.7 - dist, 0, 1.2);
      v.target.copy(v.pos).multiplyScalar(c);
      // Track the pivot tightly so a fast demo sleigh never leaves the frame.
      controls.target.lerp(v.target, st.first || reduced ? 1 : 1 - Math.exp(-dt * 12));
      // Look from above and slightly behind/beside the team when close.
      const tilt = c * 1.12;
      v.right.crossVectors(v.n, st.fwd).normalize();
      v.want
        .copy(v.n)
        .multiplyScalar(Math.cos(tilt))
        .addScaledVector(st.fwd, -Math.sin(tilt) * (portrait ? 0.95 : 0.75))
        .addScaledVector(v.right, Math.sin(tilt) * (portrait ? 0.3 : 0.55))
        .normalize();
      if (c < 0.05) {
        // Overview: keep Santa a little below centre so the North Pole aurora shows.
        v.want.copy(v.n).addScaledVector(POLE_V, 0.12).normalize();
      }
      v.dir.copy(cam.position).sub(controls.target).normalize();
      v.dir.lerp(v.want, ease).normalize();
      cam.position.copy(controls.target).addScaledVector(v.dir, dist);
      v.up.copy(c > 0.3 ? v.n : POLE_V);
      cam.up.lerp(v.up, ease).normalize();
    } else {
      // Ease the pivot back to the globe centre when the user takes over.
      controls.target.lerp(ORIGIN, 1 - Math.exp(-dt * 1.5));
      cam.up.lerp(POLE_V, 1 - Math.exp(-dt * 2)).normalize();
    }
    const R = cam.position.length();
    controls.rotateSpeed = THREE.MathUtils.clamp((R - 1) * 0.35, 0.04, 0.55);
    controls.update();
    if (cam.position.length() < 1.06) cam.position.setLength(1.06);

    /* --- floating "Santa" label while zoomed out --- */
    const label = labelRef?.current;
    if (label) {
      cam.updateMatrixWorld();
      v.emit.copy(v.pos).project(cam);
      v.dir.copy(cam.position).sub(v.pos);
      const facing = v.dir.dot(v.n) > 0;
      const show = facing && camToSanta > 0.9;
      const x = ((v.emit.x + 1) / 2) * size.width;
      const y = ((1 - v.emit.y) / 2) * size.height;
      label.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      label.style.opacity = show ? "1" : "0";
    }


    /* --- city lights soften up close so they read as glows, not discs --- */
    const globeMat = world.globe.material as THREE.MeshStandardMaterial;
    globeMat.emissiveIntensity = THREE.MathUtils.lerp(0.65, 1.25, THREE.MathUtils.smoothstep(R, 1.35, 2.6));

    /* --- lights follow the viewer so the visible side is moonlit --- */
    v.right.set(1, 0, 0).applyQuaternion(cam.quaternion);
    v.up.set(0, 1, 0).applyQuaternion(cam.quaternion);
    moon.position.copy(cam.position).addScaledVector(v.up, 1.6).addScaledVector(v.right, -1.4);
    fill.position.copy(cam.position).multiplyScalar(-1).addScaledVector(v.up, -2);

    st.first = false;
    if (!st.ready) {
      st.ready = true;
      requestAnimationFrame(() => L.onReady());
    }
  });

  return (
    <>
      <ambientLight intensity={0.55} color="#a9bcff" />
      <hemisphereLight args={["#bcd4ff", "#1a2a44", 0.45]} />
      <primitive object={moon} />
      <primitive object={fill} />
      <primitive object={world.stars} />
      <primitive object={world.globe} />
      <primitive object={world.atmosphere} />
      <primitive object={world.aurora.group} />
      <primitive object={world.ghost} />
      <primitive object={world.flown} />
      <primitive object={world.markers} />
      <primitive object={world.beacon} />
      <primitive object={world.trail.points} />
      <primitive object={world.team.group} />
    </>
  );
}

const POLE_V = new THREE.Vector3(0, 1, 0);
const ORIGIN = new THREE.Vector3(0, 0, 0);
