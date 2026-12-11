import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Compass,
  Minus,
  Moon,
  Plus,
  ShieldAlert,
  Sun,
  Trash2,
  Wand2,
} from 'lucide-react';
import { APPLIANCE_LIBRARY } from '@/data/appliances';
import { SOLAR_CATALOG } from '@/data/catalog';
import {
  SCENARIO_ROOF_LIMITS,
  useSolarStore,
} from '@/store/useSolarStore';
import type { LoadApplianceItem } from '@/types/solar';
import {
  SCENARIO_OPTIONS,
  TOPOLOGY_OPTIONS,
  formatEnergyKwh,
  formatIdr,
  formatPowerW,
} from './formatters';

type WizardStep = 1 | 2 | 3;
type PresetFilter = 'HOUSE' | 'OFFICE' | 'INDUSTRY' | 'ALL';

function getPresetFilter(item: LoadApplianceItem): PresetFilter {
  if (item.id.startsWith('app_house_')) return 'HOUSE';
  if (item.id.startsWith('app_office_')) return 'OFFICE';
  return 'INDUSTRY';
}

const STEP_LABELS: Array<{ step: WizardStep; title: string }> = [
  { step: 1, title: '1. Skala & Tujuan' },
  { step: 2, title: '2. Kebutuhan Beban' },
  { step: 3, title: '3. Perangkat & Konfirmasi' },
];

