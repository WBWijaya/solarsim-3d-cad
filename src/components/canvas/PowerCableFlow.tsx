import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useSolarStore } from '@/store/useSolarStore';
import { bosLocalToWorld, getScenarioLayout } from './sceneLayout';

const POWER_FLOW_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Bab VIII.3 Playbook: Fragment Shader Aliran Daya
const POWER_FLOW_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPowerNormalized;
  uniform vec3 uBaseColor;
  uniform vec3 uPulseColor;
  uniform float uIsError;

  varying vec2 vUv;

  void main() {
    float speed = mix(0.0, 3.5, uPowerNormalized);
    float wave = fract(vUv.x * 12.0 - uTime * speed);
    float pulse = smoothstep(0.0, 0.15, wave) * smoothstep(0.35, 0.15, wave);

    vec3 color = mix(uBaseColor, uPulseColor * 1.8, pulse * step(0.01, uPowerNormalized));

    if (uIsError > 0.5) {
      float blink = 0.5 + 0.5 * sin(uTime * 12.0);
      color = mix(vec3(0.4, 0.0, 0.0), vec3(1.0, 0.1, 0.1) * 2.2, blink);
    }

    gl_FragColor = vec4(color, 1.0);
  }
`;

interface CableRunProps {
  points: [number, number, number][];
  radius: number;
  baseColor: string;
  pulseColor: string;
  powerNormalized: number;
  isError: boolean;
  componentId: string;
  onSelect: (id: string) => void;
}

function CableRun({
  points,
  radius,
  baseColor,
  pulseColor,
  powerNormalized,
  isError,
  componentId,
  onSelect,
}: CableRunProps) {
  const materialRef = useRef<THREE.ShaderMaterial | null>(null);

  const geometry = useMemo(() => {
    const vectors = points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    const curve = new THREE.CatmullRomCurve3(vectors, false, 'catmullrom', 0.2);
    return new THREE.TubeGeometry(curve, 36, radius, 8, false);
  }, [points, radius]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPowerNormalized: { value: powerNormalized },
      uBaseColor: { value: new THREE.Color(baseColor) },
      uPulseColor: { value: new THREE.Color(pulseColor) },
      uIsError: { value: isError ? 1.0 : 0.0 },
    }),
    // Inisialisasi sekali; nilai uniform diupdate di useEffect & useFrame
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => {
    if (!materialRef.current) return;
    materialRef.current.uniforms.uPowerNormalized.value = powerNormalized;
    materialRef.current.uniforms.uBaseColor.value.set(baseColor);
    materialRef.current.uniforms.uPulseColor.value.set(pulseColor);
    materialRef.current.uniforms.uIsError.value = isError ? 1.0 : 0.0;
  }, [powerNormalized, baseColor, pulseColor, isError]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame((_, delta) => {
    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value += Math.min(delta, 0.05);
    }
  });

  return (
    <mesh
      geometry={geometry}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(componentId);
      }}
    >
      <shaderMaterial
        ref={materialRef}
        vertexShader={POWER_FLOW_VERTEX_SHADER}
        fragmentShader={POWER_FLOW_FRAGMENT_SHADER}
        uniforms={uniforms}
        toneMapped={false}
      />
    </mesh>
  );
}

export function PowerCableFlow() {
  const scenarioId = useSolarStore((s) => s.scenarioId);
  const topology = useSolarStore((s) => s.topology);
  const timeOfDayHours = useSolarStore((s) => s.timeOfDayHours);
  const hourlyProfile24h = useSolarStore((s) => s.hourlyProfile24h);
  const electricalSummary = useSolarStore((s) => s.electricalSummary);
  const breakersClosed = useSolarStore((s) => s.breakersClosed);
  const validationIssues = useSolarStore((s) => s.validationIssues);
  const visibleLayers = useSolarStore((s) => s.visibleLayers);
  const selectedBatteryId = useSolarStore((s) => s.selectedBatteryId);
  const batteryUnitCount = useSolarStore((s) => s.batteryUnitCount);
  const setSelectedComponent3D = useSolarStore((s) => s.setSelectedComponent3D);

  const layout = useMemo(() => getScenarioLayout(scenarioId), [scenarioId]);

  if (!visibleLayers.layer_wiring) return null;

  const hourIdx = Math.max(0, Math.min(23, Math.floor(timeOfDayHours)));
  const currentHour = hourlyProfile24h[hourIdx] ?? hourlyProfile24h[12];

  const ratedPvW = Math.max(1, electricalSummary.installedPvWp);
  const dcBreakerOn = breakersClosed.dc_mcb_main;
  const acBreakerOn = breakersClosed.ac_mccb_main;
  const battBreakerOn = breakersClosed.battery_breaker;

  const pvPowerNorm = dcBreakerOn
    ? Math.min(1, Math.max(0, currentHour.pvGenerationW / ratedPvW))
    : 0;

  const loadPowerNorm = acBreakerOn
    ? Math.min(1, Math.max(0.08, currentHour.loadDemandW / Math.max(500, electricalSummary.loadSummary.peakLoadW)))
    : 0;

  const battPowerNorm =
    battBreakerOn && selectedBatteryId && batteryUnitCount > 0
      ? Math.min(1, Math.abs(currentHour.batteryPowerW) / Math.max(500, ratedPvW * 0.5))
      : 0;

  const gridPowerNorm =
    topology !== 'OFF_GRID' && acBreakerOn
      ? Math.min(1, Math.abs(currentHour.gridPowerW) / Math.max(500, ratedPvW * 0.6))
      : 0;

  const hasCriticalDcError = validationIssues.some(
    (issue) =>
      issue.severity === 'CRITICAL' &&
      (issue.code === 'ERR_OVERVOLTAGE' || issue.code === 'ERR_OVERCURRENT'),
  );
  const hasCriticalAcError = validationIssues.some(
    (issue) =>
      issue.severity === 'CRITICAL' && issue.code === 'ERR_INVERTER_OVERLOAD',
  );

  // Koordinat terminal 3D
  const arrayExit = layout.arrayExitPoint;
  const combinerTop = bosLocalToWorld(layout, layout.bosLocal.combiner, [0, 0.22, 0.04]);
  const combinerBottom = bosLocalToWorld(layout, layout.bosLocal.combiner, [0, -0.22, 0.04]);
  const sccBottomIn = bosLocalToWorld(layout, layout.bosLocal.scc, [-0.06, -0.18, 0.04]);
  const sccBottomOut = bosLocalToWorld(layout, layout.bosLocal.scc, [0.06, -0.18, 0.04]);
  const invDcIn = bosLocalToWorld(layout, layout.bosLocal.inverter, [-0.14, -0.34, 0.06]);
  const invBattPort = bosLocalToWorld(layout, layout.bosLocal.inverter, [0, -0.34, 0.08]);
  const invAcOut = bosLocalToWorld(layout, layout.bosLocal.inverter, [0.16, -0.34, 0.06]);
  const battTopPort = bosLocalToWorld(layout, layout.bosLocal.battery, [0, 0.28, 0.06]);
  const acPanelIn = bosLocalToWorld(layout, layout.bosLocal.acPanel, [-0.12, -0.26, 0.05]);
  const acPanelGridOut = bosLocalToWorld(layout, layout.bosLocal.acPanel, [0.14, -0.26, 0.05]);
  const gridDropPoint = bosLocalToWorld(layout, layout.bosLocal.acPanel, [0.75, -0.95, 0.05]);

  // 1. Jalur DC PV: Array -> DC Combiner Box
  const pvToCombinerPts: [number, number, number][] = [
    arrayExit,
    [arrayExit[0], Math.max(combinerTop[1] + 0.5, arrayExit[1] - 0.8), combinerTop[2] + 0.12],
    [combinerTop[0], Math.max(combinerTop[1] + 0.45, arrayExit[1] - 1.1), combinerTop[2] + 0.08],
    combinerTop,
  ];

  // 2. Jalur DC Terproteksi: Combiner -> (SCC jika OFF_GRID) -> Inverter
  const combinerToInverterPts: [number, number, number][] =
    topology === 'OFF_GRID'
      ? [
          combinerBottom,
          [combinerBottom[0], combinerBottom[1] - 0.18, combinerBottom[2] + 0.04],
          [sccBottomIn[0], sccBottomIn[1] - 0.18, sccBottomIn[2] + 0.04],
          sccBottomIn,
        ]
      : [
          combinerBottom,
          [combinerBottom[0], combinerBottom[1] - 0.22, combinerBottom[2] + 0.06],
          [invDcIn[0], invDcIn[1] - 0.18, invDcIn[2] + 0.06],
          invDcIn,
        ];

  const sccToInverterPts: [number, number, number][] = [
    sccBottomOut,
    [sccBottomOut[0], sccBottomOut[1] - 0.14, sccBottomOut[2] + 0.06],
    [invDcIn[0], invDcIn[1] - 0.14, invDcIn[2] + 0.06],
    invDcIn,
  ];

  // 3. Jalur DC Baterai: Inverter <-> Battery LiFePO4
  const invToBattPts: [number, number, number][] = [
    invBattPort,
    [invBattPort[0], (invBattPort[1] + battTopPort[1]) / 2, invBattPort[2] + 0.08],
    battTopPort,
  ];

  // 4. Jalur AC Load: Inverter -> AC Panel & kWh Exim
  const invToAcPts: [number, number, number][] = [
    invAcOut,
    [invAcOut[0], invAcOut[1] - 0.18, invAcOut[2] + 0.06],
    [acPanelIn[0], acPanelIn[1] - 0.22, acPanelIn[2] + 0.06],
    acPanelIn,
  ];

  // 5. Jalur Grid PLN: AC Panel / kWh Exim -> Jaringan PLN
  const acToGridPts: [number, number, number][] = [
    acPanelGridOut,
    [acPanelGridOut[0], acPanelGridOut[1] - 0.28, acPanelGridOut[2] + 0.04],
    [gridDropPoint[0], acPanelGridOut[1] - 0.28, gridDropPoint[2]],
    gridDropPoint,
  ];

  const hasBattery = topology !== 'OFF_GRID'
    ? Boolean(selectedBatteryId && batteryUnitCount > 0)
    : Boolean(selectedBatteryId && batteryUnitCount > 0);

  return (
    <group name="Layer_Power_Cables_GLSL">
      {/* DC PV Array -> Combiner (#F59E0B) */}
      <CableRun
        points={pvToCombinerPts}
        radius={0.018}
        baseColor="#7c2d12"
        pulseColor="#F59E0B"
        powerNormalized={pvPowerNorm}
        isError={hasCriticalDcError}
        componentId="mc4_connector"
        onSelect={setSelectedComponent3D}
      />

      {/* DC Combiner -> Inverter / SCC (#F59E0B) */}
      <CableRun
        points={combinerToInverterPts}
        radius={0.016}
        baseColor="#78350f"
        pulseColor="#F59E0B"
        powerNormalized={pvPowerNorm}
        isError={hasCriticalDcError}
        componentId="dc_mcb"
        onSelect={setSelectedComponent3D}
      />

      {/* SCC -> Inverter (khusus OFF_GRID) */}
      {topology === 'OFF_GRID' && (
        <CableRun
          points={sccToInverterPts}
          radius={0.016}
          baseColor="#78350f"
          pulseColor="#F59E0B"
          powerNormalized={pvPowerNorm}
          isError={hasCriticalDcError}
          componentId="scc_mppt"
          onSelect={setSelectedComponent3D}
        />
      )}

      {/* DC Battery (#10B981) */}
      {hasBattery && (
        <CableRun
          points={invToBattPts}
          radius={0.02}
          baseColor="#064e3b"
          pulseColor="#10B981"
          powerNormalized={battPowerNorm}
          isError={false}
          componentId="battery_lifepo4"
          onSelect={setSelectedComponent3D}
        />
      )}

      {/* AC Load (#06B6D4) */}
      <CableRun
        points={invToAcPts}
        radius={0.017}
        baseColor="#164e63"
        pulseColor="#06B6D4"
        powerNormalized={loadPowerNorm}
        isError={hasCriticalAcError}
        componentId="ac_mccb"
        onSelect={setSelectedComponent3D}
      />

      {/* Grid PLN (#8B5CF6) */}
      {topology !== 'OFF_GRID' && (
        <CableRun
          points={acToGridPts}
          radius={0.017}
          baseColor="#3b0764"
          pulseColor="#8B5CF6"
          powerNormalized={gridPowerNorm}
          isError={hasCriticalAcError}
          componentId="kwh_exim"
          onSelect={setSelectedComponent3D}
        />
      )}
    </group>
  );
}
