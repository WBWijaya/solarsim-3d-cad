import type {
  BatterySpec,
  HourlySimPoint,
  InverterSpec,
  LoadCalculationResult,
  PVModuleSpec,
  SystemTopology,
} from '../types/solar';

export interface SunPosition {
  elevationDeg: number;
  azimuthDeg: number;
}

export interface SolarSimulation24hInput {
  pvModule: PVModuleSpec;
  inverter: InverterSpec;
  totalPanels: number;
  inverterCount?: number;
  topology: SystemTopology;
  roofTiltDeg: number;
  roofAzimuthDeg: number;
  /** Peak Sun Hours lokasi (default 4.5 Indonesia) */
  locationPsh?: number;
  /** Lintang geografis dalam derajat (default -6.2 Jakarta/Indonesia) */
  latitudeDeg?: number;
  /** Hari dalam setahun 1..365 (default 80 ekuinoks) */
  dayOfYear?: number;
  /** Faktor bayangan statis/dinamis 0..1 (0 = tanpa bayangan, 1 = tertutup penuh) */
  shadingFactor?: number;
  /** Opsional: faktor bayangan spesifik per jam (panjang 24) */
  hourlyShadingFactors?: number[];
  /** Profil beban harian untuk simulasi keseimbangan daya & baterai */
  loadSummary: LoadCalculationResult;
  battery?: BatterySpec | null;
  batteryUnitCount?: number;
  /** SoC awal pukul 00:00 dalam % (default 50% untuk Hybrid/Off-Grid) */
  initialBatterySocPct?: number;
  /** Status MCB DC (jika false, produksi PV = 0W) */
  dcBreakerClosed?: boolean;
}

// Bobot beban siang (06:00-17:00) dan malam (18:00-05:00), masing-masing berjumlah 1.0
const DAY_HOUR_WEIGHTS: Record<number, number> = {
  6: 0.055,
  7: 0.07,
  8: 0.085,
  9: 0.095,
  10: 0.1,
  11: 0.105,
  12: 0.1,
  13: 0.1,
  14: 0.095,
  15: 0.085,
  16: 0.065,
  17: 0.045,
};

const NIGHT_HOUR_WEIGHTS: Record<number, number> = {
  18: 0.125,
  19: 0.14,
  20: 0.135,
  21: 0.12,
  22: 0.095,
  23: 0.075,
  0: 0.055,
  1: 0.05,
  2: 0.045,
  3: 0.045,
  4: 0.05,
  5: 0.065,
};

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function formatHourLabel(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}

/**
 * Menghitung sudut elevasi dan azimuth matahari (0 = Utara, 90 = Timur, 180 = Selatan, 270 = Barat)
 * untuk lintang tertentu (default -6.2 deg Indonesia).
 */
export function getSunPosition(
  hour: number,
  latitudeDeg = -6.2,
  dayOfYear = 80,
): SunPosition {
  const latRad = latitudeDeg * DEG_TO_RAD;
  const declinationDeg =
    23.45 * Math.sin(((2 * Math.PI) / 365) * (284 + dayOfYear));
  const declRad = declinationDeg * DEG_TO_RAD;

  // Sudut jam matahari (deg): negatif di pagi hari, 0 di tengah hari, positif di sore hari
  const hourAngleRad = 15 * (hour - 12) * DEG_TO_RAD;

  const sinElevation = clamp(
    Math.sin(latRad) * Math.sin(declRad) +
      Math.cos(latRad) * Math.cos(declRad) * Math.cos(hourAngleRad),
    -1,
    1,
  );
  const elevationRad = Math.asin(sinElevation);
  const elevationDeg = elevationRad * RAD_TO_DEG;

  const cosElevation = Math.cos(elevationRad);
  let azimuthDeg = 0;

  if (Math.abs(cosElevation) > 1e-6 && Math.abs(Math.cos(latRad)) > 1e-6) {
    const cosAz = clamp(
      (Math.sin(declRad) - sinElevation * Math.sin(latRad)) /
        (cosElevation * Math.cos(latRad)),
      -1,
      1,
    );
    const rawAzDeg = Math.acos(cosAz) * RAD_TO_DEG;
    azimuthDeg = hour <= 12 ? rawAzDeg : 360 - rawAzDeg;
  } else {
    azimuthDeg = declinationDeg >= latitudeDeg ? 0 : 180;
  }

  return {
    elevationDeg: round2(elevationDeg),
    azimuthDeg: round2(azimuthDeg),
  };
}

