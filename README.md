# Allvash Design Simulator - SolarSim 3D CAD

[![Live Studio](https://img.shields.io/badge/Live_Demo-solarlab3d.vercel.app-141414?style=flat-square&logo=vercel&logoColor=F4F4F2)](https://solarlab3d.vercel.app/)
[![Standalone 3D](https://img.shields.io/badge/Standalone_3D-/simulation.html-141414?style=flat-square&logo=threedotjs&logoColor=F4F4F2)](https://solarlab3d.vercel.app/simulation.html)
![Official Release](https://img.shields.io/badge/Official_Release-v1.0.0-141414?style=flat-square)
![React](https://img.shields.io/badge/React-18.3.1-141414?style=flat-square&logo=react&logoColor=F4F4F2)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7.2-141414?style=flat-square&logo=typescript&logoColor=F4F4F2)
![Vite](https://img.shields.io/badge/Vite-6.0.7-141414?style=flat-square&logo=vite&logoColor=F4F4F2)
![Three.js](https://img.shields.io/badge/Three.js-0.170.0-141414?style=flat-square&logo=threedotjs&logoColor=F4F4F2)
![React Three Fiber](https://img.shields.io/badge/React_Three_Fiber-8.17.10-141414?style=flat-square)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4.17-141414?style=flat-square&logo=tailwindcss&logoColor=F4F4F2)
![Zustand](https://img.shields.io/badge/Zustand-5.0.2-141414?style=flat-square)
![Vitest](https://img.shields.io/badge/Vitest-2.1.8-141414?style=flat-square&logo=vitest&logoColor=F4F4F2)

Interactive 3D Modular Solar PV (PLTS) CAD design studio, IEC/SNI/PUIL electrical validation engine, 24-hour solar irradiance simulator, and automated 5-sheet Excel RAB/BOM exporter. Built with a monochrome Light/Dark engineering CAD interface, procedural Three.js hardware models, real Indonesian market component datasheets, and reality-calibrated Indonesian PLTS presets aligned with Permen ESDM No. 2/2024 Self-Consumption guidelines.

- **Live Guided Studio:** [https://solarlab3d.vercel.app/](https://solarlab3d.vercel.app/)
- **Live Standalone 3D Simulation:** [https://solarlab3d.vercel.app/simulation.html](https://solarlab3d.vercel.app/simulation.html)

---

## Dual Access Architecture (Guided Studio + Standalone 3D Simulation)

This repository uses a **multi-page Vite build** (`vite.config.ts`) so the full guided workflow stays at `/` while the 3D simulator also has a direct standalone entry and dedicated technical documentation:

| Access Path | Live URL | Entry File | What It Serves | Documentation |
| :--- | :--- | :--- | :--- | :--- |
| **Full Guided Studio** (`/`) | [`solarlab3d.vercel.app/`](https://solarlab3d.vercel.app/) | `index.html` -> `src/main.tsx` | 3-step Guided Design Wizard (over a live pre-mounted frosted 3D canvas with smooth unblur transition) + 6-step GPU-composited Onboarding Tour + full 3D CAD workspace, HOMER-style catalog, IEC/SNI/PUIL audit, and 5-sheet Excel RAB export | This README |
| **Standalone 3D Simulation** (`/simulation.html`) | [`solarlab3d.vercel.app/simulation.html`](https://solarlab3d.vercel.app/simulation.html) | `simulation.html` -> `src/simulation-main.tsx` | Direct standalone launch into the 3D CAD viewport with `Monitoring & 24j` auto-open, bypassing the initial wizard modal | [`simulations/solarsim-3d-cad/README.md`](simulations/solarsim-3d-cad/README.md) |

---

## Visual Preview (`docs/screenshots/`)

### Official Release `v1.0.0` Verified Highlights

#### 1. Rumah Tinggal (`SCEN_HOUSE`, 4.40 kWp Hybrid + 10.24 kWh, 12.40 kWh/day) & `Monitoring & 24j` Auto-Open
![Rumah Tinggal Desktop 1440](docs/screenshots/01_scen_house_desktop_1440.png)

#### 2. Perumahan (`SCEN_CLUSTER`, 26.40 kWp Hybrid + 46.08 kWh, 6-House Microgrid + 10 PJU)
![Perumahan Desktop 1440](docs/screenshots/02_scen_cluster_desktop_1440.png)

#### 3. Gedung Kantor (`SCEN_OFFICE`, 29.00 kWp On-Grid, 10-deg Concrete Ballast, 86.8% Daytime Load)
![Gedung Kantor Ballast 10 deg Desktop 1440](docs/screenshots/03_scen_office_ballast10_1440.png)

#### 4. Industri / Pabrik (`SCEN_INDUSTRY`, 92.80 kWp On-Grid 3-Phase, Standing Seam 8 deg)
![Industri Pabrik Desktop 1440](docs/screenshots/04_scen_industry_desktop_1440.png)

#### 5. Pembangkit PLTS (`SCEN_UTILITY`, 585.00 kWp Ground-Mount, `73` Draw Calls `< 80`)
![Pembangkit PLTS 585 kWp Desktop 1440](docs/screenshots/05_scen_utility_585kwp_1440.png)

#### 6. Exploded View BOS, Interactive DC MCB OFF & Safe-Distance `Fokus Kamera 3D`
![BOS Exploded View & Breaker Toggle](docs/screenshots/06_bos_exploded_breaker_1440.png)

#### 7. Responsive Tablet (`768x1024`) & Mobile (`375x812`) CAD HUD
![Tablet 768 Layout](docs/screenshots/07_tablet_768.png)
![Mobile 375 Layout](docs/screenshots/08_mobile_375.png)

---

## Calibrated Indonesian PLTS Scenarios (`v1.0.0`)

All 5 default presets in `src/data/scenarios.ts` and `src/data/appliances.ts` are calibrated for real Indonesian field conditions (Permen ESDM No. 2/2024 Self-Consumption orientation, PLN tariff classes, `4.5 h/day` PSH, realistic compressor/heating duty cycles) and pass IEC 62548 / SNI validation with `0` errors and `0` warnings:

| Scenario | PLN Context & Topology | PV & Storage Capacity | Daily Load (Day / Night) | Key Reality Calibration |
| :--- | :--- | :--- | :--- | :--- |
| **Rumah Tinggal** (`SCEN_HOUSE`) | 2-Story House (`R1/R2`), Hybrid 1-Phase | `4.40 kWp` + `10.24 kWh` | `12.40 kWh/day` (`4.92` / `7.48 kWh`) | Inverter fridge compressor duty cycle (`4.5 + 4.5 h`), 1 PK AC active cycle (`1.5 + 3 h`), Rice Cooker active cook + warm (`1 + 0.5 h`), 12 LED lamps (`2.86 kW` peak) |
| **Perumahan** (`SCEN_CLUSTER`) | 6-House Microgrid Cluster, Hybrid 3-Phase | `26.40 kWp` + `46.08 kWh` | `72.89 kWh/day` (`30.57` / `42.32 kWh`) | Proportional 6-house duty cycle (`~11.4 kWh/house`) separated from 10 solar cluster PJU 40W street lamps (`11 h` night) |
| **Gedung Kantor** (`SCEN_OFFICE`) | 3-Story Office (`B2`), On-Grid 3-Phase | `29.00 kWp` On-Grid | `159.31 kWh/day` (`138.21` / `21.10 kWh`) | Concrete roof ballast tilt calibrated to `10 deg` (rain runoff/self-cleaning); `08.00-17.00` office load dominates (`86.8%` daytime) for Self-Consumption |
| **Industri / Pabrik** (`SCEN_INDUSTRY`) | Standing Seam Factory (`I2/I3`), On-Grid 3-Phase | `92.80 kWp` On-Grid | `831.00 kWh/day` (`622.80` / `208.20 kWh`) | Process chiller & CNC/compressor daytime production load absorbs `100%` of PV yield (`492.5 kWh/day`) without wasted export |
| **Pembangkit PLTS** (`SCEN_UTILITY`) | Ground-Mount `585 kWp` + Area Feeder | `585.00 kWp` Central `500 kW` | `4,689.00 kWh/day` (`3,345` / `1,344 kWh`) | Equivalent substation area feeder load + proportional auxiliary lighting (`20` x `150W` area lights for `11 h` night) |

---

## Release Highlights (`v1.0.0` Official Release)

- **Reality-Calibrated Indonesian Scenarios & Preset Sync (`scenarios.ts`, `appliances.ts`, `DesignWizard.tsx`, `LeftConfigDrawer.tsx`):**
  - Realistic appliance duty cycles across all 5 Indonesian scenarios (`43/43` unit tests passing, `0` IEC/SNI errors), with dynamic load-preset group filtering synced automatically when switching scenarios.
- **Full CAD HUD & 3D Interaction Polish (`TopBar.tsx`, `App.tsx`, `PVArrayInstanced.tsx`, `BatteryLiFePO43D.tsx`, `HybridInverter3D.tsx`):**
  - Fixed `TopBar` dropdown stacking (`z-[35]`) above the auto-open `Monitoring & 24j` panel (`z-30`), re-synced `InstancedMesh` transforms when toggling 3D visibility layers or loading `.solarproj.json`, localized Indonesian Exploded View labels, and added double-click camera focus on battery breakers.
- **Default ISO Camera, Drag-Safe Clicks & Safe-Distance 3D Focus (`CameraRig.tsx`, `sceneLayout.ts`, `SolarCanvas.tsx`):**
  - Wizard completion or tour dismissal settles on `ISO` view with `Monitoring & 24j` automatically open on desktop; single clicks select hardware using `isCleanPointerClick(e)` (`e.delta <= 4`) without forced zoom, while `Fokus Kamera 3D` or `onDoubleClick` frames BOS units at `1.28m - 1.65m` (`minDistance: 0.45m`).
- **GPU-Composited 60 FPS Tour & Allocation-Free WebGL Loop (`OnboardingTour.tsx`, `solarLighting.ts`, `mountingGeometries.ts`):**
  - 9-layer GPU-composited `translate3d` spotlight tour (`61 FPS`), DPR clamped to `[1, 1.5]`, single-frame `<Environment resolution={256} frames={1}>`, allocation-free `useFrame`, and compact LOD geometries keeping `SCEN_UTILITY` at `73` draw calls (`< 80`) with `0` console/page errors.
- **23-Topic Education, 2-Tab IEC 60617 SLD & 5-Sheet Excel RAB (`EducationModal.tsx`, `SingleLineDiagramModal.tsx`, `excelExporter.ts`):**
  - Wide `max-w-5xl` 4-category inspector with BPVP formulas, 2-tab IEC 60617/PUIL SLD with PNG export, `.solarproj.json` project save/load, and styled 5-sheet Excel RAB (`49` active Excel formulas, `0` em dashes).

---

## Key Features

- **5 Real-World 3D Scenarios (`src/data/scenarios.ts` & `Environments3D.tsx`)**
  - **Rumah Tinggal (`SCEN_HOUSE`):** `1.3 - 10 kWp` pitched metal or ceramic tile roof with a movable shade tree.
  - **Perumahan (`SCEN_CLUSTER`):** `15 - 60 kWp` 6-house microgrid cluster with road corridor, `10` PJU street lamps, and central Power House.
  - **Gedung Kantor (`SCEN_OFFICE`):** `20 - 150 kWp` 3-story concrete flat-roof building with parapet walls, HVAC chillers, and `10 deg` ballasted tilt racks.
  - **Industri / Pabrik (`SCEN_INDUSTRY`):** `100 kWp - 1 MWp` wide-span standing-seam roof with skylights, walkways, and MDP room.
  - **Pembangkit PLTS (`SCEN_UTILITY`):** `500 kWp - 1 MWp+` ground-mount plant with galvanized steel piles on concrete pedestals, compact LOD `InstancedMesh` optimization (`73` draw calls, `393,676` triangles measured), 20 kV transformer + SUTM gantry, and single-axis solar tracker toggle.
- **Real Indonesian Component Catalog (`src/data/catalog.ts`)**
  - **12 PV Modules** (`410 Wp - 700 Wp` Monocrystalline PERC & N-Type TOPCon Bifacial, including 6 APAMSI/TKDN-certified Indonesian modules `42.5% - 52.1%`).
  - **34 Inverters** (`3 kW - 500 kW` across 15 On-Grid, 12 Hybrid, and 7 Off-Grid topologies, 1-phase & 3-phase).
  - **6 Solar Charge Controllers** (MPPT & PWM) and **8 Battery Models** (`2.4 kWh` VRLA Gel up to `102.4 kWh` LiFePO4 racks).
  - **44 Categorized Appliance Presets** (`src/data/appliances.ts`) across Residential, Office/Commercial, and Industrial categories, plus custom appliance entry.
- **Pure TypeScript IEC/SNI/PUIL Engine & Auto-Generate SLD (`src/engine/`, `SingleLineDiagramModal.tsx`)**
  - Cold `Voc` overvoltage checks (`15 C`), hot `Vmp` MPPT window checks, `1.25x Isc` overcurrent & `dcMcbRatingA` sizing, Inverter Loading Ratio (`0.9-1.25x` On-Grid check), PWM oversizing check (`> 250 Wp`), low-tilt tropical self-cleaning info (`< 10 deg`), DC/AC cable ampacity & voltage drop calculation, structural mounting geometry (`4.2 m` rails, `Smax = 1.20 m` anchor spacing), 24-hour irradiance simulation (`-6.2 deg` latitude), and dynamic IEC 60617 / PUIL SLD generation with SVG/PNG export.
- **Interactive 23-Topic Education (4 Categories + K3) & Macro 3D Focus**
  - Custom monochrome+accent SVG technical diagrams (`src/components/ui/ComponentDiagrams.tsx`) organized into 4 categories (`Array & Struktur`, `Daya & Penyimpanan`, `Proteksi & Grounding`, `K3 & Lapangan`) with 2-layer BPVP technical accordions, paired with macro 3D camera zoom (`CameraRig.tsx`) and CAD Arrow Pin (`ComponentFocusBeacon.tsx`).
- **Monochrome 5-Sheet Excel RAB Export (`src/utils/excelExporter.ts`)**
  - Generates styled `.xlsx` workbooks (`xlsx-js-style`) with `Calibri 12` typography, `49` active Excel formulas, grounding `<= 5 Ohm` & optional monitoring/sensor BOS items, inline editable unit prices (`customUnitPrices`), and `.solarproj.json` project save/load (`projectSerializer.ts`).

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **UI & Styling** | React `18.3.1`, TypeScript `5.7.2`, Tailwind CSS `3.4.17`, Framer Motion `11.15.0`, Lucide Icons |
| **3D WebGL Engine** | Three.js `0.170.0`, React Three Fiber `8.17.10`, `@react-three/drei`, `camera-controls` |
| **State & Charts** | Zustand `5.0.2`, Recharts `2.15.0` |
| **Reporting & Testing** | SheetJS (`xlsx` / `xlsx-js-style`), Vitest `2.1.8` (`43/43` unit tests) |

---

## Project Structure

```text
solarsim-3d-cad/
├── docs/
│   ├── archive/
│   │   └── qa/                             # Archived historical QA reports & legacy snapshots
│   ├── screenshots/                        # Verified visual previews (v1.0.0 Official Release)
│   ├── DATASHEET_REFERENCE.md              # Real Indonesian PV/Inverter/BOS datasheet summary
│   ├── MASTER_SOLAR_3D_PLAYBOOK.md         # Master engineering & architecture specification
│   └── SKILL_AUDIT_REPORT.md               # Toolchain & engineering capability audit
├── public/                                 # Static brand favicon & transparent logo assets
├── simulations/
│   └── solarsim-3d-cad/
│       └── README.md                       # Standalone 3D CAD viewport technical docs
├── src/
│   ├── assets/                             # Bundled studio logo assets & TS declarations
│   ├── components/
│   │   ├── canvas/                         # R3F viewport, camera, sun/moon lighting, cables & 5 scenes
│   │   │   └── components3d/               # 19 procedural 3D CAD & InstancedMesh components
│   │   └── ui/                             # Guided wizard, SLD IEC modal, HOMER selectors, 4-category education & HUD
│   ├── data/                               # Catalog, 44 appliance presets & 5 calibrated scenario presets
│   ├── engine/                             # Pure TS IEC/SNI sizing, irradiance, mounting & BOM engine
│   ├── store/                              # Zustand global state & real-time simulation sync
│   ├── types/                              # Single source of truth TypeScript contracts (solar.ts)
│   └── utils/                              # Styled Excel RAB exporter, JSON serializer & unit tests
├── index.html                              # Full guided studio entry (/)
├── simulation.html                         # Standalone 3D viewport entry (/simulation.html)
├── vercel.json                             # Vercel rewrite config preserving /simulation.html
└── vite.config.ts                          # Multi-page Rollup build & manual chunk splitting
```

---

## Getting Started

### Prerequisites

- **Node.js** `>= 18.x`
- **npm** `>= 9.x`

### Local Commands

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Run full guided studio (`http://localhost:5173/`):**
   ```bash
   npm run dev
   ```

3. **Run standalone 3D viewport (`http://localhost:5173/simulation.html`):**
   ```bash
   npm run dev:simulation
   ```

4. **Run TypeScript check & unit tests (`43/43` tests):**
   ```bash
   npm run typecheck
   npm run test
   ```

5. **Build for production & preview locally:**
   ```bash
   npm run build
   npm run preview
   ```

---

## Documentation & QA Reports

- **Master Architecture Playbook:** [`docs/MASTER_SOLAR_3D_PLAYBOOK.md`](docs/MASTER_SOLAR_3D_PLAYBOOK.md)
- **Component Datasheets & IDR Pricing:** [`docs/DATASHEET_REFERENCE.md`](docs/DATASHEET_REFERENCE.md)
- **Standalone 3D CAD Docs:** [`simulations/solarsim-3d-cad/README.md`](simulations/solarsim-3d-cad/README.md)
- **Archived Historical QA Reports:** [`docs/archive/qa/`](docs/archive/qa/)

---

<p align="right">
  <sub>Official Release <code>v1.0.0</code> · Live at <a href="https://solarlab3d.vercel.app">solarlab3d.vercel.app</a> · Built by <a href="https://github.com/WBWijaya">Wisnu Budi Wijaya</a> · Assisted by Laksvara AI</sub>
</p>
