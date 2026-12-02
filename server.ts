import express, { NextFunction, Request, Response } from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import dotenv from "dotenv";
import { runEditalAiQuery } from "./server/editalAi.js";
import { runDocExtractQuery } from "./server/docExtract.js";
import { runTrelloSyncAction } from "./server/trelloSync.js";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "15mb" }));

  // ==================== GEMINI EDITAL PROXY ====================
  app.post("/api/edital-ai", async (req, res) => {
    try {
      const result = await runEditalAiQuery(req.body ?? {});
      return res.status(result.status).json(result.body);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return res.status(500).json({ available: true, error: `Erro interno: ${msg}` });
    }
  });

  // ==================== GEMINI DOCUMENT EXTRACTOR ====================
  app.post("/api/doc-extract", async (req, res) => {
    try {
      const result = await runDocExtractQuery(req.body ?? {});
      return res.status(result.status).json(result.body);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return res.status(500).json({ available: true, error: `Erro ao processar documento: ${msg}` });
    }
  });

  // ==================== TRELLO 2-WAY SYNC PROXY ====================
  app.post("/api/trello", async (req, res) => {
    try {
      const result = await runTrelloSyncAction(
        req.body ?? {},
        req.headers.authorization
      );
      return res.status(result.status).json(result.body);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return res.status(500).json({ error: `Erro na integração Trello: ${msg}` });
    }
  });

  // Ensure middleware/body-parser errors (e.g., PayloadTooLargeError) always return JSON
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (!err) return next();
    const e = err as { status?: number; statusCode?: number; type?: string; message?: string };
    const status = e.status || e.statusCode || 500;
    const message =
      e.type === "entity.too.large"
        ? "Arquivo muito grande para envio direto. Tente um PDF menor ou em formato Excel/texto."
        : e.message || "Erro interno no servidor.";
    return res.status(status).json({ available: true, error: message });
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
