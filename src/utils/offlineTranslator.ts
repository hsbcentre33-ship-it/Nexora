export interface OfflineTranslationResult {
  translatedText: string;
  detectedLanguage: string;
  pronunciation?: string;
  alternatives?: string[];
  example?: string;
}

const TRANS_CACHE_KEY = 'nexora_offline_translations_v1';

interface CachedEntry {
  key: string;
  result: OfflineTranslationResult;
}

// Curated multilingual offline dictionary (FR / EN / AR / ES / DE / IT / PT / TR)
const PHRASEBOOK: Array<Record<string, string>> = [
  {fr: 'bonjour', en: 'hello', ar: 'مرحبا (marhaban)', es: 'hola', de: 'hallo', it: 'ciao', pt: 'olá', tr: 'merhaba', ja: 'こんにちは', zh: '你好', ko: '안녕하세요', ru: 'привет'},
  {fr: 'salut', en: 'hi', ar: 'أهلاً (ahlan)', es: 'hola', de: 'hallo', it: 'ciao', pt: 'oi', tr: 'selam', ja: 'やあ', zh: '嗨', ko: '안녕', ru: 'привет'},
  {fr: 'bonsoir', en: 'good evening', ar: 'مساء الخير', es: 'buenas noches', de: 'guten abend', it: 'buonasera', pt: 'boa noite', tr: 'iyi akşamlar'},
  {fr: 'merci', en: 'thank you', ar: 'شكراً (shukran)', es: 'gracias', de: 'danke', it: 'grazie', pt: 'obrigado', tr: 'teşekkür ederim', ja: 'ありがとう', zh: '谢谢', ko: '감사합니다', ru: 'спасибо'},
  {fr: 'merci beaucoup', en: 'thank you very much', ar: 'شكراً جزيلاً', es: 'muchas gracias', de: 'vielen dank', it: 'grazie mille', pt: 'muito obrigado', tr: 'çok teşekkürler'},
  {fr: "s'il vous plaît", en: 'please', ar: 'من فضلك (min fadlik)', es: 'por favor', de: 'bitte', it: 'per favore', pt: 'por favor', tr: 'lütfen'},
  {fr: 'oui', en: 'yes', ar: 'نعم (naam)', es: 'sí', de: 'ja', it: 'sì', pt: 'sim', tr: 'evet', ja: 'はい', zh: '是', ko: '네', ru: 'да'},
  {fr: 'non', en: 'no', ar: 'لا (la)', es: 'no', de: 'nein', it: 'no', pt: 'não', tr: 'hayır', ja: 'いいえ', zh: '不', ko: '아니요', ru: 'нет'},
  {fr: 'au revoir', en: 'goodbye', ar: 'مع السلامة', es: 'adiós', de: 'auf wiedersehen', it: 'arrivederci', pt: 'adeus', tr: 'hoşça kal'},
  {fr: 'excusez-moi', en: 'excuse me', ar: 'عفواً (afwan)', es: 'disculpe', de: 'entschuldigung', it: 'mi scusi', pt: 'com licença', tr: 'affedersiniz'},
  {fr: 'pardon', en: 'sorry', ar: 'آسف (aasif)', es: 'perdón', de: 'entschuldigung', it: 'scusa', pt: 'desculpa', tr: 'özür dilerim'},
  {fr: 'je ne comprends pas', en: "i don't understand", ar: 'لا أفهم', es: 'no entiendo', de: 'ich verstehe nicht', it: 'non capisco', pt: 'não entendo', tr: 'anlamıyorum'},
  {fr: 'combien ça coûte', en: 'how much does it cost', ar: 'كم الثمن؟', es: '¿cuánto cuesta?', de: 'wie viel kostet das?', it: 'quanto costa?', pt: 'quanto custa?', tr: 'ne kadar?'},
  {fr: 'où est', en: 'where is', ar: 'أين يوجد', es: 'dónde está', de: 'wo ist', it: 'dov’è', pt: 'onde fica', tr: 'nerede'},
  {fr: 'eau', en: 'water', ar: 'ماء (maa)', es: 'agua', de: 'wasser', it: 'acqua', pt: 'água', tr: 'su'},
  {fr: 'nourriture', en: 'food', ar: 'طعام', es: 'comida', de: 'essen', it: 'cibo', pt: 'comida', tr: 'yemek'},
  {fr: 'musée', en: 'museum', ar: 'متحف (mathaf)', es: 'museo', de: 'museum', it: 'museo', pt: 'museu', tr: 'müze'},
  {fr: 'hôtel', en: 'hotel', ar: 'فندق', es: 'hotel', de: 'hotel', it: 'albergo', pt: 'hotel', tr: 'otel'},
  {fr: 'aéroport', en: 'airport', ar: 'مطار', es: 'aeropuerto', de: 'flughafen', it: 'aeroporto', pt: 'aeroporto', tr: 'havalimanı'},
  {fr: 'gare', en: 'train station', ar: 'محطة القطار', es: 'estación de tren', de: 'bahnhof', it: 'stazione', pt: 'estação', tr: 'tren garı'},
  {fr: 'hôpital', en: 'hospital', ar: 'مستشفى', es: 'hospital', de: 'krankenhaus', it: 'ospedale', pt: 'hospital', tr: 'hastane'},
  {fr: 'aide', en: 'help', ar: 'مساعدة', es: 'ayuda', de: 'hilfe', it: 'aiuto', pt: 'ajuda', tr: 'yardım'},
  {fr: 'au secours', en: 'help!', ar: 'النجدة!', es: '¡socorro!', de: 'hilfe!', it: 'aiuto!', pt: 'socorro!', tr: 'imdat!'},
  {fr: 'ami', en: 'friend', ar: 'صديق', es: 'amigo', de: 'freund', it: 'amico', pt: 'amigo', tr: 'arkadaş'},
  {fr: 'famille', en: 'family', ar: 'عائلة', es: 'familia', de: 'familie', it: 'famiglia', pt: 'família', tr: 'aile'},
  {fr: 'maison', en: 'house', ar: 'منزل', es: 'casa', de: 'haus', it: 'casa', pt: 'casa', tr: 'ev'},
  {fr: 'aujourd’hui', en: 'today', ar: 'اليوم', es: 'hoy', de: 'heute', it: 'oggi', pt: 'hoje', tr: 'bugün'},
  {fr: 'demain', en: 'tomorrow', ar: 'غداً', es: 'mañana', de: 'morgen', it: 'domani', pt: 'amanhã', tr: 'yarın'},
  {fr: 'je t’aime', en: 'i love you', ar: 'أحبك', es: 'te quiero', de: 'ich liebe dich', it: 'ti amo', pt: 'eu te amo', tr: 'seni seviyorum'},
  {fr: 'comment allez-vous', en: 'how are you', ar: 'كيف حالك؟', es: '¿cómo estás?', de: 'wie geht es dir?', it: 'come stai?', pt: 'como vai?', tr: 'nasılsın?'},
  {fr: 'bienvenue', en: 'welcome', ar: 'مرحباً بكم', es: 'bienvenido', de: 'willkommen', it: 'benvenuto', pt: 'bem-vindo', tr: 'hoş geldiniz'},
  {fr: 'monde', en: 'world', ar: 'عالم (aalam)', es: 'mundo', de: 'welt', it: 'mondo', pt: 'mundo', tr: 'dünya'},
  {fr: 'pays', en: 'country', ar: 'بلد', es: 'país', de: 'land', it: 'paese', pt: 'país', tr: 'ülke'},
  {fr: 'ville', en: 'city', ar: 'مدينة', es: 'ciudad', de: 'stadt', it: 'città', pt: 'cidade', tr: 'şehir'},
  {fr: 'temps', en: 'time', ar: 'وقت', es: 'tiempo', de: 'zeit', it: 'tempo', pt: 'tempo', tr: 'zaman'},
];

