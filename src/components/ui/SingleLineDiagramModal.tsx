import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, FileCode2, Image as ImageIcon, X } from 'lucide-react';
import { SCENARIO_PRESETS } from '@/data/scenarios';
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

const SVG_WIDTH = 1200;
const SVG_HEIGHT = 720;
const FONT_SANS = "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif";
const FONT_MONO = "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace";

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
  strokeWidth = 2.5,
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
        points="-5,-3.5 -1,0 -5,3.5"
        fill="none"
        stroke={color}
        strokeWidth={1.6}
      />
      <polyline
        points="2,-3.5 6,0 2,3.5"
        fill="none"
        stroke={color}
        strokeWidth={1.6}
      />
    </g>
  );
}

/** Simbol IEC Sekring gPV */
function FuseSymbol({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <rect
        x={-11}
        y={-4.5}
        width={22}
        height={9}
        rx={1}
        fill="#FFFFFF"
        stroke={color}
        strokeWidth={1.5}
      />
      <line x1={-11} y1={0} x2={11} y2={0} stroke={color} strokeWidth={1.2} />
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
      <circle cx={-12} cy={0} r={2.3} fill="#FFFFFF" stroke={color} strokeWidth={1.5} />
      <circle cx={12} cy={0} r={2.3} fill="#FFFFFF" stroke={color} strokeWidth={1.5} />
      {closed ? (
        <line x1={-10} y1={0} x2={10} y2={0} stroke={color} strokeWidth={2.2} />
      ) : (
        <line x1={-10} y1={0} x2={8} y2={-9} stroke="#DC2626" strokeWidth={2.2} />
      )}
      <line
        x1={0}
        y1={closed ? -2 : -7}
        x2={0}
        y2={-11}
        stroke={closed ? color : '#DC2626'}
        strokeWidth={1.2}
      />
      <line
        x1={-4}
        y1={-11}
        x2={4}
        y2={-11}
        stroke={closed ? color : '#DC2626'}
        strokeWidth={1.4}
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
        strokeWidth={1.5}
      />
      <line x1={0} y1={-12} x2={0} y2={4} stroke="#DC2626" strokeWidth={1.6} />
      <polygon points="-4,2 4,2 0,9" fill="#DC2626" />
      <line x1={-7} y1={12} x2={7} y2={12} stroke="#16A34A" strokeWidth={1.5} />
      <text
        x={22}
        y={-3}
        fill="#0F172A"
        fontSize={9}
        fontWeight={700}
        fontFamily={FONT_MONO}
      >
        {label}
      </text>
      <text
        x={22}
        y={9}
        fill="#475569"
        fontSize={8}
        fontFamily={FONT_MONO}
      >
        {subLabel}
      </text>
    </g>
  );
}

