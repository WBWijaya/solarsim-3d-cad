import { startTransition, useEffect, useMemo, useState } from 'react';
import { Check, Layers, Zap } from 'lucide-react';
import {
  PV_POWER_TIERS_WP,
  SOLAR_CATALOG,
  formatTopologyLabel,
  getInverterComparisonMeta,
  getPvComparisonMeta,
  type PvTechnologyFilter,
} from '@/data/catalog';
import type { InverterSpec, SystemTopology } from '@/types/solar';
import { formatIdr, formatIdrCompact } from './formatters';

const PV_TECH_OPTIONS: Array<{ id: PvTechnologyFilter; label: string }> = [
  { id: 'ALL', label: 'Semua' },
  { id: 'PERC', label: 'PERC' },
  { id: 'TOPCON', label: 'TOPCon' },
  { id: 'BIFACIAL', label: 'Bifacial' },
];

const INVERTER_TOPOLOGY_GROUPS: Array<{
  type: SystemTopology;
  label: string;
  subtitle: string;
}> = [
  {
    type: 'ON_GRID',
    label: 'On-Grid',
    subtitle: 'Terhubung jaringan PLN tanpa baterai',
  },
  {
    type: 'HYBRID',
    label: 'Hybrid',
    subtitle: 'Sinkron PLN + cadangan baterai',
  },
  {
    type: 'OFF_GRID',
    label: 'Off-Grid',
    subtitle: 'Mandiri baterai tanpa PLN',
  },
];

function TopologyBadge({
  topology,
  inverted = false,
}: {
  topology: SystemTopology;
  inverted?: boolean;
}) {
  const label = formatTopologyLabel(topology);
  const colorClass = inverted
    ? topology === 'ON_GRID'
      ? 'border-sky-400/50 bg-sky-500/20 text-sky-200 dark:border-sky-600/40 dark:bg-sky-100 dark:text-sky-900'
      : topology === 'HYBRID'
        ? 'border-amber-400/50 bg-amber-500/20 text-amber-200 dark:border-amber-600/40 dark:bg-amber-100 dark:text-amber-900'
        : 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200 dark:border-emerald-600/40 dark:bg-emerald-100 dark:text-emerald-900'
    : topology === 'ON_GRID'
      ? 'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
      : topology === 'HYBRID'
        ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
        : 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300';

  return (
    <span
      className={`inline-flex shrink-0 items-center rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-tight ${colorClass}`}
    >
      {label}
    </span>
  );
}

export interface PvModuleSelectorProps {
  selectedPvId: string;
  onSelectPv: (id: string) => void;
  compact?: boolean;
}

