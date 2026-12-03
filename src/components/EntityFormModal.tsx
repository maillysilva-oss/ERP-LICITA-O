import { ChangeEvent, DragEvent, FormEvent, useRef, useState } from 'react';
import {
  CheckSquare,
  FileSearch,
  ListChecks,
  Loader2,
  MessageSquare,
  PackageCheck,
  Paperclip,
  Plus,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AppState,
  AtaAditivo,
  AtaItem,
  Attachment,
  BRAZIL_STATES,
  CardComment,
  ChecklistItem,
  EMPRESAS,
  EmpenhoBaixaItem,
  EmpresaId,
  ModalType,
  QUICK_CATALOG_ITEMS,
  TRELLO_LABELS,
} from '../types';
import {
  extractDroppedFiles,
  fmtDate,
  formatBRL,
  getAtaItemConsumedQty,
  inferUFFromText,
  readFilesAsAttachments,
} from '../utils';
import {
  DocExtractApiError,
  extractAtaFromDocument,
  extractAtaLocally,
  extractEmpenhoFromDocument,
  extractEmpenhoLocally,
  ExtractedAtaPayload,
  ExtractedEmpenhoPayload,
  findBestMatchingAta,
  matchEmpenhoItemsToAta,
  PreparedDocumentInput,
} from '../services/docExtractClient';

export interface KanbanFormExtras {
  labels: string[];
  checklist: ChecklistItem[];
  comments: CardComment[];
  ataItens?: AtaItem[];
  ataAditivos?: AtaAditivo[];
  empenhoItensBaixa?: EmpenhoBaixaItem[];
}

interface EntityFormModalProps {
  modalType: ModalType;
  editId: number | null;
  defaultEmpresa?: EmpresaId;
  defaultAtaId?: number | string;
  state: AppState;
  onClose: () => void;
  onSubmit: (
    type: ModalType,
    data: Record<string, string>,
    attachments: Attachment[],
    editId: number | null,
    extras?: KanbanFormExtras
  ) => void;
}

