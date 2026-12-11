import type {
  InverterSpec,
  LoadCalculationResult,
  PVModuleSpec,
  SCCSpec,
  SystemTopology,
  ValidationIssue,
} from '../types/solar';

export const COPPER_RESISTIVITY_OHM_MM2_PER_M = 0.0175;
export const DC_VDROP_LIMIT_PCT = 1.5;
export const AC_VDROP_LIMIT_PCT = 3.0;
export const ILR_CLIPPING_LIMIT = 1.45;
export const BATTERY_OVERSIZE_YIELD_RATIO = 1.5;

const STANDARD_DC_CABLE_SIZES: ReadonlyArray<4 | 6 | 10 | 16> = [4, 6, 10, 16];
const STANDARD_AC_CABLE_SIZES = [
  4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240, 300, 400,
] as const;

export interface ElectricalValidationInput {
  pvModule: PVModuleSpec;
  inverter: InverterSpec;
  scc?: SCCSpec | null;
  topology: SystemTopology;
  totalPanels: number;
  stringsInParallel: number;
  /** Jika tidak diisi, dihitung dari Math.floor(totalPanels / stringsInParallel) */
  panelsPerString?: number;
  /** Jumlah unit inverter paralel (default 1) */
  inverterCount?: number;
  dcCableSizeMm2: 4 | 6 | 10 | 16;
  dcCableLengthM: number;
  /** Panjang kabel AC dari inverter ke panel distribusi (default 15m) */
  acCableLengthM?: number;
  /** Penampang kabel AC (mm2). Jika kosong, dipilih otomatis sesuai arus nominal IEC */
  acCableSizeMm2?: number;
  /** Suhu lingkungan minimum (degC). Default 15C Indonesia */
  tMinC?: number;
  /** Suhu lingkungan maksimum (degC). Default 35C Indonesia */
  tAmbMaxC?: number;
  /** Iradiasi puncak untuk perhitungan T_cell (W/m2). Default 1000 */
  irradianceWm2?: number;
  /** Profil beban untuk validasi overload & lonjakan (surge) inverter */
  loadSummary?: LoadCalculationResult;
}

