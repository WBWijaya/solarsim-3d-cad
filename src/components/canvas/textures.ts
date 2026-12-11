import * as THREE from 'three';

const textureCache = new Map<string, THREE.CanvasTexture>();

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

let maxSupportedAnisotropy = 8;

/**
 * Konfigurasi tingkat anisotropy maksimum dari WebGLRenderer agar seluruh tekstur (terutama sel PV)
 * menggunakan filtering tajam bebas aliasing/moiré saat zoom-out maupun sudut miring.
 */
export function setMaxTextureAnisotropy(maxAniso: number): void {
  const clamped = Math.max(4, Math.min(16, Math.floor(maxAniso || 8)));
  maxSupportedAnisotropy = clamped;
  for (const tex of textureCache.values()) {
    tex.anisotropy = clamped;
    tex.needsUpdate = true;
  }
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  key: string,
  options?: { repeatX?: number; repeatY?: number; srgb?: boolean; trilinear?: boolean },
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = maxSupportedAnisotropy;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  if (options?.srgb !== false) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  if (options?.repeatX || options?.repeatY) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  }
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Tekstur sel surya Half-Cut monocrystalline 1024x2048 dengan grid sel 6x12,
 * celah tengah half-cut, dan busbar perak halus terkendali anti-moiré.
 * Warna celah & busbar diseimbangkan agar saat di-minify (mipmap zoom-out) tetap solid & elegan tanpa berkedip.
 */
export function getSolarCellTexture(isBifacial = false): THREE.CanvasTexture {
  const key = isBifacial ? 'pv_cells_bifacial_v4' : 'pv_cells_mono_v4';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const w = 1024;
  const h = 2048;
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext('2d');
  if (!ctx) return finalizeTexture(canvas, key, { trilinear: true });

  // Latar belakang backsheet abu-perak terkendali (tidak terlalu putih menyilaukan agar 0% moiré saat zoom-out)
  ctx.fillStyle = isBifacial ? '#475569' : '#64748b';
  ctx.fillRect(0, 0, w, h);

  // Bingkai dalam gelap sekeliling modul agar transisi ke frame aluminium bersih
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(10, 10, w - 20, h - 20);
  ctx.fillStyle = isBifacial ? '#4b5b73' : '#64748b';
  ctx.fillRect(20, 20, w - 40, h - 40);

  const margin = 24;
  const cols = 6;
  const halfRows = 12;
  const centerGap = 24;
  const cellGap = 5;

  const usableW = w - margin * 2 - (cols - 1) * cellGap;
  const cellW = usableW / cols;
  const usableH = h - margin * 2 - centerGap - (halfRows * 2 - 2) * cellGap;
  const cellH = usableH / (halfRows * 2);

  for (let half = 0; half < 2; half++) {
    const startY =
      half === 0
        ? margin
        : margin + halfRows * cellH + (halfRows - 1) * cellGap + centerGap;

    for (let r = 0; r < halfRows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = margin + c * (cellW + cellGap);
        const y = startY + r * (cellH + cellGap);

        // Gradasi wafer silikon monokristalin biru-slate gelap mendalam
        const grad = ctx.createLinearGradient(x, y, x + cellW, y + cellH);
        if (isBifacial) {
          grad.addColorStop(0, '#0c1b33');
          grad.addColorStop(0.5, '#13284a');
          grad.addColorStop(1, '#0b182e');
        } else {
          grad.addColorStop(0, '#0f1c34');
          grad.addColorStop(0.5, '#172b4d');
          grad.addColorStop(1, '#0d192e');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, cellW, cellH);

        // Sudut chamfer pseudo-square monocrystalline yang lembut
        ctx.fillStyle = isBifacial ? '#5a6b82' : '#74859c';
        const ch = 7;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + ch, y);
        ctx.lineTo(x, y + ch);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(x + cellW, y);
        ctx.lineTo(x + cellW - ch, y);
        ctx.lineTo(x + cellW, y + ch);
        ctx.closePath();
        ctx.fill();

        // Mikro-finger horizontal super lembut (kontras rendah agar 0% aliasing jarak jauh)
        ctx.strokeStyle = 'rgba(148, 178, 214, 0.08)';
        ctx.lineWidth = 1.2;
        for (let f = 1; f < 6; f++) {
          const fy = y + (cellH / 6) * f;
          ctx.beginPath();
          ctx.moveTo(x + 2, fy);
          ctx.lineTo(x + cellW - 2, fy);
          ctx.stroke();
        }

        // 5 Busbar perak vertikal halus (MBB)
        ctx.fillStyle = 'rgba(176, 194, 216, 0.42)';
        const busbars = 5;
        for (let b = 1; b <= busbars; b++) {
          const bx = x + (cellW / (busbars + 1)) * b;
          ctx.fillRect(bx - 1.0, y, 2.0, cellH);
        }
      }
    }
  }

  // Jalur busbar kolektor tengah (Half-Cut interconnect)
  ctx.fillStyle = '#52627a';
  ctx.fillRect(margin, h / 2 - 4, w - margin * 2, 8);

  return finalizeTexture(canvas, key, { trilinear: true });
}

