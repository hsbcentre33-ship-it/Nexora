import React, {useEffect, useRef, useState} from 'react';
import {
  ArrowLeftRight,
  Check,
  Copy,
  Keyboard,
  Languages,
  Loader2,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {cacheOnlineTranslation, translateOffline} from '../utils/offlineTranslator';

const LANGUAGES = [
  {code: 'fr', label: 'Français', speechLang: 'fr-FR'},
  {code: 'en', label: 'Anglais (English)', speechLang: 'en-US'},
  {code: 'ar', label: 'Arabe (العربية)', speechLang: 'ar-SA'},
  {code: 'es', label: 'Espagnol (Español)', speechLang: 'es-ES'},
  {code: 'de', label: 'Allemand (Deutsch)', speechLang: 'de-DE'},
  {code: 'it', label: 'Italien (Italiano)', speechLang: 'it-IT'},
  {code: 'pt', label: 'Portugais (Português)', speechLang: 'pt-PT'},
  {code: 'tr', label: 'Turc (Türkçe)', speechLang: 'tr-TR'},
  {code: 'ja', label: 'Japonais (日本語)', speechLang: 'ja-JP'},
  {code: 'zh', label: 'Chinois (中文)', speechLang: 'zh-CN'},
  {code: 'ko', label: 'Coréen (한국어)', speechLang: 'ko-KR'},
  {code: 'ru', label: 'Russe (Русский)', speechLang: 'ru-RU'},
];

const VOICE_OPTIONS = [
  {id: 'mirror', label: 'Miroir de votre voix (par défaut)'},
  {id: 'Kore', label: 'Kore — Claire et posée'},
  {id: 'Puck', label: 'Puck — Vive et expressive'},
  {id: 'Zephyr', label: 'Zephyr — Douce et naturelle'},
  {id: 'Charon', label: 'Charon — Grave et chaleureuse'},
  {id: 'Fenrir', label: 'Fenrir — Dynamique'},
];

interface TranscriptEntry {
  id: string;
  speaker: 'input' | 'output';
  text: string;
}

interface TextTranslationResult {
  translatedText: string;
  detectedLanguage: string;
  pronunciation?: string;
  alternatives?: string[];
  example?: string;
}

interface SavedTranslation {
  id: string;
  source: string;
  translated: string;
  targetLang: string;
}

function floatTo16BitPCMBase64(float32Array: Float32Array): string {
  const buffer = new ArrayBuffer(float32Array.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32Array.length; i++) {
    const s = Math.max(-1, Math.min(1, float32Array[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64PCMToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const float32 = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    float32[i] = view.getInt16(i * 2, true) / 32768;
  }
  return float32;
}

export const LiveTranslatePanel: React.FC = () => {
  const [translateMode, setTranslateMode] = useState<'text' | 'voice'>('text');

  // Text & Word Translation State
  const [sourceLang, setSourceLang] = useState<string>('auto');
  const [textTargetLang, setTextTargetLang] = useState<string>('en');
  const [sourceText, setSourceText] = useState<string>('');
  const [textResult, setTextResult] = useState<TextTranslationResult | null>(null);
  const [textLoading, setTextLoading] = useState<boolean>(false);
  const [textError, setTextError] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState<boolean>(false);
  const [isSpeakingText, setIsSpeakingText] = useState<boolean>(false);
  const [recentTranslations, setRecentTranslations] = useState<SavedTranslation[]>(() => {
    try {
      const raw = localStorage.getItem('nexora_recent_translations_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as SavedTranslation[]) : [];
    } catch {
      return [];
    }
  });
  const textAbortRef = useRef<AbortController | null>(null);
  const debounceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('nexora_recent_translations_v1', JSON.stringify(recentTranslations));
    } catch {
      // ignore quota
    }
  }, [recentTranslations]);

  // Live Voice Translation State
  const [targetLang, setTargetLang] = useState('en');
  const [voiceName, setVoiceName] = useState('mirror');
  const [status, setStatus] = useState<'idle' | 'connecting' | 'live'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const wsReadyRef = useRef<boolean>(false);
  const speechRecRef = useRef<{stop: () => void} | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);

  const translateWithGooglePublic = async (
    clean: string,
    srcLang: string,
    dstLang: string,
    signal?: AbortSignal,
  ): Promise<TextTranslationResult> => {
    const sl = srcLang === 'auto' ? 'auto' : srcLang;
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(
      sl,
    )}&tl=${encodeURIComponent(dstLang)}&dt=t&dt=bd&dt=rm&q=${encodeURIComponent(clean)}`;
    const res = await fetch(url, {signal});
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('json')) throw new Error('TRANSLATE_PUBLIC_FAILED');
    const raw = (await res.json()) as unknown[];

    const segments = Array.isArray(raw?.[0]) ? (raw[0] as unknown[][]) : [];
    const translatedParts: string[] = [];
    let pronunciation: string | undefined;

    for (const seg of segments) {
      if (!Array.isArray(seg)) continue;
      if (typeof seg[0] === 'string' && seg[0].length > 0) {
        translatedParts.push(seg[0]);
      }
      if (!pronunciation && typeof seg[2] === 'string' && seg[2].trim()) {
        pronunciation = seg[2].trim();
      }
    }

    const translatedText = translatedParts.join('').trim();
    if (!translatedText) throw new Error('TRANSLATE_EMPTY');

    const detectedCode = typeof raw?.[2] === 'string' ? raw[2] : srcLang;
    const detectedLabel =
      LANGUAGES.find((l) => l.code === detectedCode)?.label || detectedCode.toUpperCase();

    const alternatives: string[] = [];
    if (Array.isArray(raw?.[1])) {
      for (const group of raw[1] as unknown[][]) {
        if (Array.isArray(group) && Array.isArray(group[1])) {
          for (const alt of group[1]) {
            if (
              typeof alt === 'string' &&
              alt.trim() &&
              alt.trim().toLowerCase() !== translatedText.toLowerCase() &&
              !alternatives.includes(alt.trim())
            ) {
              alternatives.push(alt.trim());
              if (alternatives.length >= 4) break;
            }
          }
        }
        if (alternatives.length >= 4) break;
      }
    }

    return {
      translatedText,
      detectedLanguage: detectedLabel,
      pronunciation,
      alternatives: alternatives.length > 0 ? alternatives : undefined,
    };
  };

  const resolveTextTranslation = async (
    clean: string,
    srcLang: string,
    dstLang: string,
    signal?: AbortSignal,
  ): Promise<TextTranslationResult> => {
    // 1. Try backend /api/translate/text only when hosted with Express server
    try {
      const res = await fetch('/api/translate/text', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          text: clean,
          sourceLang: srcLang,
          targetLang: dstLang,
        }),
        signal,
      });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const data = (await res.json()) as TextTranslationResult & {error?: string};
        if (data.translatedText) {
          return data;
        }
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') throw err;
    }

    // 2. Fallback to direct CORS translation (works on GitHub Pages & static hosts)
    try {
      return await translateWithGooglePublic(clean, srcLang, dstLang, signal);
    } catch (err) {
      if ((err as Error).name === 'AbortError') throw err;
    }

    // 3. Final built-in offline dictionary fallback
    return translateOffline(clean, srcLang, dstLang);
  };

  const runTextTranslation = async (
    textToTranslate: string,
    srcLang: string,
    dstLang: string,
    saveToHistory = false,
  ) => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    const clean = textToTranslate.trim();
    if (!clean) {
      setTextResult(null);
      setTextError(null);
      return;
    }

    textAbortRef.current?.abort();
    const controller = new AbortController();
    textAbortRef.current = controller;

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const offlineRes = translateOffline(clean, srcLang, dstLang);
      setTextResult(offlineRes);
      setTextError(null);
      setTextLoading(false);
      if (saveToHistory && offlineRes.translatedText) {
        setRecentTranslations((prev) => {
          const filtered = prev.filter(
            (item) => !(item.source === clean && item.targetLang === dstLang),
          );
          return [
            {
              id: `${Date.now()}`,
              source: clean,
              translated: offlineRes.translatedText,
              targetLang: dstLang,
            },
            ...filtered.slice(0, 9),
          ];
        });
      }
      return;
    }

    setTextLoading(true);
    setTextError(null);

    try {
      const data = await resolveTextTranslation(clean, srcLang, dstLang, controller.signal);

      cacheOnlineTranslation(clean, dstLang, data);
      setTextResult(data);
      if (saveToHistory && data.translatedText) {
        setRecentTranslations((prev) => {
          const filtered = prev.filter(
            (item) => !(item.source === clean && item.targetLang === dstLang),
          );
          return [
            {
              id: `${Date.now()}`,
              source: clean,
              translated: data.translatedText,
              targetLang: dstLang,
            },
            ...filtered.slice(0, 9),
          ];
        });
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      setTextResult(translateOffline(clean, srcLang, dstLang));
      setTextError(null);
    } finally {
      setTextLoading(false);
    }
  };

  // Automatic instant translation after brief typing pause
  useEffect(() => {
    if (translateMode !== 'text') return;
    const trimmed = sourceText.trim();
    if (!trimmed) {
      setTextResult(null);
      setTextError(null);
      return;
    }
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      void runTextTranslation(trimmed, sourceLang, textTargetLang, false);
    }, 450);
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, [sourceText, sourceLang, textTargetLang, translateMode]);

  const handleSwapLanguages = () => {
    if (sourceLang === 'auto') {
      const prevTarget = textTargetLang;
      setSourceLang(prevTarget);
      setTextTargetLang(prevTarget === 'fr' ? 'en' : 'fr');
    } else {
      const prevSrc = sourceLang;
      setSourceLang(textTargetLang);
      setTextTargetLang(prevSrc);
    }
    if (textResult?.translatedText) {
      setSourceText(textResult.translatedText);
    }
  };

  const handleCopyTranslation = async () => {
    if (!textResult?.translatedText) return;
    try {
      await navigator.clipboard.writeText(textResult.translatedText);
      setCopiedText(true);
      window.setTimeout(() => setCopiedText(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleSpeakTranslation = () => {
    if (!textResult?.translatedText || !window.speechSynthesis) return;
    if (isSpeakingText) {
      window.speechSynthesis.cancel();
      setIsSpeakingText(false);
      return;
    }
    window.speechSynthesis.cancel();
    const langInfo = LANGUAGES.find((l) => l.code === textTargetLang);
    const utterance = new SpeechSynthesisUtterance(textResult.translatedText);
    utterance.lang = langInfo?.speechLang || textTargetLang;
    utterance.onend = () => setIsSpeakingText(false);
    utterance.onerror = () => setIsSpeakingText(false);
    setIsSpeakingText(true);
    window.speechSynthesis.speak(utterance);
  };

  const stopSession = () => {
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // ignore
      }
      speechRecRef.current = null;
    }
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (inputCtxRef.current) {
      inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }
    if (outputCtxRef.current) {
      outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }
    if (wsRef.current) {
      if (wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({type: 'stop'}));
      }
      wsRef.current.close();
      wsRef.current = null;
    }
    wsReadyRef.current = false;
    nextStartTimeRef.current = 0;
    setStatus('idle');
  };

  useEffect(() => {
    return () => {
      stopSession();
      textAbortRef.current?.abort();
      window.speechSynthesis?.cancel();
    };
  }, []);

  const playPcmChunk = (base64Audio: string) => {
    const ctx = outputCtxRef.current;
    if (!ctx) return;

    const floatData = base64PCMToFloat32(base64Audio);
    if (floatData.length === 0) return;

    const audioBuffer = ctx.createBuffer(1, floatData.length, 24000);
    audioBuffer.getChannelData(0).set(floatData);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    if (nextStartTimeRef.current < now) {
      nextStartTimeRef.current = now;
    }
    source.start(nextStartTimeRef.current);
    nextStartTimeRef.current += audioBuffer.duration;
  };

  const appendTranscript = (speaker: 'input' | 'output', text: string) => {
    if (!text.trim()) return;
    setTranscripts((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.speaker === speaker) {
        return [
          ...prev.slice(0, -1),
          {...last, text: `${last.text} ${text}`.trim()},
        ];
      }
      return [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          speaker,
          text: text.trim(),
        },
      ];
    });
  };

  const startBrowserVoiceInterpreter = (): boolean => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        continuous: boolean;
        interimResults: boolean;
        onresult: (e: {
          resultIndex: number;
          results: ArrayLike<{isFinal?: boolean; 0: {transcript: string}}>;
        }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        continuous: boolean;
        interimResults: boolean;
        onresult: (e: {
          resultIndex: number;
          results: ArrayLike<{isFinal?: boolean; 0: {transcript: string}}>;
        }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };

    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechCtor) return false;

    const rec = new SpeechCtor();
    rec.lang = 'fr-FR';
    rec.continuous = true;
    rec.interimResults = false;
    speechRecRef.current = rec;
    setStatus('live');

    rec.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const resultItem = event.results[i];
        const spoken = resultItem?.[0]?.transcript?.trim();
        if (!spoken) continue;
        appendTranscript('input', spoken);
        void resolveTextTranslation(spoken, 'auto', targetLang).then((translated) => {
          if (!translated.translatedText) return;
          appendTranscript('output', translated.translatedText);
          if (window.speechSynthesis) {
            const langInfo = LANGUAGES.find((l) => l.code === targetLang);
            const utter = new SpeechSynthesisUtterance(translated.translatedText);
            utter.lang = langInfo?.speechLang || targetLang;
            window.speechSynthesis.speak(utter);
          }
        });
      }
    };

    rec.onerror = () => {
      setError('Reconnaissance vocale arrêtée. Utilisez « Écrire & Traduire » + « Écouter » si besoin.');
      stopSession();
    };
    rec.onend = () => {
      if (speechRecRef.current === rec) {
        speechRecRef.current = null;
        setStatus('idle');
      }
    };

    try {
      rec.start();
      return true;
    } catch {
      speechRecRef.current = null;
      return false;
    }
  };

  const startSession = async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setError('La traduction vocale en direct nécessite Internet. Utilisez « Écrire & Traduire » + l’écoute audio hors ligne.');
      return;
    }
    setError(null);
    setStatus('connecting');

    const isStaticHost =
      typeof window !== 'undefined' && window.location.hostname.endsWith('.github.io');
    if (isStaticHost) {
      if (!startBrowserVoiceInterpreter()) {
        setStatus('idle');
        setError('La traduction vocale directe n’est pas supportée par ce navigateur. Utilisez « Écrire & Traduire » + « Écouter » juste à gauche.');
      }
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      streamRef.current = stream;

      const inputCtx = new AudioContext({sampleRate: 16000});
      const outputCtx = new AudioContext({sampleRate: 24000});
      await inputCtx.resume().catch(() => {});
      await outputCtx.resume().catch(() => {});
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws/translate`);
      wsRef.current = ws;
      wsReadyRef.current = false;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'start',
            targetLanguageCode: targetLang,
            voiceName,
          }),
        );
      };

      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data) as {
          type: string;
          text?: string;
          audio?: string;
          error?: string;
        };

        if (msg.type === 'ready') {
          wsReadyRef.current = true;
          setStatus('live');
          const source = inputCtx.createMediaStreamSource(stream);
          const processor = inputCtx.createScriptProcessor(4096, 1, 1);
          processorRef.current = processor;

          processor.onaudioprocess = (e) => {
            if (ws.readyState !== WebSocket.OPEN) return;
            const channel = e.inputBuffer.getChannelData(0);
            const pcmBase64 = floatTo16BitPCMBase64(channel);
            ws.send(JSON.stringify({type: 'audio', audio: pcmBase64}));
          };

          source.connect(processor);
          processor.connect(inputCtx.destination);
        } else if (msg.type === 'inputTranscript' && msg.text) {
          appendTranscript('input', msg.text);
        } else if (msg.type === 'outputTranscript' && msg.text) {
          appendTranscript('output', msg.text);
        } else if (msg.type === 'audio' && msg.audio) {
          playPcmChunk(msg.audio);
        } else if (msg.type === 'error') {
          setError(msg.error || 'Erreur de traduction vocale.');
          stopSession();
        } else if (msg.type === 'closed') {
          stopSession();
        }
      };

      ws.onerror = () => {
        const hadReady = wsReadyRef.current;
        stopSession();
        if (!hadReady && startBrowserVoiceInterpreter()) {
          return;
        }
        setError('Traduction vocale indisponible pour le moment. Utilisez « Écrire & Traduire » + « Écouter ».');
      };
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'accéder au microphone.",
      );
      stopSession();
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Mode Switcher */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 md:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-white">
              Traduction instantanée Nexora
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Écrivez un mot ou une phrase pour le traduire immédiatement, ou activez l'interprète vocal en direct.
            </p>
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 shrink-0">
            <button
              type="button"
              onClick={() => setTranslateMode('text')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap min-h-[38px] cursor-pointer ${
                translateMode === 'text'
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Keyboard className="w-4 h-4" aria-hidden="true" />
              Écrire & Traduire
            </button>
            <button
              type="button"
              onClick={() => setTranslateMode('voice')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap min-h-[38px] cursor-pointer ${
                translateMode === 'voice'
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Mic className="w-4 h-4" aria-hidden="true" />
              Voix en direct
            </button>
          </div>
        </div>

        {translateMode === 'text' ? (
          <div className="mt-6 space-y-5">
            {/* Language Selection Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <select
                aria-label="Langue source"
                value={sourceLang}
                onChange={(e) => setSourceLang(e.target.value)}
                className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-white min-h-[46px]"
              >
                <option value="auto">Détection automatique</option>
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleSwapLanguages}
                aria-label="Inverser les langues"
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[46px] min-w-[46px] cursor-pointer"
              >
                <ArrowLeftRight className="w-4 h-4" />
              </button>

              <select
                aria-label="Langue cible"
                value={textTargetLang}
                onChange={(e) => setTextTargetLang(e.target.value)}
                className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-white min-h-[46px]"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Dual Side-by-Side Write & Result Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Source Box */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-4 flex flex-col">
                <div className="flex items-center justify-between gap-2 pb-2">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {textResult?.detectedLanguage && sourceLang === 'auto'
                      ? `Détecté : ${textResult.detectedLanguage}`
                      : 'Votre mot ou texte'}
                  </span>
                  {sourceText && (
                    <button
                      type="button"
                      onClick={() => {
                        setSourceText('');
                        setTextResult(null);
                        setTextError(null);
                      }}
                      aria-label="Effacer le texte"
                      className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <textarea
                  rows={5}
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void runTextTranslation(sourceText, sourceLang, textTargetLang, true);
                    }
                  }}
                  placeholder="Écrivez un mot, une expression ou un texte ici..."
                  className="w-full flex-1 resize-none bg-transparent text-base text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none leading-relaxed"
                />

                <div className="pt-3 mt-2 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-400">
                    Entrée pour valider · Traduction auto
                  </span>
                  <button
                    type="button"
                    disabled={!sourceText.trim() || textLoading}
                    onClick={() =>
                      void runTextTranslation(sourceText, sourceLang, textTargetLang, true)
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 min-h-[38px] cursor-pointer"
                  >
                    {textLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Languages className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    Traduire
                  </button>
                </div>
              </div>

              {/* Target Result Box */}
              <div className="rounded-2xl border border-blue-200/80 dark:border-blue-900/50 bg-blue-50/30 dark:bg-blue-950/20 p-4 flex flex-col justify-between min-h-[210px]">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                      Traduction
                    </span>
                    {textLoading && (
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                        Traduction...
                      </span>
                    )}
                  </div>

                  {textError ? (
                    <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-700 dark:text-red-300">
                      {textError}
                    </div>
                  ) : textResult?.translatedText ? (
                    <div className="space-y-3">
                      <p className="text-lg font-medium text-slate-900 dark:text-white leading-relaxed select-all">
                        {textResult.translatedText}
                      </p>

                      {textResult.pronunciation && (
                        <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                          Prononciation : {textResult.pronunciation}
                        </div>
                      )}

                      {textResult.alternatives && textResult.alternatives.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            Autres traductions possibles :
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {textResult.alternatives.map((alt, i) => (
                              <span
                                key={i}
                                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs text-slate-700 dark:text-slate-200"
                              >
                                {alt}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {textResult.example && (
                        <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/70 p-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            Exemple :{' '}
                          </span>
                          {textResult.example}
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-400 dark:text-slate-500 py-8">
                      La traduction apparaîtra ici instantanément.
                    </p>
                  )}
                </div>

                {textResult?.translatedText && (
                  <div className="pt-3 mt-3 border-t border-blue-200/60 dark:border-blue-900/40 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSpeakTranslation}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {isSpeakingText ? (
                        <>
                          <VolumeX className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                          Arrêter
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Écouter
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyTranslation}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {copiedText ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                          Copié
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          Copier
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {recentTranslations.length > 0 && (
              <div className="pt-2">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                  Mots traduits récemment
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {recentTranslations.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setTextTargetLang(item.targetLang);
                        setSourceText(item.source);
                      }}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 text-left hover:border-blue-500/50 cursor-pointer"
                    >
                      <div className="text-xs font-medium text-slate-900 dark:text-white truncate">
                        {item.source}
                      </div>
                      <div className="text-xs text-blue-600 dark:text-blue-400 truncate mt-0.5">
                        {item.translated}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Live Voice Interpreter UI */
          <div className="mt-6 space-y-6">
            <div className="flex items-center gap-2 text-xs font-mono text-slate-500 dark:text-slate-400">
              <Volume2 className="w-4 h-4 text-blue-600" aria-hidden="true" />
              <span>Audio bidirectionnel en temps réel · 16 kHz / 24 kHz</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-end">
              <div>
                <label
                  htmlFor="target-lang-select"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Langue de traduction
                </label>
                <select
                  id="target-lang-select"
                  value={targetLang}
                  disabled={status !== 'idle'}
                  onChange={(e) => setTargetLang(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white min-h-[46px]"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="voice-select"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Voix de restitution
                </label>
                <select
                  id="voice-select"
                  value={voiceName}
                  disabled={status !== 'idle'}
                  onChange={(e) => setVoiceName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white min-h-[46px]"
                >
                  {VOICE_OPTIONS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                {status === 'idle' ? (
                  <button
                    type="button"
                    onClick={startSession}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 transition-colors min-h-[46px] cursor-pointer"
                  >
                    <Mic className="w-4 h-4" aria-hidden="true" />
                    Démarrer l'interprète
                  </button>
                ) : status === 'connecting' ? (
                  <button
                    type="button"
                    disabled
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-200 dark:bg-slate-800 px-5 py-3 text-sm font-semibold text-slate-700 dark:text-slate-300 min-h-[46px]"
                  >
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    Connexion...
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopSession}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-700 transition-colors min-h-[46px] cursor-pointer"
                  >
                    <MicOff className="w-4 h-4" aria-hidden="true" />
                    Arrêter la traduction
                  </button>
                )}
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-5">
              <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Languages className="w-5 h-5 text-blue-600" aria-hidden="true" />
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    Transcription en temps réel
                  </h2>
                </div>
                {transcripts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setTranscripts([])}
                    className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Effacer
                  </button>
                )}
              </div>

              {transcripts.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  {status === 'live'
                    ? 'Microphone actif. Parlez maintenant pour entendre et lire la traduction...'
                    : 'Appuyez sur « Démarrer l’interprète » et autorisez le microphone pour commencer.'}
                </p>
              ) : (
                <div className="mt-4 space-y-3 max-h-[380px] overflow-y-auto pr-1">
                  {transcripts.map((item) => (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-4 ${
                        item.speaker === 'input'
                          ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                          : 'border-blue-200 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/30'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                        {item.speaker === 'input' ? 'Votre parole' : 'Traduction vocale'}
                      </div>
                      <p className="text-sm leading-relaxed text-slate-900 dark:text-slate-100">
                        {item.text}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
