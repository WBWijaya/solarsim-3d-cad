import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { resolvePvModule, useSolarStore } from '@/store/useSolarStore';
import {
  arrayLocalToWorld,
  bosLocalToWorld,
  getScenarioLayout,
  type ScenarioSceneLayout,
} from './sceneLayout';

type Vec3 = [number, number, number];

const MID_CLAMP_GAP_M = 0.02;
const ROW_GAP_M = 0.3;

const POWER_FLOW_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Bab VIII.3 Playbook: Fragment Shader Aliran Daya (mendukung arah aliran maju/mundur uDirection)
const POWER_FLOW_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPowerNormalized;
  uniform float uDirection;
  uniform vec3 uBaseColor;
  uniform vec3 uPulseColor;
  uniform float uIsError;

  varying vec2 vUv;

  void main() {
    float speed = mix(0.0, 3.2, uPowerNormalized);
    float wave = fract(vUv.x * 10.0 - uTime * speed * uDirection);
    float pulse = smoothstep(0.0, 0.16, wave) * smoothstep(0.38, 0.16, wave);

    vec3 color = mix(uBaseColor, uPulseColor * 1.65, pulse * step(0.01, uPowerNormalized));

    if (uIsError > 0.5) {
      float blink = 0.5 + 0.5 * sin(uTime * 12.0);
      color = mix(vec3(0.45, 0.02, 0.02), vec3(1.0, 0.12, 0.12) * 2.1, blink);
    }

    gl_FragColor = vec4(color, 1.0);
  }
