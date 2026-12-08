import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI, Modality, ThinkingLevel, Type} from '@google/genai';
import type {LiveServerMessage} from '@google/genai';
import {WebSocketServer, WebSocket} from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

function getApiKey(): string | undefined {
  return process.env.GEMINI_API_KEY;
}

function hasValidGeminiKey(): boolean {
  const k = (getApiKey() || '').trim();
  return k.length >= 16 && k !== 'hors-ligne' && k !== 'aucune' && k !== 'demo';
}

const ai = new GoogleGenAI({
  apiKey: getApiKey(),
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const liveAi = new GoogleGenAI({
  apiKey: getApiKey(),
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

interface ParsedApiError {
  status: number;
  message: string;
  code?: string;
}

function formatGeminiError(err: unknown, isPaidModel = false): ParsedApiError {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const statusMatch = rawMessage.match(/\b(400|401|403|404|429|500|503)\b/);
  const extractedStatus =
    typeof (err as {status?: unknown})?.status === 'number'
      ? (err as {status: number}).status
      : statusMatch
        ? Number(statusMatch[1])
        : 500;

  if (
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('PERMISSION_DENIED') ||
    extractedStatus === 403
  ) {
    return {
      status: extractedStatus === 403 ? 403 : 400,
      code: 'API_KEY_ERROR',
      message:
        'Clé API invalide ou absente. Vérifiez la clé dans le panneau Settings > Secrets.',
    };
  }

  if (rawMessage.includes('RESOURCE_EXHAUSTED') || extractedStatus === 429) {
    return {
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
      message: isPaidModel
        ? 'Ce modèle nécessite une clé API payante avec facturation activée. Sélectionnez-en une dans Settings > Secrets.'
        : 'Quota API temporairement atteint (429). Passez à une clé payante dans Settings > Secrets ou réessayez dans quelques instants.',
    };
  }

  if (
    rawMessage.includes('UNAVAILABLE') ||
    rawMessage.includes('high demand') ||
    extractedStatus === 503
  ) {
    return {
      status: 503,
      code: 'UNAVAILABLE',
      message:
        'Le service IA est temporairement très sollicité (503). Réessayez dans quelques secondes.',
    };
  }

  if (rawMessage.includes('NOT_FOUND') || extractedStatus === 404) {
    return {
      status: 404,
      code: 'NOT_FOUND',
      message: `Modèle ou ressource introuvable : ${rawMessage}`,
    };
  }

  return {
    status: extractedStatus >= 400 && extractedStatus < 600 ? extractedStatus : 500,
    message: rawMessage || 'Erreur inattendue du service IA.',
  };
}

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

const embeddingCache = new Map<string, number[]>();

async function embedSingleItem(parts: Array<{text?: string; inlineData?: {data: string; mimeType: string}}>): Promise<number[]> {
  const res = await ai.models.embedContent({
    model: 'gemini-embedding-2',
    contents: {parts},
  });
  const values = res.embeddings?.[0]?.values;
  if (!values || values.length === 0) {
    throw new Error('Aucun vecteur généré par gemini-embedding-2.');
  }
  return values;
}

function loadLocalAssetBase64(imageUrl?: string): {data: string; mimeType: string} | null {
  if (!imageUrl || !imageUrl.startsWith('/src/assets/images/')) {
    return null;
  }
  const safeName = path.basename(imageUrl);
  const fullPath = path.resolve(__dirname, 'src/assets/images', safeName);
  if (!fs.existsSync(fullPath)) {
    return null;
  }
  const ext = path.extname(safeName).toLowerCase();
  const mimeType = ext === '.png' ? 'image/png' : 'image/jpeg';
  const data = fs.readFileSync(fullPath).toString('base64');
  return {data, mimeType};
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '15mb'}));

  app.get('/api/health', (_req, res) => {
    res.json({ok: true, configured: Boolean(getApiKey())});
  });

  app.get('/google2c84dfb1ff87c4ca.html', (_req, res) => {
    res.type('text/html; charset=utf-8').send('google-site-verification: google2c84dfb1ff87c4ca.html');
  });

  app.get('/sitemap.xml', (req, res) => {
    const proto = String(req.get('x-forwarded-proto') || req.protocol || 'https')
      .split(',')[0]
      .trim();
    const forwardedHost = String(req.get('x-forwarded-host') || '')
      .split(',')[0]
      .trim();
    const host = forwardedHost || req.get('host') || 'localhost:3000';
    const baseUrl = `${proto}://${host}`
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${baseUrl}/</loc>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>`;
    res.type('application/xml; charset=utf-8').send(xml);
  });

  // Direct macOS Finder launcher download (.webloc)
  app.get('/api/mac-shortcut', (req, res) => {
    const proto = String(req.get('x-forwarded-proto') || req.protocol || 'https')
      .split(',')[0]
      .trim();
    const forwardedHost = String(req.get('x-forwarded-host') || '')
      .split(',')[0]
      .trim();
    const host = forwardedHost || req.get('host') || '';
    const isLocalHost =
      !host || host.startsWith('127.0.0.1') || host.startsWith('localhost');
    const rawUrl = !isLocalHost
      ? `${proto}://${host}`
      : process.env.APP_URL || 'http://localhost:3000';
    const xmlSafeUrl = rawUrl
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');

    const webloc = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>URL</key>
  <string>${xmlSafeUrl}</string>
</dict>
</plist>
`;
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', 'attachment; filename="Nexora.webloc"');
    res.send(webloc);
  });

  let googleSearchCooldownKey = '';
  let googleSearchCooldownUntil = 0;
  let aiOverloadCooldownUntil = 0;

  // Real-time YouTube Video Search
  app.get('/api/youtube/search', async (req, res) => {
    const q = typeof req.query.q === 'string' && req.query.q.trim()
      ? req.query.q.trim()
      : 'actualités technologie intelligence artificielle';

    try {
      const ytRes = await fetch(
        `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
        {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
            'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
          },
          signal: AbortSignal.timeout(4500),
        },
      );
      const html = await ytRes.text();
      const match = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
      if (!match) {
        res.json({videos: []});
        return;
      }
      const data = JSON.parse(match[1]) as {
        contents?: {
          twoColumnSearchResultsRenderer?: {
            primaryContents?: {
              sectionListRenderer?: {
                contents?: Array<{
                  itemSectionRenderer?: {
                    contents?: Array<{
                      videoRenderer?: {
                        videoId?: string;
                        title?: {runs?: Array<{text?: string}>};
                        ownerText?: {runs?: Array<{text?: string}>};
                        lengthText?: {simpleText?: string};
                        shortViewCountText?: {simpleText?: string};
                        publishedTimeText?: {simpleText?: string};
                      };
                    }>;
                  };
                }>;
              };
            };
          };
        };
      };

      const sections =
        data?.contents?.twoColumnSearchResultsRenderer?.primaryContents
          ?.sectionListRenderer?.contents || [];
      const videos: Array<{
        id: string;
        title: string;
        channel: string;
        duration: string;
        views: string;
        published: string;
        thumbnail: string;
      }> = [];
      const seen = new Set<string>();

      for (const sec of sections) {
        for (const item of sec?.itemSectionRenderer?.contents || []) {
          const vr = item?.videoRenderer;
          if (vr?.videoId && !seen.has(vr.videoId)) {
            seen.add(vr.videoId);
            videos.push({
              id: vr.videoId,
              title: vr.title?.runs?.map((r) => r.text || '').join('') || 'Vidéo YouTube',
              channel: vr.ownerText?.runs?.map((r) => r.text || '').join('') || 'YouTube',
              duration: vr.lengthText?.simpleText || '',
              views: vr.shortViewCountText?.simpleText || '',
              published: vr.publishedTimeText?.simpleText || '',
              thumbnail: `https://i.ytimg.com/vi/${vr.videoId}/hqdefault.jpg`,
            });
            if (videos.length >= 12) break;
          }
        }
        if (videos.length >= 12) break;
      }

      res.json({videos});
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Erreur lors de la recherche YouTube.',
        videos: [],
      });
    }
  });

  // Real-time Google Autocomplete Suggestions
  app.get('/api/google/suggest', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q) {
      res.json({suggestions: []});
      return;
    }
    try {
      const suggestRes = await fetch(
        `https://suggestqueries.google.com/complete/search?client=firefox&hl=fr&q=${encodeURIComponent(q)}`,
        {
          headers: {'User-Agent': 'Mozilla/5.0'},
          signal: AbortSignal.timeout(2000),
        },
      );
      if (!suggestRes.ok) {
        res.json({suggestions: []});
        return;
      }
      const data = (await suggestRes.json()) as [string, string[]];
      const suggestions = Array.isArray(data?.[1]) ? data[1].slice(0, 7) : [];
      res.json({suggestions});
    } catch {
      res.json({suggestions: []});
    }
  });

  // Real-time Direct Google Search Endpoint (Grounded Google Search + live web RSS/Wikipedia/YouTube/Images)
  app.post('/api/google/search', async (req, res) => {
    const {query, section = 'web'} = req.body as {
      query?: string;
      section?: 'web' | 'images' | 'news' | 'videos' | 'maps';
    };

    const cleanQuery = (query || '').trim();
    if (!cleanQuery) {
      res.status(400).json({error: 'Veuillez saisir votre recherche Google.'});
      return;
    }

    const tbmMap: Record<string, string> = {
      images: 'isch',
      news: 'nws',
      videos: 'vid',
    };
    const directGoogleUrl =
      section === 'maps'
        ? `https://www.google.com/maps/search/${encodeURIComponent(cleanQuery)}`
        : tbmMap[section]
          ? `https://www.google.com/search?q=${encodeURIComponent(cleanQuery)}&tbm=${tbmMap[section]}`
          : `https://www.google.com/search?q=${encodeURIComponent(cleanQuery)}`;

    interface GoogleWebResult {
      title: string;
      url: string;
      domain: string;
      snippet?: string;
      publishedAt?: string;
      thumbnail?: string;
    }

    const results: GoogleWebResult[] = [];
    const seenUrls = new Set<string>();
    const addResult = (item: GoogleWebResult) => {
      if (!item.url || seenUrls.has(item.url)) return;
      seenUrls.add(item.url);
      results.push(item);
    };

    const extractDomain = (rawUrl: string): string => {
      try {
        return new URL(rawUrl).hostname.replace(/^www\./, '');
      } catch {
        return 'google.com';
      }
    };

    let summary = '';
    let sourceMode: 'google_grounding' | 'live_web' = 'live_web';

    const decodeXml = (str: string) =>
      str
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/<[^>]+>/g, '')
        .trim();

    // Run Google grounding (bounded to 2.5s, skipped if no key or during brief 503 cooldown) IN PARALLEL with News RSS & Wikipedia FR
    const groundingTask = (async () => {
      if (!hasValidGeminiKey() || Date.now() < aiOverloadCooldownUntil) return;
      try {
        const groundedResp = await Promise.race([
          ai.models.generateContent({
            model: 'gemini-3.1-flash-lite',
            contents:
              section === 'maps'
                ? `Trouve des lieux et adresses précises sur Google pour : ${cleanQuery}`
                : `Recherche sur Google et résume en français en 3 à 4 phrases factuelles les informations clés pour : ${cleanQuery}`,
            config: {
              systemInstruction:
                'Tu es le moteur de réponse Google de Nexora. Synthétise uniquement les résultats Google vérifiés en français, de manière claire et concise, sans inventer de lien.',
              thinkingConfig: {thinkingLevel: ThinkingLevel.MINIMAL},
              tools: section === 'maps' ? [{googleMaps: {}}, {googleSearch: {}}] : [{googleSearch: {}}],
            },
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('TIMEOUT')), 2500),
          ),
        ]);

        summary = (groundedResp.text || '').trim();
        const groundingMeta = groundedResp.candidates?.[0]?.groundingMetadata;
        const chunks = groundingMeta?.groundingChunks || [];
        for (const chunk of chunks) {
          const uri = chunk.web?.uri || chunk.maps?.uri;
          const title = chunk.web?.title || chunk.maps?.title;
          if (uri && title) {
            addResult({
              title,
              url: uri,
              domain: extractDomain(uri),
            });
          }
        }
        if (summary || results.length > 0) {
          sourceMode = 'google_grounding';
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('high demand')) {
          aiOverloadCooldownUntil = Date.now() + 15_000;
        }
      }
    })();

    const rssTask = (async () => {
      const rssRes = await fetch(
        `https://news.google.com/rss/search?q=${encodeURIComponent(cleanQuery)}&hl=fr&gl=FR&ceid=FR:fr`,
        {
          headers: {'User-Agent': 'Mozilla/5.0'},
          signal: AbortSignal.timeout(2500),
        },
      );
      if (!rssRes.ok) return;
      const xml = await rssRes.text();
      const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
      for (const itemXml of itemMatches.slice(0, 6)) {
        const titleMatch = itemXml.match(/<title>([\s\S]*?)<\/title>/);
        const linkMatch = itemXml.match(/<link>([\s\S]*?)<\/link>/);
        const pubDateMatch = itemXml.match(/<pubDate>([\s\S]*?)<\/pubDate>/);
        const sourceMatch = itemXml.match(/<source[^>]*>([\s\S]*?)<\/source>/);
        const rawTitle = titleMatch ? decodeXml(titleMatch[1]) : '';
        const rawLink = linkMatch ? decodeXml(linkMatch[1]) : '';
        if (rawTitle && rawLink) {
          addResult({
            title: rawTitle,
            url: rawLink,
            domain: sourceMatch ? decodeXml(sourceMatch[1]) : 'news.google.com',
            publishedAt: pubDateMatch
              ? new Date(decodeXml(pubDateMatch[1])).toLocaleDateString('fr-FR')
              : undefined,
          });
        }
      }
    })();

    const wikiTask = (async () => {
      const wikiRes = await fetch(
        `https://fr.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(cleanQuery)}&srlimit=5&utf8=&format=json`,
        {
          headers: {'User-Agent': 'NexoraApp/1.0'},
          signal: AbortSignal.timeout(2500),
        },
      );
      if (!wikiRes.ok) return;
      const wikiJson = (await wikiRes.json()) as {
        query?: {
          search?: Array<{title: string; snippet?: string; pageid: number}>;
        };
      };
      for (const entry of wikiJson.query?.search || []) {
        const wikiUrl = `https://fr.wikipedia.org/wiki/${encodeURIComponent(entry.title.replace(/ /g, '_'))}`;
        addResult({
          title: `${entry.title} — Wikipédia`,
          url: wikiUrl,
          domain: 'fr.wikipedia.org',
          snippet: entry.snippet ? decodeXml(entry.snippet) : undefined,
        });
      }
    })();

    const mediaTask = (async () => {
      if (section === 'videos') {
        const ytRes = await fetch(
          `https://www.youtube.com/results?search_query=${encodeURIComponent(cleanQuery)}`,
          {
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
              'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
            },
            signal: AbortSignal.timeout(2500),
          },
        );
        if (!ytRes.ok) return;
        const html = await ytRes.text();
        const match = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
        if (!match) return;
        const data = JSON.parse(match[1]) as {
          contents?: {
            twoColumnSearchResultsRenderer?: {
              primaryContents?: {
                sectionListRenderer?: {
                  contents?: Array<{
                    itemSectionRenderer?: {
                      contents?: Array<{
                        videoRenderer?: {
                          videoId?: string;
                          title?: {runs?: Array<{text?: string}>};
                          ownerText?: {runs?: Array<{text?: string}>};
                          lengthText?: {simpleText?: string};
                          publishedTimeText?: {simpleText?: string};
                        };
                      }>;
                    };
                  }>;
                };
              };
            };
          };
        };
        const sections =
          data?.contents?.twoColumnSearchResultsRenderer?.primaryContents
            ?.sectionListRenderer?.contents || [];
        let count = 0;
        for (const sec of sections) {
          for (const item of sec?.itemSectionRenderer?.contents || []) {
            const vr = item?.videoRenderer;
            if (vr?.videoId) {
              addResult({
                title: vr.title?.runs?.map((r) => r.text || '').join('') || 'Vidéo YouTube',
                url: `https://www.youtube.com/watch?v=${vr.videoId}`,
                domain: 'youtube.com',
                snippet: [
                  vr.ownerText?.runs?.map((r) => r.text || '').join(''),
                  vr.lengthText?.simpleText,
                ]
                  .filter(Boolean)
                  .join(' · '),
                publishedAt: vr.publishedTimeText?.simpleText,
                thumbnail: `https://i.ytimg.com/vi/${vr.videoId}/hqdefault.jpg`,
              });
              count += 1;
              if (count >= 8) break;
            }
          }
          if (count >= 8) break;
        }
      } else if (section === 'images') {
        const imgRes = await fetch(
          `https://fr.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(cleanQuery)}&gsrlimit=8&prop=pageimages|info&inprop=url&piprop=thumbnail&pithumbsize=420&utf8=&format=json`,
          {
            headers: {'User-Agent': 'NexoraApp/1.0'},
            signal: AbortSignal.timeout(2500),
          },
        );
        if (!imgRes.ok) return;
        const imgJson = (await imgRes.json()) as {
          query?: {
            pages?: Record<
              string,
              {
                title?: string;
                fullurl?: string;
                thumbnail?: {source?: string};
              }
            >;
          };
        };
        const pages = Object.values(imgJson.query?.pages || {});
        for (const p of pages) {
          if (p.title && p.fullurl && p.thumbnail?.source) {
            addResult({
              title: p.title,
              url: p.fullurl,
              domain: 'fr.wikipedia.org',
              thumbnail: p.thumbnail.source,
            });
          }
        }
      }
    })();

    await Promise.allSettled([groundingTask, mediaTask, rssTask, wikiTask]);

    res.json({
      query: cleanQuery,
      section,
      directGoogleUrl,
      sourceMode,
      summary,
      results: results.slice(0, 12),
    });
  });

  // Streaming AI Web, YouTube & Maps Grounded Search
  app.post('/api/search', async (req, res) => {
    const {
      query,
      mode = 'chat',
      thinkingDepth = 'fast',
      location,
      history,
      attachment,
    } = req.body as {
      query?: string;
      mode?: 'chat' | 'web' | 'maps' | 'youtube' | 'deep';
      thinkingDepth?: 'fast' | 'balanced' | 'max';
      location?: {latitude: number; longitude: number};
      history?: Array<{role: 'user' | 'model'; text: string}>;
      attachment?: {data: string; mimeType: string};
    };

    if ((!query || !query.trim()) && !attachment?.data) {
      res.status(400).json({error: 'Veuillez saisir un message.'});
      return;
    }

    const safeQuery = (query || '').trim() || 'Analyse cette image en détail.';

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
      }
    });

    const sendEvent = (event: string, payload: unknown) => {
      if (clientClosed) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const currentKey = getApiKey() || '';
      const now = Date.now();
      const skipSearchGrounding =
        googleSearchCooldownKey === currentKey && now < googleSearchCooldownUntil;

      const urlRegex = /https?:\/\/[^\s]+/gi;
      const hasUrls = urlRegex.test(safeQuery);

      const tools: Array<Record<string, unknown>> =
        mode === 'maps'
          ? [{googleMaps: {}}]
          : hasUrls
            ? [{urlContext: {}}]
            : (mode === 'web' || mode === 'youtube') && !skipSearchGrounding
              ? [{googleSearch: {}}]
              : [];

      const speedDirective =
        thinkingDepth === 'fast'
          ? ' Sois direct, rapide, clair et concis dès les premiers mots.'
          : '';

      const systemInstruction =
        mode === 'maps'
          ? `Tu es Nexora, un assistant géographique intelligent. Réponds en français de façon claire, concise et structurée en Markdown.${speedDirective}`
          : mode === 'youtube'
            ? `Tu es Nexora, un assistant vidéo YouTube et IA. Réponds en français de façon claire et structurée : présente le sujet demandé, recommande des pistes ou résume la vidéo demandée sans jamais inventer d'URL.${speedDirective}`
            : `Tu es Nexora, un assistant conversationnel IA universel (style ChatGPT). Réponds à TOUTE question posée par l'utilisateur (sciences, code, rédaction, conseils, cuisine, histoire, mathématiques, analyse d'images, sites web) toujours en français (sauf demande contraire), avec un ton naturel, précis et bien structuré en Markdown.${speedDirective}`;

      const primaryModel =
        thinkingDepth === 'fast' ? 'gemini-3.1-flash-lite' : 'gemini-4-hydrogen';

      const primaryThinkingLevel =
        thinkingDepth === 'fast'
          ? ThinkingLevel.MINIMAL
          : thinkingDepth === 'max'
            ? ThinkingLevel.XHIGH
            : ThinkingLevel.MEDIUM;

      const baseConfig: Record<string, unknown> = {
        systemInstruction,
        thinkingConfig: {thinkingLevel: primaryThinkingLevel},
      };

      const groundedConfig: Record<string, unknown> =
        tools.length > 0
          ? {
              ...baseConfig,
              tools,
            }
          : baseConfig;

      if (
        mode === 'maps' &&
        location &&
        typeof location.latitude === 'number' &&
        typeof location.longitude === 'number'
      ) {
        groundedConfig.toolConfig = {
          retrievalConfig: {
            latLng: {
              latitude: location.latitude,
              longitude: location.longitude,
            },
          },
        };
      }

      const effectiveQuery =
        mode === 'youtube' && !safeQuery.toLowerCase().includes('youtube') && !hasUrls
          ? `${safeQuery} (vidéos YouTube et explications)`
          : safeQuery;

      const currentParts: Array<{text?: string; inlineData?: {data: string; mimeType: string}}> = [
        {text: effectiveQuery},
      ];
      if (attachment?.data && attachment?.mimeType) {
        currentParts.push({
          inlineData: {
            data: attachment.data,
            mimeType: attachment.mimeType,
          },
        });
      }

      const trimmedHistory = Array.isArray(history) ? history.slice(-6) : [];
      const contents =
        trimmedHistory.length > 0
          ? [
              ...trimmedHistory.map((turn) => ({
                role: turn.role,
                parts: [{text: turn.text}],
              })),
              {role: 'user', parts: currentParts},
            ]
          : [{role: 'user', parts: currentParts}];

      let emittedText = false;

      if (!hasValidGeminiKey() || now < aiOverloadCooldownUntil) {
        throw new Error('503 UNAVAILABLE');
      }

      const connectTimeoutMs = thinkingDepth === 'fast' ? 4500 : 9000;

      const streamWithModel = async (model: string, cfg: Record<string, unknown>) => {
        const stream = await Promise.race([
          ai.models.generateContentStream({
            model,
            contents,
            config: cfg,
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('503 UNAVAILABLE TIMEOUT')), connectTimeoutMs),
          ),
        ]);

        let lastGrounding: unknown = null;

        for await (const chunk of stream) {
          if (clientClosed) break;
          if (chunk.text) {
            emittedText = true;
            sendEvent('chunk', {text: chunk.text});
          }
          const candidate = chunk.candidates?.[0];
          if (candidate?.groundingMetadata) {
            lastGrounding = candidate.groundingMetadata;
          }
        }

        if (lastGrounding && !clientClosed) {
          sendEvent('grounding', lastGrounding);
        }
      };

      const fallbackModel =
        primaryModel === 'gemini-3.1-flash-lite'
          ? 'gemini-4-hydrogen'
          : 'gemini-3.1-flash-lite';

      try {
        await streamWithModel(primaryModel, groundedConfig);
      } catch (primaryErr) {
        if (emittedText || clientClosed) {
          throw primaryErr;
        }
        const rawMsg =
          primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
        const isQuotaOrUnavailable =
          rawMsg.includes('429') ||
          rawMsg.includes('RESOURCE_EXHAUSTED') ||
          rawMsg.includes('quota') ||
          rawMsg.includes('503') ||
          rawMsg.includes('UNAVAILABLE') ||
          rawMsg.includes('high demand');

        if (!isQuotaOrUnavailable) {
          throw primaryErr;
        }

        if (tools.length > 0 && (rawMsg.includes('429') || rawMsg.includes('RESOURCE_EXHAUSTED') || rawMsg.includes('quota'))) {
          googleSearchCooldownKey = currentKey;
          googleSearchCooldownUntil = Date.now() + 60_000;
        }

        try {
          await streamWithModel(fallbackModel, {
            systemInstruction,
            thinkingConfig: {thinkingLevel: ThinkingLevel.MINIMAL},
          });
        } catch (fallbackErr) {
          const fbMsg = fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
          if (fbMsg.includes('503') || fbMsg.includes('UNAVAILABLE') || fbMsg.includes('high demand')) {
            aiOverloadCooldownUntil = Date.now() + 15_000;
          }
          throw fallbackErr;
        }
      }

      sendEvent('done', {ok: true});
      res.end();
    } catch (err) {
      const formatted = formatGeminiError(err, false);
      sendEvent('error', formatted);
      res.end();
    }
  });

  // Multimodal Smart Search & Match (gemini-embedding-2)
  app.post('/api/embed/match', async (req, res) => {
    try {
      const {queryText, queryMedia, items} = req.body as {
        queryText?: string;
        queryMedia?: {data: string; mimeType: string};
        items: Array<{
          id: string;
          title: string;
          description: string;
          category: string;
          imageUrl?: string;
        }>;
      };

      if ((!queryText || !queryText.trim()) && !queryMedia) {
        res.status(400).json({error: 'Fournissez un texte, une image ou un extrait audio pour la recherche sémantique.'});
        return;
      }

      if (!Array.isArray(items) || items.length === 0) {
        res.status(400).json({error: 'Aucun élément à comparer.'});
        return;
      }

      const queryParts: Array<{text?: string; inlineData?: {data: string; mimeType: string}}> = [];
      if (queryText && queryText.trim()) {
        queryParts.push({text: queryText.trim()});
      }
      if (queryMedia?.data && queryMedia?.mimeType) {
        queryParts.push({
          inlineData: {
            data: queryMedia.data,
            mimeType: queryMedia.mimeType,
          },
        });
      }

      const queryVector = await embedSingleItem(queryParts);

      const scoredItems = await Promise.all(
        items.map(async (item) => {
          const cacheKey = `${item.id}:${item.title}:${item.description}:${item.imageUrl ?? ''}`;
          let vector = embeddingCache.get(cacheKey);
          if (!vector) {
            const parts: Array<{text?: string; inlineData?: {data: string; mimeType: string}}> = [
              {text: `${item.title} (${item.category}) — ${item.description}`},
            ];
            const assetMedia = loadLocalAssetBase64(item.imageUrl);
            if (assetMedia) {
              parts.push({inlineData: assetMedia});
            }
            vector = await embedSingleItem(parts);
            embeddingCache.set(cacheKey, vector);
          }

          const similarity = cosineSimilarity(queryVector, vector);
          return {
            ...item,
            score: similarity,
          };
        }),
      );

      scoredItems.sort((a, b) => b.score - a.score);
      res.json({
        dimensions: queryVector.length,
        results: scoredItems,
      });
    } catch (err) {
      const formatted = formatGeminiError(err, false);
      res.status(formatted.status).json({error: formatted.message, code: formatted.code});
    }
  });

  // Fast Text & Word Translation (gemini-3.1-flash-lite)
  app.post('/api/translate/text', async (req, res) => {
    try {
      const {
        text,
        sourceLang = 'auto',
        targetLang = 'en',
      } = req.body as {
        text?: string;
        sourceLang?: string;
        targetLang?: string;
      };

      const cleanText = (text || '').trim();
      if (!cleanText) {
        res.status(400).json({error: 'Veuillez saisir un mot ou une phrase à traduire.'});
        return;
      }

      const sourceLabel =
        sourceLang === 'auto' ? 'détection automatique de la langue source' : `langue source (${sourceLang})`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: `Traduis le texte suivant depuis ${sourceLabel} vers la langue cible "${targetLang}" :\n\n${cleanText}`,
        config: {
          systemInstruction:
            'Tu es un traducteur professionnel ultra-rapide et précis. Donne la traduction exacte, la langue détectée, la prononciation phonétique ou translittération si utile (ex. arabe, japonais, chinois, coréen, russe, anglais), jusqu’à 3 traductions alternatives ou synonymes pertinents si le texte est court, et un bref exemple d’utilisation dans la langue cible avec sa traduction en français.',
          thinkingConfig: {thinkingLevel: ThinkingLevel.MINIMAL},
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              translatedText: {type: Type.STRING},
              detectedLanguage: {type: Type.STRING},
              pronunciation: {type: Type.STRING},
              alternatives: {
                type: Type.ARRAY,
                items: {type: Type.STRING},
              },
              example: {type: Type.STRING},
            },
            required: ['translatedText', 'detectedLanguage'],
          },
        },
      });

      let parsed: {
        translatedText?: string;
        detectedLanguage?: string;
        pronunciation?: string;
        alternatives?: string[];
        example?: string;
      } = {};
      try {
        parsed = JSON.parse((response.text ?? '{}').trim());
      } catch {
        parsed = {translatedText: (response.text ?? '').trim(), detectedLanguage: ''};
      }

      res.json({
        translatedText: parsed.translatedText || '',
        detectedLanguage: parsed.detectedLanguage || '',
        pronunciation: parsed.pronunciation || '',
        alternatives: Array.isArray(parsed.alternatives) ? parsed.alternatives.slice(0, 4) : [],
        example: parsed.example || '',
      });
    } catch (err) {
      const formatted = formatGeminiError(err, false);
      res.status(formatted.status).json({error: formatted.message, code: formatted.code});
    }
  });

  // Genie 4 Interactive World Session Token Minting (models/genie-4, v1beta)
  app.post('/api/genie/session', async (_req, res) => {
    try {
      const interaction = await liveAi.interactions.create({
        model: 'models/genie-4',
        api_version: 'v1beta',
      });
      const tokenResp = await liveAi.interactions.authTokens.create(
        interaction.id,
        {api_version: 'v1beta'},
      );
      res.json({
        interactionId: interaction.id,
        authToken: tokenResp.auth_token,
      });
    } catch (err) {
      const formatted = formatGeminiError(err, true);
      res.status(formatted.status).json({
        error: formatted.message,
        code: formatted.code,
      });
    }
  });

  // Helper endpoint to encode local 16:9 image as compact base64 JPEG for Genie 4 world_setup
  app.get('/api/genie/seed-image', (req, res) => {
    const file = typeof req.query.file === 'string' ? req.query.file : '';
    const media = loadLocalAssetBase64(file);
    if (!media) {
      res.status(404).json({error: 'Image de référence introuvable.'});
      return;
    }
    res.json(media);
  });

  const server = http.createServer(app);

  // Live Speech-to-Speech Translation WebSocket Bridge (gemini-4-live-translate)
  const wss = new WebSocketServer({noServer: true});

  server.on('upgrade', (req, socket, head) => {
    const pathname = (req.url || '').split('?')[0];
    if (pathname === '/ws/translate') {
      wss.handleUpgrade(req, socket, head, (wsClient) => {
        wss.emit('connection', wsClient, req);
      });
    }
  });

  wss.on('connection', (clientWs: WebSocket) => {
    let liveSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let closed = false;

    const closeAll = () => {
      closed = true;
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // ignore close error
        }
        liveSession = null;
      }
    };

    clientWs.on('close', closeAll);
    clientWs.on('error', closeAll);

    clientWs.on('message', async (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type: 'start' | 'audio' | 'stop';
          targetLanguageCode?: string;
          voiceName?: string;
          audio?: string;
        };

        if (msg.type === 'start') {
          if (liveSession) {
            try {
              liveSession.close();
            } catch {
              // ignore
            }
          }

          const targetLanguageCode = msg.targetLanguageCode || 'en';
          const config: Record<string, unknown> = {
            responseModalities: [Modality.AUDIO],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            translationConfig: {
              targetLanguageCode,
              echoTargetLanguage: false,
            },
          };

          if (msg.voiceName && msg.voiceName !== 'mirror') {
            config.speechConfig = {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: msg.voiceName,
                },
              },
            };
          }

          liveSession = await liveAi.live.connect({
            model: 'gemini-4-live-translate',
            config,
            callbacks: {
              onopen: () => {
                if (!closed && clientWs.readyState === WebSocket.OPEN) {
                  clientWs.send(JSON.stringify({type: 'ready', targetLanguageCode}));
                }
              },
              onmessage: (message: LiveServerMessage) => {
                if (closed || clientWs.readyState !== WebSocket.OPEN) return;
                const content = message.serverContent;
                if (content?.inputTranscription?.text) {
                  clientWs.send(
                    JSON.stringify({
                      type: 'inputTranscript',
                      text: content.inputTranscription.text,
                    }),
                  );
                }
                if (content?.outputTranscription?.text) {
                  clientWs.send(
                    JSON.stringify({
                      type: 'outputTranscript',
                      text: content.outputTranscription.text,
                    }),
                  );
                }
                for (const part of content?.modelTurn?.parts ?? []) {
                  if (part.inlineData?.data) {
                    clientWs.send(
                      JSON.stringify({
                        type: 'audio',
                        audio: part.inlineData.data,
                      }),
                    );
                  }
                }
              },
              onerror: (e: {message?: string}) => {
                if (!closed && clientWs.readyState === WebSocket.OPEN) {
                  clientWs.send(
                    JSON.stringify({
                      type: 'error',
                      error: e?.message || 'Erreur de connexion au traducteur en direct.',
                    }),
                  );
                }
              },
              onclose: () => {
                if (!closed && clientWs.readyState === WebSocket.OPEN) {
                  clientWs.send(JSON.stringify({type: 'closed'}));
                }
              },
            },
          });
        } else if (msg.type === 'audio' && msg.audio && liveSession) {
          liveSession.sendRealtimeInput({
            audio: {data: msg.audio, mimeType: 'audio/pcm;rate=16000'},
          });
        } else if (msg.type === 'stop') {
          closeAll();
        }
      } catch (err) {
        const formatted = formatGeminiError(err, false);
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(
            JSON.stringify({
              type: 'error',
              error: formatted.message,
              code: formatted.code,
            }),
          );
        }
      }
    });
  });

  if (!IS_PROD) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: {server},
        allowedHosts: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Nexora server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
