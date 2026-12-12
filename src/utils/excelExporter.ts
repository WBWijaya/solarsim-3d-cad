import XLSX from 'xlsx-js-style';
import { SOLAR_CATALOG, formatTopologyLabel } from '@/data/catalog';
import { SCENARIO_PRESETS } from '@/data/scenarios';
import {
  getEffectivePvTiltDeg,
  resolveBattery,
  resolveInverter,
  resolvePvModule,
  resolveScc,
  type SolarSimulatorState,
} from '@/store/useSolarStore';
import type { LoadApplianceItem, RoofType, ScenarioId } from '@/types/solar';

export const EXCEL_SHEET_NAMES = {
  SUMMARY: '01 Ringkasan Sistem',
  LOADS: '02 Rincian Beban',
  BOM: '03 Bill of Materials',
  WIRING: '04 Wiring & Monitoring',
  SIMULATION: '05 Simulasi 24 Jam',
} as const;

export const RAB_PRICE_DISCLAIMER =
  'Estimasi Referensi: Harga dapat disesuaikan dengan marketplace atau supplier';

// ============================================================================
// Palet & Gaya Monokrom Profesional (Calibri 12-13, Border Tipis, Zebra #F7F7F7)
// ============================================================================

const THIN_BORDER_GRAY = { style: 'thin', color: { rgb: 'D4D4D8' } } as const;
const THIN_BORDER_DARK = { style: 'thin', color: { rgb: '27272A' } } as const;
const MEDIUM_BORDER_DARK = {
  style: 'medium',
  color: { rgb: '18181B' },
} as const;

const BORDER_DATA = {
  top: THIN_BORDER_GRAY,
  bottom: THIN_BORDER_GRAY,
  left: THIN_BORDER_GRAY,
  right: THIN_BORDER_GRAY,
};

const BORDER_HEADER = {
  top: THIN_BORDER_DARK,
  bottom: MEDIUM_BORDER_DARK,
  left: THIN_BORDER_DARK,
  right: THIN_BORDER_DARK,
};

const BORDER_SECTION = {
  top: THIN_BORDER_DARK,
  bottom: THIN_BORDER_DARK,
  left: THIN_BORDER_GRAY,
  right: THIN_BORDER_GRAY,
};

const BORDER_TOTAL = {
  top: THIN_BORDER_DARK,
  bottom: MEDIUM_BORDER_DARK,
  left: THIN_BORDER_GRAY,
  right: THIN_BORDER_GRAY,
};

type HorizontalAlign = 'left' | 'center' | 'right';

function makeTitleStyle(horizontal: HorizontalAlign = 'left'): XLSX.CellStyle {
  return {
    font: { name: 'Calibri', sz: 13, bold: true, color: { rgb: 'FFFFFF' } },
    fill: { patternType: 'solid', fgColor: { rgb: '18181B' } },
    border: BORDER_HEADER,
    alignment: { horizontal, vertical: 'center', wrapText: true },
  };
}

function makeTableHeaderStyle(
  horizontal: HorizontalAlign = 'center',
): XLSX.CellStyle {
  return {
    font: { name: 'Calibri', sz: 12, bold: true, color: { rgb: 'FFFFFF' } },
    fill: { patternType: 'solid', fgColor: { rgb: '27272A' } },
    border: BORDER_HEADER,
    alignment: { horizontal, vertical: 'center', wrapText: true },
  };
}

function makeSectionStyle(
  horizontal: HorizontalAlign = 'left',
): XLSX.CellStyle {
  return {
    font: { name: 'Calibri', sz: 12, bold: true, color: { rgb: '111113' } },
    fill: { patternType: 'solid', fgColor: { rgb: 'E4E4E7' } },
    border: BORDER_SECTION,
    alignment: { horizontal, vertical: 'center', wrapText: true },
  };
}

function makeDataStyle(
  zebra: boolean,
  horizontal: HorizontalAlign = 'left',
  bold = false,
): XLSX.CellStyle {
  return {
    font: { name: 'Calibri', sz: 12, bold, color: { rgb: '111113' } },
    fill: {
      patternType: 'solid',
      fgColor: { rgb: zebra ? 'F7F7F7' : 'FFFFFF' },
    },
    border: BORDER_DATA,
    alignment: { horizontal, vertical: 'center', wrapText: true },
  };
}

function makeTotalStyle(
  horizontal: HorizontalAlign = 'left',
): XLSX.CellStyle {
  return {
    font: { name: 'Calibri', sz: 12, bold: true, color: { rgb: '111113' } },
    fill: { patternType: 'solid', fgColor: { rgb: 'E4E4E7' } },
    border: BORDER_TOTAL,
    alignment: { horizontal, vertical: 'center', wrapText: true },
  };
}

function makeNoteStyle(
  horizontal: HorizontalAlign = 'left',
  bold = false,
): XLSX.CellStyle {
  return {
    font: {
      name: 'Calibri',
      sz: 12,
      bold,
      italic: !bold,
      color: { rgb: '52525B' },
    },
    fill: { patternType: 'solid', fgColor: { rgb: 'FAFAFA' } },
    border: BORDER_DATA,
    alignment: { horizontal, vertical: 'center', wrapText: true },
  };
}

// ============================================================================
// Helper Format Label Bersih (Tanpa Garis Bawah / Kode Teknis)
// ============================================================================

function sanitizeExcelText(text: string): string {
  return text
    .replace(/\u2014|\u2013/g, ', ')
    .replace(/(\d+(?:[.,]\d+)?%?)\s+-\s+(\d+(?:[.,]\d+)?%?)/g, '$1 hingga $2')
    .replace(/\s+-\s+/g, ', ')
    .replace(/(\d+)-Fasa\b/g, '$1 Fasa');
}

function formatRoofTypeLabel(roofType: RoofType): string {
  switch (roofType) {
    case 'PITCHED_METAL':
      return 'Atap Metal Spandek (L-Feet)';
    case 'PITCHED_TILE':
      return 'Atap Genteng Keramik/Beton (Tile Hook)';
    case 'FLAT_CONCRETE':
      return 'Dak Beton Datar (Ballast Mount)';
    case 'STANDING_SEAM':
      return 'Atap Standing Seam Pabrik (Seam Clamp)';
    case 'GROUND_MOUNT':
      return 'Lahan Terbuka (Ground Pile)';
  }
}

