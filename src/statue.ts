import * as THREE from 'three';

export interface Statue {
  group: THREE.Group;
  update(time: number, dt: number): void;
}

function createTextTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const draw = (): void => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ffffff';
    ctx.shadowColor = 'rgba(255, 255, 255, 0.9)';
    ctx.shadowBlur = 22;

    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(150, 118, 40, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(150, 118, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '700 58px Orbitron, Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('OTERWORLDS', 218, 120);

    ctx.font = '900 200px Orbitron, Arial Black, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AURA', 512, 360);
  };

  draw();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  if (typeof document.fonts !== 'undefined' && document.fonts.ready) {
    document.fonts.ready.then(() => {
      draw();
      tex.needsUpdate = true;
    });
  }

  return tex;
}

export function createStatue(position: THREE.Vector3): Statue {
  const group = new THREE.Group();
  const baseY = position.y;
  group.position.copy(position);

  const obsidian = new THREE.MeshPhysicalMaterial({
    color: 0x0b0b0e,
    metalness: 0.6,
    roughness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.15,
    envMapIntensity: 1.1
  });

  const slab = new THREE.Mesh(new THREE.BoxGeometry(70, 10, 30), obsidian);
  slab.position.y = 5;
  group.add(slab);

  const mid = new THREE.Mesh(new THREE.BoxGeometry(50, 16, 22), obsidian);
  mid.position.y = 18;
  group.add(mid);

  const plate = new THREE.Mesh(new THREE.BoxGeometry(58, 7, 27), obsidian);
  plate.position.y = 29.5;
  group.add(plate);

  const textPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(44, 22),
    new THREE.MeshBasicMaterial({
      map: createTextTexture(),
      transparent: true,
      toneMapped: false
    })
  );
  textPlane.position.set(0, 18, 11.2);
  group.add(textPlane);

  const crystalGroup = new THREE.Group();
  crystalGroup.position.y = 33;
  group.add(crystalGroup);

  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xffa14d,
    emissive: 0xff5a1a,
    emissiveIntensity: 1.0,
    metalness: 0.15,
    roughness: 0.18,
    transparent: true,
    opacity: 0.96,
    envMapIntensity: 0.8
  });
  const crystalMats: THREE.MeshPhysicalMaterial[] = [];

  const crystalData: Array<[number, number, number, number, number]> = [
    [0, 0, 0, 78, 9],
    [14, 2, 6, 52, 6.5],
    [-15, -1, 4, 58, 7],
    [7, 3, -13, 44, 5.5],
    [-8, 1, -12, 62, 7.5],
    [20, -2, -6, 34, 4.5],
    [-22, 2, -4, 38, 5],
    [3, 4, 16, 40, 5.5],
    [-6, -3, 13, 30, 4]
  ];

  for (const [x, y, z, h, r] of crystalData) {
    const mat = crystalMat.clone();
    crystalMats.push(mat);
    const geo = new THREE.OctahedronGeometry(r, 0);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.scale.set(1, h / (r * 2), 1);
    mesh.position.set(x, (h / 2) * 0.8 + y, z);
    mesh.rotation.set(
      (Math.random() - 0.5) * 0.5,
      Math.random() * Math.PI,
      (Math.random() - 0.5) * 0.5
    );
    crystalGroup.add(mesh);
  }

  const crystalLight = new THREE.PointLight(0xff7a2a, 900, 500, 1.6);
  crystalLight.position.set(0, 70, 0);
  group.add(crystalLight);

  const edgeLight = new THREE.PointLight(0x7fb8ff, 250, 400, 1.8);
  edgeLight.position.set(-60, 20, 60);
  group.add(edgeLight);

  group.lookAt(position.x - 122, position.y, position.z + 165);

  return {
    group,
    update(time, dt) {
      group.position.y = baseY + Math.sin(time * 0.4) * 2.5;
      crystalGroup.rotation.y += dt * 0.12;
      crystalMats.forEach((mat, i) => {
        mat.emissiveIntensity = 0.85 + Math.sin(time * 1.8 + i * 1.7) * 0.3;
      });
      crystalLight.intensity = 800 + Math.sin(time * 1.8) * 200;
    }
  };
}
