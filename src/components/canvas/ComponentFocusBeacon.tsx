import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { resolvePvModule, useSolarStore } from '@/store/useSolarStore';
import { getComponentFocusPose } from './sceneLayout';

function mergeSimpleParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = parts.map((raw) => {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    if (g.getAttribute('uv')) {
      g.deleteAttribute('uv');
    }
    raw.dispose();
    return g;
  });
  const merged = mergeGeometries(normalized, false);
  normalized.forEach((g) => g.dispose());
  return merged ?? new THREE.BoxGeometry(0.01, 0.01, 0.01);
}

/**
 * Penanda fokus Pin Panah CAD (Leader Line):
 * - Titik jangkar kecil tepat menempel pada koordinat 3D komponen (`focusPose.target`)
 * - Ujung panah kerucut (cone/arrow) mengarah presisi ke titik jangkar dengan animasi denyut lembut
 * - Garis penunjuk tipis bersiku (CAD leader line + shelf) keluar menuju ruang bebas
 * Render dengan depthTest=false agar terlihat jelas pada komponen kecil maupun tersembunyi
 * (Mid-Clamp, End-Clamp, L-Feet, MC4/Junction Box) dari berbagai sudut kamera.
 * 0 draw calls saat idle (tidak ada komponen yang dipilih).
 */
