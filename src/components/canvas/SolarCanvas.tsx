import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  ContactShadows,
  Environment,
  Grid,
  Lightformer,
  Line,
  PerformanceMonitor,
} from '@react-three/drei';
import * as THREE from 'three';
import { useSolarStore } from '@/store/useSolarStore';
import type { ScenarioId } from '@/types/solar';
import {
  disposeAllProceduralTextures,
  getCompassMarkerTexture,
  getSunHaloTexture,
  setMaxTextureAnisotropy,
} from './textures';
import { getScenarioLayout } from './sceneLayout';
import {
  computeSolarLightingState,
  computeSunArcPoints,
  type SolarLightingState,
} from './solarLighting';
import { Environments3D } from './Environments3D';
import { CameraRig } from './CameraRig';
import { PowerCableFlow } from './PowerCableFlow';
import { ComponentFocusBeacon } from './ComponentFocusBeacon';
import { PVArrayInstanced } from './components3d/PVArrayInstanced';
import { HybridInverter3D } from './components3d/HybridInverter3D';
import { DCCombinerBox3D } from './components3d/DCCombinerBox3D';
import { BatteryLiFePO43D } from './components3d/BatteryLiFePO43D';
import { SCCMppt3D } from './components3d/SCCMppt3D';
import { ACPanelAndKwh3D } from './components3d/ACPanelAndKwh3D';

export interface SolarSimPerfTelemetry {
  drawCalls: number;
  triangles: number;
  fps: number;
  paused?: boolean;
}

export interface SolarCanvasProps {
  /** Jika true, loop WebGL dijeda (frameloop="never") agar Wizard ringan & responsif */
  isWizardOpen?: boolean;
  /** Alias eksplisit untuk menjeda loop WebGL */
  paused?: boolean;
  /** Dipanggil setelah WebGL Canvas terbentuk dan frame pertama selesai dirender */
  onSceneReady?: () => void;
  /** Dipanggil setelah pergantian skenario selesai dirender di GPU */
  onScenarioSettled?: (scenarioId: ScenarioId) => void;
}

declare global {
  interface Window {
    __SOLARSIM_PERF__?: SolarSimPerfTelemetry;
    __SOLARSIM_CANVAS_PAUSED__?: boolean;
    __SOLARSIM_SMOOTH_HOUR__?: number;
  }
}

function PerfTelemetryBridge({ isPaused }: { isPaused: boolean }) {
  const { gl, invalidate } = useThree();
  const framesRef = useRef(0);
  const lastSampleRef = useRef(performance.now());
  const fpsRef = useRef(60);

  useFrame(() => {
    if (isPaused) return;
    framesRef.current += 1;
    const now = performance.now();
    const elapsed = now - lastSampleRef.current;

    if (elapsed >= 500) {
      fpsRef.current = Math.round((framesRef.current * 1000) / elapsed);
      framesRef.current = 0;
      lastSampleRef.current = now;
    }

    if (typeof window !== 'undefined') {
      window.__SOLARSIM_PERF__ = {
        drawCalls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        fps: fpsRef.current,
        paused: false,
      };
    }
  });

  useEffect(() => {
    // Sinkronkan anisotropy maksimum GPU untuk seluruh tekstur (anti-moiré zoom-out)
    setMaxTextureAnisotropy(gl.capabilities.getMaxAnisotropy());
    return () => {
      if (typeof window !== 'undefined') {
        delete window.__SOLARSIM_PERF__;
      }
    };
  }, [gl]);

  // Saat keluar dari mode jeda (Wizard ditutup), picu frame segar segera & reset timer FPS
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.__SOLARSIM_CANVAS_PAUSED__ = isPaused;
      if (isPaused && window.__SOLARSIM_PERF__) {
        window.__SOLARSIM_PERF__ = {
          ...window.__SOLARSIM_PERF__,
          paused: true,
        };
      }
    }
    if (!isPaused) {
      framesRef.current = 0;
      lastSampleRef.current = performance.now();
      invalidate();
    }
  }, [isPaused, invalidate]);

  return null;
}

