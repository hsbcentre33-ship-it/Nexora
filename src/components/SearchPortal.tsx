import React, {useEffect, useRef, useState} from 'react';
import {
  ArrowUp,
  ArrowUpRight,
  Check,
  Copy,
  ExternalLink,
  Globe,
  ImagePlus,
  Loader2,
  MapPin,
  MessageSquare,
  PanelLeft,
  PanelLeftClose,
  Play,
  Plus,
  RotateCcw,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
  Youtube,
  Zap,
} from 'lucide-react';
import {MarkdownRenderer} from './MarkdownRenderer';
import {PWAInstallButton} from './PWAInstallButton';
import {answerOfflineQuery, cacheOnlineAnswer} from '../utils/offlineAssistant';

type ChatMode = 'chat' | 'web' | 'youtube' | 'maps';
type ThinkingDepth = 'fast' | 'balanced' | 'max';

interface GroundingChunk {
  web?: {uri?: string; title?: string};
  maps?: {
    uri?: string;
    title?: string;
    placeAnswerSources?: {
      reviewSnippets?: Array<{uri?: string; title?: string; content?: string}>;
    };
  };
}

interface YouTubeVideoItem {
  id: string;
  title: string;
  channel: string;
  duration: string;
  views: string;
  published: string;
  thumbnail: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imagePreview?: string;
  mode?: ChatMode;
  sources?: GroundingChunk[];
  youtubeVideos?: YouTubeVideoItem[];
  elapsedMs?: number;
  error?: string;
}

interface Conversation {
  id: string;
  title: string;
  updatedAt: number;
  messages: ChatMessage[];
}

interface SiteShortcut {
  id: string;
  name: string;
  url: string;
  category: string;
  custom?: boolean;
}

const DEFAULT_SITES: SiteShortcut[] = [
  {id: 'youtube', name: 'YouTube + IA', url: 'https://www.youtube.com', category: 'Vidéos intégrées'},
  {id: 'google', name: 'Google', url: 'https://www.google.com', category: 'Recherche'},
  {id: 'wikipedia', name: 'Wikipédia', url: 'https://fr.wikipedia.org', category: 'Encyclopédie'},
  {id: 'maps', name: 'Google Maps', url: 'https://maps.google.com', category: 'Cartes'},
  {id: 'lemonde', name: 'Le Monde', url: 'https://www.lemonde.fr', category: 'Actualités'},
  {id: 'github', name: 'GitHub', url: 'https://github.com', category: 'Code'},
];

const STARTER_PROMPTS: Array<{title: string; subtitle: string; prompt: string; mode: ChatMode}> = [
  {
    title: 'Expliquer simplement',
    subtitle: 'Comment fonctionne la physique quantique ?',
    prompt: 'Explique-moi simplement comment fonctionne la physique quantique avec des exemples concrets.',
    mode: 'chat',
  },
  {
    title: 'Écrire ou corriger',
    subtitle: 'Rédiger un e-mail professionnel clair et poli',
    prompt: 'Rédige un e-mail professionnel clair et courtois pour demander un rendez-vous cette semaine.',
    mode: 'chat',
  },
  {
    title: 'Coder & déboguer',
    subtitle: 'Créer un site web moderne en HTML et CSS',
    prompt: 'Écris un exemple complet et propre de page d’accueil responsive en HTML et CSS.',
    mode: 'chat',
  },
  {
    title: 'YouTube & Vidéos',
    subtitle: 'Trouver des documentaires science en français',
    prompt: 'Documentaires espace, planètes et science en français',
    mode: 'youtube',
  },
];

function normalizeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.includes(' ')) return null;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      return new URL(trimmed).toString();
    } catch {
      return null;
    }
  }
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(trimmed)) {
    try {
      return new URL(`https://${trimmed}`).toString();
    } catch {
      return null;
    }
  }
  return null;
}

