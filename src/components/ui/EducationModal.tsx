import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  BookOpen,
  Calculator,
  CheckCircle2,
  Compass,
  HardHat,
  Layers,
  ShieldAlert,
  ShieldCheck,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { getComponentFocusPose } from '@/components/canvas/sceneLayout';
import { SOLAR_CATALOG } from '@/data/catalog';
import { resolvePvModule, useSolarStore } from '@/store/useSolarStore';
import type { ComponentEducationEntry } from '@/types/solar';
import { ComponentDiagram } from './ComponentDiagrams';
import {
  EDUCATION_CATEGORIES,
  EDUCATION_RICH_META,
  K3_EDUCATION_ENTRIES,
  getCategoryForEntry,
  type EducationCategoryId,
  type FormulaPart,
  type StructuredFormula,
} from './educationContent';
import { resolveEducationKey } from './formatters';

export interface EducationModalProps {
  open: boolean;
  initialTopicId?: string | null;
  onClose: () => void;
}

const CATEGORY_ICONS: Record<EducationCategoryId, typeof Layers> = {
  array_structure: Layers,
  power_storage: Zap,
  protection_grounding: ShieldCheck,
  k3_field: HardHat,
};

function renderFormulaPart(part: FormulaPart, key: string): React.ReactNode {
  switch (part.kind) {
    case 'text':
      return <span key={key}>{part.value}</span>;
    case 'op':
      return (
        <span key={key} className="mx-1 text-zinc-500 dark:text-zinc-400">
          {part.value}
        </span>
      );
    case 'var':
      return (
        <span key={key} className="inline-flex items-baseline font-semibold italic">
          <span>{part.sym}</span>
          {part.sub && (
            <sub className="ml-[1px] not-italic text-[0.72em] leading-none text-zinc-600 dark:text-zinc-300">
              {part.sub}
            </sub>
          )}
          {part.sup && (
            <sup className="ml-[1px] not-italic text-[0.72em] leading-none text-zinc-600 dark:text-zinc-300">
              {part.sup}
            </sup>
          )}
        </span>
      );
    case 'bracket':
      return (
        <span key={key} className="inline-flex items-center">
          <span className="text-zinc-500 dark:text-zinc-400">{part.open}</span>
          <span className="inline-flex flex-wrap items-center">
            {part.inner.map((child, idx) =>
              renderFormulaPart(child, `${key}-b-${idx}`),
            )}
          </span>
          <span className="text-zinc-500 dark:text-zinc-400">{part.close}</span>
        </span>
      );
    case 'frac':
      return (
        <span
          key={key}
          className="mx-1 inline-flex flex-col items-center align-middle leading-tight"
        >
          <span className="border-b border-zinc-700 px-1.5 pb-0.5 text-[0.92em] dark:border-zinc-300">
            {part.num.map((child, idx) =>
              renderFormulaPart(child, `${key}-n-${idx}`),
            )}
          </span>
          <span className="px-1.5 pt-0.5 text-[0.92em]">
            {part.den.map((child, idx) =>
              renderFormulaPart(child, `${key}-d-${idx}`),
            )}
          </span>
        </span>
      );
  }
}