function formatApplianceCategoryLabel(
  category: LoadApplianceItem['category'],
): string {
  switch (category) {
    case 'cooling':
      return 'Pendingin';
    case 'lighting':
      return 'Pencahayaan';
    case 'motor_pump':
      return 'Motor & Pompa';
    case 'electronics':
      return 'Elektronik';
    case 'industrial_machinery':
      return 'Mesin Industri';
  }
}

function formatSeverityLabel(severity: 'CRITICAL' | 'WARNING' | 'INFO'): string {
  switch (severity) {
    case 'CRITICAL':
      return 'Perlu Perbaikan';
    case 'WARNING':
      return 'Peringatan';
    case 'INFO':
      return 'Informasi';
  }
}

function formatDateYmd(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function sanitizeScenarioFilename(scenarioId: ScenarioId): string {
  const preset = SCENARIO_PRESETS[scenarioId];
  const rawName = preset ? preset.name : 'PLTS';
  return rawName
    .replace(/_/g, ' ')
    .replace(/[^a-zA-Z0-9\s-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getExcelFilename(
  scenarioId: ScenarioId,
  date: Date = new Date(),
): string {
  const scenarioLabel = sanitizeScenarioFilename(scenarioId) || 'PLTS';
  return `RAB PLTS ${scenarioLabel} ${formatDateYmd(date)}.xlsx`;
}

function setCell(
  ws: XLSX.WorkSheet,
  row: number,
  col: number,
  cell: XLSX.CellObject,
): void {
  const address = XLSX.utils.encode_cell({ r: row, c: col });
  ws[address] = cell;
}

function estimateCellDisplayText(cell: XLSX.CellObject | undefined): string {
  if (!cell || cell.v === undefined || cell.v === null) return '';
  if (typeof cell.v === 'number') {
    const fmt = typeof cell.z === 'string' ? cell.z : '';
    if (fmt.includes('#,##0')) {
      return Math.round(cell.v).toLocaleString('en-US');
    }
    if (fmt.includes('0.00')) {
      return cell.v.toFixed(2);
    }
    if (fmt.includes('0.0')) {
      return cell.v.toFixed(1);
    }
    return String(cell.v);
  }
  return String(cell.v);
}

/**
 * Menghitung lebar kolom (!cols) dan tinggi baris (!rows) secara dinamis
 * dengan faktor skala font Calibri 12 agar tidak ada teks terpotong atau berubah menjadi ###.
 */
function applyDynamicDimensions(
  ws: XLSX.WorkSheet,
  rowCount: number,
  colCount: number,
  options: {
    minColWidths: number[];
    maxColWidths: number[];
    fixedRowHeights?: Record<number, number>;
    skipMergedWidthCols?: Set<number>;
  },
): void {
  const merges = ws['!merges'] ?? [];
  const isMergedHeaderCell = (r: number, c: number): boolean =>
    merges.some(
      (m) => m.s.r === r && m.e.r === r && m.e.c > m.s.c && c >= m.s.c && c <= m.e.c,
    );

  const colWidths: number[] = [];

  for (let c = 0; c < colCount; c++) {
    const minW = options.minColWidths[c] ?? 14;
    const maxW = options.maxColWidths[c] ?? 52;
    let computed = minW;

    for (let r = 0; r < rowCount; r++) {
      if (isMergedHeaderCell(r, c)) continue;
      const cell = ws[XLSX.utils.encode_cell({ r, c })] as
        | XLSX.CellObject
        | undefined;
      const text = estimateCellDisplayText(cell);
      if (!text) continue;

      const longestLine = text
        .split('\n')
        .reduce((maxLen, line) => Math.max(maxLen, line.length), 0);

      // Font Calibri 12 ~18% lebih lebar dari default Excel + padding aman agar angka tidak pernah ###
      const needed = Math.ceil(longestLine * 1.18) + 4;
      if (needed > computed) {
        computed = needed;
      }
    }

    colWidths.push(Math.min(maxW, Math.max(minW, computed)));
  }

  ws['!cols'] = colWidths.map((wch) => ({ wch }));

  const rowHeights: Array<{ hpt: number }> = [];
  for (let r = 0; r < rowCount; r++) {
    const fixed = options.fixedRowHeights?.[r];
    let maxLines = 1;

    for (let c = 0; c < colCount; c++) {
      const cell = ws[XLSX.utils.encode_cell({ r, c })] as
        | XLSX.CellObject
        | undefined;
      const text = estimateCellDisplayText(cell);
      if (!text) continue;

      // Jika sel di-merge horizontal, hitung lebar efektif gabungan seluruh kolom merge
      const mergeSpan = merges.find(
        (m) => m.s.r === r && m.e.r === r && m.s.c === c && m.e.c > m.s.c,
      );
      let effectiveColW = colWidths[c] ?? 18;
      if (mergeSpan) {
        effectiveColW = 0;
        for (let mc = mergeSpan.s.c; mc <= mergeSpan.e.c; mc++) {
          effectiveColW += colWidths[mc] ?? 18;
        }
      }

      const charsPerLine = Math.max(8, Math.floor((effectiveColW - 3) / 1.15));
      const lines = text.split('\n').reduce((acc, part) => {
        return acc + Math.max(1, Math.ceil(part.length / charsPerLine));
      }, 0);

      if (lines > maxLines) {
        maxLines = lines;
      }
    }

    const dynamicPt = Math.max(22, maxLines * 19 + 8);
    rowHeights.push({ hpt: fixed ? Math.max(fixed, dynamicPt) : dynamicPt });
  }

  ws['!rows'] = rowHeights;
}

// ============================================================================
// Sheet 1: 01 Ringkasan Sistem
// ============================================================================

function buildSummarySheet(state: SolarSimulatorState): XLSX.WorkSheet {
  const preset = SCENARIO_PRESETS[state.scenarioId];
  const pv = resolvePvModule(state.selectedPvId);
  const inverter = resolveInverter(state.selectedInverterId);
  const scc = resolveScc(state.selectedSccId);
  const battery = resolveBattery(state.selectedBatteryId);
  const summary = state.electricalSummary;
  const effectivePvTilt = getEffectivePvTiltDeg(
    state.roofTiltDeg,
    state.pvTiltDeg,
  );

  type SummaryRowSpec =
    | { kind: 'title'; text: string }
    | { kind: 'section'; left: string; right: string }
    | { kind: 'spacer' }
    | {
        kind: 'data';
        label: string;
        value: string | number;
        numFmt?: string;
        bold?: boolean;
      }
    | { kind: 'total'; label: string; value: number; numFmt: string }
    | { kind: 'note'; label: string; value: string };

  const specRows: SummaryRowSpec[] = [
    { kind: 'title', text: 'RINGKASAN DESAIN SISTEM PLTS 3D MODULAR' },
    { kind: 'section', left: 'INFORMASI PROYEK & LOKASI', right: 'KETERANGAN' },
    { kind: 'data', label: 'Tanggal Ekspor', value: formatDateYmd() },
    { kind: 'data', label: 'Skenario Proyek', value: preset.name },
    { kind: 'data', label: 'Deskripsi Skenario', value: sanitizeExcelText(preset.subtitle) },
    {
      kind: 'data',
      label: 'Topologi Sistem',
      value: formatTopologyLabel(state.topology),
    },
    {
      kind: 'data',
      label: 'Tipe Atap & Struktur Mounting',
      value: formatRoofTypeLabel(state.roofType),
    },
    {
      kind: 'data',
      label: 'Sudut Atap Arsitektural (Statis)',
      value: `${state.roofTiltDeg} derajat`,
    },
    {
      kind: 'data',
      label: 'Kemiringan Bracket PV (Tilt)',
      value: `${state.pvTiltDeg} derajat`,
    },
    {
      kind: 'data',
      label: 'Sudut Efektif PV Total',
      value: `${effectivePvTilt} derajat`,
    },
    {
      kind: 'data',
      label: 'Azimuth Atap (0 = Utara)',
      value: `${state.roofAzimuthDeg} derajat`,
    },
    {
      kind: 'data',
      label: 'Peak Sun Hours (PSH)',
      value: `${state.locationPsh} jam/hari`,
    },
    {
      kind: 'data',
      label: 'Faktor Bayangan (Shading)',
      value: `${Math.round(state.shadingFactor * 100)} %`,
    },
    { kind: 'spacer' },
    { kind: 'section', left: 'SPESIFIKASI KAPASITAS TERPASANG', right: 'NILAI' },
    {
      kind: 'data',
      label: 'Modul Surya (PV)',
      value: `${pv.brand} ${pv.model}`,
    },
    {
      kind: 'data',
      label: 'Jumlah Panel Total',
      value: summary.totalPanels,
      numFmt: '#,##0',
    },
    {
      kind: 'data',
      label: 'Konfigurasi Array',
      value: `${state.arrayRows} baris x ${state.arrayCols} kolom`,
    },
    {
      kind: 'data',
      label: 'Kapasitas PV Terpasang (Wp)',
      value: summary.installedPvWp,
      numFmt: '#,##0',
    },
    {
      kind: 'data',
      label: 'Kapasitas PV Terpasang (kWp)',
      value: summary.installedPvKwp,
      numFmt: '0.00',
    },
    {
      kind: 'data',
      label: 'Inverter Utama',
      value: `${inverter.brand} ${inverter.model} (${state.inverterCount} unit, ${inverter.phase} Fasa)`,
    },
    {
      kind: 'data',
      label: 'Kapasitas Inverter Total (kW)',
      value: Math.round((inverter.ratedAcPowerW * state.inverterCount) / 100) / 10,
      numFmt: '0.0',
    },
    {
      kind: 'data',
      label: 'Solar Charge Controller (SCC)',
      value: scc
        ? `${scc.brand} ${scc.model}`
        : 'Terintegrasi MPPT Inverter',
    },
    {
      kind: 'data',
      label: 'Penyimpanan Baterai',
      value:
        battery && state.batteryUnitCount > 0
          ? `${battery.brand} ${battery.model} (${state.batteryUnitCount} unit)`
          : 'Tanpa Baterai (On-Grid)',
    },
    {
      kind: 'data',
      label: 'Total Kapasitas Baterai (kWh)',
      value: summary.totalBatteryKwh,
      numFmt: '0.00',
    },
    { kind: 'spacer' },
    { kind: 'section', left: 'PERFORMA ENERGI, MONITORING & INVESTASI', right: 'NILAI' },
    {
      kind: 'data',
      label: 'Kebutuhan Beban Harian (kWh/hari)',
      value: Math.round(summary.loadSummary.totalDailyEnergyWh / 10) / 100,
      numFmt: '0.00',
    },
    {
      kind: 'data',
      label: 'Beban Puncak Serentak (W)',
      value: summary.loadSummary.peakLoadW,
      numFmt: '#,##0',
    },
    {
      kind: 'data',
      label: 'Beban Lonjakan / Surge Maks (W)',
      value: summary.loadSummary.maxSurgeLoadW,
      numFmt: '#,##0',
    },
    {
      kind: 'data',
      label: 'Estimasi Produksi Harian (kWh/hari)',
      value: summary.estimatedDailyYieldKwh,
      numFmt: '0.00',
    },
    {
      kind: 'data',
      label: 'Estimasi Produksi Bulanan (kWh/bulan)',
      value: summary.estimatedMonthlyYieldKwh,
      numFmt: '#,##0.0',
    },
    {
      kind: 'data',
      label: 'Estimasi Produksi Tahunan (kWh/tahun)',
      value: summary.estimatedAnnualYieldKwh,
      numFmt: '#,##0.0',
    },
    {
      kind: 'data',
      label: 'Rasio DC/AC (ILR)',
      value: summary.ilrRatio,
      numFmt: '0.00',
    },
    {
      kind: 'data',
      label: 'Rasio Inverter terhadap PV',
      value: summary.inverterToPvRatio ?? 0,
      numFmt: '0.00',
    },
    {
      kind: 'data',
      label: 'Rating MCB DC Minimal (1.25 x Isc)',
      value: `${summary.dcMcbRatingA ?? 0} A`,
    },
    {
      kind: 'data',
      label: 'Sistem Pembumian (Grounding)',
      value: 'Ground Rod + Kabel BC/NYAF Hijau-Kuning + Bak Kontrol (<= 5 Ohm)',
    },
    {
      kind: 'data',
      label: 'Paket Monitoring & Sensor',
      value: state.includeMonitoring
        ? state.scenarioId === 'SCEN_UTILITY' ||
          summary.installedPvWp >= 200000
          ? 'Aktif (Data Logger, Smart Meter & Pyranometer)'
          : 'Aktif (Data Logger & Smart Meter)'
        : 'Tidak Disertakan',
    },
    {
      kind: 'data',
      label: 'Status Monitoring Keamanan IEC / SNI',
      value: summary.auditStatus,
      bold: true,
    },
    {
      kind: 'data',
      label: 'Jumlah Catatan / Temuan Monitoring',
      value: state.validationIssues.length,
      numFmt: '#,##0',
    },
    {
      kind: 'total',
      label: 'Total Estimasi CAPEX RAB (Rp)',
      value: summary.totalCapexIdr,
      numFmt: '#,##0',
    },
    {
      kind: 'note',
      label: 'Catatan Harga RAB',
      value: RAB_PRICE_DISCLAIMER,
    },
  ];

  const ws: XLSX.WorkSheet = {};
  const merges: XLSX.Range[] = [];
  const fixedRowHeights: Record<number, number> = {};
  let dataIndex = 0;

  specRows.forEach((row, r) => {
    if (row.kind === 'title') {
      setCell(ws, r, 0, { t: 's', v: row.text, s: makeTitleStyle('left') });
      setCell(ws, r, 1, { t: 's', v: '', s: makeTitleStyle('left') });
      merges.push({ s: { r, c: 0 }, e: { r, c: 1 } });
      fixedRowHeights[r] = 32;
    } else if (row.kind === 'section') {
      dataIndex = 0;
      setCell(ws, r, 0, { t: 's', v: row.left, s: makeSectionStyle('left') });
      setCell(ws, r, 1, { t: 's', v: row.right, s: makeSectionStyle('right') });
      fixedRowHeights[r] = 26;
    } else if (row.kind === 'spacer') {
      fixedRowHeights[r] = 12;
    } else if (row.kind === 'data') {
      const zebra = dataIndex % 2 === 1;
      dataIndex++;
      const isNum = typeof row.value === 'number';
      setCell(ws, r, 0, {
        t: 's',
        v: row.label,
        s: makeDataStyle(zebra, 'left', Boolean(row.bold)),
      });
      setCell(ws, r, 1, {
        t: isNum ? 'n' : 's',
        v: row.value,
        ...(row.numFmt ? { z: row.numFmt } : {}),
        s: makeDataStyle(zebra, isNum ? 'right' : 'left', Boolean(row.bold)),
      });
    } else if (row.kind === 'total') {
      setCell(ws, r, 0, { t: 's', v: row.label, s: makeTotalStyle('left') });
      setCell(ws, r, 1, {
        t: 'n',
        v: row.value,
        z: row.numFmt,
        s: makeTotalStyle('right'),
      });
      fixedRowHeights[r] = 28;
    } else if (row.kind === 'note') {
      setCell(ws, r, 0, { t: 's', v: row.label, s: makeNoteStyle('left', true) });
      setCell(ws, r, 1, { t: 's', v: row.value, s: makeNoteStyle('left', false) });
    }
  });

  ws['!ref'] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: specRows.length - 1, c: 1 },
  });
  ws['!merges'] = merges;

  applyDynamicDimensions(ws, specRows.length, 2, {
    minColWidths: [38, 56],
    maxColWidths: [48, 76],
    fixedRowHeights,
  });

  return ws;
}

// ============================================================================
// Sheet 2: 02 Rincian Beban (Rumus Aktif =C2*E2*F2, =C2*E2*G2, =H2+I2, =SUM)
// ============================================================================

function buildLoadsSheet(state: SolarSimulatorState): XLSX.WorkSheet {
  const headers = [
    'Nama Peralatan',
    'Kategori',
    'Daya (W)',
    'Surge Multiplier',
    'Qty',
    'Jam Siang (jam)',
    'Jam Malam (jam)',
    'Energi Siang (Wh/hari)',
    'Energi Malam (Wh/hari)',
    'Total Energi (Wh/hari)',
  ];

  const items =
    state.loadInputMode === 'CUSTOM_APPLIANCES' && state.appliances.length > 0
      ? state.appliances
      : [
          {
            id: 'quick_load_summary',
            name: 'Estimasi Beban Cepat (Mode Quick)',
            category: 'electronics' as const,
            ratedWatt: Math.round(state.quickPeakWatt),
            surgeMultiplier: 1.2,
            quantity: 1,
            dayHours:
              state.quickPeakWatt > 0
                ? Math.round(
                    ((state.quickDailyKwh * 1000 * 0.6) / state.quickPeakWatt) *
                      100,
                  ) / 100
                : 0,
            nightHours:
              state.quickPeakWatt > 0
                ? Math.round(
                    ((state.quickDailyKwh * 1000 * 0.4) / state.quickPeakWatt) *
                      100,
                  ) / 100
                : 0,
            powerFactor: 0.9,
          },
        ];

  const ws: XLSX.WorkSheet = {};

  headers.forEach((header, colIdx) => {
    setCell(ws, 0, colIdx, {
      t: 's',
      v: header,
      s: makeTableHeaderStyle(colIdx <= 1 ? 'left' : 'center'),
    });
  });

  let sumDayWh = 0;
  let sumNightWh = 0;

  items.forEach((item, index) => {
    const r = index + 1;
    const excelRow = r + 1;
    const zebra = index % 2 === 1;
    const dayWh = item.ratedWatt * item.quantity * item.dayHours;
    const nightWh = item.ratedWatt * item.quantity * item.nightHours;
    const totalWh = dayWh + nightWh;
    sumDayWh += dayWh;
    sumNightWh += nightWh;

    setCell(ws, r, 0, {
      t: 's',
      v: item.name,
      s: makeDataStyle(zebra, 'left'),
    });
    setCell(ws, r, 1, {
      t: 's',
      v: formatApplianceCategoryLabel(item.category),
      s: makeDataStyle(zebra, 'left'),
    });
    setCell(ws, r, 2, {
      t: 'n',
      v: item.ratedWatt,
      z: '#,##0',
      s: makeDataStyle(zebra, 'right'),
    });
    setCell(ws, r, 3, {
      t: 'n',
      v: item.surgeMultiplier,
      z: '0.0',
      s: makeDataStyle(zebra, 'center'),
    });
    setCell(ws, r, 4, {
      t: 'n',
      v: item.quantity,
      z: '#,##0',
      s: makeDataStyle(zebra, 'center'),
    });
    setCell(ws, r, 5, {
      t: 'n',
      v: item.dayHours,
      z: '0.0',
      s: makeDataStyle(zebra, 'right'),
    });
    setCell(ws, r, 6, {
      t: 'n',
      v: item.nightHours,
      z: '0.0',
      s: makeDataStyle(zebra, 'right'),
    });
    setCell(ws, r, 7, {
      t: 'n',
      f: `C${excelRow}*E${excelRow}*F${excelRow}`,
      v: dayWh,
      z: '#,##0',
      s: makeDataStyle(zebra, 'right'),
    });
    setCell(ws, r, 8, {
      t: 'n',
      f: `C${excelRow}*E${excelRow}*G${excelRow}`,
      v: nightWh,
      z: '#,##0',
      s: makeDataStyle(zebra, 'right'),
    });
    setCell(ws, r, 9, {
      t: 'n',
      f: `H${excelRow}+I${excelRow}`,
      v: totalWh,
      z: '#,##0',
      s: makeDataStyle(zebra, 'right', true),
    });
  });

  const lastDataExcelRow = items.length + 1;
  const totalRowIdx = items.length + 1;

  for (let c = 0; c <= 9; c++) {
    setCell(ws, totalRowIdx, c, {
      t: 's',
      v: '',
      s: makeTotalStyle(c >= 7 ? 'right' : 'left'),
    });
  }
  setCell(ws, totalRowIdx, 0, {
    t: 's',
    v: 'TOTAL BEBAN HARIAN',
    s: makeTotalStyle('left'),
  });
  setCell(ws, totalRowIdx, 7, {
    t: 'n',
    f: `SUM(H2:H${lastDataExcelRow})`,
    v: sumDayWh,
    z: '#,##0',
    s: makeTotalStyle('right'),
  });
  setCell(ws, totalRowIdx, 8, {
    t: 'n',
    f: `SUM(I2:I${lastDataExcelRow})`,
    v: sumNightWh,
    z: '#,##0',
    s: makeTotalStyle('right'),
  });
  setCell(ws, totalRowIdx, 9, {
    t: 'n',
    f: `SUM(J2:J${lastDataExcelRow})`,
    v: sumDayWh + sumNightWh,
    z: '#,##0',
    s: makeTotalStyle('right'),
  });

  const rowCount = totalRowIdx + 1;
  ws['!ref'] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: totalRowIdx, c: 9 },
  });

  applyDynamicDimensions(ws, rowCount, 10, {
    minColWidths: [30, 18, 14, 18, 10, 18, 18, 24, 24, 24],
    maxColWidths: [46, 24, 18, 20, 12, 20, 20, 28, 28, 28],
    fixedRowHeights: { 0: 30, [totalRowIdx]: 28 },
  });

  return ws;
}

