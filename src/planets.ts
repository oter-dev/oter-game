import * as THREE from 'three';
import {
  SNOISE3D,
  sunVertexShader,
  sunFragmentShader,
  glowVertexShader,
  glowFragmentShader,
  gasGiantVertexShader,
  gasGiantFragmentShader,
  ringsVertexShader,
  ringsFragmentShader,
  chromeDeformSnippet
} from './shaders';

const CAM_POS_SLOT = { value: new THREE.Vector3() } as THREE.IUniform<THREE.Vector3>;

function sharedCamPos(): THREE.IUniform<THREE.Vector3> {
  return CAM_POS_SLOT;
}

/* ------------------------------------------------------------------ */
/*  Procedural texture helpers                                         */
/* ------------------------------------------------------------------ */

function hash3(x: number, y: number, z: number): number {
  let h = x * 374761393 + y * 668265263 + z * 2147483647;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

function valueNoise3(x: number, y: number, z: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const w = zf * zf * (3 - 2 * zf);
  let acc = 0;
  for (let dz = 0; dz <= 1; dz++) {
    for (let dy = 0; dy <= 1; dy++) {
      for (let dx = 0; dx <= 1; dx++) {
        const n = hash3(xi + dx, yi + dy, zi + dz);
        const wx = dx ? u : 1 - u;
        const wy = dy ? v : 1 - v;
        const wz = dz ? w : 1 - w;
        acc += n * wx * wy * wz;
      }
    }
  }
  return acc * 2 - 1;
}

function fbm(x: number, y: number, z: number, octaves = 5): number {
  let f = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    f += amp * valueNoise3(x * freq, y * freq, z * freq);
    freq *= 2.03;
    amp *= 0.5;
  }
  return f;
}

