import { useState } from 'react';
import {
  ArrowDownToLine,
  CheckCircle2,
  Lock,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { AppState, AtaARP, EmpresaId } from '../types';
import { formatBRL, getAtaItemConsumedQty, inferUFFromText } from '../utils';
import {
  EmpresaBadge,
  EmpresaFilterTabs,
  EmpresaFilterValue,
} from './EmpresaFilterTabs';

interface AtasViewProps {
  state: AppState;
  onOpenModal: (
    type: 'ata',
    editId?: number,
    defaultEmpresa?: EmpresaId
  ) => void;
  onBaixaEmpenho: (ata: AtaARP) => void;
  onDeleteAta: (id: number) => void;
}

export function AtasView({
  state,
  onOpenModal,
  onBaixaEmpenho,
  onDeleteAta,
}: AtasViewProps) {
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
    const saldoAta = Math.max(0, Number(a.valorTotal || 0) - totalEmpenhado);
    const itens = a.itens || [];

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

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onBaixaEmpenho(a)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/35 text-[11px] font-semibold text-orange-300 transition-colors whitespace-nowrap cursor-pointer"
              title="Lançar Empenho e dar baixa nos itens desta Ata"
            >
              <ArrowDownToLine className="w-3 h-3" />
              Dar Baixa
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('ata', a.id)}
              className="p-1.5 text-zinc-500 hover:text-orange-300 transition-colors cursor-pointer"
              title="Editar Ata e Itens"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteAta(a.id)}
              className="p-1.5 text-zinc-500 hover:text-rose-400 transition-colors cursor-pointer"
              title="Excluir Ata"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Registered ARP Items & Balances */}
        {itens.length > 0 && (
          <div className="mt-3 pt-2.5 border-t border-zinc-800/70 space-y-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              Itens da Ata ({itens.length})
            </p>
            <div className="space-y-1.5">
              {itens.map((item) => {
                const baixado = getAtaItemConsumedQty(
                  a.id,
                  item.id,
                  state.empenhos
                );
                const totalQtd = Number(item.quantidade || 0);
                const restante = Math.max(0, totalQtd - baixado);
                const pct =
                  totalQtd > 0 ? Math.min(100, (baixado / totalQtd) * 100) : 0;

                return (
                  <div
                    key={item.id}
                    className="rounded-lg bg-zinc-950/60 border border-zinc-800/70 px-3 py-2 space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-zinc-200 truncate flex-1 min-w-[160px]">
                        {item.descricao}
                      </span>
                      <span className="font-mono-num text-[11px] text-zinc-400 shrink-0">
                        Unit: {formatBRL(item.valorUnitario)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num">
                      <span className="text-zinc-400">
                        Baixado:{' '}
                        <strong className="text-zinc-200">
                          {baixado} / {totalQtd}
                        </strong>{' '}
                        {item.unidade}
                      </span>
                      <span
                        className={
                          restante > 0
                            ? 'text-emerald-400 font-semibold'
                            : 'text-amber-300 font-semibold'
                        }
                      >
                        Resta: {restante} {item.unidade}
                      </span>
                    </div>
                    <div className="h-1 w-full rounded-full bg-zinc-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          pct >= 100 ? 'bg-amber-400' : 'bg-orange-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-3 pt-2.5 border-t border-zinc-800/70 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num">
          <span className="text-zinc-300">
            Valor Ata: <strong className="text-zinc-50">{formatBRL(a.valorTotal)}</strong>
            {' · '}
            Saldo: <strong className="text-emerald-400">{formatBRL(saldoAta)}</strong>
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
            Cadastre suas Atas com seus respectivos itens e dê baixa das quantidades diretamente pelos Empenhos.
          </p>
        </div>

        <button
          onClick={() => onOpenModal('ata', undefined, defaultEmpresa)}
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
