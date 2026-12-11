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
  useCaseIndonesia: string;
}> = [
  {
    id: 'SCEN_HOUSE',
    shortLabel: 'Rumah',
    fullLabel: 'Rumah Tinggal',
    capacityRange: '1.3 - 10 kWp',
    useCaseIndonesia:
      'Rumah tropis 2 lantai daya PLN 2.200 - 5.500 VA. Cocok untuk menghemat tagihan AC, kulkas, dan cadangan listrik saat padam.',
  },
  {
    id: 'SCEN_CLUSTER',
    shortLabel: 'Perumahan',
    fullLabel: 'Perumahan Komunal',
    capacityRange: '15 - 60 kWp',
    useCaseIndonesia:
      'Klaster 6 rumah dengan gardu microgrid 3-fasa bersama. Ideal untuk perumahan modern, eco-resort, atau desa mandiri energi.',
  },
  {
    id: 'SCEN_OFFICE',
    shortLabel: 'Kantor',
    fullLabel: 'Gedung Kantor',
    capacityRange: '20 - 150 kWp',
    useCaseIndonesia:
      'Gedung komersial dak beton datar 3 lantai. Beban puncak terjadi di jam kerja (08:00 - 17:00), sangat efisien untuk PLTS On-Grid.',
  },
  {
    id: 'SCEN_INDUSTRY',
    shortLabel: 'Industri',
    fullLabel: 'Industri / Pabrik',
    capacityRange: '100 kWp - 1 MWp',
    useCaseIndonesia:
      'Pabrik dan gudang atap standing-seam bentang lebar. Menekan biaya operasional mesin CNC, chiller, dan kompresor 3-fasa.',
  },
  {
    id: 'SCEN_UTILITY',
    shortLabel: 'Pembangkit',
    fullLabel: 'Pembangkit Utilitas',
    capacityRange: '500 kWp - 1 MWp+',
    useCaseIndonesia:
      'Solar farm lahan terbuka dengan tiang pancang galvanis, inverter sentral, dan trafo 20 kV untuk pasokan kawasan atau IPP.',
  },
];

export const TOPOLOGY_OPTIONS: Array<{
  id: SystemTopology;
  label: string;
  goalTitle: string;
  desc: string;
}> = [
  {
    id: 'ON_GRID',
    label: 'On-Grid',
    goalTitle: 'Hemat Tagihan PLN / On-Grid',
    desc: 'Terhubung jaringan PLN tanpa baterai. Investasi paling ekonomis dan balik modal paling cepat.',
  },
  {
    id: 'HYBRID',
    label: 'Hybrid',
    goalTitle: 'Anti Padam + Hemat / Hybrid',
    desc: 'Kombinasi PLN dan baterai LiFePO4. Menyimpan surplus siang hari untuk beban malam dan cadangan saat PLN padam.',
  },
  {
    id: 'OFF_GRID',
    label: 'Off-Grid',
    goalTitle: 'Mandiri Tanpa PLN / Off-Grid',
    desc: '100% mandiri dengan SCC MPPT dan bank baterai. Cocok untuk area terpencil, vila, atau proyek tanpa akses PLN.',
  },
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
  { id: 'ISO', label: 'Isometrik', shortLabel: 'Iso' },
  { id: 'ROOF', label: 'Atap & L-Feet', shortLabel: 'Atap' },
  { id: 'BOS_ROOM', label: 'Ruang BOS', shortLabel: 'BOS' },
  { id: 'EXPLODED', label: 'Exploded View', shortLabel: 'Explode' },
  { id: 'TOP', label: 'Tampak Atas', shortLabel: 'Atas' },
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
    label: 'Perangkat BOS & Panel',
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
