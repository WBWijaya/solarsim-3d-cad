import { SOLAR_CATALOG } from '@/data/catalog';
import { SCENARIO_PRESETS } from '@/data/scenarios';
import {
  DEFAULT_BREAKERS_STATE,
  DEFAULT_VISIBLE_LAYERS,
  SCENARIO_ROOF_LIMITS,
  getDefaultPvTiltDeg,
  type ActiveTool,
  type CameraPreset,
  type DcCableSizeMm2,
  type SolarProjectData,
  type SolarSimulatorState,
} from '@/store/useSolarStore';
import type {
  LoadApplianceItem,
  RoofType,
  ScenarioId,
  SystemTopology,
} from '@/types/solar';

export const PROJECT_FILE_FORMAT = 'solarsim-3d-project' as const;
export const PROJECT_FILE_VERSION = 1 as const;

export interface SolarProjectFile {
  format: typeof PROJECT_FILE_FORMAT;
  version: typeof PROJECT_FILE_VERSION;
  exportedAt: string;
  projectName: string;
  data: SolarProjectData;
}

export type ParseProjectResult =
  | { ok: true; project: SolarProjectFile }
  | { ok: false; error: string };

const VALID_SCENARIOS: ScenarioId[] = [
  'SCEN_HOUSE',
  'SCEN_CLUSTER',
  'SCEN_OFFICE',
  'SCEN_INDUSTRY',
  'SCEN_UTILITY',
];

const VALID_TOPOLOGIES: SystemTopology[] = ['ON_GRID', 'HYBRID', 'OFF_GRID'];

const VALID_ROOF_TYPES: RoofType[] = [
  'PITCHED_METAL',
  'PITCHED_TILE',
  'FLAT_CONCRETE',
  'STANDING_SEAM',
  'GROUND_MOUNT',
];

const VALID_DC_CABLE_SIZES: DcCableSizeMm2[] = [4, 6, 10, 16];

const VALID_ACTIVE_TOOLS: ActiveTool[] = [
  'ORBIT',
  'EXPLODE',
  'WIRING',
  'MEASURE',
];

const VALID_CAMERA_PRESETS: CameraPreset[] = [
  'ISO',
  'ROOF',
  'BOS_ROOM',
  'EXPLODED',
  'TOP',
];

