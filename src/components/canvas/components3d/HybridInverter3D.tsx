import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { resolveInverter, useSolarStore } from '@/store/useSolarStore';
import { createLcdScreenTexture } from '../textures';
import { dispatchFocusComponent3D, isCleanPointerClick } from '../sceneLayout';
import {
  createInverterBottomPortsGeometry,
  createInverterChassisGeometry,
} from './mountingGeometries';

interface HybridInverter3DProps {
  position: [number, number, number];
}

export function HybridInverter3D({ position }: HybridInverter3DProps) {
  const selectedInverterId = useSolarStore((s) => s.selectedInverterId);
  const explodedTargets = useSolarStore((s) => s.explodedTargets);
  const electricalSummary = useSolarStore((s) => s.electricalSummary);
  const hourlyProfile24h = useSolarStore((s) => s.hourlyProfile24h);
  const timeOfDayHours = useSolarStore((s) => s.timeOfDayHours);
  const breakersClosed = useSolarStore((s) => s.breakersClosed);
  const validationIssues = useSolarStore((s) => s.validationIssues);
  const setSelectedComponent3D = useSolarStore((s) => s.setSelectedComponent3D);
  const toggleExplode = useSolarStore((s) => s.toggleExplode);

  const inverterSpec = useMemo(
    () => resolveInverter(selectedInverterId),
    [selectedInverterId],
  );

  const isExploded = Boolean(explodedTargets.inverter_1);
  const hourIdx = Math.max(0, Math.min(23, Math.floor(timeOfDayHours)));
  const currentHour = hourlyProfile24h[hourIdx] ?? hourlyProfile24h[12];

  const hasCriticalFault = validationIssues.some(
    (issue) => issue.severity === 'CRITICAL',
  );
  const isOnline = breakersClosed.dc_mcb_main && breakersClosed.ac_mccb_main;
  const liveStatus: 'ONLINE' | 'OFFLINE' | 'FAULT' = hasCriticalFault
    ? 'FAULT'
    : isOnline
      ? 'ONLINE'
      : 'OFFLINE';

  const pvKw = isOnline ? currentHour.pvGenerationW / 1000 : 0;
  const lcdTexture = useMemo(
    () =>
      createLcdScreenTexture({
        title: `${inverterSpec.brand.toUpperCase()} ${(inverterSpec.ratedAcPowerW / 1000).toFixed(0)}KW`,
        pvKw,
        voltageV: electricalSummary.vmpHotV,
        currentA: electricalSummary.impTotalA,
        socPct: currentHour.batterySocPct,
        status: liveStatus,
        accentColor: '#06b6d4',
      }),
    [
      inverterSpec.brand,
      inverterSpec.ratedAcPowerW,
      pvKw,
      electricalSummary.vmpHotV,
      electricalSummary.impTotalA,
      currentHour.batterySocPct,
      liveStatus,
    ],
  );

  useEffect(() => {
    return () => {
      lcdTexture.dispose();
    };
  }, [lcdTexture]);

  // Ref untuk animasi smooth damped Exploded View (lambda = 6)
  const frontCoverRef = useRef<THREE.Group | null>(null);
  const mpptModuleRef = useRef<THREE.Group | null>(null);
  const fanLeftRef = useRef<THREE.Mesh | null>(null);
  const fanRightRef = useRef<THREE.Mesh | null>(null);
  const chassisMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const heatsinkInstRef = useRef<THREE.InstancedMesh | null>(null);
  const capacitorInstRef = useRef<THREE.InstancedMesh | null>(null);

  const finGeo = useMemo(() => new THREE.BoxGeometry(0.012, 0.6, 0.036), []);
  const finMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.9, roughness: 0.24 }),
    [],
  );
  const capGeo = useMemo(() => new THREE.CylinderGeometry(0.024, 0.024, 0.065, 14), []);
  const capMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#1d4ed8', metalness: 0.35, roughness: 0.35 }),
    [],
  );

  useEffect(() => {
    return () => {
      finGeo.dispose();
      finMat.dispose();
      capGeo.dispose();
      capMat.dispose();
    };
  }, [finGeo, finMat, capGeo, capMat]);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    if (heatsinkInstRef.current) {
      const xs = [-0.2, -0.14, -0.08, -0.02, 0.04, 0.1, 0.16, 0.22];
      xs.forEach((xFin, idx) => {
        dummy.position.set(xFin, 0, 0);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        heatsinkInstRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      heatsinkInstRef.current.instanceMatrix.needsUpdate = true;
    }
    if (capacitorInstRef.current) {
      const coords: [number, number][] = [
        [-0.04, 0.08],
        [0.04, 0.08],
        [-0.04, -0.01],
        [0.04, -0.01],
        [-0.04, -0.1],
        [0.04, -0.1],
      ];
      coords.forEach(([cx, cy], idx) => {
        dummy.position.set(cx, cy, 0);
        dummy.rotation.set(Math.PI / 2, 0, 0);
        dummy.updateMatrix();
        capacitorInstRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      capacitorInstRef.current.instanceMatrix.needsUpdate = true;
    }
  }, []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const targetCoverZ = isExploded ? 0.35 : 0;
    const targetMpptZ = isExploded ? 0.12 : 0;

    if (
      frontCoverRef.current &&
      Math.abs(frontCoverRef.current.position.z - targetCoverZ) > 0.0005
    ) {
      frontCoverRef.current.position.z = THREE.MathUtils.damp(
        frontCoverRef.current.position.z,
        targetCoverZ,
        6,
        dt,
      );
    }
    if (
      mpptModuleRef.current &&
      Math.abs(mpptModuleRef.current.position.z - targetMpptZ) > 0.0005
    ) {
      mpptModuleRef.current.position.z = THREE.MathUtils.damp(
        mpptModuleRef.current.position.z,
        targetMpptZ,
        6,
        dt,
      );
    }

    // Putar kipas pendingin saat inverter aktif
    const fanSpeed = isOnline ? (pvKw > 0.2 ? 9.5 : 3.2) : 0;
    if (fanSpeed > 0) {
      if (fanLeftRef.current) fanLeftRef.current.rotation.y += fanSpeed * dt;
      if (fanRightRef.current) fanRightRef.current.rotation.y -= fanSpeed * dt;
    }

    // Peringatan visual berkedip merah saat CRITICAL fault
    if (chassisMatRef.current) {
      if (hasCriticalFault) {
        const pulse = 0.25 + 0.25 * Math.sin(state.clock.elapsedTime * 8);
        chassisMatRef.current.emissive.setRGB(pulse, 0.02, 0.02);
      } else if (chassisMatRef.current.emissive.r !== 0) {
        chassisMatRef.current.emissive.setRGB(0, 0, 0);
      }
    }
  });

  const chassisW = 0.52;
  const chassisH = 0.66;
  const chassisD = 0.2;

  const chassisGeo = useMemo(
    () => createInverterChassisGeometry(chassisW, chassisH, chassisD),
    [chassisW, chassisH, chassisD],
  );
  const bottomPortsGeo = useMemo(
    () => createInverterBottomPortsGeometry(chassisH),
    [chassisH],
  );

  useEffect(() => {
    return () => {
      chassisGeo.dispose();
      bottomPortsGeo.dispose();
    };
  }, [chassisGeo, bottomPortsGeo]);

  return (
    <group
      name="Root_Inverter"
      position={position}
      onClick={(e) => {
        if (!isCleanPointerClick(e)) return;
        e.stopPropagation();
        setSelectedComponent3D('inverter');
      }}
      onDoubleClick={(e) => {
        if (!isCleanPointerClick(e)) return;
        e.stopPropagation();
        setSelectedComponent3D('inverter');
        toggleExplode('inverter_1');
        dispatchFocusComponent3D('inverter');
      }}
    >
      {/* 1. DieCast_Chassis (5 sisi bodi digabung jadi 1 draw call!) */}
      <mesh name="DieCast_Chassis" geometry={chassisGeo} castShadow receiveShadow>
        <meshStandardMaterial
          ref={chassisMatRef}
          color="#334155"
          metalness={0.75}
          roughness={0.32}
        />
      </mesh>

      {/* 1b. Terminal Port Bawah (PV1/PV2 MC4, Battery, AC Grid/Load & Wi-Fi Dongle - 1 draw call) */}
      <mesh name="Inverter_Bottom_Ports_And_Dongle" geometry={bottomPortsGeo}>
        <meshStandardMaterial color="#18181b" metalness={0.35} roughness={0.45} />
      </mesh>

      {/* 1c. Saklar Rotary DC Isolator di sisi kiri bodi inverter */}
      <mesh
        name="Inverter_DC_Rotary_Isolator"
        position={[-chassisW / 2 - 0.014, -0.14, 0.02]}
        rotation={[0, 0, Math.PI / 2]}
      >
        <cylinderGeometry args={[0.024, 0.024, 0.028, 12]} />
        <meshStandardMaterial color="#dc2626" roughness={0.35} metalness={0.2} />
      </mesh>

      {/* 2. Rear_Heatsink_Fins (InstancedMesh untuk efisiensi draw call) */}
      <group name="Rear_Heatsink_Fins" position={[0, 0, -chassisD / 2 - 0.018]}>
        <instancedMesh ref={heatsinkInstRef} args={[finGeo, finMat, 8]} />
      </group>

      {/* 3-6. Komponen Internal (hanya dirender saat Exploded untuk optimasi draw calls) */}
      <group visible={isExploded}>
      {/* 3. Internal_Main_PCB */}
      <group name="Internal_Main_PCB" position={[0, 0, -0.045]}>
        <mesh>
          <boxGeometry args={[0.42, 0.54, 0.012]} />
          <meshStandardMaterial color="#065f46" metalness={0.25} roughness={0.45} />
        </mesh>
        {/* Jalur tembaga & MOSFET heatsink bar */}
        <mesh position={[0, 0.16, 0.018]}>
          <boxGeometry args={[0.36, 0.045, 0.028]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
        </mesh>
        <mesh position={[0, -0.18, 0.018]}>
          <boxGeometry args={[0.36, 0.035, 0.024]} />
          <meshStandardMaterial color="#d97706" metalness={0.85} roughness={0.28} />
        </mesh>
      </group>

      {/* 4. Internal_Toroidal_Inductors */}
      <group name="Internal_Toroidal_Inductors" position={[-0.1, -0.04, 0.01]}>
        <mesh position={[0, 0.06, 0]}>
          <torusGeometry args={[0.055, 0.022, 12, 24]} />
          <meshStandardMaterial color="#b45309" metalness={0.82} roughness={0.28} />
        </mesh>
        <mesh position={[0, -0.07, 0]}>
          <torusGeometry args={[0.05, 0.02, 12, 24]} />
          <meshStandardMaterial color="#c2410c" metalness={0.82} roughness={0.3} />
        </mesh>
      </group>

      {/* 5. Internal_Capacitor_Bank (InstancedMesh) */}
      <group name="Internal_Capacitor_Bank" position={[0.11, -0.02, 0.015]}>
        <instancedMesh ref={capacitorInstRef} args={[capGeo, capMat, 6]} />
      </group>

      {/* 6. Internal_MPPT_Module (melayang +0.12m saat exploded) */}
      <group ref={mpptModuleRef} name="Internal_MPPT_Module" position={[0, 0.14, 0.02]}>
        <mesh>
          <boxGeometry args={[0.34, 0.14, 0.032]} />
          <meshStandardMaterial color="#0f766e" metalness={0.35} roughness={0.4} />
        </mesh>
        <mesh position={[-0.09, 0, 0.022]}>
          <boxGeometry args={[0.08, 0.08, 0.016]} />
          <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.4} />
        </mesh>
        <mesh position={[0.08, 0, 0.022]}>
          <boxGeometry args={[0.11, 0.08, 0.016]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
        </mesh>
        {isExploded && (
          <Html position={[0.24, 0.06, 0.04]} center zIndexRange={[10, 0]}>
            <div className="pointer-events-none whitespace-nowrap rounded border border-cyan-400/70 bg-slate-950/90 px-2 py-0.5 font-mono text-[10px] text-cyan-200 shadow">
              MPPT Boost Stage ({inverterSpec.mpptCount}x MPPT)
            </div>
          </Html>
        )}
      </group>
      </group>

      {/* 7. Cooling_Fans_Dual (kipas pendingin berputar di bawah/atas) */}
      <group name="Cooling_Fans_Dual" position={[0, -chassisH / 2 + 0.018, 0.01]}>
        <mesh ref={fanLeftRef} position={[-0.12, 0, 0]}>
          <cylinderGeometry args={[0.055, 0.055, 0.018, 8]} />
          <meshStandardMaterial color="#0f172a" metalness={0.4} roughness={0.5} />
        </mesh>
        <mesh ref={fanRightRef} position={[0.12, 0, 0]}>
          <cylinderGeometry args={[0.055, 0.055, 0.018, 8]} />
          <meshStandardMaterial color="#0f172a" metalness={0.4} roughness={0.5} />
        </mesh>
      </group>

      {/* 8. Bottom Ports (MC4 PV1, PV2, Battery, AC Out) */}
      <group name="Bottom_Ports_MC4_PV1" position={[-0.17, -chassisH / 2 - 0.02, 0.04]}>
        <mesh>
          <cylinderGeometry args={[0.014, 0.014, 0.045, 10]} />
          <meshStandardMaterial color="#dc2626" metalness={0.2} roughness={0.5} />
        </mesh>
      </group>
      <group name="Bottom_Ports_MC4_PV2" position={[-0.11, -chassisH / 2 - 0.02, 0.04]}>
        <mesh>
          <cylinderGeometry args={[0.014, 0.014, 0.045, 10]} />
          <meshStandardMaterial color="#0f172a" metalness={0.2} roughness={0.5} />
        </mesh>
      </group>
      <group name="Bottom_Port_Battery" position={[0, -chassisH / 2 - 0.025, 0.06]}>
        <mesh>
          <cylinderGeometry args={[0.022, 0.022, 0.05, 12]} />
          <meshStandardMaterial color="#10b981" metalness={0.3} roughness={0.45} />
        </mesh>
      </group>
      <group name="Bottom_Port_AC_Out" position={[0.16, -chassisH / 2 - 0.022, 0.04]}>
        <mesh>
          <cylinderGeometry args={[0.02, 0.02, 0.048, 12]} />
          <meshStandardMaterial color="#06b6d4" metalness={0.3} roughness={0.45} />
        </mesh>
      </group>

      {/* 9. Front_Cover_Plate (melayang +0.35m saat exploded) + LCD_Screen_Glass */}
      <group ref={frontCoverRef} name="Front_Cover_Plate" position={[0, 0, chassisD / 2]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[chassisW + 0.01, chassisH + 0.01, 0.024]} />
          <meshStandardMaterial color="#f1f5f9" metalness={0.35} roughness={0.28} />
        </mesh>
        {/* Strip aksen industrial */}
        <mesh position={[0, 0.24, 0.014]}>
          <boxGeometry args={[chassisW - 0.04, 0.032, 0.006]} />
          <meshStandardMaterial color="#0284c7" metalness={0.4} roughness={0.3} />
        </mesh>

        {/* LCD_Screen_Glass */}
        <group name="LCD_Screen_Glass" position={[0, 0.05, 0.015]}>
          <mesh>
            <planeGeometry args={[0.32, 0.2]} />
            <meshBasicMaterial map={lcdTexture} toneMapped={false} />
          </mesh>
          {isExploded && (
            <Html position={[0, 0.16, 0.04]} center zIndexRange={[10, 0]}>
              <div className="pointer-events-none whitespace-nowrap rounded border border-amber-400/70 bg-slate-950/90 px-2 py-0.5 font-mono text-[10px] text-amber-200 shadow">
                Penutup Depan (+0.35m) - Klik ganda untuk tutup
              </div>
            </Html>
          )}
        </group>

        {/* LED indikator status */}
        <mesh position={[-0.14, -0.14, 0.015]}>
          <sphereGeometry args={[0.011, 10, 10]} />
          <meshBasicMaterial
            color={
              liveStatus === 'FAULT'
                ? '#ef4444'
                : liveStatus === 'ONLINE'
                  ? '#10b981'
                  : '#64748b'
            }
          />
        </mesh>
      </group>
    </group>
  );
}
