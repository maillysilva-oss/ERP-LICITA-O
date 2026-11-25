import { auth } from '../firebase';
import {
  Attachment,
  EmpresaId,
  KanbanCard,
  KanbanCol,
} from '../types';

export interface TrelloStatusState {
  configured: boolean;
  connected: boolean;
  boardId?: string;
  boardName?: string;
  boardUrl?: string;
  listsCount?: number;
  missing?: string[];
  error?: string;
  syncing?: boolean;
  lastSyncedAt?: string;
}

interface TrelloRemoteList {
  id: string;
  name: string;
  pos: number;
}

interface TrelloRemoteCard {
  id: string;
  name: string;
  desc: string;
  idList: string;
  due: string;
  dateLastActivity: string;
  shortUrl: string;
  labelNames: string[];
  checklist: Array<{ text: string; done: boolean }>;
  comments: Array<{ text: string; date: string }>;
  attachments: Array<{ name: string; size: string; url?: string }>;
}

interface PullResponse extends TrelloStatusState {
  lists?: TrelloRemoteList[];
  cards?: TrelloRemoteCard[];
}

export async function callTrelloApi<T = Record<string, unknown>>(
  body: Record<string, unknown>
): Promise<T | null> {
  const user = auth.currentUser;
  if (!user) return null;

  const idToken = await user.getIdToken();
  const res = await fetch('/api/trello', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify(body),
  });

  const json = (await res.json().catch(() => null)) as T | null;
  if (!res.ok && !json) {
    throw new Error(`Erro HTTP ${res.status} na integração Trello.`);
  }
  return json;
}

export async function fetchTrelloStatus(): Promise<TrelloStatusState | null> {
  return callTrelloApi<TrelloStatusState>({ action: 'status' });
}

const TRELLO_NAME_TO_LOCAL_LABEL: Record<string, string> = {
  urgente: 'urgente',
  'edital analisado': 'edital',
  'cotação ok': 'cotacao',
  'cotacao ok': 'cotacao',
  'docs / cnds': 'habilitacao',
  'adesão / carona': 'carona',
  'adesao / carona': 'carona',
};

function mapTrelloLabelNamesToLocal(labelNames: string[]): {
  labels: string[];
  empresa?: EmpresaId;
} {
  const labels: string[] = [];
  let empresa: EmpresaId | undefined;

  labelNames.forEach((raw) => {
    const norm = raw.trim().toLowerCase();
    if (!norm) return;
    if (norm.includes('ag com') || norm === 'ag') {
      empresa = 'ag_comercio';
      return;
    }
    if (norm.includes('print band') || norm.includes('printpress')) {
      empresa = 'print_band';
      return;
    }
    const localId = TRELLO_NAME_TO_LOCAL_LABEL[norm];
    if (localId && !labels.includes(localId)) {
      labels.push(localId);
    }
  });

  return { labels, empresa };
}

