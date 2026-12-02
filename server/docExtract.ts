import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

export interface CandidateAtaItemInput {
  id: number;
  descricao: string;
  unidade: string;
  valorUnitario: number;
}

export interface CandidateAtaInput {
  id: number;
  numero: string;
  orgao: string;
  itens: CandidateAtaItemInput[];
}

export interface DocExtractRequest {
  mode?: unknown;
  fileName?: unknown;
  mimeType?: unknown;
  fileBase64?: unknown;
  documentText?: unknown;
  candidateAtas?: unknown;
  selectedAtaId?: unknown;
}

export interface ExtractedAtaItem {
  descricao: string;
  unidade: string;
  quantidade: number;
  valorUnitario: number;
}

export interface ExtractedAtaData {
  numero: string;
  orgao: string;
  uf: string;
  empresa: "print_band" | "ag_comercio" | "";
  objeto: string;
  adesao: "COM" | "SEM";
  vigenca: string;
  valorTotal: number;
  itens: ExtractedAtaItem[];
}

export interface ExtractedEmpenhoItem {
  descricao: string;
  unidade: string;
  quantidade: number;
  valorUnitario: number;
  matchedAtaItemId: number;
}

export interface ExtractedEmpenhoData {
  tipo: "Empenho" | "Dispensa";
  numero: string;
  orgao: string;
  empresa: "print_band" | "ag_comercio" | "";
  dataVenda: string;
  prazo: string;
  valor: number;
  ataNumeroReferencia: string;
  suggestedAtaId: string;
  itens: ExtractedEmpenhoItem[];
}

export interface DocExtractResult {
  status: number;
  body: {
    available: boolean;
    ata?: ExtractedAtaData;
    empenho?: ExtractedEmpenhoData;
    error?: string;
    reason?: string;
  };
}

const KNOWN_COMPANIES_CONTEXT = `Empresas do grupo (para identificar o campo "empresa" pelo CNPJ ou Razão Social no documento, se constar):
- "print_band": Print Band Produtos e Serviços para Saúde Eireli / PrintPress (CNPJ 30.892.345/0001-10 ou nomes Print Band / PrintPress)
- "ag_comercio": AG Comércio de Máquinas e Equipamentos para Saúde (CNPJ 45.123.789/0001-22 ou nome AG Comércio)
Se não for possível identificar qual das duas empresas está no documento, retorne "" para "empresa".`;

