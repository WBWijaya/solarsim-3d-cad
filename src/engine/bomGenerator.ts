import type {
  BOMItem,
  BOSUnitPrices,
  BatterySpec,
  InverterSpec,
  MountingGeometryResult,
  PVModuleSpec,
  RoofType,
  SCCSpec,
  SystemTopology,
} from '../types/solar';

export interface BOMGeneratorInput {
  pvModule: PVModuleSpec;
  inverter: InverterSpec;
  scc?: SCCSpec | null;
  battery?: BatterySpec | null;
  bosPrices: BOSUnitPrices;
  roofType: RoofType;
  topology: SystemTopology;
  mounting: MountingGeometryResult;
  stringsInParallel: number;
  inverterCount?: number;
  sccCount?: number;
  batteryUnitCount?: number;
  dcCableSizeMm2: 4 | 6 | 10 | 16;
  dcCableLengthM: number;
  acCableLengthM?: number;
}

interface RoofAnchorMeta {
  sku: string;
  name: string;
  specification: string;
  unitPriceIdr: number;
}

function getRoofAnchorMeta(
  roofType: RoofType,
  bosPrices: BOSUnitPrices,
): RoofAnchorMeta {
  switch (roofType) {
    case 'PITCHED_METAL':
      return {
        sku: 'MNT-ANCHOR-LFEET',
        name: 'L-Feet Bracket Aluminium + Karet EPDM',
        specification: 'Anodized Al 6005-T5 + Baut Lag M8 Stainless 304 (Atap Metal/Spandek)',
        unitPriceIdr: bosPrices.lFeetIdr,
      };
    case 'PITCHED_TILE':
      return {
        sku: 'MNT-ANCHOR-TILE',
        name: 'Tile Roof Hook Stainless 304',
        specification: 'Bracket Kait Genteng Keramik/Beton Anti Karat SUS304',
        unitPriceIdr: bosPrices.tileHookIdr,
      };
    case 'STANDING_SEAM':
      return {
        sku: 'MNT-ANCHOR-SEAM',
        name: 'Standing Seam Roof Clamp',
        specification: 'Penjepit Klip Atap Metal Standing Seam Tanpa Bor (Anti Bocor)',
        unitPriceIdr: bosPrices.seamClampIdr,
      };
    case 'FLAT_CONCRETE':
      return {
        sku: 'MNT-ANCHOR-BALLAST',
        name: 'Ballast Block Mount Dak Beton',
        specification: 'Pemberat Blok Beton K-300 + Dudukan Triangle Frame Tanpa Bor Dak',
        unitPriceIdr: bosPrices.ballastBlockIdr,
      };
    case 'GROUND_MOUNT':
      return {
        sku: 'MNT-ANCHOR-PILE',
        name: 'Ground Pile Galvanized Steel',
        specification: 'Tiang Pancang Hot-Dip Galvanized Q235B (Skala Utilitas/Lahan Terbuka)',
        unitPriceIdr: bosPrices.groundPileIdr,
      };
  }
}

function getDcCableUnitPrice(
  sizeMm2: 4 | 6 | 10 | 16,
  bosPrices: BOSUnitPrices,
): number {
  switch (sizeMm2) {
    case 4:
      return bosPrices.pvCable4mmPerMIdr;
    case 6:
      return bosPrices.pvCable6mmPerMIdr;
    case 10:
      return bosPrices.pvCable10mmPerMIdr;
    case 16:
      // Estimasi proporsional 1.5x dari kabel 10mm2 bila penampang 16mm2 dipilih
      return Math.round(bosPrices.pvCable10mmPerMIdr * 1.5);
  }
}

function formatTopologyDisplay(topology: SystemTopology): string {
  switch (topology) {
    case 'ON_GRID':
      return 'On-Grid';
    case 'HYBRID':
      return 'Hybrid';
    case 'OFF_GRID':
      return 'Off-Grid';
  }
}

function formatChemistryDisplay(chemistry: BatterySpec['chemistry']): string {
  return chemistry === 'VRLA_GEL' ? 'VRLA Gel' : 'LiFePO4';
}

function makeItem(
  sku: string,
  category: BOMItem['category'],
  name: string,
  specification: string,
  quantity: number,
  unit: BOMItem['unit'],
  unitPriceIdr: number,
): BOMItem {
  const safeQty = Math.max(0, Math.round(quantity));
  return {
    sku,
    category,
    name,
    specification,
    quantity: safeQty,
    unit,
    unitPriceIdr,
    totalPriceIdr: safeQty * unitPriceIdr,
  };
}

/**
 * Menghasilkan daftar Bill of Materials (BOM) & RAB dalam IDR yang 100% sinkron
 * dengan hasil mountingGeometry, spesifikasi komponen, dan jenis atap.
 */
