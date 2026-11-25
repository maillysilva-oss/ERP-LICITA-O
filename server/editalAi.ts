import { GoogleGenAI, ThinkingLevel } from "@google/genai";

export interface EditalHistoryItem {
  role: "user" | "assistant";
  content: string;
}

export interface EditalAiRequest {
  question?: unknown;
  contextText?: unknown;
  history?: unknown;
  deepAnalysis?: unknown;
}

export interface EditalAiResult {
  status: number;
  body: {
    available: boolean;
    answer?: string;
    error?: string;
    reason?: string;
  };
}

const EDITAL_SYSTEM_INSTRUCTION = `Você é um Consultor Sênior Especialista em Licitações Públicas no Brasil (Lei nº 14.133/2021, Decreto nº 11.462/2023 de Registro de Preços, LC nº 123/2006 de ME/EPP e jurisprudência do TCU), atuando para uma empresa fornecedora de equipamentos, impressoras, analisadores, suprimentos, locação e comodato.

REGRAS OBRIGATÓRIAS DE RESPOSTA:
1. Fidelidade absoluta aos documentos: baseie sua resposta exclusivamente nos documentos fornecidos em "DOCUMENTOS DO EDITAL". Se alguma informação solicitada não constar nos trechos recebidos, informe claramente: "Não localizado nos documentos analisados". Nunca invente prazos, datas, quantitativos, marcas ou valores.
2. Citação precisa de fonte: sempre que encontrar a informação, cite o nome do arquivo, a página (ex.: [Página 14]) e o número do item/cláusula correspondente, incluindo trechos objetivos entre aspas quando ajudar na conferência.
3. Clareza e foco operacional: responda em português do Brasil, de forma direta e organizada, usando títulos curtos (###), listas com marcadores (-) e **negrito** para prazos, percentuais, valores, datas, exigências eliminatórias e regras de carona (adesão).
4. Estrutura recomendada:
   - ### Resposta Direta (síntese executiva logo no início)
   - ### Detalhamento & Cláusulas Encontradas (itens, páginas, prazos, documentos exigidos)
   - ### Pontos de Atenção / Riscos (se houver: prazos exíguos, exigência de amostra/laudo, atestado com quantitativo mínimo, vedação de carona, garantia/assistência técnica local, multas ou indícios para pedido de esclarecimento/impugnação).
5. Caso o usuário faça uma pergunta de acompanhamento, considere o histórico da conversa mantendo coerência com os editais analisados.`;

export async function runEditalAiQuery(
  payload: EditalAiRequest
): Promise<EditalAiResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return {
      status: 200,
      body: {
        available: false,
        reason: "missing_api_key",
      },
    };
  }

  const question =
    typeof payload?.question === "string" ? payload.question.trim() : "";
  const contextText =
    typeof payload?.contextText === "string" ? payload.contextText.trim() : "";

  if (!question || !contextText) {
    return {
      status: 400,
      body: {
        available: true,
        error: "Pergunta e contexto dos editais são obrigatórios.",
      },
    };
  }

  const rawHistory = Array.isArray(payload?.history) ? payload.history : [];
  const safeHistory = rawHistory
    .slice(-8)
    .filter(
      (item): item is EditalHistoryItem =>
        Boolean(item) &&
        typeof item === "object" &&
        ((item as EditalHistoryItem).role === "user" ||
          (item as EditalHistoryItem).role === "assistant") &&
        typeof (item as EditalHistoryItem).content === "string" &&
        (item as EditalHistoryItem).content.trim().length > 0
    );

  const deepAnalysis = Boolean(payload?.deepAnalysis);

  const trimmedContext = contextText.slice(0, 115000);
  const userTurnPrompt = `DOCUMENTOS DO EDITAL:\n${trimmedContext}\n\nPERGUNTA DO LICITANTE:\n${question}`;

  const contents = [
    ...safeHistory.map((h) => ({
      role: h.role === "assistant" ? ("model" as const) : ("user" as const),
      parts: [{ text: h.content.slice(0, 4000) }],
    })),
    {
      role: "user" as const,
      parts: [{ text: userTurnPrompt }],
    },
  ];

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
      contents,
      config: {
        systemInstruction: EDITAL_SYSTEM_INSTRUCTION,
        thinkingConfig: {
          thinkingLevel: deepAnalysis
            ? ("XHIGH" as ThinkingLevel)
            : ThinkingLevel.HIGH,
        },
      },
    });

    const answer = response.text?.trim();
    if (!answer) {
      return {
        status: 502,
        body: {
          available: true,
          error:
            "O modelo não retornou texto para esta consulta. Tente reformular a pergunta.",
        },
      };
    }

    return {
      status: 200,
      body: {
        available: true,
        answer,
      },
    };
  } catch (error) {
    console.error("Erro na consulta Gemini:", error);
    const msg = error instanceof Error ? error.message : String(error);
    const lower = msg.toLowerCase();

    if (
      lower.includes("api_key_invalid") ||
      lower.includes("permission_denied") ||
      lower.includes("403")
    ) {
      return {
        status: 403,
        body: {
          available: true,
          error:
            "Chave da API Gemini inválida ou sem permissão. Verifique a configuração em Settings > Secrets.",
        },
      };
    }

    if (lower.includes("429") || lower.includes("resource_exhausted")) {
      return {
        status: 429,
        body: {
          available: true,
          error:
            "Limite de requisições da API Gemini atingido no momento. Aguarde alguns instantes e tente novamente.",
        },
      };
    }

    const safeMsg = msg.replace(/AIza[0-9A-Za-z_-]+/g, "[REDACTED]").slice(0, 220);
    return {
      status: 500,
      body: {
        available: true,
        error: `Falha ao consultar a inteligência artificial (${safeMsg}).`,
      },
    };
  }
}
