import { useEffect, useMemo, useRef, useState } from 'react';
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
import {
  disposeAllProceduralTextures,
  getCompassMarkerTexture,
  getSunHaloTexture,
  setMaxTextureAnisotropy,
} from './textures';
import { getScenarioLayout } from './sceneLayout';
import { computeSolarLightingState, type SolarLightingState } from './solarLighting';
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
}

declare global {
  interface Window {
    __SOLARSIM_PERF__?: SolarSimPerfTelemetry;
    __SOLARSIM_CANVAS_PAUSED__?: boolean;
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
 * Objek Matahari 3D visual (bola matahari bercahaya + halo radial lembut) + Bulan malam + Lintasan Busur Matahari (Sun Path Arc).
 * Hemat draw call (hanya 3 draw call total) sehingga SCEN_UTILITY tetap nyaman < 80 draw calls.
 */
function SunVisualAndArc({
  lighting,
  arcRadius,
  themeMode,
}: {
  lighting: SolarLightingState;
  arcRadius: number;
  themeMode: 'light' | 'dark';
}) {
  const haloTex = useMemo(() => getSunHaloTexture(), []);
  const sunRadius = Math.max(1.35, arcRadius * 0.036);
  const haloScale = sunRadius * 5.2;

  const arcColor =
    lighting.nightGlowFactor > 0.5
      ? '#475569'
      : themeMode === 'light'
        ? '#d97706'
        : '#f59e0b';

  return (
    <group name="Solar_Celestial_Arc_And_Sun">
      {/* Lintasan Busur Matahari halus (06:00 Timur -> 12:00 Zenith -> 18:00 Barat) */}
      <Line
        points={lighting.sunArcPoints}
        color={arcColor}
        lineWidth={1.35}
        transparent
        opacity={lighting.nightGlowFactor > 0.5 ? 0.25 : 0.48}
        dashed
        dashSize={1.4}
        gapSize={0.9}
      />

      {/* Matahari 3D Bercahaya + Halo Lembut (saat di atas cakrawala) */}
      {lighting.isSunAboveHorizon ? (
        <group name="Sun_3D_Orb" position={lighting.sunPosition}>
          <mesh>
            <sphereGeometry args={[sunRadius, 24, 24]} />
            <meshBasicMaterial color={lighting.sunCoreColor} toneMapped={false} />
          </mesh>
          <sprite scale={[haloScale, haloScale, 1]}>
            <spriteMaterial
              map={haloTex}
              color={lighting.sunHaloColor}
              transparent
              opacity={0.85}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </sprite>
        </group>
      ) : (
        /* Bulan lembut saat malam hari agar arah cahaya malam (moonlight) terasa alami */
        <group name="Moon_3D_Orb" position={lighting.moonPosition}>
          <mesh>
            <sphereGeometry args={[sunRadius * 0.72, 20, 20]} />
            <meshBasicMaterial color="#e2e8f0" toneMapped={false} />
          </mesh>
          <sprite scale={[haloScale * 0.55, haloScale * 0.55, 1]}>
            <spriteMaterial
              map={haloTex}
              color="#93c5fd"
              transparent
              opacity={0.35}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </sprite>
        </group>
      )}
    </group>
  );
}

/**
 * Lantai Studio CAD Grid (mayor 5m, minor 1m) + penanda kompas U / S / T / B yang beradaptasi lembut siang-malam.
 */
function CadStudioFloor({
  gridExtent,
  compassRadius,
  themeMode,
  nightGlowFactor,
}: {
  gridExtent: number;
  compassRadius: number;
  themeMode: 'light' | 'dark';
  nightGlowFactor: number;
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
  const floorHex = useMemo(() => {
    const dayHex = themeMode === 'light' ? '#f4f4f2' : '#18181b';
    const nightHex = themeMode === 'light' ? '#141a26' : '#0a0d14';
    const c = new THREE.Color(dayHex).lerp(new THREE.Color(nightHex), nightGlowFactor);
    return `#${c.getHexString()}`;
  }, [themeMode, nightGlowFactor]);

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
        <meshStandardMaterial color={floorHex} roughness={0.96} metalness={0.0} />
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

function SolarSceneContent({ isPaused }: { isPaused: boolean }) {
  const scenarioId = useSolarStore((s) => s.scenarioId);
  const timeOfDayHours = useSolarStore((s) => s.timeOfDayHours);
  const hourlyProfile24h = useSolarStore((s) => s.hourlyProfile24h);
  const visibleLayers = useSolarStore((s) => s.visibleLayers);
  const themeMode = useSolarStore((s) => s.themeMode);

  const layout = useMemo(() => getScenarioLayout(scenarioId), [scenarioId]);
  const isLight = themeMode === 'light';

  const lighting = useMemo(
    () =>
      computeSolarLightingState(
        timeOfDayHours,
        hourlyProfile24h,
        themeMode,
        layout.sunArcRadius,
      ),
    [timeOfDayHours, hourlyProfile24h, themeMode, layout.sunArcRadius],
  );

  const shadowExtent = layout.shadowExtent;

  return (
    <>
      <color attach="background" args={[lighting.skyBgHex]} />
      <fog
        attach="fog"
        args={[lighting.skyBgHex, layout.gridExtent * 1.05, layout.gridExtent * 2.5]}
      />

      {/* Studio CAD Architectural PBR Environment (offline-safe, ikut meredup halus saat malam) */}
      <Environment
        resolution={256}
        frames={1}
        environmentIntensity={lighting.envIntensity}
      >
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

      {/* Pencahayaan Siklus Siang -> Senja Golden Hour -> Malam dengan Bayangan Nyata Bergerak */}
      <ambientLight intensity={lighting.ambientIntensity} />
      <hemisphereLight
        args={[lighting.hemiSkyColor, lighting.hemiGroundColor, lighting.hemiIntensity]}
      />
      <directionalLight
        position={lighting.lightPosition}
        intensity={lighting.directionalIntensity}
        color={lighting.directionalColor}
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
        opacity={lighting.contactShadowOpacity}
        scale={shadowExtent * 2}
        blur={1.9}
        far={14}
        frames={1}
      />

      {/* Objek Matahari 3D Bercahaya + Halo + Lintasan Busur Matahari */}
      <SunVisualAndArc
        lighting={lighting}
        arcRadius={layout.sunArcRadius}
        themeMode={themeMode}
      />

      {/* 0. Lantai Studio CAD Grid + Kompas */}
      <CadStudioFloor
        gridExtent={layout.gridExtent}
        compassRadius={layout.compassRadius}
        themeMode={themeMode}
        nightGlowFactor={lighting.nightGlowFactor}
      />

      {/* 1. Lingkungan Arsitektural Detail (5 Skenario, Zero Clipping + Lampu Malam Otomatis) */}
      <Environments3D />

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

      {/* 6. Kontrol Kamera Smooth Damped dengan Zoom Makro Presisi */}
      <CameraRig />

      {/* 7. Telemetri Performa WebGL untuk QA */}
      <PerfTelemetryBridge isPaused={isPaused} />
    </>
  );
}

export function SolarCanvas({ isWizardOpen, paused }: SolarCanvasProps = {}) {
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

  // Ambil pose kamera awal sesuai skenario final pilihan user di Wizard saat pertama kali masuk Studio 3D
  const initialCameraPos = useMemo<[number, number, number]>(() => {
    if (!hasActivatedScene) return [16.0, 11.4, 17.5];
    const currentScenario = useSolarStore.getState().scenarioId;
    return getScenarioLayout(currentScenario).cameras.ISO.position;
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
          <SolarSceneContent isPaused={isPaused} />
        </Canvas>
      )}
    </div>
  );
}

export default SolarCanvas;