/**
 * Tekstur layar LCD live untuk Inverter atau SCC MPPT.
 */
export function createLcdScreenTexture(params: {
  title: string;
  pvKw: number;
  voltageV: number;
  currentA: number;
  socPct: number;
  status: 'ONLINE' | 'OFFLINE' | 'FAULT';
  accentColor?: string;
}): THREE.CanvasTexture {
  const canvas = createCanvas(512, 320);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Panel latar belakang LCD gelap industrial
    ctx.fillStyle = '#07131e';
    ctx.fillRect(0, 0, 512, 320);

    // Garis bingkai teknis
    const accent =
      params.status === 'FAULT'
        ? '#ef4444'
        : params.status === 'OFFLINE'
          ? '#64748b'
          : (params.accentColor ?? '#06b6d4');
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 492, 300);

    // Header bar
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(14, 14, 484, 52);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(params.title, 26, 48);

    // Status badge
    ctx.fillStyle = accent;
    ctx.fillRect(365, 24, 120, 32);
    ctx.fillStyle = '#020617';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(params.status, 384, 46);

    // Metrik utama
    ctx.fillStyle = '#94a3b8';
    ctx.font = '16px monospace';
    ctx.fillText('PV POWER OUTPUT', 28, 102);
    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 46px monospace';
    ctx.fillText(`${params.pvKw.toFixed(2)} kW`, 28, 152);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '16px monospace';
    ctx.fillText('DC BUS', 300, 102);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 30px monospace';
    ctx.fillText(`${Math.round(params.voltageV)} V`, 300, 142);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '16px monospace';
    ctx.fillText('CURRENT', 28, 204);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 28px monospace';
    ctx.fillText(`${params.currentA.toFixed(1)} A`, 28, 240);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '16px monospace';
    ctx.fillText('BATTERY SOC', 300, 204);
    ctx.fillStyle = '#10b981';
    ctx.font = 'bold 28px monospace';
    ctx.fillText(`${Math.round(params.socPct)}%`, 300, 240);

    // Bar progres SOC
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(28, 268, 456, 22);
    ctx.fillStyle = params.status === 'FAULT' ? '#ef4444' : '#10b981';
    const fillW = Math.max(0, Math.min(1, params.socPct / 100)) * 452;
    ctx.fillRect(30, 270, fillW, 18);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Stiker peringatan tegangan tinggi & label komponen DC Combiner Box.
 */
export function getCombinerLabelTexture(): THREE.CanvasTexture {
  const key = 'combiner_warning_label';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = createCanvas(512, 256);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 512, 256);

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 492, 236);

    // Segitiga bahaya
    ctx.beginPath();
    ctx.moveTo(82, 48);
    ctx.lineTo(136, 148);
    ctx.lineTo(28, 148);
    ctx.closePath();
    ctx.fillStyle = '#0f172a';
    ctx.fill();

    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 58px sans-serif';
    ctx.fillText('!', 72, 134);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('AWAS TEGANGAN DC', 156, 86);
    ctx.font = 'bold 24px monospace';
    ctx.fillText('PV ARRAY 1000V DC MAX', 156, 124);
    ctx.font = 'bold 20px monospace';
    ctx.fillText('FUSE  |  SPD T2  |  MCB 63A', 42, 206);
  }

  return finalizeTexture(canvas, key);
}

/**
 * Tekstur panel depan Baterai LiFePO4 (label 48V + indikator SOC LED).
 */
export function getBatteryFaceplateTexture(): THREE.CanvasTexture {
  const key = 'battery_faceplate_lifepo4';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = createCanvas(512, 160);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 512, 160);

    ctx.fillStyle = '#10b981';
    ctx.fillRect(0, 0, 10, 160);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('LiFePO4 48V RACKPACK', 28, 52);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '18px monospace';
    ctx.fillText('16S PRISMATIC  |  SMART BMS  |  125A', 28, 86);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('RUN   ALM   SOC: 25%  50%  75%  100%', 28, 132);
  }

  return finalizeTexture(canvas, key);
}