// ============================================================================
// Sheet 3: 03 Bill of Materials (Rumus Aktif =E2*G2 & GRAND TOTAL =SUM)
// ============================================================================

function buildBomSheet(state: SolarSimulatorState): XLSX.WorkSheet {
  const headers = [
    'SKU',
    'Kategori',
    'Nama Komponen',
    'Spesifikasi',
    'Qty',
    'Satuan',
    'Harga Satuan (Rp)',
    'Subtotal (Rp)',
  ];

  const ws: XLSX.WorkSheet = {};

  headers.forEach((header, colIdx) => {
    const align: HorizontalAlign =
      colIdx >= 6 ? 'right' : colIdx === 4 || colIdx === 5 ? 'center' : 'left';
    setCell(ws, 0, colIdx, {
      t: 's',
      v: header,
      s: makeTableHeaderStyle(align),
    });
  });

  let grandTotal = 0;

  state.bomItems.forEach((item, index) => {
    const r = index + 1;
    const excelRow = r + 1;
    const zebra = index % 2 === 1;
    const subtotal = item.quantity * item.unitPriceIdr;
    grandTotal += subtotal;

    setCell(ws, r, 0, {
      t: 's',
      v: item.sku,
      s: makeDataStyle(zebra, 'left'),
    });
    setCell(ws, r, 1, {
      t: 's',
      v: item.category,
      s: makeDataStyle(zebra, 'left'),
    });
    setCell(ws, r, 2, {
      t: 's',
      v: item.name,
      s: makeDataStyle(zebra, 'left', true),
    });
    setCell(ws, r, 3, {
      t: 's',
      v: item.specification,
      s: makeDataStyle(zebra, 'left'),
    });
    setCell(ws, r, 4, {
      t: 'n',
      v: item.quantity,
      z: '#,##0',
      s: makeDataStyle(zebra, 'center'),
    });
    setCell(ws, r, 5, {
      t: 's',
      v: item.unit,
      s: makeDataStyle(zebra, 'center'),
    });
    setCell(ws, r, 6, {
      t: 'n',
      v: item.unitPriceIdr,
      z: '#,##0',
      s: makeDataStyle(zebra, 'right'),
    });
    setCell(ws, r, 7, {
      t: 'n',
      f: `E${excelRow}*G${excelRow}`,
      v: subtotal,
      z: '#,##0',
      s: makeDataStyle(zebra, 'right', true),
    });
  });

  const lastDataExcelRow = Math.max(2, state.bomItems.length + 1);
  const totalRowIdx = state.bomItems.length + 1;

  for (let c = 0; c <= 7; c++) {
    setCell(ws, totalRowIdx, c, {
      t: 's',
      v: '',
      s: makeTotalStyle(c === 7 ? 'right' : 'left'),
    });
  }
  setCell(ws, totalRowIdx, 0, {
    t: 's',
    v: 'GRAND TOTAL',
    s: makeTotalStyle('left'),
  });
  setCell(ws, totalRowIdx, 2, {
    t: 's',
    v: 'TOTAL ESTIMASI CAPEX RAB (Rp)',
    s: makeTotalStyle('left'),
  });
  setCell(ws, totalRowIdx, 7, {
    t: 'n',
    f: `SUM(H2:H${lastDataExcelRow})`,
    v: grandTotal,
    z: '#,##0',
    s: makeTotalStyle('right'),
  });

  // Catatan referensi harga di bawah baris GRAND TOTAL agar rumus tetap stabil
  const merges: XLSX.Range[] = [];
  const noteRowIdx = totalRowIdx + 2;
  const customPriceCount = Object.keys(state.customUnitPrices).length;

  setCell(ws, noteRowIdx, 0, {
    t: 's',
    v: 'CATATAN HARGA',
    s: makeNoteStyle('left', true),
  });
  setCell(ws, noteRowIdx, 1, { t: 's', v: '', s: makeNoteStyle('left', true) });
  setCell(ws, noteRowIdx, 2, {
    t: 's',
    v: RAB_PRICE_DISCLAIMER,
    s: makeNoteStyle('left', false),
  });
  for (let c = 3; c <= 7; c++) {
    setCell(ws, noteRowIdx, c, { t: 's', v: '', s: makeNoteStyle('left', false) });
  }
  merges.push({ s: { r: noteRowIdx, c: 2 }, e: { r: noteRowIdx, c: 7 } });

  let lastRowIdx = noteRowIdx;
  if (customPriceCount > 0) {
    lastRowIdx = noteRowIdx + 1;
    setCell(ws, lastRowIdx, 0, {
      t: 's',
      v: 'HARGA KUSTOM',
      s: makeNoteStyle('left', true),
    });
    setCell(ws, lastRowIdx, 1, { t: 's', v: '', s: makeNoteStyle('left', true) });
    setCell(ws, lastRowIdx, 2, {
      t: 's',
      v: `${customPriceCount} item menggunakan harga satuan kustom yang disesuaikan pengguna.`,
      s: makeNoteStyle('left', false),
    });
    for (let c = 3; c <= 7; c++) {
      setCell(ws, lastRowIdx, c, {
        t: 's',
        v: '',
        s: makeNoteStyle('left', false),
      });
    }
    merges.push({ s: { r: lastRowIdx, c: 2 }, e: { r: lastRowIdx, c: 7 } });
  }

  ws['!ref'] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: lastRowIdx, c: 7 },
  });
  ws['!merges'] = merges;

  applyDynamicDimensions(ws, lastRowIdx + 1, 8, {
    minColWidths: [22, 24, 34, 42, 10, 16, 22, 24],
    maxColWidths: [30, 30, 48, 58, 14, 18, 26, 28],
    fixedRowHeights: {
      0: 30,
      [totalRowIdx]: 28,
      [totalRowIdx + 1]: 12,
    },
  });

  return ws;
}