export function DesignWizard() {
  const [step, setStep] = useState<WizardStep>(1);
  const [presetFilter, setPresetFilter] = useState<PresetFilter>('HOUSE');
  const [autoSizedDone, setAutoSizedDone] = useState(false);

  const scenarioId = useSolarStore((s) => s.scenarioId);
  const topology = useSolarStore((s) => s.topology);
  const themeMode = useSolarStore((s) => s.themeMode);
  const loadInputMode = useSolarStore((s) => s.loadInputMode);
  const quickDailyKwh = useSolarStore((s) => s.quickDailyKwh);
  const quickPeakWatt = useSolarStore((s) => s.quickPeakWatt);
  const appliances = useSolarStore((s) => s.appliances);

  const selectedPvId = useSolarStore((s) => s.selectedPvId);
  const selectedInverterId = useSolarStore((s) => s.selectedInverterId);
  const selectedSccId = useSolarStore((s) => s.selectedSccId);
  const selectedBatteryId = useSolarStore((s) => s.selectedBatteryId);
  const inverterCount = useSolarStore((s) => s.inverterCount);
  const batteryUnitCount = useSolarStore((s) => s.batteryUnitCount);
  const arrayRows = useSolarStore((s) => s.arrayRows);
  const arrayCols = useSolarStore((s) => s.arrayCols);
  const roofLimitClamped = useSolarStore((s) => s.roofLimitClamped);

  const electricalSummary = useSolarStore((s) => s.electricalSummary);
  const validationIssues = useSolarStore((s) => s.validationIssues);

  const setScenario = useSolarStore((s) => s.setScenario);
  const setTopology = useSolarStore((s) => s.setTopology);
  const toggleThemeMode = useSolarStore((s) => s.toggleThemeMode);
  const setHasCompletedWizard = useSolarStore((s) => s.setHasCompletedWizard);
  const setLoadInputMode = useSolarStore((s) => s.setLoadInputMode);
  const setQuickLoad = useSolarStore((s) => s.setQuickLoad);
  const addAppliance = useSolarStore((s) => s.addAppliance);
  const updateAppliance = useSolarStore((s) => s.updateAppliance);
  const removeAppliance = useSolarStore((s) => s.removeAppliance);

  const setSelectedPvId = useSolarStore((s) => s.setSelectedPvId);
  const setSelectedInverterId = useSolarStore((s) => s.setSelectedInverterId);
  const setSelectedSccId = useSolarStore((s) => s.setSelectedSccId);
  const setSelectedBatteryId = useSolarStore((s) => s.setSelectedBatteryId);
  const setInverterCount = useSolarStore((s) => s.setInverterCount);
  const setBatteryUnitCount = useSolarStore((s) => s.setBatteryUnitCount);
  const applyAutoSizing = useSolarStore((s) => s.applyAutoSizing);

  const filteredLibrary = useMemo(() => {
    if (presetFilter === 'ALL') return APPLIANCE_LIBRARY;
    return APPLIANCE_LIBRARY.filter(
      (item) => getPresetFilter(item) === presetFilter,
    );
  }, [presetFilter]);

  const roofLimit = SCENARIO_ROOF_LIMITS[scenarioId];
  const { loadSummary, sizingRecommendation, auditStatus } = electricalSummary;

  const handleSelectScenario = (id: typeof scenarioId) => {
    setScenario(id);
    if (id === 'SCEN_OFFICE') setPresetFilter('OFFICE');
    else if (id === 'SCEN_INDUSTRY' || id === 'SCEN_UTILITY')
      setPresetFilter('INDUSTRY');
    else setPresetFilter('HOUSE');
  };

  const handleAddPreset = (preset: LoadApplianceItem) => {
    const existing = appliances.find((item) => item.name === preset.name);
    if (existing) {
      updateAppliance(existing.id, { quantity: existing.quantity + 1 });
      return;
    }
    addAppliance({
      ...preset,
      id: `${preset.id}_${Date.now().toString(36)}`,
    });
  };

  const handleApplyAutoSizing = () => {
    applyAutoSizing();
    setAutoSizedDone(true);
    window.setTimeout(() => setAutoSizedDone(false), 2000);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Panduan Perancangan PLTS 3 Langkah"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#F8F8F7]/70 p-2.5 backdrop-blur-[6px] transition-colors sm:p-5 dark:bg-[#111113]/75"
    >
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.99 }}
        transition={{ type: 'spring', stiffness: 320, damping: 30 }}
        className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-[#18181B]"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-4 py-3.5 sm:px-6 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100">
              <Compass className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-[#111113] sm:text-base dark:text-[#FAFAFA]">
                SolarSim 3D CAD
              </h1>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Panduan Perancangan Sistem PLTS Terstruktur
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleThemeMode}
              aria-label={
                themeMode === 'light'
                  ? 'Aktifkan mode gelap'
                  : 'Aktifkan mode terang'
              }
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:focus-visible:ring-zinc-100"
            >
              {themeMode === 'light' ? (
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setHasCompletedWizard(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-zinc-100 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white dark:focus-visible:ring-zinc-100"
            >
              <span>Langsung ke Studio 3D -&gt;</span>
            </button>
          </div>
        </div>

        {/* Step Indicator */}
        <div className="border-b border-zinc-200 bg-[#F8F8F7] px-4 py-2.5 sm:px-6 dark:border-zinc-800 dark:bg-[#111113]/70">
          <div className="grid grid-cols-3 gap-2">
            {STEP_LABELS.map((item) => {
              const active = step === item.step;
              const done = step > item.step;
              return (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => setStep(item.step)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${
                    active
                      ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                      : done
                        ? 'border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200'
                        : 'border-transparent bg-transparent text-zinc-500 hover:bg-zinc-200/60 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800/60'
                  }`}
                >
                  {done && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                  <span className="truncate">{item.title}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="wizard-step-1"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="space-y-5"
              >
                <div>
                  <h2 className="text-sm font-bold text-[#111113] dark:text-[#FAFAFA]">
                    Pilih Skala Bangunan & Proyek
                  </h2>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    Setiap skenario menyesuaikan struktur bangunan 3D, batas luas
                    atap, dan standar peralatan yang relevan di Indonesia.
                  </p>

                  <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {SCENARIO_OPTIONS.map((scen) => {
                      const active = scenarioId === scen.id;
                      const lim = SCENARIO_ROOF_LIMITS[scen.id];
                      return (
                        <button
                          key={scen.id}
                          type="button"
                          onClick={() => handleSelectScenario(scen.id)}
                          aria-pressed={active}
                          className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${
                            active
                              ? 'border-zinc-900 bg-zinc-900 text-white shadow-sm dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                              : 'border-zinc-200 bg-white text-zinc-900 hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-100 dark:hover:border-zinc-600'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold">
                                {scen.fullLabel}
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                                  active
                                    ? 'bg-white/15 text-zinc-100 dark:bg-zinc-900/15 dark:text-zinc-900'
                                    : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
                                }`}
                              >
                                {scen.capacityRange}
                              </span>
                            </div>
                            <p
                              className={`mt-1.5 text-[11px] leading-relaxed ${
                                active
                                  ? 'text-zinc-300 dark:text-zinc-700'
                                  : 'text-zinc-500 dark:text-zinc-400'
                              }`}
                            >
                              {scen.useCaseIndonesia}
                            </p>
                          </div>
                          <p
                            className={`mt-2.5 border-t pt-2 font-mono text-[10px] tabular-nums ${
                              active
                                ? 'border-white/15 text-zinc-300 dark:border-zinc-900/15 dark:text-zinc-700'
                                : 'border-zinc-100 text-zinc-500 dark:border-zinc-800 dark:text-zinc-400'
                            }`}
                          >
                            Area: {lim.usableWidthM}m x {lim.usableLengthM}m | Maks{' '}
                            {lim.maxRows}x{lim.maxCols} panel
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <h2 className="text-sm font-bold text-[#111113] dark:text-[#FAFAFA]">
                    Tujuan Sistem Kelistrikan
                  </h2>
                  <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {TOPOLOGY_OPTIONS.map((opt) => {
                      const active = topology === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setTopology(opt.id)}
                          aria-pressed={active}
                          className={`rounded-xl border p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${
                            active
                              ? 'border-zinc-900 bg-zinc-50 ring-1 ring-zinc-900 dark:border-zinc-100 dark:bg-zinc-900 dark:ring-zinc-100'
                              : 'border-zinc-200 bg-white hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900/50 dark:hover:border-zinc-600'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#111113] dark:text-[#FAFAFA]">
                              {opt.goalTitle}
                            </span>
                            {active && (
                              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950">
                                <Check className="h-2.5 w-2.5" aria-hidden="true" />
                              </span>
                            )}
                          </div>
                          <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                            {opt.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="wizard-step-2"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="grid grid-cols-1 gap-5 lg:grid-cols-12"
              >
                {/* Kiri: Input Beban */}
                <div className="space-y-3.5 lg:col-span-7">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-[#111113] dark:text-[#FAFAFA]">
                        Hitung Kebutuhan Beban Listrik
                      </h2>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Pilih estimasi cepat atau susun daftar peralatan nyata.
                      </p>
                    </div>

                    <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-100 p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
                      <button
                        type="button"
                        onClick={() => setLoadInputMode('QUICK')}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                          loadInputMode === 'QUICK'
                            ? 'bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-white'
                            : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400'
                        }`}
                      >
                        Estimasi Cepat
                      </button>
                      <button
                        type="button"
                        onClick={() => setLoadInputMode('CUSTOM_APPLIANCES')}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                          loadInputMode === 'CUSTOM_APPLIANCES'
                            ? 'bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-white'
                            : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400'
                        }`}
                      >
                        Peralatan ({appliances.length})
                      </button>
                    </div>
                  </div>

                  {loadInputMode === 'QUICK' ? (
                    <div className="space-y-3.5 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
                      <div>
                        <label
                          htmlFor="wiz-quick-kwh"
                          className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          Pemakaian Energi Harian (kWh/hari)
                        </label>
                        <input
                          id="wiz-quick-kwh"
                          type="number"
                          min={0.5}
                          step={0.5}
                          value={quickDailyKwh}
                          onChange={(e) =>
                            setQuickLoad(
                              Math.max(0.5, Number(e.target.value) || 0.5),
                              quickPeakWatt,
                            )
                          }
                          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-mono text-sm text-zinc-950 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus-visible:ring-zinc-100"
                        />
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {[10, 20, 45, 120, 400].map((val) => (
                            <button
                              key={val}
                              type="button"
                              onClick={() =>
                                setQuickLoad(val, Math.round(val * 160))
                              }
                              className="rounded-md border border-zinc-200 bg-white px-2 py-1 font-mono text-[11px] text-zinc-700 hover:border-zinc-400 hover:text-zinc-950 tabular-nums dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                            >
                              {val} kWh/hr
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="wiz-quick-peak"
                          className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          Estimasi Daya Puncak Serentak (Watt)
                        </label>
                        <input
                          id="wiz-quick-peak"
                          type="number"
                          min={100}
                          step={100}
                          value={quickPeakWatt}
                          onChange={(e) =>
                            setQuickLoad(
                              quickDailyKwh,
                              Math.max(100, Number(e.target.value) || 100),
                            )
                          }
                          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-mono text-sm text-zinc-950 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus-visible:ring-zinc-100"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {/* Daftar Aktif Ringkas */}
                      <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-zinc-200 bg-zinc-50/60 p-2.5 dark:border-zinc-800 dark:bg-zinc-900/40">
                        {appliances.length === 0 ? (
                          <p className="py-4 text-center text-xs text-zinc-500">
                            Belum ada peralatan dipilih. Tambahkan dari pustaka
                            di bawah.
                          </p>
                        ) : (
                          appliances.map((item) => (
                            <div
                              key={item.id}
                              className="flex items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 dark:border-zinc-800 dark:bg-zinc-950"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
                                  {item.name}
                                </p>
                                <p className="font-mono text-[10px] text-zinc-500 tabular-nums dark:text-zinc-400">
                                  {item.ratedWatt}W |{' '}
                                  {formatEnergyKwh(
                                    item.ratedWatt *
                                      item.quantity *
                                      (item.dayHours + item.nightHours),
                                  )}
                                  /hr
                                </p>
                              </div>
                              <div className="flex shrink-0 items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateAppliance(item.id, {
                                      quantity: Math.max(1, item.quantity - 1),
                                    })
                                  }
                                  aria-label={`Kurangi ${item.name}`}
                                  className="flex h-6 w-6 items-center justify-center rounded border border-zinc-200 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                                >
                                  <Minus className="h-3 w-3" aria-hidden="true" />
                                </button>
                                <span className="min-w-[20px] text-center font-mono text-xs font-semibold tabular-nums">
                                  {item.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateAppliance(item.id, {
                                      quantity: item.quantity + 1,
                                    })
                                  }
                                  aria-label={`Tambah ${item.name}`}
                                  className="flex h-6 w-6 items-center justify-center rounded border border-zinc-200 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                                >
                                  <Plus className="h-3 w-3" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeAppliance(item.id)}
                                  aria-label={`Hapus ${item.name}`}
                                  className="ml-1 flex h-6 w-6 items-center justify-center rounded text-zinc-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                                >
                                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>

                      {/* Tambah dari Pustaka */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                            Tambah dari Pustaka
                          </span>
                          <div className="flex gap-1">
                            {(
                              [
                                { id: 'HOUSE', label: 'Rumah' },
                                { id: 'OFFICE', label: 'Kantor' },
                                { id: 'INDUSTRY', label: 'Industri' },
                                { id: 'ALL', label: 'Semua' },
                              ] as const
                            ).map((g) => (
                              <button
                                key={g.id}
                                type="button"
                                onClick={() => setPresetFilter(g.id)}
                                className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                                  presetFilter === g.id
                                    ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
                                }`}
                              >
                                {g.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="grid max-h-36 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
                          {filteredLibrary.map((preset) => (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => handleAddPreset(preset)}
                              className="flex items-center justify-between rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-left text-xs transition-colors hover:border-zinc-400 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-zinc-600"
                            >
                              <span className="truncate pr-2 text-zinc-800 dark:text-zinc-200">
                                {preset.name}
                              </span>
                              <span className="shrink-0 font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                                +{preset.ratedWatt}W
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Kanan: Kotak Rekomendasi Bersih */}
                <div className="lg:col-span-5">
                  <div className="rounded-xl border border-zinc-200 bg-[#F8F8F7] p-4 dark:border-zinc-800 dark:bg-[#111113]">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Rekomendasi Kapasitas Otomatis
                    </p>
                    <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                      Dihitung real-time berdasarkan profil beban dan PSH
                      Indonesia.
                    </p>

                    <div className="mt-4 space-y-2.5">
                      <div className="rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-zinc-500 dark:text-zinc-400">
                            Kebutuhan Array PV
                          </span>
                          <span className="h-2 w-2 rounded-full bg-[#D97706]" />
                        </div>
                        <p className="mt-1 font-mono text-lg font-bold text-[#111113] tabular-nums dark:text-[#FAFAFA]">
                          {(sizingRecommendation.requiredPvWp / 1000).toFixed(2)}{' '}
                          kWp
                        </p>
                        <p className="font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                          Estimasi {sizingRecommendation.recommendedPanelCount}{' '}
                          modul surya
                        </p>
                      </div>

                      <div className="rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-zinc-500 dark:text-zinc-400">
                            Inverter Minimal
                          </span>
                          <span className="h-2 w-2 rounded-full bg-[#0284C7]" />
                        </div>
                        <p className="mt-1 font-mono text-lg font-bold text-[#111113] tabular-nums dark:text-[#FAFAFA]">
                          {(sizingRecommendation.minInverterW / 1000).toFixed(2)}{' '}
                          kW
                        </p>
                        <p className="font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                          Beban puncak {formatPowerW(loadSummary.peakLoadW)} |
                          Surge {formatPowerW(loadSummary.maxSurgeLoadW)}
                        </p>
                      </div>

                      <div className="rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-zinc-500 dark:text-zinc-400">
                          Bank Baterai ({topology === 'ON_GRID' ? 'On-Grid' : topology === 'OFF_GRID' ? 'Off-Grid' : 'Hybrid'})
                          </span>
                          <span className="h-2 w-2 rounded-full bg-[#059669]" />
                        </div>
                        <p className="mt-1 font-mono text-lg font-bold text-[#111113] tabular-nums dark:text-[#FAFAFA]">
                          {topology === 'ON_GRID'
                            ? '0.00 kWh'
                            : `${(sizingRecommendation.requiredBatteryWh / 1000).toFixed(2)} kWh`}
                        </p>
                        <p className="font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                          {topology === 'ON_GRID'
                            ? 'Tidak memerlukan baterai pada sistem On-Grid'
                            : `Rekomendasi ${sizingRecommendation.recommendedBatteryUnits} unit baterai`}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-zinc-200 pt-2.5 text-xs dark:border-zinc-800">
                      <span className="text-zinc-500 dark:text-zinc-400">
                        Total Energi Harian
                      </span>
                      <span className="font-mono font-bold text-[#111113] tabular-nums dark:text-[#FAFAFA]">
                        {(loadSummary.totalDailyEnergyWh / 1000).toFixed(2)}{' '}
                        kWh/hari
                      </span>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="wizard-step-3"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="grid grid-cols-1 gap-5 lg:grid-cols-12"
              >
                {/* Kiri: Pemilihan Perangkat */}
                <div className="space-y-3.5 lg:col-span-7">
                  <div>
                    <h2 className="text-sm font-bold text-[#111113] dark:text-[#FAFAFA]">
                      Pilih Perangkat Utama & Validasi IEC
                    </h2>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Sesuaikan komponen katalog atau gunakan Auto-Sizing untuk
                      menyamakan kapasitas terhadap beban dan dimensi atap.
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label
                        htmlFor="wiz-pv"
                        className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                      >
                        Modul Panel Surya (PV)
                      </label>
                      <select
                        id="wiz-pv"
                        value={selectedPvId}
                        onChange={(e) => setSelectedPvId(e.target.value)}
                        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus-visible:ring-zinc-100"
                      >
                        {SOLAR_CATALOG.pvModules.map((pv) => (
                          <option key={pv.id} value={pv.id}>
                            {pv.brand} {pv.model} ({pv.pmaxW} Wp, eff.{' '}
                            {pv.efficiencyPct}%)
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <label
                          htmlFor="wiz-inv"
                          className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          Inverter ({topology === 'ON_GRID' ? 'On-Grid' : topology === 'OFF_GRID' ? 'Off-Grid' : 'Hybrid'})
                        </label>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] text-zinc-500">Unit:</span>
                          <button
                            type="button"
                            onClick={() => setInverterCount(inverterCount - 1)}
                            disabled={inverterCount <= 1}
                            aria-label="Kurangi unit inverter"
                            className="flex h-6 w-6 items-center justify-center rounded border border-zinc-300 bg-white text-zinc-700 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                          >
                            <Minus className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <span className="min-w-[20px] text-center font-mono text-xs font-semibold tabular-nums">
                            {inverterCount}
                          </span>
                          <button
                            type="button"
                            onClick={() => setInverterCount(inverterCount + 1)}
                            aria-label="Tambah unit inverter"
                            className="flex h-6 w-6 items-center justify-center rounded border border-zinc-300 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                          >
                            <Plus className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                      <select
                        id="wiz-inv"
                        value={selectedInverterId}
                        onChange={(e) => setSelectedInverterId(e.target.value)}
                        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus-visible:ring-zinc-100"
                      >
                        {SOLAR_CATALOG.inverters.map((inv) => (
                          <option key={inv.id} value={inv.id}>
                            {inv.brand} {inv.model} (
                            {Number((inv.ratedAcPowerW / 1000).toFixed(1))} kW,{' '}
                            {inv.type === 'ON_GRID' ? 'On-Grid' : inv.type === 'OFF_GRID' ? 'Off-Grid' : 'Hybrid'})
                          </option>
                        ))}
                      </select>
                    </div>

                    {topology === 'OFF_GRID' && (
                      <div>
                        <label
                          htmlFor="wiz-scc"
                          className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          Solar Charge Controller (SCC)
                        </label>
                        <select
                          id="wiz-scc"
                          value={selectedSccId ?? ''}
                          onChange={(e) =>
                            setSelectedSccId(e.target.value || null)
                          }
                          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                        >
                          <option value="">Tanpa SCC Eksternal</option>
                          {SOLAR_CATALOG.sccs.map((scc) => (
                            <option key={scc.id} value={scc.id}>
                              {scc.brand} {scc.model} ({scc.type}{' '}
                              {scc.maxChargeCurrentA}A)
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {topology !== 'ON_GRID' && (
                      <div className="space-y-2 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-900/50">
                        <div className="flex items-center justify-between">
                          <label
                            htmlFor="wiz-batt"
                            className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                          >
                            Baterai Penyimpanan
                          </label>
                          <span className="font-mono text-xs font-semibold text-[#059669] tabular-nums dark:text-emerald-400">
                            {electricalSummary.totalBatteryKwh.toFixed(2)} kWh
                          </span>
                        </div>
                        <select
                          id="wiz-batt"
                          value={selectedBatteryId ?? ''}
                          onChange={(e) =>
                            setSelectedBatteryId(e.target.value || null)
                          }
                          className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                        >
                          {SOLAR_CATALOG.batteries.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.brand} {b.model} (
                              {(b.energyWh / 1000).toFixed(2)} kWh)
                            </option>
                          ))}
                        </select>

                        <div className="flex items-center justify-between pt-1">
                          <span className="text-xs text-zinc-600 dark:text-zinc-400">
                            Jumlah Modul Baterai
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setBatteryUnitCount(batteryUnitCount - 1)
                              }
                              disabled={batteryUnitCount <= 0}
                              aria-label="Kurangi baterai"
                              className="flex h-7 w-7 items-center justify-center rounded-md border border-zinc-300 bg-white text-zinc-700 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
                            >
                              <Minus className="h-3 w-3" aria-hidden="true" />
                            </button>
                            <span className="min-w-[26px] text-center font-mono text-xs font-semibold tabular-nums">
                              {batteryUnitCount}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setBatteryUnitCount(batteryUnitCount + 1)
                              }
                              aria-label="Tambah baterai"
                              className="flex h-7 w-7 items-center justify-center rounded-md border border-zinc-300 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
                            >
                              <Plus className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleApplyAutoSizing}
                      className="flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-300 bg-white py-2.5 text-xs font-semibold text-zinc-900 transition-colors hover:border-zinc-900 hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-zinc-400 dark:hover:bg-zinc-800"
                    >
                      <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {autoSizedDone
                          ? 'Auto-Sizing IEC Diterapkan'
                          : 'Terapkan Auto-Sizing IEC'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Kanan: Ringkasan & Status Audit */}
                <div className="space-y-3 lg:col-span-5">
                  <div className="rounded-xl border border-zinc-200 bg-[#F8F8F7] p-4 dark:border-zinc-800 dark:bg-[#111113]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Pratinjau Audit IEC / SNI
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                          auditStatus === 'LOLOS'
                            ? 'border-emerald-200 bg-emerald-50 text-[#059669] dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-400'
                            : auditStatus === 'PERINGATAN'
                              ? 'border-amber-200 bg-amber-50 text-[#D97706] dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-400'
                              : 'border-red-200 bg-red-50 text-[#DC2626] dark:border-red-900 dark:bg-red-950/50 dark:text-red-400'
                        }`}
                      >
                        {auditStatus === 'LOLOS' ? (
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        ) : auditStatus === 'PERINGATAN' ? (
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                        )}
                        {auditStatus}
                      </span>
                    </div>

                    {validationIssues.length > 0 && (
                      <div className="mt-2.5 space-y-1">
                        {validationIssues.slice(0, 2).map((iss) => (
                          <p
                            key={iss.id}
                            className="rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                          >
                            {iss.title}
                          </p>
                        ))}
                      </div>
                    )}

                    {roofLimitClamped && (
                      <p className="mt-2.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
                        Jumlah panel disesuaikan otomatis agar muat di batas atap
                        ({roofLimit.maxRows}x{roofLimit.maxCols} panel).
                      </p>
                    )}

                    <dl className="mt-3.5 divide-y divide-zinc-200 text-xs dark:divide-zinc-800">
                      <div className="flex items-center justify-between py-2">
                        <dt className="text-zinc-500 dark:text-zinc-400">
                          Kapasitas PV Terpasang
                        </dt>
                        <dd className="font-mono font-bold text-[#111113] tabular-nums dark:text-[#FAFAFA]">
                          {electricalSummary.installedPvKwp.toFixed(2)} kWp
                        </dd>
                      </div>
                      <div className="flex items-center justify-between py-2">
                        <dt className="text-zinc-500 dark:text-zinc-400">
                          Susunan Array
                        </dt>
                        <dd className="font-mono font-semibold text-zinc-800 tabular-nums dark:text-zinc-200">
                          {arrayRows} x {arrayCols} ({electricalSummary.totalPanels}{' '}
                          panel)
                        </dd>
                      </div>
                      <div className="flex items-center justify-between py-2">
                        <dt className="text-zinc-500 dark:text-zinc-400">
                          Estimasi Produksi Harian
                        </dt>
                        <dd className="font-mono font-semibold text-zinc-800 tabular-nums dark:text-zinc-200">
                          {electricalSummary.estimatedDailyYieldKwh.toFixed(1)}{' '}
                          kWh/hari
                        </dd>
                      </div>
                      <div className="flex items-center justify-between py-2">
                        <dt className="text-zinc-500 dark:text-zinc-400">
                          Estimasi RAB Referensi
                        </dt>
                        <dd className="font-mono font-bold text-[#111113] tabular-nums dark:text-[#FAFAFA]">
                          {formatIdr(electricalSummary.totalCapexIdr)}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Footer Navigation */}
        <div className="flex items-center justify-between gap-3 border-t border-zinc-200 bg-[#F8F8F7] px-4 py-3 sm:px-6 dark:border-zinc-800 dark:bg-[#111113]/70">
          <div>
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((prev) => (prev - 1) as WizardStep)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sebelumnya</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((prev) => (prev + 1) as WizardStep)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-1 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
              >
                <span>Lanjut</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setHasCompletedWizard(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-1 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
              >
                <span>Buka di Studio 3D CAD</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