export function PvModuleSelector({
  selectedPvId,
  onSelectPv,
  compact = false,
}: PvModuleSelectorProps) {
  const [techFilter, setTechFilter] = useState<PvTechnologyFilter>('ALL');
  const [powerTierWp, setPowerTierWp] = useState<number | 'ALL'>('ALL');

  const selectedPv = useMemo(
    () =>
      SOLAR_CATALOG.pvModules.find((pv) => pv.id === selectedPvId) ??
      SOLAR_CATALOG.pvModules[0],
    [selectedPvId],
  );
  const selectedMeta = useMemo(
    () => getPvComparisonMeta(selectedPv),
    [selectedPv],
  );

  const filteredModules = useMemo(() => {
    return SOLAR_CATALOG.pvModules.filter((pv) => {
      const meta = getPvComparisonMeta(pv);
      if (techFilter === 'PERC' && meta.technology !== 'PERC') return false;
      if (techFilter === 'TOPCON' && meta.technology !== 'TOPCon') return false;
      if (techFilter === 'BIFACIAL' && !meta.isBifacial) return false;
      if (powerTierWp !== 'ALL' && pv.pmaxW !== powerTierWp) return false;
      return true;
    });
  }, [techFilter, powerTierWp]);

  const handleSelect = (id: string) => {
    startTransition(() => {
      onSelectPv(id);
    });
  };

  return (
    <div className="space-y-2.5">
      {/* Modul PV Terpilih Saat Ini */}
      <div className="rounded-xl border border-zinc-200 bg-zinc-50/90 p-2.5 dark:border-zinc-800 dark:bg-zinc-900/70">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#D97706] tabular-nums dark:text-amber-400">
                <Zap className="h-3 w-3" aria-hidden="true" />
                {selectedMeta.powerWp} Wp
              </span>
              <span className="text-[11px] text-zinc-400">·</span>
              <span className="text-[11px] font-medium text-zinc-600 tabular-nums dark:text-zinc-300">
                Eff {selectedMeta.efficiencyPct}%
              </span>
              {typeof selectedPv.tkdnPct === 'number' && (
                <span
                  title={selectedPv.localManufacturer ?? 'Referensi TKDN Dalam Negeri'}
                  className="rounded border border-emerald-300 bg-emerald-50 px-1.5 py-px text-[10px] font-bold text-[#059669] tabular-nums dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                >
                  TKDN {selectedPv.tkdnPct}%
                </span>
              )}
            </div>
            <p className="mt-1 truncate text-xs font-semibold text-[#111113] dark:text-[#FAFAFA]">
              {selectedPv.brand} {selectedPv.model}
            </p>
          </div>
          <span className="shrink-0 font-mono text-[11px] font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
            {formatIdrCompact(selectedPv.priceIdr)}
          </span>
        </div>
        <p className="mt-1 text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
          {selectedPv.cellType} · Voc {selectedPv.vocV}V / Vmp {selectedPv.vmpV}V
        </p>
      </div>

      {/* Filter Teknologi & Daya Wp */}
      {compact ? (
        <div className="grid grid-cols-2 gap-1.5">
          <select
            aria-label="Filter teknologi sel PV"
            value={techFilter}
            onChange={(e) =>
              startTransition(() =>
                setTechFilter(e.target.value as PvTechnologyFilter),
              )
            }
            className="rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-[11px] font-medium text-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
          >
            {PV_TECH_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                Sel: {opt.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter daya modul PV"
            value={String(powerTierWp)}
            onChange={(e) => {
              const val = e.target.value;
              startTransition(() =>
                setPowerTierWp(val === 'ALL' ? 'ALL' : Number(val)),
              );
            }}
            className="rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-[11px] font-medium text-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
          >
            <option value="ALL">Daya: Semua Wp</option>
            {PV_POWER_TIERS_WP.map((wp) => (
              <option key={wp} value={wp}>
                {wp} Wp
              </option>
            ))}
          </select>
        </div>
      ) : (
        <div className="space-y-1.5">
          <div
            role="group"
            aria-label="Filter teknologi sel PV"
            className="grid grid-cols-4 gap-1"
          >
            {PV_TECH_OPTIONS.map((opt) => {
              const active = techFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => startTransition(() => setTechFilter(opt.id))}
                  className={`rounded-md border px-1.5 py-1 text-[11px] font-semibold transition-colors ${
                    active
                      ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                      : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="Filter daya modul PV (Wp)"
            className="flex flex-wrap gap-1"
          >
            <button
              type="button"
              aria-pressed={powerTierWp === 'ALL'}
              onClick={() => startTransition(() => setPowerTierWp('ALL'))}
              className={`rounded-md border px-2 py-0.5 text-[10.5px] font-semibold transition-colors ${
                powerTierWp === 'ALL'
                  ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                  : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'
              }`}
            >
              Semua Wp
            </button>
            {PV_POWER_TIERS_WP.map((wp) => {
              const active = powerTierWp === wp;
              return (
                <button
                  key={wp}
                  type="button"
                  aria-pressed={active}
                  onClick={() => startTransition(() => setPowerTierWp(wp))}
                  className={`rounded-md border px-1.5 py-0.5 text-[10.5px] font-semibold tabular-nums transition-colors ${
                    active
                      ? 'border-[#D97706] bg-[#D97706] text-white dark:border-amber-400 dark:bg-amber-400 dark:text-zinc-950'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'
                  }`}
                >
                  {wp} Wp
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Daftar Pilihan Modul PV */}
      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950/60">
        {!compact && (
          <div className="hidden grid-cols-[1fr_64px_54px_106px] items-center gap-2 border-b border-zinc-200 bg-zinc-50 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 sm:grid dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
            <span>Modul PV & Sel</span>
            <span className="text-right">Daya</span>
            <span className="text-right">Eff</span>
            <span className="text-right">Voc / Vmp</span>
          </div>
        )}

        <div
          className={`divide-y divide-zinc-100 overflow-y-auto overscroll-contain dark:divide-zinc-800/80 ${
            compact ? 'max-h-44' : 'max-h-52'
          }`}
        >
          {filteredModules.length === 0 ? (
            <div className="p-3 text-center">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Tidak ada modul PV yang cocok dengan filter.
              </p>
              <button
                type="button"
                onClick={() =>
                  startTransition(() => {
                    setTechFilter('ALL');
                    setPowerTierWp('ALL');
                  })
                }
                className="mt-1.5 rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
              >
                Reset Filter PV
              </button>
            </div>
          ) : (
            filteredModules.map((pv) => {
              const active = pv.id === selectedPvId;
              const meta = getPvComparisonMeta(pv);
              return (
                <button
                  key={pv.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleSelect(pv.id)}
                  className={`w-full px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${
                    active
                      ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                      : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/70'
                  }`}
                >
                  {compact ? (
                    <div className="space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <p className="min-w-0 truncate text-xs font-semibold">
                            {pv.brand} {pv.model}
                          </p>
                          {typeof pv.tkdnPct === 'number' && (
                            <span
                              title={pv.localManufacturer ?? 'Referensi TKDN Dalam Negeri'}
                              className={`shrink-0 rounded px-1 py-px text-[9.5px] font-bold tabular-nums ${
                                active
                                  ? 'bg-emerald-500/20 text-emerald-200 dark:bg-emerald-100 dark:text-emerald-900'
                                  : 'bg-emerald-50 text-[#059669] dark:bg-emerald-950/60 dark:text-emerald-300'
                              }`}
                            >
                              TKDN {pv.tkdnPct}%
                            </span>
                          )}
                        </div>
                        <span className="shrink-0 font-mono text-[11px] font-bold tabular-nums">
                          {meta.powerWp} Wp
                        </span>
                      </div>
                      <p
                        className={`truncate text-[10.5px] tabular-nums ${
                          active
                            ? 'text-zinc-300 dark:text-zinc-700'
                            : 'text-zinc-500 dark:text-zinc-400'
                        }`}
                      >
                        {meta.technology}
                        {meta.isBifacial ? ' Bifacial' : ''} · Eff{' '}
                        {meta.efficiencyPct}% · {formatIdrCompact(pv.priceIdr)}
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-1 sm:grid-cols-[1fr_64px_54px_106px] sm:items-center sm:gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          {active && (
                            <Check
                              className="h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          <span className="truncate text-xs font-semibold">
                            {pv.brand} {pv.model}
                          </span>
                          {typeof pv.tkdnPct === 'number' && (
                            <span
                              title={pv.localManufacturer ?? 'Referensi TKDN Dalam Negeri'}
                              className={`shrink-0 rounded border px-1 py-px text-[9.5px] font-bold tabular-nums ${
                                active
                                  ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200 dark:border-emerald-700/40 dark:bg-emerald-100 dark:text-emerald-900'
                                  : 'border-emerald-300 bg-emerald-50 text-[#059669] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              }`}
                            >
                              TKDN {pv.tkdnPct}%
                            </span>
                          )}
                        </div>
                        <p
                          className={`mt-0.5 truncate text-[10px] ${
                            active
                              ? 'text-zinc-300 dark:text-zinc-700'
                              : 'text-zinc-500 dark:text-zinc-400'
                          }`}
                        >
                          {pv.cellType} | {formatIdr(meta.pricePerWpIdr)}/Wp
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums sm:contents">
                        <span className="font-bold sm:text-right">
                          {meta.powerWp} Wp
                        </span>
                        <span className="sm:text-right">
                          {meta.efficiencyPct}%
                        </span>
                        <span
                          className={`sm:text-right ${
                            active
                              ? 'text-zinc-200 dark:text-zinc-800'
                              : 'text-zinc-600 dark:text-zinc-300'
                          }`}
                        >
                          {pv.vocV}V / {pv.vmpV}V
                        </span>
                      </div>
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export interface InverterSelectorProps {
  selectedInverterId: string;
  topology: SystemTopology;
  onSelectInverter: (id: string) => void;
  compact?: boolean;
}

export function InverterSelector({
  selectedInverterId,
  topology,
  onSelectInverter,
  compact = false,
}: InverterSelectorProps) {
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | SystemTopology>(
    topology,
  );
  const [phaseFilter, setPhaseFilter] = useState<'ALL' | 1 | 3>('ALL');

  useEffect(() => {
    setCategoryFilter(topology);
  }, [topology]);

  const counts = useMemo(() => {
    let onGrid = 0;
    let hybrid = 0;
    let offGrid = 0;
    for (const inv of SOLAR_CATALOG.inverters) {
      if (inv.type === 'ON_GRID') onGrid += 1;
      else if (inv.type === 'HYBRID') hybrid += 1;
      else offGrid += 1;
    }
    return {
      ALL: SOLAR_CATALOG.inverters.length,
      ON_GRID: onGrid,
      HYBRID: hybrid,
      OFF_GRID: offGrid,
    };
  }, []);

  const selectedInv = useMemo(
    () =>
      SOLAR_CATALOG.inverters.find((inv) => inv.id === selectedInverterId) ??
      SOLAR_CATALOG.inverters[0],
    [selectedInverterId],
  );
  const selectedMeta = useMemo(
    () => getInverterComparisonMeta(selectedInv),
    [selectedInv],
  );

  const groupedInverters = useMemo(() => {
    const groupsToShow =
      categoryFilter === 'ALL'
        ? INVERTER_TOPOLOGY_GROUPS
        : INVERTER_TOPOLOGY_GROUPS.filter((g) => g.type === categoryFilter);

    return groupsToShow
      .map((group) => {
        const items = SOLAR_CATALOG.inverters.filter((inv) => {
          if (inv.type !== group.type) return false;
          if (phaseFilter !== 'ALL' && inv.phase !== phaseFilter) return false;
          return true;
        });
        return { ...group, items };
      })
      .filter((group) => group.items.length > 0);
  }, [categoryFilter, phaseFilter]);

  const handleSelect = (inv: InverterSpec) => {
    startTransition(() => {
      onSelectInverter(inv.id);
    });
  };

  return (
    <div className="space-y-2.5">
      {/* Inverter Terpilih Saat Ini */}
      <div className="rounded-xl border border-zinc-200 bg-zinc-50/90 p-2.5 dark:border-zinc-800 dark:bg-zinc-900/70">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <TopologyBadge topology={selectedInv.type} />
            <p className="min-w-0 truncate text-xs font-semibold text-[#111113] dark:text-[#FAFAFA]">
              {selectedInv.brand} {selectedInv.model}
            </p>
          </div>
          <span className="shrink-0 font-mono text-[11px] font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
            {formatIdrCompact(selectedInv.priceIdr)}
          </span>
        </div>
        <p className="mt-1 text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
          {selectedMeta.powerKw} kW · {selectedMeta.phaseLabel} ·{' '}
          {selectedMeta.mpptCount} MPPT · Maks {selectedMeta.maxDcVoltageV}V
        </p>
      </div>

      {/* Filter Kategori & Fasa */}
      {compact ? (
        <div className="grid grid-cols-[1fr_auto] gap-1.5">
          <select
            aria-label="Filter kategori inverter"
            value={categoryFilter}
            onChange={(e) =>
              startTransition(() =>
                setCategoryFilter(e.target.value as 'ALL' | SystemTopology),
              )
            }
            className="rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-[11px] font-medium text-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
          >
            <option value="ON_GRID">Kategori: On-Grid ({counts.ON_GRID})</option>
            <option value="HYBRID">Kategori: Hybrid ({counts.HYBRID})</option>
            <option value="OFF_GRID">Kategori: Off-Grid ({counts.OFF_GRID})</option>
            <option value="ALL">Semua Kategori ({counts.ALL})</option>
          </select>
          <select
            aria-label="Filter fasa AC inverter"
            value={String(phaseFilter)}
            onChange={(e) => {
              const val = e.target.value;
              startTransition(() =>
                setPhaseFilter(val === 'ALL' ? 'ALL' : (Number(val) as 1 | 3)),
              );
            }}
            className="rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-[11px] font-medium text-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
          >
            <option value="ALL">Semua Fasa</option>
            <option value="1">1-Fasa</option>
            <option value="3">3-Fasa</option>
          </select>
        </div>
      ) : (
        <div className="space-y-1.5">
          <div
            role="tablist"
            aria-label="Filter kategori inverter"
            className="grid grid-cols-4 gap-1 rounded-lg border border-zinc-200 bg-zinc-100 p-0.5 dark:border-zinc-800 dark:bg-zinc-900"
          >
            {(
              [
                { id: 'ON_GRID', label: 'On-Grid', count: counts.ON_GRID },
                { id: 'HYBRID', label: 'Hybrid', count: counts.HYBRID },
                { id: 'OFF_GRID', label: 'Off-Grid', count: counts.OFF_GRID },
                { id: 'ALL', label: 'Semua', count: counts.ALL },
              ] as const
            ).map((tab) => {
              const active = categoryFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => startTransition(() => setCategoryFilter(tab.id))}
                  className={`rounded-md px-1 py-1 text-[10.5px] font-semibold transition-colors ${
                    active
                      ? 'bg-zinc-900 text-white shadow-sm dark:bg-zinc-100 dark:text-zinc-950'
                      : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  {tab.label} ({tab.count})
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1 text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
              <Layers className="h-3 w-3" aria-hidden="true" />
              <span>Fasa AC:</span>
            </span>
            <div className="inline-flex gap-1">
              {(
                [
                  { id: 'ALL', label: 'Semua' },
                  { id: 1, label: '1-Fasa' },
                  { id: 3, label: '3-Fasa' },
                ] as const
              ).map((pf) => {
                const active = phaseFilter === pf.id;
                return (
                  <button
                    key={String(pf.id)}
                    type="button"
                    aria-pressed={active}
                    onClick={() => startTransition(() => setPhaseFilter(pf.id))}
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                      active
                        ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'
                    }`}
                  >
                    {pf.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Daftar Inverter */}
      <div
        className={`overflow-y-auto overscroll-contain rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950/60 ${
          compact ? 'max-h-44' : 'max-h-56'
        }`}
      >
        {groupedInverters.length === 0 ? (
          <div className="p-3 text-center">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Tidak ada inverter pada kategori dan fasa ini.
            </p>
            <button
              type="button"
              onClick={() =>
                startTransition(() => {
                  setCategoryFilter('ALL');
                  setPhaseFilter('ALL');
                })
              }
              className="mt-1.5 rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
            >
              Tampilkan Semua Inverter
            </button>
          </div>
        ) : (
          groupedInverters.map((group) => (
            <div
              key={group.type}
              className="border-b border-zinc-200 last:border-b-0 dark:border-zinc-800"
            >
              {(!compact || categoryFilter === 'ALL') && (
                <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-100 px-2.5 py-1.5 dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <TopologyBadge topology={group.type} />
                    <span className="truncate text-[10px] font-medium text-zinc-600 dark:text-zinc-400">
                      {group.subtitle}
                    </span>
                  </div>
                  <span className="shrink-0 text-[10.5px] font-semibold text-zinc-500 tabular-nums dark:text-zinc-400">
                    {group.items.length} unit
                  </span>
                </div>
              )}

              <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                {group.items.map((inv) => {
                  const active = inv.id === selectedInverterId;
                  const meta = getInverterComparisonMeta(inv);
                  return (
                    <button
                      key={inv.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleSelect(inv)}
                      className={`w-full px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${
                        active
                          ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                          : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5">
                          {(!compact || categoryFilter === 'ALL') && (
                            <TopologyBadge
                              topology={inv.type}
                              inverted={active}
                            />
                          )}
                          <span className="truncate text-xs font-semibold">
                            {inv.brand} {inv.model}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] font-bold tabular-nums">
                          {meta.powerKw} kW
                        </span>
                      </div>

                      <p
                        className={`mt-0.5 truncate text-[10.5px] tabular-nums ${
                          active
                            ? 'text-zinc-300 dark:text-zinc-700'
                            : 'text-zinc-500 dark:text-zinc-400'
                        }`}
                      >
                        {meta.phaseLabel} · {meta.mpptCount} MPPT · Maks{' '}
                        {meta.maxDcVoltageV}V · {formatIdrCompact(inv.priceIdr)}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
