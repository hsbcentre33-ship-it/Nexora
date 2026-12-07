import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  FileCode2,
  Play,
  RotateCcw,
  Terminal,
  Trash2,
  Video,
} from 'lucide-react';
import type {CodingLesson} from '../data/codingLessons';
import {CodeVideoLessons} from './CodeVideoLessons';

type PlaygroundMode = 'lessons' | 'web' | 'js' | 'json_regex';
type WebTab = 'html' | 'css' | 'js';

interface ConsoleEntry {
  id: string;
  level: 'log' | 'warn' | 'error' | 'pass' | 'info';
  text: string;
}

interface SavedWorkspace {
  mode: PlaygroundMode;
  html: string;
  css: string;
  webJs: string;
  jsCode: string;
  jsonInput: string;
  regexPattern: string;
  regexFlags: string;
  regexSample: string;
}

const STORAGE_KEY = 'nexora_code_studio_v1';

const DEFAULT_HTML = `<main class="card">
  <h1>Bonjour Nexora</h1>
  <p id="status">Clique sur le bouton pour tester ton code HTML, CSS et JS.</p>
  <button id="btn">Tester le compteur (0)</button>
</main>`;

const DEFAULT_CSS = `body {
  font-family: system-ui, -apple-system, sans-serif;
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: #f8fafc;
  color: #0f172a;
}
.card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 24px 28px;
  max-width: 380px;
  text-align: center;
  box-shadow: 0 10px 25px rgba(15, 23, 42, 0.06);
}
button {
  margin-top: 12px;
  background: #2563eb;
  color: #ffffff;
  border: none;
  border-radius: 10px;
  padding: 10px 18px;
  font-weight: 600;
  cursor: pointer;
}
button:hover { background: #1d4ed8; }`;

const DEFAULT_WEB_JS = `let count = 0;
const btn = document.getElementById('btn');
const status = document.getElementById('status');

btn.addEventListener('click', () => {
  count += 1;
  btn.textContent = 'Tester le compteur (' + count + ')';
  status.textContent = 'Super ! Événement exécuté #' + count;
  console.log('Clic détecté -> compteur =', count);
});`;

const DEFAULT_JS_ALGO = `// Écris tes fonctions et vérifie-les avec assertEgal(obtenu, attendu, nom)
function estPremier(n) {
  if (n < 2) return false;
  for (let i = 2; i * i <= n; i++) {
    if (n % i === 0) return false;
  }
  return true;
}

function factorielle(n) {
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

console.log('Nombres premiers <= 20 :', [2, 3, 5, 7, 11, 13, 17, 19].filter(estPremier));
console.log('5! =', factorielle(5));

// Tests automatiques
assertEgal(estPremier(17), true, '17 est premier');
assertEgal(estPremier(15), false, '15 n’est pas premier');
assertEgal(factorielle(6), 720, 'Factorielle de 6 = 720');`;

const PRESETS: Array<{
  id: string;
  label: string;
  mode: PlaygroundMode;
  apply: Partial<SavedWorkspace>;
}> = [
  {
    id: 'web-counter',
    label: 'Site Web · Carte & Compteur',
    mode: 'web',
    apply: {html: DEFAULT_HTML, css: DEFAULT_CSS, webJs: DEFAULT_WEB_JS},
  },
  {
    id: 'web-reflex',
    label: 'Jeu Web · Test de Réflexe',
    mode: 'web',
    apply: {
      html: `<div class="box">
  <h2>Test de Réflexe</h2>
  <p id="msg">Appuie sur Démarrer puis clique dès que le bouton devient vert !</p>
  <button id="go">Démarrer</button>
</div>`,
      css: `body { font-family: system-ui, sans-serif; display: grid; place-items: center; min-height: 100vh; margin: 0; background: #0f172a; color: #f8fafc; }
.box { text-align: center; padding: 24px; border-radius: 16px; border: 1px solid #334155; background: #1e293b; width: 320px; }
button { margin-top: 12px; padding: 12px 22px; border-radius: 10px; border: 0; font-weight: 700; cursor: pointer; background: #3b82f6; color: #fff; }`,
      webJs: `const btn = document.getElementById('go');
const msg = document.getElementById('msg');
let state = 'idle', start = 0, timer = null;

btn.onclick = () => {
  if (state === 'idle') {
    state = 'wait';
    btn.style.background = '#f59e0b';
    btn.textContent = 'Attends le vert…';
    timer = setTimeout(() => {
      state = 'ready';
      start = performance.now();
      btn.style.background = '#10b981';
      btn.textContent = 'CLIQUE !';
    }, 1000 + Math.random() * 1800);
  } else if (state === 'wait') {
    clearTimeout(timer);
    state = 'idle';
    btn.style.background = '#ef4444';
    btn.textContent = 'Trop tôt ! Réessayer';
  } else if (state === 'ready') {
    const ms = Math.round(performance.now() - start);
    state = 'idle';
    btn.style.background = '#3b82f6';
    btn.textContent = 'Rejouer';
    msg.textContent = 'Temps de réaction : ' + ms + ' ms !';
    console.log('Réflexe :', ms + ' ms');
  }
};`,
    },
  },
  {
    id: 'js-tests',
    label: 'JavaScript · Algorithmes & Tests',
    mode: 'js',
    apply: {jsCode: DEFAULT_JS_ALGO},
  },
  {
    id: 'js-password',
    label: 'JavaScript · Générateur de Mot de Passe',
    mode: 'js',
    apply: {
      jsCode: `function genererMotDePasse(longueur = 16) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*';
  const arr = new Uint32Array(longueur);
  crypto.getRandomValues(arr);
  return Array.from(arr, (n) => chars[n % chars.length]).join('');
}

const pwd = genererMotDePasse(16);
console.log('Mot de passe généré :', pwd);
assertEgal(pwd.length, 16, 'Longueur exacte de 16 caractères');`,
    },
  },
];

