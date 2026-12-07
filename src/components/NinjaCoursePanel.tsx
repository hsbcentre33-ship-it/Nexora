import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Award,
  Clock,
  Flag,
  Heart,
  Home,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Timer,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';

type SubMode = 'digital' | 'house';
type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'LEVEL_CLEAR' | 'GAME_OVER';

interface Vec2 {
  x: number;
  y: number;
}

interface WallRect {
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
}

interface LaserBeam {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  mode: 'static' | 'blink' | 'sweep';
  periodSec?: number;
  phaseOffset?: number;
  sweepAmpX?: number;
  sweepAmpY?: number;
}

interface Collectible {
  id: string;
  x: number;
  y: number;
  label: string;
}

interface HouseLevel {
  id: number;
  name: string;
  subtitle: string;
  timeLimitSec: number;
  spawn: Vec2;
  exit: {x: number; y: number; r: number};
  walls: WallRect[];
  lasers: LaserBeam[];
  items: Collectible[];
}

interface HouseChallenge {
  id: string;
  title: string;
  room: string;
  setup: string;
  targetSec: number;
}

interface HouseRecord {
  id: string;
  player: string;
  challengeTitle: string;
  rawSec: number;
  penalties: number;
  finalSec: number;
  createdAt: string;
}

const CANVAS_W = 900;
const CANVAS_H = 520;
const PLAYER_R = 14;
const DIGITAL_RECORDS_KEY = 'nexora_ninja_digital_best_v1';
const HOUSE_RECORDS_KEY = 'nexora_ninja_house_records_v1';

const HOUSE_LEVELS: HouseLevel[] = [
  {
    id: 1,
    name: '01. Le Couloir des Lasers',
    subtitle: 'Évite les faisceaux rouges, récupère les 3 puces et rejoins la porte verte.',
    timeLimitSec: 45,
    spawn: {x: 64, y: 260},
    exit: {x: 840, y: 260, r: 24},
    walls: [
      {x: 185, y: 55, w: 48, h: 155, label: 'Armoire'},
      {x: 185, y: 315, w: 48, h: 150, label: 'Commode'},
      {x: 420, y: 175, w: 72, h: 170, label: 'Canapé'},
      {x: 640, y: 55, w: 50, h: 145, label: 'Table'},
      {x: 640, y: 325, w: 50, h: 140, label: 'Banc'},
    ],
    lasers: [
      {id: 'l1', x1: 128, y1: 70, x2: 128, y2: 450, mode: 'blink', periodSec: 3.0, phaseOffset: 0},
      {id: 'l2', x1: 280, y1: 60, x2: 370, y2: 460, mode: 'sweep', periodSec: 3.4, sweepAmpX: 48, sweepAmpY: 0, phaseOffset: 0.4},
      {id: 'l3', x1: 525, y1: 95, x2: 615, y2: 95, mode: 'static'},
      {id: 'l4', x1: 535, y1: 420, x2: 620, y2: 420, mode: 'static'},
      {id: 'l5', x1: 750, y1: 60, x2: 750, y2: 460, mode: 'blink', periodSec: 2.6, phaseOffset: 1.3},
    ],
    items: [
      {id: 'i1', x: 268, y: 105, label: 'Puce Entrée'},
      {id: 'i2', x: 456, y: 90, label: 'Badge Salon'},
      {id: 'i3', x: 565, y: 260, label: 'Clé Couloir'},
    ],
  },
  {
    id: 2,
    name: '02. Le Salon Haute Sécurité',
    subtitle: 'Faisceaux croisés et détecteurs rythmés : utilise la roulade Ninja (Espace / bouton).',
    timeLimitSec: 55,
    spawn: {x: 64, y: 448},
    exit: {x: 836, y: 74, r: 24},
    walls: [
      {x: 170, y: 210, w: 120, h: 95, label: 'Table basse'},
      {x: 365, y: 45, w: 46, h: 200, label: 'Étagère'},
      {x: 410, y: 315, w: 145, h: 70, label: 'Grand Canapé'},
      {x: 645, y: 145, w: 54, h: 210, label: 'Bibliothèque'},
    ],
    lasers: [
      {id: 's1', x1: 115, y1: 130, x2: 335, y2: 130, mode: 'sweep', periodSec: 3.2, sweepAmpX: 0, sweepAmpY: 65, phaseOffset: 0},
      {id: 's2', x1: 310, y1: 260, x2: 310, y2: 485, mode: 'blink', periodSec: 2.4, phaseOffset: 0.2},
      {id: 's3', x1: 445, y1: 75, x2: 615, y2: 275, mode: 'blink', periodSec: 2.8, phaseOffset: 1.4},
      {id: 's4', x1: 585, y1: 40, x2: 585, y2: 485, mode: 'sweep', periodSec: 3.8, sweepAmpX: 38, sweepAmpY: 0, phaseOffset: 1.1},
      {id: 's5', x1: 725, y1: 190, x2: 865, y2: 190, mode: 'blink', periodSec: 2.2, phaseOffset: 0.7},
      {id: 's6', x1: 725, y1: 365, x2: 865, y2: 365, mode: 'static'},
    ],
    items: [
      {id: 'si1', x: 96, y: 84, label: 'Code A'},
      {id: 'si2', x: 482, y: 452, label: 'Code B'},
      {id: 'si3', x: 506, y: 120, label: 'Code C'},
      {id: 'si4', x: 792, y: 448, label: 'Pass Maître'},
    ],
  },
  {
    id: 3,
    name: '03. Le Coffre de la Cuisine',
    subtitle: 'Épreuve finale : double grille laser et extraction express avant la fin du chrono.',
    timeLimitSec: 65,
    spawn: {x: 66, y: 260},
    exit: {x: 840, y: 260, r: 24},
    walls: [
      {x: 180, y: 120, w: 60, h: 110, label: 'Frigo'},
      {x: 180, y: 310, w: 60, h: 110, label: 'Four'},
      {x: 385, y: 195, w: 130, h: 130, label: 'Îlot central'},
      {x: 625, y: 85, w: 60, h: 115, label: 'Comptoir N'},
      {x: 625, y: 320, w: 60, h: 115, label: 'Comptoir S'},
    ],
    lasers: [
      {id: 'k1', x1: 130, y1: 38, x2: 130, y2: 482, mode: 'sweep', periodSec: 2.9, sweepAmpX: 32, sweepAmpY: 0, phaseOffset: 0},
      {id: 'k2', x1: 270, y1: 105, x2: 600, y2: 105, mode: 'blink', periodSec: 2.2, phaseOffset: 0},
      {id: 'k3', x1: 270, y1: 415, x2: 600, y2: 415, mode: 'blink', periodSec: 2.2, phaseOffset: 1.1},
      {id: 'k4', x1: 315, y1: 40, x2: 315, y2: 480, mode: 'sweep', periodSec: 3.1, sweepAmpX: 44, sweepAmpY: 0, phaseOffset: 0.7},
      {id: 'k5', x1: 560, y1: 40, x2: 560, y2: 480, mode: 'sweep', periodSec: 3.1, sweepAmpX: 44, sweepAmpY: 0, phaseOffset: 2.1},
      {id: 'k6', x1: 745, y1: 65, x2: 745, y2: 455, mode: 'blink', periodSec: 1.9, phaseOffset: 0.5},
      {id: 'k7', x1: 710, y1: 175, x2: 865, y2: 345, mode: 'sweep', periodSec: 3.5, sweepAmpX: 0, sweepAmpY: 45, phaseOffset: 0.3},
    ],
    items: [
      {id: 'ki1', x: 295, y: 72, label: 'Clé Nord'},
      {id: 'ki2', x: 295, y: 450, label: 'Clé Sud'},
      {id: 'ki3', x: 450, y: 74, label: 'Disque Saphir'},
      {id: 'ki4', x: 450, y: 448, label: 'Disque Or'},
      {id: 'ki5', x: 705, y: 260, label: 'Artefact Final'},
    ],
  },
];

