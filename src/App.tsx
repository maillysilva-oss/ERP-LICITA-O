import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import confetti from 'canvas-confetti';
import {
  AlertTriangle,
  Briefcase,
  CalendarDays,
  Eye,
  FileCheck2,
  FileSpreadsheet,
  FolderSearch,
  Home,
  Kanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Printer,
  ScrollText,
  Sparkles,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AppState,
  AtaAditivo,
  Attachment,
  EMPENHO_STEPS,
  EmpresaId,
  KanbanCard,
  ModalType,
  PropostaItem,
  TabId,
} from './types';
import {
  buildDemoState,
  createDefaultState,
  DroppedFileItem,
  extractFileText,
  fmtDate,
  getAllDeadlines,
  inferUFFromText,
  playDopamineSound,
  readFilesAsAttachments,
} from './utils';
import { auth, formatFirestoreQuotaOrAuthError } from './firebase';
import {
  createSubDoc,
  deleteSubDoc,
  ensureUserWorkspace,
  resetWorkspaceInFirestore,
  sanitizeAgendaPayload,
  sanitizeAnexoPayload,
  sanitizeAtaAditivos,
  sanitizeAtaPayload,
  sanitizeContratoPayload,
  sanitizeEmpenhoPayload,
  sanitizeFolderFilePayload,
  sanitizeKanbanCardPayload,
  sanitizeKanbanColPayload,
  sanitizeMissionPayload,
  sanitizePropostaPayload,
  subscribeUserWorkspace,
  updateSubDoc,
  updateWorkspaceSound,
} from './services/firestoreSync';
import {
  callTrelloApi,
  reconcileWithTrello,
  TrelloStatusState,
} from './services/trelloClientSync';
import { PrintPressLogo } from './components/PrintPressLogo';
import { DashboardView } from './components/DashboardView';
import { KanbanView } from './components/KanbanView';
import { AgendaView } from './components/AgendaView';
import { AtasView } from './components/AtasView';
import { EmpenhosView } from './components/EmpenhosView';
import { ContratosView } from './components/ContratosView';
import { PastasIAView } from './components/PastasIAView';
import { AnexosView } from './components/AnexosView';
import { PropostasView } from './components/PropostasView';
import { TrelloCardModal } from './components/TrelloCardModal';
import {
  EntityFormModal,
  KanbanFormExtras,
} from './components/EntityFormModal';
import {
  buildRoutePath,
  parseLocationPath,
  TAB_ROUTES,
} from './routes';
import { LandingView } from './components/LandingView';

const NAV_ITEMS: Array<{
  id: TabId;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'home', label: 'Página Inicial', icon: Home },
  { id: 'dashboard', label: 'Painel & Tarefas', icon: LayoutDashboard },
  { id: 'kanban', label: 'Quadro Trello', icon: Kanban },
  { id: 'agenda', label: 'Agenda & Prazos', icon: CalendarDays },
  { id: 'atas', label: 'Atas (ARP)', icon: ScrollText },
  { id: 'empenhos', label: 'Empenhos & Dispensas', icon: Sparkles },
  { id: 'propostas', label: 'Emissão de Proposta', icon: FileSpreadsheet },
  { id: 'contratos', label: 'Comodato & Aluguel', icon: Printer },
  { id: 'pastas', label: 'Pastas de Editais & IA', icon: FolderSearch },
  { id: 'anexos', label: 'Cofre & CNDs', icon: FileCheck2 },
];

