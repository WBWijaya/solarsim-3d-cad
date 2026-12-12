import * as THREE from 'three';
import { SCENARIO_ROOF_LIMITS } from '@/store/useSolarStore';
import type {
  MountingGeometryResult,
  PVModuleSpec,
  RoofType,
  ScenarioId,
  SystemTopology,
} from '@/types/solar';

export interface BosDevicePositions {
  combiner: [number, number, number];
  scc: [number, number, number];
  inverter: [number, number, number];
  battery: [number, number, number];
  acPanel: [number, number, number];
}

export interface CameraPresetConfig {
  position: [number, number, number];
  target: [number, number, number];
}

export interface BuildingColliderBox {
  min: [number, number, number];
  max: [number, number, number];
  /** Opsional: permukaan atap miring sebagai batas atas yMax(z) = refY - (z - refZ) * tan(slopeRad) */
  slopedTop?: {
    refZ: number;
    refY: number;
    slopeRad: number;
  };
}

export interface ScenarioSceneLayout {
  /** Titik pusat permukaan atas atap/dak/tanah tepat pada elevasi dudukan anchor (0.0m celah) */
  arrayOrigin: [number, number, number];
  /** Sudut kemiringan arsitektural atap STATIS dalam radian (tidak pernah berubah oleh pvTiltDeg) */
  roofSlopeRad: number;
  /** Alias kompatibilitas untuk sudut atap statis */
  arrayPitchRad: number;
  bosOrigin: [number, number, number];
  bosYawRad: number;
  bosLocal: BosDevicePositions;
  arrayExitPoint: [number, number, number];
  cameras: Record<'ISO' | 'ROOF' | 'BOS_ROOM' | 'EXPLODED' | 'TOP', CameraPresetConfig>;
  /** Volume AABB bangunan solid + margin aman agar kamera tidak pernah menembus interior kopong */
  buildingColliders: BuildingColliderBox[];
  shadowExtent: number;
  gridExtent: number;
  compassRadius: number;
  sunArcRadius: number;
  maxArrayVisualPanels: number;
}

export interface ComponentFocusPose {
  target: [number, number, number];
  position: [number, number, number];
  beaconRadius: number;
  beaconColor: string;
  normal: [number, number, number];
  isRoofAnchorSpecimen: boolean;
  specimenAnchorType?: 'l_feet' | 'tile_hook' | 'seam_clamp' | 'ballast_mount' | 'ground_pile';
  specimenLocalPos?: [number, number, number];
}

const DEG2RAD = Math.PI / 180;
const MID_CLAMP_GAP_M = 0.02;
const ROW_GAP_M = 0.3;
const RAIL_OVERHANG_M = 0.05;

export const POINTER_CLICK_MAX_DELTA_PX = 4;

/**
 * Pastikan interaksi klik pada objek 3D bukan sisa drag/orbit kamera.
 * React Three Fiber mengisi `event.delta` sebagai jarak piksel antara pointerdown dan pointerup.
 */
export function isCleanPointerClick(event: { delta?: number }): boolean {
  return typeof event.delta !== 'number' || event.delta <= POINTER_CLICK_MAX_DELTA_PX;
}

/**
 * Kirim event eksplisit agar CameraRig terbang/zoom ke komponen 3D tertentu.
 * Dipicu oleh tombol "Fokus Kamera 3D" di UI atau double-click pada komponen 3D.
 */
export function dispatchFocusComponent3D(componentId: string): void {
  if (typeof window === 'undefined' || !componentId) return;
  window.dispatchEvent(
    new CustomEvent('solarsim:focus-component', { detail: { componentId } }),
  );
}

const BOS_LOCAL_STANDARD: BosDevicePositions = {
  combiner: [-1.55, 1.65, 0.08],
  scc: [-0.82, 1.65, 0.08],
  inverter: [0.05, 1.55, 0.1],
  battery: [0.05, 0.52, 0.22],
  acPanel: [1.18, 1.55, 0.08],
};

/**
 * Hitung titik permukaan atas bidang atap miring dari pusat pelat atap, ketebalan pelat, dan sudut statis.
 * Bidang miring diputar `rotation.x = +slopeRad` (turun ke arah +Z).
 */
