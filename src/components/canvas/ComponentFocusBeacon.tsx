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
 * Penanda titik lokasi komponen 3D (Clean Floating Location Marker & Beacon):
 * - Titik jangkar presisi tepat di koordinat aktual komponen (`focusPose.target`)
 * - Cincin halo billboard lembut berdenyut selalu menghadap kamera agar tidak tertimbun
 * - Pin lokasi vertikal mengambang di atas titik komponen (tanpa garis bersiku)
 * Menggunakan `depthTest: false`, `depthWrite: false`, dan `renderOrder` tinggi agar selalu
 * terbaca jelas untuk komponen kecil/tersembunyi (L-Feet, Mid-Clamp, End-Clamp, MC4).
 * 0 draw calls saat idle atau saat komponen tidak terpasang pada skenario/mounting aktif.
 */
export function ComponentFocusBeacon() {
  const selectedComponent3D = useSolarStore((s) => s.selectedComponent3D);
  const scenarioId = useSolarStore((s) => s.scenarioId);
  const topology = useSolarStore((s) => s.topology);
  const roofType = useSolarStore((s) => s.roofType);
  const pvTiltDeg = useSolarStore((s) => s.pvTiltDeg);
  const roofAzimuthDeg = useSolarStore((s) => s.roofAzimuthDeg);
  const selectedPvId = useSolarStore((s) => s.selectedPvId);
  const selectedBatteryId = useSolarStore((s) => s.selectedBatteryId);
  const batteryUnitCount = useSolarStore((s) => s.batteryUnitCount);
  const electricalSummary = useSolarStore((s) => s.electricalSummary);
  const explodedTargets = useSolarStore((s) => s.explodedTargets);

  const pvSpec = useMemo(() => resolvePvModule(selectedPvId), [selectedPvId]);
  const hasBattery = Boolean(selectedBatteryId && batteryUnitCount > 0);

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
      topology,
      hasBattery,
    });
  }, [
    selectedComponent3D,
    scenarioId,
    topology,
    hasBattery,
    roofType,
    pvTiltDeg,
    roofAzimuthDeg,
    electricalSummary.mounting,
    pvSpec,
    explodedTargets.l_feet_1,
  ]);

  const rootGroupRef = useRef<THREE.Group | null>(null);
  const pinFloatRef = useRef<THREE.Group | null>(null);
  const haloGroupRef = useRef<THREE.Group | null>(null);
  const pulseRingRef = useRef<THREE.Mesh | null>(null);

  const markerMetrics = useMemo(() => {
    if (!focusPose) return null;

    const targetVec = new THREE.Vector3(...focusPose.target);
    const camVec = new THREE.Vector3(...focusPose.position);
    const baseCamDist = Math.max(0.45, camVec.distanceTo(targetVec));

    const r = THREE.MathUtils.clamp(focusPose.beaconRadius, 0.075, 0.42);
    const dotRadius = THREE.MathUtils.clamp(r * 0.14, 0.012, 0.032);
    const ringInner = dotRadius * 1.9;
    const ringOuter = dotRadius * 2.55;
    const pinLift = THREE.MathUtils.clamp(r * 0.55, 0.055, 0.16);
    const pinHeadRadius = THREE.MathUtils.clamp(r * 0.24, 0.022, 0.062);
    const pinConeHeight = pinHeadRadius * 2.1;

    return {
      targetVec,
      baseCamDist,
      dotRadius,
      ringInner,
      ringOuter,
      pinLift,
      pinHeadRadius,
      pinConeHeight,
    };
  }, [focusPose]);

  const geometries = useMemo(() => {
    if (!markerMetrics) return null;
    const {
      dotRadius,
      ringInner,
      ringOuter,
      pinLift,
      pinHeadRadius,
      pinConeHeight,
    } = markerMetrics;

    // 1. Titik jangkar tepat pada koordinat komponen [0, 0, 0]
    const anchorDotGeo = new THREE.SphereGeometry(dotRadius, 14, 14);

    // 2. Cincin halo lembut billboard (menghadap kamera sehingga selalu terbaca bulat simetris)
    const haloRingGeo = new THREE.RingGeometry(ringInner, ringOuter, 32);
    const innerRingGeo = new THREE.RingGeometry(dotRadius * 1.18, dotRadius * 1.52, 24);

    // 3. Pin lokasi vertikal mengambang (badan tetes/teardrop CAD warna aksen menunjuk tepat ke titik komponen)
    const pinBodyParts: THREE.BufferGeometry[] = [];
    const tipY = pinLift;
    const cone = new THREE.ConeGeometry(pinHeadRadius * 0.88, pinConeHeight, 18);
    cone.rotateX(Math.PI);
    cone.translate(0, tipY + pinConeHeight * 0.5, 0);
    pinBodyParts.push(cone);

    const headY = tipY + pinConeHeight + pinHeadRadius * 0.22;
    const head = new THREE.SphereGeometry(pinHeadRadius, 18, 16);
    head.translate(0, headY, 0);
    pinBodyParts.push(head);
    const pinBodyGeo = mergeSimpleParts(pinBodyParts);

    // Inti bola putih kontras di tengah kepala pin lokasi
    const pinCoreGeo = new THREE.SphereGeometry(pinHeadRadius * 0.48, 14, 14);
    pinCoreGeo.translate(0, headY, 0);

    return {
      anchorDotGeo,
      haloRingGeo,
      innerRingGeo,
      pinBodyGeo,
      pinCoreGeo,
    };
  }, [markerMetrics]);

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
    const ringMat = new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    const innerRingMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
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
    return { accentMat, ringMat, innerRingMat, whiteMat };
  }, [focusPose?.beaconColor]);

  useEffect(() => {
    return () => {
      geometries?.anchorDotGeo.dispose();
      geometries?.haloRingGeo.dispose();
      geometries?.innerRingGeo.dispose();
      geometries?.pinBodyGeo.dispose();
      geometries?.pinCoreGeo.dispose();
    };
  }, [geometries]);

  useEffect(() => {
    return () => {
      materials.accentMat.dispose();
      materials.ringMat.dispose();
      materials.innerRingMat.dispose();
      materials.whiteMat.dispose();
    };
  }, [materials]);

  useFrame((state, delta) => {
    if (!focusPose || !markerMetrics) return;
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);

    // Kompensasi jarak kamera lembut tanpa alokasi objek di useFrame
    if (rootGroupRef.current) {
      const camDist = state.camera.position.distanceTo(markerMetrics.targetVec);
      const targetScale = THREE.MathUtils.clamp(
        camDist / markerMetrics.baseCamDist,
        0.65,
        2.3,
      );
      const nextScale = THREE.MathUtils.damp(
        rootGroupRef.current.scale.x,
        targetScale,
        8,
        dt,
      );
      rootGroupRef.current.scale.setScalar(nextScale);
    }

    // Orientasikan cincin halo selalu menghadap kamera agar bersih dari segala sudut
    if (haloGroupRef.current) {
      haloGroupRef.current.quaternion.copy(state.camera.quaternion);
    }

    // Denyut gelombang lembut untuk pin vertikal mengambang & cincin halo
    const wave = 0.5 + 0.5 * Math.sin(t * 3.8);
    if (pinFloatRef.current) {
      pinFloatRef.current.position.y = wave * markerMetrics.pinHeadRadius * 0.72;
    }
    if (pulseRingRef.current) {
      pulseRingRef.current.scale.setScalar(0.95 + 0.45 * wave);
    }
    materials.ringMat.opacity = 0.68 * (1 - 0.55 * wave);
  });

  if (!focusPose || !markerMetrics || !geometries) return null;

  return (
    <group
      ref={rootGroupRef}
      name="Component_Focus_Beacon"
      position={focusPose.target}
      renderOrder={999}
    >
      {/* 1. Titik jangkar presisi tepat menempel pada koordinat aktual komponen */}
      <mesh
        name="CAD_Location_Anchor_Dot"
        geometry={geometries.anchorDotGeo}
        material={materials.whiteMat}
        renderOrder={1002}
      />

      {/* 2. Cincin halo billboard lembut (selalu menghadap kamera, tidak tertimbun) */}
      <group ref={haloGroupRef} name="CAD_Location_Halo_Group">
        <mesh
          name="CAD_Location_Inner_Ring"
          geometry={geometries.innerRingGeo}
          material={materials.innerRingMat}
          renderOrder={1000}
        />
        <mesh
          ref={pulseRingRef}
          name="CAD_Location_Halo_Ring"
          geometry={geometries.haloRingGeo}
          material={materials.ringMat}
          renderOrder={998}
        />
      </group>

      {/* 3. Pin lokasi vertikal mengambang tepat di atas titik komponen */}
      <group ref={pinFloatRef} name="CAD_Location_Pin_Group">
        <mesh
          name="CAD_Location_Pin_Body"
          geometry={geometries.pinBodyGeo}
          material={materials.accentMat}
          renderOrder={1000}
        />
        <mesh
          name="CAD_Location_Pin_Core"
          geometry={geometries.pinCoreGeo}
          material={materials.whiteMat}
          renderOrder={1001}
        />
      </group>
    </group>
  );
}