export default function App() {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [workspaceReady, setWorkspaceReady] = useState(false);

  const initialRoute = useMemo(() => {
    const parsed = parseLocationPath(window.location.pathname, 'home');
    return parsed;
  }, []);

  const [workspaceMode, setWorkspaceMode] = useState<'workspace' | 'demo'>(
    'workspace'
  );
  const [workspaceState, setWorkspaceState] = useState<AppState>(() =>
    createDefaultState()
  );
  const [demoState, setDemoState] = useState<AppState>(() =>
    buildDemoState(createDefaultState())
  );
  const state = workspaceMode === 'demo' ? demoState : workspaceState;
  const setState = (updater: AppState | ((prev: AppState) => AppState)) => {
    if (workspaceMode === 'demo') {
      setDemoState(updater);
    } else {
      setWorkspaceState(updater);
    }
  };
  const activeFirestoreUid =
    workspaceMode === 'workspace' ? firebaseUser?.uid : undefined;

  const [activeTab, setActiveTab] = useState<TabId>(initialRoute.tab);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [modalType, setModalType] = useState<ModalType>(initialRoute.modalType);
  const [editId, setEditId] = useState<number | null>(initialRoute.editId);
  const [modalDefaultEmpresa, setModalDefaultEmpresa] = useState<
    EmpresaId | undefined
  >(undefined);
  const [modalDefaultAtaId, setModalDefaultAtaId] = useState<
    number | string | undefined
  >(undefined);
  const [detailCardId, setDetailCardId] = useState<number | null>(
    initialRoute.detailCardId
  );

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem('printpress_theme') === 'light'
        ? 'light'
        : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [isResettingWorkspace, setIsResettingWorkspace] = useState(false);
  const currentUidRef = useRef<string | null>(null);
  const [trelloStatus, setTrelloStatus] = useState<TrelloStatusState | null>(
    null
  );
  const workspaceStateRef = useRef(workspaceState);
  workspaceStateRef.current = workspaceState;
  const workspaceModeRef = useRef(workspaceMode);
  workspaceModeRef.current = workspaceMode;
  const trelloSyncingRef = useRef(false);
  const trelloConnectedRef = useRef(false);
  const lastOutboundAtRef = useRef(0);
  const outboundCardTimersRef = useRef<Record<number, number>>({});

  useEffect(() => {
    document.documentElement.classList.toggle('light', theme === 'light');
    try {
      localStorage.setItem('printpress_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const syncUrl = (
    next: {
      tab: TabId;
      modalType?: ModalType;
      editId?: number | null;
      detailCardId?: number | null;
    },
    replace = false
  ) => {
    const targetPath = buildRoutePath(next);
    if (window.location.pathname !== targetPath) {
      if (replace) {
        window.history.replaceState(null, '', targetPath);
      } else {
        window.history.pushState(null, '', targetPath);
      }
    }
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
  };

  useEffect(() => {
    if (!toastMsg) return;
    const timer = setTimeout(() => setToastMsg(null), 4200);
    return () => clearTimeout(timer);
  }, [toastMsg]);

  const reportAsyncError = (error: unknown) => {
    const quotaMsg = formatFirestoreQuotaOrAuthError(error);
    if (quotaMsg) {
      showToast(quotaMsg);
      return;
    }
    console.error(error);

    let detail = '';
    if (error instanceof Error) {
      try {
        const parsed = JSON.parse(error.message) as {
          error?: string;
          operationType?: string;
          path?: string;
        };
        if (parsed?.error) {
          detail = `${parsed.error}${parsed.path ? ` (${parsed.operationType || 'op'}: ${parsed.path})` : ''}`;
        }
      } catch {
        detail = error.message;
      }
    }

    showToast(
      detail
        ? `Erro no Firestore: ${detail}`
        : 'Erro ao sincronizar dados com o Firestore.'
    );
  };

  useEffect(() => {
    let unsubWorkspace: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubWorkspace) {
        unsubWorkspace();
        unsubWorkspace = null;
      }

      setFirebaseUser(user);
      currentUidRef.current = user?.uid ?? null;
      setAuthReady(true);

      if (!user) {
        setWorkspaceReady(false);
        setWorkspaceMode('workspace');
        setWorkspaceState(createDefaultState());
        setActiveTab('home');
        setModalType('');
        setEditId(null);
        setDetailCardId(null);
        syncUrl({ tab: 'home' }, true);
        return;
      }

      setWorkspaceReady(false);
      const currentParsed = parseLocationPath(
        window.location.pathname,
        'dashboard'
      );
      if (
        window.location.pathname === '/' ||
        window.location.pathname === ''
      ) {
        setActiveTab('dashboard');
        syncUrl({ tab: 'dashboard' }, true);
      } else if (currentParsed.tab !== 'home') {
        setActiveTab(currentParsed.tab);
        setModalType(currentParsed.modalType);
        setEditId(currentParsed.editId);
        setDetailCardId(currentParsed.detailCardId);
      }

      try {
        await ensureUserWorkspace(user);
        if (currentUidRef.current !== user.uid) return;
        setWorkspaceReady(true);
        unsubWorkspace = subscribeUserWorkspace(
          user.uid,
          (patch) => {
            setWorkspaceState((prev) => ({
              ...prev,
              ...patch,
              kanbanCols:
                patch.kanbanCols && patch.kanbanCols.length > 0
                  ? patch.kanbanCols
                  : prev.kanbanCols,
            }));
          },
          (err) => {
            reportAsyncError(err);
          }
        );
      } catch (err) {
        setWorkspaceReady(true);
        reportAsyncError(err);
      }
    });

    const handlePopState = () => {
      const hasUser = Boolean(auth.currentUser);
      const parsed = parseLocationPath(
        window.location.pathname,
        hasUser ? 'dashboard' : 'home'
      );
      if (!hasUser && parsed.tab !== 'home') {
        setActiveTab('home');
        setModalType('');
        setEditId(null);
        setDetailCardId(null);
        syncUrl({ tab: 'home' }, true);
        return;
      }
      setActiveTab(parsed.tab);
      setModalType(parsed.modalType);
      setEditId(parsed.editId);
      setDetailCardId(parsed.detailCardId);
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      unsubAuth();
      if (unsubWorkspace) unsubWorkspace();
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const syncTrelloNow = async (silent = false) => {
    const uid = currentUidRef.current;
    if (!uid || !workspaceReady || workspaceModeRef.current !== 'workspace') {
      return;
    }
    if (trelloSyncingRef.current) return;
    if (silent && Date.now() - lastOutboundAtRef.current < 3000) return;

    trelloSyncingRef.current = true;
    setTrelloStatus((prev) => ({
      ...(prev || { configured: false, connected: false }),
      syncing: true,
    }));

    try {
      const snapshot = workspaceStateRef.current;
      const res = await reconcileWithTrello(
        snapshot.kanbanCols,
        snapshot.kanban
      );
      if (!res) return;

      trelloConnectedRef.current = res.status.connected;
      setTrelloStatus({ ...res.status, syncing: false });

      if (!res.status.connected) {
        if (!silent) {
          if (!res.status.configured) {
            showToast(
              'Configure TRELLO_API_KEY, TRELLO_TOKEN e TRELLO_BOARD_ID na Vercel para ativar a conexão automática.'
            );
          } else if (res.status.error) {
            showToast(res.status.error);
          }
        }
        return;
      }

      if (res.changed) {
        for (const delColId of res.colsToDeleteIds) {
          await deleteSubDoc(uid, 'kanbanCols', delColId).catch(() => undefined);
        }
        for (const item of res.colsToCreate) {
          const payload = sanitizeKanbanColPayload(item.col, item.order, uid);
          await createSubDoc(uid, 'kanbanCols', payload.id, payload).catch(
            () => undefined
          );
        }
        for (const item of res.colsToUpdate) {
          const payload = sanitizeKanbanColPayload(item.col, item.order, uid);
          await updateSubDoc(uid, 'kanbanCols', payload.id, {
            title: payload.title,
            order: payload.order,
            ...(payload.trelloListId
              ? { trelloListId: payload.trelloListId }
              : {}),
          }).catch(() => undefined);
        }

        for (const delCardId of res.cardIdsToDelete) {
          await deleteSubDoc(uid, 'kanban', String(delCardId)).catch(
            () => undefined
          );
        }
        for (const newCard of res.cardsToCreate) {
          const payload = sanitizeKanbanCardPayload(newCard, uid);
          await createSubDoc(uid, 'kanban', String(payload.id), payload).catch(
            () => undefined
          );
        }
        for (const updCard of res.cardsToUpdate) {
          const payload = sanitizeKanbanCardPayload(updCard, uid);
          await updateSubDoc(uid, 'kanban', String(payload.id), {
            title: payload.title,
            desc: payload.desc,
            col: payload.col,
            priority: payload.priority,
            labels: payload.labels,
            checklist: payload.checklist,
            comments: payload.comments,
            due: payload.due,
            empresa: payload.empresa,
            ...(payload.trelloCardId
              ? { trelloCardId: payload.trelloCardId }
              : {}),
            ...(payload.trelloUrl ? { trelloUrl: payload.trelloUrl } : {}),
            ...(payload.trelloLastSync
              ? { trelloLastSync: payload.trelloLastSync }
              : {}),
            attachments: payload.attachments,
          }).catch(() => undefined);
        }

        setWorkspaceState((prev) => {
          const deleteSet = new Set(res.cardIdsToDelete);
          const updateMap = new Map(res.cardsToUpdate.map((c) => [c.id, c]));
          const existingIds = new Set(prev.kanban.map((c) => c.id));
          const mergedCards = prev.kanban
            .filter((c) => !deleteSet.has(c.id))
            .map((c) => updateMap.get(c.id) || c);
          res.cardsToCreate.forEach((c) => {
            if (!existingIds.has(c.id)) mergedCards.push(c);
          });
          return {
            ...prev,
            kanbanCols: res.nextCols,
            kanban: mergedCards,
          };
        });
      }

      // Push local cards that do not exist on Trello yet
      for (const item of res.localCardsToPush) {
        try {
          const pushed = await callTrelloApi<{
            ok?: boolean;
            trelloCardId?: string;
            trelloUrl?: string;
            trelloLastSync?: string;
          }>({
            action: 'upsertCard',
            idList: item.trelloListId,
            card: item.card,
          });
          if (pushed?.trelloCardId) {
            await updateSubDoc(uid, 'kanban', String(item.card.id), {
              trelloCardId: pushed.trelloCardId,
              trelloUrl: pushed.trelloUrl || '',
              trelloLastSync:
                pushed.trelloLastSync || new Date().toISOString(),
            }).catch(() => undefined);
            setWorkspaceState((prev) => ({
              ...prev,
              kanban: prev.kanban.map((c) =>
                c.id === item.card.id
                  ? {
                      ...c,
                      trelloCardId: pushed.trelloCardId,
                      trelloUrl: pushed.trelloUrl || '',
                      trelloLastSync:
                        pushed.trelloLastSync || new Date().toISOString(),
                    }
                  : c
              ),
            }));
          }
        } catch {
          // continue pushing remaining cards
        }
      }

      if (!silent) {
        if (res.changed || res.localCardsToPush.length > 0) {
          showToast(
            `Sincronizado com o Trello oficial (${res.status.boardName || 'PRINTPRESS'}).`
          );
        } else {
          showToast('Quadro já está sincronizado com o Trello oficial.');
        }
      }
    } catch (err) {
      setTrelloStatus((prev) => ({
        ...(prev || { configured: true, connected: false }),
        syncing: false,
      }));
      if (!silent) {
        console.error(err);
        showToast('Não foi possível sincronizar com o Trello agora.');
      }
    } finally {
      trelloSyncingRef.current = false;
    }
  };

  useEffect(() => {
    if (!firebaseUser || !workspaceReady || workspaceMode !== 'workspace') {
      return;
    }

    void syncTrelloNow(true);

    const intervalId = window.setInterval(() => {
      if (!document.hidden) {
        void syncTrelloNow(true);
      }
    }, 15000);

    const handleFocusOrVisibility = () => {
      if (!document.hidden) {
        void syncTrelloNow(true);
      }
    };

    window.addEventListener('focus', handleFocusOrVisibility);
    document.addEventListener('visibilitychange', handleFocusOrVisibility);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocusOrVisibility);
      document.removeEventListener('visibilitychange', handleFocusOrVisibility);
    };
  }, [firebaseUser?.uid, workspaceReady, workspaceMode]);

  useEffect(() => {
    if (
      activeTab === 'kanban' &&
      firebaseUser &&
      workspaceReady &&
      workspaceMode === 'workspace'
    ) {
      void syncTrelloNow(true);
    }
  }, [activeTab, firebaseUser?.uid, workspaceReady, workspaceMode]);

  const ensureColTrelloListId = async (
    colId: string,
    uid: string
  ): Promise<string | null> => {
    const idx = workspaceStateRef.current.kanbanCols.findIndex(
      (c) => c.id === colId
    );
    if (idx < 0) return null;
    const col = workspaceStateRef.current.kanbanCols[idx];
    if (col.trelloListId) return col.trelloListId;

    const res = await callTrelloApi<{
      ok?: boolean;
      trelloListId?: string;
    }>({
      action: 'upsertList',
      title: col.title,
    });
    if (!res?.trelloListId) return null;

    await updateSubDoc(uid, 'kanbanCols', col.id, {
      trelloListId: res.trelloListId,
    }).catch(() => undefined);

    setWorkspaceState((prev) => ({
      ...prev,
      kanbanCols: prev.kanbanCols.map((c) =>
        c.id === col.id ? { ...c, trelloListId: res.trelloListId } : c
      ),
    }));
    return res.trelloListId;
  };

  const pushCardToTrello = async (card: KanbanCard, uid: string) => {
    if (!trelloConnectedRef.current || workspaceModeRef.current !== 'workspace') {
      return;
    }
    lastOutboundAtRef.current = Date.now();
    try {
      const idList = await ensureColTrelloListId(card.col, uid);
      if (!idList) return;
      const res = await callTrelloApi<{
        ok?: boolean;
        trelloCardId?: string;
        trelloUrl?: string;
        trelloLastSync?: string;
      }>({
        action: 'upsertCard',
        idList,
        card,
      });
      if (res?.trelloCardId) {
        const lastSync = res.trelloLastSync || new Date().toISOString();
        const url = res.trelloUrl || card.trelloUrl || '';
        await updateSubDoc(uid, 'kanban', String(card.id), {
          trelloCardId: res.trelloCardId,
          trelloUrl: url,
          trelloLastSync: lastSync,
        }).catch(() => undefined);
        setWorkspaceState((prev) => ({
          ...prev,
          kanban: prev.kanban.map((c) =>
            c.id === card.id
              ? {
                  ...c,
                  trelloCardId: res.trelloCardId,
                  trelloUrl: url,
                  trelloLastSync: lastSync,
                }
              : c
          ),
        }));
      }
    } catch {
      // background Trello push failure is non-blocking; next sync reconciles
    }
  };

  const scheduleCardPushToTrello = (card: KanbanCard, uid: string) => {
    if (!trelloConnectedRef.current || workspaceModeRef.current !== 'workspace') {
      return;
    }
    lastOutboundAtRef.current = Date.now();
    const prevTimer = outboundCardTimersRef.current[card.id];
    if (prevTimer) window.clearTimeout(prevTimer);
    outboundCardTimersRef.current[card.id] = window.setTimeout(() => {
      delete outboundCardTimersRef.current[card.id];
      void pushCardToTrello(card, uid);
    }, 650);
  };

  const navigateToTab = (tab: TabId) => {
    setActiveTab(tab);
    setModalType('');
    setEditId(null);
    setModalDefaultEmpresa(undefined);
    setModalDefaultAtaId(undefined);
    setDetailCardId(null);
    setMobileMenuOpen(false);
    syncUrl({ tab });
  };

  const openExecutorModal = (
    tab: TabId,
    type: ModalType,
    targetEditId: number | null = null,
    defaultEmpresa?: EmpresaId,
    defaultAtaId?: number | string
  ) => {
    setActiveTab(tab);
    setDetailCardId(null);
    setEditId(targetEditId);
    setModalDefaultEmpresa(defaultEmpresa);
    setModalDefaultAtaId(defaultAtaId);
    setModalType(type);
    syncUrl({ tab, modalType: type, editId: targetEditId });
  };

  const openCardDetailRoute = (cardId: number) => {
    setActiveTab('kanban');
    setModalType('');
    setEditId(null);
    setModalDefaultEmpresa(undefined);
    setModalDefaultAtaId(undefined);
    setDetailCardId(cardId);
    syncUrl({ tab: 'kanban', detailCardId: cardId });
  };

  const closeActiveOverlay = () => {
    setModalType('');
    setEditId(null);
    setModalDefaultEmpresa(undefined);
    setModalDefaultAtaId(undefined);
    setDetailCardId(null);
    syncUrl({ tab: activeTab });
  };

  const deadlines = useMemo(() => getAllDeadlines(state), [state]);

  const triggerReward = (
    _xpGain: number,
    _coinGain: number,
    message: string,
    bigWin = false,
    updater?: (prev: AppState) => AppState
  ) => {
    setState((prev) => {
      const base = updater ? updater(prev) : prev;

      if (bigWin) {
        playDopamineSound(base.sound, 'win');
        confetti({ particleCount: 90, spread: 70, origin: { y: 0.65 } });
      } else {
        playDopamineSound(base.sound, 'xp');
      }

      showToast(message);
      return base;
    });
  };

  const handleToggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    showToast(
      nextTheme === 'light'
        ? 'Modo Claro ativado.'
        : 'Modo Escuro ativado.'
    );
  };

  const handleToggleSound = () => {
    const uid = activeFirestoreUid;
    const nextSound = !state.sound;
    setState((prev) => ({ ...prev, sound: nextSound }));
    showToast(
      nextSound ? 'Efeitos sonoros ativados.' : 'Efeitos sonoros silenciados.'
    );
    if (uid) {
      void updateWorkspaceSound(uid, nextSound).catch(reportAsyncError);
    }
  };

  const handleLoadDemo = () => {
    setModalType('');
    setEditId(null);
    setModalDefaultEmpresa(undefined);
    setDetailCardId(null);
    setDemoState(buildDemoState(createDefaultState()));
    setWorkspaceMode('demo');
    syncUrl({ tab: activeTab });
    showToast(
      'Modo Exemplo ativado — todas as abas preenchidas para visualização sem alterar sua Área de Trabalho.'
    );
  };

  const handleSwitchToWorkspace = () => {
    setModalType('');
    setEditId(null);
    setModalDefaultEmpresa(undefined);
    setDetailCardId(null);
    setWorkspaceMode('workspace');
    syncUrl({ tab: activeTab });
    showToast(
      'Área de Trabalho ativa — seus dados reais estão salvos e sincronizados no Firebase.'
    );
  };

  const handleConfirmResetWorkspace = async () => {
    if (isResettingWorkspace) return;
    setIsResettingWorkspace(true);
    try {
      if (firebaseUser?.uid) {
        await resetWorkspaceInFirestore(firebaseUser.uid);
      }
      setWorkspaceState((prev) => ({
        ...createDefaultState(),
        sound: prev.sound,
      }));
      setWorkspaceMode('workspace');
      setModalType('');
      setEditId(null);
      setModalDefaultEmpresa(undefined);
      setDetailCardId(null);
      setConfirmResetOpen(false);
      syncUrl({ tab: activeTab });
      showToast(
        'Área de Trabalho zerada com sucesso. Tudo limpo para começar do zero!'
      );
    } catch (error) {
      reportAsyncError(error);
    } finally {
      setIsResettingWorkspace(false);
    }
  };

  const handleToggleMission = (id: number) => {
    const uid = activeFirestoreUid;
    const target = state.missions.find((m) => m.id === id);
    if (!target) return;
    const becomingDone = !target.done;
    if (becomingDone) {
      triggerReward(
        0,
        0,
        `Tarefa concluída: ${target.title}`,
        false,
        (prev) => ({
          ...prev,
          missions: prev.missions.map((m) =>
            m.id === id ? { ...m, done: true } : m
          ),
        })
      );
    } else {
      setState((prev) => ({
        ...prev,
        missions: prev.missions.map((m) =>
          m.id === id ? { ...m, done: false } : m
        ),
      }));
    }

    if (uid) {
      void updateSubDoc(uid, 'missions', String(id), {
        done: becomingDone,
      }).catch(reportAsyncError);
    }
  };

  const handleDeleteItem = (
    collection:
      | 'missions'
      | 'kanban'
      | 'agenda'
      | 'atas'
      | 'empenhos'
      | 'contratos'
      | 'anexos'
      | 'propostas',
    id: number
  ) => {
    const uid = activeFirestoreUid;
    const kanbanTarget =
      collection === 'kanban'
        ? state.kanban.find((item) => item.id === id)
        : undefined;

    setState((prev) => ({
      ...prev,
      [collection]: (prev[collection] as Array<{ id: number }>).filter(
        (item) => item.id !== id
      ),
    }));
    showToast('Item removido.');
    if (uid) {
      void deleteSubDoc(uid, collection, String(id)).catch(reportAsyncError);
      if (
        kanbanTarget?.trelloCardId &&
        trelloConnectedRef.current &&
        workspaceMode === 'workspace'
      ) {
        lastOutboundAtRef.current = Date.now();
        void callTrelloApi({
          action: 'archiveCard',
          trelloCardId: kanbanTarget.trelloCardId,
        }).catch(() => undefined);
      }
    }
  };

  const handleSaveAtaAditivos = (
    ataId: number,
    nextAditivos: AtaAditivo[],
    updates?: { vigenca?: string; valorTotal?: number }
  ) => {
    const uid = activeFirestoreUid;
    const existingAta = state.atas.find((a) => a.id === ataId);
    if (!existingAta) return;

    const prevCount = (existingAta.aditivos || []).length;
    const nextValorTotal =
      updates?.valorTotal !== undefined
        ? Math.max(0, Number(updates.valorTotal))
        : Number(existingAta.valorTotal || 0);
    const nextSaldoCarona =
      existingAta.adesao === 'COM' ? nextValorTotal * 2 : 0;
    const nextVigenca =
      updates?.vigenca !== undefined ? updates.vigenca : existingAta.vigenca;

    const updatedAta = {
      ...existingAta,
      aditivos: nextAditivos,
      vigenca: nextVigenca,
      valorTotal: nextValorTotal,
      saldoCarona: nextSaldoCarona,
    };

    setState((prev) => ({
      ...prev,
      atas: prev.atas.map((a) => (a.id === ataId ? updatedAta : a)),
    }));

    showToast(
      nextAditivos.length > prevCount
        ? 'Termo aditivo registrado na Ata.'
        : 'Termo aditivo removido.'
    );

    if (uid) {
      const sanitizedAditivos = sanitizeAtaAditivos(nextAditivos);
      const firestorePatch: Record<string, unknown> = {
        aditivos: sanitizedAditivos,
      };
      if (updates?.vigenca !== undefined) {
        firestorePatch.vigenca = nextVigenca;
      }
      if (updates?.valorTotal !== undefined) {
        firestorePatch.valorTotal = nextValorTotal;
        firestorePatch.saldoCarona = nextSaldoCarona;
      }
      void updateSubDoc(uid, 'atas', String(ataId), firestorePatch).catch(
        reportAsyncError
      );
    }
  };

  const handleSaveProposta = (proposta: PropostaItem, isUpdate: boolean) => {
    const uid = activeFirestoreUid;
    if (isUpdate) {
      setState((prev) => ({
        ...prev,
        propostas: prev.propostas.map((p) =>
          p.id === proposta.id ? proposta : p
        ),
      }));
      showToast('Proposta atualizada com sucesso.');
      if (uid) {
        const payload = sanitizePropostaPayload(proposta, uid);
        void updateSubDoc(uid, 'propostas', String(payload.id), payload).catch(
          reportAsyncError
        );
      }
      return;
    }

    triggerReward(
      40,
      20,
      'Proposta salva no histórico com sucesso',
      false,
      (prev) => ({
        ...prev,
        propostas: [proposta, ...prev.propostas.filter((p) => p.id !== proposta.id)],
      })
    );
    if (uid) {
      const payload = sanitizePropostaPayload(proposta, uid);
      void createSubDoc(uid, 'propostas', String(payload.id), payload).catch(
        reportAsyncError
      );
    }
  };

  // ==================== KANBAN ACTIONS ====================
  const handleQuickAddCard = (
    colId: string,
    title: string,
    empresa?: EmpresaId
  ) => {
    const uid = activeFirestoreUid;
    const newId = Date.now();
    const newCard = {
      id: newId,
      title,
      desc: '',
      col: colId,
      priority: 'Média',
      labels: [] as string[],
      checklist: [],
      comments: [],
      due: '',
      empresa: empresa || ('print_band' as EmpresaId),
      attachments: [],
    };
    triggerReward(25, 10, `Cartão criado: ${title}`, false, (prev) => ({
      ...prev,
      kanban: [...prev.kanban, newCard],
    }));
    setDetailCardId(newId);
    syncUrl({ tab: 'kanban', detailCardId: newId });

    if (uid) {
      void createSubDoc(
        uid,
        'kanban',
        String(newId),
        sanitizeKanbanCardPayload(newCard, uid)
      )
        .then(() => {
          void pushCardToTrello(newCard, uid);
        })
        .catch(reportAsyncError);
    }
  };

  const handleDeleteKanbanCol = (colId: string) => {
    const uid = activeFirestoreUid;
    const targetCol = state.kanbanCols.find((c) => c.id === colId);
    const affectedCards = state.kanban.filter((card) => card.col === colId);

    setState((prev) => ({
      ...prev,
      kanbanCols: prev.kanbanCols.filter((c) => c.id !== colId),
      kanban: prev.kanban.map((card) =>
        card.col === colId ? { ...card, col: 'backlog' } : card
      ),
    }));
    showToast('Lista removida (cartões movidos para a primeira coluna).');

    if (uid) {
      void deleteSubDoc(uid, 'kanbanCols', colId).catch(reportAsyncError);
      affectedCards.forEach((card) => {
        void updateSubDoc(uid, 'kanban', String(card.id), {
          col: 'backlog',
        }).catch(reportAsyncError);
      });
      if (trelloConnectedRef.current && workspaceMode === 'workspace') {
        lastOutboundAtRef.current = Date.now();
        void (async () => {
          const fallbackListId = await ensureColTrelloListId('backlog', uid);
          if (fallbackListId) {
            for (const card of affectedCards) {
              if (card.trelloCardId) {
                await callTrelloApi({
                  action: 'moveCard',
                  trelloCardId: card.trelloCardId,
                  idList: fallbackListId,
                }).catch(() => undefined);
              }
            }
          }
          if (targetCol?.trelloListId) {
            await callTrelloApi({
              action: 'archiveList',
              trelloListId: targetCol.trelloListId,
            }).catch(() => undefined);
          }
        })();
      }
    }
  };

  const handleMoveKanbanCard = (cardId: number, targetCol: string) => {
    const uid = activeFirestoreUid;
    const card = state.kanban.find((c) => c.id === cardId);
    if (!card || card.col === targetCol) return;
    const wasDone = card.col === 'done';
    const targetObj = state.kanbanCols.find((c) => c.id === targetCol);

    if (targetCol === 'done' && !wasDone) {
      triggerReward(
        120,
        50,
        `Cartão concluído no Trello: ${card.title}`,
        true,
        (prev) => ({
          ...prev,
          kanban: prev.kanban.map((c) =>
            c.id === cardId ? { ...c, col: targetCol } : c
          ),
        })
      );
    } else {
      triggerReward(
        20,
        10,
        `Cartão movido para ${targetObj ? targetObj.title : targetCol}`,
        false,
        (prev) => ({
          ...prev,
          kanban: prev.kanban.map((c) =>
            c.id === cardId ? { ...c, col: targetCol } : c
          ),
        })
      );
    }

    if (uid) {
      void updateSubDoc(uid, 'kanban', String(cardId), {
        col: targetCol,
      }).catch(reportAsyncError);

      if (trelloConnectedRef.current && workspaceMode === 'workspace') {
        lastOutboundAtRef.current = Date.now();
        const updatedCard = { ...card, col: targetCol };
        if (card.trelloCardId) {
          void (async () => {
            const idList = await ensureColTrelloListId(targetCol, uid);
            if (!idList) return;
            const res = await callTrelloApi<{
              ok?: boolean;
              trelloLastSync?: string;
            }>({
              action: 'moveCard',
              trelloCardId: card.trelloCardId,
              idList,
            }).catch(() => null);
            if (res?.trelloLastSync) {
              await updateSubDoc(uid, 'kanban', String(cardId), {
                trelloLastSync: res.trelloLastSync,
              }).catch(() => undefined);
            }
          })();
        } else {
          void pushCardToTrello(updatedCard, uid);
        }
      }
    }
  };

  const handleAdvanceKanbanCard = (cardId: number) => {
    const card = state.kanban.find((c) => c.id === cardId);
    if (!card) return;
    const idx = state.kanbanCols.findIndex((c) => c.id === card.col);
    if (idx >= 0 && idx < state.kanbanCols.length - 1) {
      handleMoveKanbanCard(cardId, state.kanbanCols[idx + 1].id);
    }
  };

  const handleToggleCardLabel = (cardId: number, labelId: string) => {
    const uid = activeFirestoreUid;
    const target = state.kanban.find((c) => c.id === cardId);
    if (!target) return;
    const current = target.labels || [];
    const next = current.includes(labelId)
      ? current.filter((l) => l !== labelId)
      : [...current, labelId].slice(0, 10);

    const updatedCard = { ...target, labels: next };
    setState((prev) => ({
      ...prev,
      kanban: prev.kanban.map((c) => (c.id === cardId ? updatedCard : c)),
    }));

    if (uid) {
      const sanitized = sanitizeKanbanCardPayload(updatedCard, uid);
      void updateSubDoc(uid, 'kanban', String(cardId), {
        labels: sanitized.labels,
      }).catch(reportAsyncError);
      void pushCardToTrello(updatedCard, uid);
    }
  };

  const handleUpdateCardField = (
    cardId: number,
    field: 'title' | 'desc' | 'due' | 'priority' | 'empresa',
    value: string
  ) => {
    const uid = activeFirestoreUid;
    const target = state.kanban.find((c) => c.id === cardId);
    if (!target) return;

    const updatedCard =
      field === 'empresa'
        ? {
            ...target,
            empresa: (value === 'ag_comercio'
              ? 'ag_comercio'
              : 'print_band') as EmpresaId,
          }
        : { ...target, [field]: value };

    setState((prev) => ({
      ...prev,
      kanban: prev.kanban.map((c) => (c.id === cardId ? updatedCard : c)),
    }));

    if (uid) {
      const sanitized = sanitizeKanbanCardPayload(updatedCard, uid);
      void updateSubDoc(uid, 'kanban', String(cardId), {
        [field]: sanitized[field],
      }).catch(reportAsyncError);
      scheduleCardPushToTrello(updatedCard, uid);
    }
  };

  const handleAddChecklistItem = (cardId: number, text: string) => {
    const uid = activeFirestoreUid;
    const target = state.kanban.find((c) => c.id === cardId);
    if (!target) return;
    const nextChecklist = [
      ...(target.checklist || []),
      { id: Date.now(), text, done: false },
    ];
    const updatedCard = { ...target, checklist: nextChecklist };

    setState((prev) => ({
      ...prev,
      kanban: prev.kanban.map((c) => (c.id === cardId ? updatedCard : c)),
    }));

    if (uid) {
      const sanitized = sanitizeKanbanCardPayload(updatedCard, uid);
      void updateSubDoc(uid, 'kanban', String(cardId), {
        checklist: sanitized.checklist,
      }).catch(reportAsyncError);
      void pushCardToTrello(updatedCard, uid);
    }
  };

  const handleLoadDefaultChecklist = (cardId: number) => {
    const uid = activeFirestoreUid;
    const target = state.kanban.find((c) => c.id === cardId);
    if (!target) return;
    const base = Date.now();
    const defaultChecklist = [
      {
        id: base + 1,
        text: 'Ler Termo de Referência completo',
        done: false,
      },
      {
        id: base + 2,
        text: 'Solicitar 3 cotações de fornecedores',
        done: false,
      },
      {
        id: base + 3,
        text: 'Cadastrar proposta inicial no portal',
        done: false,
      },
    ];
    const updatedCard = { ...target, checklist: defaultChecklist };

    setState((prev) => ({
      ...prev,
      kanban: prev.kanban.map((c) => (c.id === cardId ? updatedCard : c)),
    }));
    showToast('Checklist padrão de pregão aplicado.');

    if (uid) {
      const sanitized = sanitizeKanbanCardPayload(updatedCard, uid);
      void updateSubDoc(uid, 'kanban', String(cardId), {
        checklist: sanitized.checklist,
      }).catch(reportAsyncError);
      void pushCardToTrello(updatedCard, uid);
    }
  };

  const handleToggleChecklistItem = (cardId: number, itemId: number) => {
    const uid = activeFirestoreUid;
    const card = state.kanban.find((c) => c.id === cardId);
    const item = card?.checklist?.find((i) => i.id === itemId);
    if (!card || !item) return;
    const becomingDone = !item.done;
    const nextChecklist = (card.checklist || []).map((i) =>
      i.id === itemId ? { ...i, done: becomingDone } : i
    );
    const updatedCard = { ...card, checklist: nextChecklist };

    if (becomingDone) {
      triggerReward(15, 5, `Item concluído: ${item.text}`, false, (prev) => ({
        ...prev,
        kanban: prev.kanban.map((c) =>
          c.id === cardId ? updatedCard : c
        ),
      }));
    } else {
      setState((prev) => ({
        ...prev,
        kanban: prev.kanban.map((c) =>
          c.id === cardId ? updatedCard : c
        ),
      }));
    }

    if (uid) {
      const sanitized = sanitizeKanbanCardPayload(updatedCard, uid);
      void updateSubDoc(uid, 'kanban', String(cardId), {
        checklist: sanitized.checklist,
      }).catch(reportAsyncError);
      void pushCardToTrello(updatedCard, uid);
    }
  };

  const handleDeleteChecklistItem = (cardId: number, itemId: number) => {
    const uid = activeFirestoreUid;
    const card = state.kanban.find((c) => c.id === cardId);
    if (!card) return;
    const nextChecklist = (card.checklist || []).filter((i) => i.id !== itemId);
    const updatedCard = { ...card, checklist: nextChecklist };

    setState((prev) => ({
      ...prev,
      kanban: prev.kanban.map((c) =>
        c.id === cardId ? updatedCard : c
      ),
    }));

    if (uid) {
      const sanitized = sanitizeKanbanCardPayload(updatedCard, uid);
      void updateSubDoc(uid, 'kanban', String(cardId), {
        checklist: sanitized.checklist,
      }).catch(reportAsyncError);
      void pushCardToTrello(updatedCard, uid);
    }
  };

  const handleAddCardComment = (cardId: number, text: string) => {
    const uid = activeFirestoreUid;
    const card = state.kanban.find((c) => c.id === cardId);
    if (!card) return;
    const now = new Date().toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const nextComments = [
      { id: Date.now(), text, date: `Hoje, ${now}` },
      ...(card.comments || []),
    ];
    const updatedCard = { ...card, comments: nextComments };

    setState((prev) => ({
      ...prev,
      kanban: prev.kanban.map((c) =>
        c.id === cardId ? updatedCard : c
      ),
    }));

    if (uid) {
      const sanitized = sanitizeKanbanCardPayload(updatedCard, uid);
      void updateSubDoc(uid, 'kanban', String(cardId), {
        comments: sanitized.comments,
      }).catch(reportAsyncError);
      void pushCardToTrello(updatedCard, uid);
    }
  };

  const handleDeleteCardComment = (cardId: number, commentId: number) => {
    const uid = activeFirestoreUid;
    const card = state.kanban.find((c) => c.id === cardId);
    if (!card) return;
    const nextComments = (card.comments || []).filter(
      (cm) => cm.id !== commentId
    );

    setState((prev) => ({
      ...prev,
      kanban: prev.kanban.map((c) =>
        c.id === cardId ? { ...c, comments: nextComments } : c
      ),
    }));

    if (uid) {
      const sanitized = sanitizeKanbanCardPayload(
        { ...card, comments: nextComments },
        uid
      );
      void updateSubDoc(uid, 'kanban', String(cardId), {
        comments: sanitized.comments,
      }).catch(reportAsyncError);
    }
  };

  const handleAttachToCard = async (
    cardId: number,
    files: FileList | File[] | null
  ) => {
    const uid = activeFirestoreUid;
    const card = state.kanban.find((c) => c.id === cardId);
    const added = await readFilesAsAttachments(files);
    if (!added.length || !card) return;
    const nextAttachments = [...(card.attachments || []), ...added];

    setState((prev) => ({
      ...prev,
      kanban: prev.kanban.map((c) =>
        c.id === cardId ? { ...c, attachments: nextAttachments } : c
      ),
    }));
    showToast(`${added.length} anexo(s) adicionado(s) ao cartão.`);

    if (uid) {
      const sanitized = sanitizeKanbanCardPayload(
        { ...card, attachments: nextAttachments },
        uid
      );
      void updateSubDoc(uid, 'kanban', String(cardId), {
        attachments: sanitized.attachments,
      }).catch(reportAsyncError);
    }
  };

  const handleDeleteCardAttachment = (cardId: number, attIdx: number) => {
    const uid = activeFirestoreUid;
    const card = state.kanban.find((c) => c.id === cardId);
    if (!card) return;
    const nextAttachments = (card.attachments || []).filter(
      (_, i) => i !== attIdx
    );

    setState((prev) => ({
      ...prev,
      kanban: prev.kanban.map((c) =>
        c.id === cardId ? { ...c, attachments: nextAttachments } : c
      ),
    }));

    if (uid) {
      const sanitized = sanitizeKanbanCardPayload(
        { ...card, attachments: nextAttachments },
        uid
      );
      void updateSubDoc(uid, 'kanban', String(cardId), {
        attachments: sanitized.attachments,
      }).catch(reportAsyncError);
    }
  };

  const handleDownloadAttachment = (
    collection: 'kanban' | 'empenhos',
    itemId: number,
    attIdx: number
  ) => {
    const item = state[collection].find((x) => x.id === itemId);
    const att = item?.attachments?.[attIdx];
    if (!att) return;
    if (att.dataUrl) {
      const a = document.createElement('a');
      a.href = att.dataUrl;
      a.download = att.name;
      a.click();
    } else if (att.url) {
      const a = document.createElement('a');
      a.href = att.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
    } else {
      showToast(
        `Anexo registrado: ${att.name} (salvo como referência na nuvem).`
      );
    }
  };

  // ==================== EMPENHO STEP ====================
  const handleAdvanceEmpenho = (id: number) => {
    const uid = activeFirestoreUid;
    const item = state.empenhos.find((e) => e.id === id);
    if (!item) return;
    const idx = EMPENHO_STEPS.indexOf(item.status);
    if (idx < EMPENHO_STEPS.length - 1) {
      const nextStatus = EMPENHO_STEPS[idx + 1];
      if (nextStatus === 'Pago') {
        triggerReward(
          150,
          60,
          `Empenho/Dispensa PAGO: ${item.numero}`,
          true,
          (prev) => ({
            ...prev,
            empenhos: prev.empenhos.map((e) =>
              e.id === id ? { ...e, status: nextStatus } : e
            ),
          })
        );
      } else {
        triggerReward(
          30,
          15,
          `${item.numero} avançou para: ${nextStatus}`,
          false,
          (prev) => ({
            ...prev,
            empenhos: prev.empenhos.map((e) =>
              e.id === id ? { ...e, status: nextStatus } : e
            ),
          })
        );
      }

      if (uid) {
        void updateSubDoc(uid, 'empenhos', String(id), {
          status: nextStatus,
        }).catch(reportAsyncError);
      }
    }
  };

  // ==================== FOLDER UPLOAD ====================
  const handleFolderUpload = async (
    fileList: FileList | File[] | DroppedFileItem[] | null
  ) => {
    const uid = activeFirestoreUid;
    if (!fileList) return;
    const rawItems = Array.isArray(fileList) ? fileList : Array.from(fileList);
    if (!rawItems.length) return;

    const normalizedItems: DroppedFileItem[] = rawItems.map((entry) => {
      if ('file' in entry && entry.file instanceof File) {
        return entry;
      }
      const f = entry as File & { webkitRelativePath?: string };
      return {
        file: f,
        relativePath: f.webkitRelativePath || f.name,
      };
    });

    showToast(`Indexando ${normalizedItems.length} arquivo(s)...`);

    const baseId = Math.floor(Date.now() * 100);
    const parsedFiles = await Promise.all(
      normalizedItems.map(async ({ file, relativePath }, idx) => {
        const relPath = relativePath || file.name;
        const text = await extractFileText(file);
        return {
          id: baseId + idx + 1,
          name: file.name,
          path: relPath,
          folder: relPath.includes('/')
            ? relPath.split('/').slice(0, -1).join('/')
            : 'Raiz',
          text: text.slice(0, 120000),
        };
      })
    );

    const added = parsedFiles.length;
    triggerReward(
      added * 25,
      added * 15,
      `${added} arquivo(s) de edital indexados com sucesso`,
      false,
      (prev) => ({
        ...prev,
        folderFiles: [...prev.folderFiles, ...parsedFiles],
      })
    );

    if (uid) {
      parsedFiles.forEach((f) => {
        const payload = sanitizeFolderFilePayload(f, uid);
        void createSubDoc(
          uid,
          'folderFiles',
          String(payload.id),
          payload
        ).catch(reportAsyncError);
      });
    }
  };

  // ==================== MODAL SUBMIT ====================
  const cleanFormEmpresa = (val?: string): EmpresaId =>
    val === 'ag_comercio' ? 'ag_comercio' : 'print_band';

  const handleFormSubmit = (
    type: ModalType,
    data: Record<string, string>,
    attachments: Attachment[],
    currentEditId: number | null,
    extras?: KanbanFormExtras
  ) => {
    const uid = activeFirestoreUid;
    setModalType('');
    setEditId(null);
    setModalDefaultEmpresa(undefined);
    setModalDefaultAtaId(undefined);
    syncUrl({ tab: activeTab });

    if (type === 'kanban-col') {
      const newCol = { id: 'col_' + Date.now(), title: data.title };
      const nextOrder = state.kanbanCols.length;
      setState((prev) => ({
        ...prev,
        kanbanCols: [...prev.kanbanCols, newCol],
      }));
      showToast(`Lista "${data.title}" criada no Trello.`);
      if (uid) {
        const payload = sanitizeKanbanColPayload(newCol, nextOrder, uid);
        void createSubDoc(uid, 'kanbanCols', payload.id, payload)
          .then(() => {
            if (trelloConnectedRef.current && workspaceMode === 'workspace') {
              lastOutboundAtRef.current = Date.now();
              void ensureColTrelloListId(newCol.id, uid);
            }
          })
          .catch(reportAsyncError);
      }
      return;
    }

    if (type === 'missao') {
      const newMission = {
        id: Date.now(),
        title: data.title,
        xp: Number(data.xp || 0),
        coins: Number(data.coins || 0),
        done: false,
      };
      triggerReward(
        0,
        0,
        'Tarefa diária adicionada ao escritório',
        false,
        (prev) => ({
          ...prev,
          missions: [...prev.missions, newMission],
        })
      );
      if (uid) {
        const payload = sanitizeMissionPayload(newMission, uid);
        void createSubDoc(uid, 'missions', String(payload.id), payload).catch(
          reportAsyncError
        );
      }
      return;
    }

    if (type === 'kanban') {
      const empresa = cleanFormEmpresa(data.empresa);
      if (currentEditId) {
        const existingCard = state.kanban.find((k) => k.id === currentEditId);
        if (!existingCard) return;
        const updatedCard = {
          ...existingCard,
          title: data.title,
          desc: data.desc || '',
          col: data.col,
          priority: data.priority,
          due: data.due || '',
          empresa,
          labels: extras ? extras.labels : existingCard.labels,
          checklist: extras ? extras.checklist : existingCard.checklist,
          comments: extras ? extras.comments : existingCard.comments,
          attachments,
        };
        setState((prev) => ({
          ...prev,
          kanban: prev.kanban.map((k) =>
            k.id === currentEditId ? updatedCard : k
          ),
        }));
        showToast('Cartão atualizado com sucesso.');
        if (uid) {
          const payload = sanitizeKanbanCardPayload(updatedCard, uid);
          void updateSubDoc(uid, 'kanban', String(currentEditId), {
            title: payload.title,
            desc: payload.desc,
            col: payload.col,
            priority: payload.priority,
            due: payload.due,
            empresa: payload.empresa,
            labels: payload.labels,
            checklist: payload.checklist,
            comments: payload.comments,
            attachments: payload.attachments,
          })
            .then(() => {
              void pushCardToTrello(updatedCard, uid);
            })
            .catch(reportAsyncError);
        }
        return;
      }

      const nextLabels =
        extras && extras.labels.length > 0
          ? extras.labels
          : data.priority === 'Urgente'
          ? ['urgente']
          : [];

      const newCard = {
        id: Date.now(),
        title: data.title,
        desc: data.desc || '',
        col: data.col || 'backlog',
        priority: data.priority || 'Média',
        labels: nextLabels,
        checklist: extras ? extras.checklist : [],
        comments: extras ? extras.comments : [],
        due: data.due || '',
        empresa,
        attachments,
      };

      triggerReward(40, 20, 'Cartão adicionado ao Trello', false, (prev) => ({
        ...prev,
        kanban: [...prev.kanban, newCard],
      }));
      if (uid) {
        const payload = sanitizeKanbanCardPayload(newCard, uid);
        void createSubDoc(uid, 'kanban', String(payload.id), payload)
          .then(() => {
            void pushCardToTrello(newCard, uid);
          })
          .catch(reportAsyncError);
      }
      return;
    }

    if (type === 'agenda') {
      const newAgenda = {
        id: Date.now(),
        title: data.title,
        date: data.date,
        time: data.time || '09:00',
        category: data.category || 'Disputa',
        notes: '',
      };
      triggerReward(40, 20, 'Compromisso agendado', false, (prev) => ({
        ...prev,
        agenda: [...prev.agenda, newAgenda],
      }));
      if (uid) {
        const payload = sanitizeAgendaPayload(newAgenda, uid);
        void createSubDoc(uid, 'agenda', String(payload.id), payload).catch(
          reportAsyncError
        );
      }
      return;
    }

    if (type === 'ata') {
      const valorTotal = Number(data.valorTotal || 0);
      const adesao = (data.adesao === 'SEM' ? 'SEM' : 'COM') as 'COM' | 'SEM';
      const uf = (data.uf || inferUFFromText(data.orgao) || '').toUpperCase();
      const empresa = cleanFormEmpresa(data.empresa);
      const itens = extras?.ataItens || [];
      const aditivos = extras?.ataAditivos;

      if (currentEditId) {
        const existingAta = state.atas.find((a) => a.id === currentEditId);
        if (!existingAta) return;
        const updatedAta = {
          ...existingAta,
          numero: data.numero,
          orgao: data.orgao,
          uf,
          empresa,
          objeto: data.objeto || '',
          adesao,
          valorTotal,
          saldoCarona: adesao === 'COM' ? valorTotal * 2 : 0,
          vigenca: data.vigenca || '',
          itens,
          aditivos: aditivos ?? existingAta.aditivos ?? [],
        };
        setState((prev) => ({
          ...prev,
          atas: prev.atas.map((a) => (a.id === currentEditId ? updatedAta : a)),
        }));
        showToast('Ata e itens atualizados com sucesso.');
        if (uid) {
          const payload = sanitizeAtaPayload(updatedAta, uid);
          void updateSubDoc(uid, 'atas', String(currentEditId), {
            numero: payload.numero,
            orgao: payload.orgao,
            uf: payload.uf,
            empresa: payload.empresa,
            objeto: payload.objeto,
            adesao: payload.adesao,
            valorTotal: payload.valorTotal,
            saldoCarona: payload.saldoCarona,
            vigenca: payload.vigenca,
            itens: payload.itens,
            aditivos: payload.aditivos,
          }).catch(reportAsyncError);
        }
        return;
      }

      const newAta = {
        id: Date.now(),
        numero: data.numero,
        orgao: data.orgao,
        uf,
        empresa,
        objeto: data.objeto || '',
        adesao,
        valorTotal,
        saldoCarona: adesao === 'COM' ? valorTotal * 2 : 0,
        vigenca: data.vigenca || '',
        itens,
        aditivos: [],
      };
      triggerReward(40, 20, 'Ata cadastrada com sucesso', false, (prev) => ({
        ...prev,
        atas: [...prev.atas, newAta],
      }));
      if (uid) {
        const payload = sanitizeAtaPayload(newAta, uid);
        void createSubDoc(uid, 'atas', String(payload.id), payload).catch(
          reportAsyncError
        );
      }
      return;
    }

    if (type === 'empenho') {
      const valor = Number(data.valor || 0);
      const empresa = cleanFormEmpresa(data.empresa);
      const itensBaixa = extras?.empenhoItensBaixa || [];

      if (currentEditId) {
        const existingEmpenho = state.empenhos.find(
          (e) => e.id === currentEditId
        );
        if (!existingEmpenho) return;
        const updatedEmpenho = {
          ...existingEmpenho,
          ataId: data.ataId || '',
          tipo: (data.tipo === 'Dispensa' ? 'Dispensa' : 'Empenho') as
            | 'Empenho'
            | 'Dispensa',
          numero: data.numero,
          orgao: data.orgao,
          valor,
          prazo: data.prazo || '',
          dataVenda: data.dataVenda || existingEmpenho.dataVenda || fmtDate(0),
          empresa,
          attachments,
          itensBaixa,
        };
        setState((prev) => ({
          ...prev,
          empenhos: prev.empenhos.map((e) =>
            e.id === currentEditId ? updatedEmpenho : e
          ),
        }));
        showToast('Empenho/Dispensa atualizado.');
        if (uid) {
          const payload = sanitizeEmpenhoPayload(updatedEmpenho, uid);
          void updateSubDoc(uid, 'empenhos', String(currentEditId), {
            numero: payload.numero,
            tipo: payload.tipo,
            ataId: payload.ataId,
            orgao: payload.orgao,
            valor: payload.valor,
            prazo: payload.prazo,
            dataVenda: payload.dataVenda,
            empresa: payload.empresa,
            attachments: payload.attachments,
            itensBaixa: payload.itensBaixa,
          }).catch(reportAsyncError);
        }
        return;
      }

      const newEmpenho = {
        id: Date.now(),
        ataId: data.ataId || '',
        tipo: (data.tipo === 'Dispensa' ? 'Dispensa' : 'Empenho') as
          | 'Empenho'
          | 'Dispensa',
        numero: data.numero,
        orgao: data.orgao,
        valor,
        prazo: data.prazo || '',
        dataVenda: data.dataVenda || fmtDate(0),
        empresa,
        status: 'Recebido',
        attachments,
        itensBaixa,
      };
      triggerReward(40, 20, 'Processo salvo na esteira', false, (prev) => ({
        ...prev,
        empenhos: [...prev.empenhos, newEmpenho],
      }));
      if (uid) {
        const payload = sanitizeEmpenhoPayload(newEmpenho, uid);
        void createSubDoc(uid, 'empenhos', String(payload.id), payload).catch(
          reportAsyncError
        );
      }
      return;
    }

    if (type === 'contrato') {
      const empresa = cleanFormEmpresa(data.empresa);
      const newContrato = {
        id: Date.now(),
        tipo: (data.tipo === 'Aluguel' ? 'Aluguel' : 'Comodato') as
          | 'Comodato'
          | 'Aluguel',
        orgao: data.orgao,
        equipamento: data.equipamento,
        franquia: data.franquia || '',
        valorMensal: Number(data.valorMensal || 0),
        vencimento: data.vencimento || '',
        empresa,
      };
      triggerReward(40, 20, 'Contrato cadastrado', false, (prev) => ({
        ...prev,
        contratos: [...prev.contratos, newContrato],
      }));
      if (uid) {
        const payload = sanitizeContratoPayload(newContrato, uid);
        void createSubDoc(uid, 'contratos', String(payload.id), payload).catch(
          reportAsyncError
        );
      }
      return;
    }

    if (type === 'anexo') {
      const empresa = cleanFormEmpresa(data.empresa);
      const newAnexo = {
        id: Date.now(),
        nome: data.nome,
        categoria: data.categoria,
        validade: data.validade || '',
        link: data.link || '',
        empresa,
      };
      triggerReward(40, 20, 'Documento salvo no cofre', false, (prev) => ({
        ...prev,
        anexos: [...prev.anexos, newAnexo],
      }));
      if (uid) {
        const payload = sanitizeAnexoPayload(newAnexo, uid);
        void createSubDoc(uid, 'anexos', String(payload.id), payload).catch(
          reportAsyncError
        );
      }
    }
  };

  const handleAuthSuccess = (user: User, mode: 'login' | 'signup') => {
    navigateToTab('dashboard');
    const rawName =
      user.displayName || user.email?.split('@')[0] || 'Usuário';
    const firstName = rawName.split(' ')[0] || rawName;
    showToast(
      mode === 'signup'
        ? `Conta vinculada ao Firebase! Bem-vindo(a), ${firstName}.`
        : `Bem-vindo(a) de volta, ${firstName}.`
    );
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setWorkspaceMode('workspace');
      setWorkspaceState(createDefaultState());
      navigateToTab('home');
      showToast('Sessão encerrada com sucesso.');
    } catch {
      showToast('Não foi possível encerrar a sessão.');
    }
  };

  if (activeTab === 'home' || !firebaseUser) {
    return (
      <>
        <LandingView
          currentUser={firebaseUser}
          authReady={authReady}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onAuthSuccess={handleAuthSuccess}
          onContinueSession={() => navigateToTab('dashboard')}
        />
        {toastMsg && (
          <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-zinc-900 border border-orange-500/40 text-zinc-100 text-xs sm:text-sm font-semibold shadow-2xl max-w-md">
            {toastMsg}
          </div>
        )}
      </>
    );
  }

  if (!workspaceReady) {
    return (
      <div className="min-h-screen bg-[#09090b] text-zinc-100 flex items-center justify-center p-6">
        <div className="bg-[#121215] border border-zinc-800 rounded-xl px-6 py-5 flex items-center gap-3">
          <div className="w-4 h-4 rounded-full border-2 border-orange-500 border-t-transparent animate-spin" />
          <span className="text-sm font-semibold text-zinc-200">
            Sincronizando espaço de trabalho no Firebase...
          </span>
        </div>
      </div>
    );
  }

  const userDisplayName =
    firebaseUser.displayName ||
    firebaseUser.email?.split('@')[0] ||
    'Usuário';
  const activeNav =
    NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[1];
  const detailCard = detailCardId
    ? state.kanban.find((c) => c.id === detailCardId) || null
    : null;

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Brand Header */}
      <div className="px-5 py-5 border-b border-zinc-800/80 flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <PrintPressLogo className="w-10 h-10" />
          <div className="min-w-0">
            <h1 className="text-base font-extrabold italic tracking-tight text-zinc-50 leading-none truncate">
              PrintPress
            </h1>
            <p className="text-[10px] font-bold tracking-[0.14em] uppercase text-orange-400 mt-1 truncate">
              Soluções · Licitações
            </p>
          </div>
        </div>
        <button
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-zinc-400 hover:text-zinc-100"
          aria-label="Fechar menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const routeMeta = TAB_ROUTES[item.id];
          return (
            <a
              key={item.id}
              href={routeMeta.path}
              data-slug={routeMeta.slug}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                navigateToTab(item.id);
              }}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-orange-500/12 text-orange-300 border border-orange-500/25'
                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/70 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-orange-400' : 'text-zinc-500'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
            </a>
          );
        })}
      </nav>

      {/* User Session Footer inside Sidebar */}
      <div className="p-4 border-t border-zinc-800/80 bg-[#0d0d10]">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-zinc-200 truncate">
              {userDisplayName}
            </p>
            <p className="text-[11px] text-zinc-500 truncate">
              {firebaseUser.email}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            data-slug="sair"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-semibold text-zinc-300 hover:text-rose-300 transition-colors shrink-0 cursor-pointer"
            title="Sair da conta"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sair</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#0e0e11] border-r border-zinc-800/90 z-30">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-[#0e0e11] border-r border-zinc-800 h-full z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb left, concise utility actions right */}
        <header className="sticky top-0 z-20 h-16 bg-[#09090b]/90 backdrop-blur-md border-b border-zinc-800/90 px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300"
              aria-label="Abrir navegação"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <span className="text-zinc-500 hidden sm:inline">PrintPress</span>
              <span className="text-zinc-700 hidden sm:inline">/</span>
              <span className="font-semibold text-zinc-100 truncate">
                {activeNav.label}
              </span>
              <span className="hidden md:inline text-xs font-mono-num text-zinc-500">
                {buildRoutePath({
                  tab: activeTab,
                  modalType,
                  editId,
                  detailCardId,
                })}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleTheme}
              data-slug="alternar-tema"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#121215] hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title={
                theme === 'dark'
                  ? 'Mudar para Modo Claro'
                  : 'Mudar para Modo Escuro'
              }
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Modo Claro</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-zinc-400" />
                  <span className="hidden sm:inline">Modo Escuro</span>
                </>
              )}
            </button>

            <button
              onClick={handleToggleSound}
              data-slug="alternar-som"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#121215] hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Alternar efeitos sonoros"
            >
              {state.sound ? (
                <Volume2 className="w-3.5 h-3.5 text-orange-400" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-zinc-500" />
              )}
              <span className="hidden sm:inline">
                {state.sound ? 'Som ON' : 'Som OFF'}
              </span>
            </button>

            <button
              onClick={handleSwitchToWorkspace}
              data-slug="area-de-trabalho"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                workspaceMode === 'workspace'
                  ? 'bg-orange-500 text-zinc-950 border-orange-500'
                  : 'bg-[#121215] hover:bg-zinc-800 border-zinc-700 text-zinc-200'
              }`}
              title="Usar seus dados reais salvos na Área de Trabalho"
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>Área de Trabalho</span>
            </button>

            {workspaceMode === 'workspace' && (
              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                data-slug="zerar-area"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-xs font-semibold text-rose-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Limpar todos os dados da sua Área de Trabalho para começar do zero"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Zerar Área</span>
              </button>
            )}

            <button
              onClick={handleLoadDemo}
              data-slug="carregar-exemplo"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                workspaceMode === 'demo'
                  ? 'bg-emerald-500 text-zinc-950 border-emerald-500'
                  : 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/30 text-emerald-300'
              }`}
              title="Visualizar todas as abas preenchidas com dados de exemplo sem alterar sua Área de Trabalho"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Carregar Exemplo</span>
            </button>
          </div>
        </header>

        {/* Active View Canvas */}
        <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 lg:px-8 py-6">
          {workspaceMode === 'demo' && (
            <div className="mb-5 px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm text-emerald-200">
                <Eye className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  <strong className="font-bold text-emerald-100">
                    Modo Exemplo:
                  </strong>{' '}
                  todas as abas estão preenchidas para visualização. Sua{' '}
                  <strong className="font-semibold text-white">
                    Área de Trabalho
                  </strong>{' '}
                  real continua salva e intacta.
                </span>
              </div>
              <button
                type="button"
                onClick={handleSwitchToWorkspace}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-xs font-bold text-zinc-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Briefcase className="w-3.5 h-3.5" />
                Voltar para Área de Trabalho
              </button>
            </div>
          )}
          {activeTab === 'dashboard' && (
            <DashboardView
              state={state}
              deadlines={deadlines}
              onOpenModal={(type) => openExecutorModal('dashboard', type)}
              onToggleMission={handleToggleMission}
              onDeleteMission={(id) => handleDeleteItem('missions', id)}
              onNavigateTab={navigateToTab}
            />
          )}

          {activeTab === 'kanban' && (
            <KanbanView
              state={state}
              workspaceMode={workspaceMode}
              trelloStatus={trelloStatus}
              onSyncTrelloNow={() => void syncTrelloNow(false)}
              onOpenModal={(type, emp) =>
                openExecutorModal('kanban', type, null, emp)
              }
              onOpenCardDetail={(id) => openCardDetailRoute(id)}
              onQuickAddCard={handleQuickAddCard}
              onDeleteCol={handleDeleteKanbanCol}
              onDeleteCard={(id) => handleDeleteItem('kanban', id)}
              onMoveCard={handleMoveKanbanCard}
              onAdvanceCard={handleAdvanceKanbanCard}
            />
          )}

          {activeTab === 'agenda' && (
            <AgendaView
              deadlines={deadlines}
              onOpenModal={(type) => openExecutorModal('agenda', type)}
              onDeleteAgendaItem={(id) => handleDeleteItem('agenda', id)}
              onNavigateTab={navigateToTab}
            />
          )}

          {activeTab === 'atas' && (
            <AtasView
              state={state}
              onOpenModal={(type, id, emp) =>
                openExecutorModal('atas', type, id ?? null, emp)
              }
              onBaixaEmpenho={(ata) =>
                openExecutorModal('empenhos', 'empenho', null, ata.empresa, ata.id)
              }
              onDeleteAta={(id) => handleDeleteItem('atas', id)}
              onSaveAditivos={handleSaveAtaAditivos}
            />
          )}

          {activeTab === 'empenhos' && (
            <EmpenhosView
              state={state}
              onOpenModal={(type, id, emp) =>
                openExecutorModal('empenhos', type, id ?? null, emp)
              }
              onDeleteEmpenho={(id) => handleDeleteItem('empenhos', id)}
              onAdvanceEmpenho={handleAdvanceEmpenho}
              onDownloadAttachment={handleDownloadAttachment}
            />
          )}

          {activeTab === 'contratos' && (
            <ContratosView
              state={state}
              onOpenModal={(type, emp) =>
                openExecutorModal('contratos', type, null, emp)
              }
              onDeleteContrato={(id) => handleDeleteItem('contratos', id)}
            />
          )}

          {activeTab === 'pastas' && (
            <PastasIAView
              state={state}
              onUploadFiles={handleFolderUpload}
              onRemoveFolderFile={(id) => {
                setState((prev) => ({
                  ...prev,
                  folderFiles: prev.folderFiles.filter((f) => f.id !== id),
                }));
                const uid = activeFirestoreUid;
                if (uid) {
                  void deleteSubDoc(uid, 'folderFiles', String(id)).catch(
                    reportAsyncError
                  );
                }
              }}
            />
          )}

          {activeTab === 'anexos' && (
            <AnexosView
              state={state}
              onOpenModal={(type, emp) =>
                openExecutorModal('anexos', type, null, emp)
              }
              onDeleteAnexo={(id) => handleDeleteItem('anexos', id)}
            />
          )}

          {activeTab === 'propostas' && (
            <PropostasView
              state={state}
              onSaveProposta={handleSaveProposta}
              onDeleteProposta={(id) => handleDeleteItem('propostas', id)}
              onNotify={showToast}
            />
          )}
        </main>
      </div>

      {/* Entity Form Modal */}
      {modalType && (
        <EntityFormModal
          modalType={modalType}
          editId={editId}
          defaultEmpresa={modalDefaultEmpresa}
          defaultAtaId={modalDefaultAtaId}
          state={state}
          onClose={closeActiveOverlay}
          onSubmit={handleFormSubmit}
        />
      )}

      {/* Trello Card Detail Modal */}
      {detailCard && (
        <TrelloCardModal
          key={detailCard.id}
          card={detailCard}
          cols={state.kanbanCols}
          onClose={closeActiveOverlay}
          onToggleLabel={handleToggleCardLabel}
          onUpdateField={handleUpdateCardField}
          onAddChecklistItem={handleAddChecklistItem}
          onLoadDefaultChecklist={handleLoadDefaultChecklist}
          onToggleChecklistItem={handleToggleChecklistItem}
          onDeleteChecklistItem={handleDeleteChecklistItem}
          onAddComment={handleAddCardComment}
          onDeleteComment={handleDeleteCardComment}
          onMoveCard={handleMoveKanbanCard}
          onAttachFiles={handleAttachToCard}
          onDeleteAttachment={handleDeleteCardAttachment}
          onDownloadAttachment={(cardId, attIdx) =>
            handleDownloadAttachment('kanban', cardId, attIdx)
          }
          onOpenFullEdit={(cardId) =>
            openExecutorModal('kanban', 'kanban', cardId)
          }
          onDeleteCard={(cardId) => handleDeleteItem('kanban', cardId)}
        />
      )}

      {/* Workspace Reset Confirmation Modal */}
      {confirmResetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          onClick={() => {
            if (!isResettingWorkspace) setConfirmResetOpen(false);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#121215] border border-zinc-800 shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-400" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-zinc-100">
                  Zerar Área de Trabalho?
                </h2>
                <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                  Esta ação remove permanentemente todos os registros salvos na
                  sua <strong className="text-zinc-200">Área de Trabalho</strong>{' '}
                  no Firebase (Tarefas Diárias, Cartões do Trello, Agenda, Atas,
                  Empenhos, Contratos, Editais indexados e Cofre CNDs).
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-zinc-900/70 border border-zinc-800 px-3.5 py-2.5 text-[11px] text-zinc-400 leading-relaxed">
              As 4 colunas padrão do Trello serão mantidas vazias para você
              começar do zero. O botão{' '}
              <strong className="text-emerald-300">Carregar Exemplo</strong>{' '}
              continua funcionando normalmente sem alterar sua conta.
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isResettingWorkspace}
                onClick={() => setConfirmResetOpen(false)}
                className="px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-300 transition-colors disabled:opacity-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isResettingWorkspace}
                onClick={() => void handleConfirmResetWorkspace()}
                data-slug="confirmar-zerar-area"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white transition-colors disabled:opacity-60 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {isResettingWorkspace
                  ? 'Zerando Área de Trabalho...'
                  : 'Sim, zerar Área de Trabalho'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-zinc-900 border border-orange-500/40 text-zinc-100 text-xs sm:text-sm font-semibold shadow-2xl max-w-md">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