function extractYouTubeId(urlStr?: string): string | null {
  if (!urlStr) return null;
  try {
    const url = new URL(urlStr);
    const host = url.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') {
      const id = url.pathname.slice(1).split('/')[0];
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const v = url.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = url.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'shorts' || parts[0] === 'embed') && parts[1]) {
        return /^[a-zA-Z0-9_-]{11}$/.test(parts[1]) ? parts[1] : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

const STORAGE_KEY = 'nexora_conversations_v1';

export const SearchPortal: React.FC<{onNavigateTab: (tab: string) => void}> = ({
  onNavigateTab,
}) => {
  const [conversations, setConversations] = useState<Conversation[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? (parsed as Conversation[]).filter((c) => c && Array.isArray(c.messages))
        : [];
    } catch {
      return [];
    }
  });
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const [input, setInput] = useState('');
  const [mode, setMode] = useState<ChatMode>('chat');
  const [thinkingDepth, setThinkingDepth] = useState<ThinkingDepth>('fast');
  const [attachment, setAttachment] = useState<{
    name: string;
    mimeType: string;
    data: string;
    previewUrl: string;
  } | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [activeVideo, setActiveVideo] = useState<YouTubeVideoItem | null>(null);
  const [failedThumbIds, setFailedThumbIds] = useState<Set<string>>(new Set());

  const [showSitesPanel, setShowSitesPanel] = useState(false);
  const [siteUrlInput, setSiteUrlInput] = useState('');
  const [customSites, setCustomSites] = useState<SiteShortcut[]>(() => {
    try {
      const raw = localStorage.getItem('nexora_custom_sites');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as SiteShortcut[]) : [];
    } catch {
      return [];
    }
  });
  const [newSiteName, setNewSiteName] = useState('');
  const [newSiteUrl, setNewSiteUrl] = useState('');

  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef<number>(0);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const activeConversation =
    conversations.find((c) => c.id === activeConvId) || null;
  const messages = activeConversation?.messages ?? [];

  useEffect(() => {
    if (isGenerating) return;
    try {
      const sanitized = conversations.slice(0, 30).map((c) => ({
        ...c,
        messages: c.messages.map((m) => ({
          ...m,
          imagePreview: undefined, // keep localStorage compact
        })),
      }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      // ignore storage quota
    }
  }, [conversations, isGenerating]);

  useEffect(() => {
    try {
      localStorage.setItem('nexora_custom_sites', JSON.stringify(customSites));
    } catch {
      // ignore
    }
  }, [customSites]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: isGenerating ? 'auto' : 'smooth',
    });
  }, [messages.length, isGenerating]);

  useEffect(() => {
    return () => {
      window.speechSynthesis?.cancel();
    };
  }, []);

  const handleTextareaChange = (val: string) => {
    setInput(val);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`;
    }
  };

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1] || '';
      setAttachment({
        name: file.name,
        mimeType: file.type || 'image/jpeg',
        data: base64,
        previewUrl: result,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const startNewChat = () => {
    requestIdRef.current += 1;
    abortRef.current?.abort();
    setIsGenerating(false);
    setActiveConvId(null);
    setActiveVideo(null);
    setShowSitesPanel(false);
    setMobileDrawerOpen(false);
  };

  const deleteConversation = (id: string) => {
    if (activeConvId === id) {
      requestIdRef.current += 1;
      abortRef.current?.abort();
      setIsGenerating(false);
      setActiveConvId(null);
      setActiveVideo(null);
    }
    setConversations((prev) => prev.filter((c) => c.id !== id));
  };

  const getCoordinates = (): Promise<{latitude: number; longitude: number} | undefined> => {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        resolve(undefined);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          }),
        () => resolve(undefined),
        {timeout: 3500},
      );
    });
  };

  const fetchYouTubeVideos = async (searchText: string): Promise<YouTubeVideoItem[]> => {
    try {
      const res = await fetch(
        `/api/youtube/search?q=${encodeURIComponent(searchText)}`,
      );
      const ct = res.headers.get('content-type') || '';
      if (!res.ok || !ct.includes('application/json')) {
        return [];
      }
      const data = (await res.json()) as {videos?: YouTubeVideoItem[]};
      return Array.isArray(data.videos) ? data.videos : [];
    } catch {
      return [];
    }
  };

  const answerStaticWebFallback = async (
    queryText: string,
    chosenMode: ChatMode,
    signal?: AbortSignal,
  ): Promise<{text: string; sources?: GroundingChunk[]}> => {
    const localCandidate = answerOfflineQuery(queryText, 'fallback');
    if (!localCandidate.startsWith('Le serveur IA en ligne est momentanément')) {
      return {text: localCandidate};
    }

    if (chosenMode === 'maps') {
      const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(queryText)}`;
      return {
        text: `Vous pouvez ouvrir directement **${queryText}** sur Google Maps ci-dessous :`,
        sources: [{maps: {title: `Ouvrir « ${queryText} » sur Google Maps`, uri: mapsUrl}}],
      };
    }

    if (chosenMode === 'youtube') {
      const ytUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(queryText)}`;
      return {
        text: `Voici le lien direct pour rechercher **${queryText}** sur YouTube :`,
        sources: [{web: {title: `Rechercher « ${queryText} » sur YouTube`, uri: ytUrl}}],
      };
    }

    try {
      const cleanTopic = queryText
        .replace(/^(c'est quoi|qu'est-ce que|qu'est ce que|qui est|explique|parle moi de|parle-moi de)\s+/i, '')
        .trim() || queryText;

      const searchRes = await fetch(
        `https://fr.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
          cleanTopic,
        )}&srlimit=3&utf8=&origin=*&format=json`,
        {signal},
      );
      if (searchRes.ok) {
        const searchData = (await searchRes.json()) as {
          query?: {search?: Array<{title: string; snippet?: string}>};
        };
        const hits = searchData.query?.search ?? [];
        if (hits.length > 0) {
          const topTitle = hits[0].title;
          let summaryText = hits[0].snippet ? hits[0].snippet.replace(/<[^>]+>/g, '').trim() : '';
          try {
            const sumRes = await fetch(
              `https://fr.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
                topTitle.replace(/ /g, '_'),
              )}`,
              {signal},
            );
            if (sumRes.ok) {
              const sumJson = (await sumRes.json()) as {extract?: string};
              if (sumJson.extract) summaryText = sumJson.extract.trim();
            }
          } catch {
            // keep snippet
          }
          const sources: GroundingChunk[] = hits.map((h) => ({
            web: {
              title: `${h.title} — Wikipédia`,
              uri: `https://fr.wikipedia.org/wiki/${encodeURIComponent(h.title.replace(/ /g, '_'))}`,
            },
          }));
          sources.push({
            web: {
              title: `Rechercher « ${queryText} » sur Google`,
              uri: `https://www.google.com/search?q=${encodeURIComponent(queryText)}`,
            },
          });
          return {
            text: `**${topTitle}**\n\n${summaryText}`,
            sources,
          };
        }
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') throw err;
    }

    const googleUrl = `https://www.google.com/search?q=${encodeURIComponent(queryText)}`;
    return {
      text: `Pour une recherche web complète sur **« ${queryText} »**, ouvrez le résultat Google ci-dessous ou utilisez l’onglet **Google** juste en haut.`,
      sources: [{web: {title: `Rechercher « ${queryText} » sur Google`, uri: googleUrl}}],
    };
  };

  const sendMessage = async (
    rawPrompt?: string,
    modeOverride?: ChatMode,
    depthOverride?: ThinkingDepth,
  ) => {
    const promptText = (rawPrompt !== undefined ? rawPrompt : input).trim();
    const activeAttachment = rawPrompt !== undefined ? null : attachment;
    if ((!promptText && !activeAttachment) || isGenerating) return;

    const chosenMode = modeOverride ?? mode;
    const chosenDepth = depthOverride ?? thinkingDepth;

    const displayPrompt = promptText || 'Analyse cette image.';
    const directYt = extractYouTubeId(displayPrompt);
    if (directYt) {
      setActiveVideo({
        id: directYt,
        title: 'Vidéo YouTube sélectionnée',
        channel: 'YouTube',
        duration: '',
        views: '',
        published: '',
        thumbnail: `https://i.ytimg.com/vi/${directYt}/hqdefault.jpg`,
      });
    }

    let convId = activeConvId;
    const existingMessages = activeConversation?.messages ?? [];

    const userMsgId = `u-${Date.now()}`;
    const assistantMsgId = `a-${Date.now() + 1}`;

    const userMsg: ChatMessage = {
      id: userMsgId,
      role: 'user',
      text: displayPrompt,
      imagePreview: activeAttachment?.previewUrl,
      mode: chosenMode,
    };

    const assistantPlaceholder: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      text: '',
      mode: chosenMode,
      sources: [],
    };

    if (!convId) {
      convId = `conv-${Date.now()}`;
      const newConv: Conversation = {
        id: convId,
        title: displayPrompt.slice(0, 48),
        updatedAt: Date.now(),
        messages: [userMsg, assistantPlaceholder],
      };
      setConversations((prev) => [newConv, ...prev]);
      setActiveConvId(convId);
    } else {
      const targetId = convId;
      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetId
            ? {
                ...c,
                updatedAt: Date.now(),
                messages: [...c.messages, userMsg, assistantPlaceholder],
              }
            : c,
        ),
      );
    }

    if (rawPrompt === undefined) {
      setInput('');
      setAttachment(null);
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }
    setShowSitesPanel(false);
    setIsGenerating(true);

    const reqId = ++requestIdRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const startedAt = performance.now();

    const updateAssistant = (updater: (m: ChatMessage) => ChatMessage) => {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === assistantMsgId ? updater(m) : m,
                ),
              }
            : c,
        ),
      );
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const localAnswer = answerOfflineQuery(displayPrompt);
      updateAssistant((m) => ({
        ...m,
        text: localAnswer,
        elapsedMs: Math.round(performance.now() - startedAt),
      }));
      if (requestIdRef.current === reqId) {
        setIsGenerating(false);
      }
      return;
    }

    if (chosenMode === 'youtube' && !directYt) {
      void fetchYouTubeVideos(displayPrompt).then((vids) => {
        if (requestIdRef.current === reqId && vids.length > 0) {
          setActiveVideo((prev) => prev || vids[0]);
          updateAssistant((m) => ({...m, youtubeVideos: vids}));
        }
      });
    }

    let streamedText = '';
    let usedFallback = false;

    try {
      const historyPayload = existingMessages
        .filter((m) => m.text && !m.error)
        .slice(-6)
        .map((m) => ({
          role: m.role === 'user' ? ('user' as const) : ('model' as const),
          text: m.text,
        }));

      const location = chosenMode === 'maps' ? await getCoordinates() : undefined;

      const response = await fetch('/api/search', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          query: displayPrompt,
          mode: chosenMode,
          thinkingDepth: chosenDepth,
          location,
          history: historyPayload,
          attachment: activeAttachment
            ? {data: activeAttachment.data, mimeType: activeAttachment.mimeType}
            : undefined,
        }),
        signal: controller.signal,
      });

      const ct = response.headers.get('content-type') || '';
      if (!response.ok || !response.body || !ct.includes('text/event-stream')) {
        if (ct.includes('application/json')) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.error || `Erreur serveur (${response.status})`);
        }
        throw new Error('STATIC_NO_BACKEND');
      }

      const processSseBlock = (block: string) => {
        const lines = block.split('\n');
        let eventType = 'message';
        let dataLine = '';
        for (const line of lines) {
          if (line.startsWith('event: ')) {
            eventType = line.slice(7).trim();
          } else if (line.startsWith('data: ')) {
            dataLine += line.slice(6);
          }
        }
        if (!dataLine) return;

        try {
          const parsed = JSON.parse(dataLine) as {
            text?: string;
            groundingChunks?: GroundingChunk[];
            message?: string;
          };
          if (eventType === 'chunk' && parsed.text) {
            streamedText += parsed.text;
            updateAssistant((m) => ({...m, text: m.text + parsed.text}));
          } else if (eventType === 'grounding') {
            const chunks: GroundingChunk[] = Array.isArray(parsed.groundingChunks)
              ? parsed.groundingChunks
              : [];
            updateAssistant((m) => ({...m, sources: chunks}));
          } else if (eventType === 'error') {
            const msg = parsed.message || 'Erreur lors de la réponse.';
            if (!streamedText.trim()) {
              usedFallback = true;
              const fallbackText = answerOfflineQuery(displayPrompt, 'fallback');
              streamedText = fallbackText;
              updateAssistant((m) => ({
                ...m,
                text: fallbackText,
                error: undefined,
              }));
            } else {
              updateAssistant((m) => ({
                ...m,
                error: msg,
              }));
            }
          }
        } catch {
          // ignore malformed SSE chunk
        }
      };

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, {stream: true});

        const parts = buffer.split('\n\n');
        buffer = parts.pop() || '';

        for (const block of parts) {
          processSseBlock(block);
        }
      }

      if (buffer.trim()) {
        processSseBlock(buffer);
      }

      if (streamedText.trim() && !usedFallback) {
        cacheOnlineAnswer(displayPrompt, streamedText);
      }

      const elapsedMs = Math.round(performance.now() - startedAt);
      updateAssistant((m) => ({...m, elapsedMs}));
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      if (!navigator.onLine) {
        const localAnswer = answerOfflineQuery(displayPrompt, 'offline');
        updateAssistant((m) => ({
          ...m,
          text: localAnswer,
          error: undefined,
          elapsedMs: Math.round(performance.now() - startedAt),
        }));
      } else {
        try {
          const webFallback = await answerStaticWebFallback(
            displayPrompt,
            chosenMode,
            controller.signal,
          );
          if (webFallback.text) {
            cacheOnlineAnswer(displayPrompt, webFallback.text);
          }
          updateAssistant((m) => ({
            ...m,
            text: webFallback.text,
            sources: webFallback.sources ?? m.sources,
            error: undefined,
            elapsedMs: Math.round(performance.now() - startedAt),
          }));
        } catch (fallbackErr) {
          if ((fallbackErr as Error).name === 'AbortError') return;
          const localAnswer = answerOfflineQuery(displayPrompt, 'fallback');
          updateAssistant((m) => ({
            ...m,
            text: localAnswer,
            error: undefined,
            elapsedMs: Math.round(performance.now() - startedAt),
          }));
        }
      }
    } finally {
      if (requestIdRef.current === reqId) {
        setIsGenerating(false);
      }
    }
  };

  const stopGenerating = () => {
    requestIdRef.current += 1;
    abortRef.current?.abort();
    setIsGenerating(false);
  };

  const handleCopyMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  const handleSpeakMessage = (id: string, text: string) => {
    if (!window.speechSynthesis) return;
    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const cleanText = text.replace(/[#*`>_]/g, ' ');
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = 'fr-FR';
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(utterance);
  };

  const handleRegenerate = async (assistantIdx: number) => {
    if (isGenerating || assistantIdx <= 0 || !activeConvId) return;
    const prevUserMsg = messages[assistantIdx - 1];
    const targetAssistant = messages[assistantIdx];
    if (!prevUserMsg || prevUserMsg.role !== 'user' || !targetAssistant) return;

    const priorHistory = messages
      .slice(0, assistantIdx - 1)
      .filter((m) => m.text && !m.error)
      .slice(-6)
      .map((m) => ({
        role: m.role === 'user' ? ('user' as const) : ('model' as const),
        text: m.text,
      }));

    const targetConvId = activeConvId;
    const targetMsgId = targetAssistant.id;
    const chosenMode = prevUserMsg.mode ?? mode;

    setConversations((prev) =>
      prev.map((c) =>
        c.id === targetConvId
          ? {
              ...c,
              messages: c.messages.map((m) =>
                m.id === targetMsgId
                  ? {...m, text: '', error: undefined, sources: [], elapsedMs: undefined}
                  : m,
              ),
            }
          : c,
      ),
    );

    const reqId = ++requestIdRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setIsGenerating(true);
    const startedAt = performance.now();

    const updateTarget = (updater: (m: ChatMessage) => ChatMessage) => {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetConvId
            ? {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === targetMsgId ? updater(m) : m,
                ),
              }
            : c,
        ),
      );
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      updateTarget((m) => ({
        ...m,
        text: answerOfflineQuery(prevUserMsg.text),
        error: undefined,
        elapsedMs: Math.round(performance.now() - startedAt),
      }));
      if (requestIdRef.current === reqId) {
        setIsGenerating(false);
      }
      return;
    }

    let regenStreamedText = '';
    let regenUsedFallback = false;
    try {
      const response = await fetch('/api/search', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          query: prevUserMsg.text,
          mode: chosenMode,
          thinkingDepth,
          history: priorHistory,
        }),
        signal: controller.signal,
      });

      const ct = response.headers.get('content-type') || '';
      if (!response.ok || !response.body || !ct.includes('text/event-stream')) {
        if (ct.includes('application/json')) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.error || `Erreur serveur (${response.status})`);
        }
        throw new Error('STATIC_NO_BACKEND');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      const parseBlock = (block: string) => {
        const lines = block.split('\n');
        let eventType = 'message';
        let dataLine = '';
        for (const line of lines) {
          if (line.startsWith('event: ')) eventType = line.slice(7).trim();
          else if (line.startsWith('data: ')) dataLine += line.slice(6);
        }
        if (!dataLine) return;
        try {
          const parsed = JSON.parse(dataLine) as {
            text?: string;
            groundingChunks?: GroundingChunk[];
            message?: string;
          };
          if (eventType === 'chunk' && parsed.text) {
            regenStreamedText += parsed.text;
            updateTarget((m) => ({...m, text: m.text + parsed.text}));
          } else if (eventType === 'grounding') {
            updateTarget((m) => ({
              ...m,
              sources: Array.isArray(parsed.groundingChunks) ? parsed.groundingChunks : [],
            }));
          } else if (eventType === 'error') {
            const msg = parsed.message || 'Erreur lors de la réponse.';
            if (!regenStreamedText.trim()) {
              regenUsedFallback = true;
              const fallbackText = answerOfflineQuery(prevUserMsg.text, 'fallback');
              regenStreamedText = fallbackText;
              updateTarget((m) => ({
                ...m,
                text: fallbackText,
                error: undefined,
              }));
            } else {
              updateTarget((m) => ({
                ...m,
                error: msg,
              }));
            }
          }
        } catch {
          // ignore
        }
      };

      while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, {stream: true});
        const parts = buffer.split('\n\n');
        buffer = parts.pop() || '';
        for (const block of parts) parseBlock(block);
      }
      if (buffer.trim()) parseBlock(buffer);

      if (regenStreamedText.trim() && !regenUsedFallback) {
        cacheOnlineAnswer(prevUserMsg.text, regenStreamedText);
      }

      updateTarget((m) => ({
        ...m,
        elapsedMs: Math.round(performance.now() - startedAt),
      }));
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      if (!navigator.onLine) {
        updateTarget((m) => ({
          ...m,
          text: answerOfflineQuery(prevUserMsg.text, 'offline'),
          error: undefined,
          elapsedMs: Math.round(performance.now() - startedAt),
        }));
      } else {
        try {
          const webFallback = await answerStaticWebFallback(
            prevUserMsg.text,
            chosenMode,
            controller.signal,
          );
          updateTarget((m) => ({
            ...m,
            text: webFallback.text,
            sources: webFallback.sources ?? m.sources,
            error: undefined,
            elapsedMs: Math.round(performance.now() - startedAt),
          }));
        } catch (fallbackErr) {
          if ((fallbackErr as Error).name === 'AbortError') return;
          updateTarget((m) => ({
            ...m,
            text: answerOfflineQuery(prevUserMsg.text, 'fallback'),
            error: undefined,
            elapsedMs: Math.round(performance.now() - startedAt),
          }));
        }
      }
    } finally {
      if (requestIdRef.current === reqId) {
        setIsGenerating(false);
      }
    }
  };

  const handleAddCustomSite = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeUrl(newSiteUrl);
    if (!newSiteName.trim() || !normalized) return;
    setCustomSites((prev) => [
      ...prev,
      {
        id: `site-${Date.now()}`,
        name: newSiteName.trim(),
        url: normalized,
        category: 'Favori',
        custom: true,
      },
    ]);
    setNewSiteName('');
    setNewSiteUrl('');
  };

  const directWebUrl = normalizeUrl(siteUrlInput);
  const allSites = [...DEFAULT_SITES, ...customSites];

  const SidebarContent = (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2">
        <button
          type="button"
          onClick={startNewChat}
          className="w-full inline-flex items-center justify-between gap-2 rounded-xl bg-slate-900 dark:bg-white px-3.5 py-2.5 text-sm font-semibold text-white dark:text-slate-900 hover:opacity-90 min-h-[44px] cursor-pointer"
        >
          <span>Nouvelle discussion</span>
          <Plus className="w-4 h-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => {
            setShowSitesPanel((v) => !v);
            setMobileDrawerOpen(false);
          }}
          className={`w-full inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors min-h-[40px] cursor-pointer ${
            showSitesPanel
              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
              : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Youtube className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
          <span>YouTube & Sites Web</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
        <div className="px-2 py-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
          Discussions récentes
        </div>
        {conversations.length === 0 ? (
          <p className="px-2 py-4 text-xs text-slate-500 dark:text-slate-400">
            Vos conversations apparaîtront ici.
          </p>
        ) : (
          conversations.map((conv) => {
            const isSelected = conv.id === activeConvId && !showSitesPanel;
            return (
              <div
                key={conv.id}
                className={`group flex items-center gap-1 rounded-xl px-2.5 py-2 transition-colors ${
                  isSelected
                    ? 'bg-slate-200/70 dark:bg-slate-800 text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveConvId(conv.id);
                    setShowSitesPanel(false);
                    setMobileDrawerOpen(false);
                  }}
                  className="flex-1 flex items-center gap-2 text-left min-w-0 py-1 cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5 shrink-0 opacity-60" aria-hidden="true" />
                  <span className="text-xs font-medium truncate">{conv.title}</span>
                </button>
                <button
                  type="button"
                  onClick={() => deleteConversation(conv.id)}
                  aria-label="Supprimer la discussion"
                  className="p-1.5 text-slate-400 hover:text-red-600 opacity-70 group-hover:opacity-100 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>

      <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
        <PWAInstallButton />
        <div className="text-[11px] text-slate-400 dark:text-slate-500 px-1">
          Propulsé par Lazem Mohamed Kamil
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative flex rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden h-[calc(100dvh-7.75rem)] md:h-[calc(100dvh-5.75rem)] min-h-[440px]">
      {/* Desktop Conversations Sidebar */}
      {sidebarOpen && (
        <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
          {SidebarContent}
        </aside>
      )}

      {/* Mobile / iPad Slide-over Sidebar Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white dark:bg-slate-950 h-full border-r border-slate-200 dark:border-slate-800 flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <span className="font-bold text-base font-display">Nexora</span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Fermer le menu"
                className="p-2 rounded-lg text-slate-500 min-h-[40px] min-w-[40px] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-hidden">{SidebarContent}</div>
          </aside>
        </div>
      )}

      {/* Main ChatGPT-style Conversation Canvas */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact Chat Workspace Sub-bar */}
        <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Ouvrir l'historique"
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
            >
              <PanelLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label={sidebarOpen ? 'Masquer la barre latérale' : 'Afficher la barre latérale'}
              className="hidden lg:flex p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px] min-w-[40px] items-center justify-center cursor-pointer"
            >
              {sidebarOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeft className="w-4 h-4" />}
            </button>
            <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {showSitesPanel
                ? 'Portail YouTube & Sites Web'
                : activeConversation?.title || 'Nexora · Propulsé par Lazem Mohamed Kamil'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowSitesPanel((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[36px] cursor-pointer"
            >
              <Youtube className="w-3.5 h-3.5 text-red-600" aria-hidden="true" />
              <span className="hidden sm:inline">YouTube & Sites</span>
            </button>
            <button
              type="button"
              onClick={startNewChat}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 min-h-[36px] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Nouveau</span>
            </button>
          </div>
        </div>

        {/* Scrollable Chat Viewport OR Sites Portal */}
        <div className="flex-1 overflow-y-auto px-4 md:px-8 py-6">
          {showSitesPanel ? (
            <div className="max-w-4xl mx-auto space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                  Accès direct à YouTube et aux sites web
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Ouvrez vos sites web favoris, regardez YouTube directement dans Nexora ou demandez à l'IA de résumer n'importe quelle page.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={siteUrlInput}
                  onChange={(e) => setSiteUrlInput(e.target.value)}
                  placeholder="Entrez un site web ou lien YouTube (ex : youtube.com, lemonde.fr)..."
                  className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 py-3 text-sm text-slate-900 dark:text-white min-h-[46px]"
                />
                {directWebUrl ? (
                  <a
                    href={directWebUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-white px-4 py-3 text-sm font-semibold text-white dark:text-slate-900 min-h-[46px] whitespace-nowrap shrink-0"
                  >
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    Ouvrir le site
                  </a>
                ) : (
                  <span className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-200 dark:bg-slate-800 px-4 py-3 text-sm font-semibold text-slate-500 min-h-[46px] whitespace-nowrap shrink-0">
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    Ouvrir le site
                  </span>
                )}
                <button
                  type="button"
                  disabled={!directWebUrl}
                  onClick={() => {
                    if (!directWebUrl) return;
                    void sendMessage(
                      `Résume et explique le contenu principal de ${directWebUrl}`,
                      'web',
                      'fast',
                    );
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 min-h-[46px] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Zap className="w-4 h-4" aria-hidden="true" />
                  Résumer avec l'IA
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {allSites.map((site) =>
                  site.id === 'youtube' ? (
                    <div
                      key={site.id}
                      className="rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50/40 dark:bg-red-950/20 p-4 flex items-center justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setMode('youtube');
                          void sendMessage(
                            'Nouveautés technologie, sciences et musique 2026',
                            'youtube',
                          );
                        }}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
                          <Youtube className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
                          <span className="truncate">{site.name}</span>
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 truncate">
                          {site.category}
                        </div>
                      </button>
                      <a
                        href={site.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Ouvrir YouTube externe"
                        className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    </div>
                  ) : (
                    <div
                      key={site.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 flex items-center justify-between gap-2"
                    >
                      <a
                        href={site.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 min-w-0 group"
                      >
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white group-hover:text-blue-600">
                          <span className="truncate">{site.name}</span>
                          <ArrowUpRight className="w-3.5 h-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 truncate">
                          {site.category}
                        </div>
                      </a>
                      {site.custom && (
                        <button
                          type="button"
                          onClick={() =>
                            setCustomSites((prev) => prev.filter((s) => s.id !== site.id))
                          }
                          aria-label={`Supprimer ${site.name}`}
                          className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ),
                )}
              </div>

              <form
                onSubmit={handleAddCustomSite}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
              >
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Ajouter un favori
                  </label>
                  <input
                    type="text"
                    required
                    value={newSiteName}
                    onChange={(e) => setNewSiteName(e.target.value)}
                    placeholder="Nom (ex : France Info)"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm min-h-[42px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    URL du site
                  </label>
                  <input
                    type="text"
                    required
                    value={newSiteUrl}
                    onChange={(e) => setNewSiteUrl(e.target.value)}
                    placeholder="francetvinfo.fr"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm min-h-[42px]"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 dark:bg-white px-4 py-2 text-sm font-semibold text-white dark:text-slate-900 min-h-[42px] cursor-pointer"
                >
                  Ajouter
                </button>
              </form>
            </div>
          ) : messages.length === 0 ? (
            /* ChatGPT-style Clean Centered Welcome State */
            <div className="max-w-3xl mx-auto min-h-full flex flex-col justify-center py-6 space-y-6">
              <div className="text-center space-y-2.5">
                <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                  Nexora · Propulsé par Lazem Mohamed Kamil
                </div>
                <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
                  Comment puis-je vous aider aujourd'hui ?
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
                  Posez n'importe quelle question, envoyez une image à analyser, cherchez sur le web ou regardez YouTube avec l'IA — sur téléphone, iPad et ordinateur.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {STARTER_PROMPTS.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setMode(item.mode);
                      void sendMessage(item.prompt, item.mode);
                    }}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 text-left hover:border-blue-500/50 hover:bg-white dark:hover:bg-slate-900 transition-colors cursor-pointer"
                  >
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {item.title}
                    </div>
                    <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                      {item.subtitle}
                    </div>
                  </button>
                ))}
              </div>

              {/* Compact cross-app shortcuts */}
              <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowSitesPanel(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[38px] cursor-pointer"
                >
                  <Youtube className="w-3.5 h-3.5 text-red-600" aria-hidden="true" />
                  Ouvrir YouTube & Sites Web
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('translate')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[38px] cursor-pointer"
                >
                  Traduction (texte & voix)
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('env3d')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[38px] cursor-pointer"
                >
                  Explorer l’Espace 3D
                </button>
              </div>
            </div>
          ) : (
            /* Active ChatGPT Conversation Thread */
            <div className="max-w-3xl mx-auto space-y-6">
              {activeVideo && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-950">
                  <div className="px-4 py-2.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0 text-xs font-semibold text-slate-900 dark:text-white">
                      <Youtube className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
                      <span className="truncate">{activeVideo.title}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isGenerating}
                        onClick={() =>
                          void sendMessage(
                            `Résume cette vidéo YouTube (${activeVideo.title}) à partir de https://www.youtube.com/watch?v=${activeVideo.id}`,
                            'web',
                            'fast',
                          )
                        }
                        className="rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-700 cursor-pointer"
                      >
                        Résumer avec l'IA
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveVideo(null)}
                        className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                      >
                        Fermer
                      </button>
                    </div>
                  </div>
                  <div className="aspect-video">
                    <iframe
                      src={`https://www.youtube-nocookie.com/embed/${activeVideo.id}`}
                      title={activeVideo.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                  </div>
                </div>
              )}

              {messages.map((msg, idx) =>
                msg.role === 'user' ? (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl bg-slate-100 dark:bg-slate-800 px-4 py-3 text-[15px] text-slate-900 dark:text-white space-y-2">
                      {msg.imagePreview && (
                        <img
                          src={msg.imagePreview}
                          alt="Image jointe"
                          className="max-h-56 rounded-xl object-contain"
                        />
                      )}
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                    </div>
                  </div>
                ) : (
                  <div key={msg.id} className="flex items-start gap-3.5">
                    <div
                      aria-hidden="true"
                      className="h-8 w-8 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 font-display"
                    >
                      N
                    </div>
                    <div className="flex-1 min-w-0 space-y-3">
                      {msg.youtubeVideos && msg.youtubeVideos.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-2">
                          {msg.youtubeVideos.slice(0, 4).map((vid) => {
                            const thumbFailed = failedThumbIds.has(vid.id);
                            return (
                              <div
                                key={vid.id}
                                className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-950 flex flex-col"
                              >
                                <button
                                  type="button"
                                  onClick={() => setActiveVideo(vid)}
                                  className="text-left group cursor-pointer"
                                >
                                  <div className="relative aspect-video bg-slate-900">
                                    {!thumbFailed ? (
                                      <img
                                        src={vid.thumbnail}
                                        alt={vid.title}
                                        referrerPolicy="no-referrer"
                                        onError={() =>
                                          setFailedThumbIds((p) => new Set(p).add(vid.id))
                                        }
                                        className="w-full h-full object-cover"
                                      />
                                    ) : (
                                      <div className="w-full h-full flex items-center justify-center text-slate-400">
                                        <Play className="w-7 h-7" />
                                      </div>
                                    )}
                                    {vid.duration && (
                                      <span className="absolute bottom-1.5 right-1.5 rounded bg-black/80 px-1.5 py-0.5 font-mono text-[11px] text-white">
                                        {vid.duration}
                                      </span>
                                    )}
                                  </div>
                                  <div className="p-2.5">
                                    <div className="text-xs font-semibold text-slate-900 dark:text-white line-clamp-2 group-hover:text-blue-600">
                                      {vid.title}
                                    </div>
                                    <div className="text-[11px] text-slate-500 mt-1 truncate">
                                      {vid.channel}
                                    </div>
                                  </div>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {msg.error ? (
                        <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-3.5 text-sm text-red-700 dark:text-red-300">
                          {msg.error}
                        </div>
                      ) : msg.text ? (
                        <MarkdownRenderer content={msg.text} />
                      ) : (
                        <div className="flex items-center gap-2 py-2 text-sm text-slate-500 dark:text-slate-400">
                          <Loader2 className="w-4 h-4 animate-spin text-blue-600" aria-hidden="true" />
                          Nexora réfléchit...
                        </div>
                      )}

                      {msg.sources && msg.sources.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {msg.sources.map((chunk, sIdx) => {
                            const url = chunk.web?.uri || chunk.maps?.uri;
                            const title = chunk.web?.title || chunk.maps?.title || url;
                            if (!url) return null;
                            return (
                              <a
                                key={`${msg.id}-s-${sIdx}`}
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-1 text-xs text-slate-700 dark:text-slate-300 hover:border-blue-500"
                              >
                                <span className="max-w-[180px] truncate">{title}</span>
                                <ArrowUpRight className="w-3 h-3 shrink-0 text-slate-400" aria-hidden="true" />
                              </a>
                            );
                          })}
                        </div>
                      )}

                      {msg.text && !isGenerating && (
                        <div className="flex flex-wrap items-center gap-1 pt-1 text-xs text-slate-500 dark:text-slate-400">
                          <button
                            type="button"
                            onClick={() => handleCopyMessage(msg.id, msg.text)}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                          >
                            {copiedId === msg.id ? (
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

                          <button
                            type="button"
                            onClick={() => handleSpeakMessage(msg.id, msg.text)}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                          >
                            {speakingId === msg.id ? (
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
                            onClick={() => handleRegenerate(idx)}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                            Régénérer
                          </button>

                          {msg.elapsedMs && (
                            <span className="ml-auto font-mono text-[11px] text-slate-400">
                              {(msg.elapsedMs / 1000).toFixed(1)} s
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ),
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Sticky ChatGPT-style Bottom Composer */}
        <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 md:p-4">
          <div className="max-w-3xl mx-auto space-y-2.5">
            {/* Compact Mode & Power Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
                {(
                  [
                    {id: 'chat', label: 'Chat IA', icon: MessageSquare},
                    {id: 'web', label: 'Web', icon: Globe},
                    {id: 'youtube', label: 'YouTube', icon: Youtube},
                    {id: 'maps', label: 'Cartes', icon: MapPin},
                  ] as const
                ).map(({id, label, icon: Icon}) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMode(id)}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      mode === id
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    {label}
                  </button>
                ))}
              </div>

              <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
                {(
                  [
                    {id: 'fast', label: 'Rapide'},
                    {id: 'balanced', label: 'Équilibré'},
                    {id: 'max', label: 'Max'},
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setThinkingDepth(opt.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      thinkingDepth === opt.id
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {attachment && (
              <div className="inline-flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2">
                <img
                  src={attachment.previewUrl}
                  alt={attachment.name}
                  className="h-12 w-12 rounded-lg object-cover"
                />
                <span className="text-xs text-slate-700 dark:text-slate-300 max-w-[160px] truncate">
                  {attachment.name}
                </span>
                <button
                  type="button"
                  onClick={() => setAttachment(null)}
                  aria-label="Retirer l'image"
                  className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* ChatGPT Pill/Box Input Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage();
              }}
              className="flex items-end gap-2 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/15"
            >
              <label
                title="Joindre une image"
                className="p-2.5 rounded-xl text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer min-h-[42px] min-w-[42px] flex items-center justify-center shrink-0"
              >
                <ImagePlus className="w-5 h-5" aria-hidden="true" />
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImagePick}
                  className="sr-only"
                />
              </label>

              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => handleTextareaChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void sendMessage();
                  }
                }}
                placeholder={
                  mode === 'youtube'
                    ? 'Chercher une vidéo YouTube ou poser une question...'
                    : mode === 'maps'
                      ? 'Chercher un lieu, un restaurant ou un itinéraire...'
                      : 'Écrivez votre message à Nexora...'
                }
                className="flex-1 resize-none bg-transparent py-2.5 px-1 text-[15px] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none max-h-[180px]"
              />

              {isGenerating ? (
                <button
                  type="button"
                  onClick={stopGenerating}
                  aria-label="Arrêter la génération"
                  className="rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 p-2.5 min-h-[42px] min-w-[42px] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Square className="w-4 h-4 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim() && !attachment}
                  aria-label="Envoyer le message"
                  className="rounded-xl bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40 p-2.5 min-h-[42px] min-w-[42px] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                >
                  <ArrowUp className="w-5 h-5" />
                </button>
              )}
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
