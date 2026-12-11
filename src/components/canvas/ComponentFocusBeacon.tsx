import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { resolvePvModule, useSolarStore } from '@/store/useSolarStore';
import { getComponentFocusPose } from './sceneLayout';

/**
 * Penanda fokus visual halus (subtle pulsing CAD reticle ring + hairline beacon)
 * tepat di koordinat 3D komponen yang sedang dipilih di Edukasi atau diklik di viewport.
 * Hanya merender 2 mesh ringan saat ada komponen aktif (0 draw calls saat idle).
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

  const outerRingRef = useRef<THREE.Mesh | null>(null);
  const innerRingRef = useRef<THREE.Mesh | null>(null);

  const orientationQuat = useMemo(() => {
    const q = new THREE.Quaternion();
    if (!focusPose) return q;
    const n = new THREE.Vector3(...focusPose.normal).normalize();
    q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    return q;
  }, [focusPose]);

  const outerMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: focusPose?.beaconColor ?? '#D97706',
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthTest: false,
        toneMapped: false,
      }),
    [focusPose?.beaconColor],
  );

  const innerMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthTest: false,
        toneMapped: false,
      }),
    [],
  );

  useEffect(() => {
    return () => {
      outerMat.dispose();
      innerMat.dispose();
    };
  }, [outerMat, innerMat]);

  useFrame((state) => {
    if (!focusPose) return;
    const t = state.clock.elapsedTime;
    const pulse = 1 + 0.14 * Math.sin(t * 4.2);
    if (outerRingRef.current) {
      outerRingRef.current.scale.setScalar(pulse);
      outerRingRef.current.rotation.z = t * 0.6;
    }
    if (innerRingRef.current) {
      innerRingRef.current.scale.setScalar(0.96 + 0.05 * Math.cos(t * 4.2));
    }
    outerMat.opacity = 0.48 + 0.3 * (0.5 + 0.5 * Math.sin(t * 4.2));
  });

  if (!focusPose) return null;

  const r = focusPose.beaconRadius;

  return (
    <group
      name="Component_Focus_Beacon"
      position={focusPose.target}
      quaternion={orientationQuat}
      renderOrder={999}
    >
      {/* Cincin reticle luar berdenyut halus */}
      <mesh ref={outerRingRef} material={outerMat}>
        <ringGeometry args={[r * 0.86, r, 40]} />
      </mesh>
      {/* Cincin pusat presisi tipis */}
      <mesh ref={innerRingRef} material={innerMat}>
        <ringGeometry args={[r * 0.24, r * 0.3, 28]} />
      </mesh>
    </group>
  );
}
