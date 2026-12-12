import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Menggabungkan beberapa BufferGeometry menjadi 1 BufferGeometry tunggal yang aman untuk InstancedMesh
 * (memastikan atribut position/normal konsisten dan membersihkan geometri sementara).
 */
function mergePartGeometries(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = parts.map((raw) => {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    // Hapus UV bila ada perbedaan atribut agar mergeGeometries selalu sukses
    if (g.getAttribute('uv')) {
      g.deleteAttribute('uv');
    }
    raw.dispose();
    return g;
  });

  const merged = mergeGeometries(normalized, false);
  normalized.forEach((g) => g.dispose());

  if (!merged) {
    return new THREE.BoxGeometry(0.05, 0.05, 0.05);
  }
  merged.computeVertexNormals();
  return merged;
}

/**
 * Menggabungkan beberapa BufferGeometry dengan warna vertex per bagian (vertexColors: true)
 * agar komponen multi-material (mis. Pondasi Beton + Pelat Dasar Baja + Baut Angkur Stainless)
 * tetap merender hanya dalam 1 draw call InstancedMesh.
 */
function mergeColoredPartGeometries(
  parts: Array<{ geo: THREE.BufferGeometry; color: string }>,
): THREE.BufferGeometry {
  const normalized = parts.map(({ geo: raw, color }) => {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    if (g.getAttribute('uv')) {
      g.deleteAttribute('uv');
    }
    const posAttr = g.getAttribute('position');
    const c = new THREE.Color(color);
    const colors = new Float32Array(posAttr.count * 3);
    for (let i = 0; i < posAttr.count; i++) {
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    raw.dispose();
    return g;
  });

  const merged = mergeGeometries(normalized, false);
  normalized.forEach((g) => g.dispose());

  if (!merged) {
    return new THREE.BoxGeometry(0.4, 0.4, 0.3);
  }
  merged.computeVertexNormals();
  return merged;
}

/**
 * 1. L-FEET (Aluminium 6005-T5 berbentuk huruf L nyata + EPDM pad + kepala baut lag screw + baut T-bolt rel)
 * Koordinat lokal: alas menapak z = 0, naik hingga z = 0.082m.
 */
export function createLFeetGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Pad karet EPDM tipis di dasar (z = 0..0.005)
  const epdm = new THREE.BoxGeometry(0.044, 0.088, 0.005);
  epdm.translate(0, 0.015, 0.0025);
  parts.push(epdm);

  // Pelat tapak horizontal kaki L (z = 0.005..0.013)
  const basePlate = new THREE.BoxGeometry(0.04, 0.084, 0.008);
  basePlate.translate(0, 0.015, 0.009);
  parts.push(basePlate);

  // Kepala baut hex lag screw yang mengikat ke gording atap
  const lagBolt = new THREE.CylinderGeometry(0.0075, 0.0075, 0.011, 6);
  lagBolt.rotateX(Math.PI / 2);
  lagBolt.translate(0, 0.036, 0.018);
  parts.push(lagBolt);

  // Lengan tegak huruf L dengan alur slot pengatur ketinggian (dua pilar kiri-kanan + top bridge)
  const legLeft = new THREE.BoxGeometry(0.012, 0.009, 0.068);
  legLeft.translate(-0.014, -0.022, 0.047);
  parts.push(legLeft);

  const legRight = new THREE.BoxGeometry(0.012, 0.009, 0.068);
  legRight.translate(0.014, -0.022, 0.047);
  parts.push(legRight);

  const legTop = new THREE.BoxGeometry(0.04, 0.009, 0.012);
  legTop.translate(0, -0.022, 0.076);
  parts.push(legTop);

  // Baut M8 + flange nut di slot vertikal penghubung rel
  const railBolt = new THREE.CylinderGeometry(0.006, 0.006, 0.026, 6);
  railBolt.translate(0, -0.022, 0.058);
  parts.push(railBolt);

  return mergePartGeometries(parts);
}