function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[?!.,;:]/g, '')
    .trim();
}

export function cacheOnlineTranslation(
  text: string,
  targetLang: string,
  result: OfflineTranslationResult,
): void {
  const key = `${norm(text)}::${targetLang}`;
  if (!norm(text) || !result.translatedText) return;
  try {
    const raw = localStorage.getItem(TRANS_CACHE_KEY);
    const list: CachedEntry[] = raw ? (JSON.parse(raw) as CachedEntry[]) : [];
    const updated = [{key, result}, ...list.filter((e) => e.key !== key)].slice(0, 200);
    localStorage.setItem(TRANS_CACHE_KEY, JSON.stringify(updated));
  } catch {
    // ignore quota
  }
}

export function translateOffline(
  text: string,
  sourceLang: string,
  targetLang: string,
): OfflineTranslationResult {
  const clean = text.trim();
  const n = norm(clean);
  const key = `${n}::${targetLang}`;

  // 1. Check cached previous online translations
  try {
    const raw = localStorage.getItem(TRANS_CACHE_KEY);
    if (raw) {
      const list = JSON.parse(raw) as CachedEntry[];
      const hit = list.find((e) => e.key === key);
      if (hit) {
        return {
          ...hit.result,
          example: hit.result.example
            ? `${hit.result.example} (Mémoire hors ligne)`
            : 'Traduction retrouvée depuis votre cache hors ligne.',
        };
      }
    }
  } catch {
    // ignore
  }

  // 2. Exact phrase match in built-in offline dictionary
  for (const row of PHRASEBOOK) {
    for (const [langCode, val] of Object.entries(row)) {
      if (sourceLang !== 'auto' && langCode !== sourceLang) continue;
      if (norm(val.split('(')[0]) === n) {
        const out = row[targetLang];
        if (out) {
          return {
            translatedText: out,
            detectedLanguage: `${langCode.toUpperCase()} (hors ligne)`,
            example: 'Dictionnaire local intégré Nexora (sans internet).',
          };
        }
      }
    }
  }

  // 3. Word-by-word lookup fallback for multi-word phrases
  const tokens = n.split(/\s+/).filter(Boolean);
  if (tokens.length > 1) {
    let matchedCount = 0;
    const translatedTokens = tokens.map((tok) => {
      for (const row of PHRASEBOOK) {
        for (const [langCode, val] of Object.entries(row)) {
          if (sourceLang !== 'auto' && langCode !== sourceLang) continue;
          if (norm(val.split('(')[0]) === tok && row[targetLang]) {
            matchedCount += 1;
            return row[targetLang].split('(')[0].trim();
          }
        }
      }
      return tok;
    });

    if (matchedCount > 0) {
      return {
        translatedText: translatedTokens.join(' '),
        detectedLanguage: sourceLang === 'auto' ? 'Dictionnaire hors ligne' : sourceLang.toUpperCase(),
        example: 'Traduction mot-à-mot hors ligne (connectez-vous pour une traduction neuronale complète).',
      };
    }
  }

  return {
    translatedText: clean,
    detectedLanguage: 'Mode hors ligne',
    example:
      'Mot non présent dans le lexique hors ligne. Toutes vos traductions faites en ligne sont automatiquement sauvegardées ici pour être réutilisées sans internet.',
  };
}
