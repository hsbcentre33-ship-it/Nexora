import * as THREE from 'three';
import {groundHeightAt} from './terrainAndTextures';

export type StationId = 'observatory' | 'drone' | 'turbine' | 'beacon';
export type SculptureFinish = 'gold' | 'titanium' | 'crystal';

export interface StationMeta {
  id: StationId;
  title: string;
  subtitle: string;
  focusOffset: THREE.Vector3;
  cameraOffset: THREE.Vector3;
}

export const STATION_METADATA: Record<StationId, StationMeta> = {
  observatory: {
    id: 'observatory',
    title: 'Observatoire Nexora',
    subtitle: 'Astrolabe cinétique sous dôme de verre optique',
    focusOffset: new THREE.Vector3(0, 2.5, 0),
    cameraOffset: new THREE.Vector3(7.5, 5.2, 9.5),
  },
  drone: {
    id: 'drone',
    title: 'Drone d’Exploration',
    subtitle: 'Patrouille autonome à double propulsion vectorielle',
    focusOffset: new THREE.Vector3(0, 0.2, 0),
    cameraOffset: new THREE.Vector3(3.4, 1.8, 4.2),
  },
  turbine: {
    id: 'turbine',
    title: 'Station Éolienne & Solaire',
    subtitle: 'Production énergétique autonome de la crête nord',
    focusOffset: new THREE.Vector3(0, 5.2, 0),
    cameraOffset: new THREE.Vector3(8.5, 7.2, 10.5),
  },
  beacon: {
    id: 'beacon',
    title: 'Phare Côtier',
    subtitle: 'Balise optique de Fresnel sur la pointe est',
    focusOffset: new THREE.Vector3(0, 4.2, 0),
    cameraOffset: new THREE.Vector3(7.0, 5.5, 8.5),
  },
};

function attachHitProxy(
  parent: THREE.Object3D,
  stationId: StationId,
  width: number,
  height: number,
  depth: number,
  centerY: number,
  clickables: THREE.Object3D[],
) {
  const proxyGeo = new THREE.BoxGeometry(width, height, depth);
  const proxyMat = new THREE.MeshBasicMaterial({visible: false});
  const proxy = new THREE.Mesh(proxyGeo, proxyMat);
  proxy.position.set(0, centerY, 0);
  proxy.userData.stationId = stationId;
  proxy.layers.enable(1);
  parent.add(proxy);
  clickables.push(proxy);
}

/**
 * 1. Central Observatory Pavilion & Kinetic Astrolabe (10+ distinct parts)
 */