/**
 * 2. TILE HOOK / KAIT GENTENG (SUS304 Stainless Steel berbentuk lengkung S bertingkat nyata)
 * Koordinat lokal: dasar menapak reng z = 0, leher keluar melewati genteng, lengan atas ke rel z = 0.082m.
 */
export function createTileHookGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Pelat dasar lebar yang dibaut ke kaso/reng di bawah genteng
  const basePlate = new THREE.BoxGeometry(0.056, 0.095, 0.006);
  basePlate.translate(0, 0.058, 0.003);
  parts.push(basePlate);

  // 2 Kepala sekrup kayu di pelat dasar
  const screw1 = new THREE.CylinderGeometry(0.0055, 0.0055, 0.008, 6);
  screw1.rotateX(Math.PI / 2);
  screw1.translate(-0.015, 0.072, 0.01);
  parts.push(screw1);

  const screw2 = new THREE.CylinderGeometry(0.0055, 0.0055, 0.008, 6);
  screw2.rotateX(Math.PI / 2);
  screw2.translate(0.015, 0.072, 0.01);
  parts.push(screw2);

  // Profil lengkung S / Z bertingkat (diekstrusi sepanjang lebar lengan 30mm di sumbu X)
  const sShape = new THREE.Shape();
  // Koordinat 2D (yLocal, zLocal)
  sShape.moveTo(0.022, 0.006);
  sShape.lineTo(0.022, 0.046);
  sShape.lineTo(-0.032, 0.046);
  sShape.lineTo(-0.032, 0.082);
  sShape.lineTo(-0.024, 0.082);
  sShape.lineTo(-0.024, 0.054);
  sShape.lineTo(0.03, 0.054);
  sShape.lineTo(0.03, 0.006);
  sShape.closePath();

  const sArm = new THREE.ExtrudeGeometry(sShape, { depth: 0.032, bevelEnabled: false });
  // Putar agar shape (x=yLocal, y=zLocal, depth=X) menjadi (xLocal, yLocal, zLocal)
  sArm.rotateY(Math.PI / 2);
  sArm.rotateX(Math.PI / 2);
  // Orientasi: hasil rotateY(PI/2) -> (z, y, -x), lalu rotateX(PI/2) -> (z, x, y). Sesuaikan translate X tengah:
  sArm.translate(-0.016, 0, 0);
  parts.push(sArm);

  // Baut pengunci rel M8 di ujung atas kait genteng
  const topBolt = new THREE.CylinderGeometry(0.006, 0.006, 0.024, 6);
  topBolt.translate(0, -0.028, 0.068);
  parts.push(topBolt);

  return mergePartGeometries(parts);
}

/**
 * 3. STANDING SEAM CLAMP (Penjepit Lipatan Seng non-penetrasi model S-5! beralur U terbalik + 2 baut set-screw)
 * Koordinat lokal: alas z = 0..0.082m.
 */
export function createSeamClampGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Rahang kiri & kanan menjepit rib lipatan atap standing seam (membentuk alur U terbalik di tengah)
  const jawLeft = new THREE.BoxGeometry(0.018, 0.062, 0.054);
  jawLeft.translate(-0.016, 0, 0.027);
  parts.push(jawLeft);

  const jawRight = new THREE.BoxGeometry(0.018, 0.062, 0.054);
  jawRight.translate(0.016, 0, 0.027);
  parts.push(jawRight);

  // Jembatan atas blok penjepit yang kokoh
  const bridge = new THREE.BoxGeometry(0.052, 0.062, 0.02);
  bridge.translate(0, 0, 0.062);
  parts.push(bridge);

  // 2 Baut tanam menyamping (M8 set screws) untuk menjepit lipatan seng tanpa melubangi atap
  const setScrew1 = new THREE.CylinderGeometry(0.0055, 0.0055, 0.024, 6);
  setScrew1.rotateZ(Math.PI / 2);
  setScrew1.translate(0.032, -0.016, 0.03);
  parts.push(setScrew1);

  const setScrew2 = new THREE.CylinderGeometry(0.0055, 0.0055, 0.024, 6);
  setScrew2.rotateZ(Math.PI / 2);
  setScrew2.translate(0.032, 0.016, 0.03);
  parts.push(setScrew2);

  // Stud baut M8 atas + flange plate ke rel aluminium
  const topFlange = new THREE.BoxGeometry(0.034, 0.04, 0.01);
  topFlange.translate(0, 0, 0.077);
  parts.push(topFlange);

  return mergePartGeometries(parts);
}

