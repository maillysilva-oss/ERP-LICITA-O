import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AgendaItem,
  AnexoItem,
  AppState,
  AtaARP,
  Attachment,
  ContratoItem,
  DEFAULT_KANBAN_COLS,
  EmpenhoItem,
  EmpresaId,
  FolderFile,
  KanbanCard,
  KanbanCol,
  Mission,
} from '../types';

function cleanEmpresa(val: unknown): EmpresaId {
  return val === 'ag_comercio' ? 'ag_comercio' : 'print_band';
}

function readEmpresa(val: unknown): EmpresaId | undefined {
  return val === 'ag_comercio' || val === 'print_band' ? val : undefined;
}

function cleanStr(val: unknown, max: number, fallback = ''): string {
  return String(val ?? fallback).slice(0, max);
}

function cleanInt(val: unknown, fallback = 1): number {
  const n = Math.floor(Number(val));
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function cleanNonNegNumber(val: unknown): number {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function sanitizeAttachments(atts?: Attachment[]): Attachment[] {
  return (atts || []).slice(0, 10).map((a, idx) => ({
    id: cleanInt(a.id, Date.now() + idx + 1),
    name: cleanStr(a.name, 255, 'anexo'),
    size: cleanStr(a.size, 40, ''),
    dataUrl:
      typeof a.dataUrl === 'string' && a.dataUrl.length <= 80000
        ? a.dataUrl
        : null,
    ...(typeof a.url === 'string' && /^https?:\/\//i.test(a.url)
      ? { url: a.url.slice(0, 300) }
      : {}),
  }));
}

export function sanitizeMissionPayload(m: Mission, uid: string) {
  return {
    id: cleanInt(m.id, Date.now()),
    ownerId: uid,
    title: cleanStr(m.title, 300, 'Missão'),
    xp: Math.min(100000, Math.max(0, Math.floor(Number(m.xp || 0)))),
    coins: Math.min(100000, Math.max(0, Math.floor(Number(m.coins || 0)))),
    done: Boolean(m.done),
  };
}

export function sanitizeKanbanColPayload(
  col: KanbanCol,
  order: number,
  uid: string
) {
  const safeId = cleanStr(col.id, 64, 'col').replace(/[^a-zA-Z0-9_-]/g, '_');
  return {
    id: safeId,
    ownerId: uid,
    title: cleanStr(col.title, 120, 'Coluna'),
    order: Math.min(1000, Math.max(0, Math.floor(order))),
    ...(col.trelloListId
      ? { trelloListId: cleanStr(col.trelloListId, 64) }
      : {}),
  };
}

export function sanitizeKanbanCardPayload(card: KanbanCard, uid: string) {
  return {
    id: cleanInt(card.id, Date.now()),
    ownerId: uid,
    title: cleanStr(card.title, 240, 'Cartão sem título'),
    desc: cleanStr(card.desc, 5000, ''),
    col: cleanStr(card.col, 64, 'backlog'),
    priority: cleanStr(card.priority, 40, 'Média'),
    labels: (card.labels || [])
      .slice(0, 10)
      .map((l) => cleanStr(l, 40))
      .filter(Boolean),
    checklist: (card.checklist || []).slice(0, 50).map((item, idx) => ({
      id: cleanInt(item.id, Date.now() + idx + 1),
      text: cleanStr(item.text, 500, ''),
      done: Boolean(item.done),
    })),
    comments: (card.comments || []).slice(0, 50).map((cm, idx) => ({
      id: cleanInt(cm.id, Date.now() + idx + 1),
      text: cleanStr(cm.text, 1000, ''),
      date: cleanStr(cm.date, 60, ''),
    })),
    due: cleanStr(card.due, 32, ''),
    empresa: cleanEmpresa(card.empresa),
    ...(card.trelloCardId
      ? { trelloCardId: cleanStr(card.trelloCardId, 64) }
      : {}),
    ...(card.trelloUrl ? { trelloUrl: cleanStr(card.trelloUrl, 300) } : {}),
    ...(card.trelloLastSync
      ? { trelloLastSync: cleanStr(card.trelloLastSync, 40) }
      : {}),
    attachments: sanitizeAttachments(card.attachments),
  };
}

export function sanitizeAgendaPayload(item: AgendaItem, uid: string) {
  return {
    id: cleanInt(item.id, Date.now()),
    ownerId: uid,
    title: cleanStr(item.title, 240, 'Compromisso'),
    date: cleanStr(item.date, 32, ''),
    time: cleanStr(item.time, 16, ''),
    category: cleanStr(item.category, 60, 'Agenda'),
    notes: cleanStr(item.notes, 1000, ''),
  };
}

export function sanitizeAtaPayload(item: AtaARP, uid: string) {
  return {
    id: cleanInt(item.id, Date.now()),
    ownerId: uid,
    numero: cleanStr(item.numero, 100, 'ARP'),
    orgao: cleanStr(item.orgao, 200, 'Órgão'),
    uf: cleanStr(item.uf, 2, '').toUpperCase(),
    empresa: cleanEmpresa(item.empresa),
    objeto: cleanStr(item.objeto, 500, ''),
    adesao: item.adesao === 'SEM' ? 'SEM' : 'COM',
    valorTotal: cleanNonNegNumber(item.valorTotal),
    saldoCarona: cleanNonNegNumber(item.saldoCarona),
    vigenca: cleanStr(item.vigenca, 32, ''),
  };
}

export function sanitizeEmpenhoPayload(item: EmpenhoItem, uid: string) {
  const allowedStatuses = [
    'Recebido',
    'Em Separação',
    'Faturado',
    'Entregue',
    'Pago',
  ];
  return {
    id: cleanInt(item.id, Date.now()),
    ownerId: uid,
    numero: cleanStr(item.numero, 100, 'NE'),
    tipo: item.tipo === 'Dispensa' ? 'Dispensa' : 'Empenho',
    ataId: cleanStr(item.ataId ?? '', 64, ''),
    orgao: cleanStr(item.orgao, 200, 'Órgão'),
    valor: cleanNonNegNumber(item.valor),
    prazo: cleanStr(item.prazo, 32, ''),
    dataVenda: cleanStr(item.dataVenda, 32, ''),
    empresa: cleanEmpresa(item.empresa),
    status: allowedStatuses.includes(item.status) ? item.status : 'Recebido',
    attachments: sanitizeAttachments(item.attachments),
  };
}

export function sanitizeContratoPayload(item: ContratoItem, uid: string) {
  return {
    id: cleanInt(item.id, Date.now()),
    ownerId: uid,
    tipo: item.tipo === 'Aluguel' ? 'Aluguel' : 'Comodato',
    orgao: cleanStr(item.orgao, 200, 'Órgão'),
    equipamento: cleanStr(item.equipamento, 240, 'Equipamento'),
    franquia: cleanStr(item.franquia, 120, ''),
    valorMensal: cleanNonNegNumber(item.valorMensal),
    vencimento: cleanStr(item.vencimento, 32, ''),
    empresa: cleanEmpresa(item.empresa),
  };
}

export function sanitizeAnexoPayload(item: AnexoItem, uid: string) {
  return {
    id: cleanInt(item.id, Date.now()),
    ownerId: uid,
    nome: cleanStr(item.nome, 200, 'Documento'),
    categoria: cleanStr(item.categoria, 100, ''),
    validade: cleanStr(item.validade, 32, ''),
    link: cleanStr(item.link, 500, ''),
    empresa: cleanEmpresa(item.empresa),
  };
}

export function sanitizeFolderFilePayload(item: FolderFile, uid: string) {
  return {
    id: cleanInt(item.id, Date.now()),
    ownerId: uid,
    name: cleanStr(item.name, 240, 'arquivo'),
    path: cleanStr(item.path, 500, ''),
    folder: cleanStr(item.folder, 240, 'Raiz'),
    text: cleanStr(item.text, 120000, ''),
  };
}

export async function ensureUserWorkspace(user: User): Promise<void> {
  const uid = user.uid;
  const email = cleanStr(user.email, 254, '');
  const fallbackName = email ? email.split('@')[0] : 'Usuário PrintPress';
  const safeName = cleanStr(user.displayName || fallbackName, 120, 'Usuário PrintPress');

  const userDocPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  let workspaceExists = false;
  try {
    const snap = await getDoc(userRef);
    workspaceExists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userDocPath);
  }

  if (!workspaceExists) {
    try {
      await setDoc(userRef, {
        uid,
        displayName: safeName,
        xp: 0,
        coins: 0,
        sound: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userDocPath);
    }
  }

  const profilePath = `users/${uid}/private/profile`;
  const profileRef = doc(db, 'users', uid, 'private', 'profile');
  let profileExists = false;
  try {
    const profileSnap = await getDoc(profileRef);
    profileExists = profileSnap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  if (!profileExists) {
    try {
      await setDoc(profileRef, {
        uid,
        name: safeName,
        email: email || `${uid}@users.printpress`,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, profilePath);
    }
  }

  const colsPath = `users/${uid}/kanbanCols`;
  try {
    const colsQuery = query(
      collection(db, 'users', uid, 'kanbanCols'),
      where('ownerId', '==', uid)
    );
    const colsSnap = await getDocs(colsQuery);
    if (colsSnap.empty) {
      const batch = writeBatch(db);
      DEFAULT_KANBAN_COLS.forEach((col, idx) => {
        const colRef = doc(db, 'users', uid, 'kanbanCols', col.id);
        batch.set(colRef, {
          ...sanitizeKanbanColPayload(col, idx, uid),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, colsPath);
  }
}

export function subscribeUserWorkspace(
  uid: string,
  onPatch: (patch: Partial<AppState>) => void,
  onError: (err: unknown) => void
): () => void {
  const unsubscribers: Array<() => void> = [];

  const userDocPath = `users/${uid}`;
  unsubscribers.push(
    onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          onPatch({
            xp: Number(data.xp || 0),
            coins: Number(data.coins || 0),
            sound: data.sound !== false,
          });
        }
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, userDocPath);
        } catch (err) {
          onError(err);
        }
      }
    )
  );

  const subCol = <T>(
    name: string,
    mapper: (data: Record<string, unknown>) => T,
    apply: (items: T[]) => Partial<AppState>
  ) => {
    const colPath = `users/${uid}/${name}`;
    const q = query(
      collection(db, 'users', uid, name),
      where('ownerId', '==', uid)
    );
    unsubscribers.push(
      onSnapshot(
        q,
        (snap) => {
          const items = snap.docs.map((d) =>
            mapper(d.data() as Record<string, unknown>)
          );
          onPatch(apply(items));
        },
        (error) => {
          try {
            handleFirestoreError(error, OperationType.LIST, colPath);
          } catch (err) {
            onError(err);
          }
        }
      )
    );
  };

  subCol<KanbanCol & { _order: number }>(
    'kanbanCols',
    (d) => ({
      id: String(d.id),
      title: String(d.title || ''),
      trelloListId:
        typeof d.trelloListId === 'string' ? d.trelloListId : undefined,
      _order: Number(d.order || 0),
    }),
    (items) => ({
      kanbanCols: items
        .sort((a, b) => a._order - b._order)
        .map(({ id, title, trelloListId }) => ({
          id,
          title,
          ...(trelloListId ? { trelloListId } : {}),
        })),
    })
  );

  subCol<Mission>(
    'missions',
    (d) => ({
      id: Number(d.id),
      title: String(d.title || ''),
      xp: Number(d.xp || 0),
      coins: Number(d.coins || 0),
      done: Boolean(d.done),
    }),
    (items) => ({ missions: items.sort((a, b) => a.id - b.id) })
  );

  subCol<KanbanCard>(
    'kanban',
    (d) => ({
      id: Number(d.id),
      title: String(d.title || ''),
      desc: String(d.desc || ''),
      col: String(d.col || 'backlog'),
      priority: String(d.priority || 'Média'),
      labels: Array.isArray(d.labels) ? (d.labels as string[]) : [],
      checklist: Array.isArray(d.checklist)
        ? (d.checklist as KanbanCard['checklist'])
        : [],
      comments: Array.isArray(d.comments)
        ? (d.comments as KanbanCard['comments'])
        : [],
      due: String(d.due || ''),
      empresa: readEmpresa(d.empresa),
      trelloCardId:
        typeof d.trelloCardId === 'string' ? d.trelloCardId : undefined,
      trelloUrl: typeof d.trelloUrl === 'string' ? d.trelloUrl : undefined,
      trelloLastSync:
        typeof d.trelloLastSync === 'string' ? d.trelloLastSync : undefined,
      attachments: Array.isArray(d.attachments)
        ? (d.attachments as Attachment[])
        : [],
    }),
    (items) => ({ kanban: items.sort((a, b) => a.id - b.id) })
  );

  subCol<AgendaItem>(
    'agenda',
    (d) => ({
      id: Number(d.id),
      title: String(d.title || ''),
      date: String(d.date || ''),
      time: String(d.time || ''),
      category: String(d.category || ''),
      notes: String(d.notes || ''),
    }),
    (items) => ({ agenda: items.sort((a, b) => a.id - b.id) })
  );

  subCol<AtaARP>(
    'atas',
    (d) => ({
      id: Number(d.id),
      numero: String(d.numero || ''),
      orgao: String(d.orgao || ''),
      uf: String(d.uf || '').toUpperCase(),
      empresa: readEmpresa(d.empresa),
      objeto: String(d.objeto || ''),
      adesao: d.adesao === 'SEM' ? 'SEM' : 'COM',
      valorTotal: Number(d.valorTotal || 0),
      saldoCarona: Number(d.saldoCarona || 0),
      vigenca: String(d.vigenca || ''),
    }),
    (items) => ({ atas: items.sort((a, b) => a.id - b.id) })
  );

  subCol<EmpenhoItem>(
    'empenhos',
    (d) => ({
      id: Number(d.id),
      numero: String(d.numero || ''),
      tipo: d.tipo === 'Dispensa' ? 'Dispensa' : 'Empenho',
      ataId: String(d.ataId || ''),
      orgao: String(d.orgao || ''),
      valor: Number(d.valor || 0),
      prazo: String(d.prazo || ''),
      dataVenda: String(d.dataVenda || ''),
      empresa: readEmpresa(d.empresa),
      status: String(d.status || 'Recebido'),
      attachments: Array.isArray(d.attachments)
        ? (d.attachments as Attachment[])
        : [],
    }),
    (items) => ({ empenhos: items.sort((a, b) => a.id - b.id) })
  );

  subCol<ContratoItem>(
    'contratos',
    (d) => ({
      id: Number(d.id),
      tipo: d.tipo === 'Aluguel' ? 'Aluguel' : 'Comodato',
      orgao: String(d.orgao || ''),
      equipamento: String(d.equipamento || ''),
      franquia: String(d.franquia || ''),
      valorMensal: Number(d.valorMensal || 0),
      vencimento: String(d.vencimento || ''),
      empresa: readEmpresa(d.empresa),
    }),
    (items) => ({ contratos: items.sort((a, b) => a.id - b.id) })
  );

  subCol<AnexoItem>(
    'anexos',
    (d) => ({
      id: Number(d.id),
      nome: String(d.nome || ''),
      categoria: String(d.categoria || ''),
      validade: String(d.validade || ''),
      link: String(d.link || ''),
      empresa: readEmpresa(d.empresa),
    }),
    (items) => ({ anexos: items.sort((a, b) => a.id - b.id) })
  );

  subCol<FolderFile>(
    'folderFiles',
    (d) => ({
      id: Number(d.id),
      name: String(d.name || ''),
      path: String(d.path || ''),
      folder: String(d.folder || ''),
      text: String(d.text || ''),
    }),
    (items) => ({ folderFiles: items.sort((a, b) => a.id - b.id) })
  );

  return () => {
    unsubscribers.forEach((unsub) => unsub());
  };
}

export async function updateWorkspaceStats(
  uid: string,
  xp: number,
  coins: number
) {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      xp: Math.max(0, Math.floor(xp)),
      coins: Math.max(0, Math.floor(coins)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateWorkspaceSound(uid: string, sound: boolean) {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      sound: Boolean(sound),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createSubDoc(
  uid: string,
  colName: string,
  docId: string,
  payload: Record<string, unknown>
) {
  const path = `users/${uid}/${colName}/${docId}`;
  try {
    await setDoc(doc(db, 'users', uid, colName, docId), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSubDoc(
  uid: string,
  colName: string,
  docId: string,
  patch: Record<string, unknown>
) {
  const path = `users/${uid}/${colName}/${docId}`;
  try {
    await updateDoc(doc(db, 'users', uid, colName, docId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSubDoc(
  uid: string,
  colName: string,
  docId: string
) {
  const path = `users/${uid}/${colName}/${docId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, colName, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

const ALL_SUBCOLLECTIONS = [
  'missions',
  'kanbanCols',
  'kanban',
  'agenda',
  'atas',
  'empenhos',
  'contratos',
  'anexos',
  'folderFiles',
];

async function clearUserSubcollections(uid: string) {
  let batch = writeBatch(db);
  let opCount = 0;

  for (const colName of ALL_SUBCOLLECTIONS) {
    const colPath = `users/${uid}/${colName}`;
    try {
      const snap = await getDocs(
        query(collection(db, 'users', uid, colName), where('ownerId', '==', uid))
      );
      for (const d of snap.docs) {
        batch.delete(d.ref);
        opCount += 1;
        if (opCount >= 450) {
          await batch.commit();
          batch = writeBatch(db);
          opCount = 0;
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colPath);
    }
  }

  if (opCount > 0) {
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
    }
  }
}

export async function resetWorkspaceInFirestore(uid: string) {
  await clearUserSubcollections(uid);
  const batch = writeBatch(db);
  DEFAULT_KANBAN_COLS.forEach((col, idx) => {
    const colRef = doc(db, 'users', uid, 'kanbanCols', col.id);
    batch.set(colRef, {
      ...sanitizeKanbanColPayload(col, idx, uid),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });
  batch.update(doc(db, 'users', uid), {
    xp: 0,
    coins: 0,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function seedDemoWorkspaceInFirestore(
  uid: string,
  demoState: AppState,
  nextXp: number,
  nextCoins: number
) {
  await clearUserSubcollections(uid);

  const batch = writeBatch(db);

  demoState.kanbanCols.forEach((col, idx) => {
    const payload = sanitizeKanbanColPayload(col, idx, uid);
    batch.set(doc(db, 'users', uid, 'kanbanCols', payload.id), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  demoState.missions.forEach((m) => {
    const payload = sanitizeMissionPayload(m, uid);
    batch.set(doc(db, 'users', uid, 'missions', String(payload.id)), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  demoState.kanban.forEach((c) => {
    const payload = sanitizeKanbanCardPayload(c, uid);
    batch.set(doc(db, 'users', uid, 'kanban', String(payload.id)), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  demoState.agenda.forEach((a) => {
    const payload = sanitizeAgendaPayload(a, uid);
    batch.set(doc(db, 'users', uid, 'agenda', String(payload.id)), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  demoState.atas.forEach((a) => {
    const payload = sanitizeAtaPayload(a, uid);
    batch.set(doc(db, 'users', uid, 'atas', String(payload.id)), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  demoState.empenhos.forEach((e) => {
    const payload = sanitizeEmpenhoPayload(e, uid);
    batch.set(doc(db, 'users', uid, 'empenhos', String(payload.id)), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  demoState.contratos.forEach((c) => {
    const payload = sanitizeContratoPayload(c, uid);
    batch.set(doc(db, 'users', uid, 'contratos', String(payload.id)), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  demoState.anexos.forEach((a) => {
    const payload = sanitizeAnexoPayload(a, uid);
    batch.set(doc(db, 'users', uid, 'anexos', String(payload.id)), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  batch.update(doc(db, 'users', uid), {
    xp: Math.max(0, Math.floor(nextXp)),
    coins: Math.max(0, Math.floor(nextCoins)),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}