export function buildObservatory(
  isSoftwareGl: boolean,
  stoneTex: THREE.CanvasTexture,
  brushedTex: THREE.CanvasTexture,
  shadowTex: THREE.CanvasTexture,
  clickables: THREE.Object3D[],
): {
  group: THREE.Group;
  ringOuter: THREE.Mesh;
  ringMiddle: THREE.Mesh;
  ringInner: THREE.Mesh;
  coreMesh: THREE.Mesh;
  sculptureMaterials: THREE.MeshPhysicalMaterial[];
  coreMaterial: THREE.MeshPhysicalMaterial;
  lanternLight: THREE.PointLight;
} {
  const group = new THREE.Group();
  const baseY = groundHeightAt(0, 0);
  group.position.set(0, baseY, 0);

  // Soft contact shadow plane slightly above ground
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(14.5, 14.5),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.03;
  group.add(contactShadow);

  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    color: 0xe7e0d4,
    roughness: 0.85,
    metalness: 0.05,
  });

  const slateTrimMat = new THREE.MeshStandardMaterial({
    color: 0x243040,
    roughness: 0.42,
    metalness: 0.58,
  });

  // Stepped circular travertine plinth (3 tiers)
  const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.5, 0.28, 48), stoneMat);
  tier1.position.y = 0.14;
  tier1.receiveShadow = true;
  tier1.castShadow = true;
  group.add(tier1);

  const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 5.3, 0.26, 48), stoneMat);
  tier2.position.y = 0.41;
  tier2.receiveShadow = true;
  tier2.castShadow = true;
  group.add(tier2);

  // Brass inlay ring on upper plaza (polygonOffset + elevated >= 0.02)
  const brassInlayMat = new THREE.MeshPhysicalMaterial({
    color: 0xd4a853,
    metalness: 0.92,
    roughness: 0.22,
    anisotropy: 0.75,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const inlayRing = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.42, 48), brassInlayMat);
  inlayRing.rotation.x = -Math.PI / 2;
  inlayRing.position.y = 0.56;
  group.add(inlayRing);

  // 8 architectural ribs supporting the upper observation ring
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.35, 0.24), slateTrimMat);
    rib.position.set(Math.cos(angle) * 4.75, 1.65, Math.sin(angle) * 4.75);
    rib.rotation.y = -angle;
    rib.rotation.z = 0.14;
    rib.castShadow = true;
    rib.receiveShadow = true;
    group.add(rib);
  }

  // Upper collar beam ring
  const collarRing = new THREE.Mesh(new THREE.TorusGeometry(4.42, 0.14, 16, 48), slateTrimMat);
  collarRing.rotation.x = Math.PI / 2;
  collarRing.position.y = 2.75;
  collarRing.castShadow = true;
  group.add(collarRing);

  // Outer translucent optical glass dome (single-pass glossy physical glass for 60+ FPS)
  const domeMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    roughness: 0.06,
    metalness: 0.1,
    transparent: true,
    opacity: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    reflectivity: 0.95,
    envMapIntensity: 1.5,
    depthWrite: false,
  });
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(4.36, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.46),
    domeMat,
  );
  dome.position.y = 2.65;
  dome.renderOrder = 2;
  group.add(dome);

  // Central sculpted Lathe pedestal inside observatory
  const lathePoints = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(1.25, 0),
    new THREE.Vector2(1.15, 0.28),
    new THREE.Vector2(0.72, 0.62),
    new THREE.Vector2(0.84, 0.92),
    new THREE.Vector2(0, 0.92),
  ];
  const pedestalGeo = new THREE.LatheGeometry(lathePoints, 32);
  pedestalGeo.computeTangents();
  const pedestal = new THREE.Mesh(pedestalGeo, stoneMat);
  pedestal.position.y = 0.54;
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  group.add(pedestal);

  // Glowing energy disc atop pedestal
  const glowDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.66, 0.66, 0.06, 32),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.4,
      roughness: 0.2,
      metalness: 0.1,
    }),
  );
  glowDisc.position.y = 1.48;
  group.add(glowDisc);

  // Kinetic 3-axis Astrolabe Sculpture (finish-switchable PBR materials)
  const sculptureMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9a84e,
    map: brushedTex,
    metalness: 0.95,
    roughness: 0.18,
    anisotropy: 0.85,
    clearcoat: 0.35,
  });

  const coreMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xf4c566,
    metalness: 0.92,
    roughness: 0.14,
    clearcoat: 0.6,
    ior: 1.75,
  });

  const astrolabePivot = new THREE.Group();
  astrolabePivot.position.y = 3.2;
  group.add(astrolabePivot);

  const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.075, 20, 64), sculptureMat);
  ringOuter.castShadow = true;
  astrolabePivot.add(ringOuter);

  const ringMiddle = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.065, 20, 56), sculptureMat);
  ringMiddle.rotation.x = Math.PI / 3;
  ringMiddle.castShadow = true;
  astrolabePivot.add(ringMiddle);

  const ringInner = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.055, 16, 48), sculptureMat);
  ringInner.rotation.y = Math.PI / 4;
  ringInner.castShadow = true;
  astrolabePivot.add(ringInner);

  const coreMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), coreMaterial);
  coreMesh.castShadow = true;
  astrolabePivot.add(coreMesh);

  // Warm interior lantern light (great contrast at sunset/night)
  const lanternLight = new THREE.PointLight(0xffb454, 4.5, 18, 1.8);
  lanternLight.position.set(0, 3.3, 0);
  group.add(lanternLight);

  attachHitProxy(group, 'observatory', 9.5, 6.2, 9.5, 3.1, clickables);

  return {
    group,
    ringOuter,
    ringMiddle,
    ringInner,
    coreMesh,
    sculptureMaterials: [sculptureMat],
    coreMaterial,
    lanternLight,
  };
}

/**
 * 2. Autonomous Explorer Drone (9 distinct parts: hull, belly shield, twin thruster pods, rotors, optics, mast, fins)
 */
