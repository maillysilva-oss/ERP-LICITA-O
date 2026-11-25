import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { DeadlineEntry, TabId } from '../types';

interface AgendaViewProps {
  deadlines: DeadlineEntry[];
  onOpenModal: (type: 'agenda') => void;
  onDeleteAgendaItem: (id: number) => void;
  onNavigateTab: (tab: TabId) => void;
}

export function AgendaView({
  deadlines,
  onOpenModal,
  onDeleteAgendaItem,
  onNavigateTab,
}: AgendaViewProps) {
  const [calDate, setCalDate] = useState(() => new Date());

  const year = calDate.getFullYear();
  const month = calDate.getMonth();
  const monthName = calDate.toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric',
  });

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayStr = new Date().toISOString().split('T')[0];

  const changeMonth = (delta: number) => {
    setCalDate((prev) => {
      const next = new Date(prev);
      next.setMonth(next.getMonth() + delta);
      return next;
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-zinc-50">
            Agenda Inteligente & Radar de Prazos
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Sessões de disputa, impugnações, entregas de empenho e vencimentos unificados.
          </p>
        </div>

        <button
          onClick={() => onOpenModal('agenda')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-xs font-semibold text-zinc-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Agendar Prazo / Sessão
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {/* Calendar */}
        <div className="lg:col-span-2 bg-[#121215] border border-zinc-800/90 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <button
              onClick={() => changeMonth(-1)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-200 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Anterior
            </button>
            <h3 className="text-sm font-bold text-zinc-100 capitalize">
              {monthName}
            </h3>
            <button
              onClick={() => changeMonth(1)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-200 transition-colors cursor-pointer"
            >
              Próximo
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-zinc-500 mb-2">
            <div>Dom</div>
            <div>Seg</div>
            <div>Ter</div>
            <div>Qua</div>
            <div>Qui</div>
            <div>Sex</div>
            <div>Sáb</div>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: firstDay }).map((_, idx) => (
              <div
                key={`empty-${idx}`}
                className="h-20 rounded-lg bg-zinc-950/50 border border-zinc-900"
              />
            ))}

            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const dStr = `${year}-${String(month + 1).padStart(
                2,
                '0'
              )}-${String(day).padStart(2, '0')}`;
              const dayEvents = deadlines.filter((ev) => ev.date === dStr);
              const isToday = dStr === todayStr;

              return (
                <div
                  key={dStr}
                  className={`h-20 rounded-lg p-1.5 border flex flex-col justify-between overflow-hidden ${
                    isToday
                      ? 'border-orange-500 bg-orange-500/10'
                      : 'border-zinc-800/80 bg-zinc-900/40'
                  }`}
                >
                  <span
                    className={`text-xs font-bold font-mono-num ${
                      isToday ? 'text-orange-400' : 'text-zinc-300'
                    }`}
                  >
                    {day}
                  </span>
                  <div className="space-y-0.5 overflow-y-auto">
                    {dayEvents.slice(0, 2).map((ev, eIdx) => (
                      <div
                        key={eIdx}
                        title={ev.title}
                        className="text-[10px] truncate px-1.5 py-0.5 rounded bg-orange-500/15 text-orange-200 font-medium"
                      >
                        {ev.title}
                      </div>
                    ))}
                    {dayEvents.length > 2 && (
                      <div className="text-[10px] text-amber-300 font-semibold font-mono-num">
                        +{dayEvents.length - 2}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Critical Deadlines Timeline */}
        <div className="bg-[#121215] border border-zinc-800/90 rounded-xl flex flex-col">
          <div className="px-5 py-4 border-b border-zinc-800/80">
            <h3 className="text-sm font-bold text-zinc-50">
              Próximos Prazos Críticos
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Integra agenda manual + Atas, Empenhos, Kanban e CNDs
            </p>
          </div>

          <div className="divide-y divide-zinc-800/70 overflow-y-auto max-h-[460px] flex-1">
            {deadlines.length === 0 ? (
              <div className="px-5 py-12 text-center text-xs text-zinc-500">
                Nenhum prazo agendado no momento.
              </div>
            ) : (
              deadlines.map((ev, idx) => {
                const statusColor =
                  ev.days < 0
                    ? 'text-rose-400'
                    : ev.days <= 3
                    ? 'text-amber-300'
                    : 'text-emerald-400';
                const dayText =
                  ev.days < 0
                    ? `Atrasado ${Math.abs(ev.days)}d`
                    : ev.days === 0
                    ? 'HOJE'
                    : `Em ${ev.days}d`;

                const targetTab: TabId | undefined =
                  ev.targetTab && ev.targetTab !== 'agenda'
                    ? ev.targetTab
                    : undefined;

                return (
                  <div
                    key={`${ev.title}-${ev.date}-${idx}`}
                    onClick={() => {
                      if (targetTab) onNavigateTab(targetTab);
                    }}
                    className={`px-5 py-3.5 flex items-start justify-between gap-3 hover:bg-zinc-900/60 transition-colors ${
                      targetTab ? 'cursor-pointer group' : ''
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-[11px] font-mono-num">
                        <span className={`font-bold ${statusColor}`}>
                          {dayText}
                        </span>
                        <span className="text-zinc-600" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-zinc-400">
                          {ev.date} {ev.time}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-zinc-100 group-hover:text-orange-300 transition-colors mt-1 leading-snug">
                        {ev.title}
                      </p>
                      <span className="text-[11px] text-zinc-400 mt-0.5 inline-flex items-center gap-1">
                        {ev.type}
                        {targetTab && (
                          <ChevronRight className="w-3 h-3 text-zinc-500 group-hover:text-orange-400 transition-colors" />
                        )}
                      </span>
                    </div>

                    {ev.source === 'agenda' && ev.id && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteAgendaItem(ev.id!);
                        }}
                        className="p-1.5 text-zinc-500 hover:text-rose-400 transition-colors cursor-pointer shrink-0"
                        title="Remover evento"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