/**
 * 4. BALLAST MOUNT (Blok pemberat beton pracetak berundak + dudukan kaki aluminium di puncak)
 * Koordinat lokal: menapak dak z = 0..0.16m.
 */
export function createBallastGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Blok utama beton pemberat
  const mainBlock = new THREE.BoxGeometry(0.36, 0.26, 0.12);
  mainBlock.translate(0, 0, 0.06);
  parts.push(mainBlock);

  // Chamfer step atas beton
  const upperBlock = new THREE.BoxGeometry(0.3, 0.21, 0.024);
  upperBlock.translate(0, 0, 0.132);
  parts.push(upperBlock);

  // Pelat bracket aluminium pengikat rel
  const topBracket = new THREE.BoxGeometry(0.08, 0.09, 0.018);
  topBracket.translate(0, 0, 0.151);
  parts.push(topBracket);

  return mergePartGeometries(parts);
}

/**
 * 5. GROUND PILE (Tiang Pancang C-Channel / H-Beam Galvanis unit height 1.0 pada sumbu Z)
 * Koordinat lokal: berpusat di z = 0 (-0.5..+0.5) agar mudah diskalakan setinggi pileHeight dari y = 0.
 */
export function createGroundPileGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Flange depan & belakang profil H-Beam
  const flangeF = new THREE.BoxGeometry(0.11, 0.018, 1.0);
  flangeF.translate(0, -0.046, 0);
  parts.push(flangeF);

  const flangeB = new THREE.BoxGeometry(0.11, 0.018, 1.0);
  flangeB.translate(0, 0.046, 0);
  parts.push(flangeB);

  // Web tengah H-Beam
  const web = new THREE.BoxGeometry(0.02, 0.092, 1.0);
  parts.push(web);

  return mergePartGeometries(parts);
}

/**
 * 5B. PONDASI BETON GROUND-MOUNT BPVP (Blok Beton >= 42x42 cm + Plinth + Pelat Dasar Baja + 4 Baut Angkur M16)
 * Koordinat lokal: alas menapak tanah z = 0, blok beton menonjol hingga z = 0.34m,
 * pelat dasar baja galvanis (base plate) di z = 0.34..0.36m lengkap dengan gusset & 4 baut angkur stainless.
 * Memakai vertexColors agar seluruh detail (beton + baja + baut) cukup 1 draw call InstancedMesh.
 * Mode `compact = true` digunakan pada skala utilitas (SCEN_UTILITY, ~1500 pedestal) untuk memangkas
 * >80% jumlah segitiga sambil menjaga siluet blok beton 42x42 cm, base plate, dan 4 baut angkur tetap tajam.
 */
