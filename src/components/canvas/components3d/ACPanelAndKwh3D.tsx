import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useSolarStore } from '@/store/useSolarStore';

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

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const targetX = isAcMccbClosed ? -0.42 : 0.42;
    if (leverRef.current) {
      leverRef.current.rotation.x = THREE.MathUtils.damp(
        leverRef.current.rotation.x,
        targetX,
        10,
        dt,
      );
    }
  });

  return (
    <group name="Root_AC_Panel_And_Kwh" position={position}>
      {/* 1. Panel Distribusi AC + MCCB */}
      <group
        name="AC_MCCB_Panel"
        position={[-0.14, 0, 0]}
        onClick={(e) => {
          e.stopPropagation();
          setSelectedComponent3D('ac_mccb');
          toggleBreaker('ac_mccb_main');
        }}
      >
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.32, 0.44, 0.14]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.45} roughness={0.4} />
        </mesh>
        {/* Jendela MCCB */}
        <mesh position={[0, 0.04, 0.072]}>
          <boxGeometry args={[0.14, 0.18, 0.014]} />
          <meshStandardMaterial color="#1e293b" roughness={0.45} />
        </mesh>
        {/* Indikator ON/OFF */}
        <mesh position={[0, 0.1, 0.082]}>
          <boxGeometry args={[0.05, 0.014, 0.005]} />
          <meshBasicMaterial color={isAcMccbClosed ? '#06b6d4' : '#ef4444'} />
        </mesh>
        {/* Tuas MCCB AC interaktif */}
        <group ref={leverRef} position={[0, 0.03, 0.082]}>
          <mesh position={[0, 0, 0.018]}>
            <boxGeometry args={[0.06, 0.022, 0.036]} />
            <meshStandardMaterial
              color={isAcMccbClosed ? '#06b6d4' : '#64748b'}
              roughness={0.3}
            />
          </mesh>
        </group>
      </group>

      {/* 2. Meteran kWh Exim PLN (tampil saat ON_GRID / HYBRID) */}
      {topology !== 'OFF_GRID' && (
        <group
          name="Kwh_Exim_PLN_Meter"
          position={[0.2, 0.02, 0]}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedComponent3D('kwh_exim');
          }}
        >
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.22, 0.3, 0.11]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.38} metalness={0.1} />
          </mesh>
          {/* Layar LCD digital kWh Exim */}
          <mesh position={[0, 0.045, 0.058]}>
            <boxGeometry args={[0.15, 0.075, 0.006]} />
            <meshBasicMaterial color="#0f172a" />
          </mesh>
          <mesh position={[0, 0.045, 0.062]}>
            <planeGeometry args={[0.135, 0.055]} />
            <meshBasicMaterial color="#38bdf8" />
          </mesh>
          {/* Strip ungu identitas Grid PLN Exim */}
          <mesh position={[0, -0.09, 0.058]}>
            <boxGeometry args={[0.18, 0.03, 0.005]} />
            <meshStandardMaterial color="#8b5cf6" roughness={0.35} />
          </mesh>
        </group>
      )}
    </group>
  );
}
