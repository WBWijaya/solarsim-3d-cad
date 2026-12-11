# THE MASTER ENGINEERING BOOK: 3D MODULAR SOLAR PV DESIGN & SIMULATION SYSTEM

**Edisi:** 2.0 — Complete Multi-Agent Autonomous Build Specification  
**Klasifikasi Dokumen:** Kitab Instruksi Arsitektur, Pencarian Skill, Rekayasa 3D CAD, Kelistrikan PLTS, & Deployment  
**Target Sistem:** Web-Based Photorealistic 3D Solar PV Simulator (Siap Deploy ke Vercel / Netlify)  
**Target Pembaca Utama:** Headmaster AI Agent (Orchestrator) & Sub-Agent Spesialis  

---

## DAFTAR ISI BUKU

* **BAB I: PROTOKOL OPERASIONAL HEADMASTER AI AGENT & FASE 0 (SKILL DISCOVERY)**
* **BAB II: ARSITEKTUR MULTI-AGENT, MATRIKS KOMPETENSI & DEPENDENCY GRAPH**
* **BAB III: STANDAR UI/UX TASTE, VISUAL DESIGN SYSTEM, ANIMASI & CROSS-DEVICE SMOOTHNESS**
* **BAB IV: SPESIFIKASI 5 SKENARIO LINGKUNGAN 3D & CUSTOM APPLIANCE LOAD BUILDER**
* **BAB V: KATALOG DATA KOMPONEN NYATA & SKEMA TYPESCRIPT (`SINGLE SOURCE OF TRUTH`)**
* **BAB VI: MESIN PERHITUNGAN KELISTRIKAN IEC/SNI & MEKANIKAL MOUNTING (`CORE ENGINE`)**
* **BAB VII: PROTOKOL RISET ASET 3D, HIERARKI NODE & SKRIP GENERATOR BLENDER PYTHON**
* **BAB VIII: ARSITEKTUR 3D CAD SCENE, BONGKAR-PASANG (EXPLODED VIEW) & GLSL SHADER**
* **BAB IX: MANAJEMEN STATE GLOBAL (`ZUSTAND`) & SINKRONISASI REAL-TIME**
* **BAB X: GENERATOR LAPORAN EXCEL MULTI-SHEET (`BILL OF MATERIALS` & `RAB`)**
* **BAB XI: OPTIMASI PERFORMA WEBGL, ADAPTASI MULTI-PERANGKAT & QA VERIFICATION**
* **BAB XII: MASTER INITIALIZATION PROMPT UNTUK HEADMASTER AI AGENT**

---

# BAB I: PROTOKOL OPERASIONAL HEADMASTER AI AGENT & FASE 0 (SKILL DISCOVERY)

## 1.1 Mandat Utama Headmaster AI Agent
Saat kamu (Headmaster AI Agent) menerima buku ini, **JANGAN LANGSUNG MENULIS KODE APLIKASI**. Tugas pertamamu adalah membaca seluruh isi buku ini dari Bab I hingga Bab XII secara menyeluruh, memetakan kompleksitas teknisnya, lalu mengeksekusi **Fase 0: Skill Discovery & Environment Bootstrapping**.

Aplikasi yang akan dibangun bukan sekadar halaman web biasa, melainkan **Simulator Rekayasa 3D CAD setara perangkat lunak industri** dengan standar visual seperti `robotics-lab-app.vercel.app`, namun diterapkan pada ekosistem Pembangkit Listrik Tenaga Surya (PLTS) yang jauh lebih kompleks—mencakup komponen mikro (baut L-feet, *mid-clamp*, konektor MC4, isi dalam inverter) hingga skala makro (pembangkit 1 MWp).

## 1.2 Protokol Pencarian, Evaluasi & Pemasangan Skill (Wajib Sebelum Coding)
Sebelum membentuk sub-agent dan memulai pengembangan, Headmaster Agent **WAJIB** mencari, mengunduh, atau memasang *agent skills*, *MCP servers*, *rule files*, dan *reference repositories* yang relevan dari GitHub, npm, maupun ekosistem *agent skills* internal yang tersedia di lingkungan kerjamu.

### A. Daftar Kategori Skill yang Wajib Dicari & Dipasang

| Kategori Skill | Kata Kunci Pencarian (GitHub / Agent Registry / Docs) | Tujuan Pemasangan & Standar yang Diharapkan |
| :--- | :--- | :--- |
| **1. 3D WebGL & React Three Fiber (R3F)** | `react-three-fiber best practices`, `threejs performance skill`, `drei instancedmesh`, `gltfjsx optimization`, `threejs pbr lighting` | Memastikan sub-agent memahami arsitektur R3F deklaratif, *lifecycle* memori GPU (`dispose()`), *draco decompression*, `InstancedMesh`, dan pencahayaan PBR tanpa *memory leak*. |
| **2. 3D Procedural Animation & Camera Choreography** | `threejs camera-controls smooth`, `r3f spring animation`, `exploded view threejs`, `custom glsl shader cable flow` | Menghasilkan transisi kamera sinematik (*damping* halus), animasi bongkar-pasang casing inverter/combiner box yang tidak patah-patah, dan animasi aliran elektron pada kabel. |
| **3. Procedural 3D Modeling (Blender Python)** | `blender python bpy gltf export`, `procedural cad modeling bpy`, `draco compression gltf-transform` | Memungkinkan agen membuat aset `.glb` presisi milimeter secara otomatis apabila aset 3D lisensi terbuka (CC0/MIT) tidak tersedia di internet. |
| **4. High-Taste Engineering UI/UX Design** | `shadcn ui design system`, `tailwind glassmorphism cad hud`, `framer motion micro-interactions`, `engineering dashboard ui taste` | Menjamin tampilan antarmuka tidak terlihat seperti "template AI murahan". Antarmuka harus bergaya *Precision Engineering HUD* (gelap/terang adaptif, tipografi teknikal, hierarki visual tajam). |
| **5. Responsive & Cross-Device Performance** | `webgl mobile fallback`, `r3f performance monitor`, `adaptive dpr threejs`, `pwa responsive cad ui` | Memastikan aplikasi berjalan mulus di Desktop GPU tinggi, Laptop standar (Intel/Apple Silicon), hingga Tablet/Mobile tanpa *crash* WebGL Context Lost. |
| **6. Solar PV Engineering & Excel Reporting** | `iec 62548 solar sizing`, `pvlib solar position javascript`, `sheetjs xlsx styling formulas` | Memastikan akurasi rumus kelistrikan PLTS, posisi matahari (*azimuth/elevation*) berdasarkan koordinat, serta file Excel `.xlsx` dengan rumus aktif dan format tabel rapi. |

### B. Prosedur Evaluasi Skill oleh Headmaster
Untuk setiap skill yang ditemukan di GitHub atau *skill marketplace*:
1. **Verifikasi Relevansi & Versi:** Pastikan skill mendukung **React 18/19**, **Three.js r160+**, **TypeScript 5+**, dan **Tailwind CSS v3/v4**.
2. **Ekstraksi Aturan (*Rules Injection*):** Pasang skill yang lolos seleksi ke dalam direktori sistem agen (misal `.agent/skills/` atau `.cursor/rules/`) dan ikat masing-masing skill ke Sub-Agent yang sesuai.
3. **Laporan Kesiapan Skill:** Sebelum masuk ke Fase 1, Headmaster wajib membuat file log `docs/SKILL_AUDIT_REPORT.md` yang berisi daftar skill yang berhasil ditemukan, dipasang, dan alasan pemilihannya.

