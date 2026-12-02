import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import {
  AppState,
  Attachment,
  BRAZIL_STATES,
  DEFAULT_KANBAN_COLS,
  DeadlineEntry,
  EMPRESAS,
  EmpenhoItem,
  EmpresaOption,
  FolderFile,
  PROPONENTE_PRESETS,
  STORAGE_KEY,
} from './types';

export function getAtaItemConsumedQty(
  ataId: number,
  ataItemId: number,
  empenhos: EmpenhoItem[],
  excludeEmpenhoId?: number | null
): number {
  return empenhos.reduce((acc, emp) => {
    if (String(emp.ataId) !== String(ataId)) return acc;
    if (excludeEmpenhoId && emp.id === excludeEmpenhoId) return acc;
    const match = (emp.itensBaixa || []).find(
      (b) => Number(b.ataItemId) === Number(ataItemId)
    );
    return acc + Number(match?.quantidade || 0);
  }, 0);
}

export function getEmpresaMeta(empresa?: string): EmpresaOption | null {
  return EMPRESAS.find((e) => e.id === empresa) || null;
}

declare global {
  interface Window {
    pdfjsLib?: {
      GlobalWorkerOptions: { workerSrc: string };
      getDocument: (params: { data: ArrayBuffer }) => {
        promise: Promise<{
          numPages: number;
          getPage: (pageNumber: number) => Promise<{
            getTextContent: () => Promise<{
              items: Array<{ str: string; transform?: number[] }>;
            }>;
          }>;
        }>;
      };
    };
  }
}

export function createDefaultState(): AppState {
  return {
    xp: 0,
    coins: 0,
    sound: true,
    missions: [],
    kanbanCols: JSON.parse(JSON.stringify(DEFAULT_KANBAN_COLS)),
    kanban: [],
    agenda: [],
    atas: [],
    empenhos: [],
    contratos: [],
    anexos: [],
    folderFiles: [],
    propostas: [],
  };
}

export function loadState(): AppState {
  const fallback = createDefaultState();
  try {
    const saved =
      localStorage.getItem(STORAGE_KEY) ||
      localStorage.getItem('licitaquest_pro_v3');
    if (saved) {
      const parsed = JSON.parse(saved);
      return {
        ...fallback,
        ...parsed,
        kanbanCols:
          parsed.kanbanCols && parsed.kanbanCols.length
            ? parsed.kanbanCols
            : JSON.parse(JSON.stringify(DEFAULT_KANBAN_COLS)),
      };
    }
  } catch {
    // ignore corrupted storage
  }
  return fallback;
}

