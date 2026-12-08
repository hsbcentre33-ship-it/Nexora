import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {
  ArrowLeft,
  BookOpen,
  Building2,
  ChevronDown,
  ChevronUp,
  Compass,
  Globe2,
  Landmark,
  Loader2,
  Moon,
  Mountain,
  Pause,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  Sunset,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  buildCoastalBeacon,
  buildExplorerDrone,
  buildInstancedNature,
  buildObservatory,
  buildWindTurbine,
  STATION_METADATA,
  type StationId,
} from '../env3d/models';
import {
  createBrushedMetalTexture,
  createContactShadowTexture,
  createOceanMesh,
  createStoneTileTexture,
  createTerrainMesh,
} from '../env3d/terrainAndTextures';
import {
  MUSEUM_ARTIFACTS,
  WORLD_COUNTRIES,
  WORLD_LANDMARKS,
  type ContinentId,
  type CountryEntry,
  type MuseumArtifact,
  type WorldLandmark,
} from '../env3d/worldCatalog';
import {
  buildEarthGlobeScene,
  GLOBE_RADIUS,
  latLonToVector3,
} from '../env3d/worldGlobeModels';
import {buildMuseumHallScene} from '../env3d/museumGallery';
import {createMonumentStage} from '../env3d/monumentWorlds';
import {cacheOnlineAnswer, getOfflineAtlasSummary} from '../utils/offlineAssistant';

type SceneMode = 'world' | 'museum' | 'monument' | 'archipelago';
type AtmosphereId = 'day' | 'sunset' | 'night';

type SelectedEntity =
  | {type: 'country'; item: CountryEntry}
  | {type: 'landmark'; item: WorldLandmark}
  | {type: 'artifact'; item: MuseumArtifact}
  | {type: 'station'; id: StationId};

interface AtmosphereSpec {
  label: string;
  sky: number;
  spaceBg: number;
  museumBg: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  oceanColor: number;
  starsOpacity: number;
  lanternIntensity: number;
  beaconIntensity: number;
  exposure: number;
}

const ATMOSPHERES: Record<AtmosphereId, AtmosphereSpec> = {
  day: {
    label: 'Clair',
    sky: 0xd8ecfc,
    spaceBg: 0x0b1830,
    museumBg: 0xe6edf6,
    fogDensity: 0.0055,
    sunColor: 0xfff8e7,
    sunIntensity: 2.65,
    sunPos: [28, 34, 22],
    hemiSky: 0xdbeafe,
    hemiGround: 0x8d8373,
    hemiIntensity: 1.28,
    oceanColor: 0x1674a8,
    starsOpacity: 0.0,
    lanternIntensity: 1.8,
    beaconIntensity: 3.0,
    exposure: 1.16,
  },
  sunset: {
    label: 'Crépuscule',
    sky: 0xe08b6c,
    spaceBg: 0x121836,
    museumBg: 0x3b2f3c,
    fogDensity: 0.0085,
    sunColor: 0xffb26b,
    sunIntensity: 2.6,
    sunPos: [-34, 14, -18],
    hemiSky: 0x9b7cc4,
    hemiGround: 0x5c463a,
    hemiIntensity: 0.98,
    oceanColor: 0x254b7a,
    starsOpacity: 0.35,
    lanternIntensity: 5.5,
    beaconIntensity: 12.0,
    exposure: 1.12,
  },
  night: {
    label: 'Nuit',
    sky: 0x101c38,
    spaceBg: 0x050b18,
    museumBg: 0x1a243b,
    fogDensity: 0.0095,
    sunColor: 0xbae6fd,
    sunIntensity: 1.45,
    sunPos: [-22, 28, 18],
    hemiSky: 0x3b6396,
    hemiGround: 0x1e293b,
    hemiIntensity: 0.9,
    oceanColor: 0x0c3154,
    starsOpacity: 0.92,
    lanternIntensity: 8.5,
    beaconIntensity: 20.0,
    exposure: 1.1,
  },
};

const CONTINENT_COORDS: Record<ContinentId, {lat: number; lon: number}> = {
  Europe: {lat: 48, lon: 10},
  Afrique: {lat: 8, lon: 18},
  Amériques: {lat: 16, lon: -78},
  Asie: {lat: 32, lon: 96},
  Océanie: {lat: -24, lon: 142},
};

// Module-scope reusable scratch objects (Zero GC inside render loop)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecForward = new THREE.Vector3();
const _vecRight = new THREE.Vector3();
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();

