import * as THREE from 'three';
import type { SceneApp } from './scene';

interface Rock {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  spin: THREE.Vector3;
  alive: boolean;
  respawnAt: number;
}

interface Explosion {
  points: THREE.Points;
  velocities: Float32Array;
  age: number;
}

export interface MiniGame {
  readonly active: boolean;
  readonly score: number;
  readonly timeLeft: number;
  start(): void;
  stop(): void;
  shoot(ndcX: number, ndcY: number): boolean;
  update(time: number, dt: number): void;
}

const ROUND_TIME = 30;
const ROCK_COUNT = 9;

export function createMiniGame(
  app: SceneApp,
  getLaserOrigin: () => THREE.Vector3
): MiniGame {
  const rockGeo = new THREE.IcosahedronGeometry(1, 1);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x9a8f80,
    roughness: 0.9,
    metalness: 0.1,
    flatShading: true
  });

  const anchor = new THREE.Vector3();
  const rocks: Rock[] = [];
  const explosions: Explosion[] = [];
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  const laserGeo = new THREE.BufferGeometry();
  laserGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array(6), 3)
  );
  const laserMat = new THREE.LineBasicMaterial({
    color: 0x7df9ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const laser = new THREE.Line(laserGeo, laserMat);
  laser.frustumCulled = false;
  laser.visible = false;
  app.scene.add(laser);

  const laserLight = new THREE.PointLight(0x7df9ff, 0, 80, 1.5);
  app.scene.add(laserLight);

  let laserTime = 0;
  let isActive = false;
  let currentScore = 0;
  let timeLeft = ROUND_TIME;

  function placeRock(rock: Rock): void {
    const dir = new THREE.Vector3(
      Math.random() - 0.5,
      (Math.random() - 0.5) * 0.6,
      Math.random() - 0.5
    ).normalize();
    const dist = 45 + Math.random() * 55;
    rock.mesh.position.copy(anchor).addScaledVector(dir, dist);
    const s = 1.6 + Math.random() * 2.6;
    rock.mesh.scale.setScalar(s);
    rock.vel
      .copy(anchor)
      .sub(rock.mesh.position)
      .normalize()
      .multiplyScalar(2.5 + Math.random() * 3.5);
    rock.spin.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5);
    rock.alive = true;
    rock.mesh.visible = true;
  }

  function spawnRock(): Rock {
    const mesh = new THREE.Mesh(rockGeo, rockMat);
    app.scene.add(mesh);
    const rock: Rock = { mesh, vel: new THREE.Vector3(), spin: new THREE.Vector3(), alive: false, respawnAt: 0 };
    placeRock(rock);
    return rock;
  }

  function explode(at: THREE.Vector3): void {
    const N = 42;
    const positions = new Float32Array(N * 3);
    const velocities = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      positions[i * 3] = at.x;
      positions[i * 3 + 1] = at.y;
      positions[i * 3 + 2] = at.z;
      const v = new THREE.Vector3(
        Math.random() - 0.5,
        Math.random() - 0.5,
        Math.random() - 0.5
      ).normalize().multiplyScalar(8 + Math.random() * 22);
      velocities[i * 3] = v.x;
      velocities[i * 3 + 1] = v.y;
      velocities[i * 3 + 2] = v.z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffc46b,
      size: 1.6,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    app.scene.add(pts);
    explosions.push({ points: pts, velocities, age: 0 });
  }

  function fireBeam(from: THREE.Vector3, to: THREE.Vector3): void {
    const attr = laserGeo.getAttribute('position') as THREE.BufferAttribute;
    attr.setXYZ(0, from.x, from.y, from.z);
    attr.setXYZ(1, to.x, to.y, to.z);
    attr.needsUpdate = true;
    laser.visible = true;
    laserTime = 0.14;
    laserLight.position.copy(to);
    laserLight.intensity = 60;
  }

  return {
    get active() {
      return isActive;
    },
    get score() {
      return currentScore;
    },
    get timeLeft() {
      return timeLeft;
    },
    start() {
      if (isActive) return;
      isActive = true;
      currentScore = 0;
      timeLeft = ROUND_TIME;
      document.body.style.overflow = 'hidden';

      const forward = new THREE.Vector3();
      app.camera.getWorldDirection(forward);
      anchor.copy(app.camera.position).addScaledVector(forward, 80);

      for (let i = 0; i < ROCK_COUNT; i++) rocks.push(spawnRock());
    },
    stop() {
      if (!isActive && rocks.length === 0) return;
      isActive = false;
      document.body.style.overflow = '';
      for (const rock of rocks) app.scene.remove(rock.mesh);
      rocks.length = 0;
      for (const ex of explosions) {
        app.scene.remove(ex.points);
        ex.points.geometry.dispose();
        (ex.points.material as THREE.PointsMaterial).dispose();
      }
      explosions.length = 0;
      laser.visible = false;
      laserTime = 0;
      laserLight.intensity = 0;
    },
    shoot(ndcX, ndcY) {
      if (!isActive) return false;
      ndc.set(ndcX, ndcY);
      raycaster.setFromCamera(ndc, app.camera);
      const aliveMeshes = rocks.filter((r) => r.alive).map((r) => r.mesh);
      const hits = raycaster.intersectObjects(aliveMeshes, false);
      const origin = getLaserOrigin();

      if (hits.length > 0) {
        const hit = hits[0];
        fireBeam(origin, hit.point);
        explode(hit.point);
        const rock = rocks.find((r) => r.mesh === hit.object);
        if (rock) {
          rock.alive = false;
          rock.mesh.visible = false;
          rock.respawnAt = performance.now() / 1000 + 0.6;
        }
        currentScore++;
      } else {
        fireBeam(origin, raycaster.ray.at(140, new THREE.Vector3()));
      }
      return true;
    },
    update(time, dt) {
      if (laserTime > 0) {
        laserTime -= dt;
        laserMat.opacity = Math.max(0, laserTime / 0.14);
        laserLight.intensity *= Math.pow(0.001, dt);
        if (laserTime <= 0) {
          laser.visible = false;
          laserLight.intensity = 0;
        }
      }

      for (let i = explosions.length - 1; i >= 0; i--) {
        const ex = explosions[i];
        ex.age += dt;
        const attr = ex.points.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let j = 0; j < attr.count; j++) {
          attr.setXYZ(
            j,
            attr.getX(j) + ex.velocities[j * 3] * dt,
            attr.getY(j) + ex.velocities[j * 3 + 1] * dt,
            attr.getZ(j) + ex.velocities[j * 3 + 2] * dt
          );
        }
        attr.needsUpdate = true;
        (ex.points.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - ex.age / 0.7);
        if (ex.age > 0.7) {
          app.scene.remove(ex.points);
          ex.points.geometry.dispose();
          (ex.points.material as THREE.PointsMaterial).dispose();
          explosions.splice(i, 1);
        }
      }

      if (!isActive) return;

      timeLeft -= dt;
      if (timeLeft <= 0) {
        timeLeft = 0;
        isActive = false;
        return;
      }

      for (const rock of rocks) {
        if (!rock.alive) {
          if (time >= rock.respawnAt) placeRock(rock);
          continue;
        }
        rock.mesh.position.addScaledVector(rock.vel, dt);
        rock.mesh.rotation.x += rock.spin.x * dt;
        rock.mesh.rotation.y += rock.spin.y * dt;
        rock.mesh.rotation.z += rock.spin.z * dt;
        if (rock.mesh.position.distanceTo(app.camera.position) < 14) {
          placeRock(rock);
        }
      }
    }
  };
}
