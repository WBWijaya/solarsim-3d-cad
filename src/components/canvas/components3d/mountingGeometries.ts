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
export function createMidClampGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Batang spacer tengah yang masuk ke celah 20mm antar panel
  const stem = new THREE.BoxGeometry(0.018, 0.048, 0.036);
  stem.translate(0, 0, -0.004);
  parts.push(stem);

  // Sayap penjepit atas berbentuk T yang menekan bingkai panel kiri & kanan
  const topWing = new THREE.BoxGeometry(0.044, 0.048, 0.009);
  topWing.translate(0, 0, 0.018);
  parts.push(topWing);

  // Kepala baut socket/hex M8 di tengah atas
  const boltHead = new THREE.CylinderGeometry(0.007, 0.007, 0.009, 6);
  boltHead.rotateX(Math.PI / 2);
  boltHead.translate(0, 0, 0.026);
  parts.push(boltHead);

  return mergePartGeometries(parts);
}

/**
 * 8. END CLAMP (Klem Ujung Bentuk Z nyata + kepala baut hex M8 di tepi luar array)
 * Sisi -X menghadap tepi panel PV (jika di sisi kanan array), sisi +X adalah kaki ke rel.
 */
export function createEndClampGeometry(): THREE.BufferGeometry {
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
  const bolt = new THREE.CylinderGeometry(0.0065, 0.0065, 0.022, 6);
  bolt.rotateX(Math.PI / 2);
  bolt.translate(0.01, 0, -0.004);
  parts.push(bolt);

  return mergePartGeometries(parts);
}

/**
 * 9. MC4 CONNECTOR PAIR BODY (Pasangan konektor MC4 IP67 Jantan-Betina dalam 1 BufferGeometry hemat draw call)
 * Terdiri dari 2 konektor di x = -0.045 (+) dan +0.045 (-) lengkap dengan bodi PPO silinder, mur kelenjar kompresi atas/bawah, dan leher kabel.
 */
export function createMc4PairBodyGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const mx of [-0.045, 0.045]) {
    const body = new THREE.CylinderGeometry(0.0105, 0.0105, 0.068, 12);
    body.translate(mx, 0, 0);
    parts.push(body);

    const nutTop = new THREE.CylinderGeometry(0.0095, 0.0115, 0.018, 6);
    nutTop.translate(mx, 0.04, 0);
    parts.push(nutTop);

    const nutBot = new THREE.CylinderGeometry(0.0115, 0.0095, 0.018, 6);
    nutBot.translate(mx, -0.04, 0);
    parts.push(nutBot);

    const cableNeck = new THREE.CylinderGeometry(0.0046, 0.0046, 0.03, 8);
    cableNeck.translate(mx, 0.06, 0);
    parts.push(cableNeck);

    // Cincin pengunci snap-latch tengah pada sisi negatif (+0.045)
    if (mx > 0) {
      const latchNeg = new THREE.CylinderGeometry(0.0135, 0.0135, 0.016, 12);
      latchNeg.translate(mx, 0.004, 0);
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
