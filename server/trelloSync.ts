import fs from "fs";
import path from "path";

const firebaseConfig = (() => {
  try {
    const raw = fs.readFileSync(
      path.join(process.cwd(), "firebase-applet-config.json"),
      "utf-8"
    );
    return JSON.parse(raw) as { apiKey?: string };
  } catch {
    return { apiKey: process.env.VITE_FIREBASE_API_KEY || "" };
  }
})();

const TRELLO_BASE = "https://api.trello.com/1";

export interface TrelloSyncResult {
  status: number;
  body: Record<string, unknown>;
}

interface TrelloLabelDef {
  id: string;
  name: string;
  color: string | null;
}

interface TrelloRawChecklistItem {
  id: string;
  name: string;
  state: "complete" | "incomplete";
  pos?: number;
}

interface TrelloRawChecklist {
  id: string;
  name: string;
  checkItems?: TrelloRawChecklistItem[];
}

interface TrelloRawAction {
  id: string;
  type: string;
  date?: string;
  data?: {
    text?: string;
  };
}

interface TrelloRawAttachment {
  id: string;
  name?: string;
  bytes?: number;
  url?: string;
}

interface TrelloRawCard {
  id: string;
  name?: string;
  desc?: string;
  idList: string;
  due?: string | null;
  dueComplete?: boolean;
  dateLastActivity?: string;
  shortUrl?: string;
  url?: string;
  idLabels?: string[];
  checklists?: TrelloRawChecklist[];
  actions?: TrelloRawAction[];
  attachments?: TrelloRawAttachment[];
}

const VALID_TRELLO_ID = /^[a-zA-Z0-9]{8,64}$/;

function normalizeBoardId(raw?: string): string {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "";
  const urlMatch = trimmed.match(/trello\.com\/b\/([a-zA-Z0-9]+)/i);
  const candidate = urlMatch ? urlMatch[1] : trimmed;
  return /^[a-zA-Z0-9_-]{6,64}$/.test(candidate) ? candidate : "";
}

function getTrelloConfig() {
  const apiKey = (process.env.TRELLO_API_KEY || "").trim();
  const token = (process.env.TRELLO_TOKEN || "").trim();
  const boardId = normalizeBoardId(process.env.TRELLO_BOARD_ID);

  const missing: string[] = [];
  if (!apiKey) missing.push("TRELLO_API_KEY");
  if (!token) missing.push("TRELLO_TOKEN");
  if (!boardId) missing.push("TRELLO_BOARD_ID");

  return { apiKey, token, boardId, missing };
}

async function verifyFirebaseIdToken(
  authHeader?: string | string[]
): Promise<string | null> {
  const raw = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!raw || typeof raw !== "string") return null;
  const match = raw.match(/^Bearer\s+(.+)$/i);
  const idToken = match?.[1]?.trim();
  if (!idToken || idToken.length > 8192) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        firebaseConfig.apiKey || ""
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      users?: Array<{ localId?: string }>;
    };
    return data.users?.[0]?.localId || null;
  } catch {
    return null;
  }
}