function roofTopSurfaceOrigin(
  centerX: number,
  centerY: number,
  centerZ: number,
  thicknessM: number,
  slopeRad: number,
): [number, number, number] {
  const halfT = thicknessM / 2;
  return [
    centerX,
    centerY + halfT * Math.cos(slopeRad),
    centerZ + halfT * Math.sin(slopeRad),
  ];
}

export function getScenarioLayout(
  scenarioId: ScenarioId,
  _unusedRoofTiltDeg?: number,
): ScenarioSceneLayout {
  void _unusedRoofTiltDeg;
  const limit = SCENARIO_ROOF_LIMITS[scenarioId] ?? SCENARIO_ROOF_LIMITS.SCEN_HOUSE;
  const roofSlopeRad = limit.roofSlopeDeg * DEG2RAD;

  switch (scenarioId) {
    case 'SCEN_CLUSTER': {
      // Community Power House: atap miring 25 deg statis, pusat pelat (0, 5.65, -0.40), tebal 0.20m
      const arrayOrigin = roofTopSurfaceOrigin(0, 5.65, -0.4, 0.2, roofSlopeRad);
      const bosOrigin: [number, number, number] = [0, 0, 5.15];
      return {
        arrayOrigin,
        roofSlopeRad,
        arrayPitchRad: roofSlopeRad,
        bosOrigin,
        bosYawRad: 0,
        bosLocal: BOS_LOCAL_STANDARD,
        arrayExitPoint: [-1.55, 3.35, 4.75],
        cameras: {
          ISO: { position: [28, 21, 34], target: [0, 3.0, 5.5] },
          ROOF: { position: [10.0, 11.8, 12.2], target: [0, 5.9, -0.4] },
          // View: Ruang Inverter & Panel (BOS_ROOM)
          BOS_ROOM: { position: [0.0, 1.72, 9.05], target: [0.0, 1.4, 5.15] },
          EXPLODED: { position: [1.15, 1.78, 7.95], target: [0.08, 1.38, 5.15] },
          TOP: { position: [0, 48, 5.0], target: [0, 2, 5.0] },
        },
        buildingColliders: [
          // Community Power House (depan +Z tertahan sebelum dinding BOS z=5.15, atap mengikuti lereng 25 deg)
          {
            min: [-9.1, -0.5, -6.2],
            max: [9.1, 8.25, 5.08],
            slopedTop: { refZ: -0.4, refY: 5.72, slopeRad: roofSlopeRad },
          },
          // 7 Rumah klaster solid (margin ~0.65m agar kamera bebas orbit namun tidak tembus)
          { min: [-22.95, -0.5, -3.05], max: [-14.05, 5.65, 4.65] },
          { min: [14.05, -0.5, -3.05], max: [22.95, 5.65, 4.65] },
          { min: [-22.95, -0.5, -15.85], max: [-14.05, 5.65, -8.15] },
          { min: [14.05, -0.5, -15.85], max: [22.95, 5.65, -8.15] },
          { min: [-16.95, -0.5, 18.95], max: [-8.05, 5.65, 26.65] },
          { min: [-4.45, -0.5, 18.95], max: [4.45, 5.65, 26.65] },
          { min: [8.05, -0.5, 18.95], max: [16.95, 5.65, 26.65] },
        ],
        shadowExtent: 40,
        gridExtent: 130,
        compassRadius: 34,
        sunArcRadius: 56,
        maxArrayVisualPanels: 1200,
      };
    }

    case 'SCEN_OFFICE': {
      // Gedung Kantor 3 Lantai: dak beton datar y = 10.50m (roofSlopeDeg = 0 deg statis)
      const bosOrigin: [number, number, number] = [0, 10.5, -9.45];
      return {
        arrayOrigin: [0, 10.5, 1.4],
        roofSlopeRad: 0,
        arrayPitchRad: 0,
        bosOrigin,
        bosYawRad: 0,
        bosLocal: BOS_LOCAL_STANDARD,
        arrayExitPoint: [-1.55, 10.75, -7.45],
        cameras: {
          ISO: { position: [29, 22, 32], target: [0, 6.8, 1.0] },
          ROOF: { position: [11, 17.5, 13.5], target: [0, 11.0, 1.0] },
          // View: Ruang Inverter & Panel (BOS_ROOM)
          BOS_ROOM: { position: [0.0, 12.22, -5.45], target: [0.0, 11.9, -9.45] },
          EXPLODED: { position: [1.15, 12.25, -6.45], target: [0.08, 11.88, -9.45] },
          TOP: { position: [0, 42, 0.1], target: [0, 10.5, 0] },
        },
        buildingColliders: [
          // Struktur utama Gedung Kantor 3 Lantai (atas berhenti tepat di dak y=10.68 agar bebas zoom ke PV/BOS dak)
          { min: [-11.75, -0.5, -12.75], max: [11.75, 10.68, 12.75] },
          // Ruang Tangga / Shaft Lift Dak kanan belakang
          { min: [4.35, 10.4, -11.75], max: [10.05, 14.55, -6.65] },
          // 2 Unit HVAC Chiller dak kiri belakang (bebas BOS di x=-2.10..+2.10)
          { min: [-9.85, 10.4, -11.6], max: [-2.18, 12.85, -7.8] },
        ],
        shadowExtent: 32,
        gridExtent: 115,
        compassRadius: 24,
        sunArcRadius: 50,
        maxArrayVisualPanels: 1200,
      };
    }

    case 'SCEN_INDUSTRY': {
      // Pabrik bentang lebar 36m x 36m: atap standing-seam 8 deg statis, pusat pelat (0, 9.95, 4.2), tebal 0.22m
      const arrayOrigin = roofTopSurfaceOrigin(0, 9.95, 4.2, 0.22, roofSlopeRad);
      const bosOrigin: [number, number, number] = [12.2, 0, 17.65];
      return {
        arrayOrigin,
        roofSlopeRad,
        arrayPitchRad: roofSlopeRad,
        bosOrigin,
        bosYawRad: 0,
        bosLocal: BOS_LOCAL_STANDARD,
        arrayExitPoint: [10.65, 8.15, 17.3],
        cameras: {
          ISO: { position: [40, 27, 44], target: [0, 6.2, 1.0] },
          ROOF: { position: [18, 21, 24], target: [0, 10.2, 4.2] },
          // View: Ruang Inverter & Panel (BOS_ROOM)
          BOS_ROOM: { position: [12.2, 1.72, 21.65], target: [12.2, 1.4, 17.65] },
          EXPLODED: { position: [13.2, 1.8, 20.55], target: [12.28, 1.38, 17.65] },
          TOP: { position: [0, 58, 0.1], target: [0, 6, 0] },
        },
        buildingColliders: [
          // Bodi utama Pabrik Bentang Lebar (depan +Z tertahan sebelum dinding BOS z=17.65, atap mengikuti 8 deg)
          {
            min: [-18.75, -0.5, -18.75],
            max: [18.75, 12.2, 17.64],
            slopedTop: { refZ: 4.2, refY: 10.04, slopeRad: roofSlopeRad },
          },
          // 2 Tangki Silo Utilitas di sisi kanan belakang pabrik
          { min: [19.85, -0.5, -15.15], max: [23.75, 7.65, -6.25] },
        ],
        shadowExtent: 46,
        gridExtent: 150,
        compassRadius: 35,
        sunArcRadius: 64,
        maxArrayVisualPanels: 1400,
      };
    }

    case 'SCEN_UTILITY': {
      // Solar Farm Ground-Mount: permukaan tanah persis y = 0.0m (roofSlopeDeg = 0 deg statis)
      const bosOrigin: [number, number, number] = [27.5, 0, 39.2];
      return {
        arrayOrigin: [-4.0, 0.0, -3.5],
        roofSlopeRad: 0,
        arrayPitchRad: 0,
        bosOrigin,
        bosYawRad: 0,
        bosLocal: BOS_LOCAL_STANDARD,
        arrayExitPoint: [20.5, 1.05, 31.0],
        cameras: {
          ISO: { position: [56, 26, 78], target: [6.0, 2.0, 16.0] },
          ROOF: { position: [16, 12, 24], target: [-4.0, 1.5, -3.5] },
          // View: Ruang Inverter & Panel (BOS_ROOM)
          BOS_ROOM: { position: [27.5, 1.78, 43.35], target: [27.5, 1.42, 39.2] },
          EXPLODED: { position: [28.6, 1.85, 42.2], target: [27.58, 1.4, 39.2] },
          TOP: { position: [0, 96, 0.1], target: [0, 1, 0] },
        },
        buildingColliders: [
          // Kontainer Inverter Station 20ft tepat di belakang BOS (z=39.08 aman dari BOS z=39.20)
          { min: [23.4, -0.5, 34.5], max: [31.6, 3.55, 39.08] },
          // Trafo Step-Up 20 kV
          { min: [33.15, -0.5, 37.05], max: [37.25, 3.75, 40.15] },
          // Pos Jaga Gerbang Selatan
          { min: [-13.55, -0.5, 43.75], max: [-9.45, 3.45, 47.45] },
        ],
        shadowExtent: 64,
        gridExtent: 220,
        compassRadius: 56,
        sunArcRadius: 88,
        maxArrayVisualPanels: 1600,
      };
    }

    case 'SCEN_HOUSE':
    default: {
      // Rumah Tropis 2 Lantai: atap miring 22 deg statis, pusat pelat depan (0, 7.35, 0.75), tebal 0.18m
      const arrayOrigin = roofTopSurfaceOrigin(0, 7.35, 0.75, 0.18, roofSlopeRad);
      const bosOrigin: [number, number, number] = [7.15, 0, 0.35];
      return {
        arrayOrigin,
        roofSlopeRad,
        arrayPitchRad: roofSlopeRad,
        bosOrigin,
        bosYawRad: 0,
        bosLocal: BOS_LOCAL_STANDARD,
        arrayExitPoint: [5.4, 5.95, 1.1],
        cameras: {
          ISO: { position: [16.0, 11.4, 17.5], target: [1.4, 3.8, 0.6] },
          ROOF: { position: [6.2, 10.6, 8.6], target: [0, 7.5, 0.8] },
          // View: Ruang Inverter & Panel (BOS_ROOM) - 100% bebas halangan carport
          BOS_ROOM: { position: [7.15, 1.72, 3.72], target: [7.15, 1.42, 0.35] },
          EXPLODED: { position: [8.05, 1.78, 3.15], target: [7.2, 1.38, 0.35] },
          TOP: { position: [1.0, 26.0, 0.1], target: [1.0, 4.0, 0.5] },
        },
        buildingColliders: [
          // Bodi utama Rumah Tropis 2 Lantai + gable (sisi kanan x=5.50 aman dari MC4/Combiner x>=5.54, atap mengikuti 22 deg)
          {
            min: [-5.55, -0.5, -4.95],
            max: [5.5, 9.2, 4.95],
            slopedTop: { refZ: 0.75, refY: 7.42, slopeRad: roofSlopeRad },
          },
        ],
        shadowExtent: 24,
        gridExtent: 90,
        compassRadius: 16,
        sunArcRadius: 38,
        maxArrayVisualPanels: 1000,
      };
    }
  }
}

