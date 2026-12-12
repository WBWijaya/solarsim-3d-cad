import type {
  BOMItem,
  LoadApplianceItem,
  RoofType,
  ScenarioId,
  SystemTopology,
} from '@/types/solar';
import type { CameraPreset, LayerId } from '@/store/useSolarStore';

export function formatIdr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `Rp ${safe.toLocaleString('id-ID')}`;
}

export function formatIdrCompact(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (Math.abs(safe) >= 1_000_000_000) {
    return `Rp ${(safe / 1_000_000_000).toFixed(2)} M`;
  }
  if (Math.abs(safe) >= 1_000_000) {
    return `Rp ${(safe / 1_000_000).toFixed(1)} jt`;
  }
  return formatIdr(safe);
}

export function formatPowerW(watts: number): string {
  const safe = Number.isFinite(watts) ? watts : 0;
  if (Math.abs(safe) >= 1000) {
    return `${(safe / 1000).toFixed(2)} kW`;
  }
  return `${Math.round(safe).toLocaleString('id-ID')} W`;
}

export function formatEnergyKwh(wh: number): string {
  const safe = Number.isFinite(wh) ? wh : 0;
  return `${(safe / 1000).toFixed(2)} kWh`;
}

export function formatTimeHours(hours: number): string {
  const clamped = Math.max(0, Math.min(23.99, hours));
  const h = Math.floor(clamped);
  const m = Math.round((clamped - h) * 60);
  const finalH = m === 60 ? (h + 1) % 24 : h;
  const finalM = m === 60 ? 0 : m;
  return `${String(finalH).padStart(2, '0')}:${String(finalM).padStart(2, '0')}`;
}

export const SCENARIO_OPTIONS: Array<{
  id: ScenarioId;
  shortLabel: string;
  fullLabel: string;
  capacityRange: string;
}> = [
  {
    id: 'SCEN_HOUSE',
    shortLabel: 'Rumah',
    fullLabel: 'Rumah Tinggal',
    capacityRange: '1.3 - 10 kWp',
  },
  {
    id: 'SCEN_CLUSTER',
    shortLabel: 'Perumahan',
    fullLabel: 'Perumahan',
    capacityRange: '15 - 60 kWp',
  },
  {
    id: 'SCEN_OFFICE',
    shortLabel: 'Kantor',
    fullLabel: 'Gedung Kantor',
    capacityRange: '20 - 150 kWp',
  },
  {
    id: 'SCEN_INDUSTRY',
    shortLabel: 'Industri',
    fullLabel: 'Industri / Pabrik',
    capacityRange: '100 kWp - 1 MWp',
  },
  {
    id: 'SCEN_UTILITY',
    shortLabel: 'Pembangkit',
    fullLabel: 'Pembangkit PLTS',
    capacityRange: '500 kWp - 1 MWp+',
  },
];

export const TOPOLOGY_OPTIONS: Array<{
  id: SystemTopology;
  label: string;
}> = [
  { id: 'ON_GRID', label: 'On-Grid' },
  { id: 'HYBRID', label: 'Hybrid' },
  { id: 'OFF_GRID', label: 'Off-Grid' },
];

export const ROOF_TYPE_OPTIONS: Array<{
  id: RoofType;
  label: string;
  mountLabel: string;
}> = [
  { id: 'PITCHED_METAL', label: 'Atap Spandek Metal', mountLabel: 'L-Feet' },
  { id: 'PITCHED_TILE', label: 'Atap Genteng Keramik', mountLabel: 'Tile Hook' },
  { id: 'FLAT_CONCRETE', label: 'Dak Beton Datar', mountLabel: 'Ballast' },
  { id: 'STANDING_SEAM', label: 'Standing Seam Pabrik', mountLabel: 'Seam Clamp' },
  { id: 'GROUND_MOUNT', label: 'Lahan Terbuka', mountLabel: 'Ground Pile' },
];

