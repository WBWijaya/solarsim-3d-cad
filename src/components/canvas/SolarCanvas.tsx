import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type PointerEvent as ReactPointerEvent,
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
import {
  getScenarioLayout,
  isCleanPointerClick,
  POINTER_CLICK_MAX_DELTA_PX,
} from './sceneLayout';
import {
  computeNightGlowFactor,
  computeSolarLightingInto,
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
  /** Jika true, loop WebGL masuk mode demand (frameloop="demand") agar kanvas tetap ter-render di belakang Wizard dengan 0% beban GPU saat diam */
  isWizardOpen?: boolean;
  /** Alias eksplisit untuk mengaktifkan mode hemat GPU on-demand */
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
  const lastPublishRef = useRef(0);
  const lastDrawCallsRef = useRef(-1);
  const lastTrianglesRef = useRef(-1);
  const fpsRef = useRef(60);
  const perfObjRef = useRef<SolarSimPerfTelemetry>({
    drawCalls: 0,
    triangles: 0,
    fps: 60,
    paused: isPaused,
  });

  useFrame(() => {
    const calls = gl.info.render.calls;
    const tris = gl.info.render.triangles;

    if (isPaused) {
      // Tetap catat telemetri frame on-demand saat Wizard terbuka (mutasi in-place, 0 alokasi di useFrame)
      if (typeof window !== 'undefined') {
        const perf = perfObjRef.current;
        perf.drawCalls = calls;
        perf.triangles = tris;
        perf.fps = fpsRef.current;
        perf.paused = true;
        window.__SOLARSIM_PERF__ = perf;
      }
      lastDrawCallsRef.current = calls;
      lastTrianglesRef.current = tris;
      return;
    }

    framesRef.current += 1;
    const now = performance.now();
    const elapsed = now - lastSampleRef.current;

    if (elapsed >= 500) {
      fpsRef.current = Math.round((framesRef.current * 1000) / elapsed);
      framesRef.current = 0;
      lastSampleRef.current = now;
    }

    // Throttle penulisan objek global in-place agar 0 alokasi GC di useFrame
    const geometryChanged =
      calls !== lastDrawCallsRef.current || tris !== lastTrianglesRef.current;
    if (geometryChanged || now - lastPublishRef.current >= 220) {
      lastDrawCallsRef.current = calls;
      lastTrianglesRef.current = tris;
      lastPublishRef.current = now;
      if (typeof window !== 'undefined') {
        const perf = perfObjRef.current;
        perf.drawCalls = calls;
        perf.triangles = tris;
        perf.fps = fpsRef.current;
        perf.paused = false;
        window.__SOLARSIM_PERF__ = perf;
      }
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

  // Saat keluar dari mode demand (Wizard ditutup), picu frame segar segera & reset timer FPS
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
      lastPublishRef.current = 0;
      invalidate();
    }
  }, [isPaused, invalidate]);

  return null;
}