export function bosLocalToWorld(
  layout: ScenarioSceneLayout,
  local: [number, number, number],
  offset: [number, number, number] = [0, 0, 0],
): [number, number, number] {
  const lx = local[0] + offset[0];
  const ly = local[1] + offset[1];
  const lz = local[2] + offset[2];
  const cosY = Math.cos(layout.bosYawRad);
  const sinY = Math.sin(layout.bosYawRad);
  return [
    layout.bosOrigin[0] + lx * cosY + lz * sinY,
    layout.bosOrigin[1] + ly,
    layout.bosOrigin[2] - lx * sinY + lz * cosY,
  ];
}

/**
 * Konversi koordinat lokal di dalam grup rotasi bidang array PVArrayInstanced ke koordinat 3D dunia.
 * Urutan transformasi identik dengan PVArrayInstanced.tsx:
 *   World = Translate(arrayOrigin) * RotateY(roofAzimuthDeg) * RotateX(-PI/2 + roofSlopeRad) * Local
 */
export function arrayLocalToWorld(
  layout: ScenarioSceneLayout,
  roofAzimuthDeg: number,
  local: [number, number, number],
): [number, number, number] {
  const v = new THREE.Vector3(local[0], local[1], local[2]);
  v.applyAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2 + layout.roofSlopeRad);
  v.applyAxisAngle(new THREE.Vector3(0, 1, 0), roofAzimuthDeg * DEG2RAD);
  v.add(new THREE.Vector3(...layout.arrayOrigin));
  return [v.x, v.y, v.z];
}

