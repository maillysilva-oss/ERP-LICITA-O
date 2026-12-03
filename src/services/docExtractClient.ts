import { AtaARP, AtaItem } from '../types';
import { extractFileText, inferUFFromText } from '../utils';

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

export interface PreparedDocumentInput {
  fileName: string;
  mimeType: string;
  fileBase64?: string;
  documentText?: string;
}

export class DocExtractApiError extends Error {
  status: number;
  preparedInput?: PreparedDocumentInput;

  constructor(
    message: string,
    status: number,
    preparedInput?: PreparedDocumentInput
  ) {
    super(message);
    this.name = 'DocExtractApiError';
    this.status = status;
    this.preparedInput = preparedInput;
  }
}

const MAX_BINARY_BYTES = 3 * 1024 * 1024;

function delayClient(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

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

export async function prepareDocumentInput(
  file: File
): Promise<PreparedDocumentInput> {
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

async function parseDocExtractResponse<T>(
  resp: Response,
  preparedInput?: PreparedDocumentInput
): Promise<T> {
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
    throw new DocExtractApiError(msg, resp.status, preparedInput);
  }
  return data as T;
}

async function postDocExtractWithRetry<T>(
  bodyPayload: Record<string, unknown>,
  preparedInput: PreparedDocumentInput,
  onProgress?: (statusText: string) => void
): Promise<T> {
  const maxAttempts = 2;
  let lastErr: unknown = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const resp = await fetch('/api/doc-extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
      });

      if (
        (resp.status === 503 || resp.status === 502 || resp.status === 504) &&
        attempt < maxAttempts
      ) {
        onProgress?.(
          'Serviço de IA com pico de demanda — tentando novamente automaticamente...'
        );
        await delayClient(2500);
        continue;
      }

      return await parseDocExtractResponse<T>(resp, preparedInput);
    } catch (err) {
      lastErr = err;
      if (
        err instanceof DocExtractApiError &&
        err.status !== 503 &&
        err.status !== 502 &&
        err.status !== 504
      ) {
        throw err;
      }
      if (attempt < maxAttempts) {
        onProgress?.(
          'Reconectando ao serviço de IA para concluir a leitura...'
        );
        await delayClient(2200);
      }
    }
  }

  if (lastErr instanceof DocExtractApiError) {
    throw lastErr;
  }
  const msg =
    lastErr instanceof Error
      ? lastErr.message
      : 'Não foi possível comunicar com o serviço de IA.';
  throw new DocExtractApiError(msg, 503, preparedInput);
}

export async function extractAtaFromDocument(
  file: File,
  onProgress?: (statusText: string) => void
): Promise<ExtractedAtaPayload> {
  const input = await prepareDocumentInput(file);
  const data = await postDocExtractWithRetry<{
    available?: boolean;
    ata?: ExtractedAtaPayload;
  }>(
    {
      mode: 'ata',
      ...input,
    },
    input,
    onProgress
  );

  if (!data.available || !data.ata) {
    throw new DocExtractApiError(
      'Leitura automática com IA indisponível no momento. Verifique a configuração da API.',
      503,
      input
    );
  }
  return data.ata;
}

export async function extractEmpenhoFromDocument(
  file: File,
  atas: AtaARP[],
  selectedAtaId?: string,
  onProgress?: (statusText: string) => void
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

  const data = await postDocExtractWithRetry<{
    available?: boolean;
    empenho?: ExtractedEmpenhoPayload;
  }>(
    {
      mode: 'empenho',
      ...input,
      candidateAtas,
      selectedAtaId: selectedAtaId || '',
    },
    input,
    onProgress
  );

  if (!data.available || !data.empenho) {
    throw new DocExtractApiError(
      'Leitura automática com IA indisponível no momento. Verifique a configuração da API.',
      503,
      input
    );
  }
  return data.empenho;
}