`;

/**
 * Bangun CurvePath siku halus (filleted polyline) dari daftar titik 3D:
 * lurus 100% sepanjang dinding/atap/tray tanpa overshoot spline, dengan belokan elbow halus di tiap sudut.
 */
function buildFilletedPath(points: Vec3[], cornerRadius = 0.055): THREE.CurvePath<THREE.Vector3> {
  const path = new THREE.CurvePath<THREE.Vector3>();
  const pts: THREE.Vector3[] = [];

  for (const raw of points) {
    const v = new THREE.Vector3(raw[0], raw[1], raw[2]);
    if (pts.length === 0 || pts[pts.length - 1].distanceTo(v) > 0.004) {
      pts.push(v);
    }
  }

  if (pts.length < 2) {
    path.add(new THREE.LineCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.01, 0)));
    return path;
  }

  if (pts.length === 2) {
    path.add(new THREE.LineCurve3(pts[0], pts[1]));
    return path;
  }

  let cursor = pts[0].clone();
  for (let i = 1; i < pts.length - 1; i++) {
    const pPrev = pts[i - 1];
    const pCurr = pts[i];
    const pNext = pts[i + 1];

    const vIn = new THREE.Vector3().subVectors(pCurr, pPrev);
    const vOut = new THREE.Vector3().subVectors(pNext, pCurr);
    const lenIn = vIn.length();
    const lenOut = vOut.length();

    if (lenIn < 0.005 || lenOut < 0.005) {
      continue;
    }

    const r = Math.min(cornerRadius, lenIn * 0.36, lenOut * 0.36);
    const enterPt = pCurr.clone().addScaledVector(vIn.normalize(), -r);
    const exitPt = pCurr.clone().addScaledVector(vOut.normalize(), r);

    if (cursor.distanceTo(enterPt) > 0.002) {
      path.add(new THREE.LineCurve3(cursor, enterPt));
    }
    path.add(new THREE.QuadraticBezierCurve3(enterPt, pCurr.clone(), exitPt));
    cursor = exitPt;
  }

  const last = pts[pts.length - 1];
  if (cursor.distanceTo(last) > 0.002) {
    path.add(new THREE.LineCurve3(cursor, last));
  }

  return path;
}

/**
 * Buat TubeGeometry filleted dengan resolusi adaptif berdasarkan panjang jalur.
 */
function createFilletedTube(
  points: Vec3[],
  radius: number,
  cornerRadius = 0.055,
  radialSegments = 8,
): THREE.BufferGeometry {
  const path = buildFilletedPath(points, cornerRadius);
  const totalLen = Math.max(0.05, path.getLength());
  const tubularSegments = Math.max(12, Math.min(72, Math.round(totalLen * 12)));
  return new THREE.TubeGeometry(path, tubularSegments, radius, radialSegments, false);
}

/**
 * Gabungkan beberapa BufferGeometry sambil mempertahankan atribut position, normal, dan uv
 * (wajib untuk GLSL shader aliran daya pada kabel yang digabung dalam 1 draw call).
 */
function mergeBufferList(
  geometries: THREE.BufferGeometry[],
  keepUv: boolean,
): THREE.BufferGeometry | null {
  if (geometries.length === 0) return null;

  const normalized = geometries.map((raw) => {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    if (!keepUv && g.getAttribute('uv')) {
      g.deleteAttribute('uv');
    } else if (keepUv && !g.getAttribute('uv')) {
      const count = g.getAttribute('position').count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    raw.dispose();
    return g;
  });

  const merged = mergeGeometries(normalized, false);
  normalized.forEach((g) => g.dispose());
  return merged ?? null;
}

/**
 * Buat geometri klem pipa (saddle clip) yang terorientasi tepat sejajar segmen pipa conduit.
 */
function createClampAlongSegment(
  a: THREE.Vector3,
  b: THREE.Vector3,
  t: number,
  pipeRadius: number,
): THREE.BufferGeometry {
  const dir = new THREE.Vector3().subVectors(b, a).normalize();
  const pos = new THREE.Vector3().lerpVectors(a, b, t);
  const g = new THREE.CylinderGeometry(pipeRadius * 1.42, pipeRadius * 1.42, 0.032, 8);
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  const mat = new THREE.Matrix4().compose(pos, quat, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(mat);
  return g;
}

/**
 * Hasilkan klem pipa periodik sepanjang jalur conduit lurus (tiap `spacingM` meter).
 */
function appendConduitClamps(
  target: THREE.BufferGeometry[],
  points: Vec3[],
  pipeRadius: number,
  spacingM = 0.85,
) {
  for (let i = 0; i < points.length - 1; i++) {
    const a = new THREE.Vector3(...points[i]);
    const b = new THREE.Vector3(...points[i + 1]);
    const dist = a.distanceTo(b);
    if (dist < 0.32) continue;
    const count = Math.max(1, Math.min(8, Math.floor(dist / spacingM)));
    for (let k = 1; k <= count; k++) {
      const t = k / (count + 1);
      target.push(createClampAlongSegment(a, b, t, pipeRadius));
    }
  }
}

/**
 * Buat silinder gland/collar vertikal pada posisi dunia tertentu.
 */
function createVerticalCollar(pos: Vec3, radius: number, height: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(radius, radius * 1.08, height, 10);
  g.translate(pos[0], pos[1], pos[2]);
  return g;
}

/**
 * Buat box kecil fitting / wall-entry junction box pada koordinat dunia.
 */
function createFittingBox(pos: Vec3, size: Vec3): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(size[0], size[1], size[2]);
  g.translate(pos[0], pos[1], pos[2]);
  return g;
}

function clampVal(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/**
 * Hitung rute conduit atap, down-conduit, dan kabel string PV dari tepi nyata array PV
 * menuju titik masuk di atas-kiri DC Combiner Box (`bosLocal [-1.84, 1.24, 0.06]`) untuk tiap 5 skenario.
 */
function buildPvFeederRoutes(params: {
  scenarioId: string;
  layout: ScenarioSceneLayout;
  roofType: string;
  roofAzimuthDeg: number;
  rows: number;
  cols: number;
  panelW: number;
  panelL: number;
}): {
  conduitPaths: { points: Vec3[]; radius: number; clampSpacing: number }[];
  pvRedStringPaths: Vec3[][];
  pvBlackStringPaths: Vec3[][];
  fittings: THREE.BufferGeometry[];
  combinerEntryRed: Vec3;
  combinerEntryBlack: Vec3;
} {
  const { scenarioId, layout, roofType, roofAzimuthDeg, rows, cols, panelW, panelL } = params;

  const rowLengthM = cols * panelW + Math.max(0, cols - 1) * MID_CLAMP_GAP_M;
  const totalArrayHeightM = rows * panelL + Math.max(0, rows - 1) * ROW_GAP_M;
  const isGroundMount = roofType === 'GROUND_MOUNT';
  const isFlatConcrete = roofType === 'FLAT_CONCRETE';
  const anchorTopZ = isGroundMount ? 1.05 : isFlatConcrete ? 0.16 : 0.082;
  const underRailZ = anchorTopZ + 0.015;
  const roofSurfaceZ = 0.032;

  const frontRowY = -totalArrayHeightM / 2 + panelL * 0.25;
  const backRowY = totalArrayHeightM / 2 - panelL * 0.25;

  const bosW = (local: Vec3): Vec3 => bosLocalToWorld(layout, local);
  const arrW = (local: Vec3): Vec3 => arrayLocalToWorld(layout, roofAzimuthDeg, local);

  // Titik port bawah DC Combiner (MC4+ di x=-1.67, MC4- di x=-1.59, y=1.355, z=0.105)
  const combinerEntryRed = bosW([-1.67, 1.355, 0.105]);
  const combinerEntryBlack = bosW([-1.59, 1.355, 0.105]);

  // Ujung pipa conduit di kiri DC Combiner Box (turun dari atas pada atap miring; naik dari bawah pada dak/tanah)
  const isBottomFedConduit = scenarioId === 'SCEN_OFFICE' || scenarioId === 'SCEN_UTILITY';
  const downConduitBottom = bosW([-1.84, 1.24, 0.065]);
  const downConduitTopBos = bosW([-1.84, 2.28, 0.065]);

  const conduitPaths: { points: Vec3[]; radius: number; clampSpacing: number }[] = [];
  const pvRedStringPaths: Vec3[][] = [];
  const pvBlackStringPaths: Vec3[][] = [];
  const fittings: THREE.BufferGeometry[] = [];

  // Collar akhir pipa conduit tempat kabel merah & hitam keluar menuju MC4+ / MC4- bawah Combiner
  fittings.push(createVerticalCollar(downConduitBottom, 0.025, 0.04));

  // Transisi keluar mulut pipa conduit masuk presisi ke konektor MC4+ & MC4- bawah DC Combiner
  const dripRed: Vec3[] = isBottomFedConduit
    ? [
        bosW([-1.852, 1.24, 0.075]),
        bosW([-1.852, 1.28, 0.095]),
        bosW([-1.67, 1.28, 0.105]),
        combinerEntryRed,
      ]
    : [
        bosW([-1.852, 1.24, 0.072]),
        bosW([-1.852, 1.155, 0.085]),
        bosW([-1.67, 1.155, 0.105]),
        combinerEntryRed,
      ];
  const dripBlack: Vec3[] = isBottomFedConduit
    ? [
        bosW([-1.828, 1.24, 0.075]),
        bosW([-1.828, 1.255, 0.095]),
        bosW([-1.59, 1.255, 0.105]),
        combinerEntryBlack,
      ]
    : [
        bosW([-1.828, 1.24, 0.072]),
        bosW([-1.828, 1.185, 0.085]),
        bosW([-1.59, 1.185, 0.105]),
        combinerEntryBlack,
      ];
  pvRedStringPaths.push(dripRed);
  pvBlackStringPaths.push(dripBlack);

  if (scenarioId === 'SCEN_HOUSE') {
    // Atap miring 22 deg, sisi kanan dinding rumah di x = 4.90, muka BOS di z = 0.35
    const rightX = Math.min(4.78, rowLengthM / 2 + 0.04);
    const pBackPanel = arrW([rightX - 0.18, backRowY, underRailZ]);
    const pFrontPanel = arrW([rightX - 0.18, frontRowY, underRailZ]);
    const pTrunkStart = arrW([rightX + 0.06, frontRowY, roofSurfaceZ]);
    const pTrunkMid = arrW([rightX + 0.06, 0.1, roofSurfaceZ]);

    // Titik transisi atap kanan tepat di atas dinding kanan rumah (x=4.98, z=0.39 -> y atap = 7.62)
    const roofRightEdge: Vec3 = [4.98, 7.62, 0.39];
    const wallDropTop: Vec3 = [4.98, 7.28, 0.39];
    const wallDropBosY: Vec3 = [4.98, 2.28, 0.39];

    // Pipa conduit atap + down-conduit menempel dinding samping rumah -> tray atas BOS -> kiri Combiner
    conduitPaths.push({
      points: [pTrunkStart, pTrunkMid, roofRightEdge, wallDropTop, wallDropBosY, downConduitTopBos, downConduitBottom],
      radius: 0.02,
      clampSpacing: 0.9,
    });
    // Roof flashing / gooseneck junction di tepi atap
    fittings.push(createFittingBox(roofRightEdge, [0.14, 0.12, 0.14]));

    // Kabel string merah (+) & hitam (-) kontinu dari ujung panel -> trunk atap -> down-conduit -> kiri Combiner
    pvRedStringPaths.push([
      pFrontPanel,
      [pTrunkStart[0], pTrunkStart[1] + 0.02, pTrunkStart[2] + 0.022],
      [pTrunkMid[0], pTrunkMid[1] + 0.02, pTrunkMid[2] + 0.022],
      [roofRightEdge[0] + 0.02, roofRightEdge[1] + 0.015, roofRightEdge[2] + 0.012],
      [wallDropTop[0] + 0.02, wallDropTop[1], wallDropTop[2] + 0.012],
      [wallDropBosY[0] + 0.02, wallDropBosY[1] + 0.014, wallDropBosY[2] + 0.014],
      [downConduitTopBos[0] - 0.012, downConduitTopBos[1] + 0.014, downConduitTopBos[2] + 0.018],
      [downConduitBottom[0] - 0.012, downConduitBottom[1], downConduitBottom[2] + 0.018],
    ]);
    pvBlackStringPaths.push([
      pBackPanel,
      [pTrunkMid[0], pTrunkMid[1] + 0.02, pTrunkMid[2] - 0.022],
      [roofRightEdge[0] + 0.02, roofRightEdge[1] + 0.015, roofRightEdge[2] - 0.012],
      [wallDropTop[0] + 0.02, wallDropTop[1], wallDropTop[2] - 0.012],
      [wallDropBosY[0] + 0.02, wallDropBosY[1] - 0.014, wallDropBosY[2] + 0.014],
      [downConduitTopBos[0] + 0.012, downConduitTopBos[1] - 0.014, downConduitTopBos[2] + 0.018],
      [downConduitBottom[0] + 0.012, downConduitBottom[1], downConduitBottom[2] + 0.018],
    ]);
  } else if (scenarioId === 'SCEN_CLUSTER') {
    // Community Power House atap 25 deg, eave depan z=4.76 y=3.36, BOS di z=5.15
    const xPick = clampVal(-1.84, -rowLengthM / 2 + 0.25, rowLengthM / 2 - 0.25);
    const pFrontPanelRed = arrW([xPick - 0.06, frontRowY, underRailZ]);
    const pFrontPanelBlk = arrW([xPick + 0.06, frontRowY, underRailZ]);
    const pTrunkStart = arrW([xPick, frontRowY - 0.15, roofSurfaceZ]);
    const eavePoint: Vec3 = [-1.84, 3.38, 4.78];
    const bosRoofTop: Vec3 = [-1.84, 2.74, 5.21];

    conduitPaths.push({
      points: [pTrunkStart, eavePoint, bosRoofTop, downConduitTopBos, downConduitBottom],
      radius: 0.021,
      clampSpacing: 0.75,
    });
    fittings.push(createFittingBox(eavePoint, [0.14, 0.12, 0.14]));

    pvRedStringPaths.push([
      pFrontPanelRed,
      [pTrunkStart[0] - 0.014, pTrunkStart[1] + 0.02, pTrunkStart[2]],
      [eavePoint[0] - 0.014, eavePoint[1] + 0.02, eavePoint[2] + 0.012],
      [bosRoofTop[0] - 0.014, bosRoofTop[1], bosRoofTop[2] + 0.018],
      [downConduitBottom[0] - 0.012, downConduitBottom[1], downConduitBottom[2] + 0.018],
    ]);
    pvBlackStringPaths.push([
      pFrontPanelBlk,
      [pTrunkStart[0] + 0.014, pTrunkStart[1] + 0.02, pTrunkStart[2]],
      [eavePoint[0] + 0.014, eavePoint[1] + 0.02, eavePoint[2] + 0.012],
      [bosRoofTop[0] + 0.014, bosRoofTop[1], bosRoofTop[2] + 0.018],
      [downConduitBottom[0] + 0.012, downConduitBottom[1], downConduitBottom[2] + 0.018],
    ]);
  } else if (scenarioId === 'SCEN_OFFICE') {
    // Dak beton datar y=10.50m, array di z=+1.4, BOS di z=-9.45 menghadap +Z
    const xPick = clampVal(-1.84, -rowLengthM / 2 + 0.25, rowLengthM / 2 - 0.25);
    const pBackRed = arrW([xPick - 0.06, backRowY, underRailZ]);
    const pBackBlk = arrW([xPick + 0.06, backRowY, underRailZ]);
    const pDeckDrop: Vec3 = [pBackRed[0] + 0.06, 10.58, pBackRed[2] - 0.22];
    const deckTrayCorner: Vec3 = [-1.84, 10.58, pDeckDrop[2] - 0.25];
    const bosFootLeft = bosW([-1.84, 0.09, 0.065]);

    // Di SCEN_OFFICE conduit naik dari dak beton lewat kiri bawah BOS menuju mulut bawah di y=1.24
    conduitPaths.push({
      points: [pDeckDrop, deckTrayCorner, bosFootLeft, downConduitBottom],
      radius: 0.021,
      clampSpacing: 1.1,
    });
    fittings.push(createFittingBox(pDeckDrop, [0.16, 0.11, 0.16]));

    pvRedStringPaths.push([
      pBackRed,
      [pDeckDrop[0] - 0.015, pDeckDrop[1] + 0.018, pDeckDrop[2]],
      [deckTrayCorner[0] - 0.015, deckTrayCorner[1] + 0.018, deckTrayCorner[2]],
      [bosFootLeft[0] - 0.014, bosFootLeft[1] + 0.018, bosFootLeft[2] + 0.016],
      [downConduitBottom[0] - 0.012, downConduitBottom[1], downConduitBottom[2] + 0.018],
    ]);
    pvBlackStringPaths.push([
      pBackBlk,
      [pDeckDrop[0] + 0.015, pDeckDrop[1] + 0.018, pDeckDrop[2]],
      [deckTrayCorner[0] + 0.015, deckTrayCorner[1] + 0.018, deckTrayCorner[2]],
      [bosFootLeft[0] + 0.014, bosFootLeft[1] + 0.018, bosFootLeft[2] + 0.016],
      [downConduitBottom[0] + 0.012, downConduitBottom[1], downConduitBottom[2] + 0.018],
    ]);
  } else if (scenarioId === 'SCEN_INDUSTRY') {
    // Atap standing seam 8 deg, tangga cable tray vertikal di x=10.65, z=17.64, BOS di [12.2, 0, 17.65]
    const xPick = clampVal(10.48, -rowLengthM / 2 + 0.3, rowLengthM / 2 - 0.3);
    const pFrontRed = arrW([xPick - 0.08, frontRowY, underRailZ]);
    const pFrontBlk = arrW([xPick + 0.08, frontRowY, underRailZ]);
    const pRoofTrunk = arrW([xPick, frontRowY - 0.2, roofSurfaceZ]);
    const eavePoint: Vec3 = [10.48, 8.16, 17.66];
    const ladderDropMid: Vec3 = [10.48, 2.28, 17.71];

    conduitPaths.push({
      points: [pRoofTrunk, eavePoint, ladderDropMid, downConduitTopBos, downConduitBottom],
      radius: 0.024,
      clampSpacing: 1.2,
    });
    fittings.push(createFittingBox(eavePoint, [0.22, 0.14, 0.2]));

    pvRedStringPaths.push([
      pFrontRed,
      [pRoofTrunk[0] - 0.016, pRoofTrunk[1] + 0.02, pRoofTrunk[2]],
      [eavePoint[0] - 0.016, eavePoint[1] + 0.02, eavePoint[2] + 0.016],
      [ladderDropMid[0] - 0.016, ladderDropMid[1] + 0.014, ladderDropMid[2] + 0.018],
      [downConduitTopBos[0] - 0.012, downConduitTopBos[1], downConduitTopBos[2] + 0.018],
      [downConduitBottom[0] - 0.012, downConduitBottom[1], downConduitBottom[2] + 0.018],
    ]);
    pvBlackStringPaths.push([
      pFrontBlk,
      [pRoofTrunk[0] + 0.016, pRoofTrunk[1] + 0.02, pRoofTrunk[2]],
      [eavePoint[0] + 0.016, eavePoint[1] + 0.02, eavePoint[2] + 0.016],
      [ladderDropMid[0] + 0.016, ladderDropMid[1] - 0.014, ladderDropMid[2] + 0.018],
      [downConduitTopBos[0] + 0.012, downConduitTopBos[1], downConduitTopBos[2] + 0.018],
      [downConduitBottom[0] + 0.012, downConduitBottom[1], downConduitBottom[2] + 0.018],
    ]);
  } else {
    // SCEN_UTILITY: Ground mount -> tiang pancang tepi array -> Cable Tray Utama (z=38.55, y=0.35) -> kaki kiri BOS
    const xPick = clampVal(14.0, -rowLengthM / 2 + 0.5, rowLengthM / 2 - 0.5);
    const pArrayRed = arrW([xPick - 0.08, frontRowY, underRailZ]);
    const pArrayBlk = arrW([xPick + 0.08, frontRowY, underRailZ]);
    const pPileBase: Vec3 = [pArrayRed[0] + 0.08, 0.35, pArrayRed[2]];
    const pMainTrayJoin: Vec3 = [pPileBase[0], 0.35, 38.55];
    const pMainTrayEast: Vec3 = [25.15, 0.35, 38.55];
    const bosFootLeft = bosW([-1.84, 0.35, 0.065]);

    conduitPaths.push({
      points: [pPileBase, pMainTrayJoin, pMainTrayEast, bosFootLeft, downConduitBottom],
      radius: 0.028,
      clampSpacing: 2.8,
    });
    fittings.push(createFittingBox(pMainTrayJoin, [0.28, 0.2, 0.28]));

    pvRedStringPaths.push([
      pArrayRed,
      [pPileBase[0] - 0.018, pPileBase[1] + 0.022, pPileBase[2]],
      [pMainTrayJoin[0] - 0.018, pMainTrayJoin[1] + 0.022, pMainTrayJoin[2] + 0.02],
      [pMainTrayEast[0], pMainTrayEast[1] + 0.022, pMainTrayEast[2] + 0.02],
      [bosFootLeft[0] - 0.014, bosFootLeft[1] + 0.02, bosFootLeft[2] + 0.02],
      [downConduitBottom[0] - 0.012, downConduitBottom[1], downConduitBottom[2] + 0.02],
    ]);
    pvBlackStringPaths.push([
      pArrayBlk,
      [pPileBase[0] + 0.018, pPileBase[1] + 0.022, pPileBase[2]],
      [pMainTrayJoin[0] + 0.018, pMainTrayJoin[1] + 0.022, pMainTrayJoin[2] - 0.02],
      [pMainTrayEast[0], pMainTrayEast[1] + 0.022, pMainTrayEast[2] - 0.02],
      [bosFootLeft[0] + 0.014, bosFootLeft[1] + 0.02, bosFootLeft[2] + 0.02],
      [downConduitBottom[0] + 0.012, downConduitBottom[1], downConduitBottom[2] + 0.02],
    ]);
  }

  return {
    conduitPaths,
    pvRedStringPaths,
    pvBlackStringPaths,
    fittings,
    combinerEntryRed,
    combinerEntryBlack,
  };
}

/**
 * Hitung rute conduit AC keluar dari AC MCCB (beban bangunan) dan kWh Exim PLN (jaringan PLN / Trafo 20 kV)
 * untuk masing-masing 5 skenario agar benar-benar terhubung ke gedung / gardu / trafo.
 */
function buildAcBuildingRoutes(params: {
  scenarioId: string;
  layout: ScenarioSceneLayout;
  topology: string;
}): {
  acConduitPaths: { points: Vec3[]; radius: number; clampSpacing: number }[];
  acLoadFlowPaths: Vec3[][];
  acGridFlowPaths: Vec3[][];
  fittings: THREE.BufferGeometry[];
} {
  const { scenarioId, layout, topology } = params;
  const bosW = (local: Vec3): Vec3 => bosLocalToWorld(layout, local);

  const acConduitPaths: { points: Vec3[]; radius: number; clampSpacing: number }[] = [];
  const acLoadFlowPaths: Vec3[][] = [];
  const acGridFlowPaths: Vec3[][] = [];
  const fittings: THREE.BufferGeometry[] = [];

  // Port terminal bawah Inverter AC, AC MCCB, dan kWh Exim PLN (100% cocok dengan komponen 3D)
  const invAcOut = bosW([0.21, 1.2, 0.14]);
  const acMccbIn = bosW([0.98, 1.33, 0.095]);
  const acMccbLoadOut = bosW([1.06, 1.33, 0.095]);
  const acMccbGridOut = bosW([1.14, 1.33, 0.095]);
  const kwhIn = bosW([1.33, 1.41, 0.095]);
  const kwhOut = bosW([1.43, 1.41, 0.095]);

  // Gland bawah AC MCCB Box & kWh Exim PLN
  fittings.push(createVerticalCollar(acMccbIn, 0.018, 0.032));
  fittings.push(createVerticalCollar(acMccbLoadOut, 0.018, 0.032));
  if (topology !== 'OFF_GRID') {
    fittings.push(createVerticalCollar(acMccbGridOut, 0.016, 0.03));
    fittings.push(createVerticalCollar(kwhIn, 0.016, 0.03));
    fittings.push(createVerticalCollar(kwhOut, 0.018, 0.032));
  }

  // 1. Pipa Conduit AC: Port AC Output Inverter -> Cable Tray Bawah -> Gland Input AC MCCB
  const invToMccbPts: Vec3[] = [
    invAcOut,
    bosW([0.21, 1.05, 0.075]),
    bosW([0.98, 1.05, 0.075]),
    acMccbIn,
  ];
  acConduitPaths.push({ points: invToMccbPts, radius: 0.016, clampSpacing: 0.55 });
  acLoadFlowPaths.push(
    invToMccbPts.map((p) => [p[0], p[1], p[2] + 0.016] as Vec3),
  );

  // 2. Pipa Conduit AC: AC MCCB -> Meteran kWh Exim PLN (ON_GRID / HYBRID)
  if (topology !== 'OFF_GRID') {
    const mccbToKwhPts: Vec3[] = [
      acMccbGridOut,
      bosW([1.14, 1.18, 0.08]),
      bosW([1.33, 1.18, 0.08]),
      kwhIn,
    ];
    acConduitPaths.push({ points: mccbToKwhPts, radius: 0.014, clampSpacing: 0.5 });
    acGridFlowPaths.push(
      mccbToKwhPts.map((p) => [p[0], p[1], p[2] + 0.014] as Vec3),
    );
  }

  // 3. Jalur Conduit AC ke Panel Beban Gedung/Rumah + Jalur Grid PLN per Skenario
  if (scenarioId === 'SCEN_HOUSE') {
    // Beban AC dari AC MCCB -> naik ke jalur atas BOS (y=2.21, bersih di bawah down-conduit PV y=2.28) -> masuk dinding kanan rumah (x=4.94)
    const houseLoadPts: Vec3[] = [
      acMccbLoadOut,
      bosW([1.06, 1.11, 0.08]),
      bosW([1.66, 1.11, 0.08]),
      bosW([1.66, 2.21, 0.07]),
      [4.94, 2.21, 0.42],
    ];
    acConduitPaths.push({ points: houseLoadPts, radius: 0.015, clampSpacing: 0.9 });
    acLoadFlowPaths.push(houseLoadPts.map((p) => [p[0], p[1], p[2] + 0.015] as Vec3));
    fittings.push(createFittingBox([4.94, 2.21, 0.42], [0.12, 0.16, 0.14]));

    if (topology !== 'OFF_GRID') {
      // kWh Exim -> turun vertikal ke plinth tanah menuju jaringan SR PLN
      const houseGridPts: Vec3[] = [
        kwhOut,
        bosW([1.43, 1.04, 0.08]),
        bosW([1.74, 1.04, 0.07]),
        bosW([1.74, 0.11, 0.07]),
      ];
      acConduitPaths.push({ points: houseGridPts, radius: 0.015, clampSpacing: 0.65 });
      acGridFlowPaths.push(houseGridPts.map((p) => [p[0], p[1], p[2] + 0.015] as Vec3));
      fittings.push(createVerticalCollar(bosW([1.74, 0.12, 0.07]), 0.024, 0.05));
    }
  } else if (scenarioId === 'SCEN_CLUSTER') {
    // Beban internal masuk dinding depan Community Power House (z = 4.72)
    const clusterLoadPts: Vec3[] = [
      acMccbLoadOut,
      bosW([1.06, 1.04, 0.08]),
      bosW([1.88, 1.04, 0.07]),
      [1.88, 1.04, 4.74],
    ];
    acConduitPaths.push({ points: clusterLoadPts, radius: 0.016, clampSpacing: 0.7 });
    acLoadFlowPaths.push(clusterLoadPts.map((p) => [p[0], p[1] + 0.015, p[2] + 0.01] as Vec3));
    fittings.push(createFittingBox([1.88, 1.04, 4.74], [0.16, 0.16, 0.12]));

    if (topology !== 'OFF_GRID') {
      // kWh Exim -> turun ke plinth -> cable trench kanan -> masuk Kotak Panel Distribusi Komplek [7.2, 0.85, 5.6]
      const clusterGridPts: Vec3[] = [
        kwhOut,
        bosW([1.43, 1.04, 0.08]),
        bosW([1.96, 1.04, 0.07]),
        bosW([1.96, 0.15, 0.07]),
        [7.2, 0.15, 5.22],
        [7.2, 0.55, 5.38],
      ];
      acConduitPaths.push({ points: clusterGridPts, radius: 0.018, clampSpacing: 1.4 });
      acGridFlowPaths.push(clusterGridPts.map((p) => [p[0], p[1] + 0.018, p[2] + 0.012] as Vec3));
      fittings.push(createVerticalCollar([7.2, 0.52, 5.38], 0.026, 0.05));
    }
  } else if (scenarioId === 'SCEN_OFFICE') {
    // Beban AC dari AC MCCB -> turun di kanan BOS ke dak (y=10.58) -> jalan ke kanan masuk Shaft Lift/Riser [5.0, 11.2, -9.2]
    const officeLoadPts: Vec3[] = [
      acMccbLoadOut,
      bosW([1.06, 1.04, 0.08]),
      bosW([1.82, 1.04, 0.07]),
      bosW([1.82, 0.1, 0.07]),
      [4.96, 10.6, -9.38],
      [4.96, 11.32, -9.38],
    ];
    acConduitPaths.push({ points: officeLoadPts, radius: 0.016, clampSpacing: 1.0 });
    acLoadFlowPaths.push(officeLoadPts.map((p) => [p[0], p[1] + 0.015, p[2] + 0.015] as Vec3));
    fittings.push(createFittingBox([5.0, 11.32, -9.38], [0.12, 0.18, 0.18]));

    if (topology !== 'OFF_GRID') {
      const officeGridPts: Vec3[] = [
        kwhOut,
        bosW([1.43, 1.04, 0.08]),
        bosW([1.94, 1.04, 0.07]),
        bosW([1.94, 0.1, 0.07]),
        [4.96, 10.6, -9.22],
        [4.96, 11.05, -9.22],
      ];
      acConduitPaths.push({ points: officeGridPts, radius: 0.016, clampSpacing: 1.0 });
      acGridFlowPaths.push(officeGridPts.map((p) => [p[0], p[1] + 0.015, p[2] + 0.015] as Vec3));
      fittings.push(createFittingBox([5.0, 11.05, -9.22], [0.12, 0.16, 0.16]));
    }
  } else if (scenarioId === 'SCEN_INDUSTRY') {
    // Beban AC masuk langsung ke dinding Ruang MDP Pabrik (z = 17.52)
    const indLoadPts: Vec3[] = [
      acMccbLoadOut,
      bosW([1.06, 1.04, 0.08]),
      bosW([1.88, 1.04, 0.07]),
      [14.08, 1.04, 17.52],
    ];
    acConduitPaths.push({ points: indLoadPts, radius: 0.018, clampSpacing: 0.7 });
    acLoadFlowPaths.push(indLoadPts.map((p) => [p[0], p[1] + 0.017, p[2] + 0.01] as Vec3));
    fittings.push(createFittingBox([14.08, 1.04, 17.52], [0.18, 0.18, 0.12]));

    if (topology !== 'OFF_GRID') {
      const indGridPts: Vec3[] = [
        kwhOut,
        bosW([1.43, 1.04, 0.08]),
        bosW([1.96, 1.04, 0.07]),
        bosW([1.96, 0.14, 0.07]),
      ];
      acConduitPaths.push({ points: indGridPts, radius: 0.018, clampSpacing: 0.65 });
      acGridFlowPaths.push(indGridPts.map((p) => [p[0], p[1], p[2] + 0.017] as Vec3));
      fittings.push(createVerticalCollar(bosW([1.96, 0.14, 0.07]), 0.028, 0.06));
    }
  } else {
    // SCEN_UTILITY: Beban AC -> masuk Kontainer Inverter Station; Grid -> Cable Tray -> Trafo Step-Up 20kV -> Gantry SUTM
    const utilLoadPts: Vec3[] = [
      acMccbLoadOut,
      bosW([1.06, 1.04, 0.08]),
      bosW([1.86, 1.04, 0.07]),
      [29.36, 1.04, 38.42],
    ];
    acConduitPaths.push({ points: utilLoadPts, radius: 0.018, clampSpacing: 0.7 });
    acLoadFlowPaths.push(utilLoadPts.map((p) => [p[0], p[1] + 0.017, p[2] + 0.01] as Vec3));
    fittings.push(createFittingBox([29.36, 1.04, 38.42], [0.18, 0.18, 0.12]));

    if (topology !== 'OFF_GRID') {
      const utilGridPts: Vec3[] = [
        kwhOut,
        bosW([1.43, 1.04, 0.08]),
        bosW([2.02, 1.04, 0.07]),
        bosW([2.02, 0.34, 0.07]),
        [30.8, 0.34, 38.6],
        [33.76, 0.34, 38.6],
        [33.76, 1.2, 38.6],
      ];
      acConduitPaths.push({ points: utilGridPts, radius: 0.024, clampSpacing: 1.4 });
      acGridFlowPaths.push(utilGridPts.map((p) => [p[0], p[1] + 0.022, p[2] + 0.014] as Vec3));
      fittings.push(createFittingBox([33.78, 1.2, 38.6], [0.16, 0.24, 0.24]));

      // 3 Konduktor SUTM 20 kV melengkung dari 3 bushing porselen Trafo Step-Up ke 3 isolator Gantry 20 kV
      const phases: Array<{ bx: number; gz: number }> = [
        { bx: 34.45, gz: 37.6 },
        { bx: 35.2, gz: 38.6 },
        { bx: 35.95, gz: 39.6 },
      ];
      for (const ph of phases) {
        const hvPts: Vec3[] = [
          [ph.bx, 3.16, 38.6],
          [ph.bx + 0.35, 4.4, (38.6 + ph.gz) * 0.5],
          [38.2, 5.75, ph.gz],
          [40.2, 6.0, ph.gz],
        ];
        acConduitPaths.push({ points: hvPts, radius: 0.016, clampSpacing: 99 });
      }
    }
  }

  return { acConduitPaths, acLoadFlowPaths, acGridFlowPaths, fittings };
}

interface MergedShaderCableProps {
  name: string;
  geometry: THREE.BufferGeometry | null;
  baseColor: string;
  pulseColor: string;
  powerNormalized: number;
  direction?: number;
  isError: boolean;
  componentId: string;
  onSelect: (id: string) => void;
}

function MergedShaderCable({
  name,
  geometry,
  baseColor,
  pulseColor,
  powerNormalized,
  direction = 1,
  isError,
  componentId,
  onSelect,
}: MergedShaderCableProps) {
  const materialRef = useRef<THREE.ShaderMaterial | null>(null);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPowerNormalized: { value: powerNormalized },
      uDirection: { value: direction },
      uBaseColor: { value: new THREE.Color(baseColor) },
      uPulseColor: { value: new THREE.Color(pulseColor) },
      uIsError: { value: isError ? 1.0 : 0.0 },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => {
    if (!materialRef.current) return;
    materialRef.current.uniforms.uPowerNormalized.value = powerNormalized;
    materialRef.current.uniforms.uDirection.value = direction;
    materialRef.current.uniforms.uBaseColor.value.set(baseColor);
    materialRef.current.uniforms.uPulseColor.value.set(pulseColor);
    materialRef.current.uniforms.uIsError.value = isError ? 1.0 : 0.0;
  }, [powerNormalized, direction, baseColor, pulseColor, isError]);

  useFrame((_, delta) => {
    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value += Math.min(delta, 0.05);
    }
  });

  if (!geometry) return null;

  return (
    <mesh
      name={name}
      geometry={geometry}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(componentId);
      }}
    >
      <shaderMaterial
        ref={materialRef}
        vertexShader={POWER_FLOW_VERTEX_SHADER}
        fragmentShader={POWER_FLOW_FRAGMENT_SHADER}
        uniforms={uniforms}
        toneMapped={false}
      />
    </mesh>
  );
}

/**
 * Kotak DC Breaker Baterai (MCCB DC 125A) terpasang di dinding BOS pada lintasan kabel Inverter <-> Bank Baterai.
 * Interaktif: klik untuk toggle `battery_breaker`.
 */
function BatteryDcBreakerBox({
  position,
  yawRad,
  isClosed,
  onToggle,
  onSelect,
}: {
  position: Vec3;
  yawRad: number;
  isClosed: boolean;
  onToggle: () => void;
  onSelect: () => void;
}) {
  const leverRef = useRef<THREE.Group | null>(null);

  useFrame((_, delta) => {
    if (!leverRef.current) return;
    const dt = Math.min(delta, 0.05);
    const targetX = isClosed ? -0.42 : 0.42;
    leverRef.current.rotation.x = THREE.MathUtils.damp(
      leverRef.current.rotation.x,
      targetX,
      10,
      dt,
    );
  });

  return (
    <group
      name="Battery_DC_Breaker_Box"
      position={position}
      rotation={[0, yawRad, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
        onToggle();
      }}
    >
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.16, 0.2, 0.095]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.35} roughness={0.42} />
      </mesh>
      <group ref={leverRef} position={[0, 0, 0.05]}>
        <mesh position={[0, 0, 0.015]}>
          <boxGeometry args={[0.054, 0.02, 0.032]} />
          <meshStandardMaterial
            color={isClosed ? '#10b981' : '#ef4444'}
            roughness={0.32}
          />
        </mesh>
      </group>
    </group>
  );
}

export function PowerCableFlow() {
  const scenarioId = useSolarStore((s) => s.scenarioId);
  const topology = useSolarStore((s) => s.topology);
  const roofType = useSolarStore((s) => s.roofType);
  const roofAzimuthDeg = useSolarStore((s) => s.roofAzimuthDeg);
  const selectedPvId = useSolarStore((s) => s.selectedPvId);
  const timeOfDayHours = useSolarStore((s) => s.timeOfDayHours);
  const hourlyProfile24h = useSolarStore((s) => s.hourlyProfile24h);
  const electricalSummary = useSolarStore((s) => s.electricalSummary);
  const breakersClosed = useSolarStore((s) => s.breakersClosed);
  const validationIssues = useSolarStore((s) => s.validationIssues);
  const visibleLayers = useSolarStore((s) => s.visibleLayers);
  const selectedBatteryId = useSolarStore((s) => s.selectedBatteryId);
  const batteryUnitCount = useSolarStore((s) => s.batteryUnitCount);
  const setSelectedComponent3D = useSolarStore((s) => s.setSelectedComponent3D);
  const toggleBreaker = useSolarStore((s) => s.toggleBreaker);

  const layout = useMemo(() => getScenarioLayout(scenarioId), [scenarioId]);
  const pvSpec = useMemo(() => resolvePvModule(selectedPvId), [selectedPvId]);

  const rows = electricalSummary.mounting.rows;
  const cols = electricalSummary.mounting.cols;
  const hasBattery = Boolean(selectedBatteryId && batteryUnitCount > 0);
  const visibleStacks = Math.min(4, Math.max(1, batteryUnitCount));

  // Bangun seluruh geometri kabel & conduit 3D secara tergabung (hemat draw calls, 0 clipping!)
  const wiringGeometries = useMemo(() => {
    const bosW = (local: Vec3): Vec3 => bosLocalToWorld(layout, local);

    const conduitParts: THREE.BufferGeometry[] = [];
    const clampParts: THREE.BufferGeometry[] = [];
    const pvRedParts: THREE.BufferGeometry[] = [];
    const pvBlackParts: THREE.BufferGeometry[] = [];
    const battRedParts: THREE.BufferGeometry[] = [];
    const battBlackParts: THREE.BufferGeometry[] = [];
    const acLoadParts: THREE.BufferGeometry[] = [];
    const acGridParts: THREE.BufferGeometry[] = [];

    // 1. Jalur PV Array -> Conduit Atap/Trench -> Down-Conduit -> Port MC4 Bawah DC Combiner
    const pvFeeder = buildPvFeederRoutes({
      scenarioId,
      layout,
      roofType,
      roofAzimuthDeg,
      rows,
      cols,
      panelW: pvSpec.dimensionsM.width,
      panelL: pvSpec.dimensionsM.length,
    });

    for (const c of pvFeeder.conduitPaths) {
      conduitParts.push(createFilletedTube(c.points, c.radius, 0.08, 8));
      appendConduitClamps(clampParts, c.points, c.radius, c.clampSpacing);
    }
    clampParts.push(...pvFeeder.fittings);

    for (const pts of pvFeeder.pvRedStringPaths) {
      pvRedParts.push(createFilletedTube(pts, 0.0085, 0.045, 7));
    }
    for (const pts of pvFeeder.pvBlackStringPaths) {
      pvBlackParts.push(createFilletedTube(pts, 0.0085, 0.045, 7));
    }

    // 2. Jalur DC Terproteksi: Port Gland Keluar Combiner -> (SCC jika OFF_GRID) -> Input PV1/PV2 Bawah Inverter
    const combOutRed = bosW([-1.51, 1.425, 0.105]);
    const combOutBlk = bosW([-1.43, 1.425, 0.105]);
    const invPvPos = bosW([-0.12, 1.2, 0.14]);
    const invPvNeg = bosW([-0.06, 1.2, 0.14]);

    if (topology === 'OFF_GRID') {
      const sccPvInRed = bosW([-0.9, 1.455, 0.09]);
      const sccPvInBlk = bosW([-0.85, 1.455, 0.09]);
      const sccOutRed = bosW([-0.79, 1.455, 0.09]);
      const sccOutBlk = bosW([-0.74, 1.455, 0.09]);

      // Combiner Out -> SCC Input
      pvRedParts.push(
        createFilletedTube(
          [combOutRed, bosW([-1.51, 1.11, 0.092]), bosW([-0.9, 1.11, 0.092]), sccPvInRed],
          0.009,
          0.045,
          7,
        ),
      );
      pvBlackParts.push(
        createFilletedTube(
          [combOutBlk, bosW([-1.43, 1.07, 0.084]), bosW([-0.85, 1.07, 0.084]), sccPvInBlk],
          0.009,
          0.045,
          7,
        ),
      );
      // SCC Output -> Inverter PV1/PV2 Input
      pvRedParts.push(
        createFilletedTube(
          [sccOutRed, bosW([-0.79, 1.11, 0.095]), bosW([-0.12, 1.11, 0.14]), invPvPos],
          0.009,
          0.045,
          7,
        ),
      );
      pvBlackParts.push(
        createFilletedTube(
          [sccOutBlk, bosW([-0.74, 1.07, 0.088]), bosW([-0.06, 1.07, 0.14]), invPvNeg],
          0.009,
          0.045,
          7,
        ),
      );
    } else {
      // ON_GRID / HYBRID: Combiner Out -> Cable Tray Bawah -> Inverter PV1/PV2 Input
      pvRedParts.push(
        createFilletedTube(
          [combOutRed, bosW([-1.51, 1.11, 0.092]), bosW([-0.12, 1.11, 0.14]), invPvPos],
          0.009,
          0.045,
          7,
        ),
      );
      pvBlackParts.push(
        createFilletedTube(
          [combOutBlk, bosW([-1.43, 1.07, 0.084]), bosW([-0.06, 1.07, 0.14]), invPvNeg],
          0.009,
          0.045,
          7,
        ),
      );
    }

    // 3. Jalur Kabel DC Baterai Tebal Merah (+) & Hitam (-): Inverter -> DC Breaker Baterai -> Bank Baterai
    const battBreakerPosLocal: Vec3 = [0.46, 0.96, 0.065];
    if (hasBattery) {
      const invBattPos = bosW([0.03, 1.2, 0.155]);
      const invBattNeg = bosW([0.075, 1.2, 0.155]);
      const brkTopPos = bosW([0.43, 1.06, 0.085]);
      const brkTopNeg = bosW([0.49, 1.06, 0.085]);
      const brkBotPos = bosW([0.43, 0.86, 0.085]);
      const brkBotNeg = bosW([0.49, 0.86, 0.085]);

      const topUnitY = 0.52 + (visibleStacks - 1) * 0.18;
      const battTermPos = bosW([0.255, topUnitY + 0.032, 0.445]);
      const battTermNeg = bosW([0.255, topUnitY - 0.028, 0.445]);

      // Gland atas & bawah DC Breaker Baterai
      clampParts.push(createVerticalCollar(brkTopPos, 0.017, 0.026));
      clampParts.push(createVerticalCollar(brkTopNeg, 0.017, 0.026));
      clampParts.push(createVerticalCollar(brkBotPos, 0.017, 0.026));
      clampParts.push(createVerticalCollar(brkBotNeg, 0.017, 0.026));

      // Inverter -> DC Breaker Baterai (kabel tebal radius 0.0135m)
      battRedParts.push(
        createFilletedTube(
          [invBattPos, bosW([0.03, 1.135, 0.155]), bosW([0.43, 1.135, 0.095]), brkTopPos],
          0.0135,
          0.04,
          8,
        ),
      );
      battBlackParts.push(
        createFilletedTube(
          [invBattNeg, bosW([0.075, 1.095, 0.155]), bosW([0.49, 1.095, 0.095]), brkTopNeg],
          0.0135,
          0.04,
          8,
        ),
      );

      // DC Breaker Baterai -> Terminal Positif Merah & Negatif Hitam Bank Baterai
      const routeYPos = Math.min(0.81, topUnitY + 0.032);
      const routeYNeg = Math.min(0.78, topUnitY - 0.028);
      battRedParts.push(
        createFilletedTube(
          [
            brkBotPos,
            bosW([0.43, routeYPos, 0.11]),
            bosW([0.39, topUnitY + 0.032, 0.455]),
            bosW([0.31, topUnitY + 0.032, 0.46]),
            battTermPos,
          ],
          0.0135,
          0.045,
          8,
        ),
      );
      battBlackParts.push(
        createFilletedTube(
          [
            brkBotNeg,
            bosW([0.49, routeYNeg, 0.13]),
            bosW([0.45, topUnitY - 0.028, 0.47]),
            bosW([0.32, topUnitY - 0.028, 0.47]),
            battTermNeg,
          ],
          0.0135,
          0.045,
          8,
        ),
      );

      // Jumper paralel antar-modul baterai bila tumpukan > 1 unit
      for (let s = 0; s < visibleStacks - 1; s++) {
        const yLow = 0.52 + s * 0.18;
        const yHigh = 0.52 + (s + 1) * 0.18;
        battRedParts.push(
          createFilletedTube(
            [
              bosW([0.26, yLow + 0.03, 0.442]),
              bosW([0.31, yLow + 0.03, 0.448]),
              bosW([0.31, yHigh + 0.03, 0.448]),
              bosW([0.26, yHigh + 0.03, 0.442]),
            ],
            0.0095,
            0.028,
            7,
          ),
        );
        battBlackParts.push(
          createFilletedTube(
            [
              bosW([0.26, yLow - 0.03, 0.442]),
              bosW([0.335, yLow - 0.03, 0.456]),
              bosW([0.335, yHigh - 0.03, 0.456]),
              bosW([0.26, yHigh - 0.03, 0.442]),
            ],
            0.0095,
            0.028,
            7,
          ),
        );
      }
    }

    // 4. Pipa Conduit AC Abu-abu/Putih: Inverter -> AC MCCB -> kWh Exim PLN -> Panel Gedung / Rumah / Trafo
    const acRoutes = buildAcBuildingRoutes({ scenarioId, layout, topology });
    for (const c of acRoutes.acConduitPaths) {
      conduitParts.push(createFilletedTube(c.points, c.radius, 0.06, 8));
      appendConduitClamps(clampParts, c.points, c.radius, c.clampSpacing);
    }
    clampParts.push(...acRoutes.fittings);

    for (const pts of acRoutes.acLoadFlowPaths) {
      acLoadParts.push(createFilletedTube(pts, 0.0075, 0.055, 6));
    }
    for (const pts of acRoutes.acGridFlowPaths) {
      acGridParts.push(createFilletedTube(pts, 0.0075, 0.055, 6));
    }

    return {
      conduitGeo: mergeBufferList(conduitParts, false),
      clampsGeo: mergeBufferList(clampParts, false),
      pvRedGeo: mergeBufferList(pvRedParts, true),
      pvBlackGeo: mergeBufferList(pvBlackParts, true),
      battRedGeo: mergeBufferList(battRedParts, true),
      battBlackGeo: mergeBufferList(battBlackParts, true),
      acLoadGeo: mergeBufferList(acLoadParts, true),
      acGridGeo: mergeBufferList(acGridParts, true),
      battBreakerWorldPos: bosW(battBreakerPosLocal),
    };
  }, [
    scenarioId,
    layout,
    roofType,
    roofAzimuthDeg,
    rows,
    cols,
    pvSpec.dimensionsM.width,
    pvSpec.dimensionsM.length,
    topology,
    hasBattery,
    visibleStacks,
  ]);

  useEffect(() => {
    return () => {
      wiringGeometries.conduitGeo?.dispose();
      wiringGeometries.clampsGeo?.dispose();
      wiringGeometries.pvRedGeo?.dispose();
      wiringGeometries.pvBlackGeo?.dispose();
      wiringGeometries.battRedGeo?.dispose();
      wiringGeometries.battBlackGeo?.dispose();
      wiringGeometries.acLoadGeo?.dispose();
      wiringGeometries.acGridGeo?.dispose();
    };
  }, [wiringGeometries]);

  if (!visibleLayers.layer_wiring) return null;

  const hourIdx = Math.max(0, Math.min(23, Math.floor(timeOfDayHours)));
  const currentHour = hourlyProfile24h[hourIdx] ?? hourlyProfile24h[12];

  const ratedPvW = Math.max(1, electricalSummary.installedPvWp);
  const dcBreakerOn = breakersClosed.dc_mcb_main;
  const acBreakerOn = breakersClosed.ac_mccb_main;
  const battBreakerOn = breakersClosed.battery_breaker;

  const pvPowerNorm = dcBreakerOn
    ? Math.min(1, Math.max(0, currentHour.pvGenerationW / ratedPvW))
    : 0;

  const loadPowerNorm = acBreakerOn
    ? Math.min(
        1,
        Math.max(
          0.08,
          currentHour.loadDemandW /
            Math.max(500, electricalSummary.loadSummary.peakLoadW),
        ),
      )
    : 0;

  const battPowerNorm =
    battBreakerOn && hasBattery
      ? Math.min(1, Math.abs(currentHour.batteryPowerW) / Math.max(500, ratedPvW * 0.5))
      : 0;
  // Arah aliran baterai: positif = mengisi ke baterai, negatif = menyuplai ke inverter
  const battDirection = currentHour.batteryPowerW >= 0 ? 1 : -1;

  const gridPowerNorm =
    topology !== 'OFF_GRID' && acBreakerOn
      ? Math.min(1, Math.abs(currentHour.gridPowerW) / Math.max(500, ratedPvW * 0.6))
      : 0;
  const gridDirection = currentHour.gridPowerW >= 0 ? 1 : -1;

  const hasCriticalDcError = validationIssues.some(
    (issue) =>
      issue.severity === 'CRITICAL' &&
      (issue.code === 'ERR_OVERVOLTAGE' || issue.code === 'ERR_OVERCURRENT'),
  );
  const hasCriticalAcError = validationIssues.some(
    (issue) =>
      issue.severity === 'CRITICAL' && issue.code === 'ERR_INVERTER_OVERLOAD',
  );

  return (
    <group name="Layer_Power_Cables_GLSL">
      {/* 1. Pipa Conduit Fisik (Conduit Atap/Trench, Down-Conduit, Conduit AC PVC Abu-abu/Putih - 1 draw call) */}
      {wiringGeometries.conduitGeo && (
        <mesh
          name="Conduit_PVC_Pipes_Merged"
          geometry={wiringGeometries.conduitGeo}
          receiveShadow
          onClick={(e) => {
            e.stopPropagation();
            setSelectedComponent3D('ac_mccb');
          }}
        >
          <meshStandardMaterial color="#d4d4d8" metalness={0.28} roughness={0.44} />
        </mesh>
      )}

      {/* 2. Klem Pipa Conduit (Saddle Clips), Collar Gland & Wall-Entry Box (1 draw call) */}
      {wiringGeometries.clampsGeo && (
        <mesh
          name="Conduit_Clamps_And_Glands_Merged"
          geometry={wiringGeometries.clampsGeo}
        >
          <meshStandardMaterial color="#3f3f46" metalness={0.62} roughness={0.38} />
        </mesh>
      )}

      {/* 3. Kabel DC PV Merah (+) + Aliran Daya Amber (Array -> MC4+ Combiner -> SCC -> PV1+ Inverter - 1 draw call) */}
      <MergedShaderCable
        name="DC_PV_Cable_Red_Pos_GLSL"
        geometry={wiringGeometries.pvRedGeo}
        baseColor="#b91c1c"
        pulseColor="#F59E0B"
        powerNormalized={pvPowerNorm}
        isError={hasCriticalDcError}
        componentId="mc4_connector"
        onSelect={setSelectedComponent3D}
      />

      {/* 4. Kabel DC PV Hitam (-) + Aliran Daya Amber (Array -> MC4- Combiner -> SCC -> PV1- Inverter - 1 draw call) */}
      <MergedShaderCable
        name="DC_PV_Cable_Black_Neg_GLSL"
        geometry={wiringGeometries.pvBlackGeo}
        baseColor="#18181b"
        pulseColor="#F59E0B"
        powerNormalized={pvPowerNorm}
        isError={hasCriticalDcError}
        componentId="dc_mcb"
        onSelect={setSelectedComponent3D}
      />

      {/* 5. Kotak DC Breaker Baterai & Kabel DC Baterai Tebal Merah (+) / Hitam (-) (khusus Hybrid/Off-Grid) */}
      {hasBattery && (
        <>
          <BatteryDcBreakerBox
            position={wiringGeometries.battBreakerWorldPos}
            yawRad={layout.bosYawRad}
            isClosed={battBreakerOn}
            onToggle={() => toggleBreaker('battery_breaker')}
            onSelect={() => setSelectedComponent3D('battery_lifepo4')}
          />
          <MergedShaderCable
            name="DC_Battery_Cable_Red_Pos_GLSL"
            geometry={wiringGeometries.battRedGeo}
            baseColor="#dc2626"
            pulseColor="#10B981"
            powerNormalized={battPowerNorm}
            direction={battDirection}
            isError={false}
            componentId="battery_lifepo4"
            onSelect={setSelectedComponent3D}
          />
          <MergedShaderCable
            name="DC_Battery_Cable_Black_Neg_GLSL"
            geometry={wiringGeometries.battBlackGeo}
            baseColor="#18181b"
            pulseColor="#10B981"
            powerNormalized={battPowerNorm}
            direction={battDirection}
            isError={false}
            componentId="battery_lifepo4"
            onSelect={setSelectedComponent3D}
          />
        </>
      )}

      {/* 6. Jalur Aliran Daya AC (Inverter -> AC MCCB -> Panel Beban Gedung/Rumah - 1 draw call) */}
      <MergedShaderCable
        name="AC_Load_Flow_GLSL"
        geometry={wiringGeometries.acLoadGeo}
        baseColor="#0e7490"
        pulseColor="#06B6D4"
        powerNormalized={loadPowerNorm}
        isError={hasCriticalAcError}
        componentId="ac_mccb"
        onSelect={setSelectedComponent3D}
      />

      {/* 7. Jalur Aliran Daya Grid PLN (AC MCCB -> kWh Exim PLN -> Jaringan/Trafo 20 kV - 1 draw call) */}
      {topology !== 'OFF_GRID' && (
        <MergedShaderCable
          name="AC_Grid_Flow_GLSL"
          geometry={wiringGeometries.acGridGeo}
          baseColor="#5b21b6"
          pulseColor="#8B5CF6"
          powerNormalized={gridPowerNorm}
          direction={gridDirection}
          isError={hasCriticalAcError}
          componentId="kwh_exim"
          onSelect={setSelectedComponent3D}
        />
      )}
    </group>
  );
}
