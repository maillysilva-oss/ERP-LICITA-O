import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  FileType2,
  Loader2,
  Plus,
  Save,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  AppState,
  EMPRESAS,
  EmpresaId,
  PROPONENTE_PRESETS,
  PropostaItem,
  PropostaLineItem,
  PropostaTipo,
  QUICK_CATALOG_ITEMS,
} from '../types';
import { fmtDate } from '../utils';
import {
  exportProposalDocx,
  exportProposalPdf,
  formatCurrencyBRL,
  formatDatePtLong,
  formatQtyDisplay,
  getTipoDocumentLabel,
  integerToWordsPt,
  valorPorExtenso,
} from '../services/proposalExport';

interface PropostasViewProps {
  state: AppState;
  onSaveProposta: (proposta: PropostaItem, isUpdate: boolean) => void;
  onDeleteProposta: (id: number) => void;
  onNotify: (msg: string) => void;
}

const TIPO_OPTIONS: Array<{ id: PropostaTipo; label: string }> = [
  { id: 'proposta_pregao', label: 'Proposta Pregão' },
  { id: 'orcamento', label: 'Orçamento Comercial' },
  { id: 'carona', label: 'Adesão (Carona)' },
  { id: 'dispensa', label: 'Dispensa' },
];

function createEmptyDraft(empresa: EmpresaId = 'print_band'): PropostaItem {
  return {
    id: Date.now(),
    tipo: 'proposta_pregao',
    empresa,
    referencia: '',
    dataEmissao: fmtDate(0),
    validadeDias: 60,
    prazoEntrega: 'Até 15 (quinze) dias úteis após o recebimento da Nota de Empenho.',
    condicaoPagamento: 'Até 30 (trinta) dias corridos após o atesto da Nota Fiscal.',
    garantia: '12 (doze) meses contra defeitos de fabricação.',
    incluirDeclaracoes: true,
    observacoes: '',
    destinatario: {
      nome: '',
      cnpj: '',
      ie: 'ISENTO',
      endereco: '',
      bairro: '',
      municipio: '',
      cep: '',
      telefone: '',
      email: '',
      contato: '',
    },
    proponente: { ...PROPONENTE_PRESETS[empresa] },
    itens: [
      {
        id: Date.now() + 1,
        descricao: '',
        unidade: 'UNIDADE',
        quantidade: 1,
        marca: 'PRINT PRESS',
        valorUnitario: 0,
      },
    ],
    valorTotal: 0,
  };
}

