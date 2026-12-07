import * as THREE from 'three';

/**
 * Deterministic height function for the central coastal island & surrounding seabed.
 * Keep plaza area (radius < 9) relatively flat at y ≈ 1.45 for crisp architectural grounding.
 */
export function groundHeightAt(x: number, z: number): number {
  const r = Math.hypot(x, z);

  // Broad island dome dropping cleanly below sea level (y = 0) around r ≈ 30–36
  const islandEnvelope = Math.max(0, 1 - Math.pow(r / 34, 2.35));
  const baseElevation = islandEnvelope * 3.8 - 1.4;

  // Natural rolling ridges outside the central plaza
  const ridgeMask = THREE.MathUtils.smoothstep(r, 7.5, 16);
  const hills =
    ridgeMask *
    (Math.sin(x * 0.14 + 0.4) * Math.cos(z * 0.13 - 0.3) * 1.65 +
      Math.sin((x + z) * 0.24) * 0.55 +
      Math.cos(x * 0.37 - z * 0.29) * 0.28);

  // Raised northern ridge for the wind turbine & cliff
  const northRidge =
    Math.exp(-((x + 12) ** 2 + (z + 13) ** 2) / 95) * 3.1;

  // Eastern rocky promontory for the coastal beacon
  const eastPoint =
    Math.exp(-((x - 18) ** 2 + (z + 5) ** 2) / 55) * 1.9;

  // Smooth plateau blend for the central observatory plaza
  const plazaBlend = 1 - THREE.MathUtils.smoothstep(r, 6.2, 11.5);
  const rawHeight = baseElevation + hills + northRidge + eastPoint;
  const plazaHeight = 1.65;

  return THREE.MathUtils.lerp(rawHeight, plazaHeight, plazaBlend);
}

/**
 * Generates a high-resolution procedural travertine / architectural stone texture.
 */
export function createStoneTileTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ddd6ca';
  ctx.fillRect(0, 0, size, size);

  // Subtle mineral grain
  for (let i = 0; i < 900; i++) {
    const px = (i * 73) % size;
    const py = (i * 137 + Math.floor(i / 7) * 19) % size;
    const shade = 195 + ((i * 29) % 38);
    ctx.fillStyle = `rgba(${shade}, ${shade - 6}, ${shade - 15}, 0.28)`;
    ctx.fillRect(px, py, 2, 2);
  }

  // Concentric / grid architectural seams
  ctx.strokeStyle = 'rgba(110, 102, 92, 0.34)';
  ctx.lineWidth = 1.5;
  const step = 32;
  for (let p = 0; p <= size; p += step) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 4);
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a brushed directional metallic grain texture for PBR roughness/albedo subtly.
 */
export function createBrushedMetalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const v = 212 + Math.floor(Math.sin(y * 0.9) * 14 + ((y * 37) % 18));
    ctx.fillStyle = `rgb(${v}, ${v}, ${v + 3})`;
    ctx.fillRect(0, y, size, 1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Soft radial contact shadow decal texture for grounded structures.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.48,
  );
  grad.addColorStop(0, 'rgba(6, 12, 24, 0.62)');
  grad.addColorStop(0.55, 'rgba(6, 12, 24, 0.24)');
  grad.addColorStop(1, 'rgba(6, 12, 24, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Builds the sculpted terrain mesh with biome vertex coloring (sand shore, meadow grass, slate rock, plaza stone).
 */
export function createTerrainMesh(
  isSoftwareGl: boolean,
  _maxAnisotropy: number,
): THREE.Mesh {
  const segments = isSoftwareGl ? 56 : 80;
  const geo = new THREE.PlaneGeometry(140, 140, segments, segments);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  const sandColor = new THREE.Color(0xd7c7a3);
  const grassColor = new THREE.Color(0x4b7447);
  const mossColor = new THREE.Color(0x3a5f42);
  const rockColor = new THREE.Color(0x646b75);
  const plazaColor = new THREE.Color(0xc9c2b6);
  const tempColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = groundHeightAt(x, z);
    pos.setY(i, y);

    const r = Math.hypot(x, z);
    if (r < 7.8) {
      tempColor.copy(plazaColor);
    } else if (y < 0.42) {
      tempColor.copy(sandColor);
    } else if (y > 2.75) {
      const t = THREE.MathUtils.clamp((y - 2.75) / 1.5, 0, 1);
      tempColor.copy(grassColor).lerp(rockColor, t);
    } else {
      const n = 0.5 + 0.5 * Math.sin(x * 0.25) * Math.cos(z * 0.23);
      tempColor.copy(grassColor).lerp(mossColor, n * 0.65);
    }

    colors[i * 3] = tempColor.r;
    colors[i * 3 + 1] = tempColor.g;
    colors[i * 3 + 2] = tempColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
  });

  const terrain = new THREE.Mesh(geo, mat);
  terrain.receiveShadow = true;
  terrain.castShadow = false;
  return terrain;
}

/**
 * Animated PBR ocean surface extending to the horizon fog using onBeforeCompile vertex waves.
 */
export function createOceanMesh(isSoftwareGl: boolean): {
  mesh: THREE.Mesh;
  uniforms: {uTime: {value: number}};
  material: THREE.MeshPhysicalMaterial;
} {
  const segs = isSoftwareGl ? 40 : 56;
  const geo = new THREE.PlaneGeometry(360, 360, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const uniforms = {
    uTime: {value: 0},
  };

  const material = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0x0d4f73),
    roughness: 0.14,
    metalness: 0.1,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    transparent: true,
    opacity: 0.92,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float w1 = sin(transformed.x * 0.18 + uTime * 1.25) * cos(transformed.z * 0.14 + uTime * 0.95) * 0.18;
         float w2 = sin((transformed.x + transformed.z) * 0.34 - uTime * 1.65) * 0.08;
         transformed.y += w1 + w2;`,
      );
  };

  const mesh = new THREE.Mesh(geo, material);
  mesh.position.y = 0;
  mesh.receiveShadow = true;
  return {mesh, uniforms, material};
}
