import * as THREE from 'three';
import type { HourlySimPoint } from '@/types/solar';

export interface SolarLightingState {
  sunPosition: [number, number, number];
  moonPosition: [number, number, number];
  lightPosition: [number, number, number];
  sunElevationDeg: number;
  sunAzimuthDeg: number;
  isSunAboveHorizon: boolean;
  sunVisibleFactor: number;
  dayFactor: number;
  goldenFactor: number;
  nightGlowFactor: number;
  skyBgHex: string;
  sunCoreColor: string;
  sunHaloColor: string;
  directionalColor: string;
  directionalIntensity: number;
  ambientIntensity: number;
  hemiSkyColor: string;
  hemiGroundColor: string;
  hemiIntensity: number;
  envIntensity: number;
  contactShadowOpacity: number;
  sunArcPoints: [number, number, number][];
}

const DEG2RAD = Math.PI / 180;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerpHex(hexA: string, hexB: string, t: number): string {
  const a = new THREE.Color(hexA);
  const b = new THREE.Color(hexB);
  a.lerp(b, THREE.MathUtils.clamp(t, 0, 1));
  return `#${a.getHexString()}`;
}

/**
 * Konversi elevasi & azimuth matahari ke koordinat 3D dunia (Utara = -Z, Timur = +X, Selatan = +Z, Barat = -X).
 * Jika azimDeg mengikuti konvensi kompas (90 = Timur, 180 = Selatan, 270 = Barat, 0 = Utara):
 * x = R * cos(elev) * sin(azim), z = -R * cos(elev) * cos(azim).
 */
export function sunAnglesToCartesian(
  elevDeg: number,
  azimDeg: number,
  radius: number,
): [number, number, number] {
  const elevRad = elevDeg * DEG2RAD;
  const azimRad = azimDeg * DEG2RAD;
  const cosE = Math.cos(elevRad);
  const x = radius * cosE * Math.sin(azimRad);
  const y = radius * Math.sin(elevRad);
  const z = -radius * cosE * Math.cos(azimRad);
  return [x, y, z];
}

/**
 * Interpolasi sudut azimuth secara aman melewati 0/360 deg.
 */
function lerpAngleDeg(a: number, b: number, t: number): number {
  let diff = ((b - a + 540) % 360) - 180;
  if (diff < -180) diff += 360;
  return (a + diff * t + 360) % 360;
}

/**
 * Hitung kurva elevasi & azimuth matahari kontinu untuk jam tertentu (0..24) berdasarkan profil 24 jam.
 * Menggunakan fallback sinus realistis ekuator Indonesia bila data elevasi di jam malam bernilai 0 datar.
 */
function sampleSunAngles(
  hour: number,
  hourlyProfile24h: HourlySimPoint[],
): { elevDeg: number; azimDeg: number } {
  const h = ((hour % 24) + 24) % 24;
  const idx = Math.floor(h);
  const nextIdx = (idx + 1) % 24;
  const frac = h - idx;

  const pt0 = hourlyProfile24h[idx];
  const pt1 = hourlyProfile24h[nextIdx];

  // Kurva analitis ekuator tropis (terbit 06:00 di Timur 84 deg, kulminasi 12:00 tinggi ~78 deg, terbenam 18:00 di Barat 276 deg)
  // dipakai untuk menghaluskan transisi subuh/senja dan malam di bawah cakrawala (-90..+78 deg).
  const solarPhase = ((h - 6) / 12) * Math.PI; // 0 saat 06:00, PI/2 saat 12:00, PI saat 18:00
  const analyticElev = Math.sin(solarPhase) * 76;
  const analyticAzim = h >= 6 && h <= 18
    ? 86 + ((h - 6) / 12) * 188 // Timur (~86 deg) melengkung lewat Selatan (180 deg) ke Barat (~274 deg)
    : 274;

  if (!pt0 || !pt1) {
    return { elevDeg: analyticElev, azimDeg: analyticAzim };
  }

  const rawElev = THREE.MathUtils.lerp(pt0.sunElevationDeg, pt1.sunElevationDeg, frac);
  const rawAzim = lerpAngleDeg(pt0.sunAzimuthDeg, pt1.sunAzimuthDeg, frac);

  // Saat matahari di bawah atau sangat dekat cakrawala, pakai analitis agar turun mulus di bawah horizon
  if (rawElev <= 1.5 && analyticElev < 4) {
    return {
      elevDeg: analyticElev,
      azimDeg: analyticAzim,
    };
  }

  // Pada siang hari, padukan profil simulasi dengan azimuth halus agar gerak Timur -> Barat konsisten
  const elevDeg = Math.max(rawElev, analyticElev * 0.92);
  const azimDeg = rawAzim > 0.1 ? rawAzim : analyticAzim;
  return { elevDeg, azimDeg };
}

/**
 * Bangun lintasan busur matahari 06:00-18:00 sekali saja agar dapat dipakai ulang di useFrame tanpa alokasi berulang.
 */
export function computeSunArcPoints(
  hourlyProfile24h: HourlySimPoint[],
  arcRadius: number,
): [number, number, number][] {
  const sunArcPoints: [number, number, number][] = [];
  for (let i = 0; i <= 24; i++) {
    const sampleH = 6 + i * 0.5;
    const { elevDeg: eDeg, azimDeg: aDeg } = sampleSunAngles(sampleH, hourlyProfile24h);
    const pt = sunAnglesToCartesian(Math.max(0.5, eDeg), aDeg, arcRadius);
    sunArcPoints.push(pt);
  }
  return sunArcPoints;
}

/**
 * Hitung seluruh parameter siklus Siang-Malam realistis (06:00 -> 12:00 -> 18:00 -> Malam)
 * yang selaras dengan themeMode Light/Dark tanpa tampilan norak.
 */
