import React, {useEffect, useRef, useState} from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  Check,
  Compass,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Globe,
  HardDrive,
  History,
  Home,
  Image as ImageIcon,
  Languages,
  Loader2,
  Mail,
  MapPin,
  Mic,
  MicOff,
  Newspaper,
  Search,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import {MarkdownRenderer} from './MarkdownRenderer';

type GoogleSection = 'web' | 'images' | 'news' | 'videos' | 'maps';

interface GoogleWebResult {
  title: string;
  url: string;
  domain: string;
  snippet?: string;
  publishedAt?: string;
  thumbnail?: string;
}

interface GoogleSearchPayload {
  query: string;
  section: GoogleSection;
  directGoogleUrl: string;
  sourceMode: 'google_grounding' | 'live_web';
  summary: string;
  results: GoogleWebResult[];
}

interface GoogleAccessPanelProps {
  isDefaultHome?: boolean;
  onToggleDefaultHome?: () => void;
}

interface GoogleServiceLink {
  id: string;
  name: string;
  subtitle: string;
  url: string;
  accentClass: string;
  icon: React.FC<{className?: string}>;
}

const GOOGLE_SERVICES: GoogleServiceLink[] = [
  {
    id: 'google-search',
    name: 'Google',
    subtitle: 'Moteur de recherche',
    url: 'https://www.google.com',
    accentClass: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50',
    icon: Search,
  },
  {
    id: 'google-images',
    name: 'Images',
    subtitle: 'Photos et visuels',
    url: 'https://images.google.com',
    accentClass: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50',
    icon: ImageIcon,
  },
  {
    id: 'google-maps',
    name: 'Google Maps',
    subtitle: 'Cartes et itinéraires',
    url: 'https://maps.google.com',
    accentClass: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50',
    icon: MapPin,
  },
  {
    id: 'youtube',
    name: 'YouTube',
    subtitle: 'Vidéos et chaînes',
    url: 'https://www.youtube.com',
    accentClass: 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/50',
    icon: Video,
  },
  {
    id: 'gmail',
    name: 'Gmail',
    subtitle: 'Messagerie e-mail',
    url: 'https://mail.google.com',
    accentClass: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50',
    icon: Mail,
  },
  {
    id: 'drive',
    name: 'Google Drive',
    subtitle: 'Stockage cloud',
    url: 'https://drive.google.com',
    accentClass: 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/50',
    icon: HardDrive,
  },
  {
    id: 'docs',
    name: 'Google Docs',
    subtitle: 'Documents texte',
    url: 'https://docs.google.com',
    accentClass: 'text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50',
    icon: FileText,
  },
  {
    id: 'sheets',
    name: 'Google Sheets',
    subtitle: 'Tableurs en ligne',
    url: 'https://sheets.google.com',
    accentClass: 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50',
    icon: FileSpreadsheet,
  },
  {
    id: 'translate',
    name: 'Google Traduction',
    subtitle: '130+ langues',
    url: 'https://translate.google.com',
    accentClass: 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50',
    icon: Languages,
  },
  {
    id: 'calendar',
    name: 'Google Agenda',
    subtitle: 'Rendez-vous et planning',
    url: 'https://calendar.google.com',
    accentClass: 'text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/50',
    icon: Calendar,
  },
  {
    id: 'news',
    name: 'Google Actualités',
    subtitle: 'Presse en direct',
    url: 'https://news.google.com',
    accentClass: 'text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/50',
    icon: Newspaper,
  },
  {
    id: 'scholar',
    name: 'Google Scholar',
    subtitle: 'Articles scientifiques',
    url: 'https://scholar.google.com',
    accentClass: 'text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800',
    icon: BookOpen,
  },
];

const SECTION_OPTIONS: Array<{
  id: GoogleSection;
  label: string;
  icon: React.FC<{className?: string}>;
}> = [
  {id: 'web', label: 'Web', icon: Globe},
  {id: 'images', label: 'Images', icon: ImageIcon},
  {id: 'news', label: 'Actualités', icon: Newspaper},
  {id: 'videos', label: 'Vidéos', icon: Video},
  {id: 'maps', label: 'Maps', icon: MapPin},
];

