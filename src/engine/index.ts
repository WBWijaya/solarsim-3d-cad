import type {
  BOMItem,
  BOSUnitPrices,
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
} from '../types/solar';
import { calculateTotalCapexIdr, generateBOM } from './bomGenerator';
import {
  determineAuditStatus,
  evaluateBatteryOversizingIssue,
  validateElectricalDesign,
} from './electricalValidator';
import { calculateLoad } from './loadCalculator';
import { calculateMountingGeometry } from './mountingGeometry';
import { simulateSolar24Hours } from './solarIrradiance';
import { calculateSystemSizing } from './systemSizer';

export * from './loadCalculator';
export * from './systemSizer';
export * from './electricalValidator';
export * from './mountingGeometry';
export * from './solarIrradiance';
export * from './bomGenerator';

export interface FullSolarSimulationInput {
  scenarioId?: ScenarioId;
  topology: SystemTopology;
  roofType: RoofType;
  roofTiltDeg: number;
  pvTiltDeg?: number;
  roofAzimuthDeg: number;
  locationPsh?: number;
  latitudeDeg?: number;
  dayOfYear?: number;
  shadingFactor?: number;
  hourlyShadingFactors?: number[];
  dcBreakerClosed?: boolean;
  includeMonitoring?: boolean;

  // Beban listrik
  loadInputMode: 'QUICK' | 'CUSTOM_APPLIANCES';
  appliances?: LoadApplianceItem[];
  quickDailyKwh?: number;
  quickPeakWatt?: number;
  quickDayShareRatio?: number;

  // Perangkat terpilih
  pvModule: PVModuleSpec;
  inverter: InverterSpec;
  scc?: SCCSpec | null;
  battery?: BatterySpec | null;
  bosPrices: BOSUnitPrices;

  // Konfigurasi array, kabel & jumlah perangkat
  arrayRows: number;
  arrayCols: number;
  stringsInParallel: number;
  panelsPerString?: number;
  inverterCount?: number;
  sccCount?: number;
  batteryUnitCount?: number;
  dcCableSizeMm2: 4 | 6 | 10 | 16;
  dcCableLengthM: number;
  acCableLengthM?: number;
  acCableSizeMm2?: number;
  tMinC?: number;
  tAmbMaxC?: number;
  autonomyDays?: number;
  initialBatterySocPct?: number;
  orientation?: 'PORTRAIT' | 'LANDSCAPE';
}

