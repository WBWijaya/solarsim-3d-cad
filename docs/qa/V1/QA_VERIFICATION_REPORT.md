# Laporan Verifikasi QA & Audit Performa WebGL (Fase 4)

- **Proyek:** SolarSim 3D CAD (`02_SolarSim_WebApp`)
- **Auditor:** Uji (AGENT-06 - WebGL QA & Performance Auditor)
- **Tanggal Audit:** 11 Desember 2026
- **Target Build:** Production Preview (`npx vite preview --port 4175`)
- **Status Akhir:** **LULUS PENUH (READY FOR DEPLOYMENT - VERCEL / NETLIFY)**

---

## 1. Ringkasan Verifikasi Build, Test & Kebersihan Kode

| Pemeriksaan | Perintah / Lingkup | Hasil | Catatan |
| :--- | :--- | :---: | :--- |
| TypeScript Check | `npm run typecheck` (`tsc --noEmit`) | **LULUS (0 error)** | Dijalankan ulang setelah perbaikan QA |
| Unit & Integrasi Test | `npm run test` (`vitest run`) | **LULUS (27/27 tes)** | `engine.test.ts` (18/18) + `storeAndExcel.test.ts` (9/9) dalam 480ms |
| Production Build | `npm run build` (`tsc --noEmit && vite build`) | **LULUS (0 error)** | 2.960 modul terkompilasi dalam 5.76s, chunking optimal (`three`, `charts`, `excel`, `motion`, `SolarCanvas`) |
| Audit Em Dash (U+2014) | Pemindaian seluruh file `src/` | **LULUS (0 temuan)** | Seluruh teks UI, komentar, dan laporan menggunakan tanda hubung standar (`-`) |
| Console & Page Error | Audit browser nyata seluruh 5 skenario & fitur | **LULUS (0 error)** | 0 `console.error`, 0 `pageerror`, 0 `unhandledrejection` |

---

## 2. Audit Performa WebGL & Uji Beban 5 Skenario

Diukur langsung pada browser nyata (Desktop `1440x900`) melalui telemetri `window.__SOLARSIM_PERF__` setelah optimasi draw calls:

| Skenario | Kapasitas | Draw Calls (Sebelum) | Draw Calls (Sesudah) | Target | Triangles | FPS Stabil | Status |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `SCEN_HOUSE` (Rumah) | 4.40 kWp | 204 | **90** | Optimal | 5,506 | **60 FPS** | LULUS |
| `SCEN_CLUSTER` (Perumahan) | 26.40 kWp | 214 | **95** | Optimal | 8,132 | **60 FPS** | LULUS |
| `SCEN_OFFICE` (Kantor) | 32.48 kWp | 156 | **70** | Optimal | 7,826 | **60 FPS** | LULUS |
| `SCEN_INDUSTRY` (Industri) | 111.36 kWp | 151 | **69** | Optimal | 18,182 | **60 FPS** | LULUS |
| `SCEN_UTILITY` (Pembangkit) | 585.00 kWp (900 panel) | 156 (GAGAL) | **72** | **`< 80`** | 72,802 | **60 FPS** | **LULUS** |

---

## 3. Audit Fitur Interaktif & Konsistensi 3D <-> Excel

| Fitur yang Diuji | Hasil Verifikasi | Bukti Nyata |
| :--- | :---: | :--- |
| **Exploded View (Bongkar Semua + Ruang BOS)** | **LULUS** | Cover depan Inverter (+0.35m), modul MPPT internal, pintu transparan DC Combiner (-110 deg), dan tutup atas Baterai LiFePO4 (16 sel prismatik) terbuka mulus dengan label 3D ringkas di belakang HUD |
| **Inspektor Edukasi (19 Komponen)** | **LULUS** | Quick-selector 19 komponen lengkap menampilkan Peran Utama, Spesifikasi Kunci, Cara Kerja, Tips Pemasangan Lapangan, Peringatan Bahaya & K3, serta Standar IEC/SNI |
| **Toggle MCB DC Utama (Sinkron 3D)** | **LULUS** | Saat `Saklar MCB DC Utama` diubah ke OFF, status langsung berubah menjadi `Terputus: Produksi PV = 0 W (aman untuk servis)`, label 3D menampilkan `MCB DC: OFF`, dan profil 24 jam PV turun ke 0 W |
| **Custom Load Builder** | **LULUS** | Penambahan alat baru `"Mesin Kopi QA"` (350 W, 4 jam siang + 2 jam malam) memperbarui daftar aktif (7 -> 8), `E_total` (21.96 -> 24.06 kWh/hari), `P_peak` (2.90 -> 3.25 kW), dan `P_surge` (4.10 -> 4.45 kW) secara instan |
| **Export RAB (.xlsx)** | **LULUS** | Tombol **Export RAB (.xlsx)** mengunduh file `Desain_PLTS_Rumah_Tinggal_2026-12-11.xlsx` (49,903 bytes) tanpa error, terverifikasi 5-sheet dengan rumus aktif pada Vitest |

