// /src/types/solar.ts
// SINGLE SOURCE OF TRUTH - Shared Contract for All 6 SimulationHub Agents

export type ScenarioId =
  | 'SCEN_HOUSE'
  | 'SCEN_CLUSTER'
  | 'SCEN_OFFICE'
  | 'SCEN_INDUSTRY'
  | 'SCEN_UTILITY';

export type SystemTopology = 'ON_GRID' | 'HYBRID' | 'OFF_GRID';

export type RoofType =
  | 'PITCHED_METAL'
  | 'PITCHED_TILE'
  | 'FLAT_CONCRETE'
  | 'STANDING_SEAM'
  | 'GROUND_MOUNT';

export interface PVModuleSpec {
  id: string;
  brand: string;
  model: string;
  cellType:
    | 'Monocrystalline PERC'
    | 'Monocrystalline PERC Bifacial'
    | 'N-Type TOPCon'
    | 'N-Type TOPCon Bifacial';
  pmaxW: number;
  vmpV: number;
  impA: number;
  vocV: number;
  iscA: number;
  efficiencyPct: number;
  tempCoeffVoc: number; // %/degC (e.g. -0.27)
  tempCoeffPmax: number; // %/degC (e.g. -0.34)
  noctC: number; // Nominal Operating Cell Temp (default 45)
  dimensionsM: {
    length: number;
    width: number;
    thickness: number;
  };
  weightKg: number;
  priceIdr: number;
  glbModelPath: string;
  /** Persentase Tingkat Komponen Dalam Negeri (TKDN) untuk referensi modul lokal / APAMSI */
  tkdnPct?: number;
  /** Referensi pabrikan atau perakit lokal (APAMSI) */
  localManufacturer?: string;
}

export interface InverterSpec {
  id: string;
  brand: string;
  model: string;
  type: SystemTopology;
  phase: 1 | 3;
  ratedAcPowerW: number;
  maxSurgePowerW: number;
  mpptCount: number;
  stringsPerMppt: number;
  maxDcVoltageV: number;
  mpptMinVoltageV: number;
  mpptMaxVoltageV: number;
  maxInputCurrentPerMpptA: number;
  maxIscPerMpptA: number;
  efficiencyPct: number;
  batteryVoltageV?: number;
  dimensionsM: { width: number; height: number; depth: number };
  priceIdr: number;
  glbModelPath: string;
}

export interface SCCSpec {
  id: string;
  brand: string;
  model: string;
  type: 'MPPT' | 'PWM';
  maxChargeCurrentA: number;
  maxPvVocV: number;
  supportedBatteryV: number[];
  efficiencyPct: number;
  priceIdr: number;
  glbModelPath: string;
}

export interface BatterySpec {
  id: string;
  brand: string;
  model: string;
  chemistry: 'LiFePO4' | 'VRLA_GEL';
  nominalVoltageV: number;
  capacityAh: number;
  energyWh: number;
  dod: number;
  cycleLife: number;
  dimensionsM: { width: number; height: number; depth: number };
  priceIdr: number;
  glbModelPath: string;
}

export interface BOSUnitPrices {
  lFeetIdr: number;
  tileHookIdr: number;
  seamClampIdr: number;
  ballastBlockIdr: number;
  groundPileIdr: number;
  rail4200mmIdr: number;
  railSpliceIdr: number;
  midClampIdr: number;
  endClampIdr: number;
  groundingLugIdr: number;
  mc4PairIdr: number;
  pvCable4mmPerMIdr: number;
  pvCable6mmPerMIdr: number;
  pvCable10mmPerMIdr: number;
  dcCombinerBoxIdr: number;
  dcFuseHolderIdr: number;
  dcSpdType2Idr: number;
  dcMcb2p63aIdr: number;
  acMcbOrMccbIdr: number;
  acCablePerMIdr: number;
  kwhEximMeterIdr: number;
}

export interface ComponentEducationEntry {
  id: string;
  name: string;
  category:
    | 'PV Modules'
    | 'Mounting Structure'
    | 'Power Electronics'
    | 'Energy Storage'
    | 'Electrical BOS & Protection';
  shortRole: string;
  howItWorks: string;
  installationTips: string[];
  safetyWarnings: string[];
  keySpecsSummary: string;
  relatedStandards: string[];
}

export interface SolarCatalog {
  pvModules: PVModuleSpec[];
  inverters: InverterSpec[];
  sccs: SCCSpec[];
  batteries: BatterySpec[];
  bosPrices: BOSUnitPrices;
  education: Record<string, ComponentEducationEntry>;
}