---

# BAB II: ARSITEKTUR MULTI-AGENT, MATRIKS KOMPETENSI & DEPENDENCY GRAPH

## 2.1 Pembagian Tim Sub-Agent Spesialis

Headmaster Agent wajib men-*spawn* atau mendelegasikan pekerjaan ke **6 Sub-Agent Spesialis** dengan batas tanggung jawab (*scope*) yang ketat agar tidak terjadi konflik file:

1. **`AGENT-01: Research, Datasheet & 3D Asset Factory Agent`**
   * **Skill Terpasang:** Web Search, Datasheet Parsing, Blender Python (`bpy`), `gltf-transform`, Draco/Meshopt Compression.
   * **Tugas:** Mengumpulkan *datasheet* nyata produk PLTS (panel surya, inverter, MPPT, baterai, L-feet, rel, proteksi), membuat `/src/data/catalog.json`, serta memproduksi seluruh aset 3D `.glb` berhierarki lengkap di `/public/models/`.
2. **`AGENT-02: Electrical & Mechanical Core Engine Agent`**
   * **Skill Terpasang:** Pure TypeScript Architecture, IEC 62548 Solar Math, Structural Mounting Geometry, Vitest Unit Testing.
   * **Tugas:** Membangun seluruh mesin kalkulasi di `/src/engine/` tanpa menyentuh UI atau Three.js. Wajib mencapai *100% test pass* pada semua skenario.
3. **`AGENT-03: 3D CAD Viewport, Assembly & Shader Agent`**
   * **Skill Terpasang:** React Three Fiber, Drei, GLSL Shaders, `InstancedMesh`, Raycast Shading, Camera Choreography.
   * **Tugas:** Membangun seluruh *scene* 3D di `/src/components/canvas/`, mekanika bongkar-pasang (*exploded view*), *snap-to-roof* L-feet, kabel 3D dinamis, dan lintasan matahari.
4. **`AGENT-04: Precision UI/UX HUD & Motion Agent`**
   * **Skill Terpasang:** High-Taste Engineering UI, Tailwind CSS, Shadcn UI, Framer Motion, Recharts/ECharts, Responsive Mobile/Tablet Layout.
   * **Tugas:** Merancang dan membangun antarmuka bergaya CAD profesional di `/src/components/ui/`, *Appliance Load Builder*, inspektor komponen, dan grafik telemetri 24 jam.
5. **`AGENT-05: Data Persistence & Excel Export Agent`**
   * **Skill Terpasang:** Zustand State Architecture, SheetJS (`xlsx`), JSON Project Import/Export.
   * **Tugas:** Membangun *Global Store* (`/src/store/useSolarStore.ts`), fitur simpan/muat proyek (`.solarproj.json`), dan generator file Excel multi-sheet dengan rumus Excel aktif (`/src/utils/excelExporter.ts`).
6. **`AGENT-06: Performance, Cross-Device QA & Deployment Agent`**
   * **Skill Terpasang:** WebGL Profiling, Memory Leak Detection, Adaptive DPR, Playwright/Vitest E2E, Vercel/Netlify CI/CD.
   * **Tugas:** Menjalankan uji beban ekstrem (skenario Pembangkit 1 MWp), menguji tampilan di Mobile/Tablet/Desktop, memverifikasi konsistensi angka 3D $\leftrightarrow$ Excel, dan memastikan `npm run build` bersih dari *error*.

## 2.2 Dependency Graph & Urutan Eksekusi (Pipeline)

```text
[FASE 0: Headmaster]
  └── Baca Buku Lengkap ──► Cari & Pasang Skill (GitHub/Registry) ──► Init Repo + Shared Types (/src/types/)
        │
        ├──► [FASE 1A: AGENT-01] Datasheet Research + Blender Python .glb Factory (/public/models/ + /src/data/)
        ├──► [FASE 1B: AGENT-02] Core Electrical & Mechanical Math Engine + Unit Tests (/src/engine/)
        │
        ▼ (Sinkronisasi Kontrak Data)
[FASE 2: AGENT-05]
  └── Global Zustand Store (/src/store/) + Excel Multi-Sheet Exporter (/src/utils/excelExporter.ts)
        │
        ├──► [FASE 3A: AGENT-03] 3D CAD Scene, Exploded View, Wiring Tubes, Sun Shading, InstancedMesh
        ├──► [FASE 3B: AGENT-04] Precision CAD HUD, Load Builder, Telemetry Charts, Framer Motion
        │
        ▼ (Integrasi Penuh)
[FASE 4: AGENT-06]
  └── Cross-Device Stress Test + WebGL FPS Optimization + Math Audit + Production Build (Vercel/Netlify)
```

---

# BAB III: STANDAR UI/UX TASTE, VISUAL DESIGN SYSTEM, ANIMASI & CROSS-DEVICE SMOOTHNESS

Bagian ini adalah **standar estetika dan kualitas pengalaman pengguna yang tidak boleh ditawar**. Aplikasi harus terasa seperti gabungan antara *Figma*, *Blender*, dan *Tesla Energy Dashboard*.

## 3.1 UI/UX Taste & Estetika Visual ("Precision Industrial CAD")
* **Palet Warna (Dark-First Engineering Theme + Opsional Light Mode):**
  * *Canvas Backdrop:* Langit fisika realistis (`Sky` shader + HDRI) atau mode *Blueprint Studio* (`#0B0F17`).
  * *Floating HUD Panels:* Glassmorphism presisi tinggi (`bg-slate-950/75 backdrop-blur-xl border border-white/10 shadow-2xl`).
  * *Warna Semantik Kelistrikan (Wajib Konsisten antara UI & Kabel 3D):*
    * **DC Solar Input (PV):** Amber / Emas Menyala (`#F59E0B`).
    * **DC Battery Flow:** Emerald / Hijau Neon (`#10B981`).
    * **AC Load / Output:** Cyan / Biru Elektrik (`#06B6D4`).
    * **Grid PLN (Export/Import):** Violet / Ungu (`#8B5CF6`).
    * **Error / Overvoltage / Overload:** Crimson Red (`#EF4444`) dengan animasi *pulse*.
* **Tipografi Teknikal:**
  * *UI Labels & Headings:* `Inter` atau `Plus Jakarta Sans` (bersih, modern).
  * *Angka, Tegangan, Arus, Watt, & Dimensi:* **WAJIB** menggunakan font monospace (`JetBrains Mono` atau `Geist Mono`) dengan `tabular-nums` agar angka yang berubah secara *real-time* saat slider digeser tidak bergoyang secara horizontal.
* **Kepadatan Informasi (*Information Hierarchy*):**
  * Jangan menumpuk semua form di layar sekaligus. Gunakan *Collapsible Floating Drawers* sehingga minimal **75% area layar** selalu menampilkan *viewport* 3D secara leluasa.

## 3.2 Standar Smoothness & Koreografi Animasi
1. **Animasi UI (`framer-motion`):**
   * Gunakan fisika pegas (*spring physics*) yang responsif namun tidak berlebihan: `transition={{ type: "spring", stiffness: 320, damping: 30 }}`.
   * Setiap pergantian tab, kemunculan *inspector*, dan *tooltip* harus memiliki transisi *opacity* + *subtle translateY* ($4\text{px} - 8\text{px}$).
2. **Animasi Kamera 3D (`camera-controls`):**
   * Dilarang keras memindahkan kamera secara instan (*teleport*). Saat pengguna mengklik Inverter, L-Feet, atau mengganti Skenario, kamera harus meluncur mulus (*smooth damped lerp*) dalam durasi $0.8\text{ detik}$ menuju titik fokus objek.
