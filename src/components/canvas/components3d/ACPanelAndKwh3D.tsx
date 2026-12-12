import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useSolarStore } from '@/store/useSolarStore';
import { getKwhMeterLcdTexture } from '../textures';
import { dispatchFocusComponent3D, isCleanPointerClick } from '../sceneLayout';

interface ACPanelAndKwh3DProps {
  position: [number, number, number];
}

export function ACPanelAndKwh3D({ position }: ACPanelAndKwh3DProps) {
  const topology = useSolarStore((s) => s.topology);
  const breakersClosed = useSolarStore((s) => s.breakersClosed);
  const toggleBreaker = useSolarStore((s) => s.toggleBreaker);
  const setSelectedComponent3D = useSolarStore((s) => s.setSelectedComponent3D);

  const isAcMccbClosed = breakersClosed.ac_mccb_main;
  const leverRef = useRef<THREE.Group | null>(null);
  const kwhLcdTex = useMemo(() => getKwhMeterLcdTexture(), []);

  useFrame((_, delta) => {
    if (!leverRef.current) return;
    const targetX = isAcMccbClosed ? -0.42 : 0.42;
    if (Math.abs(leverRef.current.rotation.x - targetX) < 0.0005) return;
    const dt = Math.min(delta, 0.05);
    leverRef.current.rotation.x = THREE.MathUtils.damp(
      leverRef.current.rotation.x,
      targetX,
      10,
      dt,
    );
  });

  return (
    <group name="Root_AC_Panel_And_Kwh" position={position}>
      {/* 1. Panel Distribusi AC + MCCB + Pilot Lamps R/S/T */}
      <group
        name="AC_MCCB_Panel"
        position={[-0.14, 0, 0]}
        onClick={(e) => {
          if (!isCleanPointerClick(e)) return;
          e.stopPropagation();
          setSelectedComponent3D('ac_mccb');
          toggleBreaker('ac_mccb_main');
        }}
        onDoubleClick={(e) => {
          if (!isCleanPointerClick(e)) return;
          e.stopPropagation();
          setSelectedComponent3D('ac_mccb');
          dispatchFocusComponent3D('ac_mccb');
        }}
      >
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.32, 0.44, 0.14]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.45} roughness={0.4} />
        </mesh>
        {/* Jendela MCCB */}
        <mesh position={[0, 0.03, 0.072]}>
          <boxGeometry args={[0.15, 0.19, 0.014]} />
          <meshStandardMaterial color="#1e293b" roughness={0.45} />
        </mesh>
        {/* Indikator ON/OFF + Lampu fasa AC */}
        <mesh position={[0, 0.155, 0.074]}>
          <boxGeometry args={[0.16, 0.022, 0.008]} />
          <meshBasicMaterial color={isAcMccbClosed ? '#06b6d4' : '#ef4444'} />
        </mesh>
        {/* Tuas MCCB AC interaktif */}
        <group ref={leverRef} position={[0, 0.02, 0.082]}>
          <mesh position={[0, 0, 0.018]}>
            <boxGeometry args={[0.06, 0.022, 0.036]} />
            <meshStandardMaterial
              color={isAcMccbClosed ? '#06b6d4' : '#64748b'}
              roughness={0.3}
            />
          </mesh>
        </group>
        {/* Busbar grounding tembaga di bagian bawah panel AC */}
        <mesh position={[0, -0.165, 0.073]}>
          <boxGeometry args={[0.2, 0.024, 0.012]} />
          <meshStandardMaterial color="#b45309" metalness={0.85} roughness={0.28} />
        </mesh>
      </group>

      {/* 2. Meteran kWh Exim PLN 2-Arah (tampil saat ON_GRID / HYBRID) */}
      {topology !== 'OFF_GRID' && (
        <group
          name="Kwh_Exim_PLN_Meter"
          position={[0.2, 0.02, 0]}
          onClick={(e) => {
            if (!isCleanPointerClick(e)) return;
            e.stopPropagation();
            setSelectedComponent3D('kwh_exim');
          }}
          onDoubleClick={(e) => {
            if (!isCleanPointerClick(e)) return;
            e.stopPropagation();
            setSelectedComponent3D('kwh_exim');
            dispatchFocusComponent3D('kwh_exim');
          }}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.22, 0.32, 0.11]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.38} metalness={0.1} />
          </mesh>
          {/* Layar LCD digital kWh Exim bertekstur nyata */}
          <mesh position={[0, 0.052, 0.058]}>
            <planeGeometry args={[0.165, 0.082]} />
            <meshBasicMaterial map={kwhLcdTex} toneMapped={false} />
          </mesh>
          {/* Penutup terminal bawah bersegel */}
          <mesh position={[0, -0.1, 0.058]}>
            <boxGeometry args={[0.18, 0.07, 0.014]} />
            <meshStandardMaterial color="#8b5cf6" roughness={0.35} metalness={0.15} />
          </mesh>
        </group>
      )}
    </group>
  );
}
