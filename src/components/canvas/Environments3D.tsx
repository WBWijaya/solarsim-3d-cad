import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useSolarStore } from '@/store/useSolarStore';
import {
  getCladdingTexture,
  getLightPoolTexture,
  getRoofTexture,
  getStationSignTexture,
  getWoodSlatTexture,
} from './textures';
import { getScenarioLayout } from './sceneLayout';
import { computeSolarLightingState } from './solarLighting';

interface BoxTransform {
  pos: [number, number, number];
  scale: [number, number, number];
  rot?: [number, number, number];
}

// Shared unit geometry & dummy Object3D untuk mengurangi alokasi WebGL buffer saat pergantian skenario
const SHARED_UNIT_BOX_GEO = new THREE.BoxGeometry(1, 1, 1);
const SHARED_INSTANCE_DUMMY = new THREE.Object3D();

/**
 * Helper InstancedMesh untuk elemen arsitektural berulang (H-beam, mullion, pagar, sirip radiator, PJU)
 * agar detail CAD tinggi tetap hemat WebGL draw calls.
 */
function InstancedBoxes({
  items,
  color,
  emissive = '#000000',
  emissiveIntensity = 0,
  metalness = 0.2,
  roughness = 0.7,
  transparent = false,
  opacity = 1,
  castShadow = true,
  receiveShadow = true,
  name,
}: {
  items: BoxTransform[];
  color: string;
  emissive?: string;
  emissiveIntensity?: number;
  metalness?: number;
  roughness?: number;
  transparent?: boolean;
  opacity?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
  name?: string;
}) {
  const ref = useRef<THREE.InstancedMesh | null>(null);
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color,
        emissive,
        emissiveIntensity,
        metalness,
        roughness,
        transparent,
        opacity,
      }),
    // Buat material sekali saja lalu update properti secara imperatif agar transisi siang-malam 0 shader recompile
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => {
    mat.color.set(color);
    mat.emissive.set(emissive);
    mat.emissiveIntensity = emissiveIntensity;
    mat.metalness = metalness;
    mat.roughness = roughness;
    if (mat.transparent !== transparent) {
      mat.transparent = transparent;
      mat.needsUpdate = true;
    }
    mat.opacity = opacity;
  }, [mat, color, emissive, emissiveIntensity, metalness, roughness, transparent, opacity]);

  useEffect(() => {
    return () => {
      mat.dispose();
    };
  }, [mat]);

  useLayoutEffect(() => {
    if (!ref.current) return;
    items.forEach((item, idx) => {
      SHARED_INSTANCE_DUMMY.position.set(item.pos[0], item.pos[1], item.pos[2]);
      if (item.rot) {
        SHARED_INSTANCE_DUMMY.rotation.set(item.rot[0], item.rot[1], item.rot[2]);
      } else {
        SHARED_INSTANCE_DUMMY.rotation.set(0, 0, 0);
      }
      SHARED_INSTANCE_DUMMY.scale.set(item.scale[0], item.scale[1], item.scale[2]);
      SHARED_INSTANCE_DUMMY.updateMatrix();
      ref.current!.setMatrixAt(idx, SHARED_INSTANCE_DUMMY.matrix);
    });
    ref.current.count = items.length;
    ref.current.instanceMatrix.needsUpdate = true;
  }, [items]);

  if (items.length === 0) return null;

  return (
    <instancedMesh
      ref={ref}
      name={name}
      args={[SHARED_UNIT_BOX_GEO, mat, items.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    />
  );
}

/**
 * InstancedMesh kustom untuk bentuk rumah klaster (dinding + gable segitiga menyatu tanpa celah/clipping).
 */
function InstancedGeometryList({
  geometry,
  items,
  color,
  roughness = 0.84,
  metalness = 0.05,
  name,
}: {
  geometry: THREE.BufferGeometry;
  items: { pos: [number, number, number]; rotY?: number }[];
  color: string;
  roughness?: number;
  metalness?: number;
  name?: string;
}) {
  const ref = useRef<THREE.InstancedMesh | null>(null);
  const mat = useMemo(
    () => new THREE.MeshStandardMaterial({ color, roughness, metalness }),
    [color, roughness, metalness],
  );

  useEffect(() => {
    return () => {
      mat.dispose();
    };
  }, [mat]);

  useLayoutEffect(() => {
    if (!ref.current) return;
    items.forEach((item, idx) => {
      SHARED_INSTANCE_DUMMY.position.set(item.pos[0], item.pos[1], item.pos[2]);
      SHARED_INSTANCE_DUMMY.rotation.set(0, item.rotY ?? 0, 0);
      SHARED_INSTANCE_DUMMY.scale.set(1, 1, 1);
      SHARED_INSTANCE_DUMMY.updateMatrix();
      ref.current!.setMatrixAt(idx, SHARED_INSTANCE_DUMMY.matrix);
    });
    ref.current.count = items.length;
    ref.current.instanceMatrix.needsUpdate = true;
  }, [items]);

  if (items.length === 0) return null;

  return (
    <instancedMesh
      ref={ref}
      name={name}
      args={[geometry, mat, items.length]}
      castShadow
      receiveShadow
    />
  );
}

/**
 * Genangan cahaya lembut (light pool) di permukaan jalan / halaman untuk lampu PJU & teras saat malam hari.
 * Hanya 1 draw call untuk seluruh titik lampu.
 */
function NightLightPools({
  positions,
  radius = 4.2,
  nightGlow,
}: {
  positions: [number, number, number][];
  radius?: number;
  nightGlow: number;
}) {
  const ref = useRef<THREE.InstancedMesh | null>(null);
  const poolTex = useMemo(() => getLightPoolTexture(), []);
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  const mat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: poolTex,
        transparent: true,
        opacity: 0.72 * nightGlow,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    // Buat material sekali agar transisi opacity genangan cahaya malam halus tanpa recompile
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [poolTex],
  );

  useEffect(() => {
    mat.opacity = 0.72 * nightGlow;
  }, [mat, nightGlow]);

  useEffect(() => {
    return () => {
      geo.dispose();
      mat.dispose();
    };
  }, [geo, mat]);

  useLayoutEffect(() => {
    if (!ref.current) return;
    const dummy = new THREE.Object3D();
    positions.forEach((pos, idx) => {
      dummy.position.set(pos[0], pos[1], pos[2]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(radius * 2, 1, radius * 2);
      dummy.updateMatrix();
      ref.current!.setMatrixAt(idx, dummy.matrix);
    });
    ref.current.count = positions.length;
    ref.current.instanceMatrix.needsUpdate = true;
  }, [positions, radius]);

  if (nightGlow <= 0.04 || positions.length === 0) return null;

  return (
    <instancedMesh
      ref={ref}
      name="Night_Street_Light_Pools"
      args={[geo, mat, positions.length]}
    />
  );
}

/**
 * Dinding teknis BOS dengan plinth beton, kanopi pelindung, lampu kerja malam, dan pipa conduit rapi.
 */
function BosMountingWall({
  position,
  width = 3.9,
  height = 2.6,
  signTitle,
  signSubtitle,
  nightGlow = 0,
}: {
  position: [number, number, number];
  width?: number;
  height?: number;
  signTitle?: string;
  signSubtitle?: string;
  nightGlow?: number;
}) {
  const signTex = useMemo(
    () =>
      signTitle
        ? getStationSignTexture(signTitle, signSubtitle ?? 'SOLAR PV BOS PANEL')
        : null,
    [signTitle, signSubtitle],
  );

  const conduits = useMemo<BoxTransform[]>(
    () => [
      // Cable tray galvanis horizontal atas (jalur feeder & distribusi AC atas)
      { pos: [0, 2.28, 0.03], scale: [width - 0.34, 0.07, 0.06] },
      // Cable tray utama bawah (jalur kabel DC Combiner -> SCC -> Inverter & AC -> MCCB -> kWh Exim)
      { pos: [-0.05, 1.04, 0.032], scale: [width - 0.42, 0.065, 0.06] },
      // Junction box DC masuk atas kiri & AC distribusi kanan bawah
      { pos: [-1.84, 2.28, 0.052], scale: [0.16, 0.16, 0.09] },
      { pos: [1.66, 1.04, 0.052], scale: [0.16, 0.16, 0.09] },
      // Kotak Emergency PV Disconnect Switch di kiri DC Combiner (jalur down-conduit PV)
      { pos: [-1.84, 1.66, 0.055], scale: [0.15, 0.19, 0.095] },
      // Braket penyangga tray bawah (4 buah rapi menempel dinding)
      { pos: [-1.55, 0.99, 0.035], scale: [0.04, 0.07, 0.06] },
      { pos: [-0.55, 0.99, 0.035], scale: [0.04, 0.07, 0.06] },
      { pos: [0.55, 0.99, 0.035], scale: [0.04, 0.07, 0.06] },
      { pos: [1.45, 0.99, 0.035], scale: [0.04, 0.07, 0.06] },
      // Batang busbar grounding tembaga & pipa drop ke ground rod di kanan bawah
      { pos: [1.66, 0.56, 0.03], scale: [0.032, 0.88, 0.032] },
      { pos: [1.66, 0.24, 0.048], scale: [0.22, 0.055, 0.038] },
    ],
    [width],
  );

  return (
    <group name="BOS_Technical_Wall" position={position}>
      {/* Dinding beton plaster rapi */}
      <mesh position={[0, height / 2, -0.09]} castShadow receiveShadow>
        <boxGeometry args={[width, height, 0.18]} />
        <meshStandardMaterial color="#e4e4e7" roughness={0.82} metalness={0.04} />
      </mesh>
      {/* Plinth / lantai kerja beton */}
      <mesh position={[0, 0.05, 0.45]} receiveShadow>
        <boxGeometry args={[width + 0.36, 0.1, 1.3]} />
        <meshStandardMaterial color="#a1a1aa" roughness={0.88} />
      </mesh>
      {/* Kanopi baja pelindung hujan */}
      <mesh position={[0, height + 0.05, 0.42]} castShadow>
        <boxGeometry args={[width + 0.36, 0.09, 1.3]} />
        <meshStandardMaterial color="#27272a" metalness={0.55} roughness={0.38} />
      </mesh>
      {/* Lampu strip LED bawah kanopi BOS (hanya aktif saat senja/malam agar hemat draw calls siang) */}
      {nightGlow > 0.05 && (
        <mesh position={[0, height - 0.005, 0.52]}>
          <boxGeometry args={[width * 0.68, 0.03, 0.08]} />
          <meshStandardMaterial
            color="#fef08a"
            emissive="#fde047"
            emissiveIntensity={nightGlow * 2.1}
            roughness={0.3}
          />
        </mesh>
      )}
      {/* Pipa conduit kabel (1 draw call) */}
      <InstancedBoxes
        name="BOS_Conduit_Trays"
        items={conduits}
        color="#71717a"
        metalness={0.75}
        roughness={0.32}
        castShadow={false}
      />
      {/* Plakat identitas bila ada */}
      {signTex && (
        <mesh position={[0, height - 0.22, 0.02]}>
          <planeGeometry args={[1.55, 0.45]} />
          <meshBasicMaterial map={signTex} />
        </mesh>
      )}
    </group>
  );
}

/**
 * Pohon peneduh berlapis yang melempar bayangan nyata ke atap.
 */
function ShadeTree({ position }: { position: [number, number, number] }) {
  return (
    <group name="Shade_Tree_Movable" position={position}>
      <mesh position={[0, 0.14, 0]} receiveShadow>
        <cylinderGeometry args={[0.95, 1.05, 0.28, 14]} />
        <meshStandardMaterial color="#71717a" roughness={0.9} />
      </mesh>
      <mesh position={[0, 2.3, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.2, 0.34, 4.4, 10]} />
        <meshStandardMaterial color="#5c4033" roughness={0.92} />
      </mesh>
      <mesh position={[0, 5.2, 0]} castShadow receiveShadow>
        <dodecahedronGeometry args={[2.15, 1]} />
        <meshStandardMaterial color="#365314" roughness={0.88} />
      </mesh>
      <mesh position={[1.15, 4.6, 0.65]} castShadow receiveShadow>
        <dodecahedronGeometry args={[1.48, 1]} />
        <meshStandardMaterial color="#3f6212" roughness={0.88} />
      </mesh>
      <mesh position={[-1.05, 4.75, -0.55]} castShadow receiveShadow>
        <dodecahedronGeometry args={[1.55, 1]} />
        <meshStandardMaterial color="#4d7c0f" roughness={0.88} />
      </mesh>
      <mesh position={[0.2, 6.4, -0.2]} castShadow receiveShadow>
        <dodecahedronGeometry args={[1.25, 1]} />
        <meshStandardMaterial color="#365314" roughness={0.88} />
      </mesh>
    </group>
  );
}

/**
 * SCEN_HOUSE: Rumah Tropis Modern 2 Lantai dengan atap STATIS 22 deg.
 * Audit V3: tinggi bodi utama diturunkan ke y=5.75m dan gable dipresisikan ke bawah atap (y_bottom=5.82m) agar 0% clipping.
 */
function HouseEnvironment({ nightGlow }: { nightGlow: number }) {
  const roofType = useSolarStore((s) => s.roofType);
  const treeOffset = useSolarStore((s) => s.treeOffset);

  const roofTexKind =
    roofType === 'PITCHED_TILE'
      ? 'tile'
      : roofType === 'FLAT_CONCRETE'
        ? 'concrete'
        : 'metal';
  const roofTex = useMemo(() => getRoofTexture(roofTexKind), [roofTexKind]);
  const woodTex = useMemo(() => getWoodSlatTexture(), []);
  const layout = useMemo(() => getScenarioLayout('SCEN_HOUSE'), []);
  const pitchRad = layout.roofSlopeRad; // 22 deg STATIS

  // Geometri dinding gable segitiga presisi rapat di bawah sisi bawah atap depan (y=5.80 di z=+4.3 -> puncak 8.80 di z=-3.14)
  const gableGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-4.3, 5.73);
    shape.lineTo(4.3, 5.73);
    shape.lineTo(4.3, 5.8);
    shape.lineTo(-3.14, 8.8);
    shape.lineTo(-4.3, 8.05);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: 9.8, bevelEnabled: false });
    g.rotateY(-Math.PI / 2);
    g.translate(4.9, 0, 0);
    return g;
  }, []);

  useEffect(() => {
    return () => {
      gableGeo.dispose();
    };
  }, [gableGeo]);

  const darkMetalTrim = useMemo<BoxTransform[]>(
    () => [
      // Bingkai kusen jendela lantai 2 kanan
      { pos: [2.1, 5.15, 4.35], scale: [3.72, 0.08, 0.1] },
      { pos: [2.1, 3.55, 4.35], scale: [3.72, 0.08, 0.1] },
      { pos: [0.28, 4.35, 4.35], scale: [0.08, 1.68, 0.1] },
      { pos: [2.1, 4.35, 4.35], scale: [0.06, 1.6, 0.1] },
      { pos: [3.92, 4.35, 4.35], scale: [0.08, 1.68, 0.1] },
      // Bingkai kusen jendela lantai 1 kanan
      { pos: [2.35, 2.75, 4.35], scale: [3.4, 0.08, 0.1] },
      { pos: [2.35, 0.75, 4.35], scale: [3.4, 0.08, 0.1] },
      { pos: [0.69, 1.75, 4.35], scale: [0.08, 2.08, 0.1] },
      { pos: [2.35, 1.75, 4.35], scale: [0.06, 2.0, 0.1] },
      { pos: [4.01, 1.75, 4.35], scale: [0.08, 2.08, 0.1] },
      // Bingkai pintu utama
      { pos: [-1.8, 2.65, 4.36], scale: [1.55, 0.08, 0.12] },
      { pos: [-2.54, 1.5, 4.36], scale: [0.08, 2.38, 0.12] },
      { pos: [-1.06, 1.5, 4.36], scale: [0.08, 2.38, 0.12] },
      // Railing balkon lantai 2
      { pos: [0, 4.02, 5.05], scale: [9.8, 0.06, 0.06] },
      { pos: [-4.85, 3.6, 5.05], scale: [0.06, 0.85, 0.06] },
      { pos: [0, 3.6, 5.05], scale: [0.06, 0.85, 0.06] },
      { pos: [4.85, 3.6, 5.05], scale: [0.06, 0.85, 0.06] },
      // Tiang baja kanopi carport
      { pos: [9.15, 1.6, 3.9], scale: [0.14, 3.2, 0.14] },
      { pos: [9.15, 1.6, 0.4], scale: [0.14, 3.2, 0.14] },
      // Talang air depan & bubungan (ridge cap)
      { pos: [0, 5.72, 4.72], scale: [11.3, 0.14, 0.14] },
      { pos: [0, 9.02, -3.14], scale: [11.35, 0.16, 0.28] },
      // Lisplang atap kiri & kanan
      { pos: [-5.62, 7.35, 0.75], scale: [0.08, 0.24, 8.45], rot: [pitchRad, 0, 0] },
      { pos: [5.62, 7.35, 0.75], scale: [0.08, 0.24, 8.45], rot: [pitchRad, 0, 0] },
      // Pagar rendah halaman depan & kiri
      { pos: [-4.5, 0.85, 8.4], scale: [7.6, 0.08, 0.08] },
      { pos: [-4.5, 0.55, 8.4], scale: [7.6, 0.08, 0.08] },
      // Pipa talang vertikal (downspout) kiri & kanan depan rumah
      { pos: [-4.94, 2.95, 4.35], scale: [0.09, 5.5, 0.09] },
      { pos: [4.94, 2.95, 4.35], scale: [0.09, 5.5, 0.09] },
      // Unit Outdoor AC Split + pipa refrigeran di dinding kiri rumah
      { pos: [-5.14, 1.45, -1.2], scale: [0.38, 0.68, 0.86] },
      { pos: [-5.0, 2.35, -1.2], scale: [0.07, 1.25, 0.07] },
      // Rangka gerbang carport & 2 bollard lampu taman depan
      { pos: [1.2, 0.72, 8.4], scale: [0.22, 1.44, 0.22] },
      { pos: [9.4, 0.72, 8.4], scale: [0.22, 1.44, 0.22] },
      { pos: [-3.8, 0.36, 7.6], scale: [0.14, 0.68, 0.14] },
      { pos: [-0.2, 0.36, 7.6], scale: [0.14, 0.68, 0.14] },
      // 4 Ban & trim bawah mobil listrik minimalis parkir di carport depan (z = 3.95..7.15, 100% bebas jalur pandang Ruang Inverter & Panel!)
      { pos: [6.42, 0.28, 4.6], scale: [0.22, 0.52, 0.52] },
      { pos: [7.88, 0.28, 4.6], scale: [0.22, 0.52, 0.52] },
      { pos: [6.42, 0.28, 6.45], scale: [0.22, 0.52, 0.52] },
      { pos: [7.88, 0.28, 6.45], scale: [0.22, 0.52, 0.52] },
      // Kaca kabin mobil listrik di carport
      { pos: [7.15, 1.12, 5.55], scale: [1.32, 0.42, 1.55] },
    ],
    [pitchRad],
  );

  const windowColor = nightGlow > 0.15 ? '#fde68a' : '#1e293b';

  return (
    <group name="Environment_SCEN_HOUSE">
      {/* Tapak halaman rumput & pelat beton teras/carport */}
      <mesh position={[0.8, 0.02, 0.8]} receiveShadow>
        <boxGeometry args={[20.5, 0.04, 17.5]} />
        <meshStandardMaterial color="#d6d3cb" roughness={0.92} />
      </mesh>
      {/* Trotoar & jalan aspal lingkungan depan rumah (z = 9.6..14.0, bebas pagar z = 8.4) */}
      <mesh position={[0.8, 0.055, 9.2]} receiveShadow>
        <boxGeometry args={[24.0, 0.07, 1.1]} />
        <meshStandardMaterial color="#a1a1aa" roughness={0.86} />
      </mesh>
      <mesh position={[0.8, 0.03, 11.95]} receiveShadow>
        <boxGeometry args={[24.0, 0.05, 4.4]} />
        <meshStandardMaterial color="#3f3f46" roughness={0.9} />
      </mesh>
      <mesh position={[-4.8, 0.045, 5.6]} receiveShadow>
        <boxGeometry args={[8.4, 0.03, 5.4]} />
        <meshStandardMaterial color="#7d9468" roughness={0.95} />
      </mesh>
      {/* Bodi mobil listrik (EV) minimalis parkir di carport depan (bebas dari Ruang Inverter & Panel) */}
      <mesh position={[7.15, 0.66, 5.55]} castShadow receiveShadow>
        <boxGeometry args={[1.64, 0.56, 3.2]} />
        <meshStandardMaterial color="#e4e4e7" metalness={0.45} roughness={0.32} />
      </mesh>
      {/* Lampu taman bollard depan menyala hangat saat malam */}
      {nightGlow > 0.05 && (
        <InstancedBoxes
          name="House_Garden_Bollard_Lamps"
          items={[
            { pos: [-3.8, 0.68, 7.6], scale: [0.16, 0.12, 0.16] },
            { pos: [-0.2, 0.68, 7.6], scale: [0.16, 0.12, 0.16] },
          ]}
          color="#fef9c3"
          emissive="#fde047"
          emissiveIntensity={nightGlow * 2.4}
          castShadow={false}
        />
      )}

      {/* Pondasi berundak rumah + anak tangga teras */}
      <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
        <boxGeometry args={[10.4, 0.32, 9.2]} />
        <meshStandardMaterial color="#71717a" roughness={0.88} />
      </mesh>
      <mesh position={[-1.8, 0.1, 5.1]} receiveShadow>
        <boxGeometry args={[3.4, 0.2, 1.3]} />
        <meshStandardMaterial color="#a1a1aa" roughness={0.85} />
      </mesh>

      {/* Dinding pagar rendah beton */}
      <mesh position={[-8.6, 0.55, 2.6]} castShadow receiveShadow>
        <boxGeometry args={[0.24, 1.1, 11.8]} />
        <meshStandardMaterial color="#d4d4d8" roughness={0.86} />
      </mesh>
      <mesh position={[-4.5, 0.25, 8.4]} castShadow receiveShadow>
        <boxGeometry args={[8.2, 0.5, 0.24]} />
        <meshStandardMaterial color="#d4d4d8" roughness={0.86} />
      </mesh>

      {/* Struktur utama Rumah 2 Lantai (y = 0.30..5.75, bersih di bawah eave depan 5.82m) */}
      <mesh position={[0, 3.025, 0]} castShadow receiveShadow>
        <boxGeometry args={[9.8, 5.45, 8.6]} />
        <meshStandardMaterial color="#f4f4f5" roughness={0.84} />
      </mesh>
      {/* Dinding gable penutup bawah atap miring */}
      <mesh geometry={gableGeo} castShadow receiveShadow>
        <meshStandardMaterial color="#e4e4e7" roughness={0.84} />
      </mesh>

      {/* Aksen kisi kayu tropis lantai 2 & pintu utama kayu */}
      <mesh position={[-2.6, 4.45, 4.35]} castShadow>
        <boxGeometry args={[3.6, 2.0, 0.09]} />
        <meshStandardMaterial map={woodTex} roughness={0.72} />
      </mesh>
      <mesh position={[-1.8, 1.48, 4.34]} castShadow>
        <boxGeometry args={[1.4, 2.28, 0.08]} />
        <meshStandardMaterial color="#784c2e" roughness={0.68} />
      </mesh>

      {/* Lampu teras hangat di samping pintu masuk */}
      <mesh position={[-0.72, 2.32, 4.38]}>
        <boxGeometry args={[0.14, 0.28, 0.1]} />
        <meshStandardMaterial
          color={nightGlow > 0.1 ? '#fef08a' : '#e4e4e7'}
          emissive="#fbbf24"
          emissiveIntensity={nightGlow * 2.4}
        />
      </mesh>

      {/* Kaca jendela reflektif lantai 1 & 2 (menyala hangat otomatis saat sore/malam) */}
      <mesh position={[2.1, 4.35, 4.33]}>
        <boxGeometry args={[3.6, 1.56, 0.05]} />
        <meshPhysicalMaterial
          color={windowColor}
          emissive="#fbbf24"
          emissiveIntensity={nightGlow * 1.25}
          roughness={0.14}
          metalness={nightGlow > 0.3 ? 0.08 : 0.32}
        />
      </mesh>
      <mesh position={[2.35, 1.75, 4.33]}>
        <boxGeometry args={[3.28, 1.96, 0.05]} />
        <meshPhysicalMaterial
          color={windowColor}
          emissive="#f59e0b"
          emissiveIntensity={nightGlow * 1.35}
          roughness={0.14}
          metalness={nightGlow > 0.3 ? 0.08 : 0.32}
        />
      </mesh>

      {/* Pelat balkon lantai 2 + kaca railing */}
      <mesh position={[0, 3.16, 4.72]} castShadow receiveShadow>
        <boxGeometry args={[10.0, 0.16, 0.88]} />
        <meshStandardMaterial color="#71717a" roughness={0.75} />
      </mesh>
      <mesh position={[0, 3.6, 5.05]}>
        <boxGeometry args={[9.7, 0.72, 0.03]} />
        <meshStandardMaterial color="#94a3b8" transparent opacity={0.32} roughness={0.15} />
      </mesh>

      {/* Kanopi Carport berbilah kayu di sisi kanan */}
      <mesh position={[7.15, 3.22, 2.15]} castShadow receiveShadow>
        <boxGeometry args={[4.4, 0.14, 4.1]} />
        <meshStandardMaterial map={woodTex} roughness={0.7} />
      </mesh>

      {/* Atap Miring Depan STATIS 22 deg (tepat sesuai sceneLayout.ts) */}
      <mesh
        position={[0, 7.35, 0.75]}
        rotation={[pitchRad, 0, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[11.2, 0.18, 8.4]} />
        <meshStandardMaterial map={roofTex} roughness={0.58} metalness={0.28} />
      </mesh>
      {/* Atap Miring Belakang bertemu rapat pada puncak bubungan */}
      <mesh
        position={[0, 8.38, -4.08]}
        rotation={[-0.52, 0, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[11.2, 0.18, 2.25]} />
        <meshStandardMaterial map={roofTex} roughness={0.58} metalness={0.28} />
      </mesh>

      {/* Seluruh kusen, lisplang, talang, bubungan, dan tiang carport dalam 1 draw call */}
      <InstancedBoxes
        name="House_Architectural_Trim"
        items={darkMetalTrim}
        color="#27272a"
        metalness={0.62}
        roughness={0.36}
      />

      {/* Genangan cahaya teras & carport saat malam */}
      <NightLightPools
        positions={[
          [-1.4, 0.22, 5.2],
          [7.15, 0.12, 1.5],
        ]}
        radius={3.2}
        nightGlow={nightGlow}
      />

      {/* Ruang BOS rapi di sisi kanan carport */}
      <BosMountingWall
        position={layout.bosOrigin}
        width={4.0}
        height={2.6}
        signTitle="PANEL PLTS RUMAH"
        signSubtitle="HYBRID 1-FASA 220V"
        nightGlow={nightGlow}
      />

      {/* Pohon peneduh yang posisinya mengikuti treeOffset */}
      <ShadeTree position={[-5.8 + treeOffset[0], 0, 6.2 + treeOffset[1]]} />
    </group>
  );
}

/**
 * SCEN_CLUSTER: Perumahan Klaster Mikrogrid - Audit V3 ZERO CLIPPING!
 * - Koridor jalan aspal (z=10.2..15.8) + trotoar (z=9.0..10.2 & 15.8..17.0) 100% di koridor depan rumah.
 * - 7 Rumah klaster ber-setback bersih (Utara z=-2.4..+4.0 & -15.2..-8.8; Selatan z=19.6..26.0) dengan dinding pentagon gable rapat di bawah atap pelana.
 * - Lampu jalan PJU di tepi trotoar (z=9.45 & z=16.55), jauh dari dinding rumah & menyala hangat otomatis saat malam.
 * - Community Power House berbentuk prisma trapesium presisi mengikuti kemiringan atap 25 deg (0% dinding tembus atap!).
 */
function ClusterEnvironment({ nightGlow }: { nightGlow: number }) {
  const tileTex = useMemo(() => getRoofTexture('tile'), []);
  const layout = useMemo(() => getScenarioLayout('SCEN_CLUSTER'), []);
  const pitchRad = layout.roofSlopeRad; // 25 deg STATIS

  // Geometri prisma trapesium Community Power House (depan z=+4.7, y=3.14; belakang z=-5.5, y=7.89)
  // tepat di bawah sisi bawah atap miring 25 deg (y_bottom = 3.16 di +4.7 dan 7.92 di -5.5).
  const powerHouseBodyGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-5.5, 0.04);
    shape.lineTo(4.7, 0.04);
    shape.lineTo(4.7, 3.14);
    shape.lineTo(-5.5, 7.89);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: 16.8, bevelEnabled: false });
    g.rotateY(-Math.PI / 2);
    g.translate(8.4, 0, 0);
    return g;
  }, []);

  // Geometri rumah klaster dengan gable segitiga menyatu: X = -3.8..+3.8, Z = -3.2..+3.2, Y = 0.04..3.80 (sisi) & 5.40 (puncak)
  const clusterHouseBodyGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-3.2, 0.04);
    shape.lineTo(3.2, 0.04);
    shape.lineTo(3.2, 3.8);
    shape.lineTo(0, 5.4);
    shape.lineTo(-3.2, 3.8);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: 7.6, bevelEnabled: false });
    g.rotateY(-Math.PI / 2);
    g.translate(3.8, 0, 0);
    return g;
  }, []);

  useEffect(() => {
    return () => {
      powerHouseBodyGeo.dispose();
      clusterHouseBodyGeo.dispose();
    };
  }, [powerHouseBodyGeo, clusterHouseBodyGeo]);

  // 7 kavling rumah klaster simetris dengan setback halaman bersih ke koridor jalan (z=9.0..17.0)
  const houses = useMemo<Array<{ x: number; z: number; facing: 1 | -1 }>>(
    () => [
      // Deret Utara Depan (menghadap Selatan +Z ke koridor jalan, setback 5.0m ke trotoar utara z=9.0)
      { x: -18.5, z: 0.8, facing: 1 },
      { x: 18.5, z: 0.8, facing: 1 },
      // Deret Utara Belakang (menghadap Selatan +Z, jarak aman 6.4m dari deret depan)
      { x: -18.5, z: -12.0, facing: 1 },
      { x: 18.5, z: -12.0, facing: 1 },
      // Deret Selatan (di seberang jalan, menghadap Utara -Z ke koridor jalan, setback 2.6m dari trotoar selatan z=17.0)
      { x: -12.5, z: 22.8, facing: -1 },
      { x: 0.0, z: 22.8, facing: -1 },
      { x: 12.5, z: 22.8, facing: -1 },
    ],
    [],
  );

  const clusterDetails = useMemo(() => {
    const gableAlpha = Math.atan2(1.6, 3.2); // ~26.57 deg persis sejajar lereng gable rumah
    const roofs: BoxTransform[] = [];
    const darkAccents: BoxTransform[] = [];
    const litWindows: BoxTransform[] = [];
    const lawnPads: BoxTransform[] = [];
    const roadMarkings: BoxTransform[] = [];
    const pjuLamps: BoxTransform[] = [];
    const lightPoolCoords: [number, number, number][] = [];

    houses.forEach(({ x: hx, z: hz, facing }) => {
      // Halaman rumput kavling rapi di depan setiap rumah (tidak pernah menyentuh trotoar!)
      lawnPads.push({
        pos: [hx, 0.055, hz + facing * 4.5],
        scale: [7.8, 0.03, 2.2],
      });
      // Atap pelana 2 bidang rapat (sisi bawah di z=±3.20 adalah y=3.82m > dinding 3.80m -> 0% clipping!)
      roofs.push({
        pos: [hx, 4.554, hz + 1.875],
        scale: [8.3, 0.16, 4.22],
        rot: [gableAlpha, 0, 0],
      });
      roofs.push({
        pos: [hx, 4.554, hz - 1.875],
        scale: [8.3, 0.16, 4.22],
        rot: [-gableAlpha, 0, 0],
      });
      // Bubungan & kanopi teras + carport rumah klaster (aman dari koridor jalan & trotoar)
      darkAccents.push({ pos: [hx, 5.51, hz], scale: [8.36, 0.14, 0.26] });
      darkAccents.push({
        pos: [hx - 1.45 * facing, 2.52, hz + facing * 3.8],
        scale: [2.5, 0.1, 1.35],
      });
      // Tiang tipis kanopi teras depan rumah klaster
      darkAccents.push({
        pos: [hx - 2.6 * facing, 1.28, hz + facing * 4.38],
        scale: [0.1, 2.5, 0.1],
      });
      darkAccents.push({
        pos: [hx - 0.3 * facing, 1.28, hz + facing * 4.38],
        scale: [0.1, 2.5, 0.1],
      });
      // Pintu utama
      darkAccents.push({
        pos: [hx - 1.45 * facing, 1.22, hz + facing * 3.24],
        scale: [1.1, 2.25, 0.08],
      });
      // Kusen jendela & kaca jendela (menyala hangat saat malam)
      darkAccents.push({
        pos: [hx + 1.35 * facing, 1.95, hz + facing * 3.24],
        scale: [2.36, 1.48, 0.06],
      });
      litWindows.push({
        pos: [hx + 1.35 * facing, 1.95, hz + facing * 3.26],
        scale: [2.18, 1.32, 0.05],
      });
      // Jendela ventilasi atas gable depan
      litWindows.push({
        pos: [hx, 4.42, hz + facing * 3.24],
        scale: [1.1, 0.55, 0.05],
      });
    });

    // 8 Pohon peneduh boulevard di pinggir taman (bebas rumah, trotoar, dan PJU!)
    const treeTrunks: BoxTransform[] = [];
    const treeCrowns: BoxTransform[] = [];
    const treeCoords: [number, number][] = [
      [-25.5, 7.6],
      [-12.5, 7.6],
      [12.5, 7.6],
      [25.5, 7.6],
      [-21.5, 18.2],
      [-6.2, 18.2],
      [6.2, 18.2],
      [21.5, 18.2],
    ];
    treeCoords.forEach(([tx, tz]) => {
      treeTrunks.push({ pos: [tx, 1.35, tz], scale: [0.24, 2.6, 0.24] });
      treeCrowns.push({ pos: [tx, 3.1, tz], scale: [1.85, 1.6, 1.85] });
      treeCrowns.push({ pos: [tx, 4.05, tz], scale: [1.2, 1.0, 1.2] });
    });

    // Lampu jalan (PJU) di trotoar Utara (z = 9.45, lengan mengarah ke jalan +Z)
    [-22, -10.5, 10.5, 22].forEach((lx) => {
      darkAccents.push({ pos: [lx, 0.22, 9.45], scale: [0.34, 0.24, 0.34] }); // pedestal base
      darkAccents.push({ pos: [lx, 2.7, 9.45], scale: [0.13, 5.2, 0.13] }); // tiang
      darkAccents.push({ pos: [lx, 5.22, 10.05], scale: [0.16, 0.12, 1.25] }); // lengan
      pjuLamps.push({ pos: [lx, 5.14, 10.55], scale: [0.28, 0.08, 0.44] }); // lampu LED
      lightPoolCoords.push([lx, 0.105, 11.1]);
    });

    // Lampu jalan (PJU) di trotoar Selatan (z = 16.55, lengan mengarah ke jalan -Z)
    [-16, 0, 16].forEach((lx) => {
      darkAccents.push({ pos: [lx, 0.22, 16.55], scale: [0.34, 0.24, 0.34] });
      darkAccents.push({ pos: [lx, 2.7, 16.55], scale: [0.13, 5.2, 0.13] });
      darkAccents.push({ pos: [lx, 5.22, 15.95], scale: [0.16, 0.12, 1.25] });
      pjuLamps.push({ pos: [lx, 5.14, 15.45], scale: [0.28, 0.08, 0.44] });
      lightPoolCoords.push([lx, 0.105, 14.9]);
    });

    // 3 Tiang distribusi listrik mikrogrid + 3 kabel konduktor saluran udara (z = -7.2, bebas bangunan!)
    [-11, 0, 11].forEach((px) => {
      darkAccents.push({ pos: [px, 3.85, -7.2], scale: [0.18, 7.6, 0.18] });
      darkAccents.push({ pos: [px, 7.2, -7.2], scale: [1.85, 0.12, 0.12] });
    });
    [-0.7, 0, 0.7].forEach((cz) => {
      darkAccents.push({ pos: [0, 7.32, -7.2 + cz * 0.25], scale: [22.2, 0.035, 0.035] });
    });

    // Pagar pengaman area halaman Community Power House & kotak panel distribusi komplek
    darkAccents.push({ pos: [-8.2, 0.55, 6.7], scale: [0.1, 1.0, 3.4] });
    darkAccents.push({ pos: [8.2, 0.55, 6.7], scale: [0.1, 1.0, 3.4] });
    darkAccents.push({ pos: [7.2, 0.85, 5.6], scale: [0.9, 1.6, 0.55] });

    // Marka garis putus-putus putih di tengah badan jalan aspal (z = 13.0)
    for (let mx = -24; mx <= 24; mx += 4.2) {
      roadMarkings.push({ pos: [mx, 0.095, 13.0], scale: [2.1, 0.015, 0.16] });
    }

    // Louver ventilasi & pintu gardu Community Power House (depan z = +4.72, y <= 2.9m aman di bawah atap 3.16m!)
    darkAccents.push({ pos: [-5.5, 1.35, 4.74], scale: [2.1, 2.4, 0.1] });
    darkAccents.push({ pos: [5.5, 2.05, 4.74], scale: [2.6, 0.85, 0.1] });
    litWindows.push({ pos: [5.5, 2.05, 4.78], scale: [2.35, 0.65, 0.05] });
    // Talang depan & bubungan belakang Community Power House
    darkAccents.push({ pos: [0, 8.15, -5.56], scale: [18.0, 0.18, 0.28] });
    darkAccents.push({ pos: [0, 3.18, 4.82], scale: [17.9, 0.14, 0.16] });

    return {
      roofs,
      darkAccents,
      litWindows,
      lawnPads,
      roadMarkings,
      pjuLamps,
      lightPoolCoords,
      treeTrunks,
      treeCrowns,
    };
  }, [houses]);

  const houseBodyInstances = useMemo(
    () => houses.map((h) => ({ pos: [h.x, 0, h.z] as [number, number, number], rotY: 0 })),
    [houses],
  );

  return (
    <group name="Environment_SCEN_CLUSTER">
      {/* Tapak kawasan klaster */}
      <mesh position={[0, 0.02, 4.0]} receiveShadow>
        <boxGeometry args={[58, 0.04, 52]} />
        <meshStandardMaterial color="#d6d3cb" roughness={0.92} />
      </mesh>

      {/* Koridor Jalan Aspal Klaster (z = 10.2 .. 15.8) + Trotoar Utara (9.0..10.2) & Selatan (15.8..17.0) */}
      <mesh position={[0, 0.06, 13.0]} receiveShadow>
        <boxGeometry args={[58, 0.06, 5.6]} />
        <meshStandardMaterial color="#3f3f46" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.09, 9.6]} receiveShadow>
        <boxGeometry args={[58, 0.1, 1.2]} />
        <meshStandardMaterial color="#a1a1aa" roughness={0.86} />
      </mesh>
      <mesh position={[0, 0.09, 16.4]} receiveShadow>
        <boxGeometry args={[58, 0.1, 1.2]} />
        <meshStandardMaterial color="#a1a1aa" roughness={0.86} />
      </mesh>

      {/* Marka garis tengah jalan (1 draw call) */}
      <InstancedBoxes
        name="Cluster_Road_Markings"
        items={clusterDetails.roadMarkings}
        color="#f4f4f5"
        roughness={0.75}
        castShadow={false}
      />

      {/* Halaman hijau depan setiap kavling (1 draw call) */}
      <InstancedBoxes
        name="Cluster_Lawn_Pads"
        items={clusterDetails.lawnPads}
        color="#7d9468"
        roughness={0.95}
        castShadow={false}
      />

      {/* 8 Pohon Peneduh Boulevard (2 draw calls total, bebas bangunan & jalan) */}
      <InstancedBoxes
        name="Cluster_Boulevard_Tree_Trunks"
        items={clusterDetails.treeTrunks}
        color="#5c4033"
        roughness={0.92}
      />
      <InstancedBoxes
        name="Cluster_Boulevard_Tree_Crowns"
        items={clusterDetails.treeCrowns}
        color="#3f6212"
        roughness={0.88}
      />

      {/* 7 Rumah Klaster dengan dinding gable menyatu (1 draw call, 0% clipping atap) */}
      <InstancedGeometryList
        name="Cluster_Houses_Bodies_Gable"
        geometry={clusterHouseBodyGeo}
        items={houseBodyInstances}
        color="#f4f4f5"
        roughness={0.84}
      />
      <InstancedBoxes
        name="Cluster_Houses_Gable_Roofs"
        items={clusterDetails.roofs}
        color="#8c4332"
        roughness={0.76}
      />
      <InstancedBoxes
        name="Cluster_Infrastructure_Trim"
        items={clusterDetails.darkAccents}
        color="#27272a"
        metalness={0.55}
        roughness={0.4}
      />

      {/* Jendela rumah klaster & gardu yang menyala hangat otomatis saat sore/malam (1 draw call) */}
      <InstancedBoxes
        name="Cluster_Lit_Windows"
        items={clusterDetails.litWindows}
        color={nightGlow > 0.15 ? '#fde68a' : '#1e293b'}
        emissive="#f59e0b"
        emissiveIntensity={nightGlow * 1.45}
        metalness={nightGlow > 0.3 ? 0.05 : 0.35}
        roughness={0.2}
        castShadow={false}
      />

      {/* Lensa Lampu Jalan PJU menyala otomatis saat sore/malam (1 draw call) */}
      <InstancedBoxes
        name="Cluster_PJU_LED_Lamps"
        items={clusterDetails.pjuLamps}
        color={nightGlow > 0.1 ? '#fef9c3' : '#e4e4e7'}
        emissive="#fde047"
        emissiveIntensity={nightGlow * 2.8}
        metalness={0.2}
        roughness={0.25}
        castShadow={false}
      />

      {/* Genangan cahaya hangat lampu jalan di atas aspal saat malam (1 draw call) */}
      <NightLightPools
        positions={clusterDetails.lightPoolCoords}
        radius={3.8}
        nightGlow={nightGlow}
      />

      {/* Community Power House di tengah utara (prisma trapesium presisi di bawah atap 25 deg!) */}
      <group name="Community_Power_House">
        <mesh geometry={powerHouseBodyGeo} castShadow receiveShadow>
          <meshStandardMaterial color="#e4e4e7" roughness={0.82} />
        </mesh>
        {/* Atap miring STATIS 25 deg tepat sesuai sceneLayout.ts */}
        <mesh
          position={[0, 5.65, -0.4]}
          rotation={[pitchRad, 0, 0]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[17.8, 0.2, 11.4]} />
          <meshStandardMaterial map={tileTex} roughness={0.68} />
        </mesh>
      </group>

      {/* Dinding BOS Community Power House */}
      <BosMountingWall
        position={layout.bosOrigin}
        width={4.2}
        height={2.65}
        signTitle="COMMUNITY POWER HOUSE"
        signSubtitle="MICROGRID 3-FASA 380V"
        nightGlow={nightGlow}
      />
    </group>
  );
}