3. **Animasi Bongkar-Pasang (*Exploded View Lerp*):**
   * Gunakan `useFrame` dengan `THREE.MathUtils.damp(current, target, lambda, delta)` (dengan `lambda = 6`) agar *casing* inverter, baut, dan modul PV melayang terbuka dan menutup kembali dengan akselerasi/deselerasi organik.

## 3.3 Standar Kelancaran Multi-Perangkat (*Cross-Device Smoothness*)
Aplikasi harus berjalan lancar di berbagai spesifikasi perangkat melalui sistem **Adaptive Quality Tiering**:

| Kelas Perangkat | Deteksi Otomatis | Pengaturan WebGL & Rendering | Pengaturan Layout UI |
| :--- | :--- | :--- | :--- |
| **Tier 1: Desktop High-End** | `devicePixelRatio >= 1`, GPU Dedicated | DPR `[1, 2]`, Shadow Map `2048x2048`, Bloom Post-Processing ON, Antialias ON, LOD High | Full CAD Workspace (Left Drawer + Right Inspector + Bottom Toolbar) |
| **Tier 2: Laptop Standar** | Integrated GPU / FPS drop $< 45$ | `<PerformanceMonitor>` dari Drei otomatis menurunkan DPR ke `[1, 1.5]`, Shadow Map `1024x1024` | Full CAD Workspace dengan panel dapat diciutkan (*collapsible*) |
| **Tier 3: Tablet / Mobile** | Layar $< 1024\text{px}$ / Touch Device | DPR `[1, 1.25]`, Shadow Map `512x512` atau *Baked ContactShadows*, Post-Processing OFF, Touch Orbit & Pinch-to-Zoom dioptimalkan | *Bottom Sheet Drawer* yang dapat di-swipe ke atas/bawah agar layar 3D tetap lega |

---

# BAB IV: SPESIFIKASI 5 SKENARIO LINGKUNGAN 3D & CUSTOM APPLIANCE LOAD BUILDER

## 4.1 Detail 5 Skenario Lingkungan 3D

Setiap skenario memiliki arsitektur bangunan, kendala bayangan (*shading obstacles*), jenis *mounting*, dan topologi kelistrikan yang berbeda:

1. **`SCEN_HOUSE` — Rumah Tinggal (1.3 kWp – 10 kWp)**
   * **Lingkungan 3D:** Rumah tropis modern 2 lantai, atap pelana/limas (kemiringan dapat diatur $15^\circ - 35^\circ$), pilihan material atap (Genteng Keramik / Atap Spandek Metal), halaman dengan 1 pohon peneduh yang **bisa digeser pengguna** untuk menguji dampak bayangan terhadap produksi listrik.
   * **Mounting:** *L-Feet* (untuk spandek) atau *Tile Roof Hook* (untuk genteng) + *Aluminium Rail* + *Mid/End Clamp*.
   * **Sistem Kelistrikan:** 1-Fasa 220V, opsi On-Grid, Hybrid (dengan Baterai LiFePO4 48V), atau Off-Grid (SCC MPPT terpisah + Inverter).
2. **`SCEN_CLUSTER` — Perumahan Komunal / Microgrid (15 kWp – 60 kWp)**
   * **Lingkungan 3D:** Klaster perumahan berisi 6 unit rumah dengan orientasi atap bervariasi (Utara, Selatan, Timur, Barat) yang terhubung melalui jaringan kabel udara/bawah tanah ke 1 *Community Power House* (Gardu Distribusi Klaster).
   * **Sistem Kelistrikan:** Simulasi penjumlahan beban klaster, distribusi 3-Fasa 380V, opsi inverter per rumah atau *Centralized Hybrid Microgrid*.
3. **`SCEN_OFFICE` — Gedung Kantor / Komersial (20 kWp – 150 kWp)**
   * **Lingkungan 3D:** Gedung 3 lantai dengan atap dak beton datar (*flat roof*), dinding *parapet* setinggi $1\text{ m}$ (sumber bayangan pagi/sore), ruang mesin lift, dan unit *outdoor* AC Chiller/HVAC.
   * **Mounting:** *Ballasted Flat Roof Mounting* (pemberat blok beton tanpa mengebor dak, sudut kemiringan $10^\circ - 15^\circ$ dengan jarak antar baris otomatis untuk menghindari *self-shading*).
   * **Sistem Kelistrikan:** 3-Fasa 380V, profil beban puncak siang hari (08:00–17:00), *Zero-Export Limiter* / *Peak Shaving*.
4. **`SCEN_INDUSTRY` — Industri / Pabrik Skala Besar (150 kWp – 1 MWp)**
   * **Lingkungan 3D:** Bangunan pabrik/gudang bentang lebar atap metal *standing seam* (kemiringan $5^\circ - 10^\circ$), lengkap dengan *skylight* atap, *walkway* pemeliharaan, dan ruang panel MDP (*Main Distribution Panel*).
   * **Mounting:** *Standing Seam Clamp* (penjepit klip atap tanpa baut tembus/anti bocor) + *Mini Rail*.
   * **Sistem Kelistrikan:** 3-Fasa 380V, Multi-MPPT String Inverter kapasitas besar (50 kW – 110 kW per unit), *AC Combiner Panel*, proteksi MCCB & Surge Arrester industri.
5. **`SCEN_UTILITY` — Pembangkit Skala Utilitas (> 1 MWp)**
   * **Lingkungan 3D:** Lahan terbuka luas berpagar, jalan inspeksi, *Inverter Station* (kontainer inverter sentral), *Step-Up Transformer* (Tegangan Menengah 20 kV), dan *Weather Station* (sensor iradiasi).
   * **Mounting:** *Ground-Mounted Galvanized Steel Pile* dengan pilihan mode **Fixed Tilt** atau **Single-Axis Solar Tracker** (panel berputar otomatis mengikuti matahari dari Timur ke Barat secara 3D!).
   * **Optimasi:** Wajib menggunakan `InstancedMesh` untuk merender ratusan hingga ribuan modul PV dan tiang penyangga.

## 4.2 Custom Appliance Load Builder (Perancang Beban Detail)
Pengguna dapat memilih **Mode Input Langsung** (masukkan total kWh/hari) atau **Mode Custom Appliance Builder** (memilih alat satu per satu).

### Daftar Preset Pustaka Peralatan (Tersedia di `/src/data/appliances.json`)
* **Rumah Tangga:** Kulkas 2 Pintu Inverter (150W, surge $2.5\times$), Kulkas Non-Inverter (200W, surge $4.0\times$), AC 1/2 PK (400W, surge $2.5\times$), AC 1 PK (800W, surge $2.5\times$), Pompa Air Sumur (250W, surge $3.5\times$), Kipas Angin (50W, surge $1.2\times$), Lampu LED (12W, surge $1.0\times$), TV LED 43" (80W, surge $1.0\times$), Mesin Cuci (450W, surge $2.0\times$), Rice Cooker (400W, surge $1.0\times$), PC/Laptop (120W, surge $1.0\times$).
* **Kantor:** Komputer Workstation (250W), Server Rack (1.500W, nyala 24 jam), AC Cassette 3 PK (2.800W), Printer Laser (800W), Dispenser Air (450W), Lampu Panel LED (36W).
* **Industri:** Motor Induksi 3-Fasa 5 HP (3.700W, surge $5.0\times$), Kompresor Udara Industri (7.500W, surge $4.5\times$), Mesin CNC (12.000W), Chiller Pendingin (15.000W), Lampu High-Bay LED (150W).
* **Custom User Item:** Tombol **"+ Tambah Alat Sendiri"** di mana user bebas mengetik nama alat, Watt, *surge multiplier*, jumlah unit, jam nyala siang, dan jam nyala malam.

