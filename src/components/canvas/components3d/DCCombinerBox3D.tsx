import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useSolarStore } from '@/store/useSolarStore';
import { getCombinerLabelTexture } from '../textures';
import { dispatchFocusComponent3D, isCleanPointerClick } from '../sceneLayout';
import {
  createCombinerEnclosureGeometry,
  createCombinerGlandsGeometry,
  createMc4PairBodyGeometry,
} from './mountingGeometries';

interface DCCombinerBox3DProps {
  position: [number, number, number];
}

export function DCCombinerBox3D({ position }: DCCombinerBox3DProps) {
  const explodedTargets = useSolarStore((s) => s.explodedTargets);
  const breakersClosed = useSolarStore((s) => s.breakersClosed);
  const toggleBreaker = useSolarStore((s) => s.toggleBreaker);
  const toggleExplode = useSolarStore((s) => s.toggleExplode);
  const setSelectedComponent3D = useSolarStore((s) => s.setSelectedComponent3D);

  const isExploded = Boolean(explodedTargets.combiner_1);
  const isDcMcbClosed = breakersClosed.dc_mcb_main;

  const doorHingeRef = useRef<THREE.Group | null>(null);
  const mcbLeverRef = useRef<THREE.Group | null>(null);

  const labelTexture = useMemo(() => getCombinerLabelTexture(), []);

  const boxW = 0.42;
  const boxH = 0.38;
  const boxD = 0.16;

  // Geometri tergabung untuk menghemat 7 draw calls WebGL sekaligus tetap detail tinggi
  const enclosureGeo = useMemo(
    () => createCombinerEnclosureGeometry(boxW, boxH, boxD),
    [boxW, boxH, boxD],
  );
  const glandsGeo = useMemo(() => createCombinerGlandsGeometry(), []);
  const mc4BodyGeo = useMemo(() => createMc4PairBodyGeometry(), []);

  useEffect(() => {
    return () => {
      enclosureGeo.dispose();
      glandsGeo.dispose();
      mc4BodyGeo.dispose();
    };
  }, [enclosureGeo, glandsGeo, mc4BodyGeo]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    // Pintu transparan berotasi 0 deg -> -110 deg pada engsel kiri
    const targetDoorAngle = isExploded ? (-110 * Math.PI) / 180 : 0;
    if (
      doorHingeRef.current &&
      Math.abs(doorHingeRef.current.rotation.y - targetDoorAngle) > 0.0005
    ) {
      doorHingeRef.current.rotation.y = THREE.MathUtils.damp(
        doorHingeRef.current.rotation.y,
        targetDoorAngle,
        6,
        dt,
      );
    }

    // Tuas MCB DC: ON (+28 deg ke atas) vs OFF (-28 deg ke bawah)
    const targetLeverX = isDcMcbClosed ? -0.45 : 0.45;
    if (
      mcbLeverRef.current &&
      Math.abs(mcbLeverRef.current.rotation.x - targetLeverX) > 0.0005
    ) {
      mcbLeverRef.current.rotation.x = THREE.MathUtils.damp(
        mcbLeverRef.current.rotation.x,
        targetLeverX,
        10,
        dt,
      );
    }
  });

  return (
    <group
      name="Root_Combiner"
      position={position}
      onClick={(e) => {
        if (!isCleanPointerClick(e)) return;
        e.stopPropagation();
        setSelectedComponent3D('dc_combiner_box');
      }}
      onDoubleClick={(e) => {
        if (!isCleanPointerClick(e)) return;
        e.stopPropagation();
        setSelectedComponent3D('dc_combiner_box');
        toggleExplode('combiner_1');
        dispatchFocusComponent3D('dc_combiner_box');
      }}
    >
      {/* 1. IP65_Enclosure_Box (1 draw call) */}
      <mesh name="IP65_Enclosure_Box" geometry={enclosureGeo} castShadow receiveShadow>
        <meshStandardMaterial color="#cbd5e1" roughness={0.45} metalness={0.15} />
      </mesh>

      {/* 2. DIN_Rail_35mm */}
      <mesh name="DIN_Rail_35mm" position={[0, 0.01, -0.05]}>
        <boxGeometry args={[0.35, 0.035, 0.012]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.28} />
      </mesh>

      {/* 3. DC_Fuse_Holders_1000V */}
      <group
        name="DC_Fuse_Holders_1000V"
        position={[-0.12, 0.01, -0.015]}
        onClick={(e) => {
          if (!isCleanPointerClick(e)) return;
          e.stopPropagation();
          setSelectedComponent3D('dc_fuse');
        }}
        onDoubleClick={(e) => {
          if (!isCleanPointerClick(e)) return;
          e.stopPropagation();
          setSelectedComponent3D('dc_fuse');
          dispatchFocusComponent3D('dc_fuse');
        }}
      >
        <mesh position={[-0.022, 0, 0]}>
          <boxGeometry args={[0.036, 0.095, 0.058]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.4} />
        </mesh>
        <mesh position={[0.022, 0, 0]}>
          <boxGeometry args={[0.036, 0.095, 0.058]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0, 0.032]}>
          <boxGeometry args={[0.072, 0.028, 0.01]} />
          <meshStandardMaterial color="#0f172a" roughness={0.5} />
        </mesh>
      </group>

      {/* 4. DC_SPD_Type2_Red */}
      <group
        name="DC_SPD_Type2_Red"
        position={[-0.01, 0.01, -0.015]}
        onClick={(e) => {
          if (!isCleanPointerClick(e)) return;
          e.stopPropagation();
          setSelectedComponent3D('dc_spd');
        }}
        onDoubleClick={(e) => {
          if (!isCleanPointerClick(e)) return;
          e.stopPropagation();
          setSelectedComponent3D('dc_spd');
          dispatchFocusComponent3D('dc_spd');
        }}
      >
        <mesh>
          <boxGeometry args={[0.078, 0.095, 0.062]} />
          <meshStandardMaterial color="#dc2626" roughness={0.38} metalness={0.12} />
        </mesh>
        <mesh position={[0, 0.026, 0.033]}>
          <boxGeometry args={[0.048, 0.016, 0.004]} />
          <meshBasicMaterial color="#10b981" />
        </mesh>
      </group>

      {/* 5. DC_MCB_2P_63A */}
      <group
        name="DC_MCB_2P_63A"
        position={[0.11, 0.01, -0.015]}
        onClick={(e) => {
          if (!isCleanPointerClick(e)) return;
          e.stopPropagation();
          setSelectedComponent3D('dc_mcb');
          toggleBreaker('dc_mcb_main');
        }}
        onDoubleClick={(e) => {
          if (!isCleanPointerClick(e)) return;
          e.stopPropagation();
          setSelectedComponent3D('dc_mcb');
          dispatchFocusComponent3D('dc_mcb');
        }}
      >
        <mesh>
          <boxGeometry args={[0.076, 0.098, 0.064]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.028, 0.034]}>
          <boxGeometry args={[0.04, 0.012, 0.004]} />
          <meshBasicMaterial color={isDcMcbClosed ? '#ef4444' : '#10b981'} />
        </mesh>
        <group ref={mcbLeverRef} position={[0, -0.005, 0.032]}>
          <mesh position={[0, 0, 0.018]}>
            <boxGeometry args={[0.056, 0.018, 0.036]} />
            <meshStandardMaterial
              color={isDcMcbClosed ? '#0284c7' : '#64748b'}
              roughness={0.3}
            />
          </mesh>
        </group>
        {isExploded && (
          <Html position={[0.03, 0.09, 0.05]} center zIndexRange={[10, 0]}>
            <div className="pointer-events-none whitespace-nowrap rounded border border-amber-400/70 bg-slate-950/90 px-1.5 py-0.5 font-mono text-[10px] text-amber-200 shadow">
              MCB DC: {isDcMcbClosed ? 'ON' : 'OFF'} (Klik)
            </div>
          </Html>
        )}
      </group>

      {/* 6. Cable_Glands_PG11 (4 port bawah: 2 input MC4 kiri + 2 output DC kanan, 1 draw call) */}
      <mesh
        name="Cable_Glands_PG11"
        geometry={glandsGeo}
        position={[0, -boxH / 2 - 0.018, 0.025]}
      >
        <meshStandardMaterial color="#334155" roughness={0.5} />
      </mesh>

      {/* 6b. MC4_Input_Connectors (Pasangan Konektor MC4 IP67 di port gland bawah kiri: 2 draw calls) */}
      <group
        name="MC4_Input_Connectors"
        position={[-0.08, -boxH / 2 - 0.046, 0.025]}
        onClick={(e) => {
          if (!isCleanPointerClick(e)) return;
          e.stopPropagation();
          setSelectedComponent3D('mc4_connector');
        }}
        onDoubleClick={(e) => {
          if (!isCleanPointerClick(e)) return;
          e.stopPropagation();
          setSelectedComponent3D('mc4_connector');
          dispatchFocusComponent3D('mc4_connector');
        }}
      >
        {/* Bodi PPO isolasi utama + mur kelenjar kompresi IP67 + leher kabel bawah (1 draw call) */}
        <mesh geometry={mc4BodyGeo}>
          <meshStandardMaterial color="#18181b" roughness={0.42} metalness={0.14} />
        </mesh>
        {/* Cincin polaritas merah (+) pada snap-latch konektor positif (-0.04 lokal = -0.12 box) */}
        <mesh position={[-0.04, -0.004, 0]}>
          <cylinderGeometry args={[0.0138, 0.0138, 0.015, 12]} />
          <meshStandardMaterial color="#dc2626" roughness={0.35} />
        </mesh>
      </group>

      {/* 7. Transparent_Door_Hinged */}
      <group
        ref={doorHingeRef}
        name="Transparent_Door_Hinged"
        position={[-boxW / 2, 0, boxD / 2]}
      >
        <mesh position={[boxW / 2, 0, 0.008]}>
          <boxGeometry args={[boxW, boxH, 0.012]} />
          <meshPhysicalMaterial
            color="#bae6fd"
            transparent
            opacity={0.28}
            roughness={0.08}
            metalness={0.1}
            clearcoat={1}
          />
        </mesh>
        <mesh position={[boxW / 2, -0.115, 0.016]}>
          <planeGeometry args={[0.28, 0.11]} />
          <meshBasicMaterial map={labelTexture} />
        </mesh>
      </group>
    </group>
  );
}
