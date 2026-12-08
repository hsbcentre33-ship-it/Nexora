import React, {useMemo, useState} from 'react';
import {
  CheckCircle2,
  Eye,
  HelpCircle,
  KeyRound,
  Lock,
  MailWarning,
  Send,
  ShieldCheck,
  Terminal,
  Unlock,
  XCircle,
} from 'lucide-react';
import {useOnlineStatus} from '../hooks/useOnlineStatus';
import {KaliLabSimulator} from './KaliLabSimulator';

type MissionId = 'crypto' | 'password' | 'sqli' | 'phishing' | 'firewall';

interface MentorMessage {
  id: string;
  role: 'mentor' | 'user';
  text: string;
}

interface MissionMeta {
  id: MissionId;
  num: string;
  title: string;
  topic: string;
  objective: string;
  hint: string;
  lesson: string;
}

const MISSIONS: MissionMeta[] = [
  {
    id: 'crypto',
    num: '01',
    title: 'Cryptographie & Encodage',
    topic: 'Base64 & Code César',
    objective: 'Décode le message secret intercepté dans le laboratoire pour obtenir le drapeau.',
    hint: 'En Base64, la chaîne « U0VDVVJJVEVfT0s= » se décode directement avec le décodeur ci-dessous.',
    lesson:
      'Le Base64 et le code César sont des encodages réversibles, pas de vrais chiffrements. En cybersécurité réelle, on protège les données avec AES-256 ou TLS (HTTPS).',
  },
  {
    id: 'password',
    num: '02',
    title: 'Audit de Mots de Passe',
    topic: 'Entropie & Force Brute',
    objective: 'Forge un mot de passe d’entraînement atteignant un score robuste (≥ 80 bits d’entropie).',
    hint: 'Utilise au moins 14 caractères mêlant majuscules, minuscules, chiffres et symboles, ou une longue phrase secrète.',
    lesson:
      'La longueur bat la complexité courte : chaque caractère ajouté multiplie exponentiellement le temps de test. Côté serveur, on ne stocke jamais le mot de passe en clair mais un hash salé (Argon2id).',
  },
  {
    id: 'sqli',
    num: '03',
    title: 'Faille Injection SQL (Labo)',
    topic: 'Validation & Requêtes Préparées',
    objective: 'Observe comment une entrée mal filtrée casse la requête simulée, puis active la requête préparée pour la bloquer.',
    hint: 'Teste d’abord « admin\' OR \'1\'=\'1 » en mode vulnérable pour voir l’anomalie, puis passe en mode « Requête préparée ».',
    lesson:
      'L’injection SQL naît quand on colle directement du texte utilisateur dans une commande SQL. Les requêtes paramétrées séparent le code des données et neutralisent totalement l’attaque.',
  },
  {
    id: 'phishing',
    num: '04',
    title: 'Détection de Phishing',
    topic: 'Ingénierie Sociale',
    objective: 'Repère les 3 indices frauduleux dans cet e-mail simulé sans tomber dans le piège.',
    hint: 'Vérifie l’adresse d’expéditeur exacte, le ton d’urgence extrême et la demande de mot de passe.',
    lesson:
      'Le phishing joue sur la peur ou l’urgence pour faire cliquer sans réfléchir. Vérifie toujours le nom de domaine réel après le « @ » et passe par le site officiel sans cliquer sur le lien reçu.',
  },
  {
    id: 'firewall',
    num: '05',
    title: 'Pare-feu & Ports Réseau',
    topic: 'Durcissement Serveur',
    objective: 'Ferme les ports non chiffrés ou risqués tout en laissant le service web sécurisé HTTPS ouvert.',
    hint: 'Ferme Telnet (23, en clair) et MySQL exposé (3306). Garde HTTPS (443) ouvert et restreins/ferme FTP (21).',
    lesson:
      'Un serveur sécurisé applique le principe du moindre privilège : on ferme tout port inutile ou non chiffré (Telnet, FTP, BDD publique) et on ne laisse exposé que le strict nécessaire (HTTPS 443).',
  },
];

const QUICK_QUESTIONS = [
  'C’est quoi le piratage éthique (White Hat) ?',
  'Comment fonctionne HTTPS ?',
  'Différence entre faille XSS et SQLi ?',
  'Comment débuter légalement en cybersécurité ?',
];