interface PlanetTextures {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

function generatePlanetTextures(): PlanetTextures {
  const W = 512;
  const H = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = W;
  colorCanvas.height = H;
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = W;
  roughCanvas.height = H;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = W;
  bumpCanvas.height = H;

  const cCtx = colorCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const cImg = cCtx.createImageData(W, H);
  const rImg = rCtx.createImageData(W, H);
  const bImg = bCtx.createImageData(W, H);

  for (let y = 0; y < H; y++) {
    const lat = (y / (H - 1) - 0.5) * Math.PI;
    for (let x = 0; x < W; x++) {
      const lon = (x / W) * Math.PI * 2;
      const px = Math.cos(lat) * Math.cos(lon);
      const py = Math.sin(lat);
      const pz = Math.cos(lat) * Math.sin(lon);

      const warp = fbm(px * 1.4 + 9.2, py * 1.4, pz * 1.4, 3) * 0.7;
      const continent = fbm(px * 1.7 + warp, py * 1.7 + warp, pz * 1.7, 5);
      const detail = fbm(px * 6.5, py * 6.5, pz * 6.5, 4);
      const h = continent * 0.78 + detail * 0.22;

      const sea = 0.035;
      const polar = Math.min(1, Math.max(0, (Math.abs(py) - 0.72) / 0.2));
      const ice = polar > 0 ? Math.max(polar, h > sea ? polar * 0.8 : 0) : 0;

      let r: number, g: number, b: number, rough: number;
      if (h < sea) {
        const depth = Math.min(1, (sea - h) / 0.28);
        r = 10 + 40 * (1 - depth);
        g = 52 + 70 * (1 - depth);
        b = 96 + 80 * (1 - depth);
        rough = 0.18;
      } else {
        const elev = Math.min(1, (h - sea) / 0.24);
        if (elev < 0.12) {
          r = 194; g = 176; b = 128;
        } else if (elev < 0.5) {
          const t = elev / 0.5;
          r = 62 + 40 * t; g = 118 - 24 * t; b = 52 + 8 * t;
        } else {
          const t = (elev - 0.5) / 0.5;
          r = 102 + 60 * t; g = 94 + 40 * t; b = 76 + 60 * t;
        }
        rough = 0.85;
      }

      if (ice > 0.02) {
        const t = Math.min(1, ice);
        r = r + (238 - r) * t;
        g = g + (244 - g) * t;
        b = b + (250 - b) * t;
        rough = rough + (0.42 - rough) * t;
      }

      const shade = 0.9 + 0.1 * detail;
      const idx = (y * W + x) * 4;
      cImg.data[idx] = r * shade;
      cImg.data[idx + 1] = g * shade;
      cImg.data[idx + 2] = b * shade;
      cImg.data[idx + 3] = 255;

      const rv = Math.round(rough * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;

      const bv = Math.round(Math.max(0, Math.min(1, h * 0.9 + 0.35)) * 255);
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;

  return { map, roughnessMap, bumpMap };
}

function generateCloudTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(W, H);

  for (let y = 0; y < H; y++) {
    const lat = (y / (H - 1) - 0.5) * Math.PI;
    for (let x = 0; x < W; x++) {
      const lon = (x / W) * Math.PI * 2;
      const px = Math.cos(lat) * Math.cos(lon);
      const py = Math.sin(lat);
      const pz = Math.cos(lat) * Math.sin(lon);

      const band = Math.sin(py * 9.0 + fbm(px * 2, py * 2, pz * 2, 3) * 3.2) * 0.5 + 0.5;
      const n = fbm(px * 3.4 + 17.3, py * 3.4, pz * 3.4, 5);
      const swirl = fbm(px * 7 + n * 2, py * 7, pz * 7, 4);
      let a = Math.max(0, n * 0.75 + swirl * 0.45 + band * 0.28 - 0.32);
      a = Math.min(1, a * 2.4);

      const idx = (y * W + x) * 4;
      img.data[idx] = 255;
      img.data[idx + 1] = 255;
      img.data[idx + 2] = 255;
      img.data[idx + 3] = Math.round(a * 235);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

/* ------------------------------------------------------------------ */
/*  Sun                                                                */
/* ------------------------------------------------------------------ */

export interface Sun {
  group: THREE.Group;
  update(time: number, camPos: THREE.Vector3, open: number): void;
}

export function createSun(): Sun {
  const group = new THREE.Group();

  const plasmaMat = new THREE.ShaderMaterial({
    vertexShader: sunVertexShader,
    fragmentShader: sunFragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uOpen: { value: 0 },
      uCamPos: sharedCamPos()
    },
    side: THREE.DoubleSide
  });
  const plasma = new THREE.Mesh(new THREE.SphereGeometry(60, 160, 120), plasmaMat);
  plasma.frustumCulled = false;
  group.add(plasma);

  const coronaMat = new THREE.ShaderMaterial({
    vertexShader: glowVertexShader,
    fragmentShader: glowFragmentShader,
    uniforms: {
      uColor: { value: new THREE.Color(0xff7a1e) },
      uCamPos: sharedCamPos(),
      uPower: { value: 3.2 },
      uStrength: { value: 1.7 }
    },
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const corona = new THREE.Mesh(new THREE.SphereGeometry(78, 64, 48), coronaMat);
  group.add(corona);

  const innerGlowMat = coronaMat.clone();
  innerGlowMat.uniforms = {
    uColor: { value: new THREE.Color(0xffc46b) },
    uCamPos: sharedCamPos(),
    uPower: { value: 2.4 },
    uStrength: { value: 0.9 }
  };
  group.add(new THREE.Mesh(new THREE.SphereGeometry(63, 48, 32), innerGlowMat));

  return {
    group,
    update(time, camPos, open) {
      plasmaMat.uniforms.uTime.value = time;
      plasmaMat.uniforms.uOpen.value = open;
      CAM_POS_SLOT.value.copy(camPos);
    }
  };
}

/* ------------------------------------------------------------------ */
/*  Asteroid belt (InstancedMesh)                                      */
/* ------------------------------------------------------------------ */

export interface AsteroidBelt {
  group: THREE.Group;
  update(dt: number): void;
}

export function createAsteroidBelt(center: THREE.Vector3): AsteroidBelt {
  const group = new THREE.Group();
  group.position.copy(center);

  const COUNT = 1100;
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const posAttr = geo.getAttribute('position');
  for (let i = 0; i < posAttr.count; i++) {
    const s = 0.75 + Math.random() * 0.5;
    posAttr.setXYZ(
      i,
      posAttr.getX(i) * s,
      posAttr.getY(i) * s,
      posAttr.getZ(i) * s
    );
  }
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    color: 0x8a7f70,
    roughness: 0.95,
    metalness: 0.08,
    flatShading: true
  });

  const mesh = new THREE.InstancedMesh(geo, mat, COUNT);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const scl = new THREE.Vector3();

  for (let i = 0; i < COUNT; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 70 + Math.pow(Math.random(), 0.7) * 230;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    const z = (Math.random() - 0.5) * 60;
    e.set(Math.random() * Math.PI * 2, Math.random() * Math.PI * 2, Math.random() * Math.PI * 2);
    q.setFromEuler(e);
    const s = 0.6 + Math.random() * Math.random() * 7;
    scl.set(s, s * (0.7 + Math.random() * 0.5), s);
    m.compose(new THREE.Vector3(x, y, z), q, scl);
    mesh.setMatrixAt(i, m);
  }
  mesh.instanceMatrix.needsUpdate = true;
  group.add(mesh);

  const dust = new THREE.Points(
    (() => {
      const g = new THREE.BufferGeometry();
      const n = 1400;
      const arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const angle = Math.random() * Math.PI * 2;
        const radius = 60 + Math.random() * 250;
        arr[i * 3] = Math.cos(angle) * radius;
        arr[i * 3 + 1] = Math.sin(angle) * radius;
        arr[i * 3 + 2] = (Math.random() - 0.5) * 70;
      }
      g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      return g;
    })(),
    new THREE.PointsMaterial({
      color: 0xbba98c,
      size: 0.9,
      transparent: true,
      opacity: 0.55,
      depthWrite: false
    })
  );
  group.add(dust);

  return {
    group,
    update(dt) {
      group.rotation.z += dt * 0.012;
      dust.rotation.z -= dt * 0.02;
    }
  };
}

/* ------------------------------------------------------------------ */
/*  Gas giant with rings                                               */
/* ------------------------------------------------------------------ */

export interface GasGiant {
  group: THREE.Group;
  update(time: number, dt: number): void;
}

export function createGasGiant(center: THREE.Vector3, radius: number): GasGiant {
  const group = new THREE.Group();
  group.position.copy(center);

  const planetMat = new THREE.ShaderMaterial({
    vertexShader: gasGiantVertexShader,
    fragmentShader: gasGiantFragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uCamPos: sharedCamPos(),
      uLightDir: { value: new THREE.Vector3(0.3, 0.55, 0.9).normalize() }
    }
  });
  const planet = new THREE.Mesh(new THREE.SphereGeometry(radius, 96, 64), planetMat);
  group.add(planet);

  const ringsMat = new THREE.ShaderMaterial({
    vertexShader: ringsVertexShader,
    fragmentShader: ringsFragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uCamPos: sharedCamPos()
    },
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false
  });
  const ringGeo = new THREE.RingGeometry(radius * 1.35, radius * 2.35, 180, 1);
  const remapUV = ringGeo.getAttribute('uv');
  const posAttr = ringGeo.getAttribute('position');
  const inner = radius * 1.35;
  const outer = radius * 2.35;
  for (let i = 0; i < remapUV.count; i++) {
    const px = posAttr.getX(i);
    const py = posAttr.getY(i);
    const r = (Math.sqrt(px * px + py * py) - inner) / (outer - inner);
    const ang = Math.atan2(py, px) / (Math.PI * 2) + 0.5;
    remapUV.setXY(i, r, ang);
  }
  const rings = new THREE.Mesh(ringGeo, ringsMat);
  rings.rotation.x = Math.PI / 2 - 0.42;
  rings.rotation.y = 0.25;
  group.add(rings);

  const atmoMat = new THREE.ShaderMaterial({
    vertexShader: glowVertexShader,
    fragmentShader: glowFragmentShader,
    uniforms: {
      uColor: { value: new THREE.Color(0xffb469) },
      uCamPos: sharedCamPos(),
      uPower: { value: 2.8 },
      uStrength: { value: 0.9 }
    },
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  group.add(new THREE.Mesh(new THREE.SphereGeometry(radius * 1.08, 64, 48), atmoMat));

  return {
    group,
    update(time, dt) {
      planet.rotation.y += dt * 0.02;
      rings.rotation.z += dt * 0.004;
      planetMat.uniforms.uTime.value = time;
      ringsMat.uniforms.uTime.value = time;
    }
  };
}

/* ------------------------------------------------------------------ */
/*  Target planet (hub)                                                */
/* ------------------------------------------------------------------ */

export interface TargetPlanet {
  group: THREE.Group;
  siteWorld: THREE.Vector3;
  update(dt: number, freezeSurface: boolean): void;
}

export function createTargetPlanet(center: THREE.Vector3, radius: number): TargetPlanet {
  const group = new THREE.Group();
  group.position.copy(center);
  group.rotation.z = 0.18;

  const spin = new THREE.Group();
  group.add(spin);

  const tex = generatePlanetTextures();
  const surfaceMat = new THREE.MeshStandardMaterial({
    map: tex.map,
    roughnessMap: tex.roughnessMap,
    bumpMap: tex.bumpMap,
    bumpScale: 1.6,
    roughness: 1.0,
    metalness: 0.05,
    envMapIntensity: 0.7
  });
  const surface = new THREE.Mesh(new THREE.SphereGeometry(radius, 128, 96), surfaceMat);
  spin.add(surface);

  const cloudTex = generateCloudTexture();
  const cloudsMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    alphaMap: cloudTex,
    transparent: true,
    roughness: 0.9,
    metalness: 0,
    depthWrite: false,
    envMapIntensity: 0.4
  });
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.025, 96, 64), cloudsMat);
  spin.add(clouds);

