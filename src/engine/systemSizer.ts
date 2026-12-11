import type {
  BatterySpec,
  LoadCalculationResult,
  PVModuleSpec,
  SystemSizingRecommendation,
  SystemTopology,
} from '../types/solar';

export interface SystemSizerInput {
  load: LoadCalculationResult;
  pvModule: PVModuleSpec;
  topology: SystemTopology;
  battery?: BatterySpec | null;
  /** Peak Sun Hours (jam/hari). Default 4.5 */
  psh?: number;
  /** Performance Ratio sistem (0-1). Default 0.80 */
  performanceRatio?: number;
  /** Hari otonomi baterai untuk Hybrid/Off-Grid. Default 1 */
  autonomyDays?: number;
  /** Efisiensi baterai (default 0.95 untuk LiFePO4, 0.85 untuk VRLA_GEL) */
  batteryEfficiency?: number;
  /** Efisiensi inverter (default 0.93) */
  inverterEfficiency?: number;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Auto-sizing kapasitas PV, jumlah panel, kapasitas inverter minimal,
 * dan kapasitas baterai sesuai standar IEC/SNI (Bab 6.2 Playbook).
 */
export function calculateSystemSizing(
  input: SystemSizerInput,
): SystemSizingRecommendation {
  const psh = Math.max(0.5, input.psh ?? 4.5);
  const pr = Math.max(0.1, Math.min(1, input.performanceRatio ?? 0.8));
  const autonomyDays = Math.max(0, input.autonomyDays ?? 1);
  const inverterEfficiency = Math.max(0.5, Math.min(1, input.inverterEfficiency ?? 0.93));

  const requiredPvWp =
    input.load.totalDailyEnergyWh > 0
      ? input.load.totalDailyEnergyWh / (psh * pr)
      : 0;

  const recommendedPanelCount =
    requiredPvWp > 0 && input.pvModule.pmaxW > 0
      ? Math.ceil(requiredPvWp / input.pvModule.pmaxW)
      : 0;

  const minInverterW = Math.max(
    input.load.peakLoadW * 1.25,
    input.load.maxSurgeLoadW / 2.0,
  );

  let requiredBatteryWh = 0;
  let recommendedBatteryUnits = 0;

  if (input.topology === 'HYBRID' || input.topology === 'OFF_GRID') {
    const dod = Math.max(0.1, Math.min(1, input.battery?.dod ?? 0.85));
    const defaultBattEff = input.battery?.chemistry === 'VRLA_GEL' ? 0.85 : 0.95;
    const battEff = Math.max(0.5, Math.min(1, input.batteryEfficiency ?? defaultBattEff));

    if (input.load.nightEnergyWh > 0 && autonomyDays > 0) {
      requiredBatteryWh =
        (input.load.nightEnergyWh * autonomyDays) / (dod * battEff * inverterEfficiency);
    }

    if (requiredBatteryWh > 0 && input.battery && input.battery.energyWh > 0) {
      recommendedBatteryUnits = Math.ceil(requiredBatteryWh / input.battery.energyWh);
    }
  }

  return {
    requiredPvWp: round2(requiredPvWp),
    recommendedPanelCount,
    minInverterW: round2(minInverterW),
    requiredBatteryWh: round2(requiredBatteryWh),
    recommendedBatteryUnits,
  };
}
