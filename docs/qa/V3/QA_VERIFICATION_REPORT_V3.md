# QA Verification Report V3

**Status:** Audit berjalan dan sebagian besar komponen terverifikasi. Belum dapat dinyatakan lulus penuh karena FPS yang diukur berada di bawah target 60 dan beberapa skenario/interaksi belum terinspeksi sampai tuntas.

**Tanggal:** 11 Desember 2026  
**Workspace:** `02_SolarSim_WebApp`  
**Preview:** `http://127.0.0.1:4176/`

## Verifikasi otomatis

| Pemeriksaan | Hasil |
|---|---|
| `npm run typecheck` | Lulus, exit 0 |
| `npm run test` | Lulus, 36/36 tes |
| `npm run build` | Lulus, exit 0 |
| UI em dash (`U+2014`) | Tidak ditemukan pada file UI yang dipindai |
| Kode backend pada teks layar | Tidak ditemukan pada teks halaman yang diperiksa: `WARN_`, `ERR_`, `SCEN_`, `ON_GRID`, `OFF_GRID` |
| Diagnostik halaman browser | Snapshot browser melaporkan 0 diagnostic errors |

## Perbaikan dan audit tampilan

- Ditemukan menu skenario horizontal terpotong pada lebar 375 px. Menu kini membungkus pilihan ke baris kedua. Browser mengonfirmasi semua lima tombol terlihat dan `scrollWidth` sama dengan lebar viewport (375 px).
- Tampilan `SCEN_CLUSTER` diperiksa langsung: jalan dan trotoar berada pada koridor depan rumah; tidak terlihat atap menembus dinding atau tiang PJU menembus fasad pada sudut kamera bukti. Ini pemeriksaan visual, bukan pengukuran tabrakan seluruh mesh.
- Tampilan kantor memperlihatkan dak, railing, array panel dan perangkat HVAC. Lobi terlihat sebagian di balik drawer pada framing yang dipakai.
- Tampilan `SCEN_UTILITY` memperlihatkan panel dan banyak pedestal di atas lahan. Telemetri stabil yang sempat terbaca: **72 draw calls, 30 FPS, 217,516 triangles**. Draw calls memenuhi batas `<80`; target 60 FPS tidak terkonfirmasi.
- Simulasi malam rumah pada 21:20 menyalakan jendela dan lampu area dengan warna hangat. Matahari/arc pada siang hari dan PJU malam belum terkonfirmasi terlihat jelas dari screenshot.
- Panel edukasi L-Feet menampilkan SVG yang terbaca dan proporsional. Tombol fokus membawa kamera ke komponen dan beacon tampak. Tile Hook, Seam Clamp, mode gelap, serta skenario baterai besar hybrid belum diuji langsung.
- Pada tablet 768 px, drawer inspector dan SVG dapat dilihat, dengan konfigurasi kiri tertutup dan bisa diakses melalui tombol. Pada mobile, lima skenario kini membungkus penuh; screenshot mobile berukuran 375 x 812. Pemeriksaan seluruh drawer, tab dan kontrol di semua ukuran belum tuntas.

## Ekspor RAB Excel

File hasil ekspor diperiksa dengan `openpyxl` dan disimpan bersama bukti. Workbook memiliki lima sheet. Sampel seluruh sheet menunjukkan font Calibri 12, header tebal monokrom, border tipis, `wrapText=true`, dan lebar kolom terukur. Sheet 4 (`04_Konfigurasi_Wiring_MPPT`) tidak mengandung kode backend yang diminta.

## Batasan yang belum lulus penuh

1. FPS Utility terukur 30 pada sesi browser ini, di bawah target 60 FPS.
2. Pemeriksaan geometri dilakukan secara visual dari framing terbatas, bukan deteksi collision mesh otomatis.
3. Preset 44 beban, filter 18 item kantor, variasi pemasangan, warning baterai besar, siklus penuh waktu dan Play/Pause belum dijalankan seluruhnya.
4. Bukti yang ditetapkan untuk kantor bernama `03_v3_office_detail_sun.png` menampilkan kantor pada siang hari; visibilitas bola matahari dan lintasannya belum terverifikasi.

## Bukti

- `01_v3_wizard_catalog_light.png`
- `02_v3_cluster_fixed_day.png`
- `03_v3_office_detail_sun.png`
- `04_v3_night_simulation.png`
- `05_v3_edu_svg_zoom_lfeet.png`
- `06_v3_tablet_768.png`
- `07_v3_mobile_375.png`
- `Desain_PLTS_Rumah_Tinggal_2026-12-11.xlsx`