function normalizeColTitle(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function mergeAttachmentsFromTrello(
  remote: Array<{ name: string; size: string; url?: string }>,
  existing: Attachment[] = [],
  baseId: number
): Attachment[] {
  const localWithDataUrl = existing.filter((a) => Boolean(a.dataUrl));
  const remoteMapped: Attachment[] = remote.slice(0, 10).map((att, idx) => {
    const localMatch = existing.find(
      (e) => e.name.trim().toLowerCase() === att.name.trim().toLowerCase()
    );
    return {
      id: localMatch?.id || baseId + idx + 1,
      name: att.name,
      size: att.size || localMatch?.size || 'Trello',
      dataUrl: localMatch?.dataUrl || null,
      url: att.url,
    };
  });

  const remoteNames = new Set(
    remoteMapped.map((a) => a.name.trim().toLowerCase())
  );
  const preservedLocalOnly = localWithDataUrl.filter(
    (a) => !remoteNames.has(a.name.trim().toLowerCase())
  );

  return [...remoteMapped, ...preservedLocalOnly].slice(0, 10);
}

export interface ReconcileTrelloResult {
  status: TrelloStatusState;
  nextCols: KanbanCol[];
  colsToCreate: Array<{ col: KanbanCol; order: number }>;
  colsToUpdate: Array<{ col: KanbanCol; order: number }>;
  colsToDeleteIds: string[];
  cardsToCreate: KanbanCard[];
  cardsToUpdate: KanbanCard[];
  cardIdsToDelete: number[];
  localCardsToPush: Array<{ card: KanbanCard; trelloListId: string }>;
  changed: boolean;
}

export async function reconcileWithTrello(
  currentCols: KanbanCol[],
  currentCards: KanbanCard[]
): Promise<ReconcileTrelloResult | null> {
  const pull = await callTrelloApi<PullResponse>({ action: 'pull' });
  if (!pull) return null;

  const baseStatus: TrelloStatusState = {
    configured: Boolean(pull.configured),
    connected: Boolean(pull.connected),
    boardId: pull.boardId,
    boardName: pull.boardName,
    boardUrl: pull.boardUrl,
    listsCount: pull.lists?.length,
    missing: pull.missing,
    error: pull.error,
    lastSyncedAt: new Date().toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
  };

  if (!pull.connected || !pull.lists || !pull.cards) {
    return {
      status: baseStatus,
      nextCols: currentCols,
      colsToCreate: [],
      colsToUpdate: [],
      colsToDeleteIds: [],
      cardsToCreate: [],
      cardsToUpdate: [],
      cardIdsToDelete: [],
      localCardsToPush: [],
      changed: false,
    };
  }

  let nextCols = currentCols.map((c) => ({ ...c }));
  const colsToCreate: Array<{ col: KanbanCol; order: number }> = [];
  const colsToUpdate: Array<{ col: KanbanCol; order: number }> = [];
  const colsToDeleteIds: string[] = [];
  let changed = false;

  const remoteListIds = new Set(pull.lists.map((l) => l.id));

  // 1. Remove imported Trello columns that were archived in Trello (only if empty or cards migrated)
  const fallbackColId =
    nextCols.find((c) => !c.id.startsWith('tr_') || remoteListIds.has(c.trelloListId || ''))?.id ||
    'backlog';

  nextCols = nextCols.filter((col) => {
    if (col.id.startsWith('tr_') && col.trelloListId && !remoteListIds.has(col.trelloListId)) {
      colsToDeleteIds.push(col.id);
      changed = true;
      return false;
    }
    return true;
  });

  // 2. Link or create columns from Trello lists
  pull.lists.forEach((remoteList, idx) => {
    const byId = nextCols.find((c) => c.trelloListId === remoteList.id);
    if (byId) {
      if (byId.title !== remoteList.name) {
        byId.title = remoteList.name;
        colsToUpdate.push({ col: { ...byId }, order: idx });
        changed = true;
      }
      return;
    }

    const byName = nextCols.find(
      (c) => !c.trelloListId && normalizeColTitle(c.title) === normalizeColTitle(remoteList.name)
    );
    if (byName) {
      byName.trelloListId = remoteList.id;
      byName.title = remoteList.name;
      colsToUpdate.push({
        col: { ...byName },
        order: nextCols.findIndex((x) => x.id === byName.id),
      });
      changed = true;
      return;
    }

    const importedCol: KanbanCol = {
      id: `tr_${remoteList.id}`,
      title: remoteList.name,
      trelloListId: remoteList.id,
    };
    nextCols.push(importedCol);
    colsToCreate.push({ col: importedCol, order: nextCols.length - 1 });
    changed = true;
  });

  // 3. Ensure any local column that actually holds unpushed cards has a corresponding list on Trello
  for (let i = 0; i < nextCols.length; i++) {
    const col = nextCols[i];
    if (col.trelloListId) continue;
    const hasCards = currentCards.some((card) => card.col === col.id);
    if (!hasCards) continue;

    const createdList = await callTrelloApi<{
      ok?: boolean;
      trelloListId?: string;
    }>({
      action: 'upsertList',
      title: col.title,
    });
    if (createdList?.trelloListId) {
      col.trelloListId = createdList.trelloListId;
      colsToUpdate.push({ col: { ...col }, order: i });
      changed = true;
    }
  }

  const trelloListToLocalCol = new Map<string, string>();
  nextCols.forEach((col) => {
    if (col.trelloListId) {
      trelloListToLocalCol.set(col.trelloListId, col.id);
    }
  });

  // 4. Reconcile Cards
  const cardsToCreate: KanbanCard[] = [];
  const cardsToUpdate: KanbanCard[] = [];
  const cardIdsToDelete: number[] = [];
  const localCardsToPush: Array<{ card: KanbanCard; trelloListId: string }> = [];

  const remoteCardIds = new Set(pull.cards.map((c) => c.id));
  let idCursor = Math.max(
    Date.now(),
    ...currentCards.map((c) => Number(c.id) || 0)
  );
  const nextUniqueId = () => {
    idCursor += 1;
    return idCursor;
  };

  for (const rc of pull.cards) {
    const targetColId = trelloListToLocalCol.get(rc.idList) || fallbackColId;
    const mapped = mapTrelloLabelNamesToLocal(rc.labelNames || []);
    const existingLocal = currentCards.find((c) => c.trelloCardId === rc.id);

    if (!existingLocal) {
      const cardId = nextUniqueId();
      const newCard: KanbanCard = {
        id: cardId,
        title: rc.name,
        desc: rc.desc || '',
        col: targetColId,
        priority: mapped.labels.includes('urgente') ? 'Urgente' : 'Média',
        labels: mapped.labels,
        checklist: (rc.checklist || []).map((it, idx) => ({
          id: cardId * 100 + idx + 1,
          text: it.text,
          done: it.done,
        })),
        comments: (rc.comments || []).map((cm, idx) => ({
          id: cardId * 100 + 50 + idx + 1,
          text: cm.text,
          date: cm.date,
        })),
        due: rc.due || '',
        empresa: mapped.empresa || 'print_band',
        trelloCardId: rc.id,
        trelloUrl: rc.shortUrl || '',
        trelloLastSync: rc.dateLastActivity || new Date().toISOString(),
        attachments: mergeAttachmentsFromTrello(rc.attachments || [], [], cardId * 10),
      };
      cardsToCreate.push(newCard);
      changed = true;
      continue;
    }

    const remoteActivity = rc.dateLastActivity || '';
    const needsSync =
      existingLocal.trelloLastSync !== remoteActivity ||
      existingLocal.col !== targetColId ||
      existingLocal.title !== rc.name ||
      (existingLocal.desc || '') !== (rc.desc || '') ||
      (existingLocal.due || '') !== (rc.due || '') ||
      (existingLocal.trelloUrl || '') !== (rc.shortUrl || '');

    if (needsSync) {
      const baseItemSeed = Date.now();
      const updated: KanbanCard = {
        ...existingLocal,
        title: rc.name,
        desc: rc.desc || '',
        col: targetColId,
        due: rc.due || '',
        labels: mapped.labels,
        priority: mapped.labels.includes('urgente')
          ? 'Urgente'
          : existingLocal.priority === 'Urgente'
          ? 'Média'
          : existingLocal.priority,
        empresa: mapped.empresa || existingLocal.empresa || 'print_band',
        checklist: (rc.checklist || []).map((it, idx) => {
          const prevItem = (existingLocal.checklist || []).find(
            (p) => p.text.trim() === it.text.trim()
          );
          return {
            id: prevItem?.id || baseItemSeed + idx + 1,
            text: it.text,
            done: it.done,
          };
        }),
        comments: (rc.comments || []).map((cm, idx) => {
          const prevCm = (existingLocal.comments || []).find(
            (p) => p.text.trim() === cm.text.trim()
          );
          return {
            id: prevCm?.id || baseItemSeed + 100 + idx + 1,
            text: cm.text,
            date: cm.date,
          };
        }),
        attachments: mergeAttachmentsFromTrello(
          rc.attachments || [],
          existingLocal.attachments || [],
          baseItemSeed + 200
        ),
        trelloCardId: rc.id,
        trelloUrl: rc.shortUrl || existingLocal.trelloUrl || '',
        trelloLastSync: remoteActivity || new Date().toISOString(),
      };
      cardsToUpdate.push(updated);
      changed = true;
    }
  }

  for (const localCard of currentCards) {
    if (localCard.trelloCardId) {
      if (!remoteCardIds.has(localCard.trelloCardId)) {
        cardIdsToDelete.push(localCard.id);
        changed = true;
      }
      continue;
    }

    const colObj = nextCols.find((c) => c.id === localCard.col);
    if (colObj?.trelloListId) {
      localCardsToPush.push({
        card: localCard,
        trelloListId: colObj.trelloListId,
      });
    }
  }

  return {
    status: baseStatus,
    nextCols,
    colsToCreate,
    colsToUpdate,
    colsToDeleteIds,
    cardsToCreate,
    cardsToUpdate,
    cardIdsToDelete,
    localCardsToPush,
    changed,
  };
}