/**
 * Memberi sinyal kesiapan frame pertama WebGL (`onSceneReady`) dan selesainya pergantian skenario (`onScenarioSettled`)
 * setelah frame GPU nyata selesai dirender agar transisi di App.tsx mulus tanpa frame kosong.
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
    const requiredFrames = isPaused ? 1 : 2;

    if (!hasFiredReadyRef.current) {
      readyFramesRef.current += 1;
      if (readyFramesRef.current >= requiredFrames) {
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
      if (scenarioFramesRef.current >= requiredFrames) {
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

const SolarSceneContent = memo(function SolarSceneContent({
  isPaused,
  onSceneReady,
  onScenarioSettled,
}: {
  isPaused: boolean;
  onSceneReady?: () => void;
  onScenarioSettled?: (scenarioId: ScenarioId) => void;
}) {
  const { scene, gl, invalidate } = useThree();
  const scenarioId = useSolarStore((s) => s.scenarioId);
  const topology = useSolarStore((s) => s.topology);
  const roofType = useSolarStore((s) => s.roofType);
  const pvTiltDeg = useSolarStore((s) => s.pvTiltDeg);
  const roofAzimuthDeg = useSolarStore((s) => s.roofAzimuthDeg);
  const selectedPvId = useSolarStore((s) => s.selectedPvId);
  const selectedInverterId = useSolarStore((s) => s.selectedInverterId);
  const selectedBatteryId = useSolarStore((s) => s.selectedBatteryId);
  const batteryUnitCount = useSolarStore((s) => s.batteryUnitCount);
  const totalPanels = useSolarStore((s) => s.electricalSummary.totalPanels);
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

  // Ref imperatif untuk pembaruan 60 FPS bebas React re-render dan bebas alokasi objek
  const smoothedHourRef = useRef<number>(timeOfDayHours);
  const smoothedEnvRef = useRef<number>(initialLighting.envIntensity);
  // Hitung mundur frame pasca-konvergensi agar useFrame 0 beban saat waktu diam (termasuk saat transisi Tour)
  const lightingSettleFramesRef = useRef<number>(48);
  const lightingScratchRef = useRef<SolarLightingState>(initialLighting);
  const uiNightGlow = useMemo(
    () => computeNightGlowFactor(timeOfDayHours, hourlyProfile24h),
    [timeOfDayHours, hourlyProfile24h],
  );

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

  // Sinkronkan exposure tone mapping saat tema berubah tanpa me-remount Canvas
  useEffect(() => {
    gl.toneMappingExposure = themeMode === 'light' ? 1.02 : 1.08;
  }, [gl, themeMode]);

  // Sinkronkan seketika saat mount awal atau pergantian skenario/tema agar tidak tertinggal
  useEffect(() => {
    if (isPaused) {
      smoothedHourRef.current = timeOfDayHours;
    }
    const st = computeSolarLightingInto(
      lightingScratchRef.current,
      smoothedHourRef.current,
      hourlyProfile24h,
      themeMode,
      layout.sunArcRadius,
      sunArcPoints,
    );
    applyLightingToThree(st, 0.016, true);
    if (dirLightRef.current) {
      dirLightRef.current.shadow.camera.updateProjectionMatrix();
    }
    lightingSettleFramesRef.current = 12;
    if (typeof window !== 'undefined') {
      window.__SOLARSIM_SMOOTH_HOUR__ = smoothedHourRef.current;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [themeMode, layout.sunArcRadius, layout.gridExtent, layout.shadowExtent, isPaused]);

  // Aktifkan kembali loop damping cahaya ketika pengguna mengubah jam atau profil 24 jam
  useEffect(() => {
    if (isPaused) {
      smoothedHourRef.current = timeOfDayHours;
      const st = computeSolarLightingInto(
        lightingScratchRef.current,
        timeOfDayHours,
        hourlyProfile24h,
        themeMode,
        layout.sunArcRadius,
        sunArcPoints,
      );
      applyLightingToThree(st, 0.016, true);
      if (typeof window !== 'undefined') {
        window.__SOLARSIM_SMOOTH_HOUR__ = timeOfDayHours;
      }
      return;
    }
    lightingSettleFramesRef.current = 54;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeOfDayHours, hourlyProfile24h]);

  // Warm-render 2 frame saat mount awal (agar Environment & ContactShadows selesai di belakang Wizard, lalu 0% GPU saat diam)
  useEffect(() => {
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      invalidate();
      raf2 = window.requestAnimationFrame(() => {
        invalidate();
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }, [invalidate]);

  // Saat mode demand (Wizard terbuka), render 1 frame coalesced setiap kali konfigurasi visual berubah
  useEffect(() => {
    if (!isPaused) return;
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      invalidate();
      raf2 = window.requestAnimationFrame(() => {
        invalidate();
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }, [
    isPaused,
    invalidate,
    scenarioId,
    topology,
    roofType,
    pvTiltDeg,
    roofAzimuthDeg,
    selectedPvId,
    selectedInverterId,
    selectedBatteryId,
    batteryUnitCount,
    totalPanels,
    timeOfDayHours,
    themeMode,
    visibleLayers,
  ]);

  // Loop 60 FPS Smooth Exponential Time Damping (0 beban CPU saat jam & pencahayaan sudah konvergen)
  useFrame((_, delta) => {
    if (isPaused) return;

    const diff = timeOfDayHours - smoothedHourRef.current;
    const isHourMoving = Math.abs(diff) > 0.0015;
    if (!isHourMoving && lightingSettleFramesRef.current <= 0) {
      return;
    }

    const dt = Math.min(delta, 0.05);

    if (isHourMoving) {
      smoothedHourRef.current = THREE.MathUtils.damp(
        smoothedHourRef.current,
        timeOfDayHours,
        4.6,
        dt,
      );
      lightingSettleFramesRef.current = 48;
    } else {
      if (smoothedHourRef.current !== timeOfDayHours) {
        smoothedHourRef.current = timeOfDayHours;
      }
      lightingSettleFramesRef.current = Math.max(0, lightingSettleFramesRef.current - 1);
    }

    if (typeof window !== 'undefined') {
      window.__SOLARSIM_SMOOTH_HOUR__ = smoothedHourRef.current;
    }

    const st = computeSolarLightingInto(
      lightingScratchRef.current,
      smoothedHourRef.current,
      hourlyProfile24h,
      themeMode,
      layout.sunArcRadius,
      sunArcPoints,
    );

    applyLightingToThree(st, dt, false);
  });

  const shadowExtent = layout.shadowExtent;
  const isUtilityScale = scenarioId === 'SCEN_UTILITY';

  // Alokasikan ulang shadow map FBO saat beralih resolusi 2048 <-> 1024 agar hemat VRAM & GPU pass di SCEN_UTILITY
  useEffect(() => {
    const light = dirLightRef.current;
    if (!light) return;
    const size = isUtilityScale ? 1024 : 2048;
    if (light.shadow.mapSize.width !== size || light.shadow.mapSize.height !== size) {
      light.shadow.mapSize.set(size, size);
      if (light.shadow.map) {
        light.shadow.map.dispose();
        light.shadow.map = null;
      }
      light.shadow.needsUpdate = true;
    }
  }, [isUtilityScale]);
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
        shadow-mapSize={isUtilityScale ? [1024, 1024] : [2048, 2048]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.025}
        shadow-camera-near={1}
        shadow-camera-far={Math.max(200, shadowExtent * 3.8)}
        shadow-camera-left={-shadowExtent}
        shadow-camera-right={shadowExtent}
        shadow-camera-top={shadowExtent}
        shadow-camera-bottom={-shadowExtent}
      />

      {/* Bayangan kontak lembut di tapak (dinonaktifkan di SCEN_UTILITY agar tidak merender extra FBO 900 panel) */}
      {!isUtilityScale && (
        <ContactShadows
          position={[0, -0.02, 0]}
          opacity={THREE.MathUtils.lerp(0.18, isLight ? 0.3 : 0.44, 1 - uiNightGlow)}
          scale={shadowExtent * 2}
          resolution={256}
          blur={1.9}
          far={14}
          frames={1}
        />
      )}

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
      <CameraRig isPaused={isPaused} />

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
});

