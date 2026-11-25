import { useState } from 'react';
import { CheckCircle2, Lock, Plus, Trash2 } from 'lucide-react';
import { AppState, AtaARP, EmpresaId } from '../types';
import { formatBRL, inferUFFromText } from '../utils';
import {
  EmpresaBadge,
  EmpresaFilterTabs,
  EmpresaFilterValue,
} from './EmpresaFilterTabs';

interface AtasViewProps {
  state: AppState;
  onOpenModal: (type: 'ata', defaultEmpresa?: EmpresaId) => void;
  onDeleteAta: (id: number) => void;
}

export function AtasView({ state, onOpenModal, onDeleteAta }: AtasViewProps) {
  const [empresaFilter, setEmpresaFilter] =
    useState<EmpresaFilterValue>('ALL');

  const filteredAtas =
    empresaFilter === 'ALL'
      ? state.atas
      : state.atas.filter((a) => a.empresa === empresaFilter);

  const defaultEmpresa =
    empresaFilter === 'ALL' ? undefined : empresaFilter;

  const com = filteredAtas.filter((a) => a.adesao === 'COM');
  const sem = filteredAtas.filter((a) => a.adesao === 'SEM');

  const renderAtaRow = (a: AtaARP) => {
    const vinculados = state.empenhos.filter(
      (e) => String(e.ataId) === String(a.id)
    );
    const totalEmpenhado = vinculados.reduce(
      (acc, e) => acc + Number(e.valor || 0),
      0
    );

    const uf = (a.uf || inferUFFromText(a.orgao) || '').toUpperCase();

    return (
      <div
        key={a.id}
        className="px-5 py-4 hover:bg-zinc-900/40 transition-colors"
      >
        <div className="flex justify-between items-start gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono-num font-bold text-orange-400">
                {a.numero}
              </span>
              {uf && (
                <span className="font-mono-num font-bold text-[10px] px-1.5 py-0.5 rounded bg-orange-500/15 text-orange-300 border border-orange-500/30">
                  {uf}
                </span>
              )}
              <EmpresaBadge empresa={a.empresa} />
              <span className="text-zinc-600" aria-hidden="true">
                ·
              </span>
              <span className="text-zinc-400 font-mono-num">
                Vigência: {a.vigenca || 'Não informada'}
              </span>
            </div>
            <h4 className="text-sm font-bold text-zinc-100 mt-1">{a.orgao}</h4>
            <p className="text-xs text-zinc-400 mt-0.5">{a.objeto}</p>
          </div>
          <button
            onClick={() => onDeleteAta(a.id)}
            className="p-1.5 text-zinc-500 hover:text-rose-400 transition-colors cursor-pointer shrink-0"
            title="Excluir Ata"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="mt-3 pt-2.5 border-t border-zinc-800/70 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num">
          <span className="text-zinc-300">
            Valor Ata: <strong className="text-zinc-50">{formatBRL(a.valorTotal)}</strong>
          </span>
          {a.adesao === 'COM' ? (
            <span className="text-emerald-400">
              Saldo Carona (2x):{' '}
              <strong>{formatBRL(a.saldoCarona || a.valorTotal * 2)}</strong>
            </span>
          ) : (
            <span className="text-zinc-400 font-sans">Uso exclusivo do órgão</span>
          )}
          <span className="text-zinc-400">
            {vinculados.length} empenho(s) · {formatBRL(totalEmpenhado)}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-zinc-50">
            Atas de Registro de Preço (ARP)
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Separação entre Atas com Adesão (Carona) e sem Adesão, com acompanhamento de empenhos vinculados.
          </p>
        </div>

        <button
          onClick={() => onOpenModal('ata', defaultEmpresa)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-xs font-semibold text-zinc-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Cadastrar Ata (ARP)
        </button>
      </div>

      <EmpresaFilterTabs
        value={empresaFilter}
        onChange={setEmpresaFilter}
        items={state.atas}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Atas COM Adesao */}
        <div className="bg-[#121215] border border-zinc-800/90 rounded-xl flex flex-col">
          <div className="px-5 py-4 border-b border-zinc-800/80 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-zinc-100">
                Atas COM Adesão (Carona Liberada)
              </h3>
            </div>
            <span className="text-xs font-mono-num font-bold text-emerald-400">
              {com.length}
            </span>
          </div>

          <div className="divide-y divide-zinc-800/70 flex-1">
            {com.length > 0 ? (
              com.map(renderAtaRow)
            ) : (
              <div className="px-5 py-10 text-center text-xs text-zinc-500">
                Nenhuma ata com adesão cadastrada.
              </div>
            )}
          </div>
        </div>

        {/* Atas SEM Adesao */}
        <div className="bg-[#121215] border border-zinc-800/90 rounded-xl flex flex-col">
          <div className="px-5 py-4 border-b border-zinc-800/80 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-orange-400" />
              <h3 className="text-sm font-bold text-zinc-100">
                Atas SEM Adesão (Uso Exclusivo)
              </h3>
            </div>
            <span className="text-xs font-mono-num font-bold text-orange-400">
              {sem.length}
            </span>
          </div>

          <div className="divide-y divide-zinc-800/70 flex-1">
            {sem.length > 0 ? (
              sem.map(renderAtaRow)
            ) : (
              <div className="px-5 py-10 text-center text-xs text-zinc-500">
                Nenhuma ata sem adesão cadastrada.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
