import * as THREE from 'three';
import {MUSEUM_ARTIFACTS, type MuseumArtifact} from './worldCatalog';
import {createPlaqueSprite} from './labelSprites';

function createPaintingTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  // Luminous Renaissance landscape backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, 320);
  bg.addColorStop(0, '#78967a');
  bg.addColorStop(0.5, '#a89262');
  bg.addColorStop(1, '#3b2e22');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 320);

  // Draped dark gown & golden collar accent
  ctx.fillStyle = '#251e18';
  ctx.beginPath();
  ctx.ellipse(128, 258, 78, 90, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#e7c396';
  ctx.beginPath();
  ctx.ellipse(128, 130, 36, 46, 0, 0, Math.PI * 2);
  ctx.fill();

  // Dark hair & veil framing face
  ctx.fillStyle = '#231a14';
  ctx.beginPath();
  ctx.arc(128, 120, 44, Math.PI, 0);
  ctx.fill();

  // Eyes & iconic serene smile
  ctx.fillStyle = '#3b2718';
  ctx.beginPath();
  ctx.arc(114, 124, 3.2, 0, Math.PI * 2);
  ctx.arc(142, 124, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#5c3c24';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(128, 146, 12, 0.15, Math.PI - 0.15);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createRosettaTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#374151';
  ctx.fillRect(0, 0, 256, 320);

  // Three clearly engraved ancient script registers highlighted in warm ivory/gold
  const bandColors = ['#fde68a', '#f1f5f9', '#cbd5e1'];
  for (let band = 0; band < 3; band++) {
    ctx.fillStyle = bandColors[band];
    const startY = 24 + band * 96;
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 14; col++) {
        const w = band === 0 ? 10 : band === 1 ? 8 : 6;
        if ((row * 7 + col * 3 + band) % 4 !== 0) {
          ctx.fillRect(18 + col * 16, startY + row * 15, w, 5);
        }
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createMingPorcelainTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);

  // Vivid royal cobalt blue bands & decorative wave motifs
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 18, 256, 14);
  ctx.fillRect(0, 218, 256, 16);

  ctx.strokeStyle = '#1e40af';
  ctx.lineWidth = 4.5;
  for (let i = 0; i < 8; i++) {
    const cx = 16 + i * 32;
    ctx.beginPath();
    ctx.arc(cx, 128, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 16, 86, 10, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createAztecSunTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e7c27d';
  ctx.fillRect(0, 0, 256, 256);

  const cx = 128;
  const cy = 128;
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 5;
  for (const r of [112, 86, 58, 32]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 20 solar calendar rays
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 58, cy + Math.sin(a) * 58);
    ctx.lineTo(cx + Math.cos(a) * 112, cy + Math.sin(a) * 112);
    ctx.stroke();
  }

  ctx.fillStyle = '#92400e';
  ctx.beginPath();
  ctx.arc(cx, cy, 22, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildArtifactDisplay(
  artifact: MuseumArtifact,
  textures: {
    paintingTex: THREE.CanvasTexture;
    rosetteTex: THREE.CanvasTexture;
    mingTex: THREE.CanvasTexture;
    aztecTex: THREE.CanvasTexture;
    shadowTex: THREE.CanvasTexture;
  },
  clickables: THREE.Object3D[],
  disposables: Array<{dispose: () => void}>,
): {
  group: THREE.Group;
  animatedParts: THREE.Object3D[];
} {
  const group = new THREE.Group();
  group.position.set(...artifact.position);
  const animatedParts: THREE.Object3D[] = [];

  const marbleMat = new THREE.MeshStandardMaterial({color: 0xf5f2eb, roughness: 0.32, metalness: 0.05});
  const brassMat = new THREE.MeshPhysicalMaterial({color: 0xf5be49, metalness: 0.88, roughness: 0.18, clearcoat: 0.45});
  const darkWoodMat = new THREE.MeshStandardMaterial({color: 0x5c3a21, roughness: 0.58, metalness: 0.08});
  const lapisMat = new THREE.MeshStandardMaterial({color: 0x1d4ed8, roughness: 0.3, metalness: 0.3});
  const crimsonLacquerMat = new THREE.MeshPhysicalMaterial({color: 0x3b1219, roughness: 0.16, metalness: 0.22, clearcoat: 0.9});
  const silverMat = new THREE.MeshPhysicalMaterial({color: 0xe2e8f0, metalness: 0.88, roughness: 0.18});
  const sandstoneMat = new THREE.MeshStandardMaterial({color: 0xe2bd84, roughness: 0.72, metalness: 0.06});
  const bronzeMat = new THREE.MeshPhysicalMaterial({color: 0xc98a4b, metalness: 0.82, roughness: 0.28, clearcoat: 0.3});
  const tuffMat = new THREE.MeshStandardMaterial({color: 0xb8aa96, roughness: 0.85, metalness: 0.05});

  disposables.push(
    marbleMat,
    brassMat,
    darkWoodMat,
    lapisMat,
    crimsonLacquerMat,
    silverMat,
    sandstoneMat,
    bronzeMat,
    tuffMat,
  );

  // Contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 3.2),
    new THREE.MeshBasicMaterial({
      map: textures.shadowTex,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  // Subtle golden floor ring around every pedestal for instant visual clarity
  const haloRing = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.24, 32),
    new THREE.MeshBasicMaterial({color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.7}),
  );
  haloRing.rotation.x = -Math.PI / 2;
  haloRing.position.y = 0.03;
  group.add(haloRing);

  // Crisp bright white marble pedestal
  const pedBase = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.2, 1.75), marbleMat);
  pedBase.position.y = 0.1;
  pedBase.receiveShadow = true;
  pedBase.castShadow = true;
  group.add(pedBase);

  const pedCol = new THREE.Mesh(new THREE.BoxGeometry(1.28, 1.05, 1.28), marbleMat);
  pedCol.position.y = 0.72;
  pedCol.receiveShadow = true;
  pedCol.castShadow = true;
  group.add(pedCol);

  const pedTrim = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.09, 1.4), brassMat);
  pedTrim.position.y = 1.28;
  group.add(pedTrim);

  // Artifact sculpture mounted at y = 1.33
  const stage = new THREE.Group();
  stage.position.y = 1.33;
  stage.scale.setScalar(1.08);
  group.add(stage);

  switch (artifact.id) {
    case 'joconde': {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.48, 0.12), brassMat);
      frame.position.set(0, 0.86, 0);
      frame.rotation.x = -0.14;
      const canvasMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.92, 1.22),
        new THREE.MeshStandardMaterial({
          map: textures.paintingTex,
          roughness: 0.42,
          emissiveMap: textures.paintingTex,
          emissive: 0xffffff,
          emissiveIntensity: 0.2,
        }),
      );
      canvasMesh.position.set(0, 0.86, 0.068);
      canvasMesh.rotation.x = -0.14;
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 0.5), darkWoodMat);
      stand.position.y = 0.07;
      stage.add(frame, canvasMesh, stand);
      break;
    }
    case 'toutankhamon': {
      const neckStand = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.4, 16), darkWoodMat);
      neckStand.position.y = 0.2;
      const headdress = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.42, 0.86, 6), lapisMat);
      headdress.position.set(0, 0.75, -0.05);
      const faceMask = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.66, 16), brassMat);
      faceMask.position.set(0, 0.74, 0.12);
      const crownTrim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.055, 10, 24), brassMat);
      crownTrim.position.set(0, 1.08, 0.08);
      crownTrim.rotation.x = Math.PI / 2;
      const beard = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.03, 0.3, 8), brassMat);
      beard.position.set(0, 0.36, 0.34);
      beard.rotation.x = -0.25;
      stage.add(neckStand, headdress, faceMask, crownTrim, beard);
      animatedParts.push(stage);
      break;
    }
    case 'rosette': {
      const cradle = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.16, 0.5), darkWoodMat);
      cradle.position.y = 0.08;
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(0.98, 1.34, 0.2),
        new THREE.MeshStandardMaterial({
          map: textures.rosetteTex,
          roughness: 0.7,
          metalness: 0.1,
          emissiveMap: textures.rosetteTex,
          emissive: 0xffffff,
          emissiveIntensity: 0.15,
        }),
      );
      slab.position.y = 0.79;
      slab.rotation.x = -0.15;
      stage.add(cradle, slab);
      break;
    }
    case 'ming_vase': {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.14, 16), darkWoodMat);
      stand.position.y = 0.07;
      const pts = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.24, 0),
        new THREE.Vector2(0.46, 0.42),
        new THREE.Vector2(0.42, 0.76),
        new THREE.Vector2(0.18, 1.04),
        new THREE.Vector2(0.26, 1.26),
        new THREE.Vector2(0.21, 1.28),
      ];
      const vase = new THREE.Mesh(
        new THREE.LatheGeometry(pts, 28),
        new THREE.MeshPhysicalMaterial({
          map: textures.mingTex,
          roughness: 0.12,
          metalness: 0.04,
          clearcoat: 1.0,
        }),
      );
      vase.position.y = 0.14;
      stage.add(stand, vase);
      animatedParts.push(vase);
      break;
    }
    case 'nefertiti': {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 0.38, 16), darkWoodMat);
      ped.position.y = 0.19;
      const shoulders = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.34, 0.36, 16), sandstoneMat);
      shoulders.position.y = 0.54;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), sandstoneMat);
      head.position.y = 0.84;
      head.scale.set(0.88, 1.15, 0.96);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.48, 16), lapisMat);
      crown.position.set(0, 1.12, -0.05);
      crown.rotation.x = -0.22;
      const goldBand = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 8, 24), brassMat);
      goldBand.position.set(0, 1.0, -0.01);
      goldBand.rotation.x = Math.PI / 2 - 0.22;
      stage.add(ped, shoulders, head, crown, goldBand);
      animatedParts.push(stage);
      break;
    }
    case 'crown': {
      const cushion = new THREE.Mesh(
        new THREE.CylinderGeometry(0.56, 0.6, 0.22, 20),
        new THREE.MeshStandardMaterial({color: 0x991b1b, roughness: 0.85}),
      );
      cushion.position.y = 0.11;
      const circlet = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.4, 0.22, 24), brassMat);
      circlet.position.y = 0.33;
      const arch1 = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.038, 10, 24, Math.PI), brassMat);
      arch1.position.y = 0.44;
      const arch2 = arch1.clone();
      arch2.rotation.y = Math.PI / 2;
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.17, 0),
        new THREE.MeshPhysicalMaterial({
          color: 0x38bdf8,
          emissive: 0x0284c7,
          emissiveIntensity: 0.45,
          roughness: 0.04,
          metalness: 0.2,
          clearcoat: 1.0,
        }),
      );
      gem.position.y = 0.94;
      stage.add(cushion, circlet, arch1, arch2, gem);
      animatedParts.push(stage);
      break;
    }
    case 'astrolabe': {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.34, 0.34, 16), darkWoodMat);
      ped.position.y = 0.17;
      const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.045, 14, 36), brassMat);
      r1.position.y = 0.9;
      const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.038, 14, 32), brassMat);
      r2.position.y = 0.9;
      r2.rotation.x = Math.PI / 3;
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), silverMat);
      core.position.y = 0.9;
      stage.add(ped, r1, r2, core);
      animatedParts.push(r1, r2, core);
      break;
    }
    case 'kabuto': {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.34, 0.46, 12), darkWoodMat);
      stand.position.y = 0.23;
      const helmetBowl = new THREE.Mesh(
        new THREE.SphereGeometry(0.46, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
        crimsonLacquerMat,
      );
      helmetBowl.position.y = 0.6;
      const neckGuard = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.64, 0.25, 16, 1, true), crimsonLacquerMat);
      neckGuard.position.set(0, 0.48, -0.06);
      const crestDisk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 16), brassMat);
      crestDisk.rotation.x = Math.PI / 2;
      crestDisk.position.set(0, 0.78, 0.44);
      const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.7, 8), brassMat);
      hornL.position.set(-0.27, 1.04, 0.36);
      hornL.rotation.z = 0.52;
      const hornR = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.7, 8), brassMat);
      hornR.position.set(0.27, 1.04, 0.36);
      hornR.rotation.z = -0.52;
      stage.add(stand, helmetBowl, neckGuard, crestDisk, hornL, hornR);
      animatedParts.push(stage);
      break;
    }
    case 'ife_bronze': {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 0.32, 16), darkWoodMat);
      ped.position.y = 0.16;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.36, 16), bronzeMat);
      neck.position.y = 0.48;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 16), bronzeMat);
      head.position.y = 0.84;
      head.scale.set(0.92, 1.12, 0.96);
      const crownRing = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.29, 0.26, 16), lapisMat);
      crownRing.position.y = 1.08;
      const plume = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 10), brassMat);
      plume.position.set(0, 1.3, 0.12);
      stage.add(ped, neck, head, crownRing, plume);
      animatedParts.push(stage);
      break;
    }
    case 'aztec_sun': {
      const cradle = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.18, 0.48), darkWoodMat);
      cradle.position.y = 0.09;
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.62, 0.18, 32),
        new THREE.MeshStandardMaterial({
          map: textures.aztecTex,
          roughness: 0.62,
          metalness: 0.14,
          emissiveMap: textures.aztecTex,
          emissive: 0xffffff,
          emissiveIntensity: 0.12,
        }),
      );
      disc.rotation.x = Math.PI / 2 - 0.12;
      disc.position.y = 0.78;
      stage.add(cradle, disc);
      break;
    }
    case 'moai': {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.18, 0.68), darkWoodMat);
      base.position.y = 0.09;
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.44), tuffMat);
      torso.position.y = 0.46;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.74, 0.42), tuffMat);
      head.position.set(0, 1.04, 0.04);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.1, 0.14), tuffMat);
      brow.position.set(0, 1.24, 0.25);
      const nose = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.18), tuffMat);
      nose.position.set(0, 1.04, 0.28);
      const pukao = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.18, 12), crimsonLacquerMat);
      pukao.position.set(0, 1.48, 0.02);
      stage.add(base, torso, head, brow, nose, pukao);
      animatedParts.push(stage);
      break;
    }
    case 'apollo_probe': {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.16, 0.5, 12), silverMat);
      mast.position.y = 0.25;
      const bus = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.42, 8), brassMat);
      bus.position.y = 0.72;
      const wingMat = new THREE.MeshPhysicalMaterial({color: 0x2563eb, metalness: 0.65, roughness: 0.16, clearcoat: 1.0});
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.04, 0.36), wingMat);
      wingL.position.set(-0.68, 0.72, 0);
      const wingR = wingL.clone();
      wingR.position.x = 0.68;
      const dish = new THREE.Mesh(
        new THREE.SphereGeometry(0.3, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.4),
        silverMat,
      );
      dish.position.y = 0.98;
      dish.rotation.x = Math.PI;
      stage.add(mast, bus, wingL, wingR, dish);
      animatedParts.push(stage);
      break;
    }
  }

  // Crisp floating museum plaque directly above every object
  const plaque = createPlaqueSprite({
    title: artifact.name,
    subtitle: `${artifact.museum} · ${artifact.country}`,
    variant: 'museum',
    scale: [3.1, 0.76, 1],
  });
  plaque.sprite.position.set(0, 3.35, 0);
  plaque.sprite.layers.enable(1);
  plaque.sprite.userData.kind = 'artifact';
  plaque.sprite.userData.artifactId = artifact.id;
  group.add(plaque.sprite);
  clickables.push(plaque.sprite);
  disposables.push(plaque);

  // Clickable proxy on layer 1
  const proxy = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, 3.0, 2.0),
    new THREE.MeshBasicMaterial({visible: false}),
  );
  proxy.position.y = 1.5;
  proxy.layers.enable(1);
  proxy.userData.kind = 'artifact';
  proxy.userData.artifactId = artifact.id;
  group.add(proxy);
  clickables.push(proxy);

  return {group, animatedParts};
}