export const Environment3DPanel: React.FC = () => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);

  const [sceneMode, setSceneMode] = useState<SceneMode>('world');
  const [atmosphere, setAtmosphere] = useState<AtmosphereId>('day');
  const [selectedEntity, setSelectedEntity] = useState<SelectedEntity | null>(null);
  const [speedMultiplier, setSpeedMultiplier] = useState<number>(1);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [audioEnabled, setAudioEnabled] = useState<boolean>(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  // World & Museum search + instant AI exploration card + Atlas Directory
  const [searchText, setSearchText] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [aiBrief, setAiBrief] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [atlasOpen, setAtlasOpen] = useState(false);
  const [atlasTab, setAtlasTab] = useState<'artifacts' | 'landmarks' | 'countries'>('artifacts');
  const [atlasContinent, setAtlasContinent] = useState<'Tous' | ContinentId>('Tous');

  // Mutable refs synchronized with React state so WebGL mounts once
  const sceneModeRef = useRef<SceneMode>(sceneMode);
  const atmosphereRef = useRef<AtmosphereId>(atmosphere);
  const speedRef = useRef<number>(speedMultiplier);

  const cameraActionRef = useRef<{
    nonce: number;
    mode: SceneMode;
    pos: [number, number, number];
    target: [number, number, number];
    highlight?: {lat: number | null; lon: number | null};
  }>({
    nonce: 0,
    mode: 'world',
    pos: [14, 7.5, 16],
    target: [0, 0, 0],
  });

  const monumentTriggerRef = useRef<{
    type: WorldLandmark['modelType'];
    nonce: number;
  }>({type: 'louvre', nonce: 0});

  const audioCtxRef = useRef<{ctx: AudioContext; gain: GainNode} | null>(null);

  useEffect(() => {
    sceneModeRef.current = sceneMode;
  }, [sceneMode]);

  useEffect(() => {
    atmosphereRef.current = atmosphere;
  }, [atmosphere]);

  useEffect(() => {
    speedRef.current = speedMultiplier;
  }, [speedMultiplier]);

  const playChime = useCallback((freq = 528) => {
    const audio = audioCtxRef.current;
    if (!audio || audio.ctx.state !== 'running') return;
    try {
      const now = audio.ctx.currentTime;
      const osc = audio.ctx.createOscillator();
      const gain = audio.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + 0.35);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.055, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
      osc.connect(gain);
      gain.connect(audio.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.7);
    } catch {
      // Ignore audio errors
    }
  }, []);

  const toggleAudio = useCallback(() => {
    setAudioEnabled((prev) => {
      const next = !prev;
      if (next) {
        try {
          if (!audioCtxRef.current) {
            const AudioCtx =
              window.AudioContext ||
              (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
            const ctx = new AudioCtx();
            const bufferSize = ctx.sampleRate * 2;
            const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
            const output = noiseBuffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) {
              output[i] = Math.random() * 2 - 1;
            }
            const whiteNoise = ctx.createBufferSource();
            whiteNoise.buffer = noiseBuffer;
            whiteNoise.loop = true;

            const filter = ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 340;

            const gain = ctx.createGain();
            gain.gain.value = 0.03;

            whiteNoise.connect(filter);
            filter.connect(gain);
            gain.connect(ctx.destination);
            whiteNoise.start(0);
            audioCtxRef.current = {ctx, gain};
          } else {
            void audioCtxRef.current.ctx.resume();
            audioCtxRef.current.gain.gain.setTargetAtTime(0.03, audioCtxRef.current.ctx.currentTime, 0.25);
          }
        } catch {
          return false;
        }
      } else if (audioCtxRef.current) {
        try {
          audioCtxRef.current.gain.gain.setTargetAtTime(0.0001, audioCtxRef.current.ctx.currentTime, 0.2);
        } catch {
          // Ignore
        }
      }
      return next;
    });
  }, []);

  const triggerCameraGoal = useCallback(
    (
      mode: SceneMode,
      pos: [number, number, number],
      target: [number, number, number],
      highlight?: {lat: number | null; lon: number | null},
    ) => {
      setSceneMode(mode);
      cameraActionRef.current = {
        nonce: cameraActionRef.current.nonce + 1,
        mode,
        pos,
        target,
        highlight,
      };
    },
    [],
  );

  const focusCountry = useCallback(
    (country: CountryEntry) => {
      setAiBrief(null);
      setSelectedEntity({type: 'country', item: country});
      const camVec = latLonToVector3(country.lat, country.lon, GLOBE_RADIUS + 8.5, new THREE.Vector3());
      triggerCameraGoal(
        'world',
        [camVec.x, camVec.y, camVec.z],
        [0, 0, 0],
        {lat: country.lat, lon: country.lon},
      );
      playChime(587);
    },
    [playChime, triggerCameraGoal],
  );

  const enterMonumentWorld = useCallback(
    (lm: WorldLandmark) => {
      setAiBrief(null);
      setSelectedEntity({type: 'landmark', item: lm});
      monumentTriggerRef.current = {
        type: lm.modelType,
        nonce: monumentTriggerRef.current.nonce + 1,
      };
      const camPresets: Partial<Record<WorldLandmark['modelType'], [number, number, number]>> = {
        eiffel: [24, 15, 28],
        dubai: [24, 16, 28],
        liberty: [21, 13, 25],
        christ: [21, 13, 25],
      };
      const pos = camPresets[lm.modelType] ?? [19, 11.5, 23];
      triggerCameraGoal('monument', pos, [0, 5.2, 0]);
      playChime(659);
    },
    [playChime, triggerCameraGoal],
  );

  const focusLandmark = useCallback(
    (lm: WorldLandmark) => {
      enterMonumentWorld(lm);
    },
    [enterMonumentWorld],
  );

  const focusArtifact = useCallback(
    (artifact: MuseumArtifact) => {
      setAiBrief(null);
      setSelectedEntity({type: 'artifact', item: artifact});
      const [ax, ay, az] = artifact.position;
      const zOffset = az < 0 ? 4.8 : 4.8;
      triggerCameraGoal(
        'museum',
        [ax, ay + 3.1, az + zOffset],
        [ax, ay + 2.1, az],
      );
      playChime(523);
    },
    [playChime, triggerCameraGoal],
  );

  const switchSceneMode = useCallback(
    (mode: SceneMode) => {
      setAiBrief(null);
      if (mode === 'world') {
        setSelectedEntity(null);
        triggerCameraGoal('world', [14, 7.5, 16], [0, 0, 0], {lat: null, lon: null});
      } else if (mode === 'museum') {
        setSelectedEntity(null);
        triggerCameraGoal('museum', [0, 9.2, 22.5], [0, 1.9, -0.5]);
      } else if (mode === 'monument') {
        enterMonumentWorld(WORLD_LANDMARKS[0]);
      } else {
        setSelectedEntity(null);
        triggerCameraGoal('archipelago', [17, 11.5, 21], [0, 3.2, 0]);
      }
    },
    [enterMonumentWorld, triggerCameraGoal],
  );

  // Instant AI Discovery for ANY country, museum, monument, or object in the world (with offline Atlas fallback)
  const askAiAbout = useCallback(async (topic: string) => {
    const clean = topic.trim();
    if (!clean) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setAiBrief(getOfflineAtlasSummary(clean));
      return;
    }
    setAiLoading(true);
    setAiBrief(null);
    try {
      const res = await fetch('/api/search', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          query: `Présente brièvement en français (3 à 4 phrases maximum, sans titre inutile) : "${clean}" — pays/origine, musées ou objets emblématiques associés.`,
          mode: 'chat',
          thinkingDepth: 'fast',
        }),
      });
      const ct = res.headers.get('content-type') || '';
      if (!res.ok || !ct.includes('text/event-stream')) {
        setAiBrief(getOfflineAtlasSummary(clean));
        return;
      }
      const raw = await res.text();
      let assembled = '';
      for (const line of raw.split('\n')) {
        if (line.startsWith('data: ')) {
          try {
            const parsed = JSON.parse(line.slice(6)) as {text?: string};
            if (parsed.text) assembled += parsed.text;
          } catch {
            // Ignore partial chunk
          }
        }
      }
      const finalText = assembled.trim();
      if (finalText) {
        cacheOnlineAnswer(clean, finalText);
        setAiBrief(finalText);
      } else {
        setAiBrief(getOfflineAtlasSummary(clean));
      }
    } catch {
      setAiBrief(getOfflineAtlasSummary(clean));
    } finally {
      setAiLoading(false);
    }
  }, []);

  // Search matches across ALL 195 countries, 12 world monuments/museums, and 8 3D objects
  const searchSuggestions = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) {
      return {
        countries: WORLD_COUNTRIES.slice(0, 4),
        landmarks: WORLD_LANDMARKS.slice(0, 3),
        artifacts: MUSEUM_ARTIFACTS.slice(0, 3),
      };
    }
    const countries = WORLD_COUNTRIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.capital.toLowerCase().includes(q) ||
        c.museum.toLowerCase().includes(q) ||
        c.treasure.toLowerCase().includes(q) ||
        c.continent.toLowerCase().includes(q),
    ).slice(0, 6);
    const landmarks = WORLD_LANDMARKS.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.country.toLowerCase().includes(q) ||
        l.city.toLowerCase().includes(q),
    ).slice(0, 4);
    const artifacts = MUSEUM_ARTIFACTS.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.museum.toLowerCase().includes(q) ||
        a.country.toLowerCase().includes(q),
    ).slice(0, 4);
    return {countries, landmarks, artifacts};
  }, [searchText]);

  // Keyboard H shortcut to collapse/expand controls dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'h' || e.key === 'H') {
        const activeTag = document.activeElement?.tagName;
        if (activeTag !== 'INPUT' && activeTag !== 'TEXTAREA') {
          setDockCollapsed((prev) => !prev);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        void audioCtxRef.current.ctx.close();
        audioCtxRef.current = null;
      }
    };
  }, []);

  // Main Three.js WebGL Lifecycle (Mounts once, handles World + Museum + Archipelago seamlessly)
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const isSoftwareGl = (() => {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) ?? '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL n’est pas disponible sur cet appareil.');
      return;
    }

    const width = Math.max(mount.clientWidth, 320);
    const height = Math.max(mount.clientHeight, 320);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    mount.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('Contexte 3D interrompu. Rechargez ou basculez d’onglet pour restaurer.');
    };
    const onContextRestored = () => setWebglError(null);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const initAtmo = ATMOSPHERES[atmosphereRef.current];
    scene.background = new THREE.Color(initAtmo.spaceBg);
    const fog = new THREE.FogExp2(initAtmo.spaceBg, 0.0);
    scene.fog = fog;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.2, 280);
    camera.position.set(14, 7.5, 16);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.12;
    controls.minDistance = 10.5;
    controls.maxDistance = 38;
    controls.maxPolarAngle = Math.PI - 0.1;
    controls.minPolarAngle = 0.1;
    controls.update();

    // Shared 3-Point Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(
      initAtmo.hemiSky,
      initAtmo.hemiGround,
      initAtmo.hemiIntensity,
    );
    hemiLight.position.set(0, 40, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(initAtmo.sunColor, initAtmo.sunIntensity);
    keyLight.position.set(...initAtmo.sunPos);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(512, 512);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 110;
    const d = 26;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.95);
    rimLight.position.set(-22, 16, -24);
    scene.add(rimLight);

    const backFillLight = new THREE.DirectionalLight(0xe0f2fe, 0.85);
    backFillLight.position.set(-24, -8, -22);
    scene.add(backFillLight);

    // Procedural Textures
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const stoneTex = createStoneTileTexture(maxAniso);
    const brushedTex = createBrushedMetalTexture(maxAniso);
    const shadowTex = createContactShadowTexture();

    // Scene 1: Planète Monde (195+ Countries + 12 World Landmarks)
    const worldClickables: THREE.Object3D[] = [];
    const worldScene = buildEarthGlobeScene(scene, maxAniso, worldClickables);

    // Scene 2: Musée Universel 3D (8 Composite Museum Objects)
    const museumClickables: THREE.Object3D[] = [];
    const museumScene = buildMuseumHallScene(scene, stoneTex, shadowTex, museumClickables);
    museumScene.rootGroup.visible = false;

    // Scene 2B: Full-Scale Monument Environments (directly enterable from Planet)
    const monumentStage = createMonumentStage(scene, stoneTex, shadowTex);

    // Scene 3: Archipel Nexora 3D
    const archiGroup = new THREE.Group();
    archiGroup.visible = false;
    scene.add(archiGroup);

    const archiClickables: THREE.Object3D[] = [];
    const terrain = createTerrainMesh(isSoftwareGl, maxAniso);
    const ocean = createOceanMesh(isSoftwareGl);
    const observatory = buildObservatory(isSoftwareGl, stoneTex, brushedTex, shadowTex, archiClickables);
    const drone = buildExplorerDrone(archiClickables);
    const turbine = buildWindTurbine(shadowTex, archiClickables);
    const beacon = buildCoastalBeacon(isSoftwareGl, shadowTex, archiClickables);
    const natureGroup = new THREE.Group();
    archiGroup.add(
      terrain,
      ocean.mesh,
      observatory.group,
      drone.group,
      turbine.group,
      beacon.group,
      natureGroup,
    );
    const nature = buildInstancedNature(natureGroup as unknown as THREE.Scene);

    // Sync scene visibility & OrbitControls bounds
    let appliedSceneMode: SceneMode | null = null;
    const applySceneModeConfig = (mode: SceneMode) => {
      worldScene.rootGroup.visible = mode === 'world';
      museumScene.rootGroup.visible = mode === 'museum';
      monumentStage.root.visible = mode === 'monument';
      archiGroup.visible = mode === 'archipelago';

      if (mode === 'world') {
        controls.minDistance = 10.5;
        controls.maxDistance = 38;
        controls.minPolarAngle = 0.1;
        controls.maxPolarAngle = Math.PI - 0.1;
      } else if (mode === 'museum') {
        controls.minDistance = 2.6;
        controls.maxDistance = 28;
        controls.minPolarAngle = 0.15;
        controls.maxPolarAngle = Math.PI * 0.47;
      } else if (mode === 'monument') {
        controls.minDistance = 5.0;
        controls.maxDistance = 48;
        controls.minPolarAngle = 0.12;
        controls.maxPolarAngle = Math.PI * 0.485;
      } else {
        controls.minDistance = 3.2;
        controls.maxDistance = 62;
        controls.minPolarAngle = 0.12;
        controls.maxPolarAngle = Math.PI * 0.485;
      }
    };
    applySceneModeConfig(sceneModeRef.current);

    let transitionActive = false;
    let lastHandledNonce = cameraActionRef.current.nonce;
    const camGoalPos = new THREE.Vector3().copy(camera.position);
    const camGoalTarget = new THREE.Vector3().copy(controls.target);

    const cancelTransition = () => {
      transitionActive = false;
    };
    controls.addEventListener('start', cancelTransition);

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = {x: 0, y: 0};

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = {x: e.clientX, y: e.clientY};
    };

    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moved > 6) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      const mode = sceneModeRef.current;
      const targets =
        mode === 'world'
          ? worldClickables
          : mode === 'museum'
            ? museumClickables
            : archiClickables;

      const hits = raycaster.intersectObjects(targets, false);
      if (hits.length === 0) return;

      const hit = hits[0];
      const ud = hit.object.userData;

      if (mode === 'world') {
        if (ud.kind === 'landmark' && ud.landmarkId) {
          const lm = WORLD_LANDMARKS.find((l) => l.id === ud.landmarkId);
          if (lm) {
            enterMonumentWorld(lm);
          }
        } else if (ud.kind === 'countryPins' && typeof hit.instanceId === 'number') {
          const country = WORLD_COUNTRIES[hit.instanceId];
          if (country) {
            setAiBrief(null);
            setSelectedEntity({type: 'country', item: country});
            worldScene.setHighlightLatLon(country.lat, country.lon);
            latLonToVector3(country.lat, country.lon, GLOBE_RADIUS + 8.5, camGoalPos);
            camGoalTarget.set(0, 0, 0);
            transitionActive = true;
            playChime(587);
          }
        }
      } else if (mode === 'museum' && ud.kind === 'artifact' && ud.artifactId) {
        const artifact = MUSEUM_ARTIFACTS.find((a) => a.id === ud.artifactId);
        if (artifact) {
          setAiBrief(null);
          setSelectedEntity({type: 'artifact', item: artifact});
          const [ax, ay, az] = artifact.position;
          camGoalPos.set(ax, ay + 3.0, az + (az < 0 ? 4.4 : 4.6));
          camGoalTarget.set(ax, ay + 1.8, az);
          transitionActive = true;
          playChime(523);
        }
      } else if (mode === 'archipelago' && ud.stationId) {
        const st = ud.stationId as StationId;
        setAiBrief(null);
        setSelectedEntity({type: 'station', id: st});
        const meta = STATION_METADATA[st];
        const obj =
          st === 'observatory'
            ? observatory.group
            : st === 'drone'
              ? drone.group
              : st === 'turbine'
                ? turbine.group
                : beacon.group;
        camGoalTarget.copy(obj.position).add(meta.focusOffset);
        camGoalPos.copy(obj.position).add(meta.cameraOffset);
        transitionActive = true;
        playChime(528);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const keys: Record<string, boolean> = {};
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      keys[e.code] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(Math.floor(entry.contentRect.width), 200);
        const h = Math.max(Math.floor(entry.contentRect.height), 200);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(mount);

    const clock = new THREE.Clock();
    let elapsedSim = 0;
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    let lastMonumentNonce = 0;

    const tick = () => {
      if (disposed) return;

      const delta = Math.min(clock.getDelta(), 0.1);
      const speed = speedRef.current;
      elapsedSim += delta * speed;

      const currentMode = sceneModeRef.current;
      if (appliedSceneMode !== currentMode) {
        appliedSceneMode = currentMode;
        applySceneModeConfig(currentMode);
      }

      // Load requested full-scale monument stage when triggered
      if (monumentTriggerRef.current.nonce !== lastMonumentNonce) {
        lastMonumentNonce = monumentTriggerRef.current.nonce;
        monumentStage.loadMonument(monumentTriggerRef.current.type);
      }

      // Trigger new scripted camera target when UI button or search picks an item
      if (cameraActionRef.current.nonce !== lastHandledNonce) {
        lastHandledNonce = cameraActionRef.current.nonce;
        camGoalPos.set(...cameraActionRef.current.pos);
        camGoalTarget.set(...cameraActionRef.current.target);
        transitionActive = true;
        if (cameraActionRef.current.highlight) {
          worldScene.setHighlightLatLon(
            cameraActionRef.current.highlight.lat,
            cameraActionRef.current.highlight.lon,
          );
        }
      }

      // Smoothly interpolate scene background, fog, and studio lights
      const targetAtmo = ATMOSPHERES[atmosphereRef.current];
      const lerpAlpha = 1 - Math.exp(-3.5 * delta);
      const targetBgHex =
        currentMode === 'world'
          ? targetAtmo.spaceBg
          : currentMode === 'museum'
            ? targetAtmo.museumBg
            : targetAtmo.sky;
      _colorA.setHex(targetBgHex);
      if (scene.background instanceof THREE.Color) {
        scene.background.lerp(_colorA, lerpAlpha);
      }
      fog.color.lerp(_colorA, lerpAlpha);
      const targetFogDensity =
        currentMode === 'archipelago' || currentMode === 'monument'
          ? targetAtmo.fogDensity * 0.7
          : 0.0;
      fog.density = THREE.MathUtils.damp(fog.density, targetFogDensity, 4.0, delta);

      _colorA.setHex(targetAtmo.sunColor);
      keyLight.color.lerp(_colorA, lerpAlpha);
      keyLight.intensity = THREE.MathUtils.damp(keyLight.intensity, targetAtmo.sunIntensity, 3.5, delta);
      _vecA.set(...targetAtmo.sunPos);
      keyLight.position.lerp(_vecA, lerpAlpha);

      _colorA.setHex(targetAtmo.hemiSky);
      _colorB.setHex(targetAtmo.hemiGround);
      hemiLight.color.lerp(_colorA, lerpAlpha);
      hemiLight.groundColor.lerp(_colorB, lerpAlpha);
      hemiLight.intensity = THREE.MathUtils.damp(hemiLight.intensity, targetAtmo.hemiIntensity, 3.5, delta);

      renderer.toneMappingExposure = THREE.MathUtils.damp(
        renderer.toneMappingExposure,
        targetAtmo.exposure,
        3.5,
        delta,
      );

      // Animate active scene only
      if (currentMode === 'world') {
        worldScene.cloudsMesh.rotation.y += delta * speed * 0.035;
        if (worldScene.highlightRing.visible) {
          const pulseScale = 1 + Math.sin(elapsedSim * 4.5) * 0.14;
          worldScene.highlightRing.scale.setScalar(pulseScale);
        }
      } else if (currentMode === 'museum') {
        museumScene.animatedParts.forEach((part, idx) => {
          part.rotation.y += delta * speed * (idx % 2 === 0 ? 0.45 : -0.35);
        });
      } else if (currentMode === 'monument') {
        monumentStage.animatedParts.forEach((part) => {
          part.rotation.y += delta * speed * 0.85;
        });
      } else {
        _colorA.setHex(targetAtmo.oceanColor);
        ocean.material.color.lerp(_colorA, lerpAlpha);
        ocean.uniforms.uTime.value = elapsedSim;
        nature.starsMat.opacity = THREE.MathUtils.damp(
          nature.starsMat.opacity,
          targetAtmo.starsOpacity,
          3.0,
          delta,
        );
        nature.firefliesMat.opacity = THREE.MathUtils.damp(
          nature.firefliesMat.opacity,
          atmosphereRef.current === 'day' ? 0.15 : 0.72,
          3.0,
          delta,
        );
        observatory.lanternLight.intensity = THREE.MathUtils.damp(
          observatory.lanternLight.intensity,
          targetAtmo.lanternIntensity,
          3.0,
          delta,
        );
        beacon.beaconLight.intensity = THREE.MathUtils.damp(
          beacon.beaconLight.intensity,
          targetAtmo.beaconIntensity,
          3.0,
          delta,
        );

        observatory.ringOuter.rotation.y = elapsedSim * 0.42;
        observatory.ringMiddle.rotation.x = elapsedSim * 0.65;
        observatory.ringInner.rotation.y = -elapsedSim * 0.9;
        observatory.coreMesh.rotation.y = elapsedSim * 0.55;

        const droneT = elapsedSim * 0.38;
        const dx = Math.sin(droneT) * 10.5;
        const dz = Math.sin(droneT * 2) * 5.2 + 1.5;
        const dy = 7.4 + Math.sin(elapsedSim * 1.6) * 0.42;
        const nextDx = Math.sin(droneT + 0.05) * 10.5;
        const nextDz = Math.sin((droneT + 0.05) * 2) * 5.2 + 1.5;
        drone.group.position.set(dx, dy, dz);
        drone.group.rotation.y = Math.atan2(-(nextDz - dz), nextDx - dx);
        drone.group.rotation.z = Math.sin(droneT * 2) * 0.12;
        drone.rotorLeft.rotation.y += delta * speed * 24;
        drone.rotorRight.rotation.y -= delta * speed * 24;

        turbine.rotorGroup.rotation.z -= delta * speed * 1.45;
        beacon.beamPivot.rotation.y += delta * speed * 0.72;
        nature.fireflies.rotation.y = elapsedSim * 0.04;
      }

      // Smooth damped camera preset transitions
      if (transitionActive) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, camGoalPos.x, 7.2, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, camGoalPos.y, 7.2, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, camGoalPos.z, 7.2, delta);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, camGoalTarget.x, 8.0, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, camGoalTarget.y, 8.0, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, camGoalTarget.z, 8.0, delta);

        if (
          camera.position.distanceTo(camGoalPos) < 0.08 &&
          controls.target.distanceTo(camGoalTarget) < 0.08
        ) {
          transitionActive = false;
        }
      }

      // Keyboard WASD / ZQSD / Arrows gentle pan in Museum & Archipelago
      if (currentMode !== 'world') {
        const moveForward =
          (keys['KeyW'] || keys['KeyZ'] || keys['ArrowUp'] ? 1 : 0) -
          (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0);
        const moveSide =
          (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) -
          (keys['KeyA'] || keys['KeyQ'] || keys['ArrowLeft'] ? 1 : 0);
        if (moveForward !== 0 || moveSide !== 0) {
          transitionActive = false;
          camera.getWorldDirection(_vecForward);
          _vecForward.y = 0;
          if (_vecForward.lengthSq() > 0.0001) _vecForward.normalize();
          _vecRight.crossVectors(_vecForward, camera.up).normalize();
          _vecB
            .set(0, 0, 0)
            .addScaledVector(_vecForward, moveForward)
            .addScaledVector(_vecRight, moveSide)
            .normalize()
            .multiplyScalar(delta * 18);
          camera.position.add(_vecB);
          controls.target.add(_vecB);
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', cancelTransition);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      controls.dispose();

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material?.dispose();
          }
        }
      });
      worldScene.disposables.forEach((dItem) => dItem.dispose());
      museumScene.disposables.forEach((dItem) => dItem.dispose());
      monumentStage.dispose();
      nature.disposables.forEach((dItem) => dItem.dispose());
      stoneTex.dispose();
      brushedTex.dispose();
      shadowTex.dispose();
      envTex.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [enterMonumentWorld, playChime]);

  return (
    <section
      aria-label="Environnement 3D Mondial et Musées"
      className="relative w-full h-[calc(100dvh-7.5rem)] md:h-[calc(100dvh-5.5rem)] min-h-[480px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 select-none"
    >
      {/* WebGL Canvas Mount Container */}
      <div ref={canvasMountRef} className="w-full h-full" />

      {/* Graceful WebGL Fallback */}
      {webglError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center p-6 text-center bg-slate-950 text-slate-100">
          <Compass className="w-10 h-10 text-blue-400 mb-3" />
          <h2 className="text-lg font-semibold mb-1">Rendu 3D indisponible</h2>
          <p className="text-sm text-slate-400 max-w-md">{webglError}</p>
        </div>
      )}

      {/* Top-Left Compact Search & Atlas Button & Selected World/Museum/Object Card */}
      <div className="pointer-events-none absolute top-3 left-3 z-10 w-[min(430px,calc(100%-1.5rem))] space-y-2">
        {/* Search Input + Atlas Button over 195 Countries, World Museums & Objects */}
        <div className="pointer-events-auto relative rounded-xl bg-slate-950/92 border border-white/20 shadow-lg">
          <div className="flex items-center gap-2 px-3 py-2">
            <Search className="w-4 h-4 text-slate-300 shrink-0" aria-hidden="true" />
            <input
              type="text"
              value={searchText}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => setSearchText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  if (searchSuggestions.countries[0]) {
                    focusCountry(searchSuggestions.countries[0]);
                    setSearchFocused(false);
                  } else if (searchSuggestions.landmarks[0]) {
                    focusLandmark(searchSuggestions.landmarks[0]);
                    setSearchFocused(false);
                  } else if (searchSuggestions.artifacts[0]) {
                    focusArtifact(searchSuggestions.artifacts[0]);
                    setSearchFocused(false);
                  } else if (searchText.trim()) {
                    void askAiAbout(searchText.trim());
                    setSearchFocused(false);
                  }
                }
              }}
              placeholder="Chercher pays (195), musée, objet…"
              className="w-full bg-transparent text-xs text-white placeholder:text-slate-400 focus:outline-none"
            />
            {searchText && (
              <button
                type="button"
                onClick={() => setSearchText('')}
                aria-label="Effacer la recherche"
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setAtlasOpen((prev) => !prev)}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                atlasOpen
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-blue-600 hover:bg-blue-500 text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              Atlas
            </button>
          </div>

          {/* Search Suggestions Dropdown */}
          {searchFocused && (
            <div className="border-t border-white/10 max-h-64 overflow-y-auto p-1.5 space-y-1 text-xs">
              {searchSuggestions.countries.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  onMouseDown={() => {
                    focusCountry(c);
                    setSearchFocused(false);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-slate-200 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="truncate font-medium">
                    {c.name} · <span className="text-slate-400">{c.capital}</span>
                  </span>
                  <span className="text-[10px] text-sky-400 shrink-0">{c.continent}</span>
                </button>
              ))}
              {searchSuggestions.landmarks.map((lm) => (
                <button
                  key={lm.id}
                  type="button"
                  onMouseDown={() => {
                    focusLandmark(lm);
                    setSearchFocused(false);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-slate-200 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="truncate font-medium">{lm.name}</span>
                  <span className="text-[10px] text-amber-400 shrink-0">{lm.city}</span>
                </button>
              ))}
              {searchSuggestions.artifacts.map((art) => (
                <button
                  key={art.id}
                  type="button"
                  onMouseDown={() => {
                    focusArtifact(art);
                    setSearchFocused(false);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-slate-200 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="truncate font-medium">{art.name}</span>
                  <span className="text-[10px] text-emerald-400 shrink-0">Objet 3D</span>
                </button>
              ))}
              {searchText.trim() && (
                <button
                  type="button"
                  onMouseDown={() => {
                    void askAiAbout(searchText.trim());
                    setSearchFocused(false);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg bg-blue-600/30 hover:bg-blue-600/50 text-blue-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  Explorer « {searchText.trim()} » avec Nexora IA
                </button>
              )}
            </div>
          )}
        </div>

        {/* Crystal-Clear Atlas Directory (All 12 Museum Objects, 12 Monuments & 195 Countries) */}
        {atlasOpen && (
          <div className="pointer-events-auto rounded-xl bg-slate-950/95 border border-white/20 p-3 text-slate-100 shadow-2xl space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 bg-white/8 p-1 rounded-lg text-[11px]">
                <button
                  type="button"
                  onClick={() => setAtlasTab('artifacts')}
                  className={`px-2 py-1 rounded-md font-medium cursor-pointer ${
                    atlasTab === 'artifacts' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Objets ({MUSEUM_ARTIFACTS.length})
                </button>
                <button
                  type="button"
                  onClick={() => setAtlasTab('landmarks')}
                  className={`px-2 py-1 rounded-md font-medium cursor-pointer ${
                    atlasTab === 'landmarks' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Monuments ({WORLD_LANDMARKS.length})
                </button>
                <button
                  type="button"
                  onClick={() => setAtlasTab('countries')}
                  className={`px-2 py-1 rounded-md font-medium cursor-pointer ${
                    atlasTab === 'countries' ? 'bg-blue-500 text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Pays ({WORLD_COUNTRIES.length})
                </button>
              </div>
              <button
                type="button"
                onClick={() => setAtlasOpen(false)}
                aria-label="Fermer l'atlas"
                className="text-slate-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {atlasTab === 'countries' && (
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5 text-[10px]">
                {(['Tous', 'Europe', 'Afrique', 'Amériques', 'Asie', 'Océanie'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setAtlasContinent(c)}
                    className={`px-2 py-0.5 rounded-md whitespace-nowrap cursor-pointer ${
                      atlasContinent === c
                        ? 'bg-sky-500 text-slate-950 font-semibold'
                        : 'bg-white/10 text-slate-300 hover:bg-white/20'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            )}

            <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1 text-xs">
              {atlasTab === 'artifacts' &&
                MUSEUM_ARTIFACTS.map((art) => (
                  <button
                    key={art.id}
                    type="button"
                    onClick={() => {
                      focusArtifact(art);
                      setAtlasOpen(false);
                    }}
                    className="w-full text-left rounded-lg bg-white/8 hover:bg-white/16 border border-white/10 px-2.5 py-2 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white">{art.name}</span>
                      <span className="text-[10px] text-amber-300 shrink-0">{art.country}</span>
                    </div>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      {art.museum} · {art.era}
                    </p>
                  </button>
                ))}

              {atlasTab === 'landmarks' &&
                WORLD_LANDMARKS.map((lm) => (
                  <button
                    key={lm.id}
                    type="button"
                    onClick={() => {
                      enterMonumentWorld(lm);
                      setAtlasOpen(false);
                    }}
                    className="w-full text-left rounded-lg bg-white/8 hover:bg-white/16 border border-white/10 px-2.5 py-2 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white">{lm.name}</span>
                      <span className="text-[10px] text-amber-300 shrink-0">
                        {lm.city} · {lm.country}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 mt-0.5">{lm.description}</p>
                  </button>
                ))}

              {atlasTab === 'countries' &&
                WORLD_COUNTRIES.filter(
                  (c) => atlasContinent === 'Tous' || c.continent === atlasContinent,
                ).map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => {
                      focusCountry(c);
                      setAtlasOpen(false);
                    }}
                    className="w-full text-left rounded-lg bg-white/8 hover:bg-white/16 border border-white/10 px-2.5 py-2 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white">
                        {c.name} <span className="text-slate-400 font-normal">({c.capital})</span>
                      </span>
                      <span className="text-[10px] text-sky-300 shrink-0">{c.continent}</span>
                    </div>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Musée : {c.museum} · Objet : {c.treasure}
                    </p>
                  </button>
                ))}
            </div>
          </div>
        )}

        {/* Selected Item / AI Discovery Info Card */}
        {(selectedEntity || aiBrief || aiLoading) && (
          <div className="pointer-events-auto rounded-xl bg-slate-950/92 border border-white/15 px-3.5 py-2.5 text-slate-100 shadow-lg space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                {selectedEntity?.type === 'country' && (
                  <>
                    <h3 className="text-xs font-semibold text-white truncate">
                      {selectedEntity.item.name} · {selectedEntity.item.capital}
                    </h3>
                    <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                      Musée : {selectedEntity.item.museum} · Objet : {selectedEntity.item.treasure}
                    </p>
                  </>
                )}
                {selectedEntity?.type === 'landmark' && (
                  <>
                    <h3 className="text-xs font-semibold text-white truncate">
                      {selectedEntity.item.name} ({selectedEntity.item.city})
                    </h3>
                    <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                      {selectedEntity.item.description}
                    </p>
                  </>
                )}
                {selectedEntity?.type === 'artifact' && (
                  <>
                    <h3 className="text-xs font-semibold text-white truncate">
                      {selectedEntity.item.name}
                    </h3>
                    <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                      {selectedEntity.item.museum} · {selectedEntity.item.era} — {selectedEntity.item.description}
                    </p>
                  </>
                )}
                {selectedEntity?.type === 'station' && (
                  <>
                    <h3 className="text-xs font-semibold text-white truncate">
                      {STATION_METADATA[selectedEntity.id].title}
                    </h3>
                    <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                      {STATION_METADATA[selectedEntity.id].subtitle}
                    </p>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedEntity(null);
                  setAiBrief(null);
                  if (sceneMode === 'world') {
                    triggerCameraGoal('world', [14, 7.5, 16], [0, 0, 0], {lat: null, lon: null});
                  }
                }}
                aria-label="Fermer la fiche"
                className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {selectedEntity && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {sceneMode === 'monument' && (
                  <button
                    type="button"
                    onClick={() => switchSceneMode('world')}
                    className="inline-flex items-center gap-1 rounded-md bg-amber-500 hover:bg-amber-400 px-2.5 py-1 text-[11px] font-semibold text-slate-950 cursor-pointer"
                  >
                    <ArrowLeft className="w-3 h-3" />
                    Retour à la Planète
                  </button>
                )}
                {selectedEntity.type === 'country' && (() => {
                  const lmMatch = WORLD_LANDMARKS.find(
                    (l) => l.country === selectedEntity.item.name,
                  );
                  return lmMatch ? (
                    <button
                      type="button"
                      onClick={() => enterMonumentWorld(lmMatch)}
                      className="inline-flex items-center gap-1 rounded-md bg-amber-500 hover:bg-amber-400 px-2.5 py-1 text-[11px] font-semibold text-slate-950 cursor-pointer"
                    >
                      <Landmark className="w-3 h-3" />
                      Visiter : {lmMatch.name}
                    </button>
                  ) : null;
                })()}
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={() => {
                    const topic =
                      selectedEntity.type === 'country'
                        ? `${selectedEntity.item.name} (${selectedEntity.item.museum}, ${selectedEntity.item.treasure})`
                        : selectedEntity.type === 'landmark'
                          ? `${selectedEntity.item.name}, ${selectedEntity.item.country}`
                          : selectedEntity.type === 'artifact'
                            ? `${selectedEntity.item.name}, ${selectedEntity.item.museum}`
                            : STATION_METADATA[selectedEntity.id].title;
                    void askAiAbout(topic);
                  }}
                  className="inline-flex items-center gap-1 rounded-md bg-blue-600 hover:bg-blue-500 px-2 py-1 text-[11px] font-medium text-white cursor-pointer disabled:opacity-60"
                >
                  {aiLoading ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Sparkles className="w-3 h-3" />
                  )}
                  En savoir plus (IA)
                </button>
                {selectedEntity.type !== 'artifact' && sceneMode === 'world' && (
                  <button
                    type="button"
                    onClick={() => switchSceneMode('museum')}
                    className="inline-flex items-center gap-1 rounded-md bg-white/10 hover:bg-white/20 px-2 py-1 text-[11px] font-medium text-slate-100 cursor-pointer"
                  >
                    <Building2 className="w-3 h-3" />
                    Musée 3D
                  </button>
                )}
              </div>
            )}

            {aiBrief && (
              <p className="text-[11px] text-slate-200 border-t border-white/10 pt-1.5 leading-relaxed">
                {aiBrief}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Unified Collapsible Bottom Control Dock */}
      <div
        className={`absolute left-1/2 -translate-x-1/2 bottom-3 z-10 w-[min(980px,calc(100%-1.5rem))] transition-transform duration-300 ease-out ${
          dockCollapsed ? 'translate-y-[calc(100%-2.25rem)]' : 'translate-y-0'
        }`}
      >
        <div className="flex justify-center mb-1.5">
          <button
            type="button"
            onClick={() => setDockCollapsed((prev) => !prev)}
            aria-expanded={!dockCollapsed}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950/90 hover:bg-slate-900 border border-white/15 px-3 py-1 text-[11px] font-medium text-slate-200 shadow cursor-pointer"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                Afficher les contrôles (H)
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                Masquer (H)
              </>
            )}
          </button>
        </div>

        <div className="rounded-xl bg-slate-950/92 border border-white/15 px-3 py-2 text-slate-100 shadow-2xl space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* 3D Environment Selector */}
            <div className="flex items-center gap-1 bg-white/8 p-1 rounded-lg overflow-x-auto max-w-full">
              <button
                type="button"
                onClick={() => switchSceneMode('world')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  sceneMode === 'world'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                <Globe2 className="w-3.5 h-3.5" />
                Planète (195 pays)
              </button>
              <button
                type="button"
                onClick={() => switchSceneMode('monument')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  sceneMode === 'monument'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                <Landmark className="w-3.5 h-3.5" />
                Monuments 3D
              </button>
              <button
                type="button"
                onClick={() => switchSceneMode('museum')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  sceneMode === 'museum'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                Musée 3D (Objets)
              </button>
              <button
                type="button"
                onClick={() => switchSceneMode('archipelago')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  sceneMode === 'archipelago'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                <Mountain className="w-3.5 h-3.5" />
                Archipel
              </button>
            </div>

            {/* Atmosphere & Speed & Audio */}
            <div className="flex items-center gap-1.5">
              <div className="flex items-center gap-1 bg-white/8 p-1 rounded-lg">
                {(['day', 'sunset', 'night'] as AtmosphereId[]).map((id) => {
                  const Icon = id === 'day' ? Sun : id === 'sunset' ? Sunset : Moon;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setAtmosphere(id)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                        atmosphere === id
                          ? 'bg-white text-slate-950'
                          : 'text-slate-300 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{ATMOSPHERES[id].label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setSpeedMultiplier((prev) => (prev === 0 ? 1 : prev === 1 ? 2 : 0))}
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-xs font-medium text-slate-100 whitespace-nowrap shrink-0 min-h-[32px] cursor-pointer"
              >
                {speedMultiplier === 0 ? (
                  <Play className="w-3.5 h-3.5" />
                ) : (
                  <Pause className="w-3.5 h-3.5" />
                )}
                {speedMultiplier === 0 ? 'Pause' : `${speedMultiplier}x`}
              </button>

              <button
                type="button"
                onClick={toggleAudio}
                aria-label={audioEnabled ? 'Couper le son' : 'Activer le son'}
                className={`inline-flex items-center justify-center rounded-lg p-1.5 min-h-[32px] min-w-[32px] cursor-pointer ${
                  audioEnabled ? 'bg-blue-600 text-white' : 'bg-white/10 text-slate-300 hover:text-white'
                }`}
              >
                {audioEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* Context-Aware Quick Jump Bar */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-[11px]">
            {sceneMode === 'world' && (
              <>
                <button
                  type="button"
                  onClick={() => switchSceneMode('world')}
                  className="inline-flex items-center gap-1 rounded-md bg-white/10 hover:bg-white/20 px-2 py-1 text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Vue globale
                </button>
                {(Object.keys(CONTINENT_COORDS) as ContinentId[]).map((cont) => (
                  <button
                    key={cont}
                    type="button"
                    onClick={() => {
                      const {lat, lon} = CONTINENT_COORDS[cont];
                      const cam = latLonToVector3(lat, lon, GLOBE_RADIUS + 12.5, new THREE.Vector3());
                      triggerCameraGoal('world', [cam.x, cam.y, cam.z], [0, 0, 0], {lat: null, lon: null});
                    }}
                    className="rounded-md bg-white/8 hover:bg-white/18 px-2 py-1 text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {cont}
                  </button>
                ))}
                {WORLD_LANDMARKS.map((lm) => (
                  <button
                    key={lm.id}
                    type="button"
                    onClick={() => enterMonumentWorld(lm)}
                    className="rounded-md bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 px-2 py-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {lm.name}
                  </button>
                ))}
              </>
            )}

            {sceneMode === 'monument' && (
              <>
                <button
                  type="button"
                  onClick={() => switchSceneMode('world')}
                  className="inline-flex items-center gap-1 rounded-md bg-blue-600/80 hover:bg-blue-500 px-2.5 py-1 text-white font-medium whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="w-3 h-3" />
                  Planète
                </button>
                {WORLD_LANDMARKS.map((lm) => {
                  const isActive =
                    selectedEntity?.type === 'landmark' && selectedEntity.item.id === lm.id;
                  return (
                    <button
                      key={lm.id}
                      type="button"
                      onClick={() => enterMonumentWorld(lm)}
                      className={`rounded-md px-2 py-1 whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-amber-500 text-slate-950 font-semibold'
                          : 'bg-white/8 hover:bg-white/18 text-slate-200'
                      }`}
                    >
                      {lm.name}
                    </button>
                  );
                })}
              </>
            )}

            {sceneMode === 'museum' && (
              <>
                <button
                  type="button"
                  onClick={() => switchSceneMode('museum')}
                  className="inline-flex items-center gap-1 rounded-md bg-white/10 hover:bg-white/20 px-2 py-1 text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Galerie complète
                </button>
                {MUSEUM_ARTIFACTS.map((art) => (
                  <button
                    key={art.id}
                    type="button"
                    onClick={() => focusArtifact(art)}
                    className="rounded-md bg-white/8 hover:bg-white/18 px-2 py-1 text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {art.name}
                  </button>
                ))}
              </>
            )}

            {sceneMode === 'archipelago' && (
              <>
                <button
                  type="button"
                  onClick={() => switchSceneMode('archipelago')}
                  className="inline-flex items-center gap-1 rounded-md bg-white/10 hover:bg-white/20 px-2 py-1 text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Vue libre
                </button>
                {(Object.keys(STATION_METADATA) as StationId[]).map((stId) => (
                  <button
                    key={stId}
                    type="button"
                    onClick={() => {
                      const coords: Record<StationId, {p: [number, number, number]; t: [number, number, number]}> = {
                        observatory: {p: [7.5, 6.8, 9.5], t: [0, 4.1, 0]},
                        drone: {p: [8, 9.5, 11], t: [0, 7.2, 1.5]},
                        turbine: {p: [-4, 10.5, -3], t: [-12.5, 8.2, -13.5]},
                        beacon: {p: [25, 8.5, 3.5], t: [18, 5.5, -5]},
                      };
                      setSelectedEntity({type: 'station', id: stId});
                      triggerCameraGoal('archipelago', coords[stId].p, coords[stId].t);
                    }}
                    className="rounded-md bg-white/8 hover:bg-white/18 px-2 py-1 text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {STATION_METADATA[stId].title}
                  </button>
                ))}
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
