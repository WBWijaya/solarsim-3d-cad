import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { resolvePvModule, useSolarStore } from '@/store/useSolarStore';
import type { RoofType } from '@/types/solar';
import { getSolarCellTexture, setMaxTextureAnisotropy } from '../textures';
import { getComponentFocusPose, getScenarioLayout } from '../sceneLayout';
import {
  createAluminumRailGeometry,
  createBallastGeometry,
  createEndClampGeometry,
  createGroundFoundationPedestalGeometry,
  createGroundPileGeometry,
  createLFeetGeometry,
  createMidClampGeometry,
  createPvHollowFrameGeometry,
  createSeamClampGeometry,
  createTileHookGeometry,
} from './mountingGeometries';

const MID_CLAMP_GAP_M = 0.02;
const ROW_GAP_M = 0.3;
const RAIL_OVERHANG_M = 0.05;
const DEG2RAD = Math.PI / 180;

function getAnchorComponentId(roofType: RoofType): string {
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
 * Spesimen 1:1 komponen anchor edukasi (L-Feet / Tile Hook / Seam Clamp / Ballast / Ground Pile)
 * yang tampil persis di ujung rel depan hanya saat pengguna mengklik jenis anchor yang berbeda dari tipe atap aktif.
 */
function AnchorInspectionSpecimen({
  anchorType,
  localPos,
  onSelect,
}: {
  anchorType: 'l_feet' | 'tile_hook' | 'seam_clamp' | 'ballast_mount' | 'ground_pile';
  localPos: [number, number, number];
  onSelect: (id: string) => void;
}) {
  const geo = useMemo(() => {
    switch (anchorType) {
      case 'tile_hook':
        return createTileHookGeometry();
      case 'seam_clamp':
        return createSeamClampGeometry();
      case 'ballast_mount':
        return createBallastGeometry();
      case 'ground_pile': {
        const g = createGroundPileGeometry();
        g.scale(1, 1, 0.72);
        g.translate(0, 0, 0.35 + 0.36);
        return g;
      }
      case 'l_feet':
      default:
        return createLFeetGeometry();
    }
  }, [anchorType]);

  const groundPedestalGeo = useMemo(
    () => (anchorType === 'ground_pile' ? createGroundFoundationPedestalGeometry() : null),
    [anchorType],
  );

  useEffect(() => {
    return () => {
      geo.dispose();
      groundPedestalGeo?.dispose();
    };
  }, [geo, groundPedestalGeo]);

  const isConcrete = anchorType === 'ballast_mount';

  return (
    <group
      name={`Inspection_Specimen_${anchorType}`}
      position={localPos}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(anchorType);
      }}
    >
      <mesh geometry={geo} castShadow receiveShadow>
        <meshStandardMaterial
          color={isConcrete ? '#a1a1aa' : '#d4d4d8'}
          metalness={isConcrete ? 0.1 : 0.86}
          roughness={isConcrete ? 0.85 : 0.24}
        />
      </mesh>
      {anchorType === 'ground_pile' && groundPedestalGeo && (
        <mesh geometry={groundPedestalGeo} castShadow receiveShadow>
          <meshStandardMaterial
            color="#ffffff"
            vertexColors
            roughness={0.74}
            metalness={0.24}
          />
        </mesh>
      )}
    </group>
  );
}