// ==================== OPT-IN LOCAL NON-AI PARSER (FALLBACK) ====================
function parseBrNumber(raw: string): number {
  const cleaned = raw.replace(/R\$/gi, '').replace(/\s+/g, '').trim();
  if (!cleaned) return 0;
  const normalized =
    cleaned.includes(',') && cleaned.includes('.')
      ? cleaned.replace(/\./g, '').replace(',', '.')
      : cleaned.includes(',')
        ? cleaned.replace(',', '.')
        : cleaned;
  const n = Number(normalized.replace(/[^\d.-]/g, ''));
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function brDateToIso(dateStr: string): string {
  const m = dateStr.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
}

function detectEmpresaFromText(
  text: string
): 'print_band' | 'ag_comercio' | '' {
  const norm = text.toLowerCase();
  if (
    norm.includes('07.990.743') ||
    norm.includes('07990743') ||
    norm.includes('print band') ||
    norm.includes('printpress')
  ) {
    return 'print_band';
  }
  if (
    norm.includes('13.944.402') ||
    norm.includes('13944402') ||
    norm.includes('ag comercio') ||
    norm.includes('ag comércio')
  ) {
    return 'ag_comercio';
  }
  return '';
}

function detectOrgaoFromText(text: string): string {
  const m = text.match(
    /\b((?:PREFEITURA\s+MUNICIPAL|FUNDO\s+MUNICIPAL|HOSPITAL|SECRETARIA\s+(?:MUNICIPAL|ESTADUAL)|CONS[ÓO]RCIO|MUNIC[ÍI]PIO|UNIVERSIDADE|C[ÂA]MARA\s+MUNICIPAL|INSTITUTO)[^\n|;]{4,110})/i
  );
  return m ? m[1].replace(/\s+/g, ' ').trim().slice(0, 180) : '';
}

const KNOWN_UNITS = new Set([
  'UNIDADE',
  'UN',
  'UND',
  'UNID',
  'ROLO',
  'RL',
  'CAIXA',
  'CX',
  'FRASCO',
  'FR',
  'GALAO',
  'GALÃO',
  'GL',
  'KIT',
  'PACOTE',
  'PCT',
  'PAR',
  'MES',
  'MÊS',
  'SERVICO',
  'SERVIÇO',
  'KG',
  'LITRO',
  'L',
  'PECA',
  'PEÇA',
  'PC',
  'PÇ',
  'METRO',
  'M',
  'RESMA',
  'AMPOLA',
  'BOLSA',
  'SACO',
  'TUBO',
  'CONJUNTO',
  'CJ',
]);

function parseLocalTableItems(text: string): Array<{
  descricao: string;
  unidade: string;
  quantidade: number;
  valorUnitario: number;
}> {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 6 && !l.startsWith('[Página'));

  const items: Array<{
    descricao: string;
    unidade: string;
    quantidade: number;
    valorUnitario: number;
  }> = [];

  for (const line of lines) {
    const cols = line.includes('|')
      ? line.split('|').map((c) => c.trim()).filter(Boolean)
      : line.includes('\t')
        ? line.split('\t').map((c) => c.trim()).filter(Boolean)
        : [];

    if (cols.length >= 4) {
      const headerish = cols.join(' ').toLowerCase();
      if (
        /\b(descri[cç][aã]o|especifica[cç][aã]o)\b/.test(headerish) &&
        /\b(qtd|quant|valor|pre[cç]o)\b/.test(headerish)
      ) {
        continue;
      }

      const moneyOrNumCols: Array<{ idx: number; val: number; hasDecimal: boolean }> = [];
      let unitColIdx = -1;
      let unitLabel = 'UNIDADE';

      cols.forEach((c, idx) => {
        const up = c.toUpperCase().replace(/\./g, '').trim();
        if (unitColIdx === -1 && KNOWN_UNITS.has(up)) {
          unitColIdx = idx;
          unitLabel = up === 'UN' || up === 'UND' || up === 'UNID' ? 'UNIDADE' : up;
          return;
        }
        if (/^(?:R\$\s*)?\d[\d.,]*$/.test(c)) {
          const val = parseBrNumber(c);
          if (val > 0 || c === '0') {
            moneyOrNumCols.push({
              idx,
              val,
              hasDecimal: c.includes(',') || /\.\d{2}$/.test(c),
            });
          }
        }
      });

      const textCols = cols.filter(
        (c, idx) =>
          idx !== unitColIdx &&
          !/^(?:R\$\s*)?\d[\d.,]*$/.test(c) &&
          !/^\d{1,4}$/.test(c) &&
          c.length >= 4
      );
      const desc = textCols.join(' ').replace(/\s+/g, ' ').trim().slice(0, 420);

      if (desc && moneyOrNumCols.length >= 2) {
        const usableNums = moneyOrNumCols.filter(
          (n, pos) => !(pos === 0 && n.idx === 0 && !n.hasDecimal && moneyOrNumCols.length >= 3)
        );
        if (usableNums.length >= 2) {
          let qty = usableNums[0].val;
          let unitVal = usableNums[1].val;
          if (usableNums.length >= 3) {
            const total = usableNums[usableNums.length - 1].val;
            const u = usableNums[usableNums.length - 2].val;
            const q = usableNums[usableNums.length - 3].val;
            if (q > 0 && u > 0 && total > 0 && Math.abs(q * u - total) <= Math.max(1, total * 0.05)) {
              qty = q;
              unitVal = u;
            }
          }
          if (qty > 0 && unitVal >= 0) {
            const prefixItem =
              /^\d{1,3}$/.test(cols[0]) ? `[Item ${cols[0]}] ` : '';
            items.push({
              descricao: `${prefixItem}${desc}`.slice(0, 500),
              unidade: unitLabel,
              quantidade: qty,
              valorUnitario: unitVal,
            });
          }
        }
      }
      continue;
    }

    // Single-line Lote/Item pattern fallback
    const loteItemMatch = line.match(
      /^(?:LOTE|ITEM)\s*(?:N[Oº°.]*)?\s*0*([A-Za-z0-9]+)\s*[-:–]?\s*(.{8,240}?)\s+(?:QTD|QUANT(?:IDADE)?)\s*[:=]?\s*([\d.,]+).*?(?:R\$|UNIT(?:[ÁA]RIO)?)\s*[:=]?\s*([\d.,]+)/i
    );
    if (loteItemMatch) {
      const qty = parseBrNumber(loteItemMatch[3]);
      const unitVal = parseBrNumber(loteItemMatch[4]);
      if (qty > 0) {
        items.push({
          descricao: `[Item ${loteItemMatch[1]}] ${loteItemMatch[2].trim()}`.slice(0, 500),
          unidade: 'UNIDADE',
          quantidade: qty,
          valorUnitario: unitVal,
        });
      }
    }
  }

  return items.slice(0, 100);
}