export interface LoadApplianceItem {
  id: string;
  name: string;
  category:
    | 'cooling'
    | 'lighting'
    | 'motor_pump'
    | 'electronics'
    | 'industrial_machinery';
  ratedWatt: number;
  surgeMultiplier: number;
  quantity: number;
  dayHours: number;
  nightHours: number;
  powerFactor: number;
}

export interface LoadCalculationResult {
  dayEnergyWh: number;
  nightEnergyWh: number;
  totalDailyEnergyWh: number;
  peakLoadW: number;
  maxSurgeLoadW: number;
}

export interface SystemSizingRecommendation {
  requiredPvWp: number;
  recommendedPanelCount: number;
  minInverterW: number;
  requiredBatteryWh: number;
  recommendedBatteryUnits: number;
}

export interface ValidationIssue {
  id: string;
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  code:
    | 'ERR_OVERVOLTAGE'
    | 'ERR_OVERCURRENT'
    | 'ERR_INVERTER_OVERLOAD'
    | 'WARN_UNDERVOLTAGE'
    | 'WARN_CLIPPING'
    | 'WARN_VDROP'
    | 'WARN_BATTERY_OVERSIZED'
    | 'WARN_DC_CABLE_AMPACITY'
    | 'WARN_ONGRID_RATIO'
    | 'WARN_PWM_OVERSIZED'
    | 'INFO_TILT_LOW';
  componentId: string;
  title: string;
  message: string;
  recommendation: string;
}

export interface MountingAnchorPoint {
  row: number;
  railIndex: 0 | 1; // 0 = top rail, 1 = bottom rail
  xLocalM: number;
  yLocalM: number;
}

export interface MountingGeometryResult {
  rows: number;
  cols: number;
  rowLengthM: number;
  railLengthM: number;
  railBars4200mm: number;
  anchorsPerRail: number;
  totalAnchors: number;
  endClamps: number;
  midClamps: number;
  railSplices: number;
  groundingLugs: number;
  mc4Pairs: number;
  anchorPoints: MountingAnchorPoint[];
}

export interface ElectricalSummaryResult {
  totalPanels: number;
  installedPvWp: number;
  installedPvKwp: number;
  panelsPerString: number;
  stringsInParallel: number;
  vocColdV: number;
  vmpHotV: number;
  iscTotalA: number;
  impTotalA: number;
  ilrRatio: number;
  /** Rating minimal MCB/proteksi DC (1.25 x Isc sesuai IEC 62548 / BPVP) */
  dcMcbRatingA?: number;
  /** Rasio daya nominal AC inverter terhadap kapasitas array PV terpasang (inverterTotalAcW / installedPvWp) */
  inverterToPvRatio?: number;
  dcVoltageDropPct: number;
  acVoltageDropPct: number;
  recommendedDcCableMm2: 4 | 6 | 10 | 16;
  estimatedDailyYieldKwh: number;
  estimatedMonthlyYieldKwh: number;
  estimatedAnnualYieldKwh: number;
  totalBatteryKwh: number;
  loadSummary: LoadCalculationResult;
  sizingRecommendation: SystemSizingRecommendation;
  mounting: MountingGeometryResult;
  auditStatus: 'LOLOS' | 'PERINGATAN' | 'PERLU PERBAIKAN';
  totalCapexIdr: number;
}

export interface HourlySimPoint {
  hour: number; // 0..23
  label: string; // "00:00".."23:00"
  sunElevationDeg: number;
  sunAzimuthDeg: number;
  irradianceWm2: number;
  pvGenerationW: number;
  loadDemandW: number;
  batteryPowerW: number; // + charging, - discharging
  batterySocPct: number;
  gridPowerW: number; // + export to grid, - import from grid
}

export interface BOMItem {
  sku: string;
  category:
    | 'PV Modules'
    | 'Power Electronics'
    | 'Energy Storage'
    | 'Mounting Structure'
    | 'Electrical BOS & Protection';
  name: string;
  specification: string;
  quantity: number;
  unit: 'pcs' | 'set' | 'batang (4.2m)' | 'meter' | 'pasang';
  unitPriceIdr: number;
  totalPriceIdr: number;
}

export interface ScenarioPreset {
  id: ScenarioId;
  name: string;
  subtitle: string;
  capacityRangeLabel: string;
  defaultTopology: SystemTopology;
  defaultRoofType: RoofType;
  defaultRoofTiltDeg: number;
  defaultRoofAzimuthDeg: number;
  defaultPvId: string;
  defaultInverterId: string;
  defaultSccId: string | null;
  defaultBatteryId: string | null;
  defaultBatteryCount: number;
  defaultRows: number;
  defaultCols: number;
  defaultStringsInParallel: number;
  defaultDcCableSizeMm2: 4 | 6 | 10;
  defaultDcCableLengthM: number;
  defaultAppliances: LoadApplianceItem[];
}
