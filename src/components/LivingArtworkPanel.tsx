import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  BatteryCharging,
  BookOpen,
  Clock,
  Compass,
  Eraser,
  Eye,
  Lock,
  Moon,
  Paintbrush,
  RotateCcw,
  Sparkles,
  Sun,
  Unlock,
  Undo2,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {useOnlineStatus} from '../hooks/useOnlineStatus';

type FaceId = 'apparent' | 'hidden1' | 'hidden2';
type ModeId = 'explore' | 'create';
type ConditionChoice1 = 'night_or_dark' | 'night_only' | 'dark_only';
type ConditionChoice2 = 'offline_or_still' | 'offline_only' | 'battery_low';
type CanvasStyle = 'living_world' | 'blank_studio';

interface Stroke {
  points: Array<{x: number; y: number}>;
  color: string;
  size: number;
}

interface ArtworkConfig {
  title: string;
  canvasStyle: CanvasStyle;
  trigger1: ConditionChoice1;
  trigger2: ConditionChoice2;
  stories: Record<FaceId, string>;
  faceTitles: Record<FaceId, string>;
  strokes: Record<FaceId, Stroke[]>;
}

interface BatteryInfo {
  supported: boolean;
  level: number | null;
  charging: boolean;
}

interface StarNode {
  id: number;
  x: number;
  y: number;
  label: string;
}

interface FloatingSeed {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
}

const STORAGE_KEY = 'nexora_living_artwork_v1';
const CANVAS_W = 960;
const CANVAS_H = 560;
const STILLNESS_THRESHOLD = 5;

const STAR_NODES: StarNode[] = [
  {id: 0, x: 210, y: 150, label: 'Alpha'},
  {id: 1, x: 350, y: 95, label: 'Lyra'},
  {id: 2, x: 485, y: 140, label: 'Orion'},
  {id: 3, x: 635, y: 88, label: 'Vega'},
  {id: 4, x: 760, y: 165, label: 'Sirius'},
  {id: 5, x: 525, y: 235, label: 'Nadir'},
];

const PHOENIX_RUNES = [
  {id: 0, angle: -Math.PI / 2, note: 523.25, label: 'Do'},
  {id: 1, angle: -Math.PI / 2 + (Math.PI * 2) / 5, note: 659.25, label: 'Mi'},
  {id: 2, angle: -Math.PI / 2 + (Math.PI * 4) / 5, note: 783.99, label: 'Sol'},
  {id: 3, angle: -Math.PI / 2 + (Math.PI * 6) / 5, note: 987.77, label: 'Si'},
  {id: 4, angle: -Math.PI / 2 + (Math.PI * 8) / 5, note: 1174.66, label: 'Ré'},
];

const BRUSH_COLORS = [
  {id: 'gold', value: '#f59e0b', label: 'Or'},
  {id: 'cyan', value: '#22d3ee', label: 'Cyan'},
  {id: 'emerald', value: '#10b981', label: 'Émeraude'},
  {id: 'violet', value: '#a855f7', label: 'Violet'},
  {id: 'rose', value: '#f43f5e', label: 'Corail'},
  {id: 'white', value: '#f8fafc', label: 'Blanc'},
  {id: 'ink', value: '#0f172a', label: 'Encre'},
];

const DEFAULT_CONFIG: ArtworkConfig = {
  title: 'Le Sanctuaire d’Aethel',
  canvasStyle: 'living_world',
  trigger1: 'night_or_dark',
  trigger2: 'offline_or_still',
  faceTitles: {
    apparent: 'Visage Apparent · Le Jardin de Midi',
    hidden1: 'Visage Caché I · L’Éclipse des Constellations',
    hidden2: 'Visage Caché II · Le Sanctuaire du Silence',
  },
  stories: {
    apparent:
      'Sous la lumière du jour, la colline semble paisible et ordinaire. Touche les graines de lumière pour réveiller ses premiers murmures.',
    hidden1:
      'Lorsque la nuit ou l’ombre descend sur le monde réel, le lac retourne le ciel et dévoile une cité engloutie. Relie les 6 étoiles pour tracer le sceau céleste.',
    hidden2:
      'Quand le réseau s’efface ou que tout devient immobile, l’agitation disparaît. Le Phénix du silence s’élève : touche les 5 runes pour accorder son chant.',
  },
  strokes: {
    apparent: [],
    hidden1: [],
    hidden2: [],
  },
};

function loadSavedConfig(): ArtworkConfig {
  if (typeof window === 'undefined') return DEFAULT_CONFIG;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<ArtworkConfig>;
    return {
      ...DEFAULT_CONFIG,
      ...parsed,
      stories: {...DEFAULT_CONFIG.stories, ...(parsed.stories ?? {})},
      faceTitles: {...DEFAULT_CONFIG.faceTitles, ...(parsed.faceTitles ?? {})},
      strokes: {
        apparent: Array.isArray(parsed.strokes?.apparent) ? parsed.strokes.apparent : [],
        hidden1: Array.isArray(parsed.strokes?.hidden1) ? parsed.strokes.hidden1 : [],
        hidden2: Array.isArray(parsed.strokes?.hidden2) ? parsed.strokes.hidden2 : [],
      },
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function playSoftChime(freq: number, enabled: boolean, audioCtxRef: React.MutableRefObject<AudioContext | null>) {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const Ctx = window.AudioContext || (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new Ctx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.09, ctx.currentTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.55);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.58);
  } catch {
    // Audio playback unavailable
  }
}

