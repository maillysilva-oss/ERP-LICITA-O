import { FormEvent, useState } from 'react';
import {
  ArrowDownToLine,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FilePlus2,
  Lock,
  PackageCheck,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { AppState, AtaAditivo, AtaARP, EmpresaId } from '../types';
import { formatBRL, getAtaItemConsumedQty, inferUFFromText } from '../utils';
import {
  EmpresaBadge,
  EmpresaFilterTabs,
  EmpresaFilterValue,
} from './EmpresaFilterTabs';

type AtaInnerTab = 'itens' | 'aditivos';

interface AtasViewProps {
  state: AppState;
  onOpenModal: (
    type: 'ata',
    editId?: number,
    defaultEmpresa?: EmpresaId
  ) => void;
  onBaixaEmpenho: (ata: AtaARP) => void;
  onDeleteAta: (id: number) => void;
  onSaveAditivos: (
    ataId: number,
    nextAditivos: AtaAditivo[],
    updates?: { vigenca?: string; valorTotal?: number }
  ) => void;
}

const ADITIVO_TIPOS = [
  'Prazo',
  'Valor / Acréscimo',
  'Prazo e Valor',
  'Reajuste / Outro',
];

function getAditivoBadgeCls(tipo: string): string {
  if (tipo.includes('Prazo') && tipo.includes('Valor')) {
    return 'bg-orange-500/15 text-orange-300 border-orange-500/30';
  }
  if (tipo.includes('Valor')) {
    return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
  }
  if (tipo.includes('Prazo')) {
    return 'bg-sky-500/15 text-sky-300 border-sky-500/30';
  }
  return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
}

export function AtasView({
  state,
  onOpenModal,
  onBaixaEmpenho,
  onDeleteAta,
  onSaveAditivos,
}: AtasViewProps) {
  const [empresaFilter, setEmpresaFilter] =
    useState<EmpresaFilterValue>('ALL');
  const [openTabByAta, setOpenTabByAta] = useState<
    Record<number, AtaInnerTab | null>
  >({});

  const [addingAtaId, setAddingAtaId] = useState<number | null>(null);
  const [aditivoNumero, setAditivoNumero] = useState('');
  const [aditivoTipo, setAditivoTipo] = useState('Prazo');
  const [aditivoData, setAditivoData] = useState('');
  const [aditivoNovaVigencia, setAditivoNovaVigencia] = useState('');
  const [aditivoValor, setAditivoValor] = useState('');
  const [aditivoObs, setAditivoObs] = useState('');
  const [applyChangesToAta, setApplyChangesToAta] = useState(true);

  const filteredAtas =
    empresaFilter === 'ALL'
      ? state.atas
      : state.atas.filter((a) => a.empresa === empresaFilter);

  const defaultEmpresa =
    empresaFilter === 'ALL' ? undefined : empresaFilter;

  const com = filteredAtas.filter((a) => a.adesao === 'COM');
  const sem = filteredAtas.filter((a) => a.adesao === 'SEM');

  const toggleInnerTab = (ataId: number, tab: AtaInnerTab) => {
    setOpenTabByAta((prev) => ({
      ...prev,
      [ataId]: prev[ataId] === tab ? null : tab,
    }));
  };

  const openAddAditivoForm = (ata: AtaARP) => {
    const count = (ata.aditivos || []).length;
    setOpenTabByAta((prev) => ({ ...prev, [ata.id]: 'aditivos' }));
    setAddingAtaId(ata.id);
    setAditivoNumero(`${count + 1}º Termo Aditivo`);
    setAditivoTipo('Prazo');
    setAditivoData(new Date().toISOString().slice(0, 10));
    setAditivoNovaVigencia('');
    setAditivoValor('');
    setAditivoObs('');
    setApplyChangesToAta(true);
  };

  const handleSaveNewAditivo = (e: FormEvent, ata: AtaARP) => {
    e.preventDefault();
    const num = aditivoNumero.trim();
    if (!num) return;

    const parsedValor = Math.max(0, Number(aditivoValor || 0));
    const novaVig = aditivoNovaVigencia.trim();

    const newAditivo: AtaAditivo = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      numero: num,
      tipo: aditivoTipo || 'Prazo',
      dataAssinatura: aditivoData.trim(),
      novaVigencia: novaVig,
      valorAditivo: parsedValor,
      observacao: aditivoObs.trim(),
    };

    const nextAditivos = [...(ata.aditivos || []), newAditivo];
    const updates: { vigenca?: string; valorTotal?: number } = {};
    if (applyChangesToAta) {
      if (novaVig) updates.vigenca = novaVig;
      if (parsedValor > 0) {
        updates.valorTotal = Number(ata.valorTotal || 0) + parsedValor;
      }
    }

    onSaveAditivos(
      ata.id,
      nextAditivos,
      Object.keys(updates).length > 0 ? updates : undefined
    );
    setAddingAtaId(null);
  };

  const handleDeleteAditivo = (ata: AtaARP, aditivoId: number) => {
    const nextAditivos = (ata.aditivos || []).filter(
      (ad) => ad.id !== aditivoId
    );
    onSaveAditivos(ata.id, nextAditivos);
  };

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
    const aditivos = a.aditivos || [];
    const activeInnerTab = openTabByAta[a.id] ?? null;
    const isAddingHere = addingAtaId === a.id;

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

        {/* Minimizable Tabs inside the Ata card: Itens da Ata & Termos Aditivos */}
        <div className="mt-3 pt-2.5 border-t border-zinc-800/70">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => toggleInnerTab(a.id, 'itens')}
              aria-expanded={activeInnerTab === 'itens'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                activeInnerTab === 'itens'
                  ? 'bg-orange-500/15 border-orange-500/40 text-orange-300'
                  : 'bg-zinc-950/70 hover:bg-zinc-900 border-zinc-800 text-zinc-300'
              }`}
            >
              {activeInnerTab === 'itens' ? (
                <ChevronDown className="w-3.5 h-3.5 text-orange-400" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
              )}
              <PackageCheck className="w-3.5 h-3.5 text-orange-400" />
              <span>Itens da Ata ({itens.length})</span>
            </button>

            <button
              type="button"
              onClick={() => toggleInnerTab(a.id, 'aditivos')}
              aria-expanded={activeInnerTab === 'aditivos'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                activeInnerTab === 'aditivos'
                  ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                  : 'bg-zinc-950/70 hover:bg-zinc-900 border-zinc-800 text-zinc-300'
              }`}
            >
              {activeInnerTab === 'aditivos' ? (
                <ChevronDown className="w-3.5 h-3.5 text-sky-400" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
              )}
              <FilePlus2 className="w-3.5 h-3.5 text-sky-400" />
              <span>Termos Aditivos ({aditivos.length})</span>
            </button>
          </div>

          {/* Expanded Panel: Itens da Ata */}
          {activeInnerTab === 'itens' && (
            <div className="mt-2.5 space-y-1.5">
              {itens.length === 0 ? (
                <div className="rounded-lg bg-zinc-950/60 border border-zinc-800/70 px-3 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
                  <span>Nenhum item cadastrado nesta ata ainda.</span>
                  <button
                    type="button"
                    onClick={() => onOpenModal('ata', a.id)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-orange-400 hover:text-orange-300 cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    Editar Ata e Adicionar Itens
                  </button>
                </div>
              ) : (
                itens.map((item) => {
                  const baixado = getAtaItemConsumedQty(
                    a.id,
                    item.id,
                    state.empenhos
                  );
                  const totalQtd = Number(item.quantidade || 0);
                  const restante = Math.max(0, totalQtd - baixado);
                  const pct =
                    totalQtd > 0
                      ? Math.min(100, (baixado / totalQtd) * 100)
                      : 0;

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
                })
              )}
            </div>
          )}

          {/* Expanded Panel: Termos Aditivos do Órgão */}
          {activeInnerTab === 'aditivos' && (
            <div className="mt-2.5 rounded-lg bg-zinc-950/70 border border-zinc-800/80 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                  Termos Aditivos do Órgão ({aditivos.length})
                </span>
                {!isAddingHere && (
                  <button
                    type="button"
                    onClick={() => openAddAditivoForm(a)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-[11px] font-semibold text-sky-300 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    Adicionar Termo Aditivo
                  </button>
                )}
              </div>

              {isAddingHere && (
                <form
                  onSubmit={(e) => handleSaveNewAditivo(e, a)}
                  className="rounded-lg bg-zinc-900/90 border border-sky-500/35 p-3 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-sky-300">
                      Registrar Termo Aditivo do Órgão
                    </span>
                    <button
                      type="button"
                      onClick={() => setAddingAtaId(null)}
                      className="text-zinc-500 hover:text-zinc-200 cursor-pointer"
                      aria-label="Cancelar"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-semibold text-zinc-400 block">
                        Nº do Termo Aditivo
                      </label>
                      <input
                        type="text"
                        required
                        value={aditivoNumero}
                        onChange={(e) => setAditivoNumero(e.target.value)}
                        placeholder="Ex: 1º Termo Aditivo"
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-2.5 py-1.5 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-sky-500 mt-0.5"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-zinc-400 block">
                        Tipo do Aditivo
                      </label>
                      <select
                        value={aditivoTipo}
                        onChange={(e) => setAditivoTipo(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-sky-500 mt-0.5"
                      >
                        {ADITIVO_TIPOS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="text-[10px] font-semibold text-zinc-400 block">
                        Data Assinatura
                      </label>
                      <input
                        type="date"
                        value={aditivoData}
                        onChange={(e) => setAditivoData(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-2.5 py-1.5 text-xs font-mono-num text-zinc-100 focus:outline-none focus:border-sky-500 mt-0.5"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-zinc-400 block">
                        Nova Vigência (se houver)
                      </label>
                      <input
                        type="date"
                        value={aditivoNovaVigencia}
                        onChange={(e) => setAditivoNovaVigencia(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-2.5 py-1.5 text-xs font-mono-num text-zinc-100 focus:outline-none focus:border-sky-500 mt-0.5"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-zinc-400 block">
                        Valor Acrescido (R$)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={aditivoValor}
                        onChange={(e) => setAditivoValor(e.target.value)}
                        placeholder="0.00"
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-2.5 py-1.5 text-xs font-mono-num text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-sky-500 mt-0.5"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold text-zinc-400 block">
                      Objeto / Observação do Órgão
                    </label>
                    <input
                      type="text"
                      value={aditivoObs}
                      onChange={(e) => setAditivoObs(e.target.value)}
                      placeholder="Ex: Prorrogação de vigência por +12 meses ou acréscimo de 25%..."
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-2.5 py-1.5 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-sky-500 mt-0.5"
                    />
                  </div>

                  {(aditivoNovaVigencia || Number(aditivoValor || 0) > 0) && (
                    <label className="flex items-center gap-2 text-[11px] text-zinc-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={applyChangesToAta}
                        onChange={(e) =>
                          setApplyChangesToAta(e.target.checked)
                        }
                        className="accent-sky-500 w-3.5 h-3.5 rounded cursor-pointer"
                      />
                      <span>
                        Atualizar vigência / somar acréscimo ao Valor da Ata automaticamente
                      </span>
                    </label>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setAddingAtaId(null)}
                      className="px-2.5 py-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-zinc-200 cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-md bg-sky-500 hover:bg-sky-400 text-xs font-bold text-zinc-950 cursor-pointer"
                    >
                      Salvar Termo Aditivo
                    </button>
                  </div>
                </form>
              )}

              {aditivos.length === 0 && !isAddingHere ? (
                <p className="text-[11px] text-zinc-500 py-1">
                  Nenhum termo aditivo registrado para esta ata ainda.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {aditivos.map((ad) => (
                    <div
                      key={ad.id}
                      className="rounded-md bg-zinc-900/70 border border-zinc-800/80 px-3 py-2 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="font-bold text-zinc-100">
                            {ad.numero}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${getAditivoBadgeCls(
                              ad.tipo
                            )}`}
                          >
                            {ad.tipo}
                          </span>
                          {ad.dataAssinatura && (
                            <span className="text-[11px] font-mono-num text-zinc-400">
                              Assinatura: {ad.dataAssinatura}
                            </span>
                          )}
                        </div>
                        {(ad.novaVigencia || ad.valorAditivo > 0) && (
                          <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono-num">
                            {ad.novaVigencia && (
                              <span className="text-sky-300">
                                Nova vigência: <strong>{ad.novaVigencia}</strong>
                              </span>
                            )}
                            {ad.valorAditivo > 0 && (
                              <span className="text-emerald-400">
                                Acréscimo: <strong>+{formatBRL(ad.valorAditivo)}</strong>
                              </span>
                            )}
                          </div>
                        )}
                        {ad.observacao && (
                          <p className="text-[11px] text-zinc-400 leading-relaxed">
                            {ad.observacao}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteAditivo(a, ad.id)}
                        className="p-1 text-zinc-500 hover:text-rose-400 transition-colors shrink-0 cursor-pointer"
                        title="Remover termo aditivo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="mt-3 pt-2.5 border-t border-zinc-800/70 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num">
          <span className="text-zinc-300">
            Valor Ata:{' '}
            <strong className="text-zinc-50">{formatBRL(a.valorTotal)}</strong>
            {' · '}
            Saldo:{' '}
            <strong className="text-emerald-400">{formatBRL(saldoAta)}</strong>
          </span>
          {a.adesao === 'COM' ? (
            <span className="text-emerald-400">
              Saldo Carona (2x):{' '}
              <strong>{formatBRL(a.saldoCarona || a.valorTotal * 2)}</strong>
            </span>
          ) : (
            <span className="text-zinc-400 font-sans">
              Uso exclusivo do órgão
            </span>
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
            Clique em Itens da Ata ou Termos Aditivos dentro de cada ata para expandir detalhes, acompanhar saldos e registrar aditivos do órgão.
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
