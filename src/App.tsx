import { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  CalendarDays,
  Coins,
  FileCheck2,
  FolderSearch,
  Home,
  Kanban,
  LayoutDashboard,
  Menu,
  Printer,
  RotateCcw,
  ScrollText,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AppState,
  Attachment,
  EMPENHO_STEPS,
  LeadInfo,
  LEVEL_TITLES,
  ModalType,
  STORAGE_KEY,
  TabId,
} from './types';
import {
  buildDemoState,
  createDefaultState,
  extractFileText,
  getAllDeadlines,
  loadState,
  playDopamineSound,
  readFilesAsAttachments,
} from './utils';
import { PrintPressLogo } from './components/PrintPressLogo';
import { DashboardView } from './components/DashboardView';
import { KanbanView } from './components/KanbanView';
import { AgendaView } from './components/AgendaView';
import { AtasView } from './components/AtasView';
import { EmpenhosView } from './components/EmpenhosView';
import { ContratosView } from './components/ContratosView';
import { PastasIAView } from './components/PastasIAView';
import { AnexosView } from './components/AnexosView';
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

const LEAD_STORAGE_KEY = 'printpress_lead_v1';

function loadSavedLead(): LeadInfo | null {
  try {
    const raw = localStorage.getItem(LEAD_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as LeadInfo) : null;
  } catch {
    return null;
  }
}

const NAV_ITEMS: Array<{
  id: TabId;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'home', label: 'Página Inicial', icon: Home },
  { id: 'dashboard', label: 'Painel & Missões', icon: LayoutDashboard },
  { id: 'kanban', label: 'Quadro Trello', icon: Kanban },
  { id: 'agenda', label: 'Agenda & Prazos', icon: CalendarDays },
  { id: 'atas', label: 'Atas (ARP)', icon: ScrollText },
  { id: 'empenhos', label: 'Empenhos & Dispensas', icon: Sparkles },
  { id: 'contratos', label: 'Comodato & Aluguel', icon: Printer },
  { id: 'pastas', label: 'Pastas de Editais & IA', icon: FolderSearch },
  { id: 'anexos', label: 'Cofre & CNDs', icon: FileCheck2 },
];