/**
 * Konversi arah vektor lokal (misalnya normal permukaan atap [0, 0, 1]) ke arah dunia.
 */
export function arrayLocalDirToWorld(
  layout: ScenarioSceneLayout,
  roofAzimuthDeg: number,
  dir: [number, number, number],
): [number, number, number] {
  const v = new THREE.Vector3(dir[0], dir[1], dir[2]);
  v.applyAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2 + layout.roofSlopeRad);
  v.applyAxisAngle(new THREE.Vector3(0, 1, 0), roofAzimuthDeg * DEG2RAD);
  v.normalize();
  return [v.x, v.y, v.z];
}

export function getActiveAnchorType(
  roofType: RoofType,
): 'l_feet' | 'tile_hook' | 'seam_clamp' | 'ballast_mount' | 'ground_pile' {
  switch (roofType) {
    case 'PITCHED_TILE':
      return 'tile_hook';
    case 'STANDING_SEAM':
      return 'seam_clamp';
    case 'FLAT_CONCRETE':
      return 'ballast_mount';
    case 'GROUND_MOUNT':
      return 'ground_pile';
    case 'PITCHED_METAL':
    default:
      return 'l_feet';
  }
}

/**
 * Hitung posisi kamera close-up presisi & lokasi highlight beacon untuk komponen yang BENAR-BENAR ADA
 * pada skenario, topologi, dan tipe mounting aktif. Mengembalikan null bila komponen tidak terpakai
 * di lapangan simulasi agar kamera & beacon tidak mengarah ke titik kosong atau memunculkan objek fiktif.
 */