---

# BAB V: KATALOG DATA KOMPONEN NYATA & SKEMA TYPESCRIPT (`SINGLE SOURCE OF TRUTH`)

Seluruh agen (`AGENT-01` hingga `AGENT-06`) **WAJIB** mematuhi kontrak tipe data di `/src/types/solar.ts` berikut ini:

```typescript
// /src/types/solar.ts

export type ScenarioId = 'SCEN_HOUSE' | 'SCEN_CLUSTER' | 'SCEN_OFFICE' | 'SCEN_INDUSTRY' | 'SCEN_UTILITY';
export type SystemTopology = 'ON_GRID' | 'HYBRID' | 'OFF_GRID';
export type RoofType = 'PITCHED_METAL' | 'PITCHED_TILE' | 'FLAT_CONCRETE' | 'STANDING_SEAM' | 'GROUND_MOUNT';

export interface PVModuleSpec {
  id: string;
  brand: string;
  model: string;
  cellType: 'Monocrystalline PERC' | 'N-Type TOPCon Bifacial';
  pmaxW: number;          // Daya puncak STC (W)
  vmpV: number;           // Tegangan daya puncak (V)
  impA: number;           // Arus daya puncak (A)
  vocV: number;           // Tegangan rangkaian terbuka (V)
  iscA: number;           // Arus hubung singkat (A)
  efficiencyPct: number;  // Efisiensi modul (%)
  tempCoeffVoc: number;   // %/°C (contoh: -0.27)
  tempCoeffPmax: number;  // %/°C (contoh: -0.34)
  dimensionsM: {          // Dimensi fisik aktual dalam METER untuk skala 1:1 di 3D
    length: number;       // contoh: 2.278
    width: number;        // contoh: 1.134
    thickness: number;    // contoh: 0.035
  };
  weightKg: number;
  priceIdr: number;
  glbModelPath: string;
}

export interface InverterSpec {
  id: string;
  brand: string;
  model: string;
  type: SystemTopology;
  phase: 1 | 3;
  ratedAcPowerW: number;
  maxSurgePowerW: number;
  mpptCount: number;
  stringsPerMppt: number;
  maxDcVoltageV: number;       // Batas mutlak Voc dingin (misal: 500V / 1000V / 1100V)
  mpptMinVoltageV: number;     // Tegangan kerja MPPT terendah (misal: 120V / 200V)
  mpptMaxVoltageV: number;     // Tegangan kerja MPPT tertinggi (misal: 450V / 850V)
  maxInputCurrentPerMpptA: number;
  maxIscPerMpptA: number;
  efficiencyPct: number;
  batteryVoltageV?: number;    // 48V atau High-Voltage (200-500V) untuk Hybrid/Off-Grid
  dimensionsM: { width: number; height: number; depth: number };
  priceIdr: number;
  glbModelPath: string;
}

export interface SCCSpec {
  id: string;
  brand: string;
  model: string;
  type: 'MPPT' | 'PWM';
  maxChargeCurrentA: number;   // 60A, 80A, 100A
  maxPvVocV: number;           // 150V, 250V, 450V
  supportedBatteryV: number[]; // [12, 24, 48]
  efficiencyPct: number;
  priceIdr: number;
  glbModelPath: string;
}

export interface BatterySpec {
  id: string;
  brand: string;
  model: string;
  chemistry: 'LiFePO4' | 'VRLA_GEL';
  nominalVoltageV: number;     // misal: 51.2V (16S LiFePO4)
  capacityAh: number;          // misal: 100Ah
  energyWh: number;            // misal: 5120Wh
  dod: number;                 // 0.85 untuk LiFePO4, 0.50 untuk VRLA
  cycleLife: number;
  dimensionsM: { width: number; height: number; depth: number };
  priceIdr: number;
  glbModelPath: string;
}

export interface LoadApplianceItem {
  id: string;
  name: string;
  category: 'cooling' | 'lighting' | 'motor_pump' | 'electronics' | 'industrial_machinery';
  ratedWatt: number;
  surgeMultiplier: number;
  quantity: number;
  dayHours: number;            // 0 - 12 jam (06:00 - 18:00)
  nightHours: number;          // 0 - 12 jam (18:00 - 06:00)
  powerFactor: number;
}

export interface ValidationIssue {
  id: string;
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  code: 'ERR_OVERVOLTAGE' | 'ERR_OVERCURRENT' | 'ERR_INVERTER_OVERLOAD' | 'WARN_UNDERVOLTAGE' | 'WARN_CLIPPING' | 'WARN_VDROP';
  componentId: string;         // ID komponen 3D yang harus menyala merah/kuning
  title: string;
  message: string;
  recommendation: string;
}

export interface BOMItem {
  sku: string;
  category: 'PV Modules' | 'Power Electronics' | 'Energy Storage' | 'Mounting Structure' | 'Electrical BOS & Protection';
  name: string;
  specification: string;
  quantity: number;
  unit: 'pcs' | 'set' | 'batang (4.2m)' | 'meter' | 'pasang';
  unitPriceIdr: number;
  totalPriceIdr: number;
}
```

---

# BAB VI: MESIN PERHITUNGAN KELISTRIKAN IEC/SNI & MEKANIKAL MOUNTING (`CORE ENGINE`)

`AGENT-02` wajib mengimplementasikan seluruh persamaan di bawah ini di dalam `/src/engine/` sebagai *pure functions* (tanpa *side effects*) yang diuji secara otomatis menggunakan `Vitest`.

## 6.1 Modul 1: Kalkulasi Profil Beban (`/src/engine/loadCalculator.ts`)
Dari array `LoadApplianceItem[]`:
* **Energi Siang ($\text{Wh}$):**
  $$E_{\text{day}} = \sum_{i=1}^{n} (P_i \times Q_i \times t_{\text{day},i})$$
* **Energi Malam ($\text{Wh}$):**
  $$E_{\text{night}} = \sum_{i=1}^{n} (P_i \times Q_i \times t_{\text{night},i})$$
* **Total Energi Harian ($\text{Wh/hari}$):**
  $$E_{\text{total}} = E_{\text{day}} + E_{\text{night}}$$
* **Beban Puncak Sesaat ($\text{W}$):**
  $$P_{\text{peak}} = \sum_{i=1}^{n} (P_i \times Q_i)$$
* **Lonjakan Daya Maksimal ($\text{Surge W}$):**
  $$P_{\text{surge}} = P_{\text{peak}} + \max_{i} \left[ P_i \times (M_{\text{surge},i} - 1) \right]$$

## 6.2 Modul 2: Auto-Sizing Sistem PLTS (`/src/engine/systemSizer.ts`)
* **Kebutuhan Kapasitas PV ($\text{Wp}$):**
  $$\text{PV}_{\text{req}} = \frac{E_{\text{total}}}{\text{PSH} \times PR}$$
  Dengan default $\text{PSH} = 4.5\text{ jam}$ (dapat disesuaikan lokasi) dan *Performance Ratio* $PR = 0.80$.
* **Rekomendasi Jumlah Panel:**
  $$N_{\text{panel}} = \left\lceil \frac{\text{PV}_{\text{req}}}{P_{\text{max,panel}}} \right\rceil$$
