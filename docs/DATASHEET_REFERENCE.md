# REFERENSI DATASHEET KOMPONEN PLTS - SIMULATIONHUB (FASE 1A)

Dokumen ini merangkum seluruh spesifikasi teknis nyata, estimasi harga pasar Indonesia (IDR), serta verifikasi audit kelistrikan 5 skenario preset yang menjadi sumber data bagi `src/data/catalog.ts`, `src/data/appliances.ts`, dan `src/data/scenarios.ts`.

---

## 1. Modul Surya (PV Modules)

| ID | Merek & Model | Teknologi Sel | Pmax (Wp) | Vmp (V) | Imp (A) | Voc (V) | Isc (A) | Eff (%) | Coeff Voc / Pmax (%/C) | Dimensi P x L x T (m) | Berat (kg) | Harga Est. (IDR) |
| :--- | :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | :--- | :--- | ---: | ---: |
| `pv_longi_450` | LONGi Hi-MO 5m LR5-54HPH-450M | Monocrystalline PERC | 450 | 34.40 | 13.09 | 41.20 | 13.90 | 21.10 | -0.265 / -0.34 | 1.722 x 1.134 x 0.030 | 20.8 | 1.450.000 |
| `pv_jasolar_550` | JA Solar DeepBlue 3.0 JAM72S30-550/MR | Monocrystalline PERC | 550 | 41.96 | 13.11 | 49.90 | 14.00 | 21.30 | -0.275 / -0.35 | 2.278 x 1.134 x 0.035 | 28.6 | 1.750.000 |
| `pv_jinko_580` | JinkoSolar Tiger Neo JKM580N-72HL4-BDV | N-Type TOPCon Bifacial | 580 | 43.35 | 13.38 | 52.10 | 14.15 | 22.45 | -0.250 / -0.29 | 2.278 x 1.134 x 0.030 | 32.0 | 1.980.000 |
| `pv_trina_650` | Trina Solar Vertex N DEG21C.20 650W | N-Type TOPCon Bifacial | 650 | 37.90 | 17.15 | 45.70 | 18.28 | 21.60 | -0.250 / -0.30 | 2.384 x 1.303 x 0.033 | 38.7 | 2.350.000 |

Catatan NOCT: 45 C (LONGi, JA Solar, JinkoSolar) dan 43 C (Trina Solar).

---

## 2. Inverter Surya (10 Model - 3 Topologi & 5 Skenario)

| ID | Merek & Model | Topologi | Fasa | Rated AC (W) | Surge Max (W) | MPPT (Str/MPPT) | Max DC (V) | Rentang MPPT (V) | Max Iin / Isc per MPPT (A) | Eff (%) | Harga Est. (IDR) |
| :--- | :--- | :--- | :---: | ---: | ---: | :---: | ---: | :---: | :---: | ---: | ---: |
| `inv_growatt_3k_ongrid` | Growatt MIN 3000TL-X | ON_GRID | 1P | 3.000 | 3.300 | 2 (1) | 500 | 80 - 450 | 13.5 / 18.0 | 98.2 | 7.200.000 |
| `inv_growatt_5k_ongrid` | Growatt MIN 5000TL-X | ON_GRID | 1P | 5.000 | 5.500 | 2 (1) | 550 | 80 - 500 | 13.5 / 18.5 | 98.4 | 9.500.000 |
| `inv_deye_5k_hybrid` | Deye SUN-5K-SG03LP1-EU | HYBRID | 1P | 5.000 | 10.000 | 2 (1) | 500 | 125 - 425 | 15.0 / 20.0 | 97.6 | 16.500.000 |
| `inv_deye_8k_hybrid` | Deye SUN-8K-SG01LP1-EU | HYBRID | 1P | 8.000 | 16.000 | 2 (2) | 500 | 125 - 425 | 26.0 / 34.0 | 97.6 | 23.500.000 |
| `inv_growatt_3k_offgrid` | Growatt SPF 3000TL HVM-48 | OFF_GRID | 1P | 3.000 | 6.000 | 1 (2) | 145 | 60 - 115 | 40.0 / 50.0 | 93.0 | 6.800.000 |
| `inv_growatt_5k_offgrid` | Growatt SPF 5000 ES | OFF_GRID | 1P | 5.000 | 10.000 | 1 (1) | 450 | 120 - 430 | 18.0 / 22.0 | 93.0 | 9.800.000 |
| `inv_deye_25k_hybrid_3p` | Deye SUN-25K-SG01HP3-EU | HYBRID | 3P | 25.000 | 37.500 | 3 (2) | 1.000 | 150 - 850 | 36.0 / 55.0 | 97.6 | 68.500.000 |
| `inv_huawei_30k_ongrid` | Huawei SUN2000-30KTL-M3 | ON_GRID | 3P | 30.000 | 33.000 | 4 (2) | 1.100 | 200 - 1.000 | 26.0 / 40.0 | 98.7 | 42.500.000 |
| `inv_huawei_100k_ongrid` | Huawei SUN2000-100KTL-M2 | ON_GRID | 3P | 100.000 | 110.000 | 10 (2) | 1.100 | 200 - 1.000 | 30.0 / 40.0 | 98.8 | 112.000.000 |
| `inv_sungrow_500k_utility` | Sungrow SG500MX Central | ON_GRID | 3P | 500.000 | 550.000 | 1 (48) | 1.000 | 460 - 850 | 1.120 / 1.500 | 98.7 | 465.000.000 |