/**
 * SCEN_OFFICE: Gedung Perkantoran 3 Lantai - Upgrade Arsitektural V3:
 * - Lobi masuk proporsional (vestibule kaca recessed, pintu ganda, kanopi cantilever 4 tiang, 3 undak tangga + ramp + planter + papan nama gedung)
 * - Parapet beton + coping aluminium + railing keselamatan stainless steel 2 tingkat di dak
 * - 2 Unit HVAC Chiller detail (skid dudukan, kisi louver, shroud kipas kondensor ganda, panel kontrol, ducting galvanis berflens + penyangga ke shaft)
 * - Ruang tangga/shaft lift dak dengan atap overhang, jendela tangga, fire door, dan tangga servis
 * - Curtain wall kaca 4 sisi dengan pencahayaan interior hangat otomatis saat malam.
 */
function OfficeEnvironment({ nightGlow }: { nightGlow: number }) {
  const concreteTex = useMemo(() => getRoofTexture('concrete'), []);
  const lobbySignTex = useMemo(
    () => getStationSignTexture('SOLAR OFFICE TOWER', 'COMMERCIAL 3-FASA ROOFTOP PV'),
    [],
  );
  const layout = useMemo(() => getScenarioLayout('SCEN_OFFICE'), []);

  const officeTrim = useMemo(() => {
    const mullions: BoxTransform[] = [];
    // Mullion vertikal fasad depan & belakang
    for (let x = -9.6; x <= 9.61; x += 2.4) {
      mullions.push({ pos: [x, 5.5, 12.06], scale: [0.12, 9.4, 0.14] });
      mullions.push({ pos: [x, 5.5, -12.06], scale: [0.12, 9.4, 0.14] });
    }
    // Mullion vertikal samping kiri & kanan
    for (let z = -10.0; z <= 10.01; z += 2.5) {
      mullions.push({ pos: [-11.06, 5.5, z], scale: [0.14, 9.4, 0.12] });
      mullions.push({ pos: [11.06, 5.5, z], scale: [0.14, 9.4, 0.12] });
    }
    // Spandrel lantai + transom tipis antar kaca
    [3.5, 7.0, 10.45].forEach((y) => {
      mullions.push({ pos: [0, y, 12.08], scale: [22.24, 0.34, 0.18] });
      mullions.push({ pos: [0, y, -12.08], scale: [22.24, 0.34, 0.18] });
      mullions.push({ pos: [-11.08, y, 0], scale: [0.18, 0.34, 24.24] });
      mullions.push({ pos: [11.08, y, 0], scale: [0.18, 0.34, 24.24] });
    });
    // Transom menengah per lantai
    [2.1, 5.3, 8.7].forEach((y) => {
      mullions.push({ pos: [0, y, 12.05], scale: [20.6, 0.06, 0.1] });
      mullions.push({ pos: [0, y, -12.05], scale: [20.6, 0.06, 0.1] });
      mullions.push({ pos: [-11.05, y, 0], scale: [0.1, 0.06, 22.6] });
      mullions.push({ pos: [11.05, y, 0], scale: [0.1, 0.06, 22.6] });
    });
    // Coping aluminium di puncak parapet 4 sisi (y = 11.54)
    mullions.push({ pos: [0, 11.54, 11.85], scale: [22.18, 0.08, 0.42] });
    mullions.push({ pos: [0, 11.54, -11.85], scale: [22.18, 0.08, 0.42] });
    mullions.push({ pos: [-10.85, 11.54, 0], scale: [0.42, 0.08, 24.12] });
    mullions.push({ pos: [10.85, 11.54, 0], scale: [0.42, 0.08, 24.12] });

    // Railing pengaman dak 2 tingkat (handrail y=11.98 & mid-rail y=11.76 + stanchion tiap 3m)
    [11.98, 11.76].forEach((ry) => {
      mullions.push({ pos: [0, ry, 11.85], scale: [21.9, 0.04, 0.04] });
      mullions.push({ pos: [0, ry, -11.85], scale: [21.9, 0.04, 0.04] });
      mullions.push({ pos: [-10.85, ry, 0], scale: [0.04, 0.04, 23.7] });
      mullions.push({ pos: [10.85, ry, 0], scale: [0.04, 0.04, 23.7] });
    });
    for (let x = -10.85; x <= 10.86; x += 3.1) {
      mullions.push({ pos: [x, 11.78, 11.85], scale: [0.045, 0.46, 0.045] });
      mullions.push({ pos: [x, 11.78, -11.85], scale: [0.045, 0.46, 0.045] });
    }
    for (let z = -9.0; z <= 9.01; z += 3.0) {
      mullions.push({ pos: [-10.85, 11.78, z], scale: [0.045, 0.46, 0.045] });
      mullions.push({ pos: [10.85, 11.78, z], scale: [0.045, 0.46, 0.045] });
    }

    // Kanopi Lobi Struktural Proporsional (4 kolom kembar, rangka atap, kusen pintu geser ganda)
    [-4.2, -3.7, 3.7, 4.2].forEach((cx) => {
      mullions.push({ pos: [cx, 1.95, 14.8], scale: [0.16, 3.8, 0.16] });
    });
    // Balok pengikat & fascia kanopi lobi
    mullions.push({ pos: [0, 3.88, 13.55], scale: [9.2, 0.24, 3.15] });
    // Kusen pintu kaca otomatis ganda lobi
    mullions.push({ pos: [-2.2, 1.5, 12.18], scale: [0.1, 2.75, 0.14] });
    mullions.push({ pos: [2.2, 1.5, 12.18], scale: [0.1, 2.75, 0.14] });
    mullions.push({ pos: [0, 1.5, 12.2], scale: [0.07, 2.75, 0.12] });
    mullions.push({ pos: [0, 2.88, 12.18], scale: [4.5, 0.12, 0.16] });

    // Tangga servis / cat-ladder di samping ruang shaft lift dak
    mullions.push({ pos: [9.44, 12.25, -9.4], scale: [0.05, 3.3, 0.05] });
    mullions.push({ pos: [9.44, 12.25, -8.9], scale: [0.05, 3.3, 0.05] });
    for (let ry = 10.85; ry <= 13.7; ry += 0.35) {
      mullions.push({ pos: [9.44, ry, -9.15], scale: [0.04, 0.04, 0.5] });
    }
    // Sirip sun-shading vertikal (brise-soleil) di sisi kiri/kanan fasad depan kantor
    [-10.1, -8.9, -7.7, 7.7, 8.9, 10.1].forEach((bx) => {
      mullions.push({ pos: [bx, 6.8, 12.26], scale: [0.09, 6.6, 0.36] });
    });
    // 6 Bollard pengaman area drop-off lobi + 2 tiang bendera plaza depan
    [-5.0, -3.0, -1.0, 1.0, 3.0, 5.0].forEach((bx) => {
      mullions.push({ pos: [bx, 0.45, 16.5], scale: [0.14, 0.85, 0.14] });
    });
    [-9.2, 9.2].forEach((fx) => {
      mullions.push({ pos: [fx, 3.2, 15.8], scale: [0.09, 6.4, 0.09] });
    });
    // Cable tray galvanis rooftop dari area array menuju Rooftop PV Room
    mullions.push({ pos: [-1.55, 10.6, -8.25], scale: [0.22, 0.08, 2.3] });
    mullions.push({ pos: [-1.55, 10.55, -7.4], scale: [0.28, 0.1, 0.12] });

    // 2 Unit HVAC Chiller + Skid Dudukan + Louver + Shroud Kipas + Ducting Berflens Detail
    const hvacParts: BoxTransform[] = [
      // Skid rangka dudukan baja di atas dak (y = 10.50..10.66)
      { pos: [-7.8, 10.58, -9.4], scale: [3.1, 0.16, 2.1] },
      { pos: [-4.2, 10.58, -9.4], scale: [3.1, 0.16, 2.1] },
      // Bodi utama 2 Chiller
      { pos: [-7.8, 11.38, -9.4], scale: [2.85, 1.44, 1.85] },
      { pos: [-4.2, 11.38, -9.4], scale: [2.85, 1.44, 1.85] },
      // Shroud kipas kondensor ganda per unit
      { pos: [-8.45, 12.22, -9.4], scale: [0.95, 0.24, 0.95] },
      { pos: [-7.15, 12.22, -9.4], scale: [0.95, 0.24, 0.95] },
      { pos: [-4.85, 12.22, -9.4], scale: [0.95, 0.24, 0.95] },
      { pos: [-3.55, 12.22, -9.4], scale: [0.95, 0.24, 0.95] },
      // Panel kontrol elektrikal di sisi depan tiap chiller
      { pos: [-7.8, 11.28, -8.42], scale: [0.68, 0.72, 0.14] },
      { pos: [-4.2, 11.28, -8.42], scale: [0.68, 0.72, 0.14] },
      // Kisi louver intake depan kiri-kanan
      { pos: [-8.7, 11.3, -8.45], scale: [0.78, 0.95, 0.06] },
      { pos: [-6.9, 11.3, -8.45], scale: [0.78, 0.95, 0.06] },
      { pos: [-5.1, 11.3, -8.45], scale: [0.78, 0.95, 0.06] },
      { pos: [-3.3, 11.3, -8.45], scale: [0.78, 0.95, 0.06] },
      // Jaringan Ducting Utama Galvanis + Cabang dari tiap chiller + Flens Sambungan + Plenum Masuk Dak
      { pos: [-7.8, 11.05, -10.55], scale: [0.55, 0.5, 0.55] },
      { pos: [-4.2, 11.05, -10.55], scale: [0.55, 0.5, 0.55] },
      { pos: [-6.0, 11.05, -10.88], scale: [4.6, 0.52, 0.52] },
      // Cincin flens ducting
      { pos: [-7.2, 11.05, -10.88], scale: [0.06, 0.6, 0.6] },
      { pos: [-6.0, 11.05, -10.88], scale: [0.06, 0.6, 0.6] },
      { pos: [-4.8, 11.05, -10.88], scale: [0.06, 0.6, 0.6] },
      // Vertical drop plenum duct masuk menembus dak beton
      { pos: [-6.0, 10.72, -10.88], scale: [0.7, 0.56, 0.7] },
      // Penyangga ducting H-support ke dak
      { pos: [-7.5, 10.65, -10.88], scale: [0.08, 0.3, 0.64] },
      { pos: [-4.5, 10.65, -10.88], scale: [0.08, 0.3, 0.64] },
    ];

    return { mullions, hvacParts };
  }, []);

  const curtainColor = nightGlow > 0.15 ? '#f5c76b' : '#1e293b';

  return (
    <group name="Environment_SCEN_OFFICE">
      {/* Plaza beton bawah gedung + jalur drop-off beraspal depan */}
      <mesh position={[0, 0.03, 1.5]} receiveShadow>
        <boxGeometry args={[34, 0.06, 36]} />
        <meshStandardMaterial color="#d4d4d8" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.055, 18.6]} receiveShadow>
        <boxGeometry args={[34, 0.05, 3.8]} />
        <meshStandardMaterial color="#3f3f46" roughness={0.9} />
      </mesh>

      {/* Anak tangga lobi 3 undak proporsional + ramp aksesibilitas kiri */}
      <mesh position={[0, 0.1, 14.3]} receiveShadow>
        <boxGeometry args={[10.4, 0.14, 4.6]} />
        <meshStandardMaterial color="#b4b4bc" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.22, 13.7]} receiveShadow>
        <boxGeometry args={[9.4, 0.14, 3.4]} />
        <meshStandardMaterial color="#a1a1aa" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.34, 13.1]} receiveShadow>
        <boxGeometry args={[8.6, 0.14, 2.2]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.84} />
      </mesh>
      {/* Planter hijau kiri & kanan lobi */}
      {[-6.2, 6.2].map((px) => (
        <group key={px} position={[px, 0.06, 13.6]}>
          <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.2, 0.56, 2.4]} />
            <meshStandardMaterial color="#a1a1aa" roughness={0.86} />
          </mesh>
          <mesh position={[0, 0.6, 0]} receiveShadow>
            <boxGeometry args={[1.9, 0.14, 2.1]} />
            <meshStandardMaterial color="#4d7c0f" roughness={0.95} />
          </mesh>
        </group>
      ))}

      {/* Struktur utama Gedung 3 Lantai */}
      <mesh position={[0, 5.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[22.0, 10.4, 24.0]} />
        <meshStandardMaterial color="#e4e4e7" roughness={0.76} />
      </mesh>

      {/* Vestibule Kaca Lobi & Papan Nama Gedung */}
      <mesh position={[0, 1.65, 12.12]}>
        <boxGeometry args={[4.4, 2.7, 0.14]} />
        <meshPhysicalMaterial
          color={nightGlow > 0.15 ? '#fef08a' : '#334155'}
          emissive="#fbbf24"
          emissiveIntensity={nightGlow * 1.5}
          roughness={0.12}
          metalness={0.25}
        />
      </mesh>
      <mesh position={[0, 3.88, 15.14]}>
        <planeGeometry args={[3.4, 0.58]} />
        <meshBasicMaterial map={lobbySignTex} />
      </mesh>
      {/* Downlight soffit kanopi lobi menyala saat malam */}
      <mesh position={[0, 3.74, 13.7]}>
        <boxGeometry args={[6.8, 0.04, 0.32]} />
        <meshStandardMaterial
          color={nightGlow > 0.1 ? '#fef9c3' : '#e4e4e7'}
          emissive="#fde047"
          emissiveIntensity={nightGlow * 2.2}
        />
      </mesh>

      {/* Curtain wall kaca reflektif 4 sisi (menyala hangat otomatis saat malam) */}
      <mesh position={[0, 5.4, 12.02]}>
        <boxGeometry args={[20.6, 9.2, 0.06]} />
        <meshPhysicalMaterial
          color={curtainColor}
          emissive="#f59e0b"
          emissiveIntensity={nightGlow * 0.95}
          roughness={0.12}
          metalness={nightGlow > 0.3 ? 0.12 : 0.38}
        />
      </mesh>
      <mesh position={[0, 5.4, -12.02]}>
        <boxGeometry args={[20.6, 9.2, 0.06]} />
        <meshPhysicalMaterial
          color={curtainColor}
          emissive="#f59e0b"
          emissiveIntensity={nightGlow * 0.85}
          roughness={0.12}
          metalness={nightGlow > 0.3 ? 0.12 : 0.38}
        />
      </mesh>
      <mesh position={[-11.02, 5.4, 0]}>
        <boxGeometry args={[0.06, 9.2, 22.6]} />
        <meshPhysicalMaterial
          color={curtainColor}
          emissive="#f59e0b"
          emissiveIntensity={nightGlow * 0.85}
          roughness={0.12}
          metalness={nightGlow > 0.3 ? 0.12 : 0.38}
        />
      </mesh>
      <mesh position={[11.02, 5.4, 0]}>
        <boxGeometry args={[0.06, 9.2, 22.6]} />
        <meshPhysicalMaterial
          color={curtainColor}
          emissive="#f59e0b"
          emissiveIntensity={nightGlow * 0.85}
          roughness={0.12}
          metalness={nightGlow > 0.3 ? 0.12 : 0.38}
        />
      </mesh>

      {/* Dak Beton Datar (permukaan atas persis y = 10.50m) */}
      <mesh position={[0, 10.4, 0]} receiveShadow>
        <boxGeometry args={[21.8, 0.2, 23.8]} />
        <meshStandardMaterial map={concreteTex} roughness={0.88} />
      </mesh>

      {/* Parapet 4 sisi tinggi 1.0m (y = 10.50..11.50) */}
      <mesh position={[0, 11.0, 11.85]} castShadow>
        <boxGeometry args={[22.0, 1.0, 0.3]} />
        <meshStandardMaterial color="#d4d4d8" roughness={0.82} />
      </mesh>
      <mesh position={[0, 11.0, -11.85]} castShadow>
        <boxGeometry args={[22.0, 1.0, 0.3]} />
        <meshStandardMaterial color="#d4d4d8" roughness={0.82} />
      </mesh>
      <mesh position={[-10.85, 11.0, 0]} castShadow>
        <boxGeometry args={[0.3, 1.0, 23.8]} />
        <meshStandardMaterial color="#d4d4d8" roughness={0.82} />
      </mesh>
      <mesh position={[10.85, 11.0, 0]} castShadow>
        <boxGeometry args={[0.3, 1.0, 23.8]} />
        <meshStandardMaterial color="#d4d4d8" roughness={0.82} />
      </mesh>

      {/* Ruang Tangga / Shaft Lift Dak Detail di belakang kanan */}
      <group name="Rooftop_Lift_Shaft" position={[7.2, 10.5, -9.2]}>
        <mesh position={[0, 1.7, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.4, 3.4, 3.8]} />
          <meshStandardMaterial color="#d4d4d8" roughness={0.8} />
        </mesh>
        {/* Atap overhang beton ruang mesin lift */}
        <mesh position={[0, 3.48, 0]} castShadow>
          <boxGeometry args={[4.8, 0.18, 4.2]} />
          <meshStandardMaterial color="#a1a1aa" roughness={0.84} />
        </mesh>
        {/* Pintu baja tahan api akses tangga dak */}
        <mesh position={[-0.7, 1.12, 1.93]}>
          <boxGeometry args={[1.1, 2.24, 0.08]} />
          <meshStandardMaterial color="#3f3f46" metalness={0.5} roughness={0.4} />
        </mesh>
        {/* Jendela tangga samping menyala saat malam */}
        <mesh position={[0.95, 1.95, 1.93]}>
          <boxGeometry args={[1.35, 1.05, 0.06]} />
          <meshStandardMaterial
            color={nightGlow > 0.15 ? '#fef08a' : '#1e293b'}
            emissive="#fbbf24"
            emissiveIntensity={nightGlow * 1.4}
          />
        </mesh>
        {/* Lampu darurat pintu dak */}
        <mesh position={[-0.7, 2.42, 1.96]}>
          <boxGeometry args={[0.32, 0.12, 0.06]} />
          <meshStandardMaterial
            color="#d1fae5"
            emissive="#10b981"
            emissiveIntensity={0.35 + nightGlow * 1.6}
          />
        </mesh>
      </group>

      {/* Mullions, transom, coping parapet, railing dak, kanopi lobi & cat-ladder (1 draw call) */}
      <InstancedBoxes
        name="Office_CurtainWall_Mullions"
        items={officeTrim.mullions}
        color="#3f3f46"
        metalness={0.72}
        roughness={0.3}
      />

      {/* 2 Unit HVAC Chiller + Skid + Shroud Kipas + Ducting Berflens (1 draw call) */}
      <InstancedBoxes
        name="Rooftop_HVAC_Chillers"
        items={officeTrim.hvacParts}
        color="#71717a"
        metalness={0.58}
        roughness={0.4}
      />

      {/* Genangan cahaya lobi malam */}
      <NightLightPools positions={[[0, 0.42, 13.7]]} radius={4.5} nightGlow={nightGlow} />

      {/* Ruang BOS Rooftop */}
      <BosMountingWall
        position={layout.bosOrigin}
        width={4.2}
        height={2.6}
        signTitle="ROOFTOP PV ROOM"
        signSubtitle="ON-GRID 3-FASA 380V"
        nightGlow={nightGlow}
      />
    </group>
  );
}

