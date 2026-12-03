import * as THREE from 'three';
import './style.css';
import { createScene } from './scene';
import { createSun, createAsteroidBelt, createGasGiant, createTargetPlanet, createHubObjects, type HubObjects } from './planets';
import { createShip } from './ship';
import { initScroll, createScrollRuntime, type ScrollRuntime } from './scrollAnimation';

const canvas = document.getElementById('webgl') as HTMLCanvasElement;
const app = createScene(canvas);

const sun = createSun();
app.scene.add(sun.group);

const ship = createShip();
app.scene.add(ship.group);

const belt = createAsteroidBelt(new THREE.Vector3(0, 0, -330));
app.scene.add(belt.group);

const giant = createGasGiant(new THREE.Vector3(-180, 40, -700), 90);
app.scene.add(giant.group);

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
  tooltip: document.getElementById('tooltip')!
};

const runtime: ScrollRuntime = createScrollRuntime({ app, sun, belt, giant, planet, ship, ui });
initScroll(runtime.state);

/* ------------------------------------------------------------------ */
/*  Mini-game placeholder hover                                        */
/* ------------------------------------------------------------------ */

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2(-10, -10);
let hovered: number = -1;
let hoverEnabled = false;

window.addEventListener('pointermove', (e: PointerEvent) => {
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  ui.tooltip.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -160%)`;
});

function updateHover(dt: number, progress: number): void {
  hoverEnabled = progress > 0.8;
  let newHovered = -1;

  if (hoverEnabled) {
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

function tick(): void {
  const dt = Math.min(clock.getDelta(), 0.05);
  const time = clock.elapsedTime;

  runtime.update(time, dt);
  updateHover(dt, runtime.state.progress);

  app.starMaterial.uniforms.uTime.value = time;
  app.nebulaMaterial.uniforms.uTime.value = time;

  app.render();
  requestAnimationFrame(tick);
}

tick();