const VALID_APPLIANCE_CATEGORIES: LoadApplianceItem['category'][] = [
  'cooling',
  'lighting',
  'motor_pump',
  'electronics',
  'industrial_machinery',
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function formatDateYmd(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function extractProjectSnapshot(
  state: SolarSimulatorState,
): SolarProjectData {
  return {
    scenarioId: state.scenarioId,
    topology: state.topology,
    roofType: state.roofType,
    roofTiltDeg: state.roofTiltDeg,
    pvTiltDeg: state.pvTiltDeg,
    roofAzimuthDeg: state.roofAzimuthDeg,
    locationPsh: state.locationPsh,
    timeOfDayHours: state.timeOfDayHours,
    shadingFactor: state.shadingFactor,
    treeOffset: [state.treeOffset[0], state.treeOffset[1]],
    trackerEnabled: state.trackerEnabled,

    loadInputMode: state.loadInputMode,
    quickDailyKwh: state.quickDailyKwh,
    quickPeakWatt: state.quickPeakWatt,
    appliances: state.appliances.map((item) => ({ ...item })),

    selectedPvId: state.selectedPvId,
    selectedInverterId: state.selectedInverterId,
    selectedSccId: state.selectedSccId,
    selectedBatteryId: state.selectedBatteryId,
    inverterCount: state.inverterCount,
    batteryUnitCount: state.batteryUnitCount,
    arrayRows: state.arrayRows,
    arrayCols: state.arrayCols,
    stringsInParallel: state.stringsInParallel,
    dcCableSizeMm2: state.dcCableSizeMm2,
    dcCableLengthM: state.dcCableLengthM,
    acCableSizeMm2: state.acCableSizeMm2,
    acCableLengthM: state.acCableLengthM,
    customUnitPrices: { ...state.customUnitPrices },

    activeTool: state.activeTool,
    cameraPreset: state.cameraPreset,
    selectedComponent3D: state.selectedComponent3D,
    explodedTargets: { ...state.explodedTargets },
    breakersClosed: { ...state.breakersClosed },
    visibleLayers: { ...state.visibleLayers },
  };
}

/**
 * Mengubah state proyek saat ini menjadi string JSON berformat .solarproj.json.
 */
export function serializeProject(
  state: SolarSimulatorState,
  projectName?: string,
): string {
  const preset = SCENARIO_PRESETS[state.scenarioId];
  const payload: SolarProjectFile = {
    format: PROJECT_FILE_FORMAT,
    version: PROJECT_FILE_VERSION,
    exportedAt: new Date().toISOString(),
    projectName: projectName?.trim() || `Proyek PLTS ${preset.name}`,
    data: extractProjectSnapshot(state),
  };

  return JSON.stringify(payload, null, 2);
}

function validateAppliances(raw: unknown): LoadApplianceItem[] | null {
  if (!Array.isArray(raw)) return null;

  const validated: LoadApplianceItem[] = [];
  for (const item of raw) {
    if (!isRecord(item)) return null;
    if (typeof item.id !== 'string' || typeof item.name !== 'string') {
      return null;
    }
    if (
      typeof item.category !== 'string' ||
      !VALID_APPLIANCE_CATEGORIES.includes(
        item.category as LoadApplianceItem['category'],
      )
    ) {
      return null;
    }
    if (
      !isFiniteNumber(item.ratedWatt) ||
      item.ratedWatt < 0 ||
      !isFiniteNumber(item.surgeMultiplier) ||
      item.surgeMultiplier < 1 ||
      !isFiniteNumber(item.quantity) ||
      item.quantity < 0 ||
      !isFiniteNumber(item.dayHours) ||
      item.dayHours < 0 ||
      !isFiniteNumber(item.nightHours) ||
      item.nightHours < 0 ||
      !isFiniteNumber(item.powerFactor) ||
      item.powerFactor <= 0 ||
      item.powerFactor > 1
    ) {
      return null;
    }

    validated.push({
      id: item.id,
      name: item.name,
      category: item.category as LoadApplianceItem['category'],
      ratedWatt: item.ratedWatt,
      surgeMultiplier: item.surgeMultiplier,
      quantity: item.quantity,
      dayHours: item.dayHours,
      nightHours: item.nightHours,
      powerFactor: item.powerFactor,
    });
  }

  return validated;
}

/**
 * Memvalidasi dan mem-parsing konten file .solarproj.json secara aman.
 */
export function parseProjectJson(rawJson: string): ParseProjectResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      error: 'Format JSON tidak valid. Pastikan file .solarproj.json tidak rusak.',
    };
  }

  if (!isRecord(parsed)) {
    return { ok: false, error: 'Struktur root proyek harus berupa objek JSON.' };
  }

  if (parsed.format !== PROJECT_FILE_FORMAT) {
    return {
      ok: false,
      error: `Format file tidak dikenali. Diharapkan "${PROJECT_FILE_FORMAT}".`,
    };
  }

  if (parsed.version !== PROJECT_FILE_VERSION) {
    return {
      ok: false,
      error: `Versi proyek tidak didukung (versi ${String(parsed.version)}).`,
    };
  }

  if (!isRecord(parsed.data)) {
    return { ok: false, error: 'Bagian data proyek tidak ditemukan.' };
  }

  const d = parsed.data;

  if (
    typeof d.scenarioId !== 'string' ||
    !VALID_SCENARIOS.includes(d.scenarioId as ScenarioId)
  ) {
    return { ok: false, error: 'ID skenario proyek tidak valid.' };
  }

  if (
    typeof d.topology !== 'string' ||
    !VALID_TOPOLOGIES.includes(d.topology as SystemTopology)
  ) {
    return { ok: false, error: 'Topologi sistem tidak valid.' };
  }

  if (
    typeof d.roofType !== 'string' ||
    !VALID_ROOF_TYPES.includes(d.roofType as RoofType)
  ) {
    return { ok: false, error: 'Tipe atap tidak valid.' };
  }

  if (
    !isFiniteNumber(d.arrayRows) ||
    d.arrayRows < 1 ||
    !isFiniteNumber(d.arrayCols) ||
    d.arrayCols < 1 ||
    !isFiniteNumber(d.stringsInParallel) ||
    d.stringsInParallel < 1
  ) {
    return {
      ok: false,
      error: 'Konfigurasi array panel (rows/cols/strings) harus bernilai minimal 1.',
    };
  }

  if (
    !isFiniteNumber(d.dcCableSizeMm2) ||
    !VALID_DC_CABLE_SIZES.includes(d.dcCableSizeMm2 as DcCableSizeMm2)
  ) {
    return {
      ok: false,
      error: 'Ukuran kabel DC harus salah satu dari 4, 6, 10, atau 16 mm2.',
    };
  }

  if (!isFiniteNumber(d.dcCableLengthM) || d.dcCableLengthM <= 0) {
    return { ok: false, error: 'Panjang kabel DC harus lebih besar dari 0 meter.' };
  }

  const appliances = validateAppliances(d.appliances);
  if (!appliances) {
    return { ok: false, error: 'Daftar peralatan beban listrik tidak valid.' };
  }

  const pvValid =
    typeof d.selectedPvId === 'string' &&
    SOLAR_CATALOG.pvModules.some((item) => item.id === d.selectedPvId);
  const invValid =
    typeof d.selectedInverterId === 'string' &&
    SOLAR_CATALOG.inverters.some((item) => item.id === d.selectedInverterId);

  if (!pvValid || !invValid) {
    return {
      ok: false,
      error: 'ID modul PV atau inverter tidak ditemukan pada katalog perangkat.',
    };
  }

  const sccId =
    typeof d.selectedSccId === 'string' &&
    SOLAR_CATALOG.sccs.some((item) => item.id === d.selectedSccId)
      ? d.selectedSccId
      : null;

  const batteryId =
    typeof d.selectedBatteryId === 'string' &&
    SOLAR_CATALOG.batteries.some((item) => item.id === d.selectedBatteryId)
      ? d.selectedBatteryId
      : null;

  const treeOffset: [number, number] =
    Array.isArray(d.treeOffset) &&
    d.treeOffset.length === 2 &&
    isFiniteNumber(d.treeOffset[0]) &&
    isFiniteNumber(d.treeOffset[1])
      ? [d.treeOffset[0], d.treeOffset[1]]
      : [0, 0];

  const breakersRaw = isRecord(d.breakersClosed) ? d.breakersClosed : {};
  const layersRaw = isRecord(d.visibleLayers) ? d.visibleLayers : {};
  const explodedRaw = isRecord(d.explodedTargets) ? d.explodedTargets : {};
  const customPricesRaw = isRecord(d.customUnitPrices)
    ? d.customUnitPrices
    : {};

  const explodedTargets: Record<string, boolean> = {};
  for (const [key, val] of Object.entries(explodedRaw)) {
    if (typeof val === 'boolean') {
      explodedTargets[key] = val;
    }
  }

  const customUnitPrices: Record<string, number> = {};
  for (const [sku, price] of Object.entries(customPricesRaw)) {
    if (isFiniteNumber(price) && price >= 0) {
      customUnitPrices[sku] = Math.round(price);
    }
  }

  const scenarioId = d.scenarioId as ScenarioId;
  const roofLimit = SCENARIO_ROOF_LIMITS[scenarioId];

  const data: SolarProjectData = {
    scenarioId,
    topology: d.topology as SystemTopology,
    roofType: d.roofType as RoofType,
    roofTiltDeg: isFiniteNumber(d.roofTiltDeg)
      ? d.roofTiltDeg
      : roofLimit.roofSlopeDeg,
    pvTiltDeg:
      isFiniteNumber(d.pvTiltDeg) && d.pvTiltDeg >= 0 && d.pvTiltDeg <= 30
        ? d.pvTiltDeg
        : getDefaultPvTiltDeg(scenarioId),
    roofAzimuthDeg: isFiniteNumber(d.roofAzimuthDeg) ? d.roofAzimuthDeg : 0,
    locationPsh: isFiniteNumber(d.locationPsh) ? d.locationPsh : 4.5,
    timeOfDayHours: isFiniteNumber(d.timeOfDayHours) ? d.timeOfDayHours : 12,
    shadingFactor:
      isFiniteNumber(d.shadingFactor) &&
      d.shadingFactor >= 0 &&
      d.shadingFactor <= 1
        ? d.shadingFactor
        : 0,
    treeOffset,
    trackerEnabled:
      typeof d.trackerEnabled === 'boolean' ? d.trackerEnabled : false,

    loadInputMode:
      d.loadInputMode === 'QUICK' ? 'QUICK' : 'CUSTOM_APPLIANCES',
    quickDailyKwh: isFiniteNumber(d.quickDailyKwh) ? d.quickDailyKwh : 20,
    quickPeakWatt: isFiniteNumber(d.quickPeakWatt) ? d.quickPeakWatt : 3000,
    appliances,

    selectedPvId: d.selectedPvId as string,
    selectedInverterId: d.selectedInverterId as string,
    selectedSccId: sccId,
    selectedBatteryId: batteryId,
    inverterCount:
      isFiniteNumber(d.inverterCount) && d.inverterCount >= 1
        ? Math.floor(d.inverterCount)
        : 1,
    batteryUnitCount:
      isFiniteNumber(d.batteryUnitCount) && d.batteryUnitCount >= 0
        ? Math.floor(d.batteryUnitCount)
        : 0,
    arrayRows: Math.floor(d.arrayRows),
    arrayCols: Math.floor(d.arrayCols),
    stringsInParallel: Math.floor(d.stringsInParallel),
    dcCableSizeMm2: d.dcCableSizeMm2 as DcCableSizeMm2,
    dcCableLengthM: d.dcCableLengthM,
    acCableSizeMm2:
      isFiniteNumber(d.acCableSizeMm2) && d.acCableSizeMm2 > 0
        ? d.acCableSizeMm2
        : 6,
    acCableLengthM:
      isFiniteNumber(d.acCableLengthM) && d.acCableLengthM > 0
        ? d.acCableLengthM
        : 12,
    customUnitPrices,

    activeTool:
      typeof d.activeTool === 'string' &&
      VALID_ACTIVE_TOOLS.includes(d.activeTool as ActiveTool)
        ? (d.activeTool as ActiveTool)
        : 'ORBIT',
    cameraPreset:
      typeof d.cameraPreset === 'string' &&
      VALID_CAMERA_PRESETS.includes(d.cameraPreset as CameraPreset)
        ? (d.cameraPreset as CameraPreset)
        : 'ISO',
    selectedComponent3D:
      typeof d.selectedComponent3D === 'string' ? d.selectedComponent3D : null,
    explodedTargets,
    breakersClosed: {
      dc_mcb_main:
        typeof breakersRaw.dc_mcb_main === 'boolean'
          ? breakersRaw.dc_mcb_main
          : DEFAULT_BREAKERS_STATE.dc_mcb_main,
      ac_mccb_main:
        typeof breakersRaw.ac_mccb_main === 'boolean'
          ? breakersRaw.ac_mccb_main
          : DEFAULT_BREAKERS_STATE.ac_mccb_main,
      battery_breaker:
        typeof breakersRaw.battery_breaker === 'boolean'
          ? breakersRaw.battery_breaker
          : DEFAULT_BREAKERS_STATE.battery_breaker,
    },
    visibleLayers: {
      layer_environment:
        typeof layersRaw.layer_environment === 'boolean'
          ? layersRaw.layer_environment
          : DEFAULT_VISIBLE_LAYERS.layer_environment,
      layer_anchoring:
        typeof layersRaw.layer_anchoring === 'boolean'
          ? layersRaw.layer_anchoring
          : DEFAULT_VISIBLE_LAYERS.layer_anchoring,
      layer_rails:
        typeof layersRaw.layer_rails === 'boolean'
          ? layersRaw.layer_rails
          : DEFAULT_VISIBLE_LAYERS.layer_rails,
      layer_pv_modules:
        typeof layersRaw.layer_pv_modules === 'boolean'
          ? layersRaw.layer_pv_modules
          : DEFAULT_VISIBLE_LAYERS.layer_pv_modules,
      layer_wiring:
        typeof layersRaw.layer_wiring === 'boolean'
          ? layersRaw.layer_wiring
          : DEFAULT_VISIBLE_LAYERS.layer_wiring,
      layer_bos_equipment:
        typeof layersRaw.layer_bos_equipment === 'boolean'
          ? layersRaw.layer_bos_equipment
          : DEFAULT_VISIBLE_LAYERS.layer_bos_equipment,
    },
  };

  const projectName =
    typeof parsed.projectName === 'string' && parsed.projectName.trim()
      ? parsed.projectName.trim()
      : `Proyek PLTS ${SCENARIO_PRESETS[data.scenarioId].name}`;

  const exportedAt =
    typeof parsed.exportedAt === 'string'
      ? parsed.exportedAt
      : new Date().toISOString();

  return {
    ok: true,
    project: {
      format: PROJECT_FILE_FORMAT,
      version: PROJECT_FILE_VERSION,
      exportedAt,
      projectName,
      data,
    },
  };
}