export function PVArrayInstanced() {
  const scenarioId = useSolarStore((s) => s.scenarioId);
  const roofType = useSolarStore((s) => s.roofType);
  const pvTiltDeg = useSolarStore((s) => s.pvTiltDeg);
  const roofAzimuthDeg = useSolarStore((s) => s.roofAzimuthDeg);
  const trackerEnabled = useSolarStore((s) => s.trackerEnabled);
  const timeOfDayHours = useSolarStore((s) => s.timeOfDayHours);
  const selectedPvId = useSolarStore((s) => s.selectedPvId);
  const electricalSummary = useSolarStore((s) => s.electricalSummary);
  const visibleLayers = useSolarStore((s) => s.visibleLayers);
  const explodedTargets = useSolarStore((s) => s.explodedTargets);
  const validationIssues = useSolarStore((s) => s.validationIssues);
  const selectedComponent3D = useSolarStore((s) => s.selectedComponent3D);
  const setSelectedComponent3D = useSolarStore((s) => s.setSelectedComponent3D);
  const showXrayPv = useSolarStore((s) =>
    Boolean((s as { showXrayPv?: boolean }).showXrayPv),
  );

  const pvSpec = useMemo(() => resolvePvModule(selectedPvId), [selectedPvId]);
  const layout = useMemo(() => getScenarioLayout(scenarioId), [scenarioId]);

  const mounting = electricalSummary.mounting;
  const rows = mounting.rows;
  const cols = mounting.cols;
  const totalPanels = rows * cols;
  const isExploded = Boolean(explodedTargets.l_feet_1);
  const isGroundMount = roofType === 'GROUND_MOUNT';
  const isFlatConcrete = roofType === 'FLAT_CONCRETE';
  const isTrackerActive = isGroundMount && scenarioId === 'SCEN_UTILITY' && trackerEnabled;

  // Cek apakah user sedang menginspeksi tipe anchor edukasi yang berbeda dari roofType saat ini
  const specimenPose = useMemo(() => {
    if (!selectedComponent3D) return null;
    const pose = getComponentFocusPose({
      componentId: selectedComponent3D,
      scenarioId,
      roofType,
      pvTiltDeg,
      roofAzimuthDeg,
      mounting,
      pvSpec,
      isMountingExploded: isExploded,
    });
    if (pose?.isRoofAnchorSpecimen && pose.specimenAnchorType && pose.specimenLocalPos) {
      return {
        anchorType: pose.specimenAnchorType,
        localPos: pose.specimenLocalPos,
      };
    }
    return null;
  }, [
    selectedComponent3D,
    scenarioId,
    roofType,
    pvTiltDeg,
    roofAzimuthDeg,
    mounting,
    pvSpec,
    isExploded,
  ]);

  const hasPvWarning = validationIssues.some(
    (issue) =>
      issue.componentId === 'pv_module' ||
      issue.code === 'ERR_OVERVOLTAGE' ||
      issue.code === 'ERR_OVERCURRENT',
  );

  const pvCellsRef = useRef<THREE.InstancedMesh | null>(null);
  const pvFramesRef = useRef<THREE.InstancedMesh | null>(null);
  const railsRef = useRef<THREE.InstancedMesh | null>(null);
  const anchorsRef = useRef<THREE.InstancedMesh | null>(null);
  const pedestalsRef = useRef<THREE.InstancedMesh | null>(null);
  const tiltLegsRef = useRef<THREE.InstancedMesh | null>(null);
  const midClampsRef = useRef<THREE.InstancedMesh | null>(null);
  const endClampsRef = useRef<THREE.InstancedMesh | null>(null);

  const currentTrackerAngleRef = useRef(0);
  const lastUpdatedTrackerAngleRef = useRef(NaN);

  const panelW = pvSpec.dimensionsM.width;
  const panelL = pvSpec.dimensionsM.length;
  const panelT = pvSpec.dimensionsM.thickness;
  const railLengthM = mounting.railLengthM;

  const { gl } = useThree();
  const isBifacial = pvSpec.cellType.includes('Bifacial');
  const cellTexture = useMemo(() => {
    setMaxTextureAnisotropy(gl.capabilities.getMaxAnisotropy());
    return getSolarCellTexture(isBifacial);
  }, [isBifacial, gl]);

  // Geometri CAD prosedural detail per tipe komponen (masing-masing 1 BufferGeometry -> 1 draw call InstancedMesh)
  const geometries = useMemo(() => {
    // Bidang kaca sel PV tunggal (2 segitiga/panel, terpisah bersih di depan bingkai berlubang -> 0% z-fighting & lebih cepat)
    const pvCellGeo = new THREE.PlaneGeometry(panelW - 0.036, panelL - 0.036);
    // Bingkai aluminium berlubang nyata + Junction Box IP68 (backsheet disembunyikan saat Mode X-Ray agar rail/kabel di bawah terlihat)
    const pvFrameGeo = createPvHollowFrameGeometry(panelW, panelL, panelT, !showXrayPv);
    const railGeo = createAluminumRailGeometry(railLengthM);

    let anchorGeo: THREE.BufferGeometry;
    if (roofType === 'GROUND_MOUNT') {
      anchorGeo = createGroundPileGeometry();
    } else if (roofType === 'FLAT_CONCRETE') {
      anchorGeo = createBallastGeometry();
    } else if (roofType === 'PITCHED_TILE') {
      anchorGeo = createTileHookGeometry();
    } else if (roofType === 'STANDING_SEAM') {
      anchorGeo = createSeamClampGeometry();
    } else {
      anchorGeo = createLFeetGeometry();
    }

    // Pondasi beton Ground-Mount proporsional BPVP (>= 42x42 cm) + pelat dasar baja + 4 baut angkur M16
    const pedestalGeo = createGroundFoundationPedestalGeometry();
    const tiltLegGeo = new THREE.BoxGeometry(0.036, 0.036, 1.0);
    const midClampGeo = createMidClampGeometry();
    const endClampGeo = createEndClampGeometry();

    return {
      pvCellGeo,
      pvFrameGeo,
      railGeo,
      anchorGeo,
      pedestalGeo,
      tiltLegGeo,
      midClampGeo,
      endClampGeo,
    };
  }, [panelW, panelL, panelT, railLengthM, roofType, showXrayPv]);

  useEffect(() => {
    return () => {
      geometries.pvCellGeo.dispose();
      geometries.pvFrameGeo.dispose();
      geometries.railGeo.dispose();
      geometries.anchorGeo.dispose();
      geometries.pedestalGeo.dispose();
      geometries.tiltLegGeo.dispose();
      geometries.midClampGeo.dispose();
      geometries.endClampGeo.dispose();
    };
  }, [geometries]);

  const materials = useMemo(() => {
    const pvCellMat = new THREE.MeshPhysicalMaterial({
      map: cellTexture,
      roughness: 0.28,
      metalness: 0.08,
      clearcoat: 0.36,
      clearcoatRoughness: 0.26,
      reflectivity: 0.45,
      envMapIntensity: 0.65,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const pvFrameMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      metalness: 0.72,
      roughness: 0.34,
    });
    const railMat = new THREE.MeshStandardMaterial({
      color: '#e4e4e7',
      metalness: 0.88,
      roughness: 0.24,
    });
    const anchorColor =
      roofType === 'FLAT_CONCRETE'
        ? '#a1a1aa'
        : roofType === 'GROUND_MOUNT'
          ? '#71717a'
          : '#d4d4d8';
    const anchorMat = new THREE.MeshStandardMaterial({
      color: anchorColor,
      metalness: roofType === 'FLAT_CONCRETE' ? 0.08 : 0.85,
      roughness: roofType === 'FLAT_CONCRETE' ? 0.88 : 0.25,
    });
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      vertexColors: true,
      metalness: 0.24,
      roughness: 0.74,
    });
    const tiltLegMat = new THREE.MeshStandardMaterial({
      color: '#a1a1aa',
      metalness: 0.85,
      roughness: 0.26,
    });
    const clampMat = new THREE.MeshStandardMaterial({
      color: '#18181b',
      metalness: 0.72,
      roughness: 0.34,
    });
    return {
      pvCellMat,
      pvFrameMat,
      railMat,
      anchorMat,
      pedestalMat,
      tiltLegMat,
      clampMat,
    };
  }, [cellTexture, roofType]);

  useEffect(() => {
    const mat = materials.pvCellMat;
    if (showXrayPv) {
      mat.transparent = true;
      mat.opacity = 0.28;
      mat.depthWrite = false;
    } else {
      mat.transparent = false;
      mat.opacity = 1.0;
      mat.depthWrite = true;
    }
    mat.needsUpdate = true;
  }, [materials, showXrayPv]);

  useEffect(() => {
    return () => {
      materials.pvCellMat.dispose();
      materials.pvFrameMat.dispose();
      materials.railMat.dispose();
      materials.anchorMat.dispose();
      materials.pedestalMat.dispose();
      materials.tiltLegMat.dispose();
      materials.clampMat.dispose();
    };
  }, [materials]);

  const panelCount = Math.min(totalPanels, 2500);
  const railCount = Math.min(rows * 2, 400);
  const anchorCount = Math.min(mounting.anchorPoints.length, 6000);
  const pedestalCount = isGroundMount ? anchorCount : 0;
  const showRoofTiltLegs = !isGroundMount && pvTiltDeg > 0.5;
  const tiltLegCount = showRoofTiltLegs
    ? Math.min(
        mounting.anchorPoints.filter((p) => p.railIndex === 0).length * 2,
        6000,
      )
    : 0;
  const midClampCount = Math.min(Math.max(0, 2 * rows * (cols - 1)), 5000);
  const endClampCount = Math.min(4 * rows, 800);

  const pvTiltRad = Math.max(0, Math.min(30, pvTiltDeg)) * DEG2RAD;

  const updateAllMatrices = useCallback(
    (trackerRollRad: number) => {
      const dummy = new THREE.Object3D();
      const rowLengthM = cols * panelW + (cols - 1) * MID_CLAMP_GAP_M;
      const rowPitchY = panelL + ROW_GAP_M;
      const totalArrayHeightM = rows * panelL + (rows - 1) * ROW_GAP_M;
      const railOffsetY = panelL * 0.25;
      const railSpanY = railOffsetY * 2;
      const railH = 0.044;

      const explodeLiftRail = isExploded ? 0.12 : 0;
      const explodeLiftPanel = isExploded ? 0.28 : 0;

      // Tinggi puncak anchor tepat menyentuh dasar rel (0.0m celah)
      const anchorTopZ = isGroundMount ? 1.05 : isFlatConcrete ? 0.16 : 0.082;
      const baseRailCenterZ = anchorTopZ + railH / 2;
      const baseRailTopZ = anchorTopZ + railH;

      const effectiveTiltRad = isTrackerActive ? 0 : pvTiltRad;
      const cosT = Math.cos(effectiveTiltRad);
      const sinT = Math.sin(effectiveTiltRad);

      // 1. Anchors (L-Feet / Tile Hook / Seam Clamp / Ballast / Ground Pile) + Pedestal Beton
      if (anchorsRef.current) {
        let aIdx = 0;
        let pIdx = 0;

        for (let i = 0; i < mounting.anchorPoints.length && aIdx < anchorCount; i++) {
          const pt = mounting.anchorPoints[i];
          const rowCenterY = totalArrayHeightM / 2 - panelL / 2 - pt.row * rowPitchY;
          const yFrontRail = rowCenterY - railOffsetY;

          if (isGroundMount) {
            let targetY = pt.yLocalM;
            let pileHeight = 1.05;

            if (isTrackerActive) {
              targetY = pt.railIndex === 0 ? rowCenterY + 0.18 : rowCenterY - 0.18;
              pileHeight = 1.38;
            } else if (pt.railIndex === 0) {
              targetY = yFrontRail + railSpanY * cosT;
              pileHeight = anchorTopZ + railSpanY * sinT;
            } else {
              targetY = yFrontRail;
              pileHeight = anchorTopZ;
            }

            // Tiang H-Beam duduk persis di atas pelat dasar baja pondasi beton (z = 0.35m) hingga dasar rel
            const pileBaseZ = 0.35;
            const steelLen = Math.max(0.25, pileHeight - pileBaseZ);
            dummy.position.set(pt.xLocalM, targetY, pileBaseZ + steelLen / 2);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, steelLen);
            dummy.updateMatrix();
            anchorsRef.current.setMatrixAt(aIdx, dummy.matrix);
            aIdx++;

            if (pedestalsRef.current && pIdx < pedestalCount) {
              // Origin geometri pondasi beton + base plate + 4 baut angkur tepat di permukaan tanah z = 0
              dummy.position.set(pt.xLocalM, targetY, 0);
              dummy.rotation.set(0, 0, 0);
              dummy.scale.set(1, 1, 1);
              dummy.updateMatrix();
              pedestalsRef.current.setMatrixAt(pIdx, dummy.matrix);
              pIdx++;
            }
          } else {
            // Geometri L-Feet, Tile Hook, Seam Clamp & Ballast memiliki origin di alas z = 0
            dummy.position.set(pt.xLocalM, pt.yLocalM, 0);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            anchorsRef.current.setMatrixAt(aIdx, dummy.matrix);
            aIdx++;
          }
        }

        anchorsRef.current.count = aIdx;
        anchorsRef.current.instanceMatrix.needsUpdate = true;
        if (pedestalsRef.current) {
          pedestalsRef.current.count = pIdx;
          pedestalsRef.current.instanceMatrix.needsUpdate = true;
        }
      }

      // 2. Adjustable Tilt-Leg Brackets
      if (tiltLegsRef.current && showRoofTiltLegs) {
        let tIdx = 0;
        const pStart = new THREE.Vector3();
        const pEnd = new THREE.Vector3();
        const dir = new THREE.Vector3();
        const zAxis = new THREE.Vector3(0, 0, 1);
        const quat = new THREE.Quaternion();

        for (let i = 0; i < mounting.anchorPoints.length && tIdx < tiltLegCount; i++) {
          const pt = mounting.anchorPoints[i];
          if (pt.railIndex !== 0) continue;

          const rowCenterY = totalArrayHeightM / 2 - panelL / 2 - pt.row * rowPitchY;
          const yFront = rowCenterY - railOffsetY;
          const yRearRail = rowCenterY + railOffsetY;
          const zRailTop = baseRailTopZ + explodeLiftRail;

          const yRearPanel = yFront + railSpanY * cosT;
          const zRearPanel = zRailTop + railSpanY * sinT + explodeLiftPanel * 0.5;

          pStart.set(pt.xLocalM, yRearRail, zRailTop);
          pEnd.set(pt.xLocalM, yRearPanel, zRearPanel);
          dir.subVectors(pEnd, pStart);
          const legLen = Math.max(0.04, dir.length());
          dir.normalize();
          quat.setFromUnitVectors(zAxis, dir);

          dummy.position.addVectors(pStart, pEnd).multiplyScalar(0.5);
          dummy.quaternion.copy(quat);
          dummy.scale.set(1, 1, legLen);
          dummy.updateMatrix();
          tiltLegsRef.current.setMatrixAt(tIdx, dummy.matrix);
          tIdx++;

          if (tIdx < tiltLegCount) {
            pStart.set(pt.xLocalM, yFront, zRailTop);
            pEnd.set(pt.xLocalM, yRearPanel, zRearPanel);
            dir.subVectors(pEnd, pStart);
            const diagLen = Math.max(0.05, dir.length());
            dir.normalize();
            quat.setFromUnitVectors(zAxis, dir);

            dummy.position.addVectors(pStart, pEnd).multiplyScalar(0.5);
            dummy.quaternion.copy(quat);
            dummy.scale.set(0.75, 0.75, diagLen);
            dummy.updateMatrix();
            tiltLegsRef.current.setMatrixAt(tIdx, dummy.matrix);
            tIdx++;
          }
        }
        tiltLegsRef.current.count = tIdx;
        tiltLegsRef.current.instanceMatrix.needsUpdate = true;
      }

      // 3. Aluminum Rails 40x40 T-Slot / Ground Purlins
      if (railsRef.current) {
        let rIdx = 0;
        for (let r = 0; r < rows && rIdx < railCount; r++) {
          const rowCenterY = totalArrayHeightM / 2 - panelL / 2 - r * rowPitchY;
          const yFront = rowCenterY - railOffsetY;
          const yBack = rowCenterY + railOffsetY;

          if (isGroundMount && isTrackerActive) {
            const pivotZ = 1.4;
            for (const offset of [railOffsetY, -railOffsetY]) {
              if (rIdx >= railCount) break;
              const yPos = rowCenterY + offset * Math.cos(trackerRollRad);
              const zPos = pivotZ + offset * Math.sin(trackerRollRad);
              dummy.position.set(0, yPos, zPos + explodeLiftRail);
              dummy.rotation.set(trackerRollRad, 0, 0);
              dummy.scale.set(1, 1, 1);
              dummy.updateMatrix();
              railsRef.current.setMatrixAt(rIdx, dummy.matrix);
              rIdx++;
            }
          } else if (isGroundMount) {
            const yBackActual = yFront + railSpanY * cosT;
            const zBackActual = baseRailCenterZ + railSpanY * sinT;

            dummy.position.set(0, yBackActual, zBackActual + explodeLiftRail);
            dummy.rotation.set(effectiveTiltRad, 0, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            railsRef.current.setMatrixAt(rIdx++, dummy.matrix);

            if (rIdx < railCount) {
              dummy.position.set(0, yFront, baseRailCenterZ + explodeLiftRail);
              dummy.rotation.set(effectiveTiltRad, 0, 0);
              dummy.scale.set(1, 1, 1);
              dummy.updateMatrix();
              railsRef.current.setMatrixAt(rIdx++, dummy.matrix);
            }
          } else {
            for (const yRail of [yBack, yFront]) {
              if (rIdx >= railCount) break;
              dummy.position.set(0, yRail, baseRailCenterZ + explodeLiftRail);
              dummy.rotation.set(0, 0, 0);
              dummy.scale.set(1, 1, 1);
              dummy.updateMatrix();
              railsRef.current.setMatrixAt(rIdx, dummy.matrix);
              rIdx++;
            }
          }
        }
        railsRef.current.count = rIdx;
        railsRef.current.instanceMatrix.needsUpdate = true;
      }

      const computeRowPanelPose = (r: number) => {
        const rowCenterY = totalArrayHeightM / 2 - panelL / 2 - r * rowPitchY;
        if (isGroundMount && isTrackerActive) {
          const pivotZ = 1.425 + panelT / 2 + explodeLiftPanel;
          return {
            centerY: rowCenterY,
            centerZ: pivotZ,
            tiltX: trackerRollRad,
            railClampOffsets: [railOffsetY, -railOffsetY] as [number, number],
            clampPivotY: rowCenterY,
            clampPivotZ: 1.425 + panelT * 0.55 + explodeLiftPanel * 0.85,
          };
        }

        const yFront = rowCenterY - railOffsetY;
        const zPivot = baseRailTopZ + explodeLiftPanel;
        const centerY = yFront + railOffsetY * cosT - (panelT / 2) * sinT;
        const centerZ = zPivot + railOffsetY * sinT + (panelT / 2) * cosT;
        return {
          centerY,
          centerZ,
          tiltX: effectiveTiltRad,
          railClampOffsets: [0, railSpanY] as [number, number],
          clampPivotY: yFront,
          clampPivotZ: zPivot + panelT * 0.5,
        };
      };

      // 4. PV Panels & Frames
      if (pvCellsRef.current && pvFramesRef.current) {
        let idx = 0;
        for (let r = 0; r < rows && idx < panelCount; r++) {
          const pose = computeRowPanelPose(r);
          const cosP = Math.cos(pose.tiltX);
          const sinP = Math.sin(pose.tiltX);

          for (let c = 0; c < cols && idx < panelCount; c++) {
            const x = -rowLengthM / 2 + panelW / 2 + c * (panelW + MID_CLAMP_GAP_M);

            dummy.position.set(x, pose.centerY, pose.centerZ);
            dummy.rotation.set(pose.tiltX, 0, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            pvFramesRef.current.setMatrixAt(idx, dummy.matrix);

            // Bidang kaca sel PV duduk persis di bibir atas bingkai berlubang (+panelT/2 - 0.002),
            // berjarak > 22mm dari backsheet belakang sehingga 100% bebas z-fighting di segala jarak zoom!
            const cellSurfaceOffset = panelT / 2 - 0.002;
            dummy.position.set(
              x,
              pose.centerY - cellSurfaceOffset * sinP,
              pose.centerZ + cellSurfaceOffset * cosP,
            );
            dummy.updateMatrix();
            pvCellsRef.current.setMatrixAt(idx, dummy.matrix);
            idx++;
          }
        }
        pvFramesRef.current.count = idx;
        pvCellsRef.current.count = idx;
        pvFramesRef.current.instanceMatrix.needsUpdate = true;
        pvCellsRef.current.instanceMatrix.needsUpdate = true;
      }

      // 5. Mid Clamps (T-Shape + M8 Bolt)
      if (midClampsRef.current) {
        let idx = 0;
        for (let r = 0; r < rows && idx < midClampCount; r++) {
          const pose = computeRowPanelPose(r);
          const cosP = Math.cos(pose.tiltX);
          const sinP = Math.sin(pose.tiltX);

          for (const dAlong of pose.railClampOffsets) {
            const cy = pose.clampPivotY + dAlong * cosP;
            const cz = pose.clampPivotZ + dAlong * sinP;
            for (let c = 0; c < cols - 1 && idx < midClampCount; c++) {
              const x =
                -rowLengthM / 2 +
                (c + 1) * panelW +
                c * MID_CLAMP_GAP_M +
                MID_CLAMP_GAP_M / 2;
              dummy.position.set(x, cy, cz);
              dummy.rotation.set(pose.tiltX, 0, 0);
              dummy.scale.set(1, 1, 1);
              dummy.updateMatrix();
              midClampsRef.current.setMatrixAt(idx, dummy.matrix);
              idx++;
            }
          }
        }
        midClampsRef.current.count = idx;
        midClampsRef.current.instanceMatrix.needsUpdate = true;
      }

      // 6. End Clamps (Z-Shape + M8 Bolt, menghadap ke tepi panel kiri & kanan)
      if (endClampsRef.current) {
        let idx = 0;
        const halfRowWithClamp = rowLengthM / 2 + RAIL_OVERHANG_M * 0.42;
        for (let r = 0; r < rows && idx < endClampCount; r++) {
          const pose = computeRowPanelPose(r);
          const cosP = Math.cos(pose.tiltX);
          const sinP = Math.sin(pose.tiltX);

          for (const dAlong of pose.railClampOffsets) {
            const cy = pose.clampPivotY + dAlong * cosP;
            const cz = pose.clampPivotZ + dAlong * sinP;
            for (const side of [-1, 1]) {
              if (idx >= endClampCount) break;
              dummy.position.set(side * halfRowWithClamp, cy, cz);
              dummy.rotation.set(pose.tiltX, 0, side === 1 ? 0 : Math.PI);
              dummy.scale.set(1, 1, 1);
              dummy.updateMatrix();
              endClampsRef.current.setMatrixAt(idx, dummy.matrix);
              idx++;
            }
          }
        }
        endClampsRef.current.count = idx;
        endClampsRef.current.instanceMatrix.needsUpdate = true;
      }
    },
    [
      rows,
      cols,
      panelW,
      panelL,
      panelT,
      panelCount,
      railCount,
      anchorCount,
      pedestalCount,
      tiltLegCount,
      midClampCount,
      endClampCount,
      mounting.anchorPoints,
      isGroundMount,
      isFlatConcrete,
      isTrackerActive,
      showRoofTiltLegs,
      pvTiltRad,
      isExploded,
    ],
  );

  useLayoutEffect(() => {
    lastUpdatedTrackerAngleRef.current = currentTrackerAngleRef.current;
    updateAllMatrices(currentTrackerAngleRef.current);
  }, [updateAllMatrices, showXrayPv]);

  const arrayCenterVec = useMemo(
    () => new THREE.Vector3(...layout.arrayOrigin),
    [layout.arrayOrigin],
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);

    // Distance-adaptive specular damping: redam kilau/clearcoat saat kamera zoom-out jauh agar 0% sparkle/glare
    const camDist = state.camera.position.distanceTo(arrayCenterVec);
    const farFactor = THREE.MathUtils.clamp((camDist - 8) / 36, 0, 1);
    materials.pvCellMat.roughness = THREE.MathUtils.lerp(0.26, 0.56, farFactor);
    materials.pvCellMat.clearcoat = THREE.MathUtils.lerp(0.4, 0.06, farFactor);
    materials.pvCellMat.clearcoatRoughness = THREE.MathUtils.lerp(0.24, 0.58, farFactor);
    materials.pvCellMat.envMapIntensity = THREE.MathUtils.lerp(0.68, 0.3, farFactor);

    if (isTrackerActive) {
      const hourNorm = Math.max(-1, Math.min(1, (12 - timeOfDayHours) / 6));
      const targetAngle = hourNorm * (36 * DEG2RAD);
      currentTrackerAngleRef.current = THREE.MathUtils.damp(
        currentTrackerAngleRef.current,
        targetAngle,
        5,
        dt,
      );
      if (
        Math.abs(currentTrackerAngleRef.current - lastUpdatedTrackerAngleRef.current) >
        0.0015
      ) {
        lastUpdatedTrackerAngleRef.current = currentTrackerAngleRef.current;
        updateAllMatrices(currentTrackerAngleRef.current);
      }
    }

    if (hasPvWarning) {
      const pulse = 0.28 + 0.22 * Math.sin(state.clock.elapsedTime * 7);
      materials.pvFrameMat.emissive.setRGB(pulse, 0.03, 0.02);
    } else {
      materials.pvFrameMat.emissive.setRGB(0, 0, 0);
    }
  });

  const anchorComponentId = getAnchorComponentId(roofType);
  const azimuthYaw = (roofAzimuthDeg * Math.PI) / 180;

  return (
    <group
      name="Root_PV_Array_Assembly"
      position={layout.arrayOrigin}
      rotation={[0, azimuthYaw, 0]}
    >
      <group rotation={[-Math.PI / 2 + layout.roofSlopeRad, 0, 0]}>
        {/* Lapisan 1: Anchor (L-Feet / Tile Hook / Seam Clamp / Ballast / Ground Pile + Pedestal Beton) */}
        {visibleLayers.layer_anchoring && anchorCount > 0 && (
          <group name="Layer_Anchoring_And_Foundations">
            <instancedMesh
              key={`anchors-${anchorCount}-${roofType}`}
              ref={anchorsRef}
              name="Instanced_Anchors"
              args={[geometries.anchorGeo, materials.anchorMat, anchorCount]}
              castShadow
              receiveShadow
              onClick={(e) => {
                e.stopPropagation();
                setSelectedComponent3D(anchorComponentId);
              }}
            />
            {isGroundMount && pedestalCount > 0 && (
              <instancedMesh
                key={`pedestals-${pedestalCount}`}
                ref={pedestalsRef}
                name="Instanced_Concrete_Pedestals"
                args={[geometries.pedestalGeo, materials.pedestalMat, pedestalCount]}
                castShadow
                receiveShadow
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedComponent3D('ground_pile');
                }}
              />
            )}
          </group>
        )}

        {/* Spesimen 1:1 Edukasi bila pengguna mengklik tipe anchor berbeda dari atap aktif */}
        {specimenPose && (
          <AnchorInspectionSpecimen
            anchorType={specimenPose.anchorType}
            localPos={specimenPose.localPos}
            onSelect={setSelectedComponent3D}
          />
        )}

        {/* Lapisan 2: Mounting Rails 40x40 T-Slot + Adjustable Tilt-Legs + Mid Clamps + End Clamps */}
        {visibleLayers.layer_rails && (
          <group name="Layer_Mounting_Rails_And_Clamps">
            {railCount > 0 && (
              <instancedMesh
                key={`rails-${railCount}-${railLengthM.toFixed(2)}`}
                ref={railsRef}
                name="Instanced_Aluminum_Rail_40x40"
                args={[geometries.railGeo, materials.railMat, railCount]}
                castShadow
                receiveShadow
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedComponent3D('aluminum_rail');
                }}
              />
            )}
            {showRoofTiltLegs && tiltLegCount > 0 && (
              <instancedMesh
                key={`tiltlegs-${tiltLegCount}`}
                ref={tiltLegsRef}
                name="Instanced_Adjustable_Tilt_Legs"
                args={[geometries.tiltLegGeo, materials.tiltLegMat, tiltLegCount]}
                castShadow
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedComponent3D('aluminum_rail');
                }}
              />
            )}
            {midClampCount > 0 && (
              <instancedMesh
                key={`midclamps-${midClampCount}`}
                ref={midClampsRef}
                name="Instanced_Mid_Clamps"
                args={[geometries.midClampGeo, materials.clampMat, midClampCount]}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedComponent3D('mid_clamp');
                }}
              />
            )}
            {endClampCount > 0 && (
              <instancedMesh
                key={`endclamps-${endClampCount}`}
                ref={endClampsRef}
                name="Instanced_End_Clamps"
                args={[geometries.endClampGeo, materials.clampMat, endClampCount]}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedComponent3D('end_clamp');
                }}
              />
            )}
          </group>
        )}

        {/* Lapisan 3: Modul PV (Anodized Frame + Half-Cut Solar Cells) */}
        {visibleLayers.layer_pv_modules && panelCount > 0 && (
          <group name="Layer_PV_Modules">
            <instancedMesh
              key={`pvframes-${panelCount}-${panelW.toFixed(2)}`}
              ref={pvFramesRef}
              name="Instanced_Anodized_Aluminum_Frame"
              args={[geometries.pvFrameGeo, materials.pvFrameMat, panelCount]}
              geometry={geometries.pvFrameGeo}
              castShadow={!showXrayPv}
              receiveShadow
              onClick={(e) => {
                e.stopPropagation();
                setSelectedComponent3D('pv_module');
              }}
            />
            <instancedMesh
              key={`pvcells-${panelCount}-${panelW.toFixed(2)}`}
              ref={pvCellsRef}
              name="Instanced_HalfCut_Solar_Cells"
              args={[geometries.pvCellGeo, materials.pvCellMat, panelCount]}
              castShadow={!showXrayPv}
              receiveShadow={!showXrayPv}
              renderOrder={showXrayPv ? 6 : 0}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedComponent3D('pv_module');
              }}
            />
          </group>
        )}
      </group>
    </group>
  );
}
