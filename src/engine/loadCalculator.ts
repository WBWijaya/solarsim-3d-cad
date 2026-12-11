import type { LoadApplianceItem, LoadCalculationResult } from '../types/solar';

export interface QuickLoadInput {
  dailyKwh: number;
  peakWatt: number;
  /** Fraction of daily energy consumed during daytime (06:00-18:00). Default 0.5 */
  dayShareRatio?: number;
  /** Peak surge multiplier for quick estimation. Default 1.5 */
  surgeMultiplier?: number;
}

export interface LoadCalculatorInput {
  mode: 'QUICK' | 'CUSTOM_APPLIANCES';
  appliances?: LoadApplianceItem[];
  quickDailyKwh?: number;
  quickPeakWatt?: number;
  dayShareRatio?: number;
  quickSurgeMultiplier?: number;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Hitung profil beban listrik harian, daya puncak, dan lonjakan daya (surge)
 * dari daftar peralatan kustom (Bab 6.1 Playbook).
 */
export function calculateLoadFromAppliances(
  appliances: LoadApplianceItem[],
): LoadCalculationResult {
  let dayEnergyWh = 0;
  let nightEnergyWh = 0;
  let peakLoadW = 0;
  let maxSingleSurgeDeltaW = 0;

  for (const item of appliances) {
    const watt = Math.max(0, item.ratedWatt);
    const qty = Math.max(0, item.quantity);
    const dayHours = Math.max(0, Math.min(12, item.dayHours));
    const nightHours = Math.max(0, Math.min(12, item.nightHours));
    const surgeMult = Math.max(1, item.surgeMultiplier);

    const totalItemWatt = watt * qty;
    dayEnergyWh += totalItemWatt * dayHours;
    nightEnergyWh += totalItemWatt * nightHours;
    peakLoadW += totalItemWatt;

    if (qty > 0) {
      const surgeDelta = watt * (surgeMult - 1);
      if (surgeDelta > maxSingleSurgeDeltaW) {
        maxSingleSurgeDeltaW = surgeDelta;
      }
    }
  }

  const totalDailyEnergyWh = dayEnergyWh + nightEnergyWh;
  const maxSurgeLoadW = peakLoadW + maxSingleSurgeDeltaW;

  return {
    dayEnergyWh: round2(dayEnergyWh),
    nightEnergyWh: round2(nightEnergyWh),
    totalDailyEnergyWh: round2(totalDailyEnergyWh),
    peakLoadW: round2(peakLoadW),
    maxSurgeLoadW: round2(maxSurgeLoadW),
  };
}

/**
 * Hitung profil beban listrik pada mode cepat (QUICK) berdasarkan kWh/hari dan daya puncak.
 */
export function calculateQuickLoad(input: QuickLoadInput): LoadCalculationResult {
  const dailyKwh = Math.max(0, input.dailyKwh);
  const peakWatt = Math.max(0, input.peakWatt);
  const dayShare = Math.max(0, Math.min(1, input.dayShareRatio ?? 0.5));
  const surgeMult = Math.max(1, input.surgeMultiplier ?? 1.5);

  const totalDailyEnergyWh = dailyKwh * 1000;
  const dayEnergyWh = totalDailyEnergyWh * dayShare;
  const nightEnergyWh = totalDailyEnergyWh - dayEnergyWh;
  const maxSurgeLoadW = peakWatt * surgeMult;

  return {
    dayEnergyWh: round2(dayEnergyWh),
    nightEnergyWh: round2(nightEnergyWh),
    totalDailyEnergyWh: round2(totalDailyEnergyWh),
    peakLoadW: round2(peakWatt),
    maxSurgeLoadW: round2(maxSurgeLoadW),
  };
}

/**
 * Entry point terpadu kalkulasi beban untuk mode QUICK maupun CUSTOM_APPLIANCES.
 */
export function calculateLoad(input: LoadCalculatorInput): LoadCalculationResult {
  if (input.mode === 'QUICK') {
    return calculateQuickLoad({
      dailyKwh: input.quickDailyKwh ?? 0,
      peakWatt: input.quickPeakWatt ?? 0,
      dayShareRatio: input.dayShareRatio,
      surgeMultiplier: input.quickSurgeMultiplier,
    });
  }

  return calculateLoadFromAppliances(input.appliances ?? []);
}