/**
 * Menghitung Plane-of-Array (POA) irradiance pada permukaan miring dengan sudut tilt & azimuth atap.
 */
export function calculatePoaIrradianceWm2(
  sun: SunPosition,
  roofTiltDeg: number,
  roofAzimuthDeg: number,
  locationPsh = 4.5,
): number {
  if (sun.elevationDeg <= 0) {
    return 0;
  }

  const elRad = sun.elevationDeg * DEG_TO_RAD;
  const azRad = sun.azimuthDeg * DEG_TO_RAD;
  const tiltRad = clamp(roofTiltDeg, 0, 90) * DEG_TO_RAD;
  const roofAzRad = roofAzimuthDeg * DEG_TO_RAD;

  const sinEl = Math.sin(elRad);
  // Model langit cerah (DNI + DHI) terkalibrasi untuk iklim tropis Indonesia
  const dni = 920 * Math.pow(0.76, Math.pow(Math.max(0.05, sinEl), -0.678));
  const dhi = 115 * sinEl;

  const cosIncidence =
    Math.sin(elRad) * Math.cos(tiltRad) +
    Math.cos(elRad) * Math.sin(tiltRad) * Math.cos(azRad - roofAzRad);

  const beamComponent = dni * Math.max(0, cosIncidence);
  const diffuseComponent = dhi * ((1 + Math.cos(tiltRad)) / 2);
  const pshScale = clamp(locationPsh / 4.5, 0.35, 1.6);

  return round2(clamp((beamComponent + diffuseComponent) * pshScale, 0, 1150));
}

/**
 * Simulasi produksi PLTS, temperatur sel, shading, baterai (SoC%), dan ekspor/impor PLN
 * selama 24 jam penuh (00:00 - 23:00) sesuai Bab 6.5 Playbook.
 */