export function createGroundFoundationPedestalGeometry(
  compact = false,
): THREE.BufferGeometry {
  const parts: Array<{ geo: THREE.BufferGeometry; color: string }> = [];

  // 1. Plinth dasar pondasi beton tertanam di permukaan kerikil (48x48 cm, z = 0..0.08m)
  const lowerPlinth = new THREE.BoxGeometry(0.48, 0.48, 0.08);
  lowerPlinth.translate(0, 0, 0.04);
  parts.push({ geo: lowerPlinth, color: '#8d8d95' });

  // 2. Blok pedestal beton utama proporsional BPVP (42x42 cm, z = 0.08..0.34m)
  const mainBlockH = compact ? 0.26 : 0.22;
  const mainBlock = new THREE.BoxGeometry(0.42, 0.42, mainBlockH);
  mainBlock.translate(0, 0, 0.08 + mainBlockH / 2);
  parts.push({ geo: mainBlock, color: '#a8a8b0' });

  if (!compact) {
    // 3. Undakan chamfer / grouting crown atas beton (36x36 cm, z = 0.30..0.34m)
    const crown = new THREE.BoxGeometry(0.36, 0.36, 0.04);
    crown.translate(0, 0, 0.32);
    parts.push({ geo: crown, color: '#b8b8c0' });
  }

  // 4. Pelat dasar baja galvanis (Steel Base Plate 24x24 cm, tebal 20mm, z = 0.34..0.36m)
  const basePlate = new THREE.BoxGeometry(0.24, 0.24, 0.02);
  basePlate.translate(0, 0, 0.35);
  parts.push({ geo: basePlate, color: '#52525b' });

  if (!compact) {
    // 5. 2 Pelat pengaku vertikal (gusset stiffeners) mengapit pangkal H-Beam (z = 0.36..0.44m)
    for (const gx of [-0.068, 0.068]) {
      const gusset = new THREE.BoxGeometry(0.014, 0.11, 0.08);
      gusset.translate(gx, 0, 0.4);
      parts.push({ geo: gusset, color: '#64748b' });
    }
  }

  // 6. 4 Baut angkur M16 (Anchor Bolts) di 4 sudut pelat dasar
  const boltOffsets: Array<[number, number]> = [
    [-0.086, -0.086],
    [0.086, -0.086],
    [-0.086, 0.086],
    [0.086, 0.086],
  ];
  for (const [bx, by] of boltOffsets) {
    if (compact) {
      // Profil baut angkur 4-sisi super hemat (12 tris/baut -> total 84 tris/pedestal)
      const anchorBolt = new THREE.BoxGeometry(0.028, 0.028, 0.042);
      anchorBolt.translate(bx, by, 0.381);
      parts.push({ geo: anchorBolt, color: '#e4e4e7' });
    } else {
      const washer = new THREE.BoxGeometry(0.036, 0.036, 0.007);
      washer.translate(bx, by, 0.3635);
      parts.push({ geo: washer, color: '#d4d4d8' });

      const hexNut = new THREE.CylinderGeometry(0.014, 0.014, 0.034, 6);
      hexNut.rotateX(Math.PI / 2);
      hexNut.translate(bx, by, 0.384);
      parts.push({ geo: hexNut, color: '#e4e4e7' });
    }
  }

  return mergeColoredPartGeometries(parts);
}

/**
 * 6. ALUMINUM RAIL 40x40 T-SLOT (Profil ekstrusi rel aluminium dengan alur T-slot atas & samping)
 * Memanjang di sumbu X sepanjang `railLengthM`, penampang 44mm x 44mm berpusat di (0, 0, 0).
 */
export function createAluminumRailGeometry(railLengthM: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const L = Math.max(0.2, railLengthM);

  // Inti web tengah
  const core = new THREE.BoxGeometry(L, 0.024, 0.026);
  parts.push(core);

  // Flange atas kiri & kanan (membentuk alur T-slot di bagian atas untuk T-nut clamp)
  const topL = new THREE.BoxGeometry(L, 0.014, 0.009);
  topL.translate(0, -0.015, 0.0175);
  parts.push(topL);

  const topR = new THREE.BoxGeometry(L, 0.014, 0.009);
  topR.translate(0, 0.015, 0.0175);
  parts.push(topR);

  // Flange bawah untuk dudukan L-feet / T-bolt samping
  const bottom = new THREE.BoxGeometry(L, 0.044, 0.009);
  bottom.translate(0, 0, -0.0175);
  parts.push(bottom);

  return mergePartGeometries(parts);
}