/**
 * Memberi sinyal kesiapan frame pertama WebGL (`onSceneReady`) dan selesainya pergantian skenario (`onScenarioSettled`)
 * setelah 2 frame GPU selesai dirender agar tabir blur-dissolve di App.tsx memudar tepat waktu tanpa lompatan.
 */
function SceneLifecycleNotifier({
  isPaused,
  scenarioId,
  onSceneReady,
  onScenarioSettled,
}: {
  isPaused: boolean;
  scenarioId: ScenarioId;
  onSceneReady?: () => void;
  onScenarioSettled?: (scenarioId: ScenarioId) => void;
}) {
  const onSceneReadyRef = useRef(onSceneReady);
  const onScenarioSettledRef = useRef(onScenarioSettled);
  onSceneReadyRef.current = onSceneReady;
  onScenarioSettledRef.current = onScenarioSettled;

  const hasFiredReadyRef = useRef(false);
  const readyFramesRef = useRef(0);
  const pendingScenarioRef = useRef<ScenarioId | null>(null);
  const scenarioFramesRef = useRef(0);
  const prevScenarioRef = useRef<ScenarioId>(scenarioId);

  useEffect(() => {
    if (prevScenarioRef.current !== scenarioId) {
      prevScenarioRef.current = scenarioId;
      pendingScenarioRef.current = scenarioId;
      scenarioFramesRef.current = 0;
    }
  }, [scenarioId]);

  useFrame(() => {
    if (isPaused) return;

    if (!hasFiredReadyRef.current) {
      readyFramesRef.current += 1;
      if (readyFramesRef.current >= 2) {
        hasFiredReadyRef.current = true;
        onSceneReadyRef.current?.();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('solarsim:scene-ready', { detail: { scenarioId } }),
          );
        }
      }
    }

    if (pendingScenarioRef.current !== null) {
      scenarioFramesRef.current += 1;
      if (scenarioFramesRef.current >= 2) {
        const settledId = pendingScenarioRef.current;
        pendingScenarioRef.current = null;
        onScenarioSettledRef.current?.(settledId);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('solarsim:scenario-settled', {
              detail: { scenarioId: settledId },
            }),
          );
        }
      }
    }
  });

  return null;
}

/**
 * Lantai Studio CAD Grid (mayor 5m, minor 1m) + penanda kompas U / S / T / B yang beradaptasi lembut siang-malam.
 */