export function simulateSolar24Hours(
  input: SolarSimulation24hInput,
): HourlySimPoint[] {
  const latitudeDeg = input.latitudeDeg ?? -6.2;
  const dayOfYear = input.dayOfYear ?? 80;
  const locationPsh = input.locationPsh ?? 4.5;
  const totalPanels = Math.max(0, Math.floor(input.totalPanels));
  const inverterCount = Math.max(1, Math.floor(input.inverterCount ?? 1));
  const dcBreakerClosed = input.dcBreakerClosed ?? true;
  const etaInv = clamp(input.inverter.efficiencyPct / 100, 0.5, 1);
  const maxAcOutputW = input.inverter.ratedAcPowerW * inverterCount;

  const hasBattery =
    input.topology !== 'ON_GRID' &&
    Boolean(input.battery) &&
    (input.batteryUnitCount ?? 0) > 0;
  const batteryUnitCount = hasBattery
    ? Math.max(0, Math.floor(input.batteryUnitCount ?? 0))
    : 0;
  const totalBatteryWh =
    hasBattery && input.battery ? input.battery.energyWh * batteryUnitCount : 0;
  const batteryDod = hasBattery && input.battery ? clamp(input.battery.dod, 0.1, 1) : 0.85;
  const minSocPct = hasBattery ? (1 - batteryDod) * 100 : 0;
  const maxBatteryChargeRateW = totalBatteryWh * 0.5; // 0.5C batas aman charge/discharge
  const batteryRoundTripEff =
    input.battery?.chemistry === 'VRLA_GEL' ? 0.85 : 0.95;

  let currentSocPct = hasBattery
    ? clamp(input.initialBatterySocPct ?? 50, minSocPct, 100)
    : 0;

  const points: HourlySimPoint[] = [];

  for (let hour = 0; hour < 24; hour++) {
    const sun = getSunPosition(hour, latitudeDeg, dayOfYear);
    const irradianceWm2 = calculatePoaIrradianceWm2(
      sun,
      input.roofTiltDeg,
      input.roofAzimuthDeg,
      locationPsh,
    );

    // Profil suhu lingkungan diurnal tropis (~24.5C dini hari hingga ~33.5C pukul 14:00)
    const tAmbC = 29 + 4.5 * Math.sin(((hour - 8) / 24) * 2 * Math.PI);
    const tCellC =
      tAmbC + ((input.pvModule.noctC - 20) / 800) * irradianceWm2;
    const tempDerating = Math.max(
      0.5,
      1 + (input.pvModule.tempCoeffPmax / 100) * (tCellC - 25),
    );

    const shadingFactor = clamp(
      input.hourlyShadingFactors?.[hour] ?? input.shadingFactor ?? 0,
      0,
      1,
    );

    let pvGenerationW = 0;
    if (dcBreakerClosed && irradianceWm2 > 0 && totalPanels > 0) {
      const rawPvW =
        totalPanels *
        input.pvModule.pmaxW *
        (irradianceWm2 / 1000) *
        tempDerating *
        (1 - shadingFactor) *
        etaInv;
      pvGenerationW = Math.min(rawPvW, maxAcOutputW);
    }

    // Beban listrik jam ke-h (Wh per jam = rata-rata Watt pada jam tersebut)
    const loadDemandW =
      hour >= 6 && hour <= 17
        ? input.loadSummary.dayEnergyWh * (DAY_HOUR_WEIGHTS[hour] ?? 1 / 12)
        : input.loadSummary.nightEnergyWh * (NIGHT_HOUR_WEIGHTS[hour] ?? 1 / 12);

    const netPowerW = pvGenerationW - loadDemandW;
    let batteryPowerW = 0;
    let gridPowerW = 0;

    if (!hasBattery || totalBatteryWh <= 0) {
      batteryPowerW = 0;
      currentSocPct = 0;
      gridPowerW = input.topology === 'OFF_GRID' ? 0 : netPowerW;
    } else if (netPowerW >= 0) {
      // Kelebihan daya PV -> isi baterai terlebih dahulu
      const maxStorableWh = ((100 - currentSocPct) / 100) * totalBatteryWh;
      const maxInputWh = maxStorableWh / batteryRoundTripEff;
      const chargeW = Math.min(netPowerW, maxBatteryChargeRateW, maxInputWh);

      batteryPowerW = chargeW;
      currentSocPct = clamp(
        currentSocPct + ((chargeW * batteryRoundTripEff) / totalBatteryWh) * 100,
        minSocPct,
        100,
      );
      const surplusAfterChargeW = netPowerW - chargeW;
      gridPowerW = input.topology === 'HYBRID' ? surplusAfterChargeW : 0;
    } else {
      // Defisit daya -> kosongkan baterai hingga batas DoD
      const deficitW = Math.abs(netPowerW);
      const availableWh = ((currentSocPct - minSocPct) / 100) * totalBatteryWh;
      const dischargeW = Math.min(deficitW, maxBatteryChargeRateW, availableWh);

      batteryPowerW = -dischargeW;
      currentSocPct = clamp(
        currentSocPct - (dischargeW / totalBatteryWh) * 100,
        minSocPct,
        100,
      );
      const remainingDeficitW = deficitW - dischargeW;
      gridPowerW = input.topology === 'HYBRID' ? -remainingDeficitW : 0;
    }

    points.push({
      hour,
      label: formatHourLabel(hour),
      sunElevationDeg: sun.elevationDeg,
      sunAzimuthDeg: sun.azimuthDeg,
      irradianceWm2,
      pvGenerationW: round2(pvGenerationW),
      loadDemandW: round2(loadDemandW),
      batteryPowerW: round2(batteryPowerW),
      batterySocPct: round2(currentSocPct),
      gridPowerW: round2(gridPowerW),
    });
  }

  return points;
}
