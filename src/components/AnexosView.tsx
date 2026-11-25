import { useState } from 'react';
import { FileCheck2, Paperclip, Plus, Trash2 } from 'lucide-react';
import { AppState, EMPRESAS, EmpresaId } from '../types';
import { daysUntil } from '../utils';
import {
  EmpresaBadge,
  EmpresaFilterTabs,
  EmpresaFilterValue,
} from './EmpresaFilterTabs';

interface AnexosViewProps {
  state: AppState;
  onOpenModal: (type: 'anexo', defaultEmpresa?: EmpresaId) => void;
  onDeleteAnexo: (id: number) => void;
}

export function AnexosView({
  state,
  onOpenModal,
  onDeleteAnexo,
}: AnexosViewProps) {
  const [empresaFilter, setEmpresaFilter] =
    useState<EmpresaFilterValue>('ALL');

  const filteredAnexos =
    empresaFilter === 'ALL'
      ? state.anexos
      : state.anexos.filter((d) => d.empresa === empresaFilter);

  const selectedEmpresaMeta =
    empresaFilter === 'ALL'
      ? null
      : EMPRESAS.find((e) => e.id === empresaFilter) || null;

  const defaultEmpresa =
    empresaFilter === 'ALL' ? undefined : empresaFilter;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-zinc-50">
            Cofre de Anexos, Certidões (CNDs) & Atestados
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Organize documentos e certidões separados por CNPJ com monitoramento automático de vencimento.
          </p>
        </div>

        <button
          onClick={() => onOpenModal('anexo', defaultEmpresa)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-xs font-semibold text-zinc-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Cadastrar Documento / CND
        </button>
      </div>

      <EmpresaFilterTabs
        value={empresaFilter}
        onChange={setEmpresaFilter}
        items={state.anexos}
        showFullNames
      />

      {filteredAnexos.length === 0 ? (
        <div className="bg-[#121215] border border-zinc-800/90 rounded-xl px-6 py-14 text-center">
          <p className="text-sm text-zinc-400">
            {selectedEmpresaMeta
              ? `Nenhum documento ou CND cadastrado para ${selectedEmpresaMeta.fullName}.`
              : 'Nenhum documento ou CND cadastrado no cofre.'}
          </p>
          <button
            onClick={() => onOpenModal('anexo', defaultEmpresa)}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-xs font-semibold text-zinc-950 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Adicionar Documento{selectedEmpresaMeta ? ` (${selectedEmpresaMeta.shortName})` : ''}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredAnexos.map((d) => {
            const left = daysUntil(d.validade);
            const statusColor =
              left < 0
                ? 'text-rose-400'
                : left <= 15
                ? 'text-amber-300'
                : 'text-emerald-400';

            return (
              <div
                key={d.id}
                className="bg-[#121215] border border-zinc-800/90 hover:border-zinc-700 rounded-xl p-5 flex flex-col justify-between transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-orange-400 font-semibold">
                      <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{d.categoria}</span>
                      <EmpresaBadge empresa={d.empresa} />
                    </div>
                    <button
                      onClick={() => onDeleteAnexo(d.id)}
                      className="p-1 text-zinc-500 hover:text-rose-400 transition-colors cursor-pointer shrink-0"
                      title="Excluir documento"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <h4 className="text-sm font-bold text-zinc-50 mt-2.5">
                    {d.nome}
                  </h4>

                  <div className="flex items-center gap-1.5 text-xs text-zinc-400 mt-1.5">
                    <Paperclip className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                    <span className="truncate">
                      {d.link || 'Arquivo vinculado'}
                    </span>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-zinc-800/80 flex items-center justify-between text-xs font-mono-num">
                  <span className="text-zinc-400">
                    Validade: {d.validade || 'Indeterminada'}
                  </span>
                  <span className={`font-bold ${statusColor}`}>
                    {d.validade
                      ? left < 0
                        ? 'VENCIDA'
                        : `${left} dias`
                      : 'Vigente'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