export function SingleLineDiagramModal({
  open,
  onClose,
}: SingleLineDiagramModalProps) {
  const svgRef = useRef<SVGSVGElement>(null);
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

  const scenarioPreset = SCENARIO_PRESETS[scenarioId] ?? SCENARIO_PRESETS.SCEN_HOUSE;
  const isDetailedStrings = stringsInParallel <= 4;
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

  const fileBase = `SLD_${sanitizeFilenamePart(scenarioId)}_${electricalSummary.installedPvKwp.toFixed(2)}kWp`;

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

  const handleDownloadSvg = () => {
    const source = serializeSvgString();
    if (!source) return;
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${fileBase}.svg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setExportNotice(`SVG diunduh: ${fileBase}.svg`);
    window.setTimeout(() => setExportNotice(null), 3000);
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
      const scale = 2;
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
          setExportNotice(`PNG 2x diunduh: ${fileBase}.png`);
          window.setTimeout(() => setExportNotice(null), 3000);
        }, 'image/png');
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setExportNotice('Gagal mengekspor PNG. Coba unduh SVG.');
    };
    img.src = url;
  };

  const stringYPositions = useMemo(() => {
    const count = Math.min(4, Math.max(1, stringsInParallel));
    if (count === 1) return [215];
    if (count === 2) return [155, 275];
    if (count === 3) return [132, 215, 298];
    return [118, 182, 248, 312];
  }, [stringsInParallel]);

  const inverterX = hasScc ? 642 : 558;
  const inverterW = hasScc ? 148 : 170;
  const acPanelX = hasScc ? 838 : 802;
  const acPanelW = 192;
  const loadGap = hasScc ? 20 : 26;
  const loadBoxX = acPanelX + acPanelW + loadGap;
  const loadBoxW = hasScc ? 124 : 136;
  const loadCenterX = loadBoxX + loadBoxW / 2;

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
            {/* Header Modal */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-bold tracking-tight text-[#111113] sm:text-base dark:text-[#FAFAFA]">
                    Single Line Diagram (SLD) IEC 60617 &amp; PUIL
                  </h2>
                  <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#D97706] dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                    {isDetailedStrings
                      ? `Mode Detail (${stringsInParallel} String)`
                      : `Mode Grup IEC (${stringsInParallel} String)`}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">
                  {scenarioPreset.name} | {topologyLabel} {inverter.phase}-Fasa |{' '}
                  {electricalSummary.installedPvKwp.toFixed(2)} kWp |{' '}
                  {electricalSummary.totalPanels} Panel ({electricalSummary.panelsPerString}S x{' '}
                  {stringsInParallel}P)
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {exportNotice && (
                  <span className="rounded-md border border-emerald-300 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-[#059669] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                    {exportNotice}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleDownloadSvg}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-2.5 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
                >
                  <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Unduh SVG</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-zinc-900 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                >
                  <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  <Download className="h-3 w-3" aria-hidden="true" />
                  <span>Unduh PNG</span>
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
                  aria-label={`Single Line Diagram ${scenarioPreset.name} ${topologyLabel}`}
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
                      markerWidth="5"
                      markerHeight="5"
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
                  <rect x={22} y={22} width={1156} height={36} fill="#F8FAFC" />
                  <line x1={22} y1={58} x2={1178} y2={58} stroke="#0F172A" strokeWidth={1.2} />
                  <text
                    x={36}
                    y={44}
                    fill="#0F172A"
                    fontSize={12.5}
                    fontWeight={800}
                    fontFamily={FONT_SANS}
                  >
                    SINGLE LINE DIAGRAM (SLD) INSTALASI PLTS {topologyLabel.toUpperCase()}
                  </text>
                  <text
                    x={1164}
                    y={44}
                    textAnchor="end"
                    fill="#475569"
                    fontSize={10}
                    fontWeight={600}
                    fontFamily={FONT_MONO}
                  >
                    {isDetailedStrings
                      ? `TATA LETAK OTOMATIS: <= 4 STRING (${stringsInParallel} STRING DETAIL)`
                      : `TATA LETAK OTOMATIS: > 4 STRING (NOTASI GRUP IEC)`}
                  </text>

                  {/* ======================================================== */}
                  {/* ZONA 1: PV ARRAY (<= 4 STRING DETAIL ATAU > 4 GRUP IEC)  */}
                  {/* ======================================================== */}
                  <rect
                    x={36}
                    y={76}
                    width={210}
                    height={335}
                    rx={6}
                    fill="#FFFBEB"
                    fillOpacity={0.5}
                    stroke="#D97706"
                    strokeWidth={1.3}
                    strokeDasharray="5 3"
                  />
                  <text
                    x={48}
                    y={95}
                    fill="#B45309"
                    fontSize={10.5}
                    fontWeight={800}
                    fontFamily={FONT_SANS}
                  >
                    ARRAY PANEL SURYA (PV)
                  </text>
                  <text
                    x={48}
                    y={109}
                    fill="#475569"
                    fontSize={8.5}
                    fontFamily={FONT_MONO}
                  >
                    {truncateText(`${pvModule.brand} ${pvModule.model}`, 25)} ({pvModule.pmaxW}Wp)
                  </text>

                  {isDetailedStrings ? (
                    /* MODE A: <= 4 STRING (Gambar setiap string lengkap +, -, MC4, Dual Fuse) */
                    <g>
                      {stringYPositions.map((sy, idx) => (
                        <g key={idx}>
                          {/* Simbol modul PV IEC 60617 */}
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
                          <line x1={48} y1={sy + 18} x2={96} y2={sy - 18} stroke="#D97706" strokeWidth={1.4} />
                          <text
                            x={104}
                            y={sy - 14}
                            fill="#0F172A"
                            fontSize={9}
                            fontWeight={700}
                            fontFamily={FONT_MONO}
                          >
                            String {idx + 1}
                          </text>
                          <text
                            x={104}
                            y={sy + 26}
                            fill="#475569"
                            fontSize={8}
                            fontFamily={FONT_MONO}
                          >
                            {electricalSummary.panelsPerString}S | Voc {electricalSummary.vocColdV.toFixed(0)}V
                          </text>

                          {/* Kutub Positif (+) merah/oranye + MC4 */}
                          <line x1={96} y1={sy - 8} x2={224} y2={sy - 8} stroke="#DC2626" strokeWidth={1.9} />
                          <text x={182} y={sy - 12} fill="#DC2626" fontSize={9.5} fontWeight={800} fontFamily={FONT_MONO}>
                            +
                          </text>
                          <Mc4Symbol x={232} y={sy - 8} color="#DC2626" />
                          <line x1={239} y1={sy - 8} x2={290} y2={sy - 8} stroke="#DC2626" strokeWidth={1.9} />

                          {/* Kutub Negatif (-) hitam + MC4 */}
                          <line x1={96} y1={sy + 9} x2={224} y2={sy + 9} stroke="#1E293B" strokeWidth={1.9} />
                          <text x={182} y={sy + 20} fill="#1E293B" fontSize={9.5} fontWeight={800} fontFamily={FONT_MONO}>
                            -
                          </text>
                          <Mc4Symbol x={232} y={sy + 9} color="#1E293B" />
                          <line x1={239} y1={sy + 9} x2={290} y2={sy + 9} stroke="#1E293B" strokeWidth={1.9} />

                          {/* Sambungan ke Fuse kutub + dan - di Combiner */}
                          <FuseSymbol x={304} y={sy - 8} color="#DC2626" />
                          <FuseSymbol x={304} y={sy + 9} color="#1E293B" />
                          <line x1={315} y1={sy - 8} x2={342} y2={sy - 8} stroke="#DC2626" strokeWidth={1.8} />
                          <line x1={315} y1={sy + 9} x2={352} y2={sy + 9} stroke="#1E293B" strokeWidth={1.8} />
                        </g>
                      ))}
                      {/* Bus vertikal pengumpul + dan - dalam Combiner */}
                      <line
                        x1={342}
                        y1={stringYPositions[0] - 8}
                        x2={342}
                        y2={Math.max(205, stringYPositions[stringYPositions.length - 1] - 8)}
                        stroke="#DC2626"
                        strokeWidth={2.2}
                      />
                      <line
                        x1={352}
                        y1={stringYPositions[0] + 9}
                        x2={352}
                        y2={Math.max(235, stringYPositions[stringYPositions.length - 1] + 9)}
                        stroke="#1E293B"
                        strokeWidth={2.2}
                      />
                      <text
                        x={286}
                        y={376}
                        textAnchor="start"
                        fill="#475569"
                        fontSize={8}
                        fontFamily={FONT_MONO}
                      >
                        Fuse gPV +/- ({stringsInParallel * 2} pcs)
                      </text>
                      <text
                        x={224}
                        y={376}
                        textAnchor="middle"
                        fill="#475569"
                        fontSize={8}
                        fontFamily={FONT_MONO}
                      >
                        MC4
                      </text>
                    </g>
                  ) : (
                    /* MODE B: > 4 STRING (Notasi Grup Ekivalen Standar IEC) */
                    <g>
                      {/* Simbol String 1 & String N ber-notasi grup */}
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
                      <line x1={48} y1={177} x2={102} y2={135} stroke="#D97706" strokeWidth={1.5} />
                      <text x={110} y={152} fill="#0F172A" fontSize={9.5} fontWeight={700} fontFamily={FONT_MONO}>
                        String 1
                      </text>
                      <text x={110} y={165} fill="#475569" fontSize={8} fontFamily={FONT_MONO}>
                        ({electricalSummary.panelsPerString} Seri)
                      </text>

                      {/* Titik-titik ekivalen IEC */}
                      <circle cx={75} cy={196} r={2} fill="#64748B" />
                      <circle cx={75} cy={206} r={2} fill="#64748B" />
                      <circle cx={75} cy={216} r={2} fill="#64748B" />
                      <text x={88} y={222} fill="#64748B" fontSize={8.5} fontWeight={700} fontFamily={FONT_MONO}>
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
                      <line x1={48} y1={274} x2={102} y2={232} stroke="#D97706" strokeWidth={1.5} />
                      <text x={110} y={250} fill="#0F172A" fontSize={9.5} fontWeight={700} fontFamily={FONT_MONO}>
                        String {stringsInParallel}
                      </text>
                      <text x={110} y={263} fill="#475569" fontSize={8} fontFamily={FONT_MONO}>
                        ({electricalSummary.panelsPerString} Seri)
                      </text>

                      {/* Label Teknis Lengkap Grup IEC */}
                      <rect
                        x={46}
                        y={290}
                        width={190}
                        height={92}
                        rx={4}
                        fill="#FFFFFF"
                        stroke="#CBD5E1"
                        strokeWidth={1}
                      />
                      <text x={54} y={306} fill="#0F172A" fontSize={8.5} fontWeight={700} fontFamily={FONT_MONO}>
                        {stringsInParallel} String x {electricalSummary.panelsPerString} Seri ({electricalSummary.totalPanels} Modul)
                      </text>
                      <text x={54} y={321} fill="#334155" fontSize={8} fontFamily={FONT_MONO}>
                        Voc dingin: {electricalSummary.vocColdV.toFixed(1)} V
                      </text>
                      <text x={54} y={335} fill="#334155" fontSize={8} fontFamily={FONT_MONO}>
                        Isc total: {electricalSummary.iscTotalA.toFixed(1)} A
                      </text>
                      <text x={54} y={349} fill="#334155" fontSize={8} fontFamily={FONT_MONO}>
                        Combiner Box: {inverterCount} Unit
                      </text>
                      <text x={54} y={363} fill="#0284C7" fontSize={8} fontWeight={700} fontFamily={FONT_MONO}>
                        MPPT: {stringsPerMppt} Str/MPPT ({totalMppts} MPPT)
                      </text>

                      {/* Bus Grup + dan - dengan notasi jumlah konduktor + MC4 + Dual Fuse */}
                      <line x1={174} y1={202} x2={224} y2={202} stroke="#DC2626" strokeWidth={2.4} />
                      <line x1={188} y1={196} x2={195} y2={208} stroke="#DC2626" strokeWidth={1.5} />
                      <text x={197} y={195} fill="#DC2626" fontSize={8.5} fontWeight={800} fontFamily={FONT_MONO}>
                        +{stringsInParallel}
                      </text>
                      <Mc4Symbol x={232} y={202} color="#DC2626" />
                      <line x1={239} y1={202} x2={290} y2={202} stroke="#DC2626" strokeWidth={2.4} />
                      <FuseSymbol x={304} y={202} color="#DC2626" />
                      <line x1={315} y1={202} x2={342} y2={202} stroke="#DC2626" strokeWidth={2.4} />

                      <line x1={174} y1={236} x2={224} y2={236} stroke="#1E293B" strokeWidth={2.4} />
                      <line x1={188} y1={230} x2={195} y2={242} stroke="#1E293B" strokeWidth={1.5} />
                      <text x={197} y={252} fill="#1E293B" fontSize={8.5} fontWeight={800} fontFamily={FONT_MONO}>
                        -{stringsInParallel}
                      </text>
                      <Mc4Symbol x={232} y={236} color="#1E293B" />
                      <line x1={239} y1={236} x2={290} y2={236} stroke="#1E293B" strokeWidth={2.4} />
                      <FuseSymbol x={304} y={236} color="#1E293B" />
                      <line x1={315} y1={236} x2={352} y2={236} stroke="#1E293B" strokeWidth={2.4} />

                      <text x={286} y={266} textAnchor="start" fill="#475569" fontSize={8} fontFamily={FONT_MONO}>
                        Fuse gPV {stringsInParallel}x2
                      </text>
                    </g>
                  )}

                  {/* ======================================================== */}
                  {/* ZONA 2: DC COMBINER BOX (Fuse, SPD DC Tipe 2, MCB DC)     */}
                  {/* ======================================================== */}
                  <rect
                    x={276}
                    y={76}
                    width={220}
                    height={335}
                    rx={6}
                    fill="#F8FAFC"
                    fillOpacity={0.75}
                    stroke="#0F172A"
                    strokeWidth={1.5}
                    strokeDasharray="6 3"
                  />
                  <text
                    x={288}
                    y={95}
                    fill="#0F172A"
                    fontSize={10.5}
                    fontWeight={800}
                    fontFamily={FONT_SANS}
                  >
                    DC COMBINER BOX IP65
                  </text>
                  <text
                    x={288}
                    y={109}
                    fill="#475569"
                    fontSize={8.5}
                    fontFamily={FONT_MONO}
                  >
                    {inverterCount} Unit | 1000V DC
                  </text>

                  {/* Rel busbar + (y=202) & - (y=236) menuju DC MCB */}
                  <line x1={342} y1={202} x2={426} y2={202} stroke="#DC2626" strokeWidth={2.2} />
                  <line x1={352} y1={236} x2={426} y2={236} stroke="#1E293B" strokeWidth={2.2} />

                  {/* SPD DC Tipe 2 */}
                  <line x1={376} y1={202} x2={376} y2={294} stroke="#DC2626" strokeWidth={1.3} />
                  <line x1={386} y1={236} x2={386} y2={294} stroke="#1E293B" strokeWidth={1.3} />
                  <SpdSymbol
                    x={381}
                    y={312}
                    label="SPD DC T2"
                    subLabel="40kA 1000V"
                  />

                  {/* MCB / Isolator DC 1.25x Isc */}
                  <BreakerSymbol
                    x={438}
                    y={202}
                    closed={breakersClosed.dc_mcb_main}
                    color="#DC2626"
                  />
                  <BreakerSymbol
                    x={438}
                    y={236}
                    closed={breakersClosed.dc_mcb_main}
                    color="#1E293B"
                  />
                  <line
                    x1={438}
                    y1={202}
                    x2={438}
                    y2={236}
                    stroke="#64748B"
                    strokeWidth={1}
                    strokeDasharray="2 2"
                  />
                  <text
                    x={438}
                    y={178}
                    textAnchor="middle"
                    fill="#0F172A"
                    fontSize={8.5}
                    fontWeight={700}
                    fontFamily={FONT_MONO}
                  >
                    MCB DC 2P
                  </text>
                  <text
                    x={438}
                    y={166}
                    textAnchor="middle"
                    fill="#D97706"
                    fontSize={8.5}
                    fontWeight={800}
                    fontFamily={FONT_MONO}
                  >
                    {dcMcbRatingA}A (1,25x)
                  </text>

                  {/* Garis DC keluar Combiner Box menuju SCC / Inverter */}
                  <line
                    x1={450}
                    y1={202}
                    x2={hasScc ? 522 : inverterX}
                    y2={202}
                    stroke="#DC2626"
                    strokeWidth={2.4}
                  />
                  <line
                    x1={450}
                    y1={236}
                    x2={hasScc ? 522 : inverterX}
                    y2={236}
                    stroke="#1E293B"
                    strokeWidth={2.4}
                  />
                  <text
                    x={hasScc ? 508 : 532}
                    y={192}
                    textAnchor="middle"
                    fill="#475569"
                    fontSize={8}
                    fontFamily={FONT_MONO}
                  >
                    PV1-F {dcCableSizeMm2}mm2
                  </text>
                  <text
                    x={hasScc ? 508 : 532}
                    y={252}
                    textAnchor="middle"
                    fill="#475569"
                    fontSize={8}
                    fontFamily={FONT_MONO}
                  >
                    L={dcCableLengthM}m ({electricalSummary.dcVoltageDropPct.toFixed(1)}%)
                  </text>

                  {/* ======================================================== */}
                  {/* ZONA 3: SCC (OFF-GRID BILA ADA) + INVERTER               */}
                  {/* ======================================================== */}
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
                        y={185}
                        textAnchor="middle"
                        fill="#0369A1"
                        fontSize={10}
                        fontWeight={800}
                        fontFamily={FONT_SANS}
                      >
                        SCC {scc.type}
                      </text>
                      <text
                        x={570}
                        y={200}
                        textAnchor="middle"
                        fill="#0F172A"
                        fontSize={8}
                        fontWeight={600}
                        fontFamily={FONT_MONO}
                      >
                        {scc.brand}
                      </text>
                      <text
                        x={570}
                        y={214}
                        textAnchor="middle"
                        fill="#475569"
                        fontSize={8}
                        fontFamily={FONT_MONO}
                      >
                        {scc.maxChargeCurrentA}A / {scc.maxPvVocV}V
                      </text>
                      <line
                        x1={618}
                        y1={202}
                        x2={inverterX}
                        y2={202}
                        stroke="#DC2626"
                        strokeWidth={2.2}
                      />
                      <line
                        x1={618}
                        y1={236}
                        x2={inverterX}
                        y2={236}
                        stroke="#1E293B"
                        strokeWidth={2.2}
                      />
                    </g>
                  )}

                  {/* BLOK INVERTER IEC 60617 */}
                  <g>
                    <rect
                      x={inverterX}
                      y={142}
                      width={inverterW}
                      height={152}
                      rx={6}
                      fill="#FFFFFF"
                      stroke="#0F172A"
                      strokeWidth={2}
                    />
                    {/* Simbol Kotak DC/AC IEC di sudut kiri atas Inverter */}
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
                    {/* Simbol DC (=) & AC (~) */}
                    <line
                      x1={inverterX + 17}
                      y1={164}
                      x2={inverterX + 29}
                      y2={164}
                      stroke="#D97706"
                      strokeWidth={1.8}
                    />
                    <line
                      x1={inverterX + 17}
                      y1={169}
                      x2={inverterX + 29}
                      y2={169}
                      stroke="#D97706"
                      strokeWidth={1.5}
                      strokeDasharray="3 2"
                    />
                    <path
                      d={`M ${inverterX + 34} 186 Q ${inverterX + 38} 180 ${inverterX + 42} 186 T ${inverterX + 50} 186`}
                      fill="none"
                      stroke="#0284C7"
                      strokeWidth={1.8}
                    />

                    <text
                      x={inverterX + 62}
                      y={168}
                      fill="#0F172A"
                      fontSize={10.5}
                      fontWeight={800}
                      fontFamily={FONT_SANS}
                    >
                      INVERTER
                    </text>
                    <text
                      x={inverterX + 62}
                      y={182}
                      fill="#475569"
                      fontSize={8.5}
                      fontWeight={700}
                      fontFamily={FONT_MONO}
                    >
                      {totalInvKw.toFixed(1)} kW ({inverter.phase}P)
                    </text>
                    <text
                      x={inverterX + 62}
                      y={195}
                      fill="#D97706"
                      fontSize={8}
                      fontWeight={700}
                      fontFamily={FONT_MONO}
                    >
                      {totalMppts} MPPT | {inverterCount} Unit
                    </text>

                    <text
                      x={inverterX + 12}
                      y={216}
                      fill="#0F172A"
                      fontSize={8.5}
                      fontWeight={700}
                      fontFamily={FONT_SANS}
                    >
                      {truncateText(`${inverter.brand} ${inverter.model}`, hasScc ? 21 : 25)}
                    </text>
                    <text
                      x={inverterX + 12}
                      y={231}
                      fill="#475569"
                      fontSize={8}
                      fontFamily={FONT_MONO}
                    >
                      Rasio Inv/PV: {invToPvRatio.toFixed(2)}x | ILR {electricalSummary.ilrRatio.toFixed(2)}
                    </text>
                    <text
                      x={inverterX + 12}
                      y={245}
                      fill="#475569"
                      fontSize={8}
                      fontFamily={FONT_MONO}
                    >
                      MPPT: {inverter.mpptMinVoltageV}-{inverter.mpptMaxVoltageV}V (Max {inverter.maxDcVoltageV}V)
                    </text>

                    {topology === 'ON_GRID' ? (
                      <g>
                        <rect
                          x={inverterX + 12}
                          y={256}
                          width={inverterW - 24}
                          height={22}
                          rx={3}
                          fill="#E0F2FE"
                          stroke="#0284C7"
                          strokeWidth={1}
                        />
                        <text
                          x={inverterX + inverterW / 2}
                          y={270}
                          textAnchor="middle"
                          fill="#0369A1"
                          fontSize={8}
                          fontWeight={700}
                          fontFamily={FONT_MONO}
                        >
                          Anti-Islanding IEC 62116
                        </text>
                      </g>
                    ) : (
                      <g>
                        <rect
                          x={inverterX + 12}
                          y={256}
                          width={inverterW - 24}
                          height={22}
                          rx={3}
                          fill="#ECFDF5"
                          stroke="#059669"
                          strokeWidth={1}
                        />
                        <text
                          x={inverterX + inverterW / 2}
                          y={270}
                          textAnchor="middle"
                          fill="#047857"
                          fontSize={8}
                          fontWeight={700}
                          fontFamily={FONT_MONO}
                        >
                          {topology === 'HYBRID'
                            ? 'Grid + Backup + BMS'
                            : 'Pure Sine Off-Grid'}
                        </text>
                      </g>
                    )}
                  </g>

                  {/* ======================================================== */}
                  {/* ZONA 4: JALUR BATERAI + BATTERY BREAKER + BMS CAN-BUS    */}
                  {/* ======================================================== */}
                  {hasBattery && battery && (
                    <g>
                      {/* Kabel DC Baterai (+/-) */}
                      <line
                        x1={inverterX + 44}
                        y1={294}
                        x2={inverterX + 44}
                        y2={350}
                        stroke="#DC2626"
                        strokeWidth={2.2}
                      />
                      <line
                        x1={inverterX + 74}
                        y1={294}
                        x2={inverterX + 74}
                        y2={350}
                        stroke="#1E293B"
                        strokeWidth={2.2}
                      />
                      {/* Battery Breaker (vertikal diputar 90 deg) */}
                      <g transform={`translate(${inverterX + 44}, 362) rotate(90)`}>
                        <BreakerSymbol
                          x={0}
                          y={0}
                          closed={breakersClosed.battery_breaker}
                          color="#059669"
                        />
                      </g>
                      <g transform={`translate(${inverterX + 74}, 362) rotate(90)`}>
                        <BreakerSymbol
                          x={0}
                          y={0}
                          closed={breakersClosed.battery_breaker}
                          color="#1E293B"
                        />
                      </g>
                      <text
                        x={inverterX + 28}
                        y={366}
                        textAnchor="end"
                        fill="#047857"
                        fontSize={8}
                        fontWeight={700}
                        fontFamily={FONT_MONO}
                      >
                        Batt Brk
                      </text>
                      <line
                        x1={inverterX + 44}
                        y1={374}
                        x2={inverterX + 44}
                        y2={402}
                        stroke="#DC2626"
                        strokeWidth={2.2}
                      />
                      <line
                        x1={inverterX + 74}
                        y1={374}
                        x2={inverterX + 74}
                        y2={402}
                        stroke="#1E293B"
                        strokeWidth={2.2}
                      />

                      {/* Garis komunikasi BMS CAN-Bus */}
                      <line
                        x1={inverterX + 126}
                        y1={294}
                        x2={inverterX + 126}
                        y2={402}
                        stroke="#0D9488"
                        strokeWidth={1.8}
                        strokeDasharray="4 3"
                      />
                      <text
                        x={inverterX + 134}
                        y={352}
                        fill="#0F766E"
                        fontSize={8}
                        fontWeight={800}
                        fontFamily={FONT_MONO}
                      >
                        BMS CAN-Bus
                      </text>

                      {/* Blok Bank Baterai + Simbol Sel IEC */}
                      <rect
                        x={inverterX - 10}
                        y={402}
                        width={200}
                        height={88}
                        rx={6}
                        fill="#ECFDF5"
                        stroke="#059669"
                        strokeWidth={1.8}
                      />
                      {/* Simbol sel baterai IEC (panjang + pendek) */}
                      <line x1={inverterX + 12} y1={422} x2={inverterX + 12} y2={446} stroke="#059669" strokeWidth={2.2} />
                      <line x1={inverterX + 18} y1={428} x2={inverterX + 18} y2={440} stroke="#0F172A" strokeWidth={3.2} />
                      <line x1={inverterX + 24} y1={422} x2={inverterX + 24} y2={446} stroke="#059669" strokeWidth={2.2} />
                      <line x1={inverterX + 30} y1={428} x2={inverterX + 30} y2={440} stroke="#0F172A" strokeWidth={3.2} />

                      <text
                        x={inverterX + 42}
                        y={424}
                        fill="#065F46"
                        fontSize={10}
                        fontWeight={800}
                        fontFamily={FONT_SANS}
                      >
                        BANK BATERAI ({batteryUnitCount} Unit)
                      </text>
                      <text
                        x={inverterX + 42}
                        y={439}
                        fill="#0F172A"
                        fontSize={8.5}
                        fontWeight={700}
                        fontFamily={FONT_MONO}
                      >
                        {electricalSummary.totalBatteryKwh.toFixed(2)} kWh ({battery.nominalVoltageV}V)
                      </text>
                      <text
                        x={inverterX + 10}
                        y={462}
                        fill="#334155"
                        fontSize={8}
                        fontFamily={FONT_SANS}
                      >
                        {truncateText(`${battery.brand} ${battery.model}`, 28)}
                      </text>
                      <text
                        x={inverterX + 10}
                        y={476}
                        fill="#047857"
                        fontSize={8}
                        fontFamily={FONT_MONO}
                      >
                        {battery.chemistry === 'VRLA_GEL' ? 'VRLA Gel' : 'LiFePO4'} | DoD {(battery.dod * 100).toFixed(0)}%
                      </text>
                    </g>
                  )}

                  {/* ======================================================== */}
                  {/* ZONA 5: PANEL AC (MCCB/MCB AC, SPD AC, kWh EXIM / CT)    */}
                  {/* ======================================================== */}
                  {/* Garis AC Inverter -> Panel AC */}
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
                    y={204}
                    textAnchor="middle"
                    fill="#0369A1"
                    fontSize={7.5}
                    fontWeight={700}
                    fontFamily={FONT_MONO}
                  >
                    AC {inverter.phase === 3 ? '3P 380V' : '1P 220V'}
                  </text>
                  <text
                    x={(inverterX + inverterW + acPanelX) / 2}
                    y={233}
                    textAnchor="middle"
                    fill="#475569"
                    fontSize={7.2}
                    fontFamily={FONT_MONO}
                  >
                    NYY {acCableSizeMm2}mm2
                  </text>
                  <text
                    x={(inverterX + inverterW + acPanelX) / 2}
                    y={243}
                    textAnchor="middle"
                    fill="#64748B"
                    fontSize={7}
                    fontFamily={FONT_MONO}
                  >
                    L={acCableLengthM}m
                  </text>

                  {/* Enclosure Panel AC */}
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
                    y={123}
                    fill="#0369A1"
                    fontSize={10.5}
                    fontWeight={800}
                    fontFamily={FONT_SANS}
                  >
                    PANEL AC (MDP)
                  </text>
                  <text
                    x={acPanelX + 12}
                    y={136}
                    fill="#475569"
                    fontSize={8}
                    fontFamily={FONT_MONO}
                  >
                    Drop AC {electricalSummary.acVoltageDropPct.toFixed(2)}%
                  </text>

                  {/* Bus AC masuk Panel */}
                  <line
                    x1={acPanelX}
                    y1={218}
                    x2={acPanelX + 26}
                    y2={218}
                    stroke="#0284C7"
                    strokeWidth={2.5}
                  />
                  {/* MCCB / MCB AC */}
                  <BreakerSymbol
                    x={acPanelX + 38}
                    y={218}
                    closed={breakersClosed.ac_mccb_main}
                    color="#0284C7"
                  />
                  <text
                    x={acPanelX + 38}
                    y={192}
                    textAnchor="middle"
                    fill="#0F172A"
                    fontSize={8.5}
                    fontWeight={700}
                    fontFamily={FONT_MONO}
                  >
                    {inverter.phase === 3 ? 'MCCB 3P' : 'MCB 2P'}
                  </text>
                  <line
                    x1={acPanelX + 50}
                    y1={218}
                    x2={acPanelX + 178}
                    y2={218}
                    stroke="#0284C7"
                    strokeWidth={2.5}
                  />

                  {/* SPD AC */}
                  <line
                    x1={acPanelX + 86}
                    y1={218}
                    x2={acPanelX + 86}
                    y2={290}
                    stroke="#0284C7"
                    strokeWidth={1.5}
                  />
                  <SpdSymbol
                    x={acPanelX + 86}
                    y={312}
                    label="SPD AC"
                    subLabel="Type 2"
                  />

                  {/* Cabang atas dalam Panel AC ke Beban */}
                  <line
                    x1={acPanelX + 132}
                    y1={218}
                    x2={acPanelX + 132}
                    y2={162}
                    stroke="#0284C7"
                    strokeWidth={2.2}
                  />
                  <line
                    x1={acPanelX + 132}
                    y1={162}
                    x2={loadBoxX}
                    y2={162}
                    stroke="#0284C7"
                    strokeWidth={2.2}
                    markerEnd="url(#arrow-flow)"
                  />

                  {/* Cabang bawah-kanan dalam Panel AC: kWh Meter Exim / CT */}
                  <line
                    x1={acPanelX + 132}
                    y1={218}
                    x2={acPanelX + 132}
                    y2={266}
                    stroke="#8B5CF6"
                    strokeWidth={2.2}
                  />
                  {/* Simbol kWh Meter IEC */}
                  <rect
                    x={acPanelX + 114}
                    y={242}
                    width={52}
                    height={38}
                    rx={3}
                    fill="#FFFFFF"
                    stroke="#7C3AED"
                    strokeWidth={1.6}
                  />
                  <text
                    x={acPanelX + 140}
                    y={258}
                    textAnchor="middle"
                    fill="#6D28D9"
                    fontSize={8.5}
                    fontWeight={800}
                    fontFamily={FONT_MONO}
                  >
                    kWh
                  </text>
                  <text
                    x={acPanelX + 140}
                    y={271}
                    textAnchor="middle"
                    fill="#475569"
                    fontSize={7}
                    fontFamily={FONT_MONO}
                  >
                    {topology === 'OFF_GRID' ? 'METER' : 'EXIM/CT'}
                  </text>
                  {/* Simbol CT ring */}
                  <circle
                    cx={acPanelX + 182}
                    cy={262}
                    r={6}
                    fill="none"
                    stroke="#7C3AED"
                    strokeWidth={1.5}
                  />
                  <line
                    x1={acPanelX + 166}
                    y1={262}
                    x2={loadBoxX}
                    y2={262}
                    stroke="#7C3AED"
                    strokeWidth={2.2}
                  />

                  {/* Paket Monitoring (bila aktif) */}
                  {includeMonitoring && (
                    <g>
                      <line
                        x1={acPanelX + 140}
                        y1={104}
                        x2={acPanelX + 140}
                        y2={84}
                        stroke="#0D9488"
                        strokeWidth={1.4}
                        strokeDasharray="3 2"
                      />
                      <rect
                        x={acPanelX + 10}
                        y={66}
                        width={185}
                        height={24}
                        rx={4}
                        fill="#F0FDFA"
                        stroke="#0D9488"
                        strokeWidth={1.2}
                      />
                      <text
                        x={acPanelX + 102}
                        y={81}
                        textAnchor="middle"
                        fill="#0F766E"
                        fontSize={8}
                        fontWeight={700}
                        fontFamily={FONT_MONO}
                      >
                        {isUtilityScale
                          ? 'Logger + Smart Meter + Pyranometer'
                          : 'Monitoring Logger + Smart Meter'}
                      </text>
                    </g>
                  )}

                  {/* ======================================================== */}
                  {/* ZONA 6: BEBAN BANGUNAN & GRID PLN                        */}
                  {/* ======================================================== */}
                  {/* Beban Bangunan */}
                  <rect
                    x={loadBoxX}
                    y={124}
                    width={loadBoxW}
                    height={74}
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
                    fontSize={10}
                    fontWeight={800}
                    fontFamily={FONT_SANS}
                  >
                    BEBAN AC
                  </text>
                  <text
                    x={loadCenterX}
                    y={162}
                    textAnchor="middle"
                    fill="#0F172A"
                    fontSize={8.5}
                    fontWeight={700}
                    fontFamily={FONT_MONO}
                  >
                    Puncak {formatPowerW(electricalSummary.loadSummary.peakLoadW)}
                  </text>
                  <text
                    x={loadCenterX}
                    y={178}
                    textAnchor="middle"
                    fill="#475569"
                    fontSize={8}
                    fontFamily={FONT_MONO}
                  >
                    {(electricalSummary.loadSummary.totalDailyEnergyWh / 1000).toFixed(1)} kWh/hari
                  </text>

                  {/* Grid PLN / Off-Grid Mandiri */}
                  <rect
                    x={loadBoxX}
                    y={224}
                    width={loadBoxW}
                    height={76}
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
                    fontSize={10}
                    fontWeight={800}
                    fontFamily={FONT_SANS}
                  >
                    {topology === 'OFF_GRID' ? 'ISOLATED LOAD' : 'GRID PLN'}
                  </text>
                  <text
                    x={loadCenterX}
                    y={264}
                    textAnchor="middle"
                    fill="#0F172A"
                    fontSize={8.5}
                    fontWeight={700}
                    fontFamily={FONT_MONO}
                  >
                    {topology === 'OFF_GRID'
                      ? 'Mandiri Tanpa PLN'
                      : inverter.phase === 3
                        ? '380V 3-Fasa 50Hz'
                        : '220V 1-Fasa 50Hz'}
                  </text>
                  <text
                    x={loadCenterX}
                    y={280}
                    textAnchor="middle"
                    fill="#475569"
                    fontSize={8}
                    fontFamily={FONT_MONO}
                  >
                    {topology === 'ON_GRID'
                      ? 'Ekspor / Zero-Export'
                      : topology === 'HYBRID'
                        ? 'Backup + Sinkron PLN'
                        : '100% Off-Grid'}
                  </text>

                  {/* ======================================================== */}
                  {/* ZONA 7: JALUR PE / PEMBUMIAN HIJAU-KUNING & EARTH PIT    */}
                  {/* ======================================================== */}
                  {/* Tap PE dari PV Array Frame */}
                  <PeLine x1={128} y1={411} x2={128} y2={536} />
                  <text x={136} y={482} fill="#15803D" fontSize={8} fontWeight={700} fontFamily={FONT_MONO}>
                    PE Frame PV
                  </text>

                  {/* Tap PE dari DC Combiner / SPD DC */}
                  <PeLine x1={381} y1={330} x2={381} y2={536} />
                  <text x={389} y={482} fill="#15803D" fontSize={8} fontWeight={700} fontFamily={FONT_MONO}>
                    PE Combiner/SPD
                  </text>

                  {/* Tap PE dari Bodi Inverter (rute ortogonal di luar kotak baterai) */}
                  {hasBattery ? (
                    <>
                      <PeLine x1={inverterX + 10} y1={294} x2={inverterX + 10} y2={314} />
                      <PeLine x1={inverterX + 10} y1={314} x2={inverterX - 24} y2={314} />
                      <PeLine x1={inverterX - 24} y1={314} x2={inverterX - 24} y2={536} />
                      <text
                        x={inverterX - 30}
                        y={512}
                        textAnchor="end"
                        fill="#15803D"
                        fontSize={8}
                        fontWeight={700}
                        fontFamily={FONT_MONO}
                      >
                        PE Inverter
                      </text>
                    </>
                  ) : (
                    <>
                      <PeLine x1={inverterX + 12} y1={294} x2={inverterX + 12} y2={536} />
                      <text
                        x={inverterX - 4}
                        y={512}
                        textAnchor="end"
                        fill="#15803D"
                        fontSize={8}
                        fontWeight={700}
                        fontFamily={FONT_MONO}
                      >
                        PE Inverter
                      </text>
                    </>
                  )}

                  {/* Tap PE dari Rak Baterai bila ada */}
                  {hasBattery && (
                    <>
                      <PeLine x1={inverterX + 165} y1={490} x2={inverterX + 165} y2={536} />
                      <text
                        x={inverterX + 173}
                        y={516}
                        fill="#15803D"
                        fontSize={8}
                        fontWeight={700}
                        fontFamily={FONT_MONO}
                      >
                        PE Baterai
                      </text>
                    </>
                  )}

                  {/* Tap PE dari Panel AC / SPD AC */}
                  <PeLine x1={acPanelX + 86} y1={330} x2={acPanelX + 86} y2={536} />
                  <text
                    x={acPanelX + 94}
                    y={482}
                    fill="#15803D"
                    fontSize={8}
                    fontWeight={700}
                    fontFamily={FONT_MONO}
                  >
                    PE Panel AC/SPD
                  </text>

                  {/* Busbar Utama Equipotential Bonding PE Hijau-Kuning */}
                  <PeLine
                    x1={128}
                    y1={536}
                    x2={acPanelX + 86}
                    y2={536}
                    strokeWidth={3.5}
                  />
                  <text
                    x={270}
                    y={526}
                    fill="#15803D"
                    fontSize={8.5}
                    fontWeight={800}
                    fontFamily={FONT_MONO}
                  >
                    BUSBAR EQUIPOTENTIAL BONDING (PE HIJAU-KUNING BC/NYAF 16 mm2)
                  </text>

                  {/* Simbol Earth Pit <= 5 Ohm */}
                  <PeLine x1={480} y1={536} x2={480} y2={578} strokeWidth={3} />
                  <rect
                    x={444}
                    y={570}
                    width={72}
                    height={56}
                    rx={4}
                    fill="#F0FDF4"
                    stroke="#16A34A"
                    strokeWidth={1.5}
                  />
                  <line x1={458} y1={584} x2={502} y2={584} stroke="#15803D" strokeWidth={2.5} />
                  <line x1={466} y1={593} x2={494} y2={593} stroke="#15803D" strokeWidth={2.5} />
                  <line x1={474} y1={602} x2={486} y2={602} stroke="#15803D" strokeWidth={2.5} />
                  <text
                    x={480}
                    y={619}
                    textAnchor="middle"
                    fill="#15803D"
                    fontSize={8}
                    fontWeight={800}
                    fontFamily={FONT_MONO}
                  >
                    &lt;= 5 Ohm
                  </text>
                  <text
                    x={480}
                    y={642}
                    textAnchor="middle"
                    fill="#0F172A"
                    fontSize={9}
                    fontWeight={700}
                    fontFamily={FONT_SANS}
                  >
                    Earth Pit &amp; Ground Rod Tembaga (PUIL)
                  </text>

                  {/* ======================================================== */}
                  {/* ZONA 8: KOP GAMBAR TEKNIK (TITLE BLOCK) POJOK KANAN BAWAH */}
                  {/* ======================================================== */}
                  <g transform="translate(744, 558)">
                    <rect
                      x={0}
                      y={0}
                      width={434}
                      height={140}
                      fill="#FFFFFF"
                      stroke="#0F172A"
                      strokeWidth={1.6}
                    />
                    <line x1={0} y1={28} x2={434} y2={28} stroke="#0F172A" strokeWidth={1.1} />
                    <line x1={0} y1={56} x2={434} y2={56} stroke="#0F172A" strokeWidth={1.1} />
                    <line x1={0} y1={84} x2={434} y2={84} stroke="#0F172A" strokeWidth={1.1} />
                    <line x1={0} y1={112} x2={434} y2={112} stroke="#0F172A" strokeWidth={1.1} />
                    <line x1={220} y1={28} x2={220} y2={140} stroke="#0F172A" strokeWidth={1.1} />

                    <rect x={0} y={0} width={434} height={28} fill="#0F172A" />
                    <text
                      x={12}
                      y={18}
                      fill="#FFFFFF"
                      fontSize={10.5}
                      fontWeight={800}
                      fontFamily={FONT_SANS}
                    >
                      KOP GAMBAR TEKNIK - SINGLE LINE DIAGRAM PLTS
                    </text>

                    <text x={10} y={46} fill="#475569" fontSize={8} fontFamily={FONT_MONO}>
                      PROYEK:{' '}
                      <tspan fill="#0F172A" fontWeight={700}>
                        SolarSim 3D CAD
                      </tspan>
                    </text>
                    <text x={230} y={46} fill="#475569" fontSize={8} fontFamily={FONT_MONO}>
                      SKENARIO:{' '}
                      <tspan fill="#0F172A" fontWeight={700}>
                        {scenarioPreset.name}
                      </tspan>
                    </text>

                    <text x={10} y={74} fill="#475569" fontSize={8} fontFamily={FONT_MONO}>
                      KAP. PV:{' '}
                      <tspan fill="#D97706" fontWeight={700}>
                        {electricalSummary.installedPvKwp.toFixed(2)} kWp ({electricalSummary.totalPanels}x)
                      </tspan>
                    </text>
                    <text x={230} y={74} fill="#475569" fontSize={8} fontFamily={FONT_MONO}>
                      BATERAI:{' '}
                      <tspan fill="#059669" fontWeight={700}>
                        {electricalSummary.totalBatteryKwh.toFixed(2)} kWh
                      </tspan>
                    </text>

                    <text x={10} y={102} fill="#475569" fontSize={8} fontFamily={FONT_MONO}>
                      TOPOLOGI:{' '}
                      <tspan fill="#0F172A" fontWeight={700}>
                        {topologyLabel} {inverter.phase}-Fasa
                      </tspan>
                    </text>
                    <text x={230} y={102} fill="#475569" fontSize={8} fontFamily={FONT_MONO}>
                      TANGGAL:{' '}
                      <tspan fill="#0F172A" fontWeight={700}>
                        {dateLabel}
                      </tspan>
                    </text>

                    <text x={10} y={130} fill="#475569" fontSize={8} fontFamily={FONT_MONO}>
                      ACUAN:{' '}
                      <tspan fill="#0F172A" fontWeight={700}>
                        IEC 60617 / SNI / PUIL
                      </tspan>
                    </text>
                    <text x={230} y={130} fill="#475569" fontSize={8} fontFamily={FONT_MONO}>
                      STATUS:{' '}
                      <tspan
                        fill={
                          electricalSummary.auditStatus === 'LOLOS'
                            ? '#059669'
                            : electricalSummary.auditStatus === 'PERINGATAN'
                              ? '#D97706'
                              : '#DC2626'
                        }
                        fontWeight={800}
                      >
                        {electricalSummary.auditStatus}
                      </tspan>
                    </text>
                  </g>
                </svg>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
