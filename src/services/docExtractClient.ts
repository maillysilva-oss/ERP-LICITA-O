import { AtaARP, AtaItem } from '../types';
import { extractFileText } from '../utils';

export interface ExtractedAtaPayload {
  numero: string;
  orgao: string;
  uf: string;
  empresa: 'print_band' | 'ag_comercio' | '';
  objeto: string;
  adesao: 'COM' | 'SEM';
  vigenca: string;
  valorTotal: number;
  itens: Array<{
    descricao: string;
    unidade: string;
    quantidade: number;
    valorUnitario: number;
  }>;
}

export interface ExtractedEmpenhoItemPayload {
  descricao: string;
  unidade: string;
  quantidade: number;
  valorUnitario: number;
  matchedAtaItemId: number;
}

export interface ExtractedEmpenhoPayload {
  tipo: 'Empenho' | 'Dispensa';
  numero: string;
  orgao: string;
  empresa: 'print_band' | 'ag_comercio' | '';
  dataVenda: string;
  prazo: string;
  valor: number;
  ataNumeroReferencia: string;
  suggestedAtaId: string;
  itens: ExtractedEmpenhoItemPayload[];
}

const MAX_BINARY_BYTES = 3 * 1024 * 1024;

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Falha ao ler arquivo local.'));
    reader.readAsDataURL(file);
  });
}

async function prepareDocumentInput(file: File): Promise<{
  fileName: string;
  mimeType: string;
  fileBase64?: string;
  documentText?: string;
}> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const isPdf = ext === 'pdf' || file.type === 'application/pdf';
  const isImage =
    ['png', 'jpg', 'jpeg', 'webp'].includes(ext) ||
    file.type.startsWith('image/');

  if (isPdf) {
    const extractedText = await extractFileText(file);
    const nonSpaceLen = extractedText.replace(/\s+/g, '').length;
    if (nonSpaceLen >= 80 && !extractedText.startsWith('[Erro ao extrair')) {
      return {
        fileName: file.name,
        mimeType: 'application/pdf',
        documentText: extractedText,
      };
    }
    if (file.size <= MAX_BINARY_BYTES) {
      const fileBase64 = await readFileAsBase64(file);
      return {
        fileName: file.name,
        mimeType: 'application/pdf',
        fileBase64,
      };
    }
    throw new Error(
      'Este PDF parece ser digitalizado (imagem) e ultrapassa 3 MB. Reduza o tamanho do PDF ou exporte em Excel/texto.'
    );
  }

  if (isImage) {
    if (file.size > MAX_BINARY_BYTES) {
      throw new Error('A imagem ultrapassa 3 MB. Envie uma imagem menor.');
    }
    const fileBase64 = await readFileAsBase64(file);
    const mimeType =
      file.type ||
      (ext === 'png'
        ? 'image/png'
        : ext === 'webp'
          ? 'image/webp'
          : 'image/jpeg');
    return {
      fileName: file.name,
      mimeType,
      fileBase64,
    };
  }

  const documentText = await extractFileText(file);
  if (!documentText || documentText.startsWith('[Erro ao extrair')) {
    throw new Error(
      'Não foi possível ler este arquivo. Envie em PDF, XLSX, XLS, DOCX, CSV, TXT ou imagem.'
    );
  }
  return {
    fileName: file.name,
    mimeType: file.type || 'text/plain',
    documentText,
  };
}

async function parseDocExtractResponse<T>(resp: Response): Promise<T> {
  const rawText = await resp.text();
  let data: Record<string, unknown> = {};
  try {
    data = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    data = {};
  }

  if (!resp.ok || typeof data.error === 'string') {
    const cleanRaw = rawText
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 160);
    const msg =
      typeof data.error === 'string' && data.error.trim()
        ? data.error
        : cleanRaw
          ? `Erro ao analisar documento (HTTP ${resp.status}): ${cleanRaw}`
          : `Erro ao analisar documento (HTTP ${resp.status}).`;
    throw new Error(msg);
  }
  return data as T;
}

export async function extractAtaFromDocument(
  file: File
): Promise<ExtractedAtaPayload> {
  const input = await prepareDocumentInput(file);
  const resp = await fetch('/api/doc-extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: 'ata',
      ...input,
    }),
  });

  const data = await parseDocExtractResponse<{
    available?: boolean;
    ata?: ExtractedAtaPayload;
  }>(resp);

  if (!data.available || !data.ata) {
    throw new Error(
      'Leitura automática com IA indisponível no momento. Verifique a configuração da API.'
    );
  }
  return data.ata;
}

export async function extractEmpenhoFromDocument(
  file: File,
  atas: AtaARP[],
  selectedAtaId?: string
): Promise<ExtractedEmpenhoPayload> {
  const input = await prepareDocumentInput(file);
  const candidateAtas = atas.slice(0, 40).map((a) => ({
    id: a.id,
    numero: a.numero,
    orgao: a.orgao,
    itens: (a.itens || []).slice(0, 100).map((it) => ({
      id: it.id,
      descricao: it.descricao,
      unidade: it.unidade,
      valorUnitario: it.valorUnitario,
    })),
  }));

  const resp = await fetch('/api/doc-extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: 'empenho',
      ...input,
      candidateAtas,
      selectedAtaId: selectedAtaId || '',
    }),
  });

  const data = await parseDocExtractResponse<{
    available?: boolean;
    empenho?: ExtractedEmpenhoPayload;
  }>(resp);

  if (!data.available || !data.empenho) {
    throw new Error(
      'Leitura automática com IA indisponível no momento. Verifique a configuração da API.'
    );
  }
  return data.empenho;
}

