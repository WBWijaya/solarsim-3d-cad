import { describe, expect, it } from 'vitest';
import { SOLAR_CATALOG } from '../../data/catalog';
import { SCENARIO_PRESETS } from '../../data/scenarios';
import type {
  BOSUnitPrices,
  BatterySpec,
  InverterSpec,
  LoadApplianceItem,
  PVModuleSpec,
  RoofType,
  SCCSpec,
  ScenarioId,
} from '../../types/solar';
import {
  calculateLoad,
  calculateLoadFromAppliances,
  calculateMountingGeometry,
  calculateSystemSizing,
  calculateTotalCapexIdr,
  generateBOM,
  getSunPosition,
  runFullSolarSimulation,
  simulateSolar24Hours,
  validateElectricalDesign,
} from '../index';

// ============================================================================
// Fixtures komponen nyata (terisolasi dari src/data/ agar engine 100% pure)
// ============================================================================

const PV_550W: PVModuleSpec = {
  id: 'pv-550-perc',
  brand: 'Longi',
  model: 'Hi-MO 5 550Wp',
  cellType: 'Monocrystalline PERC',
  pmaxW: 550,
  vmpV: 41.95,
  impA: 13.12,
  vocV: 49.8,
  iscA: 13.98,
  efficiencyPct: 21.3,
  tempCoeffVoc: -0.27,
  tempCoeffPmax: -0.34,
  noctC: 45,
  dimensionsM: { length: 2.278, width: 1.134, thickness: 0.035 },
  weightKg: 27.5,
  priceIdr: 1850000,
  glbModelPath: '/models/pv/pv_panel_550wp.glb',
};

const PV_580W: PVModuleSpec = {
  id: 'pv-580-topcon',
  brand: 'Jinko',
  model: 'Tiger Neo 580Wp N-Type',
  cellType: 'N-Type TOPCon Bifacial',
  pmaxW: 580,
  vmpV: 42.38,
  impA: 13.69,
  vocV: 51.02,
  iscA: 14.45,
  efficiencyPct: 22.45,
  tempCoeffVoc: -0.25,
  tempCoeffPmax: -0.29,
  noctC: 45,
  dimensionsM: { length: 2.278, width: 1.134, thickness: 0.03 },
  weightKg: 31.0,
  priceIdr: 2050000,
  glbModelPath: '/models/pv/pv_panel_550wp.glb',
};

const PV_650W: PVModuleSpec = {
  id: 'pv-650-utility',
  brand: 'Trina',
  model: 'Vertex 650Wp Bifacial',
  cellType: 'N-Type TOPCon Bifacial',
  pmaxW: 650,
  vmpV: 37.4,
  impA: 17.39,
  vocV: 45.3,
  iscA: 18.44,
  efficiencyPct: 21.6,
  tempCoeffVoc: -0.25,
  tempCoeffPmax: -0.3,
  noctC: 43,
  dimensionsM: { length: 2.384, width: 1.303, thickness: 0.035 },
  weightKg: 38.5,
  priceIdr: 2350000,
  glbModelPath: '/models/pv/pv_panel_550wp.glb',
};

const INV_ONGRID_3KW: InverterSpec = {
  id: 'inv-ongrid-3kw',
  brand: 'Growatt',
  model: 'MIN 3000TL-X',
  type: 'ON_GRID',
  phase: 1,
  ratedAcPowerW: 3000,
  maxSurgePowerW: 3300,
  mpptCount: 2,
  stringsPerMppt: 1,
  maxDcVoltageV: 500,
  mpptMinVoltageV: 80,
  mpptMaxVoltageV: 450,
  maxInputCurrentPerMpptA: 15,
  maxIscPerMpptA: 18.5,
  efficiencyPct: 97.6,
  dimensionsM: { width: 0.375, height: 0.35, depth: 0.16 },
  priceIdr: 7200000,
  glbModelPath: '/models/bos/hybrid_inverter_5kw.glb',
};

const INV_HYBRID_5KW: InverterSpec = {
  id: 'inv-hybrid-5kw',
  brand: 'Deye',
  model: 'SUN-5K-SG04LP1',
  type: 'HYBRID',
  phase: 1,
  ratedAcPowerW: 5000,
  maxSurgePowerW: 10000,
  mpptCount: 2,
  stringsPerMppt: 1,
  maxDcVoltageV: 500,
  mpptMinVoltageV: 125,
  mpptMaxVoltageV: 425,
  maxInputCurrentPerMpptA: 15,
  maxIscPerMpptA: 19,
  efficiencyPct: 97.2,
  batteryVoltageV: 48,
  dimensionsM: { width: 0.33, height: 0.58, depth: 0.23 },
  priceIdr: 18500000,
  glbModelPath: '/models/bos/hybrid_inverter_5kw.glb',
};

const INV_OFFGRID_3KW: InverterSpec = {
  id: 'inv-offgrid-3kw',
  brand: 'Victron',
  model: 'MultiPlus-II 48/3000',
  type: 'OFF_GRID',
  phase: 1,
  ratedAcPowerW: 2400,
  maxSurgePowerW: 5500,
  mpptCount: 1,
  stringsPerMppt: 1,
  maxDcVoltageV: 250,
  mpptMinVoltageV: 60,
  mpptMaxVoltageV: 200,
  maxInputCurrentPerMpptA: 18,
  maxIscPerMpptA: 22,
  efficiencyPct: 95.0,
  batteryVoltageV: 48,
  dimensionsM: { width: 0.275, height: 0.506, depth: 0.147 },
  priceIdr: 16800000,
  glbModelPath: '/models/bos/hybrid_inverter_5kw.glb',
};

const INV_ONGRID_30KW: InverterSpec = {
  id: 'inv-ongrid-30kw',
  brand: 'Huawei',
  model: 'SUN2000-30KTL-M3',
  type: 'ON_GRID',
  phase: 3,
  ratedAcPowerW: 30000,
  maxSurgePowerW: 33000,
  mpptCount: 4,
  stringsPerMppt: 2,
  maxDcVoltageV: 1100,
  mpptMinVoltageV: 200,
  mpptMaxVoltageV: 1000,
  maxInputCurrentPerMpptA: 30,
  maxIscPerMpptA: 40,
  efficiencyPct: 98.4,
  dimensionsM: { width: 0.64, height: 0.53, depth: 0.27 },
  priceIdr: 42000000,
  glbModelPath: '/models/bos/hybrid_inverter_5kw.glb',
};

