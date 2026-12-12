import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  BookOpen,
  Box,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Info,
  Power,
  ShieldCheck,
  Wand2,
  Wrench,
  X,
} from 'lucide-react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SOLAR_CATALOG } from '@/data/catalog';
import type { ComponentEducationEntry } from '@/types/solar';
import { ComponentDiagram } from './ComponentDiagrams';
import {
  EDUCATION_CATEGORIES,
  EDUCATION_RICH_META,
  K3_EDUCATION_ENTRIES,
  getCategoryForEntry,
  type EducationCategoryId,
} from './educationContent';
import {
  useSolarStore,
  type BreakerId,
} from '@/store/useSolarStore';
import { formatPowerW, resolveEducationKey } from './formatters';

export type RightTabId = 'education' | 'controls' | 'telemetry';

export interface RightInspectorDrawerProps {
  open: boolean;
  activeTab: RightTabId;
  onTabChange: (tab: RightTabId) => void;
  onClose: () => void;
  isMobile: boolean;
}

const EXPLODE_TARGETS: Array<{
  id: string;
  label: string;
  desc: string;
  eduId: string;
}> = [
  {
    id: 'inverter_1',
    label: 'Inverter Utama',
    desc: 'Buka Casing Inverter untuk melihat modul MPPT, induktor toroid & heatsink',
    eduId: 'inverter',
  },
  {
    id: 'combiner_1',
    label: 'DC Combiner Box',
    desc: 'Buka pintu IP65 untuk inspeksi Fuse 1000V, SPD Tipe 2 & tuas MCB DC',
    eduId: 'dc_combiner_box',
  },
  {
    id: 'battery_1',
    label: 'Baterai LiFePO4',
    desc: 'Angkat tutup atas untuk melihat 16 sel prismatik, busbar & Smart BMS',
    eduId: 'battery_lifepo4',
  },
  {
    id: 'l_feet_1',
    label: 'Mounting & Angkur',
    desc: 'Pisahkan susunan angkur atap, rel aluminium & klem penahan modul PV',
    eduId: 'l_feet',
  },
];

const BREAKER_CONTROLS: Array<{
  id: BreakerId;
  label: string;
  code: string;
  descOn: string;
  descOff: string;
  dotColor: string;
}> = [
  {
    id: 'dc_mcb_main',
    label: 'MCB DC Utama',
    code: '2P 63A 1000V DC',
    descOn: 'Arus DC dari array PV mengalir menuju Inverter / SCC',
    descOff: 'Terputus: Produksi PV = 0 W (aman untuk perawatan panel)',
    dotColor: 'bg-[#D97706]',
  },
  {
    id: 'ac_mccb_main',
    label: 'MCCB AC Utama',
    code: 'AC Output & Grid PLN',
    descOn: 'Sinkronisasi jalur AC beban & ekspor/impor PLN aktif',
    descOff: 'Terputus: Jalur AC Grid diisolasi dari instalasi',
    dotColor: 'bg-[#0284C7]',
  },
  {
    id: 'battery_breaker',
    label: 'Breaker Baterai',
    code: 'DC 125A 48V LiFePO4',
    descOn: 'Pengisian dan pengosongan bank baterai aktif',
    descOff: 'Terputus: Bank baterai diisolasi dari bus DC',
    dotColor: 'bg-[#059669]',
  },
];

interface ChartTooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
  dataKey?: string;
}

function TelemetryTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: ChartTooltipPayloadItem[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-lg border border-zinc-200 bg-white/95 px-2.5 py-2 text-[11px] shadow-lg dark:border-zinc-700 dark:bg-zinc-950/95">
      <p className="mb-1 font-mono font-semibold text-[#111113] tabular-nums dark:text-zinc-100">
        Jam {label}
      </p>
      <div className="space-y-0.5">
        {payload.map((entry) => {
          const isSoc = entry.dataKey === 'batterySocPct';
          const val = Number(entry.value ?? 0);
          return (
            <div
              key={entry.dataKey ?? entry.name}
              className="flex items-center justify-between gap-3"
            >
              <span className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: entry.color }}
                />
                {entry.name}
              </span>
              <span className="font-mono font-semibold text-[#111113] tabular-nums dark:text-white">
                {isSoc ? `${val.toFixed(0)}%` : formatPowerW(val)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SpecAccordion({
  title,
  defaultOpen = false,
  danger = false,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  danger?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="border-b border-zinc-200 dark:border-zinc-800">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="flex w-full items-center justify-between py-2.5 text-left transition-colors hover:text-zinc-950 dark:hover:text-white"
      >
        <span
          className={`flex items-center gap-1.5 text-xs font-semibold ${
            danger
              ? 'text-[#DC2626] dark:text-red-400'
              : 'text-[#111113] dark:text-[#FAFAFA]'
          }`}
        >
          {danger && (
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          {title}
        </span>
        {open ? (
          <ChevronUp className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
        ) : (
          <ChevronDown
            className="h-3.5 w-3.5 text-zinc-400"
            aria-hidden="true"
          />
        )}
      </button>
      {open && <div className="pb-3">{children}</div>}
    </div>
  );
}

export function RightInspectorDrawer({
  open,
  activeTab,
  onTabChange,
  onClose,
  isMobile,
}: RightInspectorDrawerProps) {
  const [sheetExpanded, setSheetExpanded] = useState(false);

  const themeMode = useSolarStore((s) => s.themeMode);
  const topology = useSolarStore((s) => s.topology);
  const selectedComponent3D = useSolarStore((s) => s.selectedComponent3D);
  const setSelectedComponent3D = useSolarStore((s) => s.setSelectedComponent3D);
  const explodedTargets = useSolarStore((s) => s.explodedTargets);
  const toggleExplode = useSolarStore((s) => s.toggleExplode);
  const setAllExploded = useSolarStore((s) => s.setAllExploded);
  const breakersClosed = useSolarStore((s) => s.breakersClosed);
  const toggleBreaker = useSolarStore((s) => s.toggleBreaker);
  const timeOfDayHours = useSolarStore((s) => s.timeOfDayHours);
  const electricalSummary = useSolarStore((s) => s.electricalSummary);
  const validationIssues = useSolarStore((s) => s.validationIssues);
  const hourlyProfile24h = useSolarStore((s) => s.hourlyProfile24h);
  const applyAutoSizing = useSolarStore((s) => s.applyAutoSizing);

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

  const [localEduId, setLocalEduId] = useState<string>(() =>
    resolveEducationKey(selectedComponent3D, Object.keys(allEducationMap)),
  );

  useEffect(() => {
    if (selectedComponent3D) {
      setLocalEduId(resolveEducationKey(selectedComponent3D, educationKeys));
    }
  }, [selectedComponent3D, educationKeys]);

  const activeEdu =
    allEducationMap[localEduId] ??
    allEducationMap.pv_module ??
    Object.values(allEducationMap)[0];
  const activeCategoryId: EducationCategoryId = getCategoryForEntry(activeEdu.id);
  const activeCategory =
    EDUCATION_CATEGORIES.find((c) => c.id === activeCategoryId) ??
    EDUCATION_CATEGORIES[0];
  const activeCategoryEntries = useMemo(
    () =>
      activeCategory.entryIds
        .map((id) => allEducationMap[id])
        .filter((item): item is ComponentEducationEntry => Boolean(item)),
    [activeCategory, allEducationMap],
  );
  const activeRichMeta =
    EDUCATION_RICH_META[activeEdu.id] ?? EDUCATION_RICH_META.pv_module;

  const handleSelectEduEntry = (entryId: string) => {
    setLocalEduId(entryId);
    const meta = EDUCATION_RICH_META[entryId];
    if (meta?.has3DPose) {
      setSelectedComponent3D(entryId);
    } else {
      setSelectedComponent3D(null);
    }
  };

  const handleSelectEduCategory = (catId: EducationCategoryId) => {
    const cat = EDUCATION_CATEGORIES.find((c) => c.id === catId);
    if (!cat || cat.entryIds.length === 0) return;
    if (cat.entryIds.includes(activeEdu.id)) return;
    const firstId = cat.entryIds[0];
    setLocalEduId(firstId);
    if (!EDUCATION_RICH_META[firstId]?.has3DPose) {
      setSelectedComponent3D(null);
    }
  };

  const allExploded = EXPLODE_TARGETS.every((item) =>
    Boolean(explodedTargets[item.id]),
  );

  const currentHourLabel = `${String(Math.floor(timeOfDayHours)).padStart(2, '0')}:00`;
  const currentHourPoint =
    hourlyProfile24h[Math.min(23, Math.max(0, Math.floor(timeOfDayHours)))];

  const isDark = themeMode === 'dark';
  const chartColors = {
    grid: isDark ? 'rgba(161,161,170,0.14)' : 'rgba(113,113,122,0.16)',
    axis: isDark ? '#A1A1AA' : '#52525B',
    axisLine: isDark ? '#27272A' : '#E4E4E7',
    refLine: isDark ? '#FAFAFA' : '#111113',
    pv: isDark ? '#F59E0B' : '#D97706',
    load: isDark ? '#38BDF8' : '#0284C7',
    soc: isDark ? '#10B981' : '#059669',
    gridLine: isDark ? '#A1A1AA' : '#52525B',
  };

  const motionProps = isMobile
    ? {
        initial: { y: '100%', opacity: 0 },
        animate: { y: 0, opacity: 1 },
        exit: { y: '100%', opacity: 0 },
      }
    : {
        initial: { x: 380, opacity: 0 },
        animate: { x: 0, opacity: 1 },
        exit: { x: 380, opacity: 0 },
      };

  const containerClass = isMobile
    ? `cad-panel fixed inset-x-2 bottom-2 z-30 flex max-h-[calc(100dvh-7rem)] flex-col overflow-hidden rounded-2xl transition-[height] duration-200 pb-[env(safe-area-inset-bottom)] ${
        sheetExpanded ? 'h-[76dvh]' : 'h-[46dvh]'
      }`
    : 'cad-panel fixed bottom-[72px] right-3 top-[104px] z-30 flex max-h-[calc(100dvh-11.2rem)] w-[368px] flex-col overflow-hidden rounded-xl lg:top-[64px] lg:max-h-[calc(100dvh-8.8rem)]';

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          key="right-inspector-drawer"
          data-tour="right-drawer"
          {...motionProps}
          transition={{ type: 'spring', stiffness: 320, damping: 30 }}
          aria-label="Inspektor Edukasi, Proteksi dan Telemetri"
          className={containerClass}
        >
          {/* Mobile Bottom Sheet Handle */}
          {isMobile && (
            <div className="flex items-center justify-center pt-2 pb-1">
              <button
                type="button"
                onClick={() => setSheetExpanded((prev) => !prev)}
                aria-label={
                  sheetExpanded ? 'Perkecil panel bawah' : 'Perluas panel bawah'
                }
                className="flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-100 px-4 py-1 text-[10px] font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
              >
                {sheetExpanded ? (
                  <>
                    <ChevronDown className="h-3 w-3" aria-hidden="true" />
                    <span>Ringkas</span>
                  </>
                ) : (
                  <>
                    <ChevronUp className="h-3 w-3" aria-hidden="true" />
                    <span>Perluas</span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* Header & Tab Switcher */}
          <div className="shrink-0 border-b border-zinc-200 px-3 pt-2.5 pb-2.5 dark:border-zinc-800">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold tracking-tight text-[#111113] dark:text-[#FAFAFA]">
                Inspektor & Telemetri
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup inspektor"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white dark:focus-visible:ring-zinc-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div
              role="tablist"
              aria-label="Tab inspektor"
              className="grid grid-cols-[auto_1fr_auto] gap-1 rounded-lg border border-zinc-200 bg-zinc-100/90 p-0.5 dark:border-zinc-800 dark:bg-zinc-900"
            >
              {(
                [
                  { id: 'education', label: 'Edukasi', Icon: BookOpen },
                  {
                    id: 'controls',
                    label: 'Inspeksi & Proteksi',
                    Icon: Wrench,
                  },
                  { id: 'telemetry', label: 'Audit & 24j', Icon: Activity },
                ] as const
              ).map(({ id, label, Icon }) => {
                const selected = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => onTabChange(id)}
                    className={`flex items-center justify-center gap-1 whitespace-nowrap rounded-md px-2 py-1.5 text-[10.5px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${
                      selected
                        ? 'bg-zinc-900 text-white shadow-sm dark:bg-zinc-100 dark:text-zinc-950'
                        : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100'
                    }`}
                  >
                    <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Konten Tab */}
          <div
            data-tour="right-scroll-body"
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 py-3"
          >
            <AnimatePresence mode="wait">
              {/* TAB 1: PANEL EDUKASI 2 LAPIS & 4 KATEGORI BPVP */}
              {activeTab === 'education' && activeEdu && (
                <motion.div
                  key="tab-education"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.15 }}
                  className="space-y-3.5"
                >
                  {/* 4 Kategori Rapi + Pemilih Item Terkategori */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Ensiklopedia & Materi BPVP
                      </span>
                      <span className="font-mono text-[10px] text-zinc-500 tabular-nums dark:text-zinc-400">
                        {educationKeys.length} Topik
                      </span>
                    </div>

                    <div
                      role="tablist"
                      aria-label="Kategori edukasi komponen"
                      className="grid grid-cols-2 gap-1"
                    >
                      {EDUCATION_CATEGORIES.map((cat) => {
                        const isCatActive = cat.id === activeCategoryId;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            role="tab"
                            aria-selected={isCatActive}
                            onClick={() => handleSelectEduCategory(cat.id)}
                            className={`flex items-center justify-between rounded-lg border px-2 py-1.5 text-left text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-100 ${
                              isCatActive
                                ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                                : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700'
                            }`}
                          >
                            <span className="truncate">{cat.label}</span>
                            <span
                              className={`ml-1 rounded px-1 py-0.5 font-mono text-[9.5px] tabular-nums ${
                                isCatActive
                                  ? 'bg-white/20 text-white dark:bg-zinc-900/20 dark:text-zinc-950'
                                  : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'
                              }`}
                            >
                              {cat.entryIds.length}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <select
                      id="edu-component-select"
                      aria-label={`Pilih topik dalam kategori ${activeCategory.label}`}
                      value={activeEdu.id}
                      onChange={(e) => handleSelectEduEntry(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-xs font-medium text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus-visible:ring-zinc-100"
                    >
                      {activeCategoryEntries.map((entry) => (
                        <option key={entry.id} value={entry.id}>
                          {entry.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* LAPIS UTAMA: Fungsi Inti, 3 Angka Kunci, Diagram, Fokus Kamera 3D */}
                  <article className="space-y-3 border-t border-zinc-200 pt-3.5 dark:border-zinc-800">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          {activeCategory.label}
                        </p>
                        {!activeRichMeta.has3DPose && (
                          <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-semibold text-[#D97706] dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                            Panduan Lapangan
                          </span>
                        )}
                      </div>
                      <h2 className="mt-0.5 text-base font-bold tracking-tight text-[#111113] dark:text-[#FAFAFA]">
                        {activeEdu.name}
                      </h2>
                      <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                        {activeEdu.shortRole}
                      </p>
                    </div>

                    {/* 3 Angka Kunci */}
                    <div className="grid grid-cols-3 gap-1.5">
                      {activeRichMeta.keyFigures.map((fig) => (
                        <div
                          key={fig.label}
                          className="rounded-lg border border-zinc-200 bg-zinc-50/90 px-2 py-1.5 dark:border-zinc-800 dark:bg-zinc-900/70"
                        >
                          <p className="truncate text-[9.5px] font-medium text-zinc-500 dark:text-zinc-400">
                            {fig.label}
                          </p>
                          <p className="mt-0.5 truncate font-mono text-[11px] font-bold text-[#111113] tabular-nums dark:text-[#FAFAFA]">
                            {fig.value}
                          </p>
                        </div>
                      ))}
                    </div>

                    {/* Diagram Komponen */}
                    <ComponentDiagram componentId={activeEdu.id} title={activeEdu.name} />

                    {/* Tombol Fokus Kamera 3D (hanya jika memiliki pose 3D) */}
                    {activeRichMeta.has3DPose && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedComponent3D(null);
                          window.requestAnimationFrame(() => {
                            setSelectedComponent3D(activeEdu.id);
                          });
                        }}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                      >
                        <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Fokus Kamera 3D ke Komponen Ini</span>
                      </button>
                    )}

                    {/* LAPIS DETAIL: Accordion Buka-Tutup (Rumus BPVP, Cara Kerja, Tips, K3) */}
                    <div className="border-t border-zinc-200 dark:border-zinc-800">
                      <SpecAccordion title="Rumus & Materi Teknis BPVP">
                        <div className="space-y-2.5">
                          {activeRichMeta.bpvpTopics.map((topic) => (
                            <div
                              key={topic.title}
                              className="rounded-lg border border-zinc-200 bg-zinc-50/80 p-2.5 dark:border-zinc-800 dark:bg-zinc-900/60"
                            >
                              <p className="flex items-center gap-1.5 text-[11px] font-bold text-[#111113] dark:text-[#FAFAFA]">
                                <Calculator
                                  className="h-3 w-3 shrink-0 text-[#D97706] dark:text-amber-400"
                                  aria-hidden="true"
                                />
                                <span>{topic.title}</span>
                              </p>
                              {topic.formula && (
                                <p className="mt-1.5 rounded border border-zinc-200 bg-white px-2 py-1 font-mono text-[10px] leading-snug text-zinc-900 tabular-nums dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100">
                                  {topic.formula}
                                </p>
                              )}
                              <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                                {topic.explanation}
                              </p>
                            </div>
                          ))}
                        </div>
                      </SpecAccordion>

                      <SpecAccordion title="Cara Kerja & Spesifikasi">
                        <div className="space-y-2.5">
                          <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                            {activeEdu.howItWorks}
                          </p>
                          <div className="overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-900/60">
                            <dl className="divide-y divide-zinc-200 text-xs dark:divide-zinc-800">
                              <div className="px-2.5 py-2">
                                <dt className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                                  Ringkasan Spesifikasi
                                </dt>
                                <dd className="mt-0.5 font-mono text-[10.5px] font-medium text-[#111113] tabular-nums dark:text-zinc-100">
                                  {activeEdu.keySpecsSummary}
                                </dd>
                              </div>
                              <div className="px-2.5 py-2">
                                <dt className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                                  <ShieldCheck
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                  Standar IEC / SNI Terkait
                                </dt>
                                <dd className="mt-1 flex flex-wrap gap-1">
                                  {activeEdu.relatedStandards.map((std) => (
                                    <span
                                      key={std}
                                      className="rounded border border-zinc-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                                    >
                                      {std}
                                    </span>
                                  ))}
                                </dd>
                              </div>
                            </dl>
                          </div>
                        </div>
                      </SpecAccordion>

                      <SpecAccordion title="Tips Pemasangan Lapangan">
                        <ul className="space-y-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                          {activeEdu.installationTips.map((tip, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-zinc-500" />
                              <span>{tip}</span>
                            </li>
                          ))}
                        </ul>
                      </SpecAccordion>

                      <SpecAccordion title="Peringatan Bahaya & K3" danger>
                        <ul className="space-y-1.5 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                          {activeEdu.safetyWarnings.map((warn, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#DC2626]" />
                              <span>{warn}</span>
                            </li>
                          ))}
                        </ul>
                      </SpecAccordion>
                    </div>
                  </article>
                </motion.div>
              )}

              {/* TAB 2: INSPEKSI & PROTEKSI */}
              {activeTab === 'controls' && (
                <motion.div
                  key="tab-controls"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.15 }}
                  className="space-y-4"
                >
                  {/* Inspeksi Internal (Exploded View) */}
                  <section className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Box
                          className="h-3.5 w-3.5 text-zinc-700 dark:text-zinc-300"
                          aria-hidden="true"
                        />
                        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          Inspeksi Internal (Exploded View)
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAllExploded(!allExploded)}
                        className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${
                          allExploded
                            ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                            : 'border-zinc-300 bg-white text-zinc-700 hover:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200'
                        }`}
                      >
                        {allExploded ? 'Tutup Semua' : 'Buka Semua'}
                      </button>
                    </div>

                    <div className="space-y-2">
                      {EXPLODE_TARGETS.map((target) => {
                        const isExploded = Boolean(explodedTargets[target.id]);
                        return (
                          <div
                            key={target.id}
                            className="flex items-start justify-between gap-2.5 rounded-xl border border-zinc-200 bg-white p-2.5 dark:border-zinc-800 dark:bg-zinc-900/70"
                          >
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedComponent3D(target.eduId);
                                  onTabChange('education');
                                }}
                                className="text-left text-xs font-semibold text-[#111113] underline-offset-2 hover:underline dark:text-[#FAFAFA]"
                              >
                                {target.label}
                              </button>
                              <p className="mt-0.5 text-[11px] leading-snug text-zinc-500 dark:text-zinc-400">
                                {target.desc}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => toggleExplode(target.id)}
                              aria-pressed={isExploded}
                              className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                                isExploded
                                  ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                                  : 'border-zinc-300 bg-zinc-50 text-zinc-800 hover:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200'
                              }`}
                            >
                              {isExploded ? 'Terbuka' : 'Buka'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  {/* Panel Proteksi & Breaker Interaktif 2 Arah */}
                  <section className="space-y-2.5 border-t border-zinc-200 pt-3.5 dark:border-zinc-800">
                    <div className="flex items-center gap-1.5">
                      <Power
                        className="h-3.5 w-3.5 text-zinc-700 dark:text-zinc-300"
                        aria-hidden="true"
                      />
                      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Proteksi & Saklar Breaker (Sinkron 3D)
                      </h3>
                    </div>

                    <div className="space-y-2">
                      {BREAKER_CONTROLS.map((brk) => {
                        const closed = breakersClosed[brk.id];
                        return (
                          <div
                            key={brk.id}
                            className={`rounded-xl border p-2.5 transition-colors ${
                              closed
                                ? 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/70'
                                : 'border-red-300 bg-red-50/60 dark:border-red-900/70 dark:bg-red-950/25'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <p className="flex items-center gap-1.5 text-xs font-semibold text-[#111113] dark:text-[#FAFAFA]">
                                  <span
                                    className={`h-2 w-2 rounded-full ${brk.dotColor}`}
                                  />
                                  {brk.label}
                                </p>
                                <p className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                                  {brk.code}
                                </p>
                              </div>
                              <button
                                type="button"
                                role="switch"
                                aria-checked={closed}
                                aria-label={`Saklar ${brk.label}`}
                                onClick={() => toggleBreaker(brk.id)}
                                className={`inline-flex min-w-[66px] items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-xs font-bold transition-colors ${
                                  closed
                                    ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                                    : 'border-[#DC2626] bg-[#DC2626] text-white'
                                }`}
                              >
                                <span
                                  className={`h-2 w-2 rounded-full ${
                                    closed ? 'bg-emerald-400' : 'bg-white'
                                  }`}
                                />
                                {closed ? 'ON' : 'OFF'}
                              </button>
                            </div>
                            <p className="mt-1.5 text-[11px] text-zinc-600 dark:text-zinc-400">
                              {closed ? brk.descOn : brk.descOff}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                </motion.div>
              )}

              {/* TAB 3: AUDIT IEC/SNI & TELEMETRI 24 JAM */}
              {activeTab === 'telemetry' && (
                <motion.div
                  key="tab-telemetry"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.15 }}
                  className="space-y-3.5"
                >
                  {/* Metrik Kelistrikan */}
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-2 dark:border-zinc-800 dark:bg-zinc-900">
                      <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                        Voc Dingin (15°C)
                      </p>
                      <p className="font-mono text-xs font-bold text-[#111113] tabular-nums dark:text-[#FAFAFA]">
                        {electricalSummary.vocColdV.toFixed(1)} V
                      </p>
                    </div>
                    <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-2 dark:border-zinc-800 dark:bg-zinc-900">
                      <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                        Vmp Panas (NOCT)
                      </p>
                      <p className="font-mono text-xs font-bold text-[#111113] tabular-nums dark:text-[#FAFAFA]">
                        {electricalSummary.vmpHotV.toFixed(1)} V
                      </p>
                    </div>
                    <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-2 dark:border-zinc-800 dark:bg-zinc-900">
                      <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                        Isc Total (x1.25)
                      </p>
                      <p className="font-mono text-xs font-bold text-[#111113] tabular-nums dark:text-[#FAFAFA]">
                        {electricalSummary.iscTotalA.toFixed(1)} A
                      </p>
                    </div>
                    <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-2 dark:border-zinc-800 dark:bg-zinc-900">
                      <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                        ILR (DC / AC)
                      </p>
                      <p className="font-mono text-xs font-bold text-[#111113] tabular-nums dark:text-[#FAFAFA]">
                        {electricalSummary.ilrRatio.toFixed(2)}x
                      </p>
                    </div>
                    <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-2 dark:border-zinc-800 dark:bg-zinc-900">
                      <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                        MCB DC (1,25x Isc)
                      </p>
                      <p className="font-mono text-xs font-bold text-[#111113] tabular-nums dark:text-[#FAFAFA]">
                        {(
                          electricalSummary.dcMcbRatingA ??
                          Math.ceil(electricalSummary.iscTotalA * 1.25)
                        )}{' '}
                        A
                      </p>
                    </div>
                    <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-2 dark:border-zinc-800 dark:bg-zinc-900">
                      <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                        Rasio Inv / PV
                      </p>
                      {(() => {
                        const invPvRatio =
                          electricalSummary.inverterToPvRatio ??
                          (electricalSummary.ilrRatio > 0
                            ? 1 / electricalSummary.ilrRatio
                            : 0);
                        const warnOnGridRatio =
                          topology === 'ON_GRID' &&
                          (invPvRatio < 0.9 || invPvRatio > 1.25);
                        return (
                          <p
                            className={`font-mono text-xs font-bold tabular-nums ${
                              warnOnGridRatio
                                ? 'text-[#D97706]'
                                : 'text-[#059669] dark:text-emerald-400'
                            }`}
                          >
                            {invPvRatio.toFixed(2)}x
                          </p>
                        );
                      })()}
                    </div>
                    <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-2 dark:border-zinc-800 dark:bg-zinc-900">
                      <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                        Drop Tegangan DC
                      </p>
                      <p
                        className={`font-mono text-xs font-bold tabular-nums ${
                          electricalSummary.dcVoltageDropPct > 1.5
                            ? 'text-[#D97706]'
                            : 'text-[#059669] dark:text-emerald-400'
                        }`}
                      >
                        {electricalSummary.dcVoltageDropPct.toFixed(2)}%
                      </p>
                    </div>
                    <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-2 dark:border-zinc-800 dark:bg-zinc-900">
                      <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                        Drop Tegangan AC
                      </p>
                      <p
                        className={`font-mono text-xs font-bold tabular-nums ${
                          electricalSummary.acVoltageDropPct > 3.0
                            ? 'text-[#D97706]'
                            : 'text-[#059669] dark:text-emerald-400'
                        }`}
                      >
                        {electricalSummary.acVoltageDropPct.toFixed(2)}%
                      </p>
                    </div>
                  </div>

                  {/* Grafik Telemetri 24 Jam */}
                  <div className="rounded-xl border border-zinc-200 bg-white p-2.5 dark:border-zinc-800 dark:bg-zinc-900/70">
                    <div className="mb-2 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold text-[#111113] dark:text-[#FAFAFA]">
                          Telemetri Daya 24 Jam
                        </p>
                        {currentHourPoint && (
                          <p className="font-mono text-[10px] text-zinc-500 tabular-nums dark:text-zinc-400">
                            {currentHourLabel}: PV{' '}
                            {formatPowerW(currentHourPoint.pvGenerationW)} |
                            Beban {formatPowerW(currentHourPoint.loadDemandW)}
                          </p>
                        )}
                      </div>
                      <span className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-800 tabular-nums dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200">
                        {electricalSummary.estimatedDailyYieldKwh.toFixed(1)}{' '}
                        kWh/hari
                      </span>
                    </div>

                    <div className="h-[200px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart
                          data={hourlyProfile24h}
                          margin={{ top: 6, right: 4, left: -18, bottom: 0 }}
                        >
                          <CartesianGrid
                            stroke={chartColors.grid}
                            strokeDasharray="3 3"
                          />
                          <XAxis
                            dataKey="label"
                            tick={{ fill: chartColors.axis, fontSize: 10 }}
                            interval={5}
                            stroke={chartColors.axisLine}
                          />
                          <YAxis
                            yAxisId="power"
                            tick={{ fill: chartColors.axis, fontSize: 10 }}
                            stroke={chartColors.axisLine}
                            tickFormatter={(v: number) =>
                              Math.abs(v) >= 1000
                                ? `${(v / 1000).toFixed(0)}k`
                                : `${v}`
                            }
                          />
                          <YAxis
                            yAxisId="soc"
                            orientation="right"
                            domain={[0, 100]}
                            tick={{ fill: chartColors.soc, fontSize: 10 }}
                            stroke={chartColors.axisLine}
                            tickFormatter={(v: number) => `${v}%`}
                          />
                          <Tooltip content={<TelemetryTooltip />} />
                          <ReferenceLine
                            yAxisId="power"
                            x={currentHourLabel}
                            stroke={chartColors.refLine}
                            strokeDasharray="2 2"
                            strokeOpacity={0.5}
                          />
                          <Area
                            yAxisId="power"
                            type="monotone"
                            dataKey="pvGenerationW"
                            name="Produksi PV"
                            stroke={chartColors.pv}
                            fill={chartColors.pv}
                            fillOpacity={0.14}
                            strokeWidth={2}
                          />
                          <Line
                            yAxisId="power"
                            type="monotone"
                            dataKey="loadDemandW"
                            name="Beban AC"
                            stroke={chartColors.load}
                            strokeWidth={2}
                            dot={false}
                          />
                          <Line
                            yAxisId="power"
                            type="monotone"
                            dataKey="gridPowerW"
                            name="Grid PLN"
                            stroke={chartColors.gridLine}
                            strokeWidth={1.5}
                            strokeDasharray="2 2"
                            dot={false}
                          />
                          <Line
                            yAxisId="soc"
                            type="monotone"
                            dataKey="batterySocPct"
                            name="Baterai SoC%"
                            stroke={chartColors.soc}
                            strokeWidth={2}
                            strokeDasharray="4 2"
                            dot={false}
                          />
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 border-t border-zinc-200 pt-2 text-[10px] dark:border-zinc-800">
                      <span className="flex items-center gap-1 text-zinc-600 dark:text-zinc-400">
                        <span className="h-2 w-2 rounded-full bg-[#D97706]" />
                        Produksi PV
                      </span>
                      <span className="flex items-center gap-1 text-zinc-600 dark:text-zinc-400">
                        <span className="h-2 w-2 rounded-full bg-[#0284C7]" />
                        Beban AC
                      </span>
                      <span className="flex items-center gap-1 text-zinc-600 dark:text-zinc-400">
                        <span className="h-2 w-2 rounded-full bg-[#059669]" />
                        Baterai SoC%
                      </span>
                      <span className="flex items-center gap-1 text-zinc-600 dark:text-zinc-400">
                        <span className="h-2 w-2 rounded-full bg-zinc-500" />
                        Grid PLN
                      </span>
                    </div>
                  </div>

                  {/* Daftar Audit IEC / SNI */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Audit IEC / SNI ({validationIssues.length})
                      </h3>
                      {validationIssues.length > 0 && (
                        <button
                          type="button"
                          onClick={applyAutoSizing}
                          className="inline-flex items-center gap-1 rounded-md bg-zinc-900 px-2 py-1 text-[10px] font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
                        >
                          <Wand2 className="h-3 w-3" aria-hidden="true" />
                          <span>Perbaiki Otomatis</span>
                        </button>
                      )}
                    </div>

                    {validationIssues.length === 0 ? (
                      <div className="flex items-start gap-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900">
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#059669] dark:text-emerald-400"
                          aria-hidden="true"
                        />
                        <div>
                          <p className="font-semibold text-[#111113] dark:text-[#FAFAFA]">
                            Desain Lolos Audit Kelistrikan
                          </p>
                          <p className="mt-0.5 text-[11px] text-zinc-600 dark:text-zinc-400">
                            Tegangan Voc dingin, jendela MPPT panas, arus Isc,
                            rasio ILR, dan jatuh tegangan berada pada batas
                            aman.
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {validationIssues.map((issue) => {
                          const isCritical = issue.severity === 'CRITICAL';
                          const isWarning = issue.severity === 'WARNING';
                          const IssueIcon = isCritical
                            ? AlertOctagon
                            : isWarning
                              ? AlertTriangle
                              : Info;

                          return (
                            <div
                              key={issue.id}
                              className={`rounded-xl border border-l-4 bg-white p-2.5 dark:bg-zinc-900/80 ${
                                isCritical
                                  ? 'border-zinc-200 border-l-[#DC2626] dark:border-zinc-800 dark:border-l-red-500'
                                  : isWarning
                                    ? 'border-zinc-200 border-l-[#D97706] dark:border-zinc-800 dark:border-l-amber-400'
                                    : 'border-zinc-200 border-l-[#0284C7] dark:border-zinc-800'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-1.5">
                                  <IssueIcon
                                    className={`h-3.5 w-3.5 shrink-0 ${
                                      isCritical
                                        ? 'text-[#DC2626] dark:text-red-400'
                                        : isWarning
                                          ? 'text-[#D97706] dark:text-amber-400'
                                          : 'text-[#0284C7]'
                                    }`}
                                    aria-hidden="true"
                                  />
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedComponent3D(issue.componentId);
                                    onTabChange('education');
                                  }}
                                  className="text-[10px] font-semibold text-zinc-700 underline-offset-2 hover:underline dark:text-zinc-300"
                                >
                                  Inspeksi
                                </button>
                              </div>
                              <p className="mt-1 text-xs font-semibold text-[#111113] dark:text-[#FAFAFA]">
                                {issue.title}
                              </p>
                              <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                                {issue.message}
                              </p>
                              <p className="mt-1.5 rounded bg-zinc-100 px-2 py-1 text-[11px] text-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
                                Rekomendasi: {issue.recommendation}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
