import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useSolarStore } from '@/store/useSolarStore';
import { getBatteryFaceplateTexture } from '../textures';
import { dispatchFocusComponent3D, isCleanPointerClick } from '../sceneLayout';

interface BatteryLiFePO43DProps {
  position: [number, number, number];
}

export function BatteryLiFePO43D({ position }: BatteryLiFePO43DProps) {
  const selectedBatteryId = useSolarStore((s) => s.selectedBatteryId);
  const batteryUnitCount = useSolarStore((s) => s.batteryUnitCount);
  const explodedTargets = useSolarStore((s) => s.explodedTargets);
  const breakersClosed = useSolarStore((s) => s.breakersClosed);
  const hourlyProfile24h = useSolarStore((s) => s.hourlyProfile24h);
  const timeOfDayHours = useSolarStore((s) => s.timeOfDayHours);
  const toggleBreaker = useSolarStore((s) => s.toggleBreaker);
  const toggleExplode = useSolarStore((s) => s.toggleExplode);
  const setSelectedComponent3D = useSolarStore((s) => s.setSelectedComponent3D);

  const faceplateTex = useMemo(() => getBatteryFaceplateTexture(), []);
  const topLidRef = useRef<THREE.Group | null>(null);
  const breakerLeverRef = useRef<THREE.Group | null>(null);
  const cellsInstRef = useRef<THREE.InstancedMesh | null>(null);
  const busbarsInstRef = useRef<THREE.InstancedMesh | null>(null);

  const cellGeo = useMemo(() => new THREE.BoxGeometry(0.044, 0.11, 0.12), []);
  const cellMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#0284c7', metalness: 0.45, roughness: 0.32 }),
    [],
  );
  const busbarGeo = useMemo(() => new THREE.BoxGeometry(0.036, 0.008, 0.025), []);
  const busbarMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#d97706', metalness: 0.9, roughness: 0.22 }),
    [],
  );

  useEffect(() => {
    return () => {
      cellGeo.dispose();
      cellMat.dispose();
      busbarGeo.dispose();
      busbarMat.dispose();
    };
  }, [cellGeo, cellMat, busbarGeo, busbarMat]);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 8; col++) {
        const cx = -0.18 + col * 0.051;
        const cz = -0.09 + row * 0.14;
        if (cellsInstRef.current) {
          dummy.position.set(cx, 0, cz);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          cellsInstRef.current.setMatrixAt(idx, dummy.matrix);
        }
        if (busbarsInstRef.current) {
          dummy.position.set(cx, 0.058, cz);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          busbarsInstRef.current.setMatrixAt(idx, dummy.matrix);
        }
        idx++;
      }
    }
    if (cellsInstRef.current) cellsInstRef.current.instanceMatrix.needsUpdate = true;
    if (busbarsInstRef.current) busbarsInstRef.current.instanceMatrix.needsUpdate = true;
  }, [selectedBatteryId, batteryUnitCount]);

  const isExploded = Boolean(explodedTargets.battery_1);
  const isBattBreakerClosed = breakersClosed.battery_breaker;

  const hourIdx = Math.max(0, Math.min(23, Math.floor(timeOfDayHours)));
  const currentHour = hourlyProfile24h[hourIdx] ?? hourlyProfile24h[12];
  const socPct = currentHour.batterySocPct;

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    // Top_Lid_Removable terangkat +0.25m saat exploded
    const targetLidY = isExploded ? 0.25 : 0;
    if (
      topLidRef.current &&
      Math.abs(topLidRef.current.position.y - targetLidY) > 0.0005
    ) {
      topLidRef.current.position.y = THREE.MathUtils.damp(
        topLidRef.current.position.y,
        targetLidY,
        6,
        dt,
      );
    }
    const targetLeverX = isBattBreakerClosed ? -0.42 : 0.42;
    if (
      breakerLeverRef.current &&
      Math.abs(breakerLeverRef.current.rotation.x - targetLeverX) > 0.0005
    ) {
      breakerLeverRef.current.rotation.x = THREE.MathUtils.damp(
        breakerLeverRef.current.rotation.x,
        targetLeverX,
        10,
        dt,
      );
    }
  });

  if (!selectedBatteryId || batteryUnitCount <= 0) return null;

  const visibleStacks = Math.min(4, Math.max(1, batteryUnitCount));
  const unitW = 0.48;
  const unitH = 0.16;
  const unitD = 0.42;
  const stackGap = 0.02;

  const topUnitY = (visibleStacks - 1) * (unitH + stackGap);
  const litSocBars = Math.round((socPct / 100) * 4);

  return (
    <group
      name="Root_Battery"
      position={position}
      onClick={(e) => {
        if (!isCleanPointerClick(e)) return;
        e.stopPropagation();
        setSelectedComponent3D('battery_lifepo4');
      }}
      onDoubleClick={(e) => {
        if (!isCleanPointerClick(e)) return;
        e.stopPropagation();
        setSelectedComponent3D('battery_lifepo4');
        toggleExplode('battery_1');
        dispatchFocusComponent3D('battery_lifepo4');
      }}
    >
      {/* Tumpukan unit bawah (jika batteryUnitCount > 1) */}
      {Array.from({ length: visibleStacks - 1 }).map((_, idx) => {
        const y = idx * (unitH + stackGap);
        return (
          <group key={idx} name={`Rackmount_Stack_Unit_${idx + 1}`} position={[0, y, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[unitW, unitH, unitD]} />
              <meshStandardMaterial color="#1e293b" metalness={0.62} roughness={0.38} />
            </mesh>
            <mesh position={[0, 0, unitD / 2 + 0.003]}>
              <planeGeometry args={[unitW - 0.04, unitH - 0.03]} />
              <meshBasicMaterial map={faceplateTex} />
            </mesh>
          </group>
        );
      })}

      {/* Unit Teratas: Full Explodable Hierarchy */}
      <group name="Rackmount_Case_3U" position={[0, topUnitY, 0]}>
        {/* Alas & dinding samping + belakang */}
        <mesh position={[0, -unitH / 2 + 0.008, 0]} castShadow receiveShadow>
          <boxGeometry args={[unitW, 0.016, unitD]} />
          <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.35} />
        </mesh>
        <mesh position={[-unitW / 2 + 0.008, 0, 0]} castShadow>
          <boxGeometry args={[0.016, unitH, unitD]} />
          <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.38} />
        </mesh>
        <mesh position={[unitW / 2 - 0.008, 0, 0]} castShadow>
          <boxGeometry args={[0.016, unitH, unitD]} />
          <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.38} />
        </mesh>
        <mesh position={[0, 0, -unitD / 2 + 0.008]} castShadow>
          <boxGeometry args={[unitW, unitH, 0.016]} />
          <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.35} />
        </mesh>
        {/* Pelat depan */}
        <mesh position={[0, 0, unitD / 2 - 0.008]} castShadow>
          <boxGeometry args={[unitW, unitH, 0.016]} />
          <meshStandardMaterial color="#0f172a" metalness={0.55} roughness={0.4} />
        </mesh>
        <mesh position={[-0.06, 0, unitD / 2 + 0.003]}>
          <planeGeometry args={[0.31, 0.11]} />
          <meshBasicMaterial map={faceplateTex} />
        </mesh>

        {/* Prismatic_Cells_16S & BMS (hanya dirender saat Exploded untuk optimasi draw calls) */}
        <group visible={isExploded}>
          <group name="Prismatic_Cells_16S" position={[0, -0.01, -0.02]}>
            <instancedMesh ref={cellsInstRef} args={[cellGeo, cellMat, 16]} />
            <instancedMesh ref={busbarsInstRef} args={[busbarGeo, busbarMat, 16]} />
          </group>

          {/* BMS_Smart_Board */}
          <group name="BMS_Smart_Board" position={[0, 0.02, 0.145]}>
            <mesh>
              <boxGeometry args={[0.36, 0.075, 0.018]} />
              <meshStandardMaterial color="#047857" metalness={0.25} roughness={0.45} />
            </mesh>
            <mesh position={[-0.08, 0, 0.012]}>
              <boxGeometry args={[0.08, 0.04, 0.008]} />
              <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.4} />
            </mesh>
          </group>
        </group>

        {/* Front_Breaker_125A (KLIK -> toggleBreaker('battery_breaker')) */}
        <group
          name="Front_Breaker_125A"
          position={[0.15, 0.005, unitD / 2 + 0.01]}
          onClick={(e) => {
            if (!isCleanPointerClick(e)) return;
            e.stopPropagation();
            setSelectedComponent3D('battery_lifepo4');
            toggleBreaker('battery_breaker');
          }}
          onDoubleClick={(e) => {
            if (!isCleanPointerClick(e)) return;
            e.stopPropagation();
            setSelectedComponent3D('battery_lifepo4');
            dispatchFocusComponent3D('battery_lifepo4');
          }}
        >
          <mesh>
            <boxGeometry args={[0.056, 0.076, 0.022]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.4} />
          </mesh>
          <group ref={breakerLeverRef} position={[0, 0, 0.012]}>
            <mesh position={[0, 0, 0.014]}>
              <boxGeometry args={[0.036, 0.016, 0.028]} />
              <meshStandardMaterial
                color={isBattBreakerClosed ? '#10b981' : '#ef4444'}
                roughness={0.3}
              />
            </mesh>
          </group>
        </group>

        {/* Front_SOC_LEDs */}
        <group name="Front_SOC_LEDs" position={[-0.04, -0.045, unitD / 2 + 0.006]}>
          {[0, 1, 2, 3].map((barIdx) => (
            <mesh key={barIdx} position={[barIdx * 0.026, 0, 0]}>
              <boxGeometry args={[0.016, 0.01, 0.006]} />
              <meshBasicMaterial
                color={
                  isBattBreakerClosed && barIdx < litSocBars
                    ? '#10b981'
                    : '#334155'
                }
              />
            </mesh>
          ))}
        </group>

        {/* Terminal_Pos_Red & Terminal_Neg_Black */}
        <mesh name="Terminal_Pos_Red" position={[0.205, 0.032, unitD / 2 + 0.015]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.028, 12]} />
          <meshStandardMaterial color="#dc2626" metalness={0.3} roughness={0.4} />
        </mesh>
        <mesh name="Terminal_Neg_Black" position={[0.205, -0.028, unitD / 2 + 0.015]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.028, 12]} />
          <meshStandardMaterial color="#0f172a" metalness={0.3} roughness={0.4} />
        </mesh>

        {/* Top_Lid_Removable (terangkat +0.25m saat exploded) */}
        <group ref={topLidRef} name="Top_Lid_Removable" position={[0, 0, 0]}>
          <mesh position={[0, unitH / 2 + 0.006, 0]} castShadow>
            <boxGeometry args={[unitW + 0.008, 0.014, unitD + 0.008]} />
            <meshStandardMaterial color="#334155" metalness={0.68} roughness={0.32} />
          </mesh>
          {isExploded && (
            <Html position={[0, unitH / 2 + 0.07, 0]} center zIndexRange={[10, 0]}>
              <div className="pointer-events-none whitespace-nowrap rounded border border-emerald-400/70 bg-slate-950/90 px-2 py-0.5 font-mono text-[10px] text-emerald-200 shadow">
                16S LiFePO4 ({batteryUnitCount}x Unit) | SoC {Math.round(socPct)}% | Breaker: {isBattBreakerClosed ? 'ON' : 'OFF'}
              </div>
            </Html>
          )}
        </group>
      </group>
    </group>
  );
}
