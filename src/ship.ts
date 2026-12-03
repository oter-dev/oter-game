import * as THREE from 'three';

export interface Ship {
  group: THREE.Group;
  update(time: number, dt: number, thrust: number, landed: boolean): void;
}

export function createShip(): Ship {
  const group = new THREE.Group();

  const chrome = new THREE.MeshPhysicalMaterial({
    color: 0xdfe9f2,
    metalness: 1.0,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.5
  });

  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x39434e,
    metalness: 0.9,
    roughness: 0.35
  });

  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xbfeaff,
    metalness: 0,
    roughness: 0.04,
    transmission: 0.92,
    thickness: 0.6,
    ior: 1.45,
    transparent: true,
    opacity: 0.55,
    envMapIntensity: 1.8,
    clearcoat: 1.0
  });

  const bodyProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 1.05),
    new THREE.Vector2(0.9, 1.0),
    new THREE.Vector2(1.7, 0.62),
    new THREE.Vector2(2.45, 0.18),
    new THREE.Vector2(2.6, 0.0),
    new THREE.Vector2(2.35, -0.28),
    new THREE.Vector2(1.55, -0.62),
    new THREE.Vector2(0.8, -0.82),
    new THREE.Vector2(0.0, -0.88)
  ];
  const body = new THREE.Mesh(new THREE.LatheGeometry(bodyProfile, 72), chrome);
  group.add(body);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(2.52, 0.055, 16, 96),
    new THREE.MeshStandardMaterial({
      color: 0x63f5ff,
      emissive: 0x63f5ff,
      emissiveIntensity: 2.6,
      metalness: 0.4,
      roughness: 0.3
    })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.02;
  group.add(rim);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.12, 48, 32, 0, Math.PI * 2, 0, Math.PI / 2), glass);
  dome.position.y = 0.85;
  dome.scale.set(1, 0.85, 1);
  group.add(dome);

  const domeRing = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.07, 14, 64), darkMetal);
  domeRing.rotation.x = Math.PI / 2;
  domeRing.position.y = 0.86;
  group.add(domeRing);

  const seat = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.28, 0.3, 4, 12),
    new THREE.MeshStandardMaterial({ color: 0x1d2733, roughness: 0.6 })
  );
  seat.position.set(0, 1.0, 0.18);
  seat.rotation.x = -0.35;
  group.add(seat);

  const engineMat = new THREE.MeshStandardMaterial({
    color: 0x66ffe0,
    emissive: 0x2ef2c8,
    emissiveIntensity: 3.4,
    roughness: 0.25
  });
  const engines = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.46, 0.42, 24), engineMat);
    engine.position.set(Math.cos(a) * 1.55, -0.92, Math.sin(a) * 1.55);
    engines.add(engine);

    const glow = new THREE.PointLight(0x2ef2c8, 6, 14, 1.6);
    glow.position.copy(engine.position).add(new THREE.Vector3(0, -0.5, 0));
    engines.add(glow);
  }
  group.add(engines);

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff6d8,
    emissive: 0xfff1b8,
    emissiveIntensity: 3.8,
    roughness: 0.2
  });
  for (const sx of [-1, 1]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 16), headlightMat);
    lamp.position.set(sx * 1.05, 0.1, -2.42);
    group.add(lamp);
  }
  const headBeam = new THREE.PointLight(0xfff1b8, 4, 20, 1.4);
  headBeam.position.set(0, 0, -3.4);
  group.add(headBeam);

  const bellyLight = new THREE.PointLight(0x2ef2c8, 8, 18, 1.5);
  bellyLight.position.set(0, -1.4, 0);
  group.add(bellyLight);

  group.scale.setScalar(0.001);

  let bobPhase = 0;

  return {
    group,
    update(time, dt, thrust, landed) {
      bobPhase += dt;
      const bobAmp = landed ? 0.0 : 0.32;
      const targetY = Math.sin(time * 1.35) * bobAmp;
      const targetRoll = Math.sin(time * 0.9) * (landed ? 0.0 : 0.05);
      const targetPitch = Math.sin(time * 1.7 + 1.3) * (landed ? 0.0 : 0.035);

      group.userData.bobY = targetY;
      group.rotation.z += (targetRoll - group.rotation.z) * Math.min(1, dt * 4);
      group.rotation.x += (targetPitch - group.rotation.x) * Math.min(1, dt * 4);

      const pulse = 3.0 + Math.sin(time * 9.0) * 0.5 + thrust * 5.0;
      engineMat.emissiveIntensity = pulse;
      rim.material.emissiveIntensity = 2.4 + Math.sin(time * 3.1) * 0.4 + thrust * 2.5;
      engines.scale.setScalar(1 + thrust * 0.25 + Math.sin(time * 14.0) * 0.03 * (0.3 + thrust));
    }
  };
}
