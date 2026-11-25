import { ChangeEvent, DragEvent, useRef, useState } from 'react';
import {
  Building2,
  Calendar,
  CheckSquare,
  ExternalLink,
  Flag,
  ListChecks,
  MessageSquare,
  Paperclip,
  Pencil,
  Plus,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { EMPRESAS, KanbanCard, KanbanCol, TRELLO_LABELS } from '../types';
import { extractDroppedFiles } from '../utils';

interface TrelloCardModalProps {
  card: KanbanCard;
  cols: KanbanCol[];
  onClose: () => void;
  onToggleLabel: (cardId: number, labelId: string) => void;
  onUpdateField: (
    cardId: number,
    field: 'title' | 'desc' | 'due' | 'priority' | 'empresa',
    value: string
  ) => void;
  onAddChecklistItem: (cardId: number, text: string) => void;
  onLoadDefaultChecklist: (cardId: number) => void;
  onToggleChecklistItem: (cardId: number, itemId: number) => void;
  onDeleteChecklistItem: (cardId: number, itemId: number) => void;
  onAddComment: (cardId: number, text: string) => void;
  onDeleteComment: (cardId: number, commentId: number) => void;
  onMoveCard: (cardId: number, targetCol: string) => void;
  onAttachFiles: (
    cardId: number,
    files: FileList | File[] | null
  ) => Promise<void>;
  onDeleteAttachment: (cardId: number, attIdx: number) => void;
  onDownloadAttachment: (cardId: number, attIdx: number) => void;
  onOpenFullEdit: (cardId: number) => void;
  onDeleteCard: (cardId: number) => void;
}

export function TrelloCardModal({
  card,
  cols,
  onClose,
  onToggleLabel,
  onUpdateField,
  onAddChecklistItem,
  onLoadDefaultChecklist,
  onToggleChecklistItem,
  onDeleteChecklistItem,
  onAddComment,
  onDeleteComment,
  onMoveCard,
  onAttachFiles,
  onDeleteAttachment,
  onDownloadAttachment,
  onOpenFullEdit,
  onDeleteCard,
}: TrelloCardModalProps) {
  const [newCheck, setNewCheck] = useState('');
  const [newComment, setNewComment] = useState('');
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const dragDepthRef = useRef(0);

  const checklist = card.checklist || [];
  const totalChecks = checklist.length;
  const doneChecks = checklist.filter((i) => i.done).length;
  const pct = totalChecks ? Math.round((doneChecks / totalChecks) * 100) : 0;
  const labels = card.labels || [];
  const comments = card.comments || [];
  const attachments = card.attachments || [];

  const handleAddCheck = () => {
    const t = newCheck.trim();
    if (!t) return;
    onAddChecklistItem(card.id, t);
    setNewCheck('');
  };

  const handleAddComment = () => {
    const t = newComment.trim();
    if (!t) return;
    onAddComment(card.id, t);
    setNewComment('');
  };

  const handleFileAttach = async (e: ChangeEvent<HTMLInputElement>) => {
    await onAttachFiles(card.id, e.target.files);
    e.target.value = '';
  };

  const hasDraggedFiles = (e: DragEvent<HTMLElement>) =>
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
      await onAttachFiles(
        card.id,
        dropped.map((d) => d.file)
      );
    }
  };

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
        className={`relative bg-[#121215] border rounded-xl max-w-2xl w-full p-6 shadow-2xl my-auto transition-colors ${
          isDraggingFiles ? 'border-orange-500 ring-2 ring-orange-500/30' : 'border-zinc-800'
        }`}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-zinc-800/80">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="text-xs font-semibold text-orange-400">
                Cartão Trello · Detalhes & Checklist
              </span>
              {card.trelloUrl && (
                <a
                  href={card.trelloUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-400 hover:text-sky-300 hover:underline"
                >
                  <ExternalLink className="w-3 h-3" />
                  Abrir no Trello
                </a>
              )}
            </div>
            <input
              type="text"
              value={card.title}
              onChange={(e) => onUpdateField(card.id, 'title', e.target.value)}
              placeholder="Título do cartão / pregão..."
              className="w-full bg-transparent border border-transparent hover:border-zinc-800 focus:border-orange-500 focus:bg-zinc-900 rounded-lg px-2 py-1 -mx-2 text-lg font-bold text-zinc-50 focus:outline-none transition-colors"
            />
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-zinc-100 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-5">
          {/* Left Main Column */}
          <div className="md:col-span-2 space-y-5">
            {/* Labels */}
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-400 mb-2">
                <Tag className="w-3.5 h-3.5" />
                <span>Etiquetas</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {TRELLO_LABELS.map((l) => {
                  const active = labels.includes(l.id);
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => onToggleLabel(card.id, l.id)}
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

            {/* Description */}
            <div>
              <label className="text-xs font-semibold text-zinc-400 block mb-1.5">
                Descrição / Observações do Pregão
              </label>
              <textarea
                rows={3}
                value={card.desc || ''}
                onChange={(e) => onUpdateField(card.id, 'desc', e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-xs text-zinc-100 placeholder-zinc-500 focus:border-orange-500 focus:outline-none"
                placeholder="Adicione observações detalhadas do edital, itens, exigências ou margem..."
              />
            </div>

            {/* Checklist */}
            <div className="pt-4 border-t border-zinc-800/80 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-100">
                  <CheckSquare className="w-3.5 h-3.5 text-orange-400" />
                  <span>Checklist de Conferência</span>
                </div>
                <div className="flex items-center gap-2.5">
                  {checklist.length === 0 && (
                    <button
                      type="button"
                      onClick={() => onLoadDefaultChecklist(card.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-orange-400 hover:text-orange-300 cursor-pointer"
                    >
                      <ListChecks className="w-3.5 h-3.5" />
                      Checklist padrão
                    </button>
                  )}
                  <span className="text-xs font-mono-num font-semibold text-orange-400">
                    {pct}% concluído
                  </span>
                </div>
              </div>

              <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-orange-500 to-emerald-400 transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>

              <div className="space-y-1 max-h-40 overflow-y-auto">
                {checklist.length === 0 ? (
                  <p className="text-[11px] text-zinc-500 py-1">
                    Nenhum item no checklist ainda. Adicione etapas abaixo ou use o checklist padrão.
                  </p>
                ) : (
                  checklist.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 py-1.5 px-2 rounded-lg hover:bg-zinc-900/70"
                    >
                      <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                        <input
                          type="checkbox"
                          checked={item.done}
                          onChange={() => onToggleChecklistItem(card.id, item.id)}
                          className="accent-orange-500 w-4 h-4 rounded cursor-pointer shrink-0"
                        />
                        <span
                          className={`text-xs truncate ${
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
                        onClick={() => onDeleteChecklistItem(card.id, item.id)}
                        className="text-zinc-500 hover:text-rose-400 p-1 cursor-pointer"
                        aria-label="Remover item"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCheck}
                  onChange={(e) => setNewCheck(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCheck();
                    }
                  }}
                  placeholder="Adicionar item ao checklist..."
                  className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-zinc-100 placeholder-zinc-500 focus:border-orange-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddCheck}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-xs font-semibold text-zinc-950 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar
                </button>
              </div>
            </div>

            {/* Comments */}
            <div className="pt-4 border-t border-zinc-800/80 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-100">
                <MessageSquare className="w-3.5 h-3.5 text-zinc-400" />
                <span>Comentários & Histórico</span>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddComment();
                    }
                  }}
                  placeholder="Escreva uma atualização ou anotação..."
                  className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:border-orange-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddComment}
                  className="px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-zinc-100 transition-colors cursor-pointer"
                >
                  Comentar
                </button>
              </div>

              <div className="space-y-2 max-h-32 overflow-y-auto">
                {comments.map((cm) => (
                  <div
                    key={cm.id}
                    className="p-2.5 rounded-lg bg-zinc-900/70 border border-zinc-800 text-xs flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="text-[11px] text-orange-400 font-mono-num font-semibold">
                        {cm.date}
                      </span>
                      <p className="text-zinc-200 mt-0.5 break-words">{cm.text}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteComment(card.id, cm.id)}
                      className="text-zinc-500 hover:text-rose-400 p-1 cursor-pointer shrink-0"
                      aria-label="Remover comentário"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Sidebar Actions */}
          <div className="space-y-4 bg-zinc-900/40 p-4 rounded-xl border border-zinc-800/80 h-fit">
            <p className="text-xs font-bold text-zinc-300">Ações do Cartão</p>

            <div>
              <label className="text-[11px] text-zinc-400 block mb-1">
                Mover para Lista
              </label>
              <select
                value={card.col}
                onChange={(e) => onMoveCard(card.id, e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-2 text-xs text-zinc-100 focus:outline-none focus:border-orange-500"
              >
                {cols.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="inline-flex items-center gap-1 text-[11px] text-zinc-400 mb-1">
                <Flag className="w-3 h-3" />
                Prioridade
              </label>
              <select
                value={card.priority || 'Média'}
                onChange={(e) =>
                  onUpdateField(card.id, 'priority', e.target.value)
                }
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-2 text-xs text-zinc-100 focus:outline-none focus:border-orange-500"
              >
                <option value="Urgente">Urgente</option>
                <option value="Alta">Alta</option>
                <option value="Média">Média</option>
                <option value="Concluído">Concluído</option>
              </select>
            </div>

            <div>
              <label className="inline-flex items-center gap-1 text-[11px] text-zinc-400 mb-1">
                <Calendar className="w-3 h-3" />
                Data de Entrega
              </label>
              <input
                type="date"
                value={card.due || ''}
                onChange={(e) => onUpdateField(card.id, 'due', e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-2 text-xs text-zinc-100 font-mono-num focus:outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="inline-flex items-center gap-1 text-[11px] text-zinc-400 mb-1">
                <Building2 className="w-3 h-3" />
                Empresa / CNPJ
              </label>
              <select
                value={card.empresa || 'print_band'}
                onChange={(e) =>
                  onUpdateField(card.id, 'empresa', e.target.value)
                }
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-2 text-xs text-zinc-100 focus:outline-none focus:border-orange-500"
              >
                {EMPRESAS.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.shortName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400">
                  <Paperclip className="w-3 h-3" />
                  Anexos ({attachments.length})
                </span>
                <label className="cursor-pointer text-[11px] font-semibold text-orange-400 hover:text-orange-300">
                  + Anexar
                  <input
                    type="file"
                    multiple
                    className="hidden"
                    onChange={handleFileAttach}
                  />
                </label>
              </div>
              <div
                className={`rounded-lg border border-dashed p-2.5 text-center mb-2 transition-colors ${
                  isDraggingFiles
                    ? 'border-orange-500 bg-orange-500/15 text-orange-200'
                    : 'border-zinc-700/80 bg-zinc-950/60 text-zinc-400'
                }`}
              >
                <p className="text-[11px] font-medium inline-flex items-center justify-center gap-1.5">
                  <Upload className="w-3 h-3 text-orange-400 shrink-0" />
                  {isDraggingFiles
                    ? 'Solte para anexar agora!'
                    : 'Arraste e solte arquivos aqui'}
                </p>
              </div>
              <div className="space-y-1 max-h-28 overflow-y-auto">
                {attachments.length > 0 ? (
                  attachments.map((a, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-1 px-2 py-1 rounded-md bg-zinc-950 border border-zinc-800"
                    >
                      <button
                        type="button"
                        onClick={() => onDownloadAttachment(card.id, idx)}
                        className="text-left text-[11px] text-zinc-200 hover:text-orange-300 truncate flex-1 cursor-pointer"
                        title={`Abrir / Baixar ${a.name}`}
                      >
                        {a.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteAttachment(card.id, idx)}
                        className="text-zinc-500 hover:text-rose-400 p-0.5 cursor-pointer shrink-0"
                        aria-label="Remover anexo"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))
                ) : (
                  <p className="text-[11px] text-zinc-500">Sem anexos</p>
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-zinc-800 space-y-2">
              <button
                type="button"
                onClick={() => onOpenFullEdit(card.id)}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-zinc-100 transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edição Completa
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteCard(card.id);
                  onClose();
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-xs font-semibold text-rose-300 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Excluir Cartão
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