export function getComponentFocusPose(params: {
  componentId: string;
  scenarioId: ScenarioId;
  roofType: RoofType;
  pvTiltDeg: number;
  roofAzimuthDeg: number;
  mounting: MountingGeometryResult;
  pvSpec: PVModuleSpec;
  isMountingExploded: boolean;
  topology?: SystemTopology;
  hasBattery?: boolean;
}): ComponentFocusPose | null {
  const {
    componentId,
    scenarioId,
    roofType,
    pvTiltDeg,
    roofAzimuthDeg,
    mounting,
    pvSpec,
    isMountingExploded,
    topology,
    hasBattery,
  } = params;

  const layout = getScenarioLayout(scenarioId);

  // 1. Komponen BOS & Proteksi di Dinding BOS
  if (
    componentId === 'dc_combiner_box' ||
    componentId === 'dc_fuse' ||
    componentId === 'dc_spd' ||
    componentId === 'dc_mcb' ||
    componentId === 'mc4_connector' ||
    componentId === 'scc_mppt' ||
    componentId === 'inverter' ||
    componentId === 'battery_lifepo4' ||
    componentId === 'ac_mccb' ||
    componentId === 'kwh_exim'
  ) {
    // Jangan fokus / tampilkan beacon bila komponen BOS tidak terpasang pada topologi/konfigurasi aktif
    if (componentId === 'scc_mppt' && topology && topology !== 'OFF_GRID') {
      return null;
    }
    if (componentId === 'kwh_exim' && topology === 'OFF_GRID') {
      return null;
    }
    if (componentId === 'battery_lifepo4' && hasBattery === false) {
      return null;
    }
    let baseLocal = layout.bosLocal.inverter;
    let subOffset: [number, number, number] = [0, 0, 0];
    let camOffset: [number, number, number] = [0.22, 0.14, 1.55];
    let beaconRadius = 0.36;
    let beaconColor = '#D97706';

    switch (componentId) {
      case 'mc4_connector':
        // Pasangan konektor MC4+ & MC4- terpasang persis di port gland bawah kiri DC Combiner Box
        baseLocal = layout.bosLocal.combiner;
        subOffset = [-0.08, -0.24, 0.028];
        camOffset = [0.22, -0.06, 1.28];
        beaconRadius = 0.09;
        beaconColor = '#D97706';
        break;
      case 'dc_combiner_box':
        baseLocal = layout.bosLocal.combiner;
        subOffset = [0, 0, 0.06];
        camOffset = [0.24, 0.14, 1.42];
        beaconRadius = 0.28;
        beaconColor = '#D97706';
        break;
      case 'dc_fuse':
        baseLocal = layout.bosLocal.combiner;
        subOffset = [-0.12, 0.01, 0.04];
        camOffset = [0.16, 0.1, 1.28];
        beaconRadius = 0.075;
        beaconColor = '#D97706';
        break;
      case 'dc_spd':
        baseLocal = layout.bosLocal.combiner;
        subOffset = [0.0, 0.01, 0.04];
        camOffset = [0.16, 0.1, 1.28];
        beaconRadius = 0.075;
        beaconColor = '#DC2626';
        break;
      case 'dc_mcb':
        baseLocal = layout.bosLocal.combiner;
        subOffset = [0.12, 0.01, 0.05];
        camOffset = [0.18, 0.1, 1.28];
        beaconRadius = 0.075;
        beaconColor = '#D97706';
        break;
      case 'scc_mppt':
        baseLocal = layout.bosLocal.scc;
        subOffset = [0, 0, 0.06];
        camOffset = [0.2, 0.12, 1.38];
        beaconRadius = 0.23;
        beaconColor = '#0284C7';
        break;
      case 'inverter':
        baseLocal = layout.bosLocal.inverter;
        subOffset = [0, 0, 0.1];
        camOffset = [0.28, 0.15, 1.65];
        beaconRadius = 0.42;
        beaconColor = '#D97706';
        break;
      case 'battery_lifepo4':
        baseLocal = layout.bosLocal.battery;
        subOffset = [0, 0.15, 0.16];
        camOffset = [0.26, 0.24, 1.52];
        beaconRadius = 0.38;
        beaconColor = '#059669';
        break;
      case 'ac_mccb':
        baseLocal = layout.bosLocal.acPanel;
        subOffset = [-0.14, 0.03, 0.08];
        camOffset = [0.2, 0.12, 1.38];
        beaconRadius = 0.22;
        beaconColor = '#0284C7';
        break;
      case 'kwh_exim':
        baseLocal = layout.bosLocal.acPanel;
        subOffset = [0.2, 0.02, 0.06];
        camOffset = [0.2, 0.12, 1.34];
        beaconRadius = 0.18;
        beaconColor = '#8B5CF6';
        break;
    }

    const target = bosLocalToWorld(layout, baseLocal, subOffset);
    const position = bosLocalToWorld(layout, baseLocal, [
      subOffset[0] + camOffset[0],
      subOffset[1] + camOffset[1],
      subOffset[2] + camOffset[2],
    ]);

    return {
      target,
      position,
      beaconRadius,
      beaconColor,
      normal: [0, 0, 1],
      isRoofAnchorSpecimen: false,
    };
  }

  // 2. Komponen Array PV, Rel, Clamp & Anchor pada Atap / Ground Mount
  const rows = Math.max(1, mounting.rows);
  const cols = Math.max(1, mounting.cols);
  const panelW = pvSpec.dimensionsM.width;
  const panelL = pvSpec.dimensionsM.length;
  const panelT = pvSpec.dimensionsM.thickness;
  const rowLengthM = cols * panelW + (cols - 1) * MID_CLAMP_GAP_M;
  const rowPitchY = panelL + ROW_GAP_M;
  const totalArrayHeightM = rows * panelL + (rows - 1) * ROW_GAP_M;
  const railOffsetY = panelL * 0.25;
  const railH = 0.044;

  const isGroundMount = roofType === 'GROUND_MOUNT';
  const isFlatConcrete = roofType === 'FLAT_CONCRETE';
  const anchorTopZ = isGroundMount ? 1.05 : isFlatConcrete ? 0.16 : 0.082;
  const baseRailCenterZ = anchorTopZ + railH / 2;
  const baseRailTopZ = anchorTopZ + railH;

  const explodeLiftRail = isMountingExploded ? 0.12 : 0;
  const explodeLiftPanel = isMountingExploded ? 0.28 : 0;
  const tiltRad = Math.max(0, Math.min(30, pvTiltDeg)) * DEG2RAD;
  const cosT = Math.cos(tiltRad);
  const sinT = Math.sin(tiltRad);

  // Baris paling depan (paling bawah di atap miring = paling terbuka & tidak terhalang)
  const frontRow = rows - 1;
  const frontRowCenterY = totalArrayHeightM / 2 - panelL / 2 - frontRow * rowPitchY;
  const yFrontRail = frontRowCenterY - railOffsetY;
  const halfRowWithClamp = rowLengthM / 2 + RAIL_OVERHANG_M * 0.42;

  // Helper bikin posisi kamera di sistem lokal array lalu konversi ke dunia
  const buildArrayFocus = (
    localTarget: [number, number, number],
    localCamDelta: [number, number, number],
    beaconRadius: number,
    beaconColor: string,
    extra?: {
      isRoofAnchorSpecimen?: boolean;
      specimenAnchorType?: ComponentFocusPose['specimenAnchorType'];
      specimenLocalPos?: [number, number, number];
    },
  ): ComponentFocusPose => {
    const target = arrayLocalToWorld(layout, roofAzimuthDeg, localTarget);
    const position = arrayLocalToWorld(layout, roofAzimuthDeg, [
      localTarget[0] + localCamDelta[0],
      localTarget[1] + localCamDelta[1],
      localTarget[2] + localCamDelta[2],
    ]);
    const normal = arrayLocalDirToWorld(layout, roofAzimuthDeg, [0, 0, 1]);
    return {
      target,
      position,
      beaconRadius,
      beaconColor,
      normal,
      isRoofAnchorSpecimen: Boolean(extra?.isRoofAnchorSpecimen),
      specimenAnchorType: extra?.specimenAnchorType,
      specimenLocalPos: extra?.specimenLocalPos,
    };
  };

  if (componentId === 'pv_module') {
    // Fokus ke panel paling depan-kanan
    const xPanel = -rowLengthM / 2 + panelW / 2 + (cols - 1) * (panelW + MID_CLAMP_GAP_M);
    const zPivot = baseRailTopZ + explodeLiftPanel;
    const cy = yFrontRail + railOffsetY * cosT - (panelT / 2) * sinT;
    const cz = zPivot + railOffsetY * sinT + (panelT / 2) * cosT;
    return buildArrayFocus([xPanel, cy, cz], [1.25, -1.65, 2.15], 0.65, '#D97706');
  }

  if (componentId === 'end_clamp') {
    const zPivot = baseRailTopZ + explodeLiftPanel + panelT * 0.5;
    return buildArrayFocus(
      [halfRowWithClamp, yFrontRail, zPivot],
      [0.34, -0.34, 0.34],
      0.085,
      '#D97706',
    );
  }

  if (componentId === 'mid_clamp') {
    if (cols <= 1) return null;
    const midCol = Math.max(0, cols - 2);
    const xMid =
      -rowLengthM / 2 + (midCol + 1) * panelW + midCol * MID_CLAMP_GAP_M + MID_CLAMP_GAP_M / 2;
    const zPivot = baseRailTopZ + explodeLiftPanel + panelT * 0.5;
    return buildArrayFocus(
      [xMid, yFrontRail, zPivot],
      [0.24, -0.36, 0.36],
      0.085,
      '#D97706',
    );
  }

  if (componentId === 'aluminum_rail') {
    // Ujung kanan rel aluminium baris depan
    const xEndRail = rowLengthM / 2 - 0.08;
    return buildArrayFocus(
      [xEndRail, yFrontRail, baseRailCenterZ + explodeLiftRail],
      [0.52, -0.45, 0.38],
      0.14,
      '#0284C7',
    );
  }

  if (
    componentId === 'l_feet' ||
    componentId === 'tile_hook' ||
    componentId === 'seam_clamp' ||
    componentId === 'ballast_mount' ||
    componentId === 'ground_pile'
  ) {
    const activeAnchor = getActiveAnchorType(roofType);
    // Hanya arahkan fokus/beacon bila tipe anchor ini benar-benar digunakan pada tipe mounting aktif
    if (activeAnchor !== componentId) {
      return null;
    }

    const frontAnchors = mounting.anchorPoints.filter(
      (p) => p.row === frontRow && p.railIndex === 1,
    );
    if (frontAnchors.length === 0) {
      return null;
    }

    // Pilih anchor paling kanan pada baris depan agar langsung terbuka ke tepi atap / tanah
    const rightmostAnchor = frontAnchors.reduce(
      (best, cur) => (cur.xLocalM > best.xLocalM ? cur : best),
      frontAnchors[0],
    );

    // Anchor aktif pada array nyata
    const targetZ = isGroundMount ? 0.36 : isFlatConcrete ? 0.14 : anchorTopZ * 0.65;
    const camDelta: [number, number, number] = isGroundMount
      ? [1.45, -1.55, 0.95]
      : isFlatConcrete
        ? [0.65, -0.72, 0.52]
        : [0.48, -0.46, 0.28];

    return buildArrayFocus(
      [rightmostAnchor.xLocalM, yFrontRail, targetZ],
      camDelta,
      isGroundMount ? 0.28 : isFlatConcrete ? 0.2 : 0.095,
      '#D97706',
    );
  }

  return null;
}