const HOUSE_CHALLENGES: HouseChallenge[] = [
  {
    id: 'couloir',
    title: 'Le Couloir aux 10 Lasers',
    room: 'Couloir ou entrée',
    setup: 'Tends 8 à 10 fils (laine rouge, ficelle ou ruban) en zigzag entre les murs ou deux rangées de chaises. Objectif au bout : un coussin ou une cuillère.',
    targetSec: 25,
  },
  {
    id: 'sol',
    title: 'Le Sol est de la Lave (Coussin Ninja)',
    room: 'Salon',
    setup: 'Pose 6 à 8 coussins ou feuilles au sol pour traverser le salon sans toucher le sol, tout en passant sous 2 fils tendus.',
    targetSec: 30,
  },
  {
    id: 'extraction',
    title: 'Extraction du Trésor Sans Bruit',
    room: 'Cuisine -> Salon',
    setup: 'Ramène un verre d’eau ou un objet posé sur un bol sans rien renverser en passant par 3 zones de passage chronométrées.',
    targetSec: 35,
  },
];

function pointToSegmentDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return Math.hypot(px - cx, py - cy);
}

function resolveCircleRect(pos: Vec2, r: number, rect: WallRect): Vec2 {
  const closestX = Math.max(rect.x, Math.min(pos.x, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(pos.y, rect.y + rect.h));
  const dx = pos.x - closestX;
  const dy = pos.y - closestY;
  const distSq = dx * dx + dy * dy;
  if (distSq >= r * r) return pos;
  const dist = Math.sqrt(distSq);
  if (dist === 0) {
    return {x: pos.x, y: rect.y - r};
  }
  const push = r - dist;
  return {
    x: pos.x + (dx / dist) * push,
    y: pos.y + (dy / dist) * push,
  };
}

function getLaserGeometry(laser: LaserBeam, timeSec: number): {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  active: boolean;
  warning: boolean;
} {
  const period = laser.periodSec ?? 2.5;
  const phase = laser.phaseOffset ?? 0;
  const t = timeSec + phase;

  if (laser.mode === 'blink') {
    const cycle = (t % period) / period;
    const active = cycle < 0.56;
    const warning = !active && cycle > 0.84;
    return {x1: laser.x1, y1: laser.y1, x2: laser.x2, y2: laser.y2, active, warning};
  }

  if (laser.mode === 'sweep') {
    const wave = Math.sin((t / period) * Math.PI * 2);
    const ox = (laser.sweepAmpX ?? 0) * wave;
    const oy = (laser.sweepAmpY ?? 0) * wave;
    return {
      x1: laser.x1 + ox,
      y1: laser.y1 + oy,
      x2: laser.x2 + ox,
      y2: laser.y2 + oy,
      active: true,
      warning: false,
    };
  }

  return {x1: laser.x1, y1: laser.y1, x2: laser.x2, y2: laser.y2, active: true, warning: false};
}

function playBeep(
  freq: number,
  durationSec: number,
  type: OscillatorType,
  enabled: boolean,
  audioRef: React.MutableRefObject<AudioContext | null>,
) {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!Ctx) return;
    if (!audioRef.current) {
      audioRef.current = new Ctx();
    }
    const ctx = audioRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationSec + 0.02);
  } catch {
    // Ignore audio block
  }
}