// ============================================================================
// Sheet 4: 04 Wiring & Monitoring
// ============================================================================

function buildWiringSheet(state: SolarSimulatorState): XLSX.WorkSheet {
  const inverter = resolveInverter(state.selectedInverterId);
  const scc = resolveScc(state.selectedSccId);
  const summary = state.electricalSummary;
  const mounting = summary.mounting;

  type WiringRow =
    | { kind: 'header'; cols: [string, string, string, string] }
    | { kind: 'section'; cols: [string, string, string, string] }
    | { kind: 'spacer' }
    | {
        kind: 'data';
        cols: [string, string | number, string, string];
        numFmt?: string;
      };

  const rows: WiringRow[] = [
    {
      kind: 'header',
      cols: [
        'PARAMETER KELISTRIKAN & WIRING MPPT',
        'NILAI',
        'SATUAN',
        'BATAS STANDAR / CATATAN',
      ],
    },
    {
      kind: 'data',
      cols: [
        'Total Panel Surya',
        summary.totalPanels,
        'unit',
        `${state.arrayRows} baris x ${state.arrayCols} kolom`,
      ],
      numFmt: '#,##0',
    },
    {
      kind: 'data',
      cols: [
        'Panel per String (Seri)',
        summary.panelsPerString,
        'unit',
        'Jumlah modul seri per string',
      ],
      numFmt: '#,##0',
    },
    {
      kind: 'data',
      cols: [
        'Jumlah String Paralel',
        summary.stringsInParallel,
        'string',
        `Kanal MPPT Inverter: ${inverter.mpptCount} kanal (${state.inverterCount} unit)`,
      ],
      numFmt: '#,##0',
    },
    {
      kind: 'data',
      cols: [
        'Tegangan Voc Dingin (15 C)',
        summary.vocColdV,
        'V',
        `Maksimum DC Inverter: ${inverter.maxDcVoltageV} V${scc ? ` / SCC: ${scc.maxPvVocV} V` : ''}`,
      ],
      numFmt: '0.00',
    },
    {
      kind: 'data',
      cols: [
        'Tegangan Vmp Panas (NOCT)',
        summary.vmpHotV,
        'V',
        `Rentang Kerja MPPT: ${inverter.mpptMinVoltageV} hingga ${inverter.mpptMaxVoltageV} V`,
      ],
      numFmt: '0.00',
    },
    {
      kind: 'data',
      cols: [
        'Arus Isc Total (x1.25 IEC)',
        summary.iscTotalA,
        'A',
        `Maksimum Isc per MPPT: ${inverter.maxIscPerMpptA} A`,
      ],
      numFmt: '0.00',
    },
    {
      kind: 'data',
      cols: [
        'Arus Imp Operasi Total',
        summary.impTotalA,
        'A',
        `Maksimum Imp per MPPT: ${inverter.maxInputCurrentPerMpptA} A`,
      ],
      numFmt: '0.00',
    },
    {
      kind: 'data',
      cols: [
        'Rasio DC/AC (ILR)',
        summary.ilrRatio,
        'kali',
        'Rentang optimal: 1.00 hingga 1.35 kali (clipping di atas 1.45)',
      ],
      numFmt: '0.00',
    },
    {
      kind: 'data',
      cols: [
        'Rasio Inverter terhadap PV',
        summary.inverterToPvRatio ?? 0,
        'kali',
        'Standar BPVP On-Grid: 0.90 hingga 1.25 kali',
      ],
      numFmt: '0.00',
    },
    {
      kind: 'data',
      cols: [
        'Rating MCB DC Minimal (1.25 x Isc)',
        summary.dcMcbRatingA ?? 0,
        'A',
        'Kapasitas minimal pemutus arus DC (IEC 62548 / BPVP)',
      ],
      numFmt: '#,##0',
    },
    {
      kind: 'data',
      cols: [
        'Ukuran Kabel DC PV1-F',
        state.dcCableSizeMm2,
        'mm2',
        `Rekomendasi Engine: ${summary.recommendedDcCableMm2} mm2`,
      ],
      numFmt: '#,##0',
    },
    {
      kind: 'data',
      cols: [
        'Panjang Kabel DC (1 arah)',
        state.dcCableLengthM,
        'm',
        'Lintasan array panel ke Combiner / Inverter',
      ],
      numFmt: '#,##0',
    },
    {
      kind: 'data',
      cols: [
        'Drop Tegangan DC',
        summary.dcVoltageDropPct,
        '%',
        'Batas rekomendasi IEC / SNI <= 1.5%',
      ],
      numFmt: '0.00',
    },
    {
      kind: 'data',
      cols: [
        'Ukuran Kabel AC',
        state.acCableSizeMm2,
        'mm2',
        `Sistem ${inverter.phase} Fasa`,
      ],
      numFmt: '#,##0',
    },
    {
      kind: 'data',
      cols: [
        'Panjang Kabel AC',
        state.acCableLengthM,
        'm',
        'Lintasan Inverter ke Panel MDP',
      ],
      numFmt: '#,##0',
    },
    {
      kind: 'data',
      cols: [
        'Drop Tegangan AC',
        summary.acVoltageDropPct,
        '%',
        'Batas rekomendasi IEC / SNI <= 3.0%',
      ],
      numFmt: '0.00',
    },
    { kind: 'spacer' },
    {
      kind: 'section',
      cols: ['GEOMETRI MOUNTING & STRUKTUR', 'NILAI', 'SATUAN', 'CATATAN'],
    },
    {
      kind: 'data',
      cols: [
        'Panjang Baris Array',
        mounting.rowLengthM,
        'm',
        'Termasuk celah Mid Clamp 20 mm',
      ],
      numFmt: '0.00',
    },
    {
      kind: 'data',
      cols: [
        'Panjang Total Rel per Baris',
        mounting.railLengthM,
        'm',
        '2 rel paralel per baris panel',
      ],
      numFmt: '0.00',
    },
    {
      kind: 'data',
      cols: [
        'Kebutuhan Batang Rel 4.2m',
        mounting.railBars4200mm,
        'batang',
        'Sinkron 100% dengan Sheet Bill of Materials',
      ],
      numFmt: '#,##0',
    },
    {
      kind: 'data',
      cols: [
        'Total Anchor (L-Feet/Hook/Clamp/Pile)',
        mounting.totalAnchors,
        'pcs',
        `${mounting.anchorsPerRail} titik per rel (jarak maks 1.20 m)`,
      ],
      numFmt: '#,##0',
    },
    {
      kind: 'data',
      cols: ['End Clamp', mounting.endClamps, 'pcs', '4 pcs per baris panel'],
      numFmt: '#,##0',
    },
    {
      kind: 'data',
      cols: [
        'Mid Clamp',
        mounting.midClamps,
        'pcs',
        '2 x (kolom - 1) per baris panel',
      ],
      numFmt: '#,##0',
    },
    {
      kind: 'data',
      cols: [
        'Rail Splice',
        mounting.railSplices,
        'pcs',
        'Penyambung rel aluminium',
      ],
      numFmt: '#,##0',
    },
    {
      kind: 'data',
      cols: [
        'Grounding Lug',
        mounting.groundingLugs,
        'pcs',
        'Pembumian frame dan rel',
      ],
      numFmt: '#,##0',
    },
    {
      kind: 'data',
      cols: [
        'Konektor MC4',
        mounting.mc4Pairs,
        'pasang',
        'Konektor DC IP68 tahan cuaca',
      ],
      numFmt: '#,##0',
    },
    { kind: 'spacer' },
    {
      kind: 'section',
      cols: [
        'HASIL MONITORING KELISTRIKAN',
        'STATUS',
        'KOMPONEN',
        'PENJELASAN & REKOMENDASI',
      ],
    },
  ];

  if (state.validationIssues.length === 0) {
    rows.push({
      kind: 'data',
      cols: [
        'Seluruh Parameter Aman',
        'Lolos',
        'Seluruh Sistem',
        'Konfigurasi perangkat dan kabel memenuhi standar keamanan IEC / SNI.',
      ],
    });
  } else {
    state.validationIssues.forEach((issue) => {
      const componentLabel =
        SOLAR_CATALOG.education[issue.componentId]?.name ??
        issue.componentId.replace(/_/g, ' ');
      rows.push({
        kind: 'data',
        cols: [
          sanitizeExcelText(issue.title),
          formatSeverityLabel(issue.severity),
          sanitizeExcelText(componentLabel),
          sanitizeExcelText(`${issue.message} Solusi: ${issue.recommendation}`),
        ],
      });
    });
  }

  const ws: XLSX.WorkSheet = {};
  const fixedRowHeights: Record<number, number> = {};
  let dataIndex = 0;

  rows.forEach((row, r) => {
    if (row.kind === 'header') {
      dataIndex = 0;
      row.cols.forEach((val, c) => {
        setCell(ws, r, c, {
          t: 's',
          v: val,
          s: makeTableHeaderStyle(c === 1 || c === 2 ? 'center' : 'left'),
        });
      });
      fixedRowHeights[r] = 30;
    } else if (row.kind === 'section') {
      dataIndex = 0;
      row.cols.forEach((val, c) => {
        setCell(ws, r, c, {
          t: 's',
          v: val,
          s: makeSectionStyle(c === 1 || c === 2 ? 'center' : 'left'),
        });
      });
      fixedRowHeights[r] = 26;
    } else if (row.kind === 'spacer') {
      fixedRowHeights[r] = 12;
    } else {
      const zebra = dataIndex % 2 === 1;
      dataIndex++;
      row.cols.forEach((val, c) => {
        const isNum = typeof val === 'number';
        const align: HorizontalAlign = isNum
          ? 'right'
          : c === 1 || c === 2
            ? 'center'
            : 'left';
        setCell(ws, r, c, {
          t: isNum ? 'n' : 's',
          v: val,
          ...(isNum && row.numFmt ? { z: row.numFmt } : {}),
          s: makeDataStyle(zebra, align, c === 0),
        });
      });
    }
  });

  ws['!ref'] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: rows.length - 1, c: 3 },
  });

  applyDynamicDimensions(ws, rows.length, 4, {
    minColWidths: [38, 18, 18, 56],
    maxColWidths: [48, 22, 24, 72],
    fixedRowHeights,
  });

  return ws;
}