* **Kapasitas Inverter Minimal ($\text{W}$):**
  $$P_{\text{inv,min}} = \max\left(P_{\text{peak}} \times 1.25,\ \frac{P_{\text{surge}}}{2.0}\right)$$
* **Kapasitas Baterai (Mode Hybrid/Off-Grid):**
  $$E_{\text{batt,req}} = \frac{E_{\text{night}} \times D_{\text{autonomy}}}{\text{DoD} \times \eta_{\text{batt}} \times \eta_{\text{inv}}}$$
  Dimana $D_{\text{autonomy}}$ default $= 1\text{ hari}$, $\eta_{\text{batt}} = 0.95$ (LiFePO4), $\eta_{\text{inv}} = 0.93$.

## 6.3 Modul 3: Validasi Keamanan Kelistrikan (`/src/engine/electricalValidator.ts`)
Untuk setiap MPPT dengan konfigurasi $N_s$ panel seri dan $N_p$ *string* paralel:
1. **Tegangan Terbuka Suhu Dingin ($V_{oc,\text{cold}}$):**
   $$V_{oc,\text{cold}} = N_s \times V_{oc,\text{STC}} \times \left[1 + \frac{\beta_{V_{oc}}}{100} \times (T_{\text{min}} - 25)\right]$$
   *Default Indonesia $T_{\text{min}} = 15^\circ\text{C}$ (dataran tinggi $5^\circ\text{C}$).*  
   Jika $V_{oc,\text{cold}} > V_{\text{max,DC Inverter}}$ $\rightarrow$ Picu `ERR_OVERVOLTAGE` (**CRITICAL**).
2. **Tegangan Kerja Suhu Panas ($V_{mp,\text{hot}}$):**
   $$T_{\text{cell}} = T_{\text{amb,max}} + \left(\frac{\text{NOCT} - 20}{800}\right) \times G$$
   $$V_{mp,\text{hot}} = N_s \times V_{mp,\text{STC}} \times \left[1 + \frac{\beta_{P_{\text{max}}}}{100} \times (T_{\text{cell}} - 25)\right]$$
   Jika $V_{mp,\text{hot}} < V_{\text{MPPT,min}}$ $\rightarrow$ Picu `WARN_UNDERVOLTAGE` (**WARNING**).
3. **Arus Hubung Singkat Total ($I_{sc,\text{total}}$):**
   $$I_{sc,\text{total}} = N_p \times I_{sc,\text{STC}} \times 1.25$$
   Jika $I_{sc,\text{total}} > I_{\text{max,Isc MPPT}}$ $\rightarrow$ Picu `ERR_OVERCURRENT` (**CRITICAL**).
4. **Rasio DC/AC (*Inverter Loading Ratio*):**
   $$\text{ILR} = \frac{N_{\text{total}} \times P_{\text{max,panel}}}{P_{\text{rated,AC Inverter}}}$$
   Jika $\text{ILR} > 1.45$ $\rightarrow$ Picu `WARN_CLIPPING` (**WARNING**).
5. **Rugi Tegangan Kabel (*Voltage Drop*):**
   $$\Delta V_{\%} = \frac{2 \times L_{\text{kabel}} \times I_{mp} \times \rho_{\text{Cu}}}{A_{\text{kabel}} \times V_{mp}} \times 100\%$$
   Dimana resistivitas tembaga $\rho_{\text{Cu}} = 0.0175\ \Omega\cdot\text{mm}^2/\text{m}$. Jika $\Delta V_{\%} > 1.5\%$ (DC) atau $> 3.0\%$ (AC) $\rightarrow$ Picu `WARN_VDROP` dan rekomendasikan penampang kabel berikutnya ($4 \rightarrow 6 \rightarrow 10 \rightarrow 16\text{ mm}^2$).

## 6.4 Modul 4: Algoritma Mekanikal Mounting & Koordinat 3D (`/src/engine/mountingGeometry.ts`)
Untuk array berukuran $R$ baris $\times$ $C$ kolom dengan lebar panel $W$, panjang panel $L$, dan celah *mid-clamp* $g = 0.020\text{ m}$:
* **Panjang Total 1 Baris Panel:**
  $$L_{\text{row}} = (C \times W) + ((C - 1) \times g)$$
* **Panjang 1 Jalur Rel Aluminium (termasuk overhang *end-clamp* $0.05\text{ m}$ kiri & kanan):**
  $$L_{\text{rail}} = L_{\text{row}} + 0.10\text{ m}$$
* **Jumlah Batang Rel Standar ($4.2\text{ m}$/batang):**
  $$N_{\text{rail\_bars}} = \left\lceil \frac{2 \times R \times L_{\text{rail}}}{4.2} \right\rceil$$
* **Posisi Koordinat Lokal Setiap L-Feet pada Jalur Rel:**
  Jarak antar L-Feet maksimal $S_{\text{max}} = 1.20\text{ m}$. Jumlah titik L-Feet per jalur rel adalah:
  $$K = \left\lceil \frac{L_{\text{rail}} - 0.20}{1.20} \right\rceil + 1$$
  Koordinat $x_k$ (relatif terhadap pusat baris) untuk setiap L-Feet $k \in \{0, 1, \dots, K-1\}$:
  $$x_k = -\frac{L_{\text{rail}} - 0.20}{2} + k \times \left(\frac{L_{\text{rail}} - 0.20}{K - 1}\right)$$
* **Total Komponen Mekanikal untuk BOM:**
  * L-Feet / Roof Hook / Seam Clamp: $2 \times R \times K$ pcs
  * End Clamp: $4 \times R$ pcs
  * Mid Clamp: $2 \times R \times (C - 1)$ pcs
  * Rail Splice Connector: $\max(0,\ N_{\text{rail\_bars}} - (2 \times R))$ pcs
  * Grounding Lug: $2 \times R$ pcs
  * Konektor MC4 (Male+Female): $(N_{\text{string}} \times 2) + 2$ pasang (termasuk cadangan)

## 6.5 Modul 5: Simulasi Produksi Daya 24 Jam (`/src/engine/solarIrradiance.ts`)
Menghitung posisi matahari (*Elevation* $\alpha$ dan *Azimuth* $\gamma$) pada jam $t \in [0, 23]$ untuk koordinat lintang $\phi$ (default $-6.2^\circ$ Indonesia):
* Iradiasi permukaan miring (*Plane of Array* $G_{\text{POA}}$) mempertimbangkan sudut kemiringan atap $\beta$, orientasi atap, dan faktor bayangan dinamis $f_{\text{shade}} \in [0, 1]$ dari hasil *raycasting* 3D:
  $$P_{\text{PV}}(t) = N_{\text{total}} \times P_{\text{max,panel}} \times \left(\frac{G_{\text{POA}}(t)}{1000}\right) \times \left[1 + \frac{\beta_{P_{\text{max}}}}{100}(T_{\text{cell}}(t) - 25)\right] \times (1 - f_{\text{shade}}(t)) \times \eta_{\text{inv}}$$

---

# BAB VII: PROTOKOL RISET ASET 3D, HIERARKI NODE & SKRIP GENERATOR BLENDER PYTHON

`AGENT-01` bertanggung jawab memastikan setiap model `.glb` di `/public/models/` memiliki **detail mekanikal nyata** (bukan kotak polos) dan **hierarki node bernama** agar `AGENT-03` dapat menggerakkan komponennya secara terpisah saat mode bongkar-pasang.

## 7.1 Daftar Wajib Aset `.glb` & Hierarki Node Internal