export function buildMuseumHallScene(
  scene: THREE.Scene,
  stoneTex: THREE.CanvasTexture,
  shadowTex: THREE.CanvasTexture,
  clickables: THREE.Object3D[],
): {
  rootGroup: THREE.Group;
  animatedParts: THREE.Object3D[];
  disposables: Array<{dispose: () => void}>;
} {
  const disposables: Array<{dispose: () => void}> = [];
  const rootGroup = new THREE.Group();
  scene.add(rootGroup);

  const paintingTex = createPaintingTexture();
  const rosetteTex = createRosettaTexture();
  const mingTex = createMingPorcelainTexture();
  const aztecTex = createAztecSunTexture();
  disposables.push(paintingTex, rosetteTex, mingTex, aztecTex);

  // Bright Sunlit Travertine Museum Gallery Floor
  const floorGeo = new THREE.PlaneGeometry(38, 26);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    color: 0xf4efe6,
    roughness: 0.42,
    metalness: 0.05,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.receiveShadow = true;
  rootGroup.add(floor);
  disposables.push(floorGeo, floorMat);

  // Warm Ivory Alabaster Museum Walls & Golden Cornice
  const wallMat = new THREE.MeshStandardMaterial({color: 0xf2ece1, roughness: 0.72, metalness: 0.04});
  const trimMat = new THREE.MeshStandardMaterial({color: 0xd9a84e, roughness: 0.3, metalness: 0.8});
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(38, 8.0, 0.5), wallMat);
  backWall.position.set(0, 4.0, -12.5);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 8.0, 26), wallMat);
  leftWall.position.set(-19, 4.0, 0);
  const rightWall = leftWall.clone();
  rightWall.position.x = 19;
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(38, 0.25, 0.65), trimMat);
  cornice.position.set(0, 7.6, -12.4);
  rootGroup.add(backWall, leftWall, rightWall, cornice);
  disposables.push(wallMat, trimMat);

  // Bright classical limestone colonnade along back wall
  const pillarMat = new THREE.MeshStandardMaterial({color: 0xfaf7f0, roughness: 0.48, metalness: 0.05});
  for (let x = -15; x <= 15; x += 6) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 7.6, 16), pillarMat);
    col.position.set(x, 3.8, -11.7);
    col.castShadow = true;
    rootGroup.add(col);
  }
  disposables.push(pillarMat);

  // Overhead skylight glass beams
  const beamMat = new THREE.MeshStandardMaterial({color: 0xcbd5e1, roughness: 0.35, metalness: 0.65});
  for (let x = -12; x <= 12; x += 6) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 25), beamMat);
    beam.position.set(x, 8.1, 0);
    rootGroup.add(beam);
  }
  disposables.push(beamMat);

  // Even bright gallery ceiling lighting across left, center, and right wings
  for (const lx of [-10, 0, 10]) {
    const museumLight = new THREE.PointLight(0xfff8eb, 26, 36, 1.15);
    museumLight.position.set(lx, 7.4, 0);
    rootGroup.add(museumLight);
  }

  const animatedParts: THREE.Object3D[] = [];
  MUSEUM_ARTIFACTS.forEach((artifact) => {
    const built = buildArtifactDisplay(
      artifact,
      {paintingTex, rosetteTex, mingTex, aztecTex, shadowTex},
      clickables,
      disposables,
    );
    rootGroup.add(built.group);
    animatedParts.push(...built.animatedParts);
  });

  return {rootGroup, animatedParts, disposables};
}