export default function App() {
  const [lead, setLead] = useState<LeadInfo | null>(() => loadSavedLead());

  const initialRoute = useMemo(
    () =>
      parseLocationPath(
        window.location.pathname,
        loadSavedLead() ? 'dashboard' : 'home'
      ),
    []
  );

  const [state, setState] = useState<AppState>(() => loadState());
  const [activeTab, setActiveTab] = useState<TabId>(initialRoute.tab);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [modalType, setModalType] = useState<ModalType>(initialRoute.modalType);
  const [editId, setEditId] = useState<number | null>(initialRoute.editId);
  const [detailCardId, setDetailCardId] = useState<number | null>(
    initialRoute.detailCardId
  );

  const [toastMsg, setToastMsg] = useState<string | null>(null);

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

  useEffect(() => {
    if (window.location.pathname === '/' || window.location.pathname === '') {
      syncUrl(
        {
          tab: activeTab,
          modalType,
          editId,
          detailCardId,
        },
        true
      );
    }
    const handlePopState = () => {
      const parsed = parseLocationPath(
        window.location.pathname,
        loadSavedLead() ? 'dashboard' : 'home'
      );
      setActiveTab(parsed.tab);
      setModalType(parsed.modalType);
      setEditId(parsed.editId);
      setDetailCardId(parsed.detailCardId);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateToTab = (tab: TabId) => {
    setActiveTab(tab);
    setModalType('');
    setEditId(null);
    setDetailCardId(null);
    setMobileMenuOpen(false);
    syncUrl({ tab });
  };

  const openExecutorModal = (
    tab: TabId,
    type: ModalType,
    targetEditId: number | null = null
  ) => {
    setActiveTab(tab);
    setDetailCardId(null);
    setEditId(targetEditId);
    setModalType(type);
    syncUrl({ tab, modalType: type, editId: targetEditId });
  };

  const openCardDetailRoute = (cardId: number) => {
    setActiveTab('kanban');
    setModalType('');
    setEditId(null);
    setDetailCardId(cardId);
    syncUrl({ tab: 'kanban', detailCardId: cardId });
  };

  const closeActiveOverlay = () => {
    setModalType('');
    setEditId(null);
    setDetailCardId(null);
    syncUrl({ tab: activeTab });
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
  };

  useEffect(() => {
    if (!toastMsg) return;
    const timer = setTimeout(() => setToastMsg(null), 3600);
    return () => clearTimeout(timer);
  }, [toastMsg]);

  useEffect(() => {
    const toSave = {
      ...state,
      folderFiles: state.folderFiles.map((f) => ({
        ...f,
        text: f.text.slice(0, 15000),
      })),
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
    } catch {
      showToast(
        'Limite de armazenamento local atingido. Evite anexos muito pesados.'
      );
    }
  }, [state]);

  const deadlines = useMemo(() => getAllDeadlines(state), [state]);

  const level = Math.floor(state.xp / 500) + 1;
  const currentXP = state.xp % 500;
  const levelTitle =
    LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)];

  const triggerReward = (
    xpGain: number,
    coinGain: number,
    message: string,
    bigWin = false,
    updater?: (prev: AppState) => AppState
  ) => {
    setState((prev) => {
      const base = updater ? updater(prev) : prev;
      const oldLevel = Math.floor(base.xp / 500) + 1;
      const nextXp = base.xp + xpGain;
      const nextCoins = base.coins + coinGain;
      const newLevel = Math.floor(nextXp / 500) + 1;

      if (bigWin || newLevel > oldLevel) {
        playDopamineSound(base.sound, 'win');
        confetti({ particleCount: 90, spread: 70, origin: { y: 0.65 } });
      } else {
        playDopamineSound(base.sound, 'xp');
      }

      const levelBonus =
        newLevel > oldLevel ? ` · LEVEL UP! Nível ${newLevel}` : '';
      showToast(`${message} (+${xpGain} XP | +${coinGain} PrintCoins)${levelBonus}`);

      return {
        ...base,
        xp: nextXp,
        coins: nextCoins,
      };
    });
  };

  const handleToggleSound = () => {
    setState((prev) => {
      const nextSound = !prev.sound;
      showToast(
        nextSound ? 'Efeitos sonoros ativados.' : 'Efeitos sonoros silenciados.'
      );
      return { ...prev, sound: nextSound };
    });
  };

  const handleLoadDemo = () => {
    triggerReward(
      50,
      25,
      'Dados de exemplo carregados com sucesso',
      false,
      (prev) => buildDemoState(prev)
    );
  };

  const handleResetAll = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState(createDefaultState());
    showToast('Todos os dados foram zerados.');
  };

  const handleToggleMission = (id: number) => {
    const target = state.missions.find((m) => m.id === id);
    if (!target) return;
    const becomingDone = !target.done;
    if (becomingDone) {
      triggerReward(
        target.xp,
        target.coins,
        `Missão concluída: ${target.title}`,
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
  };

  const handleRedeemReward = (name: string, cost: number) => {
    if (state.coins < cost) {
      showToast(
        `Você precisa de ${cost} PrintCoins para resgatar "${name}".`
      );
      return;
    }
    setState((prev) => {
      playDopamineSound(prev.sound, 'win');
      confetti({ particleCount: 70, spread: 60, origin: { y: 0.7 } });
      return { ...prev, coins: prev.coins - cost };
    });
    showToast(`Recompensa resgatada: ${name}. Aproveite!`);
  };

  const handleDeleteItem = (
    collection:
      | 'missions'
      | 'kanban'
      | 'agenda'
      | 'atas'
      | 'empenhos'
      | 'contratos'
      | 'anexos',
    id: number
  ) => {
    setState((prev) => ({
      ...prev,
      [collection]: (prev[collection] as Array<{ id: number }>).filter(
        (item) => item.id !== id
      ),
    }));
    showToast('Item removido.');
  };

  // ==================== KANBAN ACTIONS ====================
  const handleQuickAddCard = (colId: string, title: string) => {
    const newId = Date.now();
    triggerReward(25, 10, `Cartão criado: ${title}`, false, (prev) => ({
      ...prev,
      kanban: [
        ...prev.kanban,
        {
          id: newId,
          title,
          desc: '',
          col: colId,
          priority: 'Média',
          labels: [],
          checklist: [],
          comments: [],
          due: '',
          attachments: [],
        },
      ],
    }));
    setDetailCardId(newId);
    syncUrl({ tab: 'kanban', detailCardId: newId });
  };

  const handleDeleteKanbanCol = (colId: string) => {
    setState((prev) => ({
      ...prev,
      kanbanCols: prev.kanbanCols.filter((c) => c.id !== colId),
      kanban: prev.kanban.map((card) =>
        card.col === colId ? { ...card, col: 'backlog' } : card
      ),
    }));
    showToast('Lista removida (cartões movidos para a primeira coluna).');
  };

  const handleMoveKanbanCard = (cardId: number, targetCol: string) => {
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
    setState((prev) => ({
      ...prev,
      kanban: prev.kanban.map((c) => {
        if (c.id !== cardId) return c;
        const current = c.labels || [];
        const next = current.includes(labelId)
          ? current.filter((l) => l !== labelId)
          : [...current, labelId];
        return { ...c, labels: next };
      }),
    }));
  };

  const handleUpdateCardField = (
    cardId: number,
    field: 'title' | 'desc' | 'due' | 'priority',
    value: string
  ) => {
    setState((prev) => ({
      ...prev,
      kanban: prev.kanban.map((c) =>
        c.id === cardId ? { ...c, [field]: value } : c
      ),
    }));
  };

  const handleAddChecklistItem = (cardId: number, text: string) => {
    setState((prev) => ({
      ...prev,
      kanban: prev.kanban.map((c) =>
        c.id === cardId
          ? {
              ...c,
              checklist: [
                ...(c.checklist || []),
                { id: Date.now(), text, done: false },
              ],
            }
          : c
      ),
    }));
  };

  const handleLoadDefaultChecklist = (cardId: number) => {
    const base = Date.now();
    setState((prev) => ({
      ...prev,
      kanban: prev.kanban.map((c) =>
        c.id === cardId
          ? {
              ...c,
              checklist: [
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
              ],
            }
          : c
      ),
    }));
    showToast('Checklist padrão de pregão aplicado.');
  };

  const handleToggleChecklistItem = (cardId: number, itemId: number) => {
    const card = state.kanban.find((c) => c.id === cardId);
    const item = card?.checklist?.find((i) => i.id === itemId);
    if (!item) return;
    const becomingDone = !item.done;

    if (becomingDone) {
      triggerReward(15, 5, `Item concluído: ${item.text}`, false, (prev) => ({
        ...prev,
        kanban: prev.kanban.map((c) =>
          c.id === cardId
            ? {
                ...c,
                checklist: (c.checklist || []).map((i) =>
                  i.id === itemId ? { ...i, done: true } : i
                ),
              }
            : c
        ),
      }));
    } else {
      setState((prev) => ({
        ...prev,
        kanban: prev.kanban.map((c) =>
          c.id === cardId
            ? {
                ...c,
                checklist: (c.checklist || []).map((i) =>
                  i.id === itemId ? { ...i, done: false } : i
                ),
              }
            : c
        ),
      }));
    }
  };

  const handleDeleteChecklistItem = (cardId: number, itemId: number) => {
    setState((prev) => ({
      ...prev,
      kanban: prev.kanban.map((c) =>
        c.id === cardId
          ? {
              ...c,
              checklist: (c.checklist || []).filter((i) => i.id !== itemId),
            }
          : c
      ),
    }));
  };

  const handleAddCardComment = (cardId: number, text: string) => {
    const now = new Date().toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    });
    setState((prev) => ({
      ...prev,
      kanban: prev.kanban.map((c) =>
        c.id === cardId
          ? {
              ...c,
              comments: [
                { id: Date.now(), text, date: `Hoje, ${now}` },
                ...(c.comments || []),
              ],
            }
          : c
      ),
    }));
  };

  const handleDeleteCardComment = (cardId: number, commentId: number) => {
    setState((prev) => ({
      ...prev,
      kanban: prev.kanban.map((c) =>
        c.id === cardId
          ? {
              ...c,
              comments: (c.comments || []).filter((cm) => cm.id !== commentId),
            }
          : c
      ),
    }));
  };

  const handleAttachToCard = async (cardId: number, files: FileList | null) => {
    const added = await readFilesAsAttachments(files);
    if (!added.length) return;
    setState((prev) => ({
      ...prev,
      kanban: prev.kanban.map((c) =>
        c.id === cardId
          ? { ...c, attachments: [...(c.attachments || []), ...added] }
          : c
      ),
    }));
    showToast(`${added.length} anexo(s) adicionado(s) ao cartão.`);
  };

  const handleDeleteCardAttachment = (cardId: number, attIdx: number) => {
    setState((prev) => ({
      ...prev,
      kanban: prev.kanban.map((c) =>
        c.id === cardId
          ? {
              ...c,
              attachments: (c.attachments || []).filter((_, i) => i !== attIdx),
            }
          : c
      ),
    }));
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
    } else {
      showToast(
        `Anexo registrado: ${att.name} (arquivo maior que 2,5MB salvo apenas como referência).`
      );
    }
  };

  // ==================== EMPENHO STEP ====================
  const handleAdvanceEmpenho = (id: number) => {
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
    }
  };

  // ==================== FOLDER UPLOAD ====================
  const handleFolderUpload = async (fileList: FileList | null) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    showToast(`Indexando ${files.length} arquivo(s)...`);

    const parsedFiles = await Promise.all(
      files.map(async (file) => {
        const relPath =
          (file as File & { webkitRelativePath?: string }).webkitRelativePath ||
          file.name;
        const text = await extractFileText(file);
        return {
          id: Date.now() + Math.random(),
          name: file.name,
          path: relPath,
          folder: relPath.includes('/')
            ? relPath.split('/').slice(0, -1).join('/')
            : 'Raiz',
          text,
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
  };

  // ==================== MODAL SUBMIT ====================
  const handleFormSubmit = (
    type: ModalType,
    data: Record<string, string>,
    attachments: Attachment[],
    currentEditId: number | null,
    kanbanExtras?: KanbanFormExtras
  ) => {
    setModalType('');
    setEditId(null);
    syncUrl({ tab: activeTab });

    if (type === 'kanban-col') {
      setState((prev) => ({
        ...prev,
        kanbanCols: [
          ...prev.kanbanCols,
          { id: 'col_' + Date.now(), title: data.title },
        ],
      }));
      showToast(`Lista "${data.title}" criada no Trello.`);
      return;
    }

    if (type === 'missao') {
      triggerReward(40, 20, 'Missão adicionada ao escritório', false, (prev) => ({
        ...prev,
        missions: [
          ...prev.missions,
          {
            id: Date.now(),
            title: data.title,
            xp: Number(data.xp || 50),
            coins: Number(data.coins || 20),
            done: false,
          },
        ],
      }));
      return;
    }

    if (type === 'kanban') {
      if (currentEditId) {
        setState((prev) => ({
          ...prev,
          kanban: prev.kanban.map((k) =>
            k.id === currentEditId
              ? {
                  ...k,
                  title: data.title,
                  desc: data.desc || '',
                  col: data.col,
                  priority: data.priority,
                  due: data.due || '',
                  labels: kanbanExtras ? kanbanExtras.labels : k.labels,
                  checklist: kanbanExtras
                    ? kanbanExtras.checklist
                    : k.checklist,
                  comments: kanbanExtras ? kanbanExtras.comments : k.comments,
                  attachments,
                }
              : k
          ),
        }));
        showToast('Cartão atualizado com sucesso.');
        return;
      }

      const nextLabels =
        kanbanExtras && kanbanExtras.labels.length > 0
          ? kanbanExtras.labels
          : data.priority === 'Urgente'
          ? ['urgente']
          : [];

      triggerReward(40, 20, 'Cartão adicionado ao Trello', false, (prev) => ({
        ...prev,
        kanban: [
          ...prev.kanban,
          {
            id: Date.now(),
            title: data.title,
            desc: data.desc || '',
            col: data.col || 'backlog',
            priority: data.priority || 'Média',
            labels: nextLabels,
            checklist: kanbanExtras ? kanbanExtras.checklist : [],
            comments: kanbanExtras ? kanbanExtras.comments : [],
            due: data.due || '',
            attachments,
          },
        ],
      }));
      return;
    }

    if (type === 'agenda') {
      triggerReward(40, 20, 'Compromisso agendado', false, (prev) => ({
        ...prev,
        agenda: [
          ...prev.agenda,
          {
            id: Date.now(),
            title: data.title,
            date: data.date,
            time: data.time || '09:00',
            category: data.category || 'Disputa',
          },
        ],
      }));
      return;
    }

    if (type === 'ata') {
      const valorTotal = Number(data.valorTotal || 0);
      const adesao = (data.adesao === 'SEM' ? 'SEM' : 'COM') as 'COM' | 'SEM';
      triggerReward(40, 20, 'Ata cadastrada com sucesso', false, (prev) => ({
        ...prev,
        atas: [
          ...prev.atas,
          {
            id: Date.now(),
            numero: data.numero,
            orgao: data.orgao,
            objeto: data.objeto,
            adesao,
            valorTotal,
            saldoCarona: adesao === 'COM' ? valorTotal * 2 : 0,
            vigenca: data.vigenca || '',
          },
        ],
      }));
      return;
    }

    if (type === 'empenho') {
      const valor = Number(data.valor || 0);
      if (currentEditId) {
        setState((prev) => ({
          ...prev,
          empenhos: prev.empenhos.map((e) =>
            e.id === currentEditId
              ? {
                  ...e,
                  ataId: data.ataId || '',
                  tipo: (data.tipo === 'Dispensa' ? 'Dispensa' : 'Empenho') as
                    | 'Empenho'
                    | 'Dispensa',
                  numero: data.numero,
                  orgao: data.orgao,
                  valor,
                  prazo: data.prazo || '',
                  attachments,
                }
              : e
          ),
        }));
        showToast('Empenho/Dispensa atualizado.');
        return;
      }

      triggerReward(40, 20, 'Processo salvo na esteira', false, (prev) => ({
        ...prev,
        empenhos: [
          ...prev.empenhos,
          {
            id: Date.now(),
            ataId: data.ataId || '',
            tipo: (data.tipo === 'Dispensa' ? 'Dispensa' : 'Empenho') as
              | 'Empenho'
              | 'Dispensa',
            numero: data.numero,
            orgao: data.orgao,
            valor,
            prazo: data.prazo || '',
            status: 'Recebido',
            attachments,
          },
        ],
      }));
      return;
    }

    if (type === 'contrato') {
      triggerReward(40, 20, 'Contrato cadastrado', false, (prev) => ({
        ...prev,
        contratos: [
          ...prev.contratos,
          {
            id: Date.now(),
            tipo: (data.tipo === 'Aluguel' ? 'Aluguel' : 'Comodato') as
              | 'Comodato'
              | 'Aluguel',
            orgao: data.orgao,
            equipamento: data.equipamento,
            franquia: data.franquia || '',
            valorMensal: Number(data.valorMensal || 0),
            vencimento: data.vencimento || '',
          },
        ],
      }));
      return;
    }

    if (type === 'anexo') {
      triggerReward(40, 20, 'Documento salvo no cofre', false, (prev) => ({
        ...prev,
        anexos: [
          ...prev.anexos,
          {
            id: Date.now(),
            nome: data.nome,
            categoria: data.categoria,
            validade: data.validade || '',
            link: data.link || '',
          },
        ],
      }));
    }
  };

  const handleLeadSubmit = (newLead: LeadInfo) => {
    try {
      localStorage.setItem(LEAD_STORAGE_KEY, JSON.stringify(newLead));
    } catch {
      // ignore storage failure
    }
    setLead(newLead);
    navigateToTab('dashboard');
    const firstName = newLead.name.split(' ')[0] || newLead.name;
    showToast(`Bem-vindo(a), ${firstName}. Acesso liberado ao painel!`);
  };

  if (activeTab === 'home') {
    return (
      <>
        <LandingView existingLead={lead} onSubmitLead={handleLeadSubmit} />
        {toastMsg && (
          <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-zinc-900 border border-orange-500/40 text-zinc-100 text-xs sm:text-sm font-semibold shadow-2xl">
            {toastMsg}
          </div>
        )}
      </>
    );
  }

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

      {/* Gamification Progress Footer inside Sidebar */}
      <div className="p-4 border-t border-zinc-800/80 bg-[#0d0d10]">
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="font-bold text-zinc-100">Nível {level}</span>
          <span className="inline-flex items-center gap-1 font-mono-num font-bold text-amber-300">
            <Coins className="w-3.5 h-3.5 text-amber-400" />
            {state.coins}
          </span>
        </div>
        <p className="text-[11px] text-zinc-400 mb-2 truncate">{levelTitle}</p>
        <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
          <div
            className="h-full xp-shimmer rounded-full transition-all duration-500"
            style={{ width: `${(currentXP / 500) * 100}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] text-zinc-500 mt-1.5 font-mono-num">
          <span>{currentXP} / 500 XP</span>
          <span>PrintCoins</span>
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
              onClick={handleLoadDemo}
              data-slug="carregar-exemplo"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Carregar Exemplo</span>
            </button>

            <button
              onClick={handleResetAll}
              data-slug="zerar-tudo"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Zerar Tudo</span>
            </button>
          </div>
        </header>

        {/* Active View Canvas */}
        <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 lg:px-8 py-6">
          {activeTab === 'dashboard' && (
            <DashboardView
              state={state}
              deadlines={deadlines}
              onOpenModal={(type) => openExecutorModal('dashboard', type)}
              onToggleMission={handleToggleMission}
              onDeleteMission={(id) => handleDeleteItem('missions', id)}
              onRedeemReward={handleRedeemReward}
            />
          )}

          {activeTab === 'kanban' && (
            <KanbanView
              state={state}
              onOpenModal={(type) => openExecutorModal('kanban', type)}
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
            />
          )}

          {activeTab === 'atas' && (
            <AtasView
              state={state}
              onOpenModal={(type) => openExecutorModal('atas', type)}
              onDeleteAta={(id) => handleDeleteItem('atas', id)}
            />
          )}

          {activeTab === 'empenhos' && (
            <EmpenhosView
              state={state}
              onOpenModal={(type, id) =>
                openExecutorModal('empenhos', type, id ?? null)
              }
              onDeleteEmpenho={(id) => handleDeleteItem('empenhos', id)}
              onAdvanceEmpenho={handleAdvanceEmpenho}
              onDownloadAttachment={handleDownloadAttachment}
            />
          )}

          {activeTab === 'contratos' && (
            <ContratosView
              state={state}
              onOpenModal={(type) => openExecutorModal('contratos', type)}
              onDeleteContrato={(id) => handleDeleteItem('contratos', id)}
            />
          )}

          {activeTab === 'pastas' && (
            <PastasIAView
              state={state}
              onUploadFiles={handleFolderUpload}
              onRemoveFolderFile={(id) =>
                setState((prev) => ({
                  ...prev,
                  folderFiles: prev.folderFiles.filter((f) => f.id !== id),
                }))
              }
            />
          )}

          {activeTab === 'anexos' && (
            <AnexosView
              state={state}
              onOpenModal={(type) => openExecutorModal('anexos', type)}
              onDeleteAnexo={(id) => handleDeleteItem('anexos', id)}
            />
          )}
        </main>
      </div>

      {/* Entity Form Modal */}
      {modalType && (
        <EntityFormModal
          modalType={modalType}
          editId={editId}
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

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-zinc-900 border border-orange-500/40 text-zinc-100 text-xs sm:text-sm font-semibold shadow-2xl">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
