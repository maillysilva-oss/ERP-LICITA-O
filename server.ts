import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import dotenv from "dotenv";
import { runEditalAiQuery } from "./server/editalAi";
import { runDocExtractQuery } from "./server/docExtract";
import { runTrelloSyncAction } from "./server/trelloSync";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "15mb" }));

  // ==================== GEMINI EDITAL PROXY ====================
  app.post("/api/edital-ai", async (req, res) => {
    const result = await runEditalAiQuery(req.body ?? {});
    return res.status(result.status).json(result.body);
  });

  // ==================== GEMINI DOCUMENT EXTRACTOR ====================
  app.post("/api/doc-extract", async (req, res) => {
    const result = await runDocExtractQuery(req.body ?? {});
    return res.status(result.status).json(result.body);
  });

  // ==================== TRELLO 2-WAY SYNC PROXY ====================
  app.post("/api/trello", async (req, res) => {
    const result = await runTrelloSyncAction(
      req.body ?? {},
      req.headers.authorization
    );
    return res.status(result.status).json(result.body);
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
