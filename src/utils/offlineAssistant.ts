import {
  MUSEUM_ARTIFACTS,
  WORLD_COUNTRIES,
  WORLD_LANDMARKS,
} from '../env3d/worldCatalog';

const QA_CACHE_KEY = 'nexora_offline_qa_cache_v1';

interface CachedQA {
  q: string;
  a: string;
  ts: number;
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cacheOnlineAnswer(query: string, answer: string): void {
  const q = query.trim();
  const a = answer.trim();
  if (!q || a.length < 8) return;
  try {
    const raw = localStorage.getItem(QA_CACHE_KEY);
    const list: CachedQA[] = raw ? (JSON.parse(raw) as CachedQA[]) : [];
    const normQ = normalize(q);
    const filtered = list.filter((item) => normalize(item.q) !== normQ);
    const updated = [{q, a, ts: Date.now()}, ...filtered].slice(0, 120);
    localStorage.setItem(QA_CACHE_KEY, JSON.stringify(updated));
  } catch {
    // ignore quota errors
  }
}

function lookupCachedAnswer(query: string): CachedQA | null {
  try {
    const raw = localStorage.getItem(QA_CACHE_KEY);
    if (!raw) return null;
    const list = JSON.parse(raw) as CachedQA[];
    const normQ = normalize(query);
    const exact = list.find((item) => normalize(item.q) === normQ);
    if (exact) return exact;

    const qTokens = normQ.split(' ').filter((t) => t.length >= 3);
    if (qTokens.length === 0) return null;

    let best: {item: CachedQA; score: number} | null = null;
    for (const item of list) {
      const itemNorm = normalize(item.q);
      let hits = 0;
      for (const tok of qTokens) {
        if (itemNorm.includes(tok)) hits += 1;
      }
      const ratio = hits / qTokens.length;
      if (ratio >= 0.65 && (!best || ratio > best.score)) {
        best = {item, score: ratio};
      }
    }
    return best?.item ?? null;
  } catch {
    return null;
  }
}

function tryOfflineMath(rawQuery: string): string | null {
  const q = rawQuery.trim();
  const lower = normalize(q);

  // Percentage: "20% de 150"
  const pctMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*%\s*(?:de|of)\s*(\d+(?:[.,]\d+)?)/);
  if (pctMatch) {
    const p = parseFloat(pctMatch[1].replace(',', '.'));
    const v = parseFloat(pctMatch[2].replace(',', '.'));
    const res = (p / 100) * v;
    return `**Calcul local (hors ligne) :**\n\n\`${p}% × ${v} = ${Number(res.toFixed(4))}\``;
  }

  // Unit conversions
  const kmMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*km\s*(?:en|to)\s*miles?/);
  if (kmMatch) {
    const km = parseFloat(kmMatch[1].replace(',', '.'));
    return `**Conversion hors ligne :** \`${km} km\` = **${(km * 0.621371).toFixed(2)} miles**`;
  }
  const cMatch = lower.match(/(-?\d+(?:[.,]\d+)?)\s*(?:°?c|celsius)\s*(?:en|to)\s*(?:°?f|fahrenheit)/);
  if (cMatch) {
    const c = parseFloat(cMatch[1].replace(',', '.'));
    return `**Conversion hors ligne :** \`${c} °C\` = **${((c * 9) / 5 + 32).toFixed(1)} °F**`;
  }
  const kgMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*kg\s*(?:en|to)\s*(?:lb|livres?)/);
  if (kgMatch) {
    const kg = parseFloat(kgMatch[1].replace(',', '.'));
    return `**Conversion hors ligne :** \`${kg} kg\` = **${(kg * 2.20462).toFixed(2)} lb (livres)**`;
  }

  // Pure arithmetic expression
  const cleaned = q
    .replace(/^(calcule|combien fait|calculer|=)\s*/i, '')
    .replace(/,/g, '.')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .trim();

  if (/^[\d\s+\-*/().^%]+$/.test(cleaned) && /[\d]/.test(cleaned) && /[+\-*/^]/.test(cleaned)) {
    try {
      const expr = cleaned.replace(/\^/g, '**');
      const fn = new Function(`"use strict"; return (${expr});`);
      const val = fn();
      if (typeof val === 'number' && Number.isFinite(val)) {
        return `**Résultat du calcul (mode hors ligne) :**\n\n\`${cleaned} = ${Number(val.toFixed(8))}\``;
      }
    } catch {
      return null;
    }
  }
  return null;
}

