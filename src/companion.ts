import * as THREE from 'three';
import { SNOISE3D, chromeDeformSnippet } from './shaders';

export interface AuraDrone {
  group: THREE.Group;
  update(time: number, dt: number, pointer: THREE.Vector2, pointerSpeed: number): void;
}

export function createAuraDrone(): AuraDrone {
  const group = new THREE.Group();

  const coreMat = new THREE.MeshPhysicalMaterial({
    color: 0xeaf6ff,
    metalness: 1.0,
    roughness: 0.08,
    clearcoat: 1.0,
    envMapIntensity: 1.8,
    emissive: new THREE.Color(0x63f5ff),
    emissiveIntensity: 0.35
  });

  const hover: THREE.IUniform<number> = { value: 0 };
  const wobble: THREE.IUniform<number> = { value: 0 };
  coreMat.onBeforeCompile = (shader) => {
    shader.uniforms.uHover = hover;
    shader.uniforms.uHoverTime = wobble;
    shader.vertexShader = `uniform float uHover;\nuniform float uHoverTime;\n${SNOISE3D}\n${shader.vertexShader}`;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>\n${chromeDeformSnippet}`
    );
  };

  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 2), coreMat);
  group.add(core);

  const innerGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0xbffcff, toneMapped: false })
  );
  group.add(innerGlow);

  const ringMat = new THREE.MeshPhysicalMaterial({
    color: 0xdfe9f2,
    metalness: 1.0,
    roughness: 0.12,
    envMapIntensity: 1.6
  });

  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.045, 16, 72), ringMat);
  ring1.rotation.x = Math.PI / 2;
  group.add(ring1);

  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.028, 16, 72), ringMat);
  ring2.rotation.set(Math.PI / 2.6, 0.4, 0);
  group.add(ring2);

  const glowLight = new THREE.PointLight(0x63f5ff, 3, 12, 1.8);
  group.add(glowLight);

  group.position.set(3.4, 1.3, 0.4);

  return {
    group,
    update(time, dt, pointer, pointerSpeed) {
      wobble.value = time;

      const hoverTarget = Math.min(1, pointerSpeed * 1.6);
      hover.value += (hoverTarget - hover.value) * Math.min(1, dt * 5);

      const hue = 0.5 - pointer.x * 0.13;
      coreMat.emissive.setHSL(hue, 0.95, 0.55 + hover.value * 0.15);
      coreMat.emissiveIntensity = 0.3 + hover.value * 0.9 + Math.sin(time * 3.2) * 0.08;
      (innerGlow.material as THREE.MeshBasicMaterial).color.setHSL(hue, 1.0, 0.75);
      glowLight.color.setHSL(hue, 0.95, 0.6);
      glowLight.intensity = 2 + hover.value * 4;

      ring1.rotation.z += dt * (0.6 + hover.value * 2.4);
      ring2.rotation.y += dt * (0.45 + hover.value * 1.8);
      ring2.rotation.x += dt * 0.3;

      group.position.y = 1.3 + Math.sin(time * 1.9) * 0.16 + hover.value * 0.1;
      group.rotation.z += (-pointer.x * 0.3 - group.rotation.z) * Math.min(1, dt * 3);
      group.rotation.x += (pointer.y * 0.22 - group.rotation.x) * Math.min(1, dt * 3);
      core.rotation.y += dt * 0.8;
    }
  };
}
