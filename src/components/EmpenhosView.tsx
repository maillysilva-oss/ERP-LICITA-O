import { useState } from 'react';
import { ArrowRight, CheckCircle2, Paperclip, Pencil, Plus, Trash2 } from 'lucide-react';
import { AppState, EMPENHO_STEPS, EmpresaId } from '../types';
import { formatBRL } from '../utils';
import {
  EmpresaBadge,
  EmpresaFilterTabs,
  EmpresaFilterValue,
} from './EmpresaFilterTabs';

interface EmpenhosViewProps {
  state: AppState;
  onOpenModal: (
    type: 'empenho',
    editId?: number,
    defaultEmpresa?: EmpresaId
  ) => void;
  onDeleteEmpenho: (id: number) => void;
  onAdvanceEmpenho: (id: number) => void;
  onDownloadAttachment: (
    collection: 'empenhos',
    itemId: number,
    attIdx: number
  ) => void;
}

export function EmpenhosView({
  state,
  onOpenModal,
  onDeleteEmpenho,
  onAdvanceEmpenho,
  onDownloadAttachment,
}: EmpenhosViewProps) {
  const [empresaFilter, setEmpresaFilter] =
    useState<EmpresaFilterValue>('ALL');

  const filteredEmpenhos =
    empresaFilter === 'ALL'
      ? state.empenhos
      : state.empenhos.filter((e) => e.empresa === empresaFilter);

  const defaultEmpresa =
    empresaFilter === 'ALL' ? undefined : empresaFilter;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-zinc-50">
            Esteira de Empenhos & Dispensas
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Vincule às suas Atas cadastradas, anexe a Nota de Empenho e acompanhe o fluxo até &ldquo;Pago&rdquo;.
          </p>
        </div>

        <button
          onClick={() => onOpenModal('empenho', undefined, defaultEmpresa)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-xs font-semibold text-zinc-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Novo Empenho / Dispensa
        </button>
      </div>

      <EmpresaFilterTabs
        value={empresaFilter}
        onChange={setEmpresaFilter}
        items={state.empenhos}
      />

      {filteredEmpenhos.length === 0 ? (
        <div className="bg-[#121215] border border-zinc-800/90 rounded-xl px-6 py-14 text-center">
          <p className="text-sm text-zinc-400">
            Nenhum empenho ou dispensa cadastrado para este filtro.
          </p>
          <button
            onClick={() => onOpenModal('empenho', undefined, defaultEmpresa)}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-xs font-semibold text-zinc-950 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Registrar Processo
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredEmpenhos.map((e) => {
            const isPaid = e.status === 'Pago';
            const stepIndex = Math.max(0, EMPENHO_STEPS.indexOf(e.status));
            const linkedAta = state.atas.find(
              (a) => String(a.id) === String(e.ataId)
            );
            const atts = e.attachments || [];

            return (
              <div
                key={e.id}
                className="bg-[#121215] border border-zinc-800/90 hover:border-zinc-700 rounded-xl p-5 flex flex-col justify-between transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`font-semibold ${
                          e.tipo === 'Dispensa'
                            ? 'text-orange-400'
                            : 'text-sky-400'
                        }`}
                      >
                        {e.tipo}
                      </span>
                      {linkedAta && (
                        <>
                          <span className="text-zinc-600" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono-num text-zinc-300">
                            {linkedAta.numero}
                          </span>
                        </>
                      )}
                      <EmpresaBadge empresa={e.empresa} />
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {!isPaid && (
                        <button
                          onClick={() => onOpenModal('empenho', e.id)}
                          className="p-1.5 text-zinc-500 hover:text-orange-300 transition-colors cursor-pointer"
                          title="Editar empenho e anexos"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        onClick={() => onDeleteEmpenho(e.id)}
                        className="p-1.5 text-zinc-500 hover:text-rose-400 transition-colors cursor-pointer"
                        title="Excluir"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <h4 className="text-base font-bold text-zinc-50 mt-2 font-mono-num">
                    {e.numero}
                  </h4>
                  <p className="text-xs text-zinc-400 mt-0.5">{e.orgao}</p>

                  <p className="text-xl font-bold text-emerald-400 mt-3 font-mono-num">
                    {formatBRL(e.valor)}
                  </p>

                  <p className="text-xs text-zinc-400 mt-1 font-mono-num">
                    Prazo entrega: <span className="text-zinc-200">{e.prazo || 'N/D'}</span>
                  </p>

                  {e.itensBaixa && e.itensBaixa.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-zinc-800/70 space-y-1">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                        Baixa na Ata ({e.itensBaixa.length}{' '}
                        {e.itensBaixa.length === 1 ? 'item' : 'itens'})
                      </p>
                      {e.itensBaixa.map((b, idx) => (
                        <div
                          key={`${b.ataItemId}-${idx}`}
                          className="flex items-center justify-between gap-2 text-[11px]"
                        >
                          <span className="text-zinc-300 truncate">
                            <strong className="font-mono-num text-orange-300">
                              {b.quantidade} {b.unidade}
                            </strong>{' '}
                            · {b.descricao}
                          </span>
                          <span className="font-mono-num text-zinc-400 shrink-0">
                            {formatBRL(b.quantidade * b.valorUnitario)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* 5-step subtle progress bar */}
                  <div className="mt-4 flex items-center gap-1" title={`Etapa ${stepIndex + 1} de ${EMPENHO_STEPS.length}: ${e.status}`}>
                    {EMPENHO_STEPS.map((step, idx) => (
                      <div
                        key={step}
                        className={`h-1 flex-1 rounded-full ${
                          idx <= stepIndex
                            ? isPaid
                              ? 'bg-emerald-500'
                              : 'bg-orange-500'
                            : 'bg-zinc-800'
                        }`}
                      />
                    ))}
                  </div>

                  {atts.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {atts.map((a, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => onDownloadAttachment('empenhos', e.id, idx)}
                          className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 truncate max-w-full cursor-pointer transition-colors"
                          title={`Baixar / Abrir ${a.name}`}
                        >
                          <Paperclip className="w-3 h-3 text-orange-400 shrink-0" />
                          <span className="truncate">{a.name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-semibold ${
                      isPaid ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {e.status}
                  </span>

                  {!isPaid ? (
                    <button
                      onClick={() => onAdvanceEmpenho(e.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-orange-500 hover:text-zinc-950 text-xs font-semibold text-zinc-100 transition-colors cursor-pointer"
                    >
                      Avançar Etapa
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Concluído
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
