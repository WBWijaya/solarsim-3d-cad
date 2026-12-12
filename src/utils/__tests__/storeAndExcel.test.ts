import { beforeEach, describe, expect, it } from 'vitest';
import XLSX from 'xlsx-js-style';
import { APPLIANCE_LIBRARY } from '@/data/appliances';
import {
  INVERTER_POWER_TIERS_KW,
  PV_POWER_TIERS_WP,
  SOLAR_CATALOG,
  getInverterComparisonMeta,
  getPvComparisonMeta,
} from '@/data/catalog';
import { SCENARIO_PRESETS } from '@/data/scenarios';
import { SCENARIO_ROOF_LIMITS, useSolarStore } from '@/store/useSolarStore';
import type { ScenarioId } from '@/types/solar';
import {
  EXCEL_SHEET_NAMES,
  RAB_PRICE_DISCLAIMER,
  buildSolarWorkbook,
  getExcelFilename,
} from '@/utils/excelExporter';
import {
  PROJECT_FILE_FORMAT,
  PROJECT_FILE_VERSION,
  getProjectFilename,
  parseProjectJson,
  serializeProject,
} from '@/utils/projectSerializer';

describe('Fase 2: Zustand Store, Project Serializer & Excel 5-Sheet RAB Exporter', () => {
  beforeEach(() => {
    useSolarStore.getState().setScenario('SCEN_HOUSE');
  });

  it('memuat state awal lengkap (Bab IX + cameraPreset, treeOffset, trackerEnabled, breakersClosed, visibleLayers)', () => {
    const state = useSolarStore.getState();

    expect(state.scenarioId).toBe('SCEN_HOUSE');
    expect(state.cameraPreset).toBe('ISO');
    expect(state.treeOffset).toEqual([0, 0]);
    expect(state.trackerEnabled).toBe(false);
    expect(state.breakersClosed).toEqual({
      dc_mcb_main: true,
      ac_mccb_main: true,
      battery_breaker: true,
    });
    expect(state.visibleLayers).toEqual({
      layer_environment: true,
      layer_anchoring: true,
      layer_rails: true,
      layer_pv_modules: true,
      layer_wiring: true,
      layer_bos_equipment: true,
    });
    expect(state.electricalSummary.totalPanels).toBe(8);
    expect(state.bomItems.length).toBeGreaterThan(5);
    expect(state.hourlyProfile24h).toHaveLength(24);
  });

  it('berpindah antar 5 skenario dengan kalkulasi sinkron <16ms', () => {
    const scenarios: ScenarioId[] = [
      'SCEN_HOUSE',
      'SCEN_CLUSTER',
      'SCEN_OFFICE',
      'SCEN_INDUSTRY',
      'SCEN_UTILITY',
    ];

    for (const id of scenarios) {
      useSolarStore.getState().setScenario(id);
      const state = useSolarStore.getState();
      expect(state.scenarioId).toBe(id);
      expect(state.electricalSummary.installedPvWp).toBeGreaterThan(0);
      expect(state.electricalSummary.totalCapexIdr).toBeGreaterThan(0);
      expect(state.bomItems.length).toBeGreaterThan(0);
      expect(state.hourlyProfile24h).toHaveLength(24);
      expect(state.lastRecalcMs).toBeLessThan(16);
    }
  });

  it('toggleBreaker("dc_mcb_main") memutus produksi PV menjadi 0 W dan menyalakannya kembali', () => {
    const initialYield =
      useSolarStore.getState().electricalSummary.estimatedDailyYieldKwh;
    expect(initialYield).toBeGreaterThan(0);

    // Matikan MCB DC Utama
    useSolarStore.getState().toggleBreaker('dc_mcb_main');
    const offState = useSolarStore.getState();
    expect(offState.breakersClosed.dc_mcb_main).toBe(false);
    expect(offState.electricalSummary.estimatedDailyYieldKwh).toBe(0);
    expect(
      offState.hourlyProfile24h.every((pt) => pt.pvGenerationW === 0),
    ).toBe(true);

    // Nyalakan kembali MCB DC Utama
    useSolarStore.getState().toggleBreaker('dc_mcb_main');
    const onState = useSolarStore.getState();
    expect(onState.breakersClosed.dc_mcb_main).toBe(true);
    expect(onState.electricalSummary.estimatedDailyYieldKwh).toBeCloseTo(
      initialYield,
      2,
    );
  });

  it('mutasi appliance dan shading langsung merekalkulasi beban & produksi', () => {
    const baseLoadWh =
      useSolarStore.getState().electricalSummary.loadSummary.totalDailyEnergyWh;
    const baseYieldKwh =
      useSolarStore.getState().electricalSummary.estimatedDailyYieldKwh;

    useSolarStore.getState().addAppliance({
      id: 'test_water_heater',
      name: 'Water Heater Listrik',
      category: 'electronics',
      ratedWatt: 1000,
      surgeMultiplier: 1.0,
      quantity: 1,
      dayHours: 1,
      nightHours: 1,
      powerFactor: 0.98,
    });

    const afterAddWh =
      useSolarStore.getState().electricalSummary.loadSummary.totalDailyEnergyWh;
    expect(afterAddWh).toBe(baseLoadWh + 2000);

    useSolarStore.getState().setShadingFactor(0.4);
    const shadedYield =
      useSolarStore.getState().electricalSummary.estimatedDailyYieldKwh;
    expect(shadedYield).toBeLessThan(baseYieldKwh);

    useSolarStore.getState().removeAppliance('test_water_heater');
    expect(
      useSolarStore.getState().electricalSummary.loadSummary.totalDailyEnergyWh,
    ).toBe(baseLoadWh);
  });

  it('applyAutoSizing() menyelaraskan panel, inverter, dan baterai sesuai sizingRecommendation', () => {
    // Kecilkan array dan naikkan beban agar butuh auto-sizing
    useSolarStore.getState().setArrayLayout(1, 2, 1);
    useSolarStore.getState().setBatteryUnitCount(1);
    useSolarStore.getState().setLoadInputMode('QUICK');
    useSolarStore.getState().setQuickLoad(30, 4500);

    const beforeRec =
      useSolarStore.getState().electricalSummary.sizingRecommendation;
    expect(beforeRec.recommendedPanelCount).toBeGreaterThan(2);

    useSolarStore.getState().applyAutoSizing();
    const after = useSolarStore.getState();

    expect(after.electricalSummary.totalPanels).toBeGreaterThanOrEqual(
      beforeRec.recommendedPanelCount,
    );
    expect(after.batteryUnitCount).toBeGreaterThanOrEqual(
      beforeRec.recommendedBatteryUnits,
    );
    expect(after.electricalSummary.totalPanels).toBe(
      after.arrayRows * after.arrayCols,
    );
  });

  it('perubahan array 2x5 -> 3x6 sinkron identik antara store, BOM, dan Sheet 3 Excel', () => {
    // Set awal 2x5 (10 panel)
    useSolarStore.getState().setArrayLayout(2, 5, 1);
    const state2x5 = useSolarStore.getState();
    expect(state2x5.electricalSummary.totalPanels).toBe(10);

    const wb2x5 = buildSolarWorkbook(state2x5);
    const bomSheet2x5 = wb2x5.Sheets[EXCEL_SHEET_NAMES.BOM];
    expect(bomSheet2x5['E2'].v).toBe(10); // Row 2 = PV Module qty

    // Ubah ke 3x6 (18 panel)
    useSolarStore.getState().setArrayLayout(3, 6, 2);
    const state3x6 = useSolarStore.getState();
    expect(state3x6.electricalSummary.totalPanels).toBe(18);
    expect(state3x6.electricalSummary.mounting.endClamps).toBe(12); // 4 * 3 rows
    expect(state3x6.electricalSummary.mounting.midClamps).toBe(30); // 2 * (6-1) * 3 rows

    const wb3x6 = buildSolarWorkbook(state3x6);
    const bomSheet3x6 = wb3x6.Sheets[EXCEL_SHEET_NAMES.BOM];

    // Verifikasi setiap baris BOM di store identik 100% dengan Sheet 3 Excel
    state3x6.bomItems.forEach((bomItem, idx) => {
      const excelRow = idx + 2;
      expect(bomSheet3x6[`A${excelRow}`].v).toBe(bomItem.sku);
      expect(bomSheet3x6[`E${excelRow}`].v).toBe(bomItem.quantity);
      expect(bomSheet3x6[`G${excelRow}`].v).toBe(bomItem.unitPriceIdr);
      expect(bomSheet3x6[`H${excelRow}`].f).toBe(`E${excelRow}*G${excelRow}`);
      expect(bomSheet3x6[`H${excelRow}`].v).toBe(
        bomItem.quantity * bomItem.unitPriceIdr,
      );
    });

    // Verifikasi jumlah mounting naik dibanding 2x5
    const anchorBom2x5 = state2x5.bomItems.find((i) =>
      i.sku.startsWith('MNT-ANCHOR'),
    );
    const anchorBom3x6 = state3x6.bomItems.find((i) =>
      i.sku.startsWith('MNT-ANCHOR'),
    );
    expect(anchorBom2x5).toBeDefined();
    expect(anchorBom3x6).toBeDefined();
    expect(anchorBom3x6!.quantity).toBeGreaterThan(anchorBom2x5!.quantity);
    expect(anchorBom3x6!.quantity).toBe(
      state3x6.electricalSummary.mounting.totalAnchors,
    );

    // Verifikasi baris GRAND TOTAL pada Sheet 3
    const grandTotalRow = state3x6.bomItems.length + 2;
    expect(bomSheet3x6[`A${grandTotalRow}`].v).toBe('GRAND TOTAL');
    expect(bomSheet3x6[`H${grandTotalRow}`].f).toBe(
      `SUM(H2:H${state3x6.bomItems.length + 1})`,
    );
    expect(bomSheet3x6[`H${grandTotalRow}`].v).toBe(
      state3x6.electricalSummary.totalCapexIdr,
    );
  });

  it('membangun 5 worksheet lengkap dengan rumus Excel aktif dan lolos round-trip XLSX binary', () => {
    const state = useSolarStore.getState();
    const wb = buildSolarWorkbook(state);

    // 1. Nama 5 worksheet wajib tepat, bersih tanpa strip maupun garis bawah
    expect(wb.SheetNames).toEqual([
      '01 Ringkasan Sistem',
      '02 Rincian Beban',
      '03 Bill of Materials',
      '04 Wiring & Monitoring',
      '05 Simulasi 24 Jam',
    ]);
    for (const sheetName of wb.SheetNames) {
      expect(sheetName).not.toContain('-');
      expect(sheetName).not.toContain('_');
      expect(sheetName.length).toBeLessThanOrEqual(31);
    }

    // 2. Setiap sheet wajib mengatur lebar kolom (!cols)
    for (const sheetName of wb.SheetNames) {
      const sheet = wb.Sheets[sheetName];
      expect(Array.isArray(sheet['!cols'])).toBe(true);
      expect((sheet['!cols'] ?? []).length).toBeGreaterThanOrEqual(2);
    }

    // 3. Round-trip write -> read binary XLSX untuk memastikan rumus aktif terbaca Excel
    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const parsedWb = XLSX.read(buffer, { type: 'buffer' });
    expect(parsedWb.SheetNames).toEqual(wb.SheetNames);

    // Cek Sheet 2: Rumus beban aktif (=C2*E2*F2, =C2*E2*G2, =H2+I2, =SUM(...))
    const sheet2 = parsedWb.Sheets[EXCEL_SHEET_NAMES.LOADS];
    expect(sheet2['H2'].f).toBe('C2*E2*F2');
    expect(sheet2['I2'].f).toBe('C2*E2*G2');
    expect(sheet2['J2'].f).toBe('H2+I2');
    const loadTotalRow = state.appliances.length + 2;
    expect(sheet2[`H${loadTotalRow}`].f).toBe(
      `SUM(H2:H${state.appliances.length + 1})`,
    );
    expect(sheet2[`I${loadTotalRow}`].f).toBe(
      `SUM(I2:I${state.appliances.length + 1})`,
    );
    expect(sheet2[`J${loadTotalRow}`].f).toBe(
      `SUM(J2:J${state.appliances.length + 1})`,
    );

    // Cek Sheet 3: Rumus BOM aktif (=E2*G2, =SUM(...))
    const sheet3 = parsedWb.Sheets[EXCEL_SHEET_NAMES.BOM];
    expect(sheet3['H2'].f).toBe('E2*G2');
    const bomTotalRow = state.bomItems.length + 2;
    expect(sheet3[`H${bomTotalRow}`].f).toBe(
      `SUM(H2:H${state.bomItems.length + 1})`,
    );

    // Cek Sheet 4: Parameter kelistrikan penting & label Monitoring hadir
    const sheet4Rows = XLSX.utils.sheet_to_json<string[]>(
      parsedWb.Sheets[EXCEL_SHEET_NAMES.WIRING],
      { header: 1 },
    );
    const sheet4Flat = sheet4Rows.flat().join(' ');
    expect(sheet4Flat).toContain('Voc Dingin');
    expect(sheet4Flat).toContain('Vmp Panas');
    expect(sheet4Flat).toContain('Drop Tegangan DC');
    expect(sheet4Flat).toContain('Drop Tegangan AC');
    expect(sheet4Flat).toContain('HASIL MONITORING KELISTRIKAN');
    expect(sheet4Flat).not.toContain('HASIL AUDIT KELISTRIKAN');

    // Cek Sheet 5: 24 baris jam (00:00 - 23:00) + rumus total/rata-rata
    const sheet5 = parsedWb.Sheets[EXCEL_SHEET_NAMES.SIMULATION];
    expect(sheet5['A2'].v).toBe('00:00');
    expect(sheet5['A25'].v).toBe('23:00');
    expect(sheet5['E26'].f).toBe('SUM(E2:E25)/1000');
    expect(sheet5['F26'].f).toBe('SUM(F2:F25)/1000');
    expect(sheet5['H26'].f).toBe('AVERAGE(H2:H25)');

    // Cek format nama file ekspor RAB bersih tanpa underscore
    expect(getExcelFilename('SCEN_HOUSE', new Date(2026, 11, 11))).toBe(
      'RAB PLTS Rumah Tinggal 2026-12-11.xlsx',
    );
    expect(getExcelFilename('SCEN_CLUSTER', new Date(2026, 11, 12))).toBe(
      'RAB PLTS Perumahan 2026-12-12.xlsx',
    );
    expect(getExcelFilename('SCEN_INDUSTRY', new Date(2026, 11, 12))).toBe(
      'RAB PLTS Industri Pabrik 2026-12-12.xlsx',
    );
    expect(getExcelFilename('SCEN_UTILITY', new Date(2026, 11, 12))).toBe(
      'RAB PLTS Pembangkit PLTS 2026-12-12.xlsx',
    );
  });

  it('projectSerializer menyimpan dan memuat .solarproj.json dengan validasi aman', () => {
    useSolarStore.getState().setScenario('SCEN_OFFICE');
    useSolarStore.getState().setArrayLayout(3, 10, 3);
    useSolarStore.getState().setCameraPreset('ROOF');
    useSolarStore.getState().setTreeOffset([2.5, -1.5]);
    useSolarStore.getState().setTrackerEnabled(true);
    useSolarStore.getState().toggleLayerVisibility('layer_environment');

    const json = serializeProject(
      useSolarStore.getState(),
      'Kantor Cabang Bandung',
    );
    const parsed = parseProjectJson(json);

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.project.format).toBe(PROJECT_FILE_FORMAT);
    expect(parsed.project.version).toBe(PROJECT_FILE_VERSION);
    expect(parsed.project.projectName).toBe('Kantor Cabang Bandung');

    // Reset ke skenario lain lalu muat kembali proyek
    useSolarStore.getState().setScenario('SCEN_HOUSE');
    expect(useSolarStore.getState().scenarioId).toBe('SCEN_HOUSE');

    useSolarStore.getState().loadProjectData(parsed.project.data);
    const restored = useSolarStore.getState();

    expect(restored.scenarioId).toBe('SCEN_OFFICE');
    expect(restored.arrayRows).toBe(3);
    expect(restored.arrayCols).toBe(10);
    expect(restored.cameraPreset).toBe('ROOF');
    expect(restored.treeOffset).toEqual([2.5, -1.5]);
    expect(restored.trackerEnabled).toBe(true);
    expect(restored.visibleLayers.layer_environment).toBe(false);
    expect(restored.electricalSummary.totalPanels).toBe(30);
  });

  it('projectSerializer menolak JSON rusak atau skema tidak valid', () => {
    expect(parseProjectJson('{ invalid json').ok).toBe(false);
    expect(parseProjectJson(JSON.stringify({ format: 'wrong', version: 1 })).ok).toBe(
      false,
    );
    expect(
      parseProjectJson(
        JSON.stringify({
          format: PROJECT_FILE_FORMAT,
          version: 99,
          data: {},
        }),
      ).ok,
    ).toBe(false);
    expect(
      parseProjectJson(
        JSON.stringify({
          format: PROJECT_FILE_FORMAT,
          version: 1,
          data: {
            scenarioId: 'SCEN_INVALID',
          },
        }),
      ).ok,
    ).toBe(false);
  });

  it('setBomUnitPrice dan resetCustomPrices memperbarui RAB, CAPEX, dan ekspor Excel dengan catatan referensi harga', () => {
    const initialState = useSolarStore.getState();
    const pvItem = initialState.bomItems[0];
    expect(pvItem).toBeDefined();

    const originalPrice = pvItem.unitPriceIdr;
    const originalCapex = initialState.electricalSummary.totalCapexIdr;
    const customPrice = originalPrice + 250000;

    useSolarStore.getState().setBomUnitPrice(pvItem.sku, customPrice);
    const updatedState = useSolarStore.getState();

    expect(updatedState.customUnitPrices[pvItem.sku]).toBe(customPrice);
    expect(updatedState.bomItems[0].unitPriceIdr).toBe(customPrice);
    expect(updatedState.bomItems[0].totalPriceIdr).toBe(
      customPrice * pvItem.quantity,
    );
    expect(updatedState.electricalSummary.totalCapexIdr).toBe(
      originalCapex + 250000 * pvItem.quantity,
    );

    // Pastikan Excel memakai harga kustom dan menyertakan disclaimer harga pasar
    const wb = buildSolarWorkbook(updatedState);
    const sheet1Rows = XLSX.utils.sheet_to_json<string[]>(
      wb.Sheets[EXCEL_SHEET_NAMES.SUMMARY],
      { header: 1 },
    );
    expect(sheet1Rows.flat().join(' ')).toContain(RAB_PRICE_DISCLAIMER);

    const sheet3 = wb.Sheets[EXCEL_SHEET_NAMES.BOM];
    expect(sheet3['G2'].v).toBe(customPrice);
    expect(sheet3['H2'].v).toBe(customPrice * pvItem.quantity);
    const sheet3Rows = XLSX.utils.sheet_to_json<string[]>(sheet3, {
      header: 1,
    });
    expect(sheet3Rows.flat().join(' ')).toContain(RAB_PRICE_DISCLAIMER);

    // Reset harga kustom kembali ke katalog awal
    useSolarStore.getState().resetCustomPrices();
    const resetState = useSolarStore.getState();
    expect(resetState.customUnitPrices).toEqual({});
    expect(resetState.bomItems[0].unitPriceIdr).toBe(originalPrice);
    expect(resetState.electricalSummary.totalCapexIdr).toBe(originalCapex);
  });

  it('setPvTiltDeg memisahkan sudut atap statis dari kemiringan bracket PV dan memperbarui simulasi iradiasi', () => {
    // Cek sudut atap statis dan default pvTiltDeg per skenario
    const expectedSlopes: Record<
      ScenarioId,
      { roofTilt: number; defaultPvTilt: number }
    > = {
      SCEN_HOUSE: { roofTilt: 22, defaultPvTilt: 0 },
      SCEN_CLUSTER: { roofTilt: 25, defaultPvTilt: 0 },
      SCEN_OFFICE: { roofTilt: 0, defaultPvTilt: 10 },
      SCEN_INDUSTRY: { roofTilt: 8, defaultPvTilt: 0 },
      SCEN_UTILITY: { roofTilt: 0, defaultPvTilt: 10 },
    };

    for (const [id, expected] of Object.entries(expectedSlopes) as Array<
      [ScenarioId, { roofTilt: number; defaultPvTilt: number }]
    >) {
      useSolarStore.getState().setScenario(id);
      const s = useSolarStore.getState();
      expect(s.roofTiltDeg).toBe(expected.roofTilt);
      expect(s.pvTiltDeg).toBe(expected.defaultPvTilt);
    }

    // Ubah pvTiltDeg di SCEN_OFFICE (dak datar 0 deg) -> roofTiltDeg tetap 0, simulasi berubah
    useSolarStore.getState().setScenario('SCEN_OFFICE');
    const yieldAt10 =
      useSolarStore.getState().electricalSummary.estimatedDailyYieldKwh;

    useSolarStore.getState().setPvTiltDeg(30);
    const afterTilt = useSolarStore.getState();
    expect(afterTilt.roofTiltDeg).toBe(0);
    expect(afterTilt.pvTiltDeg).toBe(30);
    expect(afterTilt.electricalSummary.estimatedDailyYieldKwh).not.toBe(
      yieldAt10,
    );

    // Nilai di luar 0..30 di-clamp otomatis
    useSolarStore.getState().setPvTiltDeg(55);
    expect(useSolarStore.getState().pvTiltDeg).toBe(30);
    useSolarStore.getState().setPvTiltDeg(-5);
    expect(useSolarStore.getState().pvTiltDeg).toBe(0);
  });

  it('SCENARIO_ROOF_LIMITS melakukan clamping otomatis pada setArrayDimensions dan applyAutoSizing', () => {
    expect(SCENARIO_ROOF_LIMITS.SCEN_HOUSE).toEqual({
      maxRows: 3,
      maxCols: 6,
      usableWidthM: 7.4,
      usableLengthM: 7.4,
      roofSlopeDeg: 22,
    });
    expect(SCENARIO_ROOF_LIMITS.SCEN_UTILITY.maxRows).toBe(30);
    expect(SCENARIO_ROOF_LIMITS.SCEN_UTILITY.maxCols).toBe(40);

    // Input melebihi batas atap SCEN_HOUSE (max 3x6)
    useSolarStore.getState().setScenario('SCEN_HOUSE');
    useSolarStore.getState().setArrayDimensions(8, 12);
    const clamped = useSolarStore.getState();
    expect(clamped.arrayRows).toBe(3);
    expect(clamped.arrayCols).toBe(6);
    expect(clamped.electricalSummary.totalPanels).toBe(18);
    expect(clamped.roofLimitClamped).toBe(true);

    // Input aman dalam batas atap
    useSolarStore.getState().setArrayDimensions(2, 5);
    const withinLimit = useSolarStore.getState();
    expect(withinLimit.arrayRows).toBe(2);
    expect(withinLimit.arrayCols).toBe(5);
    expect(withinLimit.roofLimitClamped).toBe(false);

    // Auto-sizing dengan beban ekstrem di SCEN_HOUSE tetap terbatasi luas atap (3x6)
    useSolarStore.getState().setLoadInputMode('QUICK');
    useSolarStore.getState().setQuickLoad(120, 10000);
    useSolarStore.getState().applyAutoSizing();
    const autoClamped = useSolarStore.getState();
    expect(autoClamped.arrayRows).toBeLessThanOrEqual(
      SCENARIO_ROOF_LIMITS.SCEN_HOUSE.maxRows,
    );
    expect(autoClamped.arrayCols).toBeLessThanOrEqual(
      SCENARIO_ROOF_LIMITS.SCEN_HOUSE.maxCols,
    );
    expect(autoClamped.roofLimitClamped).toBe(true);
  });

  it('mendukung state Guided Wizard (hasCompletedWizard) dan tema monokrom (themeMode)', () => {
    const initial = useSolarStore.getState();
    expect(initial.hasCompletedWizard).toBe(false);
    expect(initial.themeMode).toBe('light');

    useSolarStore.getState().setHasCompletedWizard(true);
    useSolarStore.getState().toggleThemeMode();

    expect(useSolarStore.getState().hasCompletedWizard).toBe(true);
    expect(useSolarStore.getState().themeMode).toBe('dark');

    // Berpindah skenario tidak mereset wizard & tema pilihan pengguna
    useSolarStore.getState().setScenario('SCEN_OFFICE');
    expect(useSolarStore.getState().hasCompletedWizard).toBe(true);
    expect(useSolarStore.getState().themeMode).toBe('dark');

    useSolarStore.getState().toggleThemeMode();
    expect(useSolarStore.getState().themeMode).toBe('light');
  });

  it('projectSerializer menyimpan dan memulihkan customUnitPrices dan pvTiltDeg', () => {
    useSolarStore.getState().setScenario('SCEN_OFFICE');
    useSolarStore.getState().setPvTiltDeg(18);
    const firstSku = useSolarStore.getState().bomItems[0].sku;
    useSolarStore.getState().setBomUnitPrice(firstSku, 2123000);

    const json = serializeProject(useSolarStore.getState(), 'Office V2');
    const parsed = parseProjectJson(json);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    useSolarStore.getState().setScenario('SCEN_HOUSE');
    useSolarStore.getState().loadProjectData(parsed.project.data);

    const restored = useSolarStore.getState();
    expect(restored.scenarioId).toBe('SCEN_OFFICE');
    expect(restored.pvTiltDeg).toBe(18);
    expect(restored.customUnitPrices[firstSku]).toBe(2123000);
    expect(restored.bomItems[0].unitPriceIdr).toBe(2123000);
  });

  it('katalog V3 memiliki variasi perangkat & beban nyata lengkap dengan penamaan bersih tanpa garis bawah', () => {
    // PV: 410 Wp - 700 Wp (mencakup PERC, TOPCon, dan Bifacial)
    expect(SOLAR_CATALOG.pvModules.length).toBeGreaterThanOrEqual(10);
    for (const wp of PV_POWER_TIERS_WP) {
      expect(SOLAR_CATALOG.pvModules.some((p) => p.pmaxW === wp)).toBe(true);
    }
    expect(
      SOLAR_CATALOG.pvModules.some((p) => p.cellType === 'Monocrystalline PERC'),
    ).toBe(true);
    expect(
      SOLAR_CATALOG.pvModules.some((p) => p.cellType === 'N-Type TOPCon'),
    ).toBe(true);
    expect(
      SOLAR_CATALOG.pvModules.some((p) => p.cellType.includes('Bifacial')),
    ).toBe(true);

    // Inverter: mencakup seluruh varian daya nyata On-Grid, Hybrid, Off-Grid
    expect(SOLAR_CATALOG.inverters.length).toBeGreaterThanOrEqual(30);
    for (const kw of INVERTER_POWER_TIERS_KW.ON_GRID) {
      expect(
        SOLAR_CATALOG.inverters.some(
          (inv) =>
            inv.type === 'ON_GRID' &&
            Math.round(inv.ratedAcPowerW / 100) / 10 === kw,
        ),
      ).toBe(true);
    }
    for (const kw of INVERTER_POWER_TIERS_KW.HYBRID) {
      expect(
        SOLAR_CATALOG.inverters.some(
          (inv) =>
            inv.type === 'HYBRID' &&
            Math.round(inv.ratedAcPowerW / 100) / 10 === kw,
        ),
      ).toBe(true);
    }
    for (const kw of INVERTER_POWER_TIERS_KW.OFF_GRID) {
      expect(
        SOLAR_CATALOG.inverters.some(
          (inv) =>
            inv.type === 'OFF_GRID' &&
            Math.round(inv.ratedAcPowerW / 100) / 10 === kw,
        ),
      ).toBe(true);
    }

    // Metadata perbandingan ala HOMER valid
    const samplePvMeta = getPvComparisonMeta(SOLAR_CATALOG.pvModules[0]);
    expect(samplePvMeta.pricePerWpIdr).toBeGreaterThan(0);
    expect(samplePvMeta.areaM2).toBeGreaterThan(0);
    const sampleInvMeta = getInverterComparisonMeta(SOLAR_CATALOG.inverters[0]);
    expect(sampleInvMeta.pricePerKwIdr).toBeGreaterThan(0);

    // Baterai: modular 2.4 kWh hingga rak komersial 102.4 kWh
    expect(SOLAR_CATALOG.batteries.length).toBeGreaterThanOrEqual(7);
    expect(SOLAR_CATALOG.batteries.some((b) => b.energyWh >= 50000)).toBe(true);
    expect(SOLAR_CATALOG.batteries.some((b) => b.energyWh >= 100000)).toBe(
      true,
    );

    // Pastikan tidak ada garis bawah (_) pada label brand/model perangkat
    for (const pv of SOLAR_CATALOG.pvModules) {
      expect(`${pv.brand} ${pv.model}`).not.toContain('_');
    }
    for (const inv of SOLAR_CATALOG.inverters) {
      expect(`${inv.brand} ${inv.model}`).not.toContain('_');
    }
    for (const scc of SOLAR_CATALOG.sccs) {
      expect(`${scc.brand} ${scc.model}`).not.toContain('_');
    }
    for (const batt of SOLAR_CATALOG.batteries) {
      expect(`${batt.brand} ${batt.model}`).not.toContain('_');
    }

    // Pastikan pustaka beban nyata lengkap (termasuk kantor)
    expect(APPLIANCE_LIBRARY.length).toBeGreaterThanOrEqual(40);
    const officeNames = APPLIANCE_LIBRARY.map((a) => a.name).join(' ');
    expect(officeNames).toContain('Laptop');
    expect(officeNames).toContain('Monitor');
    expect(officeNames).toContain('Mesin Fotokopi');
    expect(officeNames).toContain('Proyektor');
    expect(officeNames).toContain('Microwave');
    expect(officeNames).toContain('Mesin Kopi');
    expect(officeNames).toContain('CCTV');
  });

  it('seluruh 5 skenario default lulus audit kelistrikan (LOLOS) dan pesan validasi bebas kode teknis backend', () => {
    const scenarios: ScenarioId[] = [
      'SCEN_HOUSE',
      'SCEN_CLUSTER',
      'SCEN_OFFICE',
      'SCEN_INDUSTRY',
      'SCEN_UTILITY',
    ];

    for (const id of scenarios) {
      useSolarStore.getState().setScenario(id);
      const state = useSolarStore.getState();
      expect(state.electricalSummary.auditStatus).toBe('LOLOS');
      const nonInfoIssues = state.validationIssues.filter(
        (issue) => issue.severity !== 'INFO',
      );
      expect(nonInfoIssues).toHaveLength(0);
      if (id === 'SCEN_INDUSTRY') {
        // Atap standing seam pabrik 8 deg (< 10 deg) memicu INFO_TILT_LOW non-blocking
        expect(state.validationIssues.map((i) => i.code)).toEqual([
          'INFO_TILT_LOW',
        ]);
      } else {
        expect(state.validationIssues).toHaveLength(0);
      }
    }

    // Pemicu masalah voltase/kabel menghasilkan judul & pesan manusiawi tanpa kode backend
    useSolarStore.getState().setScenario('SCEN_HOUSE');
    useSolarStore.getState().setDcCable(4, 90);
    const issues = useSolarStore.getState().validationIssues;
    expect(issues.length).toBeGreaterThan(0);

    const backendCodePattern = /\b(WARN_|ERR_)[A-Z0-9_]+\b/;
    for (const issue of issues) {
      expect(issue.title).not.toMatch(backendCodePattern);
      expect(issue.message).not.toMatch(backendCodePattern);
      expect(issue.recommendation).not.toMatch(backendCodePattern);
    }
  });

  it('aturan kontekstual baterai kebesaran memberi WARNING edukatif (bukan error fatal CRITICAL)', () => {
    useSolarStore.getState().setScenario('SCEN_HOUSE');
    // Pasang baterai komersial 102.4 kWh pada rumah 4.4 kWp (~15 kWh/hari)
    useSolarStore.getState().setSelectedBatteryId('batt_byd_100kwh');
    useSolarStore.getState().setBatteryUnitCount(1);

    const hybridState = useSolarStore.getState();
    const battIssue = hybridState.validationIssues.find(
      (i) => i.code === 'WARN_BATTERY_OVERSIZED',
    );
    expect(battIssue).toBeDefined();
    expect(battIssue?.severity).toBe('WARNING');
    expect(hybridState.electricalSummary.auditStatus).toBe('PERINGATAN');
    expect(battIssue?.message).toContain('Hybrid');
    expect(battIssue?.message).toContain('pemadaman listrik PLN');
  });

  it('Excel RAB V3 menerapkan gaya monokrom Calibri 12-13, border tipis, zebra #F7F7F7, wrapText, dan dimensi dinamis', () => {
    useSolarStore.getState().setScenario('SCEN_OFFICE');
    const state = useSolarStore.getState();
    const wb = buildSolarWorkbook(state);

    // Sheet 1: Title banner gelap Calibri 13 Bold + wrapText
    const sheet1 = wb.Sheets[EXCEL_SHEET_NAMES.SUMMARY];
    expect(sheet1['A1'].s?.font?.name).toBe('Calibri');
    expect(sheet1['A1'].s?.font?.sz).toBe(13);
    expect(sheet1['A1'].s?.font?.bold).toBe(true);
    expect(sheet1['A1'].s?.fill?.fgColor?.rgb).toBe('18181B');
    expect(sheet1['A1'].s?.alignment?.wrapText).toBe(true);

    // Sheet 3: Header gelap Calibri 12 Bold, zebra #F7F7F7 pada baris genap data, border tipis, !rows dinamis
    const sheet3 = wb.Sheets[EXCEL_SHEET_NAMES.BOM];
    expect(sheet3['A1'].s?.font?.name).toBe('Calibri');
    expect(sheet3['A1'].s?.font?.sz).toBe(12);
    expect(sheet3['A1'].s?.font?.bold).toBe(true);
    expect(sheet3['A1'].s?.fill?.fgColor?.rgb).toBe('27272A');
    expect(sheet3['A2'].s?.fill?.fgColor?.rgb).toBe('FFFFFF');
    expect(sheet3['A3'].s?.fill?.fgColor?.rgb).toBe('F7F7F7');
    expect(sheet3['A2'].s?.border?.top?.style).toBe('thin');
    expect(sheet3['D2'].s?.alignment?.wrapText).toBe(true);
    expect(Array.isArray(sheet3['!rows'])).toBe(true);
    expect((sheet3['!rows'] ?? []).length).toBeGreaterThan(
      state.bomItems.length,
    );

    // Round-trip XLSX binary mempertahankan rumus aktif di Sheet 2 & Sheet 3
    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const parsedWb = XLSX.read(buffer, { type: 'buffer' });
    expect(parsedWb.Sheets[EXCEL_SHEET_NAMES.BOM]['H2'].f).toBe('E2*G2');
    expect(parsedWb.Sheets[EXCEL_SHEET_NAMES.LOADS]['H2'].f).toBe('C2*E2*F2');
  });

  it('penamaan skenario bahasa umum dan nama file proyek bebas underscore serta kode teknis', () => {
    expect(SCENARIO_PRESETS.SCEN_HOUSE.name).toBe('Rumah Tinggal');
    expect(SCENARIO_PRESETS.SCEN_CLUSTER.name).toBe('Perumahan');
    expect(SCENARIO_PRESETS.SCEN_OFFICE.name).toBe('Gedung Kantor');
    expect(SCENARIO_PRESETS.SCEN_INDUSTRY.name).toBe('Industri / Pabrik');
    expect(SCENARIO_PRESETS.SCEN_UTILITY.name).toBe('Pembangkit PLTS');

    const techCodeRegex = /\b(WARN_|ERR_|SCEN_)[A-Z0-9_]*\b/;
    const testDate = new Date(2026, 11, 12);
    const scenarios: ScenarioId[] = [
      'SCEN_HOUSE',
      'SCEN_CLUSTER',
      'SCEN_OFFICE',
      'SCEN_INDUSTRY',
      'SCEN_UTILITY',
    ];

    for (const id of scenarios) {
      const preset = SCENARIO_PRESETS[id];
      expect(preset.name).not.toMatch(techCodeRegex);
      expect(preset.subtitle).not.toMatch(techCodeRegex);

      const excelName = getExcelFilename(id, testDate);
      expect(excelName).not.toContain('_');
      expect(excelName).not.toMatch(techCodeRegex);

      const projName = getProjectFilename(id, undefined, testDate);
      expect(projName).not.toContain('_');
      expect(projName).not.toMatch(techCodeRegex);
    }

    expect(
      getProjectFilename('SCEN_UTILITY', undefined, testDate),
    ).toBe('Proyek PLTS Pembangkit PLTS 2026-12-12.solarproj.json');
    expect(
      getProjectFilename('SCEN_OFFICE', 'Kantor_Cabang__Bandung', testDate),
    ).toBe('Kantor Cabang Bandung 2026-12-12.solarproj.json');
  });

  it('v1.0.0: menyinkronkan dcMcbRatingA, inverterToPvRatio, INFO_TILT_LOW, BOM Grounding (<= 5 Ohm) & MC4 ke Excel RAB tanpa em dash', () => {
    useSolarStore.getState().setScenario('SCEN_HOUSE');
    const houseState = useSolarStore.getState();

    expect(houseState.electricalSummary.dcMcbRatingA).toBeGreaterThan(0);
    expect(houseState.electricalSummary.inverterToPvRatio).toBeGreaterThan(0);

    // Item BOM Grounding & Bonding <= 5 Ohm wajib tersedia
    const gndRod = houseState.bomItems.find((i) => i.sku === 'BOS-GND-ROD');
    const gndCable = houseState.bomItems.find((i) => i.sku === 'BOS-CBL-GND');
    const gndPit = houseState.bomItems.find((i) => i.sku === 'BOS-GND-PIT');
    expect(gndRod).toBeDefined();
    expect(gndRod?.name).toContain('Ground Rod Tembaga');
    expect(gndCable).toBeDefined();
    expect(gndCable?.name).toContain('Hijau-Kuning');
    expect(gndPit).toBeDefined();
    expect(gndPit?.name).toContain('Bak Kontrol Beton');

    // MC4 Male/Female Pair sinkron dengan jumlah string paralel (+ 2 cadangan)
    useSolarStore.getState().setArrayLayout(3, 6, 3);
    const updated = useSolarStore.getState();
    const mc4Item = updated.bomItems.find((i) => i.sku === 'BOS-MC4-PAIR');
    expect(mc4Item).toBeDefined();
    expect(mc4Item?.quantity).toBe(3 * 2 + 2);

    // Cek info kemiringan < 10 derajat dari store -> engine -> validationIssues
    useSolarStore.getState().setScenario('SCEN_OFFICE');
    useSolarStore.getState().setPvTiltDeg(5);
    expect(
      useSolarStore
        .getState()
        .validationIssues.some((i) => i.code === 'INFO_TILT_LOW'),
    ).toBe(true);
    useSolarStore.getState().setPvTiltDeg(12);
    expect(
      useSolarStore
        .getState()
        .validationIssues.some((i) => i.code === 'INFO_TILT_LOW'),
    ).toBe(false);

    // Verifikasi Excel 5-sheet memuat Grounding, MC4, rumus SUM akurat, dan bebas em dash (U+2014)
    const wb = buildSolarWorkbook(updated);
    const bomSheet = wb.Sheets[EXCEL_SHEET_NAMES.BOM];
    const grandTotalRow = updated.bomItems.length + 2;
    expect(bomSheet[`H${grandTotalRow}`].f).toBe(
      `SUM(H2:H${updated.bomItems.length + 1})`,
    );
    expect(bomSheet[`H${grandTotalRow}`].v).toBe(
      updated.electricalSummary.totalCapexIdr,
    );

    const bomRowsText = XLSX.utils
      .sheet_to_json<string[]>(bomSheet, { header: 1 })
      .flat()
      .join(' ');
    expect(bomRowsText).toContain('BOS-GND-ROD');
    expect(bomRowsText).toContain('BOS-CBL-GND');
    expect(bomRowsText).toContain('BOS-GND-PIT');
    expect(bomRowsText).toContain('BOS-MC4-PAIR');

    for (const sheetName of wb.SheetNames) {
      const sheetText = XLSX.utils
        .sheet_to_json<string[]>(wb.Sheets[sheetName], { header: 1 })
        .flat()
        .join(' ');
      expect(sheetText).not.toContain('\u2014');
    }
  });

  it('v1.0.0: mendukung showXrayPv, includeMonitoring (termasuk Pyranometer utilitas), dan kompatibilitas .solarproj.json lama', () => {
    // 1. State showXrayPv toggle
    useSolarStore.getState().setScenario('SCEN_HOUSE');
    expect(useSolarStore.getState().showXrayPv).toBe(false);
    useSolarStore.getState().toggleXrayPv();
    expect(useSolarStore.getState().showXrayPv).toBe(true);
    useSolarStore.getState().toggleXrayPv();
    expect(useSolarStore.getState().showXrayPv).toBe(false);

    // 2. includeMonitoring default false di SCEN_HOUSE, dapat diaktifkan oleh user
    const houseBase = useSolarStore.getState();
    expect(houseBase.includeMonitoring).toBe(false);
    expect(
      houseBase.bomItems.some((i) => i.sku === 'BOS-MON-LOGGER'),
    ).toBe(false);
    const baseCapex = houseBase.electricalSummary.totalCapexIdr;

    useSolarStore.getState().setIncludeMonitoring(true);
    const houseMon = useSolarStore.getState();
    expect(houseMon.includeMonitoring).toBe(true);
    expect(houseMon.bomItems.some((i) => i.sku === 'BOS-MON-LOGGER')).toBe(
      true,
    );
    expect(houseMon.bomItems.some((i) => i.sku === 'BOS-MON-PYRANO')).toBe(
      false,
    );
    expect(houseMon.electricalSummary.totalCapexIdr).toBeGreaterThan(baseCapex);

    useSolarStore.getState().setIncludeMonitoring(false);
    expect(useSolarStore.getState().includeMonitoring).toBe(false);
    expect(useSolarStore.getState().electricalSummary.totalCapexIdr).toBe(
      baseCapex,
    );

    // 3. SCEN_UTILITY otomatis menyertakan Data Logger + Pyranometer dan bisa diubah user
    useSolarStore.getState().setScenario('SCEN_UTILITY');
    const utilState = useSolarStore.getState();
    expect(utilState.includeMonitoring).toBe(true);
    expect(utilState.bomItems.some((i) => i.sku === 'BOS-MON-LOGGER')).toBe(
      true,
    );
    expect(utilState.bomItems.some((i) => i.sku === 'BOS-MON-PYRANO')).toBe(
      true,
    );

    const utilWb = buildSolarWorkbook(utilState);
    const summaryText = XLSX.utils
      .sheet_to_json<string[]>(utilWb.Sheets[EXCEL_SHEET_NAMES.SUMMARY], {
        header: 1,
      })
      .flat()
      .join(' ');
    expect(summaryText).toContain('Pyranometer');
    expect(summaryText).toContain('Rating MCB DC Minimal');
    expect(summaryText).toContain('PERFORMA ENERGI, MONITORING & INVESTASI');
    expect(summaryText).toContain('Status Monitoring Keamanan IEC / SNI');
    expect(summaryText).toContain('Jumlah Catatan / Temuan Monitoring');
    expect(summaryText).not.toContain('Status Audit');
    expect(summaryText).not.toContain(' - ');

    useSolarStore.getState().setIncludeMonitoring(false);
    expect(
      useSolarStore
        .getState()
        .bomItems.some((i) => i.sku === 'BOS-MON-LOGGER'),
    ).toBe(false);
    expect(
      useSolarStore
        .getState()
        .bomItems.some((i) => i.sku === 'BOS-MON-PYRANO'),
    ).toBe(false);

    // 4. Kompatibilitas .solarproj.json lama tanpa field includeMonitoring / showXrayPv
    useSolarStore.getState().setScenario('SCEN_HOUSE');
    const legacyRaw = JSON.parse(
      serializeProject(useSolarStore.getState(), 'Proyek Lama V0'),
    ) as {
      format: string;
      version: number;
      exportedAt: string;
      projectName: string;
      data: Record<string, unknown>;
    };
    delete legacyRaw.data.includeMonitoring;
    delete legacyRaw.data.showXrayPv;

    const parsedLegacy = parseProjectJson(JSON.stringify(legacyRaw));
    expect(parsedLegacy.ok).toBe(true);
    if (!parsedLegacy.ok) return;

    useSolarStore.getState().setScenario('SCEN_UTILITY');
    useSolarStore.getState().loadProjectData(parsedLegacy.project.data);
    const loadedLegacy = useSolarStore.getState();
    expect(loadedLegacy.scenarioId).toBe('SCEN_HOUSE');
    expect(loadedLegacy.includeMonitoring).toBe(false);
    expect(loadedLegacy.electricalSummary.totalPanels).toBe(8);
  });
});