export function generateBOM(input: BOMGeneratorInput): BOMItem[] {
  const {
    pvModule,
    inverter,
    scc,
    battery,
    bosPrices,
    roofType,
    topology,
    mounting,
  } = input;

  const totalPanels = mounting.rows * mounting.cols;
  const stringsInParallel = Math.max(1, Math.floor(input.stringsInParallel));
  const inverterCount = Math.max(1, Math.floor(input.inverterCount ?? 1));
  const sccCount = Math.max(1, Math.floor(input.sccCount ?? 1));
  const batteryUnitCount = Math.max(0, Math.floor(input.batteryUnitCount ?? 0));
  const dcCableLengthM = Math.max(1, Math.round(input.dcCableLengthM));
  const acCableLengthM = Math.max(1, Math.round(input.acCableLengthM ?? 15));

  const items: BOMItem[] = [];

  // 1. PV Modules
  items.push(
    makeItem(
      `PV-${pvModule.id.toUpperCase()}`,
      'PV Modules',
      `${pvModule.brand} ${pvModule.model}`,
      `${pvModule.pmaxW} Wp ${pvModule.cellType} (${pvModule.dimensionsM.length}m x ${pvModule.dimensionsM.width}m)`,
      totalPanels,
      'pcs',
      pvModule.priceIdr,
    ),
  );

  // 2. Power Electronics (Inverter + optional SCC)
  items.push(
    makeItem(
      `INV-${inverter.id.toUpperCase()}`,
      'Power Electronics',
      `${inverter.brand} ${inverter.model}`,
      `${(inverter.ratedAcPowerW / 1000).toFixed(1)} kW ${formatTopologyDisplay(inverter.type)} ${inverter.phase}-Fasa, ${inverter.mpptCount} MPPT`,
      inverterCount,
      'pcs',
      inverter.priceIdr,
    ),
  );

  if (scc && topology === 'OFF_GRID') {
    items.push(
      makeItem(
        `SCC-${scc.id.toUpperCase()}`,
        'Power Electronics',
        `${scc.brand} ${scc.model}`,
        `Solar Charge Controller ${scc.type} ${scc.maxChargeCurrentA}A / Max Voc ${scc.maxPvVocV}V`,
        sccCount,
        'pcs',
        scc.priceIdr,
      ),
    );
  }

  // 3. Energy Storage (Battery untuk Hybrid / Off-Grid)
  if (battery && batteryUnitCount > 0 && topology !== 'ON_GRID') {
    items.push(
      makeItem(
        `BAT-${battery.id.toUpperCase()}`,
        'Energy Storage',
        `${battery.brand} ${battery.model}`,
        `${formatChemistryDisplay(battery.chemistry)} ${battery.nominalVoltageV}V ${battery.capacityAh}Ah (${(battery.energyWh / 1000).toFixed(2)} kWh)`,
        batteryUnitCount,
        'pcs',
        battery.priceIdr,
      ),
    );
  }

  // 4. Mounting Structure (100% sinkron dengan mountingGeometry)
  const anchorMeta = getRoofAnchorMeta(roofType, bosPrices);
  items.push(
    makeItem(
      anchorMeta.sku,
      'Mounting Structure',
      anchorMeta.name,
      anchorMeta.specification,
      mounting.totalAnchors,
      'pcs',
      anchorMeta.unitPriceIdr,
    ),
  );

  items.push(
    makeItem(
      'MNT-RAIL-4200',
      'Mounting Structure',
      'Aluminium Mounting Rail 40x40mm',
      'Profil Al 6005-T5 Anodized panjang standar 4.2 meter per batang',
      mounting.railBars4200mm,
      'batang (4.2m)',
      bosPrices.rail4200mmIdr,
    ),
  );

  if (mounting.railSplices > 0) {
    items.push(
      makeItem(
        'MNT-SPLICE',
        'Mounting Structure',
        'Rail Splice Connector Kit',
        'Penyambung antar batang rel aluminium lengkap dengan baut M8',
        mounting.railSplices,
        'pcs',
        bosPrices.railSpliceIdr,
      ),
    );
  }

  if (mounting.midClamps > 0) {
    items.push(
      makeItem(
        'MNT-MID-CLAMP',
        'Mounting Structure',
        'Mid Clamp Aluminium 35-40mm',
        'Klem pengunci antar modul surya celah 20mm + baut L Stainless 304',
        mounting.midClamps,
        'pcs',
        bosPrices.midClampIdr,
      ),
    );
  }

  items.push(
    makeItem(
      'MNT-END-CLAMP',
      'Mounting Structure',
      'End Clamp Aluminium 35-40mm',
      'Klem pengunci ujung baris modul surya + baut L Stainless 304',
      mounting.endClamps,
      'pcs',
      bosPrices.endClampIdr,
    ),
  );

  items.push(
    makeItem(
      'MNT-GND-LUG',
      'Mounting Structure',
      'Grounding Lug & Washer Kit',
      'Klem pentanahan rangka modul & rel aluminium ke jalur arde',
      mounting.groundingLugs,
      'pcs',
      bosPrices.groundingLugIdr,
    ),
  );

  // 5. Electrical BOS & Protection
  const totalDcCableMeters = dcCableLengthM * 2 * stringsInParallel;
  items.push(
    makeItem(
      `BOS-CBL-DC-${input.dcCableSizeMm2}MM`,
      'Electrical BOS & Protection',
      `Kabel Solar PV1-F ${input.dcCableSizeMm2} mm2 (Merah + Hitam)`,
      `Tinned Copper Double Insulated 1500V DC (${dcCableLengthM}m x 2 kutub x ${stringsInParallel} string)`,
      totalDcCableMeters,
      'meter',
      getDcCableUnitPrice(input.dcCableSizeMm2, bosPrices),
    ),
  );

  items.push(
    makeItem(
      'BOS-MC4-PAIR',
      'Electrical BOS & Protection',
      'Konektor MC4 Waterproof IP67 (Male + Female)',
      'Konektor DC 1000V/1500V 30A (termasuk 2 pasang cadangan)',
      mounting.mc4Pairs,
      'pasang',
      bosPrices.mc4PairIdr,
    ),
  );

  items.push(
    makeItem(
      'BOS-DC-COMB',
      'Electrical BOS & Protection',
      'DC Combiner Box IP65 + DIN Rail',
      'Enclosure proteksi DC outdoor tahan air & UV lengkap dengan cable gland',
      inverterCount,
      'set',
      bosPrices.dcCombinerBoxIdr,
    ),
  );

  items.push(
    makeItem(
      'BOS-DC-FUSE',
      'Electrical BOS & Protection',
      'DC Fuse 1000V gPV + Fuse Holder',
      'Sekering proteksi arus lebih per string (kutub positif & negatif)',
      stringsInParallel * 2,
      'pcs',
      bosPrices.dcFuseHolderIdr,
    ),
  );

  items.push(
    makeItem(
      'BOS-DC-SPD',
      'Electrical BOS & Protection',
      'DC Surge Protection Device (SPD) Type 2',
      'Arrester petir DC 1000V 40kA DIN Rail',
      inverterCount,
      'pcs',
      bosPrices.dcSpdType2Idr,
    ),
  );

  const dcMcbQty = Math.max(
    1,
    Math.min(stringsInParallel, inverter.mpptCount * inverterCount),
  );
  items.push(
    makeItem(
      'BOS-DC-MCB',
      'Electrical BOS & Protection',
      'DC MCB 2-Pole 63A 1000V',
      'Pemutus sirkuit DC utama antara string PV dan inverter',
      dcMcbQty,
      'pcs',
      bosPrices.dcMcb2p63aIdr,
    ),
  );

  items.push(
    makeItem(
      'BOS-AC-BREAKER',
      'Electrical BOS & Protection',
      inverter.phase === 3 ? 'AC MCCB 3-Phase Proteksi' : 'AC MCB 2-Pole Proteksi',
      `Pemutus sirkuit AC keluaran inverter ${inverter.phase}-Phase`,
      inverterCount,
      'pcs',
      bosPrices.acMcbOrMccbIdr,
    ),
  );

  items.push(
    makeItem(
      'BOS-CBL-AC',
      'Electrical BOS & Protection',
      'Kabel AC NYY/NYAF Tembaga SNI',
      `Jalur distribusi AC dari inverter menuju panel MDP (${acCableLengthM} meter)`,
      acCableLengthM,
      'meter',
      bosPrices.acCablePerMIdr,
    ),
  );

  if (topology === 'ON_GRID' || topology === 'HYBRID') {
    items.push(
      makeItem(
        'BOS-KWH-EXIM',
        'Electrical BOS & Protection',
        'Meteran kWh Ekspor-Impor (EXIM) PLN',
        `Bi-directional kWh Meter ${inverter.phase}-Phase standar PLN`,
        1,
        'set',
        bosPrices.kwhEximMeterIdr,
      ),
    );
  }

  return items;
}

/**
 * Menghitung total estimasi biaya modal (CAPEX) dalam Rupiah (IDR) dari daftar BOM.
 */
export function calculateTotalCapexIdr(bomItems: BOMItem[]): number {
  return bomItems.reduce((sum, item) => sum + item.totalPriceIdr, 0);
}