---

## 3. Solar Charge Controller (SCC - 4 Model)

| ID | Merek & Model | Tipe | Max Charge (A) | Max PV Voc (V) | Sistem Baterai (V) | Eff (%) | Harga Est. (IDR) |
| :--- | :--- | :---: | ---: | ---: | :--- | ---: | ---: |
| `scc_victron_150_60` | Victron SmartSolar MPPT 150/60-Tr | MPPT | 60 | 150 | 12 / 24 / 36 / 48 | 98.0 | 6.800.000 |
| `scc_epever_150_80` | EPEVER Tracer8415AN MPPT 150/80 | MPPT | 80 | 150 | 12 / 24 / 36 / 48 | 98.0 | 4.950.000 |
| `scc_victron_250_100` | Victron SmartSolar MPPT 250/100-Tr | MPPT | 100 | 250 | 12 / 24 / 36 / 48 | 99.0 | 12.900.000 |
| `scc_epever_pwm_40` | EPEVER ViewStar VS4524AU PWM 40A | PWM | 40 | 50 | 12 / 24 | 75.0 | 650.000 |

---

## 4. Baterai Penyimpan Energi (4 Model)

| ID | Merek & Model | Kimia | Tegangan (V) | Kapasitas (Ah) | Energi (Wh) | DoD | Siklus | Harga Est. (IDR) |
| :--- | :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `batt_pylontech_5kwh` | Pylontech US5000 48V 100Ah | LiFePO4 | 51.2 | 100 | 5.120 | 0.85 | 6.000 | 18.500.000 |
| `batt_dyness_10kwh` | Dyness Powerbox Pro 51.2V 200Ah | LiFePO4 | 51.2 | 200 | 10.240 | 0.90 | 6.000 | 34.500.000 |
| `batt_deye_15kwh` | Deye RW-M15 51.2V 300Ah | LiFePO4 | 51.2 | 300 | 15.360 | 0.90 | 6.000 | 48.000.000 |
| `batt_narada_vrla_2_4kwh` | Narada 12NDF200 12V 200Ah | VRLA_GEL | 12.0 | 200 | 2.400 | 0.50 | 1.200 | 4.800.000 |

---

## 5. Harga Satuan Balance of System (BOS) Pasar Indonesia

