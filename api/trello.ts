import { runTrelloSyncAction } from "../server/trelloSync.js";

interface ApiRequest {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: Record<string, unknown> | string;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Método não permitido." });
  }

  try {
    let parsedBody: Record<string, unknown> = {};
    if (typeof req.body === "string") {
      try {
        parsedBody = JSON.parse(req.body) as Record<string, unknown>;
      } catch {
        parsedBody = {};
      }
    } else if (req.body && typeof req.body === "object") {
      parsedBody = req.body;
    }

    const result = await runTrelloSyncAction(
      parsedBody,
      req.headers?.authorization
    );
    return res.status(result.status).json(result.body);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return res.status(500).json({
      error: `Erro interno na sincronização Trello (${msg.slice(0, 180)}).`,
    });
  }
}
