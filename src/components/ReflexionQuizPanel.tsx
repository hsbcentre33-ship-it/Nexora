import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  Clock,
  HelpCircle,
  Lightbulb,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import {
  QUIZ_CATEGORY_LABELS,
  QUIZ_DIFFICULTY_LABELS,
  type QuizCategory,
  type QuizDifficulty,
  REFLEXION_QUIZZES,
  type ReflexionQuiz,
} from '../data/reflexionQuizzes';

type QuizScreen = 'SETUP' | 'PLAYING' | 'SUMMARY';
type CategoryFilter = 'all' | QuizCategory;
type DifficultyFilter = 'all' | QuizDifficulty;

interface SavedQuizStats {
  masteredIds: number[];
  totalAnswered: number;
  totalCorrect: number;
  bestStreak: number;
}

interface AnsweredRecord {
  quiz: ReflexionQuiz;
  selectedIndex: number | null;
  isCorrect: boolean;
  timedOut: boolean;
}

const STATS_STORAGE_KEY = 'nexora_reflexion_quiz_stats_v1';
const QUESTION_TIME_LIMIT = 25;

function loadStats(): SavedQuizStats {
  if (typeof window === 'undefined') {
    return {masteredIds: [], totalAnswered: 0, totalCorrect: 0, bestStreak: 0};
  }
  try {
    const raw = localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) return {masteredIds: [], totalAnswered: 0, totalCorrect: 0, bestStreak: 0};
    const parsed = JSON.parse(raw) as Partial<SavedQuizStats>;
    return {
      masteredIds: Array.isArray(parsed.masteredIds) ? parsed.masteredIds : [],
      totalAnswered: typeof parsed.totalAnswered === 'number' ? parsed.totalAnswered : 0,
      totalCorrect: typeof parsed.totalCorrect === 'number' ? parsed.totalCorrect : 0,
      bestStreak: typeof parsed.bestStreak === 'number' ? parsed.bestStreak : 0,
    };
  } catch {
    return {masteredIds: [], totalAnswered: 0, totalCorrect: 0, bestStreak: 0};
  }
}

function shuffleQuizzes(list: ReflexionQuiz[]): ReflexionQuiz[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function playQuizTone(
  freq: number,
  durationSec: number,
  enabled: boolean,
  audioRef: React.MutableRefObject<AudioContext | null>,
) {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!Ctx) return;
    if (!audioRef.current) audioRef.current = new Ctx();
    const ctx = audioRef.current;
    if (ctx.state === 'suspended') void ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationSec + 0.02);
  } catch {
    // Ignore audio lock
  }
}

