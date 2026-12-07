import * as THREE from 'three';
import {
  CONTINENT_POLYGONS,
  WORLD_COUNTRIES,
  WORLD_LANDMARKS,
  type ContinentId,
  type WorldLandmark,
} from './worldCatalog';
import {createPlaqueSprite} from './labelSprites';

export const GLOBE_RADIUS = 8;
const UP_AXIS = new THREE.Vector3(0, 1, 0);

/**
 * Maps geographic [lat, lon] to Three.js SphereGeometry Cartesian coordinates.
 */
export function latLonToVector3(
  lat: number,
  lon: number,
  radius: number,
  out = new THREE.Vector3(),
): THREE.Vector3 {
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const theta = THREE.MathUtils.degToRad(lon + 180);
  out.set(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  );
  return out;
}

const CONTINENT_PIN_COLORS: Record<ContinentId, number> = {
  Europe: 0x38bdf8,
  Afrique: 0xf59e0b,
  Amériques: 0x34d399,
  Asie: 0xfb7185,
  Océanie: 0xa78bfa,
};

function createEarthTextures(maxAnisotropy: number): {
  earthTex: THREE.CanvasTexture;
  cloudTex: THREE.CanvasTexture;
} {
  // 1. Earth Continents & Oceans (1024x512)
  const width = 1024;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
  oceanGrad.addColorStop(0, '#175d8e');
  oceanGrad.addColorStop(0.25, '#1979b5');
  oceanGrad.addColorStop(0.5, '#1e8fd1');
  oceanGrad.addColorStop(0.75, '#1979b5');
  oceanGrad.addColorStop(1, '#175d8e');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle latitude / longitude graticule lines
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.18)';
  ctx.lineWidth = 1;
  for (let lon = -150; lon <= 180; lon += 30) {
    const x = ((lon + 180) / 360) * width;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const y = ((90 - lat) / 180) * height;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Draw continents with bright coastal halo & crisp vivid landmass fill
  for (const poly of CONTINENT_POLYGONS) {
    ctx.beginPath();
    poly.land.forEach(([lon, lat], idx) => {
      const x = ((lon + 180) / 360) * width;
      const y = ((90 - lat) / 180) * height;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();

    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = poly.tone;
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  const earthTex = new THREE.CanvasTexture(canvas);
  earthTex.colorSpace = THREE.SRGBColorSpace;
  earthTex.anisotropy = maxAnisotropy;
  earthTex.needsUpdate = true;

  // 2. Soft Procedural Cloud Wisps (512x256)
  const cw = 512;
  const ch = 256;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = cw;
  cCanvas.height = ch;
  const cCtx = cCanvas.getContext('2d')!;
  cCtx.clearRect(0, 0, cw, ch);

  let seed = 9137;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 120; i++) {
    const cx = rand() * cw;
    const cy = 24 + rand() * (ch - 48);
    const rx = 14 + rand() * 38;
    const ry = 4 + rand() * 10;
    const grad = cCtx.createRadialGradient(cx, cy, 1, cx, cy, rx);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.32)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    cCtx.fillStyle = grad;
    cCtx.beginPath();
    cCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    cCtx.fill();
  }

  const cloudTex = new THREE.CanvasTexture(cCanvas);
  cloudTex.colorSpace = THREE.SRGBColorSpace;
  cloudTex.needsUpdate = true;

  return {earthTex, cloudTex};
}

/**
 * Builds composite 3–10 part procedural 3D architectural miniatures for world museums & monuments.
 */
function buildLandmarkMiniature(type: WorldLandmark['modelType']): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({color: 0xe7dfd1, roughness: 0.78, metalness: 0.08});
  const goldMat = new THREE.MeshStandardMaterial({color: 0xf59e0b, roughness: 0.25, metalness: 0.85});
  const ironMat = new THREE.MeshStandardMaterial({color: 0x334155, roughness: 0.42, metalness: 0.72});
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x93c5fd,
    roughness: 0.08,
    metalness: 0.15,
    transparent: true,
    opacity: 0.65,
    clearcoat: 1.0,
  });
  const whiteMat = new THREE.MeshStandardMaterial({color: 0xf8fafc, roughness: 0.45, metalness: 0.08});
  const copperMat = new THREE.MeshStandardMaterial({color: 0x34d399, roughness: 0.48, metalness: 0.42});
  const redMat = new THREE.MeshStandardMaterial({color: 0xb91c1c, roughness: 0.62, metalness: 0.1});

  // Grounding circular medallion on planet surface
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.06, 16), ironMat);
  base.position.y = 0.03;
  g.add(base);

  switch (type) {
    case 'louvre': {
      // U-shaped wings + iconic glass pyramid
      const wingBack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.1), stoneMat);
      wingBack.position.set(0, 0.11, -0.14);
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.28), stoneMat);
      wingL.position.set(-0.18, 0.11, 0);
      const wingR = wingL.clone();
      wingR.position.x = 0.18;
      const pyramid = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.22, 4), glassMat);
      pyramid.position.set(0, 0.17, 0.04);
      pyramid.rotation.y = Math.PI / 4;
      g.add(wingBack, wingL, wingR, pyramid);
      break;
    }
    case 'eiffel': {
      // 4 legs + 2 decks + spire
      for (const [lx, lz] of [[-0.1, -0.1], [0.1, -0.1], [-0.1, 0.1], [0.1, 0.1]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.05, 0.32, 6), ironMat);
        leg.position.set(lx * 0.7, 0.19, lz * 0.7);
        leg.lookAt(0, 0.48, 0);
        leg.rotateX(Math.PI / 2);
        g.add(leg);
      }
      const deck1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.18), ironMat);
      deck1.position.y = 0.22;
      const deck2 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.03, 0.11), ironMat);
      deck2.position.y = 0.36;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.32, 8), goldMat);
      spire.position.y = 0.52;
      g.add(deck1, deck2, spire);
      break;
    }
    case 'pyramids': {
      const p1 = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.26, 4), goldMat);
      p1.position.set(-0.08, 0.18, 0);
      p1.rotation.y = Math.PI / 4;
      const p2 = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.2, 4), stoneMat);
      p2.position.set(0.14, 0.15, -0.06);
      p2.rotation.y = Math.PI / 4;
      const p3 = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.13, 4), stoneMat);
      p3.position.set(0.12, 0.12, 0.12);
      p3.rotation.y = Math.PI / 4;
      g.add(p1, p2, p3);
      break;
    }
    case 'colosseum': {
      const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.18, 16, 1, true), stoneMat);
      outer.position.y = 0.14;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 8, 20), stoneMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.23;
      const arena = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 16), goldMat);
      arena.position.y = 0.08;
      g.add(outer, rim, arena);
      break;
    }
    case 'tajmahal': {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.36), whiteMat);
      plinth.position.y = 0.09;
      const hall = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.22), whiteMat);
      hall.position.y = 0.2;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), whiteMat);
      dome.position.y = 0.31;
      const finial = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.09, 8), goldMat);
      finial.position.y = 0.44;
      g.add(plinth, hall, dome, finial);
      for (const [mx, mz] of [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]]) {
        const minaret = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.24, 8), whiteMat);
        minaret.position.set(mx, 0.22, mz);
        g.add(minaret);
      }
      break;
    }
    case 'liberty': {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.18, 8), stoneMat);
      ped.position.y = 0.14;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 0.28, 10), copperMat);
      body.position.y = 0.36;
      const torchArm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.18, 8), copperMat);
      torchArm.position.set(0.05, 0.54, 0);
      torchArm.rotation.z = -0.25;
      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), goldMat);
      flame.position.set(0.08, 0.64, 0);
      g.add(ped, body, torchArm, flame);
      break;
    }
    case 'british': {
      const museumBase = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.22), stoneMat);
      museumBase.position.set(-0.04, 0.12, 0);
      const clockTower = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.1), stoneMat);
      clockTower.position.set(0.15, 0.26, 0.05);
      const clockFace = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), goldMat);
      clockFace.position.set(0.15, 0.42, 0.05);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.14, 4), ironMat);
      roof.position.set(0.15, 0.53, 0.05);
      roof.rotation.y = Math.PI / 4;
      g.add(museumBase, clockTower, clockFace, roof);
      break;
    }
    case 'tokyo': {
      for (let tier = 0; tier < 3; tier++) {
        const w = 0.26 - tier * 0.055;
        const body = new THREE.Mesh(new THREE.BoxGeometry(w * 0.65, 0.09, w * 0.65), whiteMat);
        body.position.y = 0.11 + tier * 0.13;
        const eaves = new THREE.Mesh(new THREE.ConeGeometry(w, 0.06, 4), redMat);
        eaves.position.y = 0.17 + tier * 0.13;
        eaves.rotation.y = Math.PI / 4;
        g.add(body, eaves);
      }
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.12, 8), goldMat);
      spire.position.y = 0.52;
      g.add(spire);
      break;
    }
    case 'sydney': {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.28), stoneMat);
      deck.position.y = 0.08;
      g.add(deck);
      for (let i = 0; i < 3; i++) {
        const sail = new THREE.Mesh(
          new THREE.SphereGeometry(0.14 - i * 0.02, 12, 10, 0, Math.PI, 0, Math.PI * 0.5),
          whiteMat,
        );
        sail.position.set(-0.1 + i * 0.1, 0.1, 0);
        sail.rotation.z = -0.35;
        sail.scale.set(0.85, 1.55, 1.0);
        g.add(sail);
      }
      break;
    }
    case 'christ': {
      const hill = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.2, 10), ironMat);
      hill.position.y = 0.14;
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.28, 10), whiteMat);
      torso.position.y = 0.34;
      const arms = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.05), whiteMat);
      arms.position.y = 0.42;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), whiteMat);
      head.position.y = 0.51;
      g.add(hill, torso, arms, head);
      break;
    }
    case 'beijing': {
      const terrace = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.28), whiteMat);
      terrace.position.y = 0.09;
      const palace = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.13, 0.18), redMat);
      palace.position.y = 0.19;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.12, 4), goldMat);
      roof.position.y = 0.31;
      roof.rotation.y = Math.PI / 4;
      g.add(terrace, palace, roof);
      break;
    }
    case 'dubai': {
      const torusMuseum = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.04, 10, 20), glassMat);
      torusMuseum.position.set(-0.11, 0.18, 0);
      const spire1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.1, 0.32, 6), glassMat);
      spire1.position.set(0.11, 0.21, 0);
      const spire2 = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.05, 0.32, 6), goldMat);
      spire2.position.set(0.11, 0.48, 0);
      g.add(torusMuseum, spire1, spire2);
      break;
    }
  }

  return g;
}