const INV_ONGRID_100KW: InverterSpec = {
  id: 'inv-ongrid-100kw',
  brand: 'Sungrow',
  model: 'SG110CX',
  type: 'ON_GRID',
  phase: 3,
  ratedAcPowerW: 100000,
  maxSurgePowerW: 110000,
  mpptCount: 9,
  stringsPerMppt: 2,
  maxDcVoltageV: 1100,
  mpptMinVoltageV: 200,
  mpptMaxVoltageV: 1000,
  maxInputCurrentPerMpptA: 30,
  maxIscPerMpptA: 40,
  efficiencyPct: 98.6,
  dimensionsM: { width: 1.035, height: 0.7, depth: 0.365 },
  priceIdr: 118000000,
  glbModelPath: '/models/bos/hybrid_inverter_5kw.glb',
};

const INV_UTILITY_500KW: InverterSpec = {
  id: 'inv-utility-500kw',
  brand: 'SMA',
  model: 'Sunny Central 500CP',
  type: 'ON_GRID',
  phase: 3,
  ratedAcPowerW: 500000,
  maxSurgePowerW: 550000,
  mpptCount: 16,
  stringsPerMppt: 4,
  maxDcVoltageV: 1500,
  mpptMinVoltageV: 550,
  mpptMaxVoltageV: 1300,
  maxInputCurrentPerMpptA: 90,
  maxIscPerMpptA: 120,
  efficiencyPct: 98.8,
  dimensionsM: { width: 2.56, height: 2.27, depth: 0.96 },
  priceIdr: 680000000,
  glbModelPath: '/models/bos/hybrid_inverter_5kw.glb',
};

const SCC_150_60: SCCSpec = {
  id: 'scc-mppt-150-60',
  brand: 'Victron',
  model: 'SmartSolar MPPT 150/60',
  type: 'MPPT',
  maxChargeCurrentA: 60,
  maxPvVocV: 150,
  supportedBatteryV: [12, 24, 48],
  efficiencyPct: 98,
  priceIdr: 8900000,
  glbModelPath: '/models/bos/dc_combiner_box.glb',
};

const BATT_LIFEPO4_5KWH: BatterySpec = {
  id: 'batt-lfp-5kwh',
  brand: 'Pylontech',
  model: 'US5000 48V 100Ah',
  chemistry: 'LiFePO4',
  nominalVoltageV: 48,
  capacityAh: 100,
  energyWh: 5120,
  dod: 0.85,
  cycleLife: 6000,
  dimensionsM: { width: 0.442, height: 0.161, depth: 0.42 },
  priceIdr: 18500000,
  glbModelPath: '/models/bos/battery_lifepo4_5kwh.glb',
};

const BOS_PRICES: BOSUnitPrices = {
  lFeetIdr: 28000,
  tileHookIdr: 45000,
  seamClampIdr: 38000,
  ballastBlockIdr: 135000,
  groundPileIdr: 320000,
  rail4200mmIdr: 265000,
  railSpliceIdr: 35000,
  midClampIdr: 16000,
  endClampIdr: 18000,
  groundingLugIdr: 22000,
  mc4PairIdr: 25000,
  pvCable4mmPerMIdr: 14000,
  pvCable6mmPerMIdr: 21000,
  pvCable10mmPerMIdr: 36000,
  dcCombinerBoxIdr: 1450000,
  dcFuseHolderIdr: 75000,
  dcSpdType2Idr: 650000,
  dcMcb2p63aIdr: 285000,
  acMcbOrMccbIdr: 420000,
  acCablePerMIdr: 45000,
  kwhEximMeterIdr: 1850000,
};

const HOUSE_APPLIANCES: LoadApplianceItem[] = [
  {
    id: 'app-fridge',
    name: 'Kulkas 2 Pintu Inverter',
    category: 'cooling',
    ratedWatt: 150,
    surgeMultiplier: 2.5,
    quantity: 1,
    dayHours: 12,
    nightHours: 12,
    powerFactor: 0.9,
  },
  {
    id: 'app-ac',
    name: 'AC 1/2 PK',
    category: 'cooling',
    ratedWatt: 400,
    surgeMultiplier: 2.5,
    quantity: 1,
    dayHours: 4,
    nightHours: 8,
    powerFactor: 0.9,
  },
  {
    id: 'app-pump',
    name: 'Pompa Air Sumur',
    category: 'motor_pump',
    ratedWatt: 250,
    surgeMultiplier: 3.5,
    quantity: 1,
    dayHours: 2,
    nightHours: 1,
    powerFactor: 0.8,
  },
  {
    id: 'app-led',
    name: 'Lampu LED 12W',
    category: 'lighting',
    ratedWatt: 12,
    surgeMultiplier: 1.0,
    quantity: 10,
    dayHours: 2,
    nightHours: 10,
    powerFactor: 0.95,
  },
];

// ============================================================================
// Suite Pengujian Unit Core Engine (16+ Kasus Uji)
// ============================================================================

