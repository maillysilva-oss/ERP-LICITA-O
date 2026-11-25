import { ChangeEvent, DragEvent, FormEvent, useRef, useState } from 'react';
import {
  CheckSquare,
  ListChecks,
  MessageSquare,
  Paperclip,
  Plus,
  Tag,
  Upload,
  X,
} from 'lucide-react';
import {
  AppState,
  Attachment,
  BRAZIL_STATES,
  CardComment,
  ChecklistItem,
  EMPRESAS,
  EmpresaId,
  ModalType,
  TRELLO_LABELS,
} from '../types';
import {
  extractDroppedFiles,
  fmtDate,
  inferUFFromText,
  readFilesAsAttachments,
} from '../utils';

export interface KanbanFormExtras {
  labels: string[];
  checklist: ChecklistItem[];
  comments: CardComment[];
}

interface EntityFormModalProps {
  modalType: ModalType;
  editId: number | null;
  defaultEmpresa?: EmpresaId;
  state: AppState;
  onClose: () => void;
  onSubmit: (
    type: ModalType,
    data: Record<string, string>,
    attachments: Attachment[],
    editId: number | null,
    kanbanExtras?: KanbanFormExtras
  ) => void;
}

export function EntityFormModal({
  modalType,
  editId,
  defaultEmpresa,
  state,
  onClose,
  onSubmit,
}: EntityFormModalProps) {
  const existingKanban =
    modalType === 'kanban' && editId
      ? state.kanban.find((k) => k.id === editId)
      : null;
  const existingEmpenho =
    modalType === 'empenho' && editId
      ? state.empenhos.find((e) => e.id === editId)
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
      existingEmpenho?.empresa ||
      defaultEmpresa ||
      'print_band'
  );
  const [orgaoValue, setOrgaoValue] = useState<string>(
    existingEmpenho?.orgao || ''
  );
  const [ataUf, setAtaUf] = useState<string>('');
  const [ataUfManual, setAtaUfManual] = useState<boolean>(false);
  const [anexoNome, setAnexoNome] = useState<string>('');
  const [anexoLink, setAnexoLink] = useState<string>('');
  const [isDraggingFiles, setIsDraggingFiles] = useState<boolean>(false);
  const dragDepthRef = useRef(0);

  if (!modalType) return null;

  const inputCls =
    'w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs sm:text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-orange-500 mt-1';
  const labelCls = 'text-xs font-semibold text-zinc-300 block';

  const supportsFileDrop =
    modalType === 'kanban' || modalType === 'empenho' || modalType === 'anexo';

  const attachIncomingFiles = async (files: FileList | File[] | null) => {
    if (!files) return;
    const fileArr = Array.from(files);
    if (!fileArr.length) return;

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
  };

  const handleFileAttach = async (e: ChangeEvent<HTMLInputElement>) => {
    await attachIncomingFiles(e.target.files);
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

  const handleFormSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const data: Record<string, string> = {};
    fd.forEach((value, key) => {
      data[key] = String(value);
    });
    onSubmit(
      modalType,
      data,
      attachments,
      editId,
      modalType === 'kanban'
        ? { labels, checklist, comments }
        : undefined
    );
  };

  const titleMap: Record<Exclude<ModalType, ''>, string> = {
    'kanban-col': 'Nova Lista no Quadro Trello',
    missao: 'Nova Missão Diária',
    kanban: existingKanban
      ? 'Editar Cartão do Trello'
      : 'Novo Cartão no Quadro Trello',
    agenda: 'Novo Evento / Prazo na Agenda',
    ata: 'Nova Ata de Registro de Preço',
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
          modalType === 'kanban' ? 'max-w-2xl' : 'max-w-lg'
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
                <label className={labelCls}>Descrição da Missão</label>
                <input
                  name="title"
                  required
                  className={inputCls}
                  placeholder="Ex: Conferir lances no Compras.gov"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Recompensa XP</label>
                  <input
                    name="xp"
                    type="number"
                    defaultValue="60"
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
                <div>
                  <label className={labelCls}>PrintCoins</label>
                  <input
                    name="coins"
                    type="number"
                    defaultValue="25"
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-orange-500 hover:bg-orange-400 font-semibold text-sm text-zinc-950 transition-colors cursor-pointer"
              >
                Salvar Missão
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
              {renderEmpresaSelect()}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Nº da Ata</label>
                  <input
                    name="numero"
                    required
                    className={`${inputCls} font-mono-num`}
                    placeholder="ARP 012/2026"
                  />
                </div>
                <div>
                  <label className={labelCls}>Permite Adesão (Carona)?</label>
                  <select name="adesao" className={inputCls}>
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
                    className={inputCls}
                    placeholder="Ex: Prefeitura de Londrina/PR"
                    onChange={(e) => {
                      if (!ataUfManual) {
                        const detected = inferUFFromText(e.target.value);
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
                <input name="objeto" required className={inputCls} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Valor Total (R$)</label>
                  <input
                    name="valorTotal"
                    type="number"
                    step="0.01"
                    required
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
                <div>
                  <label className={labelCls}>Vigência até</label>
                  <input
                    name="vigenca"
                    type="date"
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-orange-500 hover:bg-orange-400 font-semibold text-sm text-zinc-950 transition-colors cursor-pointer"
              >
                Cadastrar Ata
              </button>
            </>
          )}

          {modalType === 'empenho' && (
            <>
              {renderEmpresaSelect()}
              <div>
                <label className={labelCls}>
                  Vincular a uma Ata Cadastrada (Opcional)
                </label>
                <select
                  name="ataId"
                  defaultValue={String(existingEmpenho?.ataId || '')}
                  onChange={(e) => {
                    const ata = state.atas.find(
                      (a) => String(a.id) === e.target.value
                    );
                    if (ata) {
                      if (!orgaoValue.trim()) {
                        setOrgaoValue(ata.orgao);
                      }
                      if (ata.empresa) {
                        setSelectedEmpresa(ata.empresa);
                      }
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

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Tipo</label>
                  <select
                    name="tipo"
                    defaultValue={existingEmpenho?.tipo || 'Empenho'}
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
                    defaultValue={existingEmpenho?.numero || ''}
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
                    defaultValue={existingEmpenho?.valor ?? ''}
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
                <div>
                  <label className={labelCls}>Data da Venda</label>
                  <input
                    name="dataVenda"
                    type="date"
                    defaultValue={existingEmpenho?.dataVenda || fmtDate(0)}
                    className={`${inputCls} font-mono-num`}
                  />
                </div>
                <div>
                  <label className={labelCls}>Prazo Entrega</label>
                  <input
                    name="prazo"
                    type="date"
                    defaultValue={existingEmpenho?.prazo || ''}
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