export function extractAtaLocally(
  input: PreparedDocumentInput
): ExtractedAtaPayload {
  const text = input.documentText || '';
  const numMatch = text.match(
    /(?:ATA\s+DE\s+REGISTRO\s+DE\s+PRE[ÇC]OS|ARP|CONTRATO)\s*(?:N[º°o.]*)?\s*([0-9]+(?:\/[0-9]{2,4})?)/i
  );
  const orgao = detectOrgaoFromText(text);
  const ufMatch =
    text.match(/\b([A-Z]{2})\b(?=\s*[-–/]\s*(?:CEP|\d{5})|$)/m) ||
    orgao.match(/[-/]\s*([A-Z]{2})\b/);
  const uf = (ufMatch?.[1] || inferUFFromText(orgao || text)).toUpperCase().slice(0, 2);
  const objMatch = text.match(/OBJETO\s*[:\-]\s*([^\n]{8,320})/i);
  const vigMatch = text.match(
    /(?:VIG[ÊE]NCIA|VALIDADE|T[ÉE]RMINO)[^\d\n]{0,40}(\d{2}\/\d{2}\/\d{4})/i
  );
  const totalMatch = text.match(
    /(?:VALOR\s+(?:TOTAL|GLOBAL)|TOTAL\s+GERAL)[^\d\n]{0,30}(?:R\$\s*)?([\d.]+,\d{2})/i
  );
  const semAdesao =
    /vedada\s+a\s+ades[ãa]o|n[ãa]o\s+(?:ser[áa]\s+)?permitid[oa]\s+a?\s*ades[ãa]o|sem\s+ades[ãa]o/i.test(
      text
    );

  const itens = parseLocalTableItems(text);
  const sumItens = itens.reduce(
    (acc, i) => acc + i.quantidade * i.valorUnitario,
    0
  );
  const parsedTotal = totalMatch ? parseBrNumber(totalMatch[1]) : 0;

  return {
    numero: numMatch
      ? `${/contrato/i.test(numMatch[0]) ? 'Contrato' : 'ARP'} ${numMatch[1]}`
      : input.fileName.replace(/\.[^.]+$/, '').slice(0, 80),
    orgao,
    uf,
    empresa: detectEmpresaFromText(text),
    objeto: objMatch ? objMatch[1].replace(/\s+/g, ' ').trim().slice(0, 350) : '',
    adesao: semAdesao ? 'SEM' : 'COM',
    vigenca: vigMatch ? brDateToIso(vigMatch[1]) : '',
    valorTotal:
      sumItens > 0 ? Number(sumItens.toFixed(2)) : Number(parsedTotal.toFixed(2)),
    itens,
  };
}