const SolarCanvasInner = function SolarCanvas({
  isWizardOpen,
  paused,
  onSceneReady,
  onScenarioSettled,
}: SolarCanvasProps = {}) {
  // Batasi DPR default ke [1, 1.5] agar layar HiDPI tidak merender 4x piksel berlebih (stabil 60 FPS)
  const [dpr, setDpr] = useState<[number, number]>([1, 1.5]);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const themeMode = useSolarStore((s) => s.themeMode);
  const hasCompletedWizard = useSolarStore((s) => s.hasCompletedWizard);
  const setSelectedComponent3D = useSolarStore((s) => s.setSelectedComponent3D);

  // Saat Wizard terbuka, gunakan frameloop="demand" + DPR [1, 1.25] agar scene 3D sudah ter-render di belakang Wizard dengan 0% beban GPU saat diam
  const isPaused = Boolean(paused ?? isWizardOpen ?? !hasCompletedWizard);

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

  // Pose kamera awal sedikit mundur (+8%) dari ISO agar pratinjau di belakang Wizard utuh, lalu meluncur halus ke ISO saat masuk Studio 3D
  const cameraConfig = useMemo(() => {
    const currentScenario = useSolarStore.getState().scenarioId;
    const iso = getScenarioLayout(currentScenario).cameras.ISO;
    const dx = iso.position[0] - iso.target[0];
    const dy = iso.position[1] - iso.target[1];
    const dz = iso.position[2] - iso.target[2];
    return {
      position: [
        iso.target[0] + dx * 1.08,
        iso.target[1] + dy * 1.08 + 0.85,
        iso.target[2] + dz * 1.08,
      ] as [number, number, number],
      fov: 40,
      near: 0.15,
      far: 480,
    };
  }, []);

  const glConfig = useMemo(
    () => ({
      antialias: true,
      powerPreference: 'high-performance' as const,
      toneMapping: THREE.ACESFilmicToneMapping,
      toneMappingExposure: 1.02,
    }),
    [],
  );

  const resizeConfig = useMemo(() => ({ debounce: 80 }), []);
  const handlePointerDownCapture = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
    },
    [],
  );
  const handlePointerMissed = useCallback(
    (event: MouseEvent) => {
      const down = pointerDownPosRef.current;
      if (down) {
        const dist = Math.hypot(event.clientX - down.x, event.clientY - down.y);
        if (dist > POINTER_CLICK_MAX_DELTA_PX) return;
      }
      if (!isCleanPointerClick(event as { delta?: number })) return;
      setSelectedComponent3D(null);
    },
    [setSelectedComponent3D],
  );
  const handleDecline = useCallback(() => setDpr([1, 1.15]), []);
  const handleIncline = useCallback(() => setDpr([1, 1.5]), []);

  const effectiveDpr: [number, number] = isPaused ? [1, 1.25] : dpr;

  return (
    <div
      className={`relative h-full w-full select-none ${
        themeMode === 'light' ? 'bg-[#F4F4F2]' : 'bg-[#111113]'
      }`}
      data-webgl-paused={isPaused ? 'true' : 'false'}
      onPointerDownCapture={handlePointerDownCapture}
    >
      <Canvas
        frameloop={isPaused ? 'demand' : 'always'}
        shadows
        dpr={effectiveDpr}
        resize={resizeConfig}
        camera={cameraConfig}
        gl={glConfig}
        onPointerMissed={handlePointerMissed}
      >
        {!isPaused && (
          <PerformanceMonitor
            onDecline={handleDecline}
            onIncline={handleIncline}
          />
        )}
        <SolarSceneContent
          isPaused={isPaused}
          onSceneReady={onSceneReady}
          onScenarioSettled={onScenarioSettled}
        />
      </Canvas>
    </div>
  );
};

export const SolarCanvas = memo(SolarCanvasInner);

export default SolarCanvas;
