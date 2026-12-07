import * as THREE from 'three';
import {WORLD_LANDMARKS, type WorldLandmark} from './worldCatalog';
import {createPlaqueSprite} from './labelSprites';

export interface MonumentStageHandle {
  root: THREE.Group;
  animatedParts: THREE.Object3D[];
  loadMonument: (type: WorldLandmark['modelType']) => void;
  dispose: () => void;
}

/**
 * Full-scale procedural 3D architectural stage generator for each world monument on the globe.
 * Builds rich composite 3–12 part models cleanly grounded at y = 0.
 */
export function createMonumentStage(
  scene: THREE.Scene,
  stoneTex: THREE.CanvasTexture,
  shadowTex: THREE.CanvasTexture,
): MonumentStageHandle {
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  const stageContent = new THREE.Group();
  root.add(stageContent);

  const animatedParts: THREE.Object3D[] = [];
  let stageDisposables: Array<{dispose: () => void}> = [];

  // Shared bright travertine plaza base
  const plazaGeo = new THREE.CylinderGeometry(24, 25, 0.8, 48);
  const plazaMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    color: 0xf1ebe0,
    roughness: 0.65,
    metalness: 0.05,
  });
  const plaza = new THREE.Mesh(plazaGeo, plazaMat);
  plaza.position.y = -0.4;
  plaza.receiveShadow = true;
  root.add(plaza);

  // Dedicated front-facade fill light so every monument is clearly visible
  const facadeFill = new THREE.PointLight(0xfff7e6, 26, 65, 1.1);
  facadeFill.position.set(0, 14, 18);
  root.add(facadeFill);

  const groundPlaneGeo = new THREE.PlaneGeometry(180, 180);
  groundPlaneGeo.rotateX(-Math.PI / 2);
  const groundPlaneMat = new THREE.MeshStandardMaterial({
    color: 0x4b7458,
    roughness: 0.9,
    metalness: 0.04,
  });
  const groundPlane = new THREE.Mesh(groundPlaneGeo, groundPlaneMat);
  groundPlane.position.y = -0.78;
  groundPlane.receiveShadow = true;
  root.add(groundPlane);

  // Soft center contact shadow
  const shadowDecal = new THREE.Mesh(
    new THREE.PlaneGeometry(22, 22),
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
  shadowDecal.rotation.x = -Math.PI / 2;
  shadowDecal.position.y = 0.02;
  root.add(shadowDecal);

  const clearStage = () => {
    animatedParts.length = 0;
    while (stageContent.children.length > 0) {
      stageContent.remove(stageContent.children[0]);
    }
    stageDisposables.forEach((d) => d.dispose());
    stageDisposables = [];
  };

  const track = <T extends {dispose: () => void}>(item: T): T => {
    stageDisposables.push(item);
    return item;
  };

  const loadMonument = (type: WorldLandmark['modelType']) => {
    clearStage();

    const limestone = track(new THREE.MeshStandardMaterial({color: 0xf4ecde, roughness: 0.62, metalness: 0.04}));
    const whiteMarble = track(new THREE.MeshPhysicalMaterial({color: 0xffffff, roughness: 0.24, metalness: 0.04, clearcoat: 0.4}));
    const sandstone = track(new THREE.MeshStandardMaterial({color: 0xe6c188, roughness: 0.78, metalness: 0.04}));
    const ironMat = track(new THREE.MeshStandardMaterial({color: 0x6c5a4c, roughness: 0.38, metalness: 0.72}));
    const goldMat = track(new THREE.MeshPhysicalMaterial({color: 0xfacc15, roughness: 0.2, metalness: 0.9, clearcoat: 0.45}));
    const copperMat = track(new THREE.MeshStandardMaterial({color: 0x3fc2a0, roughness: 0.42, metalness: 0.38}));
    const crimsonMat = track(new THREE.MeshStandardMaterial({color: 0xc81e1e, roughness: 0.5, metalness: 0.1}));
    const waterMat = track(new THREE.MeshPhysicalMaterial({color: 0x167bb5, roughness: 0.12, metalness: 0.15, clearcoat: 0.9, transparent: true, opacity: 0.88}));
    const glassMat = track(new THREE.MeshPhysicalMaterial({color: 0xe0f2fe, roughness: 0.06, metalness: 0.12, transparent: true, opacity: 0.46, clearcoat: 1.0, reflectivity: 0.95, depthWrite: false}));
    const foliageMat = track(new THREE.MeshStandardMaterial({color: 0x3e7d4f, roughness: 0.82}));

    // Reset ground tint per biome
    groundPlaneMat.color.setHex(
      type === 'pyramids'
        ? 0xdcb880
        : type === 'liberty' || type === 'sydney'
          ? 0x126294
          : 0x457354,
    );

    switch (type) {
      case 'louvre': {
        // Reflecting pools flanking Cour Napoléon
        for (const zSign of [-1, 1]) {
          const pool = new THREE.Mesh(track(new THREE.BoxGeometry(10, 0.12, 4.2)), waterMat);
          pool.position.set(0, 0.06, zSign * 6.8);
          stageContent.add(pool);
        }
        // Iconic Louvre Glass Pyramid + structural wireframe steel ribs
        const pyrGeo = track(new THREE.ConeGeometry(5.8, 5.2, 4));
        const pyr = new THREE.Mesh(pyrGeo, glassMat);
        pyr.position.y = 2.6;
        pyr.rotation.y = Math.PI / 4;
        stageContent.add(pyr);

        const edges = track(new THREE.EdgesGeometry(pyrGeo));
        const wire = new THREE.LineSegments(edges, track(new THREE.LineBasicMaterial({color: 0x475569})));
        wire.position.y = 2.6;
        wire.rotation.y = Math.PI / 4;
        stageContent.add(wire);

        // Mini pyramidions
        for (const [px, pz] of [[-6.5, -3.5], [-6.5, 3.5], [6.5, 0]]) {
          const mini = new THREE.Mesh(track(new THREE.ConeGeometry(1.3, 1.3, 4)), glassMat);
          mini.position.set(px, 0.65, pz);
          mini.rotation.y = Math.PI / 4;
          stageContent.add(mini);
        }
        // U-shaped Louvre palace wings
        const backWing = new THREE.Mesh(track(new THREE.BoxGeometry(24, 5.4, 3.2)), limestone);
        backWing.position.set(0, 2.7, -12.5);
        backWing.castShadow = true;
        const backRoof = new THREE.Mesh(track(new THREE.BoxGeometry(24.4, 1.4, 3.4)), ironMat);
        backRoof.position.set(0, 6.0, -12.5);
        stageContent.add(backWing, backRoof);

        for (const xSign of [-1, 1]) {
          const sideWing = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 5.4, 18)), limestone);
          sideWing.position.set(xSign * 12, 2.7, -3.5);
          sideWing.castShadow = true;
          const sideRoof = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 1.4, 18.2)), ironMat);
          sideRoof.position.set(xSign * 12, 6.0, -3.5);
          stageContent.add(sideWing, sideRoof);
        }
        break;
      }

      case 'eiffel': {
        // 4 curved tapered iron legs converging toward center
        const legGeo = track(new THREE.CylinderGeometry(0.42, 1.15, 7.6, 8));
        for (const [lx, lz] of [[-3.4, -3.4], [3.4, -3.4], [-3.4, 3.4], [3.4, 3.4]]) {
          const leg = new THREE.Mesh(legGeo, ironMat);
          leg.position.set(lx * 0.68, 3.2, lz * 0.68);
          leg.lookAt(0, 9.5, 0);
          leg.rotateX(Math.PI / 2);
          leg.castShadow = true;
          stageContent.add(leg);
        }
        // 1st observation deck + arch apron
        const deck1 = new THREE.Mesh(track(new THREE.BoxGeometry(6.8, 0.65, 6.8)), ironMat);
        deck1.position.y = 5.2;
        deck1.castShadow = true;
        // 2nd mid section + deck
        const midCore = new THREE.Mesh(track(new THREE.CylinderGeometry(1.3, 2.4, 5.2, 4)), ironMat);
        midCore.position.y = 8.1;
        midCore.rotation.y = Math.PI / 4;
        const deck2 = new THREE.Mesh(track(new THREE.BoxGeometry(3.6, 0.55, 3.6)), ironMat);
        deck2.position.y = 10.6;
        // Upper tapering spire & 3rd summit deck
        const upperSpire = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 1.1, 7.4, 4)), ironMat);
        upperSpire.position.y = 14.5;
        upperSpire.rotation.y = Math.PI / 4;
        const deck3 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.85, 0.85, 0.45, 16)), goldMat);
        deck3.position.y = 18.2;
        const antenna = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.14, 2.6, 8)), goldMat);
        antenna.position.y = 19.6;

        // Beacon beam on top
        const beamPivot = new THREE.Group();
        beamPivot.position.y = 18.6;
        const beam = new THREE.Mesh(
          track(new THREE.ConeGeometry(2.2, 16, 16, 1, true)),
          track(new THREE.MeshBasicMaterial({color: 0xfef08a, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide})),
        );
        beam.rotation.z = Math.PI / 2;
        beam.position.x = 8;
        beamPivot.add(beam);
        animatedParts.push(beamPivot);

        stageContent.add(deck1, midCore, deck2, upperSpire, deck3, antenna, beamPivot);
        break;
      }

      case 'pyramids': {
        // Great Pyramid of Khufu with golden capstone
        const p1 = new THREE.Mesh(track(new THREE.ConeGeometry(9.2, 9.8, 4)), sandstone);
        p1.position.set(-2, 4.9, -2);
        p1.rotation.y = Math.PI / 4;
        p1.castShadow = true;
        const cap1 = new THREE.Mesh(track(new THREE.ConeGeometry(1.5, 1.6, 4)), goldMat);
        cap1.position.set(-2, 9.05, -2);
        cap1.rotation.y = Math.PI / 4;

        // Pyramid of Khafre & Menkaure
        const p2 = new THREE.Mesh(track(new THREE.ConeGeometry(6.8, 7.4, 4)), sandstone);
        p2.position.set(9.5, 3.7, -8);
        p2.rotation.y = Math.PI / 4;
        p2.castShadow = true;

        const p3 = new THREE.Mesh(track(new THREE.ConeGeometry(4.4, 4.8, 4)), sandstone);
        p3.position.set(-11, 2.4, -10);
        p3.rotation.y = Math.PI / 4;

        // Great Sphinx silhouette in foreground
        const sphinxBody = new THREE.Mesh(track(new THREE.BoxGeometry(2.2, 1.8, 5.2)), sandstone);
        sphinxBody.position.set(5.5, 0.9, 7.2);
        sphinxBody.castShadow = true;
        const sphinxPawsL = new THREE.Mesh(track(new THREE.BoxGeometry(0.65, 0.65, 2.2)), sandstone);
        sphinxPawsL.position.set(4.8, 0.32, 10.2);
        const sphinxPawsR = sphinxPawsL.clone();
        sphinxPawsR.position.x = 6.2;
        const sphinxHead = new THREE.Mesh(track(new THREE.CylinderGeometry(0.95, 1.1, 1.9, 6)), sandstone);
        sphinxHead.position.set(5.5, 2.45, 9.0);
        stageContent.add(p1, cap1, p2, p3, sphinxBody, sphinxPawsL, sphinxPawsR, sphinxHead);
        break;
      }

      case 'colosseum': {
        // Multi-tiered elliptical/cylindrical Colosseum
        const outerWall = new THREE.Mesh(
          track(new THREE.CylinderGeometry(9.6, 10.0, 5.8, 32, 1, true)),
          limestone,
        );
        outerWall.position.y = 2.9;
        outerWall.scale.set(1.22, 1, 0.92);
        outerWall.castShadow = true;

        const innerWall = new THREE.Mesh(
          track(new THREE.CylinderGeometry(6.2, 6.2, 3.6, 32, 1, true)),
          sandstone,
        );
        innerWall.position.y = 1.8;
        innerWall.scale.set(1.22, 1, 0.92);

        const arenaFloor = new THREE.Mesh(
          track(new THREE.CylinderGeometry(6.0, 6.0, 0.22, 32)),
          sandstone,
        );
        arenaFloor.position.y = 0.11;
        arenaFloor.scale.set(1.22, 1, 0.92);

        const cornice = new THREE.Mesh(track(new THREE.TorusGeometry(9.6, 0.35, 10, 36)), limestone);
        cornice.rotation.x = Math.PI / 2;
        cornice.position.y = 5.8;
        cornice.scale.set(1.22, 0.92, 1);

        // Colonnade pilasters around exterior
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          const col = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.28, 5.8, 8)), limestone);
          col.position.set(Math.cos(a) * 9.8 * 1.22, 2.9, Math.sin(a) * 9.8 * 0.92);
          stageContent.add(col);
        }
        stageContent.add(outerWall, innerWall, arenaFloor, cornice);
        break;
      }

      case 'tajmahal': {
        // Charbagh reflecting pool in front
        const pool = new THREE.Mesh(track(new THREE.BoxGeometry(3.8, 0.14, 14)), waterMat);
        pool.position.set(0, 0.07, 9.5);
        stageContent.add(pool);

        // Raised marble terrace
        const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(14, 1.4, 14)), whiteMarble);
        plinth.position.y = 0.7;
        plinth.castShadow = true;
        // Main mausoleum block
        const hall = new THREE.Mesh(track(new THREE.BoxGeometry(7.8, 5.4, 7.8)), whiteMarble);
        hall.position.y = 4.1;
        hall.castShadow = true;
        // Central arched iwan recess
        const arch = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 3.8, 8.0)), sandstone);
        arch.position.y = 3.5;
        // Drum + onion dome + gold finial
        const drum = new THREE.Mesh(track(new THREE.CylinderGeometry(2.55, 2.65, 1.6, 24)), whiteMarble);
        drum.position.y = 7.5;
        const dome = new THREE.Mesh(track(new THREE.SphereGeometry(2.8, 24, 18)), whiteMarble);
        dome.position.y = 9.2;
        dome.scale.set(1, 1.15, 1);
        const finial = new THREE.Mesh(track(new THREE.ConeGeometry(0.32, 2.1, 12)), goldMat);
        finial.position.y = 12.6;
        stageContent.add(plinth, hall, arch, drum, dome, finial);

        // 4 corner minarets
        for (const [mx, mz] of [[-5.6, -5.6], [5.6, -5.6], [-5.6, 5.6], [5.6, 5.6]]) {
          const min = new THREE.Mesh(track(new THREE.CylinderGeometry(0.42, 0.62, 7.6, 14)), whiteMarble);
          min.position.set(mx, 5.2, mz);
          min.castShadow = true;
          const cap = new THREE.Mesh(track(new THREE.SphereGeometry(0.48, 12, 10)), whiteMarble);
          cap.position.set(mx, 9.2, mz);
          stageContent.add(min, cap);
        }
        break;
      }

      case 'liberty': {
        // Fort Wood star plinth + pedestal
        const starBase = new THREE.Mesh(track(new THREE.CylinderGeometry(5.6, 6.2, 1.5, 10)), limestone);
        starBase.position.y = 0.75;
        const ped = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 5.2, 4.4)), limestone);
        ped.position.y = 4.1;
        ped.castShadow = true;
        // Statue draped figure
        const robe = new THREE.Mesh(track(new THREE.CylinderGeometry(1.15, 1.9, 6.6, 16)), copperMat);
        robe.position.y = 10.0;
        robe.castShadow = true;
        const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.75, 16, 14)), copperMat);
        head.position.y = 13.8;
        // 7-spike crown
        for (let i = -3; i <= 3; i++) {
          const ray = new THREE.Mesh(track(new THREE.ConeGeometry(0.08, 0.9, 6)), copperMat);
          ray.position.set(i * 0.24, 14.6, 0.25);
          ray.rotation.z = -i * 0.22;
          stageContent.add(ray);
        }
        // Raised torch arm + golden flame
        const arm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.36, 4.2, 10)), copperMat);
        arm.position.set(1.45, 14.5, 0.2);
        arm.rotation.z = -0.22;
        const torchFlame = new THREE.Mesh(track(new THREE.SphereGeometry(0.58, 12, 12)), goldMat);
        torchFlame.position.set(1.95, 16.8, 0.2);
        const torchLight = new THREE.PointLight(0xffb443, 12, 24);
        torchLight.position.set(1.95, 17.2, 0.2);
        stageContent.add(starBase, ped, robe, head, arm, torchFlame, torchLight);
        break;
      }

      case 'british': {
        // Grand Neoclassical Museum Portico + Colonnade
        const steps = new THREE.Mesh(track(new THREE.BoxGeometry(16, 1.1, 10)), limestone);
        steps.position.set(-2, 0.55, 0);
        const mainHall = new THREE.Mesh(track(new THREE.BoxGeometry(15, 5.8, 8.2)), limestone);
        mainHall.position.set(-2, 3.8, -1.2);
        mainHall.castShadow = true;
        const pediment = new THREE.Mesh(track(new THREE.ConeGeometry(8.5, 2.6, 4)), limestone);
        pediment.position.set(-2, 7.9, 1.4);
        pediment.scale.set(1.3, 1, 0.35);
        pediment.rotation.y = Math.PI / 4;
        stageContent.add(steps, mainHall, pediment);

        for (let i = 0; i < 8; i++) {
          const col = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.36, 5.4, 12)), limestone);
          col.position.set(-8.6 + i * 1.9, 3.8, 3.6);
          col.castShadow = true;
          stageContent.add(col);
        }
        // Elizabeth Tower (Big Ben) rising beside the plaza
        const tower = new THREE.Mesh(track(new THREE.BoxGeometry(2.8, 12.5, 2.8)), sandstone);
        tower.position.set(9.5, 6.25, -2.5);
        tower.castShadow = true;
        const clockDial = new THREE.Mesh(track(new THREE.CylinderGeometry(1.1, 1.1, 2.95, 20)), goldMat);
        clockDial.rotation.x = Math.PI / 2;
        clockDial.position.set(9.5, 10.6, -2.5);
        const spire = new THREE.Mesh(track(new THREE.ConeGeometry(2.1, 4.4, 4)), ironMat);
        spire.position.set(9.5, 14.7, -2.5);
        spire.rotation.y = Math.PI / 4;
        stageContent.add(tower, clockDial, spire);
        break;
      }

      case 'tokyo': {
        // Traditional Vermilion Torii Entrance Gate
        for (const xSign of [-1, 1]) {
          const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.34, 0.4, 5.2, 12)), crimsonMat);
          post.position.set(xSign * 2.4, 2.6, 8.5);
          post.castShadow = true;
          stageContent.add(post);
        }
        const kasagi = new THREE.Mesh(track(new THREE.BoxGeometry(7.2, 0.45, 0.7)), ironMat);
        kasagi.position.set(0, 5.25, 8.5);
        const nuki = new THREE.Mesh(track(new THREE.BoxGeometry(6.0, 0.32, 0.45)), crimsonMat);
        nuki.position.set(0, 4.2, 8.5);
        stageContent.add(kasagi, nuki);

        // 5-Tier Imperial Pagoda
        const podium = new THREE.Mesh(track(new THREE.BoxGeometry(7.4, 1.0, 7.4)), limestone);
        podium.position.set(0, 0.5, -2.5);
        stageContent.add(podium);
        for (let t = 0; t < 5; t++) {
          const size = 5.4 - t * 0.72;
          const core = new THREE.Mesh(track(new THREE.BoxGeometry(size * 0.62, 1.6, size * 0.62)), whiteMarble);
          core.position.set(0, 1.8 + t * 2.1, -2.5);
          core.castShadow = true;
          const roof = new THREE.Mesh(track(new THREE.ConeGeometry(size, 0.9, 4)), crimsonMat);
          roof.position.set(0, 2.8 + t * 2.1, -2.5);
          roof.rotation.y = Math.PI / 4;
          stageContent.add(core, roof);
        }
        const sorin = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.22, 3.2, 10)), goldMat);
        sorin.position.set(0, 13.0, -2.5);
        stageContent.add(sorin);
        break;
      }

      case 'sydney': {
        // Granite harbor podium
        const podium = new THREE.Mesh(track(new THREE.BoxGeometry(18, 1.4, 12)), limestone);
        podium.position.y = 0.7;
        podium.castShadow = true;
        stageContent.add(podium);

        // Soaring interlocking vaulted sail shells
        const shellConfigs: Array<[number, number, number, number]> = [
          [-4.8, 0, 4.4, 1.4],
          [-2.0, 0, 5.2, 1.65],
          [1.2, 0, 4.8, 1.55],
          [4.2, -1.6, 3.8, 1.25],
          [4.2, 1.8, 3.6, 1.2],
        ];
        shellConfigs.forEach(([sx, sz, rad, hScale]) => {
          const shell = new THREE.Mesh(
            track(new THREE.SphereGeometry(rad, 20, 14, 0, Math.PI, 0, Math.PI * 0.55)),
            whiteMarble,
          );
          shell.position.set(sx, 1.2, sz);
          shell.rotation.z = -0.28;
          shell.scale.set(0.75, hScale, 1.0);
          shell.castShadow = true;
          stageContent.add(shell);
        });
        break;
      }

      case 'christ': {
        // Tijuca granite mountain peak
        const peak = new THREE.Mesh(track(new THREE.ConeGeometry(10, 5.2, 9)), sandstone);
        peak.position.y = 2.2;
        const ped = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 4.2, 3.4)), limestone);
        ped.position.y = 6.2;
        ped.castShadow = true;
        const torso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.9, 1.2, 6.2, 12)), whiteMarble);
        torso.position.y = 11.4;
        torso.castShadow = true;
        const arms = new THREE.Mesh(track(new THREE.BoxGeometry(10.2, 0.9, 0.9)), whiteMarble);
        arms.position.y = 13.3;
        arms.castShadow = true;
        const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.82, 14, 12)), whiteMarble);
        head.position.y = 15.1;
        stageContent.add(peak, ped, torso, arms, head);
        break;
      }

      case 'beijing': {
        // Three-tiered white marble terrace of Supreme Harmony
        for (let i = 0; i < 3; i++) {
          const w = 18 - i * 2.2;
          const d = 12 - i * 1.4;
          const step = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.85, d)), whiteMarble);
          step.position.y = 0.42 + i * 0.85;
          step.receiveShadow = true;
          stageContent.add(step);
        }
        // Crimson Imperial Hall + double golden eaves
        const hall = new THREE.Mesh(track(new THREE.BoxGeometry(12.2, 3.8, 6.8)), crimsonMat);
        hall.position.y = 4.4;
        hall.castShadow = true;
        const roofLower = new THREE.Mesh(track(new THREE.ConeGeometry(9.6, 1.8, 4)), goldMat);
        roofLower.position.y = 7.0;
        roofLower.scale.set(1.25, 1, 0.85);
        roofLower.rotation.y = Math.PI / 4;
        const roofUpper = new THREE.Mesh(track(new THREE.ConeGeometry(7.6, 2.2, 4)), goldMat);
        roofUpper.position.y = 8.4;
        roofUpper.scale.set(1.25, 1, 0.85);
        roofUpper.rotation.y = Math.PI / 4;
        stageContent.add(hall, roofLower, roofUpper);
        break;
      }

      case 'dubai': {
        // Reflecting plaza pool
        const pool = new THREE.Mesh(track(new THREE.CylinderGeometry(12, 12, 0.14, 36)), waterMat);
        pool.position.y = 0.06;
        stageContent.add(pool);

        // Museum of the Future Calligraphic Torus
        const museumBase = new THREE.Mesh(track(new THREE.CylinderGeometry(4.2, 4.8, 1.2, 24)), limestone);
        museumBase.position.set(-6.2, 0.6, 1.5);
        const torus = new THREE.Mesh(track(new THREE.TorusGeometry(3.8, 1.25, 18, 36)), glassMat);
        torus.position.set(-6.2, 5.2, 1.5);
        torus.rotation.y = 0.35;
        torus.castShadow = true;

        // Stepped Burj Khalifa Spire
        const tiers = [
          {r: 2.2, h: 5.5, y: 2.75},
          {r: 1.65, h: 5.5, y: 7.2},
          {r: 1.15, h: 5.2, y: 11.4},
          {r: 0.68, h: 4.8, y: 15.2},
          {r: 0.24, h: 4.4, y: 18.8},
        ];
        tiers.forEach((tr) => {
          const seg = new THREE.Mesh(track(new THREE.CylinderGeometry(tr.r * 0.85, tr.r, tr.h, 6)), glassMat);
          seg.position.set(5.2, tr.y, -2.5);
          seg.castShadow = true;
          stageContent.add(seg);
        });
        const pinnacle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.16, 3.8, 8)), goldMat);
        pinnacle.position.set(5.2, 22.4, -2.5);
        stageContent.add(museumBase, torus, pinnacle);
        break;
      }
    }

    // Perimeter sculpted trees around plaza for grounding & depth
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      const dist = 19.5;
      const treeTrunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.32, 1.6, 8)), sandstone);
      treeTrunk.position.set(Math.cos(a) * dist, 0.8, Math.sin(a) * dist);
      const crown = new THREE.Mesh(track(new THREE.ConeGeometry(1.3, 3.2, 8)), foliageMat);
      crown.position.set(Math.cos(a) * dist, 2.8, Math.sin(a) * dist);
      stageContent.add(treeTrunk, crown);
    }

    // Crisp 3D Monument Welcome Plaque mounted in foreground of plaza
    const lmMeta = WORLD_LANDMARKS.find((l) => l.modelType === type);
    if (lmMeta) {
      const plaque = track(
        createPlaqueSprite({
          title: lmMeta.name,
          subtitle: `${lmMeta.city} · ${lmMeta.country}`,
          variant: 'gold',
          scale: [7.6, 1.9, 1],
        }),
      );
      const plaqueY =
        type === 'eiffel' || type === 'dubai'
          ? 22.8
          : type === 'liberty' || type === 'christ'
            ? 18.8
            : type === 'british' || type === 'tokyo' || type === 'tajmahal'
              ? 15.8
              : 11.8;
      plaque.sprite.position.set(0, plaqueY, 0);
      stageContent.add(plaque.sprite);
    }
  };

  return {
    root,
    animatedParts,
    loadMonument,
    dispose: () => {
      clearStage();
      plazaGeo.dispose();
      plazaMat.dispose();
      groundPlaneGeo.dispose();
      groundPlaneMat.dispose();
    },
  };
}