  const atmoMat = new THREE.ShaderMaterial({
    vertexShader: glowVertexShader,
    fragmentShader: glowFragmentShader,
    uniforms: {
      uColor: { value: new THREE.Color(0x4d9fff) },
      uCamPos: sharedCamPos(),
      uPower: { value: 3.0 },
      uStrength: { value: 1.2 }
    },
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  group.add(new THREE.Mesh(new THREE.SphereGeometry(radius * 1.09, 64, 48), atmoMat));

  const siteWorld = new THREE.Vector3().copy(center).add(new THREE.Vector3(0, radius, 0));

  return {
    group,
    siteWorld,
    update(dt, freezeSurface) {
      if (!freezeSurface) {
        spin.rotation.y += dt * 0.012;
        clouds.rotation.y += dt * 0.019;
      }
    }
  };
}

/* ------------------------------------------------------------------ */
/*  Liquid chrome hub objects (mini-game placeholders)                 */
/* ------------------------------------------------------------------ */

export interface HubObject {
  mesh: THREE.Mesh;
  label: string;
  hover: THREE.IUniform<number>;
  wobble: THREE.IUniform<number>;
  baseEmissive: THREE.Color;
}

export interface HubObjects {
  group: THREE.Group;
  objects: HubObject[];
  update(time: number, dt: number): void;
}

export function createHubObjects(
  planetCenter: THREE.Vector3,
  radius: number
): HubObjects {
  const group = new THREE.Group();

  const dirs: THREE.Vector3[] = [
    new THREE.Vector3(0.42, 0.88, 0.2).normalize(),
    new THREE.Vector3(-0.38, 0.89, 0.25).normalize(),
    new THREE.Vector3(0.05, 0.95, -0.3).normalize()
  ];
  const geos: THREE.BufferGeometry[] = [
    new THREE.TorusKnotGeometry(radius * 0.07, radius * 0.024, 140, 24),
    new THREE.IcosahedronGeometry(radius * 0.075, 1),
    new THREE.CapsuleGeometry(radius * 0.045, radius * 0.07, 8, 24)
  ];
  const labels = [
    'МИНИ-ИГРА 1 — ASTEROID BLASTER · КЛИКНИ',
    'МИНИ-ИГРА 2 — В РАЗРАБОТКЕ',
    'МИНИ-ИГРА 3 — В РАЗРАБОТКЕ'
  ];

  const objects: HubObject[] = [];

  dirs.forEach((dir, i) => {
    const mat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 1.0,
      roughness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.6,
      emissive: new THREE.Color(0x63f5ff),
      emissiveIntensity: 0.0
    });

    const hover: THREE.IUniform<number> = { value: 0 };
    const wobble: THREE.IUniform<number> = { value: 0 };
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uHover = hover;
      shader.uniforms.uHoverTime = wobble;
      shader.vertexShader = `uniform float uHover;\nuniform float uHoverTime;\n${SNOISE3D}\n${shader.vertexShader}`;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n${chromeDeformSnippet}`
      );
    };

    const mesh = new THREE.Mesh(geos[i], mat);
    const normal = dir.clone();
    const pos = normal.clone().multiplyScalar(radius * 1.005);
    mesh.position.copy(pos);
    mesh.lookAt(pos.clone().add(normal));
    mesh.userData.hubIndex = i;
    group.add(mesh);

    objects.push({ mesh, label: labels[i], hover, wobble, baseEmissive: mat.emissive.clone() });
  });

  group.position.copy(planetCenter);

  return {
    group,
    objects,
    update(time, dt) {
      for (const obj of objects) {
        obj.wobble.value = time;
        const mat = obj.mesh.material as THREE.MeshPhysicalMaterial;
        const target = obj.hover.value;
        mat.emissiveIntensity += (target * 0.9 - mat.emissiveIntensity) * Math.min(1, dt * 6);
        mat.roughness += (0.06 - target * 0.03 - mat.roughness) * Math.min(1, dt * 6);
        obj.mesh.rotation.z += dt * (0.15 + target * 0.6);
        obj.mesh.rotation.y += dt * (0.1 + target * 0.4);
      }
    }
  };
}
