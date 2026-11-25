import {
  CalendarClock,
  CheckSquare,
  ChevronRight,
  Clock,
  FileText,
  Plus,
  Printer,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { AppState, DeadlineEntry, TabId } from '../types';
import { formatBRL } from '../utils';
import { MonthlySalesChart } from './MonthlySalesChart';
import { BrazilAtasMap } from './BrazilAtasMap';

interface DashboardViewProps {
  state: AppState;
  deadlines: DeadlineEntry[];
  onOpenModal: (type: 'missao' | 'ata') => void;
  onToggleMission: (id: number) => void;
  onDeleteMission: (id: number) => void;
  onNavigateTab: (tab: TabId) => void;
}

export function DashboardView({
  state,
  deadlines,
  onOpenModal,
  onToggleMission,
  onDeleteMission,
  onNavigateTab,
}: DashboardViewProps) {
  const totalAtas = state.atas.reduce((acc, a) => acc + Number(a.valorTotal || 0), 0);
  const ativosEmp = state.empenhos.filter((e) => e.status !== 'Pago');
  const totalEmp = ativosEmp.reduce((acc, e) => acc + Number(e.valor || 0), 0);
  const totalRec = state.contratos.reduce((acc, c) => acc + Number(c.valorMensal || 0), 0);
  const urgentCount = deadlines.filter((d) => d.days <= 7 && d.days >= 0).length;
  const upcomingDeadlines = deadlines.filter((d) => d.days >= -7).slice(0, 6);

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#121215] border border-zinc-800/90 rounded-xl p-5 flex flex-col justify-between transition-colors hover:border-zinc-700">
          <div className="flex items-center justify-between text-zinc-400">
            <span className="text-xs font-semibold tracking-tight text-zinc-400">
              Atas Ativas
            </span>
            <FileText className="w-4 h-4 text-orange-400" />
          </div>
          <div className="mt-3">
            <p className="text-2xl font-bold text-zinc-50 font-mono-num">
              {state.atas.length}
            </p>
            <p className="text-xs text-zinc-400 mt-1 font-mono-num">
              {formatBRL(totalAtas)} em saldo global
            </p>
          </div>
        </div>

        <div className="bg-[#121215] border border-zinc-800/90 rounded-xl p-5 flex flex-col justify-between transition-colors hover:border-zinc-700">
          <div className="flex items-center justify-between text-zinc-400">
            <span className="text-xs font-semibold tracking-tight text-zinc-400">
              Empenhos & Dispensas
            </span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-3">
            <p className="text-2xl font-bold text-zinc-50 font-mono-num">
              {formatBRL(totalEmp)}
            </p>
            <p className="text-xs text-zinc-400 mt-1 font-mono-num">
              {ativosEmp.length} {ativosEmp.length === 1 ? 'processo ativo' : 'processos ativos'}
            </p>
          </div>
        </div>

        <div className="bg-[#121215] border border-zinc-800/90 rounded-xl p-5 flex flex-col justify-between transition-colors hover:border-zinc-700">
          <div className="flex items-center justify-between text-zinc-400">
            <span className="text-xs font-semibold tracking-tight text-zinc-400">
              Comodato & Aluguel
            </span>
            <Printer className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-3">
            <p className="text-2xl font-bold text-zinc-50 font-mono-num">
              {formatBRL(totalRec)}
              <span className="text-sm font-medium text-zinc-400">/mês</span>
            </p>
            <p className="text-xs text-zinc-400 mt-1 font-mono-num">
              {state.contratos.length}{' '}
              {state.contratos.length === 1 ? 'contrato vigente' : 'contratos vigentes'}
            </p>
          </div>
        </div>

        <div className="bg-[#121215] border border-zinc-800/90 rounded-xl p-5 flex flex-col justify-between transition-colors hover:border-zinc-700">
          <div className="flex items-center justify-between text-zinc-400">
            <span className="text-xs font-semibold tracking-tight text-zinc-400">
              Alertas & Prazos
            </span>
            <Clock
              className={`w-4 h-4 ${
                urgentCount > 0 ? 'text-rose-400' : 'text-zinc-400'
              }`}
            />
          </div>
          <div className="mt-3">
            <p className="text-2xl font-bold text-zinc-50 font-mono-num">
              {urgentCount}
            </p>
            <p className="text-xs text-zinc-400 mt-1">
              {urgentCount > 0
                ? `${urgentCount} prazos nos próximos 7 dias`
                : 'Tudo sob controle nos próximos 7 dias'}
            </p>
          </div>
        </div>
      </div>

      {/* Analytics Row: Monthly Sales Chart + Brazil Atas Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-6 flex flex-col">
          <MonthlySalesChart empenhos={state.empenhos} />
        </div>
        <div className="lg:col-span-6 flex flex-col">
          <BrazilAtasMap atas={state.atas} onOpenModal={onOpenModal} />
        </div>
      </div>

      {/* Daily Tasks & Upcoming Deadlines */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {/* Daily Tasks */}
        <div className="lg:col-span-2 bg-[#121215] border border-zinc-800/90 rounded-xl flex flex-col">
          <div className="px-6 py-4 border-b border-zinc-800/80 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <CheckSquare className="w-4 h-4 text-orange-400 shrink-0" />
              <div>
                <h2 className="text-base font-bold text-zinc-50">
                  Tarefas Diárias do Escritório
                </h2>
                <p className="text-xs text-zinc-400">
                  Acompanhe e conclua as atividades operacionais do dia
                </p>
              </div>
            </div>
            <button
              onClick={() => onOpenModal('missao')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-xs font-semibold text-zinc-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Nova Tarefa
            </button>
          </div>

          <div className="divide-y divide-zinc-800/70 flex-1">
            {state.missions.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm text-zinc-400">
                  Nenhuma tarefa cadastrada para hoje.
                </p>
                <p className="text-xs text-zinc-500 mt-1">
                  Adicione tarefas ou carregue os dados de exemplo no topo.
                </p>
              </div>
            ) : (
              state.missions.map((m) => (
                <div
                  key={m.id}
                  className={`px-6 py-4 flex items-center justify-between gap-4 transition-colors hover:bg-zinc-900/50 ${
                    m.done ? 'opacity-60' : ''
                  }`}
                >
                  <label className="flex items-center gap-3.5 cursor-pointer flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={m.done}
                      onChange={() => onToggleMission(m.id)}
                      className="w-4 h-4 accent-orange-500 rounded cursor-pointer shrink-0"
                    />
                    <span
                      className={`text-sm font-semibold truncate ${
                        m.done ? 'line-through text-zinc-500' : 'text-zinc-100'
                      }`}
                    >
                      {m.title}
                    </span>
                  </label>

                  <button
                    onClick={() => onDeleteMission(m.id)}
                    className="p-2 text-zinc-500 hover:text-rose-400 transition-colors rounded-lg hover:bg-zinc-800/60 cursor-pointer"
                    title="Remover tarefa"
                    aria-label="Remover tarefa"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Upcoming Deadlines Summary */}
        <div className="bg-[#121215] border border-zinc-800/90 rounded-xl flex flex-col overflow-hidden">
          <div className="px-6 py-4 border-b border-zinc-800/80 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <CalendarClock className="w-4 h-4 text-orange-400 shrink-0" />
              <div className="min-w-0">
                <h2 className="text-base font-bold text-zinc-50">
                  Próximos Prazos
                </h2>
                <p className="text-xs text-zinc-400">
                  Clique em um prazo para abrir a aba correspondente
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('agenda')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-orange-400 hover:text-orange-300 shrink-0 cursor-pointer"
            >
              Ver Agenda
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {upcomingDeadlines.length === 0 ? (
            <div className="px-6 py-12 text-center flex-1 flex items-center justify-center">
              <p className="text-sm text-zinc-400">
                Nenhum prazo próximo registrado.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-zinc-800/70 flex-1">
              {upcomingDeadlines.map((d, idx) => {
                const badgeCls =
                  d.days < 0
                    ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                    : d.days <= 7
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                    : 'bg-zinc-800 text-zinc-300 border-zinc-700';

                const daysText =
                  d.days < 0
                    ? `Vencido há ${Math.abs(d.days)}d`
                    : d.days === 0
                    ? 'Hoje'
                    : `Em ${d.days}d`;

                const targetTab: TabId = d.targetTab || 'agenda';

                return (
                  <button
                    key={`${d.source || d.type}-${d.title}-${d.date}-${idx}`}
                    type="button"
                    onClick={() => onNavigateTab(targetTab)}
                    title={`Abrir aba: ${d.type}`}
                    className="w-full text-left px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-900/60 transition-colors group cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-zinc-100 group-hover:text-orange-300 transition-colors truncate">
                        {d.title}
                      </p>
                      <p className="text-[11px] text-zinc-400 mt-0.5 truncate">
                        {d.type}
                        {d.time ? ` · ${d.time}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`text-[11px] font-semibold font-mono-num px-2 py-0.5 rounded-md border ${badgeCls}`}
                      >
                        {daysText}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-zinc-600 group-hover:text-orange-400 transition-colors" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
