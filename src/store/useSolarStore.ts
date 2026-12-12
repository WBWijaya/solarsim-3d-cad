import { create } from 'zustand';
import { SOLAR_CATALOG } from '@/data/catalog';
import { SCENARIO_PRESETS } from '@/data/scenarios';
import { runFullSolarSimulation } from '@/engine/index';
import type {
  BOMItem,
  BatterySpec,
  ElectricalSummaryResult,
  HourlySimPoint,
  InverterSpec,
  LoadApplianceItem,
  PVModuleSpec,
  RoofType,
  SCCSpec,
  ScenarioId,
  SystemTopology,
  ValidationIssue,
} from '@/types/solar';

export type ActiveTool = 'ORBIT' | 'EXPLODE' | 'WIRING' | 'MEASURE';

export type CameraPreset = 'ISO' | 'ROOF' | 'BOS_ROOM' | 'EXPLODED' | 'TOP';

export type ThemeMode = 'light' | 'dark';

export type BreakerId = 'dc_mcb_main' | 'ac_mccb_main' | 'battery_breaker';

export interface BreakersState {
  dc_mcb_main: boolean;
  ac_mccb_main: boolean;
  battery_breaker: boolean;
}

export type LayerId =
  | 'layer_environment'
  | 'layer_anchoring'
  | 'layer_rails'
  | 'layer_pv_modules'
  | 'layer_wiring'
  | 'layer_bos_equipment';

export interface VisibleLayersState {
  layer_environment: boolean;
  layer_anchoring: boolean;
  layer_rails: boolean;
  layer_pv_modules: boolean;
  layer_wiring: boolean;
  layer_bos_equipment: boolean;
}

export type DcCableSizeMm2 = 4 | 6 | 10 | 16;

export interface ScenarioRoofLimit {
  maxRows: number;
  maxCols: number;
  usableWidthM: number;
  usableLengthM: number;
  roofSlopeDeg: number;
}

export const SCENARIO_ROOF_LIMITS: Record<ScenarioId, ScenarioRoofLimit> = {
  SCEN_HOUSE: {
    maxRows: 3,
    maxCols: 6,
    usableWidthM: 7.4,
    usableLengthM: 7.4,
    roofSlopeDeg: 22,
  },
  SCEN_CLUSTER: {
    maxRows: 4,
    maxCols: 12,
    usableWidthM: 15.0,
    usableLengthM: 10.0,
    roofSlopeDeg: 25,
  },
  SCEN_OFFICE: {
    maxRows: 7,
    maxCols: 10,
    usableWidthM: 14.0,
    usableLengthM: 19.0,
    roofSlopeDeg: 0,
  },
  SCEN_INDUSTRY: {
    maxRows: 10,
    maxCols: 22,
    usableWidthM: 28.0,
    usableLengthM: 26.0,
    roofSlopeDeg: 8,
  },
  SCEN_UTILITY: {
    maxRows: 30,
    maxCols: 40,
    usableWidthM: 60.0,
    usableLengthM: 80.0,
    roofSlopeDeg: 0,
  },
};

export interface SolarProjectData {
  scenarioId: ScenarioId;
  topology: SystemTopology;
  roofType: RoofType;
  roofTiltDeg: number; // Kemiringan atap arsitektural statis per skenario
  pvTiltDeg: number; // Kemiringan bracket/panel PV relatif terhadap atap/tanah (0..30 deg)
  roofAzimuthDeg: number;
  locationPsh: number;
  timeOfDayHours: number;
  shadingFactor: number;
  treeOffset: [number, number];
  trackerEnabled: boolean;

  loadInputMode: 'QUICK' | 'CUSTOM_APPLIANCES';
  quickDailyKwh: number;
  quickPeakWatt: number;
  appliances: LoadApplianceItem[];

  selectedPvId: string;
  selectedInverterId: string;
  selectedSccId: string | null;
  selectedBatteryId: string | null;
  inverterCount: number;
  batteryUnitCount: number;
  arrayRows: number;
  arrayCols: number;
  stringsInParallel: number;
  dcCableSizeMm2: DcCableSizeMm2;
  dcCableLengthM: number;
  acCableSizeMm2: number;
  acCableLengthM: number;
  customUnitPrices: Record<string, number>;
  includeMonitoring?: boolean;

  activeTool: ActiveTool;
  cameraPreset: CameraPreset;
  selectedComponent3D: string | null;
  explodedTargets: Record<string, boolean>;
  breakersClosed: BreakersState;
  visibleLayers: VisibleLayersState;
}

export interface SolarSimulatorState extends SolarProjectData {
  // Status batas atap & preferensi Studio CAD V2 + v1.0.0
  roofLimitClamped: boolean;
  hasCompletedWizard: boolean;
  themeMode: ThemeMode;
  showXrayPv: boolean;
  includeMonitoring: boolean;

  // Hasil kalkulasi otomatis (Derived / Recomputed)
  electricalSummary: ElectricalSummaryResult;
  validationIssues: ValidationIssue[];
  bomItems: BOMItem[];
  hourlyProfile24h: HourlySimPoint[];
  lastRecalcMs: number;

