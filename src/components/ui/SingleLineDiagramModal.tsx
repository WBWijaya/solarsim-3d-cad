import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, Grid, Workflow, X } from 'lucide-react';
import { SCENARIO_PRESETS } from '@/data/scenarios';
import type { ElectricalSummaryResult } from '@/types/solar';
import {
  resolveBattery,
  resolveInverter,
  resolvePvModule,
  resolveScc,
  useSolarStore,
} from '@/store/useSolarStore';
import { formatPowerW } from './formatters';

export interface SingleLineDiagramModalProps {
  open: boolean;
  onClose: () => void;
}

type SldTabId = 'array' | 'system';

const SVG_WIDTH = 1200;
const SVG_HEIGHT = 720;
const FONT_SANS =
  "'Plus Jakarta Sans', 'Segoe UI', system-ui, -apple-system, sans-serif";
const FONT_SERIF = "'Times New Roman', Georgia, serif";

function sanitizeFilenamePart(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
}

function truncateText(value: string, maxLen: number): string {
  if (value.length <= maxLen) return value;
  return `${value.slice(0, Math.max(1, maxLen - 3)).trimEnd()}...`;
}

/** Garis PE hijau-kuning standar IEC/PUIL */
function PeLine({
  x1,
  y1,
  x2,
  y2,
  strokeWidth = 2.6,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  strokeWidth?: number;
}) {
  return (
    <g>
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke="#16A34A"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke="#FACC15"
        strokeWidth={strokeWidth}
        strokeDasharray="6 6"
        strokeLinecap="round"
      />
    </g>
  );
}

/** Simbol IEC Konektor MC4 */
function Mc4Symbol({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <polyline
        points="-5,-4 -0.5,0 -5,4"
        fill="none"
        stroke={color}
        strokeWidth={1.8}
      />
      <polyline
        points="2,-4 6.5,0 2,4"
        fill="none"
        stroke={color}
        strokeWidth={1.8}
      />
    </g>
  );
}

/** Simbol IEC Sekring gPV */
function FuseSymbol({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <rect
        x={-12}
        y={-5}
        width={24}
        height={10}
        rx={1}
        fill="#FFFFFF"
        stroke={color}
        strokeWidth={1.6}
      />
      <line x1={-12} y1={0} x2={12} y2={0} stroke={color} strokeWidth={1.3} />
    </g>
  );
}

/** Simbol IEC Sakelar Pemutus / Breaker */
function BreakerSymbol({
  x,
  y,
  closed,
  color,
}: {
  x: number;
  y: number;
  closed: boolean;
  color: string;
}) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <circle
        cx={-12}
        cy={0}
        r={2.5}
        fill="#FFFFFF"
        stroke={color}
        strokeWidth={1.6}
      />
      <circle
        cx={12}
        cy={0}
        r={2.5}
        fill="#FFFFFF"
        stroke={color}
        strokeWidth={1.6}
      />
      {closed ? (
        <line x1={-10} y1={0} x2={10} y2={0} stroke={color} strokeWidth={2.4} />
      ) : (
        <line
          x1={-10}
          y1={0}
          x2={8}
          y2={-9}
          stroke="#DC2626"
          strokeWidth={2.4}
        />
      )}
      <line
        x1={0}
        y1={closed ? -2 : -7}
        x2={0}
        y2={-11}
        stroke={closed ? color : '#DC2626'}
        strokeWidth={1.3}
      />
      <line
        x1={-4}
        y1={-11}
        x2={4}
        y2={-11}
        stroke={closed ? color : '#DC2626'}
        strokeWidth={1.5}
      />
    </g>
  );
}

/** Simbol IEC SPD Arrester (dengan jalur ke PE) */
function SpdSymbol({
  x,
  y,
  label,
  subLabel,
}: {
  x: number;
  y: number;
  label: string;
  subLabel: string;
}) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <rect
        x={-16}
        y={-18}
        width={32}
        height={36}
        rx={2}
        fill="#FFFFFF"
        stroke="#0F172A"
        strokeWidth={1.6}
      />
      <line x1={0} y1={-12} x2={0} y2={4} stroke="#DC2626" strokeWidth={1.7} />
      <polygon points="-4,2 4,2 0,9" fill="#DC2626" />
      <line x1={-7} y1={12} x2={7} y2={12} stroke="#16A34A" strokeWidth={1.7} />
      <text
        x={22}
        y={-3}
        fill="#0F172A"
        fontSize={10}
        fontWeight={700}
        fontFamily={FONT_SANS}
      >
        {label}
      </text>
      <text
        x={22}
        y={10}
        fill="#475569"
        fontSize={9}
        fontWeight={600}
        fontFamily={FONT_SANS}
      >
        {subLabel}
      </text>
    </g>
  );
}

/** Kop Gambar Teknik standar di pojok kanan bawah dengan tipografi Times New Roman tegas */
function SldTitleBlock({
  subtitle,
  scenarioName,
  installedPvKwp,
  totalPanels,
  totalBatteryKwh,
  topologyLabel,
  phase,
  dateLabel,
  auditStatus,
}: {
  subtitle: string;
  scenarioName: string;
  installedPvKwp: number;
  totalPanels: number;
  totalBatteryKwh: number;
  topologyLabel: string;
  phase: 1 | 3;
  dateLabel: string;
  auditStatus: ElectricalSummaryResult['auditStatus'];
}) {
  const statusColor =
    auditStatus === 'LOLOS'
      ? '#059669'
      : auditStatus === 'PERINGATAN'
        ? '#D97706'
        : '#DC2626';

  return (
    <g transform="translate(734, 554)">
      <rect
        x={0}
        y={0}
        width={444}
        height={144}
        fill="#FFFFFF"
        stroke="#0F172A"
        strokeWidth={1.8}
      />
      <line x1={0} y1={30} x2={444} y2={30} stroke="#0F172A" strokeWidth={1.2} />
      <line x1={0} y1={58} x2={444} y2={58} stroke="#0F172A" strokeWidth={1.1} />
      <line x1={0} y1={86} x2={444} y2={86} stroke="#0F172A" strokeWidth={1.1} />
      <line x1={0} y1={115} x2={444} y2={115} stroke="#0F172A" strokeWidth={1.1} />
      <line x1={222} y1={30} x2={222} y2={144} stroke="#0F172A" strokeWidth={1.1} />

      <rect x={0} y={0} width={444} height={30} fill="#0F172A" />
      <text
        x={12}
        y={20}
        fill="#FFFFFF"
        fontSize={11.5}
        fontWeight={700}
        letterSpacing={0.3}
        fontFamily={FONT_SERIF}
      >
        KOP GAMBAR TEKNIK | {subtitle}
      </text>

      <text x={10} y={48} fill="#475569" fontSize={9.5} fontWeight={600} fontFamily={FONT_SANS}>
        PROYEK:{' '}
        <tspan fill="#0F172A" fontWeight={700} fontFamily={FONT_SERIF}>
          SolarSim 3D CAD
        </tspan>
      </text>
      <text x={232} y={48} fill="#475569" fontSize={9.5} fontWeight={600} fontFamily={FONT_SANS}>
        SKENARIO:{' '}
        <tspan fill="#0F172A" fontWeight={700}>
          {scenarioName}
        </tspan>
      </text>

      <text x={10} y={76} fill="#475569" fontSize={9.5} fontWeight={600} fontFamily={FONT_SANS}>
        KAP. PV:{' '}
        <tspan fill="#B45309" fontWeight={700}>
          {installedPvKwp.toFixed(2)} kWp ({totalPanels}x)
        </tspan>
      </text>
      <text x={232} y={76} fill="#475569" fontSize={9.5} fontWeight={600} fontFamily={FONT_SANS}>
        BATERAI:{' '}
        <tspan fill="#059669" fontWeight={700}>
          {totalBatteryKwh.toFixed(2)} kWh
        </tspan>
      </text>

      <text x={10} y={104} fill="#475569" fontSize={9.5} fontWeight={600} fontFamily={FONT_SANS}>
        TOPOLOGI:{' '}
        <tspan fill="#0F172A" fontWeight={700}>
          {topologyLabel} {phase}-Fasa
        </tspan>
      </text>
      <text x={232} y={104} fill="#475569" fontSize={9.5} fontWeight={600} fontFamily={FONT_SANS}>
        TANGGAL:{' '}
        <tspan fill="#0F172A" fontWeight={700}>
          {dateLabel}
        </tspan>
      </text>

      <text x={10} y={133} fill="#475569" fontSize={9.5} fontWeight={600} fontFamily={FONT_SANS}>
        ACUAN:{' '}
        <tspan fill="#0F172A" fontWeight={700}>
          IEC 60617 / SNI / PUIL
        </tspan>
      </text>

      <text x={232} y={133} fill="#475569" fontSize={9.5} fontWeight={600} fontFamily={FONT_SANS}>
        MONITORING:
      </text>
      {auditStatus === 'LOLOS' ? (
        <g transform="translate(306, 129)">
          <circle cx={6} cy={0} r={7} fill="#ECFDF5" stroke="#059669" strokeWidth={1.4} />
          <polyline
            points="2.5,0 5,2.8 9.5,-2.5"
            fill="none"
            stroke="#059669"
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text
            x={18}
            y={3.5}
            fill="#059669"
            fontSize={9.5}
            fontWeight={800}
            fontFamily={FONT_SANS}
          >
            AMAN
          </text>
        </g>
      ) : (
        <text
          x={306}
          y={133}
          fill={statusColor}
          fontSize={9.5}
          fontWeight={800}
          fontFamily={FONT_SANS}
        >
          {auditStatus}
        </text>
      )}
    </g>
  );
}