export function formatBRL(v: number | string | undefined): string {
  return Number(v || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function daysUntil(dateStr?: string): number {
  if (!dateStr) return 999;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const target = new Date(dateStr + 'T00:00:00');
  return Math.round((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export function fmtDate(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().split('T')[0];
}

export function fmtDateMonthsAgo(monthsAgo: number, day = 12): string {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth() - monthsAgo, day);
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, '0');
  const d = String(target.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function inferUFFromText(text?: string): string {
  if (!text) return '';
  const upper = text.toUpperCase();
  const suffixMatch = upper.match(/(?:\/|-|\(|\s)(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)(?:\)|$|\s|,)/);
  if (suffixMatch) return suffixMatch[1];

  const normalized = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  for (const st of BRAZIL_STATES) {
    const stNorm = st.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    if (normalized.includes(stNorm)) return st.uf;
  }

  const cityHints: Record<string, string> = {
    curitiba: 'PR',
    londrina: 'PR',
    maringa: 'PR',
    cascavel: 'PR',
    'sao paulo': 'SP',
    campinas: 'SP',
    'ribeirao preto': 'SP',
    'belo horizonte': 'MG',
    uberlandia: 'MG',
    'rio de janeiro': 'RJ',
    'porto alegre': 'RS',
    florianopolis: 'SC',
    joinville: 'SC',
    salvador: 'BA',
    recife: 'PE',
    fortaleza: 'CE',
    brasilia: 'DF',
    goiania: 'GO',
    manaus: 'AM',
    belem: 'PA',
  };
  for (const [city, uf] of Object.entries(cityHints)) {
    if (normalized.includes(city)) return uf;
  }
  return '';
}

export function playDopamineSound(soundEnabled: boolean, type: 'xp' | 'win' = 'xp') {
  if (!soundEnabled) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;
    if (type === 'win') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.09);
      osc.frequency.setValueAtTime(783.99, now + 0.18);
      osc.frequency.setValueAtTime(1046.5, now + 0.27);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.start(now);
      osc.stop(now + 0.55);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.setValueAtTime(880, now + 0.08);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.start(now);
      osc.stop(now + 0.25);
    }
  } catch {
    // audio context blocked or unavailable
  }
}

export interface DroppedFileItem {
  file: File;
  relativePath: string;
}

interface WebkitFileEntry {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  file?: (success: (f: File) => void, error?: (err: unknown) => void) => void;
  createReader?: () => {
    readEntries: (
      success: (entries: WebkitFileEntry[]) => void,
      error?: (err: unknown) => void
    ) => void;
  };
}

function readAllDirectoryEntries(
  reader: NonNullable<ReturnType<NonNullable<WebkitFileEntry['createReader']>>>
): Promise<WebkitFileEntry[]> {
  return new Promise((resolve) => {
    const all: WebkitFileEntry[] = [];
    const readBatch = () => {
      reader.readEntries(
        (entries) => {
          if (!entries.length) {
            resolve(all);
          } else {
            all.push(...entries);
            readBatch();
          }
        },
        () => resolve(all)
      );
    };
    readBatch();
  });
}

function isIgnoredSystemFile(name: string): boolean {
  return (
    name === '.DS_Store' ||
    name === 'Thumbs.db' ||
    name === 'desktop.ini' ||
    name.startsWith('~$')
  );
}

async function collectEntryFiles(
  entry: WebkitFileEntry,
  parentPath = ''
): Promise<DroppedFileItem[]> {
  if (entry.isFile && entry.file) {
    return new Promise((resolve) => {
      entry.file!(
        (file) => {
          if (isIgnoredSystemFile(file.name)) {
            resolve([]);
            return;
          }
          const rel = parentPath ? `${parentPath}/${file.name}` : file.name;
          resolve([{ file, relativePath: rel }]);
        },
        () => resolve([])
      );
    });
  }

  if (entry.isDirectory && entry.createReader) {
    const dirPath = parentPath ? `${parentPath}/${entry.name}` : entry.name;
    const entries = await readAllDirectoryEntries(entry.createReader());
    const nested = await Promise.all(
      entries.map((child) => collectEntryFiles(child, dirPath))
    );
    return nested.flat();
  }

  return [];
}

export async function extractDroppedFiles(
  dataTransfer: DataTransfer | null
): Promise<DroppedFileItem[]> {
  if (!dataTransfer) return [];

  const items = Array.from(dataTransfer.items || []);
  const fallbackFiles = Array.from(dataTransfer.files || []);
  const entries = items
    .map((item) => {
      const withEntry = item as DataTransferItem & {
        webkitGetAsEntry?: () => unknown;
      };
      return withEntry.webkitGetAsEntry
        ? (withEntry.webkitGetAsEntry() as WebkitFileEntry | null)
        : null;
    })
    .filter((entry): entry is WebkitFileEntry => Boolean(entry));

  if (entries.length > 0) {
    const collected = (
      await Promise.all(entries.map((entry) => collectEntryFiles(entry)))
    ).flat();
    if (collected.length > 0) return collected;
  }

  return fallbackFiles
    .filter((f) => !isIgnoredSystemFile(f.name))
    .map((file) => ({
      file,
      relativePath:
        (file as File & { webkitRelativePath?: string }).webkitRelativePath ||
        file.name,
    }));
}

export function readFilesAsAttachments(
  fileList: FileList | File[] | null
): Promise<Attachment[]> {
  return Promise.all(
    Array.from(fileList || []).map(
      (file) =>
        new Promise<Attachment>((resolve) => {
          const reader = new FileReader();
          reader.onload = () =>
            resolve({
              id: Date.now() + Math.random(),
              name: file.name,
              size: Math.round(file.size / 1024) + ' KB',
              dataUrl:
                file.size <= 2500000 && typeof reader.result === 'string'
                  ? reader.result
                  : null,
            });
          reader.onerror = () =>
            resolve({
              id: Date.now() + Math.random(),
              name: file.name,
              size: '',
              dataUrl: null,
            });
          reader.readAsDataURL(file);
        })
    )
  );
}

export async function extractFileText(file: File): Promise<string> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  let text = '';
  try {
    if (ext === 'pdf' && window.pdfjsLib) {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc =
        'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      const buf = await file.arrayBuffer();
      const pdf = await window.pdfjsLib.getDocument({ data: buf }).promise;
      const maxPages = Math.min(pdf.numPages, 120);
      for (let p = 1; p <= maxPages; p++) {
        const page = await pdf.getPage(p);
        const content = await page.getTextContent();
        const rows: Array<{ y: number; chunks: Array<{ x: number; str: string }> }> = [];
        for (const item of content.items) {
          const s = (item.str || '').trim();
          if (!s) continue;
          const x = item.transform ? item.transform[4] ?? 0 : 0;
          const y = item.transform ? item.transform[5] ?? 0 : 0;
          const existingRow = rows.find((r) => Math.abs(r.y - y) <= 3);
          if (existingRow) {
            existingRow.chunks.push({ x, str: s });
          } else {
            rows.push({ y, chunks: [{ x, str: s }] });
          }
        }
        rows.sort((a, b) => b.y - a.y);
        const pageText = rows
          .map((r) =>
            r.chunks
              .sort((a, b) => a.x - b.x)
              .map((c) => c.str)
              .join(' | ')
          )
          .join('\n')
          .trim();
        if (pageText) {
          text += `\n[Página ${p}]\n${pageText}\n`;
        }
      }
      if (pdf.numPages > maxPages) {
        text += `\n[Aviso: PDF possui ${pdf.numPages} páginas; indexadas as primeiras ${maxPages} páginas.]\n`;
      }
    } else if (ext === 'docx') {
      const buf = await file.arrayBuffer();
      const res = await mammoth.extractRawText({ arrayBuffer: buf });
      text = res.value || '';
    } else if (ext === 'xlsx' || ext === 'xls') {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      wb.SheetNames.forEach((s) => {
        const sheetTxt = XLSX.utils.sheet_to_txt(wb.Sheets[s]).trim();
        if (sheetTxt) {
          text += `\n[Aba: ${s}]\n${sheetTxt}\n`;
        }
      });
    } else if (['txt', 'csv', 'md', 'json'].includes(ext)) {
      text = await file.text();
    }
  } catch {
    text = `[Erro ao extrair texto de ${file.name}]`;
  }
  return text.replace(/\n{3,}/g, '\n\n').trim();
}

const PT_STOPWORDS = new Set([
  'para', 'como', 'quais', 'qual', 'onde', 'quando', 'sobre', 'este', 'esta',
  'esse', 'essa', 'estes', 'estas', 'isso', 'aquilo', 'pelo', 'pela', 'pelos',
  'pelas', 'entre', 'com', 'sem', 'nos', 'nas', 'dos', 'das', 'uma', 'uns',
  'umas', 'que', 'por', 'mais', 'menos', 'muito', 'pode', 'podem', 'tem', 'ter',
  'ser', 'sao', 'foi', 'sera', 'nestes', 'neste', 'nesta', 'edital', 'editais',
  'arquivo', 'arquivos', 'documento', 'documentos',
]);

const BIDDING_SYNONYMS: Record<string, string[]> = {
  carona: ['adesao', 'nao participante', 'orgaos nao participantes', 'arp', 'ata'],
  adesao: ['carona', 'nao participante', 'ata', 'registro de precos'],
  prazo: ['dias', 'entrega', 'vigencia', 'validade', 'cronograma', 'execucao'],
  entrega: ['prazo', 'fornecimento', 'recebimento', 'local', 'almoxarifado', 'frete'],
  habilitacao: ['atestado', 'capacidade tecnica', 'certidao', 'cnd', 'fgts', 'balanco', 'qualificacao'],
  atestado: ['capacidade tecnica', 'habilitacao', 'qualificacao tecnica', 'parcela de maior relevancia'],
  multa: ['penalidade', 'sancao', 'inexecucao', 'atraso', 'advertencia', 'impedimento'],
  pagamento: ['nota fiscal', 'faturamento', 'liquidacao', 'prazo', 'ordem bancaria'],
  garantia: ['assistencia tecnica', 'manutencao', 'chamado', 'sla', 'pecas', 'comodato'],
  amostra: ['prototipo', 'prospecto', 'catalogo', 'laudo', 'teste'],
  valor: ['preco', 'estimado', 'referencia', 'orcamento', 'global', 'unitario'],
  comodato: ['locacao', 'aluguel', 'cessao', 'equipamento', 'impressora', 'analisador'],
};

function normalizeSearchText(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function expandSearchTerms(question: string): string[] {
  const rawWords = normalizeSearchText(question)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !PT_STOPWORDS.has(w));
  const expanded = new Set<string>(rawWords);
  rawWords.forEach((w) => {
    const syns = BIDDING_SYNONYMS[w];
    if (syns) syns.forEach((s) => expanded.add(s));
  });
  return Array.from(expanded);
}

export function buildSmartEditalContext(
  files: FolderFile[],
  question: string,
  maxChars = 110000
): string {
  const fullCombined = files
    .map((f) => `=== DOCUMENTO: ${f.path || f.name} ===\n${f.text}`)
    .join('\n\n');

  if (fullCombined.length <= maxChars) {
    return fullCombined;
  }

  const terms = expandSearchTerms(question);
  const chunkSize = 1800;
  const overlap = 250;

  interface ScoredChunk {
    fileIndex: number;
    fileLabel: string;
    chunkIndex: number;
    text: string;
    score: number;
  }

  const allChunks: ScoredChunk[] = [];

  files.forEach((f, fileIndex) => {
    const label = f.path || f.name;
    const content = f.text || '';
    if (!content) return;

    let pos = 0;
    let chunkIndex = 0;
    while (pos < content.length) {
      const slice = content.slice(pos, pos + chunkSize);
      const normSlice = normalizeSearchText(slice);
      let score = chunkIndex === 0 ? 6 : 0; // always favor opening pages (objeto/datas)
      terms.forEach((t) => {
        if (normSlice.includes(t)) {
          score += t.includes(' ') ? 4 : 2;
        }
      });
      allChunks.push({
        fileIndex,
        fileLabel: label,
        chunkIndex,
        text: slice,
        score,
      });
      if (pos + chunkSize >= content.length) break;
      pos += chunkSize - overlap;
      chunkIndex += 1;
    }
  });

  // Sort by score descending, pick chunks up to maxChars, then re-sort in document order
  const ranked = [...allChunks].sort(
    (a, b) => b.score - a.score || a.fileIndex - b.fileIndex || a.chunkIndex - b.chunkIndex
  );

  const selected: ScoredChunk[] = [];
  let usedChars = 0;
  for (const ch of ranked) {
    const overhead = 60;
    if (usedChars + ch.text.length + overhead > maxChars) {
      if (selected.length > 0) continue;
    }
    selected.push(ch);
    usedChars += ch.text.length + overhead;
    if (usedChars >= maxChars) break;
  }

  selected.sort(
    (a, b) => a.fileIndex - b.fileIndex || a.chunkIndex - b.chunkIndex
  );

  const grouped = new Map<string, string[]>();
  selected.forEach((ch) => {
    const list = grouped.get(ch.fileLabel) || [];
    list.push(ch.text);
    grouped.set(ch.fileLabel, list);
  });

  return Array.from(grouped.entries())
    .map(([label, parts]) => `=== DOCUMENTO: ${label} ===\n${parts.join('\n[...]\n')}`)
    .join('\n\n')
    .slice(0, maxChars);
}

export function searchEditaisLocally(
  files: FolderFile[],
  question: string
): Array<{ file: string; snippet: string; score: number }> {
  const terms = expandSearchTerms(question);
  if (terms.length === 0) return [];

  const matches: Array<{ file: string; snippet: string; score: number }> = [];

  files.forEach((f) => {
    const blocks = f.text
      .split(/\n{2,}|(?=\[Página \d+\])/)
      .flatMap((b) => (b.length > 550 ? b.match(/.{1,420}(?:\s|$)/g) || [b] : [b]));

    blocks.forEach((block) => {
      const clean = block.replace(/\s+/g, ' ').trim();
      if (clean.length < 20) return;
      const norm = normalizeSearchText(clean);
      const score = terms.reduce(
        (acc, t) => acc + (norm.includes(t) ? (t.includes(' ') ? 3 : 2) : 0),
        0
      );
      if (score > 0) {
        matches.push({ file: f.name, snippet: clean.slice(0, 420), score });
      }
    });
  });

  return matches.sort((a, b) => b.score - a.score).slice(0, 5);
}

export function getAllDeadlines(state: AppState): DeadlineEntry[] {
  const list: DeadlineEntry[] = [];
  state.agenda.forEach((a) =>
    list.push({
      title: a.title,
      date: a.date,
      time: a.time || '',
      type: a.category || 'Agenda',
      days: daysUntil(a.date),
      id: a.id,
      source: 'agenda',
      targetTab: 'agenda',
    })
  );
  state.kanban
    .filter((k) => k.due && k.col !== 'done')
    .forEach((k) =>
      list.push({
        title: `[Trello] ${k.title}`,
        date: k.due,
        time: '',
        type: 'Tarefa Kanban',
        days: daysUntil(k.due),
        id: k.id,
        source: 'kanban',
        targetTab: 'kanban',
      })
    );
  state.empenhos
    .filter((e) => e.prazo && e.status !== 'Pago')
    .forEach((e) =>
      list.push({
        title: `[Entrega] ${e.numero} - ${e.orgao}`,
        date: e.prazo,
        time: '',
        type: 'Empenho/Dispensa',
        days: daysUntil(e.prazo),
        id: e.id,
        source: 'empenhos',
        targetTab: 'empenhos',
      })
    );
  state.anexos
    .filter((d) => d.validade)
    .forEach((d) =>
      list.push({
        title: `[Vencimento] ${d.nome}`,
        date: d.validade,
        time: '',
        type: 'Certidão/CND',
        days: daysUntil(d.validade),
        id: d.id,
        source: 'anexos',
        targetTab: 'anexos',
      })
    );
  state.atas
    .filter((a) => a.vigenca)
    .forEach((a) =>
      list.push({
        title: `[Vigência Ata] ${a.numero} - ${a.orgao}`,
        date: a.vigenca,
        time: '',
        type: 'Ata ARP',
        days: daysUntil(a.vigenca),
        id: a.id,
        source: 'atas',
        targetTab: 'atas',
      })
    );
  return list.sort((a, b) => a.days - b.days);
}

export function buildDemoState(current: AppState): AppState {
  return {
    ...current,
    xp: current.xp > 0 ? current.xp : 680,
    coins: current.coins > 0 ? current.coins : 240,
    missions: [
      {
        id: 1,
        title: 'Conferir novas publicações no PNCP e Compras.gov',
        xp: 60,
        coins: 25,
        done: false,
      },
      {
        id: 2,
        title: 'Enviar cotação de toners e cilindros para PE 018/2026',
        xp: 80,
        coins: 35,
        done: false,
      },
      {
        id: 3,
        title: 'Validar certidões negativas (CND Federal e FGTS)',
        xp: 50,
        coins: 20,
        done: true,
      },
    ],
    kanbanCols: JSON.parse(JSON.stringify(DEFAULT_KANBAN_COLS)),
    kanban: [
      {
        id: 101,
        title: 'PE 018/2026 - Pref. Maringá',
        desc: 'Analisar termo de referência e cotar multifuncionais A3/A4 para secretarias.',
        col: 'backlog',
        priority: 'Alta',
        empresa: 'print_band',
        labels: ['edital', 'cotacao'],
        checklist: [
          { id: 1, text: 'Ler Termo de Referência completo', done: true },
          { id: 2, text: 'Solicitar 3 cotações de toner e cilindros', done: false },
          { id: 3, text: 'Cadastrar proposta inicial no Compras.gov', done: false },
        ],
        comments: [
          {
            id: 1,
            text: 'Edital sem exigência de amostra física. Margem excelente!',
            date: 'Hoje, 14:20',
          },
        ],
        due: fmtDate(2),
        attachments: [
          { name: 'Edital_PE_018_2026.pdf', size: '420 KB', dataUrl: null },
        ],
      },
      {
        id: 102,
        title: 'Impugnação Edital Hospital Regional',
        desc: 'Ajustar exigência restritiva de marca no Lote 2',
        col: 'doing',
        priority: 'Urgente',
        empresa: 'ag_comercio',
        labels: ['urgente'],
        checklist: [
          { id: 1, text: 'Redigir peça de impugnação', done: true },
          { id: 2, text: 'Protocolar no portal antes das 17h', done: false },
        ],
        comments: [],
        due: fmtDate(1),
        attachments: [],
      },
      {
        id: 103,
        title: 'Habilitação PE 009/2026',
        desc: 'Anexar atestado de capacidade técnica e balanço',
        col: 'review',
        priority: 'Média',
        empresa: 'print_band',
        labels: ['habilitacao'],
        checklist: [],
        comments: [],
        due: fmtDate(4),
        attachments: [],
      },
      {
        id: 104,
        title: 'Pregão Ganho - Secretaria Saúde',
        desc: 'Homologado! Aguardando assinatura da Ata com Carona',
        col: 'done',
        priority: 'Concluído',
        empresa: 'ag_comercio',
        labels: ['carona'],
        checklist: [{ id: 1, text: 'Conferir minuta da ARP', done: true }],
        comments: [],
        due: fmtDate(0),
        attachments: [],
      },
    ],
    agenda: [
      {
        id: 201,
        title: 'Sessão Pública PE 024/2026 (Compras.gov)',
        date: fmtDate(1),
        time: '09:00',
        category: 'Disputa',
        notes: 'Lote 1 a 4 - Preparar planilha de lances',
      },
      {
        id: 202,
        title: 'Prazo Final Impugnação Edital 112/2026',
        date: fmtDate(3),
        time: '17:00',
        category: 'Prazo Legal',
        notes: 'Protocolar via portal eletrônico',
      },
      {
        id: 203,
        title: 'Entrega Empenho NE-2026/884',
        date: fmtDate(6),
        time: '14:00',
        category: 'Entrega',
        notes: 'Almoxarifado Central',
      },
    ],
    atas: [
      {
        id: 301,
        numero: 'ARP 042/2026',
        orgao: 'Prefeitura de Londrina/PR',
        uf: 'PR',
        empresa: 'ag_comercio',
        objeto: 'Analisadores Hematológicos e Reagentes',
        adesao: 'COM',
        valorTotal: 480000,
        saldoCarona: 960000,
        vigenca: fmtDate(180),
        itens: [
          {
            id: 3011,
            descricao: 'Kit Reagente Hematológico Diluente 20L',
            unidade: 'GL',
            quantidade: 240,
            valorUnitario: 1200,
          },
          {
            id: 3012,
            descricao: 'Kit Lisante Hematológico 1L',
            unidade: 'FR',
            quantidade: 160,
            valorUnitario: 1200,
          },
        ],
        aditivos: [
          {
            id: 30191,
            numero: '1º Termo Aditivo',
            tipo: 'Prazo',
            dataAssinatura: fmtDateMonthsAgo(1, 10),
            novaVigencia: fmtDate(180),
            valorAditivo: 0,
            observacao: 'Prorrogação excepcional de vigência conforme solicitação da Secretaria de Saúde.',
          },
        ],
      },
      {
        id: 302,
        numero: 'ARP 019/2026',
        orgao: 'Consórcio Intermunicipal de Saúde - SP',
        uf: 'SP',
        empresa: 'print_band',
        objeto: 'Impressoras Multifuncionais Corporativas',
        adesao: 'SEM',
        valorTotal: 215000,
        saldoCarona: 0,
        vigenca: fmtDate(120),
        itens: [
          {
            id: 3021,
            descricao: 'Multifuncional Laser Monocromática A4/A3',
            unidade: 'UNIDADE',
            quantidade: 25,
            valorUnitario: 8600,
          },
        ],
      },
      {
        id: 303,
        numero: 'ARP 058/2026',
        orgao: 'Secretaria Estadual de Saúde - MG',
        uf: 'MG',
        empresa: 'print_band',
        objeto: 'Outsourcing de Impressão Hospitalar A3/A4',
        adesao: 'COM',
        valorTotal: 340000,
        saldoCarona: 680000,
        vigenca: fmtDate(210),
        itens: [
          {
            id: 3031,
            descricao: 'Locação Multifuncional Laser A3/A4 com Suprimentos',
            unidade: 'MÊS',
            quantidade: 120,
            valorUnitario: 2833.33,
          },
        ],
      },
      {
        id: 304,
        numero: 'ARP 071/2026',
        orgao: 'Hospital Universitário - BA',
        uf: 'BA',
        empresa: 'ag_comercio',
        objeto: 'Suprimentos de Impressão Térmica e Etiquetas',
        adesao: 'COM',
        valorTotal: 165000,
        saldoCarona: 330000,
        vigenca: fmtDate(150),
        itens: [
          {
            id: 3041,
            descricao: 'Rolo de Etiqueta Térmica 3,3x2,1cm (Branco)',
            unidade: 'ROLO',
            quantidade: 5000,
            valorUnitario: 18.8,
          },
          {
            id: 3042,
            descricao: 'Pulseira Hospitalar Branca Adulto',
            unidade: 'UNIDADE',
            quantidade: 78888,
            valorUnitario: 0.9,
          },
        ],
      },
    ],
    empenhos: [
      {
        id: 405,
        numero: 'NE 2026/00118',
        tipo: 'Empenho',
        ataId: 301,
        orgao: 'Prefeitura de Maringá/PR',
        valor: 24000,
        prazo: fmtDateMonthsAgo(4, 25),
        dataVenda: fmtDateMonthsAgo(4, 8),
        empresa: 'ag_comercio',
        status: 'Pago',
        attachments: [],
        itensBaixa: [
          {
            ataItemId: 3011,
            descricao: 'Kit Reagente Hematológico Diluente 20L',
            unidade: 'GL',
            quantidade: 20,
            valorUnitario: 1200,
          },
        ],
      },
      {
        id: 404,
        numero: 'NE 2026/00205',
        tipo: 'Empenho',
        ataId: 302,
        orgao: 'Consórcio Intermunicipal de Saúde - SP',
        valor: 34400,
        prazo: fmtDateMonthsAgo(3, 22),
        dataVenda: fmtDateMonthsAgo(3, 14),
        empresa: 'print_band',
        status: 'Pago',
        attachments: [],
        itensBaixa: [
          {
            ataItemId: 3021,
            descricao: 'Multifuncional Laser Monocromática A4/A3',
            unidade: 'UNIDADE',
            quantidade: 4,
            valorUnitario: 8600,
          },
        ],
      },
      {
        id: 403,
        numero: 'Dispensa 009/2026',
        tipo: 'Dispensa',
        ataId: '',
        orgao: 'Secretaria Estadual de Saúde - MG',
        valor: 49200,
        prazo: fmtDateMonthsAgo(2, 20),
        dataVenda: fmtDateMonthsAgo(2, 11),
        empresa: 'print_band',
        status: 'Pago',
        attachments: [],
      },
      {
        id: 406,
        numero: 'NE 2026/00330',
        tipo: 'Empenho',
        ataId: 304,
        orgao: 'Hospital Universitário - BA',
        valor: 58700,
        prazo: fmtDateMonthsAgo(1, 27),
        dataVenda: fmtDateMonthsAgo(1, 16),
        empresa: 'ag_comercio',
        status: 'Pago',
        attachments: [],
        itensBaixa: [
          {
            ataItemId: 3041,
            descricao: 'Rolo de Etiqueta Térmica 3,3x2,1cm (Branco)',
            unidade: 'ROLO',
            quantidade: 1250,
            valorUnitario: 18.8,
          },
          {
            ataItemId: 3042,
            descricao: 'Pulseira Hospitalar Branca Adulto',
            unidade: 'UNIDADE',
            quantidade: 39111,
            valorUnitario: 0.9,
          },
        ],
      },
      {
        id: 401,
        numero: 'NE 2026/00412',
        tipo: 'Empenho',
        ataId: 301,
        orgao: 'Prefeitura de Londrina/PR',
        valor: 42000,
        prazo: fmtDate(5),
        dataVenda: fmtDateMonthsAgo(0, 6),
        empresa: 'ag_comercio',
        status: 'Em Separação',
        attachments: [
          { name: 'NE_2026_00412.pdf', size: '185 KB', dataUrl: null },
        ],
        itensBaixa: [
          {
            ataItemId: 3011,
            descricao: 'Kit Reagente Hematológico Diluente 20L',
            unidade: 'GL',
            quantidade: 20,
            valorUnitario: 1200,
          },
          {
            ataItemId: 3012,
            descricao: 'Kit Lisante Hematológico 1L',
            unidade: 'FR',
            quantidade: 15,
            valorUnitario: 1200,
          },
        ],
      },
      {
        id: 402,
        numero: 'Dispensa 014/2026',
        tipo: 'Dispensa',
        ataId: '',
        orgao: 'Câmara Municipal - PR',
        valor: 31900,
        prazo: fmtDate(2),
        dataVenda: fmtDateMonthsAgo(0, 10),
        empresa: 'print_band',
        status: 'Faturado',
        attachments: [],
      },
    ],
    contratos: [
      {
        id: 501,
        tipo: 'Comodato',
        orgao: 'UPA Zona Norte',
        equipamento: '3x Analisador Bioquímico Automático',
        franquia: '12.000 testes/mês',
        valorMensal: 28500,
        vencimento: fmtDate(240),
        empresa: 'ag_comercio',
      },
      {
        id: 502,
        tipo: 'Aluguel',
        orgao: 'Secretaria de Educação',
        equipamento: '18x Multifuncional Laser A3/A4',
        franquia: '45.000 págs/mês',
        valorMensal: 14200,
        vencimento: fmtDate(310),
        empresa: 'print_band',
      },
    ],
    anexos: [
      {
        id: 601,
        nome: 'CND Federal / PGFN — Print Band',
        categoria: 'Certidão Fiscal',
        validade: fmtDate(12),
        link: 'cnd_federal_print_band_2026.pdf',
        empresa: 'print_band',
      },
      {
        id: 602,
        nome: 'CRF - Regularidade FGTS — Print Band',
        categoria: 'Certidão Trabalhista',
        validade: fmtDate(4),
        link: 'crf_fgts_print_band.pdf',
        empresa: 'print_band',
      },
      {
        id: 603,
        nome: 'Atestado Capacidade Técnica - Hospital Estadual',
        categoria: 'Qualificação Técnica',
        validade: fmtDate(365),
        link: 'atestado_tecnico_print_band.pdf',
        empresa: 'print_band',
      },
      {
        id: 604,
        nome: 'CND Federal / PGFN — AG Comércio',
        categoria: 'Certidão Fiscal',
        validade: fmtDate(18),
        link: 'cnd_federal_ag_comercio_2026.pdf',
        empresa: 'ag_comercio',
      },
      {
        id: 605,
        nome: 'Autorização de Funcionamento ANVISA (AFE)',
        categoria: 'Qualificação Técnica',
        validade: fmtDate(190),
        link: 'afe_anvisa_ag_comercio.pdf',
        empresa: 'ag_comercio',
      },
    ],
    folderFiles: [
      {
        id: 701,
        name: 'Edital_PE_018_2026_Maringa.pdf',
        path: '2026/05 - PE 018-2026 Pref. Maringá/Edital_PE_018_2026_Maringa.pdf',
        folder: '2026/05 - PE 018-2026 Pref. Maringá',
        text: `[Página 1]
PREFEITURA MUNICIPAL DE MARINGÁ/PR — SECRETARIA DE ADMINISTRAÇÃO
PREGÃO ELETRÔNICO Nº 018/2026 (SRP) — PROCESSO Nº 1420/2026
OBJETO: Registro de Preços para eventual aquisição e locação/outsourcing de equipamentos multifuncionais A3/A4, suprimentos originais e analisadores para atendimento às Secretarias Municipais.
CRITÉRIO DE JULGAMENTO: Menor Preço por Lote. MODO DE DISPUTA: Aberto e Fechado.
VALOR GLOBAL ESTIMADO: R$ 1.240.000,00. VALIDADE DA PROPOSTA: 60 (sessenta) dias.

[Página 12]
9. DA HABILITAÇÃO TÉCNICA E DOCUMENTAL
9.1. Para fins de comprovação da Qualificação Técnica, a licitante vencedora deverá apresentar Atestado(s) de Capacidade Técnica emitido(s) por pessoa jurídica de direito público ou privado comprovando fornecimento ou locação compatível em características e quantidades de pelo menos 30% (trinta por cento) do quantitativo estimado do lote.
9.2. Certidões obrigatórias: CND Federal/PGFN, CRF FGTS, CNDT Trabalhista, CND Estadual e Municipal, além de Balanço Patrimonial dos 2 últimos exercícios sociais.
9.3. Amostra / Catálogo: Não será exigida amostra física prévia na fase de lances; o pregoeiro poderá solicitar catálogo técnico oficial do fabricante em até 2 horas via portal.

[Página 18]
12. PRAZOS DE ENTREGA, INSTALAÇÃO E PAGAMENTO
12.1. O prazo máximo de entrega dos equipamentos e suprimentos será de 15 (quinze) dias úteis, contados do recebimento da Nota de Empenho ou Ordem de Fornecimento.
12.2. Para os itens de locação/comodato, a instalação e treinamento deverão ocorrer em até 10 (dez) dias úteis após a entrega, com SLA de atendimento técnico on-site em até 24 horas úteis.
12.3. O pagamento será efetuado em até 30 (trinta) dias corridos após o atesto definitivo da Nota Fiscal.

[Página 24]
15. DA ADESÃO À ATA DE REGISTRO DE PREÇOS (CARONA) E PENALIDADES
15.1. Nos termos do art. 86 da Lei nº 14.133/2021 e do Decreto nº 11.462/2023, a Ata de Registro de Preços poderá ser utilizada por órgãos ou entidades não participantes (adesão/carona), respeitado o limite individual de 50% por órgão aderente e o teto global de 200% (dobro) dos quantitativos registrados.
15.2. A vigência da Ata será de 12 (doze) meses, prorrogável por igual período desde que comprovado o preço vantajoso.
15.3. O atraso injustificado na entrega sujeitará a contratada à multa moratória de 0,5% ao dia sobre o valor da parcela em atraso, limitada a 15%, sem prejuízo de impedimento de licitar.`,
      },
      {
        id: 702,
        name: 'Termo_Referencia_Lote1_Outsourcing.docx',
        path: '2026/05 - PE 018-2026 Pref. Maringá/Termo_Referencia_Lote1_Outsourcing.docx',
        folder: '2026/05 - PE 018-2026 Pref. Maringá',
        text: `TERMO DE REFERÊNCIA — ANEXO I — LOTE 1 (OUTSOURCING E SUPRIMENTOS)
1. ESPECIFICAÇÕES MÍNIMAS:
- Multifuncional Laser Monocromática A4/A3: velocidade mínima de 45 ppm, duplex automático, alimentador automático de originais (RADF/DADF) para 100 folhas, resolução 1200x1200 dpi, placa de rede Gigabit Ethernet.
- Franquia mensal estimada por equipamento: 15.000 páginas/mês com fornecimento integral de toner, cilindro, peças e manutenção preventiva/corretiva (exceto papel).
2. GARANTIA E ASSISTÊNCIA TÉCNICA:
- Garantia integral durante toda a vigência contratual (12 meses, renovável até 60 meses conforme Lei 14.133/2021).
- Substituição obrigatória do equipamento em até 48 horas caso não seja reparado no prazo do SLA.`,
      },
      {
        id: 703,
        name: 'Minuta_Ata_ARP_042_2026_Londrina.pdf',
        path: '2026/06 - ARP 042-2026 Londrina/Minuta_Ata_ARP_042_2026_Londrina.pdf',
        folder: '2026/06 - ARP 042-2026 Londrina',
        text: `[Página 1]
MUNICÍPIO DE LONDRINA/PR — ATA DE REGISTRO DE PREÇOS Nº 042/2026
Objeto: Fornecimento de Analisadores Hematológicos com cessão de equipamentos em comodato e fornecimento contínuo de reagentes.
Valor Total Registrado: R$ 480.000,00. Saldo disponível para carona (200%): R$ 960.000,00.
[Página 4]
Cláusula 5ª — Da Adesão (Carona): Fica expressamente autorizada a adesão por outros entes públicos interessados mediante anuência do órgão gerenciador e aceitação formal da empresa detentora da ata.`,
      },
    ],
    propostas: [
      {
        id: 801,
        tipo: 'proposta_pregao',
        empresa: 'print_band',
        referencia: 'Pregão Eletrônico nº 018/2026',
        dataEmissao: fmtDate(0),
        validadeDias: 60,
        prazoEntrega: 'Até 15 (quinze) dias úteis após o recebimento da Nota de Empenho.',
        condicaoPagamento: 'Até 30 (trinta) dias corridos após o atesto da Nota Fiscal.',
        garantia: '12 (doze) meses contra defeitos de fabricação.',
        incluirDeclaracoes: true,
        observacoes: '',
        destinatario: {
          nome: 'HOSPITAL DR JOSE ATHANAZIO - SC',
          cnpj: '83.156.455/0001-28',
          ie: 'ISENTO',
          endereco: 'R NEREU RAMOS, 379 - ANEXO HDJA',
          bairro: 'CENTRO',
          municipio: 'CAMPOS NOVOS - SC',
          cep: '89620-000',
          telefone: '(49) 3541-0700',
          email: 'COMPRAS@FHJA.COM.BR',
          contato: 'ORLEI / CAMILA',
        },
        proponente: { ...PROPONENTE_PRESETS.print_band },
        itens: [
          {
            id: 1,
            descricao:
              'ROLO DE ETIQUETA PARA IMPRESSORA TÉRMICA, FABRICADA EM MATERIAL COUCHE BRILHO AUTO ADESIVO - TAMANHO 3,3 CM DE LARGURA X 2,1 CM DE ALTURA, ROLO CONTENDO 3 ETIQUETAS POR FILEIRA COM 35 METROS - 4369 ETIQUETAS NA COR BRANCO - DEVE SER COMPATÍVEL COM IMPRESSORA TÉRMICA ARGOX.',
            unidade: 'ROLO',
            quantidade: 45,
            marca: 'PRINTPRESS',
            valorUnitario: 18.8,
          },
          {
            id: 2,
            descricao:
              'ROLO DE ETIQUETA PARA IMPRESSORA TÉRMICA, FABRICADA EM MATERIAL COUCHE BRILHO AUTO ADESIVO - TAMANHO 3,3 CM DE LARGURA X 2,1 CM DE ALTURA, ROLO CONTENDO 3 ETIQUETAS POR FILEIRA COM 35 METROS - 4369 ETIQUETAS NA COR VERMELHA - DEVE SER COMPATÍVEL COM IMPRESSORA TÉRMICA ARGOX.',
            unidade: 'ROLO',
            quantidade: 35,
            marca: 'PRINTPRESS',
            valorUnitario: 20.68,
          },
        ],
        valorTotal: 1569.8,
      },
    ],
  };
}