  // Actions
  setScenario: (id: ScenarioId) => void;
  setTopology: (topology: SystemTopology) => void;
  setRoofType: (roofType: RoofType) => void;
  setRoofTiltDeg: (tiltDeg: number) => void;
  setPvTiltDeg: (deg: number) => void;
  setRoofAzimuthDeg: (azimuthDeg: number) => void;
  setLocationPsh: (psh: number) => void;
  setTimeOfDayHours: (hours: number) => void;
  setShadingFactor: (factor: number) => void;
  setTreeOffset: (offset: [number, number]) => void;
  setTrackerEnabled: (enabled: boolean) => void;

  setLoadInputMode: (mode: 'QUICK' | 'CUSTOM_APPLIANCES') => void;
  setQuickLoad: (dailyKwh: number, peakWatt: number) => void;
  addAppliance: (item: LoadApplianceItem) => void;
  updateAppliance: (
    id: string,
    patch: Partial<Omit<LoadApplianceItem, 'id'>>,
  ) => void;
  removeAppliance: (id: string) => void;

  setSelectedPvId: (id: string) => void;
  setSelectedInverterId: (id: string) => void;
  setSelectedSccId: (id: string | null) => void;
  setSelectedBatteryId: (id: string | null) => void;
  setInverterCount: (count: number) => void;
  setBatteryUnitCount: (count: number) => void;
  setArrayLayout: (
    rows: number,
    cols: number,
    stringsInParallel?: number,
  ) => void;
  setArrayDimensions: (
    rows: number,
    cols: number,
    stringsInParallel?: number,
  ) => void;
  setStringsInParallel: (strings: number) => void;
  setDcCable: (sizeMm2: DcCableSizeMm2, lengthM: number) => void;
  setAcCable: (sizeMm2: number, lengthM: number) => void;
  setBomUnitPrice: (sku: string, priceIdr: number) => void;
  resetCustomPrices: () => void;

  setActiveTool: (tool: ActiveTool) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  setSelectedComponent3D: (componentId: string | null) => void;
  toggleExplode: (componentId: string) => void;
  setAllExploded: (exploded: boolean) => void;
  toggleBreaker: (breakerId: BreakerId) => void;
  setLayerVisibility: (layerId: LayerId, visible: boolean) => void;
  toggleLayerVisibility: (layerId: LayerId) => void;
  setHasCompletedWizard: (completed: boolean) => void;
  setThemeMode: (mode: ThemeMode) => void;
  toggleThemeMode: () => void;
  toggleXrayPv: () => void;
  setIncludeMonitoring: (v: boolean) => void;

  applyAutoSizing: () => void;
  loadProjectData: (data: Partial<SolarProjectData>) => void;
  resetCurrentScenario: () => void;
  recalculateAll: () => void;
}

export const DEFAULT_BREAKERS_STATE: BreakersState = {
  dc_mcb_main: true,
  ac_mccb_main: true,
  battery_breaker: true,
};