/** Ikon kecil modul PV dengan konektor jumper + dan - untuk SLD Array */
function PvSeriesModuleGlyph({
  x,
  y,
  label,
}: {
  x: number;
  y: number;
  label: string;
}) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <rect
        x={0}
        y={-22}
        width={44}
        height={44}
        rx={3}
        fill="#FFFFFF"
        stroke="#0F172A"
        strokeWidth={1.6}
      />
      <line x1={0} y1={-8} x2={44} y2={-8} stroke="#CBD5E1" strokeWidth={0.9} />
      <line x1={0} y1={8} x2={44} y2={8} stroke="#CBD5E1" strokeWidth={0.9} />
      <line x1={22} y1={-22} x2={22} y2={22} stroke="#CBD5E1" strokeWidth={0.9} />
      <line x1={0} y1={22} x2={44} y2={-22} stroke="#D97706" strokeWidth={1.5} />
      <text
        x={22}
        y={34}
        textAnchor="middle"
        fill="#0F172A"
        fontSize={9}
        fontWeight={700}
        fontFamily={FONT_SANS}
      >
        {label}
      </text>
    </g>
  );
}

export function SingleLineDiagramModal({
  open,
  onClose,
}: SingleLineDiagramModalProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [activeSldTab, setActiveSldTab] = useState<SldTabId>('array');
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const scenarioId = useSolarStore((s) => s.scenarioId);
  const topology = useSolarStore((s) => s.topology);
  const selectedPvId = useSolarStore((s) => s.selectedPvId);
  const selectedInverterId = useSolarStore((s) => s.selectedInverterId);
  const selectedSccId = useSolarStore((s) => s.selectedSccId);
  const selectedBatteryId = useSolarStore((s) => s.selectedBatteryId);
  const inverterCount = useSolarStore((s) => s.inverterCount);
  const batteryUnitCount = useSolarStore((s) => s.batteryUnitCount);
  const stringsInParallel = useSolarStore((s) => s.stringsInParallel);
  const dcCableSizeMm2 = useSolarStore((s) => s.dcCableSizeMm2);
  const dcCableLengthM = useSolarStore((s) => s.dcCableLengthM);
  const acCableSizeMm2 = useSolarStore((s) => s.acCableSizeMm2);
  const acCableLengthM = useSolarStore((s) => s.acCableLengthM);
  const includeMonitoring = useSolarStore((s) => s.includeMonitoring);
  const breakersClosed = useSolarStore((s) => s.breakersClosed);
  const electricalSummary = useSolarStore((s) => s.electricalSummary);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const pvModule = useMemo(() => resolvePvModule(selectedPvId), [selectedPvId]);
  const inverter = useMemo(
    () => resolveInverter(selectedInverterId),
    [selectedInverterId],
  );
  const scc = useMemo(() => resolveScc(selectedSccId), [selectedSccId]);
  const battery = useMemo(
    () => resolveBattery(selectedBatteryId),
    [selectedBatteryId],
  );

  const scenarioPreset =
    SCENARIO_PRESETS[scenarioId] ?? SCENARIO_PRESETS.SCEN_HOUSE;
  const isDetailedStrings = stringsInParallel <= 4;
  const panelsPerString = Math.max(1, electricalSummary.panelsPerString);
  const totalMppts = Math.max(1, inverter.mpptCount * inverterCount);
  const stringsPerMppt = Math.max(1, Math.ceil(stringsInParallel / totalMppts));
  const dcMcbRatingA =
    electricalSummary.dcMcbRatingA ??
    Math.ceil(electricalSummary.iscTotalA * 1.25);
  const invToPvRatio =
    electricalSummary.inverterToPvRatio ??
    (electricalSummary.ilrRatio > 0 ? 1 / electricalSummary.ilrRatio : 0);
  const totalInvKw = (inverter.ratedAcPowerW * inverterCount) / 1000;
  const hasScc = topology === 'OFF_GRID' && Boolean(scc);
  const hasBattery =
    topology !== 'ON_GRID' && Boolean(battery) && batteryUnitCount > 0;
  const isUtilityScale =
    scenarioId === 'SCEN_UTILITY' ||
    electricalSummary.installedPvWp >= 200000;

  const topologyLabel =
    topology === 'ON_GRID'
      ? 'On-Grid'
      : topology === 'HYBRID'
        ? 'Hybrid'
        : 'Off-Grid';

  const dateLabel = useMemo(() => {
    try {
      return new Date().toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return '2026';
    }
  }, []);

  const fileBase = `SLD_${activeSldTab === 'array' ? 'ArrayPV' : 'Instalasi'}_${sanitizeFilenamePart(scenarioId)}_${electricalSummary.installedPvKwp.toFixed(2)}kWp`;

  const serializeSvgString = (): string | null => {
    const svgEl = svgRef.current;
    if (!svgEl) return null;
    const serializer = new XMLSerializer();
    let source = serializer.serializeToString(svgEl);
    if (!source.includes('xmlns="http://www.w3.org/2000/svg"')) {
      source = source.replace(
        '<svg ',
        '<svg xmlns="http://www.w3.org/2000/svg" ',
      );
    }
    return source;
  };

  const handleDownloadPng = () => {
    const source = serializeSvgString();
    if (!source) return;
    const svgBlob = new Blob([source], {
      type: 'image/svg+xml;charset=utf-8',
    });
    const url = URL.createObjectURL(svgBlob);
    const img = new window.Image();
    img.onload = () => {
      const scale = 3;
      const canvas = document.createElement('canvas');
      canvas.width = SVG_WIDTH * scale;
      canvas.height = SVG_HEIGHT * scale;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0, SVG_WIDTH, SVG_HEIGHT);
        canvas.toBlob((pngBlob) => {
          if (!pngBlob) return;
          const pngUrl = URL.createObjectURL(pngBlob);
          const link = document.createElement('a');
          link.href = pngUrl;
          link.download = `${fileBase}.png`;
          document.body.appendChild(link);
          link.click();
          link.remove();
          URL.revokeObjectURL(pngUrl);
          setExportNotice(`File PNG resolusi tinggi diunduh: ${fileBase}.png`);
          window.setTimeout(() => setExportNotice(null), 3200);
        }, 'image/png');
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setExportNotice('Gagal mengekspor PNG. Silakan coba ulang.');
    };
    img.src = url;
  };

  const stringYPositions = useMemo(() => {
    const count = Math.min(4, Math.max(1, stringsInParallel));
    if (count === 1) return [225];
    if (count === 2) return [165, 295];
    if (count === 3) return [138, 226, 314];
    return [122, 190, 258, 326];
  }, [stringsInParallel]);

  const arrayRowsY = useMemo(() => {
    if (isDetailedStrings) {
      if (stringsInParallel === 1) return [248];
      if (stringsInParallel === 2) return [186, 316];
      if (stringsInParallel === 3) return [150, 250, 350];
      return [136, 214, 292, 370];
    }
    return [165, 345];
  }, [isDetailedStrings, stringsInParallel]);

  const inverterX = hasScc ? 642 : 558;
  const inverterW = hasScc ? 148 : 174;
  const acPanelX = hasScc ? 838 : 804;
  const acPanelW = 192;
  const loadGap = hasScc ? 18 : 24;
  const loadBoxX = acPanelX + acPanelW + loadGap;
  const loadBoxW = hasScc ? 126 : 138;
  const loadCenterX = loadBoxX + loadBoxW / 2;

  const seriesSlotsToDraw = Math.min(4, panelsPerString);
  const hasCollapsedSeriesGap = panelsPerString > 4;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="sld-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          role="dialog"
          aria-modal="true"
          aria-label="Single Line Diagram Standar IEC 60617"
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/65 p-2 backdrop-blur-sm sm:p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 8 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="cad-panel flex max-h-[92dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl"
          >
            {/* Header Modal + Tab Switcher 2 Diagram */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-bold tracking-tight text-[#111113] sm:text-base dark:text-[#FAFAFA]">
                    Single Line Diagram (SLD) IEC 60617 &amp; PUIL
                  </h2>
                  <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#D97706] dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                    {isDetailedStrings
                      ? `${stringsInParallel} String Detail`
                      : `Grup IEC (${stringsInParallel} String)`}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">
                  {scenarioPreset.name} | {topologyLabel} {inverter.phase}-Fasa |{' '}
                  {electricalSummary.installedPvKwp.toFixed(2)} kWp |{' '}
                  {electricalSummary.totalPanels} Panel ({panelsPerString}S x{' '}
                  {stringsInParallel}P)
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Switcher 2 Diagram SLD */}
                <div
                  role="tablist"
                  aria-label="Pilih tipe diagram SLD"
                  className="inline-flex rounded-lg border border-zinc-200 bg-zinc-100 p-0.5 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeSldTab === 'array'}
                    onClick={() => setActiveSldTab('array')}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      activeSldTab === 'array'
                        ? 'bg-zinc-900 text-white shadow-sm dark:bg-zinc-100 dark:text-zinc-950'
                        : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100'
                    }`}
                  >
                    <Grid className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>SLD Array Panel Surya</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeSldTab === 'system'}
                    onClick={() => setActiveSldTab('system')}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      activeSldTab === 'system'
                        ? 'bg-zinc-900 text-white shadow-sm dark:bg-zinc-100 dark:text-zinc-950'
                        : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100'
                    }`}
                  >
                    <Workflow className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>SLD Instalasi Keseluruhan</span>
                  </button>
                </div>

                {exportNotice && (
                  <span className="rounded-md border border-emerald-300 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-[#059669] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                    {exportNotice}
                  </span>
                )}

                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-zinc-900 px-3 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white dark:focus-visible:ring-zinc-100"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Download</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Tutup Single Line Diagram"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Kanvas SVG Blueprint */}
            <div className="min-h-0 flex-1 overflow-auto bg-zinc-100 p-2 sm:p-4 dark:bg-zinc-950">
              <div className="mx-auto min-w-[780px] max-w-[1160px] overflow-hidden rounded-xl border border-zinc-300 bg-white shadow-sm dark:border-zinc-700">
                <svg
                  ref={svgRef}
                  viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
                  role="img"
                  textRendering="geometricPrecision"
                  shapeRendering="geometricPrecision"
                  aria-label={
                    activeSldTab === 'array'
                      ? `SLD Array Panel Surya ${scenarioPreset.name}`
                      : `SLD Instalasi Keseluruhan ${scenarioPreset.name} ${topologyLabel}`
                  }
                  className="block h-auto w-full bg-white"
                >
                  <defs>
                    <pattern
                      id="sld-grid"
                      width="20"
                      height="20"
                      patternUnits="userSpaceOnUse"
                    >
                      <path
                        d="M 20 0 L 0 0 0 20"
                        fill="none"
                        stroke="#F1F5F9"
                        strokeWidth="0.8"
                      />
                    </pattern>
                    <marker
                      id="arrow-flow"
                      viewBox="0 0 10 10"
                      refX="8"
                      refY="5"
                      markerWidth="5.5"
                      markerHeight="5.5"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1 L 10 5 L 0 9 z" fill="#0F172A" />
                    </marker>
                  </defs>

                  {/* Latar kertas teknik putih + grid CAD */}
                  <rect x={0} y={0} width={SVG_WIDTH} height={SVG_HEIGHT} fill="#FFFFFF" />
                  <rect x={16} y={16} width={1168} height={688} fill="url(#sld-grid)" />
                  <rect
                    x={16}
                    y={16}
                    width={1168}
                    height={688}
                    fill="none"
                    stroke="#0F172A"
                    strokeWidth={2}
                  />
                  <rect
                    x={22}
                    y={22}
                    width={1156}
                    height={676}
                    fill="none"
                    stroke="#CBD5E1"
                    strokeWidth={0.8}
                  />

                  {/* Header Lembar Gambar */}
                  <rect x={22} y={22} width={1156} height={38} fill="#F8FAFC" />
                  <line x1={22} y1={60} x2={1178} y2={60} stroke="#0F172A" strokeWidth={1.3} />
                  <text
                    x={36}
                    y={46}
                    fill="#0F172A"
                    fontSize={13.5}
                    fontWeight={800}
                    fontFamily={FONT_SANS}
                  >
                    {activeSldTab === 'array'
                      ? `SINGLE LINE DIAGRAM (SLD) ARRAY PANEL SURYA (${stringsInParallel} STRING x ${panelsPerString} SERI)`
                      : `SINGLE LINE DIAGRAM (SLD) INSTALASI PLTS ${topologyLabel.toUpperCase()}`}
                  </text>
                  <text
                    x={1162}
                    y={45}
                    textAnchor="end"
                    fill="#475569"
                    fontSize={10.5}
                    fontWeight={700}
                    fontFamily={FONT_SANS}
                  >
                    {activeSldTab === 'array'
                      ? `PERKABELAN SERI, JUMPER, MC4 & PARALEL STRING (${electricalSummary.totalPanels} PANEL)`
                      : isDetailedStrings
                        ? `TATA LETAK DETAIL: ${stringsInParallel} STRING PARALEL`
                        : `NOTASI GRUP IEC: ${stringsInParallel} STRING PARALEL`}
                  </text>

                  {activeSldTab === 'array' ? (
                    /* ======================================================== */
                    /* DIAGRAM 1: SLD ARRAY PANEL SURYA (SERI, JUMPER, MC4, FUSE, PARALEL) */
                    /* ======================================================== */
                    <g>
                      {/* Zona 1: Rangkaian Seri Panel & Kabel Jumper */}
                      <rect
                        x={34}
                        y={76}
                        width={498}
                        height={390}
                        rx={8}
                        fill="#FFFBEB"
                        fillOpacity={0.45}
                        stroke="#D97706"
                        strokeWidth={1.5}
                        strokeDasharray="6 3"
                      />
                      <text
                        x={48}
                        y={98}
                        fill="#B45309"
                        fontSize={12}
                        fontWeight={800}
                        fontFamily={FONT_SANS}
                      >
                        RANGKAIAN SERI MODUL PV &amp; KABEL JUMPER ANTAR PANEL
                      </text>
                      <text
                        x={48}
                        y={114}
                        fill="#334155"
                        fontSize={10}
                        fontWeight={600}
                        fontFamily={FONT_SANS}
                      >
                        Modul: {truncateText(`${pvModule.brand} ${pvModule.model}`, 36)} ({pvModule.pmaxW} Wp | Voc {pvModule.vocV}V | Isc {pvModule.iscA}A)
                      </text>

                      {/* Render Tiap Baris String */}
                      {arrayRowsY.map((ry, rIdx) => {
                        const isLastRowInGroup = !isDetailedStrings && rIdx === 1;
                        const stringLabel = isLastRowInGroup
                          ? `String ${stringsInParallel}`
                          : `String ${rIdx + 1}`;
                        const startX = 96;
                        const spacingX = hasCollapsedSeriesGap ? 96 : 102;

                        const lastModIdx = seriesSlotsToDraw - 1;
                        const lastModRightX =
                          startX + lastModIdx * spacingX + 44;

                        return (
                          <g key={ry}>
                            {/* Label String Kiri */}
                            <text
                              x={46}
                              y={ry - 6}
                              fill="#0F172A"
                              fontSize={10.5}
                              fontWeight={800}
                              fontFamily={FONT_SANS}
                            >
                              {stringLabel}
                            </text>
                            <text
                              x={46}
                              y={ry + 9}
                              fill="#475569"
                              fontSize={9}
                              fontWeight={600}
                              fontFamily={FONT_SANS}
                            >
                              ({panelsPerString} Seri)
                            </text>

                            {/* Gambar Modul Seri + Jumper Antar Panel */}
                            {Array.from({ length: seriesSlotsToDraw }).map(
                              (_, mIdx) => {
                                const mx = startX + mIdx * spacingX;
                                const isAfterGap =
                                  hasCollapsedSeriesGap && mIdx === 2;
                                const modNum = hasCollapsedSeriesGap
                                  ? mIdx === 0
                                    ? 1
                                    : mIdx === 1
                                      ? 2
                                      : mIdx === 2
                                        ? panelsPerString - 1
                                        : panelsPerString
                                  : mIdx + 1;

                                return (
                                  <g key={mIdx}>
                                    <PvSeriesModuleGlyph
                                      x={mx}
                                      y={ry}
                                      label={`PV ${modNum}`}
                                    />
                                    {/* Kabel Jumper Seri Antar Panel */}
                                    {mIdx < seriesSlotsToDraw - 1 && (
                                      <g>
                                        {hasCollapsedSeriesGap && mIdx === 1 ? (
                                          <>
                                            <line
                                              x1={mx + 44}
                                              y1={ry}
                                              x2={mx + 62}
                                              y2={ry}
                                              stroke="#D97706"
                                              strokeWidth={2}
                                              strokeDasharray="3 2"
                                            />
                                            <text
                                              x={mx + 70}
                                              y={ry + 4}
                                              textAnchor="middle"
                                              fill="#B45309"
                                              fontSize={10}
                                              fontWeight={800}
                                              fontFamily={FONT_SANS}
                                            >
                                              ...
                                            </text>
                                            <line
                                              x1={mx + 78}
                                              y1={ry}
                                              x2={startX + (mIdx + 1) * spacingX}
                                              y2={ry}
                                              stroke="#D97706"
                                              strokeWidth={2}
                                              strokeDasharray="3 2"
                                            />
                                          </>
                                        ) : (
                                          <>
                                            <line
                                              x1={mx + 44}
                                              y1={ry}
                                              x2={startX + (mIdx + 1) * spacingX}
                                              y2={ry}
                                              stroke="#D97706"
                                              strokeWidth={2.2}
                                            />
                                            <text
                                              x={mx + 44 + (spacingX - 44) / 2}
                                              y={ry - 6}
                                              textAnchor="middle"
                                              fill="#B45309"
                                              fontSize={8.5}
                                              fontWeight={700}
                                              fontFamily={FONT_SANS}
                                            >
                                              Jumper
                                            </text>
                                          </>
                                        )}
                                      </g>
                                    )}
                                    {isAfterGap && null}
                                  </g>
                                );
                              },
                            )}

                            {/* Jalur Output (+) Merah & (-) Hitam String -> Konektor MC4 -> Fuse DC */}
                            <line
                              x1={lastModRightX}
                              y1={ry - 10}
                              x2={554}
                              y2={ry - 10}
                              stroke="#DC2626"
                              strokeWidth={2.2}
                            />
                            <text
                              x={508}
                              y={ry - 15}
                              fill="#DC2626"
                              fontSize={10}
                              fontWeight={800}
                              fontFamily={FONT_SANS}
                            >
                              +
                            </text>
                            <Mc4Symbol x={562} y={ry - 10} color="#DC2626" />
                            <line
                              x1={569}
                              y1={ry - 10}
                              x2={618}
                              y2={ry - 10}
                              stroke="#DC2626"
                              strokeWidth={2.2}
                            />

                            <line
                              x1={lastModRightX}
                              y1={ry + 12}
                              x2={554}
                              y2={ry + 12}
                              stroke="#1E293B"
                              strokeWidth={2.2}
                            />
                            <text
                              x={508}
                              y={ry + 25}
                              fill="#1E293B"
                              fontSize={10}
                              fontWeight={800}
                              fontFamily={FONT_SANS}
                            >
                              -
                            </text>
                            <Mc4Symbol x={562} y={ry + 12} color="#1E293B" />
                            <line
                              x1={569}
                              y1={ry + 12}
                              x2={618}
                              y2={ry + 12}
                              stroke="#1E293B"
                              strokeWidth={2.2}
                            />

                            {/* Fuse String DC + dan - di dalam Combiner */}
                            <FuseSymbol x={632} y={ry - 10} color="#DC2626" />
                            <FuseSymbol x={632} y={ry + 12} color="#1E293B" />

                            {/* Masuk ke Busbar Penggabungan Paralel */}
                            <line
                              x1={644}
                              y1={ry - 10}
                              x2={682}
                              y2={ry - 10}
                              stroke="#DC2626"
                              strokeWidth={2.2}
                            />
                            <line
                              x1={644}
                              y1={ry + 12}
                              x2={698}
                              y2={ry + 12}
                              stroke="#1E293B"
                              strokeWidth={2.2}
                            />
                          </g>
                        );
                      })}

                      {!isDetailedStrings && (
                        <g>
                          <circle cx={270} cy={236} r={2.5} fill="#64748B" />
                          <circle cx={270} cy={250} r={2.5} fill="#64748B" />
                          <circle cx={270} cy={264} r={2.5} fill="#64748B" />
                          <rect
                            x={124}
                            y={228}
                            width={340}
                            height={44}
                            rx={6}
                            fill="#FFFFFF"
                            stroke="#D97706"
                            strokeWidth={1.2}
                          />
                          <text
                            x={294}
                            y={246}
                            textAnchor="middle"
                            fill="#0F172A"
                            fontSize={10.5}
                            fontWeight={800}
                            fontFamily={FONT_SANS}
                          >
                            Grup Ekivalen: {stringsInParallel} String Paralel ({panelsPerString} Modul Seri/String)
                          </text>
                          <text
                            x={294}
                            y={263}
                            textAnchor="middle"
                            fill="#475569"
                            fontSize={9.5}
                            fontWeight={600}
                            fontFamily={FONT_SANS}
                          >
                            Total {stringsInParallel * 2} konektor MC4 | {stringsInParallel * 2} Fuse gPV 1000V
                          </text>
                        </g>
                      )}

                      {/* Keterangan Jumper & MC4 di bawah zona 1 */}
                      <text
                        x={48}
                        y={452}
                        fill="#475569"
                        fontSize={9.5}
                        fontWeight={600}
                        fontFamily={FONT_SANS}
                      >
                        Kabel Jumper Seri: PV1-F 4 mm2 antar panel | Konektor MC4 IP67/IP68 pada ujung tiap string
                      </text>
                      <text
                        x={562}
                        y={452}
                        textAnchor="middle"
                        fill="#0F172A"
                        fontSize={10}
                        fontWeight={700}
                        fontFamily={FONT_SANS}
                      >
                        MC4
                      </text>

                      {/* Zona 2: DC Combiner & Penggabungan Paralel */}
                      <rect
                        x={598}
                        y={76}
                        width={266}
                        height={390}
                        rx={8}
                        fill="#F8FAFC"
                        fillOpacity={0.8}
                        stroke="#0F172A"
                        strokeWidth={1.6}
                        strokeDasharray="6 3"
                      />
                      <text
                        x={612}
                        y={98}
                        fill="#0F172A"
                        fontSize={12}
                        fontWeight={800}
                        fontFamily={FONT_SANS}
                      >
                        DC COMBINER BOX IP65 (PARALEL)
                      </text>
                      <text
                        x={612}
                        y={114}
                        fill="#475569"
                        fontSize={10}
                        fontWeight={600}
                        fontFamily={FONT_SANS}
                      >
                        Fuse gPV String + Busbar Paralel + SPD T2 + MCB DC
                      </text>

                      {/* Busbar Pengumpul Paralel (+) dan (-) */}
                      <line
                        x1={682}
                        y1={arrayRowsY[0] - 10}
                        x2={682}
                        y2={Math.max(255, arrayRowsY[arrayRowsY.length - 1] - 10)}
                        stroke="#DC2626"
                        strokeWidth={3}
                      />
                      <line
                        x1={698}
                        y1={arrayRowsY[0] + 12}
                        x2={698}
                        y2={Math.max(280, arrayRowsY[arrayRowsY.length - 1] + 12)}
                        stroke="#1E293B"
                        strokeWidth={3}
                      />
                      <text
                        x={632}
                        y={420}
                        textAnchor="middle"
                        fill="#475569"
                        fontSize={9.5}
                        fontWeight={700}
                        fontFamily={FONT_SANS}
                      >
                        Fuse gPV
                      </text>
                      <text
                        x={632}
                        y={434}
                        textAnchor="middle"
                        fill="#475569"
                        fontSize={9}
                        fontWeight={600}
                        fontFamily={FONT_SANS}
                      >
                        ({stringsInParallel * 2} pcs)
                      </text>

                      {/* Garis dari Busbar Paralel ke DC MCB */}
                      <line
                        x1={682}
                        y1={236}
                        x2={796}
                        y2={236}
                        stroke="#DC2626"
                        strokeWidth={2.6}
                      />
                      <line
                        x1={698}
                        y1={270}
                        x2={796}
                        y2={270}
                        stroke="#1E293B"
                        strokeWidth={2.6}
                      />

                      {/* SPD DC Tipe 2 */}
                      <line
                        x1={734}
                        y1={236}
                        x2={734}
                        y2={334}
                        stroke="#DC2626"
                        strokeWidth={1.5}
                      />
                      <line
                        x1={746}
                        y1={270}
                        x2={746}
                        y2={334}
                        stroke="#1E293B"
                        strokeWidth={1.5}
                      />
                      <SpdSymbol
                        x={740}
                        y={352}
                        label="SPD DC T2"
                        subLabel="40kA 1000V"
                      />

                      {/* DC MCB 2P */}
                      <BreakerSymbol
                        x={808}
                        y={236}
                        closed={breakersClosed.dc_mcb_main}
                        color="#DC2626"
                      />
                      <BreakerSymbol
                        x={808}
                        y={270}
                        closed={breakersClosed.dc_mcb_main}
                        color="#1E293B"
                      />
                      <line
                        x1={808}
                        y1={236}
                        x2={808}
                        y2={270}
                        stroke="#64748B"
                        strokeWidth={1.2}
                        strokeDasharray="2 2"
                      />
                      <text
                        x={808}
                        y={202}
                        textAnchor="middle"
                        fill="#B45309"
                        fontSize={10}
                        fontWeight={800}
                        fontFamily={FONT_SANS}
                      >
                        {dcMcbRatingA}A (1,25x)
                      </text>
                      <text
                        x={808}
                        y={216}
                        textAnchor="middle"
                        fill="#0F172A"
                        fontSize={9.5}
                        fontWeight={700}
                        fontFamily={FONT_SANS}
                      >
                        MCB DC 2P
                      </text>

                      {/* Jalur Homerun DC ke MPPT */}
                      <line
                        x1={820}
                        y1={236}
                        x2={944}
                        y2={236}
                        stroke="#DC2626"
                        strokeWidth={2.8}
                        markerEnd="url(#arrow-flow)"
                      />
                      <line
                        x1={820}
                        y1={270}
                        x2={944}
                        y2={270}
                        stroke="#1E293B"
                        strokeWidth={2.8}
                        markerEnd="url(#arrow-flow)"
                      />
                      <text
                        x={904}
                        y={224}
                        textAnchor="middle"
                        fill="#0F172A"
                        fontSize={8.5}
                        fontWeight={700}
                        fontFamily={FONT_SANS}
                      >
                        PV1-F {dcCableSizeMm2} mm2
                      </text>
                      <text
                        x={904}
                        y={286}
                        textAnchor="middle"
                        fill="#475569"
                        fontSize={8.5}
                        fontWeight={600}
                        fontFamily={FONT_SANS}
                      >
                        L={dcCableLengthM}m
                      </text>
                      <text
                        x={904}
                        y={298}
                        textAnchor="middle"
                        fill="#64748B"
                        fontSize={8}
                        fontWeight={600}
                        fontFamily={FONT_SANS}
                      >
                        Drop {electricalSummary.dcVoltageDropPct.toFixed(1)}%
                      </text>

                      {/* Zona 3: Terminal Input MPPT Inverter / SCC */}
                      <rect
                        x={944}
                        y={150}
                        width={220}
                        height={216}
                        rx={8}
                        fill="#EFF6FF"
                        stroke="#0284C7"
                        strokeWidth={2}
                      />
                      <text
                        x={1054}
                        y={178}
                        textAnchor="middle"
                        fill="#0369A1"
                        fontSize={12.5}
                        fontWeight={800}
                        fontFamily={FONT_SANS}
                      >
                        INPUT MPPT {hasScc ? 'SCC' : 'INVERTER'}
                      </text>
                      <text
                        x={1054}
                        y={198}
                        textAnchor="middle"
                        fill="#0F172A"
                        fontSize={10.5}
                        fontWeight={700}
                        fontFamily={FONT_SANS}
                      >
                        {truncateText(`${inverter.brand} ${inverter.model}`, 24)}
                      </text>
                      <line
                        x1={962}
                        y1={212}
                        x2={1146}
                        y2={212}
                        stroke="#BAE6FD"
                        strokeWidth={1.2}
                      />
                      <text
                        x={964}
                        y={234}
                        fill="#0F172A"
                        fontSize={10}
                        fontWeight={700}
                        fontFamily={FONT_SANS}
                      >
                        Jumlah MPPT: {totalMppts} Kanal ({stringsPerMppt} Str/MPPT)
                      </text>
                      <text
                        x={964}
                        y={254}
                        fill="#334155"
                        fontSize={9.5}
                        fontWeight={600}
                        fontFamily={FONT_SANS}
                      >
                        Voc Dingin (15°C): {electricalSummary.vocColdV.toFixed(1)} V
                      </text>
                      <text
                        x={964}
                        y={272}
                        fill="#334155"
                        fontSize={9.5}
                        fontWeight={600}
                        fontFamily={FONT_SANS}
                      >
                        Vmp Panas (NOCT): {electricalSummary.vmpHotV.toFixed(1)} V
                      </text>
                      <text
                        x={964}
                        y={290}
                        fill="#334155"
                        fontSize={9.5}
                        fontWeight={600}
                        fontFamily={FONT_SANS}
                      >
                        Arus Isc Total: {electricalSummary.iscTotalA.toFixed(1)} A
                      </text>
                      <text
                        x={964}
                        y={308}
                        fill="#0369A1"
                        fontSize={9.5}
                        fontWeight={700}
                        fontFamily={FONT_SANS}
                      >
                        Rentang MPPT: {inverter.mpptMinVoltageV} - {inverter.mpptMaxVoltageV} V
                      </text>
                      <text
                        x={964}
                        y={326}
                        fill="#475569"
                        fontSize={9.5}
                        fontWeight={600}
                        fontFamily={FONT_SANS}
                      >
                        Maks. Tegangan DC: {inverter.maxDcVoltageV} V
                      </text>

                      {/* Zona Grounding PE Rangka Array & Combiner */}
                      <PeLine x1={260} y1={466} x2={260} y2={536} />
                      <text
                        x={270}
                        y={506}
                        fill="#15803D"
                        fontSize={9.5}
                        fontWeight={700}
                        fontFamily={FONT_SANS}
                      >
                        Equipotential Bonding Frame &amp; Rel PV
                      </text>

                      <PeLine x1={740} y1={370} x2={740} y2={536} />
                      <text
                        x={656}
                        y={506}
                        textAnchor="end"
                        fill="#15803D"
                        fontSize={9.5}
                        fontWeight={700}
                        fontFamily={FONT_SANS}
                      >
                        PE SPD DC &amp; Box Combiner
                      </text>

                      <PeLine x1={260} y1={536} x2={740} y2={536} strokeWidth={3.5} />
                      <PeLine x1={500} y1={536} x2={500} y2={578} strokeWidth={3} />

                      <rect
                        x={460}
                        y={570}
                        width={80}
                        height={58}
                        rx={5}
                        fill="#F0FDF4"
                        stroke="#16A34A"
                        strokeWidth={1.6}
                      />
                      <line x1={476} y1={585} x2={524} y2={585} stroke="#15803D" strokeWidth={2.6} />
                      <line x1={484} y1={594} x2={516} y2={594} stroke="#15803D" strokeWidth={2.6} />
                      <line x1={492} y1={603} x2={508} y2={603} stroke="#15803D" strokeWidth={2.6} />
                      <text
                        x={500}
                        y={621}
                        textAnchor="middle"
                        fill="#15803D"
                        fontSize={9.5}
                        fontWeight={800}
                        fontFamily={FONT_SANS}
                      >
                        &lt;= 5 Ohm
                      </text>
                      <text
                        x={500}
                        y={646}
                        textAnchor="middle"
                        fill="#0F172A"
                        fontSize={10}
                        fontWeight={700}
                        fontFamily={FONT_SANS}
                      >
                        Earth Pit &amp; Ground Rod Tembaga (PUIL)
                      </text>

                      <SldTitleBlock
                        subtitle="SLD ARRAY PANEL SURYA"
                        scenarioName={scenarioPreset.name}
                        installedPvKwp={electricalSummary.installedPvKwp}
                        totalPanels={electricalSummary.totalPanels}
                        totalBatteryKwh={electricalSummary.totalBatteryKwh}
                        topologyLabel={topologyLabel}
                        phase={inverter.phase}
                        dateLabel={dateLabel}
                        auditStatus={electricalSummary.auditStatus}
                      />
                    </g>
                  ) : (
                    /* ======================================================== */
                    /* DIAGRAM 2: SLD INSTALASI KESELURUHAN                     */
                    /* ======================================================== */
                    <g>
                      {/* ZONA 1: PV ARRAY */}
                      <rect
                        x={36}
                        y={76}
                        width={214}
                        height={340}
                        rx={6}
                        fill="#FFFBEB"
                        fillOpacity={0.5}
                        stroke="#D97706"
                        strokeWidth={1.5}
                        strokeDasharray="5 3"
                      />
                      <text
                        x={48}
                        y={98}
                        fill="#B45309"
                        fontSize={11.5}
                        fontWeight={800}
                        fontFamily={FONT_SANS}
                      >
                        ARRAY PANEL SURYA (PV)
                      </text>
                      <text
                        x={48}
                        y={114}
                        fill="#475569"
                        fontSize={9.5}
                        fontWeight={600}
                        fontFamily={FONT_SANS}
                      >
                        {truncateText(`${pvModule.brand} ${pvModule.model}`, 24)} ({pvModule.pmaxW}Wp)
                      </text>

                      {isDetailedStrings ? (
                        <g>
                          {stringYPositions.map((sy, idx) => (
                            <g key={idx}>
                              <rect
                                x={48}
                                y={sy - 18}
                                width={48}
                                height={36}
                                rx={2}
                                fill="#FFFFFF"
                                stroke="#0F172A"
                                strokeWidth={1.6}
                              />
                              <line x1={48} y1={sy - 6} x2={96} y2={sy - 6} stroke="#CBD5E1" strokeWidth={0.9} />
                              <line x1={48} y1={sy + 6} x2={96} y2={sy + 6} stroke="#CBD5E1" strokeWidth={0.9} />
                              <line x1={72} y1={sy - 18} x2={72} y2={sy + 18} stroke="#CBD5E1" strokeWidth={0.9} />
                              <line x1={48} y1={sy + 18} x2={96} y2={sy - 18} stroke="#D97706" strokeWidth={1.5} />
                              <text
                                x={104}
                                y={sy - 15}
                                fill="#0F172A"
                                fontSize={9.5}
                                fontWeight={700}
                                fontFamily={FONT_SANS}
                              >
                                String {idx + 1}
                              </text>
                              <text
                                x={104}
                                y={sy + 27}
                                fill="#475569"
                                fontSize={9}
                                fontWeight={600}
                                fontFamily={FONT_SANS}
                              >
                                {panelsPerString}S | Voc {electricalSummary.vocColdV.toFixed(0)}V
                              </text>

                              <line x1={96} y1={sy - 8} x2={224} y2={sy - 8} stroke="#DC2626" strokeWidth={2} />
                              <text x={182} y={sy - 13} fill="#DC2626" fontSize={10} fontWeight={800} fontFamily={FONT_SANS}>
                                +
                              </text>
                              <Mc4Symbol x={232} y={sy - 8} color="#DC2626" />
                              <line x1={239} y1={sy - 8} x2={292} y2={sy - 8} stroke="#DC2626" strokeWidth={2} />

                              <line x1={96} y1={sy + 9} x2={224} y2={sy + 9} stroke="#1E293B" strokeWidth={2} />
                              <text x={182} y={sy + 21} fill="#1E293B" fontSize={10} fontWeight={800} fontFamily={FONT_SANS}>
                                -
                              </text>
                              <Mc4Symbol x={232} y={sy + 9} color="#1E293B" />
                              <line x1={239} y1={sy + 9} x2={292} y2={sy + 9} stroke="#1E293B" strokeWidth={2} />

                              <FuseSymbol x={306} y={sy - 8} color="#DC2626" />
                              <FuseSymbol x={306} y={sy + 9} color="#1E293B" />
                              <line x1={318} y1={sy - 8} x2={344} y2={sy - 8} stroke="#DC2626" strokeWidth={1.9} />
                              <line x1={318} y1={sy + 9} x2={354} y2={sy + 9} stroke="#1E293B" strokeWidth={1.9} />
                            </g>
                          ))}
                          <line
                            x1={344}
                            y1={stringYPositions[0] - 8}
                            x2={344}
                            y2={Math.max(210, stringYPositions[stringYPositions.length - 1] - 8)}
                            stroke="#DC2626"
                            strokeWidth={2.4}
                          />
                          <line
                            x1={354}
                            y1={stringYPositions[0] + 9}
                            x2={354}
                            y2={Math.max(240, stringYPositions[stringYPositions.length - 1] + 9)}
                            stroke="#1E293B"
                            strokeWidth={2.4}
                          />
                          <text
                            x={286}
                            y={394}
                            textAnchor="start"
                            fill="#475569"
                            fontSize={9}
                            fontWeight={600}
                            fontFamily={FONT_SANS}
                          >
                            Fuse gPV +/- ({stringsInParallel * 2} pcs)
                          </text>
                          <text
                            x={224}
                            y={394}
                            textAnchor="middle"
                            fill="#475569"
                            fontSize={9}
                            fontWeight={700}
                            fontFamily={FONT_SANS}
                          >
                            MC4
                          </text>
                        </g>
                      ) : (
                        <g>
                          <rect
                            x={48}
                            y={135}
                            width={54}
                            height={42}
                            rx={2}
                            fill="#FFFFFF"
                            stroke="#0F172A"
                            strokeWidth={1.6}
                          />
                          <line x1={48} y1={177} x2={102} y2={135} stroke="#D97706" strokeWidth={1.6} />
                          <text x={110} y={152} fill="#0F172A" fontSize={10} fontWeight={700} fontFamily={FONT_SANS}>
                            String 1
                          </text>
                          <text x={110} y={166} fill="#475569" fontSize={9} fontWeight={600} fontFamily={FONT_SANS}>
                            ({panelsPerString} Seri)
                          </text>

                          <circle cx={75} cy={196} r={2} fill="#64748B" />
                          <circle cx={75} cy={206} r={2} fill="#64748B" />
                          <circle cx={75} cy={216} r={2} fill="#64748B" />
                          <text x={88} y={222} fill="#64748B" fontSize={9} fontWeight={700} fontFamily={FONT_SANS}>
                            ... Grup {stringsInParallel} Str
                          </text>

                          <rect
                            x={48}
                            y={232}
                            width={54}
                            height={42}
                            rx={2}
                            fill="#FFFFFF"
                            stroke="#0F172A"
                            strokeWidth={1.6}
                          />
                          <line x1={48} y1={274} x2={102} y2={232} stroke="#D97706" strokeWidth={1.6} />
                          <text x={110} y={250} fill="#0F172A" fontSize={10} fontWeight={700} fontFamily={FONT_SANS}>
                            String {stringsInParallel}
                          </text>
                          <text x={110} y={264} fill="#475569" fontSize={9} fontWeight={600} fontFamily={FONT_SANS}>
                            ({panelsPerString} Seri)
                          </text>

                          <rect
                            x={46}
                            y={290}
                            width={194}
                            height={102}
                            rx={4}
                            fill="#FFFFFF"
                            stroke="#CBD5E1"
                            strokeWidth={1.1}
                          />
                          <text x={54} y={308} fill="#0F172A" fontSize={9.5} fontWeight={700} fontFamily={FONT_SANS}>
                            {stringsInParallel} Str x {panelsPerString} Seri ({electricalSummary.totalPanels} Modul)
                          </text>
                          <text x={54} y={325} fill="#334155" fontSize={9} fontWeight={600} fontFamily={FONT_SANS}>
                            Voc dingin: {electricalSummary.vocColdV.toFixed(1)} V
                          </text>
                          <text x={54} y={341} fill="#334155" fontSize={9} fontWeight={600} fontFamily={FONT_SANS}>
                            Isc total: {electricalSummary.iscTotalA.toFixed(1)} A
                          </text>
                          <text x={54} y={357} fill="#334155" fontSize={9} fontWeight={600} fontFamily={FONT_SANS}>
                            Combiner Box: {inverterCount} Unit
                          </text>
                          <text x={54} y={373} fill="#0284C7" fontSize={9} fontWeight={700} fontFamily={FONT_SANS}>
                            MPPT: {stringsPerMppt} Str/MPPT ({totalMppts} MPPT)
                          </text>

                          <line x1={174} y1={202} x2={224} y2={202} stroke="#DC2626" strokeWidth={2.4} />
                          <line x1={188} y1={196} x2={195} y2={208} stroke="#DC2626" strokeWidth={1.6} />
                          <text x={197} y={194} fill="#DC2626" fontSize={9.5} fontWeight={800} fontFamily={FONT_SANS}>
                            +{stringsInParallel}
                          </text>
                          <Mc4Symbol x={232} y={202} color="#DC2626" />
                          <line x1={239} y1={202} x2={292} y2={202} stroke="#DC2626" strokeWidth={2.4} />
                          <FuseSymbol x={306} y={202} color="#DC2626" />
                          <line x1={318} y1={202} x2={344} y2={202} stroke="#DC2626" strokeWidth={2.4} />

                          <line x1={174} y1={236} x2={224} y2={236} stroke="#1E293B" strokeWidth={2.4} />
                          <line x1={188} y1={230} x2={195} y2={242} stroke="#1E293B" strokeWidth={1.6} />
                          <text x={197} y={253} fill="#1E293B" fontSize={9.5} fontWeight={800} fontFamily={FONT_SANS}>
                            -{stringsInParallel}
                          </text>
                          <Mc4Symbol x={232} y={236} color="#1E293B" />
                          <line x1={239} y1={236} x2={292} y2={236} stroke="#1E293B" strokeWidth={2.4} />
                          <FuseSymbol x={306} y={236} color="#1E293B" />
                          <line x1={318} y1={236} x2={354} y2={236} stroke="#1E293B" strokeWidth={2.4} />

                          <text x={286} y={268} textAnchor="start" fill="#475569" fontSize={9} fontWeight={600} fontFamily={FONT_SANS}>
                            Fuse gPV {stringsInParallel}x2
                          </text>
                        </g>
                      )}

                      {/* ZONA 2: DC COMBINER BOX */}
                      <rect
                        x={276}
                        y={76}
                        width={224}
                        height={340}
                        rx={6}
                        fill="#F8FAFC"
                        fillOpacity={0.75}
                        stroke="#0F172A"
                        strokeWidth={1.5}
                        strokeDasharray="6 3"
                      />
                      <text
                        x={288}
                        y={98}
                        fill="#0F172A"
                        fontSize={11.5}
                        fontWeight={800}
                        fontFamily={FONT_SANS}
                      >
                        DC COMBINER BOX IP65
                      </text>
                      <text
                        x={288}
                        y={114}
                        fill="#475569"
                        fontSize={9.5}
                        fontWeight={600}
                        fontFamily={FONT_SANS}
                      >
                        {inverterCount} Unit | 1000V DC
                      </text>

                      <line x1={344} y1={202} x2={430} y2={202} stroke="#DC2626" strokeWidth={2.3} />
                      <line x1={354} y1={236} x2={430} y2={236} stroke="#1E293B" strokeWidth={2.3} />

                      <line x1={378} y1={202} x2={378} y2={294} stroke="#DC2626" strokeWidth={1.4} />
                      <line x1={388} y1={236} x2={388} y2={294} stroke="#1E293B" strokeWidth={1.4} />
                      <SpdSymbol
                        x={383}
                        y={312}
                        label="SPD DC T2"
                        subLabel="40kA 1000V"
                      />

                      <BreakerSymbol
                        x={442}
                        y={202}
                        closed={breakersClosed.dc_mcb_main}
                        color="#DC2626"
                      />
                      <BreakerSymbol
                        x={442}
                        y={236}
                        closed={breakersClosed.dc_mcb_main}
                        color="#1E293B"
                      />
                      <line
                        x1={442}
                        y1={202}
                        x2={442}
                        y2={236}
                        stroke="#64748B"
                        strokeWidth={1.1}
                        strokeDasharray="2 2"
                      />
                      <text
                        x={442}
                        y={178}
                        textAnchor="middle"
                        fill="#0F172A"
                        fontSize={9.5}
                        fontWeight={700}
                        fontFamily={FONT_SANS}
                      >
                        MCB DC 2P
                      </text>
                      <text
                        x={442}
                        y={164}
                        textAnchor="middle"
                        fill="#B45309"
                        fontSize={9.5}
                        fontWeight={800}
                        fontFamily={FONT_SANS}
                      >
                        {dcMcbRatingA}A (1,25x)
                      </text>

                      {/* Garis DC keluar Combiner Box */}
                      <line
                        x1={454}
                        y1={202}
                        x2={hasScc ? 522 : inverterX}
                        y2={202}
                        stroke="#DC2626"
                        strokeWidth={2.5}
                      />
                      <line
                        x1={454}
                        y1={236}
                        x2={hasScc ? 522 : inverterX}
                        y2={236}
                        stroke="#1E293B"
                        strokeWidth={2.5}
                      />
                      <text
                        x={hasScc ? 509 : 527}
                        y={192}
                        textAnchor="middle"
                        fill="#475569"
                        fontSize={8.5}
                        fontWeight={700}
                        fontFamily={FONT_SANS}
                      >
                        PV1-F {dcCableSizeMm2}mm2
                      </text>
                      <text
                        x={hasScc ? 509 : 527}
                        y={251}
                        textAnchor="middle"
                        fill="#475569"
                        fontSize={8.5}
                        fontWeight={600}
                        fontFamily={FONT_SANS}
                      >
                        L={dcCableLengthM}m
                      </text>
                      <text
                        x={hasScc ? 509 : 527}
                        y={262}
                        textAnchor="middle"
                        fill="#64748B"
                        fontSize={8}
                        fontWeight={600}
                        fontFamily={FONT_SANS}
                      >
                        Drop {electricalSummary.dcVoltageDropPct.toFixed(1)}%
                      </text>

                      {/* ZONA 3: SCC + INVERTER */}
                      {hasScc && scc && (
                        <g>
                          <rect
                            x={522}
                            y={165}
                            width={96}
                            height={108}
                            rx={5}
                            fill="#EFF6FF"
                            stroke="#0284C7"
                            strokeWidth={1.8}
                          />
                          <text
                            x={570}
                            y={186}
                            textAnchor="middle"
                            fill="#0369A1"
                            fontSize={10.5}
                            fontWeight={800}
                            fontFamily={FONT_SANS}
                          >
                            SCC {scc.type}
                          </text>
                          <text
                            x={570}
                            y={202}
                            textAnchor="middle"
                            fill="#0F172A"
                            fontSize={9}
                            fontWeight={700}
                            fontFamily={FONT_SANS}
                          >
                            {scc.brand}
                          </text>
                          <text
                            x={570}
                            y={218}
                            textAnchor="middle"
                            fill="#475569"
                            fontSize={9}
                            fontWeight={600}
                            fontFamily={FONT_SANS}
                          >
                            {scc.maxChargeCurrentA}A / {scc.maxPvVocV}V
                          </text>
                          <line x1={618} y1={202} x2={inverterX} y2={202} stroke="#DC2626" strokeWidth={2.3} />
                          <line x1={618} y1={236} x2={inverterX} y2={236} stroke="#1E293B" strokeWidth={2.3} />
                        </g>
                      )}

                      {/* BLOK INVERTER */}
                      <g>
                        <rect
                          x={inverterX}
                          y={142}
                          width={inverterW}
                          height={154}
                          rx={6}
                          fill="#FFFFFF"
                          stroke="#0F172A"
                          strokeWidth={2}
                        />
                        <rect
                          x={inverterX + 12}
                          y={154}
                          width={42}
                          height={42}
                          fill="#F8FAFC"
                          stroke="#0F172A"
                          strokeWidth={1.5}
                        />
                        <line
                          x1={inverterX + 12}
                          y1={196}
                          x2={inverterX + 54}
                          y2={154}
                          stroke="#0F172A"
                          strokeWidth={1.3}
                        />
                        <line x1={inverterX + 17} y1={164} x2={inverterX + 29} y2={164} stroke="#D97706" strokeWidth={1.8} />
                        <line x1={inverterX + 17} y1={169} x2={inverterX + 29} y2={169} stroke="#D97706" strokeWidth={1.5} strokeDasharray="3 2" />
                        <path
                          d={`M ${inverterX + 34} 186 Q ${inverterX + 38} 180 ${inverterX + 42} 186 T ${inverterX + 50} 186`}
                          fill="none"
                          stroke="#0284C7"
                          strokeWidth={1.8}
                        />

                        <text
                          x={inverterX + 62}
                          y={167}
                          fill="#0F172A"
                          fontSize={11}
                          fontWeight={800}
                          fontFamily={FONT_SANS}
                        >
                          INVERTER
                        </text>
                        <text
                          x={inverterX + 62}
                          y={182}
                          fill="#475569"
                          fontSize={9.5}
                          fontWeight={700}
                          fontFamily={FONT_SANS}
                        >
                          {totalInvKw.toFixed(1)} kW ({inverter.phase}P)
                        </text>
                        <text
                          x={inverterX + 62}
                          y={196}
                          fill="#B45309"
                          fontSize={9}
                          fontWeight={700}
                          fontFamily={FONT_SANS}
                        >
                          {totalMppts} MPPT | {inverterCount} Unit
                        </text>

                        <text
                          x={inverterX + 12}
                          y={217}
                          fill="#0F172A"
                          fontSize={9.5}
                          fontWeight={700}
                          fontFamily={FONT_SANS}
                        >
                          {truncateText(`${inverter.brand} ${inverter.model}`, hasScc ? 19 : 23)}
                        </text>
                        <text
                          x={inverterX + 12}
                          y={233}
                          fill="#475569"
                          fontSize={9}
                          fontWeight={600}
                          fontFamily={FONT_SANS}
                        >
                          Rasio Inv/PV: {invToPvRatio.toFixed(2)}x | ILR {electricalSummary.ilrRatio.toFixed(2)}
                        </text>
                        <text
                          x={inverterX + 12}
                          y={248}
                          fill="#475569"
                          fontSize={8.5}
                          fontWeight={600}
                          fontFamily={FONT_SANS}
                        >
                          MPPT: {inverter.mpptMinVoltageV}-{inverter.mpptMaxVoltageV}V (Max {inverter.maxDcVoltageV}V)
                        </text>

                        {topology === 'ON_GRID' ? (
                          <g>
                            <rect
                              x={inverterX + 12}
                              y={260}
                              width={inverterW - 24}
                              height={22}
                              rx={3}
                              fill="#E0F2FE"
                              stroke="#0284C7"
                              strokeWidth={1}
                            />
                            <text
                              x={inverterX + inverterW / 2}
                              y={275}
                              textAnchor="middle"
                              fill="#0369A1"
                              fontSize={9}
                              fontWeight={700}
                              fontFamily={FONT_SANS}
                            >
                              Anti-Islanding IEC 62116
                            </text>
                          </g>
                        ) : (
                          <g>
                            <rect
                              x={inverterX + 12}
                              y={260}
                              width={inverterW - 24}
                              height={22}
                              rx={3}
                              fill="#ECFDF5"
                              stroke="#059669"
                              strokeWidth={1}
                            />
                            <text
                              x={inverterX + inverterW / 2}
                              y={275}
                              textAnchor="middle"
                              fill="#047857"
                              fontSize={9}
                              fontWeight={700}
                              fontFamily={FONT_SANS}
                            >
                              {topology === 'HYBRID'
                                ? 'Grid + Backup + BMS'
                                : 'Pure Sine Off-Grid'}
                            </text>
                          </g>
                        )}
                      </g>

                      {/* ZONA 4: BATERAI + BMS */}
                      {hasBattery && battery && (
                        <g>
                          <line x1={inverterX + 44} y1={296} x2={inverterX + 44} y2={350} stroke="#DC2626" strokeWidth={2.3} />
                          <line x1={inverterX + 74} y1={296} x2={inverterX + 74} y2={350} stroke="#1E293B" strokeWidth={2.3} />
                          <g transform={`translate(${inverterX + 44}, 362) rotate(90)`}>
                            <BreakerSymbol x={0} y={0} closed={breakersClosed.battery_breaker} color="#059669" />
                          </g>
                          <g transform={`translate(${inverterX + 74}, 362) rotate(90)`}>
                            <BreakerSymbol x={0} y={0} closed={breakersClosed.battery_breaker} color="#1E293B" />
                          </g>
                          <text
                            x={inverterX + 28}
                            y={366}
                            textAnchor="end"
                            fill="#047857"
                            fontSize={9}
                            fontWeight={700}
                            fontFamily={FONT_SANS}
                          >
                            Batt Brk
                          </text>
                          <line x1={inverterX + 44} y1={374} x2={inverterX + 44} y2={402} stroke="#DC2626" strokeWidth={2.3} />
                          <line x1={inverterX + 74} y1={374} x2={inverterX + 74} y2={402} stroke="#1E293B" strokeWidth={2.3} />

                          <line
                            x1={inverterX + 126}
                            y1={296}
                            x2={inverterX + 126}
                            y2={402}
                            stroke="#0D9488"
                            strokeWidth={1.9}
                            strokeDasharray="4 3"
                          />
                          <text
                            x={inverterX + 134}
                            y={352}
                            fill="#0F766E"
                            fontSize={9}
                            fontWeight={800}
                            fontFamily={FONT_SANS}
                          >
                            BMS CAN-Bus
                          </text>

                          <rect
                            x={inverterX - 10}
                            y={402}
                            width={204}
                            height={90}
                            rx={6}
                            fill="#ECFDF5"
                            stroke="#059669"
                            strokeWidth={1.8}
                          />
                          <line x1={inverterX + 12} y1={422} x2={inverterX + 12} y2={446} stroke="#059669" strokeWidth={2.2} />
                          <line x1={inverterX + 18} y1={428} x2={inverterX + 18} y2={440} stroke="#0F172A" strokeWidth={3.2} />
                          <line x1={inverterX + 24} y1={422} x2={inverterX + 24} y2={446} stroke="#059669" strokeWidth={2.2} />
                          <line x1={inverterX + 30} y1={428} x2={inverterX + 30} y2={440} stroke="#0F172A" strokeWidth={3.2} />

                          <text
                            x={inverterX + 42}
                            y={424}
                            fill="#065F46"
                            fontSize={10.5}
                            fontWeight={800}
                            fontFamily={FONT_SANS}
                          >
                            BANK BATERAI ({batteryUnitCount}x)
                          </text>
                          <text
                            x={inverterX + 42}
                            y={440}
                            fill="#0F172A"
                            fontSize={9.5}
                            fontWeight={700}
                            fontFamily={FONT_SANS}
                          >
                            {electricalSummary.totalBatteryKwh.toFixed(2)} kWh ({battery.nominalVoltageV}V)
                          </text>
                          <text
                            x={inverterX + 10}
                            y={463}
                            fill="#334155"
                            fontSize={9}
                            fontWeight={600}
                            fontFamily={FONT_SANS}
                          >
                            {truncateText(`${battery.brand} ${battery.model}`, 26)}
                          </text>
                          <text
                            x={inverterX + 10}
                            y={479}
                            fill="#047857"
                            fontSize={9}
                            fontWeight={600}
                            fontFamily={FONT_SANS}
                          >
                            {battery.chemistry === 'VRLA_GEL' ? 'VRLA Gel' : 'LiFePO4'} | DoD {(battery.dod * 100).toFixed(0)}%
                          </text>
                        </g>
                      )}

                      {/* ZONA 5: PANEL AC (MDP) */}
                      <line
                        x1={inverterX + inverterW}
                        y1={218}
                        x2={acPanelX}
                        y2={218}
                        stroke="#0284C7"
                        strokeWidth={2.8}
                        markerEnd="url(#arrow-flow)"
                      />
                      <text
                        x={(inverterX + inverterW + acPanelX) / 2}
                        y={202}
                        textAnchor="middle"
                        fill="#0369A1"
                        fontSize={8.5}
                        fontWeight={800}
                        fontFamily={FONT_SANS}
                      >
                        AC {inverter.phase === 3 ? '3P 380V' : '1P 220V'}
                      </text>
                      <text
                        x={(inverterX + inverterW + acPanelX) / 2}
                        y={234}
                        textAnchor="middle"
                        fill="#475569"
                        fontSize={8.5}
                        fontWeight={600}
                        fontFamily={FONT_SANS}
                      >
                        NYY {acCableSizeMm2}mm2
                      </text>
                      <text
                        x={(inverterX + inverterW + acPanelX) / 2}
                        y={246}
                        textAnchor="middle"
                        fill="#64748B"
                        fontSize={8.5}
                        fontWeight={600}
                        fontFamily={FONT_SANS}
                      >
                        L={acCableLengthM}m
                      </text>

                      <rect
                        x={acPanelX}
                        y={104}
                        width={acPanelW}
                        height={264}
                        rx={6}
                        fill="#F0F9FF"
                        fillOpacity={0.65}
                        stroke="#0284C7"
                        strokeWidth={1.6}
                        strokeDasharray="6 3"
                      />
                      <text
                        x={acPanelX + 12}
                        y={124}
                        fill="#0369A1"
                        fontSize={11.5}
                        fontWeight={800}
                        fontFamily={FONT_SANS}
                      >
                        PANEL AC (MDP)
                      </text>
                      <text
                        x={acPanelX + 12}
                        y={139}
                        fill="#475569"
                        fontSize={9}
                        fontWeight={600}
                        fontFamily={FONT_SANS}
                      >
                        Drop AC {electricalSummary.acVoltageDropPct.toFixed(2)}%
                      </text>

                      <line x1={acPanelX} y1={218} x2={acPanelX + 26} y2={218} stroke="#0284C7" strokeWidth={2.5} />
                      <BreakerSymbol
                        x={acPanelX + 38}
                        y={218}
                        closed={breakersClosed.ac_mccb_main}
                        color="#0284C7"
                      />
                      <text
                        x={acPanelX + 38}
                        y={191}
                        textAnchor="middle"
                        fill="#0F172A"
                        fontSize={9}
                        fontWeight={700}
                        fontFamily={FONT_SANS}
                      >
                        {inverter.phase === 3 ? 'MCCB 3P' : 'MCB 2P'}
                      </text>
                      <line x1={acPanelX + 50} y1={218} x2={acPanelX + 178} y2={218} stroke="#0284C7" strokeWidth={2.5} />

                      <line x1={acPanelX + 86} y1={218} x2={acPanelX + 86} y2={290} stroke="#0284C7" strokeWidth={1.5} />
                      <SpdSymbol x={acPanelX + 86} y={312} label="SPD AC" subLabel="Type 2" />

                      <line x1={acPanelX + 132} y1={218} x2={acPanelX + 132} y2={162} stroke="#0284C7" strokeWidth={2.3} />
                      <line
                        x1={acPanelX + 132}
                        y1={162}
                        x2={loadBoxX}
                        y2={162}
                        stroke="#0284C7"
                        strokeWidth={2.3}
                        markerEnd="url(#arrow-flow)"
                      />

                      <line x1={acPanelX + 132} y1={218} x2={acPanelX + 132} y2={266} stroke="#8B5CF6" strokeWidth={2.3} />
                      <rect
                        x={acPanelX + 114}
                        y={242}
                        width={54}
                        height={38}
                        rx={3}
                        fill="#FFFFFF"
                        stroke="#7C3AED"
                        strokeWidth={1.6}
                      />
                      <text
                        x={acPanelX + 141}
                        y={258}
                        textAnchor="middle"
                        fill="#6D28D9"
                        fontSize={9.5}
                        fontWeight={800}
                        fontFamily={FONT_SANS}
                      >
                        kWh
                      </text>
                      <text
                        x={acPanelX + 141}
                        y={272}
                        textAnchor="middle"
                        fill="#475569"
                        fontSize={8}
                        fontWeight={700}
                        fontFamily={FONT_SANS}
                      >
                        {topology === 'OFF_GRID' ? 'METER' : 'EXIM/CT'}
                      </text>
                      <circle cx={acPanelX + 182} cy={262} r={6} fill="none" stroke="#7C3AED" strokeWidth={1.6} />
                      <line x1={acPanelX + 168} y1={262} x2={loadBoxX} y2={262} stroke="#7C3AED" strokeWidth={2.3} />

                      {includeMonitoring && (
                        <g>
                          <line
                            x1={acPanelX + 140}
                            y1={104}
                            x2={acPanelX + 140}
                            y2={88}
                            stroke="#0D9488"
                            strokeWidth={1.5}
                            strokeDasharray="3 2"
                          />
                          <rect
                            x={acPanelX + 4}
                            y={66}
                            width={196}
                            height={24}
                            rx={4}
                            fill="#F0FDFA"
                            stroke="#0D9488"
                            strokeWidth={1.2}
                          />
                          <text
                            x={acPanelX + 102}
                            y={82}
                            textAnchor="middle"
                            fill="#0F766E"
                            fontSize={9}
                            fontWeight={700}
                            fontFamily={FONT_SANS}
                          >
                            {isUtilityScale
                              ? 'Logger + Smart Meter + Pyranometer'
                              : 'Monitoring Logger + Smart Meter'}
                          </text>
                        </g>
                      )}

                      {/* ZONA 6: BEBAN BANGUNAN & GRID PLN */}
                      <rect
                        x={loadBoxX}
                        y={124}
                        width={loadBoxW}
                        height={76}
                        rx={6}
                        fill="#FFFFFF"
                        stroke="#0284C7"
                        strokeWidth={1.8}
                      />
                      <text
                        x={loadCenterX}
                        y={145}
                        textAnchor="middle"
                        fill="#0369A1"
                        fontSize={10.5}
                        fontWeight={800}
                        fontFamily={FONT_SANS}
                      >
                        BEBAN AC
                      </text>
                      <text
                        x={loadCenterX}
                        y={163}
                        textAnchor="middle"
                        fill="#0F172A"
                        fontSize={9.5}
                        fontWeight={700}
                        fontFamily={FONT_SANS}
                      >
                        Puncak {formatPowerW(electricalSummary.loadSummary.peakLoadW)}
                      </text>
                      <text
                        x={loadCenterX}
                        y={180}
                        textAnchor="middle"
                        fill="#475569"
                        fontSize={9}
                        fontWeight={600}
                        fontFamily={FONT_SANS}
                      >
                        {(electricalSummary.loadSummary.totalDailyEnergyWh / 1000).toFixed(1)} kWh/hari
                      </text>

                      <rect
                        x={loadBoxX}
                        y={224}
                        width={loadBoxW}
                        height={78}
                        rx={6}
                        fill={topology === 'OFF_GRID' ? '#F8FAFC' : '#F5F3FF'}
                        stroke={topology === 'OFF_GRID' ? '#94A3B8' : '#7C3AED'}
                        strokeWidth={1.8}
                        strokeDasharray={topology === 'OFF_GRID' ? '4 3' : undefined}
                      />
                      <text
                        x={loadCenterX}
                        y={248}
                        textAnchor="middle"
                        fill={topology === 'OFF_GRID' ? '#475569' : '#6D28D9'}
                        fontSize={10.5}
                        fontWeight={800}
                        fontFamily={FONT_SANS}
                      >
                        {topology === 'OFF_GRID' ? 'ISOLATED LOAD' : 'GRID PLN'}
                      </text>
                      <text
                        x={loadCenterX}
                        y={265}
                        textAnchor="middle"
                        fill="#0F172A"
                        fontSize={9}
                        fontWeight={700}
                        fontFamily={FONT_SANS}
                      >
                        {topology === 'OFF_GRID'
                          ? 'Mandiri Tanpa PLN'
                          : inverter.phase === 3
                            ? '380V 3-Fasa 50Hz'
                            : '220V 1-Fasa 50Hz'}
                      </text>
                      <text
                        x={loadCenterX}
                        y={282}
                        textAnchor="middle"
                        fill="#475569"
                        fontSize={8.5}
                        fontWeight={600}
                        fontFamily={FONT_SANS}
                      >
                        {topology === 'ON_GRID'
                          ? 'Ekspor / Zero-Export'
                          : topology === 'HYBRID'
                            ? 'Backup + Sinkron PLN'
                            : '100% Off-Grid'}
                      </text>

                      {/* ZONA 7: JALUR PE HIJAU-KUNING & EARTH PIT */}
                      <PeLine x1={128} y1={416} x2={128} y2={536} />
                      <text x={136} y={482} fill="#15803D" fontSize={9.5} fontWeight={700} fontFamily={FONT_SANS}>
                        PE Frame PV
                      </text>

                      <PeLine x1={383} y1={330} x2={383} y2={536} />
                      <text x={391} y={482} fill="#15803D" fontSize={9.5} fontWeight={700} fontFamily={FONT_SANS}>
                        PE Combiner/SPD
                      </text>

                      {hasBattery ? (
                        <>
                          <PeLine x1={inverterX + 10} y1={296} x2={inverterX + 10} y2={314} />
                          <PeLine x1={inverterX + 10} y1={314} x2={inverterX - 24} y2={314} />
                          <PeLine x1={inverterX - 24} y1={314} x2={inverterX - 24} y2={536} />
                          <text
                            x={inverterX - 30}
                            y={512}
                            textAnchor="end"
                            fill="#15803D"
                            fontSize={9.5}
                            fontWeight={700}
                            fontFamily={FONT_SANS}
                          >
                            PE Inverter
                          </text>
                        </>
                      ) : (
                        <>
                          <PeLine x1={inverterX + 12} y1={296} x2={inverterX + 12} y2={536} />
                          <text
                            x={inverterX - 4}
                            y={512}
                            textAnchor="end"
                            fill="#15803D"
                            fontSize={9.5}
                            fontWeight={700}
                            fontFamily={FONT_SANS}
                          >
                            PE Inverter
                          </text>
                        </>
                      )}

                      {hasBattery && (
                        <>
                          <PeLine x1={inverterX + 168} y1={492} x2={inverterX + 168} y2={536} />
                          <text
                            x={inverterX + 176}
                            y={516}
                            fill="#15803D"
                            fontSize={9.5}
                            fontWeight={700}
                            fontFamily={FONT_SANS}
                          >
                            PE Baterai
                          </text>
                        </>
                      )}

                      <PeLine x1={acPanelX + 86} y1={330} x2={acPanelX + 86} y2={536} />
                      <text x={acPanelX + 94} y={482} fill="#15803D" fontSize={9.5} fontWeight={700} fontFamily={FONT_SANS}>
                        PE Panel AC/SPD
                      </text>

                      <PeLine x1={128} y1={536} x2={acPanelX + 86} y2={536} strokeWidth={3.5} />
                      <text x={250} y={525} fill="#15803D" fontSize={9.5} fontWeight={800} fontFamily={FONT_SANS}>
                        BUSBAR EQUIPOTENTIAL BONDING (PE HIJAU-KUNING BC/NYAF 16 mm2)
                      </text>

                      <PeLine x1={480} y1={536} x2={480} y2={578} strokeWidth={3} />
                      <rect
                        x={444}
                        y={570}
                        width={72}
                        height={58}
                        rx={4}
                        fill="#F0FDF4"
                        stroke="#16A34A"
                        strokeWidth={1.6}
                      />
                      <line x1={458} y1={584} x2={502} y2={584} stroke="#15803D" strokeWidth={2.5} />
                      <line x1={466} y1={593} x2={494} y2={593} stroke="#15803D" strokeWidth={2.5} />
                      <line x1={474} y1={602} x2={486} y2={602} stroke="#15803D" strokeWidth={2.5} />
                      <text
                        x={480}
                        y={620}
                        textAnchor="middle"
                        fill="#15803D"
                        fontSize={9}
                        fontWeight={800}
                        fontFamily={FONT_SANS}
                      >
                        &lt;= 5 Ohm
                      </text>
                      <text
                        x={480}
                        y={644}
                        textAnchor="middle"
                        fill="#0F172A"
                        fontSize={10}
                        fontWeight={700}
                        fontFamily={FONT_SANS}
                      >
                        Earth Pit &amp; Ground Rod Tembaga (PUIL)
                      </text>

                      <SldTitleBlock
                        subtitle="SINGLE LINE DIAGRAM INSTALASI"
                        scenarioName={scenarioPreset.name}
                        installedPvKwp={electricalSummary.installedPvKwp}
                        totalPanels={electricalSummary.totalPanels}
                        totalBatteryKwh={electricalSummary.totalBatteryKwh}
                        topologyLabel={topologyLabel}
                        phase={inverter.phase}
                        dateLabel={dateLabel}
                        auditStatus={electricalSummary.auditStatus}
                      />
                    </g>
                  )}
                </svg>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
