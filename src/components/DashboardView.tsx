import {
  Clock,
  Coins,
  FileText,
  Gift,
  Plus,
  Printer,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { AppState, DeadlineEntry } from '../types';
import { formatBRL } from '../utils';
import { MonthlySalesChart } from './MonthlySalesChart';
import { BrazilAtasMap } from './BrazilAtasMap';

interface DashboardViewProps {
  state: AppState;
  deadlines: DeadlineEntry[];
  onOpenModal: (type: 'missao' | 'ata') => void;
  onToggleMission: (id: number) => void;
  onDeleteMission: (id: number) => void;
  onRedeemReward: (name: string, cost: number) => void;
}

const REWARDS = [
  {
    name: 'Pausa Café Especial',
    desc: '15 min off sem olhar o Compras.gov',
    cost: 50,
  },
  {
    name: 'Almoço / Delivery VIP',
    desc: 'Pedido liberado por meta batida',
    cost: 150,
  },
  {
    name: 'Sexta-feira Off às 15h',
    desc: 'Encerrar expediente mais cedo',
    cost: 400,
  },
];

export function DashboardView({
  state,
  deadlines,
  onOpenModal,
  onToggleMission,
  onDeleteMission,
  onRedeemReward,
}: DashboardViewProps) {
  const totalAtas = state.atas.reduce((acc, a) => acc + Number(a.valorTotal || 0), 0);
  const ativosEmp = state.empenhos.filter((e) => e.status !== 'Pago');
  const totalEmp = ativosEmp.reduce((acc, e) => acc + Number(e.valor || 0), 0);
  const totalRec = state.contratos.reduce((acc, c) => acc + Number(c.valorMensal || 0), 0);
  const urgentCount = deadlines.filter((d) => d.days <= 7 && d.days >= 0).length;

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

      {/* Main 2-column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {/* Daily Missions */}
        <div className="lg:col-span-2 bg-[#121215] border border-zinc-800/90 rounded-xl flex flex-col">
          <div className="px-6 py-4 border-b border-zinc-800/80 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Target className="w-4 h-4 text-orange-400 shrink-0" />
              <div>
                <h2 className="text-base font-bold text-zinc-50">
                  Missões Diárias do Escritório
                </h2>
                <p className="text-xs text-zinc-400">
                  Conclua tarefas operacionais para acumular XP e PrintCoins
                </p>
              </div>
            </div>
            <button
              onClick={() => onOpenModal('missao')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-xs font-semibold text-zinc-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Nova Missão
            </button>
          </div>

          <div className="divide-y divide-zinc-800/70 flex-1">
            {state.missions.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm text-zinc-400">
                  Nenhuma missão cadastrada para hoje.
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
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-semibold truncate ${
                          m.done ? 'line-through text-zinc-500' : 'text-zinc-100'
                        }`}
                      >
                        {m.title}
                      </p>
                      <div className="flex items-center gap-2 text-xs text-zinc-400 mt-0.5 font-mono-num">
                        <span className="text-orange-400">+{m.xp} XP</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-300">+{m.coins} PrintCoins</span>
                      </div>
                    </div>
                  </label>

                  <button
                    onClick={() => onDeleteMission(m.id)}
                    className="p-2 text-zinc-500 hover:text-rose-400 transition-colors rounded-lg hover:bg-zinc-800/60 cursor-pointer"
                    title="Remover missão"
                    aria-label="Remover missão"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Rewards Store */}
        <div className="bg-[#121215] border border-zinc-800/90 rounded-xl flex flex-col">
          <div className="px-6 py-4 border-b border-zinc-800/80 flex items-center gap-2.5">
            <Gift className="w-4 h-4 text-orange-400 shrink-0" />
            <div>
              <h2 className="text-base font-bold text-zinc-50">
                Lojinha de Recompensas
              </h2>
              <p className="text-xs text-zinc-400">
                Troque PrintCoins por pausas e benefícios
              </p>
            </div>
          </div>

          <div className="divide-y divide-zinc-800/70 flex-1">
            {REWARDS.map((reward) => {
              const canAfford = state.coins >= reward.cost;
              return (
                <div
                  key={reward.name}
                  className="px-6 py-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-zinc-100">
                      {reward.name}
                    </p>
                    <p className="text-xs text-zinc-400 mt-0.5">{reward.desc}</p>
                  </div>
                  <button
                    onClick={() => onRedeemReward(reward.name, reward.cost)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold font-mono-num transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      canAfford
                        ? 'bg-orange-500/15 hover:bg-orange-500/25 text-orange-300 border border-orange-500/35'
                        : 'bg-zinc-900 text-zinc-400 border border-zinc-800 hover:border-zinc-700'
                    }`}
                  >
                    <Coins className="w-3.5 h-3.5 text-amber-400" />
                    {reward.cost}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