describe('AGENT-02 Core Engine - Load Calculator & System Sizer', () => {
  it('1. Menghitung energi siang, malam, total, beban puncak, dan surge dari daftar peralatan', () => {
    const res = calculateLoadFromAppliances(HOUSE_APPLIANCES);
    // Day: 150*12 + 400*4 + 250*2 + 120*2 = 1800 + 1600 + 500 + 240 = 4140 Wh
    // Night: 150*12 + 400*8 + 250*1 + 120*10 = 1800 + 3200 + 250 + 1200 = 6450 Wh
    // Peak: 150 + 400 + 250 + 120 = 920 W
    // Max single surge delta: max(150*1.5=225, 400*1.5=600, 250*2.5=625, 0) = 625 W -> Surge = 1545 W
    expect(res.dayEnergyWh).toBe(4140);
    expect(res.nightEnergyWh).toBe(6450);
    expect(res.totalDailyEnergyWh).toBe(10590);
    expect(res.peakLoadW).toBe(920);
    expect(res.maxSurgeLoadW).toBe(1545);
  });

  it('2. Mendukung kalkulasi beban mode QUICK (dailyKwh & peakWatt)', () => {
    const res = calculateLoad({
      mode: 'QUICK',
      quickDailyKwh: 12,
      quickPeakWatt: 2200,
      dayShareRatio: 0.4,
    });
    expect(res.totalDailyEnergyWh).toBe(12000);
    expect(res.dayEnergyWh).toBe(4800);
    expect(res.nightEnergyWh).toBe(7200);
    expect(res.peakLoadW).toBe(2200);
    expect(res.maxSurgeLoadW).toBe(3300);
  });

  it('3. Menghitung auto-sizing PV, inverter minimal, dan baterai (On-Grid vs Hybrid)', () => {
    const load = calculateLoadFromAppliances(HOUSE_APPLIANCES);

    const onGrid = calculateSystemSizing({
      load,
      pvModule: PV_550W,
      topology: 'ON_GRID',
      psh: 4.5,
      performanceRatio: 0.8,
    });
    // PV_req = 10590 / (4.5 * 0.8) = 2941.67 Wp -> ceil(2941.67 / 550) = 6 panel
    expect(onGrid.requiredPvWp).toBeCloseTo(2941.67, 1);
    expect(onGrid.recommendedPanelCount).toBe(6);
    expect(onGrid.minInverterW).toBe(1150); // max(920*1.25=1150, 1545/2=772.5)
    expect(onGrid.requiredBatteryWh).toBe(0);
    expect(onGrid.recommendedBatteryUnits).toBe(0);

    const hybrid = calculateSystemSizing({
      load,
      pvModule: PV_550W,
      topology: 'HYBRID',
      battery: BATT_LIFEPO4_5KWH,
      autonomyDays: 1,
    });
    // E_batt = 6450 / (0.85 * 0.95 * 0.93) = 8588.82 Wh -> ceil(8588.82 / 5120) = 2 unit
    expect(hybrid.requiredBatteryWh).toBeCloseTo(8588.82, 0);
    expect(hybrid.recommendedBatteryUnits).toBe(2);
  });
});

describe('AGENT-02 Core Engine - 5 Skenario PLTS Skala Nyata', () => {
  it('4. Skenario Rumah 2.2 kWp (SCEN_HOUSE): 4x550Wp On-Grid lolos audit kelistrikan', () => {
    const result = runFullSolarSimulation({
      topology: 'ON_GRID',
      roofType: 'PITCHED_METAL',
      roofTiltDeg: 20,
      roofAzimuthDeg: 0,
      loadInputMode: 'CUSTOM_APPLIANCES',
      appliances: HOUSE_APPLIANCES,
      pvModule: PV_550W,
      inverter: INV_ONGRID_3KW,
      bosPrices: BOS_PRICES,
      arrayRows: 1,
      arrayCols: 4,
      stringsInParallel: 1,
      dcCableSizeMm2: 4,
      dcCableLengthM: 12,
    });

    expect(result.electricalSummary.totalPanels).toBe(4);
    expect(result.electricalSummary.installedPvKwp).toBeCloseTo(2.2, 2);
    expect(result.electricalSummary.auditStatus).toBe('LOLOS');
    expect(result.validationIssues).toHaveLength(0);
    expect(result.hourlyProfile24h).toHaveLength(24);
    expect(result.electricalSummary.estimatedDailyYieldKwh).toBeGreaterThan(6);
    expect(result.electricalSummary.totalCapexIdr).toBeGreaterThan(0);
  });

  it('5. Skenario Perumahan 25 kWp (SCEN_CLUSTER): 46x550Wp (25.3 kWp) 3-Phase Hybrid/Microgrid', () => {
    const result = runFullSolarSimulation({
      topology: 'HYBRID',
      roofType: 'PITCHED_TILE',
      roofTiltDeg: 22,
      roofAzimuthDeg: 0,
      loadInputMode: 'QUICK',
      quickDailyKwh: 85,
      quickPeakWatt: 18000,
      pvModule: PV_550W,
      inverter: INV_ONGRID_30KW,
      battery: BATT_LIFEPO4_5KWH,
      batteryUnitCount: 8,
      bosPrices: BOS_PRICES,
      arrayRows: 2,
      arrayCols: 23,
      stringsInParallel: 4,
      panelsPerString: 12,
      dcCableSizeMm2: 6,
      dcCableLengthM: 25,
    });

    expect(result.electricalSummary.installedPvKwp).toBeCloseTo(25.3, 1);
    expect(result.electricalSummary.totalBatteryKwh).toBeCloseTo(40.96, 2);
    expect(result.electricalSummary.auditStatus).toBe('LOLOS');
    expect(result.bomItems.some((b) => b.sku === 'MNT-ANCHOR-TILE')).toBe(true);
  });

  it('6. Skenario Kantor 30 kWp (SCEN_OFFICE): 52x580Wp (30.16 kWp) Flat Concrete Ballast lolos audit', () => {
    const result = runFullSolarSimulation({
      topology: 'ON_GRID',
      roofType: 'FLAT_CONCRETE',
      roofTiltDeg: 12,
      roofAzimuthDeg: 0,
      loadInputMode: 'QUICK',
      quickDailyKwh: 120,
      quickPeakWatt: 24000,
      quickDayShareRatio: 0.78,
      pvModule: PV_580W,
      inverter: INV_ONGRID_30KW,
      bosPrices: BOS_PRICES,
      arrayRows: 4,
      arrayCols: 13,
      stringsInParallel: 4,
      dcCableSizeMm2: 6,
      dcCableLengthM: 30,
    });

    expect(result.electricalSummary.installedPvKwp).toBeCloseTo(30.16, 2);
    expect(result.electricalSummary.ilrRatio).toBeCloseTo(1.01, 2);
    expect(result.electricalSummary.auditStatus).toBe('LOLOS');
    expect(result.bomItems.some((b) => b.sku === 'MNT-ANCHOR-BALLAST')).toBe(true);
  });

  it('7. Skenario Pabrik 250 kWp (SCEN_INDUSTRY): 432x580Wp (250.56 kWp) Standing Seam + 3x100kW Inverter', () => {
    const result = runFullSolarSimulation({
      topology: 'ON_GRID',
      roofType: 'STANDING_SEAM',
      roofTiltDeg: 8,
      roofAzimuthDeg: 90,
      loadInputMode: 'QUICK',
      quickDailyKwh: 950,
      quickPeakWatt: 190000,
      quickDayShareRatio: 0.8,
      pvModule: PV_580W,
      inverter: INV_ONGRID_100KW,
      inverterCount: 3,
      bosPrices: BOS_PRICES,
      arrayRows: 12,
      arrayCols: 36,
      stringsInParallel: 24,
      panelsPerString: 18,
      dcCableSizeMm2: 6,
      dcCableLengthM: 40,
    });

    expect(result.electricalSummary.installedPvKwp).toBeCloseTo(250.56, 2);
    expect(result.electricalSummary.auditStatus).toBe('LOLOS');
    expect(result.bomItems.some((b) => b.sku === 'MNT-ANCHOR-SEAM')).toBe(true);
    expect(result.electricalSummary.mounting.anchorPoints).toHaveLength(
      result.electricalSummary.mounting.totalAnchors,
    );
  });

  it('8. Skenario Pembangkit 1 MWp (SCEN_UTILITY): 1540x650Wp (1.001 MWp) Ground Pile + 2x500kW Inverter', () => {
    const result = runFullSolarSimulation({
      topology: 'ON_GRID',
      roofType: 'GROUND_MOUNT',
      roofTiltDeg: 10,
      roofAzimuthDeg: 0,
      loadInputMode: 'QUICK',
      quickDailyKwh: 3800,
      quickPeakWatt: 600000,
      pvModule: PV_650W,
      inverter: INV_UTILITY_500KW,
      inverterCount: 2,
      bosPrices: BOS_PRICES,
      arrayRows: 22,
      arrayCols: 70,
      stringsInParallel: 55,
      panelsPerString: 28,
      dcCableSizeMm2: 10,
      dcCableLengthM: 45,
    });

    expect(result.electricalSummary.totalPanels).toBe(1540);
    expect(result.electricalSummary.installedPvKwp).toBeCloseTo(1001, 1);
    expect(result.electricalSummary.auditStatus).toBe('LOLOS');
    expect(result.bomItems.some((b) => b.sku === 'MNT-ANCHOR-PILE')).toBe(true);
    expect(result.electricalSummary.estimatedDailyYieldKwh).toBeGreaterThan(3000);
  });
});

