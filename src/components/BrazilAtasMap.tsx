import { useEffect, useMemo, useState } from 'react';
import brazilMap from '@svg-maps/brazil';
import { MapPin, Plus } from 'lucide-react';
import { AtaARP, BRAZIL_STATES } from '../types';
import { formatBRL, inferUFFromText } from '../utils';

interface BrazilAtasMapProps {
  atas: AtaARP[];
  onOpenModal: (type: 'ata') => void;
}

const UF_COORDS: Record<string, { x: number; y: number }> = {
  AC: { x: 58, y: 224 },
  AL: { x: 584, y: 232 },
  AP: { x: 339, y: 57 },
  AM: { x: 139, y: 141 },
  BA: { x: 500, y: 293 },
  CE: { x: 541, y: 165 },
  DF: { x: 409, y: 330 },
  ES: { x: 519, y: 392 },
  GO: { x: 374, y: 344 },
  MA: { x: 448, y: 171 },
  MT: { x: 282, y: 281 },
  MS: { x: 304, y: 410 },
  MG: { x: 446, y: 376 },
  PA: { x: 335, y: 139 },
  PB: { x: 588, y: 195 },
  PR: { x: 354, y: 477 },
  PE: { x: 554, y: 215 },
  PI: { x: 481, y: 189 },
  RJ: { x: 486, y: 433 },
  RN: { x: 583, y: 174 },
  RS: { x: 318, y: 579 },
  RO: { x: 167, y: 251 },
  RR: { x: 190, y: 52 },
  SC: { x: 358, y: 529 },
  SP: { x: 396, y: 442 },
  SE: { x: 571, y: 249 },
  TO: { x: 402, y: 226 },
};

const STATE_NAME_BY_UF = Object.fromEntries(
  BRAZIL_STATES.map((s) => [s.uf, s.name])
);

interface StateGroup {
  uf: string;
  name: string;
  atas: AtaARP[];
  totalValor: number;
  comAdesao: number;
}