export function extractEmpenhoLocally(
  input: PreparedDocumentInput,
  atas: AtaARP[],
  selectedAtaId?: string
): ExtractedEmpenhoPayload {
  const text = input.documentText || '';
  const isDispensa = /dispensa\s+de\s+licita[cç][aã]o/i.test(text);
  const numMatch = text.match(
    /(?:NOTA\s+DE\s+EMPENHO|EMPENHO|ORDEM\s+DE\s+FORNECIMENTO|AUTORIZA[CÇ][AÃ]O\s+DE\s+FORNECIMENTO|DISPENSA|NE|OF|AF)\s*(?:N[º°o.]*)?\s*([0-9]+(?:[/-][0-9]{2,4})?)/i
  );
  const ataRefMatch = text.match(
    /(?:ATA|ARP|PREG[ÃA]O|CONTRATO)\s*(?:N[º°o.]*)?\s*([0-9]+\/[0-9]{2,4})/i
  );
  const emiMatch = text.match(
    /(?:DATA\s+(?:DE\s+)?EMISS[ÃA]O|EMITIDO\s+EM|DATA)[^\d\n]{0,25}(\d{2}\/\d{2}\/\d{4})/i
  );
  const prazoMatch = text.match(
    /(?:PRAZO\s+DE\s+ENTREGA|ENTREGAR\s+AT[ÉE]|VENCIMENTO)[^\d\n]{0,30}(\d{2}\/\d{2}\/\d{4})/i
  );
  const totalMatch = text.match(
    /(?:VALOR\s+(?:TOTAL|DO\s+EMPENHO)|TOTAL\s+GERAL)[^\d\n]{0,30}(?:R\$\s*)?([\d.]+,\d{2})/i
  );

  const itens = parseLocalTableItems(text).map((it) => ({
    ...it,
    matchedAtaItemId: 0,
  }));
  const sumItens = itens.reduce(
    (acc, i) => acc + i.quantidade * i.valorUnitario,
    0
  );
  const parsedVal = totalMatch ? parseBrNumber(totalMatch[1]) : 0;

  const basePayload: ExtractedEmpenhoPayload = {
    tipo: isDispensa ? 'Dispensa' : 'Empenho',
    numero: numMatch
      ? `${isDispensa ? 'Dispensa' : 'NE'} ${numMatch[1]}`
      : input.fileName.replace(/\.[^.]+$/, '').slice(0, 80),
    orgao: detectOrgaoFromText(text),
    empresa: detectEmpresaFromText(text),
    dataVenda: emiMatch ? brDateToIso(emiMatch[1]) : '',
    prazo: prazoMatch ? brDateToIso(prazoMatch[1]) : '',
    valor:
      parsedVal > 0 ? Number(parsedVal.toFixed(2)) : Number(sumItens.toFixed(2)),
    ataNumeroReferencia: ataRefMatch ? ataRefMatch[1] : '',
    suggestedAtaId: selectedAtaId || '',
    itens,
  };

  if (!basePayload.suggestedAtaId) {
    const bestAta = findBestMatchingAta(basePayload, atas);
    if (bestAta) basePayload.suggestedAtaId = String(bestAta.id);
  }

  return basePayload;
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