1. **`/public/models/pv/pv_panel_550wp.glb`**
   * `Root_PV` $\rightarrow$ `Anodized_Aluminum_Frame`, `HalfCut_Solar_Cells` (dengan PBR metallic busbars), `Tempered_Glass_Layer`, `Backsheet_White`, `Rear_Junction_Box`, `Cable_MC4_Pos`, `Cable_MC4_Neg`.
2. **`/public/models/mounting/l_feet_assembly.glb`**
   * `Root_LFeet` $\rightarrow$ `L_Bracket_Aluminum`, `EPDM_Waterproof_Pad`, `Hex_Lag_Bolt_M8`, `Sliding_T_Bolt`, `Flange_Nut`.
3. **`/public/models/mounting/clamps_assembly.glb`**
   * `Mid_Clamp_Body`, `Mid_Clamp_Allen_Bolt`, `End_Clamp_Body`, `End_Clamp_Allen_Bolt`, `Aluminum_Rail_40x40_Profile`.
4. **`/public/models/bos/hybrid_inverter_5kw.glb`** *(Mendukung Full Exploded View)*
   * `Root_Inverter` $\rightarrow$ `DieCast_Chassis`, `Rear_Heatsink_Fins`, `Front_Cover_Plate` *(dapat melayang maju)*, `LCD_Screen_Glass`, `Internal_Main_PCB`, `Internal_Toroidal_Inductors`, `Internal_Capacitor_Bank`, `Internal_MPPT_Module`, `Cooling_Fans_Dual`, `Bottom_Ports_MC4_PV1`, `Bottom_Ports_MC4_PV2`, `Bottom_Port_Battery`, `Bottom_Port_AC_Out`.
5. **`/public/models/bos/dc_combiner_box.glb`** *(Mendukung Full Exploded View)*
   * `Root_Combiner` $\rightarrow$ `IP65_Enclosure_Box`, `Transparent_Door_Hinged` *(dapat berputar membuka $110^\circ$)*, `DIN_Rail_35mm`, `DC_Fuse_Holders_1000V`, `DC_SPD_Type2_Red`, `DC_MCB_2P_63A`, `Internal_Wiring_Harness`, `Cable_Glands_PG11`.
6. **`/public/models/bos/battery_lifepo4_5kwh.glb`**
   * `Root_Battery` $\rightarrow$ `Rackmount_Case_3U`, `Top_Lid_Removable`, `Prismatic_Cells_16S` (16 sel biru prismatik dengan busbar tembaga!), `BMS_Smart_Board`, `Front_Breaker_125A`, `Front_SOC_LEDs`, `Terminal_Pos_Red`, `Terminal_Neg_Black`.

## 7.2 Referensi Skrip Generator Blender Python (`scripts/generate_assets.py`)
Apabila `AGENT-01` tidak menemukan aset `.glb` berlisensi terbuka yang sesuai standar hierarki di atas, `AGENT-01` wajib mengeksekusi skrip Blender headless (`blender --background --python scripts/generate_assets.py`) untuk membuat model CAD presisi. Berikut templat acuan untuk **L-Feet Assembly** dan **Hybrid Inverter Explodable**:

```python
# scripts/generate_l_feet.py (Referensi untuk AGENT-01)
import bpy, math

def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def create_pbr_material(name, base_color, metallic, roughness):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    return mat

def build_l_feet_assembly(output_path):
    clear_scene()
    root = bpy.data.objects.new("Root_LFeet", None)
    bpy.context.collection.objects.link(root)

    mat_alu = create_pbr_material("Anodized_Aluminum", (0.78, 0.80, 0.82), 0.92, 0.28)
    mat_epdm = create_pbr_material("EPDM_Rubber", (0.04, 0.04, 0.045), 0.0, 0.85)
    mat_steel = create_pbr_material("Stainless_304", (0.85, 0.85, 0.87), 0.98, 0.18)

    # 1. EPDM Rubber Waterproof Pad (40mm x 50mm x 4mm)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.002))
    epdm = bpy.context.active_object
    epdm.name = "EPDM_Waterproof_Pad"
    epdm.scale = (0.040, 0.050, 0.004)
    epdm.data.materials.append(mat_epdm)
    epdm.parent = root

    # 2. L-Bracket Base & Vertical Arm (Thickness 6mm, Height 80mm)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.007))
    base = bpy.context.active_object
    base.name = "L_Bracket_Base"
    base.scale = (0.040, 0.050, 0.006)
    base.data.materials.append(mat_alu)
    base.parent = root

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -0.022, 0.044))
    arm = bpy.context.active_object
    arm.name = "L_Bracket_Vertical_Arm"
    arm.scale = (0.040, 0.006, 0.080)
    arm.data.materials.append(mat_alu)
    arm.parent = root

    # 3. Hex Lag Bolt M8
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.007, depth=0.006, location=(0, 0.006, 0.013))
    bolt_head = bpy.context.active_object
    bolt_head.name = "Hex_Lag_Bolt_M8"
    bolt_head.data.materials.append(mat_steel)
    bolt_head.parent = root

    # Export ke GLB dengan kompresi Draco
    bpy.ops.export_scene.gltf(
        filepath=output_path,
        export_format='GLB',
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6
    )

if __name__ == "__main__":
    build_l_feet_assembly("public/models/mounting/l_feet_assembly.glb")
```

Setelah seluruh file `.glb` terbentuk, jalankan optimasi CLI:
```bash
npx gltf-transform optimize input.glb output.glb --compress draco --texture-compress webp --texture-size 1024
```

---

# BAB VIII: ARSITEKTUR 3D CAD SCENE, BONGKAR-PASANG (EXPLODED VIEW) & GLSL SHADER

`AGENT-03` wajib membangun komponen 3D modular di `/src/components/canvas/` dengan standar kualitas grafis dan interaktivitas berikut:

## 8.1 Pencahayaan Realistis (Photorealistic PBR Setup)
```tsx
// Standar Lighting Rig di SolarCanvas.tsx
<Environment preset="city" environmentIntensity={0.65} />
<Sky sunPosition={sunVector} turbidity={6} rayleigh={1.5} mieCoefficient={0.005} />
<directionalLight
  position={sunVector}
  intensity={sunIntensity}
  castShadow
  shadow-mapSize={[shadowRes, shadowRes]}
  shadow-bias={-0.0004}
  shadow-camera-left={-25}
  shadow-camera-right={25}
  shadow-camera-top={25}
  shadow-camera-bottom={-25}
/>
<ContactShadows position={[0, 0.01, 0]} opacity={0.45} scale={40} blur={1.8} far={12} />
```

## 8.2 Mekanika Bongkar-Pasang Interaktif (`ExplodedViewController.tsx`)
Setiap objek kompleks (Inverter, Combiner Box, Baterai LiFePO4, L-Feet) mendukung properti `explodedFactor` ($0.0 =$ terpasang utuh, $1.0 =$ terbuka penuh).
* Pada *Inverter*: saat `explodedFactor` menuju `1.0`, `Front_Cover_Plate` bergeser $+0.35\text{ m}$ pada sumbu Z lokal, `Internal_MPPT_Module` bergeser $+0.12\text{ m}$, dan `LCD_Screen_Glass` memunculkan `<Html>` *annotation pin* interaktif.
* Pada *DC Combiner Box*: pintu transparan `Transparent_Door_Hinged` berotasi halus pada engsel sumbu Y dari $0^\circ$ ke $-110^\circ$, memungkinkan pengguna mengklik langsung **MCB DC** untuk menyalakan/mematikan aliran daya (*Breaker Toggle*) secara visual!
* Pada *Baterai LiFePO4*: penutup atas `Top_Lid_Removable` terangkat $+0.25\text{ m}$, memperlihatkan 16 sel prismatik dan papan BMS lengkap dengan suhu serta tegangan tiap sel.