export function BrazilAtasMap({ atas, onOpenModal }: BrazilAtasMapProps) {
  const byState = useMemo(() => {
    const map = new Map<string, StateGroup>();

    atas.forEach((ata) => {
      const uf = (ata.uf || inferUFFromText(ata.orgao) || '').toUpperCase();
      if (!uf || !UF_COORDS[uf]) return;

      const existing = map.get(uf);
      if (existing) {
        existing.atas.push(ata);
        existing.totalValor += Number(ata.valorTotal || 0);
        if (ata.adesao === 'COM') existing.comAdesao += 1;
      } else {
        map.set(uf, {
          uf,
          name: STATE_NAME_BY_UF[uf] || uf,
          atas: [ata],
          totalValor: Number(ata.valorTotal || 0),
          comAdesao: ata.adesao === 'COM' ? 1 : 0,
        });
      }
    });

    return map;
  }, [atas]);

  const activeStates = useMemo(
    () =>
      Array.from(byState.values()).sort(
        (a, b) => b.atas.length - a.atas.length || b.totalValor - a.totalValor
      ),
    [byState]
  );

  const [selectedUF, setSelectedUF] = useState<string | null>(null);

  useEffect(() => {
    if (selectedUF && byState.has(selectedUF)) return;
    setSelectedUF(activeStates[0]?.uf ?? null);
  }, [activeStates, byState, selectedUF]);

  const selectedGroup = selectedUF ? byState.get(selectedUF) || null : null;
  const totalMappedAtas = activeStates.reduce((acc, s) => acc + s.atas.length, 0);

  return (
    <div className="bg-[#121215] border border-zinc-800/90 rounded-xl flex flex-col">
      {/* Header */}
      <div className="px-6 py-4 border-b border-zinc-800/80 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <MapPin className="w-4 h-4 text-orange-400 shrink-0" />
          <div>
            <h2 className="text-base font-bold text-zinc-50">
              Mapa de Atas por Estado
            </h2>
            <p className="text-xs text-zinc-400">
              {activeStates.length > 0
                ? `${activeStates.length} ${
                    activeStates.length === 1 ? 'estado coberto' : 'estados cobertos'
                  } · ${totalMappedAtas} ${
                    totalMappedAtas === 1 ? 'ata mapeada' : 'atas mapeadas'
                  }`
                : 'Marcadores aparecem automaticamente ao cadastrar Atas por UF'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onOpenModal('ata')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-500/15 hover:bg-orange-500/25 border border-orange-500/35 text-xs font-semibold text-orange-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Nova Ata
        </button>
      </div>

      {/* Map + Selected State Panel */}
      <div className="p-5 flex-1 grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
        {/* Brazil Vector Map */}
        <div className="sm:col-span-7 flex flex-col items-center justify-center relative">
          <svg
            viewBox={brazilMap.viewBox}
            className="w-full max-w-[320px] h-auto select-none"
            role="img"
            aria-label="Mapa do Brasil com marcadores de Atas por Estado"
          >
            {/* States */}
            {brazilMap.locations.map((loc: { id: string; name: string; path: string }) => {
              const uf = loc.id.toUpperCase();
              const group = byState.get(uf);
              const isSelected = selectedUF === uf;
              const hasAtas = Boolean(group);

              let fill = 'var(--map-empty-fill)';
              let stroke = 'var(--map-empty-stroke)';
              if (hasAtas) {
                fill = isSelected
                  ? 'rgba(249, 115, 22, 0.34)'
                  : 'rgba(249, 115, 22, 0.18)';
                stroke = isSelected ? '#fb923c' : '#ea580c';
              } else if (isSelected) {
                fill = 'var(--map-selected-fill)';
                stroke = 'var(--map-selected-stroke)';
              }

              return (
                <path
                  key={loc.id}
                  d={loc.path}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isSelected ? '1.8' : '1'}
                  onClick={() => setSelectedUF(uf)}
                  className="transition-colors duration-150 cursor-pointer hover:brightness-110"
                >
                  <title>
                    {loc.name} ({uf})
                    {group
                      ? ` — ${group.atas.length} ata(s) · ${formatBRL(
                          group.totalValor
                        )}`
                      : ' — Nenhuma ata cadastrada'}
                  </title>
                </path>
              );
            })}

            {/* State Markers for States with Atas */}
            {activeStates.map((group) => {
              const coords = UF_COORDS[group.uf];
              if (!coords) return null;
              const isSelected = selectedUF === group.uf;
              return (
                <g
                  key={`pin-${group.uf}`}
                  transform={`translate(${coords.x}, ${coords.y})`}
                  onClick={() => setSelectedUF(group.uf)}
                  className="cursor-pointer"
                >
                  {/* Outer pulse ring */}
                  <circle
                    r={isSelected ? 17 : 13}
                    fill="#f97316"
                    fillOpacity={isSelected ? 0.28 : 0.18}
                  />
                  {/* Marker circle */}
                  <circle
                    r={isSelected ? 10.5 : 8.5}
                    fill={isSelected ? '#fb923c' : '#f97316'}
                    stroke="var(--map-pin-stroke)"
                    strokeWidth="2"
                  />
                  {/* Count inside pin */}
                  <text
                    y={3.5}
                    textAnchor="middle"
                    fill="#09090b"
                    fontSize={isSelected ? '10' : '9'}
                    fontWeight="800"
                    className="font-mono-num pointer-events-none"
                  >
                    {group.atas.length}
                  </text>
                  {/* UF Label below pin */}
                  <text
                    y={isSelected ? 21 : 18}
                    textAnchor="middle"
                    fill="var(--map-label-fill)"
                    fontSize="9.5"
                    fontWeight="700"
                    stroke="var(--map-label-stroke)"
                    strokeWidth="2.5"
                    paintOrder="stroke"
                    className="font-mono-num pointer-events-none"
                  >
                    {group.uf}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Selected UF Details */}
        <div className="sm:col-span-5 flex flex-col justify-between h-full space-y-3">
          {selectedGroup ? (
            <div className="bg-zinc-900/70 border border-zinc-800 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="inline-block text-[10px] font-mono-num font-bold px-2 py-0.5 rounded bg-orange-500/15 text-orange-300 border border-orange-500/30">
                    {selectedGroup.uf}
                  </span>
                  <h3 className="text-sm font-bold text-zinc-100 mt-1">
                    {selectedGroup.name}
                  </h3>
                </div>
                <span className="text-xs font-mono-num font-bold text-emerald-400">
                  {formatBRL(selectedGroup.totalValor)}
                </span>
              </div>

              <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                {selectedGroup.atas.map((a) => (
                  <div
                    key={a.id}
                    className="p-2.5 rounded-md bg-[#121215] border border-zinc-800/80 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num font-bold text-orange-400 truncate">
                        {a.numero}
                      </span>
                      <span
                        className={`text-[10px] font-semibold ${
                          a.adesao === 'COM'
                            ? 'text-emerald-400'
                            : 'text-zinc-400'
                        }`}
                      >
                        {a.adesao === 'COM' ? 'Com Carona' : 'Exclusiva'}
                      </span>
                    </div>
                    <p className="text-zinc-300 font-medium truncate mt-0.5">
                      {a.orgao}
                    </p>
                    <p className="text-[11px] font-mono-num text-zinc-400 mt-0.5">
                      {formatBRL(a.valorTotal)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-zinc-900/50 border border-dashed border-zinc-800 rounded-lg p-5 text-center space-y-2">
              <MapPin className="w-5 h-5 text-zinc-500 mx-auto" />
              <p className="text-xs font-semibold text-zinc-300">
                {selectedUF
                  ? `${STATE_NAME_BY_UF[selectedUF] || selectedUF} (${selectedUF}) sem Atas`
                  : 'Nenhuma Ata mapeada ainda'}
              </p>
              <p className="text-[11px] text-zinc-500 leading-relaxed">
                Adicione uma Ata selecionando o Estado (UF) para exibir o marcador no mapa.
              </p>
            </div>
          )}

          {/* Active States Chips */}
          {activeStates.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {activeStates.map((group) => (
                <button
                  key={group.uf}
                  type="button"
                  onClick={() => setSelectedUF(group.uf)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono-num font-semibold border transition-colors cursor-pointer ${
                    selectedUF === group.uf
                      ? 'bg-orange-500 text-zinc-950 border-orange-500'
                      : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-700'
                  }`}
                >
                  <span>{group.uf}</span>
                  <span className="opacity-75">({group.atas.length})</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
