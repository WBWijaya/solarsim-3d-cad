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

/**
 * Kontrol kamera Orbit damped dengan:
 * - Penjaga anti-tembus bangunan solid (AABB + atap miring) di seluruh 5 skenario
 * - Preset sudut pandang terpadu (Isometrik, Tampak Atas, Area Atap, Ruang Inverter & Panel, Exploded)
 * - Easing masuk lembut saat masuk Studio 3D maupun berganti skenario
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
  const pvSpec = useMemo(() => resolvePvModule(selectedPvId), [selectedPvId]);

  const desiredPos = useRef(new THREE.Vector3(...layout.cameras.ISO.position));
  const desiredTarget = useRef(new THREE.Vector3(...layout.cameras.ISO.target));
  const isTransitioning = useRef(false);
  const prevScenarioRef = useRef<string | null>(null);

  // Picu transisi halus saat scenarioId atau cameraPreset berubah (termasuk View "Ruang Inverter & Panel" = BOS_ROOM)
  useEffect(() => {
    const presetCfg = layout.cameras[cameraPreset] ?? layout.cameras.ISO;
    desiredPos.current.set(...presetCfg.position);
    desiredTarget.current.set(...presetCfg.target);

    const scenarioChanged = prevScenarioRef.current !== scenarioId;
    prevScenarioRef.current = scenarioId;

    if (scenarioChanged) {
      // Saat pertama kali masuk Studio 3D atau ganti skenario, mulai dari posisi sedikit mundur (+10%)
      // pada skenario baru agar meluncur halus (gentle settle) bersama tabir blur-dissolve, tidak terbang melintasi objek
      const targetVec = new THREE.Vector3(...presetCfg.target);
      const finalVec = new THREE.Vector3(...presetCfg.position);
      const offsetVec = new THREE.Vector3().subVectors(finalVec, targetVec);
      const entryPos = targetVec.clone().addScaledVector(offsetVec, 1.1);
      entryPos.y += Math.min(2.2, offsetVec.length() * 0.04);
      resolveCameraBuildingCollision(entryPos, layout.buildingColliders);

      camera.position.copy(entryPos);
      if (controlsRef.current) {
        controlsRef.current.target.copy(targetVec);
        controlsRef.current.update();
      } else {
        camera.lookAt(targetVec);
      }
    }

    isTransitioning.current = true;
  }, [scenarioId, cameraPreset, layout, camera]);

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
      resolveCameraBuildingCollision(desiredPos.current, layout.buildingColliders);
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
    layout.buildingColliders,
  ]);

  useFrame((_, delta) => {
    if (!controlsRef.current) return;
    const dt = Math.min(delta, 0.05);
    controlsRef.current.autoRotate = isAutoRotateActive && !isTransitioning.current;

    if (isTransitioning.current) {
      camera.position.x = THREE.MathUtils.damp(
        camera.position.x,
        desiredPos.current.x,
        5.5,
        dt,
      );
      camera.position.y = THREE.MathUtils.damp(
        camera.position.y,
        desiredPos.current.y,
        5.5,
        dt,
      );
      camera.position.z = THREE.MathUtils.damp(
        camera.position.z,
        desiredPos.current.z,
        5.5,
        dt,
      );

      const tgt = controlsRef.current.target;
      tgt.x = THREE.MathUtils.damp(tgt.x, desiredTarget.current.x, 5.5, dt);
      tgt.y = THREE.MathUtils.damp(tgt.y, desiredTarget.current.y, 5.5, dt);
      tgt.z = THREE.MathUtils.damp(tgt.z, desiredTarget.current.z, 5.5, dt);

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