describe('AGENT-02 Core Engine - Pemicu Validasi Keamanan IEC/SNI', () => {
  it('9. Memicu ERR_OVERVOLTAGE (CRITICAL) saat Voc dingin melebihi batas DC inverter', () => {
    // 11 panel seri x 49.8V x (1 + (-0.0027)*(15-25)) = 562.59V > 500V
    const res = validateElectricalDesign({
      pvModule: PV_550W,
      inverter: INV_ONGRID_3KW,
      topology: 'ON_GRID',
      totalPanels: 11,
      stringsInParallel: 1,
      dcCableSizeMm2: 6,
      dcCableLengthM: 15,
      tMinC: 15,
    });

    expect(res.vocColdV).toBeGreaterThan(INV_ONGRID_3KW.maxDcVoltageV);
    expect(res.auditStatus).toBe('PERLU PERBAIKAN');
    const issue = res.issues.find((i) => i.code === 'ERR_OVERVOLTAGE');
    expect(issue).toBeDefined();
    expect(issue?.severity).toBe('CRITICAL');
    expect(issue?.componentId).toBe('inverter');
  });

  it('10. Memicu ERR_OVERCURRENT (CRITICAL) saat Isc paralel per MPPT melebihi batas inverter', () => {
    // 4 string paralel pada inverter 2 MPPT -> 2 string/MPPT -> 2 * 13.98 * 1.25 = 34.95A > 18.5A
    const res = validateElectricalDesign({
      pvModule: PV_550W,
      inverter: INV_ONGRID_3KW,
      topology: 'ON_GRID',
      totalPanels: 16,
      stringsInParallel: 4,
      dcCableSizeMm2: 6,
      dcCableLengthM: 10,
    });

    expect(res.iscPerMpptA).toBeGreaterThan(INV_ONGRID_3KW.maxIscPerMpptA);
    expect(res.auditStatus).toBe('PERLU PERBAIKAN');
    const issue = res.issues.find((i) => i.code === 'ERR_OVERCURRENT');
    expect(issue).toBeDefined();
    expect(issue?.severity).toBe('CRITICAL');
    expect(issue?.componentId).toBe('inverter');
  });

  it('11. Memicu ERR_INVERTER_OVERLOAD (CRITICAL) saat beban puncak atau surge melebihi inverter Hybrid/Off-Grid', () => {
    const heavyLoad = calculateLoadFromAppliances([
      {
        id: 'motor-besar',
        name: 'Motor Pompa Industri',
        category: 'industrial_machinery',
        ratedWatt: 3700,
        surgeMultiplier: 4.0,
        quantity: 2,
        dayHours: 6,
        nightHours: 2,
        powerFactor: 0.85,
      },
    ]);

    const res = validateElectricalDesign({
      pvModule: PV_550W,
      inverter: INV_HYBRID_5KW,
      topology: 'HYBRID',
      totalPanels: 8,
      stringsInParallel: 1,
      dcCableSizeMm2: 6,
      dcCableLengthM: 12,
      loadSummary: heavyLoad,
    });

    expect(res.auditStatus).toBe('PERLU PERBAIKAN');
    const issue = res.issues.find((i) => i.code === 'ERR_INVERTER_OVERLOAD');
    expect(issue).toBeDefined();
    expect(issue?.severity).toBe('CRITICAL');
    expect(issue?.componentId).toBe('inverter');
  });

  it('12. Memicu WARN_UNDERVOLTAGE (WARNING) saat Vmp suhu panas di bawah rentang minimal MPPT', () => {
    // 2 panel seri -> Vmp_stc = 83.9V, saat suhu sel ~66C -> Vmp_hot ~72V < 125V (mpptMin)
    const res = validateElectricalDesign({
      pvModule: PV_550W,
      inverter: INV_HYBRID_5KW,
      topology: 'HYBRID',
      totalPanels: 2,
      stringsInParallel: 1,
      dcCableSizeMm2: 4,
      dcCableLengthM: 10,
    });

    expect(res.vmpHotV).toBeLessThan(INV_HYBRID_5KW.mpptMinVoltageV);
    const issue = res.issues.find((i) => i.code === 'WARN_UNDERVOLTAGE');
    expect(issue).toBeDefined();
    expect(issue?.severity).toBe('WARNING');
    expect(issue?.componentId).toBe('inverter');
  });

  it('13. Memicu WARN_CLIPPING (WARNING) saat rasio DC/AC (ILR) melebihi 1.45', () => {
    // 9 panel x 550Wp = 4950Wp pada inverter 3000W -> ILR = 1.65 > 1.45
    const res = validateElectricalDesign({
      pvModule: PV_550W,
      inverter: INV_ONGRID_3KW,
      topology: 'ON_GRID',
      totalPanels: 9,
      stringsInParallel: 1,
      dcCableSizeMm2: 6,
      dcCableLengthM: 10,
    });

    expect(res.ilrRatio).toBeGreaterThan(1.45);
    const issue = res.issues.find((i) => i.code === 'WARN_CLIPPING');
    expect(issue).toBeDefined();
    expect(issue?.severity).toBe('WARNING');
  });

  it('14. Memicu WARN_VDROP (WARNING) pada kabel DC (>1.5%) & AC (>3.0%) beserta rekomendasi penampang', () => {
    const res = validateElectricalDesign({
      pvModule: PV_550W,
      inverter: INV_ONGRID_3KW,
      topology: 'ON_GRID',
      totalPanels: 4,
      stringsInParallel: 1,
      dcCableSizeMm2: 4,
      dcCableLengthM: 40, // drop DC ~ 2.74% > 1.5%
      acCableSizeMm2: 1.5, // terlalu kecil -> drop AC > 3.0%
      acCableLengthM: 40,
    });

    expect(res.dcVoltageDropPct).toBeGreaterThan(1.5);
    expect(res.acVoltageDropPct).toBeGreaterThan(3.0);
    expect(res.recommendedDcCableMm2).toBeGreaterThan(4);

    const vdropIssues = res.issues.filter((i) => i.code === 'WARN_VDROP');
    expect(vdropIssues).toHaveLength(2);
    expect(vdropIssues.some((i) => i.componentId === 'dc_combiner_box')).toBe(true);
    expect(vdropIssues.some((i) => i.componentId === 'ac_mccb')).toBe(true);
  });

  it('15. Validasi Off-Grid dengan SCC eksternal memicu ERR_OVERVOLTAGE di komponen scc_mppt', () => {
    // 4 panel seri -> Voc_cold ~204.5V > 150V batas SCC 150/60
    const res = validateElectricalDesign({
      pvModule: PV_550W,
      inverter: INV_OFFGRID_3KW,
      scc: SCC_150_60,
      topology: 'OFF_GRID',
      totalPanels: 4,
      stringsInParallel: 1,
      dcCableSizeMm2: 6,
      dcCableLengthM: 10,
    });

    const issue = res.issues.find((i) => i.code === 'ERR_OVERVOLTAGE');
    expect(issue).toBeDefined();
    expect(issue?.componentId).toBe('scc_mppt');
  });
});