export function buildExplorerDrone(clickables: THREE.Object3D[]): {
  group: THREE.Group;
  rotorLeft: THREE.Mesh;
  rotorRight: THREE.Mesh;
  sensorGlow: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    metalness: 0.42,
    roughness: 0.24,
    clearcoat: 0.8,
    clearcoatRoughness: 0.14,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.35,
    roughness: 0.62,
  });

  const goldFoilMat = new THREE.MeshPhysicalMaterial({
    color: 0xeab308,
    metalness: 0.94,
    roughness: 0.22,
    anisotropy: 0.6,
  });

  const sensorGlow = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.8,
    roughness: 0.15,
    metalness: 0.1,
  });

  // Main beveled fuselage using ExtrudeGeometry
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-0.55, -0.22);
  hullShape.lineTo(0.65, -0.14);
  hullShape.lineTo(0.82, 0.05);
  hullShape.lineTo(0.5, 0.24);
  hullShape.lineTo(-0.48, 0.24);
  hullShape.lineTo(-0.72, 0.02);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.56,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 3,
  });
  hullGeo.center();
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.castShadow = true;
  group.add(hull);

  // Belly thermal shield
  const belly = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.1, 0.52), goldFoilMat);
  belly.position.set(0, -0.24, 0);
  group.add(belly);

  // Forward optical camera turret + glowing lens
  const cameraHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.22, 20), carbonMat);
  cameraHousing.rotation.z = Math.PI / 2;
  cameraHousing.position.set(0.76, 0.02, 0);
  group.add(cameraHousing);

  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 18), sensorGlow);
  lens.position.set(0.87, 0.02, 0);
  group.add(lens);

  // Twin side thruster pods & ducted rotors
  const createPod = (zOffset: number) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.44), carbonMat);
    arm.position.set(-0.08, 0.04, zOffset * 0.58);
    group.add(arm);

    const shroud = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 14, 32), carbonMat);
    shroud.rotation.x = Math.PI / 2;
    shroud.position.set(-0.08, 0.05, zOffset);
    shroud.castShadow = true;
    group.add(shroud);

    const rotor = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.02, 0.09), goldFoilMat);
    rotor.position.set(-0.08, 0.06, zOffset);
    group.add(rotor);

    return rotor;
  };

  const rotorLeft = createPod(0.72);
  const rotorRight = createPod(-0.72);

  // Rear stabilizer twin fins + telemetry mast
  for (const zSign of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, 0.04), hullMat);
    fin.position.set(-0.56, 0.24, zSign * 0.24);
    fin.rotation.z = 0.28;
    group.add(fin);
  }

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.42, 10), carbonMat);
  mast.position.set(-0.22, 0.42, 0);
  group.add(mast);

  const mastTip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), sensorGlow);
  mastTip.position.set(-0.22, 0.64, 0);
  group.add(mastTip);

  attachHitProxy(group, 'drone', 1.8, 1.2, 1.9, 0.1, clickables);

  return {group, rotorLeft, rotorRight, sensorGlow};
}

/**
 * 3. Wind Turbine & Solar Array Station (grounded on the northern ridge)
 */