function decodeCaesar(text: string, shift: number): string {
  return text.replace(/[A-Za-z]/g, (ch) => {
    const base = ch >= 'a' ? 97 : 65;
    return String.fromCharCode(((ch.charCodeAt(0) - base - shift + 26) % 26) + base);
  });
}

function answerCyberMentorOffline(question: string, activeMission: MissionMeta): string {
  const q = question
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (q.includes('indice') || q.includes('aide') || q.includes('bloqué') || q.includes('bloque')) {
    return `**Indice pour la mission ${activeMission.num} (${activeMission.title}) :**\n\n${activeMission.hint}`;
  }

  if (q.includes('white hat') || q.includes('ethique') || q.includes('legal')) {
    return `**Le piratage éthique (White Hat) :**\n- C’est l’art de tester la sécurité d’un système **avec l’autorisation écrite** de son propriétaire pour corriger les failles avant qu’un attaquant malveillant ne les exploite.\n- Les professionnels utilisent des environnements d’entraînement légaux (**CTF**, Bug Bounty officiels, machines locales) et rédigent des rapports de correction.`;
  }

  if (q.includes('https') || q.includes('tls') || q.includes('chiffre')) {
    return `**Comment HTTPS (TLS) protège tes données :**\n- Avant d’échanger un mot de passe, ton navigateur vérifie le **certificat numérique** du serveur pour confirmer son identité.\n- Ensuite, navigateur et serveur négocient une **clé de session chiffrée** : même si quelqu’un intercepte le Wi-Fi public, il ne voit que des octets illisibles.`;
  }

  if (q.includes('xss') || q.includes('sqli') || q.includes('sql')) {
    return `**SQLi vs XSS (deux grandes failles web) :**\n- **Injection SQL (SQLi) :** du texte utilisateur piège la base de données. *Défense :* requêtes préparées / paramétrées.\n- **XSS (Cross-Site Scripting) :** du script HTML/JS injecté s’exécute dans le navigateur d’un visiteur. *Défense :* échapper automatiquement le HTML (comme le fait React par défaut) et configurer une politique CSP.`;
  }

  if (q.includes('debuter') || q.includes('commencer') || q.includes('apprendre') || q.includes('ctf')) {
    return `**Parcours conseillé pour apprendre légalement :**\n1. Comprendre les bases **réseau** (IP, DNS, ports TCP/UDP, HTTP/HTTPS).\n2. Apprendre **Linux & le terminal** et un langage de script comme **Python**.\n3. S’entraîner sur des plateformes légales de **CTF (Capture The Flag)** comme *Root-Me*, *TryHackMe* ou *OverTheWire*.\n4. Ne jamais tester un site ou Wi-Fi qui ne t’appartient pas sans accord écrit.`;
  }

  if (q.includes('mot de passe') || q.includes('hash') || q.includes('brute')) {
    return `**Sécurité des mots de passe :**\n- Ne réutilise jamais le même mot de passe sur deux sites.\n- Utilise une **phrase secrète longue** (14+ caractères) et active la **double authentification (2FA)**.\n- Les sites sérieux utilisent **Argon2id** ou **bcrypt** avec un sel aléatoire unique par utilisateur.`;
  }

  return `**Guide Mentor (${activeMission.title}) :**\n\nEn cybersécurité éthique, on commence toujours par **observer** comment fonctionne le système avant de chercher comment le renforcer.\n\n- **Objectif actuel :** ${activeMission.objective}\n- **Conseil :** ${activeMission.hint}\n- **À retenir :** ${activeMission.lesson}`;
}

