import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { SceneApp } from './scene';
import type { Sun, AsteroidBelt, GasGiant, TargetPlanet } from './planets';
import type { Ship } from './ship';
import {
  warpVertexShader,
  warpFragmentShader
} from './shaders';

gsap.registerPlugin(ScrollTrigger);

export interface ScrollState {
  progress: number;
}

export function initScroll(state: ScrollState): void {
  gsap.to(state, {
    progress: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#scroll-space',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.85,
      invalidateOnRefresh: true
    }
  });
}

/* ------------------------------------------------------------------ */
/*  Camera / ship keyframes                                            */
/* ------------------------------------------------------------------ */

interface Key {
  p: number;
  ship: THREE.Vector3;
  cam: THREE.Vector3;
  tgt: THREE.Vector3;
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const KEYS: Key[] = [
  { p: 0.0,  ship: v(0, 0, 14),      cam: v(7, 5, 30),     tgt: v(-4, -6, -40) },
  { p: 0.07, ship: v(0, 0, 14),      cam: v(2, 3, 34),     tgt: v(0, -8, -30) },
  { p: 0.15, ship: v(0, 0, 14),      cam: v(0, 3, 30),     tgt: v(0, -12, 14) },
  { p: 0.26, ship: v(0, 0, 14),      cam: v(0, 4, 28),     tgt: v(0, 0, 6) },
  { p: 0.33, ship: v(0, 2, -70),     cam: v(0, 5.5, -50),  tgt: v(0, 2, -100) },
  { p: 0.4,  ship: v(0, 2, -210),    cam: v(0, 5, -190),   tgt: v(0, 2, -240) },
  { p: 0.47, ship: v(6, 4, -330),    cam: v(17, 9, -312),  tgt: v(-2, 3, -355) },
  { p: 0.55, ship: v(44, 10, -700),  cam: v(64, 16, -679), tgt: v(-60, 25, -720) },
  { p: 0.59, ship: v(26, 16, -860),  cam: v(48, 22, -835), tgt: v(150, 55, -980) },
  { p: 0.62, ship: v(0, 26, -1120),  cam: v(12, 30, -1098),tgt: v(0, 42, -1450) },
  { p: 0.72, ship: v(0, 62, -1440),  cam: v(8, 66, -1419), tgt: v(0, 74, -1492) },
  { p: 0.8,  ship: v(0, 82, -1492),  cam: v(12, 88, -1472),tgt: v(0, 86, -1502) },
  { p: 0.85, ship: v(0, 91.5, -1500),cam: v(24, 99, -1460),tgt: v(0, 92, -1500) },
  { p: 0.91, ship: v(0, 91.5, -1500),cam: v(42, 106, -1442),tgt: v(0, 93, -1500) },
  { p: 0.96, ship: v(0, 91.5, -1500),cam: v(50, 114, -1420),tgt: v(0, 94, -1500) },
  { p: 1.0,  ship: v(0, 91.5, -1500),cam: v(28, 122, -1405),tgt: v(0, 95, -1500) }
];

const shipCurve = new THREE.CatmullRomCurve3(
  KEYS.map((k) => k.ship),
  false,
  'centripetal',
  0.5
);
const camCurve = new THREE.CatmullRomCurve3(
  KEYS.map((k) => k.cam),
  false,
  'centripetal',
  0.5
);
const tgtCurve = new THREE.CatmullRomCurve3(
  KEYS.map((k) => k.tgt),
  false,
  'centripetal',
  0.5
);

function progressToU(p: number): number {
  if (p <= KEYS[0].p) return 0;
  const last = KEYS[KEYS.length - 1];
  if (p >= last.p) return 1;
  for (let i = 0; i < KEYS.length - 1; i++) {
    const a = KEYS[i];
    const b = KEYS[i + 1];
    if (p >= a.p && p <= b.p) {
      const local = (p - a.p) / (b.p - a.p);
      return (i + local) / (KEYS.length - 1);
    }
  }
  return 1;
}

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

const STAGES = [
  { p: 0.0, text: '01 — ВНУТРИ СОЛНЦА' },
  { p: 0.15, text: '02 — ПОСАДКА В КОРАБЛЬ' },
  { p: 0.3, text: '03 — ГИПЕРПРЫЖОК' },
  { p: 0.6, text: '04 — ПЛАНЕТА-ХАБ' },
  { p: 0.85, text: '05 — ПОВЕРХНОСТЬ' }
];

/* ------------------------------------------------------------------ */
/*  Warp streaks                                                       */
/* ------------------------------------------------------------------ */

export interface WarpFX {
  lines: THREE.LineSegments;
  material: THREE.ShaderMaterial;
}

function createWarp(): WarpFX {
  const N = 900;
  const positions = new Float32Array(N * 2 * 3);
  const fades = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 26 + Math.pow(Math.random(), 0.6) * 230;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    const z = 40 - Math.random() * 1400;
    const len = 30 + Math.random() * 110;
    positions.set([x, y, z, x, y, z - len], i * 6);
    fades[i * 2] = 1;
    fades[i * 2 + 1] = 0;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aFade', new THREE.BufferAttribute(fades, 1));
  const material = new THREE.ShaderMaterial({
    vertexShader: warpVertexShader,
    fragmentShader: warpFragmentShader,
    uniforms: {
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color(0xbfe4ff) }
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const lines = new THREE.LineSegments(geo, material);
  lines.frustumCulled = false;
  lines.visible = false;
  return { lines, material };
}

/* ------------------------------------------------------------------ */
/*  Per-frame application                                              */
/* ------------------------------------------------------------------ */

export interface World {
  app: SceneApp;
  controls: OrbitControls;
  sun: Sun;
  belt: AsteroidBelt;
  giant: GasGiant;
  planet: TargetPlanet;
  ship: Ship;
  ui: {
    titleWrap: HTMLElement;
    scrollHint: HTMLElement;
    stageCaption: HTMLElement;
    stageText: HTMLElement;
    flash: HTMLElement;
    tooltip: HTMLElement;
  };
}

export interface ScrollRuntime {
  warp: WarpFX;
  state: ScrollState;
  update(time: number, dt: number): void;
}

export function createScrollRuntime(world: World): ScrollRuntime {
  const state: ScrollState = { progress: 0 };
  const warp = createWarp();
  world.app.scene.add(warp.lines);

  const shipPos = new THREE.Vector3();
  const prevShipPos = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const camTgt = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  const levelQuat = new THREE.Quaternion();
  let firstFrame = true;
  let currentStage = -1;

  function update(time: number, dt: number): void {
    const p = state.progress;

    /* --- ship transform --- */
    const u = progressToU(p);
    shipCurve.getPoint(u, shipPos);
    shipCurve.getTangent(u, tangent);
    const hasTangent = tangent.lengthSq() > 1e-6;
    if (firstFrame) prevShipPos.copy(shipPos);

    const speed = prevShipPos.distanceTo(shipPos) / Math.max(dt, 1e-4);
    prevShipPos.copy(shipPos);
    const speedNorm = Math.min(1, speed / 520);

    const shipGroup = world.ship.group;
    shipGroup.position.copy(shipPos);
    shipGroup.position.y += world.ship.group.userData.bobY ?? 0;

    if (p < 0.78 && hasTangent) {
      lookTarget.copy(shipPos).sub(tangent);
      shipGroup.lookAt(lookTarget);
    } else if (p >= 0.78) {
      shipGroup.quaternion.slerp(levelQuat, Math.min(1, dt * 2.2));
    }

    const thrust = p > 0.28 && p < 0.62 ? Math.max(0.35, speedNorm) : speedNorm * 0.4;
    const landed = p > 0.84;
    world.ship.update(time, dt, thrust, landed);

    /* --- camera --- */
    const orbitActive = p < 0.02;
    world.controls.enabled = orbitActive;
    if (orbitActive) world.controls.update();

    camCurve.getPoint(u, camPos);
    tgtCurve.getPoint(u, camTgt);

    const warm = 1 - smoothstep(0.0, 0.08, p);
    if (warm > 0.001) {
      camPos.lerp(world.app.camera.position, warm);
      camTgt.lerp(world.controls.target, warm);
    }

    const shakeAmp =
      smoothstep(0.63, 0.72, p) * (1 - smoothstep(0.78, 0.86, p)) * 1.1
      + speedNorm * 0.12;
    camPos.x += Math.sin(time * 31.7) * shakeAmp;
    camPos.y += Math.sin(time * 27.3 + 2.1) * shakeAmp * 0.8;
    camPos.z += Math.sin(time * 23.1 + 4.2) * shakeAmp * 0.6;

    world.app.camera.position.copy(camPos);
    world.app.camera.lookAt(camTgt);

    const targetFov =
      THREE.MathUtils.lerp(62, 88, speedNorm) * (1 - smoothstep(0.86, 1.0, p) * 0.13);
    if (Math.abs(world.app.camera.fov - targetFov) > 0.01) {
      world.app.camera.fov += (targetFov - world.app.camera.fov) * Math.min(1, dt * 5);
      world.app.camera.updateProjectionMatrix();
    }

    /* --- environment driven by progress --- */
    const sunOpen = smoothstep(0.14, 0.3, p);
    world.sun.update(time, world.app.camera.position, sunOpen);

    const flash = Math.exp(-Math.pow((p - 0.335) / 0.016, 2));
    world.ui.flash.style.opacity = String(Math.min(1, flash * 1.15));

    world.app.bloom.strength =
      THREE.MathUtils.lerp(1.15, 0.55, smoothstep(0.25, 0.45, p)) + flash * 1.2;

    world.app.sunLight.intensity =
      THREE.MathUtils.lerp(12, 1.5, smoothstep(0.3, 0.5, p)) + flash * 12;

    const warpOpacity =
      speedNorm * (1 - smoothstep(0.58, 0.68, p)) * smoothstep(0.3, 0.36, p);
    warp.material.uniforms.uOpacity.value = warpOpacity * 0.85;
    warp.lines.visible = warpOpacity > 0.01;

    world.belt.update(dt);
    world.giant.update(time, dt);
    world.planet.update(dt, p > 0.58);

    /* --- HTML overlay --- */
    const titleOpacity = 1 - smoothstep(0.01, 0.07, p);
    world.ui.titleWrap.style.opacity = String(titleOpacity);
    world.ui.titleWrap.style.visibility = titleOpacity < 0.01 ? 'hidden' : 'visible';
    world.ui.scrollHint.style.opacity = String(titleOpacity);

    let stage = 0;
    for (let i = 0; i < STAGES.length; i++) {
      if (p >= STAGES[i].p) stage = i;
    }
    if (stage !== currentStage) {
      currentStage = stage;
      world.ui.stageText.textContent = STAGES[stage].text;
    }
    world.ui.stageCaption.style.opacity = stage === 0 ? '0' : '0.95';

    firstFrame = false;
  }

  return { warp, state, update };
}