async function trelloFetch<T = unknown>(
  path: string,
  apiKey: string,
  token: string,
  options: {
    method?: "GET" | "POST" | "PUT" | "DELETE";
    query?: Record<string, string | number | boolean | undefined>;
    jsonBody?: Record<string, unknown>;
  } = {}
): Promise<T> {
  const url = new URL(`${TRELLO_BASE}${path}`);
  url.searchParams.set("key", apiKey);
  url.searchParams.set("token", token);
  if (options.query) {
    Object.entries(options.query).forEach(([k, v]) => {
      if (v !== undefined && v !== null) {
        url.searchParams.set(k, String(v));
      }
    });
  }

  const res = await fetch(url.toString(), {
    method: options.method || "GET",
    headers: options.jsonBody
      ? { "Content-Type": "application/json" }
      : undefined,
    body: options.jsonBody ? JSON.stringify(options.jsonBody) : undefined,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    if (res.status === 401) {
      throw new Error("TRELLO_AUTH_ERROR");
    }
    if (res.status === 404) {
      throw new Error("TRELLO_NOT_FOUND");
    }
    throw new Error(`TRELLO_HTTP_${res.status}:${text.slice(0, 120)}`);
  }

  return (await res.json()) as T;
}

const DESIRED_LABEL_COLORS: Record<string, string> = {
  "Print Band": "orange",
  "AG Comércio": "sky",
  Urgente: "red",
  "Edital Analisado": "orange",
  "Cotação OK": "yellow",
  "Docs / CNDs": "blue",
  "Adesão / Carona": "green",
};

const LOCAL_LABEL_TO_TRELLO: Record<string, string> = {
  urgente: "Urgente",
  edital: "Edital Analisado",
  cotacao: "Cotação OK",
  habilitacao: "Docs / CNDs",
  carona: "Adesão / Carona",
};

async function resolveBoardLabelIds(
  boardId: string,
  apiKey: string,
  token: string,
  desiredNames: string[]
): Promise<string[]> {
  if (desiredNames.length === 0) return [];
  const existing = await trelloFetch<TrelloLabelDef[]>(
    `/boards/${encodeURIComponent(boardId)}/labels`,
    apiKey,
    token,
    { query: { limit: 100 } }
  );

  const byLowerName = new Map<string, TrelloLabelDef>();
  existing.forEach((lbl) => {
    const name = (lbl.name || "").trim();
    if (name) byLowerName.set(name.toLowerCase(), lbl);
  });

  const ids: string[] = [];
  for (const rawName of desiredNames) {
    const name = rawName.trim();
    if (!name) continue;
    const found = byLowerName.get(name.toLowerCase());
    if (found) {
      ids.push(found.id);
      continue;
    }
    try {
      const created = await trelloFetch<TrelloLabelDef>(
        `/boards/${encodeURIComponent(boardId)}/labels`,
        apiKey,
        token,
        {
          method: "POST",
          query: {
            name,
            color: DESIRED_LABEL_COLORS[name] || "orange",
          },
        }
      );
      byLowerName.set(name.toLowerCase(), created);
      ids.push(created.id);
    } catch {
      // ignore label creation error if board label limit reached
    }
  }
  return ids;
}

function formatTrelloBytes(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes)) return "Trello";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatCommentDatePt(iso?: string): string {
  if (!iso) return "Trello";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Trello";
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function mapTrelloError(err: unknown): TrelloSyncResult {
  const msg = err instanceof Error ? err.message : "Erro desconhecido";
  if (msg === "TRELLO_AUTH_ERROR") {
    return {
      status: 200,
      body: {
        configured: true,
        connected: false,
        error:
          "TRELLO_API_KEY ou TRELLO_TOKEN inválidos/expirados. Gere novamente em trello.com/power-ups/admin.",
      },
    };
  }
  if (msg === "TRELLO_NOT_FOUND") {
    return {
      status: 200,
      body: {
        configured: true,
        connected: false,
        error:
          "Quadro não encontrado. Verifique se o TRELLO_BOARD_ID está correto e se o Token pertence à conta dona do quadro.",
      },
    };
  }
  return {
    status: 502,
    body: {
      configured: true,
      connected: false,
      error: "Não foi possível comunicar com a API do Trello no momento.",
    },
  };
}

export async function runTrelloSyncAction(
  payload: Record<string, unknown>,
  authHeader?: string | string[]
): Promise<TrelloSyncResult> {
  const uid = await verifyFirebaseIdToken(authHeader);
  if (!uid) {
    return {
      status: 401,
      body: { error: "Sessão inválida. Faça login novamente." },
    };
  }

  const { apiKey, token, boardId, missing } = getTrelloConfig();
  const action = typeof payload?.action === "string" ? payload.action : "status";

  if (missing.length > 0) {
    return {
      status: 200,
      body: {
        configured: false,
        connected: false,
        missing,
      },
    };
  }

  try {
    if (action === "status") {
      const board = await trelloFetch<{
        id: string;
        name: string;
        url?: string;
        shortUrl?: string;
        lists?: Array<{ id: string }>;
      }>(`/boards/${encodeURIComponent(boardId)}`, apiKey, token, {
        query: {
          fields: "id,name,url,shortUrl",
          lists: "open",
          list_fields: "id",
        },
      });
      return {
        status: 200,
        body: {
          configured: true,
          connected: true,
          boardId: board.id,
          boardName: board.name,
          boardUrl: board.shortUrl || board.url || "",
          listsCount: board.lists?.length || 0,
        },
      };
    }

    if (action === "pull") {
      const [board, rawCards] = await Promise.all([
        trelloFetch<{
          id: string;
          name: string;
          url?: string;
          shortUrl?: string;
          lists?: Array<{ id: string; name: string; pos: number }>;
          labels?: TrelloLabelDef[];
        }>(`/boards/${encodeURIComponent(boardId)}`, apiKey, token, {
          query: {
            fields: "id,name,url,shortUrl",
            lists: "open",
            list_fields: "id,name,pos",
            labels: "all",
            label_fields: "id,name,color",
          },
        }),
        trelloFetch<TrelloRawCard[]>(
          `/boards/${encodeURIComponent(boardId)}/cards/open`,
          apiKey,
          token,
          {
            query: {
              fields:
                "id,name,desc,idList,due,dueComplete,dateLastActivity,shortUrl,idLabels,pos",
              checklists: "all",
              actions: "commentCard",
              actions_limit: 40,
              attachments: "true",
              attachment_fields: "id,name,bytes,url",
            },
          }
        ),
      ]);

      const labelMap = new Map<string, string>();
      (board.labels || []).forEach((l) => {
        if (l.name) labelMap.set(l.id, l.name);
      });

      const lists = (board.lists || [])
        .slice()
        .sort((a, b) => a.pos - b.pos)
        .map((l) => ({
          id: l.id,
          name: (l.name || "").slice(0, 120),
          pos: l.pos,
        }));

      const cards = (rawCards || []).map((c) => {
        const labelNames = (c.idLabels || [])
          .map((lid) => labelMap.get(lid) || "")
          .filter(Boolean);

        const checklistItems = (c.checklists || []).flatMap((chk) =>
          (chk.checkItems || [])
            .slice()
            .sort((a, b) => (a.pos || 0) - (b.pos || 0))
            .map((item) => ({
              text: (item.name || "").slice(0, 500),
              done: item.state === "complete",
            }))
        );

        const comments = (c.actions || [])
          .filter((a) => a.type === "commentCard" && a.data?.text)
          .map((a) => ({
            text: String(a.data?.text || "").slice(0, 1000),
            date: formatCommentDatePt(a.date),
          }));

        const attachments = (c.attachments || [])
          .slice(0, 10)
          .map((att) => ({
            name: (att.name || "Anexo Trello").slice(0, 255),
            size: formatTrelloBytes(att.bytes),
            url: typeof att.url === "string" ? att.url : undefined,
          }));

        return {
          id: c.id,
          name: (c.name || "Sem título").slice(0, 240),
          desc: (c.desc || "").slice(0, 5000),
          idList: c.idList,
          due: c.due ? String(c.due).slice(0, 10) : "",
          dateLastActivity: c.dateLastActivity || new Date().toISOString(),
          shortUrl: (c.shortUrl || c.url || "").slice(0, 300),
          labelNames,
          checklist: checklistItems.slice(0, 50),
          comments: comments.slice(0, 50),
          attachments,
        };
      });

      return {
        status: 200,
        body: {
          configured: true,
          connected: true,
          boardId: board.id,
          boardName: board.name,
          boardUrl: board.shortUrl || board.url || "",
          lists,
          cards,
        },
      };
    }

    if (action === "upsertList") {
      const title =
        typeof payload.title === "string" ? payload.title.trim().slice(0, 120) : "";
      const trelloListId =
        typeof payload.trelloListId === "string" &&
        VALID_TRELLO_ID.test(payload.trelloListId)
          ? payload.trelloListId
          : "";

      if (!title) {
        return { status: 400, body: { error: "Nome da lista obrigatório." } };
      }

      if (trelloListId) {
        const updated = await trelloFetch<{ id: string; name: string }>(
          `/lists/${encodeURIComponent(trelloListId)}`,
          apiKey,
          token,
          { method: "PUT", query: { name: title } }
        );
        return {
          status: 200,
          body: { ok: true, trelloListId: updated.id, title: updated.name },
        };
      }

      const created = await trelloFetch<{ id: string; name: string }>(
        `/boards/${encodeURIComponent(boardId)}/lists`,
        apiKey,
        token,
        { method: "POST", query: { name: title, pos: "bottom" } }
      );
      return {
        status: 200,
        body: { ok: true, trelloListId: created.id, title: created.name },
      };
    }

    if (action === "archiveList") {
      const trelloListId =
        typeof payload.trelloListId === "string" &&
        VALID_TRELLO_ID.test(payload.trelloListId)
          ? payload.trelloListId
          : "";
      if (!trelloListId) {
        return { status: 200, body: { ok: true } };
      }
      await trelloFetch(
        `/lists/${encodeURIComponent(trelloListId)}/closed`,
        apiKey,
        token,
        { method: "PUT", query: { value: true } }
      );
      return { status: 200, body: { ok: true } };
    }

    if (action === "moveCard") {
      const trelloCardId =
        typeof payload.trelloCardId === "string" &&
        VALID_TRELLO_ID.test(payload.trelloCardId)
          ? payload.trelloCardId
          : "";
      const idList =
        typeof payload.idList === "string" && VALID_TRELLO_ID.test(payload.idList)
          ? payload.idList
          : "";
      if (!trelloCardId || !idList) {
        return { status: 400, body: { error: "IDs de cartão/lista inválidos." } };
      }
      const updated = await trelloFetch<{
        id: string;
        dateLastActivity?: string;
        shortUrl?: string;
      }>(`/cards/${encodeURIComponent(trelloCardId)}`, apiKey, token, {
        method: "PUT",
        query: { idList },
      });
      return {
        status: 200,
        body: {
          ok: true,
          trelloCardId: updated.id,
          trelloUrl: updated.shortUrl || "",
          trelloLastSync: updated.dateLastActivity || new Date().toISOString(),
        },
      };
    }

    if (action === "archiveCard") {
      const trelloCardId =
        typeof payload.trelloCardId === "string" &&
        VALID_TRELLO_ID.test(payload.trelloCardId)
          ? payload.trelloCardId
          : "";
      if (!trelloCardId) {
        return { status: 200, body: { ok: true } };
      }
      await trelloFetch(
        `/cards/${encodeURIComponent(trelloCardId)}`,
        apiKey,
        token,
        { method: "PUT", query: { closed: true } }
      );
      return { status: 200, body: { ok: true } };
    }

    if (action === "upsertCard") {
      const card =
        payload.card && typeof payload.card === "object"
          ? (payload.card as Record<string, unknown>)
          : {};
      const idList =
        typeof payload.idList === "string" && VALID_TRELLO_ID.test(payload.idList)
          ? payload.idList
          : "";

      if (!idList) {
        return { status: 400, body: { error: "Lista do Trello não vinculada." } };
      }

      const title =
        typeof card.title === "string" && card.title.trim()
          ? card.title.trim().slice(0, 240)
          : "Sem título";
      const desc =
        typeof card.desc === "string" ? card.desc.slice(0, 5000) : "";
      const dueRaw = typeof card.due === "string" ? card.due.trim() : "";
      const dueIso = /^\d{4}-\d{2}-\d{2}$/.test(dueRaw)
        ? `${dueRaw}T12:00:00.000Z`
        : "";

      const localLabels = Array.isArray(card.labels)
        ? card.labels.filter((l): l is string => typeof l === "string")
        : [];
      const desiredLabelNames = localLabels
        .map((id) => LOCAL_LABEL_TO_TRELLO[id])
        .filter(Boolean);
      if (card.empresa === "print_band") {
        desiredLabelNames.push("Print Band");
      } else if (card.empresa === "ag_comercio") {
        desiredLabelNames.push("AG Comércio");
      }

      const idLabels = await resolveBoardLabelIds(
        boardId,
        apiKey,
        token,
        desiredLabelNames
      );

      const trelloCardId =
        typeof card.trelloCardId === "string" &&
        VALID_TRELLO_ID.test(card.trelloCardId)
          ? card.trelloCardId
          : "";

      let savedCard: {
        id: string;
        shortUrl?: string;
        url?: string;
        dateLastActivity?: string;
      };

      if (trelloCardId) {
        savedCard = await trelloFetch(
          `/cards/${encodeURIComponent(trelloCardId)}`,
          apiKey,
          token,
          {
            method: "PUT",
            jsonBody: {
              name: title,
              desc,
              idList,
              due: dueIso || null,
              idLabels,
            },
          }
        );
      } else {
        savedCard = await trelloFetch(`/cards`, apiKey, token, {
          method: "POST",
          jsonBody: {
            idList,
            name: title,
            desc,
            due: dueIso || null,
            idLabels,
          },
        });
      }

      // Sync checklist items if provided
      const incomingChecklist = Array.isArray(card.checklist)
        ? card.checklist
            .filter(
              (i): i is { text: string; done: boolean } =>
                Boolean(i) &&
                typeof i === "object" &&
                typeof (i as { text?: unknown }).text === "string"
            )
            .slice(0, 50)
        : [];

      const existingChecklists = await trelloFetch<TrelloRawChecklist[]>(
        `/cards/${encodeURIComponent(savedCard.id)}/checklists`,
        apiKey,
        token
      );
      let primaryChecklist = existingChecklists[0];

      if (incomingChecklist.length > 0 && !primaryChecklist) {
        primaryChecklist = await trelloFetch<TrelloRawChecklist>(
          `/cards/${encodeURIComponent(savedCard.id)}/checklists`,
          apiKey,
          token,
          { method: "POST", query: { name: "Checklist" } }
        );
      }

      if (primaryChecklist) {
        const existingItems = primaryChecklist.checkItems || [];
        const existingByName = new Map(
          existingItems.map((it) => [it.name.trim(), it])
        );
        const incomingNames = new Set(
          incomingChecklist.map((it) => it.text.trim()).filter(Boolean)
        );

        for (const item of incomingChecklist) {
          const text = item.text.trim().slice(0, 500);
          if (!text) continue;
          const match = existingByName.get(text);
          const desiredState = item.done ? "complete" : "incomplete";
          if (!match) {
            await trelloFetch(
              `/checklists/${encodeURIComponent(primaryChecklist.id)}/checkItems`,
              apiKey,
              token,
              {
                method: "POST",
                query: { name: text, checked: item.done },
              }
            );
          } else if (match.state !== desiredState) {
            await trelloFetch(
              `/cards/${encodeURIComponent(savedCard.id)}/checkItem/${encodeURIComponent(
                match.id
              )}`,
              apiKey,
              token,
              {
                method: "PUT",
                query: { state: desiredState },
              }
            );
          }
        }

        // Remove items deleted locally from the primary checklist
        for (const oldItem of existingItems) {
          if (!incomingNames.has(oldItem.name.trim())) {
            await trelloFetch(
              `/checklists/${encodeURIComponent(
                primaryChecklist.id
              )}/checkItems/${encodeURIComponent(oldItem.id)}`,
              apiKey,
              token,
              { method: "DELETE" }
            ).catch(() => undefined);
          }
        }
      }

      // Sync new comments (append-only deduplicated by comment text)
      const incomingComments = Array.isArray(card.comments)
        ? card.comments
            .filter(
              (c): c is { text: string } =>
                Boolean(c) &&
                typeof c === "object" &&
                typeof (c as { text?: unknown }).text === "string"
            )
            .slice(0, 20)
        : [];

      if (incomingComments.length > 0) {
        const existingActions = await trelloFetch<TrelloRawAction[]>(
          `/cards/${encodeURIComponent(savedCard.id)}/actions`,
          apiKey,
          token,
          { query: { filter: "commentCard", limit: 50 } }
        );
        const existingTexts = new Set(
          existingActions.map((a) => String(a.data?.text || "").trim())
        );
        for (const cm of incomingComments.slice().reverse()) {
          const text = cm.text.trim().slice(0, 1000);
          if (text && !existingTexts.has(text)) {
            await trelloFetch(
              `/cards/${encodeURIComponent(savedCard.id)}/actions/comments`,
              apiKey,
              token,
              { method: "POST", query: { text } }
            ).catch(() => undefined);
            existingTexts.add(text);
          }
        }
      }

      return {
        status: 200,
        body: {
          ok: true,
          trelloCardId: savedCard.id,
          trelloUrl: (savedCard.shortUrl || savedCard.url || "").slice(0, 300),
          trelloLastSync:
            savedCard.dateLastActivity || new Date().toISOString(),
        },
      };
    }

    return { status: 400, body: { error: "Ação Trello desconhecida." } };
  } catch (err) {
    return mapTrelloError(err);
  }
}
