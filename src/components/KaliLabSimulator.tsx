import React, {useMemo, useRef, useState} from 'react';
import {
  BookOpen,
  CheckCircle2,
  FolderSearch,
  GlobeLock,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Wrench,
} from 'lucide-react';
import {
  CYBER_TOOL_CATEGORIES,
  CYBER_TOOLS,
  type CyberToolCategory,
  LEGAL_SANDBOX_TARGETS,
  OFFICIAL_LEGAL_PLATFORMS,
} from '../data/cyberToolsCatalog';

interface TermLine {
  id: string;
  kind: 'cmd' | 'out' | 'ok' | 'warn';
  text: string;
}

const INITIAL_LINES: TermLine[] = [
  {
    id: 'boot-1',
    kind: 'ok',
    text: 'Nexora Kali-Edu VM (environnement isolé 100 % navigateur · 0 connexion externe)',
  },
  {
    id: 'boot-2',
    kind: 'out',
    text: `Catalogue chargé : ${CYBER_TOOLS.length} outils de cybersécurité référencés · 3 cibles légales *.lab.local prêtes.`,
  },
  {
    id: 'boot-3',
    kind: 'out',
    text: 'Tape « help » pour voir les commandes ou clique sur un raccourci ci-dessous.',
  },
];

export const KaliLabSimulator: React.FC = () => {
  const [lines, setLines] = useState<TermLine[]>(INITIAL_LINES);
  const [cmdInput, setCmdInput] = useState<string>('');
  const [patchedHosts, setPatchedHosts] = useState<Record<string, boolean>>({});
  const [auditedHosts, setAuditedHosts] = useState<Record<string, boolean>>({});

  // Tool directory filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | CyberToolCategory>('all');
  const [visibleLimit, setVisibleLimit] = useState<number>(24);

  const termScrollRef = useRef<HTMLDivElement | null>(null);

  const filteredTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CYBER_TOOLS.filter((tool) => {
      if (selectedCategory !== 'all' && tool.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        tool.name.toLowerCase().includes(q) ||
        tool.summary.toLowerCase().includes(q) ||
        tool.defensiveUse.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, selectedCategory]);

  const appendOutput = (entries: Array<{kind: TermLine['kind']; text: string}>) => {
    setLines((prev) => [
      ...prev.slice(-80),
      ...entries.map((e, i) => ({id: `${Date.now()}-${i}-${Math.random()}`, ...e})),
    ]);
    window.setTimeout(() => {
      if (termScrollRef.current) {
        termScrollRef.current.scrollTop = termScrollRef.current.scrollHeight;
      }
    }, 30);
  };

  const runCommand = (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    setCmdInput('');

    const parts = clean.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const arg = parts.slice(1).join(' ');

    const newLines: Array<{kind: TermLine['kind']; text: string}> = [
      {kind: 'cmd', text: `kali@nexora-lab:~$ ${clean}`},
    ];

    if (cmd === 'clear') {
      setLines([]);
      return;
    }

    if (cmd === 'help') {
      newLines.push({
        kind: 'out',
        text: [
          'Commandes disponibles dans la VM éducative :',
          '  targets                        -> Liste les 3 sites web d’entraînement locaux',
          '  audit <cible.lab.local>        -> Inspecte les failles éducatives d’un site du labo',
          '  fix <cible.lab.local>          -> Applique les correctifs de défense sur la cible',
          '  man <nom-outil>                -> Affiche la fiche complète d’un des 600+ outils',
          '  decode <texte-base64>          -> Décode une chaîne Base64 localement',
          '  ls / whoami / uname -a / clear -> Commandes système de base',
        ].join('\n'),
      });
      appendOutput(newLines);
      return;
    }

    if (cmd === 'whoami') {
      newLines.push({kind: 'out', text: 'etudiant-whitehat (groupe: defense-cyber)'});
      appendOutput(newLines);
      return;
    }

    if (cmd === 'uname') {
      newLines.push({kind: 'out', text: 'Linux nexora-kali-sandbox 6.8-edu x86_64 Simulated-VM'});
      appendOutput(newLines);
      return;
    }

    if (cmd === 'ls') {
      newLines.push({
        kind: 'out',
        text: 'guide-ethique.txt   outils-600.db   cibles-labo/   rapports-defense/',
      });
      appendOutput(newLines);
      return;
    }

    if (cmd === 'cat' && arg.includes('guide')) {
      newLines.push({
        kind: 'ok',
        text: 'Règle d’or : on n’analyse jamais un site réel sans autorisation écrite. Ici, exerce-toi librement sur *.lab.local !',
      });
      appendOutput(newLines);
      return;
    }

    if (cmd === 'targets') {
      newLines.push({
        kind: 'out',
        text: LEGAL_SANDBOX_TARGETS.map((t) => {
          const status = patchedHosts[t.host] ? '[SÉCURISÉ]' : '[VULNÉRABLE LABO]';
          return `- ${t.host} (${t.difficulty}) ${status} — ${t.title}`;
        }).join('\n'),
      });
      appendOutput(newLines);
      return;
    }

    if (cmd === 'decode') {
      if (!arg) {
        newLines.push({kind: 'warn', text: 'Usage : decode U0VDVVJJVEVfT0s='});
      } else {
        try {
          newLines.push({kind: 'ok', text: `Résultat Base64 : ${atob(arg.trim())}`});
        } catch {
          newLines.push({kind: 'warn', text: 'Chaîne Base64 invalide.'});
        }
      }
      appendOutput(newLines);
      return;
    }

    if (cmd === 'man' || cmd === 'info') {
      const needle = arg.toLowerCase();
      if (!needle) {
        newLines.push({kind: 'warn', text: 'Usage : man <outil> (ex: man nmap, man owasp-zap)'});
      } else {
        const found = CYBER_TOOLS.find((t) => t.name.toLowerCase() === needle) ??
          CYBER_TOOLS.find((t) => t.name.toLowerCase().includes(needle));
        if (found) {
          newLines.push({
            kind: 'ok',
            text: [
              `FICHE OUTIL : ${found.name} (${CYBER_TOOL_CATEGORIES[found.category]})`,
              `Rôle       : ${found.summary}`,
              `Défense    : ${found.defensiveUse}`,
              `Cadre      : ${found.legalNote}`,
            ].join('\n'),
          });
        } else {
          newLines.push({
            kind: 'warn',
            text: `Outil « ${arg} » introuvable. Utilise la barre de recherche du catalogue ci-dessous.`,
          });
        }
      }
      appendOutput(newLines);
      return;
    }

    if (cmd === 'audit' || cmd === 'scan' || cmd === 'inspect-headers' || cmd === 'nmap') {
      const hostArg = parts.find((p) => p.includes('.'))?.replace(/^https?:\/\//i, '').split('/')[0] ?? '';
      const labTarget = LEGAL_SANDBOX_TARGETS.find((t) => t.host === hostArg);

      if (!hostArg) {
        newLines.push({
          kind: 'warn',
          text: 'Indique une cible virtuelle du laboratoire, ex: audit boutique-demo.lab.local',
        });
        appendOutput(newLines);
        return;
      }

      if (!labTarget) {
        newLines.push({
          kind: 'warn',
          text: `Accès refusé sur « ${hostArg} » : par sécurité et respect de la loi, la VM Nexora n’autorise que les cibles virtuelles internes (*.lab.local). Tape « targets » pour voir les cibles autorisées.`,
        });
        appendOutput(newLines);
        return;
      }

      setAuditedHosts((prev) => ({...prev, [labTarget.host]: true}));
      if (patchedHosts[labTarget.host]) {
        newLines.push({
          kind: 'ok',
          text: `Audit de ${labTarget.host} (${labTarget.stack}) : 0 faille détectée ! Tous les correctifs de sécurité sont actifs.`,
        });
      } else {
        newLines.push({
          kind: 'out',
          text: [
            `Rapport d’audit éducatif sur ${labTarget.host} (${labTarget.stack}) :`,
            ...labTarget.findings.map(
              (f) => `  [${f.severity}] ${f.code} — ${f.title}\n     -> Correctif : ${f.fix}`,
            ),
            `Tape « fix ${labTarget.host} » pour appliquer les correctifs défensifs.`,
          ].join('\n'),
        });
      }
      appendOutput(newLines);
      return;
    }

    if (cmd === 'fix') {
      const labTarget = LEGAL_SANDBOX_TARGETS.find((t) => t.host === arg.trim());
      if (!labTarget) {
        newLines.push({kind: 'warn', text: 'Cible inconnue. Exemple : fix boutique-demo.lab.local'});
      } else {
        setPatchedHosts((prev) => ({...prev, [labTarget.host]: true}));
        newLines.push({
          kind: 'ok',
          text: `Correctifs appliqués sur ${labTarget.host} : CSP, cookies HttpOnly/Secure et contrôles d’accès activés !`,
        });
      }
      appendOutput(newLines);
      return;
    }

    newLines.push({
      kind: 'warn',
      text: `Commande « ${cmd} » non reconnue dans cette VM simulée. Tape « help » pour voir les commandes autorisées.`,
    });
    appendOutput(newLines);
  };

  return (
    <div className="space-y-5 pt-3 border-t border-slate-200 dark:border-slate-800">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white font-display">
            Machine Virtuelle Kali Éducative &amp; {CYBER_TOOLS.length} Outils
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Entraîne-toi légalement sur 3 sites web virtuels isolés (*.lab.local) et explore le répertoire de plus de 600 outils cybersécurité.
          </p>
        </div>
        <span className="text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-400 shrink-0">
          {Object.values(patchedHosts).filter(Boolean).length}/{LEGAL_SANDBOX_TARGETS.length} cibles sécurisées
        </span>
      </div>

      {/* Kali Simulated VM + Local Legal Targets */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Kali Terminal */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-slate-950 text-slate-100 overflow-hidden shadow-sm">
          <div className="flex items-center justify-between px-4 py-2.5 bg-slate-900 border-b border-slate-800 text-xs">
            <span className="inline-flex items-center gap-2 font-mono font-semibold text-cyan-400">
              <Terminal className="w-4 h-4" aria-hidden="true" />
              kali@nexora-lab — VM Isolée
            </span>
            <button
              type="button"
              onClick={() => setLines(INITIAL_LINES)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Réinitialiser
            </button>
          </div>

          <div
            ref={termScrollRef}
            className="h-[310px] overflow-y-auto p-4 font-mono text-xs space-y-2 leading-relaxed"
          >
            {lines.map((line) => (
              <pre
                key={line.id}
                className={`whitespace-pre-wrap break-words font-mono ${
                  line.kind === 'cmd'
                    ? 'text-cyan-300 font-semibold'
                    : line.kind === 'ok'
                      ? 'text-emerald-400'
                      : line.kind === 'warn'
                        ? 'text-amber-300'
                        : 'text-slate-300'
                }`}
              >
                {line.text}
              </pre>
            ))}
          </div>

          {/* Quick Terminal Buttons */}
          <div className="px-3 py-2 bg-slate-900/80 border-t border-slate-800 flex flex-wrap gap-1.5">
            {[
              'targets',
              'audit boutique-demo.lab.local',
              'fix boutique-demo.lab.local',
              'man nmap',
              'man owasp-zap',
            ].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => runCommand(q)}
                className="text-[11px] font-mono rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 px-2.5 py-1 cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Prompt Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runCommand(cmdInput);
            }}
            className="flex items-center gap-2 px-3 py-2.5 bg-slate-950 border-t border-slate-800"
          >
            <span className="text-xs font-mono text-emerald-400 shrink-0">$</span>
            <input
              type="text"
              value={cmdInput}
              onChange={(e) => setCmdInput(e.target.value)}
              placeholder="Tape une commande (ex: help, audit boutique-demo.lab.local, man wireshark)…"
              className="flex-1 bg-transparent text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none min-h-[34px]"
            />
            <button
              type="submit"
              className="rounded-lg bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              Exécuter
            </button>
          </form>
        </div>

        {/* Right: 3 Isolated Legal Web Targets */}
        <div className="lg:col-span-5 space-y-3">
          {LEGAL_SANDBOX_TARGETS.map((target) => {
            const isPatched = patchedHosts[target.host];
            const isAudited = auditedHosts[target.host];
            return (
              <div
                key={target.host}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400 truncate">
                      {target.host}
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {target.title}
                    </h3>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {target.stack} · {target.difficulty}
                    </div>
                  </div>

                  {isPatched ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                      <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                      Sécurisé
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400 shrink-0">
                      <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                      {target.findings.length} failles labo
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => runCommand(`audit ${target.host}`)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    <Server className="w-3.5 h-3.5" aria-hidden="true" />
                    {isAudited ? 'Ré-auditer' : 'Auditer dans la VM'}
                  </button>

                  {!isPatched && (
                    <button
                      type="button"
                      onClick={() => runCommand(`fix ${target.host}`)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Corriger les failles
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Encyclopedia of 600+ Kali & Security Tools */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
              <Wrench className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              Répertoire Complet : {CYBER_TOOLS.length} Outils Cybersécurité &amp; Kali Linux
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {filteredTools.length} outil{filteredTools.length > 1 ? 's' : ''} affiché{filteredTools.length > 1 ? 's' : ''} · Clique sur un outil pour ouvrir sa fiche dans la VM
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleLimit(24);
              }}
              placeholder="Chercher parmi 600+ outils…"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white min-h-[40px]"
            />
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setVisibleLimit(24);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            Tous ({CYBER_TOOLS.length})
          </button>
          {(Object.keys(CYBER_TOOL_CATEGORIES) as CyberToolCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setSelectedCategory(cat);
                setVisibleLimit(24);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {CYBER_TOOL_CATEGORIES[cat]}
            </button>
          ))}
        </div>

        {/* Tools Grid */}
        {filteredTools.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
            <FolderSearch className="w-6 h-6 mx-auto mb-2 opacity-60" aria-hidden="true" />
            Aucun outil ne correspond à « {searchQuery} ».
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {filteredTools.slice(0, visibleLimit).map((tool) => (
              <button
                key={tool.id}
                type="button"
                onClick={() => runCommand(`man ${tool.name}`)}
                className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-blue-500 p-3 transition-colors cursor-pointer space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-slate-900 dark:text-white truncate">
                    {tool.name}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                    {CYBER_TOOL_CATEGORIES[tool.category].split('&')[0].trim()}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                  {tool.summary}
                </p>
              </button>
            ))}
          </div>
        )}

        {filteredTools.length > visibleLimit && (
          <div className="flex justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setVisibleLimit((v) => v + 48)}
              className="rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Afficher 48 outils supplémentaires ({filteredTools.length - visibleLimit} restants)
            </button>
            <button
              type="button"
              onClick={() => setVisibleLimit(filteredTools.length)}
              className="rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              Tout afficher ({filteredTools.length})
            </button>
          </div>
        )}
      </section>

      {/* Official Legal Web Training Platforms */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
          <GlobeLock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          Où s’entraîner légalement sur de vrais défis Web (CTF autorisés)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {OFFICIAL_LEGAL_PLATFORMS.map((plat) => (
            <div
              key={plat.name}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                  {plat.name}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">{plat.level}</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">{plat.focus}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
