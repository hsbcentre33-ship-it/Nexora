import React, {useState} from 'react';
import {createPortal} from 'react-dom';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {useOnlineStatus} from '../hooks/useOnlineStatus';

type DeviceTab = 'ios' | 'android' | 'desktop';

export const PWAInstallButton: React.FC<{compact?: boolean}> = ({compact = false}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const isAndroid =
    typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent);
  const [deviceTab, setDeviceTab] = useState<DeviceTab>(() =>
    isIOS ? 'ios' : isAndroid ? 'android' : 'desktop',
  );

  const inIframe =
    typeof window !== 'undefined' && window.self !== window.top;

  const appUrl = typeof window !== 'undefined' ? window.location.href : '';

  const handleCopyUrl = async () => {
    if (!appUrl) return;
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore
    }
  };

  if (isInstalled) {
    return null;
  }

  return (
    <>
      {isInstallable ? (
        <button
          type="button"
          onClick={install}
          className={`inline-flex items-center gap-1.5 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'px-2.5 py-1.5 min-h-[36px]' : 'px-3.5 py-2 min-h-[40px]'
          }`}
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{compact ? 'Installer' : 'Installer en appli'}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => {
            setDeviceTab(isIOS ? 'ios' : isAndroid ? 'android' : 'desktop');
            setShowGuide(true);
          }}
          className={`inline-flex items-center gap-1.5 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'px-2.5 py-1.5 min-h-[36px]' : 'px-3.5 py-2 min-h-[40px]'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{compact ? 'Appli' : 'Utiliser en appli'}</span>
        </button>
      )}

      {showGuide &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-guide-title"
          >
            <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-xl space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3
                    id="pwa-guide-title"
                    className="text-lg font-bold text-slate-900 dark:text-white"
                  >
                    Utiliser Nexora comme une application
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Gratuit · Icône directe sur l’écran d’accueil · Fonctionne hors ligne
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Fermer"
                  className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {inIframe && appUrl && (
                <div className="rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 p-3.5 space-y-2.5">
                  <p className="text-xs text-blue-950 dark:text-blue-200 leading-relaxed">
                    <strong>Étape 1 obligatoire :</strong> vous êtes actuellement dans la fenêtre d’aperçu. Ouvrez d’abord Nexora en plein écran dans un vrai onglet :
                  </p>
                  <a
                    href={appUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 py-2.5 px-4 text-xs sm:text-sm font-semibold text-white hover:bg-blue-700 transition-colors min-h-[44px]"
                  >
                    <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                    Ouvrir Nexora en plein écran
                  </a>
                </div>
              )}

              {/* Platform Selector */}
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
                {(
                  [
                    ['ios', 'iPhone / iPad'],
                    ['android', 'Android'],
                    ['desktop', 'Mac / PC'],
                  ] as Array<[DeviceTab, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setDeviceTab(id)}
                    className={`rounded-lg py-1.5 px-2 text-xs font-semibold transition-colors cursor-pointer ${
                      deviceTab === id
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Step-by-step instructions per device */}
              <div className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                {deviceTab === 'ios' && (
                  <>
                    <p>
                      <strong>1.</strong> Ouvrez le lien dans <strong>Safari</strong> (pas dans Chrome ou AI Studio).
                    </p>
                    <p>
                      <strong>2.</strong> Appuyez sur l’icône{' '}
                      <span className="inline-flex items-center gap-1 rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-semibold text-slate-900 dark:text-white text-xs">
                        <Share className="w-3.5 h-3.5" aria-hidden="true" /> Partager
                      </span>{' '}
                      tout en bas (iPhone) ou en haut à droite (iPad).
                    </p>
                    <p>
                      <strong>3.</strong> Descendez et appuyez sur{' '}
                      <strong className="text-slate-900 dark:text-white">
                        Sur l’écran d’accueil → Ajouter
                      </strong>
                      .
                    </p>
                  </>
                )}

                {deviceTab === 'android' && (
                  <>
                    <p>
                      <strong>1.</strong> Ouvrez le lien dans <strong>Google Chrome</strong>.
                    </p>
                    <p>
                      <strong>2.</strong> Appuyez sur le menu <strong>⋮</strong> en haut à droite.
                    </p>
                    <p>
                      <strong>3.</strong> Choisissez{' '}
                      <strong className="text-slate-900 dark:text-white">
                        Installer l’application
                      </strong>{' '}
                      (ou <strong>Ajouter à l’écran d’accueil</strong>).
                    </p>
                  </>
                )}

                {deviceTab === 'desktop' && (
                  <>
                    <p>
                      <strong>Sur Mac (Safari) :</strong> ouvrez en plein écran puis cliquez sur{' '}
                      <strong>Fichier → Ajouter au Dock</strong>.
                    </p>
                    <p>
                      <strong>Sur Chrome / Edge (PC ou Mac) :</strong> cliquez sur l’icône{' '}
                      <strong>Installer</strong> à droite dans la barre d’adresse.
                    </p>
                  </>
                )}
              </div>

              <div className="flex flex-col gap-2 pt-1">
                {deviceTab === 'desktop' && (
                  <button
                    type="button"
                    onClick={() => {
                      const targetUrl = appUrl || window.location.href;
                      const safeUrl = targetUrl.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
                      const plist = `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">\n<dict>\n\t<key>URL</key>\n\t<string>${safeUrl}</string>\n</dict>\n</plist>\n`;
                      const blob = new Blob([plist], {type: 'application/xml'});
                      const blobUrl = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = blobUrl;
                      a.download = 'Nexora.webloc';
                      document.body.appendChild(a);
                      a.click();
                      a.remove();
                      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2 px-4 text-xs font-semibold text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors min-h-[40px] cursor-pointer"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    Télécharger le raccourci Mac (.webloc)
                  </button>
                )}
                {appUrl && (
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 py-2 px-4 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-h-[40px] cursor-pointer"
                  >
                    {copiedLink ? (
                      <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <Copy className="w-4 h-4" aria-hidden="true" />
                    )}
                    {copiedLink
                      ? 'Lien copié ! Collez-le dans Safari ou Chrome'
                      : 'Copier le lien pour l’ouvrir sur téléphone'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="w-full rounded-lg bg-slate-900 dark:bg-white py-2.5 text-sm font-semibold text-white dark:text-slate-900 hover:opacity-90 transition-opacity min-h-[44px] cursor-pointer"
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/95 px-3.5 py-2 text-xs font-medium text-amber-900 dark:text-amber-100 shadow-lg"
    >
      <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>Sans internet — Espace 3D, Atlas, Chat local & Traduction actifs</span>
    </div>
  );
};