function FormulaBlock({ formula }: { formula: StructuredFormula }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-3.5 shadow-sm dark:border-zinc-700/80 dark:bg-zinc-950">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {formula.label && (
          <p className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-200">
            {formula.label}
          </p>
        )}
        {formula.unit && (
          <span className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
            Satuan: {formula.unit}
          </span>
        )}
      </div>

      {/* Blok Persamaan Matematika Rapi dengan Pecahan & Sub/Superscript */}
      <div
        role="math"
        aria-label={formula.label ?? 'Rumus teknis'}
        className="mt-2.5 overflow-x-auto rounded-lg border border-zinc-200/80 bg-zinc-50 px-3.5 py-3 text-sm text-[#111113] dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-[#FAFAFA]"
      >
        <div className="inline-flex min-w-0 flex-wrap items-center gap-y-2 font-mono text-[13.5px] leading-relaxed sm:text-[14.5px]">
          <span className="inline-flex items-center font-bold text-[#B45309] dark:text-amber-400">
            {formula.lhs.map((part, idx) =>
              renderFormulaPart(part, `lhs-${idx}`),
            )}
          </span>
          <span className="mx-2 font-bold text-zinc-600 dark:text-zinc-300">
            {formula.op ?? '='}
          </span>
          <span className="inline-flex flex-wrap items-center">
            {formula.rhs.map((part, idx) =>
              renderFormulaPart(part, `rhs-${idx}`),
            )}
          </span>
        </div>
      </div>

      {formula.condition && (
        <p className="mt-2 rounded-md bg-amber-50/80 px-2.5 py-1.5 text-[11px] font-medium text-[#92400E] dark:bg-amber-950/35 dark:text-amber-300">
          {formula.condition}
        </p>
      )}

      {/* Keterangan Variabel Lengkap */}
      {formula.variables.length > 0 && (
        <div className="mt-3 border-t border-zinc-100 pt-2.5 dark:border-zinc-800">
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Keterangan Variabel
          </p>
          <dl className="grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-2">
            {formula.variables.map((item, idx) => (
              <div
                key={`${item.sym}-${item.sub ?? idx}`}
                className="flex items-baseline gap-2 text-xs"
              >
                <dt className="shrink-0 rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold italic text-[#111113] dark:bg-zinc-800 dark:text-zinc-100">
                  {item.sym}
                  {item.sub && (
                    <sub className="ml-[1px] not-italic text-[0.72em]">
                      {item.sub}
                    </sub>
                  )}
                  {item.sup && (
                    <sup className="ml-[1px] not-italic text-[0.72em]">
                      {item.sup}
                    </sup>
                  )}
                </dt>
                <dd className="min-w-0 leading-snug text-zinc-600 dark:text-zinc-300">
                  <span>{item.meaning}</span>{' '}
                  <span className="font-mono text-[10.5px] text-zinc-500 dark:text-zinc-400">
                    ({item.unit})
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}

export function EducationModal({
  open,
  initialTopicId,
  onClose,
}: EducationModalProps) {
  const scenarioId = useSolarStore((s) => s.scenarioId);
  const topology = useSolarStore((s) => s.topology);
  const roofType = useSolarStore((s) => s.roofType);
  const pvTiltDeg = useSolarStore((s) => s.pvTiltDeg);
  const roofAzimuthDeg = useSolarStore((s) => s.roofAzimuthDeg);
  const selectedPvId = useSolarStore((s) => s.selectedPvId);
  const selectedBatteryId = useSolarStore((s) => s.selectedBatteryId);
  const batteryUnitCount = useSolarStore((s) => s.batteryUnitCount);
  const electricalSummary = useSolarStore((s) => s.electricalSummary);
  const explodedTargets = useSolarStore((s) => s.explodedTargets);
  const selectedComponent3D = useSolarStore((s) => s.selectedComponent3D);
  const setSelectedComponent3D = useSolarStore((s) => s.setSelectedComponent3D);

  const allEducationMap = useMemo<Record<string, ComponentEducationEntry>>(
    () => ({
      ...SOLAR_CATALOG.education,
      ...K3_EDUCATION_ENTRIES,
    }),
    [],
  );
  const educationKeys = useMemo(
    () => Object.keys(allEducationMap),
    [allEducationMap],
  );

  const [activeTopicId, setActiveTopicId] = useState<string>(() =>
    resolveEducationKey(initialTopicId ?? selectedComponent3D, educationKeys),
  );

  useEffect(() => {
    if (!open) return;
    const candidate = initialTopicId ?? selectedComponent3D;
    if (candidate) {
      setActiveTopicId(resolveEducationKey(candidate, educationKeys));
    }
  }, [open, initialTopicId, selectedComponent3D, educationKeys]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const pvSpec = useMemo(() => resolvePvModule(selectedPvId), [selectedPvId]);
  const hasBattery = Boolean(selectedBatteryId && batteryUnitCount > 0);
  const isMountingExploded = Boolean(explodedTargets.l_feet_1);

  const focusPoseById = useMemo(() => {
    const map: Record<string, ReturnType<typeof getComponentFocusPose>> = {};
    for (const key of educationKeys) {
      const meta = EDUCATION_RICH_META[key];
      if (!meta?.has3DPose) {
        map[key] = null;
        continue;
      }
      map[key] = getComponentFocusPose({
        componentId: key,
        scenarioId,
        roofType,
        pvTiltDeg,
        roofAzimuthDeg,
        mounting: electricalSummary.mounting,
        pvSpec,
        isMountingExploded,
        topology,
        hasBattery,
      });
    }
    return map;
  }, [
    educationKeys,
    scenarioId,
    roofType,
    pvTiltDeg,
    roofAzimuthDeg,
    electricalSummary.mounting,
    pvSpec,
    isMountingExploded,
    topology,
    hasBattery,
  ]);

  const activeEdu =
    allEducationMap[activeTopicId] ??
    allEducationMap.pv_module ??
    Object.values(allEducationMap)[0];
  const activeCategoryId: EducationCategoryId = getCategoryForEntry(activeEdu.id);
  const activeCategory =
    EDUCATION_CATEGORIES.find((c) => c.id === activeCategoryId) ??
    EDUCATION_CATEGORIES[0];
  const activeRichMeta =
    EDUCATION_RICH_META[activeEdu.id] ?? EDUCATION_RICH_META.pv_module;

  const activeFocusPose = focusPoseById[activeEdu.id] ?? null;
  const isInstalledInActive3D =
    activeRichMeta.has3DPose && activeFocusPose !== null;
  const isUninstalledPhysicalComponent =
    activeRichMeta.has3DPose && activeFocusPose === null;

  const handleFocusIn3D = () => {
    if (!isInstalledInActive3D) return;
    setSelectedComponent3D(activeEdu.id);
    window.dispatchEvent(
      new CustomEvent('solarsim:focus-component', {
        detail: { componentId: activeEdu.id },
      }),
    );
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="education-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          role="dialog"
          aria-modal="true"
          aria-label="Ensiklopedia Komponen dan Materi Teknis PLTS"
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/65 p-2 backdrop-blur-sm sm:p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.985, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.985, y: 8 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="cad-panel flex h-[90dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl"
          >
            {/* Header Modal */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-200 px-4 py-3 sm:px-6 dark:border-zinc-800">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100">
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate text-sm font-bold tracking-tight text-[#111113] sm:text-base dark:text-[#FAFAFA]">
                      Ensiklopedia Komponen &amp; Materi Teknis BPVP
                    </h2>
                    <span className="hidden rounded border border-zinc-200 bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-700 sm:inline-block dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                      {educationKeys.length} Topik
                    </span>
                  </div>
                  <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                    4 Kategori Lengkap (Array, Daya &amp; Baterai, Proteksi &amp;
                    Grounding, K3 &amp; Lapangan)
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup jendela edukasi"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white dark:focus-visible:ring-zinc-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Body: Navigasi Kategori Kiri + Konten Detail Kanan */}
            <div className="flex min-h-0 flex-1 flex-col md:flex-row">
              {/* Mobile/Tablet: Pemilih Kategori & Topik Horizontal */}
              <div className="shrink-0 space-y-2 border-b border-zinc-200 bg-zinc-50/80 p-3 md:hidden dark:border-zinc-800 dark:bg-zinc-900/60">
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {EDUCATION_CATEGORIES.map((cat) => {
                    const isCatActive = cat.id === activeCategoryId;
                    const Icon = CATEGORY_ICONS[cat.id];
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          if (!cat.entryIds.includes(activeEdu.id)) {
                            setActiveTopicId(cat.entryIds[0]);
                          }
                        }}
                        className={`flex items-center justify-between gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                          isCatActive
                            ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                            : 'border-zinc-200 bg-white text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-1 truncate">
                          <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span className="truncate">{cat.shortLabel}</span>
                        </span>
                        <span className="font-mono text-[10px] opacity-75">
                          {cat.entryIds.length}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <select
                  aria-label={`Pilih topik dalam kategori ${activeCategory.label}`}
                  value={activeEdu.id}
                  onChange={(e) => setActiveTopicId(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-xs font-medium text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                >
                  {activeCategory.entryIds.map((id) => {
                    const entry = allEducationMap[id];
                    if (!entry) return null;
                    return (
                      <option key={id} value={id}>
                        {entry.name}
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Desktop Sidebar Kiri: 4 Kategori & 23 Topik */}
              <aside
                aria-label="Navigasi kategori dan topik edukasi"
                className="hidden w-72 shrink-0 overflow-y-auto overscroll-contain border-r border-zinc-200 bg-zinc-50/70 p-3.5 md:block dark:border-zinc-800 dark:bg-zinc-900/45"
              >
                <div className="space-y-4">
                  {EDUCATION_CATEGORIES.map((cat) => {
                    const Icon = CATEGORY_ICONS[cat.id];
                    return (
                      <div key={cat.id} className="space-y-1.5">
                        <div className="flex items-center justify-between px-1">
                          <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{cat.label}</span>
                          </span>
                          <span className="font-mono text-[10px] font-semibold text-zinc-400 tabular-nums">
                            {cat.entryIds.length}
                          </span>
                        </div>

                        <div className="space-y-1">
                          {cat.entryIds.map((id) => {
                            const entry = allEducationMap[id];
                            if (!entry) return null;
                            const isSelected = activeEdu.id === id;
                            const rich = EDUCATION_RICH_META[id];
                            const notInstalled =
                              Boolean(rich?.has3DPose) && focusPoseById[id] === null;
                            return (
                              <button
                                key={id}
                                type="button"
                                onClick={() => setActiveTopicId(id)}
                                aria-current={isSelected ? 'true' : undefined}
                                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${
                                  isSelected
                                    ? 'bg-zinc-900 font-semibold text-white shadow-sm dark:bg-zinc-100 dark:text-zinc-950'
                                    : 'text-zinc-700 hover:bg-zinc-200/70 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800/80 dark:hover:text-white'
                                }`}
                              >
                                <span className="min-w-0 truncate">
                                  {entry.name}
                                </span>
                                {notInstalled && (
                                  <span
                                    title="Tidak terpasang di skenario aktif"
                                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                      isSelected
                                        ? 'bg-amber-300 dark:bg-amber-600'
                                        : 'bg-zinc-400 dark:bg-zinc-600'
                                    }`}
                                  />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </aside>

              {/* Konten Detail Lengkap di Kanan */}
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
                <article className="mx-auto max-w-3xl space-y-5">
                  {/* Header Topik + Sinkronisasi Komponen Aktif 3D */}
                  <div className="space-y-3 border-b border-zinc-200 pb-4 dark:border-zinc-800">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        {activeCategory.label}
                      </span>

                      {isInstalledInActive3D && (
                        <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-[#059669] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Terpasang di skenario aktif</span>
                        </span>
                      )}

                      {isUninstalledPhysicalComponent && (
                        <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-[#B45309] dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                          <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Tidak terpasang di skenario aktif</span>
                        </span>
                      )}

                      {!activeRichMeta.has3DPose && (
                        <span className="inline-flex items-center gap-1.5 rounded-md border border-zinc-300 bg-zinc-100 px-2.5 py-1 text-[11px] font-semibold text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                          <HardHat className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Panduan K3 &amp; Lapangan</span>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <h3 className="text-lg font-bold tracking-tight text-[#111113] sm:text-xl dark:text-[#FAFAFA]">
                          {activeEdu.name}
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
                          {activeEdu.shortRole}
                        </p>
                      </div>

                      {isInstalledInActive3D && (
                        <button
                          type="button"
                          onClick={handleFocusIn3D}
                          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white dark:focus-visible:ring-zinc-100"
                        >
                          <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Fokus Kamera 3D ke Komponen Ini</span>
                        </button>
                      )}
                    </div>

                    {/* 3 Angka Kunci */}
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {activeRichMeta.keyFigures.map((fig) => (
                        <div
                          key={fig.label}
                          className="rounded-xl border border-zinc-200 bg-zinc-50/90 px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/70"
                        >
                          <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                            {fig.label}
                          </p>
                          <p className="mt-0.5 font-mono text-sm font-bold text-[#111113] tabular-nums dark:text-[#FAFAFA]">
                            {fig.value}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Diagram Skematis & Spesifikasi Standar */}
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                    <div className="lg:col-span-7">
                      <ComponentDiagram
                        componentId={activeEdu.id}
                        title={activeEdu.name}
                      />
                    </div>

                    <div className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-zinc-50/80 p-3.5 lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900/60">
                      <div className="space-y-3">
                        <div>
                          <p className="text-[10.5px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                            Ringkasan Spesifikasi
                          </p>
                          <p className="mt-1 font-mono text-xs leading-relaxed font-medium text-[#111113] tabular-nums dark:text-zinc-100">
                            {activeEdu.keySpecsSummary}
                          </p>
                        </div>

                        <div className="border-t border-zinc-200 pt-2.5 dark:border-zinc-800">
                          <p className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Standar Acuan IEC / SNI</span>
                          </p>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {activeEdu.relatedStandards.map((std) => (
                              <span
                                key={std}
                                className="rounded-md border border-zinc-200 bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                              >
                                {std}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>

                      {isUninstalledPhysicalComponent && (
                        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50/90 px-2.5 py-2 text-[11px] leading-snug text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200">
                          Komponen ini tidak terpasang pada tipe atap, jumlah
                          kolom, atau topologi aktif saat ini, sehingga fokus
                          kamera 3D dinonaktifkan.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Prinsip & Cara Kerja Lengkap */}
                  <section className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Cara Kerja &amp; Fungsi Teknis
                    </h4>
                    <p className="mt-2 text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">
                      {activeEdu.howItWorks}
                    </p>
                  </section>

                  {/* Materi Teknis & Rumus Matematika BPVP */}
                  <section className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Calculator
                        className="h-4 w-4 text-[#D97706] dark:text-amber-400"
                        aria-hidden="true"
                      />
                      <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
                        Materi Teknis &amp; Perhitungan BPVP
                      </h4>
                    </div>

                    <div className="space-y-3">
                      {activeRichMeta.bpvpTopics.map((topic) => (
                        <div
                          key={topic.title}
                          className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/80 p-4 dark:border-zinc-800 dark:bg-zinc-900/60"
                        >
                          <h5 className="text-sm font-bold text-[#111113] dark:text-[#FAFAFA]">
                            {topic.title}
                          </h5>

                          {topic.formulas &&
                            topic.formulas.map((f, fIdx) => (
                              <FormulaBlock
                                key={f.label ?? `${topic.title}-f-${fIdx}`}
                                formula={f}
                              />
                            ))}

                          <p className="text-xs leading-relaxed text-zinc-700 sm:text-[13px] dark:text-zinc-300">
                            {topic.explanation}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Tips Pemasangan & Peringatan K3 */}
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <section className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
                      <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-200">
                        <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Tips Pemasangan Lapangan</span>
                      </h4>
                      <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                        {activeEdu.installationTips.map((tip, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-zinc-500" />
                            <span>{tip}</span>
                          </li>
                        ))}
                      </ul>
                    </section>

                    <section className="rounded-xl border border-red-200 bg-red-50/50 p-4 dark:border-red-900/60 dark:bg-red-950/20">
                      <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#DC2626] dark:text-red-400">
                        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Peringatan Bahaya &amp; K3</span>
                      </h4>
                      <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-zinc-700 dark:text-zinc-200">
                        {activeEdu.safetyWarnings.map((warn, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#DC2626]" />
                            <span>{warn}</span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  </div>
                </article>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