export const CyberMentorPanel: React.FC = () => {
  const isOnline = useOnlineStatus();
  const [cyberView, setCyberView] = useState<'academy' | 'kali'>('kali');
  const [activeId, setActiveId] = useState<MissionId>('crypto');
  const [completed, setCompleted] = useState<Record<MissionId, boolean>>({
    crypto: false,
    password: false,
    sqli: false,
    phishing: false,
    firewall: false,
  });

  // Mission 1: Crypto sandbox state
  const [cryptoInput, setCryptoInput] = useState<string>('U0VDVVJJVEVfT0s=');
  const [caesarInput, setCaesarInput] = useState<string>('QLQMD');
  const [caesarShift, setCaesarShift] = useState<number>(3);
  const [flagInput, setFlagInput] = useState<string>('');
  const [cryptoFeedback, setCryptoFeedback] = useState<string | null>(null);

  // Mission 2: Password auditor state
  const [testPwd, setTestPwd] = useState<string>('soleil123');
  const [showPwd, setShowPwd] = useState<boolean>(true);

  // Mission 3: SQLi sandbox state
  const [sqlUserInput, setSqlUserInput] = useState<string>("admin' OR '1'='1");
  const [usePreparedStmt, setUsePreparedStmt] = useState<boolean>(false);
  const [sawVulnOnce, setSawVulnOnce] = useState<boolean>(false);

  // Mission 4: Phishing red-flags state
  const [pickedFlags, setPickedFlags] = useState<string[]>([]);

  // Mission 5: Firewall ports state
  const [portsOpen, setPortsOpen] = useState<Record<number, boolean>>({
    21: true,
    23: true,
    443: true,
    3306: true,
  });

  // Mentor Q&A state
  const [messages, setMessages] = useState<MentorMessage[]>([
    {
      id: 'init',
      role: 'mentor',
      text: 'Bienvenue dans le **Laboratoire de Piratage Éthique (White Hat)** ! Ici, tout est simulé sans danger : résous les 5 missions pour comprendre les failles courantes et apprendre à défendre un système. Pose-moi n’importe quelle question ci-dessous.',
    },
  ]);
  const [chatInput, setChatInput] = useState<string>('');
  const [chatLoading, setChatLoading] = useState<boolean>(false);

  const activeMission = useMemo(
    () => MISSIONS.find((m) => m.id === activeId) ?? MISSIONS[0],
    [activeId],
  );

  const decodedBase64 = useMemo(() => {
    try {
      const bin = atob(cryptoInput.trim());
      return bin;
    } catch {
      return '(Texte Base64 invalide)';
    }
  }, [cryptoInput]);

  const decodedCaesar = useMemo(() => decodeCaesar(caesarInput, caesarShift), [caesarInput, caesarShift]);

  // Password entropy audit calculation
  const pwdAudit = useMemo(() => {
    let charset = 0;
    if (/[a-z]/.test(testPwd)) charset += 26;
    if (/[A-Z]/.test(testPwd)) charset += 26;
    if (/[0-9]/.test(testPwd)) charset += 10;
    if (/[^a-zA-Z0-9]/.test(testPwd)) charset += 32;
    const entropy = testPwd.length > 0 && charset > 0 ? Math.round(testPwd.length * Math.log2(charset)) : 0;
    const label =
      entropy >= 80
        ? 'Très fort (Mission validée !)'
        : entropy >= 55
          ? 'Moyen — allonge encore'
          : 'Faible — vulnérable';
    return {entropy, label, strong: entropy >= 80};
  }, [testPwd]);

  const markComplete = (id: MissionId) => {
    setCompleted((prev) => ({...prev, [id]: true}));
  };

  const handleValidateCrypto = () => {
    const val = flagInput.trim().toUpperCase();
    if (val === 'SECURITE_OK') {
      markComplete('crypto');
      setCryptoFeedback('Drapeau valide ! Tu as compris comment décoder du Base64.');
    } else {
      setCryptoFeedback('Ce n’est pas encore le bon code. Regarde le résultat Base64 de « U0VDVVJJVEVfT0s= ».');
    }
  };

  const handleTogglePhishingFlag = (flagId: string) => {
    const next = pickedFlags.includes(flagId)
      ? pickedFlags.filter((f) => f !== flagId)
      : [...pickedFlags, flagId];
    setPickedFlags(next);
    const hasAllThree = ['sender', 'urgency', 'link'].every((k) => next.includes(k)) && !next.includes('logo');
    if (hasAllThree) {
      markComplete('phishing');
    }
  };

  const handleTogglePort = (port: number) => {
    const next = {...portsOpen, [port]: !portsOpen[port]};
    setPortsOpen(next);
    if (!next[21] && !next[23] && next[443] && !next[3306]) {
      markComplete('firewall');
    }
  };

  const askMentor = async (questionText: string) => {
    const clean = questionText.trim();
    if (!clean || chatLoading) return;
    setChatInput('');
    const userMsg: MentorMessage = {id: `u-${Date.now()}`, role: 'user', text: clean};
    setMessages((prev) => [...prev, userMsg]);

    // Always provide immediate offline answer when offline or if question matches mission hint
    const offlineReply = answerCyberMentorOffline(clean, activeMission);
    const isHintRequest = /indice|aide|bloqué|bloque/i.test(clean);

    if (!isOnline || isHintRequest) {
      setMessages((prev) => [
        ...prev,
        {id: `m-${Date.now()}`, role: 'mentor', text: offlineReply},
      ]);
      return;
    }

    // Online: attempt live educational answer via Nexora /api/search, fallback cleanly to offline mentor
    setChatLoading(true);
    try {
      const prompt = `Agis comme un professeur bienveillant de cybersécurité éthique et défense informatique (White Hat) en français. Explique clairement et pédagogiquement, sans jamais fournir de code d'attaque réel ni d'instructions illégales : "${clean}" (Contexte mission actuelle : ${activeMission.title}).`;
      const response = await fetch('/api/search', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({query: prompt, mode: 'chat', thinkingDepth: 'fast'}),
      });

      const ct = response.headers.get('content-type') || '';
      if (!response.ok || !response.body || !ct.includes('text/event-stream')) {
        throw new Error('offline');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let fullText = '';

      while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, {stream: true});
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';
        for (const ev of events) {
          const lines = ev.split('\n');
          const eventLine = lines.find((l) => l.startsWith('event:'));
          const dataLine = lines.find((l) => l.startsWith('data:'));
          if (eventLine?.includes('chunk') && dataLine) {
            try {
              const parsed = JSON.parse(dataLine.slice(5).trim()) as {text?: string};
              if (parsed.text) fullText += parsed.text;
            } catch {
              // ignore chunk parse error
            }
          }
        }
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          role: 'mentor',
          text: fullText.trim() || offlineReply,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {id: `m-${Date.now()}`, role: 'mentor', text: offlineReply},
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const completedCount = Object.values(completed).filter(Boolean).length;
  const sqlInjected =
    !usePreparedStmt &&
    (sqlUserInput.includes("'") || sqlUserInput.toLowerCase().includes(' or '));

  return (
    <div className="space-y-4">
      {/* Header Strip */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white font-display">
            Académie Cybersécurité &amp; Piratage Éthique
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5 tabular-nums">
            Laboratoire d’entraînement légal et guidé · {completedCount}/{MISSIONS.length} missions validées · Fonctionne hors ligne
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => setCyberView('kali')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors min-h-[36px] cursor-pointer ${
                cyberView === 'kali'
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
              VM Kali &amp; 600+ Outils
            </button>
            <button
              type="button"
              onClick={() => setCyberView('academy')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors min-h-[36px] cursor-pointer ${
                cyberView === 'academy'
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              Missions &amp; Coach ({completedCount}/{MISSIONS.length})
            </button>
          </div>
        </div>
      </div>

      {cyberView === 'kali' ? (
        <KaliLabSimulator />
      ) : (
        <>
      {/* Mission Selector Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {MISSIONS.map((m) => {
          const isActive = m.id === activeId;
          const isDone = completed[m.id];
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setActiveId(m.id)}
              className={`rounded-xl border p-3 text-left transition-colors min-h-[56px] cursor-pointer ${
                isActive
                  ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/60'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400">
                  {m.num}
                </span>
                {isDone && (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                )}
              </div>
              <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5 truncate">
                {m.title}
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Split: Interactive Lab Left (7 cols) + AI Mentor Coach Right (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Interactive Sandbox Lab */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Mission {activeMission.num} · {activeMission.topic}
              </div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                {activeMission.title}
              </h2>
            </div>
            {completed[activeMission.id] && (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                Validée
              </span>
            )}
          </div>

          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300">
            <strong>Objectif :</strong> {activeMission.objective}
          </p>

          {/* LAB 1: CRYPTO */}
          {activeId === 'crypto' && (
            <div className="space-y-4">
              <div className="rounded-xl bg-slate-950 text-slate-100 p-4 space-y-3 font-mono text-xs">
                <div className="text-cyan-400">Décodeur Base64 interactif</div>
                <input
                  type="text"
                  value={cryptoInput}
                  onChange={(e) => setCryptoInput(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100"
                  aria-label="Texte Base64"
                />
                <div className="text-emerald-400">
                  Résultat décodé : <span className="font-bold">{decodedBase64}</span>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2 text-xs">
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  Bonus · Décodeur César (décalage +{caesarShift})
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={caesarInput}
                    onChange={(e) => setCaesarInput(e.target.value)}
                    className="flex-1 min-w-[120px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono"
                  />
                  <input
                    type="range"
                    min={1}
                    max={25}
                    value={caesarShift}
                    onChange={(e) => setCaesarShift(Number(e.target.value))}
                    aria-label="Décalage César"
                  />
                  <span className="font-mono font-bold self-center">→ {decodedCaesar}</span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={flagInput}
                  onChange={(e) => setFlagInput(e.target.value)}
                  placeholder="Entre le drapeau décodé (ex: SECURITE_...)"
                  className="flex-1 min-w-[200px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm font-mono"
                />
                <button
                  type="button"
                  onClick={handleValidateCrypto}
                  className="rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white min-h-[44px] cursor-pointer"
                >
                  Valider le drapeau
                </button>
              </div>
              {cryptoFeedback && (
                <p className="text-xs font-medium text-blue-700 dark:text-blue-300">
                  {cryptoFeedback}
                </p>
              )}
            </div>
          )}

          {/* LAB 2: PASSWORD */}
          {activeId === 'password' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Mot de passe d’entraînement (jamais envoyé sur Internet)
                </label>
                <div className="flex gap-2">
                  <input
                    type={showPwd ? 'text' : 'password'}
                    value={testPwd}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTestPwd(val);
                      let cs = 0;
                      if (/[a-z]/.test(val)) cs += 26;
                      if (/[A-Z]/.test(val)) cs += 26;
                      if (/[0-9]/.test(val)) cs += 10;
                      if (/[^a-zA-Z0-9]/.test(val)) cs += 32;
                      if (val.length > 0 && cs > 0 && Math.round(val.length * Math.log2(cs)) >= 80) {
                        markComplete('password');
                      }
                    }}
                    className="flex-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((s) => !s)}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs font-medium min-h-[44px] cursor-pointer"
                  >
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="inline-flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                    Entropie : <span className="font-mono tabular-nums">{pwdAudit.entropy} bits</span>
                  </span>
                  <span
                    className={
                      pwdAudit.strong
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }
                  >
                    {pwdAudit.label}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      pwdAudit.strong ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                    style={{width: `${Math.min(100, (pwdAudit.entropy / 90) * 100)}%`}}
                  />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  Longueur : {testPwd.length} caractères · Objectif : ≥ 80 bits (ex: « Tigre!Vert#Pluie42 »)
                </p>
              </div>
            </div>
          )}

          {/* LAB 3: SQL INJECTION EDUCATIONAL SANDBOX */}
          {activeId === 'sqli' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Mode du serveur d’entraînement :
                </span>
                <div className="flex gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setUsePreparedStmt(false);
                      setSawVulnOnce(true);
                    }}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                      !usePreparedStmt
                        ? 'bg-rose-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Code vulnérable
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUsePreparedStmt(true);
                      if (sawVulnOnce || sqlUserInput.includes("'")) {
                        markComplete('sqli');
                      }
                    }}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                      usePreparedStmt
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Requête préparée (Sécurisé)
                  </button>
                </div>
              </div>

              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Champ identifiant simulé
                <input
                  type="text"
                  value={sqlUserInput}
                  onChange={(e) => {
                    setSqlUserInput(e.target.value);
                    if (!usePreparedStmt) setSawVulnOnce(true);
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                />
              </label>

              <div className="rounded-xl bg-slate-950 text-slate-100 p-4 font-mono text-xs space-y-2 overflow-x-auto">
                <div className="text-slate-400">Requête générée :</div>
                {usePreparedStmt ? (
                  <div className="text-emerald-400">
                    SELECT id, role FROM users WHERE username = <span className="underline">$1</span>;{' '}
                    <span className="text-slate-400">// Paramètre $1 = {JSON.stringify(sqlUserInput)}</span>
                  </div>
                ) : (
                  <div className="text-amber-300">
                    SELECT id, role FROM users WHERE username = &apos;{sqlUserInput}&apos;;
                  </div>
                )}

                <div className="pt-2 border-t border-slate-800 flex items-center gap-2">
                  {sqlInjected ? (
                    <>
                      <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      <span className="text-rose-300">
                        Faille détectée : le guillemet a modifié la logique SQL ! Active la requête préparée pour corriger.
                      </span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className="text-emerald-300">
                        {usePreparedStmt
                          ? 'Sécurisé : l’entrée est traitée comme simple texte inoffensif.'
                          : 'Entrée normale. Essaie « admin\' OR \'1\'=\'1 » en mode vulnérable puis sécurise !'}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* LAB 4: PHISHING DETECTOR */}
          {activeId === 'phishing' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-3 text-xs sm:text-sm">
                <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 font-bold text-xs">
                  <MailWarning className="w-4 h-4" aria-hidden="true" />
                  E-mail suspect simulé — clique sur les 3 vrais indices de fraude :
                </div>

                <div className="space-y-2">
                  {[
                    {
                      id: 'sender',
                      text: 'Expéditeur : support@banque-securite-alerte.example.xyz',
                    },
                    {
                      id: 'logo',
                      text: 'En-tête : « Bonjour cher client, »',
                    },
                    {
                      id: 'urgency',
                      text: 'Texte : « URGENT : Votre compte sera supprimé dans 15 minutes ! »',
                    },
                    {
                      id: 'link',
                      text: 'Bouton : « Entrez votre mot de passe et code SMS ici »',
                    },
                  ].map((item) => {
                    const selected = pickedFlags.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleTogglePhishingFlag(item.id)}
                        className={`w-full text-left rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                          selected
                            ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-200'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                        }`}
                      >
                        <span>{item.text}</span>
                        <span className="font-mono text-[11px] shrink-0">
                          {selected ? 'Signalé' : 'Inspecter'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* LAB 5: FIREWALL PORTS */}
          {activeId === 'firewall' && (
            <div className="space-y-3">
              {[
                {port: 21, name: 'FTP (Transfert non chiffré)', safeOpen: false},
                {port: 23, name: 'Telnet (Administration en clair)', safeOpen: false},
                {port: 443, name: 'HTTPS (Web chiffré TLS)', safeOpen: true},
                {port: 3306, name: 'Base SQL exposée sur Internet', safeOpen: false},
              ].map((p) => {
                const isOpen = portsOpen[p.port];
                return (
                  <div
                    key={p.port}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white font-mono">
                        Port {p.port} · {p.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        État : {isOpen ? 'Ouvert' : 'Fermé par pare-feu'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleTogglePort(p.port)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold min-h-[36px] shrink-0 cursor-pointer ${
                        isOpen
                          ? 'bg-amber-600 text-white hover:bg-amber-500'
                          : 'bg-emerald-600 text-white hover:bg-emerald-500'
                      }`}
                    >
                      {isOpen ? (
                        <>
                          <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                          Ouvert
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                          Bloqué
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Security Takeaway Footer */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            <strong>Leçon de défense :</strong> {activeMission.lesson}
          </div>
        </section>

        {/* Right: Guided Ethical Cybersecurity Assistant */}
        <aside className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col h-[540px]">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
              <Terminal className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              Assistant Mentor Cybersécurité
            </h2>
            <button
              type="button"
              onClick={() => askMentor('Donne-moi un indice pour cette mission')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
              Indice mission
            </button>
          </div>

          {/* Chat Thread */}
          <div className="flex-1 overflow-y-auto py-3 space-y-3 pr-1">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                  msg.role === 'user'
                    ? 'bg-blue-600 text-white ml-8'
                    : 'bg-slate-100 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 mr-4'
                }`}
              >
                {msg.text}
              </div>
            ))}
            {chatLoading && (
              <div className="text-xs text-slate-500 dark:text-slate-400 px-2">
                Le mentor rédige une explication…
              </div>
            )}
          </div>

          {/* Quick Guided Chips */}
          <div className="flex flex-wrap gap-1.5 py-2 border-t border-slate-100 dark:border-slate-800">
            {QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => askMentor(q)}
                className="text-[11px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 px-2.5 py-1 text-slate-700 dark:text-slate-300 cursor-pointer text-left"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void askMentor(chatInput);
            }}
            className="flex gap-2 pt-2"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Pose une question cybersécurité…"
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white min-h-[42px]"
            />
            <button
              type="submit"
              disabled={!chatInput.trim() || chatLoading}
              aria-label="Envoyer au mentor"
              className="inline-flex items-center justify-center rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-45 px-3.5 text-white min-h-[42px] cursor-pointer"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </aside>
      </div>
        </>
      )}
    </div>
  );
};