function formatCnpjDisplay(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 14);
  if (d.length !== 14) return raw;
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12, 14)}`;
}

function parseLocaleNumber(raw: string): number {
  const cleaned = raw
    .replace(/R\$/gi, '')
    .replace(/\s+/g, '')
    .trim();
  if (!cleaned) return 0;
  if (cleaned.includes(',') && cleaned.includes('.')) {
    const normalized = cleaned.replace(/\./g, '').replace(',', '.');
    const n = Number(normalized);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }
  if (cleaned.includes(',')) {
    const n = Number(cleaned.replace(',', '.'));
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export function PropostasView({
  state,
  onSaveProposta,
  onDeleteProposta,
  onNotify,
}: PropostasViewProps) {
  const [draft, setDraft] = useState<PropostaItem>(() => createEmptyDraft('print_band'));
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showProponenteEditor, setShowProponenteEditor] = useState(false);
  const [showBatchImport, setShowBatchImport] = useState(false);
  const [batchText, setBatchText] = useState('');
  const [cnpjLoading, setCnpjLoading] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<'pdf' | 'docx' | null>(
    null
  );
  const [mobilePane, setMobilePane] = useState<'editor' | 'preview'>('editor');
  const [historySearch, setHistorySearch] = useState('');
  const [historyEmpresaFilter, setHistoryEmpresaFilter] = useState<
    'all' | EmpresaId
  >('all');

  const totalGeral = useMemo(
    () =>
      draft.itens.reduce(
        (sum, item) =>
          sum + Number(item.quantidade || 0) * Number(item.valorUnitario || 0),
        0
      ),
    [draft.itens]
  );

  // Sync draft if edited proposal was deleted externally
  useEffect(() => {
    if (editingId !== null && !state.propostas.some((p) => p.id === editingId)) {
      setEditingId(null);
    }
  }, [state.propostas, editingId]);

  const handleSelectEmpresa = (empresa: EmpresaId) => {
    setDraft((prev) => ({
      ...prev,
      empresa,
      proponente: { ...PROPONENTE_PRESETS[empresa] },
    }));
  };

  const handleNewDraft = () => {
    setDraft(createEmptyDraft(draft.empresa));
    setEditingId(null);
    onNotify('Novo rascunho em branco iniciado.');
  };

  const handleLookupCnpj = async () => {
    const digits = draft.destinatario.cnpj.replace(/\D/g, '');
    if (digits.length !== 14) {
      onNotify('Informe um CNPJ válido com 14 dígitos para buscar.');
      return;
    }

    setCnpjLoading(true);
    try {
      const resp = await fetch(
        `https://brasilapi.com.br/api/cnpj/v1/${digits}`
      );
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      const data = (await resp.json()) as {
        razao_social?: string;
        nome_fantasia?: string;
        logradouro?: string;
        numero?: string;
        complemento?: string;
        bairro?: string;
        municipio?: string;
        uf?: string;
        cep?: string;
        ddd_telefone_1?: string;
        email?: string;
      };

      const logradouroParts = [
        data.logradouro,
        data.numero,
        data.complemento,
      ]
        .filter((v) => v && v.trim())
        .join(', ');
      const municipioUf = [data.municipio, data.uf]
        .filter((v) => v && v.trim())
        .join(' - ');
      const rawCep = (data.cep || '').replace(/\D/g, '');
      const formattedCep =
        rawCep.length === 8
          ? `${rawCep.slice(0, 5)}-${rawCep.slice(5)}`
          : data.cep || '';
      const rawPhone = (data.ddd_telefone_1 || '').replace(/\D/g, '');
      const formattedPhone =
        rawPhone.length >= 10
          ? `(${rawPhone.slice(0, 2)}) ${rawPhone.slice(2, rawPhone.length - 4)}-${rawPhone.slice(-4)}`
          : data.ddd_telefone_1 || '';

      setDraft((prev) => ({
        ...prev,
        destinatario: {
          ...prev.destinatario,
          nome:
            (data.razao_social || data.nome_fantasia || prev.destinatario.nome)
              .toUpperCase(),
          cnpj: formatCnpjDisplay(digits),
          endereco: logradouroParts.toUpperCase() || prev.destinatario.endereco,
          bairro: (data.bairro || prev.destinatario.bairro).toUpperCase(),
          municipio: municipioUf.toUpperCase() || prev.destinatario.municipio,
          cep: formattedCep || prev.destinatario.cep,
          telefone: formattedPhone || prev.destinatario.telefone,
          email: (data.email || prev.destinatario.email).toUpperCase(),
        },
      }));
      onNotify('Dados do destinatário preenchidos automaticamente pelo CNPJ.');
    } catch {
      onNotify(
        'Não foi possível consultar esse CNPJ agora. Você pode preencher manualmente.'
      );
    } finally {
      setCnpjLoading(false);
    }
  };

  const handleImportFromAta = (ataIdStr: string) => {
    const ata = state.atas.find((a) => String(a.id) === ataIdStr);
    if (!ata) return;
    const targetEmpresa: EmpresaId = ata.empresa || draft.empresa;
    setDraft((prev) => ({
      ...prev,
      tipo: ata.adesao === 'COM' ? 'carona' : prev.tipo,
      empresa: targetEmpresa,
      proponente: { ...PROPONENTE_PRESETS[targetEmpresa] },
      referencia: `Ata ARP nº ${ata.numero}`,
      destinatario: {
        ...prev.destinatario,
        nome: ata.orgao.toUpperCase(),
        municipio: ata.uf ? `${ata.uf}` : prev.destinatario.municipio,
      },
      observacoes: ata.objeto
        ? `Referente ao objeto: ${ata.objeto}`
        : prev.observacoes,
    }));
    onNotify(`Dados importados da Ata ${ata.numero}.`);
  };

  const handleAddQuickCatalogItem = (idx: number) => {
    const preset = QUICK_CATALOG_ITEMS[idx];
    if (!preset) return;
    const newRow: PropostaLineItem = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      descricao: preset.descricao,
      unidade: preset.unidade,
      quantidade: 1,
      marca: preset.marca,
      valorUnitario: preset.valorUnitario,
    };
    setDraft((prev) => {
      const onlySingleEmpty =
        prev.itens.length === 1 &&
        !prev.itens[0].descricao.trim() &&
        Number(prev.itens[0].valorUnitario) === 0;
      return {
        ...prev,
        itens: onlySingleEmpty ? [newRow] : [...prev.itens, newRow],
      };
    });
    onNotify(`Item "${preset.label}" adicionado.`);
  };

  const handleAddBlankItem = () => {
    setDraft((prev) => ({
      ...prev,
      itens: [
        ...prev.itens,
        {
          id: Date.now() + Math.floor(Math.random() * 1000),
          descricao: '',
          unidade: 'UNIDADE',
          quantidade: 1,
          marca: 'PRINT PRESS',
          valorUnitario: 0,
        },
      ],
    }));
  };

  const handleDuplicateItem = (row: PropostaLineItem) => {
    setDraft((prev) => ({
      ...prev,
      itens: [
        ...prev.itens,
        {
          ...row,
          id: Date.now() + Math.floor(Math.random() * 1000),
        },
      ],
    }));
  };

  const handleUpdateItem = (
    itemId: number,
    patch: Partial<PropostaLineItem>
  ) => {
    setDraft((prev) => ({
      ...prev,
      itens: prev.itens.map((item) =>
        item.id === itemId ? { ...item, ...patch } : item
      ),
    }));
  };

  const handleRemoveItem = (itemId: number) => {
    setDraft((prev) => {
      if (prev.itens.length <= 1) {
        return {
          ...prev,
          itens: [
            {
              id: Date.now(),
              descricao: '',
              unidade: 'UNIDADE',
              quantidade: 1,
              marca: 'PRINT PRESS',
              valorUnitario: 0,
            },
          ],
        };
      }
      return {
        ...prev,
        itens: prev.itens.filter((item) => item.id !== itemId),
      };
    });
  };

  const handleImportBatchLines = () => {
    const lines = batchText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length) {
      onNotify('Cole pelo menos uma linha antes de importar.');
      return;
    }

    const baseId = Date.now();
    const parsed: PropostaLineItem[] = lines.map((line, idx) => {
      const cols = line.includes('\t')
        ? line.split('\t')
        : line.includes(';')
          ? line.split(';')
          : [line];
      const clean = cols.map((c) => c.trim());
      if (clean.length >= 5) {
        return {
          id: baseId + idx + 1,
          descricao: clean[0] || 'Item',
          unidade: (clean[1] || 'UNIDADE').toUpperCase(),
          quantidade: parseLocaleNumber(clean[2]) || 1,
          marca: (clean[3] || 'PRINT PRESS').toUpperCase(),
          valorUnitario: parseLocaleNumber(clean[4]),
        };
      }
      if (clean.length >= 3) {
        return {
          id: baseId + idx + 1,
          descricao: clean[0] || 'Item',
          unidade: 'UNIDADE',
          quantidade: parseLocaleNumber(clean[1]) || 1,
          marca: 'PRINT PRESS',
          valorUnitario: parseLocaleNumber(clean[2]),
        };
      }
      return {
        id: baseId + idx + 1,
        descricao: clean[0],
        unidade: 'UNIDADE',
        quantidade: 1,
        marca: 'PRINT PRESS',
        valorUnitario: 0,
      };
    });

    setDraft((prev) => {
      const onlySingleEmpty =
        prev.itens.length === 1 &&
        !prev.itens[0].descricao.trim() &&
        Number(prev.itens[0].valorUnitario) === 0;
      return {
        ...prev,
        itens: onlySingleEmpty ? parsed : [...prev.itens, ...parsed],
      };
    });
    setBatchText('');
    setShowBatchImport(false);
    onNotify(`${parsed.length} item(ns) importado(s) para a tabela.`);
  };

  const buildSnapshotForSave = (): PropostaItem | null => {
    if (!draft.destinatario.nome.trim()) {
      onNotify('Informe o nome do Órgão ou Empresa destinatária.');
      return null;
    }
    const validItems = draft.itens.filter((i) => i.descricao.trim());
    if (!validItems.length) {
      onNotify('Adicione pelo menos 1 item com descrição na proposta.');
      return null;
    }
    const finalId = editingId ?? draft.id ?? Date.now();
    return {
      ...draft,
      id: finalId,
      itens: validItems,
      valorTotal: Number(
        validItems
          .reduce(
            (s, i) => s + Number(i.quantidade || 0) * Number(i.valorUnitario || 0),
            0
          )
          .toFixed(2)
      ),
    };
  };

  const handleSave = () => {
    const snapshot = buildSnapshotForSave();
    if (!snapshot) return;
    const isUpdate =
      editingId !== null && state.propostas.some((p) => p.id === editingId);
    onSaveProposta(snapshot, isUpdate);
    setEditingId(snapshot.id);
    setDraft(snapshot);
  };

  const handleExport = async (
    format: 'pdf' | 'docx',
    target: PropostaItem = draft
  ) => {
    if (!target.itens.some((i) => i.descricao.trim())) {
      onNotify('Adicione pelo menos 1 item com descrição antes de exportar.');
      return;
    }
    setExportingFormat(format);
    try {
      if (format === 'pdf') {
        await exportProposalPdf(target);
        onNotify('PDF timbrado gerado e baixado com sucesso.');
      } else {
        await exportProposalDocx(target);
        onNotify('Documento Word (.docx) gerado e baixado com sucesso.');
      }
    } catch (err) {
      console.error(err);
      onNotify(`Erro ao gerar arquivo ${format.toUpperCase()}.`);
    } finally {
      setExportingFormat(null);
    }
  };

  const handleLoadSaved = (item: PropostaItem) => {
    setDraft(JSON.parse(JSON.stringify(item)) as PropostaItem);
    setEditingId(item.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    onNotify(`Proposta carregada para edição: ${item.destinatario.nome}`);
  };

  const handleDuplicateSaved = (item: PropostaItem) => {
    const cloned = JSON.parse(JSON.stringify(item)) as PropostaItem;
    cloned.id = Date.now();
    cloned.dataEmissao = fmtDate(0);
    setDraft(cloned);
    setEditingId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    onNotify('Proposta duplicada como novo rascunho. Ajuste cliente/preços e salve.');
  };

  const filteredSaved = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return [...state.propostas]
      .sort((a, b) => b.id - a.id)
      .filter((p) => {
        if (historyEmpresaFilter !== 'all' && p.empresa !== historyEmpresaFilter) {
          return false;
        }
        if (!q) return true;
        return (
          p.destinatario.nome.toLowerCase().includes(q) ||
          p.destinatario.cnpj.toLowerCase().includes(q) ||
          p.referencia.toLowerCase().includes(q) ||
          p.itens.some((i) => i.descricao.toLowerCase().includes(q))
        );
      });
  }, [state.propostas, historySearch, historyEmpresaFilter]);

  const inputCls =
    'w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-orange-500/60 transition-colors';
  const labelCls =
    'block text-[10px] font-semibold uppercase tracking-wider text-zinc-400 mb-1';

  const prop = draft.proponente;
  const dest = draft.destinatario;

  return (
    <div className="space-y-6">
      {/* Top Bar Header */}
      <div className="bg-[#121215] border border-zinc-800 rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-orange-400 shrink-0" />
            <h2 className="text-lg font-bold text-zinc-50 tracking-tight">
              Emissão Rápida de Proposta & Orçamento
            </h2>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Preencha em segundos com busca por CNPJ, catálogo PrintPress ou cola em lote, visualize em A4 e exporte em PDF ou Word (.docx).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleNewDraft}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nova</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-100 hover:bg-white text-xs font-bold text-zinc-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{editingId ? 'Atualizar Proposta' : 'Salvar Proposta'}</span>
          </button>

          <button
            type="button"
            disabled={exportingFormat !== null}
            onClick={() => void handleExport('pdf')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-xs font-bold text-zinc-950 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {exportingFormat === 'pdf' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>Baixar PDF</span>
          </button>

          <button
            type="button"
            disabled={exportingFormat !== null}
            onClick={() => void handleExport('docx')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-xs font-bold text-zinc-950 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {exportingFormat === 'docx' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileType2 className="w-3.5 h-3.5" />
            )}
            <span>Baixar Word (.docx)</span>
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Pane Switcher */}
      <div className="flex xl:hidden items-center gap-2 bg-[#121215] border border-zinc-800 rounded-xl p-1.5">
        <button
          type="button"
          onClick={() => setMobilePane('editor')}
          className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            mobilePane === 'editor'
              ? 'bg-orange-500 text-zinc-950'
              : 'text-zinc-400 hover:text-zinc-100'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Preencher Proposta</span>
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('preview')}
          className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            mobilePane === 'preview'
              ? 'bg-orange-500 text-zinc-950'
              : 'text-zinc-400 hover:text-zinc-100'
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Visualizar Documento A4</span>
        </button>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Fast Form */}
        <div
          className={`xl:col-span-6 bg-[#121215] border border-zinc-800 rounded-xl divide-y divide-zinc-800/80 ${
            mobilePane === 'preview' ? 'hidden xl:block' : 'block'
          }`}
        >
          {/* Section 1: Tipo, Empresa & Importação Rápida */}
          <div className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                1. Empresa Proponente & Finalidade
              </h3>
              {editingId && (
                <span className="text-[11px] font-semibold text-amber-400">
                  Editando proposta salva
                </span>
              )}
            </div>

            {/* Empresa Toggle */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {EMPRESAS.map((emp) => {
                const active = draft.empresa === emp.id;
                const preset = PROPONENTE_PRESETS[emp.id];
                return (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => handleSelectEmpresa(emp.id)}
                    className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-orange-500/12 border-orange-500/50 text-zinc-100'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold">{emp.shortName}</span>
                      {active && <Check className="w-3.5 h-3.5 text-orange-400" />}
                    </div>
                    <p className="text-[11px] font-mono-num text-zinc-400 mt-0.5 truncate">
                      CNPJ {preset.cnpj} · {preset.banco}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Tipo & Referência */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {TIPO_OPTIONS.map((opt) => {
                const active = draft.tipo === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, tipo: opt.id }))}
                    className={`px-2.5 py-2 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className={labelCls}>
                  Nº Pregão / Processo / Ata / Referência
                </label>
                <input
                  type="text"
                  value={draft.referencia}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, referencia: e.target.value }))
                  }
                  placeholder="Ex: Pregão Eletrônico nº 018/2026 — Lote 01"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Data de Emissão</label>
                <input
                  type="date"
                  value={draft.dataEmissao}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, dataEmissao: e.target.value }))
                  }
                  className={`${inputCls} font-mono-num`}
                />
              </div>
            </div>

            {/* Quick Prefill from Ata + Toggle Proponente Editor */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {state.atas.length > 0 && (
                <div className="flex items-center gap-2 flex-1 min-w-[220px]">
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) {
                        handleImportFromAta(e.target.value);
                        e.target.value = '';
                      }
                    }}
                    className="w-full px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-300 focus:outline-none focus:border-orange-500/60"
                  >
                    <option value="">
                      Importar Órgão/Empresa de uma Ata ARP salva...
                    </option>
                    {state.atas.map((ata) => (
                      <option key={ata.id} value={ata.id}>
                        ARP {ata.numero} — {ata.orgao}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowProponenteEditor((v) => !v)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 text-[11px] font-semibold text-zinc-300 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Building2 className="w-3.5 h-3.5 text-orange-400" />
                <span>Dados da Proponente & Banco</span>
                {showProponenteEditor ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {showProponenteEditor && (
              <div className="pt-3 border-t border-zinc-800/80 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className={labelCls}>Razão Social</label>
                  <input
                    type="text"
                    value={prop.razaoSocial}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        proponente: { ...prev.proponente, razaoSocial: e.target.value },
                      }))
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>CNPJ</label>
                  <input
                    type="text"
                    value={prop.cnpj}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        proponente: { ...prev.proponente, cnpj: e.target.value },
                      }))
                    }
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
                <div>
                  <label className={labelCls}>Inscrição Estadual</label>
                  <input
                    type="text"
                    value={prop.ie}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        proponente: { ...prev.proponente, ie: e.target.value },
                      }))
                    }
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
                <div>
                  <label className={labelCls}>Representante Legal</label>
                  <input
                    type="text"
                    value={prop.representante}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        proponente: {
                          ...prev.proponente,
                          representante: e.target.value,
                        },
                      }))
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>CPF Representante</label>
                  <input
                    type="text"
                    value={prop.cpf}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        proponente: { ...prev.proponente, cpf: e.target.value },
                      }))
                    }
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
                <div>
                  <label className={labelCls}>Banco</label>
                  <input
                    type="text"
                    value={prop.banco}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        proponente: { ...prev.proponente, banco: e.target.value },
                      }))
                    }
                    className={inputCls}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={labelCls}>Agência</label>
                    <input
                      type="text"
                      value={prop.agencia}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          proponente: { ...prev.proponente, agencia: e.target.value },
                        }))
                      }
                      className={`${inputCls} font-mono-num`}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Conta Corrente</label>
                    <input
                      type="text"
                      value={prop.contaCorrente}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          proponente: {
                            ...prev.proponente,
                            contaCorrente: e.target.value,
                          },
                        }))
                      }
                      className={`${inputCls} font-mono-num`}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Section 2: Destinatário / Órgão com Busca Automática por CNPJ */}
          <div className="p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                2. Destinatário (Órgão / Hospital / Empresa)
              </h3>
              <span className="text-[11px] text-zinc-500">
                Digite o CNPJ para preencher automático
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
              <div className="sm:col-span-5">
                <label className={labelCls}>CNPJ do Destinatário</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={dest.cnpj}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        destinatario: {
                          ...prev.destinatario,
                          cnpj: e.target.value,
                        },
                      }))
                    }
                    placeholder="00.000.000/0001-00"
                    className={`${inputCls} font-mono-num`}
                  />
                  <button
                    type="button"
                    disabled={cnpjLoading}
                    onClick={() => void handleLookupCnpj()}
                    className="px-3 py-2 rounded-lg bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/35 text-[11px] font-bold text-orange-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                    title="Consultar Receita Federal via BrasilAPI"
                  >
                    {cnpjLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      'Buscar CNPJ'
                    )}
                  </button>
                </div>
              </div>
              <div className="sm:col-span-7">
                <label className={labelCls}>Nome / Razão Social / Órgão *</label>
                <input
                  type="text"
                  value={dest.nome}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      destinatario: {
                        ...prev.destinatario,
                        nome: e.target.value,
                      },
                    }))
                  }
                  placeholder="Ex: HOSPITAL DR JOSE ATHANAZIO - SC"
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="sm:col-span-2">
                <label className={labelCls}>Endereço</label>
                <input
                  type="text"
                  value={dest.endereco}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      destinatario: {
                        ...prev.destinatario,
                        endereco: e.target.value,
                      },
                    }))
                  }
                  placeholder="Rua, nº, complemento"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Insc. Estadual</label>
                <input
                  type="text"
                  value={dest.ie}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      destinatario: {
                        ...prev.destinatario,
                        ie: e.target.value,
                      },
                    }))
                  }
                  placeholder="ISENTO"
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className={labelCls}>Bairro</label>
                <input
                  type="text"
                  value={dest.bairro}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      destinatario: {
                        ...prev.destinatario,
                        bairro: e.target.value,
                      },
                    }))
                  }
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Município / UF</label>
                <input
                  type="text"
                  value={dest.municipio}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      destinatario: {
                        ...prev.destinatario,
                        municipio: e.target.value,
                      },
                    }))
                  }
                  placeholder="Ex: RIO VERDE - GO"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>CEP</label>
                <input
                  type="text"
                  value={dest.cep}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      destinatario: {
                        ...prev.destinatario,
                        cep: e.target.value,
                      },
                    }))
                  }
                  className={`${inputCls} font-mono-num`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className={labelCls}>Telefone</label>
                <input
                  type="text"
                  value={dest.telefone}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      destinatario: {
                        ...prev.destinatario,
                        telefone: e.target.value,
                      },
                    }))
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>E-mail</label>
                <input
                  type="email"
                  value={dest.email}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      destinatario: {
                        ...prev.destinatario,
                        email: e.target.value,
                      },
                    }))
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>A/C / Contato</label>
                <input
                  type="text"
                  value={dest.contato}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      destinatario: {
                        ...prev.destinatario,
                        contato: e.target.value,
                      },
                    }))
                  }
                  placeholder="Ex: Pregoeiro / Compras"
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          {/* Section 3: Itens Rápidos + Tabela Editável */}
          <div className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                3. Itens & Preços ({draft.itens.length})
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowBatchImport((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 text-[11px] font-semibold text-zinc-300 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ClipboardPaste className="w-3.5 h-3.5 text-sky-400" />
                  <span>Colar em Lote (Excel)</span>
                </button>
                <button
                  type="button"
                  onClick={handleAddBlankItem}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-[11px] font-bold text-zinc-950 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Novo Item</span>
                </button>
              </div>
            </div>

            {/* Quick Catalog Selector */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-orange-400 shrink-0">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Catálogo PrintPress:</span>
              </div>
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value !== '') {
                    handleAddQuickCatalogItem(Number(e.target.value));
                    e.target.value = '';
                  }
                }}
                className="flex-1 min-w-[220px] px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-200 focus:outline-none focus:border-orange-500/60"
              >
                <option value="">
                  + Inserir item pronto com descrição técnica e marca...
                </option>
                {QUICK_CATALOG_ITEMS.map((entry, idx) => (
                  <option key={entry.label} value={idx}>
                    {entry.label} — {formatCurrencyBRL(entry.valorUnitario)} ({entry.unidade})
                  </option>
                ))}
              </select>
            </div>

            {/* Batch Paste Drawer */}
            {showBatchImport && (
              <div className="rounded-lg bg-zinc-950 border border-zinc-800 p-3 space-y-2">
                <p className="text-[11px] text-zinc-400">
                  Cole linhas direto do Excel ou separadas por <code className="text-zinc-200">;</code> no formato:{' '}
                  <strong className="text-zinc-200">
                    Descrição ; Unidade ; Quantidade ; Marca ; Valor Unitário
                  </strong>
                </p>
                <textarea
                  rows={4}
                  value={batchText}
                  onChange={(e) => setBatchText(e.target.value)}
                  placeholder="EX: ROLO DE ETIQUETA TÉRMICA 3,3X2,1CM ; ROLO ; 45 ; PRINT PRESS ; 18,80"
                  className={inputCls}
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowBatchImport(false)}
                    className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px] font-semibold text-zinc-300 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleImportBatchLines}
                    className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-[11px] font-bold text-zinc-950 cursor-pointer"
                  >
                    Importar Linhas
                  </button>
                </div>
              </div>
            )}

            {/* Editable Rows */}
            <div className="space-y-3">
              {draft.itens.map((item, idx) => {
                const subtotal =
                  Number(item.quantidade || 0) * Number(item.valorUnitario || 0);
                return (
                  <div
                    key={item.id}
                    className="rounded-lg bg-zinc-950/70 border border-zinc-800/90 p-3 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold font-mono-num text-orange-400">
                        ITEM #{idx + 1}
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-bold font-mono-num text-zinc-100">
                          {formatCurrencyBRL(subtotal)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDuplicateItem(item)}
                          className="text-zinc-400 hover:text-zinc-100 transition-colors cursor-pointer"
                          title="Duplicar este item"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.id)}
                          className="text-zinc-500 hover:text-rose-400 transition-colors cursor-pointer"
                          title="Remover item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <textarea
                      rows={2}
                      value={item.descricao}
                      onChange={(e) =>
                        handleUpdateItem(item.id, { descricao: e.target.value })
                      }
                      placeholder="Descrição completa do produto ou serviço conforme o edital..."
                      className={inputCls}
                    />

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div>
                        <label className={labelCls}>Unidade</label>
                        <input
                          type="text"
                          value={item.unidade}
                          onChange={(e) =>
                            handleUpdateItem(item.id, {
                              unidade: e.target.value.toUpperCase(),
                            })
                          }
                          placeholder="UNIDADE"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Quant.</label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={item.quantidade}
                          onChange={(e) =>
                            handleUpdateItem(item.id, {
                              quantidade: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className={`${inputCls} font-mono-num`}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Marca</label>
                        <input
                          type="text"
                          value={item.marca}
                          onChange={(e) =>
                            handleUpdateItem(item.id, {
                              marca: e.target.value.toUpperCase(),
                            })
                          }
                          placeholder="PRINT PRESS"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Valor Unit. (R$)</label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.valorUnitario}
                          onChange={(e) =>
                            handleUpdateItem(item.id, {
                              valorUnitario: Math.max(
                                0,
                                Number(e.target.value) || 0
                              ),
                            })
                          }
                          className={`${inputCls} font-mono-num`}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Totals Summary Strip */}
            <div className="rounded-lg bg-zinc-950 border border-orange-500/30 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Valor Total Global
                </p>
                <p className="text-[11px] text-zinc-300 truncate">
                  {valorPorExtenso(totalGeral)}
                </p>
              </div>
              <p className="text-lg font-extrabold font-mono-num text-orange-400 shrink-0">
                {formatCurrencyBRL(totalGeral)}
              </p>
            </div>
          </div>

          {/* Section 4: Condições Comerciais & Declarações */}
          <div className="p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-200">
              4. Condições Comerciais & Declarações
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className={labelCls}>Validade (dias)</label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={draft.validadeDias}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      validadeDias: Math.max(1, Math.floor(Number(e.target.value) || 60)),
                    }))
                  }
                  className={`${inputCls} font-mono-num`}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Prazo de Entrega / Execução</label>
                <input
                  type="text"
                  value={draft.prazoEntrega}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, prazoEntrega: e.target.value }))
                  }
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>Condição de Pagamento</label>
                <input
                  type="text"
                  value={draft.condicaoPagamento}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      condicaoPagamento: e.target.value,
                    }))
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Garantia / Assistência</label>
                <input
                  type="text"
                  value={draft.garantia}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, garantia: e.target.value }))
                  }
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>Observações Adicionais</label>
              <textarea
                rows={2}
                value={draft.observacoes}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, observacoes: e.target.value }))
                }
                placeholder="Ex: Frete CIF incluso para entrega no almoxarifado central / comodato de impressora térmica..."
                className={inputCls}
              />
            </div>

            <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={draft.incluirDeclaracoes}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    incluirDeclaracoes: e.target.checked,
                  }))
                }
                className="w-4 h-4 accent-orange-500 rounded cursor-pointer"
              />
              <span>
                Incluir declaração padrão de custos inclusos e conformidade com a Lei nº 14.133/2021
              </span>
            </label>
          </div>
        </div>

        {/* RIGHT COLUMN: Live A4 Paper Preview */}
        <div
          className={`xl:col-span-6 ${
            mobilePane === 'editor' ? 'hidden xl:block' : 'block'
          }`}
        >
          <div className="bg-white text-zinc-900 rounded-xl border border-zinc-300 shadow-xl p-6 sm:p-8 text-[11px] leading-snug space-y-4">
            {/* Centered PrintPress Header Logo */}
            <div className="flex flex-col items-center justify-center pb-2 border-b border-zinc-200">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-orange-500 flex items-center justify-center text-white font-black text-xl italic">
                  P
                </div>
                <div className="leading-none">
                  <span className="text-2xl font-extrabold italic tracking-tight text-zinc-900">
                    PrintPress
                  </span>
                  <span className="block text-[9px] font-extrabold italic tracking-[0.25em] text-orange-500 text-right -mt-0.5">
                    SOLUÇÕES
                  </span>
                </div>
              </div>
            </div>

            {/* Title & Reference */}
            <div className="font-bold text-[12px] text-zinc-900">
              {getTipoDocumentLabel(draft.tipo)}
              {draft.referencia ? ` — ${draft.referencia}` : ''}
            </div>

            {/* Destinatário Block */}
            <div className="space-y-0.5 text-[11px]">
              <p className="font-bold text-[12px] uppercase">
                À {dest.nome || 'ÓRGÃO / DESTINATÁRIO'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0.5">
                <p>
                  <strong>CNPJ:</strong>{' '}
                  <span className="font-mono-num">{dest.cnpj || '-'}</span>
                </p>
                <p>
                  <strong>Insc. Estadual:</strong> {dest.ie || 'ISENTO'}
                </p>
                {dest.endereco && (
                  <p className="sm:col-span-2">
                    <strong>Endereço:</strong> {dest.endereco}
                  </p>
                )}
                {(dest.bairro || dest.municipio) && (
                  <>
                    <p>
                      <strong>Bairro:</strong> {dest.bairro || '-'}
                    </p>
                    <p>
                      <strong>Município:</strong> {dest.municipio || '-'}
                    </p>
                  </>
                )}
                {(dest.cep || dest.telefone) && (
                  <>
                    <p>
                      <strong>CEP:</strong> {dest.cep || '-'}
                    </p>
                    <p>
                      <strong>Telefone:</strong> {dest.telefone || '-'}
                    </p>
                  </>
                )}
                {(dest.email || dest.contato) && (
                  <>
                    <p className="truncate">
                      <strong>E-mail:</strong> {dest.email || '-'}
                    </p>
                    <p>
                      <strong>Contato:</strong> {dest.contato || '-'}
                    </p>
                  </>
                )}
              </div>
            </div>

            {/* Proponente + Bank Bordered Table */}
            <table className="w-full border-collapse border border-zinc-600 text-[10px] text-center">
              <tbody>
                <tr>
                  <td
                    colSpan={2}
                    className="border border-zinc-600 px-2 py-1 font-bold"
                  >
                    RAZÃO SOCIAL: {prop.razaoSocial}
                  </td>
                </tr>
                <tr>
                  <td className="border border-zinc-600 px-2 py-1 font-bold w-1/2">
                    CNPJ: {prop.cnpj}
                  </td>
                  <td className="border border-zinc-600 px-2 py-1 w-1/2">
                    I.E: {prop.ie}
                  </td>
                </tr>
                <tr>
                  <td colSpan={2} className="border border-zinc-600 px-2 py-1">
                    <div>ENDEREÇO: {prop.endereco}</div>
                    <div>CEP: {prop.cep}</div>
                  </td>
                </tr>
                <tr>
                  <td className="border border-zinc-600 px-2 py-1">
                    TELEFONE: {prop.telefone}
                  </td>
                  <td className="border border-zinc-600 px-2 py-1">
                    <div>EMPENHO</div>
                    <div>E-MAIL: {prop.email}</div>
                  </td>
                </tr>
                <tr>
                  <td className="border border-zinc-600 px-2 py-1">
                    REPRESENTANTE LEGAL: {prop.representante}
                  </td>
                  <td className="border border-zinc-600 px-2 py-1">
                    CPF: {prop.cpf}
                  </td>
                </tr>
                <tr className="bg-zinc-100">
                  <td
                    colSpan={2}
                    className="border border-zinc-600 px-2 py-1 font-bold"
                  >
                    DADOS BANCÁRIOS
                  </td>
                </tr>
                <tr>
                  <td colSpan={2} className="border border-zinc-600 px-2 py-1">
                    CONTA CORRENTE: {prop.banco}
                  </td>
                </tr>
                <tr>
                  <td className="border border-zinc-600 px-2 py-1">
                    CONTA CORRENTE: {prop.contaCorrente}
                  </td>
                  <td className="border border-zinc-600 px-2 py-1">
                    AGÊNCIA: {prop.agencia}
                  </td>
                </tr>
              </tbody>
            </table>

            <p className="pl-3 pt-1">Apresentamos nossa proposta:</p>

            {/* Items Preview Table */}
            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-zinc-600 text-[9.5px]">
                <thead>
                  <tr className="bg-zinc-100 font-bold text-center">
                    <th className="border border-zinc-600 px-1.5 py-1">ITEM</th>
                    <th className="border border-zinc-600 px-1.5 py-1 text-left">
                      DESCRIÇÃO
                    </th>
                    <th className="border border-zinc-600 px-1.5 py-1">UNID.</th>
                    <th className="border border-zinc-600 px-1.5 py-1">QUANT.</th>
                    <th className="border border-zinc-600 px-1.5 py-1">MARCA</th>
                    <th className="border border-zinc-600 px-1.5 py-1 text-right">
                      UNIT
                    </th>
                    <th className="border border-zinc-600 px-1.5 py-1 text-right">
                      TOTAL
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {draft.itens.map((item, idx) => {
                    const sub =
                      Number(item.quantidade || 0) *
                      Number(item.valorUnitario || 0);
                    return (
                      <tr key={item.id}>
                        <td className="border border-zinc-600 px-1.5 py-1 text-center font-mono-num">
                          {idx + 1}
                        </td>
                        <td className="border border-zinc-600 px-1.5 py-1 whitespace-pre-wrap">
                          {item.descricao || '-'}
                        </td>
                        <td className="border border-zinc-600 px-1.5 py-1 text-center">
                          {item.unidade || 'UNIDADE'}
                        </td>
                        <td className="border border-zinc-600 px-1.5 py-1 text-center font-mono-num">
                          {formatQtyDisplay(item.quantidade)}
                        </td>
                        <td className="border border-zinc-600 px-1.5 py-1 text-center">
                          {item.marca || '-'}
                        </td>
                        <td className="border border-zinc-600 px-1.5 py-1 text-right font-bold font-mono-num whitespace-nowrap">
                          {formatCurrencyBRL(item.valorUnitario)}
                        </td>
                        <td className="border border-zinc-600 px-1.5 py-1 text-right font-bold font-mono-num whitespace-nowrap">
                          {formatCurrencyBRL(sub)}
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="font-bold">
                    <td
                      colSpan={5}
                      className="border border-zinc-600 px-2 py-1.5 text-right bg-zinc-50"
                    >
                      VALOR TOTAL GLOBAL ({valorPorExtenso(totalGeral).toUpperCase()})
                    </td>
                    <td
                      colSpan={2}
                      className="border border-zinc-600 px-2 py-1.5 text-right bg-orange-50 font-mono-num whitespace-nowrap"
                    >
                      {formatCurrencyBRL(totalGeral)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Terms & Declarations */}
            <div className="space-y-1 text-[10.5px]">
              <p>
                <strong>Validade da Proposta:</strong>{' '}
                {Math.max(1, Math.floor(draft.validadeDias || 60))} (
                {integerToWordsPt(
                  Math.max(1, Math.floor(draft.validadeDias || 60))
                )}
                ) dias
              </p>
              {draft.prazoEntrega.trim() && (
                <p>
                  <strong>Prazo de Entrega / Execução:</strong>{' '}
                  {draft.prazoEntrega}
                </p>
              )}
              {draft.condicaoPagamento.trim() && (
                <p>
                  <strong>Condição de Pagamento:</strong>{' '}
                  {draft.condicaoPagamento}
                </p>
              )}
              {draft.garantia.trim() && (
                <p>
                  <strong>Garantia / Assistência:</strong> {draft.garantia}
                </p>
              )}
              {draft.observacoes.trim() && (
                <p>
                  <strong>Observações:</strong> {draft.observacoes}
                </p>
              )}
              {draft.incluirDeclaracoes && (
                <div className="pt-1 text-[9.5px] text-zinc-700">
                  <strong className="text-zinc-900">DECLARAÇÕES:</strong>{' '}
                  Declaramos que nos preços propostos estão incluídos todos os
                  custos diretos e indiretos, tributos, encargos sociais e
                  trabalhistas, fretes, seguros e demais despesas necessárias ao
                  fiel cumprimento do objeto, bem como que temos pleno
                  conhecimento e concordamos com todas as condições do
                  edital/termo de referência e da Lei nº 14.133/2021.
                </div>
              )}
            </div>

            {/* Date & Signature */}
            <div className="pt-2 space-y-5">
              <p className="text-right">
                Maringá-PR, {formatDatePtLong(draft.dataEmissao)}.
              </p>
              <div className="max-w-sm mx-auto text-center pt-4">
                <div className="border-t border-zinc-700 pt-1.5 font-bold text-[10px] space-y-0.5">
                  <p>{prop.razaoSocial}</p>
                  <p>CNPJ: {prop.cnpj}</p>
                  <p>{prop.representante}</p>
                  <p>CPF Nº {prop.cpf}</p>
                </div>
              </div>
            </div>

            {/* 3-Column PrintPress Footer */}
            <div className="pt-3 border-t border-zinc-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-[9px] text-zinc-600">
              <div className="font-bold text-amber-600 space-y-0.5">
                <p>44 99141-3402</p>
                <p>44 3029-3007</p>
                <p>/printpresssolucoes</p>
                <p>printpresssolucoes.com.br</p>
              </div>
              <div className="space-y-0.5">
                <p>Rua Raimundo Corrêa, 234</p>
                <p>Zona 06</p>
                <p>CEP: 87015-400 - Maringá-PR</p>
              </div>
              <div className="space-y-0.5">
                <p>Rua Itaipu, 103 - Salas 01 e 02</p>
                <p>Mirandópolis</p>
                <p>CEP: 04052-010 - São Paulo-SP</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Saved Proposals History */}
      <div className="bg-[#121215] border border-zinc-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-zinc-100">
              Propostas e Orçamentos Salvos ({state.propostas.length})
            </h3>
            <p className="text-xs text-zinc-400">
              Reabra, duplique para um novo órgão ou baixe direto em PDF / Word.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Buscar órgão, CNPJ ou item..."
                className="pl-8 pr-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-orange-500/60"
              />
            </div>

            <select
              value={historyEmpresaFilter}
              onChange={(e) =>
                setHistoryEmpresaFilter(
                  e.target.value as 'all' | EmpresaId
                )
              }
              className="px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-orange-500/60"
            >
              <option value="all">Todas as empresas</option>
              {EMPRESAS.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.shortName}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredSaved.length === 0 ? (
          <div className="py-10 text-center text-xs text-zinc-500 border border-dashed border-zinc-800 rounded-lg">
            Nenhuma proposta salva ainda. Preencha acima e clique em{' '}
            <strong className="text-zinc-300">Salvar Proposta</strong> para manter seu histórico na nuvem.
          </div>
        ) : (
          <div className="divide-y divide-zinc-800/70">
            {filteredSaved.map((item) => {
              const empLabel =
                EMPRESAS.find((e) => e.id === item.empresa)?.shortName ||
                'Print Band';
              const tipoLabel =
                TIPO_OPTIONS.find((t) => t.id === item.tipo)?.label ||
                'Proposta';
              return (
                <div
                  key={item.id}
                  className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-zinc-100 truncate">
                        {item.destinatario.nome || 'Sem destinatário'}
                      </span>
                      <span className="text-[11px] font-medium text-orange-400">
                        {empLabel}
                      </span>
                      <span className="text-[11px] text-zinc-400">
                        · {tipoLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 mt-0.5 truncate">
                      {item.referencia || 'Sem referência'} ·{' '}
                      <span className="font-mono-num">
                        {formatDatePtLong(item.dataEmissao)}
                      </span>{' '}
                      · {item.itens.length}{' '}
                      {item.itens.length === 1 ? 'item' : 'itens'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className="text-sm font-bold font-mono-num text-emerald-400 mr-2">
                      {formatCurrencyBRL(item.valorTotal)}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleLoadSaved(item)}
                      className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[11px] font-semibold text-zinc-200 transition-colors cursor-pointer"
                    >
                      Abrir
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDuplicateSaved(item)}
                      className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[11px] font-semibold text-zinc-200 transition-colors cursor-pointer"
                      title="Clonar dados para gerar uma nova proposta rápido"
                    >
                      Duplicar
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExport('pdf', item)}
                      className="px-2.5 py-1.5 rounded-lg bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/35 text-[11px] font-semibold text-orange-300 transition-colors cursor-pointer"
                    >
                      PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExport('docx', item)}
                      className="px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-[11px] font-semibold text-sky-300 transition-colors cursor-pointer"
                    >
                      Word
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteProposta(item.id)}
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                      title="Excluir proposta"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