## 8.3 Kabel 3D Prosedural & Custom GLSL Shader Aliran Listrik (`PowerCableFlow.tsx`)
Kabel DC dan AC di-render menggunakan `THREE.CatmullRomCurve3` dari koordinat *socket* `Terminal_Block` ke *socket* tujuan, lalu dibungkus `TubeGeometry` dengan *custom GLSL Shader* berikut agar aliran daya terlihat hidup, tajam, dan bereaksi terhadap besarnya Watt:

```glsl
// Fragment Shader Aliran Daya (PowerFlowMaterial.ts)
uniform float uTime;
uniform float uPowerNormalized; // 0.0 (mati) s/d 1.0 (daya penuh)
uniform vec3 uBaseColor;        // Warna isolasi kabel (Merah/Hitam/Biru)
uniform vec3 uPulseColor;       // Warna aliran listrik (Amber/Cyan/Emerald)
uniform float uIsError;         // 1.0 jika terjadi ERR_OVERVOLTAGE / ERR_OVERCURRENT

varying vec2 vUv;

void main() {
  // Kecepatan aliran proporsional dengan daya yang mengalir
  float speed = mix(0.0, 3.5, uPowerNormalized);
  float wave = fract(vUv.x * 12.0 - uTime * speed);
  float pulse = smoothstep(0.0, 0.15, wave) * smoothstep(0.35, 0.15, wave);

  vec3 color = mix(uBaseColor, uPulseColor * 1.8, pulse * step(0.01, uPowerNormalized));

  // Mode Darurat: Berkedip Merah Terang jika ada error kelistrikan
  if (uIsError > 0.5) {
    float blink = 0.5 + 0.5 * sin(uTime * 12.0);
    color = mix(vec3(0.4, 0.0, 0.0), vec3(1.0, 0.1, 0.1) * 2.2, blink);
  }

  gl_FragColor = vec4(color, 1.0);
}
```

## 8.4 Filter Lapisan Konstruksi (*Construction Layer Toggle*)
Pengguna dapat mencentang/menghilangkan visibilitas 6 lapisan secara instan:
1. `layer_environment` (Bangunan, Atap, Pohon, Lahan)
2. `layer_anchoring` (L-Feet, Roof Hook, Seam Clamp, Baut)
3. `layer_rails` (Mounting Rail Aluminium, Mid-Clamp, End-Clamp)
4. `layer_pv_modules` (Modul Panel Surya)
5. `layer_wiring` (Kabel DC Merah/Hitam, Kabel AC, Conduit/Tray)
6. `layer_bos_equipment` (Inverter, MPPT SCC, DC Combiner Box, Baterai, MDP)

---

# BAB IX: MANAJEMEN STATE GLOBAL (`ZUSTAND`) & SINKRONISASI REAL-TIME

`AGENT-05` wajib membangun *store* terpusat di `/src/store/useSolarStore.ts` yang menjamin setiap perubahan pada UI atau 3D langsung memperbarui seluruh kalkulasi kelistrikan, daftar belanja (BOM), dan tampilan 3D dalam $< 16\text{ ms}$.

```typescript
// Struktur State Utama di /src/store/useSolarStore.ts
interface SolarSimulatorState {
  // 1. Skenario & Lingkungan
  scenarioId: ScenarioId;
  topology: SystemTopology;
  roofType: RoofType;
  roofTiltDeg: number;
  roofAzimuthDeg: number;
  locationPsh: number;         // default: 4.5
  timeOfDayHours: number;      // 6.0 - 18.0
  shadingFactor: number;       // 0.0 - 1.0 (diupdate otomatis oleh 3D Raycaster)

  // 2. Beban Listrik
  loadInputMode: 'QUICK' | 'CUSTOM_APPLIANCES';
  quickDailyKwh: number;
  quickPeakWatt: number;
  appliances: LoadApplianceItem[];

  // 3. Konfigurasi Perangkat Terpilih
  selectedPvId: string;
  selectedInverterId: string;
  selectedSccId: string | null;
  selectedBatteryId: string | null;
  batteryUnitCount: number;
  arrayRows: number;
  arrayCols: number;
  stringsInParallel: number;
  dcCableSizeMm2: 4 | 6 | 10;
  dcCableLengthM: number;

  // 4. Interaksi 3D & HUD
  activeTool: 'ORBIT' | 'EXPLODE' | 'WIRING' | 'MEASURE';
  selectedComponent3D: string | null;
  explodedTargets: Record<string, boolean>; // misal: { inverter_1: true, combiner_1: true }
  breakersClosed: Record<string, boolean>;  // simulasi on/off MCB secara interaktif!
  visibleLayers: Record<string, boolean>;

  // 5. Hasil Kalkulasi Otomatis (Derived / Recomputed)
  electricalSummary: ElectricalSummaryResult;
  validationIssues: ValidationIssue[];
  bomItems: BOMItem[];
  hourlyProfile24h: HourlySimPoint[];

  // Actions
  setScenario: (id: ScenarioId) => void;
  addAppliance: (item: LoadApplianceItem) => void;
  toggleExplode: (componentId: string) => void;
  toggleBreaker: (breakerId: string) => void;
  recalculateAll: () => void;
}
```

---

# BAB X: GENERATOR LAPORAN EXCEL MULTI-SHEET (`BILL OF MATERIALS` & `RAB`)

`AGENT-05` mengimplementasikan `/src/utils/excelExporter.ts` menggunakan `xlsx` (SheetJS). Saat tombol **"Export RAB & Desain (.xlsx)"** diklik, browser langsung mengunduh file `Desain_PLTS_[Skenario]_[Tanggal].xlsx` berisi **5 Worksheet Terstruktur**:

1. **Sheet `01_Ringkasan_Desain`**:
   * Informasi Skenario, Topologi (On-Grid/Hybrid/Off-Grid), Kapasitas Terpasang (`kWp`), Jumlah Panel, Kapasitas Inverter (`kW`), Kapasitas Baterai (`kWh`), Estimasi Produksi Harian (`kWh/hari`) & Bulanan (`kWh/bulan`), Rasio DC/AC (`ILR`), serta Status Audit Keamanan (`LOLOS` / `PERLU PERBAIKAN`).
2. **Sheet `02_Rincian_Beban_Listrik`**:
   * Daftar lengkap peralatan kustom (Nama Alat, Kategori, Daya W, Surge Multiplier, Qty, Jam Siang, Jam Malam, Energi Siang Wh, Energi Malam Wh, Total Wh/hari) lengkap dengan **rumus Excel aktif** (`=C2*E2*F2`, `=SUM(...)`).
3. **Sheet `03_Bill_of_Materials_RAB`**:
   * Daftar belanja menyeluruh yang **100% sinkron dengan objek 3D terpasang**, dikelompokkan rapi:
     * *Modul Surya (PV)*
     * *Inverter, MPPT/SCC & Baterai*
     * *Sistem Mounting* (L-Feet / Roof Hook / Seam Clamp, Aluminium Rail 4.2m, Rail Splice, Mid Clamp, End Clamp, Grounding Lug)
     * *Electrical BOS & Proteksi* (Kabel PV1-F Merah & Hitam per meter, Konektor MC4, DC Combiner Box IP65, DC Fuse + Holder, DC SPD Type 2, MCB DC, MCB/MCCB AC, Kabel AC NYY/NYAF)
   * Dilengkapi kolom `Qty`, `Satuan`, `Estimasi Harga Satuan (Rp)`, dan `Subtotal (Rp)` dengan rumus Excel `=E2*G2` serta `GRAND TOTAL` di baris akhir.