function normalizeMatchTokens(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

export function findBestMatchingAta(
  extracted: ExtractedEmpenhoPayload,
  atas: AtaARP[]
): AtaARP | null {
  if (atas.length === 0) return null;

  if (extracted.suggestedAtaId) {
    const direct = atas.find(
      (a) => String(a.id) === String(extracted.suggestedAtaId)
    );
    if (direct) return direct;
  }

  const refNorm = extracted.ataNumeroReferencia
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  if (refNorm.length >= 3) {
    const byNum = atas.find((a) => {
      const aNorm = a.numero.toLowerCase().replace(/[^a-z0-9]/g, '');
      return aNorm.includes(refNorm) || refNorm.includes(aNorm);
    });
    if (byNum) return byNum;
  }

  const orgaoTokens = new Set(normalizeMatchTokens(extracted.orgao));
  if (orgaoTokens.size > 0) {
    let best: { ata: AtaARP; score: number } | null = null;
    for (const ata of atas) {
      const aTokens = normalizeMatchTokens(ata.orgao);
      let hits = 0;
      aTokens.forEach((t) => {
        if (orgaoTokens.has(t)) hits += 1;
      });
      const score = aTokens.length > 0 ? hits / aTokens.length : 0;
      if (score >= 0.45 && (!best || score > best.score)) {
        best = { ata, score };
      }
    }
    if (best) return best.ata;
  }

  return null;
}

export function matchEmpenhoItemsToAta(
  extractedItems: ExtractedEmpenhoItemPayload[],
  ataItems: AtaItem[]
): {
  baixaMap: Record<number, number>;
  matchedCount: number;
  unmatchedItems: ExtractedEmpenhoItemPayload[];
} {
  const baixaMap: Record<number, number> = {};
  const unmatchedItems: ExtractedEmpenhoItemPayload[] = [];
  let matchedCount = 0;

  if (!ataItems.length || !extractedItems.length) {
    return {
      baixaMap,
      matchedCount: 0,
      unmatchedItems: [...extractedItems],
    };
  }

  const ataById = new Map<number, AtaItem>(ataItems.map((i) => [i.id, i]));

  const extractLoteItemNums = (text: string) => {
    const norm = text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    const loteMatch = norm.match(/\blote\s*(?:n[o°º.]*)?\s*0*([a-z0-9]+)/i);
    const itemMatch = norm.match(/\bitem\s*(?:n[o°º.]*)?\s*0*([a-z0-9]+)/i);
    return {
      lote: loteMatch ? loteMatch[1] : '',
      item: itemMatch ? itemMatch[1] : '',
    };
  };

  for (const extItem of extractedItems) {
    let target: AtaItem | undefined =
      extItem.matchedAtaItemId > 0
        ? ataById.get(extItem.matchedAtaItemId)
        : undefined;

    if (!target) {
      const extTokens = normalizeMatchTokens(extItem.descricao);
      const extTokenSet = new Set(extTokens);
      const extRef = extractLoteItemNums(extItem.descricao);
      let bestScore = 0;

      for (const candidate of ataItems) {
        const candTokens = normalizeMatchTokens(candidate.descricao);
        if (candTokens.length === 0 || extTokens.length === 0) continue;

        let overlap = 0;
        for (const t of candTokens) {
          if (extTokenSet.has(t)) overlap += 1;
        }
        const jaccard =
          overlap /
          Math.max(1, new Set([...candTokens, ...extTokens]).size);

        let priceBonus = 0;
        if (
          extItem.valorUnitario > 0 &&
          candidate.valorUnitario > 0 &&
          Math.abs(extItem.valorUnitario - candidate.valorUnitario) /
            Math.max(extItem.valorUnitario, candidate.valorUnitario) <=
            0.05
        ) {
          priceBonus = 0.25;
        }

        const candRef = extractLoteItemNums(candidate.descricao);
        let refBonus = 0;
        if (extRef.lote && candRef.lote && extRef.lote === candRef.lote) {
          refBonus += 0.18;
        }
        if (extRef.item && candRef.item && extRef.item === candRef.item) {
          refBonus += 0.22;
        }

        const totalScore = jaccard + priceBonus + refBonus;
        if (totalScore > bestScore && totalScore >= 0.35) {
          bestScore = totalScore;
          target = candidate;
        }
      }
    }

    if (target) {
      baixaMap[target.id] = Number(
        ((baixaMap[target.id] || 0) + Number(extItem.quantidade || 0)).toFixed(4)
      );
      matchedCount += 1;
    } else {
      unmatchedItems.push(extItem);
    }
  }

  return { baixaMap, matchedCount, unmatchedItems };
}
