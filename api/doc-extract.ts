import { runDocExtractQuery } from "../server/docExtract.js";

interface ApiRequest {
  method?: string;
  body?: Record<string, unknown> | string;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (data: unknown) => void;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ available: true, error: "Método não permitido." });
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

    const result = await runDocExtractQuery(parsedBody);
    return res.status(result.status).json(result.body);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return res.status(500).json({
      available: true,
      error: `Erro interno ao processar documento (${msg.slice(0, 180)}).`,
    });
  }
}
