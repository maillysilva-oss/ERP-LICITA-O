import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import {
  AppState,
  Attachment,
  BRAZIL_STATES,
  DEFAULT_KANBAN_COLS,
  DeadlineEntry,
  STORAGE_KEY,
} from './types';

declare global {
  interface Window {
    pdfjsLib?: {
      GlobalWorkerOptions: { workerSrc: string };
      getDocument: (params: { data: ArrayBuffer }) => {
        promise: Promise<{
          numPages: number;
          getPage: (pageNumber: number) => Promise<{
            getTextContent: () => Promise<{ items: Array<{ str: string }> }>;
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

export function readFilesAsAttachments(
  fileList: FileList | null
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
      for (let p = 1; p <= Math.min(pdf.numPages, 25); p++) {
        const page = await pdf.getPage(p);
        const content = await page.getTextContent();
        text += content.items.map((i) => i.str).join(' ') + '\n';
      }
    } else if (ext === 'docx') {
      const buf = await file.arrayBuffer();
      const res = await mammoth.extractRawText({ arrayBuffer: buf });
      text = res.value || '';
    } else if (ext === 'xlsx' || ext === 'xls') {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      wb.SheetNames.forEach((s) => {
        text += XLSX.utils.sheet_to_txt(wb.Sheets[s]) + '\n';
      });
    } else if (['txt', 'csv', 'md', 'json'].includes(ext)) {
      text = await file.text();
    }
  } catch {
    text = `[Erro ao extrair texto de ${file.name}]`;
  }
  return text.trim();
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
      })
    );
  return list.sort((a, b) => a.days - b.days);
}

export function buildDemoState(current: AppState): AppState {
  return {
    ...current,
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
        objeto: 'Analisadores Hematológicos e Reagentes',
        adesao: 'COM',
        valorTotal: 480000,
        saldoCarona: 960000,
        vigenca: fmtDate(180),
      },
      {
        id: 302,
        numero: 'ARP 019/2026',
        orgao: 'Consórcio Intermunicipal de Saúde - SP',
        uf: 'SP',
        objeto: 'Impressoras Multifuncionais Corporativas',
        adesao: 'SEM',
        valorTotal: 215000,
        saldoCarona: 0,
        vigenca: fmtDate(120),
      },
      {
        id: 303,
        numero: 'ARP 058/2026',
        orgao: 'Secretaria Estadual de Saúde - MG',
        uf: 'MG',
        objeto: 'Outsourcing de Impressão Hospitalar A3/A4',
        adesao: 'COM',
        valorTotal: 340000,
        saldoCarona: 680000,
        vigenca: fmtDate(210),
      },
      {
        id: 304,
        numero: 'ARP 071/2026',
        orgao: 'Hospital Universitário - BA',
        uf: 'BA',
        objeto: 'Suprimentos de Impressão Térmica e Etiquetas',
        adesao: 'COM',
        valorTotal: 165000,
        saldoCarona: 330000,
        vigenca: fmtDate(150),
      },
    ],
    empenhos: [
      {
        id: 405,
        numero: 'NE 2026/00118',
        tipo: 'Empenho',
        ataId: 301,
        orgao: 'Prefeitura de Maringá/PR',
        valor: 24800,
        prazo: fmtDateMonthsAgo(4, 25),
        dataVenda: fmtDateMonthsAgo(4, 8),
        status: 'Pago',
        attachments: [],
      },
      {
        id: 404,
        numero: 'NE 2026/00205',
        tipo: 'Empenho',
        ataId: 302,
        orgao: 'Consórcio Intermunicipal de Saúde - SP',
        valor: 36400,
        prazo: fmtDateMonthsAgo(3, 22),
        dataVenda: fmtDateMonthsAgo(3, 14),
        status: 'Pago',
        attachments: [],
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
        status: 'Pago',
        attachments: [],
      },
      {
        id: 401,
        numero: 'NE 2026/00412',
        tipo: 'Empenho',
        ataId: 301,
        orgao: 'Prefeitura de Londrina/PR',
        valor: 42500,
        prazo: fmtDate(5),
        dataVenda: fmtDateMonthsAgo(0, 6),
        status: 'Em Separação',
        attachments: [
          { name: 'NE_2026_00412.pdf', size: '185 KB', dataUrl: null },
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
      },
      {
        id: 502,
        tipo: 'Aluguel',
        orgao: 'Secretaria de Educação',
        equipamento: '18x Multifuncional Laser A3/A4',
        franquia: '45.000 págs/mês',
        valorMensal: 14200,
        vencimento: fmtDate(310),
      },
    ],
    anexos: [
      {
        id: 601,
        nome: 'CND Federal / PGFN',
        categoria: 'Certidão Fiscal',
        validade: fmtDate(12),
        link: 'certidao_federal_2026.pdf',
      },
      {
        id: 602,
        nome: 'CRF - Regularidade FGTS',
        categoria: 'Certidão Trabalhista',
        validade: fmtDate(4),
        link: 'crf_fgts.pdf',
      },
      {
        id: 603,
        nome: 'Atestado Capacidade Técnica - Hospital Estadual',
        categoria: 'Qualificação Técnica',
        validade: fmtDate(365),
        link: 'atestado_tecnico.pdf',
      },
    ],
    folderFiles: [],
  };
}
