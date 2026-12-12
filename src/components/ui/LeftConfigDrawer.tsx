import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Compass,
  FileSpreadsheet,
  Gauge,
  Info,
  Lock,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Trees,
  Wand2,
  X,
} from 'lucide-react';
import { APPLIANCE_LIBRARY } from '@/data/appliances';
import { SOLAR_CATALOG } from '@/data/catalog';
import {
  SCENARIO_ROOF_LIMITS,
  getEffectivePvTiltDeg,
  useSolarStore,
  type DcCableSizeMm2,
} from '@/store/useSolarStore';
import type { BOMItem, LoadApplianceItem } from '@/types/solar';
import { downloadSolarExcel } from '@/utils/excelExporter';
import { InverterSelector, PvModuleSelector } from './EquipmentSelectors';
import {
  APPLIANCE_CATEGORY_LABELS,
  BOM_CATEGORY_ORDER,
  ROOF_TYPE_OPTIONS,
  TOPOLOGY_OPTIONS,
  formatEnergyKwh,
  formatIdr,
  formatPowerW,
} from './formatters';

export type LeftStepId = 'location' | 'loads' | 'equipment' | 'rab';
type PresetGroup = 'ALL' | 'HOUSE' | 'OFFICE' | 'INDUSTRY';

export interface LeftConfigDrawerProps {
  open: boolean;
  onClose: () => void;
  activeStep?: LeftStepId;
  onStepChange?: (step: LeftStepId) => void;
}

const LEFT_STEPS: Array<{ id: LeftStepId; num: number; label: string }> = [
  { id: 'location', num: 1, label: 'Lokasi' },
  { id: 'loads', num: 2, label: 'Beban' },
  { id: 'equipment', num: 3, label: 'Perangkat' },
  { id: 'rab', num: 4, label: 'RAB' },
];

const DC_CABLE_OPTIONS: DcCableSizeMm2[] = [4, 6, 10, 16];

function getPresetGroup(item: LoadApplianceItem): PresetGroup {
  if (item.id.startsWith('app_house_')) return 'HOUSE';
  if (item.id.startsWith('app_office_')) return 'OFFICE';
  return 'INDUSTRY';
}

function getPresetGroupForScenario(id: string): PresetGroup {
  if (id === 'SCEN_OFFICE') return 'OFFICE';
  if (id === 'SCEN_INDUSTRY' || id === 'SCEN_UTILITY') return 'INDUSTRY';
  return 'HOUSE';
}

function SectionAccordion({
  title,
  summary,
  defaultOpen = false,
  children,
}: {
  title: string;
  summary?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-xl border border-zinc-200 bg-zinc-50/75 dark:border-zinc-800 dark:bg-zinc-900/50">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors hover:bg-zinc-100/70 dark:hover:bg-zinc-800/50"
      >
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#111113] dark:text-[#FAFAFA]">
            {title}
          </p>
          {!open && summary && (
            <p className="mt-0.5 truncate font-mono text-[10.5px] text-zinc-500 tabular-nums dark:text-zinc-400">
              {summary}
            </p>
          )}
        </div>
        {open ? (
          <ChevronUp className="h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden="true" />
        )}
      </button>
      {open && (
        <div className="space-y-3 border-t border-zinc-200 px-3 py-3 dark:border-zinc-800">
          {children}
        </div>
      )}
    </div>
  );
}

function EditablePriceCell({
  sku,
  unitPriceIdr,
  isCustom,
  onSave,
}: {
  sku: string;
  unitPriceIdr: number;
  isCustom: boolean;
  onSave: (sku: string, price: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(unitPriceIdr));

  const startEdit = () => {
    setDraft(String(unitPriceIdr));
    setEditing(true);
  };

  const commit = () => {
    const parsed = Number(draft.replace(/[^0-9]/g, ''));
    if (Number.isFinite(parsed) && parsed >= 0) {
      onSave(sku, parsed);
    }
    setEditing(false);
  };

  if (editing) {
    return (
      <input
        type="number"
        min={0}
        step={10000}
        autoFocus
        aria-label={`Edit harga satuan ${sku}`}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
          if (e.key === 'Escape') setEditing(false);
        }}
        className="w-28 rounded border border-zinc-900 bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-zinc-950 tabular-nums focus:outline-none dark:border-zinc-100 dark:bg-zinc-950 dark:text-zinc-50"
      />
    );
  }

  return (
    <button
      type="button"
      onClick={startEdit}
      title="Klik untuk mengedit harga satuan sesuai marketplace/supplier"
      className={`group inline-flex items-center gap-1 rounded px-1 py-0.5 font-mono text-[11px] tabular-nums transition-colors hover:bg-zinc-200/80 dark:hover:bg-zinc-800 ${
        isCustom
          ? 'font-semibold text-[#D97706] dark:text-amber-400'
          : 'text-zinc-600 dark:text-zinc-400'
      }`}
    >
      <span className="underline decoration-zinc-300 decoration-dashed underline-offset-2 group-hover:decoration-zinc-600 dark:decoration-zinc-700">
        {formatIdr(unitPriceIdr)}
      </span>
      <Pencil
        className="h-2.5 w-2.5 opacity-60 group-hover:opacity-100"
        aria-hidden="true"
      />
    </button>
  );
}