export function buildEarthGlobeScene(
  scene: THREE.Scene,
  maxAnisotropy: number,
  clickables: THREE.Object3D[],
): {
  rootGroup: THREE.Group;
  earthMesh: THREE.Mesh;
  cloudsMesh: THREE.Mesh;
  countryPinsMesh: THREE.InstancedMesh;
  highlightRing: THREE.Mesh;
  starsMat: THREE.PointsMaterial;
  setHighlightLatLon: (lat: number | null, lon: number | null) => void;
  disposables: Array<{dispose: () => void}>;
} {
  const disposables: Array<{dispose: () => void}> = [];
  const rootGroup = new THREE.Group();
  scene.add(rootGroup);

  const {earthTex, cloudTex} = createEarthTextures(maxAnisotropy);
  disposables.push(earthTex, cloudTex);

  // 1. Earth Sphere (self-illuminated map fill keeps all continents & countries crisp 360°)
  const earthGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 56, 36);
  const earthMat = new THREE.MeshStandardMaterial({
    map: earthTex,
    emissiveMap: earthTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.34,
    roughness: 0.56,
    metalness: 0.05,
  });
  const earthMesh = new THREE.Mesh(earthGeo, earthMat);
  rootGroup.add(earthMesh);
  disposables.push(earthGeo, earthMat);

  // 2. Light Translucent Cloud Layer (never obscures labels or landmarks)
  const cloudsGeo = new THREE.SphereGeometry(GLOBE_RADIUS + 0.14, 40, 28);
  const cloudsMat = new THREE.MeshStandardMaterial({
    map: cloudTex,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    roughness: 0.9,
  });
  const cloudsMesh = new THREE.Mesh(cloudsGeo, cloudsMat);
  rootGroup.add(cloudsMesh);
  disposables.push(cloudsGeo, cloudsMat);

  // 3. Atmospheric Rim Shell
  const atmoGeo = new THREE.SphereGeometry(GLOBE_RADIUS + 0.42, 36, 24);
  const atmoMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.16,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
  rootGroup.add(atmoMesh);
  disposables.push(atmoGeo, atmoMat);

  // 4. All 195+ Countries in ONE InstancedMesh (1 draw call + raycast instanceId!)
  const pinGeo = new THREE.SphereGeometry(0.14, 10, 10);
  const pinMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.22,
    metalness: 0.25,
    emissive: 0x475569,
    emissiveIntensity: 0.55,
  });
  const countryPinsMesh = new THREE.InstancedMesh(pinGeo, pinMat, WORLD_COUNTRIES.length);
  countryPinsMesh.layers.enable(1);
  countryPinsMesh.userData.kind = 'countryPins';

  const dummy = new THREE.Object3D();
  const pos = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const cColor = new THREE.Color();

  WORLD_COUNTRIES.forEach((country, idx) => {
    latLonToVector3(country.lat, country.lon, GLOBE_RADIUS + 0.09, pos);
    normal.copy(pos).normalize();
    dummy.position.copy(pos);
    dummy.quaternion.setFromUnitVectors(UP_AXIS, normal);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    countryPinsMesh.setMatrixAt(idx, dummy.matrix);

    cColor.setHex(CONTINENT_PIN_COLORS[country.continent] ?? 0x38bdf8);
    countryPinsMesh.setColorAt(idx, cColor);
  });

  countryPinsMesh.instanceMatrix.needsUpdate = true;
  if (countryPinsMesh.instanceColor) countryPinsMesh.instanceColor.needsUpdate = true;
  countryPinsMesh.computeBoundingSphere();
  earthMesh.add(countryPinsMesh);
  clickables.push(countryPinsMesh);
  disposables.push(pinGeo, pinMat);

  // 5. Composite 3D World Museums & Monuments placed accurately on the Earth + crisp 3D labels
  const SHORT_MONUMENT_LABELS: Record<WorldLandmark['modelType'], {title: string; city: string}> = {
    louvre: {title: 'Musée du Louvre', city: 'Paris · France'},
    eiffel: {title: 'Tour Eiffel', city: 'Paris · France'},
    liberty: {title: 'Statue Liberté & Met', city: 'New York · USA'},
    pyramids: {title: 'Pyramides & Grand Musée', city: 'Gizeh · Égypte'},
    colosseum: {title: 'Colisée de Rome', city: 'Rome · Italie'},
    tajmahal: {title: 'Taj Mahal', city: 'Agra · Inde'},
    british: {title: 'British Museum', city: 'Londres · R.-U.'},
    tokyo: {title: 'Musée & Pagode', city: 'Tokyo · Japon'},
    sydney: {title: 'Opéra de Sydney', city: 'Sydney · Australie'},
    christ: {title: 'Christ Rédempteur', city: 'Rio · Brésil'},
    beijing: {title: 'Cité Interdite', city: 'Pékin · Chine'},
    dubai: {title: 'Burj Khalifa & Musée', city: 'Dubaï · Émirats'},
  };

  WORLD_LANDMARKS.forEach((lm) => {
    const lmGroup = buildLandmarkMiniature(lm.modelType);
    latLonToVector3(lm.lat, lm.lon, GLOBE_RADIUS, pos);
    normal.copy(pos).normalize();
    lmGroup.position.copy(pos);
    lmGroup.quaternion.setFromUnitVectors(UP_AXIS, normal);
    lmGroup.scale.setScalar(1.45);

    // Floating crisp 3D plaque directly above each landmark on the planet
    const labelInfo = SHORT_MONUMENT_LABELS[lm.modelType];
    const plaque = createPlaqueSprite({
      title: labelInfo.title,
      subtitle: labelInfo.city,
      variant: 'gold',
      scale: [1.45, 0.38, 1],
    });
    plaque.sprite.position.set(0, 0.85, 0);
    plaque.sprite.layers.enable(1);
    plaque.sprite.userData.kind = 'landmark';
    plaque.sprite.userData.landmarkId = lm.id;
    lmGroup.add(plaque.sprite);
    clickables.push(plaque.sprite);
    disposables.push(plaque);

    // Hitbox proxy on Layer 1 for crisp clicking
    const proxy = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 8, 8),
      new THREE.MeshBasicMaterial({visible: false}),
    );
    proxy.position.y = 0.3;
    proxy.layers.enable(1);
    proxy.userData.kind = 'landmark';
    proxy.userData.landmarkId = lm.id;
    lmGroup.add(proxy);
    clickables.push(proxy);

    earthMesh.add(lmGroup);
  });

  // 6. Selected Country / Landmark Highlight Ring
  const highlightGeo = new THREE.TorusGeometry(0.45, 0.055, 12, 32);
  highlightGeo.rotateX(Math.PI / 2);
  const highlightMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.98,
  });
  const highlightRing = new THREE.Mesh(highlightGeo, highlightMat);
  highlightRing.visible = false;
  earthMesh.add(highlightRing);
  disposables.push(highlightGeo, highlightMat);

  const setHighlightLatLon = (lat: number | null, lon: number | null) => {
    if (lat === null || lon === null) {
      highlightRing.visible = false;
      return;
    }
    latLonToVector3(lat, lon, GLOBE_RADIUS + 0.14, pos);
    normal.copy(pos).normalize();
    highlightRing.position.copy(pos);
    highlightRing.quaternion.setFromUnitVectors(UP_AXIS, normal);
    highlightRing.visible = true;
  };

  // 7. Deep Space Starfield
  let seed = 7711;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const starCount = 650;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const u = rand() * Math.PI * 2;
    const v = Math.acos(2 * rand() - 1);
    const r = 85 + rand() * 35;
    starPos[i * 3] = r * Math.sin(v) * Math.cos(u);
    starPos[i * 3 + 1] = r * Math.cos(v);
    starPos[i * 3 + 2] = r * Math.sin(v) * Math.sin(u);
  }
  const starsGeo = new THREE.BufferGeometry();
  starsGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starsMat = new THREE.PointsMaterial({
    color: 0xe2e8f0,
    size: 0.45,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const stars = new THREE.Points(starsGeo, starsMat);
  rootGroup.add(stars);
  disposables.push(starsGeo, starsMat);

  return {
    rootGroup,
    earthMesh,
    cloudsMesh,
    countryPinsMesh,
    highlightRing,
    starsMat,
    setHighlightLatLon,
    disposables,
  };
}