const DEFAULT_WORKSPACE: SavedWorkspace = {
  mode: 'web',
  html: DEFAULT_HTML,
  css: DEFAULT_CSS,
  webJs: DEFAULT_WEB_JS,
  jsCode: DEFAULT_JS_ALGO,
  jsonInput: '{\n  "projet": "Nexora",\n  "horsLigne": true,\n  "modules": ["3D", "Quiz", "Cyber", "Code"]\n}',
  regexPattern: '\\b[A-Z][a-z]+\\b',
  regexFlags: 'g',
  regexSample: 'Bonjour Paris, Tokyo et Alger fonctionnent hors ligne avec Nexora.',
};

function loadWorkspace(): SavedWorkspace {
  if (typeof window === 'undefined') return DEFAULT_WORKSPACE;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_WORKSPACE;
    return {...DEFAULT_WORKSPACE, ...(JSON.parse(raw) as Partial<SavedWorkspace>)};
  } catch {
    return DEFAULT_WORKSPACE;
  }
}

export const CodePlaygroundPanel: React.FC = () => {
  const [ws, setWs] = useState<SavedWorkspace>(loadWorkspace);
  const [webTab, setWebTab] = useState<WebTab>('html');
  const [autoRunWeb, setAutoRunWeb] = useState<boolean>(true);
  const [previewSrcDoc, setPreviewSrcDoc] = useState<string>('');
  const [consoleLogs, setConsoleLogs] = useState<ConsoleEntry[]>([]);
  const [runTimeMs, setRunTimeMs] = useState<number | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  const workerRef = useRef<Worker | null>(null);
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(ws));
    } catch {
      // Ignore quota errors
    }
  }, [ws]);

  const appendLog = useCallback((level: ConsoleEntry['level'], text: string) => {
    setConsoleLogs((prev) => [
      ...prev.slice(-90),
      {id: `${Date.now()}-${Math.random()}`, level, text},
    ]);
  }, []);

  // Listen to sandboxed iframe console messages
  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      const data = ev.data as {
        __nexoraSandbox?: boolean;
        level?: ConsoleEntry['level'];
        text?: string;
      };
      if (!data || !data.__nexoraSandbox || !data.text) return;
      appendLog(data.level ?? 'log', data.text);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [appendLog]);

  const buildWebSrcDoc = useCallback((html: string, css: string, js: string) => {
    const safeCloseScript = '</' + 'script>';
    return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <style>${css}</style>
  <script>
    (function(){
      const send = (level, args) => {
        try {
          const text = Array.from(args).map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ');
          parent.postMessage({ __nexoraSandbox: true, level, text }, '*');
        } catch(e) {}
      };
      console.log = (...a) => send('log', a);
      console.warn = (...a) => send('warn', a);
      console.error = (...a) => send('error', a);
      window.onerror = (msg, _src, line) => {
        send('error', ['Erreur ligne ' + line + ' : ' + msg]);
      };
    })();
  ${safeCloseScript}
</head>
<body>
${html}
<script>
try {
${js}
} catch (err) {
  console.error(err && err.message ? err.message : String(err));
}
${safeCloseScript}
</body>
</html>`;
  }, []);

  const runWebCode = useCallback(() => {
    setConsoleLogs([]);
    setPreviewSrcDoc(buildWebSrcDoc(ws.html, ws.css, ws.webJs));
  }, [buildWebSrcDoc, ws.html, ws.css, ws.webJs]);

  // Auto-update preview in Web mode
  useEffect(() => {
    if (ws.mode !== 'web' || !autoRunWeb) return;
    const id = window.setTimeout(() => {
      setPreviewSrcDoc(buildWebSrcDoc(ws.html, ws.css, ws.webJs));
    }, 320);
    return () => window.clearTimeout(id);
  }, [ws.mode, ws.html, ws.css, ws.webJs, autoRunWeb, buildWebSrcDoc]);

  // Cleanup active JS worker on unmount
  useEffect(() => {
    return () => {
      if (workerRef.current) workerRef.current.terminate();
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    };
  }, []);

  const runJsWorker = useCallback(() => {
    if (workerRef.current) workerRef.current.terminate();
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    setConsoleLogs([]);
    setRunTimeMs(null);

    const workerScript = `
      const send = (level, text) => self.postMessage({ level, text });
      const fmt = (v) => {
        if (typeof v === 'string') return v;
        try { return JSON.stringify(v); } catch { return String(v); }
      };
      console.log = (...a) => send('log', a.map(fmt).join(' '));
      console.warn = (...a) => send('warn', a.map(fmt).join(' '));
      console.error = (...a) => send('error', a.map(fmt).join(' '));
      function assertEgal(obtenu, attendu, nom = 'Test') {
        const ok = JSON.stringify(obtenu) === JSON.stringify(attendu);
        if (ok) {
          send('pass', 'PASS · ' + nom + ' (' + fmt(obtenu) + ')');
        } else {
          send('error', 'FAIL · ' + nom + ' : obtenu ' + fmt(obtenu) + ' ≠ attendu ' + fmt(attendu));
        }
      }
      self.onmessage = (ev) => {
        const t0 = performance.now();
        try {
          const fn = new Function('assertEgal', ev.data);
          fn(assertEgal);
          self.postMessage({ done: true, ms: Math.round((performance.now() - t0) * 100) / 100 });
        } catch (err) {
          send('error', err && err.message ? err.message : String(err));
          self.postMessage({ done: true, ms: Math.round((performance.now() - t0) * 100) / 100 });
        }
      };
    `;

    const blob = new Blob([workerScript], {type: 'application/javascript'});
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);
    workerRef.current = worker;

    timeoutRef.current = window.setTimeout(() => {
      worker.terminate();
      URL.revokeObjectURL(url);
      appendLog('error', 'Exécution arrêtée : délai maximum (2s) dépassé (boucle infinie ?).');
    }, 2000);

    worker.onmessage = (ev) => {
      const data = ev.data as {done?: boolean; ms?: number; level?: ConsoleEntry['level']; text?: string};
      if (data.done) {
        if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
        worker.terminate();
        URL.revokeObjectURL(url);
        setRunTimeMs(data.ms ?? 0);
        return;
      }
      if (data.text) {
        appendLog(data.level ?? 'log', data.text);
      }
    };

    worker.onerror = (err) => {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
      worker.terminate();
      URL.revokeObjectURL(url);
      appendLog('error', err.message || 'Erreur de syntaxe JavaScript.');
    };

    worker.postMessage(ws.jsCode);
  }, [ws.jsCode, appendLog]);

  // JSON & Regex live evaluation
  const jsonValidation = useMemo(() => {
    try {
      const parsed = JSON.parse(ws.jsonInput);
      return {ok: true, formatted: JSON.stringify(parsed, null, 2), error: null};
    } catch (err) {
      return {ok: false, formatted: '', error: err instanceof Error ? err.message : 'JSON invalide'};
    }
  }, [ws.jsonInput]);

  const regexEvaluation = useMemo(() => {
    if (!ws.regexPattern) return {ok: true, matches: [] as string[], error: null};
    try {
      const flags = ws.regexFlags.includes('g') ? ws.regexFlags : `${ws.regexFlags}g`;
      const re = new RegExp(ws.regexPattern, flags);
      const matches: string[] = [];
      let m: RegExpExecArray | null;
      let guard = 0;
      while ((m = re.exec(ws.regexSample)) !== null && guard < 100) {
        matches.push(m[0]);
        if (m[0].length === 0) re.lastIndex += 1;
        guard += 1;
      }
      return {ok: true, matches, error: null};
    } catch (err) {
      return {ok: false, matches: [] as string[], error: err instanceof Error ? err.message : 'Regex invalide'};
    }
  }, [ws.regexPattern, ws.regexFlags, ws.regexSample]);

  const activeEditorValue =
    ws.mode === 'js'
      ? ws.jsCode
      : webTab === 'html'
        ? ws.html
        : webTab === 'css'
          ? ws.css
          : ws.webJs;

  const updateActiveEditorValue = (val: string) => {
    if (ws.mode === 'js') {
      setWs((prev) => ({...prev, jsCode: val}));
    } else if (webTab === 'html') {
      setWs((prev) => ({...prev, html: val}));
    } else if (webTab === 'css') {
      setWs((prev) => ({...prev, css: val}));
    } else {
      setWs((prev) => ({...prev, webJs: val}));
    }
  };

  const handleCopyCode = async () => {
    const content = ws.mode === 'json_regex' ? ws.jsonInput : activeEditorValue;
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard deny
    }
  };

  const handleDownloadCode = () => {
    const content =
      ws.mode === 'web'
        ? buildWebSrcDoc(ws.html, ws.css, ws.webJs)
        : ws.mode === 'js'
          ? ws.jsCode
          : ws.jsonInput;
    const filename =
      ws.mode === 'web' ? 'projet-nexora.html' : ws.mode === 'js' ? 'script-nexora.js' : 'donnees.json';
    const blob = new Blob([content], {type: 'text/plain;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleTryLessonCode = useCallback((lesson: CodingLesson) => {
    setConsoleLogs([]);
    setWs((prev) => ({
      ...prev,
      mode: lesson.targetMode,
      html: lesson.starterHtml ?? prev.html,
      css: lesson.starterCss ?? prev.css,
      webJs: lesson.starterWebJs ?? prev.webJs,
      jsCode: lesson.starterJs ?? prev.jsCode,
    }));
  }, []);

  return (
    <div className="space-y-4">
      {/* Header Strip */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white font-display">
            Atelier Code, Vidéos &amp; Test
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Apprends avec les 6 leçons vidéo guidées puis teste ton HTML/CSS/JS, JavaScript, JSON et Regex hors ligne.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 shrink-0">
          {(
            [
              {id: 'lessons', label: 'Leçons Vidéo (6)'},
              {id: 'web', label: 'HTML / CSS / JS'},
              {id: 'js', label: 'JavaScript & Tests'},
              {id: 'json_regex', label: 'JSON & Regex'},
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setWs((prev) => ({...prev, mode: m.id}))}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors min-h-[36px] cursor-pointer ${
                ws.mode === m.id
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {m.id === 'lessons' && <Video className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />}
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {ws.mode === 'lessons' ? (
        <CodeVideoLessons onTryLessonCode={handleTryLessonCode} />
      ) : (
        <>

      {/* Presets Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setWs((prev) => ({...prev, mode: p.mode, ...p.apply}));
                setConsoleLogs([]);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <FileCode2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copié' : 'Copier'}
          </button>
          <button
            type="button"
            onClick={handleDownloadCode}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Exporter
          </button>
          <button
            type="button"
            onClick={() => {
              setWs(DEFAULT_WORKSPACE);
              setConsoleLogs([]);
            }}
            className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset
          </button>
        </div>
      </div>

      {ws.mode !== 'json_regex' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Left: Code Editor */}
          <div className="lg:col-span-6 rounded-2xl border border-slate-800 bg-slate-950 text-slate-100 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 bg-slate-900 border-b border-slate-800">
              {ws.mode === 'web' ? (
                <div className="flex items-center gap-1">
                  {(
                    [
                      {id: 'html', label: 'index.html'},
                      {id: 'css', label: 'style.css'},
                      {id: 'js', label: 'script.js'},
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setWebTab(t.id)}
                      className={`px-2.5 py-1 rounded-md font-mono text-xs font-semibold cursor-pointer ${
                        webTab === t.id
                          ? 'bg-slate-800 text-cyan-300'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              ) : (
                <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-cyan-300 px-1">
                  <Code2 className="w-4 h-4" aria-hidden="true" />
                  main.js (Web Worker isolé)
                </span>
              )}

              <div className="flex items-center gap-2">
                {ws.mode === 'web' && (
                  <label className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoRunWeb}
                      onChange={(e) => setAutoRunWeb(e.target.checked)}
                    />
                    Auto
                  </label>
                )}
                <button
                  type="button"
                  onClick={ws.mode === 'web' ? runWebCode : runJsWorker}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  Exécuter
                </button>
              </div>
            </div>

            <textarea
              value={activeEditorValue}
              onChange={(e) => updateActiveEditorValue(e.target.value)}
              spellCheck={false}
              aria-label="Éditeur de code"
              className="flex-1 min-h-[340px] lg:min-h-[430px] w-full bg-slate-950 p-4 font-mono text-xs sm:text-[13px] leading-relaxed text-slate-100 focus:outline-none resize-y"
            />
          </div>

          {/* Right: Live Preview & Console */}
          <div className="lg:col-span-6 flex flex-col gap-3">
            {ws.mode === 'web' && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white overflow-hidden">
                <div className="px-3.5 py-2 bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Aperçu Web isolé (Sandbox)
                </div>
                <iframe
                  title="Aperçu du code web"
                  sandbox="allow-scripts"
                  srcDoc={previewSrcDoc}
                  className="w-full h-[250px] bg-white block"
                />
              </div>
            )}

            <div className="flex-1 rounded-2xl border border-slate-800 bg-slate-950 text-slate-100 flex flex-col overflow-hidden">
              <div className="flex items-center justify-between px-3.5 py-2 bg-slate-900 border-b border-slate-800 text-xs">
                <span className="inline-flex items-center gap-2 font-mono font-semibold text-slate-200">
                  <Terminal className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  Console &amp; Tests
                  {runTimeMs !== null && ws.mode === 'js' && (
                    <span className="text-slate-400 tabular-nums font-normal">
                      · {runTimeMs} ms
                    </span>
                  )}
                </span>
                {consoleLogs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setConsoleLogs([])}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                    Vider
                  </button>
                )}
              </div>

              <div
                className={`p-3.5 font-mono text-xs space-y-1.5 overflow-y-auto ${
                  ws.mode === 'web' ? 'h-[155px]' : 'flex-1 min-h-[360px]'
                }`}
              >
                {consoleLogs.length === 0 ? (
                  <p className="text-slate-500">
                    {ws.mode === 'js'
                      ? 'Clique sur « Exécuter » pour lancer ton script et tes assertions assertEgal().'
                      : 'Les appels console.log() et erreurs s’afficheront ici.'}
                  </p>
                ) : (
                  consoleLogs.map((entry) => (
                    <div
                      key={entry.id}
                      className={`whitespace-pre-wrap break-words ${
                        entry.level === 'error'
                          ? 'text-rose-400'
                          : entry.level === 'warn'
                            ? 'text-amber-300'
                            : entry.level === 'pass'
                              ? 'text-emerald-400 font-semibold'
                              : 'text-slate-200'
                      }`}
                    >
                      {entry.text}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* JSON & REGEX VALIDATION SANDBOX */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Validateur &amp; Formateur JSON
              </h2>
              {jsonValidation.ok && (
                <button
                  type="button"
                  onClick={() => setWs((p) => ({...p, jsonInput: jsonValidation.formatted}))}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Indenter proprement
                </button>
              )}
            </div>

            <textarea
              value={ws.jsonInput}
              onChange={(e) => setWs((p) => ({...p, jsonInput: e.target.value}))}
              rows={11}
              spellCheck={false}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 p-3 font-mono text-xs"
            />

            <div
              className={`rounded-xl px-3 py-2 text-xs font-medium ${
                jsonValidation.ok
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
              }`}
            >
              {jsonValidation.ok ? 'JSON valide !' : `Erreur : ${jsonValidation.error}`}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Testeur d’Expressions Régulières (RegExp)
            </h2>

            <div className="flex gap-2">
              <input
                type="text"
                value={ws.regexPattern}
                onChange={(e) => setWs((p) => ({...p, regexPattern: e.target.value}))}
                placeholder="Motif RegExp"
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-xs"
              />
              <input
                type="text"
                value={ws.regexFlags}
                onChange={(e) => setWs((p) => ({...p, regexFlags: e.target.value}))}
                placeholder="g"
                className="w-16 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-xs text-center"
              />
            </div>

            <textarea
              value={ws.regexSample}
              onChange={(e) => setWs((p) => ({...p, regexSample: e.target.value}))}
              rows={5}
              placeholder="Texte de test…"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-xs"
            />

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 space-y-1.5 text-xs">
              {regexEvaluation.ok ? (
                <>
                  <div className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                    Correspondances trouvées ({regexEvaluation.matches.length}) :
                  </div>
                  <div className="font-mono text-blue-600 dark:text-blue-400 break-words">
                    {regexEvaluation.matches.length > 0
                      ? regexEvaluation.matches.join(' · ')
                      : '(Aucune correspondance)'}
                  </div>
                </>
              ) : (
                <div className="text-rose-600 dark:text-rose-400">{regexEvaluation.error}</div>
              )}
            </div>
          </section>
        </div>
      )}
        </>
      )}
    </div>
  );
};
