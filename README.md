# Allvash Design Simulator - SolarSim 3D CAD

[![Live Studio](https://img.shields.io/badge/Live_Demo-solarlab3d.vercel.app-141414?style=flat-square&logo=vercel&logoColor=F4F4F2)](https://solarlab3d.vercel.app/)
[![Standalone 3D](https://img.shields.io/badge/Standalone_3D-/simulation.html-141414?style=flat-square&logo=threedotjs&logoColor=F4F4F2)](https://solarlab3d.vercel.app/simulation.html)
![Pre-Release](https://img.shields.io/badge/Pre--Release-v1.0.0--rc.3-141414?style=flat-square)
![React](https://img.shields.io/badge/React-18.3.1-141414?style=flat-square&logo=react&logoColor=F4F4F2)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7.2-141414?style=flat-square&logo=typescript&logoColor=F4F4F2)
![Vite](https://img.shields.io/badge/Vite-6.0.7-141414?style=flat-square&logo=vite&logoColor=F4F4F2)
![Three.js](https://img.shields.io/badge/Three.js-0.170.0-141414?style=flat-square&logo=threedotjs&logoColor=F4F4F2)
![React Three Fiber](https://img.shields.io/badge/React_Three_Fiber-8.17.10-141414?style=flat-square)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4.17-141414?style=flat-square&logo=tailwindcss&logoColor=F4F4F2)
![Zustand](https://img.shields.io/badge/Zustand-5.0.2-141414?style=flat-square)
![Vitest](https://img.shields.io/badge/Vitest-2.1.8-141414?style=flat-square&logo=vitest&logoColor=F4F4F2)

Interactive 3D Modular Solar PV (PLTS) CAD design studio, IEC/SNI electrical validation engine, 24-hour solar irradiance simulator, and automated 5-sheet Excel RAB/BOM exporter. Built with a monochrome Light/Dark engineering CAD interface, procedural Three.js hardware models, and real Indonesian market component datasheets.

- **Live Guided Studio:** [https://solarlab3d.vercel.app/](https://solarlab3d.vercel.app/)
- **Live Standalone 3D Simulation:** [https://solarlab3d.vercel.app/simulation.html](https://solarlab3d.vercel.app/simulation.html)

---

## Dual Access Architecture (Guided Studio + Standalone 3D Simulation)

This repository uses a **multi-page Vite build** (`vite.config.ts`) so the full guided workflow stays at `/` while the 3D simulator also has a direct standalone entry and dedicated technical documentation:

| Access Path | Live URL | Entry File | What It Serves | Documentation |
| :--- | :--- | :--- | :--- | :--- |
| **Full Guided Studio** (`/`) | [`solarlab3d.vercel.app/`](https://solarlab3d.vercel.app/) | `index.html` -> `src/main.tsx` | 3-step Guided Design Wizard (over a live pre-mounted frosted 3D canvas with smooth unblur transition) + 6-step Onboarding Tour + full 3D CAD workspace, HOMER-style catalog, IEC/SNI audit, and Excel RAB export | This README |
| **Standalone 3D Simulation** (`/simulation.html`) | [`solarlab3d.vercel.app/simulation.html`](https://solarlab3d.vercel.app/simulation.html) | `simulation.html` -> `src/simulation-main.tsx` | Direct standalone launch into the 3D CAD viewport bypassing the initial wizard modal | [`simulations/solarsim-3d-cad/README.md`](simulations/solarsim-3d-cad/README.md) |

---

## Visual Preview (`docs/screenshots/`)

### Pre-Release `v1.0.0-rc.3` Verified Highlights

#### Studio Entry: ISO Camera & Auto-Open `Monitoring & 24j` Panel
![Studio Entry ISO Monitoring](docs/screenshots/03_masuk_studio_iso_monitoring_otomatis.png)

#### GPU-Composited 60 FPS Onboarding Tour (4-Panel Scrim & Monitoring Step)
![Onboarding Tour Step 1 GPU Scrim](docs/screenshots/01_onboarding_tour_step1_gpu_scrim.png)
![Onboarding Tour Step 6 Monitoring](docs/screenshots/02_onboarding_tour_step6_monitoring.png)

#### Orbit Drag Tolerance (`e.delta <= 4`) & Single Click vs Explicit Safe-Distance `Fokus Kamera 3D`
![Orbit Drag Without Selection](docs/screenshots/04_orbit_drag_di_atas_3d_tanpa_seleksi.png)
![Single Click DC Combiner Without Auto-Zoom](docs/screenshots/05_klik_tunggal_dc_combiner_tanpa_autozoom.png)
![Explicit 3D Focus DC Combiner Safe Distance](docs/screenshots/06_fokus_kamera_3d_dc_combiner_jarak_aman.png)
![Double Click Focus PV Module](docs/screenshots/07_double_click_fokus_pv_module.png)

#### Utility Solar Plant (`SCEN_UTILITY`, 900 Panels, `73` Draw Calls `< 80`, Monitoring Open)
![Utility 1 MWp Monitoring 73 Draw Calls](docs/screenshots/08_scen_utility_1mwp_monitoring_73dc.png)

#### Wide Education Modal (`max-w-5xl`, 4 Categories / 23 Topics) & 2-Tab IEC 60617 SLD
![Wide Education Modal](docs/screenshots/03_education_modal_lebar.png)
![SLD Tab 1 PV Array](docs/screenshots/06_sld_tab1_array_panel_surya.png)
![SLD Tab 2 Full Installation](docs/screenshots/07_sld_tab2_instalasi_keseluruhan.png)

#### Layered Non-Colliding BOS Cabling (`BatteryDcBreakerBox`) & Responsive Tablet/Mobile HUD
![3D BOS Layered Cabling](docs/screenshots/09_3d_bos_kabel_rapi.png)
![Tablet 768px Layout](docs/screenshots/11_tablet_768_layout.png)
![Mobile 375px Layout](docs/screenshots/12_mobile_375_layout.png)

---

## Release Highlights (`v1.0.0-rc.3` Pre-Release)

- **Default ISO Camera & Auto-Open Monitoring on Entry (`App.tsx`):**
  - Completing the Guided Wizard or closing `OnboardingTour` resets `selectedComponent3D` to `null` and `cameraPreset` to `ISO`, then automatically opens the right inspector on `Monitoring & 24j` (`telemetry`) so 24-hour Recharts telemetry and IEC/SNI status are immediately visible without zooming into BOS hardware.
- **Drag-Safe 3D Click Filter (`e.delta <= 4`) & Explicit Safe-Distance Focus (`CameraRig.tsx`, `sceneLayout.ts`, `SolarCanvas.tsx`, `RightInspectorDrawer.tsx`, `EducationModal.tsx`):**
  - Introduces shared `isCleanPointerClick(e)` (`e.delta <= 4`) across all 7 3D component modules and `onPointerMissed` so orbit drags never trigger or clear selection.
  - Decouples single-click selection (highlights component + opens summary tab without auto-zoom) from explicit `solarsim:focus-component` zoom (triggered by the `Fokus Kamera 3D` button or `onDoubleClick` on 3D hardware), with BOS `focusPose` framing widened to `1.28m - 1.65m` (`minDistance: 0.45m`).
- **GPU-Composited 60 FPS Onboarding Tour & Allocation-Free WebGL Loop (`OnboardingTour.tsx`, `SolarCanvas.tsx`, `solarLighting.ts`, `PVArrayInstanced.tsx`):**
  - Replaces `width`/`height` + `box-shadow: 9999px` spotlight animations with 9 GPU-composited `transform: translate3d(...)` layers (`280ms cubic-bezier(0.22, 1, 0.36, 1)`), reaching up to `61 FPS` during step transitions.
  - Clamps DPR to `[1, 1.5]`, locks `<Environment resolution={256} frames={1}>`, and removes `setState` and per-frame allocations (`computeSolarLightingInto`) from `useFrame`, keeping `SCEN_UTILITY` at `73` draw calls (`< 80`) and `0` runtime errors.
- **Foundation from `v1.0.0-rc.2` (Preserved & Verified):**
  - Wide `max-w-5xl` `EducationModal` (4 categories / 23 topics, formatted BPVP formulas, anti-fictitious `null`-pose guard), 2-tab IEC 60617 & PUIL SLD with single PNG `Download`, layered BOS cabling (`BatteryDcBreakerBox`), 1-row `TopBar` + `SectionAccordion` left panel, and clean 5-sheet Excel export without hyphen separators.

---

## Key Features

- **5 Real-World 3D Scenarios (`src/data/scenarios.ts` & `Environments3D.tsx`)**
  - **Rumah Tinggal (`SCEN_HOUSE`):** 1.3 - 10 kWp pitched metal or ceramic tile roof with a movable shade tree.
  - **Perumahan (`SCEN_CLUSTER`):** 15 - 60 kWp 7-house microgrid cluster with road corridor, sidewalk PJU street lamps, and central Power House.
  - **Gedung Kantor (`SCEN_OFFICE`):** 20 - 150 kWp 3-story concrete flat-roof building with parapet walls, HVAC chillers, and ballasted tilt racks.
  - **Industri / Pabrik (`SCEN_INDUSTRY`):** 150 kWp - 1 MWp wide-span standing-seam roof with skylights, walkways, and MDP room.
  - **Pembangkit PLTS (`SCEN_UTILITY`):** > 1 MWp utility ground-mount plant with galvanized steel piles on concrete pedestals, compact LOD `InstancedMesh` optimization (`73-74` draw calls, `393,676` triangles measured), 20 kV transformer + SUTM gantry, and single-axis solar tracker toggle.
- **Real Indonesian Component Catalog (`src/data/catalog.ts`)**
  - **12 PV Modules** (410 Wp - 700 Wp Monocrystalline PERC & N-Type TOPCon Bifacial, including 6 APAMSI/TKDN-certified Indonesian modules `42.5%` - `52.1%`).
  - **34 Inverters** (3 kW - 500 kW across 15 On-Grid, 12 Hybrid, and 7 Off-Grid topologies, 1-phase & 3-phase).
  - **6 Solar Charge Controllers** (MPPT & PWM).
  - **8 Battery Models** (2.4 kWh VRLA Gel up to 102.4 kWh LiFePO4 racks).
  - **44 Categorized Appliance Presets** (`src/data/appliances.ts`) across Residential, Office/Commercial, and Industrial categories, plus custom appliance entry.
- **Pure TypeScript IEC/SNI/PUIL Engine & Auto-Generate SLD (`src/engine/`, `SingleLineDiagramModal.tsx`)**
  - Cold `Voc` overvoltage checks (`15 C`), hot `Vmp` MPPT window checks, `1.25x Isc` overcurrent & `dcMcbRatingA` sizing, Inverter Loading Ratio (`0.9-1.25x` On-Grid check), PWM oversizing check (`> 250 Wp`), low-tilt tropical self-cleaning info (`< 10 deg`), DC/AC cable ampacity & voltage drop calculation, structural mounting geometry (`4.2 m` rails, `Smax = 1.20 m` anchor spacing), 24-hour irradiance simulation (`-6.2 deg` latitude), and dynamic IEC 60617 / PUIL SLD generation with SVG/PNG export.
- **Interactive 23-Topic Education (4 Categories + K3) & Macro 3D Focus**
  - Custom monochrome+accent SVG technical diagrams (`src/components/ui/ComponentDiagrams.tsx`) organized into 4 categories (`Array & Struktur`, `Daya & Penyimpanan`, `Proteksi & Grounding`, `K3 & Lapangan`) with 2-layer BPVP technical accordions, paired with macro 3D camera zoom (`CameraRig.tsx`) and CAD Arrow Pin (`ComponentFocusBeacon.tsx`).
- **Monochrome 5-Sheet Excel RAB Export (`src/utils/excelExporter.ts`)**
  - Generates styled `.xlsx` workbooks (`xlsx-js-style`) with `Calibri 12` typography, active Excel formulas, grounding `<= 5 Ohm` & optional monitoring/sensor BOS items, inline editable unit prices (`customUnitPrices`), and `.solarproj.json` project save/load (`projectSerializer.ts`).

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **UI & Styling** | React `18.3.1`, TypeScript `5.7.2`, Tailwind CSS `3.4.17`, Framer Motion `11.15.0`, Lucide Icons |
| **3D WebGL Engine** | Three.js `0.170.0`, React Three Fiber `8.17.10`, `@react-three/drei`, `camera-controls` |
| **State & Charts** | Zustand `5.0.2`, Recharts `2.15.0` |
| **Reporting & Testing** | SheetJS (`xlsx` / `xlsx-js-style`), Vitest `2.1.8` (`42/42` unit tests) |

---

## Project Structure

```text
solarsim-3d-cad/
├── docs/
│   ├── archive/
│   │   └── qa/                             # Archived historical QA reports & legacy snapshots
│   ├── screenshots/                        # Verified visual previews (v1.0.0-rc.3 Pre-Release)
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
│   ├── data/                               # Catalog, 44 appliance presets & 5 scenario presets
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

4. **Run TypeScript check & unit tests (`42/42` tests):**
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
  <sub>Pre-Release <code>v1.0.0-rc.3</code> · Live at <a href="https://solarlab3d.vercel.app">solarlab3d.vercel.app</a> · Built by <a href="https://github.com/WBWijaya">Wisnu Budi Wijaya</a> · Assisted by Laksvara AI</sub>
</p>