export function buildWindTurbine(
  shadowTex: THREE.CanvasTexture,
  clickables: THREE.Object3D[],
): {
  group: THREE.Group;
  rotorGroup: THREE.Group;
} {
  const group = new THREE.Group();
  const tx = -12.5;
  const tz = -13.5;
  group.position.set(tx, groundHeightAt(tx, tz), tz);
  group.rotation.y = 0.55;

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.9,
    metalness: 0.05,
  });
  const towerMat = new THREE.MeshPhysicalMaterial({
    color: 0xf1f5f9,
    roughness: 0.28,
    metalness: 0.35,
    clearcoat: 0.4,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.35,
    metalness: 0.65,
  });

  // Contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.5, 4.5),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  group.add(shadow);

  // Anchored concrete footing
  const foundation = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 0.5, 16), concreteMat);
  foundation.position.y = 0.2;
  foundation.castShadow = true;
  foundation.receiveShadow = true;
  group.add(foundation);

  // Tapered steel mast
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.46, 7.6, 20), towerMat);
  mast.position.y = 4.2;
  mast.castShadow = true;
  mast.receiveShadow = true;
  group.add(mast);

  // Nacelle housing
  const nacelle = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.72, 1.55), towerMat);
  nacelle.position.set(0, 8.1, -0.15);
  nacelle.castShadow = true;
  group.add(nacelle);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.14, 1.35), accentMat);
  stripe.position.set(0, 8.15, -0.15);
  group.add(stripe);

  // Rotor hub + 3 beveled aerodynamic blades
  const rotorGroup = new THREE.Group();
  rotorGroup.position.set(0, 8.1, 0.72);
  group.add(rotorGroup);

  const noseCone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.68, 20), accentMat);
  noseCone.rotation.x = Math.PI / 2;
  noseCone.position.z = 0.22;
  rotorGroup.add(noseCone);

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.14, 0);
  bladeShape.lineTo(0.18, 0);
  bladeShape.lineTo(0.09, 2.2);
  bladeShape.lineTo(0.03, 3.65);
  bladeShape.lineTo(-0.04, 3.65);
  bladeShape.lineTo(-0.12, 1.7);
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });

  for (let i = 0; i < 3; i++) {
    const bladeHolder = new THREE.Group();
    bladeHolder.rotation.z = (i * Math.PI * 2) / 3;
    const blade = new THREE.Mesh(bladeGeo, towerMat);
    blade.rotation.y = 0.18;
    blade.castShadow = true;
    bladeHolder.add(blade);
    rotorGroup.add(bladeHolder);
  }

  // Flanking ground solar panels
  const pvMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f2d56,
    metalness: 0.65,
    roughness: 0.14,
    clearcoat: 1.0,
  });

  for (let i = 0; i < 2; i++) {
    const px = 2.4 + i * 2.1;
    const pz = 1.6 - i * 0.5;
    const localGroundY = groundHeightAt(tx + px, tz + pz) - group.position.y;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.9, 10), concreteMat);
    post.position.set(px, localGroundY + 0.45, pz);
    post.castShadow = true;
    group.add(post);

    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.08, 1.05), pvMat);
    panel.position.set(px, localGroundY + 0.95, pz);
    panel.rotation.x = 0.45;
    panel.castShadow = true;
    group.add(panel);
  }

  attachHitProxy(group, 'turbine', 5.2, 9.5, 4.5, 4.5, clickables);

  return {group, rotorGroup};
}

/**
 * 4. Coastal Fresnel Beacon / Lighthouse (grounded on the eastern rocky point)
 */
export function buildCoastalBeacon(
  isSoftwareGl: boolean,
  shadowTex: THREE.CanvasTexture,
  clickables: THREE.Object3D[],
): {
  group: THREE.Group;
  beamPivot: THREE.Group;
  beaconLight: THREE.SpotLight;
  beaconCoreMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const bx = 18.0;
  const bz = -5.0;
  group.position.set(bx, groundHeightAt(bx, bz), bz);

  const stoneBaseMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.88,
    metalness: 0.08,
  });
  const whitePlasterMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.55,
    metalness: 0.05,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.78,
  });
  const beaconCoreMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });

  // Contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(5.5, 5.5),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  group.add(shadow);

  // Octagonal stone plinth
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.95, 1.1, 8), stoneBaseMat);
  base.position.y = 0.48;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Lower white tower
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.38, 4.2, 16), whitePlasterMat);
  body.position.y = 3.1;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Red/amber architectural band
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(1.06, 1.16, 0.9, 16),
    new THREE.MeshStandardMaterial({color: 0xc2410c, roughness: 0.48, metalness: 0.12}),
  );
  band.position.y = 3.85;
  group.add(band);

  // Balcony gallery ring
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.05, 0.25, 16), darkIronMat);
  gallery.position.y = 5.25;
  gallery.castShadow = true;
  group.add(gallery);

  // Glass lantern room (single-pass glossy physical glass)
  const lanternGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.78, 0.78, 1.05, 16),
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      roughness: 0.06,
      metalness: 0.1,
      transparent: true,
      opacity: 0.34,
      clearcoat: 1.0,
      reflectivity: 0.95,
      depthWrite: false,
    }),
  );
  lanternGlass.position.y = 5.88;
  lanternGlass.renderOrder = 2;
  group.add(lanternGlass);

  // Rotating Fresnel optic + beam cone
  const beamPivot = new THREE.Group();
  beamPivot.position.y = 5.88;
  group.add(beamPivot);

  const lampCore = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.55, 12), beaconCoreMat);
  beamPivot.add(lampCore);

  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfde68a,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const beamCone = new THREE.Mesh(new THREE.ConeGeometry(2.4, 15, 24, 1, true), beamMat);
  beamCone.rotation.z = Math.PI / 2;
  beamCone.position.x = 7.7;
  beamPivot.add(beamCone);

  const beaconLight = new THREE.SpotLight(0xfde047, 14, 48, Math.PI / 7, 0.65, 1.4);
  beaconLight.position.set(0, 0, 0);
  const lightTarget = new THREE.Object3D();
  lightTarget.position.set(16, -2, 0);
  beamPivot.add(lightTarget);
  beaconLight.target = lightTarget;
  beamPivot.add(beaconLight);

  // Roof cap & lightning rod
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.96, 0.82, 16), darkIronMat);
  cap.position.y = 6.75;
  cap.castShadow = true;
  group.add(cap);

  attachHitProxy(group, 'beacon', 4.0, 7.6, 4.0, 3.6, clickables);

  return {group, beamPivot, beaconLight, beaconCoreMat};
}