export const DEFAULT_VISIBLE_LAYERS: VisibleLayersState = {
  layer_environment: true,
  layer_anchoring: true,
  layer_rails: true,
  layer_pv_modules: true,
  layer_wiring: true,
  layer_bos_equipment: true,
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function cloneAppliances(items: LoadApplianceItem[]): LoadApplianceItem[] {
  return items.map((item) => ({ ...item }));
}

export function getDefaultPvTiltDeg(scenarioId: ScenarioId): number {
  const limit = SCENARIO_ROOF_LIMITS[scenarioId] ?? SCENARIO_ROOF_LIMITS.SCEN_HOUSE;
  return limit.roofSlopeDeg === 0 ? 10 : 0;
}

export function getDefaultIncludeMonitoring(scenarioId: ScenarioId): boolean {
  return (
    scenarioId === 'SCEN_OFFICE' ||
    scenarioId === 'SCEN_INDUSTRY' ||
    scenarioId === 'SCEN_UTILITY'
  );
}

export function getEffectivePvTiltDeg(
  roofTiltDeg: number,
  pvTiltDeg: number,
): number {
  return clamp(roofTiltDeg + pvTiltDeg, 0, 60);
}

export function resolvePvModule(id: string): PVModuleSpec {
  return (
    SOLAR_CATALOG.pvModules.find((item) => item.id === id) ??
    SOLAR_CATALOG.pvModules[0]
  );
}

export function resolveInverter(id: string): InverterSpec {
  return (
    SOLAR_CATALOG.inverters.find((item) => item.id === id) ??
    SOLAR_CATALOG.inverters[0]
  );
}

export function resolveScc(id: string | null): SCCSpec | null {
  if (!id) return null;
  return SOLAR_CATALOG.sccs.find((item) => item.id === id) ?? null;
}

export function resolveBattery(id: string | null): BatterySpec | null {
  if (!id) return null;
  return SOLAR_CATALOG.batteries.find((item) => item.id === id) ?? null;
}

function getDefaultAcCableSpec(inverter: InverterSpec): {
  sizeMm2: number;
  lengthM: number;
} {
  if (inverter.ratedAcPowerW >= 100000) {
    return { sizeMm2: 95, lengthM: 25 };
  }
  if (inverter.ratedAcPowerW >= 25000) {
    return { sizeMm2: 25, lengthM: 20 };
  }
  return { sizeMm2: 6, lengthM: 12 };
}

function createScenarioData(scenarioId: ScenarioId): SolarProjectData {
  const preset = SCENARIO_PRESETS[scenarioId] ?? SCENARIO_PRESETS.SCEN_HOUSE;
  const limit = SCENARIO_ROOF_LIMITS[preset.id] ?? SCENARIO_ROOF_LIMITS.SCEN_HOUSE;
  const inverter = resolveInverter(preset.defaultInverterId);
  const acSpec = getDefaultAcCableSpec(inverter);

  const safeRows = clamp(preset.defaultRows, 1, limit.maxRows);
  const safeCols = clamp(preset.defaultCols, 1, limit.maxCols);
  const totalPanels = safeRows * safeCols;
  const safeStrings =
    totalPanels % preset.defaultStringsInParallel === 0 &&
    preset.defaultStringsInParallel <= totalPanels
      ? preset.defaultStringsInParallel
      : clamp(safeRows, 1, totalPanels);

  return {
    scenarioId: preset.id,
    topology: preset.defaultTopology,
    roofType: preset.defaultRoofType,
    roofTiltDeg: limit.roofSlopeDeg,
    pvTiltDeg: getDefaultPvTiltDeg(preset.id),
    roofAzimuthDeg: preset.defaultRoofAzimuthDeg,
    locationPsh: 4.5,
    timeOfDayHours: 12.0,
    shadingFactor: 0.0,
    treeOffset: [0, 0],
    trackerEnabled: false,

    loadInputMode: 'CUSTOM_APPLIANCES',
    quickDailyKwh: 20,
    quickPeakWatt: 3000,
    appliances: cloneAppliances(preset.defaultAppliances),

    selectedPvId: preset.defaultPvId,
    selectedInverterId: preset.defaultInverterId,
    selectedSccId: preset.defaultSccId,
    selectedBatteryId: preset.defaultBatteryId,
    inverterCount: 1,
    batteryUnitCount: preset.defaultBatteryCount,
    arrayRows: safeRows,
    arrayCols: safeCols,
    stringsInParallel: safeStrings,
    dcCableSizeMm2: preset.defaultDcCableSizeMm2,
    dcCableLengthM: preset.defaultDcCableLengthM,
    acCableSizeMm2: acSpec.sizeMm2,
    acCableLengthM: acSpec.lengthM,
    customUnitPrices: {},
    includeMonitoring: getDefaultIncludeMonitoring(preset.id),

    activeTool: 'ORBIT',
    cameraPreset: 'ISO',
    selectedComponent3D: null,
    explodedTargets: {},
    breakersClosed: { ...DEFAULT_BREAKERS_STATE },
    visibleLayers: { ...DEFAULT_VISIBLE_LAYERS },
  };
}

function applyCustomBomPrices(
  bomItems: BOMItem[],
  customUnitPrices: Record<string, number>,
): { bomItems: BOMItem[]; totalCapexIdr: number } {
  const hasOverrides = Object.keys(customUnitPrices).length > 0;
  if (!hasOverrides) {
    const total = bomItems.reduce((sum, item) => sum + item.totalPriceIdr, 0);
    return { bomItems, totalCapexIdr: total };
  }

  let totalCapexIdr = 0;
  const updatedItems = bomItems.map((item) => {
    const override = customUnitPrices[item.sku];
    if (
      typeof override === 'number' &&
      Number.isFinite(override) &&
      override >= 0
    ) {
      const unitPriceIdr = Math.round(override);
      const totalPriceIdr = unitPriceIdr * item.quantity;
      totalCapexIdr += totalPriceIdr;
      return {
        ...item,
        unitPriceIdr,
        totalPriceIdr,
      };
    }
    totalCapexIdr += item.totalPriceIdr;
    return item;
  });

  return { bomItems: updatedItems, totalCapexIdr };
}

function computeDerived(data: SolarProjectData): {
  electricalSummary: ElectricalSummaryResult;
  validationIssues: ValidationIssue[];
  bomItems: BOMItem[];
  hourlyProfile24h: HourlySimPoint[];
  lastRecalcMs: number;
} {
  const start = nowMs();

  const pvModule = resolvePvModule(data.selectedPvId);
  const inverter = resolveInverter(data.selectedInverterId);
  const scc = resolveScc(data.selectedSccId);
  const battery = resolveBattery(data.selectedBatteryId);

  const combinedPvTilt = getEffectivePvTiltDeg(
    data.roofTiltDeg,
    data.pvTiltDeg,
  );
  const effectiveTiltDeg = data.trackerEnabled
    ? clamp(Math.max(10, combinedPvTilt), 5, 45)
    : combinedPvTilt;

  const result = runFullSolarSimulation({
    scenarioId: data.scenarioId,
    topology: data.topology,
    roofType: data.roofType,
    roofTiltDeg: effectiveTiltDeg,
    pvTiltDeg: effectiveTiltDeg,
    roofAzimuthDeg: data.roofAzimuthDeg,
    locationPsh: data.locationPsh,
    shadingFactor: clamp(data.shadingFactor, 0, 1),
    dcBreakerClosed: data.breakersClosed.dc_mcb_main,
    includeMonitoring: data.includeMonitoring,

    loadInputMode: data.loadInputMode,
    appliances: data.appliances,
    quickDailyKwh: data.quickDailyKwh,
    quickPeakWatt: data.quickPeakWatt,

    pvModule,
    inverter,
    scc,
    battery,
    bosPrices: SOLAR_CATALOG.bosPrices,

    arrayRows: data.arrayRows,
    arrayCols: data.arrayCols,
    stringsInParallel: data.stringsInParallel,
    inverterCount: data.inverterCount,
    batteryUnitCount: data.batteryUnitCount,
    dcCableSizeMm2: data.dcCableSizeMm2,
    dcCableLengthM: data.dcCableLengthM,
    acCableLengthM: data.acCableLengthM,
    acCableSizeMm2: data.acCableSizeMm2,
  });

  // Terapkan override harga pasar kustom per SKU BOM
  const { bomItems, totalCapexIdr } = applyCustomBomPrices(
    result.bomItems,
    data.customUnitPrices,
  );

  const electricalSummary: ElectricalSummaryResult = {
    ...result.electricalSummary,
    totalCapexIdr,
  };

  // Terapkan isolasi breaker baterai & AC MCCB pada profil 24 jam tanpa menghapus item dari BOM
  let hourlyProfile24h = result.hourlyProfile24h;
  if (!data.breakersClosed.battery_breaker || !data.breakersClosed.ac_mccb_main) {
    hourlyProfile24h = result.hourlyProfile24h.map((pt) => ({
      ...pt,
      batteryPowerW: data.breakersClosed.battery_breaker ? pt.batteryPowerW : 0,
      gridPowerW: data.breakersClosed.ac_mccb_main ? pt.gridPowerW : 0,
    }));
  }

  const elapsed = Math.round((nowMs() - start) * 1000) / 1000;

  return {
    electricalSummary,
    validationIssues: result.validationIssues,
    bomItems,
    hourlyProfile24h,
    lastRecalcMs: elapsed,
  };
}

function extractProjectData(state: SolarSimulatorState): SolarProjectData {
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
    treeOffset: state.treeOffset,
    trackerEnabled: state.trackerEnabled,

    loadInputMode: state.loadInputMode,
    quickDailyKwh: state.quickDailyKwh,
    quickPeakWatt: state.quickPeakWatt,
    appliances: state.appliances,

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
    customUnitPrices: state.customUnitPrices,
    includeMonitoring: state.includeMonitoring,

    activeTool: state.activeTool,
    cameraPreset: state.cameraPreset,
    selectedComponent3D: state.selectedComponent3D,
    explodedTargets: state.explodedTargets,
    breakersClosed: state.breakersClosed,
    visibleLayers: state.visibleLayers,
  };
}