/**
 * 7. MID CLAMP (Klem Tengah Bentuk T nyata + kepala baut hex M8 di celah 20mm antar 2 panel PV)
 */
export function createMidClampGeometry(compact = false): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Batang spacer tengah yang masuk ke celah 20mm antar panel
  const stem = new THREE.BoxGeometry(0.018, 0.048, 0.036);
  stem.translate(0, 0, -0.004);
  parts.push(stem);

  // Sayap penjepit atas berbentuk T yang menekan bingkai panel kiri & kanan
  const topWing = new THREE.BoxGeometry(0.044, 0.048, 0.009);
  topWing.translate(0, 0, 0.018);
  parts.push(topWing);

  // Kepala baut socket/hex M8 di tengah atas (box ringan di skala utilitas)
  if (compact) {
    const boltHead = new THREE.BoxGeometry(0.013, 0.013, 0.009);
    boltHead.translate(0, 0, 0.026);
    parts.push(boltHead);
  } else {
    const boltHead = new THREE.CylinderGeometry(0.007, 0.007, 0.009, 6);
    boltHead.rotateX(Math.PI / 2);
    boltHead.translate(0, 0, 0.026);
    parts.push(boltHead);
  }

  return mergePartGeometries(parts);
}

/**
 * 8. END CLAMP (Klem Ujung Bentuk Z nyata + kepala baut hex M8 di tepi luar array)
 * Sisi -X menghadap tepi panel PV (jika di sisi kanan array), sisi +X adalah kaki ke rel.
 */
export function createEndClampGeometry(compact = false): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Dinding vertikal sejajar tebal frame panel
  const wall = new THREE.BoxGeometry(0.009, 0.048, 0.042);
  wall.translate(0, 0, 0);
  parts.push(wall);

  // Bibir penjepit atas (menekan bibir frame panel)
  const topLip = new THREE.BoxGeometry(0.022, 0.048, 0.009);
  topLip.translate(-0.007, 0, 0.019);
  parts.push(topLip);

  // Kaki bawah penjepit ke alur rel aluminium
  const foot = new THREE.BoxGeometry(0.024, 0.048, 0.009);
  foot.translate(0.008, 0, -0.017);
  parts.push(foot);

  // Baut M8 pengunci kaki ke rel
  if (compact) {
    const bolt = new THREE.BoxGeometry(0.012, 0.012, 0.022);
    bolt.translate(0.01, 0, -0.004);
    parts.push(bolt);
  } else {
    const bolt = new THREE.CylinderGeometry(0.0065, 0.0065, 0.022, 6);
    bolt.rotateX(Math.PI / 2);
    bolt.translate(0.01, 0, -0.004);
    parts.push(bolt);
  }

  return mergePartGeometries(parts);
}

/**
 * 9. MC4 CONNECTOR PAIR BODY (Pasangan konektor MC4 IP67 Jantan-Betina dalam 1 BufferGeometry hemat draw call)
 * Terdiri dari 2 konektor di x = -0.04 (+) dan +0.04 (-) lengkap dengan bodi PPO silinder, mur kelenjar kompresi atas/bawah, dan leher kabel bawah.
 * Posisi x sejajar presisi dengan 2 port gland bawah kiri DC Combiner Box (-0.12 & -0.04).
 */
