# Laporan Verifikasi QA & Audit Visual Overhaul V2

- **Proyek:** SolarSim 3D CAD V2 (`02_SolarSim_WebApp`)
- **Auditor:** Uji (AGENT-06 - WebGL QA & Performance Auditor)
- **Tanggal Audit:** 11 Desember 2026
- **Target Build:** Production Preview V2 (`npx vite preview --port 4176`)
- **Status Akhir:** **LULUS PENUH (READY FOR DEPLOYMENT - VERCEL / NETLIFY)**

---

## 1. Verifikasi Build, Test & Kebersihan Kode

| Pemeriksaan | Perintah / Lingkup | Hasil | Catatan |
| :--- | :--- | :---: | :--- |
| TypeScript Check | `npm run typecheck` (`tsc --noEmit`) | **LULUS (0 error)** | Dijalankan ulang pasca-perbaikan minor V2 |
| Unit & Integrasi Test | `npm run test` (`vitest run`) | **LULUS (32/32 tes)** | `engine.test.ts` (18/18) + `storeAndExcel.test.ts` (14/14) dalam 559ms |
| Production Build | `npm run build` (`tsc --noEmit && vite build`) | **LULUS (0 error)** | 2.962 modul terkompilasi dalam 5.18s, bundle terpecah rapi (`three`, `charts`, `excel`, `motion`, `SolarCanvas`) |
| Audit Em Dash (`U+2014`) | Pemindaian seluruh `src/` + `index.html` | **LULUS (0 temuan)** | Seluruh UI, komentar kode, dan dokumentasi memakai tanda hubung standar (`-`) |
| Console & Page Error | Audit browser nyata seluruh alur V2 | **LULUS (0 error)** | 0 `console.error`, 0 `pageerror`, 0 `unhandledrejection` |

---

## 2. Audit Guided Planning Wizard & Tema Studio Monokrom Light/Dark

| Fitur yang Diuji | Hasil | Bukti Verifikasi |
| :--- | :---: | :--- |
| **Muncul Otomatis (`!hasCompletedWizard`)** | **LULUS** | Modal Guided Wizard 3 langkah muncul bersih di atas viewport 3D ter-blur lembut dalam Light Mode default (`#F8F8F7` / `#F4F4F2`) |
| **Alur Langkah 1 -> 2 -> 3 -> Buka Studio 3D CAD** | **LULUS** | Langkah 1 (5 skenario + 3 tujuan), Langkah 2 (estimasi cepat/peralatan + rekomendasi live PV/Inverter/Baterai), Langkah 3 (`Terapkan Auto-Sizing IEC` + pratinjau audit + `Buka di Studio 3D CAD`) bekerja mulus |
| **Pintasan & Panduan Ulang** | **LULUS** | Tautan `Langsung ke Studio 3D ->` dan tombol `Panduan Ulang` di TopBar membuka dan menutup wizard kapan saja tanpa error |
| **Toggle Light / Dark Mode** | **LULUS** | Transisi instan pada `<html>` class `dark`, panel monokrom `.cad-panel`, grafik Recharts, latar 3D CAD (`#F4F4F2` <-> `#111113`), serta Grid Teknikal CAD + Kompas `U/S/T/B` |

---

## 3. Audit Fisika 3D V2, 5 Bangunan Detail & Performa WebGL

Diukur langsung pada browser nyata (`1440x900`) melalui `window.__SOLARSIM_PERF__`:

| Skenario | Kapasitas | Fisika & Detail Arsitektural V2 | Draw Calls | Target | Triangles | FPS | Status |
| :--- | :---: | :--- | :---: | :---: | :---: | :---: | :---: |
| `SCEN_HOUSE` (Rumah) | 4.40 kWp | Rumah tropis 2 lantai, carport bilah kayu, balkon, kusen aluminium, atap spandek statis `22 deg` + tilt bracket PV independen (`0-30 deg`), dinding BOS + pohon peneduh | **108** | Optimal | 6,174 | **60 FPS** | **LULUS** |
| `SCEN_CLUSTER` (Perumahan) | 26.40 kWp | 6 rumah atap pelana genteng keramik (`25 deg` statis), jalan aspal + lampu jalan + tiang listrik + Community Power House | **93** | Optimal | 8,752 | **60 FPS** | **LULUS** |
| `SCEN_OFFICE` (Kantor) | 23.20 - 32.48 kWp | Gedung 3 lantai curtain wall kaca + mullion, parapet coping, 2 HVAC chiller, blok pemberat beton (ballast) rata pada dak `0 deg` + tilt-leg `+10 deg` | **83** | Optimal | 8,594 | **56-60 FPS** | **LULUS** |
| `SCEN_INDUSTRY` (Industri) | 92.80 kWp | Pabrik bentang lebar cladding bergelombang, kolom H-beam eksterior, loading dock + bollard kuning, skylight + walkway kuning, atap standing-seam `8 deg` statis | **73** | Optimal | 16,226 | **60 FPS** | **LULUS** |
| `SCEN_UTILITY` (Pembangkit) | 585.00 kWp (900 panel) | Solar farm ground-mount **nol melayang**: setiap tiang pancang galvanis menancap penuh ke pedestal beton di tanah `y = 0`, pagar BRC, Inverter Station kontainer, Trafo Step-Up 20 kV (3 bushing porselen + sirip radiator) | **75** (43 saat fokus array) | **`< 80`** | 98,148 | **60 FPS** | **LULUS** |