// ============================================================================
// Sheet 5: 05 Simulasi 24 Jam (Rumus Aktif =SUM/1000 & =AVERAGE)
// ============================================================================

function buildSimulation24hSheet(state: SolarSimulatorState): XLSX.WorkSheet {
  const headers = [
    'Jam',
    'Elevasi Matahari (deg)',
    'Azimuth Matahari (deg)',
    'Iradiasi POA (W/m2)',
    'Produksi PV (W)',
    'Beban Listrik (W)',
    'Daya Baterai (W)',
    'SoC Baterai (%)',
    'Grid PLN (W)',
  ];

  const ws: XLSX.WorkSheet = {};

  headers.forEach((header, colIdx) => {
    setCell(ws, 0, colIdx, {
      t: 's',
      v: header,
      s: makeTableHeaderStyle(colIdx === 0 ? 'center' : 'right'),
    });
  });

  let sumPvW = 0;
  let sumLoadW = 0;
  let sumSoc = 0;

  state.hourlyProfile24h.forEach((pt, index) => {
    const r = index + 1;
    const zebra = index % 2 === 1;
    sumPvW += pt.pvGenerationW;
    sumLoadW += pt.loadDemandW;
    sumSoc += pt.batterySocPct;

    setCell(ws, r, 0, {
      t: 's',
      v: pt.label,
      s: makeDataStyle(zebra, 'center', true),
    });
    setCell(ws, r, 1, {
      t: 'n',
      v: pt.sunElevationDeg,
      z: '0.0',
      s: makeDataStyle(zebra, 'right'),
    });
    setCell(ws, r, 2, {
      t: 'n',
      v: pt.sunAzimuthDeg,
      z: '0.0',
      s: makeDataStyle(zebra, 'right'),
    });
    setCell(ws, r, 3, {
      t: 'n',
      v: pt.irradianceWm2,
      z: '#,##0.0',
      s: makeDataStyle(zebra, 'right'),
    });
    setCell(ws, r, 4, {
      t: 'n',
      v: pt.pvGenerationW,
      z: '#,##0',
      s: makeDataStyle(zebra, 'right'),
    });
    setCell(ws, r, 5, {
      t: 'n',
      v: pt.loadDemandW,
      z: '#,##0',
      s: makeDataStyle(zebra, 'right'),
    });
    setCell(ws, r, 6, {
      t: 'n',
      v: pt.batteryPowerW,
      z: '#,##0',
      s: makeDataStyle(zebra, 'right'),
    });
    setCell(ws, r, 7, {
      t: 'n',
      v: pt.batterySocPct,
      z: '0.0',
      s: makeDataStyle(zebra, 'right'),
    });
    setCell(ws, r, 8, {
      t: 'n',
      v: pt.gridPowerW,
      z: '#,##0',
      s: makeDataStyle(zebra, 'right'),
    });
  });

  const count = Math.max(1, state.hourlyProfile24h.length);
  const lastDataExcelRow = state.hourlyProfile24h.length + 1;
  const summaryRowIdx = state.hourlyProfile24h.length + 1;

  for (let c = 0; c <= 8; c++) {
    setCell(ws, summaryRowIdx, c, {
      t: 's',
      v: '',
      s: makeTotalStyle(c === 0 ? 'left' : 'right'),
    });
  }
  setCell(ws, summaryRowIdx, 0, {
    t: 's',
    v: 'TOTAL (kWh) / RATA-RATA',
    s: makeTotalStyle('left'),
  });
  setCell(ws, summaryRowIdx, 4, {
    t: 'n',
    f: `SUM(E2:E${lastDataExcelRow})/1000`,
    v: Math.round(sumPvW) / 1000,
    z: '0.00',
    s: makeTotalStyle('right'),
  });
  setCell(ws, summaryRowIdx, 5, {
    t: 'n',
    f: `SUM(F2:F${lastDataExcelRow})/1000`,
    v: Math.round(sumLoadW) / 1000,
    z: '0.00',
    s: makeTotalStyle('right'),
  });
  setCell(ws, summaryRowIdx, 7, {
    t: 'n',
    f: `AVERAGE(H2:H${lastDataExcelRow})`,
    v: Math.round((sumSoc / count) * 10) / 10,
    z: '0.0',
    s: makeTotalStyle('right'),
  });

  ws['!ref'] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: summaryRowIdx, c: 8 },
  });

  applyDynamicDimensions(ws, summaryRowIdx + 1, 9, {
    minColWidths: [26, 20, 20, 20, 18, 18, 18, 18, 18],
    maxColWidths: [30, 24, 24, 24, 22, 22, 22, 22, 22],
    fixedRowHeights: { 0: 30, [summaryRowIdx]: 28 },
  });

  return ws;
}