export function createMc4PairBodyGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const mx of [-0.04, 0.04]) {
    const body = new THREE.CylinderGeometry(0.0105, 0.0105, 0.056, 12);
    body.translate(mx, 0, 0);
    parts.push(body);

    const nutTop = new THREE.CylinderGeometry(0.0115, 0.0095, 0.014, 6);
    nutTop.translate(mx, 0.033, 0);
    parts.push(nutTop);

    const nutBot = new THREE.CylinderGeometry(0.0095, 0.0115, 0.015, 6);
    nutBot.translate(mx, -0.033, 0);
    parts.push(nutBot);

    const cableNeck = new THREE.CylinderGeometry(0.0052, 0.0052, 0.026, 8);
    cableNeck.translate(mx, -0.052, 0);
    parts.push(cableNeck);

    // Cincin pengunci snap-latch tengah pada sisi negatif (+0.04)
    if (mx > 0) {
      const latchNeg = new THREE.CylinderGeometry(0.0135, 0.0135, 0.015, 12);
      latchNeg.translate(mx, -0.004, 0);
      parts.push(latchNeg);
    }
  }
  return mergePartGeometries(parts);
}

/**
 * 10. IP65 Enclosure Box Combiner (5 sisi dinding kotak digabung jadi 1 BufferGeometry -> hemat 4 draw calls)
 */
export function createCombinerEnclosureGeometry(
  boxW: number,
  boxH: number,
  boxD: number,
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const back = new THREE.BoxGeometry(boxW, boxH, 0.02);
  back.translate(0, 0, -boxD / 2 + 0.01);
  parts.push(back);

  const left = new THREE.BoxGeometry(0.02, boxH, boxD);
  left.translate(-boxW / 2 + 0.01, 0, 0);
  parts.push(left);

  const right = new THREE.BoxGeometry(0.02, boxH, boxD);
  right.translate(boxW / 2 - 0.01, 0, 0);
  parts.push(right);

  const top = new THREE.BoxGeometry(boxW, 0.02, boxD);
  top.translate(0, boxH / 2 - 0.01, 0);
  parts.push(top);

  const bottom = new THREE.BoxGeometry(boxW, 0.02, boxD);
  bottom.translate(0, -boxH / 2 + 0.01, 0);
  parts.push(bottom);

  return mergePartGeometries(parts);
}

/**
 * 11. 4 Cable Glands PG11 bawah Combiner digabung jadi 1 BufferGeometry -> hemat 3 draw calls
 */
export function createCombinerGlandsGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const gx of [-0.12, -0.04, 0.04, 0.12]) {
    const gland = new THREE.CylinderGeometry(0.013, 0.015, 0.036, 10);
    gland.translate(gx, 0, 0);
    parts.push(gland);
  }
  return mergePartGeometries(parts);
}

/**
 * 12. PV MODULE HOLLOW ALUMINUM FRAME + BACKSHEET + IP68 JUNCTION BOX (1 BufferGeometry = 1 draw call!)
 * Menggunakan 4 batang bingkai perimeter berlubang di tengah + pelat backsheet jauh di sisi belakang (-Z),
 * sehingga TIDAK ADA bidang frame di belakang kaca sel PV (100% meniadakan Z-fighting saat zoom-out ekstrem!).
 */