export const LivingArtworkPanel: React.FC = () => {
  const isOnline = useOnlineStatus();
  const [config, setConfig] = useState<ArtworkConfig>(loadSavedConfig);
  const [mode, setMode] = useState<ModeId>('explore');
  const [previewOverride, setPreviewOverride] = useState<'auto' | FaceId>('auto');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  // Real-world sensors
  const [now, setNow] = useState<Date>(() => new Date());
  const [isDarkTheme, setIsDarkTheme] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false,
  );
  const [stillnessSeconds, setStillnessSeconds] = useState<number>(0);
  const [battery, setBattery] = useState<BatteryInfo>({
    supported: false,
    level: null,
    charging: false,
  });

  // Mini-game interactive states
  const [seedChimes, setSeedChimes] = useState<number>(0);
  const [connectedStars, setConnectedStars] = useState<number[]>([]);
  const [litRunes, setLitRunes] = useState<number[]>([]);

  // Creator brush state
  const [brushColor, setBrushColor] = useState<string>('#f59e0b');
  const [brushSize, setBrushSize] = useState<number>(6);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const isDrawingRef = useRef<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rippleEffectsRef = useRef<Array<{x: number; y: number; r: number; alpha: number; color: string}>>([]);
  const seedsRef = useRef<FloatingSeed[]>(
    Array.from({length: 9}, (_, i) => ({
      x: 110 + i * 92,
      y: 130 + ((i * 53) % 190),
      vx: (i % 2 === 0 ? 1 : -1) * (0.28 + (i % 3) * 0.12),
      vy: Math.sin(i) * 0.22,
      r: 7 + (i % 3) * 2.5,
      phase: i * 0.85,
    })),
  );

  // Persist user customizations offline
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage quota errors
    }
  }, [config]);

  // Real clock tick & stillness timer
  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(new Date());
      setStillnessSeconds((prev) => Math.min(prev + 1, 99));
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  // Track user movement to measure real stillness / silence
  useEffect(() => {
    const resetStillness = () => setStillnessSeconds(0);
    window.addEventListener('pointerdown', resetStillness, {passive: true});
    window.addEventListener('keydown', resetStillness, {passive: true});
    window.addEventListener('wheel', resetStillness, {passive: true});
    window.addEventListener('touchstart', resetStillness, {passive: true});
    return () => {
      window.removeEventListener('pointerdown', resetStillness);
      window.removeEventListener('keydown', resetStillness);
      window.removeEventListener('wheel', resetStillness);
      window.removeEventListener('touchstart', resetStillness);
    };
  }, []);

  // Watch Nexora dark/light theme class
  useEffect(() => {
    const target = document.documentElement;
    const updateDark = () => setIsDarkTheme(target.classList.contains('dark'));
    updateDark();
    const observer = new MutationObserver(updateDark);
    observer.observe(target, {attributes: true, attributeFilter: ['class']});
    return () => observer.disconnect();
  }, []);

  // Real Battery API if supported by browser
  useEffect(() => {
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<{
        level: number;
        charging: boolean;
        addEventListener: (ev: string, fn: () => void) => void;
        removeEventListener: (ev: string, fn: () => void) => void;
      }>;
    };
    if (!nav.getBattery) return;
    let mounted = true;
    let batRef: Awaited<ReturnType<NonNullable<typeof nav.getBattery>>> | null = null;
    const syncBattery = () => {
      if (!mounted || !batRef) return;
      setBattery({
        supported: true,
        level: Math.round(batRef.level * 100),
        charging: batRef.charging,
      });
    };
    nav.getBattery().then((bat) => {
      if (!mounted) return;
      batRef = bat;
      syncBattery();
      bat.addEventListener('levelchange', syncBattery);
      bat.addEventListener('chargingchange', syncBattery);
    }).catch(() => {
      // Ignore if rejected
    });
    return () => {
      mounted = false;
      if (batRef) {
        batRef.removeEventListener('levelchange', syncBattery);
        batRef.removeEventListener('chargingchange', syncBattery);
      }
    };
  }, []);

  // Evaluate real-world conditions
  const hour = now.getHours();
  const isNightHour = hour >= 20 || hour < 6;
  const isStillnessReached = stillnessSeconds >= STILLNESS_THRESHOLD;
  const isBatteryTrigger = battery.supported && ((battery.level !== null && battery.level <= 25) || battery.charging);

  const realHidden1Unlocked = useMemo(() => {
    if (config.trigger1 === 'night_only') return isNightHour;
    if (config.trigger1 === 'dark_only') return isDarkTheme;
    return isNightHour || isDarkTheme;
  }, [config.trigger1, isNightHour, isDarkTheme]);

  const realHidden2Unlocked = useMemo(() => {
    if (config.trigger2 === 'offline_only') return !isOnline;
    if (config.trigger2 === 'battery_low') return isBatteryTrigger;
    return !isOnline || isStillnessReached || isBatteryTrigger;
  }, [config.trigger2, isOnline, isStillnessReached, isBatteryTrigger]);

  const realActiveFace: FaceId = realHidden2Unlocked
    ? 'hidden2'
    : realHidden1Unlocked
      ? 'hidden1'
      : 'apparent';

  const activeFace: FaceId = previewOverride === 'auto' ? realActiveFace : previewOverride;

  const formattedClock = useMemo(() => {
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  }, [now]);

  // Draw strokes helper
  const drawUserStrokes = useCallback((ctx: CanvasRenderingContext2D, strokes: Stroke[], active: Stroke | null) => {
    const list = active ? [...strokes, active] : strokes;
    for (const stroke of list) {
      if (stroke.points.length === 0) continue;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.size;
      ctx.beginPath();
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      for (let i = 1; i < stroke.points.length; i++) {
        ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
      }
      if (stroke.points.length === 1) {
        ctx.lineTo(stroke.points[0].x + 0.01, stroke.points[0].y + 0.01);
      }
      ctx.stroke();
      ctx.restore();
    }
  }, []);

  // Main Canvas Animation Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const render = (timeMs: number) => {
      const t = timeMs * 0.001;
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

      if (config.canvasStyle === 'blank_studio') {
        // Pure paper/midnight/sanctuary canvas for custom drawings
        if (activeFace === 'apparent') {
          ctx.fillStyle = '#fffdf7';
          ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
          ctx.lineWidth = 1;
          for (let gx = 40; gx < CANVAS_W; gx += 40) {
            ctx.beginPath();
            ctx.moveTo(gx, 0);
            ctx.lineTo(gx, CANVAS_H);
            ctx.stroke();
          }
          for (let gy = 40; gy < CANVAS_H; gy += 40) {
            ctx.beginPath();
            ctx.moveTo(0, gy);
            ctx.lineTo(CANVAS_W, gy);
            ctx.stroke();
          }
        } else if (activeFace === 'hidden1') {
          const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
          grad.addColorStop(0, '#090d24');
          grad.addColorStop(1, '#111b3d');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        } else {
          const grad = ctx.createRadialGradient(CANVAS_W / 2, CANVAS_H / 2, 40, CANVAS_W / 2, CANVAS_H / 2, 520);
          grad.addColorStop(0, '#082f28');
          grad.addColorStop(1, '#041214');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        }
      } else if (activeFace === 'apparent') {
        // VISAGE APPARENT : Le Jardin de Midi
        const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H * 0.72);
        sky.addColorStop(0, '#bae6fd');
        sky.addColorStop(0.55, '#fef3c7');
        sky.addColorStop(1, '#fde68a');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        // Radiant Sun
        const sunX = 760;
        const sunY = 112;
        const sunGlow = ctx.createRadialGradient(sunX, sunY, 18, sunX, sunY, 130);
        sunGlow.addColorStop(0, 'rgba(251, 191, 36, 0.95)');
        sunGlow.addColorStop(0.45, 'rgba(251, 191, 36, 0.32)');
        sunGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = sunGlow;
        ctx.beginPath();
        ctx.arc(sunX, sunY, 130, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
        ctx.fill();

        // Distant Hills
        ctx.fillStyle = '#86efac';
        ctx.beginPath();
        ctx.moveTo(0, 390);
        ctx.quadraticCurveTo(220, 305, 480, 365);
        ctx.quadraticCurveTo(730, 420, CANVAS_W, 330);
        ctx.lineTo(CANVAS_W, CANVAS_H);
        ctx.lineTo(0, CANVAS_H);
        ctx.closePath();
        ctx.fill();

        // Foreground Hill
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.moveTo(0, 420);
        ctx.quadraticCurveTo(290, 355, 580, 405);
        ctx.quadraticCurveTo(790, 440, CANVAS_W, 390);
        ctx.lineTo(CANVAS_W, CANVAS_H);
        ctx.lineTo(0, CANVAS_H);
        ctx.closePath();
        ctx.fill();

        // Calm River
        const river = ctx.createLinearGradient(0, 430, 0, CANVAS_H);
        river.addColorStop(0, '#38bdf8');
        river.addColorStop(1, '#0284c7');
        ctx.fillStyle = river;
        ctx.beginPath();
        ctx.moveTo(0, 452);
        ctx.quadraticCurveTo(480, 430 + Math.sin(t * 1.3) * 4, CANVAS_W, 456);
        ctx.lineTo(CANVAS_W, CANVAS_H);
        ctx.lineTo(0, CANVAS_H);
        ctx.closePath();
        ctx.fill();

        // Sacred Tree (Daytime)
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.moveTo(458, 412);
        ctx.quadraticCurveTo(468, 325, 454, 245);
        ctx.lineTo(484, 245);
        ctx.quadraticCurveTo(476, 325, 496, 412);
        ctx.closePath();
        ctx.fill();

        const canopies = [
          {x: 472, y: 215, r: 68, c: '#16a34a'},
          {x: 422, y: 242, r: 48, c: '#22c55e'},
          {x: 522, y: 240, r: 50, c: '#15803d'},
          {x: 472, y: 185, r: 45, c: '#4ade80'},
        ];
        for (const leaf of canopies) {
          ctx.fillStyle = leaf.c;
          ctx.beginPath();
          ctx.arc(leaf.x + Math.sin(t * 1.4 + leaf.x) * 2, leaf.y, leaf.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Interactive Floating Golden Seeds
        for (const seed of seedsRef.current) {
          seed.x += seed.vx;
          seed.y += seed.vy + Math.sin(t * 1.8 + seed.phase) * 0.25;
          if (seed.x < 45) seed.x = CANVAS_W - 45;
          if (seed.x > CANVAS_W - 45) seed.x = 45;
          if (seed.y < 60) seed.y = 330;
          if (seed.y > 350) seed.y = 65;

          const glow = ctx.createRadialGradient(seed.x, seed.y, 1, seed.x, seed.y, seed.r * 2.4);
          glow.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
          glow.addColorStop(0.4, 'rgba(245, 158, 11, 0.75)');
          glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(seed.x, seed.y, seed.r * 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (activeFace === 'hidden1') {
        // VISAGE CACHÉ I : L'Éclipse des Constellations
        const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
        sky.addColorStop(0, '#040615');
        sky.addColorStop(0.62, '#0f172a');
        sky.addColorStop(1, '#1e1b4b');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        // Background Twinkling Stars
        for (let i = 0; i < 65; i++) {
          const sx = ((i * 173) % (CANVAS_W - 40)) + 20;
          const sy = ((i * 97) % 360) + 15;
          const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2 + i));
          ctx.fillStyle = `rgba(224, 242, 254, ${alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(sx, sy, (i % 3) * 0.7 + 0.8, 0, Math.PI * 2);
          ctx.fill();
        }

        // Crescent Eclipse Moon
        ctx.save();
        const moonGlow = ctx.createRadialGradient(760, 112, 16, 760, 112, 115);
        moonGlow.addColorStop(0, 'rgba(34, 211, 238, 0.45)');
        moonGlow.addColorStop(1, 'rgba(34, 211, 238, 0)');
        ctx.fillStyle = moonGlow;
        ctx.beginPath();
        ctx.arc(760, 112, 115, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(760, 112, 32, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#070b22';
        ctx.beginPath();
        ctx.arc(772, 104, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Dark Silhouette Hills
        ctx.fillStyle = '#0b1126';
        ctx.beginPath();
        ctx.moveTo(0, 405);
        ctx.quadraticCurveTo(300, 355, 580, 400);
        ctx.quadraticCurveTo(790, 435, CANVAS_W, 385);
        ctx.lineTo(CANVAS_W, 445);
        ctx.lineTo(0, 445);
        ctx.closePath();
        ctx.fill();

        // Glowing Tree Silhouette
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(472, 412);
        ctx.lineTo(472, 260);
        ctx.moveTo(472, 300);
        ctx.lineTo(426, 248);
        ctx.moveTo(472, 288);
        ctx.lineTo(520, 242);
        ctx.stroke();

        // Submerged Golden City Reflected in the Lake (Bottom 125px)
        const lakeGrad = ctx.createLinearGradient(0, 442, 0, CANVAS_H);
        lakeGrad.addColorStop(0, '#09112b');
        lakeGrad.addColorStop(1, '#020617');
        ctx.fillStyle = lakeGrad;
        ctx.fillRect(0, 442, CANVAS_W, CANVAS_H - 442);

        const spires = [180, 240, 295, 390, 472, 550, 645, 725, 790];
        ctx.save();
        for (let i = 0; i < spires.length; i++) {
          const sx = spires[i];
          const h = 36 + ((i * 23) % 52);
          ctx.fillStyle = `rgba(251, 191, 36, ${0.32 + 0.14 * Math.sin(t * 2 + i)})`;
          ctx.fillRect(sx - 10, 446, 20, h);
          ctx.beginPath();
          ctx.moveTo(sx - 12, 446 + h);
          ctx.lineTo(sx, 446 + h + 18);
          ctx.lineTo(sx + 12, 446 + h);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // Constellation Connections
        if (connectedStars.length > 1) {
          ctx.save();
          ctx.strokeStyle = connectedStars.length === STAR_NODES.length ? '#fbbf24' : '#38bdf8';
          ctx.lineWidth = 2.8;
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          const first = STAR_NODES[connectedStars[0]];
          ctx.moveTo(first.x, first.y);
          for (let i = 1; i < connectedStars.length; i++) {
            const node = STAR_NODES[connectedStars[i]];
            ctx.lineTo(node.x, node.y);
          }
          if (connectedStars.length === STAR_NODES.length) {
            ctx.closePath();
          }
          ctx.stroke();
          ctx.restore();
        }

        // Interactive Star Nodes
        for (const node of STAR_NODES) {
          const isLit = connectedStars.includes(node.id);
          const pulse = 1 + 0.14 * Math.sin(t * 3 + node.id);
          const starGlow = ctx.createRadialGradient(node.x, node.y, 2, node.x, node.y, isLit ? 32 : 22);
          starGlow.addColorStop(0, isLit ? '#fde68a' : '#e0f2fe');
          starGlow.addColorStop(0.5, isLit ? 'rgba(251, 191, 36, 0.6)' : 'rgba(56, 189, 248, 0.38)');
          starGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = starGlow;
          ctx.beginPath();
          ctx.arc(node.x, node.y, (isLit ? 32 : 22) * pulse, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = isLit ? '#fbbf24' : '#ffffff';
          ctx.beginPath();
          ctx.arc(node.x, node.y, isLit ? 7 : 5, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
          ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(node.label, node.x, node.y - 16);
        }
      } else {
        // VISAGE CACHÉ II : Le Sanctuaire du Silence
        const bg = ctx.createRadialGradient(CANVAS_W / 2, 250, 30, CANVAS_W / 2, 260, 560);
        bg.addColorStop(0, '#0f3d33');
        bg.addColorStop(0.55, '#071f1d');
        bg.addColorStop(1, '#030b0d');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        // Sacred Rotating Geometry Mandala
        const cx = CANVAS_W / 2;
        const cy = 250;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(t * 0.14);
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.25)';
        ctx.lineWidth = 1.5;
        for (const radius of [95, 145, 195]) {
          ctx.beginPath();
          ctx.arc(0, 0, radius, 0, Math.PI * 2);
          ctx.stroke();
        }
        for (let k = 0; k < 12; k++) {
          const ang = (k * Math.PI) / 6;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * 95, Math.sin(ang) * 95);
          ctx.lineTo(Math.cos(ang) * 195, Math.sin(ang) * 195);
          ctx.stroke();
        }
        ctx.restore();

        // Geometric Rising Phoenix
        ctx.save();
        ctx.translate(cx, cy + Math.sin(t * 1.8) * 6);
        const wingBeat = Math.sin(t * 2.2) * 10;
        const phoenixColor = litRunes.length === PHOENIX_RUNES.length ? '#fbbf24' : '#34d399';
        ctx.strokeStyle = phoenixColor;
        ctx.fillStyle = litRunes.length === PHOENIX_RUNES.length ? 'rgba(251, 191, 36, 0.25)' : 'rgba(16, 185, 129, 0.18)';
        ctx.lineWidth = 2.5;

        // Left Wing
        ctx.beginPath();
        ctx.moveTo(0, 10);
        ctx.lineTo(-105, -38 - wingBeat);
        ctx.lineTo(-65, 22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Right Wing
        ctx.beginPath();
        ctx.moveTo(0, 10);
        ctx.lineTo(105, -38 - wingBeat);
        ctx.lineTo(65, 22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Core Body & Crown
        ctx.beginPath();
        ctx.moveTo(0, -52);
        ctx.lineTo(18, 12);
        ctx.lineTo(0, 62);
        ctx.lineTo(-18, 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // 5 Orbiting Harmonic Runes
        for (const rune of PHOENIX_RUNES) {
          const rx = cx + Math.cos(rune.angle) * 172;
          const ry = cy + Math.sin(rune.angle) * 172;
          const isLit = litRunes.includes(rune.id);

          const runeGlow = ctx.createRadialGradient(rx, ry, 2, rx, ry, 28);
          runeGlow.addColorStop(0, isLit ? '#fde68a' : '#6ee7b7');
          runeGlow.addColorStop(0.5, isLit ? 'rgba(251, 191, 36, 0.55)' : 'rgba(16, 185, 129, 0.28)');
          runeGlow.addColorStop(1, 'rgba(16, 185, 129, 0)');
          ctx.fillStyle = runeGlow;
          ctx.beginPath();
          ctx.arc(rx, ry, 28, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = isLit ? '#fbbf24' : '#064e3b';
          ctx.strokeStyle = isLit ? '#fef3c7' : '#34d399';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(rx, ry, 16, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = isLit ? '#0f172a' : '#ecfdf5';
          ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(rune.label, rx, ry);
        }
      }

      // Draw custom strokes belonging exclusively to this face!
      drawUserStrokes(ctx, config.strokes[activeFace], activeStrokeRef.current);

      // Draw ripple feedback from clicks
      const nextRipples: typeof rippleEffectsRef.current = [];
      for (const rp of rippleEffectsRef.current) {
        rp.r += 2.2;
        rp.alpha *= 0.94;
        if (rp.alpha > 0.04) {
          ctx.save();
          ctx.strokeStyle = rp.color;
          ctx.globalAlpha = rp.alpha;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          nextRipples.push(rp);
        }
      }
      rippleEffectsRef.current = nextRipples;

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [activeFace, config.canvasStyle, config.strokes, connectedStars, litRunes, drawUserStrokes]);

  const toCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H,
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = toCanvasCoords(e);
    setStillnessSeconds(0);

    if (mode === 'create') {
      isDrawingRef.current = true;
      activeStrokeRef.current = {
        points: [pt],
        color: brushColor,
        size: brushSize,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    // Explore / Mini-game interactions per face
    if (activeFace === 'apparent') {
      let hit = false;
      for (const seed of seedsRef.current) {
        const d = Math.hypot(seed.x - pt.x, seed.y - pt.y);
        if (d < seed.r * 3.4) {
          hit = true;
          seed.vy = -1.8;
          seed.vx = (Math.random() - 0.5) * 1.8;
          rippleEffectsRef.current.push({x: seed.x, y: seed.y, r: 8, alpha: 0.9, color: '#f59e0b'});
          playSoftChime(440 + (seedChimes % 5) * 80, soundEnabled, audioCtxRef);
          setSeedChimes((c) => c + 1);
          break;
        }
      }
      if (!hit) {
        rippleEffectsRef.current.push({x: pt.x, y: pt.y, r: 6, alpha: 0.6, color: '#38bdf8'});
      }
    } else if (activeFace === 'hidden1') {
      for (const node of STAR_NODES) {
        if (Math.hypot(node.x - pt.x, node.y - pt.y) < 34) {
          if (!connectedStars.includes(node.id)) {
            const next = [...connectedStars, node.id];
            setConnectedStars(next);
            playSoftChime(523.25 + node.id * 90, soundEnabled, audioCtxRef);
            rippleEffectsRef.current.push({x: node.x, y: node.y, r: 10, alpha: 0.95, color: '#38bdf8'});
          }
          break;
        }
      }
    } else if (activeFace === 'hidden2') {
      const cx = CANVAS_W / 2;
      const cy = 250;
      for (const rune of PHOENIX_RUNES) {
        const rx = cx + Math.cos(rune.angle) * 172;
        const ry = cy + Math.sin(rune.angle) * 172;
        if (Math.hypot(rx - pt.x, ry - pt.y) < 34) {
          playSoftChime(rune.note, soundEnabled, audioCtxRef);
          rippleEffectsRef.current.push({x: rx, y: ry, r: 10, alpha: 0.95, color: '#fbbf24'});
          setLitRunes((prev) => (prev.includes(rune.id) ? prev : [...prev, rune.id]));
          break;
        }
      }
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (mode !== 'create' || !isDrawingRef.current || !activeStrokeRef.current) return;
    const pt = toCanvasCoords(e);
    activeStrokeRef.current.points.push(pt);
  };

  const finishStroke = () => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    isDrawingRef.current = false;
    setConfig((prev) => ({
      ...prev,
      strokes: {
        ...prev.strokes,
        [activeFace]: [...prev.strokes[activeFace], finished],
      },
    }));
  };

  const handleUndoStroke = () => {
    setConfig((prev) => ({
      ...prev,
      strokes: {
        ...prev.strokes,
        [activeFace]: prev.strokes[activeFace].slice(0, -1),
      },
    }));
  };

  const handleClearFaceStrokes = () => {
    setConfig((prev) => ({
      ...prev,
      strokes: {
        ...prev.strokes,
        [activeFace]: [],
      },
    }));
  };

  const handleResetAll = () => {
    setConfig(DEFAULT_CONFIG);
    setConnectedStars([]);
    setLitRunes([]);
    setSeedChimes(0);
    setPreviewOverride('auto');
  };

  const trigger1Label =
    config.trigger1 === 'night_only'
      ? 'Nuit réelle (20h–06h)'
      : config.trigger1 === 'dark_only'
        ? 'Mode Sombre actif'
        : 'Nuit réelle (20h–06h) ou Mode Sombre';

  const trigger2Label =
    config.trigger2 === 'offline_only'
      ? 'Hors ligne (sans Internet)'
      : config.trigger2 === 'battery_low'
        ? 'Batterie en charge ou ≤ 25 %'
        : 'Sans Internet, Silence 5s ou Batterie';

  return (
    <div className="space-y-4">
      {/* Header Strip */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white font-display">
            L’Œuvre Vivante — {config.title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Une même création qui révèle deux visages cachés selon l’heure, la connexion, la lumière ou le silence du monde réel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMode('explore')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors min-h-[40px] cursor-pointer ${
              mode === 'explore'
                ? 'bg-blue-600 text-white'
                : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            Explorer
          </button>
          <button
            type="button"
            onClick={() => setMode('create')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors min-h-[40px] cursor-pointer ${
              mode === 'create'
                ? 'bg-blue-600 text-white'
                : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Paintbrush className="w-3.5 h-3.5" aria-hidden="true" />
            Dessiner &amp; Écrire
          </button>
          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            aria-label={soundEnabled ? 'Couper les sons harmoniques' : 'Activer les sons harmoniques'}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px] min-w-[40px] cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Interactive Canvas + Living Story */}
        <div className="lg:col-span-8 space-y-3">
          {/* Face State Bar + Preview Switch */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {activeFace === 'apparent' && <Sun className="w-4 h-4 text-amber-500 shrink-0" />}
              {activeFace === 'hidden1' && <Moon className="w-4 h-4 text-cyan-400 shrink-0" />}
              {activeFace === 'hidden2' && <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />}
              <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                {config.faceTitles[activeFace]}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline">
                · {previewOverride === 'auto' ? 'Détection réelle' : 'Aperçu manuel'}
              </span>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
              {(
                [
                  {id: 'auto', label: 'Réel'},
                  {id: 'apparent', label: 'Apparent'},
                  {id: 'hidden1', label: 'Caché I'},
                  {id: 'hidden2', label: 'Caché II'},
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPreviewOverride(opt.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors min-h-[32px] cursor-pointer ${
                    previewOverride === opt.id
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Artwork Canvas */}
          <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 shadow-sm">
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={finishStroke}
              onPointerCancel={finishStroke}
              className={`w-full aspect-[960/560] block touch-none ${
                mode === 'create' ? 'cursor-crosshair' : 'cursor-pointer'
              }`}
            />

            {/* Minimal Non-Intrusive Interaction Hint */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-950/90 text-slate-200 border-t border-slate-800 text-xs">
              {mode === 'create' ? (
                <span>
                  Atelier actif sur « {config.faceTitles[activeFace]} » — dessine directement sur cette couche secrète.
                </span>
              ) : activeFace === 'apparent' ? (
                <span className="tabular-nums">
                  Jeu · Touche les graines dorées ({seedChimes} note{seedChimes > 1 ? 's' : ''} jouée{seedChimes > 1 ? 's' : ''})
                </span>
              ) : activeFace === 'hidden1' ? (
                <span className="tabular-nums">
                  Jeu · Étoiles reliées : {connectedStars.length}/{STAR_NODES.length}{' '}
                  {connectedStars.length === STAR_NODES.length ? '· Sceau céleste éveillé !' : ''}
                </span>
              ) : (
                <span className="tabular-nums">
                  Jeu · Runes du Phénix : {litRunes.length}/{PHOENIX_RUNES.length}{' '}
                  {litRunes.length === PHOENIX_RUNES.length ? '· Harmonie complète !' : ''}
                </span>
              )}

              {mode === 'explore' && (connectedStars.length > 0 || litRunes.length > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    setConnectedStars([]);
                    setLitRunes([]);
                  }}
                  className="text-xs font-medium text-cyan-300 hover:text-cyan-200 cursor-pointer"
                >
                  Rejouer le puzzle
                </button>
              )}
            </div>
          </div>

          {/* Story Chapter Card */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                Histoire révélée par ce visage
              </span>
              <span className="tabular-nums">
                Couche : {config.strokes[activeFace].length} tracé{config.strokes[activeFace].length > 1 ? 's' : ''}
              </span>
            </div>
            <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-100">
              {config.stories[activeFace]}
            </p>
          </div>
        </div>

        {/* Right: Real-World Triggers & Creator Studio */}
        <div className="lg:col-span-4 space-y-4">
          {/* Real-World Conditions Panel */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Compass className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                Conditions du monde réel
              </h2>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {formattedClock}
              </span>
            </div>

            {/* Live Sensors Summary */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2.5">
                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Lumière / Heure</span>
                </div>
                <div className="mt-1 font-semibold text-slate-900 dark:text-white">
                  {isNightHour ? 'Nuit réelle' : 'Jour réel'} · {isDarkTheme ? 'Sombre' : 'Clair'}
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2.5">
                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                  {isOnline ? (
                    <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <WifiOff className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                  )}
                  <span>Connexion</span>
                </div>
                <div className="mt-1 font-semibold text-slate-900 dark:text-white">
                  {isOnline ? 'En ligne' : 'Hors ligne (actif)'}
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2.5">
                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Immobilité</span>
                </div>
                <div className="mt-1 font-semibold tabular-nums text-slate-900 dark:text-white">
                  {stillnessSeconds}/{STILLNESS_THRESHOLD}s {isStillnessReached ? '· Silence !' : ''}
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2.5">
                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                  <BatteryCharging className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Batterie</span>
                </div>
                <div className="mt-1 font-semibold tabular-nums text-slate-900 dark:text-white">
                  {battery.supported && battery.level !== null
                    ? `${battery.level}%${battery.charging ? ' · En charge' : ''}`
                    : 'Auto navigateur'}
                </div>
              </div>
            </div>

            {/* Unlock Status of the 2 Hidden Faces */}
            <div className="space-y-2 pt-1">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex items-start justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                    {realHidden1Unlocked ? (
                      <Unlock className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    )}
                    Visage Caché I
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Condition : {trigger1Label}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewOverride(activeFace === 'hidden1' ? 'auto' : 'hidden1')}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline shrink-0 min-h-[32px] cursor-pointer"
                >
                  {activeFace === 'hidden1' && previewOverride === 'hidden1' ? 'Mode réel' : 'Voir'}
                </button>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex items-start justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                    {realHidden2Unlocked ? (
                      <Unlock className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    )}
                    Visage Caché II
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Condition : {trigger2Label}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewOverride(activeFace === 'hidden2' ? 'auto' : 'hidden2')}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline shrink-0 min-h-[32px] cursor-pointer"
                >
                  {activeFace === 'hidden2' && previewOverride === 'hidden2' ? 'Mode réel' : 'Voir'}
                </button>
              </div>
            </div>
          </section>

          {/* Creator Studio Panel */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Paintbrush className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                Personnaliser ma création
              </h2>
              <button
                type="button"
                onClick={handleResetAll}
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Réinitialiser
              </button>
            </div>

            {/* Canvas Base Choice */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfig((c) => ({...c, canvasStyle: 'living_world'}))}
                className={`rounded-lg px-2.5 py-2 text-xs font-medium border min-h-[40px] cursor-pointer ${
                  config.canvasStyle === 'living_world'
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                Monde animé
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfig((c) => ({...c, canvasStyle: 'blank_studio'}));
                  setMode('create');
                }}
                className={`rounded-lg px-2.5 py-2 text-xs font-medium border min-h-[40px] cursor-pointer ${
                  config.canvasStyle === 'blank_studio'
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                Toile libre (Dessin)
              </button>
            </div>

            {/* Brush Tools */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                <span>Pinceau ({activeFace === 'apparent' ? 'Apparent' : activeFace === 'hidden1' ? 'Caché I' : 'Caché II'})</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleUndoStroke}
                    disabled={config.strokes[activeFace].length === 0}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
                  >
                    <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Annuler
                  </button>
                  <button
                    type="button"
                    onClick={handleClearFaceStrokes}
                    disabled={config.strokes[activeFace].length === 0}
                    className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400 disabled:opacity-40 cursor-pointer"
                  >
                    <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
                    Effacer
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {BRUSH_COLORS.map((col) => (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => {
                      setBrushColor(col.value);
                      setMode('create');
                    }}
                    aria-label={`Couleur ${col.label}`}
                    style={{backgroundColor: col.value}}
                    className={`w-7 h-7 rounded-full border-2 transition-transform cursor-pointer ${
                      brushColor === col.value
                        ? 'border-blue-600 scale-110'
                        : 'border-slate-300 dark:border-slate-700'
                    }`}
                  />
                ))}

                <div className="ml-auto flex items-center gap-1">
                  {[3, 6, 12].map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => {
                        setBrushSize(sz);
                        setMode('create');
                      }}
                      className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                        brushSize === sz
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                          : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {sz === 3 ? 'Fin' : sz === 6 ? 'Moyen' : 'Large'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Editable Title & Secret Story for active face */}
            <div className="space-y-2 pt-1">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Titre de l’œuvre
                <input
                  type="text"
                  value={config.title}
                  onChange={(e) => setConfig((c) => ({...c, title: e.target.value}))}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                />
              </label>

              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Texte caché de ce visage
                <textarea
                  rows={2}
                  value={config.stories[activeFace]}
                  onChange={(e) =>
                    setConfig((c) => ({
                      ...c,
                      stories: {...c.stories, [activeFace]: e.target.value},
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white resize-none"
                />
              </label>

              <div className="grid grid-cols-1 gap-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Déclencheur du Visage Caché I
                  <select
                    value={config.trigger1}
                    onChange={(e) =>
                      setConfig((c) => ({...c, trigger1: e.target.value as ConditionChoice1}))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="night_or_dark">Nuit réelle (20h–06h) ou Mode Sombre</option>
                    <option value="night_only">Uniquement la nuit réelle (20h–06h)</option>
                    <option value="dark_only">Uniquement Mode Sombre activé</option>
                  </select>
                </label>

                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Déclencheur du Visage Caché II
                  <select
                    value={config.trigger2}
                    onChange={(e) =>
                      setConfig((c) => ({...c, trigger2: e.target.value as ConditionChoice2}))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="offline_or_still">Sans Internet, Silence (5s) ou Batterie</option>
                    <option value="offline_only">Uniquement Sans Internet (Hors ligne)</option>
                    <option value="battery_low">Batterie en charge ou ≤ 25 %</option>
                  </select>
                </label>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