/**
 * Membangun objek XLSX.WorkBook dengan 5 worksheet monokrom profesional,
 * font Calibri 12-13, border tipis, zebra #F7F7F7, wrapText, dan rumus Excel aktif.
 */
export function buildSolarWorkbook(state: SolarSimulatorState): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(
    wb,
    buildSummarySheet(state),
    EXCEL_SHEET_NAMES.SUMMARY,
  );
  XLSX.utils.book_append_sheet(
    wb,
    buildLoadsSheet(state),
    EXCEL_SHEET_NAMES.LOADS,
  );
  XLSX.utils.book_append_sheet(
    wb,
    buildBomSheet(state),
    EXCEL_SHEET_NAMES.BOM,
  );
  XLSX.utils.book_append_sheet(
    wb,
    buildWiringSheet(state),
    EXCEL_SHEET_NAMES.WIRING,
  );
  XLSX.utils.book_append_sheet(
    wb,
    buildSimulation24hSheet(state),
    EXCEL_SHEET_NAMES.SIMULATION,
  );

  return wb;
}

/**
 * Mengunduh file Excel RAB PLTS [Skenario] [YYYY-MM-DD].xlsx langsung di browser.
 */
export function downloadSolarExcel(
  state: SolarSimulatorState,
  date: Date = new Date(),
): string {
  const wb = buildSolarWorkbook(state);
  const filename = getExcelFilename(state.scenarioId, date);
  XLSX.writeFile(wb, filename);
  return filename;
}
