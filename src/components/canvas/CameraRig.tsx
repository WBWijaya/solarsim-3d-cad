import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { resolvePvModule, useSolarStore } from '@/store/useSolarStore';
import { getComponentFocusPose, getScenarioLayout } from './sceneLayout';

/**
 * Kontrol kamera Orbit damped dengan:
 * - Preset sudut pandang terpadu (Isometrik, Tampak Atas, Area Atap, Ruang Inverter & Panel, Exploded)
 * - Fokus makro presisi ke seluruh 19 komponen edukasi
 * - Dukungan Auto-Rotasi mulus (sinkron dari store maupun custom event UI `solarsim:auto-rotate`)
 */
export function CameraRig() {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  const scenarioId = useSolarStore((s) => s.scenarioId);
  const roofType = useSolarStore((s) => s.roofType);
  const pvTiltDeg = useSolarStore((s) => s.pvTiltDeg);
  const roofAzimuthDeg = useSolarStore((s) => s.roofAzimuthDeg);
  const selectedPvId = useSolarStore((s) => s.selectedPvId);
  const electricalSummary = useSolarStore((s) => s.electricalSummary);
  const explodedTargets = useSolarStore((s) => s.explodedTargets);
  const cameraPreset = useSolarStore((s) => s.cameraPreset);
  const selectedComponent3D = useSolarStore((s) => s.selectedComponent3D);
  const storeAutoRotate = useSolarStore(
    (s) => Boolean((s as unknown as { autoRotate?: boolean }).autoRotate),
  );

  const [eventAutoRotate, setEventAutoRotate] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return Boolean((window as unknown as { __SOLARSIM_AUTO_ROTATE__?: boolean }).__SOLARSIM_AUTO_ROTATE__);
  });

  useEffect(() => {
    const handleAutoRotateEvent = (ev: Event) => {
      const custom = ev as CustomEvent<{ enabled?: boolean } | boolean>;
      if (typeof custom.detail === 'boolean') {
        setEventAutoRotate(custom.detail);
      } else if (custom.detail && typeof custom.detail.enabled === 'boolean') {
        setEventAutoRotate(custom.detail.enabled);
      }
    };
    window.addEventListener('solarsim:auto-rotate', handleAutoRotateEvent);
    window.addEventListener('solarsim:set-auto-rotate', handleAutoRotateEvent);
    return () => {
      window.removeEventListener('solarsim:auto-rotate', handleAutoRotateEvent);
      window.removeEventListener('solarsim:set-auto-rotate', handleAutoRotateEvent);
    };
  }, []);

  const isAutoRotateActive = storeAutoRotate || eventAutoRotate;

  const layout = useMemo(() => getScenarioLayout(scenarioId), [scenarioId]);
  const pvSpec = useMemo(() => resolvePvModule(selectedPvId), [selectedPvId]);

  const desiredPos = useRef(new THREE.Vector3(...layout.cameras.ISO.position));
  const desiredTarget = useRef(new THREE.Vector3(...layout.cameras.ISO.target));
  const isTransitioning = useRef(false);

  // Picu transisi halus saat scenarioId atau cameraPreset berubah (termasuk View "Ruang Inverter & Panel" = BOS_ROOM)
  useEffect(() => {
    const presetCfg = layout.cameras[cameraPreset] ?? layout.cameras.ISO;
    desiredPos.current.set(...presetCfg.position);
    desiredTarget.current.set(...presetCfg.target);
    isTransitioning.current = true;
  }, [scenarioId, cameraPreset, layout]);

  // Fokus kamera makro & presisi langsung ke koordinat nyata komponen edukasi / 3D terpilih
  useEffect(() => {
    if (!selectedComponent3D) return;

    const focusPose = getComponentFocusPose({
      componentId: selectedComponent3D,
      scenarioId,
      roofType,
      pvTiltDeg,
      roofAzimuthDeg,
      mounting: electricalSummary.mounting,
      pvSpec,
      isMountingExploded: Boolean(explodedTargets.l_feet_1),
    });

    if (focusPose) {
      desiredTarget.current.set(...focusPose.target);
      desiredPos.current.set(...focusPose.position);
      isTransitioning.current = true;
    }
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

  useFrame((_, delta) => {
    if (!controlsRef.current) return;
    controlsRef.current.autoRotate = isAutoRotateActive && !isTransitioning.current;
    if (!isTransitioning.current) return;
    const dt = Math.min(delta, 0.05);

    camera.position.x = THREE.MathUtils.damp(
      camera.position.x,
      desiredPos.current.x,
      5.8,
      dt,
    );
    camera.position.y = THREE.MathUtils.damp(
      camera.position.y,
      desiredPos.current.y,
      5.8,
      dt,
    );
    camera.position.z = THREE.MathUtils.damp(
      camera.position.z,
      desiredPos.current.z,
      5.8,
      dt,
    );

    const tgt = controlsRef.current.target;
    tgt.x = THREE.MathUtils.damp(tgt.x, desiredTarget.current.x, 5.8, dt);
    tgt.y = THREE.MathUtils.damp(tgt.y, desiredTarget.current.y, 5.8, dt);
    tgt.z = THREE.MathUtils.damp(tgt.z, desiredTarget.current.z, 5.8, dt);

    controlsRef.current.update();

    if (
      camera.position.distanceTo(desiredPos.current) < 0.015 &&
      tgt.distanceTo(desiredTarget.current) < 0.015
    ) {
      isTransitioning.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      autoRotate={isAutoRotateActive}
      autoRotateSpeed={0.85}
      minDistance={0.32}
      maxDistance={185}
      maxPolarAngle={Math.PI / 2 - 0.025}
      onStart={() => {
        // Beri kendali penuh ke pengguna begitu mereka drag / zoom manual
        isTransitioning.current = false;
      }}
    />
  );
}