export const ReflexionQuizPanel: React.FC = () => {
  const [screen, setScreen] = useState<QuizScreen>('SETUP');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyFilter>('all');
  const [onlyUnmastered, setOnlyUnmastered] = useState<boolean>(false);
  const [sessionCount, setSessionCount] = useState<number>(20);
  const [timerEnabled, setTimerEnabled] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [stats, setStats] = useState<SavedQuizStats>(loadStats);

  // Active session state
  const [deck, setDeck] = useState<ReflexionQuiz[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [timedOut, setTimedOut] = useState<boolean>(false);
  const [showHint, setShowHint] = useState<boolean>(false);
  const [timeLeft, setTimeLeft] = useState<number>(QUESTION_TIME_LIMIT);
  const [streak, setStreak] = useState<number>(0);
  const [sessionRecords, setSessionRecords] = useState<AnsweredRecord[]>([]);

  const audioRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
    } catch {
      // Ignore quota errors
    }
  }, [stats]);

  const filteredPool = useMemo(() => {
    return REFLEXION_QUIZZES.filter((q) => {
      if (categoryFilter !== 'all' && q.category !== categoryFilter) return false;
      if (difficultyFilter !== 'all' && q.difficulty !== difficultyFilter) return false;
      if (onlyUnmastered && stats.masteredIds.includes(q.id)) return false;
      return true;
    });
  }, [categoryFilter, difficultyFilter, onlyUnmastered, stats.masteredIds]);

  const categoryCounts = useMemo(() => {
    const counts: Record<QuizCategory, number> = {
      enigmes: 0,
      logique: 0,
      calcul: 0,
      espace: 0,
      science: 0,
    };
    for (const q of REFLEXION_QUIZZES) {
      counts[q.category] += 1;
    }
    return counts;
  }, []);

  const currentQuiz = deck[currentIndex] ?? null;
  const isAnswered = selectedIndex !== null || timedOut;

  const startSession = useCallback(
    (customList?: ReflexionQuiz[]) => {
      const source = customList ?? filteredPool;
      if (source.length === 0) return;
      const limit = customList ? customList.length : Math.min(sessionCount, source.length);
      const nextDeck = shuffleQuizzes(source).slice(0, limit);
      setDeck(nextDeck);
      setCurrentIndex(0);
      setSelectedIndex(null);
      setTimedOut(false);
      setShowHint(false);
      setTimeLeft(QUESTION_TIME_LIMIT);
      setStreak(0);
      setSessionRecords([]);
      setScreen('PLAYING');
    },
    [filteredPool, sessionCount],
  );

  const commitAnswer = useCallback(
    (choiceIdx: number | null, wasTimeout = false) => {
      if (!currentQuiz || isAnswered) return;
      const isCorrect = !wasTimeout && choiceIdx === currentQuiz.answerIndex;
      setSelectedIndex(choiceIdx);
      setTimedOut(wasTimeout);

      if (isCorrect) {
        playQuizTone(784, 0.16, soundEnabled, audioRef);
      } else {
        playQuizTone(220, 0.22, soundEnabled, audioRef);
      }

      const nextStreak = isCorrect ? streak + 1 : 0;
      setStreak(nextStreak);

      setSessionRecords((prev) => [
        ...prev,
        {
          quiz: currentQuiz,
          selectedIndex: choiceIdx,
          isCorrect,
          timedOut: wasTimeout,
        },
      ]);

      setStats((prev) => {
        const alreadyMastered = prev.masteredIds.includes(currentQuiz.id);
        return {
          masteredIds:
            isCorrect && !alreadyMastered
              ? [...prev.masteredIds, currentQuiz.id]
              : prev.masteredIds,
          totalAnswered: prev.totalAnswered + 1,
          totalCorrect: prev.totalCorrect + (isCorrect ? 1 : 0),
          bestStreak: Math.max(prev.bestStreak, nextStreak),
        };
      });
    },
    [currentQuiz, isAnswered, soundEnabled, streak],
  );

  const handleNextQuestion = useCallback(() => {
    if (currentIndex + 1 >= deck.length) {
      setScreen('SUMMARY');
      return;
    }
    setCurrentIndex((i) => i + 1);
    setSelectedIndex(null);
    setTimedOut(false);
    setShowHint(false);
    setTimeLeft(QUESTION_TIME_LIMIT);
  }, [currentIndex, deck.length]);

  // Optional Question Countdown Timer
  useEffect(() => {
    if (screen !== 'PLAYING' || !timerEnabled || isAnswered) return;
    if (timeLeft <= 0) {
      commitAnswer(null, true);
      return;
    }
    const id = window.setTimeout(() => {
      setTimeLeft((t) => t - 1);
    }, 1000);
    return () => window.clearTimeout(id);
  }, [screen, timerEnabled, isAnswered, timeLeft, commitAnswer]);

  // Keyboard shortcuts (1-4 & Enter)
  useEffect(() => {
    if (screen !== 'PLAYING' || !currentQuiz) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (!isAnswered && ['1', '2', '3', '4'].includes(e.key)) {
        commitAnswer(Number(e.key) - 1, false);
      } else if (isAnswered && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        handleNextQuestion();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, currentQuiz, isAnswered, commitAnswer, handleNextQuestion]);

  const sessionCorrectCount = sessionRecords.filter((r) => r.isCorrect).length;
  const sessionMissed = sessionRecords.filter((r) => !r.isCorrect);
  const accuracyPct =
    stats.totalAnswered > 0 ? Math.round((stats.totalCorrect / stats.totalAnswered) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* Header Strip */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white font-display">
            120 Quiz de Réflexion
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5 tabular-nums">
            {REFLEXION_QUIZZES.length} énigmes, suites logiques, calculs malins et paradoxes disponibles 100 % hors ligne · {stats.masteredIds.length}/{REFLEXION_QUIZZES.length} maîtrisés
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {screen !== 'SETUP' && (
            <button
              type="button"
              onClick={() => setScreen('SETUP')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Menu des quiz
            </button>
          )}
          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            aria-label={soundEnabled ? 'Couper les sons' : 'Activer les sons'}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px] min-w-[40px] cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {screen === 'SETUP' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left: Configuration & Launch */}
          <div className="lg:col-span-8 space-y-4">
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
              {/* Category Selection */}
              <div className="space-y-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  1. Choisir un domaine de réflexion
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setCategoryFilter('all')}
                    className={`rounded-xl border px-3 py-2.5 text-left transition-colors min-h-[44px] cursor-pointer ${
                      categoryFilter === 'all'
                        ? 'border-blue-600 bg-blue-50/80 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="text-xs font-bold">Tout mélanger</div>
                    <div className="text-[11px] opacity-75 tabular-nums">{REFLEXION_QUIZZES.length} quiz</div>
                  </button>

                  {(Object.keys(QUIZ_CATEGORY_LABELS) as QuizCategory[]).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`rounded-xl border px-3 py-2.5 text-left transition-colors min-h-[44px] cursor-pointer ${
                        categoryFilter === cat
                          ? 'border-blue-600 bg-blue-50/80 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="text-xs font-bold truncate">{QUIZ_CATEGORY_LABELS[cat]}</div>
                      <div className="text-[11px] opacity-75 tabular-nums">{categoryCounts[cat]} quiz</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Difficulty & Session Length */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">2. Niveau</h2>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        {id: 'all', label: 'Tous niveaux'},
                        {id: 'facile', label: 'Accessible'},
                        {id: 'moyen', label: 'Intermédiaire'},
                        {id: 'expert', label: 'Expert'},
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDifficultyFilter(opt.id)}
                        className={`rounded-lg border px-2.5 py-2 text-xs font-semibold min-h-[40px] cursor-pointer ${
                          difficultyFilter === opt.id
                            ? 'border-blue-600 bg-blue-50/80 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    3. Nombre de questions
                  </h2>
                  <div className="grid grid-cols-2 gap-2">
                    {[10, 20, 50, 120].map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setSessionCount(cnt)}
                        className={`rounded-lg border px-2.5 py-2 text-xs font-semibold tabular-nums min-h-[40px] cursor-pointer ${
                          sessionCount === cnt
                            ? 'border-blue-600 bg-blue-50/80 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {cnt === 120 ? 'Défi complet (120)' : `${cnt} questions`}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Extra Toggles + Start CTA */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={timerEnabled}
                      onChange={(e) => setTimerEnabled(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    Chrono 25s par question
                  </label>

                  <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={onlyUnmastered}
                      onChange={(e) => setOnlyUnmastered(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    Uniquement non résolus
                  </label>
                </div>

                <button
                  type="button"
                  disabled={filteredPool.length === 0}
                  onClick={() => startSession()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-45 px-5 py-3 text-sm font-semibold text-white min-h-[46px] cursor-pointer"
                >
                  <Play className="w-4 h-4" aria-hidden="true" />
                  {filteredPool.length === 0
                    ? 'Aucun quiz disponible avec ce filtre'
                    : `Lancer (${Math.min(sessionCount, filteredPool.length)} quiz)`}
                </button>
              </div>
            </section>
          </div>

          {/* Right: Progress Summary */}
          <div className="lg:col-span-4 space-y-4">
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
                  <Brain className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  Progression personnelle
                </h2>
                {stats.totalAnswered > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setStats({masteredIds: [], totalAnswered: 0, totalCorrect: 0, bestStreak: 0})
                    }
                    className="text-xs text-slate-500 hover:text-rose-600 dark:text-slate-400 cursor-pointer"
                  >
                    Réinitialiser
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
                  <div className="text-slate-500 dark:text-slate-400">Maîtrisés</div>
                  <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                    {stats.masteredIds.length}/{REFLEXION_QUIZZES.length}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
                  <div className="text-slate-500 dark:text-slate-400">Précision</div>
                  <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                    {accuracyPct} %
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
                  <div className="text-slate-500 dark:text-slate-400">Meilleure série</div>
                  <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                    {stats.bestStreak}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
                  <div className="text-slate-500 dark:text-slate-400">Réponses</div>
                  <div className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                    {stats.totalAnswered}
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}

      {screen === 'PLAYING' && currentQuiz && (
        <div className="max-w-3xl mx-auto space-y-4">
          {/* Top Progress & Streak Strip */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
              <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                Question {currentIndex + 1} / {deck.length}
              </span>
              <div className="flex items-center gap-3 tabular-nums text-slate-600 dark:text-slate-300">
                <span>Score : {sessionCorrectCount}</span>
                <span>·</span>
                <span>Série : {streak}</span>
                {timerEnabled && (
                  <>
                    <span>·</span>
                    <span
                      className={`inline-flex items-center gap-1 font-mono font-bold ${
                        timeLeft <= 6 ? 'text-rose-600 dark:text-rose-400' : ''
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      {timeLeft}s
                    </span>
                  </>
                )}
              </div>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-200"
                style={{width: `${((currentIndex + (isAnswered ? 1 : 0)) / deck.length) * 100}%`}}
              />
            </div>
          </div>

          {/* Question Card */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>
                {QUIZ_CATEGORY_LABELS[currentQuiz.category]} · {QUIZ_DIFFICULTY_LABELS[currentQuiz.difficulty]} · #{currentQuiz.id}
              </span>

              {!isAnswered && !showHint && (
                <button
                  type="button"
                  onClick={() => setShowHint(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                >
                  <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
                  Afficher un indice
                </button>
              )}
            </div>

            <h2 className="text-lg sm:text-xl font-bold leading-snug text-slate-900 dark:text-white">
              {currentQuiz.question}
            </h2>

            {showHint && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs sm:text-sm text-amber-900 dark:text-amber-200 flex items-start gap-2">
                <HelpCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{currentQuiz.hint}</span>
              </div>
            )}

            {/* 4 Options */}
            <div className="grid grid-cols-1 gap-2.5">
              {currentQuiz.options.map((opt, idx) => {
                const isCorrectOpt = idx === currentQuiz.answerIndex;
                const isUserPick = idx === selectedIndex;

                let btnClass =
                  'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 hover:border-blue-400 hover:bg-blue-50/40 dark:hover:bg-blue-950/30';

                if (isAnswered) {
                  if (isCorrectOpt) {
                    btnClass =
                      'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-950 dark:text-emerald-100';
                  } else if (isUserPick) {
                    btnClass =
                      'border-rose-600 bg-rose-50 dark:bg-rose-950/50 text-rose-950 dark:text-rose-100';
                  } else {
                    btnClass =
                      'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 text-slate-500 dark:text-slate-500 opacity-75';
                  }
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={isAnswered}
                    onClick={() => commitAnswer(idx, false)}
                    className={`w-full text-left rounded-xl border px-4 py-3.5 text-sm font-medium transition-colors min-h-[52px] flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default ${btnClass}`}
                  >
                    <span className="flex items-center gap-3">
                      <span className="font-mono text-xs font-bold opacity-60">{idx + 1}.</span>
                      <span>{opt}</span>
                    </span>
                    {isAnswered && isCorrectOpt && (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                    {isAnswered && isUserPick && !isCorrectOpt && (
                      <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Logical Explanation + Next Action */}
            {isAnswered && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold">
                  {selectedIndex === currentQuiz.answerIndex && !timedOut ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      Bonne réponse !
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                      <XCircle className="w-4 h-4" aria-hidden="true" />
                      {timedOut ? 'Temps écoulé !' : 'Piège !'}
                    </span>
                  )}
                </div>

                <p className="text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {currentQuiz.explanation}
                </p>

                <button
                  type="button"
                  onClick={handleNextQuestion}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 px-5 py-2.5 text-sm font-semibold text-white min-h-[44px] cursor-pointer"
                >
                  {currentIndex + 1 >= deck.length ? 'Voir les résultats' : 'Question suivante'}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {screen === 'SUMMARY' && (
        <div className="max-w-3xl mx-auto space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center space-y-4">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-blue-600/10 text-blue-600 dark:text-blue-400 mx-auto">
              <Trophy className="w-6 h-6" aria-hidden="true" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white font-display">
              Série terminée : {sessionCorrectCount} / {deck.length}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 tabular-nums">
              Réussite : {deck.length > 0 ? Math.round((sessionCorrectCount / deck.length) * 100) : 0} % · Total maîtrisé : {stats.masteredIds.length}/{REFLEXION_QUIZZES.length}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => startSession()}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 px-5 py-3 text-sm font-semibold text-white min-h-[44px] cursor-pointer"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                Nouvelle série aléatoire
              </button>

              {sessionMissed.length > 0 && (
                <button
                  type="button"
                  onClick={() => startSession(sessionMissed.map((m) => m.quiz))}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-5 py-3 text-sm font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[44px] cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  Revoir les {sessionMissed.length} erreur{sessionMissed.length > 1 ? 's' : ''}
                </button>
              )}
            </div>
          </div>

          {sessionMissed.length > 0 && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Révision des questions manquées
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {sessionMissed.map((rec) => (
                  <div key={rec.quiz.id} className="py-3 space-y-1 text-xs sm:text-sm">
                    <div className="font-semibold text-slate-900 dark:text-white">
                      #{rec.quiz.id}. {rec.quiz.question}
                    </div>
                    <div className="text-emerald-700 dark:text-emerald-400 font-medium">
                      Réponse exacte : {rec.quiz.options[rec.quiz.answerIndex]}
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 text-xs">
                      {rec.quiz.explanation}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