export interface FullSolarSimulationOutput {
  electricalSummary: ElectricalSummaryResult;
  validationIssues: ValidationIssue[];
  bomItems: BOMItem[];
  hourlyProfile24h: HourlySimPoint[];
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Menjalankan seluruh pipeline kalkulasi PLTS secara sinkron:
 * Load -> Sizing -> Mounting Geometry -> Electrical Validation -> 24h Irradiance -> BOM & CAPEX.
 */
export function runFullSolarSimulation(
  input: FullSolarSimulationInput,
): FullSolarSimulationOutput {
  const rows = Math.max(1, Math.floor(input.arrayRows));
  const cols = Math.max(1, Math.floor(input.arrayCols));
  const totalPanels = rows * cols;
  const stringsInParallel = Math.max(1, Math.floor(input.stringsInParallel));
  const inverterCount = Math.max(1, Math.floor(input.inverterCount ?? 1));
  const batteryUnitCount =
    input.topology === 'ON_GRID'
      ? 0
      : Math.max(0, Math.floor(input.batteryUnitCount ?? 0));

  // 1. Kalkulasi profil beban
  const loadSummary = calculateLoad({
    mode: input.loadInputMode,
    appliances: input.appliances,
    quickDailyKwh: input.quickDailyKwh,
    quickPeakWatt: input.quickPeakWatt,
    dayShareRatio: input.quickDayShareRatio,
  });

  // 2. Auto-sizing sistem
  const sizingRecommendation = calculateSystemSizing({
    load: loadSummary,
    pvModule: input.pvModule,
    topology: input.topology,
    battery: input.battery,
    psh: input.locationPsh,
    autonomyDays: input.autonomyDays,
    inverterEfficiency: input.inverter.efficiencyPct / 100,
  });

  // 3. Geometri mounting & koordinat 3D
  const mounting = calculateMountingGeometry({
    rows,
    cols,
    pvModule: input.pvModule,
    stringsInParallel,
    orientation: input.orientation,
  });

  // 4. Validasi kelistrikan IEC/SNI
  const validation = validateElectricalDesign({
    pvModule: input.pvModule,
    inverter: input.inverter,
    scc: input.scc,
    topology: input.topology,
    totalPanels,
    stringsInParallel,
    panelsPerString: input.panelsPerString,
    inverterCount,
    dcCableSizeMm2: input.dcCableSizeMm2,
    dcCableLengthM: input.dcCableLengthM,
    acCableLengthM: input.acCableLengthM,
    acCableSizeMm2: input.acCableSizeMm2,
    tMinC: input.tMinC,
    tAmbMaxC: input.tAmbMaxC,
    loadSummary,
    pvTiltDeg: input.pvTiltDeg ?? input.roofTiltDeg,
  });

  // 5. Simulasi 24 jam
  const hourlyProfile24h = simulateSolar24Hours({
    pvModule: input.pvModule,
    inverter: input.inverter,
    totalPanels,
    inverterCount,
    topology: input.topology,
    roofTiltDeg: input.roofTiltDeg,
    roofAzimuthDeg: input.roofAzimuthDeg,
    locationPsh: input.locationPsh,
    latitudeDeg: input.latitudeDeg,
    dayOfYear: input.dayOfYear,
    shadingFactor: input.shadingFactor,
    hourlyShadingFactors: input.hourlyShadingFactors,
    loadSummary,
    battery: input.battery,
    batteryUnitCount,
    initialBatterySocPct: input.initialBatterySocPct,
    dcBreakerClosed: input.dcBreakerClosed,
  });

  // 6. Generator BOM & CAPEX
  const bomItems = generateBOM({
    pvModule: input.pvModule,
    inverter: input.inverter,
    scc: input.scc,
    battery: input.battery,
    bosPrices: input.bosPrices,
    roofType: input.roofType,
    topology: input.topology,
    mounting,
    stringsInParallel,
    inverterCount,
    sccCount: input.sccCount,
    batteryUnitCount,
    dcCableSizeMm2: input.dcCableSizeMm2,
    dcCableLengthM: input.dcCableLengthM,
    acCableLengthM: input.acCableLengthM,
    dcMcbRatingA: validation.dcMcbRatingA,
    inverterToPvRatio: validation.inverterToPvRatio,
    includeMonitoring: input.includeMonitoring,
    scenarioId: input.scenarioId,
  });

  const totalCapexIdr = calculateTotalCapexIdr(bomItems);

  const estimatedDailyYieldKwh = round2(
    hourlyProfile24h.reduce((sum, pt) => sum + pt.pvGenerationW, 0) / 1000,
  );
  const estimatedMonthlyYieldKwh = round2(estimatedDailyYieldKwh * 30);
  const estimatedAnnualYieldKwh = round2(estimatedDailyYieldKwh * 365);

  const totalBatteryKwh =
    input.battery && batteryUnitCount > 0
      ? round2((input.battery.energyWh * batteryUnitCount) / 1000)
      : 0;

  // Evaluasi kontekstual kapasitas baterai vs produksi harian PV (peringatan edukatif, bukan error fatal)
  const batteryOversizeIssue = evaluateBatteryOversizingIssue({
    topology: input.topology,
    totalBatteryKwh,
    estimatedDailyYieldKwh,
    dcBreakerClosed: input.dcBreakerClosed,
  });
  const allIssues = batteryOversizeIssue
    ? [...validation.issues, batteryOversizeIssue]
    : validation.issues;
  const finalAuditStatus = determineAuditStatus(allIssues);

  const electricalSummary: ElectricalSummaryResult = {
    totalPanels,
    installedPvWp: validation.installedPvWp,
    installedPvKwp: validation.installedPvKwp,
    panelsPerString: validation.panelsPerString,
    stringsInParallel: validation.stringsInParallel,
    vocColdV: validation.vocColdV,
    vmpHotV: validation.vmpHotV,
    iscTotalA: validation.iscTotalA,
    impTotalA: validation.impTotalA,
    ilrRatio: validation.ilrRatio,
    dcMcbRatingA: validation.dcMcbRatingA,
    inverterToPvRatio: validation.inverterToPvRatio,
    dcVoltageDropPct: validation.dcVoltageDropPct,
    acVoltageDropPct: validation.acVoltageDropPct,
    recommendedDcCableMm2: validation.recommendedDcCableMm2,
    estimatedDailyYieldKwh,
    estimatedMonthlyYieldKwh,
    estimatedAnnualYieldKwh,
    totalBatteryKwh,
    loadSummary,
    sizingRecommendation,
    mounting,
    auditStatus: finalAuditStatus,
    totalCapexIdr,
  };

  return {
    electricalSummary,
    validationIssues: allIssues,
    bomItems,
    hourlyProfile24h,
  };
}