| Komponen BOS | Satuan | Harga Est. (IDR) |
| :--- | :--- | ---: |
| L-Feet Atap Spandek + EPDM | pcs | 35.000 |
| Tile Roof Hook SUS304 | pcs | 65.000 |
| Standing Seam Clamp | pcs | 55.000 |
| Ballast Block Beton Dak Datar | set | 185.000 |
| Ground Mount Galvanized Pile | set | 420.000 |
| Rel Aluminium 40x40 (4.2 m) | batang (4.2m) | 285.000 |
| Rail Splice Connector | pcs | 28.000 |
| Mid Clamp + Baut SUS304 | pcs | 18.000 |
| End Clamp + Baut SUS304 | pcs | 17.000 |
| Grounding Lug | pcs | 22.000 |
| Konektor MC4 (Male + Female) | pasang | 32.000 |
| Kabel PV DC 4 mm2 / 6 mm2 / 10 mm2 | meter | 14.500 / 21.500 / 36.000 |
| DC Combiner Box IP65 | set | 1.650.000 |
| DC Fuse Holder + Fuse 1000V | pcs | 145.000 |
| DC SPD Type 2 1000V | pcs | 485.000 |
| DC MCB 2P 63A | pcs | 320.000 |
| AC MCB / MCCB | pcs | 450.000 |
| Kabel AC NYM/NYY | meter | 28.000 |
| Meteran kWh Exim / Smart Meter | set | 3.250.000 |

---

## 6. Verifikasi Audit Kelistrikan 5 Skenario Preset (`SCENARIO_PRESETS`)

Seluruh preset awal pada `src/data/scenarios.ts` diverifikasi terhadap formula IEC/SNI Bab VI (`Tmin = 15 C`, `Tamb,max = 35 C`, `G = 1000 W/m2`):

| Skenario | Array & String (Ns x Np) | PV / Inverter | Voc Cold (V) | Vmp Hot (V) | ILR (DC/AC) | Peak / Surge Load (W) | Status Audit |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| `SCEN_HOUSE` | 2x4 = 8 panel (8S x 1P) | 4.40 kWp / Deye 5 kW Hybrid | 410.2 <= 500 | 287.2 (125-425) | 0.88 | 2.900 / 4.100 | **LOLOS** |
| `SCEN_CLUSTER` | 4x12 = 48 panel (16S x 3P) | 26.40 kWp / Deye 25 kW Hybrid 3P | 820.4 <= 1000 | 574.4 (150-850) | 1.06 | 17.310 / 18.510 | **LOLOS** |
| `SCEN_OFFICE` | 4x14 = 56 panel (14S x 4P) | 32.48 kWp / Huawei 30 kW 3P | 747.6 <= 1100 | 534.3 (200-1000) | 1.08 | 22.640 / 26.000 | **LOLOS** |
| `SCEN_INDUSTRY` | 12x16 = 192 panel (16S x 12P) | 111.36 kWp / Huawei 100 kW 3P | 854.4 <= 1100 | 610.6 (200-1000) | 1.11 | 71.100 / 97.350 | **LOLOS** |
| `SCEN_UTILITY` | 25x36 = 900 panel (20S x 45P) | 585.00 kWp / Sungrow 500 kW Central | 936.9 <= 1000 | 669.9 (460-850) | 1.17 | 357.000 / 383.250 | **LOLOS** |

---

## 7. Cakupan Ensiklopedia 19 Komponen 3D (`SOLAR_CATALOG.education`)

Seluruh 19 kunci komponen tersedia lengkap dengan `shortRole`, `howItWorks`, `installationTips`, `safetyWarnings`, `keySpecsSummary`, dan `relatedStandards`:
1. `pv_module`
2. `l_feet`
3. `tile_hook`
4. `seam_clamp`
5. `ballast_mount`
6. `ground_pile`
7. `aluminum_rail`
8. `mid_clamp`
9. `end_clamp`
10. `mc4_connector`
11. `dc_combiner_box`
12. `dc_fuse`
13. `dc_spd`
14. `dc_mcb`
15. `scc_mppt`
16. `inverter`
17. `battery_lifepo4`
18. `ac_mccb`
19. `kwh_exim`
