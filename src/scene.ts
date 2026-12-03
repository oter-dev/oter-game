import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  nebulaVertexShader,
  nebulaFragmentShader,
  starVertexShader,
  starFragmentShader
} from './shaders';

export interface SceneApp {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  composer: EffectComposer;
  bloom: UnrealBloomPass;
  starMaterial: THREE.ShaderMaterial;
  nebulaMaterial: THREE.ShaderMaterial;
  keyLight: THREE.DirectionalLight;
  sunLight: THREE.PointLight;
  resize(): void;
  render(): void;
}

export function createScene(canvas: HTMLCanvasElement): SceneApp {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.88;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x010109);

  const camera = new THREE.PerspectiveCamera(
    62,
    window.innerWidth / window.innerHeight,
    0.1,
    30000
  );
  camera.position.set(6, 4, 26);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMap = pmrem.fromScene(new RoomEnvironment(), 0.06).texture;
  scene.environment = envMap;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();

  const nebulaMaterial = createNebula();
  scene.add(nebulaMaterial.mesh);

  const starMaterial = createStarfield(scene);

  const ambient = new THREE.AmbientLight(0x3a4a66, 0.5);
  scene.add(ambient);

  const rimLight = new THREE.DirectionalLight(0x7fb8ff, 1.4);
  rimLight.position.set(240, 180, -1500);
  rimLight.target.position.set(0, 0, -700);
  scene.add(rimLight);
  scene.add(rimLight.target);

  const magentaFill = new THREE.PointLight(0xff5ce1, 4, 0, 0);
  magentaFill.position.set(-260, 120, -900);
  scene.add(magentaFill);

  const keyLight = new THREE.DirectionalLight(0xfff3e0, 3.2);
  keyLight.position.set(260, 520, 900);
  keyLight.target.position.set(0, 40, -1500);
  scene.add(keyLight);
  scene.add(keyLight.target);

  const fillLight = new THREE.DirectionalLight(0x5f7fbf, 0.5);
  fillLight.position.set(-500, 100, 400);
  scene.add(fillLight);

  const sunLight = new THREE.PointLight(0xffa843, 12, 0, 0);
  sunLight.position.set(0, 0, 40);
  scene.add(sunLight);

  const composer = new EffectComposer(renderer);
  composer.setSize(window.innerWidth, window.innerHeight);
  composer.addPass(new RenderPass(scene, camera));

  const bloom = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    1.0,
    0.6,
    0.32
  );
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  function resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
  }

  window.addEventListener('resize', resize);

  return {
    renderer,
    scene,
    camera,
    composer,
    bloom,
    starMaterial,
    nebulaMaterial: nebulaMaterial.material,
    keyLight,
    sunLight,
    resize,
    render: () => composer.render()
  };
}

function createNebula(): { mesh: THREE.Mesh; material: THREE.ShaderMaterial } {
  const material = new THREE.ShaderMaterial({
    vertexShader: nebulaVertexShader,
    fragmentShader: nebulaFragmentShader,
    uniforms: { uTime: { value: 0 } },
    side: THREE.BackSide,
    depthWrite: false
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(12000, 48, 32), material);
  return { mesh, material };
}

function createStarfield(scene: THREE.Scene): THREE.ShaderMaterial {
  const COUNT = 3200;
  const positions = new Float32Array(COUNT * 3);
  const colors = new Float32Array(COUNT * 3);
  const sizes = new Float32Array(COUNT);
  const twinkles = new Float32Array(COUNT);

  const palette = [
    new THREE.Color(0xffffff),
    new THREE.Color(0xbfd8ff),
    new THREE.Color(0xffe9c4),
    new THREE.Color(0x9fd0ff),
    new THREE.Color(0xffd2a1),
    new THREE.Color(0xff9fb8)
  ];

  for (let i = 0; i < COUNT; i++) {
    const r = 3200 + Math.random() * 5200;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi);
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const c = palette[Math.floor(Math.random() * palette.length)];
    const tint = 0.75 + Math.random() * 0.25;
    colors[i * 3] = c.r * tint;
    colors[i * 3 + 1] = c.g * tint;
    colors[i * 3 + 2] = c.b * tint;

    const big = Math.random() < 0.06;
    sizes[i] = big ? 3.2 + Math.random() * 3.4 : 0.7 + Math.random() * 1.8;
    twinkles[i] = Math.random();
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aTwinkle', new THREE.BufferAttribute(twinkles, 1));

  const material = new THREE.ShaderMaterial({
    vertexShader: starVertexShader,
    fragmentShader: starFragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) }
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const stars = new THREE.Points(geometry, material);
  stars.frustumCulled = false;
  scene.add(stars);

  return material;
}