/**
 * 5. Instanced Nature Perimeter: Pines, Coastal Boulders, Distant Silhouette Islands & Ambient Stars/Fireflies
 */
export function buildInstancedNature(scene: THREE.Scene): {
  starsPoints: THREE.Points;
  starsMat: THREE.PointsMaterial;
  fireflies: THREE.Points;
  firefliesMat: THREE.PointsMaterial;
  disposables: Array<{dispose: () => void}>;
} {
  const disposables: Array<{dispose: () => void}> = [];

  // Deterministic pseudo-random helper
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // A. Stylized Coastal Pine Trees (Instanced trunks + Instanced 3-tier foliage cones)
  const treePositions: Array<{x: number; z: number; scale: number; rotY: number}> = [];
  for (let i = 0; i < 160 && treePositions.length < 44; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = 9.5 + rand() * 16.5;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = groundHeightAt(x, z);

    // Avoid turbine ridge, beacon point, and paths
    const distTurbine = Math.hypot(x + 12.5, z + 13.5);
    const distBeacon = Math.hypot(x - 18.0, z + 5.0);
    if (y > 0.75 && distTurbine > 5.2 && distBeacon > 4.2) {
      treePositions.push({
        x,
        z,
        scale: 0.85 + rand() * 0.3, // ±15% natural variation
        rotY: rand() * Math.PI * 2,
      });
    }
  }

  const trunkGeo = new THREE.CylinderGeometry(0.11, 0.2, 1.4, 8);
  trunkGeo.translate(0, 0.7, 0);
  const trunkMat = new THREE.MeshStandardMaterial({color: 0x5c4033, roughness: 0.92, metalness: 0.02});

  const foliageGeo = new THREE.ConeGeometry(0.95, 2.2, 9);
  foliageGeo.translate(0, 1.9, 0);
  const foliageMat = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.82, metalness: 0.04});

  const topConeGeo = new THREE.ConeGeometry(0.68, 1.75, 9);
  topConeGeo.translate(0, 2.95, 0);

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  const foliage1 = new THREE.InstancedMesh(foliageGeo, foliageMat, treePositions.length);
  const foliage2 = new THREE.InstancedMesh(topConeGeo, foliageMat, treePositions.length);
  trunks.castShadow = true;
  trunks.receiveShadow = true;
  foliage1.castShadow = true;
  foliage1.receiveShadow = true;
  foliage2.castShadow = true;
  foliage2.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const baseGreen = new THREE.Color(0x2d5a3c);
  const tintGreen = new THREE.Color();

  treePositions.forEach((tp, idx) => {
    const gy = groundHeightAt(tp.x, tp.z);
    dummy.position.set(tp.x, gy - 0.06, tp.z);
    dummy.rotation.set(0, tp.rotY, 0);
    dummy.scale.setScalar(tp.scale);
    dummy.updateMatrix();

    trunks.setMatrixAt(idx, dummy.matrix);
    foliage1.setMatrixAt(idx, dummy.matrix);
    foliage2.setMatrixAt(idx, dummy.matrix);

    const shade = 0.82 + rand() * 0.34;
    tintGreen.copy(baseGreen).multiplyScalar(shade);
    foliage1.setColorAt(idx, tintGreen);
    foliage2.setColorAt(idx, tintGreen.clone().offsetHSL(0.01, 0, 0.05));
  });

  trunks.instanceMatrix.needsUpdate = true;
  foliage1.instanceMatrix.needsUpdate = true;
  foliage2.instanceMatrix.needsUpdate = true;
  if (foliage1.instanceColor) foliage1.instanceColor.needsUpdate = true;
  if (foliage2.instanceColor) foliage2.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  foliage1.computeBoundingSphere();
  foliage2.computeBoundingSphere();
  scene.add(trunks, foliage1, foliage2);
  disposables.push(trunkGeo, trunkMat, foliageGeo, foliageMat, topConeGeo);

  // B. Coastal Boulders (InstancedMesh with ±15%+ organic scale & tint)
  const rockCount = 52;
  const rockGeo = new THREE.DodecahedronGeometry(0.85, 1);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.06,
    flatShading: true,
  });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rocks.castShadow = true;
  rocks.receiveShadow = true;

  const rockBaseColor = new THREE.Color(0x6c757d);
  for (let i = 0; i < rockCount; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = 16 + rand() * 14;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const gy = groundHeightAt(x, z);

    dummy.position.set(x, gy - 0.12, z);
    dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    dummy.scale.set(
      0.8 + rand() * 0.9,
      0.55 + rand() * 0.65,
      0.8 + rand() * 0.9,
    );
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);

    const shade = 0.72 + rand() * 0.42;
    rocks.setColorAt(i, tintGreen.copy(rockBaseColor).multiplyScalar(shade));
  }
  rocks.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  rocks.computeBoundingSphere();
  scene.add(rocks);
  disposables.push(rockGeo, rockMat);

  // C. Distant Silhouette Islands fading into horizon fog (natural outdoor perimeter)
  const distantIslandsMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.96,
    metalness: 0.0,
  });
  const distantGeo = new THREE.ConeGeometry(16, 7.5, 14);
  const distantIslands = new THREE.InstancedMesh(distantGeo, distantIslandsMat, 10);
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2 + 0.25;
    const dist = 78 + (i % 3) * 18;
    dummy.position.set(Math.cos(angle) * dist, 1.5, Math.sin(angle) * dist);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.set(1.1 + (i % 2) * 0.6, 0.75 + rand() * 0.7, 1.0 + rand() * 0.5);
    dummy.updateMatrix();
    distantIslands.setMatrixAt(i, dummy.matrix);
  }
  distantIslands.instanceMatrix.needsUpdate = true;
  distantIslands.computeBoundingSphere();
  scene.add(distantIslands);
  disposables.push(distantGeo, distantIslandsMat);

  // D. Starfield dome (visible at Dusk/Night)
  const starCount = 450;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = rand() * Math.PI * 0.46;
    const r = 135;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi) + 8;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starsGeo = new THREE.BufferGeometry();
  starsGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starsMat = new THREE.PointsMaterial({
    color: 0xf8fafc,
    size: 0.95,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const starsPoints = new THREE.Points(starsGeo, starsMat);
  scene.add(starsPoints);
  disposables.push(starsGeo, starsMat);

  // E. Floating luminous dust / fireflies around plaza & trees
  const flyCount = 90;
  const flyPos = new Float32Array(flyCount * 3);
  for (let i = 0; i < flyCount; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = 3.5 + rand() * 20;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    flyPos[i * 3] = x;
    flyPos[i * 3 + 1] = Math.max(1.2, groundHeightAt(x, z) + 0.6 + rand() * 3.2);
    flyPos[i * 3 + 2] = z;
  }
  const firefliesGeo = new THREE.BufferGeometry();
  firefliesGeo.setAttribute('position', new THREE.BufferAttribute(flyPos, 3));
  const firefliesMat = new THREE.PointsMaterial({
    color: 0xfde68a,
    size: 0.18,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const fireflies = new THREE.Points(firefliesGeo, firefliesMat);
  scene.add(fireflies);
  disposables.push(firefliesGeo, firefliesMat);

  return {starsPoints, starsMat, fireflies, firefliesMat, disposables};
}
