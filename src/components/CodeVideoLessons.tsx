import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  CheckCircle2,
  Code2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  WifiOff,
  Youtube,
} from 'lucide-react';
import {CODING_LESSONS, type CodingLesson} from '../data/codingLessons';
import {useOnlineStatus} from '../hooks/useOnlineStatus';

interface YouTubeItem {
  id: string;
  title: string;
  channel: string;
  duration: string;
  views: string;
  thumbnail: string;
}

interface CodeVideoLessonsProps {
  onTryLessonCode: (lesson: CodingLesson) => void;
}

const VIDEO_W = 960;
const VIDEO_H = 540;

function formatTimeSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export const CodeVideoLessons: React.FC<CodeVideoLessonsProps> = ({onTryLessonCode}) => {
  const isOnline = useOnlineStatus();
  const [activeLessonId, setActiveLessonId] = useState<string>(CODING_LESSONS[0].id);
  const [sceneIndex, setSceneIndex] = useState<number>(0);
  const [sceneElapsed, setSceneElapsed] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(true);
  const [speed, setSpeed] = useState<1 | 1.25>(1);
  const [watchedLessons, setWatchedLessons] = useState<Record<string, boolean>>({});

  // Online YouTube supplementary tutorials per lesson
  const [ytVideos, setYtVideos] = useState<YouTubeItem[]>([]);
  const [ytLoading, setYtLoading] = useState<boolean>(false);
  const [ytError, setYtError] = useState<string | null>(null);
  const [activeYtId, setActiveYtId] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastSpokenSceneRef = useRef<string>('');

  const lesson = useMemo(
    () => CODING_LESSONS.find((l) => l.id === activeLessonId) ?? CODING_LESSONS[0],
    [activeLessonId],
  );
  const currentScene = lesson.scenes[sceneIndex] ?? lesson.scenes[0];

  const totalLessonSec = useMemo(
    () => lesson.scenes.reduce((acc, s) => acc + s.durationSec, 0),
    [lesson],
  );

  const globalElapsedSec = useMemo(() => {
    let sum = 0;
    for (let i = 0; i < sceneIndex; i++) {
      sum += lesson.scenes[i].durationSec;
    }
    return sum + sceneElapsed;
  }, [lesson.scenes, sceneIndex, sceneElapsed]);

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    lastSpokenSceneRef.current = '';
  }, []);

  const speakNarration = useCallback(
    (text: string, sceneKey: string) => {
      if (!voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      if (lastSpokenSceneRef.current === sceneKey) return;
      lastSpokenSceneRef.current = sceneKey;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'fr-FR';
      utter.rate = speed;
      window.speechSynthesis.speak(utter);
    },
    [voiceEnabled, speed],
  );

  // Stop speech when leaving or pausing
  useEffect(() => {
    if (!isPlaying) {
      stopSpeech();
    } else {
      speakNarration(currentScene.narration, `${lesson.id}:${currentScene.id}`);
    }
  }, [isPlaying, lesson.id, currentScene, speakNarration, stopSpeech]);

  useEffect(() => {
    return () => stopSpeech();
  }, [stopSpeech]);

  // Playback timer progression
  useEffect(() => {
    if (!isPlaying) return;
    const tickMs = 50;
    const id = window.setInterval(() => {
      setSceneElapsed((prev) => {
        const next = prev + (tickMs / 1000) * speed;
        if (next >= currentScene.durationSec) {
          if (sceneIndex + 1 < lesson.scenes.length) {
            setSceneIndex((idx) => idx + 1);
            return 0;
          }
          setIsPlaying(false);
          setWatchedLessons((w) => ({...w, [lesson.id]: true}));
          return currentScene.durationSec;
        }
        return next;
      });
    }, tickMs);
    return () => window.clearInterval(id);
  }, [isPlaying, speed, currentScene.durationSec, sceneIndex, lesson.scenes.length, lesson.id]);

  // Animated 16:9 Canvas Video Frame Renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const progress = Math.min(1, sceneElapsed / Math.max(1, currentScene.durationSec));
    const typeRatio = Math.min(1, progress * 2.2);

    // Background slate studio gradient
    const bg = ctx.createLinearGradient(0, 0, VIDEO_W, VIDEO_H);
    bg.addColorStop(0, '#090f20');
    bg.addColorStop(1, '#111c36');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, VIDEO_W, VIDEO_H);

    // Subtle blueprint grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
    ctx.lineWidth = 1;
    for (let x = 40; x < VIDEO_W; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, VIDEO_H);
      ctx.stroke();
    }
    for (let y = 40; y < VIDEO_H; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(VIDEO_W, y);
      ctx.stroke();
    }

    // Top Video Slide Header
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(0, 0, VIDEO_W, 62);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`LEÇON ${lesson.num} · ${lesson.title.toUpperCase()}`, 32, 26);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(currentScene.title, 32, 50);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`Scène ${sceneIndex + 1}/${lesson.scenes.length}`, VIDEO_W - 32, 38);
    ctx.textAlign = 'left';

    // Left Pane: Animated Code Window
    const codeX = 32;
    const codeY = 86;
    const codeW = 505;
    const codeH = 318;
    ctx.fillStyle = '#020617';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(codeX, codeY, codeW, codeH, 14);
    ctx.fill();
    ctx.stroke();

    // Window Dots
    ['#ef4444', '#f59e0b', '#10b981'].forEach((c, idx) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(codeX + 20 + idx * 16, codeY + 18, 5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Typewriter Code Lines
    const allChars = currentScene.codeLines.join('\n').length;
    let charsBudget = Math.max(8, Math.floor(allChars * typeRatio));

    currentScene.codeLines.forEach((line, idx) => {
      const ly = codeY + 62 + idx * 36;
      const isHighlighted = idx === currentScene.highlightLine;
      if (isHighlighted) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
        ctx.fillRect(codeX + 8, ly - 22, codeW - 16, 30);
      }

      ctx.fillStyle = '#64748b';
      ctx.font = '500 14px "JetBrains Mono", monospace';
      ctx.fillText(String(idx + 1), codeX + 18, ly);

      const shown = line.slice(0, Math.max(0, charsBudget));
      charsBudget -= line.length + 1;

      ctx.fillStyle = isHighlighted ? '#fde68a' : '#e2e8f0';
      ctx.font = '600 17px "JetBrains Mono", monospace';
      ctx.fillText(shown, codeX + 46, ly);
    });

    // Right Pane: Visual Memory & Console Preview
    const rightX = 560;
    const rightY = 86;
    const rightW = 368;
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(rightX, rightY, rightW, 210, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('CE QUI SE PASSE EN MÉMOIRE', rightX + 20, rightY + 28);

    currentScene.visualBoxes.forEach((box, idx) => {
      const by = rightY + 46 + idx * 52;
      ctx.fillStyle = box.active ? 'rgba(16, 185, 129, 0.18)' : '#1e293b';
      ctx.strokeStyle = box.active ? '#10b981' : '#475569';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(rightX + 20, by, rightW - 40, 42, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 14px "JetBrains Mono", monospace';
      ctx.fillText(box.label, rightX + 34, by + 26);

      ctx.fillStyle = box.active ? '#6ee7b7' : '#f8fafc';
      ctx.font = '700 15px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(box.value, rightX + rightW - 34, by + 26);
      ctx.textAlign = 'left';
    });

    // Console Output Box
    ctx.fillStyle = '#020617';
    ctx.strokeStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(rightX, 312, rightW, 92, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('RÉSULTAT CONSOLE', rightX + 20, 336);
    ctx.fillStyle = '#34d399';
    ctx.font = '700 16px "JetBrains Mono", monospace';
    ctx.fillText(currentScene.consolePreview, rightX + 20, 372);

    // Bottom Subtitle Strip (Video Narration Caption)
    ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
    ctx.fillRect(0, 426, VIDEO_W, 114);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.3)';
    ctx.beginPath();
    ctx.moveTo(0, 426);
    ctx.lineTo(VIDEO_W, 426);
    ctx.stroke();

    // Word-wrap narration subtitles cleanly
    ctx.fillStyle = '#f8fafc';
    ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
    const words = currentScene.narration.split(' ');
    let line1 = '';
    let line2 = '';
    for (const w of words) {
      if ((line1 + ' ' + w).length <= 74 && !line2) {
        line1 = line1 ? `${line1} ${w}` : w;
      } else {
        line2 = line2 ? `${line2} ${w}` : w;
      }
    }
    ctx.fillText(line1, 32, 466);
    if (line2) ctx.fillText(line2, 32, 496);

    // Subtle bottom scene progress bar inside video
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, VIDEO_H - 5, VIDEO_W, 5);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, VIDEO_H - 5, VIDEO_W * (globalElapsedSec / Math.max(1, totalLessonSec)), 5);
  }, [lesson, currentScene, sceneIndex, sceneElapsed, globalElapsedSec, totalLessonSec]);

  // Fetch real YouTube video tutorials when online & lesson changes
  const fetchYouTubeVideos = useCallback(async () => {
    if (!isOnline) {
      setYtVideos([]);
      return;
    }
    setYtLoading(true);
    setYtError(null);
    setActiveYtId(null);
    try {
      const res = await fetch(`/api/youtube/search?q=${encodeURIComponent(lesson.youtubeQuery)}`);
      const ct = res.headers.get('content-type') || '';
      if (!res.ok || !ct.includes('application/json')) {
        setYtVideos([]);
        return;
      }
      const data = (await res.json()) as {videos?: YouTubeItem[]};
      setYtVideos((data.videos ?? []).slice(0, 4));
    } catch {
      setYtVideos([]);
    } finally {
      setYtLoading(false);
    }
  }, [isOnline, lesson.youtubeQuery]);

  useEffect(() => {
    void fetchYouTubeVideos();
  }, [fetchYouTubeVideos]);

  const selectLesson = (id: string) => {
    stopSpeech();
    setActiveLessonId(id);
    setSceneIndex(0);
    setSceneElapsed(0);
    setIsPlaying(true);
  };

  const stepScene = (delta: number) => {
    stopSpeech();
    const nextIdx = Math.max(0, Math.min(lesson.scenes.length - 1, sceneIndex + delta));
    setSceneIndex(nextIdx);
    setSceneElapsed(0);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Built-in 16:9 Animated Video Player + Controls */}
        <div className="lg:col-span-8 space-y-3">
          <div className="relative rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 shadow-sm">
            <canvas
              ref={canvasRef}
              width={VIDEO_W}
              height={VIDEO_H}
              onClick={() => setIsPlaying((p) => !p)}
              className="w-full aspect-video block cursor-pointer"
            />
          </div>

          {/* Transport Bar */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => stepScene(-1)}
                disabled={sceneIndex === 0}
                aria-label="Scène précédente"
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-semibold text-white min-h-[40px] cursor-pointer"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-4 h-4" aria-hidden="true" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" aria-hidden="true" />
                    Lire la vidéo
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => stepScene(1)}
                disabled={sceneIndex >= lesson.scenes.length - 1}
                aria-label="Scène suivante"
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
              >
                <SkipForward className="w-4 h-4" />
              </button>
              <span className="ml-2 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                {formatTimeSec(globalElapsedSec)} / {formatTimeSec(totalLessonSec)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSpeed((s) => (s === 1 ? 1.25 : 1))}
                className="rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-xs font-mono font-semibold text-slate-700 dark:text-slate-200 min-h-[36px] cursor-pointer"
              >
                {speed}x
              </button>
              <button
                type="button"
                onClick={() => {
                  if (voiceEnabled) stopSpeech();
                  setVoiceEnabled((v) => !v);
                }}
                aria-label={voiceEnabled ? 'Couper la voix guide' : 'Activer la voix guide'}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 min-h-[36px] cursor-pointer"
              >
                {voiceEnabled ? <Volume2 className="w-4 h-4 text-blue-600 dark:text-blue-400" /> : <VolumeX className="w-4 h-4" />}
                Voix guide
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeech();
                  setIsPlaying(false);
                  onTryLessonCode(lesson);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white min-h-[40px] cursor-pointer"
              >
                <Code2 className="w-4 h-4" aria-hidden="true" />
                Essayer ce code
              </button>
            </div>
          </div>

          {/* Scene Jump Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {lesson.scenes.map((sc, idx) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => {
                  stopSpeech();
                  setSceneIndex(idx);
                  setSceneElapsed(0);
                  setIsPlaying(true);
                }}
                className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                  idx === sceneIndex
                    ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="text-[11px] font-semibold text-slate-900 dark:text-white truncate">
                  {sc.title}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                  {sc.durationSec}s
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Right: 6 Lessons Curriculum List */}
        <aside className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Programme des 6 leçons vidéo
          </h2>
          <div className="space-y-2">
            {CODING_LESSONS.map((item) => {
              const active = item.id === lesson.id;
              const done = watchedLessons[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectLesson(item.id)}
                  className={`w-full text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                    active
                      ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {item.num}. {item.title}
                    </span>
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                        {item.durationLabel.split('·')[0].trim()}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                    {item.subtitle}
                  </p>
                </button>
              );
            })}
          </div>
        </aside>
      </div>

      {/* Real YouTube Video Tutorials per Lesson (when online) */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
            <Youtube className="w-4 h-4 text-rose-600" aria-hidden="true" />
            Vidéos YouTube de cours — {lesson.title}
          </h3>
          {isOnline && (
            <button
              type="button"
              onClick={() => void fetchYouTubeVideos()}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Actualiser
            </button>
          )}
        </div>

        {!isOnline ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 text-xs text-slate-600 dark:text-slate-400 flex items-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              Appareil hors ligne : utilise le lecteur vidéo animé avec voix guide ci-dessus qui fonctionne à 100 % sans Internet. Les vidéos YouTube réapparaîtront dès la reconnexion.
            </span>
          </div>
        ) : ytLoading ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
            Recherche de cours vidéo en français pour « {lesson.title} »…
          </p>
        ) : ytError ? (
          <p className="text-xs text-rose-600 dark:text-rose-400">{ytError}</p>
        ) : ytVideos.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span>Utilisez le lecteur vidéo animé ci-dessus ou ouvrez les cours vidéo YouTube :</span>
            <a
              href={`https://www.youtube.com/results?search_query=${encodeURIComponent(lesson.youtubeQuery)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              Rechercher sur YouTube ↗
            </a>
          </div>
        ) : (
          <div className="space-y-3">
            {activeYtId && (
              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-black">
                <iframe
                  title={`Cours YouTube : ${lesson.title}`}
                  src={`https://www.youtube-nocookie.com/embed/${activeYtId}`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full aspect-video block"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {ytVideos.map((vid) => (
                <button
                  key={vid.id}
                  type="button"
                  onClick={() => setActiveYtId(vid.id)}
                  className={`text-left rounded-xl border overflow-hidden transition-colors cursor-pointer ${
                    activeYtId === vid.id
                      ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/30'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-blue-400'
                  }`}
                >
                  <div className="relative aspect-video bg-slate-900">
                    <img
                      src={vid.thumbnail}
                      alt={vid.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    {vid.duration && (
                      <span className="absolute bottom-1.5 right-1.5 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-mono text-white">
                        {vid.duration}
                      </span>
                    )}
                  </div>
                  <div className="p-2.5 space-y-1">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white line-clamp-2">
                      {vid.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {vid.channel}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