export function EntityFormModal({
  modalType,
  editId,
  defaultEmpresa,
  defaultAtaId,
  state,
  onClose,
  onSubmit,
}: EntityFormModalProps) {
  const existingKanban =
    modalType === 'kanban' && editId
      ? state.kanban.find((k) => k.id === editId)
      : null;
  const existingAta =
    modalType === 'ata' && editId
      ? state.atas.find((a) => a.id === editId)
      : null;
  const existingEmpenho =
    modalType === 'empenho' && editId
      ? state.empenhos.find((e) => e.id === editId)
      : null;

  const initialLinkedAta =
    modalType === 'empenho'
      ? state.atas.find(
          (a) =>
            String(a.id) ===
            String(existingEmpenho?.ataId || defaultAtaId || '')
        ) || null
      : null;

  const [attachments, setAttachments] = useState<Attachment[]>(() => {
    if (existingKanban?.attachments) return [...existingKanban.attachments];
    if (existingEmpenho?.attachments) return [...existingEmpenho.attachments];
    return [];
  });

  const [labels, setLabels] = useState<string[]>(() =>
    existingKanban?.labels ? [...existingKanban.labels] : []
  );
  const [checklist, setChecklist] = useState<ChecklistItem[]>(() =>
    existingKanban?.checklist ? [...existingKanban.checklist] : []
  );
  const [comments, setComments] = useState<CardComment[]>(() =>
    existingKanban?.comments ? [...existingKanban.comments] : []
  );
  const [newCheckText, setNewCheckText] = useState('');
  const [newCommentText, setNewCommentText] = useState('');

  const [selectedEmpresa, setSelectedEmpresa] = useState<EmpresaId>(
    () =>
      existingKanban?.empresa ||
      existingAta?.empresa ||
      existingEmpenho?.empresa ||
      initialLinkedAta?.empresa ||
      defaultEmpresa ||
      'print_band'
  );
  const [orgaoValue, setOrgaoValue] = useState<string>(
    () => existingEmpenho?.orgao || initialLinkedAta?.orgao || ''
  );
  const [ataNumero, setAtaNumero] = useState<string>(() => existingAta?.numero || '');
  const [ataAdesao, setAtaAdesao] = useState<'COM' | 'SEM'>(
    () => (existingAta?.adesao === 'SEM' ? 'SEM' : 'COM')
  );
  const [ataOrgao, setAtaOrgao] = useState<string>(() => existingAta?.orgao || '');
  const [ataObjeto, setAtaObjeto] = useState<string>(() => existingAta?.objeto || '');
  const [ataVigenca, setAtaVigenca] = useState<string>(() => existingAta?.vigenca || '');
  const [ataUf, setAtaUf] = useState<string>(() => existingAta?.uf || '');
  const [ataUfManual, setAtaUfManual] = useState<boolean>(() =>
    Boolean(existingAta?.uf)
  );
  const [ataItens, setAtaItens] = useState<AtaItem[]>(() =>
    existingAta?.itens ? existingAta.itens.map((i) => ({ ...i })) : []
  );
  const [ataValorTotal, setAtaValorTotal] = useState<string>(() =>
    existingAta ? String(existingAta.valorTotal ?? '') : ''
  );
  const [ataValorManual, setAtaValorManual] = useState<boolean>(() =>
    Boolean(existingAta && (!existingAta.itens || existingAta.itens.length === 0))
  );

  const [selectedAtaId, setSelectedAtaId] = useState<string>(() =>
    String(existingEmpenho?.ataId || defaultAtaId || '')
  );
  const [empenhoTipo, setEmpenhoTipo] = useState<'Empenho' | 'Dispensa'>(
    () => (existingEmpenho?.tipo === 'Dispensa' ? 'Dispensa' : 'Empenho')
  );
  const [empenhoNumero, setEmpenhoNumero] = useState<string>(
    () => existingEmpenho?.numero || ''
  );
  const [empenhoDataVenda, setEmpenhoDataVenda] = useState<string>(
    () => existingEmpenho?.dataVenda || fmtDate(0)
  );
  const [empenhoPrazo, setEmpenhoPrazo] = useState<string>(
    () => existingEmpenho?.prazo || ''
  );
  const [empenhoValor, setEmpenhoValor] = useState<string>(() =>
    existingEmpenho ? String(existingEmpenho.valor ?? '') : ''
  );
  const [empenhoBaixaMap, setEmpenhoBaixaMap] = useState<
    Record<number, number>
  >(() => {
    const map: Record<number, number> = {};
    (existingEmpenho?.itensBaixa || []).forEach((b) => {
      if (Number(b.quantidade) > 0) {
        map[Number(b.ataItemId)] = Number(b.quantidade);
      }
    });
    return map;
  });

  const [isExtractingDoc, setIsExtractingDoc] = useState<boolean>(false);
  const [extractProgress, setExtractProgress] = useState<string>('');
  const [extractFeedback, setExtractFeedback] = useState<{
    type: 'success' | 'warning' | 'error';
    text: string;
    unmatched?: string[];
  } | null>(null);
  const [failedDocContext, setFailedDocContext] = useState<{
    mode: 'ata' | 'empenho';
    file: File;
    preparedInput?: PreparedDocumentInput;
  } | null>(null);
  const [lastExtractedEmpenho, setLastExtractedEmpenho] =
    useState<ExtractedEmpenhoPayload | null>(null);

  const [anexoNome, setAnexoNome] = useState<string>('');
  const [anexoLink, setAnexoLink] = useState<string>('');
  const [isDraggingFiles, setIsDraggingFiles] = useState<boolean>(false);
  const dragDepthRef = useRef(0);

  if (!modalType) return null;

  const inputCls =
    'w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs sm:text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-orange-500 mt-1';
  const labelCls = 'text-xs font-semibold text-zinc-300 block';

  const supportsFileDrop =
    modalType === 'kanban' ||
    modalType === 'ata' ||
    modalType === 'empenho' ||
    modalType === 'anexo';

  const applyExtractedAta = (
    extracted: ExtractedAtaPayload,
    fileName: string,
    isLocalFallback = false
  ) => {
    if (extracted.empresa) {
      setSelectedEmpresa(extracted.empresa);
    }
    if (extracted.numero) setAtaNumero(extracted.numero);
    if (extracted.adesao) setAtaAdesao(extracted.adesao);
    if (extracted.orgao) setAtaOrgao(extracted.orgao);
    const nextUf =
      extracted.uf ||
      (extracted.orgao ? inferUFFromText(extracted.orgao) : '');
    if (nextUf) {
      setAtaUf(nextUf);
      setAtaUfManual(true);
    }
    if (extracted.objeto) setAtaObjeto(extracted.objeto);
    if (extracted.vigenca) setAtaVigenca(extracted.vigenca);

    const baseId = Date.now();
    const mappedItens: AtaItem[] = extracted.itens.map((it, idx) => ({
      id: baseId + idx + 1,
      descricao: it.descricao,
      unidade: it.unidade || 'UNIDADE',
      quantidade: Number(it.quantidade || 0),
      valorUnitario: Number(it.valorUnitario || 0),
    }));

    if (mappedItens.length > 0) {
      setAtaItens(mappedItens);
      setAtaValorManual(false);
      const sum = mappedItens.reduce(
        (acc, i) => acc + i.quantidade * i.valorUnitario,
        0
      );
      setAtaValorTotal(
        sum > 0
          ? sum.toFixed(2)
          : extracted.valorTotal > 0
            ? extracted.valorTotal.toFixed(2)
            : ''
      );
    } else if (extracted.valorTotal > 0) {
      setAtaValorTotal(extracted.valorTotal.toFixed(2));
    }

    if (isLocalFallback) {
      setExtractFeedback({
        type: 'warning',
        text:
          mappedItens.length > 0
            ? `Leitura local aplicada (sem IA) para "${fileName}": ${mappedItens.length} item(ns) identificado(s). Confira os campos e valores antes de salvar.`
            : `Leitura local aplicada (sem IA) para "${fileName}". Adicione ou revise os itens da ata manualmente antes de salvar.`,
      });
      return;
    }

    setExtractFeedback({
      type: mappedItens.length > 0 ? 'success' : 'warning',
      text:
        mappedItens.length > 0
          ? `Documento "${fileName}" lido com sucesso: ${mappedItens.length} item(ns) extraído(s) da planilha. Confira os dados antes de salvar.`
          : `Dados gerais de "${fileName}" preenchidos, mas nenhuma linha de tabela foi encontrada automaticamente. Adicione os itens manualmente se necessário.`,
    });
  };

  const runAtaPdfExtraction = async (file: File) => {
    setIsExtractingDoc(true);
    setExtractProgress('Lendo documento e identificando planilha, lotes ou itens...');
    setExtractFeedback(null);
    setFailedDocContext(null);
    try {
      const extracted = await extractAtaFromDocument(file, (msg) =>
        setExtractProgress(msg)
      );
      applyExtractedAta(extracted, file.name, false);
    } catch (error) {
      const preparedInput =
        error instanceof DocExtractApiError ? error.preparedInput : undefined;
      setFailedDocContext({ mode: 'ata', file, preparedInput });
      setExtractFeedback({
        type: 'error',
        text:
          error instanceof Error
            ? error.message
            : 'Não foi possível ler o PDF da Ata/Contrato.',
      });
    } finally {
      setIsExtractingDoc(false);
      setExtractProgress('');
    }
  };

  const applyEmpenhoMatchToAta = (
    extracted: ExtractedEmpenhoPayload,
    ataTarget: AppState['atas'][number] | null
  ) => {
    if (!ataTarget || !ataTarget.itens || ataTarget.itens.length === 0) {
      if (extracted.valor > 0) {
        setEmpenhoValor(extracted.valor.toFixed(2));
      }
      return { matchedCount: 0, unmatchedNames: extracted.itens.map((i) => i.descricao) };
    }

    const { baixaMap, matchedCount, unmatchedItems } = matchEmpenhoItemsToAta(
      extracted.itens,
      ataTarget.itens
    );
    setEmpenhoBaixaMap(baixaMap);

    const matchedSum = ataTarget.itens.reduce((acc, it) => {
      const qty = Number(baixaMap[it.id] || 0);
      return acc + qty * Number(it.valorUnitario || 0);
    }, 0);

    if (matchedSum > 0) {
      setEmpenhoValor(matchedSum.toFixed(2));
    } else if (extracted.valor > 0) {
      setEmpenhoValor(extracted.valor.toFixed(2));
    }

    return {
      matchedCount,
      unmatchedNames: unmatchedItems.map(
        (u) => `${u.descricao} (${u.quantidade} ${u.unidade})`
      ),
    };
  };

  const applyExtractedEmpenho = (
    extracted: ExtractedEmpenhoPayload,
    fileName: string,
    isLocalFallback = false
  ) => {
    setLastExtractedEmpenho(extracted);

    if (extracted.empresa) setSelectedEmpresa(extracted.empresa);
    if (extracted.tipo) setEmpenhoTipo(extracted.tipo);
    if (extracted.numero) setEmpenhoNumero(extracted.numero);
    if (extracted.orgao) setOrgaoValue(extracted.orgao);
    if (extracted.dataVenda) setEmpenhoDataVenda(extracted.dataVenda);
    if (extracted.prazo) setEmpenhoPrazo(extracted.prazo);

    let targetAta = selectedAtaId
      ? state.atas.find((a) => String(a.id) === String(selectedAtaId)) || null
      : null;

    if (!targetAta) {
      targetAta = findBestMatchingAta(extracted, state.atas);
      if (targetAta) {
        setSelectedAtaId(String(targetAta.id));
        if (!extracted.orgao) setOrgaoValue(targetAta.orgao);
        if (!extracted.empresa && targetAta.empresa) {
          setSelectedEmpresa(targetAta.empresa);
        }
      }
    }

    const { matchedCount, unmatchedNames } = applyEmpenhoMatchToAta(
      extracted,
      targetAta
    );

    const prefix = isLocalFallback ? 'Leitura local (sem IA): ' : '';

    if (!targetAta) {
      setExtractFeedback({
        type: 'warning',
        text: `${prefix}Empenho "${extracted.numero || fileName}" lido (${extracted.itens.length} item(ns)), mas nenhuma Ata correspondente foi vinculada. Selecione uma Ata acima para dar baixa nos itens.`,
        unmatched: unmatchedNames,
      });
    } else if (matchedCount === 0 && extracted.itens.length > 0) {
      setExtractFeedback({
        type: 'warning',
        text: `${prefix}Empenho vinculado à Ata ${targetAta.numero}, porém os itens do documento não corresponderam automaticamente aos itens desta Ata.`,
        unmatched: unmatchedNames,
      });
    } else if (unmatchedNames.length > 0) {
      setExtractFeedback({
        type: 'warning',
        text: `${prefix}Baixa aplicada em ${matchedCount} item(ns) da Ata ${targetAta.numero}. ${unmatchedNames.length} item(ns) ficaram sem vínculo:`,
        unmatched: unmatchedNames,
      });
    } else {
      setExtractFeedback({
        type: isLocalFallback ? 'warning' : 'success',
        text: isLocalFallback
          ? `Leitura local (sem IA) aplicada para "${fileName}": ${matchedCount} item(ns) marcado(s) na Ata ${targetAta.numero}. Confira antes de salvar.`
          : `PDF "${fileName}" processado: ${matchedCount} item(ns) identificado(s) e marcado(s) para baixa automática na Ata ${targetAta.numero}!`,
      });
    }
  };

  const runEmpenhoPdfExtraction = async (file: File) => {
    setIsExtractingDoc(true);
    setExtractProgress('Identificando itens, quantidades e cruzando com a Ata...');
    setExtractFeedback(null);
    setFailedDocContext(null);
    try {
      const extracted = await extractEmpenhoFromDocument(
        file,
        state.atas,
        selectedAtaId,
        (msg) => setExtractProgress(msg)
      );
      applyExtractedEmpenho(extracted, file.name, false);
    } catch (error) {
      const preparedInput =
        error instanceof DocExtractApiError ? error.preparedInput : undefined;
      setFailedDocContext({ mode: 'empenho', file, preparedInput });
      setExtractFeedback({
        type: 'error',
        text:
          error instanceof Error
            ? error.message
            : 'Não foi possível ler o PDF do Empenho.',
      });
    } finally {
      setIsExtractingDoc(false);
      setExtractProgress('');
    }
  };

  const handleRunLocalFallback = () => {
    if (!failedDocContext?.preparedInput?.documentText) return;
    if (failedDocContext.mode === 'ata') {
      const localAta = extractAtaLocally(failedDocContext.preparedInput);
      applyExtractedAta(localAta, failedDocContext.file.name, true);
    } else {
      const localEmpenho = extractEmpenhoLocally(
        failedDocContext.preparedInput,
        state.atas,
        selectedAtaId
      );
      applyExtractedEmpenho(localEmpenho, failedDocContext.file.name, true);
    }
    setFailedDocContext(null);
  };

  const attachIncomingFiles = async (
    files: FileList | File[] | null,
    forceExtract = false
  ) => {
    if (!files) return;
    const fileArr = Array.from(files);
    if (!fileArr.length) return;

    if (modalType === 'ata') {
      await runAtaPdfExtraction(fileArr[0]);
      return;
    }

    if (modalType === 'anexo') {
      const firstFile = fileArr[0];
      setAnexoLink(firstFile.name);
      if (!anexoNome.trim()) {
        const cleanTitle = firstFile.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
        setAnexoNome(cleanTitle);
      }
      return;
    }

    const added = await readFilesAsAttachments(fileArr);
    setAttachments((prev) => [...prev, ...added]);

    if (
      modalType === 'empenho' &&
      fileArr[0] &&
      (forceExtract || (!existingEmpenho && !empenhoNumero.trim()))
    ) {
      const first = fileArr[0];
      const ext = first.name.split('.').pop()?.toLowerCase() || '';
      if (
        ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'xlsx', 'xls', 'docx', 'csv', 'txt'].includes(
          ext
        )
      ) {
        await runEmpenhoPdfExtraction(first);
      }
    }
  };

  const handleFileAttach = async (e: ChangeEvent<HTMLInputElement>) => {
    await attachIncomingFiles(e.target.files, false);
    e.target.value = '';
  };

  const handleSmartEmpenhoAttach = async (e: ChangeEvent<HTMLInputElement>) => {
    await attachIncomingFiles(e.target.files, true);
    e.target.value = '';
  };

  const hasDraggedFiles = (e: DragEvent<HTMLElement>) =>
    supportsFileDrop &&
    Array.from(e.dataTransfer?.types || []).includes('Files');

  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    setIsDraggingFiles(true);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDraggingFiles(false);
    }
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDraggingFiles(false);
    const dropped = await extractDroppedFiles(e.dataTransfer);
    if (dropped.length > 0) {
      await attachIncomingFiles(dropped.map((d) => d.file));
    }
  };

  const toggleLabel = (labelId: string) => {
    setLabels((prev) =>
      prev.includes(labelId)
        ? prev.filter((l) => l !== labelId)
        : [...prev, labelId]
    );
  };

  const addChecklistItem = () => {
    const t = newCheckText.trim();
    if (!t) return;
    setChecklist((prev) => [...prev, { id: Date.now(), text: t, done: false }]);
    setNewCheckText('');
  };

  const applyDefaultChecklist = () => {
    const base = Date.now();
    setChecklist([
      { id: base + 1, text: 'Ler Termo de Referência completo', done: false },
      { id: base + 2, text: 'Solicitar 3 cotações de fornecedores', done: false },
      {
        id: base + 3,
        text: 'Cadastrar proposta inicial no portal',
        done: false,
      },
    ]);
  };

  const addCommentItem = () => {
    const t = newCommentText.trim();
    if (!t) return;
    const now = new Date().toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    });
    setComments((prev) => [
      { id: Date.now(), text: t, date: `Hoje, ${now}` },
      ...prev,
    ]);
    setNewCommentText('');
  };

  const syncAtaTotalFromItens = (nextItens: AtaItem[], force = false) => {
    if (ataValorManual && !force) return;
    if (nextItens.length === 0) return;
    const sum = nextItens.reduce(
      (acc, i) => acc + Number(i.quantidade || 0) * Number(i.valorUnitario || 0),
      0
    );
    setAtaValorTotal(sum.toFixed(2));
  };

  const handleAddAtaItem = (presetIdx?: number) => {
    const preset =
      presetIdx !== undefined ? QUICK_CATALOG_ITEMS[presetIdx] : undefined;
    const newItem: AtaItem = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      descricao: preset ? preset.label : '',
      unidade: preset ? preset.unidade : 'UNIDADE',
      quantidade: 1,
      valorUnitario: preset ? preset.valorUnitario : 0,
    };
    const nextItens = [...ataItens, newItem];
    setAtaItens(nextItens);
    syncAtaTotalFromItens(nextItens);
  };

  const handleUpdateAtaItem = (itemId: number, patch: Partial<AtaItem>) => {
    const nextItens = ataItens.map((i) =>
      i.id === itemId ? { ...i, ...patch } : i
    );
    setAtaItens(nextItens);
    syncAtaTotalFromItens(nextItens);
  };

  const handleRemoveAtaItem = (itemId: number) => {
    const nextItens = ataItens.filter((i) => i.id !== itemId);
    setAtaItens(nextItens);
    syncAtaTotalFromItens(nextItens);
  };

  const linkedAtaForEmpenho =
    modalType === 'empenho' && selectedAtaId
      ? state.atas.find((a) => String(a.id) === String(selectedAtaId)) || null
      : null;

  const updateEmpenhoBaixaAndValor = (
    nextMap: Record<number, number>,
    ataRef = linkedAtaForEmpenho
  ) => {
    setEmpenhoBaixaMap(nextMap);
    if (!ataRef?.itens?.length) return;
    const sum = ataRef.itens.reduce((acc, item) => {
      const qty = Number(nextMap[item.id] || 0);
      return acc + qty * Number(item.valorUnitario || 0);
    }, 0);
    if (sum > 0 || Object.keys(nextMap).length > 0) {
      setEmpenhoValor(sum.toFixed(2));
    }
  };

  const handleFormSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const data: Record<string, string> = {};
    fd.forEach((value, key) => {
      data[key] = String(value);
    });

    const cleanedAtaItens = ataItens
      .filter((i) => i.descricao.trim().length > 0)
      .map((i) => ({
        ...i,
        descricao: i.descricao.trim(),
        unidade: (i.unidade || 'UNIDADE').trim().toUpperCase(),
        quantidade: Math.max(0, Number(i.quantidade || 0)),
        valorUnitario: Math.max(0, Number(i.valorUnitario || 0)),
      }));

    const cleanedBaixaItens: EmpenhoBaixaItem[] =
      linkedAtaForEmpenho?.itens
        ?.map((item) => {
          const qty = Math.max(0, Number(empenhoBaixaMap[item.id] || 0));
          return {
            ataItemId: item.id,
            descricao: item.descricao,
            unidade: item.unidade,
            quantidade: qty,
            valorUnitario: item.valorUnitario,
          };
        })
        .filter((b) => b.quantidade > 0) || [];

    onSubmit(
      modalType,
      data,
      attachments,
      editId,
      modalType === 'kanban'
        ? { labels, checklist, comments }
        : modalType === 'ata'
          ? {
              labels: [],
              checklist: [],
              comments: [],
              ataItens: cleanedAtaItens,
              ataAditivos: existingAta?.aditivos
                ? existingAta.aditivos.map((ad) => ({ ...ad }))
                : [],
            }
          : modalType === 'empenho'
            ? {
                labels: [],
                checklist: [],
                comments: [],
                empenhoItensBaixa: cleanedBaixaItens,
              }
            : undefined
    );
  };

  const titleMap: Record<Exclude<ModalType, ''>, string> = {
    'kanban-col': 'Nova Lista no Quadro Trello',
    missao: 'Nova Tarefa Diária',
    kanban: existingKanban
      ? 'Editar Cartão do Trello'
      : 'Novo Cartão no Quadro Trello',
    agenda: 'Novo Evento / Prazo na Agenda',
    ata: existingAta
      ? 'Editar Ata de Registro de Preço'
      : 'Nova Ata de Registro de Preço',
    empenho: existingEmpenho
      ? 'Editar Empenho / Dispensa'
      : 'Novo Empenho ou Dispensa',
    contrato: 'Novo Contrato de Comodato ou Aluguel',
    anexo: 'Novo Documento / CND no Cofre',
  };

  const renderEmpresaSelect = () => (
    <div>
      <label className={labelCls}>Empresa / CNPJ</label>
      <select
        name="empresa"
        value={selectedEmpresa}
        onChange={(e) => setSelectedEmpresa(e.target.value as EmpresaId)}
        className={inputCls}
      >
        {EMPRESAS.map((emp) => (
          <option key={emp.id} value={emp.id}>
            {emp.fullName}
          </option>
        ))}
      </select>
    </div>
  );

  const renderAttachmentBlock = (labelText: string) => (
    <div
      className={`p-3.5 rounded-lg border border-dashed space-y-2 transition-colors ${
        isDraggingFiles
          ? 'bg-orange-500/10 border-orange-500'
          : 'bg-zinc-900/60 border-zinc-800'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
          <Paperclip className="w-3.5 h-3.5 text-orange-400" />
          {labelText}
        </span>
        <label className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/30 text-orange-300 text-xs font-semibold">
          <Plus className="w-3 h-3" />
          Anexar Arquivo
          <input
            type="file"
            multiple
            className="hidden"
            onChange={handleFileAttach}
          />
        </label>
      </div>

      <p className="text-[11px] text-zinc-400 inline-flex items-center gap-1.5">
        <Upload className="w-3 h-3 text-orange-400 shrink-0" />
        {isDraggingFiles
          ? 'Solte o arquivo aqui para anexar automaticamente!'
          : 'Arraste e solte arquivos aqui para anexar na hora, ou clique no botão acima.'}
      </p>

      {attachments.length === 0 ? (
        <p className="text-[11px] text-zinc-500">
          Nenhum anexo vinculado ainda.
        </p>
      ) : (
        <div className="space-y-1.5">
          {attachments.map((att, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between px-2.5 py-1.5 rounded-md bg-zinc-950 border border-zinc-800 text-xs"
            >
              <span className="truncate text-zinc-200">
                {att.name}{' '}
                <span className="text-zinc-500 font-mono-num">({att.size})</span>
              </span>
              <button
                type="button"
                onClick={() =>
                  setAttachments((prev) => prev.filter((_, i) => i !== idx))
                }
                className="text-zinc-500 hover:text-rose-400 ml-2 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={(e) => void handleDrop(e)}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`bg-[#121215] border rounded-xl w-full p-6 shadow-2xl my-auto transition-colors ${
          modalType === 'kanban' || modalType === 'ata' || modalType === 'empenho'
            ? 'max-w-2xl'
            : 'max-w-lg'
        } ${
          isDraggingFiles ? 'border-orange-500 ring-2 ring-orange-500/30' : 'border-zinc-800'
        }`}
      >
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-zinc-800/80">
          <h3 className="text-base font-bold text-zinc-50">
            {titleMap[modalType]}
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-zinc-100 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
            aria-label="Fechar modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="space-y-4">
          {modalType === 'kanban-col' && (
            <>
              <div>
                <label className={labelCls}>Nome da Lista</label>
                <input
                  name="title"
                  required
                  className={inputCls}
                  placeholder="Ex: Recurso / Contrarrazões"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-orange-500 hover:bg-orange-400 font-semibold text-sm text-zinc-950 transition-colors cursor-pointer"
              >
                Criar Lista
              </button>
            </>
          )}

          {modalType === 'missao' && (
            <>
              <div>
                <label className={labelCls}>Descrição da Tarefa</label>
                <input
                  name="title"
                  required
                  className={inputCls}
                  placeholder="Ex: Conferir lances no Compras.gov"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-orange-500 hover:bg-orange-400 font-semibold text-sm text-zinc-950 transition-colors cursor-pointer"
              >
                Salvar Tarefa
              </button>
            </>
          )}

          {modalType === 'kanban' && (
            <>
              <div>
                <label className={labelCls}>Título do Cartão</label>
                <input
                  name="title"
                  required
                  defaultValue={existingKanban?.title || ''}
                  className={inputCls}
                  placeholder="Ex: PE 045/2026 - Pref. Curitiba"
                />
              </div>

              {/* Etiquetas */}
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-300 mb-1.5">
                  <Tag className="w-3.5 h-3.5 text-orange-400" />
                  Etiquetas
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {TRELLO_LABELS.map((l) => {
                    const active = labels.includes(l.id);
                    return (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => toggleLabel(l.id)}
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md border transition-colors cursor-pointer ${
                          active
                            ? `${l.cls} ring-1 ring-white/25`
                            : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${l.dot}`} />
                        {l.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className={labelCls}>Detalhes / Descrição</label>
                <textarea
                  name="desc"
                  rows={2}
                  defaultValue={existingKanban?.desc || ''}
                  className={inputCls}
                  placeholder="Ex: Cotar 3 fornecedores e revisar termo de referência"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className={labelCls}>Lista</label>
                  <select
                    name="col"
                    defaultValue={existingKanban?.col || state.kanbanCols[0]?.id}
                    className={inputCls}
                  >
                    {state.kanbanCols.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Prioridade</label>
                  <select
                    name="priority"
                    defaultValue={existingKanban?.priority || 'Média'}
                    className={inputCls}
                  >
                    <option value="Urgente">Urgente</option>
                    <option value="Alta">Alta</option>
                    <option value="Média">Média</option>
                    <option value="Concluído">Concluído</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Prazo</label>
                  <input
                    name="due"
                    type="date"
                    defaultValue={existingKanban?.due || ''}
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
              </div>

              {renderEmpresaSelect()}

              {/* Checklist */}
              <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-zinc-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                    <CheckSquare className="w-3.5 h-3.5 text-orange-400" />
                    Checklist de Conferência ({checklist.length})
                  </span>
                  {checklist.length === 0 && (
                    <button
                      type="button"
                      onClick={applyDefaultChecklist}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-orange-400 hover:text-orange-300 cursor-pointer"
                    >
                      <ListChecks className="w-3.5 h-3.5" />
                      Usar checklist padrão
                    </button>
                  )}
                </div>

                {checklist.length > 0 && (
                  <div className="space-y-1 max-h-28 overflow-y-auto">
                    {checklist.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-zinc-950/70 border border-zinc-800/80 text-xs"
                      >
                        <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={item.done}
                            onChange={() =>
                              setChecklist((prev) =>
                                prev.map((i) =>
                                  i.id === item.id
                                    ? { ...i, done: !i.done }
                                    : i
                                )
                              )
                            }
                            className="accent-orange-500 w-3.5 h-3.5 rounded cursor-pointer"
                          />
                          <span
                            className={`truncate ${
                              item.done
                                ? 'line-through text-zinc-500'
                                : 'text-zinc-200'
                            }`}
                          >
                            {item.text}
                          </span>
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setChecklist((prev) =>
                              prev.filter((i) => i.id !== item.id)
                            )
                          }
                          className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCheckText}
                    onChange={(e) => setNewCheckText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addChecklistItem();
                      }
                    }}
                    placeholder="Adicionar item ao checklist..."
                    className="flex-1 bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-orange-500"
                  />
                  <button
                    type="button"
                    onClick={addChecklistItem}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-zinc-100 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Item
                  </button>
                </div>
              </div>

              {/* Comentários iniciais */}
              <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-zinc-800 space-y-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                  <MessageSquare className="w-3.5 h-3.5 text-zinc-400" />
                  Comentários & Anotações ({comments.length})
                </span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCommentText}
                    onChange={(e) => setNewCommentText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCommentItem();
                      }
                    }}
                    placeholder="Ex: Edital sem exigência de amostra física..."
                    className="flex-1 bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-orange-500"
                  />
                  <button
                    type="button"
                    onClick={addCommentItem}
                    className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-zinc-100 cursor-pointer"
                  >
                    Adicionar
                  </button>
                </div>
                {comments.length > 0 && (
                  <div className="space-y-1 max-h-24 overflow-y-auto">
                    {comments.map((cm) => (
                      <div
                        key={cm.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-zinc-950/70 border border-zinc-800/80 text-xs"
                      >
                        <span className="text-zinc-200 truncate">{cm.text}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setComments((prev) =>
                              prev.filter((c) => c.id !== cm.id)
                            )
                          }
                          className="text-zinc-500 hover:text-rose-400 cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {renderAttachmentBlock(
                'Anexos da Tarefa (Edital, Proposta, Cotação)'
              )}

              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-orange-500 hover:bg-orange-400 font-semibold text-sm text-zinc-950 transition-colors cursor-pointer"
              >
                {existingKanban ? 'Salvar Alterações' : 'Adicionar ao Trello'}
              </button>
            </>
          )}

          {modalType === 'agenda' && (
            <>
              <div>
                <label className={labelCls}>Evento / Obrigação</label>
                <input
                  name="title"
                  required
                  className={inputCls}
                  placeholder="Ex: Sessão Pública PE 088/2026"
                />
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className={labelCls}>Data</label>
                  <input
                    name="date"
                    type="date"
                    required
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
                <div>
                  <label className={labelCls}>Horário</label>
                  <input
                    name="time"
                    type="time"
                    defaultValue="09:00"
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
                <div>
                  <label className={labelCls}>Tipo</label>
                  <select name="category" className={inputCls}>
                    <option value="Disputa">Disputa</option>
                    <option value="Impugnação">Impugnação</option>
                    <option value="Entrega">Entrega</option>
                    <option value="Recurso">Recurso</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-orange-500 hover:bg-orange-400 font-semibold text-sm text-zinc-950 transition-colors cursor-pointer"
              >
                Agendar Compromisso
              </button>
            </>
          )}

          {modalType === 'ata' && (
            <>
              {/* Importação automática via PDF do Contrato / Ata */}
              <div
                className={`p-3.5 rounded-lg border border-dashed space-y-2 transition-colors ${
                  isDraggingFiles
                    ? 'bg-orange-500/10 border-orange-500'
                    : 'bg-zinc-900/70 border-orange-500/35'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-7 h-7 rounded-md bg-orange-500/15 border border-orange-500/30 flex items-center justify-center shrink-0">
                      {isExtractingDoc ? (
                        <Loader2 className="w-3.5 h-3.5 text-orange-400 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-orange-400" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-100">
                        Preencher automático pelo PDF do Contrato / Ata (IA)
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        {isExtractingDoc
                          ? extractProgress ||
                            'Lendo documento e identificando planilha, lotes ou itens...'
                          : 'Anexe ou arraste o PDF para importar órgão, vigência e os itens (por planilha, lote ou item).'}
                      </p>
                    </div>
                  </div>
                  <label
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-orange-500 hover:bg-orange-400 text-zinc-950 text-xs font-bold shrink-0 transition-colors ${
                      isExtractingDoc ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
                    }`}
                  >
                    <FileSearch className="w-3.5 h-3.5" />
                    {isExtractingDoc ? 'Lendo PDF...' : 'Importar PDF'}
                    <input
                      type="file"
                      accept=".pdf,.xlsx,.xls,.docx,.csv,.txt,.png,.jpg,.jpeg,.webp"
                      className="hidden"
                      disabled={isExtractingDoc}
                      onChange={handleFileAttach}
                    />
                  </label>
                </div>

                {extractFeedback && (
                  <div
                    className={`px-3 py-2 rounded-md border text-[11px] leading-relaxed space-y-2 ${
                      extractFeedback.type === 'success'
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                        : extractFeedback.type === 'warning'
                          ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                          : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                    }`}
                  >
                    <p>{extractFeedback.text}</p>
                    {extractFeedback.type === 'error' &&
                      failedDocContext?.mode === 'ata' && (
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          <button
                            type="button"
                            disabled={isExtractingDoc}
                            onClick={() =>
                              void runAtaPdfExtraction(failedDocContext.file)
                            }
                            className="px-2.5 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-[11px] font-semibold text-rose-100 cursor-pointer"
                          >
                            Tentar novamente com IA
                          </button>
                          {failedDocContext.preparedInput?.documentText && (
                            <button
                              type="button"
                              onClick={handleRunLocalFallback}
                              className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-[11px] font-semibold text-amber-200 cursor-pointer"
                            >
                              Extrair sem IA (leitura local)
                            </button>
                          )}
                        </div>
                      )}
                  </div>
                )}
              </div>

              {renderEmpresaSelect()}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Nº da Ata</label>
                  <input
                    name="numero"
                    required
                    value={ataNumero}
                    onChange={(e) => setAtaNumero(e.target.value)}
                    className={`${inputCls} font-mono-num`}
                    placeholder="ARP 012/2026"
                  />
                </div>
                <div>
                  <label className={labelCls}>Permite Adesão (Carona)?</label>
                  <select
                    name="adesao"
                    value={ataAdesao}
                    onChange={(e) =>
                      setAtaAdesao(e.target.value === 'SEM' ? 'SEM' : 'COM')
                    }
                    className={inputCls}
                  >
                    <option value="COM">COM Adesão (Carona)</option>
                    <option value="SEM">SEM Adesão</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className={labelCls}>Órgão Gerenciador</label>
                  <input
                    name="orgao"
                    required
                    value={ataOrgao}
                    className={inputCls}
                    placeholder="Ex: Prefeitura de Londrina/PR"
                    onChange={(e) => {
                      const val = e.target.value;
                      setAtaOrgao(val);
                      if (!ataUfManual) {
                        const detected = inferUFFromText(val);
                        if (detected) setAtaUf(detected);
                      }
                    }}
                  />
                </div>
                <div>
                  <label className={labelCls}>Estado (UF)</label>
                  <select
                    name="uf"
                    required
                    value={ataUf}
                    onChange={(e) => {
                      setAtaUf(e.target.value);
                      setAtaUfManual(true);
                    }}
                    className={inputCls}
                  >
                    <option value="">Selecione...</option>
                    {BRAZIL_STATES.map((st) => (
                      <option key={st.uf} value={st.uf}>
                        {st.uf} — {st.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className={labelCls}>Objeto</label>
                <input
                  name="objeto"
                  required
                  value={ataObjeto}
                  onChange={(e) => setAtaObjeto(e.target.value)}
                  className={inputCls}
                />
              </div>

              {/* Itens da Ata (ARP) */}
              <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-zinc-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                    <PackageCheck className="w-3.5 h-3.5 text-orange-400" />
                    Itens Registrados na Ata ({ataItens.length})
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value !== '') {
                          handleAddAtaItem(Number(e.target.value));
                          e.target.value = '';
                        }
                      }}
                      className="px-2.5 py-1 rounded-md bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-200 focus:outline-none focus:border-orange-500"
                    >
                      <option value="">+ Catálogo PrintPress...</option>
                      {QUICK_CATALOG_ITEMS.map((entry, idx) => (
                        <option key={entry.label} value={idx}>
                          {entry.label} ({formatBRL(entry.valorUnitario)})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleAddAtaItem()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/30 text-orange-300 text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      Adicionar Item
                    </button>
                  </div>
                </div>

                {ataItens.length === 0 ? (
                  <p className="text-[11px] text-zinc-400">
                    Adicione os itens desta ata para poder selecioná-los e dar baixa de quantidade automaticamente ao lançar um Empenho.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {ataItens.map((item, idx) => {
                      const sub =
                        Number(item.quantidade || 0) *
                        Number(item.valorUnitario || 0);
                      return (
                        <div
                          key={item.id}
                          className="p-2.5 rounded-lg bg-zinc-950/80 border border-zinc-800/80 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-mono-num font-bold text-orange-400">
                              ITEM #{idx + 1}
                            </span>
                            <div className="flex items-center gap-2.5">
                              <span className="text-xs font-mono-num font-semibold text-emerald-400">
                                {formatBRL(sub)}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveAtaItem(item.id)}
                                className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                                title="Remover item"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <input
                            type="text"
                            value={item.descricao}
                            onChange={(e) =>
                              handleUpdateAtaItem(item.id, {
                                descricao: e.target.value,
                              })
                            }
                            placeholder="Descrição do item / material..."
                            className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-2.5 py-1.5 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-orange-500"
                          />
                          <div className="grid grid-cols-3 gap-2">
                            <div>
                              <span className="text-[10px] text-zinc-400 block">
                                Unid.
                              </span>
                              <input
                                type="text"
                                value={item.unidade}
                                onChange={(e) =>
                                  handleUpdateAtaItem(item.id, {
                                    unidade: e.target.value.toUpperCase(),
                                  })
                                }
                                placeholder="UNIDADE"
                                className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-2 py-1 text-xs text-zinc-100 focus:outline-none focus:border-orange-500 mt-0.5"
                              />
                            </div>
                            <div>
                              <span className="text-[10px] text-zinc-400 block">
                                Qtd. Ata
                              </span>
                              <input
                                type="number"
                                min="0"
                                step="any"
                                value={item.quantidade}
                                onChange={(e) =>
                                  handleUpdateAtaItem(item.id, {
                                    quantidade: Math.max(
                                      0,
                                      Number(e.target.value) || 0
                                    ),
                                  })
                                }
                                className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-2 py-1 text-xs font-mono-num text-zinc-100 focus:outline-none focus:border-orange-500 mt-0.5"
                              />
                            </div>
                            <div>
                              <span className="text-[10px] text-zinc-400 block">
                                Valor Unit. (R$)
                              </span>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={item.valorUnitario}
                                onChange={(e) =>
                                  handleUpdateAtaItem(item.id, {
                                    valorUnitario: Math.max(
                                      0,
                                      Number(e.target.value) || 0
                                    ),
                                  })
                                }
                                className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-2 py-1 text-xs font-mono-num text-zinc-100 focus:outline-none focus:border-orange-500 mt-0.5"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {ataItens.length > 0 && (
                  <div className="flex items-center justify-between pt-2 border-t border-zinc-800 text-xs">
                    <span className="text-zinc-400">
                      Soma dos itens:{' '}
                      <strong className="font-mono-num text-zinc-100">
                        {formatBRL(
                          ataItens.reduce(
                            (acc, i) =>
                              acc +
                              Number(i.quantidade || 0) *
                                Number(i.valorUnitario || 0),
                            0
                          )
                        )}
                      </strong>
                    </span>
                    {ataValorManual && (
                      <button
                        type="button"
                        onClick={() => {
                          setAtaValorManual(false);
                          syncAtaTotalFromItens(ataItens, true);
                        }}
                        className="text-[11px] font-semibold text-orange-400 hover:text-orange-300 cursor-pointer"
                      >
                        Aplicar soma no Valor Total
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Valor Total (R$)</label>
                  <input
                    name="valorTotal"
                    type="number"
                    step="0.01"
                    required
                    value={ataValorTotal}
                    onChange={(e) => {
                      setAtaValorTotal(e.target.value);
                      setAtaValorManual(true);
                    }}
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
                <div>
                  <label className={labelCls}>Vigência até</label>
                  <input
                    name="vigenca"
                    type="date"
                    value={ataVigenca}
                    onChange={(e) => setAtaVigenca(e.target.value)}
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-orange-500 hover:bg-orange-400 font-semibold text-sm text-zinc-950 transition-colors cursor-pointer"
              >
                {existingAta ? 'Salvar Alterações da Ata' : 'Cadastrar Ata'}
              </button>
            </>
          )}

          {modalType === 'empenho' && (
            <>
              {/* Leitura automática do PDF do Empenho e Baixa na Ata */}
              <div
                className={`p-3.5 rounded-lg border border-dashed space-y-2 transition-colors ${
                  isDraggingFiles
                    ? 'bg-emerald-500/10 border-emerald-500'
                    : 'bg-zinc-900/70 border-emerald-500/35'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-7 h-7 rounded-md bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                      {isExtractingDoc ? (
                        <Loader2 className="w-3.5 h-3.5 text-emerald-400 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-100">
                        Ler PDF do Empenho e Dar Baixa Automática (IA)
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        {isExtractingDoc
                          ? extractProgress ||
                            'Identificando itens, quantidades e cruzando com a Ata...'
                          : 'Anexe ou arraste o PDF da Nota de Empenho / OF para preencher e marcar os itens na Ata.'}
                      </p>
                    </div>
                  </div>
                  <label
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold shrink-0 transition-colors ${
                      isExtractingDoc ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
                    }`}
                  >
                    <FileSearch className="w-3.5 h-3.5" />
                    {isExtractingDoc ? 'Lendo Empenho...' : 'Ler PDF do Empenho'}
                    <input
                      type="file"
                      accept=".pdf,.xlsx,.xls,.docx,.csv,.txt,.png,.jpg,.jpeg,.webp"
                      className="hidden"
                      disabled={isExtractingDoc}
                      onChange={handleSmartEmpenhoAttach}
                    />
                  </label>
                </div>

                {extractFeedback && (
                  <div
                    className={`px-3 py-2 rounded-md border text-[11px] leading-relaxed space-y-2 ${
                      extractFeedback.type === 'success'
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                        : extractFeedback.type === 'warning'
                          ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                          : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                    }`}
                  >
                    <p>{extractFeedback.text}</p>
                    {extractFeedback.unmatched && extractFeedback.unmatched.length > 0 && (
                      <ul className="list-disc pl-4 space-y-0.5 text-[10px] opacity-90">
                        {extractFeedback.unmatched.slice(0, 6).map((itemLabel, idx) => (
                          <li key={idx}>{itemLabel}</li>
                        ))}
                      </ul>
                    )}
                    {extractFeedback.type === 'error' &&
                      failedDocContext?.mode === 'empenho' && (
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          <button
                            type="button"
                            disabled={isExtractingDoc}
                            onClick={() =>
                              void runEmpenhoPdfExtraction(failedDocContext.file)
                            }
                            className="px-2.5 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-[11px] font-semibold text-rose-100 cursor-pointer"
                          >
                            Tentar novamente com IA
                          </button>
                          {failedDocContext.preparedInput?.documentText && (
                            <button
                              type="button"
                              onClick={handleRunLocalFallback}
                              className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-[11px] font-semibold text-amber-200 cursor-pointer"
                            >
                              Extrair sem IA (leitura local)
                            </button>
                          )}
                        </div>
                      )}
                  </div>
                )}
              </div>

              {renderEmpresaSelect()}
              <div>
                <label className={labelCls}>
                  Vincular a uma Ata Cadastrada (Opcional)
                </label>
                <select
                  name="ataId"
                  value={selectedAtaId}
                  onChange={(e) => {
                    const nextAtaId = e.target.value;
                    setSelectedAtaId(nextAtaId);
                    const ata =
                      state.atas.find((a) => String(a.id) === nextAtaId) ||
                      null;
                    if (ata) {
                      if (!orgaoValue.trim() || !existingEmpenho) {
                        setOrgaoValue(ata.orgao);
                      }
                      if (ata.empresa) {
                        setSelectedEmpresa(ata.empresa);
                      }
                      if (lastExtractedEmpenho) {
                        const { matchedCount, unmatchedNames } =
                          applyEmpenhoMatchToAta(lastExtractedEmpenho, ata);
                        setExtractFeedback({
                          type:
                            matchedCount > 0 && unmatchedNames.length === 0
                              ? 'success'
                              : 'warning',
                          text:
                            matchedCount > 0
                              ? `Cruzamento atualizado com a Ata ${ata.numero}: ${matchedCount} item(ns) marcado(s) para baixa.`
                              : `Nenhum item do empenho lido correspondeu aos itens da Ata ${ata.numero}.`,
                          unmatched:
                            unmatchedNames.length > 0 ? unmatchedNames : undefined,
                        });
                      } else {
                        setEmpenhoBaixaMap({});
                      }
                    } else {
                      setEmpenhoBaixaMap({});
                    }
                  }}
                  className={inputCls}
                >
                  <option value="">-- Sem vínculo / Compra Direta --</option>
                  {state.atas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.numero} — {a.orgao} (
                      {a.adesao === 'COM' ? 'Com Adesão' : 'Sem Adesão'})
                    </option>
                  ))}
                </select>
                {state.atas.length === 0 && (
                  <p className="text-[11px] text-amber-300 mt-1">
                    Dica: Cadastre suas Atas na aba &ldquo;Atas (ARP)&rdquo; para vinculá-las aqui.
                  </p>
                )}
              </div>

              {/* Baixa de Itens da Ata selecionada */}
              {linkedAtaForEmpenho && (
                <div className="p-3.5 rounded-lg bg-zinc-900/60 border border-zinc-800 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                      <PackageCheck className="w-3.5 h-3.5 text-emerald-400" />
                      Itens da Ata {linkedAtaForEmpenho.numero} para Baixa
                    </span>
                    <span className="text-[11px] font-mono-num text-zinc-400">
                      {linkedAtaForEmpenho.itens?.length || 0} item(ns)
                    </span>
                  </div>

                  {!linkedAtaForEmpenho.itens ||
                  linkedAtaForEmpenho.itens.length === 0 ? (
                    <p className="text-[11px] text-amber-300">
                      Esta ata ainda não possui itens cadastrados. Edite a ata na aba &ldquo;Atas (ARP)&rdquo; para adicionar os itens, ou informe o valor total diretamente abaixo.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {linkedAtaForEmpenho.itens.map((ataItem) => {
                        const consumedElsewhere = getAtaItemConsumedQty(
                          linkedAtaForEmpenho.id,
                          ataItem.id,
                          state.empenhos,
                          editId
                        );
                        const saldoDisponivel = Math.max(
                          0,
                          Number(ataItem.quantidade || 0) - consumedElsewhere
                        );
                        const qtySelected = Number(
                          empenhoBaixaMap[ataItem.id] || 0
                        );
                        const isChecked = qtySelected > 0;
                        const exceedsOwn = qtySelected > saldoDisponivel;
                        const subtotal =
                          qtySelected * Number(ataItem.valorUnitario || 0);

                        return (
                          <div
                            key={ataItem.id}
                            className={`p-2.5 rounded-lg border transition-colors space-y-2 ${
                              isChecked
                                ? 'bg-zinc-950 border-orange-500/40'
                                : 'bg-zinc-950/60 border-zinc-800/80'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <label className="flex items-start gap-2 cursor-pointer flex-1 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={(e) => {
                                    const nextMap = { ...empenhoBaixaMap };
                                    if (e.target.checked) {
                                      nextMap[ataItem.id] =
                                        saldoDisponivel > 0
                                          ? Math.min(1, saldoDisponivel)
                                          : 1;
                                    } else {
                                      delete nextMap[ataItem.id];
                                    }
                                    updateEmpenhoBaixaAndValor(nextMap);
                                  }}
                                  className="accent-orange-500 w-3.5 h-3.5 mt-0.5 rounded cursor-pointer shrink-0"
                                />
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-zinc-100 leading-snug">
                                    {ataItem.descricao}
                                  </p>
                                  <p className="text-[11px] font-mono-num text-zinc-400 mt-0.5">
                                    Unit: {formatBRL(ataItem.valorUnitario)} ·{' '}
                                    Saldo:{' '}
                                    <span
                                      className={
                                        saldoDisponivel > 0
                                          ? 'text-emerald-400 font-semibold'
                                          : 'text-amber-300 font-semibold'
                                      }
                                    >
                                      {saldoDisponivel} / {ataItem.quantidade}{' '}
                                      {ataItem.unidade}
                                    </span>
                                  </p>
                                </div>
                              </label>

                              <span className="text-xs font-mono-num font-bold text-emerald-400 shrink-0">
                                {formatBRL(subtotal)}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 pl-5">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[11px] text-zinc-400">
                                  Qtd. baixa:
                                </span>
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  value={qtySelected || ''}
                                  placeholder="0"
                                  onChange={(e) => {
                                    const val = Math.max(
                                      0,
                                      Number(e.target.value) || 0
                                    );
                                    const nextMap = { ...empenhoBaixaMap };
                                    if (val > 0) {
                                      nextMap[ataItem.id] = val;
                                    } else {
                                      delete nextMap[ataItem.id];
                                    }
                                    updateEmpenhoBaixaAndValor(nextMap);
                                  }}
                                  className="w-24 bg-zinc-900 border border-zinc-800 rounded-md px-2 py-1 text-xs font-mono-num text-zinc-100 focus:outline-none focus:border-orange-500"
                                />
                                <span className="text-[11px] text-zinc-500">
                                  {ataItem.unidade}
                                </span>
                                {saldoDisponivel > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      updateEmpenhoBaixaAndValor({
                                        ...empenhoBaixaMap,
                                        [ataItem.id]: saldoDisponivel,
                                      });
                                    }}
                                    className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-[10px] font-semibold text-zinc-200 cursor-pointer"
                                  >
                                    Saldo total
                                  </button>
                                )}
                              </div>

                              {exceedsOwn && (
                                <span className="text-[10px] font-semibold text-amber-300">
                                  {linkedAtaForEmpenho.adesao === 'COM'
                                    ? 'Acima do saldo próprio (Carona?)'
                                    : 'Acima do saldo da ata'}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Tipo</label>
                  <select
                    name="tipo"
                    value={empenhoTipo}
                    onChange={(e) =>
                      setEmpenhoTipo(
                        e.target.value === 'Dispensa' ? 'Dispensa' : 'Empenho'
                      )
                    }
                    className={inputCls}
                  >
                    <option value="Empenho">Empenho</option>
                    <option value="Dispensa">Dispensa</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Número</label>
                  <input
                    name="numero"
                    required
                    value={empenhoNumero}
                    onChange={(e) => setEmpenhoNumero(e.target.value)}
                    className={`${inputCls} font-mono-num`}
                    placeholder="NE 2026/105"
                  />
                </div>
              </div>

              <div>
                <label className={labelCls}>Órgão</label>
                <input
                  name="orgao"
                  required
                  value={orgaoValue}
                  onChange={(e) => setOrgaoValue(e.target.value)}
                  className={inputCls}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className={labelCls}>Valor (R$)</label>
                  <input
                    name="valor"
                    type="number"
                    step="0.01"
                    required
                    value={empenhoValor}
                    onChange={(e) => setEmpenhoValor(e.target.value)}
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
                <div>
                  <label className={labelCls}>Data da Venda</label>
                  <input
                    name="dataVenda"
                    type="date"
                    value={empenhoDataVenda}
                    onChange={(e) => setEmpenhoDataVenda(e.target.value)}
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
                <div>
                  <label className={labelCls}>Prazo Entrega</label>
                  <input
                    name="prazo"
                    type="date"
                    value={empenhoPrazo}
                    onChange={(e) => setEmpenhoPrazo(e.target.value)}
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
              </div>

              {renderAttachmentBlock(
                'Anexar Nota de Empenho / Ordem de Fornecimento'
              )}

              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-orange-500 hover:bg-orange-400 font-semibold text-sm text-zinc-950 transition-colors cursor-pointer"
              >
                {existingEmpenho ? 'Salvar Alterações' : 'Salvar Processo'}
              </button>
            </>
          )}

          {modalType === 'contrato' && (
            <>
              {renderEmpresaSelect()}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Modalidade</label>
                  <select name="tipo" className={inputCls}>
                    <option value="Comodato">Comodato</option>
                    <option value="Aluguel">Aluguel</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Receita Mensal (R$)</label>
                  <input
                    name="valorMensal"
                    type="number"
                    step="0.01"
                    required
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
              </div>
              <div>
                <label className={labelCls}>Órgão / Hospital</label>
                <input name="orgao" required className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Equipamentos Instalados</label>
                <input name="equipamento" required className={inputCls} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Franquia / Insumos</label>
                  <input
                    name="franquia"
                    className={inputCls}
                    placeholder="Ex: 10.000 testes/mês"
                  />
                </div>
                <div>
                  <label className={labelCls}>Vencimento</label>
                  <input
                    name="vencimento"
                    type="date"
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-orange-500 hover:bg-orange-400 font-semibold text-sm text-zinc-950 transition-colors cursor-pointer"
              >
                Cadastrar Contrato
              </button>
            </>
          )}

          {modalType === 'anexo' && (
            <>
              {renderEmpresaSelect()}
              <div
                className={`p-3 rounded-lg border border-dashed flex items-center justify-between gap-2 transition-colors ${
                  isDraggingFiles
                    ? 'bg-orange-500/10 border-orange-500'
                    : 'bg-zinc-900/60 border-zinc-800'
                }`}
              >
                <span className="text-[11px] text-zinc-300 inline-flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                  {isDraggingFiles
                    ? 'Solte o documento aqui!'
                    : 'Arraste a certidão/arquivo aqui para preencher automaticamente'}
                </span>
                <label className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/30 text-orange-300 text-xs font-semibold shrink-0">
                  <Plus className="w-3 h-3" />
                  Selecionar
                  <input
                    type="file"
                    className="hidden"
                    onChange={handleFileAttach}
                  />
                </label>
              </div>
              <div>
                <label className={labelCls}>Nome do Documento</label>
                <input
                  name="nome"
                  required
                  value={anexoNome}
                  onChange={(e) => setAnexoNome(e.target.value)}
                  className={inputCls}
                  placeholder="Ex: CND Estadual PR"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Categoria</label>
                  <select name="categoria" className={inputCls}>
                    <option value="Certidão Fiscal">Certidão Fiscal</option>
                    <option value="Qualificação Técnica">
                      Qualificação Técnica
                    </option>
                    <option value="Habilitação Jurídica">
                      Habilitação Jurídica
                    </option>
                    <option value="Balanço / Econômico">
                      Balanço / Econômico
                    </option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Validade</label>
                  <input
                    name="validade"
                    type="date"
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
              </div>
              <div>
                <label className={labelCls}>Nome / Referência do Arquivo</label>
                <input
                  name="link"
                  value={anexoLink}
                  onChange={(e) => setAnexoLink(e.target.value)}
                  className={inputCls}
                  placeholder="cnd_estadual.pdf"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-orange-500 hover:bg-orange-400 font-semibold text-sm text-zinc-950 transition-colors cursor-pointer"
              >
                Salvar no Cofre
              </button>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