export interface ElectricalValidationOutput {
  panelsPerString: number;
  stringsInParallel: number;
  stringsPerMppt: number;
  installedPvWp: number;
  installedPvKwp: number;
  vocColdV: number;
  tCellHotC: number;
  vmpHotV: number;
  iscPerMpptA: number;
  iscTotalA: number;
  impPerMpptA: number;
  impTotalA: number;
  ilrRatio: number;
  dcVoltageDropPct: number;
  acVoltageDropPct: number;
  recommendedDcCableMm2: 4 | 6 | 10 | 16;
  recommendedAcCableMm2: number;
  issues: ValidationIssue[];
  auditStatus: 'LOLOS' | 'PERINGATAN' | 'PERLU PERBAIKAN';
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function selectAutoAcCableSizeMm2(
  currentA: number,
  lengthM: number,
  phase: 1 | 3,
): number {
  const voltageV = phase === 3 ? 400 : 230;
  const factor = phase === 3 ? Math.sqrt(3) : 2;

  for (const area of STANDARD_AC_CABLE_SIZES) {
    const vDropPct =
      voltageV > 0
        ? ((factor * lengthM * currentA * COPPER_RESISTIVITY_OHM_MM2_PER_M) /
            (area * voltageV)) *
          100
        : 0;
    const roughAmpacityA = area * 4.5;
    if (vDropPct <= 2.5 && currentA <= roughAmpacityA) {
      return area;
    }
  }

  return STANDARD_AC_CABLE_SIZES[STANDARD_AC_CABLE_SIZES.length - 1];
}

function recommendDcCableSizeMm2(
  lengthM: number,
  currentA: number,
  vmpStringV: number,
): 4 | 6 | 10 | 16 {
  if (vmpStringV <= 0 || currentA <= 0 || lengthM <= 0) {
    return 4;
  }

  for (const size of STANDARD_DC_CABLE_SIZES) {
    const vDrop =
      ((2 * lengthM * currentA * COPPER_RESISTIVITY_OHM_MM2_PER_M) /
        (size * vmpStringV)) *
      100;
    if (vDrop <= DC_VDROP_LIMIT_PCT) {
      return size;
    }
  }

  return 16;
}

export function determineAuditStatus(
  issues: ValidationIssue[],
): 'LOLOS' | 'PERINGATAN' | 'PERLU PERBAIKAN' {
  if (issues.some((issue) => issue.severity === 'CRITICAL')) {
    return 'PERLU PERBAIKAN';
  }
  if (issues.some((issue) => issue.severity === 'WARNING')) {
    return 'PERINGATAN';
  }
  return 'LOLOS';
}

export interface BatteryOversizingInput {
  topology: SystemTopology;
  totalBatteryKwh: number;
  estimatedDailyYieldKwh: number;
  dcBreakerClosed?: boolean;
}

/**
 * Evaluasi kontekstual kapasitas baterai dibanding produksi energi harian panel surya.
 * Tidak pernah memblokir sebagai error fatal (selalu WARNING edukatif).
 */
export function evaluateBatteryOversizingIssue(
  input: BatteryOversizingInput,
): ValidationIssue | null {
  if (
    input.topology === 'ON_GRID' ||
    input.dcBreakerClosed === false ||
    input.totalBatteryKwh <= 0 ||
    input.estimatedDailyYieldKwh <= 0
  ) {
    return null;
  }

  if (
    input.totalBatteryKwh <=
    input.estimatedDailyYieldKwh * BATTERY_OVERSIZE_YIELD_RATIO
  ) {
    return null;
  }

  const battLabel = round2(input.totalBatteryKwh);
  const yieldLabel = round2(input.estimatedDailyYieldKwh);

  if (input.topology === 'HYBRID') {
    return {
      id: 'issue-battery-oversized',
      severity: 'WARNING',
      code: 'WARN_BATTERY_OVERSIZED',
      componentId: 'battery_lifepo4',
      title: 'Kapasitas Baterai Melebihi Produksi Harian Panel Surya',
      message: `Kapasitas baterai saat ini (${battLabel} kWh) lebih besar daripada estimasi energi harian yang dihasilkan panel surya (${yieldLabel} kWh/hari), sehingga berisiko tidak terisi penuh hanya dari matahari setiap hari, kecuali pada sistem Hybrid ini cadangan baterai memang sengaja disimpan untuk antisipasi pemadaman listrik PLN.`,
      recommendation:
        'Konfigurasi tetap aman jika baterai dipakai sebagai cadangan darurat PLN. Jika ingin pengisian harian penuh dari matahari, tambahkan jumlah panel surya atau sesuaikan jumlah modul baterai.',
    };
  }

  return {
    id: 'issue-battery-oversized',
    severity: 'WARNING',
    code: 'WARN_BATTERY_OVERSIZED',
    componentId: 'battery_lifepo4',
    title: 'Kapasitas Baterai Jauh Melebihi Produksi Harian Panel Surya',
    message: `Kapasitas baterai saat ini (${battLabel} kWh) lebih besar daripada energi harian yang dihasilkan panel surya (${yieldLabel} kWh/hari). Pada sistem Off-Grid tanpa PLN, baterai berisiko tidak terisi penuh setiap hari sehingga efisiensi dan umur pakai baterai menurun.`,
    recommendation:
      'Tambahkan jumlah panel surya agar produksi energi harian mencukupi pengisian baterai, atau kurangi jumlah modul baterai agar seimbang.',
  };
}

/**
 * Validasi penuh kelistrikan PLTS berdasarkan standar IEC 62548 / SNI (Bab 6.3 Playbook).
 * Seluruh judul, pesan, dan rekomendasi menggunakan bahasa Indonesia yang manusiawi tanpa kode teknis backend.
 */
export function validateElectricalDesign(
  input: ElectricalValidationInput,
): ElectricalValidationOutput {
  const { pvModule, inverter, scc, topology } = input;
  const totalPanels = Math.max(0, Math.floor(input.totalPanels));
  const stringsInParallel = Math.max(1, Math.floor(input.stringsInParallel));
  const inverterCount = Math.max(1, Math.floor(input.inverterCount ?? 1));
  const panelsPerString =
    input.panelsPerString !== undefined
      ? Math.max(1, Math.floor(input.panelsPerString))
      : Math.max(1, Math.floor(totalPanels / stringsInParallel));

  const tMinC = input.tMinC ?? 15;
  const tAmbMaxC = input.tAmbMaxC ?? 35;
  const irradianceWm2 = input.irradianceWm2 ?? 1000;
  const dcCableLengthM = Math.max(0, input.dcCableLengthM);
  const acCableLengthM = Math.max(0, input.acCableLengthM ?? 15);

  const installedPvWp = totalPanels * pvModule.pmaxW;
  const installedPvKwp = installedPvWp / 1000;

  // 1. Voc suhu dingin (IEC 62548)
  const vocColdV =
    panelsPerString *
    pvModule.vocV *
    (1 + (pvModule.tempCoeffVoc / 100) * (tMinC - 25));

  // 2. Suhu sel & Vmp suhu panas
  const tCellHotC = tAmbMaxC + ((pvModule.noctC - 20) / 800) * irradianceWm2;
  const vmpHotV =
    panelsPerString *
    pvModule.vmpV *
    (1 + (pvModule.tempCoeffPmax / 100) * (tCellHotC - 25));

  // 3. Arus hubung singkat (Isc x 1.25) dan Imp
  const totalMppts = Math.max(1, inverter.mpptCount * inverterCount);
  const stringsPerMppt = Math.max(1, Math.ceil(stringsInParallel / totalMppts));
  const iscPerMpptA = stringsPerMppt * pvModule.iscA * 1.25;
  const iscTotalA = stringsInParallel * pvModule.iscA * 1.25;
  const impPerMpptA = stringsPerMppt * pvModule.impA;
  const impTotalA = stringsInParallel * pvModule.impA;

  // 4. Rasio DC/AC (ILR)
  const totalRatedAcW = inverter.ratedAcPowerW * inverterCount;
  const totalMaxSurgeW = inverter.maxSurgePowerW * inverterCount;
  const ilrRatio = totalRatedAcW > 0 ? installedPvWp / totalRatedAcW : 0;

  // 5. Rugi tegangan kabel DC (pada central inverter dengan >2 string/MPPT via combiner box, kabel PV1-F membawa arus per string)
  const dcStringCableCurrentA =
    stringsPerMppt > 2 ? pvModule.impA : impPerMpptA;
  const vmpStringStcV = panelsPerString * pvModule.vmpV;
  const dcVoltageDropPct =
    vmpStringStcV > 0 && input.dcCableSizeMm2 > 0
      ? ((2 *
          dcCableLengthM *
          dcStringCableCurrentA *
          COPPER_RESISTIVITY_OHM_MM2_PER_M) /
          (input.dcCableSizeMm2 * vmpStringStcV)) *
        100
      : 0;
  const recommendedDcCableMm2 = recommendDcCableSizeMm2(
    dcCableLengthM,
    dcStringCableCurrentA,
    vmpStringStcV,
  );

  // 6. Rugi tegangan kabel AC
  const acVoltageV = inverter.phase === 3 ? 400 : 230;
  const acFactor = inverter.phase === 3 ? Math.sqrt(3) : 2;
  const acPowerFactor = 0.95;
  const acCurrentPerInverterA =
    inverter.phase === 3
      ? inverter.ratedAcPowerW / (Math.sqrt(3) * acVoltageV * acPowerFactor)
      : inverter.ratedAcPowerW / (acVoltageV * acPowerFactor);

  const recommendedAcCableMm2 = selectAutoAcCableSizeMm2(
    acCurrentPerInverterA,
    acCableLengthM,
    inverter.phase,
  );
  const effectiveAcCableMm2 = input.acCableSizeMm2 ?? recommendedAcCableMm2;
  const acVoltageDropPct =
    acVoltageV > 0 && effectiveAcCableMm2 > 0
      ? ((acFactor *
          acCableLengthM *
          acCurrentPerInverterA *
          COPPER_RESISTIVITY_OHM_MM2_PER_M) /
          (effectiveAcCableMm2 * acVoltageV)) *
        100
      : 0;

  // Kumpulkan temuan validasi dengan bahasa manusiawi (tanpa kode teknis di title/message)
  const issues: ValidationIssue[] = [];
  const usingExternalScc = topology === 'OFF_GRID' && Boolean(scc);

  // Cek Overvoltage (CRITICAL)
  if (usingExternalScc && scc) {
    if (vocColdV > scc.maxPvVocV) {
      issues.push({
        id: 'issue-overvoltage-scc',
        severity: 'CRITICAL',
        code: 'ERR_OVERVOLTAGE',
        componentId: 'scc_mppt',
        title: 'Tegangan Rangkaian Panel Melebihi Batas Aman SCC',
        message: `Pada kondisi pagi hari bersuhu dingin (${tMinC} C), tegangan maksimum rangkaian panel mencapai ${round2(vocColdV)} V dan melampaui batas aman ${scc.brand} ${scc.model} (${scc.maxPvVocV} V). Kondisi ini berisiko merusak komponen elektronik di dalam SCC.`,
        recommendation:
          'Kurangi jumlah panel yang disusun seri dalam satu string, atau pilih SCC MPPT dengan batas tegangan masuk lebih tinggi.',
      });
    }
  } else if (vocColdV > inverter.maxDcVoltageV) {
    issues.push({
      id: 'issue-overvoltage-inverter',
      severity: 'CRITICAL',
      code: 'ERR_OVERVOLTAGE',
      componentId: 'inverter',
      title: 'Tegangan Rangkaian Panel Melebihi Batas Aman Inverter',
      message: `Pada kondisi pagi hari bersuhu dingin (${tMinC} C), tegangan puncak panel mencapai ${round2(vocColdV)} V sehingga melampaui batas input DC maksimum inverter (${inverter.maxDcVoltageV} V). Hal ini dapat merusak modul input inverter secara permanen.`,
      recommendation:
        'Kurangi jumlah panel seri per string (bagi menjadi lebih banyak string paralel), atau gunakan inverter dengan batas tegangan DC lebih tinggi.',
    });
  }

  // Cek Undervoltage MPPT (WARNING)
  if (usingExternalScc && scc) {
    const targetBattV = inverter.batteryVoltageV ?? 48;
    if (vmpHotV < targetBattV + 5) {
      issues.push({
        id: 'issue-undervoltage-scc',
        severity: 'WARNING',
        code: 'WARN_UNDERVOLTAGE',
        componentId: 'scc_mppt',
        title: 'Tegangan Kerja Panel Terlalu Rendah untuk Pengisian SCC',
        message: `Saat panel memanas di siang hari, tegangan kerjanya turun ke ${round2(vmpHotV)} V sehingga terlalu dekat dengan tegangan bank baterai (${targetBattV} V). Dampaknya, proses pengisian baterai menjadi lambat atau berhenti saat cuaca panas.`,
        recommendation:
          'Tambahkan minimal 1 panel seri dalam setiap string agar tegangan kerja selalu berada di atas tegangan baterai.',
      });
    }
  } else if (vmpHotV < inverter.mpptMinVoltageV) {
    issues.push({
      id: 'issue-undervoltage-inverter',
      severity: 'WARNING',
      code: 'WARN_UNDERVOLTAGE',
      componentId: 'inverter',
      title: 'Tegangan Kerja Panel Terlalu Rendah Saat Siang Panas',
      message: `Saat suhu sel panel naik hingga ${round2(tCellHotC)} C di siang hari, tegangan kerjanya turun ke ${round2(vmpHotV)} V dan berada di bawah ambang kerja minimum MPPT inverter (${inverter.mpptMinVoltageV} V). Akibatnya, inverter sulit beroperasi optimal pada siang hari.`,
      recommendation:
        'Tambahkan jumlah panel seri dalam satu string agar tegangan kerja tetap aman di dalam rentang operasi MPPT inverter.',
    });
  }

  // Cek Overcurrent (CRITICAL)
  if (usingExternalScc && scc) {
    const battV = Math.max(12, inverter.batteryVoltageV ?? 48);
    const estChargeCurrentA = installedPvWp / battV;
    if (estChargeCurrentA > scc.maxChargeCurrentA) {
      issues.push({
        id: 'issue-overcurrent-scc',
        severity: 'CRITICAL',
        code: 'ERR_OVERCURRENT',
        componentId: 'scc_mppt',
        title: 'Arus Pengisian Panel Melebihi Kapasitas SCC',
        message: `Estimasi arus pengisian ke baterai mencapai ${round2(estChargeCurrentA)} A (sistem ${battV} V), melampaui kapasitas maksimum SCC sebesar ${scc.maxChargeCurrentA} A. Kelebihan arus ini dapat memicu panas berlebih dan proteksi mati otomatis.`,
        recommendation:
          'Gunakan SCC dengan kapasitas arus pengisian lebih besar atau bagi rangkaian panel ke beberapa unit SCC secara paralel.',
      });
    }
  } else if (
    iscPerMpptA > inverter.maxIscPerMpptA ||
    impPerMpptA > inverter.maxInputCurrentPerMpptA
  ) {
    issues.push({
      id: 'issue-overcurrent-inverter',
      severity: 'CRITICAL',
      code: 'ERR_OVERCURRENT',
      componentId: 'inverter',
      title: 'Arus Masuk Panel Melebihi Batas Input Inverter',
      message: `Arus kerja per kanal MPPT mencapai ${round2(impPerMpptA)} A (arus hubung singkat desain ${round2(iscPerMpptA)} A), melampaui batas aman inverter (maksimal operasi ${inverter.maxInputCurrentPerMpptA} A, hubung singkat ${inverter.maxIscPerMpptA} A). Kondisi ini berisiko menimbulkan panas berlebih pada terminal DC.`,
      recommendation:
        'Kurangi jumlah string paralel pada setiap kanal MPPT, pilih inverter dengan kanal MPPT lebih banyak, atau gunakan inverter berkapasitas arus lebih besar.',
    });
  }

  // Cek ILR / Clipping (WARNING)
  if (ilrRatio > ILR_CLIPPING_LIMIT) {
    issues.push({
      id: 'issue-clipping-ilr',
      severity: 'WARNING',
      code: 'WARN_CLIPPING',
      componentId: 'inverter',
      title: 'Kapasitas Panel Surya Terlalu Besar Dibanding Inverter',
      message: `Rasio daya panel surya terhadap inverter mencapai ${round2(ilrRatio)} kali (batas rekomendasi maksimal ${ILR_CLIPPING_LIMIT} kali). Pada jam terik siang hari, sebagian daya surya tidak dapat dikonversi dan terbuang (clipping).`,
      recommendation:
        'Naikkan kapasitas inverter ke kelas daya berikutnya atau kurangi jumlah panel agar rasio daya berada di kisaran ideal 1.00 - 1.35 kali.',
    });
  }

  // Cek Voltage Drop DC (WARNING)
  if (dcVoltageDropPct > DC_VDROP_LIMIT_PCT) {
    issues.push({
      id: 'issue-vdrop-dc',
      severity: 'WARNING',
      code: 'WARN_VDROP',
      componentId: 'dc_combiner_box',
      title: 'Rugi Tegangan Kabel DC Melebihi Batas Efisiensi',
      message: `Penurunan tegangan pada jalur kabel DC mencapai ${round2(dcVoltageDropPct)}% (kabel ${input.dcCableSizeMm2} mm2 sepanjang ${dcCableLengthM} meter), melebihi batas efisiensi standar 1.5%. Sebagian energi dari panel surya hilang menjadi panas di sepanjang kabel.`,
      recommendation: `Perbesar ukuran kabel surya DC ke ${recommendedDcCableMm2} mm2 atau perpendek jarak jalur kabel dari atap ke inverter.`,
    });
  }

  // Cek Voltage Drop AC (WARNING)
  if (acVoltageDropPct > AC_VDROP_LIMIT_PCT) {
    issues.push({
      id: 'issue-vdrop-ac',
      severity: 'WARNING',
      code: 'WARN_VDROP',
      componentId: 'ac_mccb',
      title: 'Rugi Tegangan Kabel AC Melebihi Batas Efisiensi',
      message: `Penurunan tegangan pada jalur kabel AC menuju panel distribusi mencapai ${round2(acVoltageDropPct)}% (kabel ${effectiveAcCableMm2} mm2 sepanjang ${acCableLengthM} meter), melampaui batas standar 3.0%. Efisiensi distribusi daya ke beban bangunan menjadi berkurang.`,
      recommendation: `Gunakan kabel AC berpenampang minimal ${recommendedAcCableMm2} mm2 atau dekatkan posisi inverter dengan panel distribusi utama.`,
    });
  }

  // Cek Inverter Overload & Surge (CRITICAL untuk sistem Hybrid / Off-Grid)
  if (input.loadSummary && topology !== 'ON_GRID') {
    const isPeakOverload = input.loadSummary.peakLoadW > totalRatedAcW;
    const isSurgeOverload = input.loadSummary.maxSurgeLoadW > totalMaxSurgeW;

    if (isPeakOverload || isSurgeOverload) {
      const reasons: string[] = [];
      if (isPeakOverload) {
        reasons.push(
          `beban puncak serentak ${round2(input.loadSummary.peakLoadW)} W melebihi daya kontinu inverter ${totalRatedAcW} W`,
        );
      }
      if (isSurgeOverload) {
        reasons.push(
          `lonjakan tarikan awal peralatan ${round2(input.loadSummary.maxSurgeLoadW)} W melebihi batas lonjakan inverter ${totalMaxSurgeW} W`,
        );
      }

      issues.push({
        id: 'issue-inverter-overload',
        severity: 'CRITICAL',
        code: 'ERR_INVERTER_OVERLOAD',
        componentId: 'inverter',
        title: 'Beban Listrik Melampaui Kapasitas Daya Inverter',
        message: `Kebutuhan daya peralatan berisiko membuat inverter mati mendadak (trip) karena ${reasons.join(' serta ')}.`,
        recommendation:
          'Gunakan inverter dengan kapasitas daya dan lonjakan start lebih besar, tambah unit inverter paralel, atau kurangi pemakaian peralatan berat secara bersamaan.',
      });
    }
  }

  return {
    panelsPerString,
    stringsInParallel,
    stringsPerMppt,
    installedPvWp: round2(installedPvWp),
    installedPvKwp: round2(installedPvKwp),
    vocColdV: round2(vocColdV),
    tCellHotC: round2(tCellHotC),
    vmpHotV: round2(vmpHotV),
    iscPerMpptA: round2(iscPerMpptA),
    iscTotalA: round2(iscTotalA),
    impPerMpptA: round2(impPerMpptA),
    impTotalA: round2(impTotalA),
    ilrRatio: round2(ilrRatio),
    dcVoltageDropPct: round2(dcVoltageDropPct),
    acVoltageDropPct: round2(acVoltageDropPct),
    recommendedDcCableMm2,
    recommendedAcCableMm2,
    issues,
    auditStatus: determineAuditStatus(issues),
  };
}
