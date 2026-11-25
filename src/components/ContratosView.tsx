import { useState } from 'react';
import { Plus, Printer, Trash2 } from 'lucide-react';
import { AppState, EmpresaId } from '../types';
import { formatBRL } from '../utils';
import {
  EmpresaBadge,
  EmpresaFilterTabs,
  EmpresaFilterValue,
} from './EmpresaFilterTabs';

interface ContratosViewProps {
  state: AppState;
  onOpenModal: (type: 'contrato', defaultEmpresa?: EmpresaId) => void;
  onDeleteContrato: (id: number) => void;
}

export function ContratosView({
  state,
  onOpenModal,
  onDeleteContrato,
}: ContratosViewProps) {
  const [empresaFilter, setEmpresaFilter] =
    useState<EmpresaFilterValue>('ALL');

  const filteredContratos =
    empresaFilter === 'ALL'
      ? state.contratos
      : state.contratos.filter((c) => c.empresa === empresaFilter);

  const defaultEmpresa =
    empresaFilter === 'ALL' ? undefined : empresaFilter;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-zinc-50">
            Contratos Ganhos: Comodato & Aluguel
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Controle de equipamentos instalados, franquia de páginas/insumos e faturamento recorrente.
          </p>
        </div>

        <button
          onClick={() => onOpenModal('contrato', defaultEmpresa)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-xs font-semibold text-zinc-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Novo Comodato / Aluguel
        </button>
      </div>

      <EmpresaFilterTabs
        value={empresaFilter}
        onChange={setEmpresaFilter}
        items={state.contratos}
      />

      {filteredContratos.length === 0 ? (
        <div className="bg-[#121215] border border-zinc-800/90 rounded-xl px-6 py-14 text-center">
          <p className="text-sm text-zinc-400">
            Nenhum contrato de comodato ou aluguel cadastrado para este filtro.
          </p>
          <button
            onClick={() => onOpenModal('contrato', defaultEmpresa)}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-xs font-semibold text-zinc-950 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Cadastrar Contrato
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredContratos.map((c) => (
            <div
              key={c.id}
              className="bg-[#121215] border border-zinc-800/90 hover:border-zinc-700 rounded-xl p-5 flex flex-col justify-between transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`font-semibold ${
                        c.tipo === 'Comodato'
                          ? 'text-amber-400'
                          : 'text-orange-400'
                      }`}
                    >
                      {c.tipo}
                    </span>
                    <EmpresaBadge empresa={c.empresa} />
                    <span className="text-zinc-600" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-zinc-400 font-mono-num">
                      Vence: {c.vencimento || 'N/D'}
                    </span>
                  </div>
                  <button
                    onClick={() => onDeleteContrato(c.id)}
                    className="p-1.5 text-zinc-500 hover:text-rose-400 transition-colors cursor-pointer shrink-0"
                    title="Excluir contrato"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <h4 className="text-base font-bold text-zinc-50 mt-2">
                  {c.orgao}
                </h4>

                <div className="mt-2.5 flex items-center gap-2 text-xs text-zinc-300">
                  <Printer className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span>{c.equipamento}</span>
                </div>

                <p className="text-xs text-zinc-400 mt-1.5">
                  Franquia / Insumos:{' '}
                  <strong className="text-zinc-200 font-mono-num">
                    {c.franquia || 'Livre'}
                  </strong>
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-zinc-800/80 flex items-center justify-between text-xs">
                <span className="text-zinc-400">Receita mensal recorrente</span>
                <span className="text-emerald-400 font-bold text-base font-mono-num">
                  {formatBRL(c.valorMensal)}
                  <span className="text-xs font-normal text-zinc-400">/mês</span>
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
