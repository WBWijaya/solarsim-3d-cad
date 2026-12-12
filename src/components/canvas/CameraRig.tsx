import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { resolvePvModule, useSolarStore } from '@/store/useSolarStore';
import {
  getComponentFocusPose,
  getScenarioLayout,
  type BuildingColliderBox,
} from './sceneLayout';

const MIN_CAMERA_GROUND_Y = 0.35;
const COLLISION_PUSH_EPS = 0.004;

/**
 * Dorong posisi kamera keluar dari volume AABB bangunan solid (termasuk atap miring)
 * lewat sisi luar terdekat (Minimum Translation Vector) agar kamera tidak pernah
 * menembus masuk ke interior bangunan kopong saat zoom-in atau orbit manual.
 */
function resolveCameraBuildingCollision(
  pos: THREE.Vector3,
  colliders: BuildingColliderBox[],
): boolean {
  let collided = false;

  if (pos.y < MIN_CAMERA_GROUND_Y) {
    pos.y = MIN_CAMERA_GROUND_Y;
    collided = true;
  }

  // 2 iterasi untuk memastikan aman jika dua collider saling berdekatan (mis. dak + shaft lift)
  for (let pass = 0; pass < 2; pass++) {
    let passHit = false;
    for (let i = 0; i < colliders.length; i++) {
      const box = colliders[i];
      if (
        pos.x <= box.min[0] ||
        pos.x >= box.max[0] ||
        pos.z <= box.min[2] ||
        pos.z >= box.max[2]
      ) {
        continue;
      }

      const effectiveMaxY = box.slopedTop
        ? Math.min(
            box.max[1],
            box.slopedTop.refY -
              (pos.z - box.slopedTop.refZ) * Math.tan(box.slopedTop.slopeRad),
          )
        : box.max[1];

      if (pos.y <= box.min[1] || pos.y >= effectiveMaxY) {
        continue;
      }

      // Kamera berada di dalam volume bangunan -> pilih dorongan keluar terpendek (hindari dorong ke bawah tanah)
      const penLeft = pos.x - box.min[0];
      const penRight = box.max[0] - pos.x;
      const penBack = pos.z - box.min[2];
      const penFront = box.max[2] - pos.z;
      const penTop = effectiveMaxY - pos.y;

      let minPen = penTop;
      let axis: 'left' | 'right' | 'back' | 'front' | 'top' = 'top';

      if (penLeft < minPen) {
        minPen = penLeft;
        axis = 'left';
      }
      if (penRight < minPen) {
        minPen = penRight;
        axis = 'right';
      }
      if (penBack < minPen) {
        minPen = penBack;
        axis = 'back';
      }
      if (penFront < minPen) {
        minPen = penFront;
        axis = 'front';
      }

      if (axis === 'left') {
        pos.x = box.min[0] - COLLISION_PUSH_EPS;
      } else if (axis === 'right') {
        pos.x = box.max[0] + COLLISION_PUSH_EPS;
      } else if (axis === 'back') {
        pos.z = box.min[2] - COLLISION_PUSH_EPS;
      } else if (axis === 'front') {
        pos.z = box.max[2] + COLLISION_PUSH_EPS;
      } else {
        pos.y = effectiveMaxY + COLLISION_PUSH_EPS;
      }

      collided = true;
      passHit = true;
    }

    if (!passHit) break;
  }

  return collided;
}

export interface CameraRigProps {
  /** Saat true (Wizard terbuka, frameloop="demand"), kamera langsung membingkai skenario tanpa loop animasi */
  isPaused?: boolean;
}

/**
 * Kontrol kamera Orbit damped dengan:
 * - Penjaga anti-tembus bangunan solid (AABB + atap miring) di seluruh 5 skenario
 * - Preset sudut pandang terpadu (Isometrik, Tampak Atas, Area Atap, Ruang Inverter & Panel, Exploded)
 * - Pratinjau instan di belakang Wizard (0% GPU saat diam) lalu meluncur halus ke Isometrik saat masuk Studio 3D
 * - Fokus makro presisi ke seluruh 19 komponen edukasi
 * - Dukungan Auto-Rotasi mulus (sinkron dari store maupun custom event UI `solarsim:auto-rotate`)
 */