function CadStudioFloor({
  gridExtent,
  compassRadius,
  themeMode,
  nightGlowFactor,
  floorMatRef,
}: {
  gridExtent: number;
  compassRadius: number;
  themeMode: 'light' | 'dark';
  nightGlowFactor: number;
  floorMatRef: MutableRefObject<THREE.MeshStandardMaterial | null>;
}) {
  const effectiveCompassTheme: 'light' | 'dark' =
    nightGlowFactor > 0.55 ? 'dark' : themeMode;
  const texU = useMemo(
    () => getCompassMarkerTexture('U', effectiveCompassTheme),
    [effectiveCompassTheme],
  );
  const texS = useMemo(
    () => getCompassMarkerTexture('S', effectiveCompassTheme),
    [effectiveCompassTheme],
  );
  const texT = useMemo(
    () => getCompassMarkerTexture('T', effectiveCompassTheme),
    [effectiveCompassTheme],
  );
  const texB = useMemo(
    () => getCompassMarkerTexture('B', effectiveCompassTheme),
    [effectiveCompassTheme],
  );

  const isDarkSurface = themeMode === 'dark' || nightGlowFactor > 0.55;
  const initialFloorHex = themeMode === 'light' ? '#f4f4f2' : '#18181b';
  const markerSize = Math.max(2.2, Math.min(4.8, compassRadius * 0.11));

  return (
    <group name="Studio_CAD_Floor_And_Compass">
      {/* Bidang dasar matte studio agar bayangan tetap diterima di luar tapak */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.055, 0]}
        receiveShadow
      >
        <planeGeometry args={[gridExtent * 2.5, gridExtent * 2.5]} />
        <meshStandardMaterial
          ref={floorMatRef}
          color={initialFloorHex}
          roughness={0.96}
          metalness={0.0}
        />
      </mesh>

      {/* Grid Teknikal CAD: minor 1m, mayor 5m */}
      <Grid
        position={[0, -0.04, 0]}
        args={[gridExtent * 2, gridExtent * 2]}
        cellSize={1}
        cellThickness={0.55}
        cellColor={isDarkSurface ? '#252b38' : '#d4d4d8'}
        sectionSize={5}
        sectionThickness={1.15}
        sectionColor={isDarkSurface ? '#3f495e' : '#a1a1aa'}
        fadeDistance={gridExtent * 1.15}
        fadeStrength={1.6}
        infiniteGrid={false}
      />

      {/* Penanda Kompas Arah Mata Angin (U = -Z, S = +Z, T = +X, B = -X) */}
      <mesh
        name="Compass_North_U"
        position={[0, 0.015, -compassRadius]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[markerSize, markerSize]} />
        <meshBasicMaterial map={texU} transparent depthWrite={false} />
      </mesh>
      <mesh
        name="Compass_South_S"
        position={[0, 0.015, compassRadius]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[markerSize, markerSize]} />
        <meshBasicMaterial map={texS} transparent depthWrite={false} />
      </mesh>
      <mesh
        name="Compass_East_T"
        position={[compassRadius, 0.015, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[markerSize, markerSize]} />
        <meshBasicMaterial map={texT} transparent depthWrite={false} />
      </mesh>
      <mesh
        name="Compass_West_B"
        position={[-compassRadius, 0.015, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[markerSize, markerSize]} />
        <meshBasicMaterial map={texB} transparent depthWrite={false} />
      </mesh>
    </group>
  );
}

function SolarSceneContent({
  isPaused,
  onSceneReady,
  onScenarioSettled,
}: {
  isPaused: boolean;
  onSceneReady?: () => void;
  onScenarioSettled?: (scenarioId: ScenarioId) => void;
}) {
  const { scene } = useThree();
  const scenarioId = useSolarStore((s) => s.scenarioId);
  const timeOfDayHours = useSolarStore((s) => s.timeOfDayHours);
  const hourlyProfile24h = useSolarStore((s) => s.hourlyProfile24h);
  const visibleLayers = useSolarStore((s) => s.visibleLayers);
  const themeMode = useSolarStore((s) => s.themeMode);

  const layout = useMemo(() => getScenarioLayout(scenarioId), [scenarioId]);
  const isLight = themeMode === 'light';
  const haloTex = useMemo(() => getSunHaloTexture(), []);

  // Hitung lintasan busur matahari sekali per profil & radius (tidak dihitung ulang di useFrame)
  const sunArcPoints = useMemo(
    () => computeSunArcPoints(hourlyProfile24h, layout.sunArcRadius),
    [hourlyProfile24h, layout.sunArcRadius],
  );

  // Keadaan cahaya awal saat mount (setelah itu diperbarui mulus via exponential damping di useFrame)
  const initialLighting = useMemo<SolarLightingState>(
    () =>
      computeSolarLightingState(
        useSolarStore.getState().timeOfDayHours,
        hourlyProfile24h,
        themeMode,
        layout.sunArcRadius,
        sunArcPoints,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // Ref imperatif untuk pembaruan 60 FPS bebas React re-render
  const smoothedHourRef = useRef<number>(timeOfDayHours);
  const smoothedEnvRef = useRef<number>(initialLighting.envIntensity);
  const lastUiNightGlowRef = useRef<number>(initialLighting.nightGlowFactor);
  const [uiNightGlow, setUiNightGlow] = useState<number>(initialLighting.nightGlowFactor);

  const bgColorRef = useRef<THREE.Color | null>(null);
  const fogRef = useRef<THREE.Fog | null>(null);
  const ambientLightRef = useRef<THREE.AmbientLight | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const dirLightRef = useRef<THREE.DirectionalLight | null>(null);
  const sunOrbGroupRef = useRef<THREE.Group | null>(null);
  const sunCoreMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const sunHaloMatRef = useRef<THREE.SpriteMaterial | null>(null);
  const moonOrbGroupRef = useRef<THREE.Group | null>(null);
  const moonCoreMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const moonHaloMatRef = useRef<THREE.SpriteMaterial | null>(null);
  const floorMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

  // Temp colors untuk menghindari alokasi objek di dalam useFrame
  const tmpColorA = useMemo(() => new THREE.Color(), []);
  const tmpColorB = useMemo(() => new THREE.Color(), []);
  const tmpSkyColor = useMemo(() => new THREE.Color(), []);
  const tmpDirColor = useMemo(() => new THREE.Color(), []);
  const tmpHemiSky = useMemo(() => new THREE.Color(), []);
  const tmpHemiGround = useMemo(() => new THREE.Color(), []);
  const tmpSunCore = useMemo(() => new THREE.Color(), []);
  const tmpSunHalo = useMemo(() => new THREE.Color(), []);

  // Fungsi pembantu untuk menerapkan state cahaya pada objek Three.js secara halus
  const applyLightingToThree = (
    st: SolarLightingState,
    dt: number,
    immediate: boolean,
  ) => {
    const colorLambda = immediate ? 100 : 7.5;
    const lerpAlpha = immediate ? 1 : 1 - Math.exp(-colorLambda * dt);

    tmpSkyColor.set(st.skyBgHex);
    if (bgColorRef.current) {
      bgColorRef.current.lerp(tmpSkyColor, lerpAlpha);
    }
    if (fogRef.current) {
      fogRef.current.color.lerp(tmpSkyColor, lerpAlpha);
      fogRef.current.near = layout.gridExtent * 1.05;
      fogRef.current.far = layout.gridExtent * 2.5;
    }

    if (ambientLightRef.current) {
      ambientLightRef.current.intensity = immediate
        ? st.ambientIntensity
        : THREE.MathUtils.damp(
            ambientLightRef.current.intensity,
            st.ambientIntensity,
            7.0,
            dt,
          );
    }

    if (hemiLightRef.current) {
      tmpHemiSky.set(st.hemiSkyColor);
      tmpHemiGround.set(st.hemiGroundColor);
      hemiLightRef.current.color.lerp(tmpHemiSky, lerpAlpha);
      hemiLightRef.current.groundColor.lerp(tmpHemiGround, lerpAlpha);
      hemiLightRef.current.intensity = immediate
        ? st.hemiIntensity
        : THREE.MathUtils.damp(
            hemiLightRef.current.intensity,
            st.hemiIntensity,
            7.0,
            dt,
          );
    }

    if (dirLightRef.current) {
      if (immediate) {
        dirLightRef.current.position.set(
          st.lightPosition[0],
          st.lightPosition[1],
          st.lightPosition[2],
        );
        dirLightRef.current.intensity = st.directionalIntensity;
      } else {
        dirLightRef.current.position.x = THREE.MathUtils.damp(
          dirLightRef.current.position.x,
          st.lightPosition[0],
          8.5,
          dt,
        );
        dirLightRef.current.position.y = THREE.MathUtils.damp(
          dirLightRef.current.position.y,
          st.lightPosition[1],
          8.5,
          dt,
        );
        dirLightRef.current.position.z = THREE.MathUtils.damp(
          dirLightRef.current.position.z,
          st.lightPosition[2],
          8.5,
          dt,
        );
        dirLightRef.current.intensity = THREE.MathUtils.damp(
          dirLightRef.current.intensity,
          st.directionalIntensity,
          7.0,
          dt,
        );
      }
      tmpDirColor.set(st.directionalColor);
      dirLightRef.current.color.lerp(tmpDirColor, lerpAlpha);
    }

    // Perbarui intensitas environment PBR halus tanpa re-bake cubemap
    smoothedEnvRef.current = immediate
      ? st.envIntensity
      : THREE.MathUtils.damp(smoothedEnvRef.current, st.envIntensity, 6.5, dt);
    if ('environmentIntensity' in scene) {
      (scene as THREE.Scene & { environmentIntensity: number }).environmentIntensity =
        smoothedEnvRef.current;
    }

    // Bola Matahari & Bulan dengan fade opacity mulus melewati cakrawala
    if (sunOrbGroupRef.current) {
      sunOrbGroupRef.current.position.set(
        st.sunPosition[0],
        st.sunPosition[1],
        st.sunPosition[2],
      );
      sunOrbGroupRef.current.visible = st.sunVisibleFactor > 0.015;
    }
    if (sunCoreMatRef.current) {
      tmpSunCore.set(st.sunCoreColor);
      sunCoreMatRef.current.color.lerp(tmpSunCore, lerpAlpha);
      sunCoreMatRef.current.opacity = Math.min(1, st.sunVisibleFactor * 1.4);
    }
    if (sunHaloMatRef.current) {
      tmpSunHalo.set(st.sunHaloColor);
      sunHaloMatRef.current.color.lerp(tmpSunHalo, lerpAlpha);
      sunHaloMatRef.current.opacity = 0.85 * st.sunVisibleFactor;
    }

    const moonVis = 1 - st.sunVisibleFactor;
    if (moonOrbGroupRef.current) {
      moonOrbGroupRef.current.position.set(
        st.moonPosition[0],
        st.moonPosition[1],
        st.moonPosition[2],
      );
      moonOrbGroupRef.current.visible = moonVis > 0.015;
    }
    if (moonCoreMatRef.current) {
      moonCoreMatRef.current.opacity = Math.min(1, moonVis * 1.35);
    }
    if (moonHaloMatRef.current) {
      moonHaloMatRef.current.opacity = 0.35 * moonVis;
    }

    // Warna lantai CAD ikut bertransisi halus siang <-> malam
    if (floorMatRef.current) {
      tmpColorA.set(themeMode === 'light' ? '#f4f4f2' : '#18181b');
      tmpColorB.set(themeMode === 'light' ? '#141a26' : '#0a0d14');
      tmpColorA.lerp(tmpColorB, st.nightGlowFactor);
      floorMatRef.current.color.lerp(tmpColorA, lerpAlpha);
    }
  };

  // Sinkronkan seketika saat mount awal atau pergantian skenario/tema agar tidak tertinggal
  useEffect(() => {
    const st = computeSolarLightingState(
      smoothedHourRef.current,
      hourlyProfile24h,
      themeMode,
      layout.sunArcRadius,
      sunArcPoints,
    );
    applyLightingToThree(st, 0.016, true);
    lastUiNightGlowRef.current = st.nightGlowFactor;
    setUiNightGlow(st.nightGlowFactor);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [themeMode, layout.sunArcRadius, layout.gridExtent]);

  // Loop 60 FPS Smooth Exponential Time Damping (Pagi -> Siang -> Sore -> Malam tanpa lompatan!)
  useFrame((_, delta) => {
    if (isPaused) return;
    const dt = Math.min(delta, 0.05);

    const diff = timeOfDayHours - smoothedHourRef.current;
    if (Math.abs(diff) > 0.0015) {
      smoothedHourRef.current = THREE.MathUtils.damp(
        smoothedHourRef.current,
        timeOfDayHours,
        4.6,
        dt,
      );
    } else if (smoothedHourRef.current !== timeOfDayHours) {
      smoothedHourRef.current = timeOfDayHours;
    }

    if (typeof window !== 'undefined') {
      window.__SOLARSIM_SMOOTH_HOUR__ = smoothedHourRef.current;
    }

    const st = computeSolarLightingState(
      smoothedHourRef.current,
      hourlyProfile24h,
      themeMode,
      layout.sunArcRadius,
      sunArcPoints,
    );

    applyLightingToThree(st, dt, false);

    // Perbarui nightGlow untuk lampu jendela/PJU/teras secara halus bertahap (0 re-render saat siang/malam statis)
    const glowDelta = Math.abs(st.nightGlowFactor - lastUiNightGlowRef.current);
    const settledEdge =
      Math.abs(timeOfDayHours - smoothedHourRef.current) < 0.005 && glowDelta > 0.001;
    if (glowDelta >= 0.025 || settledEdge) {
      lastUiNightGlowRef.current = st.nightGlowFactor;
      setUiNightGlow(st.nightGlowFactor);
    }
  });

  const shadowExtent = layout.shadowExtent;
  const sunRadius = Math.max(1.35, layout.sunArcRadius * 0.036);
  const haloScale = sunRadius * 5.2;
  const arcColor =
    uiNightGlow > 0.5 ? '#475569' : themeMode === 'light' ? '#d97706' : '#f59e0b';

  return (
    <>
      <color ref={bgColorRef} attach="background" args={[initialLighting.skyBgHex]} />
      <fog
        ref={fogRef}
        attach="fog"
        args={[initialLighting.skyBgHex, layout.gridExtent * 1.05, layout.gridExtent * 2.5]}
      />

      {/* Studio CAD Architectural PBR Environment (offline-safe, intensitas di-damp mulus di useFrame) */}
      <Environment resolution={256} frames={1} environmentIntensity={initialLighting.envIntensity}>
        <Lightformer
          form="rect"
          intensity={isLight ? 1.9 : 1.3}
          color="#ffffff"
          position={[0, 18, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[32, 32, 1]}
        />
        <Lightformer
          form="ring"
          intensity={isLight ? 1.0 : 0.75}
          color="#f4f4f5"
          position={[18, 10, 16]}
          scale={14}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={isLight ? 0.7 : 0.45}
          color="#e4e4e7"
          position={[-18, 8, -14]}
          scale={[18, 10, 1]}
          target={[0, 0, 0]}
        />
      </Environment>

      {/* Pencahayaan Siklus Siang -> Senja Golden Hour -> Malam dengan Damping Halus 60 FPS */}
      <ambientLight ref={ambientLightRef} intensity={initialLighting.ambientIntensity} />
      <hemisphereLight
        ref={hemiLightRef}
        args={[
          initialLighting.hemiSkyColor,
          initialLighting.hemiGroundColor,
          initialLighting.hemiIntensity,
        ]}
      />
      <directionalLight
        ref={dirLightRef}
        position={initialLighting.lightPosition}
        intensity={initialLighting.directionalIntensity}
        color={initialLighting.directionalColor}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.025}
        shadow-camera-near={1}
        shadow-camera-far={Math.max(200, shadowExtent * 3.8)}
        shadow-camera-left={-shadowExtent}
        shadow-camera-right={shadowExtent}
        shadow-camera-top={shadowExtent}
        shadow-camera-bottom={-shadowExtent}
      />

      {/* Bayangan kontak lembut di tapak */}
      <ContactShadows
        position={[0, -0.02, 0]}
        opacity={THREE.MathUtils.lerp(0.18, isLight ? 0.3 : 0.44, 1 - uiNightGlow)}
        scale={shadowExtent * 2}
        blur={1.9}
        far={14}
        frames={1}
      />

      {/* Objek Matahari 3D Bercahaya + Bulan + Lintasan Busur Matahari (posisi & opacity di-damp mulus) */}
      <group name="Solar_Celestial_Arc_And_Sun">
        <Line
          points={sunArcPoints}
          color={arcColor}
          lineWidth={1.35}
          transparent
          opacity={uiNightGlow > 0.5 ? 0.25 : 0.48}
          dashed
          dashSize={1.4}
          gapSize={0.9}
        />

        <group
          ref={sunOrbGroupRef}
          name="Sun_3D_Orb"
          position={initialLighting.sunPosition}
          visible={initialLighting.sunVisibleFactor > 0.015}
        >
          <mesh>
            <sphereGeometry args={[sunRadius, 24, 24]} />
            <meshBasicMaterial
              ref={sunCoreMatRef}
              color={initialLighting.sunCoreColor}
              transparent
              opacity={Math.min(1, initialLighting.sunVisibleFactor * 1.4)}
              toneMapped={false}
            />
          </mesh>
          <sprite scale={[haloScale, haloScale, 1]}>
            <spriteMaterial
              ref={sunHaloMatRef}
              map={haloTex}
              color={initialLighting.sunHaloColor}
              transparent
              opacity={0.85 * initialLighting.sunVisibleFactor}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </sprite>
        </group>

        <group
          ref={moonOrbGroupRef}
          name="Moon_3D_Orb"
          position={initialLighting.moonPosition}
          visible={initialLighting.sunVisibleFactor < 0.985}
        >
          <mesh>
            <sphereGeometry args={[sunRadius * 0.72, 20, 20]} />
            <meshBasicMaterial
              ref={moonCoreMatRef}
              color="#e2e8f0"
              transparent
              opacity={Math.min(1, (1 - initialLighting.sunVisibleFactor) * 1.35)}
              toneMapped={false}
            />
          </mesh>
          <sprite scale={[haloScale * 0.55, haloScale * 0.55, 1]}>
            <spriteMaterial
              ref={moonHaloMatRef}
              map={haloTex}
              color="#93c5fd"
              transparent
              opacity={0.35 * (1 - initialLighting.sunVisibleFactor)}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </sprite>
        </group>
      </group>

      {/* 0. Lantai Studio CAD Grid + Kompas */}
      <CadStudioFloor
        gridExtent={layout.gridExtent}
        compassRadius={layout.compassRadius}
        themeMode={themeMode}
        nightGlowFactor={uiNightGlow}
        floorMatRef={floorMatRef}
      />

      {/* 1. Lingkungan Arsitektural Detail (5 Skenario, Zero Clipping + Lampu Malam Halus) */}
      <Environments3D nightGlowOverride={uiNightGlow} />

      {/* 2. Array Panel Surya + Mounting Detail InstancedMesh (Nol Melayang, Atap Statis) */}
      <PVArrayInstanced />

      {/* 3. Peralatan BOS Berhierarki & Explodable */}
      {visibleLayers.layer_bos_equipment && (
        <group
          name="Layer_BOS_Equipment"
          position={layout.bosOrigin}
          rotation={[0, layout.bosYawRad, 0]}
        >
          <DCCombinerBox3D position={layout.bosLocal.combiner} />
          <SCCMppt3D position={layout.bosLocal.scc} />
          <HybridInverter3D position={layout.bosLocal.inverter} />
          <BatteryLiFePO43D position={layout.bosLocal.battery} />
          <ACPanelAndKwh3D position={layout.bosLocal.acPanel} />
        </group>
      )}

      {/* 4. Kabel Daya 3D + Custom GLSL Shader */}
      <PowerCableFlow />

      {/* 5. Penanda Fokus Visual (Beacon) untuk Komponen Edukasi Terpilih */}
      <ComponentFocusBeacon />

      {/* 6. Kontrol Kamera Smooth Damped dengan Anti-Tembus Bangunan & Zoom Makro Presisi */}
      <CameraRig />

      {/* 7. Sinyal Kesiapan Frame Pertama & Transisi Skenario untuk Blur-Dissolve UI */}
      <SceneLifecycleNotifier
        isPaused={isPaused}
        scenarioId={scenarioId}
        onSceneReady={onSceneReady}
        onScenarioSettled={onScenarioSettled}
      />

      {/* 8. Telemetri Performa WebGL untuk QA */}
      <PerfTelemetryBridge isPaused={isPaused} />
    </>
  );
}

export function SolarCanvas({
  isWizardOpen,
  paused,
  onSceneReady,
  onScenarioSettled,
}: SolarCanvasProps = {}) {
  const [dpr, setDpr] = useState<[number, number]>([1, 2]);
  const themeMode = useSolarStore((s) => s.themeMode);
  const hasCompletedWizard = useSolarStore((s) => s.hasCompletedWizard);
  const setSelectedComponent3D = useSolarStore((s) => s.setSelectedComponent3D);

  // Jeda WebGL sepenuhnya saat Wizard terbuka (via prop maupun store !hasCompletedWizard)
  const isPaused = Boolean(paused ?? isWizardOpen ?? !hasCompletedWizard);
  // Tunda mount scene WebGL berat sampai pengguna pertama kali menutup Wizard agar klik Skenario/Beban/Perangkat 0% lag
  const [hasActivatedScene, setHasActivatedScene] = useState<boolean>(() => !isPaused);

  useEffect(() => {
    if (!isPaused && !hasActivatedScene) {
      setHasActivatedScene(true);
    }
  }, [isPaused, hasActivatedScene]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.__SOLARSIM_CANVAS_PAUSED__ = isPaused;
    }
  }, [isPaused]);

  useEffect(() => {
    return () => {
      disposeAllProceduralTextures();
    };
  }, []);

  // Ambil pose kamera awal sedikit mundur (+10%) sesuai skenario pilihan user di Wizard untuk gentle settle
  const initialCameraPos = useMemo<[number, number, number]>(() => {
    if (!hasActivatedScene) return [16.0, 11.4, 17.5];
    const currentScenario = useSolarStore.getState().scenarioId;
    const iso = getScenarioLayout(currentScenario).cameras.ISO;
    const dx = iso.position[0] - iso.target[0];
    const dy = iso.position[1] - iso.target[1];
    const dz = iso.position[2] - iso.target[2];
    return [
      iso.target[0] + dx * 1.1,
      iso.target[1] + dy * 1.1 + 1.0,
      iso.target[2] + dz * 1.1,
    ];
  }, [hasActivatedScene]);

  return (
    <div
      className={`relative h-full w-full select-none ${
        themeMode === 'light' ? 'bg-[#F4F4F2]' : 'bg-[#111113]'
      }`}
      data-webgl-paused={isPaused ? 'true' : 'false'}
    >
      {!hasActivatedScene ? (
        /* Latar Studio CAD ringan bebas GPU selama Wizard awal aktif */
        <div
          aria-hidden="true"
          className="h-full w-full"
          style={{
            backgroundImage:
              themeMode === 'light'
                ? 'linear-gradient(to right, rgba(161,161,170,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(161,161,170,0.16) 1px, transparent 1px)'
                : 'linear-gradient(to right, rgba(63,63,70,0.28) 1px, transparent 1px), linear-gradient(to bottom, rgba(63,63,70,0.28) 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />
      ) : (
        <Canvas
          frameloop={isPaused ? 'never' : 'always'}
          shadows
          dpr={dpr}
          camera={{ position: initialCameraPos, fov: 40, near: 0.15, far: 480 }}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: themeMode === 'light' ? 1.02 : 1.08,
          }}
          onPointerMissed={() => setSelectedComponent3D(null)}
        >
          {!isPaused && (
            <PerformanceMonitor
              onDecline={() => setDpr([1, 1.25])}
              onIncline={() => setDpr([1, 2])}
            />
          )}
          <SolarSceneContent
            isPaused={isPaused}
            onSceneReady={onSceneReady}
            onScenarioSettled={onScenarioSettled}
          />
        </Canvas>
      )}
    </div>
  );
}

export default SolarCanvas;
