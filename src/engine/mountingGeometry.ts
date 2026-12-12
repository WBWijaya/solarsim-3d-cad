import type {
  MountingAnchorPoint,
  MountingGeometryResult,
  PVModuleSpec,
  ValidationIssue,
} from '../types/solar';

export const MID_CLAMP_GAP_M = 0.02;
export const RAIL_END_OVERHANG_EACH_SIDE_M = 0.05;
export const STANDARD_RAIL_BAR_LENGTH_M = 4.2;
export const MAX_ANCHOR_SPAN_M = 1.2;
export const RAIL_END_INSET_EACH_SIDE_M = 0.1;
export const MIN_TROPICAL_SELF_CLEANING_TILT_DEG = 10;
export const RECOMMENDED_TROPICAL_TILT_MAX_DEG = 15;

export interface MountingGeometryInput {
  rows: number;
  cols: number;
  pvModule: PVModuleSpec;
  stringsInParallel: number;
  /** Orientasi modul di atap. Default PORTRAIT */
  orientation?: 'PORTRAIT' | 'LANDSCAPE';
  /** Jarak celah antar baris panel untuk koordinat 3D (meter). Default 0.30 */
  rowGapM?: number;
}

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

/**
 * Hitung geometri struktur mounting, jumlah komponen mekanikal BOM,
 * dan koordinat lokal titik anchor untuk 3D InstancedMesh (Bab 6.4 Playbook).
 */
export function calculateMountingGeometry(
  input: MountingGeometryInput,
): MountingGeometryResult {
  const rows = Math.max(1, Math.floor(input.rows));
  const cols = Math.max(1, Math.floor(input.cols));
  const stringsInParallel = Math.max(1, Math.floor(input.stringsInParallel));
  const orientation = input.orientation ?? 'PORTRAIT';
  const rowGapM = Math.max(0, input.rowGapM ?? 0.3);

  const panelWidthAlongRow =
    orientation === 'LANDSCAPE'
      ? input.pvModule.dimensionsM.length
      : input.pvModule.dimensionsM.width;
  const panelHeightAlongSlope =
    orientation === 'LANDSCAPE'
      ? input.pvModule.dimensionsM.width
      : input.pvModule.dimensionsM.length;

  // 1. Panjang total 1 baris panel: L_row = (C * W) + ((C - 1) * 0.020)
  const rowLengthM = cols * panelWidthAlongRow + (cols - 1) * MID_CLAMP_GAP_M;

  // 2. Panjang 1 jalur rel (termasuk overhang 0.05m kiri & kanan = +0.10m)
  const railLengthM = rowLengthM + RAIL_END_OVERHANG_EACH_SIDE_M * 2;

  // 3. Jumlah batang rel standar 4.2m: ceil((2 * R * L_rail) / 4.2)
  const railBars4200mm = Math.ceil(
    (2 * rows * railLengthM) / STANDARD_RAIL_BAR_LENGTH_M,
  );

  // 4. Jumlah anchor (L-Feet / Roof Hook / Seam Clamp) per jalur rel:
  // K = ceil((L_rail - 0.20) / 1.20) + 1
  const usableRailSpanM = Math.max(
    0.2,
    railLengthM - RAIL_END_INSET_EACH_SIDE_M * 2,
  );
  const anchorsPerRail = Math.max(
    2,
    Math.ceil(usableRailSpanM / MAX_ANCHOR_SPAN_M) + 1,
  );
  const totalAnchors = 2 * rows * anchorsPerRail;

  // 5. Komponen mekanikal lain sesuai Bab 6.4
  const endClamps = 4 * rows;
  const midClamps = 2 * rows * (cols - 1);
  const railSplices = Math.max(0, railBars4200mm - 2 * rows);
  const groundingLugs = 2 * rows;
  const mc4Pairs = stringsInParallel * 2 + 2;

  // 6. Koordinat lokal (xLocalM, yLocalM) setiap titik anchor untuk 3D InstancedMesh
  const anchorPoints: MountingAnchorPoint[] = [];
  const rowPitchY = panelHeightAlongSlope + rowGapM;
  const totalArrayHeightM =
    rows * panelHeightAlongSlope + (rows - 1) * rowGapM;
  const railOffsetFromRowCenterY = panelHeightAlongSlope * 0.25;

  for (let row = 0; row < rows; row++) {
    const rowCenterY =
      totalArrayHeightM / 2 - panelHeightAlongSlope / 2 - row * rowPitchY;

    const railYs: readonly [number, number] = [
      rowCenterY + railOffsetFromRowCenterY, // railIndex 0 = top rail
      rowCenterY - railOffsetFromRowCenterY, // railIndex 1 = bottom rail
    ];

    for (const railIndex of [0, 1] as const) {
      const yLocalM = round4(railYs[railIndex]);

      for (let k = 0; k < anchorsPerRail; k++) {
        const xLocalM = round4(
          -usableRailSpanM / 2 + k * (usableRailSpanM / (anchorsPerRail - 1)),
        );
        anchorPoints.push({
          row,
          railIndex,
          xLocalM,
          yLocalM,
        });
      }
    }
  }

  return {
    rows,
    cols,
    rowLengthM: round4(rowLengthM),
    railLengthM: round4(railLengthM),
    railBars4200mm,
    anchorsPerRail,
    totalAnchors,
    endClamps,
    midClamps,
    railSplices,
    groundingLugs,
    mc4Pairs,
    anchorPoints,
  };
}

/**
 * Evaluasi sudut kemiringan efektif panel surya terhadap standar iklim tropis BPVP.
 * Sudut < 10 derajat berisiko menimbulkan genangan air dan penumpukan debu.
 */
export function evaluatePvTiltIssue(pvTiltDeg: number): ValidationIssue | null {
  if (
    !Number.isFinite(pvTiltDeg) ||
    pvTiltDeg >= MIN_TROPICAL_SELF_CLEANING_TILT_DEG
  ) {
    return null;
  }

  const roundedTilt = Math.round(pvTiltDeg * 10) / 10;
  return {
    id: 'issue-tilt-low',
    severity: 'INFO',
    code: 'INFO_TILT_LOW',
    componentId: 'pv_module',
    title: 'Kemiringan Panel Surya Kurang dari 10 Derajat',
    message: `Sudut kemiringan efektif panel saat ini (${roundedTilt} derajat) berada di bawah 10 derajat. Di iklim tropis, kemiringan terlalu landai berisiko menimbulkan genangan air hujan dan penumpukan debu pada tepi bingkai panel.`,
    recommendation: `Atur kemiringan panel minimal ${MIN_TROPICAL_SELF_CLEANING_TILT_DEG} - ${RECOMMENDED_TROPICAL_TILT_MAX_DEG} derajat agar air hujan dapat mengalir lancar dan membersihkan permukaan kaca secara alami (self-cleaning).`,
  };
}