export function computeSolarLightingState(
  timeOfDayHours: number,
  hourlyProfile24h: HourlySimPoint[],
  themeMode: 'light' | 'dark',
  arcRadius: number,
  precomputedArcPoints?: [number, number, number][],
): SolarLightingState {
  const isLight = themeMode === 'light';
  const { elevDeg, azimDeg } = sampleSunAngles(timeOfDayHours, hourlyProfile24h);

  const sunPosition = sunAnglesToCartesian(elevDeg, azimDeg, arcRadius);

  // Posisi bulan di sisi langit atas berlawanan saat malam agar siluet bangunan tetap terbaca jernih
  const moonElevDeg = 42;
  const moonAzimDeg = (azimDeg + 150) % 360;
  const moonPosition = sunAnglesToCartesian(moonElevDeg, moonAzimDeg, arcRadius);

  // Faktor transisi siklus terang-gelap
  const dayFactor = smoothstep(-3, 22, elevDeg); // 0 di malam, 1 di siang
  const sunVisibleFactor = smoothstep(-2.5, 4, elevDeg);
  const goldenFactor =
    smoothstep(-4, 7, elevDeg) * (1 - smoothstep(10, 28, elevDeg)); // Puncak saat terbit/senja (06:00-07:30 & 16:30-18:15)
  const nightGlowFactor = 1 - smoothstep(-1, 10, elevDeg); // 1 saat gelap/malam, mulai menyala hangat saat senja ~17:30

  // Posisi directional light: saat siang ikuti matahari nyata, saat malam bertransisi ke bulan
  const clampedSunLightPos = sunAnglesToCartesian(
    Math.max(6, elevDeg),
    azimDeg,
    arcRadius * 1.15,
  );
  const lightPosition: [number, number, number] = [
    THREE.MathUtils.lerp(moonPosition[0], clampedSunLightPos[0], sunVisibleFactor),
    THREE.MathUtils.lerp(moonPosition[1], clampedSunLightPos[1], sunVisibleFactor),
    THREE.MathUtils.lerp(moonPosition[2], clampedSunLightPos[2], sunVisibleFactor),
  ];

  // Palet langit & studio background yang berubah dramatis siang <-> senja <-> malam
  // namun tetap bersih dan selaras dengan themeMode Light/Dark
  const nightSky = isLight ? '#161f30' : '#090d16';
  const goldenSky = isLight ? '#e8cfc0' : '#2a2028';
  const noonSky = isLight ? '#f2f3f0' : '#1d222c';

  let skyBgHex = lerpHex(nightSky, noonSky, dayFactor);
  skyBgHex = lerpHex(skyBgHex, goldenSky, goldenFactor * (isLight ? 0.72 : 0.62));

  // Warna inti & halo matahari (oranye hangat saat pagi/senja -> emas putih cerah di siang hari)
  const sunCoreColor = lerpHex('#fff7d6', '#ff9e44', goldenFactor * 0.9);
  const sunHaloColor = lerpHex('#fde68a', '#fb7132', goldenFactor * 0.85);

  // Warna & intensitas cahaya directional
  const noonDirColor = '#fffdf7';
  const goldenDirColor = '#ffb067';
  const moonDirColor = '#93b4e0';

  let directionalColor = lerpHex(moonDirColor, noonDirColor, sunVisibleFactor);
  directionalColor = lerpHex(directionalColor, goldenDirColor, goldenFactor * 0.88);

  const maxSunIntensity = isLight ? 2.45 : 2.15;
  const moonIntensity = isLight ? 0.42 : 0.34;
  const directionalIntensity = THREE.MathUtils.lerp(
    moonIntensity,
    THREE.MathUtils.clamp(0.95 + Math.sin(Math.max(0.1, elevDeg * DEG2RAD)) * (maxSunIntensity - 0.95), 0.95, maxSunIntensity),
    sunVisibleFactor,
  );

  const ambientIntensity = THREE.MathUtils.lerp(
    isLight ? 0.22 : 0.16,
    isLight ? 0.56 : 0.38,
    dayFactor,
  );

  const hemiSkyColor = lerpHex(
    '#334a6e',
    lerpHex('#ffffff', '#ffd4a3', goldenFactor * 0.65),
    dayFactor,
  );
  const hemiGroundColor = lerpHex(
    '#0f172a',
    isLight ? '#d4d4d8' : '#27272a',
    dayFactor,
  );
  const hemiIntensity = THREE.MathUtils.lerp(
    isLight ? 0.22 : 0.16,
    isLight ? 0.58 : 0.34,
    dayFactor,
  );

  const envIntensity = THREE.MathUtils.lerp(
    isLight ? 0.22 : 0.16,
    isLight ? 0.76 : 0.52,
    dayFactor,
  );

  const contactShadowOpacity = THREE.MathUtils.lerp(
    0.18,
    isLight ? 0.3 : 0.44,
    dayFactor,
  );

  const sunArcPoints =
    precomputedArcPoints ?? computeSunArcPoints(hourlyProfile24h, arcRadius);

  return {
    sunPosition,
    moonPosition,
    lightPosition,
    sunElevationDeg: elevDeg,
    sunAzimuthDeg: azimDeg,
    isSunAboveHorizon: elevDeg > -2.5,
    sunVisibleFactor,
    dayFactor,
    goldenFactor,
    nightGlowFactor,
    skyBgHex,
    sunCoreColor,
    sunHaloColor,
    directionalColor,
    directionalIntensity,
    ambientIntensity,
    hemiSkyColor,
    hemiGroundColor,
    hemiIntensity,
    envIntensity,
    contactShadowOpacity,
    sunArcPoints,
  };
}
