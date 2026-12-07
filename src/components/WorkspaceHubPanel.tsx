import React, {useCallback, useEffect, useRef, useState} from 'react';
import type {User} from 'firebase/auth';
import {
  CheckCircle2,
  Circle,
  ExternalLink,
  Loader2,
  LogOut,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  Trash2,
} from 'lucide-react';
import {
  FIREBASE_PROJECT_ID,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from '../lib/firebaseAuth';
import {ConfirmDialog} from './ConfirmDialog';
import {GoogleSignInButton} from './GoogleSignInButton';

interface TaskList {
  id: string;
  title: string;
}

interface GoogleTask {
  id: string;
  title: string;
  notes?: string;
  status: 'needsAction' | 'completed';
  due?: string;
}

interface ChatSpace {
  name: string;
  displayName?: string;
  spaceType?: string;
}

interface ChatMessage {
  name: string;
  text?: string;
  createTime?: string;
  sender?: {name?: string; type?: string};
}

interface PendingAction {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  execute: () => Promise<void>;
}

export const WorkspaceHubPanel: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Tasks state (hydrated from local cache for offline viewing)
  const [taskLists, setTaskLists] = useState<TaskList[]>(() => {
    try {
      const raw = localStorage.getItem('nexora_hub_cache_v1');
      return raw ? ((JSON.parse(raw).taskLists as TaskList[]) ?? []) : [];
    } catch {
      return [];
    }
  });
  const [selectedListId, setSelectedListId] = useState<string>('');
  const [tasks, setTasks] = useState<GoogleTask[]>(() => {
    try {
      const raw = localStorage.getItem('nexora_hub_cache_v1');
      return raw ? ((JSON.parse(raw).tasks as GoogleTask[]) ?? []) : [];
    } catch {
      return [];
    }
  });
  const [tasksLoading, setTasksLoading] = useState(false);
  const [tasksError, setTasksError] = useState<string | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');

  // Chat state (hydrated from local cache for offline viewing)
  const [spaces, setSpaces] = useState<ChatSpace[]>(() => {
    try {
      const raw = localStorage.getItem('nexora_hub_cache_v1');
      return raw ? ((JSON.parse(raw).spaces as ChatSpace[]) ?? []) : [];
    } catch {
      return [];
    }
  });
  const [selectedSpace, setSelectedSpace] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const raw = localStorage.getItem('nexora_hub_cache_v1');
      return raw ? ((JSON.parse(raw).messages as ChatMessage[]) ?? []) : [];
    } catch {
      return [];
    }
  });
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<{
    message: string;
    isSetup404?: boolean;
  } | null>(null);
  const [newChatText, setNewChatText] = useState('');

  // Confirmation modal state
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const selectedListIdRef = useRef<string>(selectedListId);
  useEffect(() => {
    selectedListIdRef.current = selectedListId;
  }, [selectedListId]);

  useEffect(() => {
    try {
      localStorage.setItem(
        'nexora_hub_cache_v1',
        JSON.stringify({taskLists, tasks, spaces, messages}),
      );
    } catch {
      // ignore storage quota
    }
  }, [taskLists, tasks, spaces, messages]);

  const loadTasks = useCallback(async (listIdOverride?: string) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setTasksError('Hors ligne : affichage des tâches enregistrées en cache.');
      return;
    }
    const token = await getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }

    setTasksLoading(true);
    setTasksError(null);
    try {
      const listsRes = await fetch(
        'https://tasks.googleapis.com/tasks/v1/users/@me/lists',
        {headers: {Authorization: `Bearer ${token}`}},
      );
      if (listsRes.status === 401) {
        setNeedsAuth(true);
        return;
      }
      const listsData = await listsRes.json();
      if (!listsRes.ok) {
        throw new Error(
          listsData.error?.message || 'Impossible de charger vos listes Google Tasks.',
        );
      }

      const fetchedLists: TaskList[] = listsData.items || [];
      setTaskLists(fetchedLists);

      const activeId = listIdOverride || selectedListIdRef.current || fetchedLists[0]?.id;
      if (activeId) {
        setSelectedListId(activeId);
        const tRes = await fetch(
          `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(activeId)}/tasks?showCompleted=true&showHidden=true`,
          {headers: {Authorization: `Bearer ${token}`}},
        );
        const tData = await tRes.json();
        if (!tRes.ok) {
          throw new Error(
            tData.error?.message || 'Impossible de lire les tâches.',
          );
        }
        setTasks(tData.items || []);
      } else {
        setTasks([]);
      }
    } catch (err) {
      setTasksError(err instanceof Error ? err.message : String(err));
    } finally {
      setTasksLoading(false);
    }
  }, []);

  const loadChatMessages = useCallback(async (spaceName: string) => {
    const token = await getAccessToken();
    if (!token || !spaceName) return;

    setChatLoading(true);
    setChatError(null);
    try {
      const res = await fetch(
        `https://chat.googleapis.com/v1/${spaceName}/messages?pageSize=25`,
        {headers: {Authorization: `Bearer ${token}`}},
      );
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error?.message || `Erreur Google Chat (${res.status})`;
        setChatError({
          message: msg,
          isSetup404:
            res.status === 404 || msg.includes('Google Chat app not found'),
        });
        return;
      }
      setMessages(data.messages || []);
    } catch (err) {
      setChatError({message: err instanceof Error ? err.message : String(err)});
    } finally {
      setChatLoading(false);
    }
  }, []);

  const loadChatSpaces = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setChatError({message: 'Hors ligne : affichage des messages enregistrés en cache.'});
      return;
    }
    const token = await getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }

    setChatLoading(true);
    setChatError(null);
    try {
      const res = await fetch('https://chat.googleapis.com/v1/spaces', {
        headers: {Authorization: `Bearer ${token}`},
      });
      if (res.status === 401) {
        setNeedsAuth(true);
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error?.message || `Erreur Google Chat (${res.status})`;
        setChatError({
          message: msg,
          isSetup404:
            res.status === 404 || msg.includes('Google Chat app not found'),
        });
        return;
      }
      const fetchedSpaces: ChatSpace[] = data.spaces || [];
      setSpaces(fetchedSpaces);
      if (fetchedSpaces[0]?.name) {
        setSelectedSpace(fetchedSpaces[0].name);
        await loadChatMessages(fetchedSpaces[0].name);
      }
    } catch (err) {
      setChatError({message: err instanceof Error ? err.message : String(err)});
    } finally {
      setChatLoading(false);
    }
  }, [loadChatMessages]);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser) => {
        setUser(signedInUser);
        setNeedsAuth(false);
        loadTasks();
        loadChatSpaces();
      },
      () => {
        setUser(null);
        setNeedsAuth(true);
      },
    );
    return () => unsubscribe();
  }, [loadTasks, loadChatSpaces]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthError(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setNeedsAuth(false);
        await Promise.all([loadTasks(), loadChatSpaces()]);
      }
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Échec de la connexion Google.',
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setNeedsAuth(true);
    setTasks([]);
    setTaskLists([]);
    setSpaces([]);
    setMessages([]);
  };

  const executePendingAction = async () => {
    if (!pendingAction) return;
    setConfirmBusy(true);
    try {
      await pendingAction.execute();
      setPendingAction(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  const requestCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTaskTitle.trim();
    if (!title || !selectedListId) return;

    setPendingAction({
      title: 'Ajouter une tâche Google Tasks ?',
      description: `Voulez-vous créer la tâche « ${title} » dans votre liste Google Tasks ?`,
      confirmLabel: 'Créer la tâche',
      execute: async () => {
        const token = await getAccessToken();
        if (!token) {
          setNeedsAuth(true);
          return;
        }
        const res = await fetch(
          `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(selectedListId)}/tasks`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({title}),
          },
        );
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          setTasksError(err.error?.message || 'Erreur lors de la création.');
          return;
        }
        setNewTaskTitle('');
        await loadTasks(selectedListId);
      },
    });
  };

  const requestToggleTask = (task: GoogleTask) => {
    const nextStatus = task.status === 'completed' ? 'needsAction' : 'completed';
    setPendingAction({
      title:
        nextStatus === 'completed'
          ? 'Marquer la tâche comme terminée ?'
          : 'Rouvrir cette tâche ?',
      description: `Mettre à jour le statut de « ${task.title} » dans Google Tasks ?`,
      confirmLabel: 'Mettre à jour',
      execute: async () => {
        const token = await getAccessToken();
        if (!token) {
          setNeedsAuth(true);
          return;
        }
        const res = await fetch(
          `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(selectedListId)}/tasks/${encodeURIComponent(task.id)}`,
          {
            method: 'PATCH',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({status: nextStatus}),
          },
        );
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          setTasksError(err.error?.message || 'Erreur de mise à jour.');
          return;
        }
        await loadTasks(selectedListId);
      },
    });
  };

  const requestDeleteTask = (task: GoogleTask) => {
    setPendingAction({
      title: 'Supprimer définitivement cette tâche ?',
      description: `La tâche « ${task.title} » sera supprimée de votre compte Google Tasks. Cette action est irréversible.`,
      confirmLabel: 'Supprimer',
      destructive: true,
      execute: async () => {
        const token = await getAccessToken();
        if (!token) {
          setNeedsAuth(true);
          return;
        }
        const res = await fetch(
          `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(selectedListId)}/tasks/${encodeURIComponent(task.id)}`,
          {
            method: 'DELETE',
            headers: {Authorization: `Bearer ${token}`},
          },
        );
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          setTasksError(err.error?.message || 'Erreur de suppression.');
          return;
        }
        await loadTasks(selectedListId);
      },
    });
  };

  const requestSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newChatText.trim();
    if (!text || !selectedSpace) return;

    const spaceObj = spaces.find((s) => s.name === selectedSpace);
    const spaceLabel = spaceObj?.displayName || selectedSpace;

    setPendingAction({
      title: 'Envoyer ce message dans Google Chat ?',
      description: `Envoyer « ${text} » dans l'espace ${spaceLabel} en votre nom ?`,
      confirmLabel: 'Envoyer le message',
      execute: async () => {
        const token = await getAccessToken();
        if (!token) {
          setNeedsAuth(true);
          return;
        }
        const res = await fetch(
          `https://chat.googleapis.com/v1/${selectedSpace}/messages`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({text}),
          },
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setChatError({
            message: data.error?.message || 'Impossible d’envoyer le message.',
            isSetup404: res.status === 404,
          });
          return;
        }
        setNewChatText('');
        await loadChatMessages(selectedSpace);
      },
    });
  };

  const chatConsoleUrl = `https://console.cloud.google.com/apis/api/chat.googleapis.com/hangouts-chat?project=${FIREBASE_PROJECT_ID}`;

  return (
    <div className="space-y-6">
      <ConfirmDialog
        open={Boolean(pendingAction)}
        title={pendingAction?.title || ''}
        description={pendingAction?.description || ''}
        confirmLabel={pendingAction?.confirmLabel}
        destructive={pendingAction?.destructive}
        loading={confirmBusy}
        onConfirm={executePendingAction}
        onCancel={() => !confirmBusy && setPendingAction(null)}
      />

      {/* Account Header */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 md:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-white">
            Google Tasks & Google Chat
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
            Consultez et gérez vos tâches et espaces de discussion directement depuis Nexora, avec confirmation explicite avant toute modification.
          </p>
        </div>

        <div className="shrink-0">
          {needsAuth ? (
            <GoogleSignInButton onClick={handleLogin} loading={isLoggingIn} />
          ) : (
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {user?.displayName || 'Connecté'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {user?.email}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Se déconnecter"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px] cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                Déconnexion
              </button>
            </div>
          )}
        </div>
      </section>

      {authError && (
        <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-700 dark:text-red-300">
          {authError}
        </div>
      )}

      {needsAuth ? (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Connectez votre compte Google pour accéder à vos tâches et espaces
          </h2>
          <p className="max-w-lg mx-auto text-sm text-slate-600 dark:text-slate-300">
            Vos jetons d'accès restent uniquement en mémoire pendant votre session. Note : Google Chat requiert un compte Google Workspace professionnel ou entreprise.
          </p>
          <div className="pt-2 flex justify-center">
            <GoogleSignInButton onClick={handleLogin} loading={isLoggingIn} />
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Google Tasks Column */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Google Tasks
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {tasks.length} tâche(s) dans la liste active
                </p>
              </div>
              <button
                type="button"
                onClick={() => loadTasks(selectedListId)}
                disabled={tasksLoading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[38px] cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${tasksLoading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                Actualiser
              </button>
            </div>

            {taskLists.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {taskLists.map((list) => (
                  <button
                    key={list.id}
                    type="button"
                    onClick={() => {
                      setSelectedListId(list.id);
                      loadTasks(list.id);
                    }}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors min-h-[36px] cursor-pointer ${
                      selectedListId === list.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {list.title}
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={requestCreateTask} className="flex gap-2">
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Nouvelle tâche..."
                className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white min-h-[44px]"
              />
              <button
                type="submit"
                disabled={!newTaskTitle.trim() || !selectedListId}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 min-h-[44px] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Ajouter
              </button>
            </form>

            {tasksError && (
              <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-700 dark:text-red-300">
                {tasksError}
              </div>
            )}

            {tasksLoading && tasks.length === 0 ? (
              <div className="py-8 flex items-center justify-center gap-2 text-sm text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Chargement des tâches...
              </div>
            ) : tasks.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                Aucune tâche dans cette liste.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[380px] overflow-y-auto">
                {tasks.map((task) => (
                  <li
                    key={task.id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => requestToggleTask(task)}
                      className="flex items-start gap-3 text-left flex-1 min-w-0 cursor-pointer"
                    >
                      {task.status === 'completed' ? (
                        <CheckCircle2
                          className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      ) : (
                        <Circle
                          className="w-5 h-5 text-slate-400 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium ${
                            task.status === 'completed'
                              ? 'line-through text-slate-400'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {task.title}
                        </p>
                        {task.due && (
                          <p className="text-xs font-mono text-slate-500 mt-0.5">
                            Échéance : {new Date(task.due).toLocaleDateString('fr-FR')}
                          </p>
                        )}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => requestDeleteTask(task)}
                      aria-label={`Supprimer ${task.title}`}
                      className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Google Chat Column */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Google Chat
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Espaces professionnels Google Workspace
                </p>
              </div>
              <button
                type="button"
                onClick={loadChatSpaces}
                disabled={chatLoading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[38px] cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${chatLoading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                Actualiser
              </button>
            </div>

            {chatError && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 p-4 text-xs text-amber-900 dark:text-amber-200 space-y-2">
                <p className="font-semibold">{chatError.message}</p>
                {chatError.isSetup404 ? (
                  <p className="leading-relaxed">
                    Google Chat nécessite un compte Google Workspace Business/Enterprise et la configuration de l'application Chat dans Google Cloud Console :{' '}
                    <a
                      href={chatConsoleUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold underline text-blue-700 dark:text-blue-400"
                    >
                      Configurer Google Chat API
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  </p>
                ) : (
                  <p>
                    Rappel : les comptes personnels `@gmail.com` n'ont pas accès à l'API Google Chat (compte Workspace professionnel requis).
                  </p>
                )}
              </div>
            )}

            {spaces.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {spaces.map((space) => (
                  <button
                    key={space.name}
                    type="button"
                    onClick={() => {
                      setSelectedSpace(space.name);
                      loadChatMessages(space.name);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors min-h-[36px] cursor-pointer ${
                      selectedSpace === space.name
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                    {space.displayName || space.name}
                  </button>
                ))}
              </div>
            )}

            <div className="flex-1 min-h-[200px] max-h-[320px] overflow-y-auto rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-3">
              {chatLoading ? (
                <div className="py-8 flex items-center justify-center gap-2 text-sm text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Chargement des messages...
                </div>
              ) : messages.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  {spaces.length === 0
                    ? 'Aucun espace Google Chat disponible pour ce compte.'
                    : 'Aucun message récent dans cet espace.'}
                </p>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.name}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        {msg.sender?.name || 'Membre'}
                      </span>
                      {msg.createTime && (
                        <span className="font-mono">
                          {new Date(msg.createTime).toLocaleTimeString('fr-FR', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-slate-800 dark:text-slate-200">
                      {msg.text || '(Message sans texte)'}
                    </p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={requestSendChat} className="flex gap-2">
              <input
                type="text"
                value={newChatText}
                onChange={(e) => setNewChatText(e.target.value)}
                disabled={!selectedSpace}
                placeholder={
                  selectedSpace
                    ? 'Écrire un message dans cet espace...'
                    : 'Sélectionnez un espace Chat...'
                }
                className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white disabled:opacity-50 min-h-[44px]"
              />
              <button
                type="submit"
                disabled={!selectedSpace || !newChatText.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 min-h-[44px] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                Envoyer
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
};