const initialProjectData = createScenarioData('SCEN_HOUSE');
const initialDerived = computeDerived(initialProjectData);

export const useSolarStore = create<SolarSimulatorState>((set, get) => {
  const applyMutation = (
    patch: Partial<SolarProjectData>,
    extraState?: Partial<Pick<SolarSimulatorState, 'roofLimitClamped'>>,
  ) => {
    const currentData = extractProjectData(get());
    const nextData: SolarProjectData = {
      ...currentData,
      ...patch,
    };
    const derived = computeDerived(nextData);
    set({
      ...patch,
      ...(extraState ?? {}),
      ...derived,
    });
  };

  const setClampedArrayDimensions = (
    rows: number,
    cols: number,
    stringsInParallel?: number,
  ) => {
    const state = get();
    const limit = SCENARIO_ROOF_LIMITS[state.scenarioId];
    const requestedRows = Math.max(1, Math.floor(rows));
    const requestedCols = Math.max(1, Math.floor(cols));
    const safeRows = clamp(requestedRows, 1, limit.maxRows);
    const safeCols = clamp(requestedCols, 1, limit.maxCols);
    const roofLimitClamped =
      requestedRows > limit.maxRows || requestedCols > limit.maxCols;

    const totalPanels = safeRows * safeCols;
    const safeStrings =
      stringsInParallel !== undefined
        ? clamp(Math.floor(stringsInParallel), 1, totalPanels)
        : clamp(state.stringsInParallel, 1, totalPanels);

    applyMutation(
      {
        arrayRows: safeRows,
        arrayCols: safeCols,
        stringsInParallel: safeStrings,
      },
      { roofLimitClamped },
    );
  };

  return {
    ...initialProjectData,
    roofLimitClamped: false,
    hasCompletedWizard: false,
    themeMode: 'light',
    showXrayPv: false,
    includeMonitoring: initialProjectData.includeMonitoring ?? false,
    ...initialDerived,

    setScenario: (id) => {
      const nextData = createScenarioData(id);
      const derived = computeDerived(nextData);
      set({
        ...nextData,
        includeMonitoring:
          nextData.includeMonitoring ?? getDefaultIncludeMonitoring(id),
        roofLimitClamped: false,
        ...derived,
      });
    },

    setTopology: (topology) => {
      const state = get();
      const currentInv = resolveInverter(state.selectedInverterId);
      const pv = resolvePvModule(state.selectedPvId);
      const installedPvWp = state.arrayRows * state.arrayCols * pv.pmaxW;
      const minNeededAcW = Math.max(
        state.electricalSummary.sizingRecommendation.minInverterW,
        installedPvWp / 1.35,
      );

      const matchingInverters = SOLAR_CATALOG.inverters
        .filter((inv) => inv.type === topology)
        .sort((a, b) => a.ratedAcPowerW - b.ratedAcPowerW);

      const bestMatch =
        matchingInverters.find(
          (inv) =>
            inv.ratedAcPowerW >= minNeededAcW &&
            inv.maxInputCurrentPerMpptA >= pv.impA &&
            inv.maxIscPerMpptA >= pv.iscA * 1.25,
        ) ??
        matchingInverters.find((inv) => inv.ratedAcPowerW >= minNeededAcW) ??
        matchingInverters[matchingInverters.length - 1];

      const nextInverter =
        currentInv.type === topology
          ? currentInv
          : (bestMatch ?? currentInv);
      const nextInverterCount =
        nextInverter.ratedAcPowerW >= minNeededAcW
          ? 1
          : Math.max(1, Math.ceil(minNeededAcW / nextInverter.ratedAcPowerW));

      const nextBatteryId =
        topology === 'ON_GRID'
          ? null
          : (state.selectedBatteryId ?? 'batt_pylontech_5kwh');

      const nextBattery = resolveBattery(nextBatteryId);
      const recommendedBattUnits =
        nextBattery && state.electricalSummary.sizingRecommendation.requiredBatteryWh > 0
          ? Math.max(
              1,
              Math.ceil(
                state.electricalSummary.sizingRecommendation.requiredBatteryWh /
                  nextBattery.energyWh,
              ),
            )
          : 1;

      const nextBatteryCount =
        topology === 'ON_GRID'
          ? 0
          : Math.max(1, state.batteryUnitCount || recommendedBattUnits);

      // Untuk Off-Grid gunakan MPPT internal inverter (null) kecuali kapasitas kecil dengan SCC 450V yang kompatibel
      const nextSccId = topology === 'OFF_GRID' ? null : null;
      const acSpec = getDefaultAcCableSpec(nextInverter);

      applyMutation({
        topology,
        selectedInverterId: nextInverter.id,
        inverterCount: nextInverterCount,
        selectedBatteryId: nextBatteryId,
        batteryUnitCount: nextBatteryCount,
        selectedSccId: nextSccId,
        acCableSizeMm2: acSpec.sizeMm2,
        acCableLengthM: acSpec.lengthM,
      });
    },

    setRoofType: (roofType) => applyMutation({ roofType }),

    setRoofTiltDeg: (tiltDeg) =>
      applyMutation({ roofTiltDeg: clamp(tiltDeg, 0, 60) }),

    setPvTiltDeg: (deg) =>
      applyMutation({ pvTiltDeg: clamp(deg, 0, 30) }),

    setRoofAzimuthDeg: (azimuthDeg) =>
      applyMutation({ roofAzimuthDeg: clamp(azimuthDeg, -180, 180) }),

    setLocationPsh: (psh) =>
      applyMutation({ locationPsh: clamp(psh, 2.0, 7.0) }),

    setTimeOfDayHours: (hours) => {
      const clamped = clamp(hours, 0, 23.99);
      applyMutation({ timeOfDayHours: clamped });
    },

    setShadingFactor: (factor) =>
      applyMutation({ shadingFactor: clamp(factor, 0, 1) }),

    setTreeOffset: (offset) => {
      // Geser pohon peneduh di SCEN_HOUSE; jarak dekat atap mempengaruhi shadingFactor
      const [dx, dz] = offset;
      applyMutation({ treeOffset: [dx, dz] });
    },

    setTrackerEnabled: (enabled) => applyMutation({ trackerEnabled: enabled }),

    setLoadInputMode: (mode) => applyMutation({ loadInputMode: mode }),

    setQuickLoad: (dailyKwh, peakWatt) =>
      applyMutation({
        quickDailyKwh: Math.max(0.1, dailyKwh),
        quickPeakWatt: Math.max(50, peakWatt),
      }),

    addAppliance: (item) => {
      const state = get();
      applyMutation({
        appliances: [...state.appliances, { ...item }],
      });
    },

    updateAppliance: (id, patch) => {
      const state = get();
      applyMutation({
        appliances: state.appliances.map((item) =>
          item.id === id ? { ...item, ...patch } : item,
        ),
      });
    },

    removeAppliance: (id) => {
      const state = get();
      applyMutation({
        appliances: state.appliances.filter((item) => item.id !== id),
      });
    },

    setSelectedPvId: (id) => {
      const valid = resolvePvModule(id);
      applyMutation({ selectedPvId: valid.id });
    },

    setSelectedInverterId: (id) => {
      const valid = resolveInverter(id);
      const acSpec = getDefaultAcCableSpec(valid);
      applyMutation({
        selectedInverterId: valid.id,
        topology: valid.type,
        acCableSizeMm2: acSpec.sizeMm2,
        acCableLengthM: acSpec.lengthM,
        batteryUnitCount:
          valid.type === 'ON_GRID' ? 0 : Math.max(1, get().batteryUnitCount),
        selectedBatteryId:
          valid.type === 'ON_GRID'
            ? null
            : (get().selectedBatteryId ?? SOLAR_CATALOG.batteries[0].id),
      });
    },

    setSelectedSccId: (id) => {
      const valid = resolveScc(id);
      applyMutation({ selectedSccId: valid ? valid.id : null });
    },

    setSelectedBatteryId: (id) => {
      const valid = resolveBattery(id);
      applyMutation({
        selectedBatteryId: valid ? valid.id : null,
        batteryUnitCount: valid ? Math.max(1, get().batteryUnitCount) : 0,
      });
    },

    setInverterCount: (count) =>
      applyMutation({ inverterCount: Math.max(1, Math.floor(count)) }),

    setBatteryUnitCount: (count) =>
      applyMutation({ batteryUnitCount: Math.max(0, Math.floor(count)) }),

    setArrayLayout: setClampedArrayDimensions,

    setArrayDimensions: setClampedArrayDimensions,

    setStringsInParallel: (strings) => {
      const state = get();
      const totalPanels = state.arrayRows * state.arrayCols;
      applyMutation({
        stringsInParallel: clamp(Math.floor(strings), 1, totalPanels),
      });
    },

    setDcCable: (sizeMm2, lengthM) =>
      applyMutation({
        dcCableSizeMm2: sizeMm2,
        dcCableLengthM: Math.max(1, lengthM),
      }),

    setAcCable: (sizeMm2, lengthM) =>
      applyMutation({
        acCableSizeMm2: Math.max(2.5, sizeMm2),
        acCableLengthM: Math.max(1, lengthM),
      }),

    setBomUnitPrice: (sku, priceIdr) => {
      if (!sku.trim() || !Number.isFinite(priceIdr)) return;
      const sanitizedPrice = Math.max(0, Math.round(priceIdr));
      const state = get();
      applyMutation({
        customUnitPrices: {
          ...state.customUnitPrices,
          [sku]: sanitizedPrice,
        },
      });
    },

    resetCustomPrices: () => {
      applyMutation({ customUnitPrices: {} });
    },

    setActiveTool: (tool) => set({ activeTool: tool }),

    setCameraPreset: (preset) => set({ cameraPreset: preset }),

    setSelectedComponent3D: (componentId) =>
      set({ selectedComponent3D: componentId }),

    toggleExplode: (componentId) =>
      set((state) => ({
        explodedTargets: {
          ...state.explodedTargets,
          [componentId]: !state.explodedTargets[componentId],
        },
      })),

    setAllExploded: (exploded) =>
      set({
        explodedTargets: {
          inverter_1: exploded,
          combiner_1: exploded,
          battery_1: exploded,
          l_feet_1: exploded,
        },
      }),

    toggleBreaker: (breakerId) => {
      const state = get();
      const nextBreakers: BreakersState = {
        ...state.breakersClosed,
        [breakerId]: !state.breakersClosed[breakerId],
      };
      applyMutation({ breakersClosed: nextBreakers });
    },

    setLayerVisibility: (layerId, visible) =>
      set((state) => ({
        visibleLayers: {
          ...state.visibleLayers,
          [layerId]: visible,
        },
      })),

    toggleLayerVisibility: (layerId) =>
      set((state) => ({
        visibleLayers: {
          ...state.visibleLayers,
          [layerId]: !state.visibleLayers[layerId],
        },
      })),

    setHasCompletedWizard: (completed) =>
      set({ hasCompletedWizard: completed }),

    setThemeMode: (mode) => set({ themeMode: mode }),

    toggleThemeMode: () =>
      set((state) => ({
        themeMode: state.themeMode === 'light' ? 'dark' : 'light',
      })),

    toggleXrayPv: () =>
      set((state) => ({
        showXrayPv: !state.showXrayPv,
      })),

    setIncludeMonitoring: (v) =>
      applyMutation({ includeMonitoring: Boolean(v) }),

    applyAutoSizing: () => {
      const state = get();
      const pv = resolvePvModule(state.selectedPvId);
      const rec = state.electricalSummary.sizingRecommendation;
      const loadSummary = state.electricalSummary.loadSummary;
      const limit = SCENARIO_ROOF_LIMITS[state.scenarioId];

      // 1. Kemas jumlah panel rekomendasi ke dalam batas atap skenario
      const rawTargetPanels = Math.max(2, rec.recommendedPanelCount);
      const maxPanelsOnRoof = limit.maxRows * limit.maxCols;
      const roofLimitClamped = rawTargetPanels > maxPanelsOnRoof;
      const fittedTarget = Math.min(rawTargetPanels, maxPanelsOnRoof);

      const nextRows = clamp(
        Math.ceil(fittedTarget / limit.maxCols),
        1,
        limit.maxRows,
      );
      const nextCols = clamp(
        Math.ceil(fittedTarget / nextRows),
        1,
        limit.maxCols,
      );
      const totalPanels = nextRows * nextCols;
      const installedPvWp = totalPanels * pv.pmaxW;

      // 2. Hitung tegangan ekstrem per panel (Voc dingin 15C & Vmp panas NOCT)
      const vocColdPerPanel =
        pv.vocV * (1 + (pv.tempCoeffVoc / 100) * (15 - 25));
      const tCellHot = 35 + ((pv.noctC - 20) / 800) * 1000;
      const vmpHotPerPanel =
        pv.vmpV * (1 + (pv.tempCoeffPmax / 100) * (tCellHot - 25));

      // Daya AC minimum agar tidak clipping (ILR <= 1.35) dan aman untuk beban/surge
      const requiredAcForPvW = installedPvWp / 1.35;
      const requiredAcForLoadW =
        state.topology === 'ON_GRID'
          ? rec.minInverterW
          : Math.max(rec.minInverterW, loadSummary.peakLoadW);
      const targetMinAcW = Math.max(requiredAcForPvW, requiredAcForLoadW);
      const targetMinSurgeW =
        state.topology === 'ON_GRID' ? 0 : loadSummary.maxSurgeLoadW;

      const candidates = SOLAR_CATALOG.inverters
        .filter((inv) => inv.type === state.topology)
        .sort((a, b) => a.ratedAcPowerW - b.ratedAcPowerW);
      const pool =
        candidates.length > 0 ? candidates : SOLAR_CATALOG.inverters;

      // Helper mencari jumlah string paralel yang aman terhadap Voc, Vmp, Isc, Imp
      const findSafeStrings = (
        inv: InverterSpec,
        invCount: number,
      ): number | null => {
        const maxSeriesSafe = Math.max(
          1,
          Math.floor((inv.maxDcVoltageV * 0.96) / vocColdPerPanel),
        );
        const minSeriesSafe = Math.max(
          1,
          Math.ceil((inv.mpptMinVoltageV * 1.02) / vmpHotPerPanel),
        );
        const totalMppts = Math.max(1, inv.mpptCount * invCount);

        const tryStrings = (s: number): boolean => {
          const perString = Math.max(1, Math.floor(totalPanels / s));
          if (perString > maxSeriesSafe || perString < minSeriesSafe) {
            return false;
          }
          const stringsPerMppt = Math.max(1, Math.ceil(s / totalMppts));
          const iscPerMppt = stringsPerMppt * pv.iscA * 1.25;
          const impPerMppt = stringsPerMppt * pv.impA;
          return (
            iscPerMppt <= inv.maxIscPerMpptA &&
            impPerMppt <= inv.maxInputCurrentPerMpptA
          );
        };

        // Prioritaskan pembagi eksak dari totalPanels
        for (let s = 1; s <= totalPanels; s++) {
          if (totalPanels % s === 0 && tryStrings(s)) {
            return s;
          }
        }
        // Cadangan non-pembagi eksak
        for (let s = 1; s <= totalPanels; s++) {
          if (tryStrings(s)) {
            return s;
          }
        }
        return null;
      };

      // 3. Pilih inverter tunggal/paralel yang paling pas dan lolos semua batas listrik
      let chosenInverter = pool[pool.length - 1];
      let nextInverterCount = 1;
      let nextStrings = Math.max(1, nextRows);
      let foundPerfectFit = false;

      for (const inv of pool) {
        const countByAc = Math.max(1, Math.ceil(targetMinAcW / inv.ratedAcPowerW));
        const countBySurge =
          targetMinSurgeW > 0
            ? Math.max(1, Math.ceil(targetMinSurgeW / inv.maxSurgePowerW))
            : 1;
        const neededCount = Math.max(countByAc, countBySurge);
        if (neededCount > 1 && inv !== pool[pool.length - 1]) {
          continue;
        }
        const safeStrings = findSafeStrings(inv, neededCount);
        if (safeStrings !== null) {
          chosenInverter = inv;
          nextInverterCount = neededCount;
          nextStrings = safeStrings;
          foundPerfectFit = true;
          break;
        }
      }

      if (!foundPerfectFit) {
        const singleFit = pool.find(
          (inv) =>
            inv.ratedAcPowerW >= targetMinAcW &&
            inv.maxSurgePowerW >= targetMinSurgeW,
        );
        chosenInverter = singleFit ?? pool[pool.length - 1];
        nextInverterCount = Math.max(
          1,
          Math.ceil(targetMinAcW / chosenInverter.ratedAcPowerW),
          targetMinSurgeW > 0
            ? Math.ceil(targetMinSurgeW / chosenInverter.maxSurgePowerW)
            : 1,
        );
        const maxSeriesSafe = Math.max(
          1,
          Math.floor((chosenInverter.maxDcVoltageV * 0.94) / vocColdPerPanel),
        );
        nextStrings = clamp(
          Math.ceil(totalPanels / maxSeriesSafe),
          1,
          totalPanels,
        );
      }

      // 4. Baterai untuk Hybrid / Off-Grid (pilih kapasitas selaras dengan beban)
      let nextBatteryId: string | null = null;
      let nextBatteryCount = 0;
      if (state.topology !== 'ON_GRID') {
        const currentBatt = resolveBattery(state.selectedBatteryId);
        const preferredBatt =
          currentBatt ??
          resolveBattery('batt_pylontech_5kwh') ??
          SOLAR_CATALOG.batteries[0];
        nextBatteryId = preferredBatt.id;
        nextBatteryCount = Math.max(
          1,
          Math.ceil(rec.requiredBatteryWh / preferredBatt.energyWh),
        );
      }

      // Pada Off-Grid, gunakan MPPT terintegrasi inverter (scc null) agar tidak bentrok dengan batas Voc SCC kecil
      const nextSccId = state.topology === 'OFF_GRID' ? null : null;
      const acSpec = getDefaultAcCableSpec(chosenInverter);

      applyMutation(
        {
          selectedInverterId: chosenInverter.id,
          inverterCount: nextInverterCount,
          selectedSccId: nextSccId,
          arrayRows: nextRows,
          arrayCols: nextCols,
          stringsInParallel: nextStrings,
          selectedBatteryId: nextBatteryId,
          batteryUnitCount: nextBatteryCount,
          acCableSizeMm2: acSpec.sizeMm2,
          acCableLengthM: acSpec.lengthM,
        },
        { roofLimitClamped },
      );

      // 5. Sesuaikan kabel DC dan AC otomatis jika masih melebihi batas rugi tegangan
      const updated = get();
      const cablePatch: Partial<SolarProjectData> = {};
      if (
        updated.electricalSummary.dcVoltageDropPct > 1.5 &&
        updated.electricalSummary.recommendedDcCableMm2 !==
          updated.dcCableSizeMm2
      ) {
        cablePatch.dcCableSizeMm2 =
          updated.electricalSummary.recommendedDcCableMm2;
      }
      if (updated.electricalSummary.acVoltageDropPct > 3.0) {
        cablePatch.acCableSizeMm2 = Math.max(
          updated.acCableSizeMm2 * 2,
          16,
        );
      }
      if (Object.keys(cablePatch).length > 0) {
        applyMutation(cablePatch);
      }
    },

    loadProjectData: (data) => {
      const targetScenario = data.scenarioId ?? get().scenarioId;
      const base = createScenarioData(targetScenario);
      const limit = SCENARIO_ROOF_LIMITS[targetScenario];

      const requestedRows = data.arrayRows ?? base.arrayRows;
      const requestedCols = data.arrayCols ?? base.arrayCols;
      const clampedRows = clamp(Math.floor(requestedRows), 1, limit.maxRows);
      const clampedCols = clamp(Math.floor(requestedCols), 1, limit.maxCols);
      const roofLimitClamped =
        requestedRows > limit.maxRows || requestedCols > limit.maxCols;
      const totalPanels = clampedRows * clampedCols;

      const merged: SolarProjectData = {
        ...base,
        ...data,
        roofTiltDeg:
          typeof data.roofTiltDeg === 'number'
            ? clamp(data.roofTiltDeg, 0, 60)
            : base.roofTiltDeg,
        pvTiltDeg:
          typeof data.pvTiltDeg === 'number'
            ? clamp(data.pvTiltDeg, 0, 30)
            : base.pvTiltDeg,
        arrayRows: clampedRows,
        arrayCols: clampedCols,
        stringsInParallel: clamp(
          Math.floor(data.stringsInParallel ?? base.stringsInParallel),
          1,
          totalPanels,
        ),
        customUnitPrices: data.customUnitPrices
          ? { ...data.customUnitPrices }
          : base.customUnitPrices,
        includeMonitoring:
          typeof data.includeMonitoring === 'boolean'
            ? data.includeMonitoring
            : base.includeMonitoring,
        appliances: data.appliances
          ? cloneAppliances(data.appliances)
          : base.appliances,
        treeOffset: data.treeOffset
          ? [data.treeOffset[0], data.treeOffset[1]]
          : base.treeOffset,
        explodedTargets: data.explodedTargets
          ? { ...data.explodedTargets }
          : base.explodedTargets,
        breakersClosed: {
          ...DEFAULT_BREAKERS_STATE,
          ...(data.breakersClosed ?? {}),
        },
        visibleLayers: {
          ...DEFAULT_VISIBLE_LAYERS,
          ...(data.visibleLayers ?? {}),
        },
      };
      const derived = computeDerived(merged);
      set({
        ...merged,
        includeMonitoring:
          merged.includeMonitoring ??
          getDefaultIncludeMonitoring(targetScenario),
        roofLimitClamped,
        ...derived,
      });
    },

    resetCurrentScenario: () => {
      const currentScenario = get().scenarioId;
      get().setScenario(currentScenario);
    },

    recalculateAll: () => {
      const currentData = extractProjectData(get());
      const derived = computeDerived(currentData);
      set({ ...derived });
    },
  };
});