const OFFLINE_TOPICS: Array<{keywords: string[]; answer: string}> = [
  {
    keywords: ['quantique', 'quantum'],
    answer: `**La physique quantique (résumé hors ligne) :**
- Elle étudie le comportement de la matière et de la lumière à l’échelle des atomes et des particules.
- **Superposition :** une particule peut exister dans plusieurs états possibles tant qu’elle n’est pas mesurée.
- **Quantification :** l’énergie s’échange par petits paquets discrets appelés *quanta* (comme les photons de lumière).
- **Applications courantes :** lasers, puces électroniques, IRM médicale et horloges atomiques.`,
  },
  {
    keywords: ['email', 'e mail', 'mail', 'courriel', 'lettre', 'rendez vous'],
    answer: `**Modèle d’e-mail professionnel clair (hors ligne) :**

**Objet :** Demande de rendez-vous — [Sujet]

Bonjour [Nom],

J’espère que vous allez bien. Je souhaiterais convenir d’un bref échange cette semaine au sujet de **[votre sujet]**.

Seriez-vous disponible **[jour/heure]** ou **[autre créneau]** ?

Bien cordialement,
**[Votre prénom et nom]**`,
  },
  {
    keywords: ['html', 'css', 'site web', 'page accueil'],
    answer: `**Exemple complet HTML & CSS responsive (hors ligne) :**

\`\`\`html
<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <style>
    body { font-family: system-ui, sans-serif; margin: 0; background: #f8fafc; color: #0f172a; }
    .hero { max-width: 780px; margin: 4rem auto; padding: 2rem; background: #fff; border-radius: 16px; }
    .btn { display: inline-block; padding: 10px 18px; background: #2563eb; color: #fff; border-radius: 8px; text-decoration: none; }
  </style>
</head>
<body>
  <main class="hero">
    <h1>Bienvenue sur mon site</h1>
    <p>Page moderne légère, claire et compatible mobile.</p>
    <a class="btn" href="#">Découvrir</a>
  </main>
</body>
</html>
\`\`\``,
  },
  {
    keywords: ['secours', 'urgence', 'blessure', 'brulure'],
    answer: `**Gestes essentiels de premiers secours (rappel hors ligne) :**
- **Protéger** la zone pour éviter un sur-accident.
- **Brûlure légère :** refroidir à l’eau tempérée (15 °C) pendant 15 minutes sans percer les cloques.
- **Saignement :** comprimer fermement la plaie avec un linge propre.
- **Numéros d’urgence (dès qu’un réseau téléphone est disponible) :** 112 (Europe), 15 (SAMU), 18 (Pompiers).`,
  },
];

export function getOfflineAtlasSummary(topic: string): string {
  const norm = normalize(topic);
  if (!norm) return 'Mode hors ligne actif : sélectionnez un pays, monument ou objet.';

  const lm = WORLD_LANDMARKS.find(
    (l) =>
      norm.includes(normalize(l.name)) ||
      norm.includes(normalize(l.city)) ||
      norm.includes(normalize(l.id)),
  );
  if (lm) {
    return `${lm.name} se situe à ${lm.city} (${lm.country}). ${lm.description} (Fiche hors ligne Nexora)`;
  }

  const art = MUSEUM_ARTIFACTS.find(
    (a) => norm.includes(normalize(a.name)) || norm.includes(normalize(a.id)),
  );
  if (art) {
    return `${art.name} (${art.era}) est conservé au ${art.museum} (${art.country}). ${art.description} (Fiche hors ligne Nexora)`;
  }

  const country = WORLD_COUNTRIES.find(
    (c) =>
      norm.includes(normalize(c.name)) ||
      norm.includes(normalize(c.capital)) ||
      norm === normalize(c.code),
  );
  if (country) {
    return `${country.name} (${country.continent}) a pour capitale ${country.capital}. Musée majeur : ${country.museum}, célèbre pour : ${country.treasure}. (Fiche hors ligne Nexora)`;
  }

  return `Fiche locale hors ligne pour « ${topic} » : consultez l’Atlas (195 pays, 12 monuments et 12 objets 3D) sans connexion Internet.`;
}

