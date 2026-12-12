import { useEffect, useMemo } from 'react';
import { resolveScc, useSolarStore } from '@/store/useSolarStore';
import { createLcdScreenTexture } from '../textures';
import { dispatchFocusComponent3D, isCleanPointerClick } from '../sceneLayout';

interface SCCMppt3DProps {
  position: [number, number, number];
}

export function SCCMppt3D({ position }: SCCMppt3DProps) {
  const topology = useSolarStore((s) => s.topology);
  const selectedSccId = useSolarStore((s) => s.selectedSccId);
  const electricalSummary = useSolarStore((s) => s.electricalSummary);
  const hourlyProfile24h = useSolarStore((s) => s.hourlyProfile24h);
  const timeOfDayHours = useSolarStore((s) => s.timeOfDayHours);
  const breakersClosed = useSolarStore((s) => s.breakersClosed);
  const setSelectedComponent3D = useSolarStore((s) => s.setSelectedComponent3D);

  // Render SCC MPPT hanya jika benar-benar dipakai pada topologi OFF_GRID (tidak memunculkan objek fiktif)
  const shouldRender = topology === 'OFF_GRID';
  const sccSpec = useMemo(() => resolveScc(selectedSccId), [selectedSccId]);

  const hourIdx = Math.max(0, Math.min(23, Math.floor(timeOfDayHours)));
  const currentHour = hourlyProfile24h[hourIdx] ?? hourlyProfile24h[12];
  const isOnline = breakersClosed.dc_mcb_main;

  const lcdTex = useMemo(
    () =>
      createLcdScreenTexture({
        title: sccSpec ? `SCC ${sccSpec.type}` : 'MPPT 150/60',
        pvKw: isOnline ? currentHour.pvGenerationW / 1000 : 0,
        voltageV: electricalSummary.vmpHotV,
        currentA: electricalSummary.impTotalA,
        socPct: currentHour.batterySocPct,
        status: isOnline ? 'ONLINE' : 'OFFLINE',
        accentColor: '#3b82f6',
      }),
    [
      sccSpec,
      isOnline,
      currentHour.pvGenerationW,
      currentHour.batterySocPct,
      electricalSummary.vmpHotV,
      electricalSummary.impTotalA,
    ],
  );

  useEffect(() => {
    return () => {
      lcdTex.dispose();
    };
  }, [lcdTex]);

  if (!shouldRender) return null;

  return (
    <group
      name="Root_SCC_MPPT"
      position={position}
      onClick={(e) => {
        if (!isCleanPointerClick(e)) return;
        e.stopPropagation();
        setSelectedComponent3D('scc_mppt');
      }}
      onDoubleClick={(e) => {
        if (!isCleanPointerClick(e)) return;
        e.stopPropagation();
        setSelectedComponent3D('scc_mppt');
        dispatchFocusComponent3D('scc_mppt');
      }}
    >
      {/* Bodi Aluminium Biru Victron-style */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.28, 0.34, 0.12]} />
        <meshStandardMaterial color="#1d4ed8" metalness={0.55} roughness={0.32} />
      </mesh>
      {/* Heatsink atas/bawah */}
      <mesh position={[0, 0, -0.068]}>
        <boxGeometry args={[0.26, 0.36, 0.02]} />
        <meshStandardMaterial color="#64748b" metalness={0.85} roughness={0.28} />
      </mesh>
      {/* Layar LCD mini */}
      <mesh position={[0, 0.04, 0.063]}>
        <planeGeometry args={[0.2, 0.12]} />
        <meshBasicMaterial map={lcdTex} toneMapped={false} />
      </mesh>
      {/* Terminal blok bawah PV +/- & Battery +/- */}
      {[-0.08, -0.03, 0.03, 0.08].map((tx, idx) => (
        <mesh key={idx} position={[tx, -0.18, 0.01]}>
          <cylinderGeometry args={[0.011, 0.011, 0.032, 10]} />
          <meshStandardMaterial
            color={idx % 2 === 0 ? '#dc2626' : '#0f172a'}
            roughness={0.5}
          />
        </mesh>
      ))}
    </group>
  );
}