export const CAMERA_PRESET_OPTIONS: Array<{
  id: CameraPreset;
  label: string;
  shortLabel: string;
}> = [
  { id: 'ISO', label: 'Isometrik', shortLabel: 'Isometrik' },
  { id: 'TOP', label: 'Tampak Atas', shortLabel: 'Tampak Atas' },
  { id: 'ROOF', label: 'Area Atap', shortLabel: 'Area Atap' },
  { id: 'BOS_ROOM', label: 'Ruang Inverter & Panel', shortLabel: 'Inverter & Panel' },
  { id: 'EXPLODED', label: 'Exploded View', shortLabel: 'Exploded' },
];

export const CONSTRUCTION_LAYERS: Array<{
  id: LayerId;
  label: string;
  detail: string;
}> = [
  {
    id: 'layer_environment',
    label: 'Lingkungan & Bangunan',
    detail: 'Atap, bangunan, pohon, lahan',
  },
  {
    id: 'layer_anchoring',
    label: 'Angkur & Baut',
    detail: 'L-Feet, Tile Hook, Seam Clamp, Pile',
  },
  {
    id: 'layer_rails',
    label: 'Rel & Klem Aluminium',
    detail: 'Mounting rail 4.2m, mid/end clamp',
  },
  {
    id: 'layer_pv_modules',
    label: 'Modul Panel Surya',
    detail: 'Array modul PV monokristalin',
  },
  {
    id: 'layer_wiring',
    label: 'Kabel DC/AC & Conduit',
    detail: 'Aliran daya 3D GLSL shader',
  },
  {
    id: 'layer_bos_equipment',
    label: 'Inverter, Baterai & Panel',
    detail: 'Inverter, SCC, Combiner, Baterai, MDP',
  },
];

export const APPLIANCE_CATEGORY_LABELS: Record<
  LoadApplianceItem['category'],
  string
> = {
  cooling: 'Pendingin & AC',
  lighting: 'Pencahayaan',
  motor_pump: 'Motor & Pompa',
  electronics: 'Elektronik',
  industrial_machinery: 'Mesin Industri',
};

export const BOM_CATEGORY_ORDER: BOMItem['category'][] = [
  'PV Modules',
  'Power Electronics',
  'Energy Storage',
  'Mounting Structure',
  'Electrical BOS & Protection',
];

/**
 * Memetakan ID objek 3D (termasuk instance seperti inverter_1 atau combiner_1)
 * ke kunci ensiklopedia komponen pada SOLAR_CATALOG.education.
 */
export function resolveEducationKey(
  rawId: string | null | undefined,
  availableKeys: string[],
): string {
  if (!rawId) return 'pv_module';
  if (availableKeys.includes(rawId)) return rawId;
  if (rawId.startsWith('k3_')) return rawId;

  const normalized = rawId.toLowerCase();
  const aliasMap: Array<[string, string]> = [
    ['inverter', 'inverter'],
    ['combiner', 'dc_combiner_box'],
    ['dc_mcb', 'dc_mcb'],
    ['mcb_dc', 'dc_mcb'],
    ['dc_spd', 'dc_spd'],
    ['spd', 'dc_spd'],
    ['fuse', 'dc_fuse'],
    ['battery', 'battery_lifepo4'],
    ['baterai', 'battery_lifepo4'],
    ['scc', 'scc_mppt'],
    ['mppt', 'scc_mppt'],
    ['ac_mccb', 'ac_mccb'],
    ['mccb', 'ac_mccb'],
    ['kwh', 'kwh_exim'],
    ['exim', 'kwh_exim'],
    ['l_feet', 'l_feet'],
    ['tile_hook', 'tile_hook'],
    ['seam_clamp', 'seam_clamp'],
    ['ballast', 'ballast_mount'],
    ['ground_pile', 'ground_pile'],
    ['pile', 'ground_pile'],
    ['rail', 'aluminum_rail'],
    ['mid_clamp', 'mid_clamp'],
    ['end_clamp', 'end_clamp'],
    ['mc4', 'mc4_connector'],
    ['pv', 'pv_module'],
  ];

  for (const [needle, target] of aliasMap) {
    if (normalized.includes(needle) && availableKeys.includes(target)) {
      return target;
    }
  }

  return availableKeys.includes('pv_module')
    ? 'pv_module'
    : (availableKeys[0] ?? 'pv_module');
}