4. **Sheet `04_Konfigurasi_Wiring_MPPT`**:
   * Detail jumlah *string* seri & paralel per MPPT, tegangan $V_{oc,\text{cold}}$, $V_{mp,\text{hot}}$, arus $I_{sc}$, ukuran penampang kabel DC/AC, panjang kabel, dan hasil uji *voltage drop* ($\Delta V\%$).
5. **Sheet `05_Simulasi_24_Jam`**:
   * Tabel per jam (`00:00` sampai `23:00`) menampilkan Iradiasi ($\text{W/m}^2$), Produksi PV ($\text{W}$), Beban Terpakai ($\text{W}$), Pengisian/Pengosongan Baterai ($\text{W}$), SoC Baterai ($\%$), dan Ekspor/Impor Grid PLN ($\text{W}$).

---

# BAB XI: OPTIMASI PERFORMA WEBGL, ADAPTASI MULTI-PERANGKAT & QA VERIFICATION

`AGENT-06` wajib memverifikasi seluruh standar performa dan keandalan berikut sebelum menyatakan proyek selesai:

## 11.1 Teknik Optimasi WebGL Wajib
1. **Instanced Rendering (`<Instances>` / `THREE.InstancedMesh`):**
   * Seluruh `PV_Panel`, `L_Feet`, `Mid_Clamp`, `End_Clamp`, dan `Ground_Pile` **WAJIB** dirender menggunakan `InstancedMesh`. Pada skenario `SCEN_UTILITY` (1.000+ panel), total *WebGL Draw Calls* harus tetap **$< 80$ draw calls**.
2. **Level of Detail (`<Detailed>`):**
   * Detail baut hex, karet EPDM, dan konektor MC4 hanya dirender penuh saat kamera berjarak $< 6\text{ meter}$. Pada jarak jauh ($> 25\text{ meter}$), otomatis beralih ke *mesh* ringan.
3. **Pembersihan Memori GPU (`Dispose Hygiene`):**
   * Saat pengguna berpindah dari skenario Rumah ke Industri/Pembangkit, seluruh geometri dan tekstur skenario lama wajib di-`dispose()` agar tab browser tidak mengalami *WebGL Context Lost*.

## 11.2 Matrix Pengujian QA (`Definition of Done`)
| No | Jenis Pengujian | Kriteria Lulus (Pass Criteria) |
| :--- | :--- | :--- |
| 1 | **Unit Test Kelistrikan (`vitest`)** | 100% lulus pada 15 kasus uji: Rumah 2.2 kWp, Kantor 30 kWp, Pabrik 250 kWp, Pembangkit 1 MWp, dan uji pemicu `ERR_OVERVOLTAGE` / `ERR_OVERCURRENT`. |
| 2 | **Sinkronisasi 3D $\leftrightarrow$ BOM Excel** | Mengubah susunan panel dari $2 \times 5$ menjadi $3 \times 6$ langsung memperbarui jumlah L-feet, rel, clamp di 3D dan di file `.xlsx` secara identik. |
| 3 | **Uji Bongkar-Pasang (Exploded View)** | Membuka casing Inverter, pintu DC Combiner Box, dan penutup Baterai berjalan mulus tanpa *mesh clipping*, serta klik MCB DC benar-benar memutus aliran daya di shader kabel dan telemetri. |
| 4 | **Uji Performa Multi-Perangkat** | FPS $\ge 55$ pada Desktop/Laptop dan $\ge 30$ pada simulasi viewport Mobile/Tablet (termasuk skenario Industri & Pembangkit). |
| 5 | **Uji Production Build** | `npm run typecheck && npm run test && npm run build` selesai dengan **0 Error** dan siap di-*deploy* langsung ke **Vercel / Netlify**. |

---

# BAB XII: MASTER INITIALIZATION PROMPT UNTUK HEADMASTER AI AGENT

Salin seluruh teks di bawah ini dan berikan kepada **Headmaster AI Agent** milikmu bersamaan dengan file `MASTER_SOLAR_3D_PLAYBOOK.md` ini:

> **"Kamu adalah Headmaster AI Agent (Chief Systems Architect & Multi-Agent Orchestrator). Tugasmu adalah membangun aplikasi web 3D Modular Solar PV Design & Simulation System secara utuh sesuai seluruh spesifikasi di dalam buku `MASTER_SOLAR_3D_PLAYBOOK.md` hingga siap di-deploy ke Vercel/Netlify.**
>
> **ATURAN EKSEKUSI WAJIB (IKUTI SECARA BERURUTAN):**
>
> **1. BACA & AUDIT SELURUH BUKU (FASE 0 — SKILL DISCOVERY):**
> * Baca seluruh isi `MASTER_SOLAR_3D_PLAYBOOK.md` dari Bab I hingga Bab XI terlebih dahulu sebelum menulis satu baris kode pun.
> * Berdasarkan kebutuhan buku ini, **cari terlebih dahulu seluruh skill, rule, dan referensi terbaik di GitHub / agent skill registry / dokumentasi resmi** untuk: (a) React Three Fiber & WebGL PBR/InstancedMesh Optimization, (b) 3D Animation & Camera Choreography, (c) Blender Python Procedural CAD Asset Generation, (d) High-Taste Industrial CAD UI/UX & Framer Motion, (e) Cross-Device Responsive WebGL, dan (f) Solar PV IEC Engineering & SheetJS Excel Export.
> * Pasang skill-skill tersebut ke lingkungan kerjamu dan catat hasilnya di `docs/SKILL_AUDIT_REPORT.md`.
>
> **2. INISIALISASI REPOSITORY & SPAWN SUB-AGENTS:**
> * Inisialisasi proyek Vite + React + TypeScript + Tailwind CSS + Shadcn UI + Three.js (`@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`, `camera-controls`, `framer-motion`, `zustand`, `recharts`, `xlsx`, `vitest`).
> * Buat kontrak tipe data bersama `/src/types/solar.ts` sesuai Bab V.
> * Bentuk dan delegasikan tugas ke 6 Sub-Agent (`AGENT-01` s/d `AGENT-06`) sesuai Dependency Graph di Bab II, lengkap dengan skill yang telah kamu pasang untuk masing-masing agen.
>
> **3. EKSEKUSI BERTAHAP DENGAN STANDAR TINGGI:**
> * Pastikan visual 3D menggunakan aset `.glb` berdetail tinggi dengan hierarki node lengkap agar setiap komponen (L-Feet, Rel, Clamp, PV, Inverter, Combiner Box, Baterai) benar-benar bisa dibongkar-pasang (*exploded view*) dan diinspeksi.
> * Pastikan UI memiliki *taste* kelas industri (Bab III), animasi halus (*smooth damped transitions*), dan berjalan lancar di Desktop, Laptop, Tablet, maupun Mobile.
> * Pastikan seluruh rumus kelistrikan IEC/SNI (Bab VI) dan ekspor Excel 5-sheet dengan rumus aktif (Bab X) terverifikasi 100%.
>
> **Mulai sekarang dengan Fase 0: Lakukan audit buku ini, cari & pasang seluruh skill yang dibutuhkan, lalu laporkan daftar skill yang telah dipasang beserta rencana delegasi sub-agent sebelum memulai Fase 1."**