export function CameraRig({ isPaused = false }: CameraRigProps = {}) {
  const { camera, invalidate } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  const scenarioId = useSolarStore((s) => s.scenarioId);
  const cameraPreset = useSolarStore((s) => s.cameraPreset);
  const storeAutoRotate = useSolarStore(
    (s) => Boolean((s as unknown as { autoRotate?: boolean }).autoRotate),
  );

  const [eventAutoRotate, setEventAutoRotate] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(
      (window as unknown as { __SOLARSIM_AUTO_ROTATE__?: boolean })
        .__SOLARSIM_AUTO_ROTATE__,
    );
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

  const desiredPos = useRef(new THREE.Vector3(...layout.cameras.ISO.position));
  const desiredTarget = useRef(new THREE.Vector3(...layout.cameras.ISO.target));
  const isTransitioning = useRef(false);
  const prevScenarioRef = useRef<string | null>(null);
  const prevPausedRef = useRef<boolean>(isPaused);

  // Picu transisi halus saat scenarioId, cameraPreset, atau status Wizard (isPaused) berubah
  useEffect(() => {
    const presetCfg = layout.cameras[cameraPreset] ?? layout.cameras.ISO;
    desiredPos.current.set(...presetCfg.position);
    desiredTarget.current.set(...presetCfg.target);

    const scenarioChanged = prevScenarioRef.current !== scenarioId;
    const justEnteredStudio = prevPausedRef.current && !isPaused;
    prevScenarioRef.current = scenarioId;
    prevPausedRef.current = isPaused;

    if (scenarioChanged) {
      // Mulai dari posisi sedikit mundur (+8%) pada target skenario baru:
      // - Saat Wizard terbuka (isPaused): langsung membingkai bangunan utuh di belakang blur (1 frame, 0% GPU saat diam)
      // - Saat di Studio 3D: meluncur halus (gentle settle) tanpa terbang melintasi bangunan skenario sebelumnya
      const targetVec = new THREE.Vector3(...presetCfg.target);
      const finalVec = new THREE.Vector3(...presetCfg.position);
      const offsetVec = new THREE.Vector3().subVectors(finalVec, targetVec);
      const entryPos = targetVec.clone().addScaledVector(offsetVec, 1.08);
      entryPos.y += Math.min(2.0, offsetVec.length() * 0.035);
      resolveCameraBuildingCollision(entryPos, layout.buildingColliders);

      camera.position.copy(entryPos);
      if (controlsRef.current) {
        controlsRef.current.target.copy(targetVec);
        controlsRef.current.update();
      } else {
        camera.lookAt(targetVec);
      }
    }

    if (isPaused) {
      // Jangan nyalakan loop transisi saat Wizard terbuka; cukup 1 frame demand agar GPU 0% saat diam
      isTransitioning.current = false;
      invalidate();
      return;
    }

    // Saat baru menutup Wizard ("Buka Studio 3D"), kamera sudah di entryPos (+8%) -> meluncur mulus ke ISO!
    if (justEnteredStudio || scenarioChanged || !isPaused) {
      isTransitioning.current = true;
      invalidate();
    }
  }, [scenarioId, cameraPreset, layout, camera, isPaused, invalidate]);

  // Fokus kamera hanya dipicu oleh permintaan eksplisit (`solarsim:focus-component` dari tombol UI atau double-click 3D).
  // Klik tunggal hanya menyeleksi komponen + menampilkan beacon tanpa memaksa zoom kamera.
  useEffect(() => {
    const handleFocusComponent = (ev: Event) => {
      if (isPaused) return;
      const custom = ev as CustomEvent<{ componentId?: string } | string>;
      const state = useSolarStore.getState();
      const componentId =
        typeof custom.detail === 'string'
          ? custom.detail
          : custom.detail?.componentId ?? state.selectedComponent3D;
      if (!componentId) return;

      const currentLayout = getScenarioLayout(state.scenarioId);
      const pvSpec = resolvePvModule(state.selectedPvId);
      const hasBattery = Boolean(state.selectedBatteryId && state.batteryUnitCount > 0);

      const focusPose = getComponentFocusPose({
        componentId,
        scenarioId: state.scenarioId,
        roofType: state.roofType,
        pvTiltDeg: state.pvTiltDeg,
        roofAzimuthDeg: state.roofAzimuthDeg,
        mounting: state.electricalSummary.mounting,
        pvSpec,
        isMountingExploded: Boolean(state.explodedTargets.l_feet_1),
        topology: state.topology,
        hasBattery,
      });

      if (focusPose) {
        desiredTarget.current.set(...focusPose.target);
        desiredPos.current.set(...focusPose.position);
        resolveCameraBuildingCollision(desiredPos.current, currentLayout.buildingColliders);
        isTransitioning.current = true;
        invalidate();
      }
    };

    window.addEventListener('solarsim:focus-component', handleFocusComponent);
    return () => {
      window.removeEventListener('solarsim:focus-component', handleFocusComponent);
    };
  }, [isPaused, invalidate]);

  useFrame((_, delta) => {
    if (!controlsRef.current) return;
    if (isPaused) {
      controlsRef.current.autoRotate = false;
      return;
    }

    const dt = Math.min(delta, 0.05);
    controlsRef.current.autoRotate = isAutoRotateActive && !isTransitioning.current;

    if (isTransitioning.current) {
      camera.position.x = THREE.MathUtils.damp(
        camera.position.x,
        desiredPos.current.x,
        5.2,
        dt,
      );
      camera.position.y = THREE.MathUtils.damp(
        camera.position.y,
        desiredPos.current.y,
        5.2,
        dt,
      );
      camera.position.z = THREE.MathUtils.damp(
        camera.position.z,
        desiredPos.current.z,
        5.2,
        dt,
      );

      const tgt = controlsRef.current.target;
      tgt.x = THREE.MathUtils.damp(tgt.x, desiredTarget.current.x, 5.2, dt);
      tgt.y = THREE.MathUtils.damp(tgt.y, desiredTarget.current.y, 5.2, dt);
      tgt.z = THREE.MathUtils.damp(tgt.z, desiredTarget.current.z, 5.2, dt);

      if (
        camera.position.distanceTo(desiredPos.current) < 0.015 &&
        tgt.distanceTo(desiredTarget.current) < 0.015
      ) {
        isTransitioning.current = false;
      }
    }

    // Biarkan OrbitControls menerapkan damping/zoom/orbit terlebih dahulu, lalu tahan kamera di luar volume bangunan solid
    controlsRef.current.update();

    const pushed = resolveCameraBuildingCollision(
      camera.position,
      layout.buildingColliders,
    );
    if (pushed) {
      camera.lookAt(controlsRef.current.target);
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={!isPaused}
      enableDamping
      dampingFactor={0.07}
      autoRotate={isAutoRotateActive && !isPaused}
      autoRotateSpeed={0.85}
      minDistance={0.45}
      maxDistance={185}
      maxPolarAngle={Math.PI / 2 - 0.025}
      onStart={() => {
        // Beri kendali penuh ke pengguna begitu mereka drag / zoom manual
        isTransitioning.current = false;
      }}
    />
  );
}