export function answerOfflineQuery(
  query: string,
  reason: 'offline' | 'fallback' = 'offline',
): string {
  const clean = query.trim();
  const norm = normalize(clean);

  // 1. Greeting & Capability Help
  if (/^(bonjour|salut|hello|coucou|bonsoir|hi|ça va|ca va)/.test(norm)) {
    const intro =
      reason === 'fallback'
        ? 'Bonjour ! Comment puis-je vous aider aujourd’hui ?'
        : 'Bonjour ! **Nexora fonctionne actuellement en mode sans internet (hors ligne).**';
    return `${intro}\n\nVous pouvez discuter avec moi ou utiliser immédiatement tous les outils intégrés de Nexora :\n- **Espace 3D & Atlas complet :** planète Terre (195 pays), 12 monuments et Musée 3D.\n- **Œuvre Vivante, Parcours Ninja, Quiz (120+), Cyber (VM Kali & 668 outils) et Atelier Code (Vidéos & Tests).**\n- **Traduction, Calculatrice scientifique et Google Hub.**`;
  }

  if (norm.includes('heure') || norm.includes('date') || norm.includes('quel jour')) {
    const now = new Date();
    const formatted = now.toLocaleString('fr-FR', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    return `**Date et heure locales de votre appareil :** ${formatted}.`;
  }

  // 2. Math & Conversions
  const mathRes = tryOfflineMath(clean);
  if (mathRes) return mathRes;

  // 3. Cached Previous AI Answers
  const cached = lookupCachedAnswer(clean);
  if (cached) {
    return `${cached.a}\n\n---\n*Réponse issue de votre cache local hors ligne (question enregistrée précédemment).*`;
  }

  // 4. Built-in World Atlas Lookup (195 Countries, 12 Monuments, 12 Artifacts)
  const matchedLandmarks = WORLD_LANDMARKS.filter(
    (l) =>
      norm.includes(normalize(l.name)) ||
      norm.includes(normalize(l.city)) ||
      normalize(l.name)
        .split(' ')
        .some((w) => w.length > 4 && norm.includes(w)),
  );
  const matchedArtifacts = MUSEUM_ARTIFACTS.filter(
    (a) =>
      norm.includes(normalize(a.name)) ||
      normalize(a.name)
        .split(' ')
        .some((w) => w.length > 4 && norm.includes(w)),
  );
  const matchedCountries = WORLD_COUNTRIES.filter(
    (c) =>
      norm.includes(normalize(c.name)) ||
      norm.includes(normalize(c.capital)) ||
      (norm.length > 3 && normalize(c.museum).includes(norm)) ||
      (norm.length > 3 && normalize(c.treasure).includes(norm)),
  );

  if (matchedLandmarks.length > 0 || matchedArtifacts.length > 0 || matchedCountries.length > 0) {
    const parts: string[] = ['**Résultats trouvés dans l’Atlas hors ligne Nexora :**'];
    matchedCountries.slice(0, 4).forEach((c) => {
      parts.push(
        `- **${c.name}** (${c.continent}) — Capitale : **${c.capital}** · Musée : *${c.museum}* · Objet phare : *${c.treasure}*`,
      );
    });
    matchedLandmarks.slice(0, 3).forEach((l) => {
      parts.push(
        `- **${l.name}** (${l.city}, ${l.country}) — ${l.description} *(Visite 3D disponible dans l’onglet Espace 3D)*`,
      );
    });
    matchedArtifacts.slice(0, 3).forEach((a) => {
      parts.push(
        `- **${a.name}** (${a.era}) — ${a.museum} (${a.country}) : ${a.description}`,
      );
    });
    return parts.join('\n');
  }

  // 5. Curated Offline Topics
  for (const topic of OFFLINE_TOPICS) {
    if (topic.keywords.some((kw) => norm.includes(kw))) {
      return topic.answer;
    }
  }

  // 6. Polite Fallback
  const header =
    reason === 'fallback'
      ? `Le serveur IA en ligne est momentanément très sollicité pour « *${clean}* ». Réessayez dans quelques secondes !`
      : `**Mode sans internet actif.**\n\nVotre appareil n’est pas connecté au réseau pour interroger le serveur IA en ligne sur « *${clean}* ».`;

  return `${header}\n\n**Disponible tout de suite sans attendre :**\n- Posez des questions sur **n’importe quel pays (195), capitale, musée ou monument**\n- Effectuez des **calculs et conversions** (\`245 * 18\`, \`20% de 150\`, \`10 km en miles\`)\n- Explorez la **3D, l’Œuvre Vivante, le Parcours Ninja, les 120 Quiz, la VM Kali et l’Atelier Code**`;
}