function formatChrono(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const cs = Math.floor((clamped * 100) % 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export const NinjaCoursePanel: React.FC = () => {
  const [subMode, setSubMode] = useState<SubMode>('digital');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  // Digital game state
  const [levelIndex, setLevelIndex] = useState<number>(0);
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [hearts, setHearts] = useState<number>(3);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [collectedIds, setCollectedIds] = useState<string[]>([]);
  const [laserHits, setLaserHits] = useState<number>(0);
  const [dashReady, setDashReady] = useState<boolean>(true);
  const [bestDigitalTimes, setBestDigitalTimes] = useState<Record<number, number>>(() => {
    try {
      const raw = localStorage.getItem(DIGITAL_RECORDS_KEY);
      return raw ? (JSON.parse(raw) as Record<number, number>) : {};
    } catch {
      return {};
    }
  });

  // Real-House Chrono Mode state
  const [selectedChallengeId, setSelectedChallengeId] = useState<string>('couloir');
  const [playerName, setPlayerName] = useState<string>('Agent Ninja');
  const [houseRunning, setHouseRunning] = useState<boolean>(false);
  const [houseCountdown, setHouseCountdown] = useState<number | null>(null);
  const [houseRawSec, setHouseRawSec] = useState<number>(0);
  const [housePenalties, setHousePenalties] = useState<number>(0);
  const [houseRecords, setHouseRecords] = useState<HouseRecord[]>(() => {
    try {
      const raw = localStorage.getItem(HOUSE_RECORDS_KEY);
      return raw ? (JSON.parse(raw) as HouseRecord[]) : [];
    } catch {
      return [];
    }
  });

  const currentLevel = HOUSE_LEVELS[levelIndex] ?? HOUSE_LEVELS[0];
  const selectedChallenge = useMemo(
    () => HOUSE_CHALLENGES.find((c) => c.id === selectedChallengeId) ?? HOUSE_CHALLENGES[0],
    [selectedChallengeId],
  );

  // Mutable simulation refs for crisp 60fps canvas loop
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const playerRef = useRef<Vec2>({...currentLevel.spawn});
  const keysRef = useRef<Record<string, boolean>>({});
  const touchDirRef = useRef<Vec2>({x: 0, y: 0});
  const targetPointRef = useRef<Vec2 | null>(null);
  const dashUntilRef = useRef<number>(0);
  const dashCooldownUntilRef = useRef<number>(0);
  const invulnUntilRef = useRef<number>(0);
  const flashAlertUntilRef = useRef<number>(0);
  const collectedRef = useRef<Set<string>>(new Set());
  const elapsedRef = useRef<number>(0);
  const heartsRef = useRef<number>(3);
  const hitsRef = useRef<number>(0);
  const simTimeRef = useRef<number>(0);

  // Save best digital times
  useEffect(() => {
    try {
      localStorage.setItem(DIGITAL_RECORDS_KEY, JSON.stringify(bestDigitalTimes));
    } catch {
      // Ignore storage quota
    }
  }, [bestDigitalTimes]);

  useEffect(() => {
    try {
      localStorage.setItem(HOUSE_RECORDS_KEY, JSON.stringify(houseRecords));
    } catch {
      // Ignore storage quota
    }
  }, [houseRecords]);

  const startLevel = useCallback(
    (idx: number) => {
      const lvl = HOUSE_LEVELS[idx] ?? HOUSE_LEVELS[0];
      setLevelIndex(idx);
      playerRef.current = {...lvl.spawn};
      targetPointRef.current = null;
      touchDirRef.current = {x: 0, y: 0};
      collectedRef.current = new Set();
      elapsedRef.current = 0;
      heartsRef.current = 3;
      hitsRef.current = 0;
      dashUntilRef.current = 0;
      dashCooldownUntilRef.current = 0;
      invulnUntilRef.current = 0;
      flashAlertUntilRef.current = 0;
      setCollectedIds([]);
      setElapsedSec(0);
      setHearts(3);
      setLaserHits(0);
      setDashReady(true);
      setGameState('PLAYING');
      playBeep(660, 0.12, 'triangle', soundEnabled, audioRef);
    },
    [soundEnabled],
  );

  const triggerDash = useCallback(() => {
    if (gameState !== 'PLAYING') return;
    const now = performance.now();
    if (now < dashCooldownUntilRef.current) return;
    dashUntilRef.current = now + 260;
    dashCooldownUntilRef.current = now + 1300;
    setDashReady(false);
    playBeep(880, 0.09, 'sine', soundEnabled, audioRef);
  }, [gameState, soundEnabled]);

  // Keyboard listeners
  useEffect(() => {
    if (subMode !== 'digital') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        if (gameState === 'PLAYING') e.preventDefault();
      }
      keysRef.current[k] = true;
      if (k === ' ' && gameState === 'PLAYING') {
        triggerDash();
      }
      if (k === 'p' && (gameState === 'PLAYING' || gameState === 'PAUSED')) {
        setGameState((prev) => (prev === 'PLAYING' ? 'PAUSED' : 'PLAYING'));
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [subMode, gameState, triggerDash]);

  // Main Canvas Game Loop
  useEffect(() => {
    if (subMode !== 'digital') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let lastHudSync = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (gameState === 'PLAYING') {
        simTimeRef.current += dt;
        elapsedRef.current += dt;

        // Movement vector
        let vx = touchDirRef.current.x;
        let vy = touchDirRef.current.y;
        const keys = keysRef.current;
        if (keys['arrowleft'] || keys['a'] || keys['q']) vx -= 1;
        if (keys['arrowright'] || keys['d']) vx += 1;
        if (keys['arrowup'] || keys['w'] || keys['z']) vy -= 1;
        if (keys['arrowdown'] || keys['s']) vy += 1;

        if (vx === 0 && vy === 0 && targetPointRef.current) {
          const dx = targetPointRef.current.x - playerRef.current.x;
          const dy = targetPointRef.current.y - playerRef.current.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 6) {
            vx = dx / dist;
            vy = dy / dist;
          } else {
            targetPointRef.current = null;
          }
        }

        const mag = Math.hypot(vx, vy);
        if (mag > 0) {
          vx /= mag;
          vy /= mag;
        }

        const isDashing = now < dashUntilRef.current;
        const speed = isDashing ? 420 : 215;

        let nextPos: Vec2 = {
          x: Math.max(PLAYER_R + 18, Math.min(CANVAS_W - PLAYER_R - 18, playerRef.current.x + vx * speed * dt)),
          y: Math.max(PLAYER_R + 18, Math.min(CANVAS_H - PLAYER_R - 18, playerRef.current.y + vy * speed * dt)),
        };

        for (const wall of currentLevel.walls) {
          nextPos = resolveCircleRect(nextPos, PLAYER_R, wall);
        }
        playerRef.current = nextPos;

        // Collect objectives
        let collectedChanged = false;
        for (const item of currentLevel.items) {
          if (!collectedRef.current.has(item.id)) {
            if (Math.hypot(nextPos.x - item.x, nextPos.y - item.y) < PLAYER_R + 15) {
              collectedRef.current.add(item.id);
              collectedChanged = true;
              playBeep(987.77, 0.14, 'sine', soundEnabled, audioRef);
            }
          }
        }
        if (collectedChanged) {
          setCollectedIds(Array.from(collectedRef.current));
        }

        // Laser collisions (immune during ninja roll or invulnerability)
        if (!isDashing && now > invulnUntilRef.current) {
          for (const laser of currentLevel.lasers) {
            const geom = getLaserGeometry(laser, simTimeRef.current);
            if (!geom.active) continue;
            const d = pointToSegmentDist(nextPos.x, nextPos.y, geom.x1, geom.y1, geom.x2, geom.y2);
            if (d < PLAYER_R + 3) {
              invulnUntilRef.current = now + 1150;
              flashAlertUntilRef.current = now + 380;
              heartsRef.current -= 1;
              hitsRef.current += 1;
              setHearts(heartsRef.current);
              setLaserHits(hitsRef.current);
              playBeep(195, 0.24, 'sawtooth', soundEnabled, audioRef);

              if (heartsRef.current <= 0) {
                setElapsedSec(elapsedRef.current);
                setGameState('GAME_OVER');
              }
              break;
            }
          }
        }

        // Time limit check
        if (elapsedRef.current >= currentLevel.timeLimitSec) {
          setElapsedSec(currentLevel.timeLimitSec);
          setGameState('GAME_OVER');
          playBeep(170, 0.3, 'sawtooth', soundEnabled, audioRef);
        }

        // Exit portal check
        if (
          collectedRef.current.size === currentLevel.items.length &&
          Math.hypot(nextPos.x - currentLevel.exit.x, nextPos.y - currentLevel.exit.y) <
            currentLevel.exit.r + PLAYER_R
        ) {
          const finalElapsed = elapsedRef.current;
          setElapsedSec(finalElapsed);
          setBestDigitalTimes((prev) => {
            const currentBest = prev[currentLevel.id];
            if (currentBest === undefined || finalElapsed < currentBest) {
              return {...prev, [currentLevel.id]: finalElapsed};
            }
            return prev;
          });
          setGameState('LEVEL_CLEAR');
          playBeep(523.25, 0.12, 'triangle', soundEnabled, audioRef);
          window.setTimeout(() => playBeep(783.99, 0.2, 'triangle', soundEnabled, audioRef), 120);
        }

        if (now - lastHudSync > 80) {
          lastHudSync = now;
          setElapsedSec(elapsedRef.current);
          setDashReady(now >= dashCooldownUntilRef.current);
        }
      } else if (gameState === 'TITLE_MENU') {
        simTimeRef.current += dt * 0.6;
      }

      // --- DRAW ARENA ---
      // Blueprint floor
      ctx.fillStyle = '#090e1a';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Subtle architectural floor tiles
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      for (let gx = 40; gx < CANVAS_W; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, 16);
        ctx.lineTo(gx, CANVAS_H - 16);
        ctx.stroke();
      }
      for (let gy = 40; gy < CANVAS_H; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(16, gy);
        ctx.lineTo(CANVAS_W - 16, gy);
        ctx.stroke();
      }

      // House outer walls
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 16;
      ctx.strokeRect(8, 8, CANVAS_W - 16, CANVAS_H - 16);

      // Furniture / Cover walls
      for (const wall of currentLevel.walls) {
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(wall.x, wall.y, wall.w, wall.h, 8);
        ctx.fill();
        ctx.stroke();

        if (wall.label) {
          ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
          ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(wall.label, wall.x + wall.w / 2, wall.y + wall.h / 2);
        }
      }

      // Exit Door (green when unlocked, amber locked otherwise)
      const exitUnlocked = collectedRef.current.size === currentLevel.items.length;
      ctx.save();
      const exitGlow = ctx.createRadialGradient(
        currentLevel.exit.x,
        currentLevel.exit.y,
        4,
        currentLevel.exit.x,
        currentLevel.exit.y,
        currentLevel.exit.r * 1.9,
      );
      exitGlow.addColorStop(0, exitUnlocked ? 'rgba(16, 185, 129, 0.65)' : 'rgba(245, 158, 11, 0.25)');
      exitGlow.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = exitGlow;
      ctx.beginPath();
      ctx.arc(currentLevel.exit.x, currentLevel.exit.y, currentLevel.exit.r * 1.9, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = exitUnlocked ? '#059669' : '#1e293b';
      ctx.strokeStyle = exitUnlocked ? '#34d399' : '#f59e0b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(currentLevel.exit.x, currentLevel.exit.y, currentLevel.exit.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(exitUnlocked ? 'SORTIE' : 'FERMÉ', currentLevel.exit.x, currentLevel.exit.y);
      ctx.restore();

      // Collectible Chips / Keys
      for (const item of currentLevel.items) {
        if (collectedRef.current.has(item.id)) continue;
        const bob = Math.sin(simTimeRef.current * 4 + item.x) * 3;
        ctx.save();
        ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
        ctx.beginPath();
        ctx.arc(item.x, item.y + bob, 18, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(item.x, item.y - 10 + bob);
        ctx.lineTo(item.x + 10, item.y + bob);
        ctx.lineTo(item.x, item.y + 10 + bob);
        ctx.lineTo(item.x - 10, item.y + bob);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Lasers!
      for (const laser of currentLevel.lasers) {
        const geom = getLaserGeometry(laser, simTimeRef.current);
        if (geom.active) {
          ctx.save();
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.35)';
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.moveTo(geom.x1, geom.y1);
          ctx.lineTo(geom.x2, geom.y2);
          ctx.stroke();

          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(geom.x1, geom.y1);
          ctx.lineTo(geom.x2, geom.y2);
          ctx.stroke();

          ctx.strokeStyle = '#fee2e2';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(geom.x1, geom.y1);
          ctx.lineTo(geom.x2, geom.y2);
          ctx.stroke();
          ctx.restore();
        } else if (geom.warning) {
          ctx.save();
          ctx.setLineDash([6, 6]);
          ctx.strokeStyle = 'rgba(251, 146, 60, 0.65)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(geom.x1, geom.y1);
          ctx.lineTo(geom.x2, geom.y2);
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.save();
          ctx.setLineDash([3, 9]);
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(geom.x1, geom.y1);
          ctx.lineTo(geom.x2, geom.y2);
          ctx.stroke();
          ctx.restore();
        }

        // Laser Emitter Nodes
        ctx.fillStyle = geom.active ? '#ef4444' : '#64748b';
        ctx.beginPath();
        ctx.arc(geom.x1, geom.y1, 5, 0, Math.PI * 2);
        ctx.arc(geom.x2, geom.y2, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw Ninja Agent
      const p = playerRef.current;
      const isDashing = now < dashUntilRef.current;
      const isInvuln = now < invulnUntilRef.current;
      ctx.save();
      if (isInvuln && Math.floor(now / 80) % 2 === 0) {
        ctx.globalAlpha = 0.45;
      }

      // Stealth Aura
      ctx.fillStyle = isDashing ? 'rgba(34, 211, 238, 0.35)' : 'rgba(59, 130, 246, 0.22)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, isDashing ? PLAYER_R + 10 : PLAYER_R + 6, 0, Math.PI * 2);
      ctx.fill();

      // Ninja Suit Circle
      ctx.fillStyle = isDashing ? '#06b6d4' : '#0f172a';
      ctx.strokeStyle = isDashing ? '#a5f3fc' : '#60a5fa';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Ninja Headband Ribbon
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(p.x - 10, p.y - 6, 20, 4);
      ctx.restore();

      // Red alert flash on laser hit
      if (now < flashAlertUntilRef.current) {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [subMode, gameState, currentLevel, soundEnabled]);

  // Real-House Stopwatch & 3-2-1 Countdown
  useEffect(() => {
    if (houseCountdown === null) return;
    if (houseCountdown === 0) {
      setHouseCountdown(null);
      setHouseRunning(true);
      playBeep(920, 0.25, 'triangle', soundEnabled, audioRef);
      return;
    }
    playBeep(540, 0.12, 'sine', soundEnabled, audioRef);
    const id = window.setTimeout(() => {
      setHouseCountdown((c) => (c !== null ? c - 1 : null));
    }, 850);
    return () => window.clearTimeout(id);
  }, [houseCountdown, soundEnabled]);

  useEffect(() => {
    if (!houseRunning) return;
    const start = performance.now() - houseRawSec * 1000;
    const id = window.setInterval(() => {
      setHouseRawSec((performance.now() - start) / 1000);
    }, 35);
    return () => window.clearInterval(id);
  }, [houseRunning, houseRawSec]);

  const handleCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameState !== 'PLAYING') return;
    const rect = e.currentTarget.getBoundingClientRect();
    targetPointRef.current = {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H,
    };
  };

  const setDpad = (x: number, y: number) => {
    touchDirRef.current = {x, y};
    if (x !== 0 || y !== 0) {
      targetPointRef.current = null;
    }
  };

  const handleStartHouseChrono = () => {
    setHouseRawSec(0);
    setHousePenalties(0);
    setHouseCountdown(3);
  };

  const handleAddPenalty = () => {
    setHousePenalties((p) => p + 1);
    playBeep(195, 0.24, 'sawtooth', soundEnabled, audioRef);
  };

  const handleFinishHouseRun = () => {
    setHouseRunning(false);
    const finalSec = houseRawSec + housePenalties * 3;
    playBeep(784, 0.2, 'triangle', soundEnabled, audioRef);
    const newRecord: HouseRecord = {
      id: `${Date.now()}`,
      player: playerName.trim() || 'Agent Ninja',
      challengeTitle: selectedChallenge.title,
      rawSec: houseRawSec,
      penalties: housePenalties,
      finalSec,
      createdAt: new Date().toLocaleTimeString('fr-FR', {hour: '2-digit', minute: '2-digit'}),
    };
    setHouseRecords((prev) =>
      [newRecord, ...prev].sort((a, b) => a.finalSec - b.finalSec).slice(0, 12),
    );
  };

  const remainingTime = Math.max(0, currentLevel.timeLimitSec - elapsedSec);
  const rankLabel =
    laserHits === 0 && elapsedSec < currentLevel.timeLimitSec * 0.55
      ? 'Maître Ninja'
      : laserHits <= 1
        ? 'Agent Fantôme'
        : 'Espion Agile';

  return (
    <div className="space-y-4">
      {/* Header Strip */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white font-display">
            Parcours Ninja · Mission Impossible
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Infiltre les pièces piégées par des lasers en jeu 2D ou lance le chronomètre pour ton vrai parcours dans la maison.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => setSubMode('digital')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors min-h-[36px] cursor-pointer ${
                subMode === 'digital'
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Zap className="w-3.5 h-3.5" aria-hidden="true" />
              Jeu Lasers 2D
            </button>
            <button
              type="button"
              onClick={() => setSubMode('house')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors min-h-[36px] cursor-pointer ${
                subMode === 'house'
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Home className="w-3.5 h-3.5" aria-hidden="true" />
              Chrono Maison Réelle
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            aria-label={soundEnabled ? 'Couper les effets sonores' : 'Activer les effets sonores'}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px] min-w-[40px] cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {subMode === 'digital' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left: Game Arena + HUD */}
          <div className="lg:col-span-8 space-y-3">
            {/* Compact Unobtrusive HUD */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm">
                <span className="font-bold text-slate-900 dark:text-white">{currentLevel.name}</span>
                <span className="text-slate-500 dark:text-slate-400 tabular-nums inline-flex items-center gap-1">
                  <Flag className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
                  Objectifs : {collectedIds.length}/{currentLevel.items.length}
                </span>
                <span className="text-slate-700 dark:text-slate-200 tabular-nums inline-flex items-center gap-1 font-medium">
                  <Heart className="w-3.5 h-3.5 text-rose-500" aria-hidden="true" />
                  Vies : {hearts}/3
                </span>
              </div>

              <div className="flex items-center gap-3">
                <span
                  className={`font-mono text-sm font-bold tabular-nums inline-flex items-center gap-1.5 ${
                    remainingTime <= 10
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-900 dark:text-white'
                  }`}
                >
                  <Clock className="w-4 h-4" aria-hidden="true" />
                  {remainingTime.toFixed(1)}s
                </span>

                {gameState === 'PLAYING' && (
                  <button
                    type="button"
                    onClick={() => setGameState('PAUSED')}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                    Pause
                  </button>
                )}
              </div>
            </div>

            {/* Canvas Frame */}
            <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 shadow-sm">
              <canvas
                ref={canvasRef}
                width={CANVAS_W}
                height={CANVAS_H}
                onPointerDown={handleCanvasPointer}
                onPointerMove={(e) => {
                  if (e.buttons === 1) handleCanvasPointer(e);
                }}
                className="w-full aspect-[900/520] block touch-none cursor-crosshair"
              />

              {/* Overlay State Screens */}
              {gameState !== 'PLAYING' && (
                <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
                  <div className="max-w-md w-full rounded-2xl border border-slate-700 bg-slate-900 text-white p-5 space-y-4 text-center">
                    {gameState === 'TITLE_MENU' && (
                      <>
                        <h2 className="text-lg font-bold font-display">{currentLevel.name}</h2>
                        <p className="text-xs sm:text-sm text-slate-300">{currentLevel.subtitle}</p>
                        <p className="text-xs text-slate-400">
                          Clavier : Flèches ou ZQSD · Espace pour la roulade · Tactile : touche l’écran ou utilise le pavé ci-dessous.
                        </p>
                        <button
                          type="button"
                          onClick={() => startLevel(levelIndex)}
                          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-3 text-sm font-semibold text-white min-h-[44px] cursor-pointer"
                        >
                          <Play className="w-4 h-4" aria-hidden="true" />
                          Démarrer la mission
                        </button>
                      </>
                    )}

                    {gameState === 'PAUSED' && (
                      <>
                        <h2 className="text-lg font-bold font-display">Mission en pause</h2>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setGameState('PLAYING')}
                            className="flex-1 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2.5 text-sm font-semibold text-white min-h-[44px] cursor-pointer"
                          >
                            Reprendre
                          </button>
                          <button
                            type="button"
                            onClick={() => startLevel(levelIndex)}
                            className="flex-1 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-4 py-2.5 text-sm font-semibold text-white min-h-[44px] cursor-pointer"
                          >
                            Recommencer
                          </button>
                        </div>
                      </>
                    )}

                    {gameState === 'LEVEL_CLEAR' && (
                      <>
                        <div className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-emerald-500/20 text-emerald-400 mx-auto">
                          <Trophy className="w-6 h-6" aria-hidden="true" />
                        </div>
                        <h2 className="text-lg font-bold font-display">Pièce infiltrée !</h2>
                        <div className="text-xs sm:text-sm text-slate-300 space-y-1 tabular-nums">
                          <p>Chrono : {elapsedSec.toFixed(2)}s · Rang : {rankLabel}</p>
                          <p>Alertes lasers : {laserHits}</p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => startLevel(levelIndex)}
                            className="flex-1 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3 py-2.5 text-xs sm:text-sm font-semibold text-white min-h-[44px] cursor-pointer"
                          >
                            Rejouer
                          </button>
                          {levelIndex < HOUSE_LEVELS.length - 1 ? (
                            <button
                              type="button"
                              onClick={() => startLevel(levelIndex + 1)}
                              className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3 py-2.5 text-xs sm:text-sm font-semibold text-white min-h-[44px] cursor-pointer"
                            >
                              Pièce suivante
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => startLevel(0)}
                              className="flex-1 rounded-xl bg-blue-600 hover:bg-blue-500 px-3 py-2.5 text-xs sm:text-sm font-semibold text-white min-h-[44px] cursor-pointer"
                            >
                              Tout recommencer
                            </button>
                          )}
                        </div>
                      </>
                    )}

                    {gameState === 'GAME_OVER' && (
                      <>
                        <div className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-rose-500/20 text-rose-400 mx-auto">
                          <ShieldAlert className="w-6 h-6" aria-hidden="true" />
                        </div>
                        <h2 className="text-lg font-bold font-display">Alarme déclenchée !</h2>
                        <p className="text-xs sm:text-sm text-slate-300">
                          {hearts <= 0
                            ? 'Les lasers ont détecté ton passage.'
                            : 'Le chronomètre est arrivé à zéro.'}
                        </p>
                        <button
                          type="button"
                          onClick={() => startLevel(levelIndex)}
                          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-3 text-sm font-semibold text-white min-h-[44px] cursor-pointer"
                        >
                          <RotateCcw className="w-4 h-4" aria-hidden="true" />
                          Rejouer la mission
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Tactile Mobile & Quick Controls Bar below Arena */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onPointerDown={() => setDpad(-1, 0)}
                  onPointerUp={() => setDpad(0, 0)}
                  onPointerLeave={() => setDpad(0, 0)}
                  className="w-11 h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold text-slate-800 dark:text-white active:bg-blue-600 active:text-white cursor-pointer"
                  aria-label="Gauche"
                >
                  ◀
                </button>
                <div className="flex flex-col gap-1">
                  <button
                    type="button"
                    onPointerDown={() => setDpad(0, -1)}
                    onPointerUp={() => setDpad(0, 0)}
                    onPointerLeave={() => setDpad(0, 0)}
                    className="w-11 h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold text-slate-800 dark:text-white active:bg-blue-600 active:text-white cursor-pointer"
                    aria-label="Haut"
                  >
                    ▲
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => setDpad(0, 1)}
                    onPointerUp={() => setDpad(0, 0)}
                    onPointerLeave={() => setDpad(0, 0)}
                    className="w-11 h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold text-slate-800 dark:text-white active:bg-blue-600 active:text-white cursor-pointer"
                    aria-label="Bas"
                  >
                    ▼
                  </button>
                </div>
                <button
                  type="button"
                  onPointerDown={() => setDpad(1, 0)}
                  onPointerUp={() => setDpad(0, 0)}
                  onPointerLeave={() => setDpad(0, 0)}
                  className="w-11 h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold text-slate-800 dark:text-white active:bg-blue-600 active:text-white cursor-pointer"
                  aria-label="Droite"
                >
                  ▶
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={triggerDash}
                  disabled={!dashReady || gameState !== 'PLAYING'}
                  className="inline-flex items-center gap-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-45 px-4 py-3 text-xs sm:text-sm font-semibold text-white min-h-[44px] cursor-pointer"
                >
                  <Zap className="w-4 h-4" aria-hidden="true" />
                  {dashReady ? 'Roulade Ninja (Espace)' : 'Recharge…'}
                </button>
              </div>
            </div>
          </div>

          {/* Right: Missions & Best Records */}
          <div className="lg:col-span-4 space-y-4">
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Choisir une pièce de la maison
              </h2>
              <div className="space-y-2">
                {HOUSE_LEVELS.map((lvl, idx) => {
                  const isCurrent = idx === levelIndex;
                  const best = bestDigitalTimes[lvl.id];
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => startLevel(idx)}
                      className={`w-full text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                        isCurrent
                          ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          {lvl.name}
                        </span>
                        <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {best !== undefined ? `Record ${best.toFixed(2)}s` : `${lvl.timeLimitSec}s max`}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                        {lvl.lasers.length} lasers · {lvl.items.length} objectifs
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2 text-xs text-slate-600 dark:text-slate-400">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Règles d’infiltration</h2>
              <p>1. Cache-toi derrière les meubles et observe le rythme des lasers clignotants.</p>
              <p>2. Utilise la Roulade Ninja pour traverser un laser actif sans déclencher l’alarme.</p>
              <p>3. Récupère tous les losanges dorés pour ouvrir la porte verte avant la fin du chrono.</p>
            </section>
          </div>
        </div>
      ) : (
        /* REAL-HOUSE CHRONO & PHYSICAL OBSTACLE COURSE MODE */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left: Giant Mission Impossible Chrono & Challenge Guide */}
          <div className="lg:col-span-7 space-y-4">
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    {selectedChallenge.title}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Zone : {selectedChallenge.room} · Objectif chrono : {selectedChallenge.targetSec}s
                  </p>
                </div>
                <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                  Pénalités : {housePenalties} (+{housePenalties * 3}s)
                </span>
              </div>

              <p className="text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
                {selectedChallenge.setup}
              </p>

              {/* Big Tabular Stopwatch Display */}
              <div className="rounded-2xl bg-slate-950 text-white p-6 text-center space-y-2">
                {houseCountdown !== null ? (
                  <div className="text-5xl font-bold font-mono tabular-nums text-amber-400">
                    {houseCountdown}
                  </div>
                ) : (
                  <div className="text-4xl sm:text-5xl font-bold font-mono tabular-nums tracking-tight">
                    {formatChrono(houseRawSec + housePenalties * 3)}
                  </div>
                )}
                <div className="text-xs text-slate-400 tabular-nums">
                  Temps brut : {formatChrono(houseRawSec)} · Pénalités lasers : +{housePenalties * 3}s
                </div>
              </div>

              {/* Player Name + Action Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Nom du Ninja"
                  aria-label="Nom du joueur"
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-white min-h-[46px]"
                />

                {!houseRunning && houseCountdown === null ? (
                  <button
                    type="button"
                    onClick={handleStartHouseChrono}
                    className="sm:col-span-2 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-3 text-sm font-semibold text-white min-h-[46px] cursor-pointer"
                  >
                    <Timer className="w-4 h-4" aria-hidden="true" />
                    Lancer le décompte 3-2-1
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleAddPenalty}
                      disabled={!houseRunning}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 px-3 py-3 text-sm font-semibold text-white min-h-[46px] cursor-pointer"
                    >
                      <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                      Fil touché (+3s)
                    </button>
                    <button
                      type="button"
                      onClick={handleFinishHouseRun}
                      disabled={!houseRunning}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-3 py-3 text-sm font-semibold text-white min-h-[46px] cursor-pointer"
                    >
                      <Flag className="w-4 h-4" aria-hidden="true" />
                      Terminer &amp; Sauver
                    </button>
                  </>
                )}
              </div>
            </section>
          </div>

          {/* Right: Challenge Picker & Family Leaderboard */}
          <div className="lg:col-span-5 space-y-4">
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Épreuves chrono dans la maison
              </h2>
              <div className="space-y-2">
                {HOUSE_CHALLENGES.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      setSelectedChallengeId(ch.id);
                      setHouseRunning(false);
                      setHouseCountdown(null);
                      setHouseRawSec(0);
                      setHousePenalties(0);
                    }}
                    className={`w-full text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                      ch.id === selectedChallengeId
                        ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {ch.title}
                      </span>
                      <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        Cible {ch.targetSec}s
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{ch.room}</p>
                  </button>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-amber-500" aria-hidden="true" />
                  Classement de la maison
                </h2>
                {houseRecords.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setHouseRecords([])}
                    className="inline-flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                    Effacer
                  </button>
                )}
              </div>

              {houseRecords.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-3 text-center">
                  Aucun chrono enregistré. Lance une épreuve pour établir le premier record !
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {houseRecords.map((rec, index) => (
                    <div key={rec.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-white truncate">
                          {index + 1}. {rec.player}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400 truncate">
                          {rec.challengeTitle} · {rec.penalties} touche{rec.penalties > 1 ? 's' : ''}
                        </div>
                      </div>
                      <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white shrink-0">
                        {formatChrono(rec.finalSec)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
