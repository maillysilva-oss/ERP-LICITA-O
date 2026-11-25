import { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Link2,
  MessageSquare,
  Paperclip,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Unplug,
} from 'lucide-react';
import { AppState, EmpresaId, KanbanCard, TRELLO_LABELS } from '../types';
import { TrelloStatusState } from '../services/trelloClientSync';
import { daysUntil } from '../utils';
import {
  EmpresaBadge,
  EmpresaFilterTabs,
  EmpresaFilterValue,
} from './EmpresaFilterTabs';

interface KanbanViewProps {
  state: AppState;
  workspaceMode: 'workspace' | 'demo';
  trelloStatus: TrelloStatusState | null;
  onSyncTrelloNow: () => void;
  onOpenModal: (
    type: 'kanban' | 'kanban-col',
    defaultEmpresa?: EmpresaId
  ) => void;
  onOpenCardDetail: (cardId: number) => void;
  onQuickAddCard: (
    colId: string,
    title: string,
    empresa?: EmpresaId
  ) => void;
  onDeleteCol: (colId: string) => void;
  onDeleteCard: (cardId: number) => void;
  onMoveCard: (cardId: number, targetCol: string) => void;
  onAdvanceCard: (cardId: number) => void;
}

export function KanbanView({
  state,
  workspaceMode,
  trelloStatus,
  onSyncTrelloNow,
  onOpenModal,
  onOpenCardDetail,
  onQuickAddCard,
  onDeleteCol,
  onDeleteCard,
  onMoveCard,
  onAdvanceCard,
}: KanbanViewProps) {
  const [search, setSearch] = useState('');
  const [empresaFilter, setEmpresaFilter] =
    useState<EmpresaFilterValue>('ALL');
  const [quickInputs, setQuickInputs] = useState<Record<string, string>>({});
  const [dragOverCol, setDragOverCol] = useState<string | null>(null);
  const [showSetupGuide, setShowSetupGuide] = useState(false);

  const query = search.toLowerCase().trim();
  const defaultEmpresa =
    empresaFilter === 'ALL' ? undefined : empresaFilter;

  const handleQuickSubmit = (colId: string) => {
    const val = (quickInputs[colId] || '').trim();
    if (!val) return;
    onQuickAddCard(colId, val, defaultEmpresa);
    setQuickInputs((prev) => ({ ...prev, [colId]: '' }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-zinc-50">
            Quadro Trello — Gestão Visual de Pregões
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Clique em qualquer cartão para editar checklist, etiquetas, comentários e anexos, ou arraste entre colunas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar cartões ou etiquetas..."
              className="bg-[#121215] border border-zinc-800 rounded-lg pl-8 pr-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-orange-500 w-56"
            />
          </div>

          <button
            onClick={() => onOpenModal('kanban-col')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#121215] hover:bg-zinc-800/80 border border-zinc-800 text-xs font-semibold text-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Nova Lista
          </button>

          <button
            onClick={() => onOpenModal('kanban', defaultEmpresa)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-xs font-semibold text-zinc-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Novo Cartão
          </button>
        </div>
      </div>

      {/* Automatic Trello Sync Strip */}
      <div className="rounded-xl bg-[#121215] border border-zinc-800/90 px-4 py-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {workspaceMode === 'demo' ? (
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <Unplug className="w-4 h-4 text-zinc-500 shrink-0" />
              <span>
                Modo Exemplo ativo — a sincronização automática com o Trello oficial fica ativa na sua <strong className="text-zinc-200">Área de Trabalho</strong>.
              </span>
            </div>
          ) : trelloStatus?.connected ? (
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-400">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Trello conectado automaticamente
              </span>
              <span className="text-zinc-500">·</span>
              <span className="text-zinc-200 font-semibold">
                Quadro: {trelloStatus.boardName || 'PRINTPRESS'}
              </span>
              {trelloStatus.lastSyncedAt && (
                <span className="text-zinc-400 font-mono-num">
                  (última sinc: {trelloStatus.lastSyncedAt})
                </span>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Unplug className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-zinc-200 font-semibold">
                {trelloStatus?.error
                  ? trelloStatus.error
                  : 'Trello oficial ainda não conectado neste servidor'}
              </span>
            </div>
          )}

          {workspaceMode === 'workspace' && (
            <div className="flex flex-wrap items-center gap-2">
              {trelloStatus?.boardUrl && (
                <a
                  href={trelloStatus.boardUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-200 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-orange-400" />
                  Abrir no Trello
                </a>
              )}

              <button
                type="button"
                onClick={onSyncTrelloNow}
                disabled={Boolean(trelloStatus?.syncing)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/35 text-xs font-semibold text-orange-300 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${
                    trelloStatus?.syncing ? 'animate-spin' : ''
                  }`}
                />
                {trelloStatus?.syncing ? 'Sincronizando...' : 'Sincronizar Agora'}
              </button>

              <button
                type="button"
                onClick={() => setShowSetupGuide((prev) => !prev)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-300 transition-colors cursor-pointer"
              >
                {showSetupGuide ? (
                  <>
                    Ocultar guia
                    <ChevronUp className="w-3.5 h-3.5" />
                  </>
                ) : (
                  <>
                    Conectar outra conta
                    <ChevronDown className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {workspaceMode === 'workspace' && showSetupGuide && (
          <div className="pt-3 border-t border-zinc-800/80 text-xs text-zinc-300 space-y-2 leading-relaxed">
            <p className="font-semibold text-zinc-100">
              Passo a passo para conectar automaticamente com sua outra conta do Trello:
            </p>
            <ol className="list-decimal list-inside space-y-1 text-zinc-400">
              <li>
                Entre na <strong className="text-zinc-200">outra conta do Trello</strong> (a dona do quadro PRINTPRESS) e acesse{' '}
                <a
                  href="https://trello.com/power-ups/admin"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-orange-400 hover:underline font-medium"
                >
                  trello.com/power-ups/admin
                </a>{' '}
                para criar um Power-Up e copiar a <strong className="text-zinc-200">Chave de API</strong> (<code className="text-orange-300">TRELLO_API_KEY</code>) e gerar o <strong className="text-zinc-200">Token</strong> (<code className="text-orange-300">TRELLO_TOKEN</code>).
              </li>
              <li>
                Abra o quadro <strong className="text-zinc-200">PRINTPRESS</strong> nessa conta e copie o link completo dele (ex: <code className="text-orange-300">https://trello.com/b/XXXXXXXX/printpress</code>) para usar como <code className="text-orange-300">TRELLO_BOARD_ID</code>.
              </li>
              <li>
                Na Vercel (<strong className="text-zinc-200">Settings → Environment Variables</strong>), adicione as 3 variáveis: <code className="text-orange-300">TRELLO_API_KEY</code>, <code className="text-orange-300">TRELLO_TOKEN</code> e <code className="text-orange-300">TRELLO_BOARD_ID</code>, e faça um Redeploy. A partir daí toda alteração no site ou no Trello sincroniza automaticamente nos dois sentidos.
              </li>
            </ol>
          </div>
        )}
      </div>

      <EmpresaFilterTabs
        value={empresaFilter}
        onChange={setEmpresaFilter}
        items={state.kanban}
      />

      {/* Horizontal Trello Columns */}
      <div className="flex items-start gap-4 overflow-x-auto pb-4">
        {state.kanbanCols.map((col) => {
          let cards: KanbanCard[] = state.kanban.filter((c) => c.col === col.id);
          if (empresaFilter !== 'ALL') {
            cards = cards.filter((c) => c.empresa === empresaFilter);
          }
          if (query) {
            cards = cards.filter((c) => {
              const labelNames = (c.labels || [])
                .map((lid) => TRELLO_LABELS.find((l) => l.id === lid)?.name || '')
                .join(' ')
                .toLowerCase();
              return (
                (c.title || '').toLowerCase().includes(query) ||
                (c.desc || '').toLowerCase().includes(query) ||
                labelNames.includes(query)
              );
            });
          }

          const isCustomCol = !['backlog', 'doing', 'review', 'done'].includes(col.id);

          return (
            <div
              key={col.id}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverCol(col.id);
              }}
              onDragLeave={() => setDragOverCol((prev) => (prev === col.id ? null : prev))}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverCol(null);
                const id = Number(e.dataTransfer.getData('text/plain'));
                if (id) onMoveCard(id, col.id);
              }}
              className={`bg-[#121215] border rounded-xl p-3.5 min-h-[460px] flex flex-col w-80 shrink-0 transition-colors ${
                dragOverCol === col.id
                  ? 'border-orange-500 bg-orange-500/5'
                  : 'border-zinc-800/90'
              }`}
            >
              {/* Column Header */}
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-zinc-800/80 px-1">
                <div className="flex items-center gap-2 min-w-0">
                  <h3 className="text-xs font-bold text-zinc-200 truncate">
                    {col.title}
                  </h3>
                  <span className="text-xs font-mono-num text-zinc-500">
                    {cards.length}
                  </span>
                </div>
                {isCustomCol && (
                  <button
                    onClick={() => onDeleteCol(col.id)}
                    className="p-1 text-zinc-500 hover:text-rose-400 transition-colors cursor-pointer"
                    title="Remover lista"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Cards */}
              <div className="space-y-2.5 flex-1">
                {cards.length === 0 ? (
                  <div className="text-xs text-zinc-500 text-center py-8 border border-dashed border-zinc-800/80 rounded-lg">
                    Arraste cartões ou crie abaixo
                  </div>
                ) : (
                  cards.map((c) => {
                    const d = daysUntil(c.due);
                    const atts = c.attachments || [];
                    const checklist = c.checklist || [];
                    const doneChecks = checklist.filter((i) => i.done).length;
                    const commentsCount = (c.comments || []).length;
                    const labels = (c.labels || [])
                      .map((lid) => TRELLO_LABELS.find((l) => l.id === lid))
                      .filter(Boolean);

                    return (
                      <div
                        key={c.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', String(c.id));
                        }}
                        onClick={() => onOpenCardDetail(c.id)}
                        className="bg-[#18181c] hover:bg-[#1d1d22] border border-zinc-800 hover:border-orange-500/40 rounded-lg p-3.5 cursor-pointer group transition-colors"
                      >
                        {(c.empresa || labels.length > 0) && (
                          <div className="flex flex-wrap items-center gap-2 mb-2 text-[11px] font-semibold">
                            <EmpresaBadge empresa={c.empresa} />
                            {labels.map(
                              (l) =>
                                l && (
                                  <span
                                    key={l.id}
                                    className="inline-flex items-center gap-1.5 text-zinc-300"
                                  >
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full ${l.dot}`}
                                    />
                                    {l.name}
                                  </span>
                                )
                            )}
                          </div>
                        )}

                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-sm font-semibold text-zinc-100 group-hover:text-orange-300 transition-colors leading-snug">
                            {c.title}
                          </h4>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteCard(c.id);
                            }}
                            className="opacity-0 group-hover:opacity-100 p-1 text-zinc-500 hover:text-rose-400 transition-opacity cursor-pointer"
                            title="Excluir cartão"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {c.desc && (
                          <p className="text-xs text-zinc-400 mt-1.5 line-clamp-2 leading-relaxed">
                            {c.desc}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-2.5 mt-3 pt-2.5 border-t border-zinc-800/80 text-[11px] text-zinc-400 font-mono-num">
                          {c.due && (
                            <span
                              className={`inline-flex items-center gap-1 ${
                                d < 0
                                  ? 'text-rose-400 font-semibold'
                                  : d <= 3
                                  ? 'text-amber-300 font-semibold'
                                  : 'text-zinc-400'
                              }`}
                            >
                              <Calendar className="w-3 h-3" />
                              {c.due}
                            </span>
                          )}

                          {checklist.length > 0 && (
                            <span
                              className={`inline-flex items-center gap-1 ${
                                doneChecks === checklist.length
                                  ? 'text-emerald-400 font-semibold'
                                  : 'text-zinc-400'
                              }`}
                            >
                              <CheckSquare className="w-3 h-3" />
                              {doneChecks}/{checklist.length}
                            </span>
                          )}

                          {commentsCount > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <MessageSquare className="w-3 h-3" />
                              {commentsCount}
                            </span>
                          )}

                          {atts.length > 0 && (
                            <span className="inline-flex items-center gap-1 text-orange-300">
                              <Paperclip className="w-3 h-3" />
                              {atts.length}
                            </span>
                          )}

                          {c.trelloCardId && (
                            <span
                              className="inline-flex items-center gap-1 text-sky-400"
                              title="Sincronizado com o Trello oficial"
                            >
                              <Link2 className="w-3 h-3" />
                            </span>
                          )}

                          {col.id !== 'done' ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onAdvanceCard(c.id);
                              }}
                              className="ml-auto inline-flex items-center gap-1 text-xs font-sans font-semibold text-orange-400 hover:text-orange-300 cursor-pointer"
                            >
                              Avançar
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          ) : (
                            <span className="ml-auto text-xs font-sans font-semibold text-emerald-400">
                              Concluído
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Quick Add Card */}
              <div className="mt-3 pt-2.5 border-t border-zinc-800/80 flex gap-1.5">
                <input
                  type="text"
                  value={quickInputs[col.id] || ''}
                  onChange={(e) =>
                    setQuickInputs((prev) => ({
                      ...prev,
                      [col.id]: e.target.value,
                    }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleQuickSubmit(col.id);
                  }}
                  placeholder="+ Adicionar um cartão..."
                  className="flex-1 bg-zinc-900/80 border border-zinc-800 focus:border-orange-500 rounded-lg px-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => handleQuickSubmit(col.id)}
                  className="px-2.5 py-2 rounded-lg bg-zinc-800 hover:bg-orange-500 hover:text-zinc-950 text-zinc-200 text-xs font-bold transition-colors cursor-pointer"
                  aria-label="Adicionar cartão"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