describe('AGENT-02 Core Engine - Sinkronisasi Mounting Geometry, BOM & Simulasi 24 Jam', () => {
  it('16. Perubahan array 2x5 -> 3x6 mensinkronkan seluruh komponen mounting & BOM secara identik', () => {
    const geo2x5 = calculateMountingGeometry({
      rows: 2,
      cols: 5,
      pvModule: PV_550W,
      stringsInParallel: 2,
    });
    const bom2x5 = generateBOM({
      pvModule: PV_550W,
      inverter: INV_HYBRID_5KW,
      bosPrices: BOS_PRICES,
      roofType: 'PITCHED_METAL',
      topology: 'ON_GRID',
      mounting: geo2x5,
      stringsInParallel: 2,
      dcCableSizeMm2: 4,
      dcCableLengthM: 15,
    });

    const geo3x6 = calculateMountingGeometry({
      rows: 3,
      cols: 6,
      pvModule: PV_550W,
      stringsInParallel: 3,
    });
    const bom3x6 = generateBOM({
      pvModule: PV_550W,
      inverter: INV_HYBRID_5KW,
      bosPrices: BOS_PRICES,
      roofType: 'PITCHED_METAL',
      topology: 'ON_GRID',
      mounting: geo3x6,
      stringsInParallel: 3,
      dcCableSizeMm2: 4,
      dcCableLengthM: 15,
    });

    // Cek konsistensi rumus Bab 6.4 untuk 2x5
    // L_row = 5*1.134 + 4*0.02 = 5.75m, L_rail = 5.85m
    // N_rail_bars = ceil(2*2*5.85 / 4.2) = ceil(5.571) = 6
    // K = ceil((5.85 - 0.20)/1.20) + 1 = ceil(4.708) + 1 = 6 -> totalAnchors = 2*2*6 = 24
    expect(geo2x5.rowLengthM).toBeCloseTo(5.75, 4);
    expect(geo2x5.railLengthM).toBeCloseTo(5.85, 4);
    expect(geo2x5.railBars4200mm).toBe(6);
    expect(geo2x5.anchorsPerRail).toBe(6);
    expect(geo2x5.totalAnchors).toBe(24);
    expect(geo2x5.endClamps).toBe(8);
    expect(geo2x5.midClamps).toBe(16);
    expect(geo2x5.railSplices).toBe(2);
    expect(geo2x5.groundingLugs).toBe(4);
    expect(geo2x5.mc4Pairs).toBe(6);
    expect(geo2x5.anchorPoints).toHaveLength(geo2x5.totalAnchors);

    // Cek kenaikan identik saat berubah menjadi 3x6
    // L_row = 6*1.134 + 5*0.02 = 6.904m, L_rail = 7.004m
    // N_rail_bars = ceil(2*3*7.004 / 4.2) = ceil(10.0057) = 11
    // K = ceil((7.004 - 0.20)/1.20) + 1 = ceil(5.67) + 1 = 7 -> totalAnchors = 2*3*7 = 42
    expect(geo3x6.rowLengthM).toBeCloseTo(6.904, 4);
    expect(geo3x6.railLengthM).toBeCloseTo(7.004, 4);
    expect(geo3x6.railBars4200mm).toBe(11);
    expect(geo3x6.anchorsPerRail).toBe(7);
    expect(geo3x6.totalAnchors).toBe(42);
    expect(geo3x6.endClamps).toBe(12);
    expect(geo3x6.midClamps).toBe(30);
    expect(geo3x6.railSplices).toBe(5);
    expect(geo3x6.groundingLugs).toBe(6);
    expect(geo3x6.mc4Pairs).toBe(8);
    expect(geo3x6.anchorPoints).toHaveLength(geo3x6.totalAnchors);

    // Pastikan BOM 100% cocok dengan mountingGeometry pada kedua ukuran
    const findQty = (bom: typeof bom2x5, sku: string) =>
      bom.find((i) => i.sku === sku)?.quantity ?? 0;

    expect(findQty(bom2x5, 'MNT-ANCHOR-LFEET')).toBe(geo2x5.totalAnchors);
    expect(findQty(bom2x5, 'MNT-RAIL-4200')).toBe(geo2x5.railBars4200mm);
    expect(findQty(bom2x5, 'MNT-MID-CLAMP')).toBe(geo2x5.midClamps);
    expect(findQty(bom2x5, 'MNT-END-CLAMP')).toBe(geo2x5.endClamps);
    expect(findQty(bom2x5, 'MNT-SPLICE')).toBe(geo2x5.railSplices);
    expect(findQty(bom2x5, 'BOS-MC4-PAIR')).toBe(geo2x5.mc4Pairs);

    expect(findQty(bom3x6, 'MNT-ANCHOR-LFEET')).toBe(geo3x6.totalAnchors);
    expect(findQty(bom3x6, 'MNT-RAIL-4200')).toBe(geo3x6.railBars4200mm);
    expect(findQty(bom3x6, 'MNT-MID-CLAMP')).toBe(geo3x6.midClamps);
    expect(findQty(bom3x6, 'MNT-END-CLAMP')).toBe(geo3x6.endClamps);
    expect(findQty(bom3x6, 'MNT-SPLICE')).toBe(geo3x6.railSplices);
    expect(findQty(bom3x6, 'BOS-MC4-PAIR')).toBe(geo3x6.mc4Pairs);

    expect(calculateTotalCapexIdr(bom3x6)).toBeGreaterThan(
      calculateTotalCapexIdr(bom2x5),
    );
  });

  it('17. Simulasi 24 jam: posisi matahari Indonesia, efek shadingFactor, baterai SoC, dan DC breaker OFF', () => {
    const noonSun = getSunPosition(12, -6.2, 80);
    const midnightSun = getSunPosition(0, -6.2, 80);
    expect(noonSun.elevationDeg).toBeGreaterThan(75);
    expect(midnightSun.elevationDeg).toBeLessThan(0);

    const load = calculateLoadFromAppliances(HOUSE_APPLIANCES);

    const clearSky = simulateSolar24Hours({
      pvModule: PV_550W,
      inverter: INV_HYBRID_5KW,
      totalPanels: 8,
      topology: 'HYBRID',
      roofTiltDeg: 15,
      roofAzimuthDeg: 0,
      shadingFactor: 0,
      loadSummary: load,
      battery: BATT_LIFEPO4_5KWH,
      batteryUnitCount: 2,
      initialBatterySocPct: 50,
    });

    const shaded50 = simulateSolar24Hours({
      pvModule: PV_550W,
      inverter: INV_HYBRID_5KW,
      totalPanels: 8,
      topology: 'HYBRID',
      roofTiltDeg: 15,
      roofAzimuthDeg: 0,
      shadingFactor: 0.5,
      loadSummary: load,
      battery: BATT_LIFEPO4_5KWH,
      batteryUnitCount: 2,
      initialBatterySocPct: 50,
    });

    const breakerOpen = simulateSolar24Hours({
      pvModule: PV_550W,
      inverter: INV_HYBRID_5KW,
      totalPanels: 8,
      topology: 'HYBRID',
      roofTiltDeg: 15,
      roofAzimuthDeg: 0,
      loadSummary: load,
      battery: BATT_LIFEPO4_5KWH,
      batteryUnitCount: 2,
      dcBreakerClosed: false,
    });

    const sumPv = (pts: typeof clearSky) =>
      pts.reduce((acc, p) => acc + p.pvGenerationW, 0);

    expect(clearSky).toHaveLength(24);
    expect(clearSky[0].pvGenerationW).toBe(0);
    expect(clearSky[12].pvGenerationW).toBeGreaterThan(2000);
    // Shading 50% memangkas produksi PV sekitar setengahnya
    expect(sumPv(shaded50)).toBeCloseTo(sumPv(clearSky) * 0.5, -1);
    // Saat MCB DC dibuka, produksi PV 0W sepanjang hari
    expect(sumPv(breakerOpen)).toBe(0);
    // Baterai mengisi di siang hari (SoC naik dari minimum pagi ke siang)
    expect(clearSky[14].batterySocPct).toBeGreaterThan(clearSky[6].batterySocPct);
  });

  it('18. Generator BOM memilih tipe anchor & harga sesuai 5 jenis atap (RoofType)', () => {
    const mounting = calculateMountingGeometry({
      rows: 2,
      cols: 4,
      pvModule: PV_550W,
      stringsInParallel: 1,
    });

    const roofCases: Array<[RoofType, string, number]> = [
      ['PITCHED_METAL', 'MNT-ANCHOR-LFEET', BOS_PRICES.lFeetIdr],
      ['PITCHED_TILE', 'MNT-ANCHOR-TILE', BOS_PRICES.tileHookIdr],
      ['STANDING_SEAM', 'MNT-ANCHOR-SEAM', BOS_PRICES.seamClampIdr],
      ['FLAT_CONCRETE', 'MNT-ANCHOR-BALLAST', BOS_PRICES.ballastBlockIdr],
      ['GROUND_MOUNT', 'MNT-ANCHOR-PILE', BOS_PRICES.groundPileIdr],
    ];

    for (const [roofType, expectedSku, expectedPrice] of roofCases) {
      const bom = generateBOM({
        pvModule: PV_550W,
        inverter: INV_ONGRID_3KW,
        bosPrices: BOS_PRICES,
        roofType,
        topology: 'ON_GRID',
        mounting,
        stringsInParallel: 1,
        dcCableSizeMm2: 4,
        dcCableLengthM: 12,
      });

      const anchorItem = bom.find((item) => item.sku === expectedSku);
      expect(anchorItem).toBeDefined();
      expect(anchorItem?.unitPriceIdr).toBe(expectedPrice);
      expect(anchorItem?.quantity).toBe(mounting.totalAnchors);
      expect(anchorItem?.totalPriceIdr).toBe(mounting.totalAnchors * expectedPrice);
    }
  });
});