export function createPvHollowFrameGeometry(
  panelW: number,
  panelL: number,
  panelT: number,
  includeBacksheet = true,
  compact = false,
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const rim = 0.022;

  // Batang bingkai kiri & kanan
  const leftBar = new THREE.BoxGeometry(rim, panelL, panelT);
  leftBar.translate(-panelW / 2 + rim / 2, 0, 0);
  parts.push(leftBar);

  const rightBar = new THREE.BoxGeometry(rim, panelL, panelT);
  rightBar.translate(panelW / 2 - rim / 2, 0, 0);
  parts.push(rightBar);

  // Batang bingkai atas & bawah
  const innerW = Math.max(0.1, panelW - rim * 2);
  const topBar = new THREE.BoxGeometry(innerW, rim, panelT);
  topBar.translate(0, panelL / 2 - rim / 2, 0);
  parts.push(topBar);

  const botBar = new THREE.BoxGeometry(innerW, rim, panelT);
  botBar.translate(0, -panelL / 2 + rim / 2, 0);
  parts.push(botBar);

  // Pelat backsheet belakang (disembunyikan saat Mode X-Ray aktif agar rail, clamp & kabel di bawah panel terlihat)
  if (includeBacksheet) {
    const backsheet = new THREE.BoxGeometry(innerW, Math.max(0.1, panelL - rim * 2), 0.004);
    backsheet.translate(0, 0, -panelT / 2 + 0.005);
    parts.push(backsheet);
  }

  // Junction Box IP68 belakang modul PV (+ 2 gland keluar kabel pada skala normal atau Mode X-Ray)
  const jboxY = panelL * 0.28;
  const jboxZ = -panelT / 2 - 0.012;
  const jbox = new THREE.BoxGeometry(0.11, 0.13, 0.026);
  jbox.translate(0, jboxY, jboxZ);
  parts.push(jbox);

  if (!compact || !includeBacksheet) {
    for (const gx of [-0.032, 0.032]) {
      const gland = new THREE.CylinderGeometry(0.009, 0.009, 0.026, compact ? 6 : 8);
      gland.translate(gx, jboxY - 0.074, jboxZ);
      parts.push(gland);
    }
  }

  return mergePartGeometries(parts);
}

/**
 * 13. DieCast Chassis Inverter (5 sisi bodi digabung jadi 1 BufferGeometry -> hemat 4 draw calls)
 */
export function createInverterChassisGeometry(
  w: number,
  h: number,
  d: number,
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const back = new THREE.BoxGeometry(w, h, 0.03);
  back.translate(0, 0, -d / 2 + 0.015);
  parts.push(back);

  const left = new THREE.BoxGeometry(0.024, h, d);
  left.translate(-w / 2 + 0.012, 0, 0);
  parts.push(left);

  const right = new THREE.BoxGeometry(0.024, h, d);
  right.translate(w / 2 - 0.012, 0, 0);
  parts.push(right);

  const top = new THREE.BoxGeometry(w, 0.024, d);
  top.translate(0, h / 2 - 0.012, 0);
  parts.push(top);

  const bottom = new THREE.BoxGeometry(w, 0.024, d);
  bottom.translate(0, -h / 2 + 0.012, 0);
  parts.push(bottom);

  return mergePartGeometries(parts);
}

/**
 * 14. Port Terminal Bawah Inverter (PV1/PV2 MC4 gland, Battery lug, AC Grid/Backup gland, Wi-Fi Dongle)
 * dalam 1 BufferGeometry -> tambah detail realistis hanya dengan 1 draw call!
 */
export function createInverterBottomPortsGeometry(h: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const baseY = -h / 2 - 0.018;

  // 4 Port input MC4 PV (PV1+/PV1-/PV2+/PV2-)
  for (const px of [-0.19, -0.155, -0.115, -0.08]) {
    const pvPort = new THREE.CylinderGeometry(0.009, 0.011, 0.036, 8);
    pvPort.translate(px, baseY, 0.02);
    parts.push(pvPort);
  }
  // 2 Port Baterai besar (+ / -)
  for (const bx of [-0.02, 0.025]) {
    const battPort = new THREE.CylinderGeometry(0.014, 0.016, 0.04, 10);
    battPort.translate(bx, baseY - 0.002, 0.03);
    parts.push(battPort);
  }
  // 2 Gland kabel AC (Grid & Load/Backup)
  for (const ax of [0.1, 0.16]) {
    const acPort = new THREE.CylinderGeometry(0.015, 0.017, 0.042, 10);
    acPort.translate(ax, baseY - 0.003, 0.02);
    parts.push(acPort);
  }
  // Wi-Fi / Logger Dongle di pojok kanan bawah
  const dongle = new THREE.BoxGeometry(0.032, 0.068, 0.02);
  dongle.translate(0.215, baseY - 0.02, 0.02);
  parts.push(dongle);

  return mergePartGeometries(parts);
}