- **Verifikasi Atap Statis (`pvTiltDeg`):** Menggeser slider `Sudut Bracket / Tilt Panel PV` dari `0 deg` ke `20 deg` hanya memiringkan modul PV dan kaki segitiga (*adjustable tilt-leg*), sementara struktur atap bangunan tetap terkunci statis (`22 deg` pada Rumah).

---

## 4. Audit Stepper 4 Langkah, Roof Clamp, Editable RAB & Export Excel

| Fitur yang Diuji | Hasil | Bukti Verifikasi |
| :--- | :---: | :--- |
| **Stepper 4 Langkah (`1. Lokasi` -> `2. Beban` -> `3. Perangkat` -> `4. RAB`)** | **LULUS** | Navigasi berurutan lancar termasuk tombol footer `Lanjut` / kembali antar langkah |
| **Roof-Limit Clamp (`3. Perangkat`)** | **LULUS** | Memasukkan `99` baris pada `SCEN_INDUSTRY` (`maxRows = 10`) otomatis di-clamp ke `10` dan menampilkan notifikasi batas luas atap ramah |
| **Editable RAB & Reset Harga Referensi (`4. RAB`)** | **LULUS** | Klik harga satuan membuka input inline, memperbarui `customUnitPrices` & Grand Total CAPEX secara real-time, mengaktifkan tombol `Reset Harga Referensi`, dan mengembalikan harga katalog saat di-reset |
| **Export RAB (`.xlsx`)** | **LULUS** | Mengunduh `Desain_PLTS_Industri_Pabrik_2026-12-11.xlsx` (49,382 bytes) tanpa error, terverifikasi 5-sheet + rumus aktif + disclaimer harga referensi pada Vitest |
| **Floating Alert Strip** | **LULUS** | Muncul tegas pada `SCEN_UTILITY` (`WARN_VDROP Rugi Tegangan Kabel DC Melebihi 1.5%`) lengkap dengan tombol `Perbaiki Otomatis` dan `Lihat Detail` |

---

## 5. Perbaikan Minor Langsung Selama Audit QA V2

1. **Tab `Inspeksi & Proteksi` Terpotong (`...`) pada RightInspectorDrawer:**
   - **Perbaikan:** Mengubah tata letak tablist dari `grid-cols-3` menjadi `grid-cols-[auto_1fr_auto]` dengan `whitespace-nowrap px-2` di `src/components/ui/RightInspectorDrawer.tsx`.
   - **Hasil:** Seluruh label tab (`Edukasi`, `Inspeksi & Proteksi`, `Audit & 24j`) tampil utuh tanpa ellipsis di Desktop (`1440px`) maupun Mobile (`375px`).
2. **Framing Kamera Isometrik `SCEN_UTILITY`:**
   - **Perbaikan:** Menyesuaikan posisi kamera `ISO` di `src/components/canvas/sceneLayout.ts` menjadi `position: [56, 26, 78]`, `target: [6.0, 2.0, 16.0]`.
   - **Hasil:** Dalam satu bidikan awal `Isometrik`, seluruh array 900 panel, pondasi pedestal beton + tiang pancang galvanis di tanah `y = 0`, Inverter Station, dan Trafo Step-Up 20 kV terlihat lengkap dan proporsional.

---

## 6. Daftar 6 Screenshot Bukti V2

Seluruh file tersimpan di `C:\Users\W.B Wijaya\OpenBot\Shared\SimulationHub\03_QA_dan_Verifikasi\V2\`:

1. `01_v2_wizard_light.png` - Guided Planning Wizard 3 langkah dalam Light Mode bersih.
2. `02_v2_house_light_cad.png` - Studio CAD Monokrom Light Mode, Rumah 3D detail + Lantai Grid Teknikal CAD + Kompas `U`.
3. `03_v2_house_dark_exploded.png` - Dark Mode + Exploded View BOS (Front Cover Inverter + 16 sel LiFePO4) + Editorial Spec Sheet Edukasi.
4. `04_v2_industry_detail.png` - Pabrik Industri 3D detail (H-beam, cladding, loading dock, walkway kuning) + tab `4. RAB` Editable Pricing.
5. `05_v2_utility_grounded.png` - Pembangkit Utilitas 3D (900 panel, tiang pancang galvanis & pondasi pedestal beton menapak `y = 0`, Inverter Station, Trafo 20 kV, pagar BRC, 75 draw calls, 60 FPS).
6. `06_v2_mobile_375.png` - Tampilan responsif Mobile `375x812` dengan TopBar kompak, viewport 3D lega, dan Bottom Sheet Inspektor bebas truncation.