---

## 4. Audit Tampilan Responsif (Desktop, Tablet, Mobile)

| Viewport | Resolusi | Hasil | Catatan Tata Letak |
| :--- | :---: | :---: | :--- |
| **Desktop** | `1440 x 900` | **LULUS** | TopBar 1 baris penuh, drawer kiri & kanan sejajar rapi tanpa overlap, >=75% viewport 3D lega saat 1 drawer terbuka |
| **Tablet** | `768 x 1024` | **LULUS** | Mutual-exclusion drawer aktif (<1024px) menjaga >50% viewport 3D terbuka; offset atas drawer (`top-[106px]`) tidak tertutup TopBar 2 baris; BottomToolbar ringkas tanpa terpotong |
| **Mobile** | `375 x 812` | **LULUS** | TopBar kompak dengan scroll horizontal pemilih skenario, Inspektor tampil sebagai Bottom Sheet dengan tombol `Perluas`, viewport 3D bersih di bagian tengah |

---

## 5. Temuan Audit & Perbaikan Langsung yang Diterapkan

Selama audit browser nyata ditemukan 4 masalah yang telah diperbaiki langsung dan diverifikasi ulang:

1. **Draw Calls `SCEN_UTILITY` 156 (Melebihi Batas `< 80`) & FPS Rendah:**
   - **Akar Masalah:** Properti `transmission={0.35}` pada pintu kaca `DCCombinerBox3D.tsx` memicu extra full-scene transmission render pass di Three.js setiap frame (menggandakan seluruh draw calls), serta komponen internal Inverter dan Baterai tetap dirender saat casing tertutup.
   - **Perbaikan:** Menghapus `transmission` (diganti kaca transparan PBR `clearcoat={1}` tanpa extra render pass) di `src/components/canvas/components3d/DCCombinerBox3D.tsx`, serta membungkus komponen internal tertutup dengan `<group visible={isExploded}>` di `HybridInverter3D.tsx` dan `BatteryLiFePO43D.tsx`.
   - **Dampak:** Draw calls `SCEN_UTILITY` turun dari **156 -> 72 (`< 80`)** dan FPS naik dari **10 -> 60 FPS**.
2. **Label 3D `<Html>` Exploded View Terlalu Besar & Menutupi Panel HUD:**
   - **Akar Masalah:** `distanceFactor={7}` / `distanceFactor={8}` membesar secara berlebihan saat kamera zoom ke `Ruang BOS`, dan default `zIndexRange` drei lebih tinggi dari `z-20` HUD.
   - **Perbaikan:** Menghapus `distanceFactor` agar ukuran badge stabil 10px dan menambahkan `zIndexRange={[10, 0]}` di `DCCombinerBox3D.tsx`, `HybridInverter3D.tsx`, dan `BatteryLiFePO43D.tsx`, serta menaikkan drawer HUD ke `z-30`.
3. **Overlap TopBar & Pemotongan BottomToolbar pada Tablet (`768px`):**
   - **Perbaikan:** Menambahkan mutual-exclusion drawer di `src/App.tsx` untuk layar `< 1024px`, menyesuaikan posisi atas drawer `sm:top-[106px] lg:top-[66px]` di `LeftConfigDrawer.tsx` & `RightInspectorDrawer.tsx`, serta menggunakan label singkat preset kamera hingga breakpoint `lg` di `BottomToolbar.tsx`.
4. **Ikon `+` Ganda pada Tombol Tambah Alat Sendiri:**
   - **Perbaikan:** Menghapus karakter `+ ` redundan di `LeftConfigDrawer.tsx` karena sudah didahului ikon `<Plus />`.

---

## 6. Daftar Screenshot Bukti Verifikasi

Seluruh bukti tersimpan di `C:\Users\W.B Wijaya\OpenBot\Shared\SimulationHub\03_QA_dan_Verifikasi\`:

1. `01_desktop_house_iso.png` - Desktop `1440x900`, skenario `SCEN_HOUSE` (Isometrik, 4.40 kWp, status `LOLOS`).
2. `02_desktop_exploded_bos.png` - Desktop `1440x900`, `Exploded View` (`Bongkar Semua`) dengan label 3D rapi di belakang HUD dan panel Breaker interaktif.
3. `03_desktop_utility_1mwp.png` - Desktop `1440x900`, skenario `SCEN_UTILITY` (585.00 kWp, 900 panel InstancedMesh, 72 draw calls, 60 FPS).
4. `04_tablet_768.png` - Tablet `768x1024`, tata letak 1 drawer aktif, TopBar & BottomToolbar bebas overlap/terpotong.
5. `05_mobile_375.png` - Mobile `375x812`, TopBar kompak dan Bottom Sheet Inspektor dengan viewport 3D bersih.