/**
 * SCEN_INDUSTRY: Pabrik Bentang Lebar Standing-Seam - Audit V3 ZERO CLIPPING!
 * Bodi pabrik menggunakan ExtrudeGeometry pelana asimetris persis di bawah atap depan (8 deg) & belakang (-8 deg)
 * sehingga dinding depan (y=7.94m) tidak pernah menembus atap depan (y_bottom=7.97m) dan sisi kiri/kanan tertutup rapat.
 */
function IndustryEnvironment({ nightGlow }: { nightGlow: number }) {
  const metalTex = useMemo(() => getRoofTexture('metal'), []);
  const claddingTex = useMemo(() => getCladdingTexture(), []);
  const layout = useMemo(() => getScenarioLayout('SCEN_INDUSTRY'), []);
  const pitchRad = layout.roofSlopeRad; // 8 deg STATIS

  // Profil melintang pabrik (z, y): depan (+17.5, 7.94), puncak bubungan (-9.47, 11.73), belakang (-18.0, 10.48)
  const factoryBodyGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-18.0, 0.06);
    shape.lineTo(17.5, 0.06);
    shape.lineTo(17.5, 7.94);
    shape.lineTo(-9.47, 11.73);
    shape.lineTo(-18.0, 10.48);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: 36.0, bevelEnabled: false });
    g.rotateY(-Math.PI / 2);
    g.translate(18.0, 0, 0);
    return g;
  }, []);

  useEffect(() => {
    return () => {
      factoryBodyGeo.dispose();
    };
  }, [factoryBodyGeo]);

  const industrialParts = useMemo(() => {
    const steelBeams: BoxTransform[] = [];
    // Kolom baja H-beam depan (berhenti tepat di y=7.90m di bawah eave atap depan)
    for (let x = -18; x <= 18; x += 6) {
      steelBeams.push({ pos: [x, 3.95, 17.54], scale: [0.32, 7.9, 0.34] });
      steelBeams.push({ pos: [x, 5.2, -18.04], scale: [0.32, 10.4, 0.34] });
    }
    // Kolom baja H-beam samping mengikuti tinggi miring atap di tiap Z (nol tembus!)
    for (let z = -14; z <= 14; z += 7) {
      const colH =
        z >= -9.47
          ? 7.92 + (17.5 - z) * Math.tan(pitchRad)
          : 10.46 + (z - -18.0) * Math.tan(pitchRad);
      const safeH = Math.max(7.8, colH - 0.12);
      steelBeams.push({ pos: [-18.04, safeH / 2, z], scale: [0.34, safeH, 0.32] });
      steelBeams.push({ pos: [18.04, safeH / 2, z], scale: [0.34, safeH, 0.32] });
    }
    // 2 Kanopi loading dock baja & rangka rolling door
    [-10, -1].forEach((dx) => {
      steelBeams.push({ pos: [dx, 4.95, 18.7], scale: [5.4, 0.16, 2.4] });
      steelBeams.push({ pos: [dx, 2.35, 17.56], scale: [4.6, 4.7, 0.14] });
    });
    // Bubungan atap pabrik + 4 turbin ventilator atap belakang + cable tray vertikal ke Ruang MDP
    steelBeams.push({ pos: [0, 11.98, -9.47], scale: [37.4, 0.22, 0.38] });
    [-13, -4.5, 4.5, 13].forEach((vx) => {
      steelBeams.push({ pos: [vx, 11.78, -11.6], scale: [0.85, 0.72, 0.85] });
      steelBeams.push({ pos: [vx, 12.22, -11.6], scale: [1.02, 0.16, 1.02] });
    });
    // Cable tray tangga vertikal dari atap ke Ruang MDP Pabrik
    steelBeams.push({ pos: [10.65, 5.4, 17.64], scale: [0.32, 5.4, 0.12] });
    // Pipa utilitas & penyangga 2 tangki silo industri di sisi kanan belakang (x = 21.8, bebas bangunan!)
    steelBeams.push({ pos: [20.0, 4.6, -10.5], scale: [3.8, 0.28, 0.28] });
    steelBeams.push({ pos: [21.8, 0.35, -8.2], scale: [3.0, 0.7, 3.0] });
    steelBeams.push({ pos: [21.8, 0.35, -13.2], scale: [3.0, 0.7, 3.0] });

    const safetyYellow: BoxTransform[] = [
      { pos: [-12.6, 0.55, 18.4], scale: [0.22, 1.1, 0.22] },
      { pos: [-7.4, 0.55, 18.4], scale: [0.22, 1.1, 0.22] },
      { pos: [-3.6, 0.55, 18.4], scale: [0.22, 1.1, 0.22] },
      { pos: [1.6, 0.55, 18.4], scale: [0.22, 1.1, 0.22] },
      // Garis marka jalur parkir truk loading dock di apron depan
      { pos: [-12.4, 0.075, 22.0], scale: [0.16, 0.02, 6.2] },
      { pos: [-7.6, 0.075, 22.0], scale: [0.16, 0.02, 6.2] },
      { pos: [-3.4, 0.075, 22.0], scale: [0.16, 0.02, 6.2] },
      { pos: [1.4, 0.075, 22.0], scale: [0.16, 0.02, 6.2] },
      { pos: [16.4, 10.12, 4.2], scale: [0.75, 0.05, 26.0], rot: [pitchRad, 0, 0] },
      { pos: [0, 11.82, -8.5], scale: [34.0, 0.05, 0.75], rot: [pitchRad, 0, 0] },
    ];

    const glazing: BoxTransform[] = [
      // Clerestory depan (y=6.35 aman di bawah eave 7.94m)
      { pos: [-3, 6.35, 17.56], scale: [26.0, 1.15, 0.08] },
      { pos: [-18.06, 7.0, 0], scale: [0.08, 1.15, 28.0] },
      { pos: [18.06, 7.0, 0], scale: [0.08, 1.15, 28.0] },
      // 3 Panel Skylight di atap belakang
      { pos: [-11, 11.34, -14.2], scale: [5.2, 0.08, 2.8], rot: [-pitchRad, 0, 0] },
      { pos: [0, 11.34, -14.2], scale: [5.2, 0.08, 2.8], rot: [-pitchRad, 0, 0] },
      { pos: [11, 11.34, -14.2], scale: [5.2, 0.08, 2.8], rot: [-pitchRad, 0, 0] },
    ];

    return { steelBeams, safetyYellow, glazing };
  }, [pitchRad]);

  return (
    <group name="Environment_SCEN_INDUSTRY">
      {/* Pelat apron beton kawasan industri */}
      <mesh position={[0, 0.03, 2.5]} receiveShadow>
        <boxGeometry args={[52, 0.06, 52]} />
        <meshStandardMaterial color="#d4d4d8" roughness={0.92} />
      </mesh>

      {/* Bodi Pabrik Berprofil Pelana Asimetris Rapat (0% clipping atap!) */}
      <mesh geometry={factoryBodyGeo} castShadow receiveShadow>
        <meshStandardMaterial map={claddingTex} metalness={0.28} roughness={0.62} />
      </mesh>

      {/* Atap Standing-Seam Depan STATIS 8 deg */}
      <mesh
        position={[0, 9.95, 4.2]}
        rotation={[pitchRad, 0, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[37.2, 0.22, 27.6]} />
        <meshStandardMaterial map={metalTex} metalness={0.48} roughness={0.42} />
      </mesh>
      {/* Atap Belakang Standing-Seam bertemu di bubungan */}
      <mesh
        position={[0, 11.15, -14.2]}
        rotation={[-pitchRad, 0, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[37.2, 0.22, 10.4]} />
        <meshStandardMaterial map={metalTex} metalness={0.48} roughness={0.42} />
      </mesh>

      <InstancedBoxes
        name="Industry_Steel_Structure"
        items={industrialParts.steelBeams}
        color="#3f3f46"
        metalness={0.68}
        roughness={0.36}
      />
      <InstancedBoxes
        name="Industry_Safety_Yellow"
        items={industrialParts.safetyYellow}
        color="#eab308"
        metalness={0.2}
        roughness={0.48}
      />
      <InstancedBoxes
        name="Industry_Glazing_Skylights"
        items={industrialParts.glazing}
        color={nightGlow > 0.15 ? '#fef08a' : '#bae6fd'}
        emissive="#fbbf24"
        emissiveIntensity={nightGlow * 1.4}
        metalness={0.18}
        roughness={0.16}
        transparent
        opacity={nightGlow > 0.15 ? 0.92 : 0.62}
        castShadow={false}
      />

      {/* 2 Tangki Silo Utilitas Pabrik di sisi belakang kanan (bebas dari dinding & atap) */}
      <mesh position={[21.8, 3.85, -8.2]} castShadow receiveShadow>
        <cylinderGeometry args={[1.3, 1.3, 6.4, 18]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.55} roughness={0.38} />
      </mesh>
      <mesh position={[21.8, 3.85, -13.2]} castShadow receiveShadow>
        <cylinderGeometry args={[1.3, 1.3, 6.4, 18]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.55} roughness={0.38} />
      </mesh>

      {/* Genangan cahaya loading dock malam */}
      <NightLightPools
        positions={[
          [-10, 0.08, 19.4],
          [-1, 0.08, 19.4],
        ]}
        radius={4.6}
        nightGlow={nightGlow}
      />

      <BosMountingWall
        position={layout.bosOrigin}
        width={4.2}
        height={2.7}
        signTitle="RUANG MDP PABRIK"
        signSubtitle="ON-GRID 100KW 380V"
        nightGlow={nightGlow}
      />
    </group>
  );
}

/**
 * SCEN_UTILITY: Solar Farm Skala Utilitas.
 * Dioptimalkan ketat memakai InstancedBoxes agar total draw calls SCEN_UTILITY tetap < 80!
 */
function UtilityEnvironment({ nightGlow }: { nightGlow: number }) {
  const layout = useMemo(() => getScenarioLayout('SCEN_UTILITY'), []);
  const inverterSign = useMemo(
    () => getStationSignTexture('INVERTER STATION 500KW', 'CENTRAL BLOCK - 20KV GRID'),
    [],
  );

  const utilityInstances = useMemo(() => {
    const fenceMesh: BoxTransform[] = [
      { pos: [0, 1.15, -48], scale: [92, 2.3, 0.08] },
      { pos: [-26.5, 1.15, 48], scale: [39, 2.3, 0.08] },
      { pos: [26.5, 1.15, 48], scale: [39, 2.3, 0.08] },
      { pos: [-46, 1.15, 0], scale: [0.08, 2.3, 96] },
      { pos: [46, 1.15, 0], scale: [0.08, 2.3, 96] },
    ];

    const steelParts: BoxTransform[] = [];
    for (let x = -46; x <= 46; x += 11.5) {
      steelParts.push({ pos: [x, 1.25, -48], scale: [0.16, 2.5, 0.16] });
      if (Math.abs(x) > 6.5) {
        steelParts.push({ pos: [x, 1.25, 48], scale: [0.16, 2.5, 0.16] });
      }
    }
    for (let z = -36; z <= 36; z += 12) {
      steelParts.push({ pos: [-46, 1.25, z], scale: [0.16, 2.5, 0.16] });
      steelParts.push({ pos: [46, 1.25, z], scale: [0.16, 2.5, 0.16] });
    }
    // Gerbang ganda selatan
    steelParts.push({ pos: [-7.0, 1.25, 48], scale: [0.22, 2.5, 0.22] });
    steelParts.push({ pos: [7.0, 1.25, 48], scale: [0.22, 2.5, 0.22] });
    steelParts.push({ pos: [-5.4, 1.15, 46.6], scale: [3.4, 2.1, 0.1], rot: [0, 0.65, 0] });
    steelParts.push({ pos: [5.4, 1.15, 46.6], scale: [3.4, 2.1, 0.1], rot: [0, -0.65, 0] });

    // Tiang lampu keamanan jalan inspeksi (2 tiang hemat)
    [16, 36].forEach((lx) => {
      steelParts.push({ pos: [lx, 3.0, 46.2], scale: [0.16, 6.0, 0.16] });
      steelParts.push({ pos: [lx, 5.9, 45.6], scale: [0.18, 0.12, 1.2] });
    });

    // Fin pendingin kontainer Inverter Station
    for (let fx = 24.6; fx <= 30.4; fx += 0.65) {
      steelParts.push({ pos: [fx, 1.5, 35.15], scale: [0.14, 2.1, 0.14] });
    }
    steelParts.push({ pos: [24.08, 1.35, 36.8], scale: [0.1, 2.2, 1.9] });

    // Sirip radiator Step-Up Transformer 20kV
    for (let rx = 34.0; rx <= 36.4; rx += 0.4) {
      steelParts.push({ pos: [rx, 1.2, 39.65], scale: [0.08, 1.55, 0.36] });
      steelParts.push({ pos: [rx, 1.2, 37.55], scale: [0.08, 1.55, 0.36] });
    }
    // Weather station tiang, cross-arm & box datalogger
    steelParts.push({ pos: [-34, 2.2, 38], scale: [0.14, 4.4, 0.14] });
    steelParts.push({ pos: [-34, 4.0, 38], scale: [1.6, 0.08, 0.08] });
    steelParts.push({ pos: [-34.65, 4.22, 38], scale: [0.08, 0.36, 0.08] });
    steelParts.push({ pos: [-34, 1.45, 38.22], scale: [0.42, 0.56, 0.28] });

    // 4 Field String Combiner Boxes + Cable Tray Trench menuju Inverter Station (0 tambahan draw call!)
    [-26, -12, 2, 14].forEach((cx) => {
      steelParts.push({ pos: [cx, 0.72, 39.2], scale: [0.12, 1.44, 0.12] });
      steelParts.push({ pos: [cx, 1.42, 39.2], scale: [0.72, 0.84, 0.34] });
    });
    // Cable tray utama tepi selatan array -> Kontainer Inverter -> Trafo Step-Up 20 kV
    steelParts.push({ pos: [-1, 0.24, 38.55], scale: [51.0, 0.16, 0.42] });
    steelParts.push({ pos: [32.3, 0.24, 38.6], scale: [3.2, 0.16, 0.42] });

    // Gantry SUTM 20 kV + Tiang Penangkal Petir (Lightning Mast) di kanan Trafo Step-Up
    steelParts.push({ pos: [40.2, 3.6, 37.2], scale: [0.22, 7.2, 0.22] });
    steelParts.push({ pos: [40.2, 3.6, 40.0], scale: [0.22, 7.2, 0.22] });
    steelParts.push({ pos: [40.2, 6.8, 38.6], scale: [0.24, 0.24, 3.6] });
    steelParts.push({ pos: [42.2, 5.2, 35.0], scale: [0.14, 10.4, 0.14] }); // Lightning mast

    // Pos jaga keamanan & palang gerbang di pintu masuk selatan
    steelParts.push({ pos: [-11.5, 1.35, 45.6], scale: [2.8, 2.7, 2.4] });
    steelParts.push({ pos: [-11.5, 2.78, 45.6], scale: [3.3, 0.16, 2.9] });

    const porcelainBushings: BoxTransform[] = [
      { pos: [34.45, 2.75, 38.6], scale: [0.18, 0.85, 0.18] },
      { pos: [35.2, 2.75, 38.6], scale: [0.18, 0.85, 0.18] },
      { pos: [35.95, 2.75, 38.6], scale: [0.18, 0.85, 0.18] },
      // 3 Isolator Gantry keluar SUTM 20 kV
      { pos: [40.2, 6.3, 37.6], scale: [0.16, 0.72, 0.16] },
      { pos: [40.2, 6.3, 38.6], scale: [0.16, 0.72, 0.16] },
      { pos: [40.2, 6.3, 39.6], scale: [0.16, 0.72, 0.16] },
    ];

    const yardLamps: BoxTransform[] = [
      { pos: [16, 5.82, 45.1], scale: [0.32, 0.08, 0.48] },
      { pos: [36, 5.82, 45.1], scale: [0.32, 0.08, 0.48] },
    ];

    return { fenceMesh, steelParts, porcelainBushings, yardLamps };
  }, []);

  return (
    <group name="Environment_SCEN_UTILITY">
      {/* Lahan berkerikil rata tepat di bawah pondasi y = 0.0 */}
      <mesh position={[0, -0.025, 0]} receiveShadow>
        <boxGeometry args={[94, 0.05, 98]} />
        <meshStandardMaterial color="#d4d0c8" roughness={0.96} />
      </mesh>
      {/* Jalan inspeksi beton utama */}
      <mesh position={[0, 0.02, 43.2]} receiveShadow>
        <boxGeometry args={[88, 0.04, 5.2]} />
        <meshStandardMaterial color="#a1a1aa" roughness={0.9} />
      </mesh>

      <InstancedBoxes
        name="Utility_BRC_Fence_Mesh"
        items={utilityInstances.fenceMesh}
        color="#71717a"
        metalness={0.65}
        roughness={0.45}
        transparent
        opacity={0.38}
        castShadow={false}
      />

      <InstancedBoxes
        name="Utility_Steel_Fixtures"
        items={utilityInstances.steelParts}
        color="#52525b"
        metalness={0.72}
        roughness={0.38}
        castShadow={false}
      />

      <InstancedBoxes
        name="Utility_Yard_Lamps"
        items={utilityInstances.yardLamps}
        color={nightGlow > 0.1 ? '#fef9c3' : '#e4e4e7'}
        emissive="#fde047"
        emissiveIntensity={nightGlow * 2.6}
        castShadow={false}
      />

      {/* Kontainer Inverter Station 20ft tepat di belakang dinding BOS */}
      <group name="Central_Inverter_Container" position={[27.5, 0, 36.8]}>
        <mesh position={[0, 1.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[6.8, 2.9, 3.2]} />
          <meshStandardMaterial color="#e4e4e7" metalness={0.35} roughness={0.48} />
        </mesh>
        <mesh position={[0, 2.25, 1.62]}>
          <planeGeometry args={[2.6, 0.72]} />
          <meshBasicMaterial map={inverterSign} />
        </mesh>
      </group>

      <BosMountingWall position={layout.bosOrigin} width={4.6} height={2.8} nightGlow={nightGlow} />

      {/* Trafo Step-Up 20 kV + Konservator Oli + 3 Bushing Porselen */}
      <group name="StepUp_Transformer_20kV">
        <mesh position={[35.2, 1.2, 38.6]} castShadow receiveShadow>
          <boxGeometry args={[2.8, 2.2, 1.8]} />
          <meshStandardMaterial color="#52525b" metalness={0.62} roughness={0.42} />
        </mesh>
        <mesh position={[35.2, 2.55, 38.05]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.28, 0.28, 1.8, 12]} />
          <meshStandardMaterial color="#71717a" metalness={0.65} roughness={0.4} />
        </mesh>
        <InstancedBoxes
          name="Transformer_20kV_Bushings"
          items={utilityInstances.porcelainBushings}
          color="#92400e"
          metalness={0.18}
          roughness={0.32}
        />
      </group>

      {/* Sensor Pyranometer Weather Station */}
      <mesh position={[-33.3, 4.12, 38]}>
        <sphereGeometry args={[0.14, 10, 10]} />
        <meshStandardMaterial color="#d97706" roughness={0.3} />
      </mesh>
    </group>
  );
}

export function Environments3D({
  nightGlowOverride,
}: {
  nightGlowOverride?: number;
} = {}) {
  const scenarioId = useSolarStore((s) => s.scenarioId);
  const visibleLayers = useSolarStore((s) => s.visibleLayers);
  const timeOfDayHours = useSolarStore((s) => s.timeOfDayHours);
  const hourlyProfile24h = useSolarStore((s) => s.hourlyProfile24h);
  const themeMode = useSolarStore((s) => s.themeMode);

  const computedNightGlow = useMemo(() => {
    if (typeof nightGlowOverride === 'number') return nightGlowOverride;
    const lightState = computeSolarLightingState(
      timeOfDayHours,
      hourlyProfile24h,
      themeMode,
      50,
    );
    return lightState.nightGlowFactor;
  }, [nightGlowOverride, timeOfDayHours, hourlyProfile24h, themeMode]);

  const nightGlow = nightGlowOverride ?? computedNightGlow;

  if (!visibleLayers.layer_environment) return null;

  switch (scenarioId) {
    case 'SCEN_CLUSTER':
      return <ClusterEnvironment nightGlow={nightGlow} />;
    case 'SCEN_OFFICE':
      return <OfficeEnvironment nightGlow={nightGlow} />;
    case 'SCEN_INDUSTRY':
      return <IndustryEnvironment nightGlow={nightGlow} />;
    case 'SCEN_UTILITY':
      return <UtilityEnvironment nightGlow={nightGlow} />;
    case 'SCEN_HOUSE':
    default:
      return <HouseEnvironment nightGlow={nightGlow} />;
  }
}