function normalizeDateYYYYMMDD(val: unknown): string {
  const s = String(val ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const br = s.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (br) return `${br[3]}-${br[2]}-${br[1]}`;
  return "";
}

function cleanPositiveNum(val: unknown): number {
  if (typeof val === "number") {
    return Number.isFinite(val) && val >= 0 ? val : 0;
  }
  const raw = String(val ?? "").trim();
  if (!raw) return 0;
  const normalized =
    raw.includes(",") && raw.includes(".")
      ? raw.replace(/\./g, "").replace(",", ".")
      : raw.includes(",")
      ? raw.replace(",", ".")
      : raw;
  const n = Number(normalized.replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientError(msg: string): boolean {
  const lower = msg.toLowerCase();
  return (
    lower.includes("503") ||
    lower.includes("unavailable") ||
    lower.includes("high demand") ||
    lower.includes("overloaded") ||
    lower.includes("internal") ||
    lower.includes("timeout") ||
    lower.includes("econnreset")
  );
}

async function generateJsonWithRetry(
  ai: GoogleGenAI,
  parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>,
  systemInstruction: string,
  responseSchema: Record<string, unknown>
): Promise<string> {
  const attempts: Array<{ model: string; useLowThinking: boolean; waitMs: number }> = [
    { model: "gemini-4-hydrogen", useLowThinking: true, waitMs: 0 },
    { model: "gemini-4-hydrogen", useLowThinking: true, waitMs: 900 },
    { model: "gemini-3.1-flash-lite", useLowThinking: false, waitMs: 600 },
    { model: "gemini-3.1-flash-lite", useLowThinking: false, waitMs: 1400 },
  ];

  let lastError: unknown = null;

  for (const attempt of attempts) {
    if (attempt.waitMs > 0) {
      await delay(attempt.waitMs);
    }
    try {
      const response = await ai.models.generateContent({
        model: attempt.model,
        contents: { parts },
        config: {
          systemInstruction,
          ...(attempt.useLowThinking
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
          responseMimeType: "application/json",
          responseSchema,
        },
      });
      const text = response.text?.trim();
      if (text) return text;
      lastError = new Error("Resposta vazia do modelo.");
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (!isTransientError(msg)) {
        throw err;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error(String(lastError || "Falha na leitura do documento."));
}

export async function runDocExtractQuery(
  payload: DocExtractRequest
): Promise<DocExtractResult> {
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

  const mode = payload?.mode === "empenho" ? "empenho" : "ata";
  const fileName =
    typeof payload?.fileName === "string"
      ? payload.fileName.slice(0, 200)
      : "documento.pdf";
  const mimeType =
    typeof payload?.mimeType === "string" ? payload.mimeType : "application/pdf";
  const fileBase64 =
    typeof payload?.fileBase64 === "string" ? payload.fileBase64.trim() : "";
  const documentText =
    typeof payload?.documentText === "string"
      ? payload.documentText.trim().slice(0, 120000)
      : "";

  if (!fileBase64 && !documentText) {
    return {
      status: 400,
      body: {
        available: true,
        error: "Envie o arquivo PDF ou conteúdo do documento para leitura.",
      },
    };
  }

  const allowedBinaryMime = [
    "application/pdf",
    "image/png",
    "image/jpeg",
    "image/webp",
  ].includes(mimeType)
    ? mimeType
    : "application/pdf";

  const candidateAtas: CandidateAtaInput[] = Array.isArray(payload?.candidateAtas)
    ? (payload.candidateAtas as CandidateAtaInput[]).slice(0, 40).map((a) => ({
        id: Number(a?.id || 0),
        numero: String(a?.numero || "").slice(0, 100),
        orgao: String(a?.orgao || "").slice(0, 200),
        itens: Array.isArray(a?.itens)
          ? a.itens.slice(0, 100).map((it) => ({
              id: Number(it?.id || 0),
              descricao: String(it?.descricao || "").slice(0, 300),
              unidade: String(it?.unidade || "UNIDADE").slice(0, 40),
              valorUnitario: cleanPositiveNum(it?.valorUnitario),
            }))
          : [],
      }))
    : [];

  const selectedAtaId =
    typeof payload?.selectedAtaId === "string"
      ? payload.selectedAtaId.trim()
      : "";

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });

    if (mode === "ata") {
      const promptText = `Analise o documento anexo ("${fileName}") — que pode ser uma Ata de Registro de Preços (ARP), Termo de Contrato, Homologação ou Planilha de Itens.

Extraia com precisão os dados cadastrais e TODOS os itens da tabela/planilha presente no documento:
- numero: número da Ata ou Contrato (ex.: "ARP 042/2026", "Contrato 015/2026"). Se não houver, use referência do pregão ou nome curto.
- orgao: nome do órgão público gerenciador/contratante (ex.: "Prefeitura Municipal de Londrina/PR", "Fundo Municipal de Saúde de Rio Verde/GO").
- uf: sigla do estado com 2 letras maiúsculas (ex.: "PR", "GO", "SP"). Deduza pelo órgão/cidade/CNPJ se não estiver explícita.
- empresa: "print_band", "ag_comercio" ou "".
- objeto: resumo objetivo do objeto contratado/registrado (até 350 caracteres).
- adesao: "COM" se permitir adesão/carona ou se não proibir expressamente; "SEM" apenas se proibir adesão/carona.
- vigenca: data final da vigência no formato YYYY-MM-DD (se houver prazo de 12 meses a partir da assinatura, calcule a data final; se não houver data identificável, retorne "").
- valorTotal: valor global total da ata/contrato em número decimal (ex.: 15400.50).
- itens: lista completa dos itens da tabela/planilha no documento. Para cada linha/item da tabela:
  - descricao: descrição do produto/serviço (máx. 450 caracteres).
  - unidade: unidade de medida em maiúsculas (ex.: "UNIDADE", "CAIXA", "FRASCO", "ROLO", "PAR", "MÊS", "SERVIÇO").
  - quantidade: quantidade registrada na ata/contrato (número).
  - valorUnitario: preço unitário em reais (número decimal). Atenção para não confundir valor unitário com valor total da linha!

${KNOWN_COMPANIES_CONTEXT}

${documentText ? `\nCONTEÚDO EXTRAÍDO DO DOCUMENTO:\n${documentText}` : ""}`;

      const parts: Array<
        | { text: string }
        | { inlineData: { mimeType: string; data: string } }
      > = [];
      if (fileBase64) {
        parts.push({
          inlineData: { mimeType: allowedBinaryMime, data: fileBase64 },
        });
      }
      parts.push({ text: promptText });

      const jsonText = await generateJsonWithRetry(
        ai,
        parts,
        "Você é um extrator de dados estruturados especializado em Atas de Registro de Preços, Contratos Administrativos e Planilhas Licitatórias brasileiras. Extraia exclusivamente o que está no documento, sem inventar itens ou valores.",
        {
          type: Type.OBJECT,
          properties: {
            numero: { type: Type.STRING },
            orgao: { type: Type.STRING },
            uf: { type: Type.STRING },
            empresa: { type: Type.STRING },
            objeto: { type: Type.STRING },
            adesao: { type: Type.STRING },
            vigenca: { type: Type.STRING },
            valorTotal: { type: Type.NUMBER },
            itens: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  descricao: { type: Type.STRING },
                  unidade: { type: Type.STRING },
                  quantidade: { type: Type.NUMBER },
                  valorUnitario: { type: Type.NUMBER },
                },
              },
            },
          },
        }
      );

      const parsed = JSON.parse(jsonText) as Record<string, unknown>;
      const rawItens = Array.isArray(parsed.itens) ? parsed.itens : [];
      const itens: ExtractedAtaItem[] = rawItens
        .slice(0, 100)
        .map((row) => {
          const r = (row || {}) as Record<string, unknown>;
          return {
            descricao: String(r.descricao || "").trim().slice(0, 500),
            unidade: String(r.unidade || "UNIDADE")
              .trim()
              .toUpperCase()
              .slice(0, 40),
            quantidade: cleanPositiveNum(r.quantidade),
            valorUnitario: cleanPositiveNum(r.valorUnitario),
          };
        })
        .filter((i) => i.descricao.length > 0);

      const sumItens = itens.reduce(
        (acc, i) => acc + i.quantidade * i.valorUnitario,
        0
      );
      const parsedTotal = cleanPositiveNum(parsed.valorTotal);

      const ata: ExtractedAtaData = {
        numero: String(parsed.numero || "").trim().slice(0, 100),
        orgao: String(parsed.orgao || "").trim().slice(0, 200),
        uf: String(parsed.uf || "")
          .trim()
          .toUpperCase()
          .replace(/[^A-Z]/g, "")
          .slice(0, 2),
        empresa:
          parsed.empresa === "ag_comercio"
            ? "ag_comercio"
            : parsed.empresa === "print_band"
            ? "print_band"
            : "",
        objeto: String(parsed.objeto || "").trim().slice(0, 500),
        adesao: parsed.adesao === "SEM" ? "SEM" : "COM",
        vigenca: normalizeDateYYYYMMDD(parsed.vigenca),
        valorTotal:
          sumItens > 0
            ? Number(sumItens.toFixed(2))
            : Number(parsedTotal.toFixed(2)),
        itens,
      };

      return {
        status: 200,
        body: { available: true, ata },
      };
    }

    // MODE: EMPENHO
    const atasContextText =
      candidateAtas.length > 0
        ? `\nATAS CADASTRADAS NO SISTEMA (para identificar o vínculo "suggestedAtaId" e fazer a correspondência exata de cada item no campo "matchedAtaItemId"):\n${JSON.stringify(
            candidateAtas.map((a) => ({
              ataId: String(a.id),
              selecionadaAtualmente: selectedAtaId === String(a.id),
              numero: a.numero,
              orgao: a.orgao,
              itens: a.itens,
            })),
            null,
            2
          ).slice(0, 35000)}`
        : "";

    const empenhoPrompt = `Analise o documento anexo ("${fileName}") — uma Nota de Empenho (NE), Ordem de Fornecimento (OF), Autorização de Fornecimento (AF) ou Dispensa.

Extraia com precisão:
- tipo: "Dispensa" se o documento indicar dispensa de licitação / contratação direta, caso contrário "Empenho".
- numero: número da Nota de Empenho / OF / AF (ex.: "NE 2026/00412", "AF 105/2026").
- orgao: nome do órgão público emitente / comprador.
- empresa: "print_band", "ag_comercio" ou "" (identificando o credor/fornecedor pelo CNPJ ou razão social).
- dataVenda: data de emissão do empenho/autorização no formato YYYY-MM-DD (ou "" se não houver).
- prazo: data limite de entrega no formato YYYY-MM-DD (se houver prazo em dias úteis/corridos a partir da emissão, calcule; se não houver, retorne "").
- valor: valor total da Nota de Empenho em reais (número decimal).
- ataNumeroReferencia: número da Ata/Pregão/Contrato citado no empenho, se houver.
- suggestedAtaId: se houver uma Ata correspondente na lista "ATAS CADASTRADAS NO SISTEMA" abaixo (ou se "selecionadaAtualmente" for true e compatível), retorne exatamente o "ataId" (string); senão retorne "".
- itens: lista de todos os itens/materiais solicitados no empenho:
  - descricao: descrição do item no empenho.
  - unidade: unidade em maiúsculas.
  - quantidade: quantidade empenhada/solicitada (número).
  - valorUnitario: valor unitário do item (número).
  - matchedAtaItemId: ID numérico ("id") do item correspondente dentro da lista de itens da Ata selecionada/sugerida (considere similaridade semântica, código/medida e valor unitário aproximado). Se não houver correspondência segura, retorne 0.

${KNOWN_COMPANIES_CONTEXT}
${atasContextText}
${documentText ? `\nCONTEÚDO EXTRAÍDO DO DOCUMENTO:\n${documentText}` : ""}`;

    const parts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [];
    if (fileBase64) {
      parts.push({
        inlineData: { mimeType: allowedBinaryMime, data: fileBase64 },
      });
    }
    parts.push({ text: empenhoPrompt });

    const jsonText = await generateJsonWithRetry(
      ai,
      parts,
      "Você é um extrator de dados estruturados especializado em Notas de Empenho, Ordens de Fornecimento e Autorizações de Fornecimento públicas brasileiras. Extraia exclusivamente os dados presentes no documento e faça o vínculo preciso com os itens da Ata fornecida.",
      {
        type: Type.OBJECT,
        properties: {
          tipo: { type: Type.STRING },
          numero: { type: Type.STRING },
          orgao: { type: Type.STRING },
          empresa: { type: Type.STRING },
          dataVenda: { type: Type.STRING },
          prazo: { type: Type.STRING },
          valor: { type: Type.NUMBER },
          ataNumeroReferencia: { type: Type.STRING },
          suggestedAtaId: { type: Type.STRING },
          itens: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                descricao: { type: Type.STRING },
                unidade: { type: Type.STRING },
                quantidade: { type: Type.NUMBER },
                valorUnitario: { type: Type.NUMBER },
                matchedAtaItemId: { type: Type.INTEGER },
              },
            },
          },
        },
      }
    );

    const parsed = JSON.parse(jsonText) as Record<string, unknown>;
    const rawItens = Array.isArray(parsed.itens) ? parsed.itens : [];
    const itens: ExtractedEmpenhoItem[] = rawItens
      .slice(0, 100)
      .map((row) => {
        const r = (row || {}) as Record<string, unknown>;
        return {
          descricao: String(r.descricao || "").trim().slice(0, 500),
          unidade: String(r.unidade || "UNIDADE")
            .trim()
            .toUpperCase()
            .slice(0, 40),
          quantidade: cleanPositiveNum(r.quantidade),
          valorUnitario: cleanPositiveNum(r.valorUnitario),
          matchedAtaItemId: Math.max(
            0,
            Math.floor(Number(r.matchedAtaItemId || 0))
          ),
        };
      })
      .filter((i) => i.descricao.length > 0 && i.quantidade > 0);

    const sumItens = itens.reduce(
      (acc, i) => acc + i.quantidade * i.valorUnitario,
      0
    );
    const parsedValor = cleanPositiveNum(parsed.valor);

    const empenho: ExtractedEmpenhoData = {
      tipo: parsed.tipo === "Dispensa" ? "Dispensa" : "Empenho",
      numero: String(parsed.numero || "").trim().slice(0, 100),
      orgao: String(parsed.orgao || "").trim().slice(0, 200),
      empresa:
        parsed.empresa === "ag_comercio"
          ? "ag_comercio"
          : parsed.empresa === "print_band"
          ? "print_band"
          : "",
      dataVenda: normalizeDateYYYYMMDD(parsed.dataVenda),
      prazo: normalizeDateYYYYMMDD(parsed.prazo),
      valor:
        parsedValor > 0
          ? Number(parsedValor.toFixed(2))
          : Number(sumItens.toFixed(2)),
      ataNumeroReferencia: String(parsed.ataNumeroReferencia || "")
        .trim()
        .slice(0, 100),
      suggestedAtaId: String(parsed.suggestedAtaId || "").trim().slice(0, 64),
      itens,
    };

    return {
      status: 200,
      body: { available: true, empenho },
    };
  } catch (error) {
    console.error("Erro na extração de documento Gemini:", error);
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

    if (isTransientError(msg)) {
      return {
        status: 503,
        body: {
          available: true,
          error:
            "O serviço de IA está com pico temporário de demanda (503). Aguarde alguns segundos e tente importar o arquivo novamente.",
        },
      };
    }

    const safeMsg = msg.replace(/AIza[0-9A-Za-z_-]+/g, "[REDACTED]").slice(0, 220);
    return {
      status: 500,
      body: {
        available: true,
        error: `Falha ao ler o documento com IA (${safeMsg}).`,
      },
    };
  }
}