/**
 * Tekstur atap prosedural: spandek metal (corrugated), genteng keramik, dan beton dak.
 */
export function getRoofTexture(
  kind: 'metal' | 'tile' | 'concrete',
): THREE.CanvasTexture {
  const key = `roof_tex_${kind}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = createCanvas(512, 512);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    if (kind === 'metal') {
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, 0, 512, 512);
      const ribs = 16;
      const ribW = 512 / ribs;
      for (let i = 0; i < ribs; i++) {
        const x = i * ribW;
        const grad = ctx.createLinearGradient(x, 0, x + ribW, 0);
        grad.addColorStop(0, '#334155');
        grad.addColorStop(0.25, '#64748b');
        grad.addColorStop(0.5, '#94a3b8');
        grad.addColorStop(0.75, '#475569');
        grad.addColorStop(1, '#334155');
        ctx.fillStyle = grad;
        ctx.fillRect(x, 0, ribW, 512);
      }
    } else if (kind === 'tile') {
      ctx.fillStyle = '#8c3b2b';
      ctx.fillRect(0, 0, 512, 512);
      const rows = 10;
      const cols = 12;
      const cellW = 512 / cols;
      const cellH = 512 / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * cellW;
          const y = r * cellH;
          const grad = ctx.createLinearGradient(x, y, x + cellW, y + cellH);
          grad.addColorStop(0, '#a34836');
          grad.addColorStop(0.5, '#8c3b2b');
          grad.addColorStop(1, '#68281c');
          ctx.fillStyle = grad;
          ctx.fillRect(x + 1, y + 1, cellW - 2, cellH - 2);
        }
      }
    } else {
      // Beton dak
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 2400; i++) {
        const x = (i * 73) % 512;
        const y = (i * 197) % 512;
        ctx.fillStyle =
          i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.07)';
        ctx.fillRect(x, y, 4, 4);
      }
      ctx.strokeStyle = 'rgba(51, 65, 85, 0.25)';
      ctx.lineWidth = 2;
      for (let g = 0; g <= 512; g += 128) {
        ctx.beginPath();
        ctx.moveTo(g, 0);
        ctx.lineTo(g, 512);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, g);
        ctx.lineTo(512, g);
        ctx.stroke();
      }
    }
  }

  const repeat = kind === 'concrete' ? 4 : 6;
  return finalizeTexture(canvas, key, { repeatX: repeat, repeatY: repeat });
}

/**
 * Penanda arah mata angin CAD (U / S / T / B) untuk lantai studio grid.
 */
export function getCompassMarkerTexture(
  label: 'U' | 'S' | 'T' | 'B',
  themeMode: 'light' | 'dark',
): THREE.CanvasTexture {
  const key = `compass_${label}_${themeMode}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = createCanvas(256, 256);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    const isNorth = label === 'U';
    const ringColor =
      themeMode === 'light'
        ? isNorth
          ? '#18181b'
          : '#71717a'
        : isNorth
          ? '#fafafa'
          : '#a1a1aa';
    const fillBg =
      themeMode === 'light' ? 'rgba(244, 244, 242, 0.92)' : 'rgba(17, 17, 19, 0.92)';

    // Lingkaran tipis teknikal
    ctx.beginPath();
    ctx.arc(128, 144, 72, 0, Math.PI * 2);
    ctx.fillStyle = fillBg;
    ctx.fill();
    ctx.lineWidth = isNorth ? 6 : 4;
    ctx.strokeStyle = ringColor;
    ctx.stroke();

    // Panah khusus untuk arah Utara (U)
    if (isNorth) {
      ctx.beginPath();
      ctx.moveTo(128, 22);
      ctx.lineTo(156, 68);
      ctx.lineTo(100, 68);
      ctx.closePath();
      ctx.fillStyle = '#d97706';
      ctx.fill();
    }

    ctx.fillStyle = ringColor;
    ctx.font = 'bold 84px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 128, 148);
  }

  return finalizeTexture(canvas, key);
}

/**
 * Tekstur dinding cladding bergelombang industri.
 */