export function ComponentFocusBeacon() {
  const selectedComponent3D = useSolarStore((s) => s.selectedComponent3D);
  const scenarioId = useSolarStore((s) => s.scenarioId);
  const roofType = useSolarStore((s) => s.roofType);
  const pvTiltDeg = useSolarStore((s) => s.pvTiltDeg);
  const roofAzimuthDeg = useSolarStore((s) => s.roofAzimuthDeg);
  const selectedPvId = useSolarStore((s) => s.selectedPvId);
  const electricalSummary = useSolarStore((s) => s.electricalSummary);
  const explodedTargets = useSolarStore((s) => s.explodedTargets);

  const pvSpec = useMemo(() => resolvePvModule(selectedPvId), [selectedPvId]);

  const focusPose = useMemo(() => {
    if (!selectedComponent3D) return null;
    return getComponentFocusPose({
      componentId: selectedComponent3D,
      scenarioId,
      roofType,
      pvTiltDeg,
      roofAzimuthDeg,
      mounting: electricalSummary.mounting,
      pvSpec,
      isMountingExploded: Boolean(explodedTargets.l_feet_1),
    });
  }, [
    selectedComponent3D,
    scenarioId,
    roofType,
    pvTiltDeg,
    roofAzimuthDeg,
    electricalSummary.mounting,
    pvSpec,
    explodedTargets.l_feet_1,
  ]);

  const rootGroupRef = useRef<THREE.Group | null>(null);
  const arrowGroupRef = useRef<THREE.Group | null>(null);
  const haloMeshRef = useRef<THREE.Mesh | null>(null);

  // Hitung sumbu arah leader line menuju ruang bebas dan dimensi proporsional CAD
  const pinLayout = useMemo(() => {
    if (!focusPose) return null;

    const targetVec = new THREE.Vector3(...focusPose.target);
    const camVec = new THREE.Vector3(...focusPose.position);
    const toCam = camVec.clone().sub(targetVec);
    const baseCamDist = Math.max(0.45, toCam.length());
    if (toCam.lengthSq() > 1e-6) {
      toCam.normalize();
    } else {
      toCam.set(0, 1, 0);
    }

    const normalVec = new THREE.Vector3(...focusPose.normal);
    if (normalVec.lengthSq() > 1e-6) {
      normalVec.normalize();
    } else {
      normalVec.set(0, 1, 0);
    }

    const upVec = new THREE.Vector3(0, 1, 0);
    // Gabungkan arah normal komponen + arah kamera bebas halangan + sedikit bias atas agar menjulur ke ruang kosong
    const leaderDir = normalVec
      .clone()
      .multiplyScalar(0.52)
      .addScaledVector(toCam, 0.48)
      .addScaledVector(upVec, 0.38);
    if (leaderDir.lengthSq() < 1e-5) {
      leaderDir.set(0, 1, 0);
    } else {
      leaderDir.normalize();
    }

    // Sumbu lokal Y = leaderDir (menuju ruang bebas), sehingga ujung panah menunjuk ke -Y (koordinat komponen)
    const orientationQuat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      leaderDir,
    );

    // Tentukan arah bahu horizontal (shelf) di bidang kanan-atas lokal agar tidak menabrak komponen
    const localUp = new THREE.Vector3(0, 1, 0).applyQuaternion(orientationQuat);
    const camRight = new THREE.Vector3().crossVectors(upVec, toCam);
    if (camRight.lengthSq() < 1e-4) {
      camRight.set(1, 0, 0);
    } else {
      camRight.normalize();
    }
    const worldSide = camRight
      .clone()
      .addScaledVector(localUp, -camRight.dot(localUp));
    if (worldSide.lengthSq() < 1e-4) {
      worldSide.set(1, 0, 0);
    } else {
      worldSide.normalize();
    }
    const invQuat = orientationQuat.clone().invert();
    const localShelfDir = worldSide.clone().applyQuaternion(invQuat).normalize();

    const r = THREE.MathUtils.clamp(focusPose.beaconRadius, 0.075, 0.48);
    const dotRadius = THREE.MathUtils.clamp(r * 0.13, 0.011, 0.032);
    const arrowHeight = THREE.MathUtils.clamp(r * 0.52, 0.048, 0.145);
    const arrowRadius = arrowHeight * 0.34;
    const shaftLength = THREE.MathUtils.clamp(r * 1.95, 0.21, 0.62);
    const shaftRadius = THREE.MathUtils.clamp(r * 0.026, 0.0034, 0.0082);
    const shelfLength = shaftLength * 0.36;

    return {
      targetVec,
      baseCamDist,
      orientationQuat,
      localShelfDir,
      dotRadius,
      arrowHeight,
      arrowRadius,
      shaftLength,
      shaftRadius,
      shelfLength,
    };
  }, [focusPose]);

  // Bangun geometri tergabung untuk garis penunjuk tipis + siku horizontal CAD + ujung panah
  const geometries = useMemo(() => {
    if (!pinLayout) return null;
    const {
      dotRadius,
      arrowHeight,
      arrowRadius,
      shaftLength,
      shaftRadius,
      shelfLength,
      localShelfDir,
    } = pinLayout;

    // 1. Titik jangkar inti & halo (tepat di koordinat komponen [0,0,0])
    const anchorDotGeo = new THREE.SphereGeometry(dotRadius, 14, 14);
    const anchorHaloGeo = new THREE.SphereGeometry(dotRadius * 1.85, 16, 16);

    // 2. Kepala panah kerucut (ujung runcing mengarah ke -Y tepat menuju titik jangkar)
    const arrowTipOffset = dotRadius * 1.45;
    const arrowParts: THREE.BufferGeometry[] = [];
    const cone = new THREE.ConeGeometry(arrowRadius, arrowHeight, 16);
    // RotateX(PI) membalik puncak kerucut dari +Y menjadi -Y (menunjuk komponen)
    cone.rotateX(Math.PI);
    cone.translate(0, arrowTipOffset + arrowHeight * 0.5, 0);
    arrowParts.push(cone);
    const arrowGeo = mergeSimpleParts(arrowParts);

    // 3. Garis penunjuk tipis (batang utama keluar ke ruang bebas + siku horizontal CAD + titik akhir)
    const leaderParts: THREE.BufferGeometry[] = [];
    const shaftStart = arrowTipOffset + arrowHeight * 0.85;
    const shaftEnd = shaftStart + shaftLength;
    const shaftLenActual = Math.max(0.05, shaftEnd - shaftStart);

    const mainShaft = new THREE.CylinderGeometry(
      shaftRadius,
      shaftRadius,
      shaftLenActual,
      10,
    );
    mainShaft.translate(0, shaftStart + shaftLenActual * 0.5, 0);
    leaderParts.push(mainShaft);

    // Sendi siku halus di ujung luar batang penunjuk
    const elbowJoint = new THREE.SphereGeometry(shaftRadius * 1.45, 10, 10);
    elbowJoint.translate(0, shaftEnd, 0);
    leaderParts.push(elbowJoint);

    // Lengan siku CAD keluar menyamping di ruang bebas
    const shelfCylinder = new THREE.CylinderGeometry(
      shaftRadius * 0.92,
      shaftRadius * 0.92,
      shelfLength,
      10,
    );
    const shelfQuat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      localShelfDir,
    );
    const shelfMid = localShelfDir
      .clone()
      .multiplyScalar(shelfLength * 0.5)
      .add(new THREE.Vector3(0, shaftEnd, 0));
    shelfCylinder.applyMatrix4(
      new THREE.Matrix4().compose(shelfMid, shelfQuat, new THREE.Vector3(1, 1, 1)),
    );
    leaderParts.push(shelfCylinder);

    // Titik terminal di ujung lengan siku CAD
    const terminalPos = localShelfDir
      .clone()
      .multiplyScalar(shelfLength)
      .add(new THREE.Vector3(0, shaftEnd, 0));
    const terminalCap = new THREE.SphereGeometry(shaftRadius * 2.1, 10, 10);
    terminalCap.translate(terminalPos.x, terminalPos.y, terminalPos.z);
    leaderParts.push(terminalCap);

    const leaderGeo = mergeSimpleParts(leaderParts);

    return {
      anchorDotGeo,
      anchorHaloGeo,
      arrowGeo,
      leaderGeo,
    };
  }, [pinLayout]);

  const materials = useMemo(() => {
    const accentColor = focusPose?.beaconColor ?? '#D97706';
    const accentMat = new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.96,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    const haloMat = new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.34,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    const whiteMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.98,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    return { accentMat, haloMat, whiteMat };
  }, [focusPose?.beaconColor]);

  useEffect(() => {
    return () => {
      geometries?.anchorDotGeo.dispose();
      geometries?.anchorHaloGeo.dispose();
      geometries?.arrowGeo.dispose();
      geometries?.leaderGeo.dispose();
    };
  }, [geometries]);

  useEffect(() => {
    return () => {
      materials.accentMat.dispose();
      materials.haloMat.dispose();
      materials.whiteMat.dispose();
    };
  }, [materials]);

  useFrame((state, delta) => {
    if (!focusPose || !pinLayout) return;
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);

    // Kompensasi jarak kamera lembut agar pin CAD tetap terbaca saat zoom jauh maupun close-up makro
    if (rootGroupRef.current) {
      const camDist = state.camera.position.distanceTo(pinLayout.targetVec);
      const targetScale = THREE.MathUtils.clamp(
        camDist / pinLayout.baseCamDist,
        0.65,
        2.35,
      );
      const nextScale = THREE.MathUtils.damp(
        rootGroupRef.current.scale.x,
        targetScale,
        8,
        dt,
      );
      rootGroupRef.current.scale.setScalar(nextScale);
    }

    // Animasi denyut halus kepala panah maju-mundur menuju titik jangkar komponen
    const wave = 0.5 + 0.5 * Math.sin(t * 4.5);
    if (arrowGroupRef.current) {
      arrowGroupRef.current.position.y = wave * pinLayout.arrowHeight * 0.28;
    }

    // Denyut halus halo jangkar
    if (haloMeshRef.current) {
      haloMeshRef.current.scale.setScalar(0.92 + 0.34 * wave);
    }
    materials.haloMat.opacity = 0.22 + 0.26 * (1 - wave);
  });

  if (!focusPose || !pinLayout || !geometries) return null;

  return (
    <group
      ref={rootGroupRef}
      name="Component_Focus_Beacon"
      position={focusPose.target}
      quaternion={pinLayout.orientationQuat}
      renderOrder={999}
    >
      {/* 1. Titik jangkar presisi tepat menempel pada koordinat komponen */}
      <mesh
        name="CAD_Pin_Anchor_Dot"
        geometry={geometries.anchorDotGeo}
        material={materials.whiteMat}
        renderOrder={1001}
      />
      <mesh
        ref={haloMeshRef}
        name="CAD_Pin_Anchor_Halo"
        geometry={geometries.anchorHaloGeo}
        material={materials.haloMat}
        renderOrder={998}
      />

      {/* 2. Ujung panah (cone/arrow) yang mengarah tepat ke komponen */}
      <group ref={arrowGroupRef} name="CAD_Pin_Arrowhead_Group">
        <mesh
          name="CAD_Pin_Arrowhead"
          geometry={geometries.arrowGeo}
          material={materials.accentMat}
          renderOrder={1000}
        />
      </group>

      {/* 3. Garis penunjuk tipis bersiku (CAD Leader Line) menuju ruang bebas */}
      <mesh
        name="CAD_Pin_Leader_Line"
        geometry={geometries.leaderGeo}
        material={materials.accentMat}
        renderOrder={999}
      />
    </group>
  );
}