describe('AGENT-02 Core Engine - Standar BPVP Ternate v1.0.0 (MCB DC, Rasio On-Grid, PWM & Kemiringan)', () => {
  const SCC_PWM_30A: SCCSpec = {
    id: 'scc-pwm-30a',
    brand: 'EPEVER',
    model: 'VS3024AU PWM 30A',
    type: 'PWM',
    maxChargeCurrentA: 30,
    maxPvVocV: 50,
    supportedBatteryV: [12, 24],
    efficiencyPct: 78,
    priceIdr: 450000,
    glbModelPath: '/models/bos/dc_combiner_box.glb',
  };

  it('19. Menghitung dcMcbRatingA (1.25 x Isc) dan memicu WARN_DC_CABLE_AMPACITY bila KHA kabel DC tidak mencukupi', () => {
    // 1 string PV 550W (Isc 13.98 A) -> ceil(13.98 * 1.25) = 18 A, kabel 4mm2 (KHA 41 A) aman
    const safeRes = validateElectricalDesign({
      pvModule: PV_550W,
      inverter: INV_ONGRID_3KW,
      topology: 'ON_GRID',
      totalPanels: 6,
      stringsInParallel: 1,
      dcCableSizeMm2: 4,
      dcCableLengthM: 10,
    });
    expect(safeRes.dcMcbRatingA).toBe(18);
    expect(
      safeRes.issues.some((i) => i.code === 'WARN_DC_CABLE_AMPACITY'),
    ).toBe(false);

    // 2 string/MPPT PV 650W (Isc 18.44 A) -> ceil(2 * 18.44 * 1.25) = 47 A > KHA 4mm2 (41 A)
    const undersizedCableRes = validateElectricalDesign({
      pvModule: PV_650W,
      inverter: INV_ONGRID_30KW,
      topology: 'ON_GRID',
      totalPanels: 64,
      stringsInParallel: 8,
      dcCableSizeMm2: 4,
      dcCableLengthM: 12,
    });
    expect(undersizedCableRes.dcMcbRatingA).toBe(47);
    const ampacityIssue = undersizedCableRes.issues.find(
      (i) => i.code === 'WARN_DC_CABLE_AMPACITY',
    );
    expect(ampacityIssue).toBeDefined();
    expect(ampacityIssue?.severity).toBe('WARNING');
    expect(ampacityIssue?.componentId).toBe('dc_combiner_box');
  });

  it('20. Memvalidasi inverterToPvRatio pada sistem On-Grid (rentang BPVP 0.9 - 1.25x) tanpa menggandakan WARN_CLIPPING', () => {
    // Rasio ideal: 6x550Wp = 3300Wp, inverter 3000W -> 0.91 (lolos)
    const idealRes = validateElectricalDesign({
      pvModule: PV_550W,
      inverter: INV_ONGRID_3KW,
      topology: 'ON_GRID',
      totalPanels: 6,
      stringsInParallel: 1,
      dcCableSizeMm2: 6,
      dcCableLengthM: 10,
    });
    expect(idealRes.inverterToPvRatio).toBeCloseTo(0.91, 2);
    expect(idealRes.issues.some((i) => i.code === 'WARN_ONGRID_RATIO')).toBe(
      false,
    );

    // Inverter terlalu besar: 3x550Wp = 1650Wp, inverter 3000W -> ratio 1.82 (> 1.40)
    const highRatioRes = validateElectricalDesign({
      pvModule: PV_550W,
      inverter: INV_ONGRID_3KW,
      topology: 'ON_GRID',
      totalPanels: 3,
      stringsInParallel: 1,
      dcCableSizeMm2: 6,
      dcCableLengthM: 10,
    });
    expect(highRatioRes.inverterToPvRatio).toBeCloseTo(1.82, 2);
    const highIssue = highRatioRes.issues.find(
      (i) => i.code === 'WARN_ONGRID_RATIO',
    );
    expect(highIssue).toBeDefined();
    expect(highIssue?.severity).toBe('WARNING');

    // Inverter terlalu kecil (masih di bawah ILR_CLIPPING_LIMIT 1.45): 7x550Wp = 3850Wp -> ratio 0.78, ILR 1.28
    const lowRatioRes = validateElectricalDesign({
      pvModule: PV_550W,
      inverter: INV_ONGRID_3KW,
      topology: 'ON_GRID',
      totalPanels: 7,
      stringsInParallel: 1,
      dcCableSizeMm2: 6,
      dcCableLengthM: 10,
    });
    expect(lowRatioRes.inverterToPvRatio).toBeCloseTo(0.78, 2);
    expect(lowRatioRes.issues.some((i) => i.code === 'WARN_ONGRID_RATIO')).toBe(
      true,
    );
    expect(lowRatioRes.issues.some((i) => i.code === 'WARN_CLIPPING')).toBe(
      false,
    );

    // Saat ILR > 1.45 (9x550Wp = 4950Wp), hanya WARN_CLIPPING yang muncul tanpa duplikasi WARN_ONGRID_RATIO
    const clippingRes = validateElectricalDesign({
      pvModule: PV_550W,
      inverter: INV_ONGRID_3KW,
      topology: 'ON_GRID',
      totalPanels: 9,
      stringsInParallel: 1,
      dcCableSizeMm2: 6,
      dcCableLengthM: 10,
    });
    expect(clippingRes.issues.some((i) => i.code === 'WARN_CLIPPING')).toBe(
      true,
    );
    expect(clippingRes.issues.some((i) => i.code === 'WARN_ONGRID_RATIO')).toBe(
      false,
    );
  });

  it('21. Memicu WARN_PWM_OVERSIZED pada SCC PWM > 250 Wp / Vmp > 22 V serta INFO_TILT_LOW saat pvTiltDeg < 10 derajat', () => {
    const pwmRes = validateElectricalDesign({
      pvModule: PV_550W,
      inverter: INV_OFFGRID_3KW,
      scc: SCC_PWM_30A,
      topology: 'OFF_GRID',
      totalPanels: 1,
      stringsInParallel: 1,
      dcCableSizeMm2: 6,
      dcCableLengthM: 8,
      pvTiltDeg: 5,
    });

    const pwmIssue = pwmRes.issues.find((i) => i.code === 'WARN_PWM_OVERSIZED');
    expect(pwmIssue).toBeDefined();
    expect(pwmIssue?.severity).toBe('WARNING');
    expect(pwmIssue?.componentId).toBe('scc_mppt');

    const tiltIssue = pwmRes.issues.find((i) => i.code === 'INFO_TILT_LOW');
    expect(tiltIssue).toBeDefined();
    expect(tiltIssue?.severity).toBe('INFO');
    expect(tiltIssue?.componentId).toBe('pv_module');

    // Sudut >= 10 derajat tidak memicu INFO_TILT_LOW
    const okTiltRes = validateElectricalDesign({
      pvModule: PV_550W,
      inverter: INV_ONGRID_3KW,
      topology: 'ON_GRID',
      totalPanels: 6,
      stringsInParallel: 1,
      dcCableSizeMm2: 6,
      dcCableLengthM: 10,
      pvTiltDeg: 12,
    });
    expect(okTiltRes.issues.some((i) => i.code === 'INFO_TILT_LOW')).toBe(
      false,
    );
  });
});

