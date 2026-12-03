import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import './style.css';
import { createScene } from './scene';
import { createSun, createAsteroidBelt, createGasGiant, createTargetPlanet, createHubObjects, type HubObjects } from './planets';
import { createShip } from './ship';
import { createStatue } from './statue';
import { createAuraDrone } from './companion';
import { createMiniGame, type MiniGame } from './miniGame';
import { initScroll, createScrollRuntime, type ScrollRuntime } from './scrollAnimation';

if ('scrollRestoration' in history) {
  history.scrollRestoration = 'manual';
}
window.scrollTo(0, 0);

const canvas = document.getElementById('webgl') as HTMLCanvasElement;
const app = createScene(canvas);

const controls = new OrbitControls(app.camera, app.renderer.domElement);
controls.target.set(0, 0, 14);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.enablePan = false;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.55;
controls.minDistance = 7;
controls.maxDistance = 40;

const sun = createSun();
app.scene.add(sun.group);

const ship = createShip();
ship.group.rotation.set(0, 0, 0);
app.scene.add(ship.group);

const drone = createAuraDrone();
ship.group.add(drone.group);

const belt = createAsteroidBelt(new THREE.Vector3(0, 0, -330));
app.scene.add(belt.group);

const giant = createGasGiant(new THREE.Vector3(-180, 40, -700), 90);
app.scene.add(giant.group);

const statue = createStatue(new THREE.Vector3(170, 45, -1000));
app.scene.add(statue.group);

const PLANET_CENTER = new THREE.Vector3(0, 40, -1500);
const PLANET_RADIUS = 50;
const planet = createTargetPlanet(PLANET_CENTER, PLANET_RADIUS);
app.scene.add(planet.group);

const hub: HubObjects = createHubObjects(PLANET_CENTER, PLANET_RADIUS);
app.scene.add(hub.group);

const ui = {
  titleWrap: document.getElementById('title-wrap')!,
  scrollHint: document.getElementById('scroll-hint')!,
  stageCaption: document.getElementById('stage-caption')!,
  stageText: document.getElementById('stage-text')!,
  flash: document.getElementById('flash')!,
  tooltip: document.getElementById('tooltip')!,
  boot: document.getElementById('boot')!,
  gameHud: document.getElementById('game-hud')!,
  scoreVal: document.getElementById('score-val')!,
  timeVal: document.getElementById('time-val')!,
  gameOver: document.getElementById('game-over')!,
  finalVal: document.getElementById('final-val')!,
  crosshair: document.getElementById('crosshair')!
};

function getLaserOrigin(): THREE.Vector3 {
  return ship.group.localToWorld(new THREE.Vector3(0, 0.1, -2.6));
}

const miniGame: MiniGame = createMiniGame(app, getLaserOrigin);

const runtime: ScrollRuntime = createScrollRuntime({ app, controls, sun, belt, giant, planet, ship, ui });
initScroll(runtime.state);

/* ------------------------------------------------------------------ */
/*  Mini-game placeholder hover + launch                               */
/* ------------------------------------------------------------------ */

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2(-10, -10);
const prevPointer = new THREE.Vector2(0, 0);
let pointerSpeed = 0;
let hovered: number = -1;
let gameWasActive = false;

window.addEventListener('pointermove', (e: PointerEvent) => {
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  ui.tooltip.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -160%)`;
});

canvas.addEventListener('pointerdown', () => canvas.classList.add('dragging'));
window.addEventListener('pointerup', () => canvas.classList.remove('dragging'));

window.addEventListener('click', () => {
  if (miniGame.active) {
    miniGame.shoot(pointer.x, pointer.y);
    return;
  }
  if (hovered === 0 && runtime.state.progress > 0.8) {
    miniGame.start();
  }
});

window.addEventListener('keydown', (e: KeyboardEvent) => {
  if (e.key === 'Escape' && miniGame.active) {
    miniGame.stop();
  }
});

function setGameHud(on: boolean): void {
  ui.gameHud.classList.toggle('active', on);
  ui.crosshair.classList.toggle('active', on);
  document.body.classList.toggle('playing', on);
}

function updateHover(dt: number, progress: number): void {
  const hoverEnabled = progress > 0.8 && !miniGame.active;
  let newHovered = -1;

  if (hoverEnabled && !controls.enabled) {
    raycaster.setFromCamera(pointer, app.camera);
    const hits = raycaster.intersectObjects(
      hub.objects.map((o) => o.mesh),
      false
    );
    if (hits.length > 0) {
      const idx = hits[0].object.userData.hubIndex as number;
      newHovered = idx;
      ui.tooltip.textContent = hub.objects[idx].label;
      ui.tooltip.classList.add('visible');
      document.body.style.cursor = 'pointer';
    }
  }

  if (newHovered === -1) {
    ui.tooltip.classList.remove('visible');
    document.body.style.cursor = 'default';
  }

  hovered = newHovered;
  hub.objects.forEach((obj, i) => {
    const target = i === hovered ? 1 : 0;
    obj.hover.value += (target - obj.hover.value) * Math.min(1, dt * 7);
  });
  hub.update(performance.now() / 1000, dt);
}

/* ------------------------------------------------------------------ */
/*  Main loop                                                          */
/* ------------------------------------------------------------------ */

const clock = new THREE.Clock();
let frameCount = 0;
let booted = false;

function tick(): void {
  const dt = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;

  pointerSpeed = prevPointer.distanceTo(pointer) / Math.max(dt, 1e-4);
  prevPointer.copy(pointer);

  runtime.update(time, dt);
  updateHover(dt, runtime.state.progress);

  statue.update(time, dt);
  drone.update(time, dt, pointer, pointerSpeed);
  miniGame.update(time, dt);

  if (miniGame.active && !gameWasActive) {
    gameWasActive = true;
    setGameHud(true);
    ui.gameOver.classList.remove('visible');
  } else if (!miniGame.active && gameWasActive) {
    gameWasActive = false;
    ui.finalVal.textContent = String(miniGame.score);
    ui.gameOver.classList.add('visible');
    window.setTimeout(() => ui.gameOver.classList.remove('visible'), 2200);
    miniGame.stop();
    setGameHud(false);
  }

  if (miniGame.active) {
    ui.scoreVal.textContent = String(miniGame.score);
    ui.timeVal.textContent = String(Math.ceil(miniGame.timeLeft));
  }

  app.starMaterial.uniforms.uTime.value = time;
  app.nebulaMaterial.uniforms.uTime.value = time;

  app.render();

  frameCount++;
  if (!booted && frameCount > 4) {
    booted = true;
    ui.boot.classList.add('hidden');
    window.setTimeout(() => ui.boot.remove(), 1200);
  }

  requestAnimationFrame(tick);
}

tick();
