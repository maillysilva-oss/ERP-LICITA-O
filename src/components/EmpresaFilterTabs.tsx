import { Building2 } from 'lucide-react';
import { EMPRESAS, EmpresaId } from '../types';
import { getEmpresaMeta } from '../utils';

export type EmpresaFilterValue = 'ALL' | EmpresaId;

interface EmpresaFilterTabsProps {
  value: EmpresaFilterValue;
  onChange: (next: EmpresaFilterValue) => void;
  items: Array<{ empresa?: EmpresaId }>;
  showFullNames?: boolean;
}

export function EmpresaFilterTabs({
  value,
  onChange,
  items,
  showFullNames = false,
}: EmpresaFilterTabsProps) {
  const counts = EMPRESAS.reduce<Record<EmpresaId, number>>(
    (acc, emp) => {
      acc[emp.id] = items.filter((item) => item.empresa === emp.id).length;
      return acc;
    },
    { print_band: 0, ag_comercio: 0 }
  );

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => onChange('ALL')}
        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
          value === 'ALL'
            ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
            : 'bg-[#121215] hover:bg-zinc-900 border-zinc-800 text-zinc-300'
        }`}
      >
        <Building2 className="w-3.5 h-3.5 shrink-0" />
        <span>Todas as Empresas</span>
        <span
          className={`font-mono-num text-[11px] px-1.5 py-0.5 rounded ${
            value === 'ALL'
              ? 'bg-zinc-900/15 text-zinc-900'
              : 'bg-zinc-800 text-zinc-300'
          }`}
        >
          {items.length}
        </span>
      </button>

      {EMPRESAS.map((emp) => {
        const active = value === emp.id;
        const activeCls =
          emp.id === 'print_band'
            ? 'bg-orange-500 text-zinc-950 border-orange-500'
            : 'bg-sky-500 text-zinc-950 border-sky-500';
        return (
          <button
            key={emp.id}
            type="button"
            onClick={() => onChange(emp.id)}
            title={emp.fullName}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
              active
                ? activeCls
                : 'bg-[#121215] hover:bg-zinc-900 border-zinc-800 text-zinc-300'
            }`}
          >
            <Building2 className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate max-w-[280px] sm:max-w-none">
              {showFullNames ? emp.fullName : emp.shortName}
            </span>
            <span
              className={`font-mono-num text-[11px] px-1.5 py-0.5 rounded ${
                active
                  ? 'bg-zinc-950/15 text-zinc-950'
                  : 'bg-zinc-800 text-zinc-300'
              }`}
            >
              {counts[emp.id]}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function EmpresaBadge({ empresa }: { empresa?: EmpresaId }) {
  const meta = getEmpresaMeta(empresa);
  if (!meta) return null;

  return (
    <span
      title={meta.fullName}
      className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border ${meta.badgeCls}`}
    >
      <Building2 className="w-2.5 h-2.5 shrink-0" />
      {meta.shortName}
    </span>
  );
}
