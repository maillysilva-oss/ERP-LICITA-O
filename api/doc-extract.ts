import { runDocExtractQuery } from "../server/docExtract";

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
    return res.status(405).json({ error: "Método não permitido." });
  }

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
}