export function getCladdingTexture(): THREE.CanvasTexture {
  const key = 'industrial_cladding_wall';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = createCanvas(512, 512);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, 512, 512);
    const ribs = 24;
    const ribW = 512 / ribs;
    for (let i = 0; i < ribs; i++) {
      const x = i * ribW;
      const grad = ctx.createLinearGradient(x, 0, x + ribW, 0);
      grad.addColorStop(0, '#94a3b8');
      grad.addColorStop(0.3, '#e2e8f0');
      grad.addColorStop(0.65, '#cbd5e1');
      grad.addColorStop(1, '#94a3b8');
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, ribW, 512);
    }
  }

  return finalizeTexture(canvas, key, { repeatX: 6, repeatY: 2 });
}

/**
 * Tekstur bilah kayu tropis untuk kanopi carport & fasad rumah modern.
 */
export function getWoodSlatTexture(): THREE.CanvasTexture {
  const key = 'tropical_wood_slats';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = createCanvas(512, 512);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#3f2a1d';
    ctx.fillRect(0, 0, 512, 512);
    const slats = 12;
    const slatH = 512 / slats;
    for (let i = 0; i < slats; i++) {
      const y = i * slatH;
      const grad = ctx.createLinearGradient(0, y, 512, y + slatH);
      grad.addColorStop(0, '#8b5e3c');
      grad.addColorStop(0.5, '#a47148');
      grad.addColorStop(1, '#7a5234');
      ctx.fillStyle = grad;
      ctx.fillRect(0, y + 4, 512, slatH - 8);
    }
  }

  return finalizeTexture(canvas, key, { repeatX: 2, repeatY: 2 });
}

/**
 * Plakat identitas teknis Gardu / Inverter Station / MDP.
 */
export function getStationSignTexture(
  title: string,
  subtitle: string,
): THREE.CanvasTexture {
  const key = `station_sign_${title}_${subtitle}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = createCanvas(512, 160);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = '#d4d4d8';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 496, 144);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(16, 16, 12, 128);

    ctx.fillStyle = '#fafafa';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(title, 44, 72);

    ctx.fillStyle = '#a1a1aa';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(subtitle, 44, 118);
  }

  return finalizeTexture(canvas, key);
}

/**
 * Tekstur halo matahari lembut berbasis radial gradient untuk objek Matahari 3D.
 */
export function getSunHaloTexture(): THREE.CanvasTexture {
  const key = 'sun_halo_radial';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = createCanvas(256, 256);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    const grad = ctx.createRadialGradient(128, 128, 14, 128, 128, 124);
    grad.addColorStop(0.0, 'rgba(255, 252, 235, 0.95)');
    grad.addColorStop(0.22, 'rgba(255, 232, 165, 0.65)');
    grad.addColorStop(0.52, 'rgba(251, 191, 36, 0.22)');
    grad.addColorStop(0.82, 'rgba(245, 158, 11, 0.05)');
    grad.addColorStop(1.0, 'rgba(245, 158, 11, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }

  return finalizeTexture(canvas, key);
}

/**
 * Tekstur genangan cahaya lembut untuk lampu jalan (PJU) & teras saat malam hari.
 */
export function getLightPoolTexture(): THREE.CanvasTexture {
  const key = 'warm_light_pool_radial';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = createCanvas(128, 128);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0.0, 'rgba(254, 240, 138, 0.62)');
    grad.addColorStop(0.42, 'rgba(251, 191, 36, 0.24)');
    grad.addColorStop(0.78, 'rgba(245, 158, 11, 0.06)');
    grad.addColorStop(1.0, 'rgba(245, 158, 11, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }

  return finalizeTexture(canvas, key);
}

/**
 * Tekstur layar LCD kWh Meter Exim PLN (digital 2 arah: Export & Import).
 */
export function getKwhMeterLcdTexture(): THREE.CanvasTexture {
  const key = 'kwh_meter_exim_lcd';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = createCanvas(256, 128);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0c1f1c';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#14b8a6';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 120);

    ctx.fillStyle = '#5eead4';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('EXIM PLN 2-WAY', 16, 28);

    ctx.fillStyle = '#ccfbf1';
    ctx.font = 'bold 34px monospace';
    ctx.fillText('00148.6', 16, 74);

    ctx.fillStyle = '#99f6e4';
    ctx.font = 'bold 15px monospace';
    ctx.fillText('kWh  |  220V 50Hz', 16, 108);
  }

  return finalizeTexture(canvas, key);
}

/**
 * Pembersihan seluruh CanvasTexture cache dari memori GPU.
 */
export function disposeAllProceduralTextures(): void {
  for (const tex of textureCache.values()) {
    tex.dispose();
  }
  textureCache.clear();
}