function sanitizeProjectFilenameBase(raw: string): string {
  return raw
    .replace(/_/g, ' ')
    .replace(/[^a-zA-Z0-9\s-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getProjectFilename(
  scenarioId: ScenarioId,
  projectName?: string,
  date: Date = new Date(),
): string {
  const preset = SCENARIO_PRESETS[scenarioId];
  const defaultBase = `Proyek PLTS ${preset ? preset.name : 'SolarSim'}`;
  const cleanBase =
    sanitizeProjectFilenameBase(projectName?.trim() || defaultBase) ||
    'Proyek PLTS';
  return `${cleanBase} ${formatDateYmd(date)}.solarproj.json`;
}

/**
 * Mengunduh file .solarproj.json di browser dengan nama file rapi tanpa underscore.
 */
export function downloadProjectFile(
  state: SolarSimulatorState,
  projectName?: string,
  date: Date = new Date(),
): string {
  const json = serializeProject(state, projectName);
  const filename = getProjectFilename(state.scenarioId, projectName, date);

  if (typeof document !== 'undefined' && typeof Blob !== 'undefined') {
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return filename;
}

/**
 * Membaca dan memvalidasi file .solarproj.json dari input upload browser.
 */
export async function readProjectFile(file: File): Promise<ParseProjectResult> {
  try {
    const text = await file.text();
    return parseProjectJson(text);
  } catch {
    return {
      ok: false,
      error: 'Gagal membaca file proyek dari perangkat.',
    };
  }
}
