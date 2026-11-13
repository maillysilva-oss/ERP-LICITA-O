import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "2mb" }));

  // ==================== GEMINI EDITAL PROXY ====================
  app.post("/api/edital-ai", async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
      return res.json({ available: false });
    }

    const { question, contextText } = req.body ?? {};
    if (!question || !contextText) {
      return res
        .status(400)
        .json({ error: "Pergunta e contexto dos editais são obrigatórios." });
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Você é um especialista sênior em licitações públicas (Lei 14.133/2021). Responda de forma objetiva e estruturada com base nos editais abaixo:\n\n${String(
          contextText
        ).slice(0, 28000)}\n\nPergunta do usuário: ${String(question)}`,
      });

      return res.json({
        available: true,
        answer: response.text || "Não foi possível gerar uma resposta.",
      });
    } catch (error) {
      console.error("Erro na consulta Gemini:", error);
      return res
        .status(500)
        .json({ error: "Falha ao consultar a inteligência artificial." });
    }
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