const QUICK_TOPICS = [
  'Météo aujourd’hui',
  'Actualités technologie',
  'Recette rapide',
  'Cours du dollar en euro',
  'Matchs de football ce soir',
];

const RECENT_GOOGLE_KEY = 'nexora_google_recent_v1';

function buildDirectGoogleUrl(queryText: string, section: GoogleSection): string {
  const q = queryText.trim();
  if (!q) {
    if (section === 'images') return 'https://images.google.com';
    if (section === 'news') return 'https://news.google.com';
    if (section === 'videos') return 'https://www.youtube.com';
    if (section === 'maps') return 'https://maps.google.com';
    return 'https://www.google.com';
  }
  const encoded = encodeURIComponent(q);
  if (section === 'maps') return `https://www.google.com/maps/search/${encoded}`;
  if (section === 'images') return `https://www.google.com/search?q=${encoded}&tbm=isch`;
  if (section === 'news') return `https://www.google.com/search?q=${encoded}&tbm=nws`;
  if (section === 'videos') return `https://www.google.com/search?q=${encoded}&tbm=vid`;
  return `https://www.google.com/search?q=${encoded}`;
}

export const GoogleAccessPanel: React.FC<GoogleAccessPanelProps> = ({
  isDefaultHome = false,
  onToggleDefaultHome,
}) => {
  const [query, setQuery] = useState('');
  const [section, setSection] = useState<GoogleSection>('web');
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [payload, setPayload] = useState<GoogleSearchPayload | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState(-1);
  const [recentQueries, setRecentQueries] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_GOOGLE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [isListening, setIsListening] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const speechRef = useRef<{stop: () => void} | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_GOOGLE_KEY, JSON.stringify(recentQueries.slice(0, 12)));
    } catch {
      // ignore storage errors
    }
  }, [recentQueries]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2 || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      setSuggestions([]);
      setActiveSuggestionIdx(-1);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/google/suggest?q=${encodeURIComponent(trimmed)}`);
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json') && !cancelled) {
          const data = (await res.json()) as {suggestions?: string[]};
          if (!cancelled) {
            setSuggestions(Array.isArray(data.suggestions) ? data.suggestions : []);
            setActiveSuggestionIdx(-1);
          }
          return;
        }
        // Static-host fallback (e.g. GitHub Pages): CORS Wikipedia OpenSearch suggestions
        const wikiRes = await fetch(
          `https://fr.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(trimmed)}&limit=6&namespace=0&origin=*&format=json`,
        );
        if (wikiRes.ok && !cancelled) {
          const wikiData = (await wikiRes.json()) as [string, string[]];
          if (!cancelled) {
            setSuggestions(Array.isArray(wikiData[1]) ? wikiData[1] : []);
            setActiveSuggestionIdx(-1);
          }
        }
      } catch {
        // ignore autocomplete errors
      }
    }, 160);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  const directUrl = buildDirectGoogleUrl(query, section);

  const runGoogleSearch = async (overrideQuery?: string, overrideSection?: GoogleSection) => {
    const activeQuery = (overrideQuery !== undefined ? overrideQuery : query).trim();
    const activeSection = overrideSection ?? section;
    if (!activeQuery) {
      inputRef.current?.focus();
      return;
    }

    setShowSuggestions(false);
    setActiveSuggestionIdx(-1);

    if (overrideQuery !== undefined) {
      setQuery(overrideQuery);
    }

    setRecentQueries((prev) => [
      activeQuery,
      ...prev.filter((item) => item.toLowerCase() !== activeQuery.toLowerCase()),
    ].slice(0, 12));

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setSearchError(
        'Votre appareil est hors ligne. Reconnectez-vous au Wi-Fi ou à la 4G/5G pour lancer la recherche Google.',
      );
      return;
    }

    setIsSearching(true);
    setSearchError(null);

    try {
      const res = await fetch('/api/google/search', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          query: activeQuery,
          section: activeSection,
        }),
      });
      if (!res.ok) {
        throw new Error('STATIC_HOST');
      }
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error('STATIC_HOST');
      }
      const data = (await res.json()) as GoogleSearchPayload & {error?: string};
      setPayload(data);
    } catch {
      // Fallback for static hosts (e.g. GitHub Pages) using CORS-enabled Wikipedia Search + direct Google URL
      try {
        const wikiRes = await fetch(
          `https://fr.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(activeQuery)}&srlimit=8&utf8=&origin=*&format=json`,
        );
        const wikiJson = (await wikiRes.json()) as {
          query?: {search?: Array<{title: string; snippet?: string}>};
        };
        const stripHtml = (s: string) => s.replace(/<[^>]+>/g, '').trim();
        const wikiResults: GoogleWebResult[] = (wikiJson.query?.search || []).map((entry) => ({
          title: `${entry.title} — Wikipédia`,
          url: `https://fr.wikipedia.org/wiki/${encodeURIComponent(entry.title.replace(/ /g, '_'))}`,
          domain: 'fr.wikipedia.org',
          snippet: entry.snippet ? stripHtml(entry.snippet) : undefined,
        }));
        setPayload({
          query: activeQuery,
          section: activeSection,
          directGoogleUrl: buildDirectGoogleUrl(activeQuery, activeSection),
          sourceMode: 'live_web',
          summary: '',
          results: wikiResults,
        });
      } catch {
        setSearchError('Ouvrez directement votre recherche sur Google.com ci-contre.');
      }
    } finally {
      setIsSearching(false);
    }
  };

  const toggleVoiceSearch = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: {results: ArrayLike<ArrayLike<{transcript: string}>>}) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: {results: ArrayLike<ArrayLike<{transcript: string}>>}) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };

    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechCtor) {
      setSearchError('La dictée vocale n’est pas prise en charge sur ce navigateur.');
      return;
    }

    if (isListening && speechRef.current) {
      speechRef.current.stop();
      setIsListening(false);
      return;
    }

    const recognition = new SpeechCtor();
    recognition.lang = 'fr-FR';
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const spoken = event.results[0]?.[0]?.transcript?.trim();
      if (spoken) {
        setQuery(spoken);
        void runGoogleSearch(spoken, section);
      }
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    speechRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runGoogleSearch();
  };

  return (
    <div className="max-w-5xl mx-auto py-3 md:py-6 space-y-6">
      {/* Focused Google Search Card */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-8 shadow-sm">
        <div className="max-w-2xl mx-auto text-center space-y-2 mb-6">
          <div className="flex items-center justify-center gap-3 flex-wrap">
            <h1
              className="text-3xl sm:text-4xl font-bold tracking-tight font-display"
              style={{textWrap: 'balance'}}
            >
              <span className="text-blue-600 dark:text-blue-400">G</span>
              <span className="text-red-500 dark:text-red-400">o</span>
              <span className="text-amber-500 dark:text-amber-400">o</span>
              <span className="text-blue-600 dark:text-blue-400">g</span>
              <span className="text-emerald-600 dark:text-emerald-400">l</span>
              <span className="text-red-500 dark:text-red-400">e</span>
            </h1>
            {onToggleDefaultHome && (
              <button
                type="button"
                onClick={onToggleDefaultHome}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                  isDefaultHome
                    ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Home className="w-3.5 h-3.5" aria-hidden="true" />
                {isDefaultHome ? 'Accueil par défaut' : 'Définir comme accueil'}
              </button>
            )}
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Search Google avec suggestions en direct, résultats web et accès instantané à vos services.
          </p>
        </div>

        {/* Search Input + Live Autocomplete Dropdown */}
        <form onSubmit={handleSubmit} className="max-w-2xl mx-auto space-y-3">
          <div className="relative">
            <div className="flex items-center gap-2 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/20 transition-all">
              <Search className="w-5 h-5 text-slate-400 shrink-0" aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => window.setTimeout(() => setShowSuggestions(false), 150)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShowSuggestions(true);
                }}
                onKeyDown={(e) => {
                  if (!showSuggestions || suggestions.length === 0) return;
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setActiveSuggestionIdx((prev) =>
                      prev < suggestions.length - 1 ? prev + 1 : 0,
                    );
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setActiveSuggestionIdx((prev) =>
                      prev > 0 ? prev - 1 : suggestions.length - 1,
                    );
                  } else if (e.key === 'Escape') {
                    setShowSuggestions(false);
                  } else if (e.key === 'Enter' && activeSuggestionIdx >= 0) {
                    e.preventDefault();
                    const picked = suggestions[activeSuggestionIdx];
                    if (picked) void runGoogleSearch(picked);
                  }
                }}
                placeholder="Rechercher sur Google..."
                aria-label="Rechercher sur Google"
                autoComplete="off"
                className="flex-1 min-w-0 bg-transparent py-2 text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setSuggestions([]);
                    setPayload(null);
                    setSearchError(null);
                    inputRef.current?.focus();
                  }}
                  aria-label="Effacer la recherche"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={toggleVoiceSearch}
                aria-label={isListening ? 'Arrêter la dictée vocale' : 'Recherche vocale'}
                className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                  isListening
                    ? 'bg-red-500 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
            </div>

            {showSuggestions && suggestions.length > 0 && (
              <div
                role="listbox"
                aria-label="Suggestions Google"
                className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg overflow-hidden py-1"
              >
                {suggestions.map((item, idx) => (
                  <button
                    key={item}
                    type="button"
                    role="option"
                    aria-selected={idx === activeSuggestionIdx}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      void runGoogleSearch(item);
                    }}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 min-h-[44px] text-left text-sm transition-colors cursor-pointer ${
                      idx === activeSuggestionIdx
                        ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                        : 'text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Search className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Interactive Section Filter Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="tablist"
              aria-label="Catégories Google"
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
            >
              {SECTION_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = section === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setSection(opt.id);
                      if (query.trim()) {
                        void runGoogleSearch(query, opt.id);
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="submit"
                disabled={isSearching}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                {isSearching ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    Recherche...
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" aria-hidden="true" />
                    Rechercher
                  </>
                )}
              </button>

              <a
                href={directUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-medium whitespace-nowrap shrink-0 transition-colors"
              >
                Ouvrir Google.com
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </form>

        {/* Quick Topic Suggestions when no results are open */}
        {!payload && !isSearching && (
          <div className="max-w-2xl mx-auto mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500 dark:text-slate-400">Idées rapides :</span>
              {QUICK_TOPICS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => void runGoogleSearch(topic)}
                  className="px-3 py-1.5 min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-blue-500 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                >
                  {topic}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Error notice with direct Google.com fallback link */}
        {searchError && (
          <div className="max-w-2xl mx-auto mt-5 rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-amber-900 dark:text-amber-200">{searchError}</p>
            <a
              href={directUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium whitespace-nowrap shrink-0"
            >
              Ouvrir sur Google
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
        )}
      </section>

      {/* Live Search Results Section */}
      {payload && (
        <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
                Résultats pour « {payload.query} »
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {payload.results.length} lien{payload.results.length > 1 ? 's' : ''} trouvé
                {payload.results.length > 1 ? 's' : ''} · Google {payload.section}
              </p>
            </div>
            <a
              href={payload.directGoogleUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-medium whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
            >
              Voir tous les résultats sur Google.com
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>

          {payload.summary && (
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 p-4 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
              <MarkdownRenderer content={payload.summary} />
            </div>
          )}

          {payload.results.length > 0 ? (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {payload.results.map((item, idx) => (
                <a
                  key={`${item.url}-${idx}`}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start gap-3.5 py-3.5 group hover:bg-slate-50/70 dark:hover:bg-slate-800/40 -mx-2 px-2 rounded-xl transition-colors"
                >
                  {item.thumbnail && (
                    <img
                      src={item.thumbnail}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="w-24 h-16 sm:w-28 sm:h-20 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1">
                      <Compass className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.domain}</span>
                      {item.publishedAt && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums shrink-0">{item.publishedAt}</span>
                        </>
                      )}
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-sm sm:text-base font-semibold text-blue-700 dark:text-blue-400 group-hover:underline">
                        {item.title}
                      </h3>
                      <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
                    </div>
                    {item.snippet && (
                      <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
                        {item.snippet}
                      </p>
                    )}
                  </div>
                </a>
              ))}
            </div>
          ) : (
            <div className="py-6 text-center space-y-3">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Aucun extrait direct n’a pu être affiché ici pour cette requête.
              </p>
              <a
                href={payload.directGoogleUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-blue-600 text-white text-sm font-medium"
              >
                Ouvrir directement dans Google
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          )}
        </section>
      )}

      {/* Direct Google Ecosystem Apps */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
              Accès direct aux services Google
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Touchez un service pour l’ouvrir instantanément.
            </p>
          </div>
          <a
            href="https://www.google.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            google.com
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {GOOGLE_SERVICES.map((service) => {
            const Icon = service.icon;
            return (
              <a
                key={service.id}
                href={service.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 p-3.5 min-h-[60px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 hover:border-blue-500/60 hover:bg-white dark:hover:bg-slate-900 transition-colors group"
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${service.accentClass}`}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {service.name}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {service.subtitle}
                  </div>
                </div>
                <ArrowUpRight
                  className="w-4 h-4 text-slate-400 group-hover:text-blue-600 shrink-0"
                  aria-hidden="true"
                />
              </a>
            );
          })}
        </div>
      </section>

      {/* Recent Searches */}
      {recentQueries.length > 0 && (
        <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <History className="w-4 h-4 text-slate-500" aria-hidden="true" />
              Recherches récentes
            </div>
            <button
              type="button"
              onClick={() => setRecentQueries([])}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium text-slate-500 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Effacer
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {recentQueries.map((item) => (
              <div
                key={item}
                className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => void runGoogleSearch(item)}
                  className="px-3 py-2 min-h-[40px] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {item}
                </button>
                <a
                  href={buildDirectGoogleUrl(item, section)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Ouvrir ${item} sur Google.com`}
                  className="px-2.5 py-2 min-h-[40px] flex items-center text-slate-400 hover:text-blue-600 border-l border-slate-200 dark:border-slate-800"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            ))}
          </div>
        </section>
      )}
      {/* Quick Access Guide: Open Nexora by typing "nexora" */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Ouvrir Nexora en tapant « nexora »
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Pour que votre téléphone ou navigateur ouvre Nexora dès que vous tapez son nom :
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={typeof window !== 'undefined' ? window.location.origin : '/'}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
            >
              Ouvrir en plein écran
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(window.location.origin);
                  setCopiedUrl(true);
                  window.setTimeout(() => setCopiedUrl(false), 2000);
                } catch {
                  // ignore clipboard failure
                }
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedUrl ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                  Lien copié
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  Copier le lien Nexora
                </>
              )}
            </button>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 p-4 space-y-1">
            <div className="font-semibold text-slate-900 dark:text-white">
              1. Accès immédiat sur iPhone, Android ou Chrome
            </div>
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
              Enregistrez cette page en favori nommé <strong>Nexora</strong> (ou ajoutez-la sur l’écran d’accueil). Dès que vous tapez « nexora » dans Safari, Chrome ou la recherche du téléphone, l’appli apparaît en premier.
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 p-4 space-y-1">
            <div className="font-semibold text-slate-900 dark:text-white">
              2. Apparaître sur Google.com pour tout le monde
            </div>
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
              Les balises SEO, OpenGraph et le sitemap Nexora sont prêts. Il suffit de déployer l’appli sur un nom de domaine public puis d’ajouter le site dans{' '}
              <a
                href="https://search.google.com/search-console"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 dark:text-blue-400 underline hover:opacity-80"
              >
                Google Search Console
              </a>
              .
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