describe('AGENT-02 Core Engine - Kalibrasi Realita 5 Skenario PLTS Indonesia (v1.0.0)', () => {
  it('22. Memastikan seluruh 5 skenario default lolos validasi IEC 62548 / SNI dengan proporsi beban & kemiringan realistis', () => {
    const scenarioIds: ScenarioId[] = [
      'SCEN_HOUSE',
      'SCEN_CLUSTER',
      'SCEN_OFFICE',
      'SCEN_INDUSTRY',
      'SCEN_UTILITY',
    ];

    const results = Object.fromEntries(
      scenarioIds.map((id) => {
        const preset = SCENARIO_PRESETS[id];
        const pvModule = SOLAR_CATALOG.pvModules.find(
          (p) => p.id === preset.defaultPvId,
        )!;
        const inverter = SOLAR_CATALOG.inverters.find(
          (inv) => inv.id === preset.defaultInverterId,
        )!;
        const battery = preset.defaultBatteryId
          ? (SOLAR_CATALOG.batteries.find(
              (b) => b.id === preset.defaultBatteryId,
            ) ?? null)
          : null;

        const sim = runFullSolarSimulation({
          scenarioId: id,
          topology: preset.defaultTopology,
          roofType: preset.defaultRoofType,
          roofTiltDeg: preset.defaultRoofTiltDeg,
          pvTiltDeg: preset.defaultRoofTiltDeg,
          roofAzimuthDeg: preset.defaultRoofAzimuthDeg,
          locationPsh: 4.5,
          loadInputMode: 'CUSTOM_APPLIANCES',
          appliances: preset.defaultAppliances,
          pvModule,
          inverter,
          battery,
          batteryUnitCount: preset.defaultBatteryCount,
          bosPrices: SOLAR_CATALOG.bosPrices,
          arrayRows: preset.defaultRows,
          arrayCols: preset.defaultCols,
          stringsInParallel: preset.defaultStringsInParallel,
          dcCableSizeMm2: preset.defaultDcCableSizeMm2,
          dcCableLengthM: preset.defaultDcCableLengthM,
        });

        expect(sim.electricalSummary.auditStatus).toBe('LOLOS');
        const blockingIssues = sim.validationIssues.filter(
          (issue) => issue.severity !== 'INFO',
        );
        expect(blockingIssues).toHaveLength(0);

        return [id, sim] as const;
      }),
    ) as Record<ScenarioId, ReturnType<typeof runFullSolarSimulation>>;

    // SCEN_HOUSE: 4.40 kWp + 10.24 kWh baterai, konsumsi 10-13 kWh/hari
    const house = results.SCEN_HOUSE.electricalSummary;
    expect(house.installedPvKwp).toBeCloseTo(4.4, 2);
    expect(house.totalBatteryKwh).toBeCloseTo(10.24, 2);
    expect(house.loadSummary.totalDailyEnergyWh / 1000).toBeGreaterThanOrEqual(
      10,
    );
    expect(house.loadSummary.totalDailyEnergyWh / 1000).toBeLessThanOrEqual(13);
    expect(house.loadSummary.nightEnergyWh / 1000).toBeLessThan(
      house.totalBatteryKwh,
    );

    // SCEN_CLUSTER: 26.40 kWp + 46.08 kWh baterai (3x15.36 kWh), klaster 6 rumah + PJU proporsional
    const cluster = results.SCEN_CLUSTER.electricalSummary;
    expect(cluster.installedPvKwp).toBeCloseTo(26.4, 2);
    expect(cluster.totalBatteryKwh).toBeCloseTo(46.08, 2);
    expect(
      cluster.loadSummary.totalDailyEnergyWh / 1000,
    ).toBeGreaterThanOrEqual(60);
    expect(cluster.loadSummary.totalDailyEnergyWh / 1000).toBeLessThanOrEqual(
      85,
    );

    // SCEN_OFFICE: 29.00 kWp On-Grid, ballast 10 deg, beban siang dominan (>80%)
    const office = results.SCEN_OFFICE.electricalSummary;
    expect(SCENARIO_PRESETS.SCEN_OFFICE.defaultRoofTiltDeg).toBe(10);
    expect(office.installedPvKwp).toBeCloseTo(29.0, 2);
    expect(
      office.loadSummary.dayEnergyWh / office.loadSummary.totalDailyEnergyWh,
    ).toBeGreaterThan(0.8);
    expect(results.SCEN_OFFICE.validationIssues).toHaveLength(0);

    // SCEN_INDUSTRY: 92.80 kWp On-Grid 3-fasa standing seam, bebas error/warning IEC
    const industry = results.SCEN_INDUSTRY.electricalSummary;
    expect(industry.installedPvKwp).toBeCloseTo(92.8, 2);
    expect(results.SCEN_INDUSTRY.validationIssues.map((i) => i.code)).toEqual([
      'INFO_TILT_LOW',
    ]);

    // SCEN_UTILITY: 585 kWp Ground-Mount, penerangan gardu bantu 16-24 lampu
    const utility = results.SCEN_UTILITY.electricalSummary;
    const utilityLight = SCENARIO_PRESETS.SCEN_UTILITY.defaultAppliances.find(
      (a) => a.id === 'util_aux_lighting',
    );
    expect(utility.installedPvKwp).toBeCloseTo(585, 1);
    expect(utilityLight?.quantity).toBeGreaterThanOrEqual(16);
    expect(utilityLight?.quantity).toBeLessThanOrEqual(24);
    expect(results.SCEN_UTILITY.validationIssues).toHaveLength(0);
  });
});