export function LeftConfigDrawer({
  open,
  onClose,
  activeStep: controlledStep,
  onStepChange,
}: LeftConfigDrawerProps) {
  const [internalStep, setInternalStep] = useState<LeftStepId>('location');
  const activeStep = controlledStep ?? internalStep;
  const setActiveStep = (next: LeftStepId) => {
    setInternalStep(next);
    onStepChange?.(next);
  };
  const scrollBodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [activeStep, open]);
  const scenarioId = useSolarStore((s) => s.scenarioId);
  const [presetGroup, setPresetGroup] = useState<PresetGroup>(() =>
    getPresetGroupForScenario(scenarioId),
  );
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [autoSizedFeedback, setAutoSizedFeedback] = useState(false);
  const [exportFeedback, setExportFeedback] = useState(false);

  useEffect(() => {
    setPresetGroup(getPresetGroupForScenario(scenarioId));
  }, [scenarioId]);

  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] =
    useState<LoadApplianceItem['category']>('electronics');
  const [customWatt, setCustomWatt] = useState('350');
  const [customSurge, setCustomSurge] = useState('1.5');
  const [customQty, setCustomQty] = useState('1');
  const [customDayH, setCustomDayH] = useState('4');
  const [customNightH, setCustomNightH] = useState('2');
  const [formError, setFormError] = useState<string | null>(null);

  const topology = useSolarStore((s) => s.topology);
  const roofType = useSolarStore((s) => s.roofType);
  const roofTiltDeg = useSolarStore((s) => s.roofTiltDeg);
  const pvTiltDeg = useSolarStore((s) => s.pvTiltDeg);
  const roofAzimuthDeg = useSolarStore((s) => s.roofAzimuthDeg);
  const locationPsh = useSolarStore((s) => s.locationPsh);
  const shadingFactor = useSolarStore((s) => s.shadingFactor);
  const treeOffset = useSolarStore((s) => s.treeOffset);
  const trackerEnabled = useSolarStore((s) => s.trackerEnabled);
  const roofLimitClamped = useSolarStore((s) => s.roofLimitClamped);
  const customUnitPrices = useSolarStore((s) => s.customUnitPrices);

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
  const stringsInParallel = useSolarStore((s) => s.stringsInParallel);
  const dcCableSizeMm2 = useSolarStore((s) => s.dcCableSizeMm2);
  const dcCableLengthM = useSolarStore((s) => s.dcCableLengthM);
  const includeMonitoring = useSolarStore((s) => s.includeMonitoring);

  const electricalSummary = useSolarStore((s) => s.electricalSummary);
  const bomItems = useSolarStore((s) => s.bomItems);

  const setTopology = useSolarStore((s) => s.setTopology);
  const setRoofType = useSolarStore((s) => s.setRoofType);
  const setPvTiltDeg = useSolarStore((s) => s.setPvTiltDeg);
  const setRoofAzimuthDeg = useSolarStore((s) => s.setRoofAzimuthDeg);
  const setLocationPsh = useSolarStore((s) => s.setLocationPsh);
  const setShadingFactor = useSolarStore((s) => s.setShadingFactor);
  const setTreeOffset = useSolarStore((s) => s.setTreeOffset);
  const setTrackerEnabled = useSolarStore((s) => s.setTrackerEnabled);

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
  const setArrayDimensions = useSolarStore((s) => s.setArrayDimensions);
  const setStringsInParallel = useSolarStore((s) => s.setStringsInParallel);
  const setDcCable = useSolarStore((s) => s.setDcCable);
  const setIncludeMonitoring = useSolarStore((s) => s.setIncludeMonitoring);
  const setBomUnitPrice = useSolarStore((s) => s.setBomUnitPrice);
  const resetCustomPrices = useSolarStore((s) => s.resetCustomPrices);
  const applyAutoSizing = useSolarStore((s) => s.applyAutoSizing);

  const roofLimit = SCENARIO_ROOF_LIMITS[scenarioId];
  const effectivePvTilt = getEffectivePvTiltDeg(roofTiltDeg, pvTiltDeg);
  const customPriceCount = Object.keys(customUnitPrices).length;

  const currentStepIdx = LEFT_STEPS.findIndex((s) => s.id === activeStep);
  const prevStep = currentStepIdx > 0 ? LEFT_STEPS[currentStepIdx - 1] : null;
  const nextStep =
    currentStepIdx < LEFT_STEPS.length - 1
      ? LEFT_STEPS[currentStepIdx + 1]
      : null;

  const filteredPresets = useMemo(() => {
    if (presetGroup === 'ALL') return APPLIANCE_LIBRARY;
    return APPLIANCE_LIBRARY.filter(
      (item) => getPresetGroup(item) === presetGroup,
    );
  }, [presetGroup]);

  const groupedBom = useMemo(() => {
    const groups: Array<{
      category: BOMItem['category'];
      items: BOMItem[];
      subtotal: number;
    }> = [];

    for (const category of BOM_CATEGORY_ORDER) {
      const items = bomItems.filter((item) => item.category === category);
      if (items.length > 0) {
        const subtotal = items.reduce((acc, item) => acc + item.totalPriceIdr, 0);
        groups.push({ category, items, subtotal });
      }
    }
    return groups;
  }, [bomItems]);

  const handleAutoSizing = () => {
    applyAutoSizing();
    setAutoSizedFeedback(true);
    window.setTimeout(() => setAutoSizedFeedback(false), 2000);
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

  const handleCreateCustomAppliance = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customName.trim();
    const watt = Number(customWatt);
    const surge = Number(customSurge);
    const qty = Math.max(1, Math.floor(Number(customQty) || 1));
    const dayH = Math.max(0, Math.min(12, Number(customDayH) || 0));
    const nightH = Math.max(0, Math.min(12, Number(customNightH) || 0));

    if (!trimmed) {
      setFormError('Nama alat wajib diisi.');
      return;
    }
    if (!Number.isFinite(watt) || watt <= 0) {
      setFormError('Daya (Watt) harus lebih besar dari 0.');
      return;
    }
    if (!Number.isFinite(surge) || surge < 1) {
      setFormError('Surge multiplier minimal 1.0.');
      return;
    }

    addAppliance({
      id: `custom_${Date.now().toString(36)}`,
      name: trimmed,
      category: customCategory,
      ratedWatt: watt,
      surgeMultiplier: surge,
      quantity: qty,
      dayHours: dayH,
      nightHours: nightH,
      powerFactor: 0.9,
    });

    setCustomName('');
    setFormError(null);
    setShowCustomForm(false);
  };

  const handleExportExcel = () => {
    downloadSolarExcel(useSolarStore.getState());
    setExportFeedback(true);
    window.setTimeout(() => setExportFeedback(false), 2200);
  };

  const { loadSummary, sizingRecommendation } = electricalSummary;

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          key="left-config-drawer"
          data-tour="left-drawer"
          initial={{ x: -360, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: -360, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 30 }}
          aria-label="Panel Alur Perancangan PLTS"
          className="cad-panel fixed bottom-[68px] left-2 top-[60px] z-30 flex max-h-[calc(100dvh-8.2rem)] w-[calc(100vw-1rem)] max-w-[356px] flex-col overflow-hidden rounded-xl sm:bottom-[72px] sm:left-3 sm:top-[64px] sm:max-h-[calc(100dvh-8.8rem)]"
        >
          {/* Header & Stepper 4 Langkah */}
          <div className="shrink-0 border-b border-zinc-200 px-3 pt-2.5 pb-2.5 dark:border-zinc-800">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold tracking-tight text-[#111113] dark:text-[#FAFAFA]">
                Alur Perancangan PLTS
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Ciutkan panel konfigurasi"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white dark:focus-visible:ring-zinc-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div
              role="tablist"
              aria-label="Stepper 4 langkah perancangan"
              className="grid grid-cols-4 gap-1 rounded-lg border border-zinc-200 bg-zinc-100/90 p-0.5 dark:border-zinc-800 dark:bg-zinc-900"
            >
              {LEFT_STEPS.map((st) => {
                const selected = activeStep === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveStep(st.id)}
                    className={`rounded-md px-1 py-1.5 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${
                      selected
                        ? 'bg-zinc-900 text-white shadow-sm dark:bg-zinc-100 dark:text-zinc-950'
                        : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100'
                    }`}
                  >
                    {st.num}. {st.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Konten Langkah */}
          <div
            ref={scrollBodyRef}
            data-tour="left-scroll-body"
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 py-3.5"
          >
              {/* LANGKAH 1: LOKASI & ATAP */}
              {activeStep === 'location' && (
                <motion.div
                  key="step-location"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.14 }}
                  className="space-y-4"
                >
                  {/* Tipe Atap & Mounting */}
                  <div>
                    <label
                      htmlFor="roof-type-select"
                      className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
                    >
                      Tipe Atap &amp; Struktur Mounting
                    </label>
                    <select
                      id="roof-type-select"
                      value={roofType}
                      onChange={(e) =>
                        setRoofType(e.target.value as typeof roofType)
                      }
                      className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-xs text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus-visible:ring-zinc-100"
                    >
                      {ROOF_TYPE_OPTIONS.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.label} ({r.mountLabel})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Kemiringan Panel PV + Info Statis Atap */}
                  <div className="space-y-2.5 rounded-xl border border-zinc-200 bg-zinc-50/80 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
                    <div className="flex items-center justify-between text-xs">
                      <label
                        htmlFor="pv-tilt-slider"
                        className="font-semibold text-[#111113] dark:text-[#FAFAFA]"
                      >
                        Sudut Bracket / Tilt Panel PV
                      </label>
                      <span className="font-mono font-bold text-[#D97706] tabular-nums dark:text-amber-400">
                        +{pvTiltDeg}° (Total {effectivePvTilt}°)
                      </span>
                    </div>
                    <input
                      id="pv-tilt-slider"
                      type="range"
                      min={0}
                      max={30}
                      step={1}
                      value={pvTiltDeg}
                      onChange={(e) => setPvTiltDeg(Number(e.target.value))}
                      className="h-1.5 w-full accent-zinc-900 dark:accent-zinc-100"
                    />
                    <p className="flex items-center gap-1.5 text-[10.5px] text-zinc-500 dark:text-zinc-400">
                      <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>
                        Kemiringan atap bangunan statis: {roofTiltDeg}°
                      </span>
                    </p>
                  </div>

                  {/* Opsi Sekunder Lokasi dalam Accordion Ringkas */}
                  <SectionAccordion
                    title="Orientasi, PSH & Pengujian Shading"
                    summary={`Azimuth ${roofAzimuthDeg}° · PSH ${locationPsh.toFixed(1)} jam/hari`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <label
                          htmlFor="azimuth-slider"
                          className="text-zinc-700 dark:text-zinc-300"
                        >
                          Orientasi Azimuth (0° = Utara)
                        </label>
                        <span className="font-mono font-semibold text-[#111113] tabular-nums dark:text-[#FAFAFA]">
                          {roofAzimuthDeg}°
                        </span>
                      </div>
                      <input
                        id="azimuth-slider"
                        type="range"
                        min={-180}
                        max={180}
                        step={5}
                        value={roofAzimuthDeg}
                        onChange={(e) =>
                          setRoofAzimuthDeg(Number(e.target.value))
                        }
                        className="h-1.5 w-full accent-zinc-900 dark:accent-zinc-100"
                      />

                      <div className="flex items-center justify-between pt-1 text-xs">
                        <label
                          htmlFor="psh-slider"
                          className="text-zinc-700 dark:text-zinc-300"
                        >
                          Peak Sun Hours (PSH)
                        </label>
                        <span className="font-mono font-semibold text-[#111113] tabular-nums dark:text-[#FAFAFA]">
                          {locationPsh.toFixed(1)} jam/hari
                        </span>
                      </div>
                      <input
                        id="psh-slider"
                        type="range"
                        min={2.5}
                        max={6.5}
                        step={0.1}
                        value={locationPsh}
                        onChange={(e) => setLocationPsh(Number(e.target.value))}
                        className="h-1.5 w-full accent-zinc-900 dark:accent-zinc-100"
                      />
                    </div>

                    {scenarioId === 'SCEN_UTILITY' && (
                      <div className="flex items-center justify-between border-t border-zinc-200 pt-2.5 dark:border-zinc-800">
                        <div className="flex items-center gap-2">
                          <Compass
                            className="h-4 w-4 text-zinc-700 dark:text-zinc-300"
                            aria-hidden="true"
                          />
                          <div>
                            <p className="text-xs font-semibold text-[#111113] dark:text-[#FAFAFA]">
                              Single-Axis Solar Tracker
                            </p>
                            <p className="text-[10.5px] text-zinc-500 dark:text-zinc-400">
                              Panel mengikuti arah matahari
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={trackerEnabled}
                          onClick={() => setTrackerEnabled(!trackerEnabled)}
                          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${
                            trackerEnabled
                              ? 'bg-zinc-900 dark:bg-zinc-100'
                              : 'bg-zinc-300 dark:bg-zinc-700'
                          }`}
                        >
                          <span
                            className={`block h-5 w-5 translate-y-0.5 rounded-full transition-transform ${
                              trackerEnabled
                                ? 'translate-x-5 bg-white dark:bg-zinc-950'
                                : 'translate-x-0.5 bg-white dark:bg-zinc-300'
                            }`}
                          />
                        </button>
                      </div>
                    )}

                    {scenarioId === 'SCEN_HOUSE' && (
                      <div className="space-y-2 border-t border-zinc-200 pt-2.5 dark:border-zinc-800">
                        <div className="flex items-center gap-1.5">
                          <Trees
                            className="h-3.5 w-3.5 text-zinc-700 dark:text-zinc-300"
                            aria-hidden="true"
                          />
                          <p className="text-xs font-semibold text-[#111113] dark:text-[#FAFAFA]">
                            Posisi Pohon Peneduh (Uji Shading)
                          </p>
                        </div>

                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-zinc-600 dark:text-zinc-400">
                            Geser Sumbu X
                          </span>
                          <span className="font-mono font-semibold tabular-nums">
                            {treeOffset[0].toFixed(1)} m
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-8}
                          max={8}
                          step={0.5}
                          value={treeOffset[0]}
                          aria-label="Geser pohon sumbu X"
                          onChange={(e) =>
                            setTreeOffset([Number(e.target.value), treeOffset[1]])
                          }
                          className="h-1.5 w-full accent-zinc-900 dark:accent-zinc-100"
                        />

                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-zinc-600 dark:text-zinc-400">
                            Geser Sumbu Z
                          </span>
                          <span className="font-mono font-semibold tabular-nums">
                            {treeOffset[1].toFixed(1)} m
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-8}
                          max={8}
                          step={0.5}
                          value={treeOffset[1]}
                          aria-label="Geser pohon sumbu Z"
                          onChange={(e) =>
                            setTreeOffset([treeOffset[0], Number(e.target.value)])
                          }
                          className="h-1.5 w-full accent-zinc-900 dark:accent-zinc-100"
                        />

                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-zinc-600 dark:text-zinc-400">
                            Faktor Bayangan
                          </span>
                          <span className="font-mono font-semibold tabular-nums">
                            {Math.round(shadingFactor * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={0.8}
                          step={0.05}
                          value={shadingFactor}
                          aria-label="Faktor bayangan"
                          onChange={(e) =>
                            setShadingFactor(Number(e.target.value))
                          }
                          className="h-1.5 w-full accent-zinc-900 dark:accent-zinc-100"
                        />
                      </div>
                    )}
                  </SectionAccordion>
                </motion.div>
              )}

              {/* LANGKAH 2: BEBAN LISTRIK */}
              {activeStep === 'loads' && (
                <motion.div
                  key="step-loads"
                  data-tour="left-loads-panel"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.14 }}
                  className="space-y-3"
                >
                  {/* Ringkasan KPI Beban */}
                  <div className="grid grid-cols-3 gap-1.5">
                    <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-2 dark:border-zinc-800 dark:bg-zinc-900">
                      <p className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
                        Energi Harian
                      </p>
                      <p className="mt-0.5 font-mono text-xs font-bold text-[#111113] tabular-nums dark:text-[#FAFAFA]">
                        {(loadSummary.totalDailyEnergyWh / 1000).toFixed(2)} kWh
                      </p>
                      <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                        E<sub>total</sub> / hari
                      </p>
                    </div>
                    <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-2 dark:border-zinc-800 dark:bg-zinc-900">
                      <p className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
                        Daya Puncak
                      </p>
                      <p className="mt-0.5 font-mono text-xs font-bold text-[#0284C7] tabular-nums dark:text-sky-400">
                        {formatPowerW(loadSummary.peakLoadW)}
                      </p>
                      <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                        P<sub>peak</sub> kontinu
                      </p>
                    </div>
                    <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-2 dark:border-zinc-800 dark:bg-zinc-900">
                      <p className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
                        Daya Lonjakan
                      </p>
                      <p className="mt-0.5 font-mono text-xs font-bold text-[#111113] tabular-nums dark:text-[#FAFAFA]">
                        {formatPowerW(loadSummary.maxSurgeLoadW)}
                      </p>
                      <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                        P<sub>surge</sub> sesaat
                      </p>
                    </div>
                  </div>

                  {/* Mode Input */}
                  <div className="grid grid-cols-2 gap-1 rounded-lg border border-zinc-200 bg-zinc-100 p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
                    <button
                      type="button"
                      onClick={() => setLoadInputMode('QUICK')}
                      className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
                        loadInputMode === 'QUICK'
                          ? 'bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-white'
                          : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400'
                      }`}
                    >
                      Input Cepat
                    </button>
                    <button
                      type="button"
                      onClick={() => setLoadInputMode('CUSTOM_APPLIANCES')}
                      className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
                        loadInputMode === 'CUSTOM_APPLIANCES'
                          ? 'bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-white'
                          : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400'
                      }`}
                    >
                      Peralatan ({appliances.length})
                    </button>
                  </div>

                  {loadInputMode === 'QUICK' ? (
                    <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/80 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
                      <div>
                        <label
                          htmlFor="quick-kwh"
                          className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          Total Kebutuhan Energi Harian (kWh/hari)
                        </label>
                        <input
                          id="quick-kwh"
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
                          className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 font-mono text-xs text-zinc-950 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="quick-peak"
                          className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          Estimasi Beban Puncak Serentak (Watt)
                        </label>
                        <input
                          id="quick-peak"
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
                          className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 font-mono text-xs text-zinc-950 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                        />
                      </div>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setShowCustomForm((prev) => !prev)}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-white py-2 text-xs font-semibold text-zinc-900 transition-colors hover:border-zinc-900 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-zinc-400"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {showCustomForm
                            ? 'Tutup Form Custom'
                            : 'Buat Beban Custom'}
                        </span>
                      </button>

                      <AnimatePresence>
                        {showCustomForm && (
                          <motion.form
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            onSubmit={handleCreateCustomAppliance}
                            className="space-y-2 overflow-hidden rounded-xl border border-zinc-300 bg-zinc-50 p-2.5 dark:border-zinc-700 dark:bg-zinc-900"
                          >
                            <div>
                              <label
                                htmlFor="custom-app-name"
                                className="mb-1 block text-[11px] font-medium text-zinc-700 dark:text-zinc-300"
                              >
                                Nama Alat
                              </label>
                              <input
                                id="custom-app-name"
                                type="text"
                                placeholder="Contoh: Pompa Kolam 500W"
                                value={customName}
                                onChange={(e) => setCustomName(e.target.value)}
                                className="w-full rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-xs text-zinc-950 placeholder:text-zinc-400 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                              />
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label
                                  htmlFor="custom-app-cat"
                                  className="mb-1 block text-[11px] text-zinc-600 dark:text-zinc-400"
                                >
                                  Kategori
                                </label>
                                <select
                                  id="custom-app-cat"
                                  value={customCategory}
                                  onChange={(e) =>
                                    setCustomCategory(
                                      e.target
                                        .value as LoadApplianceItem['category'],
                                    )
                                  }
                                  className="w-full rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-xs text-zinc-950 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                                >
                                  {Object.entries(APPLIANCE_CATEGORY_LABELS).map(
                                    ([key, label]) => (
                                      <option key={key} value={key}>
                                        {label}
                                      </option>
                                    ),
                                  )}
                                </select>
                              </div>
                              <div>
                                <label
                                  htmlFor="custom-app-watt"
                                  className="mb-1 block text-[11px] text-zinc-600 dark:text-zinc-400"
                                >
                                  Daya (Watt)
                                </label>
                                <input
                                  id="custom-app-watt"
                                  type="number"
                                  min={1}
                                  value={customWatt}
                                  onChange={(e) => setCustomWatt(e.target.value)}
                                  className="w-full rounded-md border border-zinc-300 bg-white px-2 py-1.5 font-mono text-xs text-zinc-950 tabular-nums dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-4 gap-1.5">
                              <div>
                                <label
                                  htmlFor="custom-app-surge"
                                  className="mb-1 block text-[10px] text-zinc-500"
                                >
                                  Surge (x)
                                </label>
                                <input
                                  id="custom-app-surge"
                                  type="number"
                                  min={1}
                                  step={0.1}
                                  value={customSurge}
                                  onChange={(e) =>
                                    setCustomSurge(e.target.value)
                                  }
                                  className="w-full rounded-md border border-zinc-300 bg-white px-1.5 py-1 font-mono text-xs text-zinc-950 tabular-nums dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                                />
                              </div>
                              <div>
                                <label
                                  htmlFor="custom-app-qty"
                                  className="mb-1 block text-[10px] text-zinc-500"
                                >
                                  Qty
                                </label>
                                <input
                                  id="custom-app-qty"
                                  type="number"
                                  min={1}
                                  value={customQty}
                                  onChange={(e) => setCustomQty(e.target.value)}
                                  className="w-full rounded-md border border-zinc-300 bg-white px-1.5 py-1 font-mono text-xs text-zinc-950 tabular-nums dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                                />
                              </div>
                              <div>
                                <label
                                  htmlFor="custom-app-day"
                                  className="mb-1 block text-[10px] text-zinc-500"
                                >
                                  Siang (jam)
                                </label>
                                <input
                                  id="custom-app-day"
                                  type="number"
                                  min={0}
                                  max={12}
                                  step={0.5}
                                  value={customDayH}
                                  onChange={(e) =>
                                    setCustomDayH(e.target.value)
                                  }
                                  className="w-full rounded-md border border-zinc-300 bg-white px-1.5 py-1 font-mono text-xs text-zinc-950 tabular-nums dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                                />
                              </div>
                              <div>
                                <label
                                  htmlFor="custom-app-night"
                                  className="mb-1 block text-[10px] text-zinc-500"
                                >
                                  Malam (jam)
                                </label>
                                <input
                                  id="custom-app-night"
                                  type="number"
                                  min={0}
                                  max={12}
                                  step={0.5}
                                  value={customNightH}
                                  onChange={(e) =>
                                    setCustomNightH(e.target.value)
                                  }
                                  className="w-full rounded-md border border-zinc-300 bg-white px-1.5 py-1 font-mono text-xs text-zinc-950 tabular-nums dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                                />
                              </div>
                            </div>

                            {formError && (
                              <p className="text-[11px] text-[#DC2626] dark:text-red-400">
                                {formError}
                              </p>
                            )}

                            <button
                              type="submit"
                              className="w-full rounded-md bg-zinc-900 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                            >
                              Simpan ke Daftar Beban
                            </button>
                          </motion.form>
                        )}
                      </AnimatePresence>

                      {/* Daftar Alat Aktif */}
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          Daftar Alat Aktif ({appliances.length})
                        </p>
                        {appliances.length === 0 ? (
                          <div className="rounded-lg border border-dashed border-zinc-300 p-4 text-center text-xs text-zinc-500 dark:border-zinc-700">
                            Daftar beban kosong. Tambah beban di bawah atau
                            buat beban custom.
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            {appliances.map((item) => {
                              const dailyWh =
                                item.ratedWatt *
                                item.quantity *
                                (item.dayHours + item.nightHours);
                              return (
                                <div
                                  key={item.id}
                                  className="rounded-lg border border-zinc-200 bg-white p-2 dark:border-zinc-800 dark:bg-zinc-900/70"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <p className="truncate text-xs font-medium text-[#111113] dark:text-[#FAFAFA]">
                                        {item.name}
                                      </p>
                                      <p className="text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                                        {item.ratedWatt}W | surge{' '}
                                        {item.surgeMultiplier}x |{' '}
                                        <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                                          {formatEnergyKwh(dailyWh)}/hari
                                        </span>
                                      </p>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => removeAppliance(item.id)}
                                      aria-label={`Hapus ${item.name}`}
                                      className="rounded p-1 text-zinc-400 hover:bg-red-50 hover:text-[#DC2626] dark:hover:bg-red-950/50 dark:hover:text-red-400"
                                    >
                                      <Trash2
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />
                                    </button>
                                  </div>

                                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-1">
                                      <span className="text-[10px] text-zinc-500">
                                        Qty
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateAppliance(item.id, {
                                            quantity: Math.max(
                                              1,
                                              item.quantity - 1,
                                            ),
                                          })
                                        }
                                        aria-label={`Kurangi jumlah ${item.name}`}
                                        className="flex h-6 w-6 items-center justify-center rounded border border-zinc-300 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
                                      >
                                        <Minus
                                          className="h-3 w-3"
                                          aria-hidden="true"
                                        />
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
                                        aria-label={`Tambah jumlah ${item.name}`}
                                        className="flex h-6 w-6 items-center justify-center rounded border border-zinc-300 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
                                      >
                                        <Plus
                                          className="h-3 w-3"
                                          aria-hidden="true"
                                        />
                                      </button>
                                    </div>

                                    <div className="flex items-center gap-1.5">
                                      <label className="flex items-center gap-1 text-[10px] text-zinc-500">
                                        <span>Siang</span>
                                        <input
                                          type="number"
                                          min={0}
                                          max={12}
                                          step={0.5}
                                          value={item.dayHours}
                                          onChange={(e) =>
                                            updateAppliance(item.id, {
                                              dayHours: Math.max(
                                                0,
                                                Math.min(
                                                  12,
                                                  Number(e.target.value) || 0,
                                                ),
                                              ),
                                            })
                                          }
                                          className="w-11 rounded border border-zinc-300 bg-zinc-50 px-1 py-0.5 text-center font-mono text-[11px] text-zinc-900 tabular-nums dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                                        />
                                      </label>
                                      <label className="flex items-center gap-1 text-[10px] text-zinc-500">
                                        <span>Malam</span>
                                        <input
                                          type="number"
                                          min={0}
                                          max={12}
                                          step={0.5}
                                          value={item.nightHours}
                                          onChange={(e) =>
                                            updateAppliance(item.id, {
                                              nightHours: Math.max(
                                                0,
                                                Math.min(
                                                  12,
                                                  Number(e.target.value) || 0,
                                                ),
                                              ),
                                            })
                                          }
                                          className="w-11 rounded border border-zinc-300 bg-zinc-50 px-1 py-0.5 text-center font-mono text-[11px] text-zinc-900 tabular-nums dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                                        />
                                      </label>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Tambah Beban */}
                      <div className="space-y-2 border-t border-zinc-200 pt-2.5 dark:border-zinc-800">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          Tambah Beban
                        </p>
                        <div className="grid grid-cols-4 gap-1">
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
                              onClick={() => setPresetGroup(g.id)}
                              className={`rounded-md border py-1 text-[11px] font-medium transition-colors ${
                                presetGroup === g.id
                                  ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                                  : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'
                              }`}
                            >
                              {g.label}
                            </button>
                          ))}
                        </div>

                        <div className="grid max-h-44 grid-cols-1 gap-1 overflow-y-auto pr-0.5">
                          {filteredPresets.map((preset) => (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => handleAddPreset(preset)}
                              className="flex items-center justify-between rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-left transition-colors hover:border-zinc-400 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-zinc-600"
                            >
                              <span className="truncate pr-2 text-xs text-zinc-800 dark:text-zinc-200">
                                {preset.name}
                              </span>
                              <span className="shrink-0 text-[11px] font-semibold text-zinc-500 tabular-nums dark:text-zinc-400">
                                + {preset.ratedWatt}W
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </motion.div>
              )}

              {/* LANGKAH 3: PERANGKAT & DIMENSI ARRAY */}
              {activeStep === 'equipment' && (
                <motion.div
                  key="step-equipment"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.14 }}
                  className="space-y-4"
                >
                  {/* Auto-Sizing IEC */}
                  <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#111113] dark:text-[#FAFAFA]">
                          Rekomendasi IEC / SNI
                        </p>
                        <p className="mt-0.5 text-[11px] text-zinc-600 tabular-nums dark:text-zinc-400">
                          {sizingRecommendation.recommendedPanelCount} panel ·
                          Inv min {formatPowerW(sizingRecommendation.minInverterW)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleAutoSizing}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-zinc-900 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                      >
                        <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {autoSizedFeedback ? 'Diterapkan' : 'Auto-Sizing'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Topologi */}
                  <div>
                    <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Topologi Sistem
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {TOPOLOGY_OPTIONS.map((opt) => {
                        const active = topology === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setTopology(opt.id)}
                            aria-pressed={active}
                            className={`rounded-lg border py-1.5 text-xs font-semibold transition-colors ${
                              active
                                ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                                : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* PV, Inverter, SCC, Baterai */}
                  <div className="space-y-4">
                    <div
                      data-tour="left-equipment-panel"
                      className="space-y-4 rounded-xl"
                    >
                      <div>
                        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          Modul Panel Surya (PV)
                        </p>
                        <PvModuleSelector
                          selectedPvId={selectedPvId}
                          onSelectPv={setSelectedPvId}
                          compact
                        />
                      </div>

                      <div>
                        <div className="mb-1.5 flex items-center justify-between">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                            Inverter
                          </p>
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] text-zinc-500">Unit:</span>
                            <button
                              type="button"
                              onClick={() => setInverterCount(inverterCount - 1)}
                              disabled={inverterCount <= 1}
                              aria-label="Kurangi unit inverter"
                              className="flex h-5 w-5 items-center justify-center rounded border border-zinc-300 bg-white text-zinc-700 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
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
                              className="flex h-5 w-5 items-center justify-center rounded border border-zinc-300 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                            >
                              <Plus className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                        <InverterSelector
                          selectedInverterId={selectedInverterId}
                          topology={topology}
                          onSelectInverter={setSelectedInverterId}
                          compact
                        />
                      </div>
                    </div>

                    {topology === 'OFF_GRID' && (
                      <div>
                        <label
                          htmlFor="scc-select"
                          className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
                        >
                          Solar Charge Controller (SCC)
                        </label>
                        <select
                          id="scc-select"
                          value={selectedSccId ?? ''}
                          onChange={(e) =>
                            setSelectedSccId(e.target.value || null)
                          }
                          className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                        >
                          <option value="">Tanpa SCC Eksternal</option>
                          {SOLAR_CATALOG.sccs.map((scc) => (
                            <option key={scc.id} value={scc.id}>
                              {scc.brand} {scc.model} ({scc.type === 'MPPT' ? 'MPPT' : 'PWM'} ·{' '}
                              {scc.maxChargeCurrentA}A)
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {topology !== 'ON_GRID' && (
                      <div className="space-y-2 rounded-xl border border-zinc-200 bg-zinc-50/80 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
                        <div className="flex items-center justify-between">
                          <label
                            htmlFor="battery-select"
                            className="text-[11px] font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-400"
                          >
                            Bank Baterai
                          </label>
                          <span className="font-mono text-[11px] font-semibold text-[#059669] tabular-nums dark:text-emerald-400">
                            {electricalSummary.totalBatteryKwh.toFixed(2)} kWh
                          </span>
                        </div>
                        <select
                          id="battery-select"
                          value={selectedBatteryId ?? ''}
                          onChange={(e) =>
                            setSelectedBatteryId(e.target.value || null)
                          }
                          className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                        >
                          {SOLAR_CATALOG.batteries.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.brand} {b.model} ({(b.energyWh / 1000).toFixed(2)} kWh)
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
                              aria-label="Kurangi jumlah baterai"
                              className="flex h-7 w-7 items-center justify-center rounded-md border border-zinc-300 bg-white text-zinc-700 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
                            >
                              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <span className="min-w-[26px] text-center font-mono text-xs font-semibold tabular-nums">
                              {batteryUnitCount}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setBatteryUnitCount(batteryUnitCount + 1)
                              }
                              aria-label="Tambah jumlah baterai"
                              className="flex h-7 w-7 items-center justify-center rounded-md border border-zinc-300 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Opsi Sekunder 1: Susunan Array & String (Lipatan Ringkas) */}
                  <SectionAccordion
                    title="Susunan Array & String"
                    summary={`${electricalSummary.totalPanels} panel (${electricalSummary.installedPvKwp.toFixed(2)} kWp) · ${electricalSummary.panelsPerString}S × ${electricalSummary.stringsInParallel}P`}
                  >
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label
                          htmlFor="array-rows"
                          className="mb-1 block text-[10px] text-zinc-500"
                        >
                          Baris (maks {roofLimit.maxRows})
                        </label>
                        <input
                          id="array-rows"
                          type="number"
                          min={1}
                          max={roofLimit.maxRows}
                          value={arrayRows}
                          onChange={(e) =>
                            setArrayDimensions(
                              Math.max(1, Number(e.target.value) || 1),
                              arrayCols,
                            )
                          }
                          className="w-full rounded-md border border-zinc-300 bg-white px-2 py-1.5 font-mono text-xs text-zinc-950 tabular-nums dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="array-cols"
                          className="mb-1 block text-[10px] text-zinc-500"
                        >
                          Kolom (maks {roofLimit.maxCols})
                        </label>
                        <input
                          id="array-cols"
                          type="number"
                          min={1}
                          max={roofLimit.maxCols}
                          value={arrayCols}
                          onChange={(e) =>
                            setArrayDimensions(
                              arrayRows,
                              Math.max(1, Number(e.target.value) || 1),
                            )
                          }
                          className="w-full rounded-md border border-zinc-300 bg-white px-2 py-1.5 font-mono text-xs text-zinc-950 tabular-nums dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="array-strings"
                          className="mb-1 block text-[10px] text-zinc-500"
                        >
                          String Paralel
                        </label>
                        <input
                          id="array-strings"
                          type="number"
                          min={1}
                          max={Math.max(1, arrayRows * arrayCols)}
                          value={stringsInParallel}
                          onChange={(e) =>
                            setStringsInParallel(
                              Math.max(1, Number(e.target.value) || 1),
                            )
                          }
                          className="w-full rounded-md border border-zinc-300 bg-white px-2 py-1.5 font-mono text-xs text-zinc-950 tabular-nums dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                        />
                      </div>
                    </div>

                    <p className="text-[10.5px] text-zinc-500 tabular-nums dark:text-zinc-400">
                      Batas atap: {roofLimit.usableWidthM}m x{' '}
                      {roofLimit.usableLengthM}m (maks {roofLimit.maxRows}x
                      {roofLimit.maxCols} panel)
                    </p>

                    {roofLimitClamped && (
                      <div className="flex items-start gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200">
                        <Info
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D97706]"
                          aria-hidden="true"
                        />
                        <span>
                          Panel dibatasi ke kapasitas atap ({roofLimit.maxRows}x
                          {roofLimit.maxCols} panel).
                        </span>
                      </div>
                    )}
                  </SectionAccordion>

                  {/* Opsi Sekunder 2: Kabel DC & Paket Monitoring (Lipatan Ringkas) */}
                  <SectionAccordion
                    title="Kabel DC & Paket Monitoring"
                    summary={`${dcCableSizeMm2} mm2 · ${dcCableLengthM}m · Drop ${electricalSummary.dcVoltageDropPct.toFixed(2)}%`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                          Kabel PV DC (H1Z2Z2-K)
                        </span>
                        <span
                          className={`font-mono text-[11px] font-semibold tabular-nums ${
                            electricalSummary.dcVoltageDropPct > 1.5
                              ? 'text-[#D97706]'
                              : 'text-[#059669] dark:text-emerald-400'
                          }`}
                        >
                          Drop {electricalSummary.dcVoltageDropPct.toFixed(2)}%
                        </span>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5">
                        {DC_CABLE_OPTIONS.map((size) => {
                          const active = dcCableSizeMm2 === size;
                          return (
                            <button
                              key={size}
                              type="button"
                              onClick={() => setDcCable(size, dcCableLengthM)}
                              aria-pressed={active}
                              className={`rounded-md border py-1.5 font-mono text-xs font-medium tabular-nums transition-colors ${
                                active
                                  ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                                  : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300'
                              }`}
                            >
                              {size} mm2
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between pt-1 text-xs">
                        <label
                          htmlFor="dc-cable-len"
                          className="text-zinc-600 dark:text-zinc-400"
                        >
                          Panjang Kabel (1 arah)
                        </label>
                        <span className="font-mono font-semibold tabular-nums">
                          {dcCableLengthM} m
                        </span>
                      </div>
                      <input
                        id="dc-cable-len"
                        type="range"
                        min={3}
                        max={60}
                        step={1}
                        value={dcCableLengthM}
                        onChange={(e) =>
                          setDcCable(dcCableSizeMm2, Number(e.target.value))
                        }
                        className="h-1.5 w-full accent-zinc-900 dark:accent-zinc-100"
                      />
                    </div>

                    <div className="flex items-start justify-between gap-2.5 border-t border-zinc-200 pt-2.5 dark:border-zinc-800">
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-[#111113] dark:text-[#FAFAFA]">
                          <Gauge
                            className="h-3.5 w-3.5 shrink-0 text-[#0284C7]"
                            aria-hidden="true"
                          />
                          <span>Paket Monitoring &amp; Sensor</span>
                        </p>
                        <p className="mt-0.5 text-[10.5px] leading-snug text-zinc-500 dark:text-zinc-400">
                          Data Logger, Smart Meter &amp; CT Sensor
                          {scenarioId === 'SCEN_UTILITY' ||
                          electricalSummary.installedPvWp >= 200000
                            ? ' + Pyranometer & Stasiun Cuaca'
                            : ''}
                          .
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={includeMonitoring}
                        aria-label="Aktifkan Paket Monitoring dan Sensor"
                        onClick={() => setIncludeMonitoring(!includeMonitoring)}
                        className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-bold transition-colors ${
                          includeMonitoring
                            ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                            : 'border-zinc-300 bg-white text-zinc-600 hover:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-400'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            includeMonitoring ? 'bg-emerald-400' : 'bg-zinc-400'
                          }`}
                        />
                        <span>{includeMonitoring ? 'ON' : 'OFF'}</span>
                      </button>
                    </div>
                  </SectionAccordion>
                </motion.div>
              )}

              {/* LANGKAH 4: RAB & HARGA SATUAN EDITABLE */}
              {activeStep === 'rab' && (
                <motion.div
                  key="step-rab"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.14 }}
                  className="space-y-3"
                >
                  {/* Grand Total CAPEX */}
                  <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Grand Total CAPEX (RAB)
                      </p>
                      {customPriceCount > 0 && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#D97706] dark:bg-amber-950/60 dark:text-amber-400">
                          {customPriceCount} harga kustom
                        </span>
                      )}
                    </div>
                    <p className="mt-1 font-mono text-lg font-bold text-[#111113] tabular-nums dark:text-[#FAFAFA]">
                      {formatIdr(electricalSummary.totalCapexIdr)}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                      {bomItems.length} komponen |{' '}
                      {electricalSummary.installedPvKwp.toFixed(2)} kWp terpasang
                    </p>
                  </div>

                  {/* Catatan Harga Referensi + Tombol Reset */}
                  <div className="flex items-start justify-between gap-2 rounded-lg border border-zinc-200 bg-white px-2.5 py-2 dark:border-zinc-800 dark:bg-zinc-900/60">
                    <p className="text-[11px] leading-snug text-zinc-600 dark:text-zinc-400">
                      Klik harga satuan untuk menyesuaikan dengan supplier Anda.
                    </p>
                    <button
                      type="button"
                      onClick={resetCustomPrices}
                      disabled={customPriceCount === 0}
                      title="Kembalikan seluruh harga ke estimasi katalog referensi"
                      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-[10px] font-semibold text-zinc-700 transition-colors hover:border-zinc-400 hover:bg-zinc-100 disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      <span>Reset Harga Referensi</span>
                    </button>
                  </div>

                  {/* Tabel BOM per Kategori dengan Harga Satuan Editable */}
                  <div className="space-y-2.5">
                    {groupedBom.map((group) => (
                      <div
                        key={group.category}
                        className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/60"
                      >
                        <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-2.5 py-1.5 dark:border-zinc-800 dark:bg-zinc-900">
                          <span className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                            {group.category}
                          </span>
                          <span className="font-mono text-[11px] font-bold text-[#111113] tabular-nums dark:text-[#FAFAFA]">
                            {formatIdr(group.subtotal)}
                          </span>
                        </div>
                        <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                          {group.items.map((item) => {
                            const isCustom =
                              customUnitPrices[item.sku] !== undefined;
                            return (
                              <div
                                key={item.sku}
                                className="flex items-start justify-between gap-2 px-2.5 py-2"
                              >
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-medium text-[#111113] dark:text-[#FAFAFA]">
                                    {item.name}
                                  </p>
                                  <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] text-zinc-500 dark:text-zinc-400">
                                    <span className="font-mono tabular-nums">
                                      {item.quantity} {item.unit} x
                                    </span>
                                    <EditablePriceCell
                                      sku={item.sku}
                                      unitPriceIdr={item.unitPriceIdr}
                                      isCustom={isCustom}
                                      onSave={setBomUnitPrice}
                                    />
                                  </div>
                                </div>
                                <span className="shrink-0 font-mono text-xs font-semibold text-[#111113] tabular-nums dark:text-zinc-100">
                                  {formatIdr(item.totalPriceIdr)}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleExportExcel}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-zinc-900 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                  >
                    <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {exportFeedback
                        ? 'RAB Excel Diunduh'
                        : 'Export RAB (.xlsx)'}
                    </span>
                  </button>
                </motion.div>
              )}
          </div>

          {/* Footer Navigasi Langkah */}
          <div className="flex shrink-0 items-center justify-between border-t border-zinc-200 bg-zinc-50/90 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900/90">
            {prevStep ? (
              <button
                type="button"
                onClick={() => setActiveStep(prevStep.id)}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-zinc-600 transition-colors hover:bg-zinc-200/70 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
              >
                <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                <span>
                  {prevStep.num}. {prevStep.label}
                </span>
              </button>
            ) : (
              <span className="text-[10.5px] font-medium text-zinc-400 tabular-nums">
                Langkah 1 / 4
              </span>
            )}

            {nextStep ? (
              <button
                type="button"
                onClick={() => setActiveStep(nextStep.id)}
                className="inline-flex items-center gap-1 rounded-md bg-zinc-900 px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
              >
                <span>
                  Lanjut: {nextStep.num}. {nextStep.label}
                </span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </button>
            ) : (
              <span className="text-[10.5px] font-medium text-zinc-500 tabular-nums">
                Langkah 4 / 4
              </span>
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
