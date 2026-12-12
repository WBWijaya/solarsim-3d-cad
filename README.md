# Allvash Design Simulator - SolarSim 3D CAD

[![Live Studio](https://img.shields.io/badge/Live_Demo-solarlab3d.vercel.app-141414?style=flat-square&logo=vercel&logoColor=F4F4F2)](https://solarlab3d.vercel.app/)
[![Standalone 3D](https://img.shields.io/badge/Standalone_3D-/simulation.html-141414?style=flat-square&logo=threedotjs&logoColor=F4F4F2)](https://solarlab3d.vercel.app/simulation.html)
![Pre-Release](https://img.shields.io/badge/Pre--Release-v0.7.0--beta-141414?style=flat-square)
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

### Guided Studio & Residential 3D CAD (`SCEN_HOUSE`, 4.40 kWp)
![Allvash Design Simulator Desktop Hero](docs/screenshots/01_hero_desktop_allvash_simulator.png)

### Guided Wizard over Frosted Pre-Mounted 3D Canvas (`backdrop-blur-md`)
![Desktop Wizard Blurred 3D Background](docs/screenshots/11_wizard_3d_blurred_bg_desktop.png)

### Mobile Guided Wizard (`375px`, Demand-Paused WebGL)
![Mobile 375px Guided Wizard](docs/screenshots/02_mobile_375_wizard_smooth.png)

### HOMER-Style 12-Variant PV Module Comparison (`410-700 Wp`)
![HOMER PV Catalog Comparison](docs/screenshots/03_homer_pv_catalog_comparison.png)

### Grouped 34-Variant Inverter Selector (`On-Grid`, `Hybrid`, `Off-Grid`)
![Grouped Inverter Catalog](docs/screenshots/04_inverter_catalog_grouped_34.png)

### Inverter & Panel Room Close-Up (`BOS_ROOM`, Real-Time LCD & Physical Cabling)
![Inverter and Panel Room Close-up](docs/screenshots/05_ruang_inverter_panel_jernih.png)

### Macro 3D Education Focus (`DC Combiner Box` 1000V DC & Focus Beacon)
![Macro Education DC Combiner](docs/screenshots/06_macro_edukasi_dc_combiner.png)

### Damped 24-Hour Night Simulation (`22:15 Malam`, Warm Interior & Garden Lighting)
![Night Simulation 22:15](docs/screenshots/07_simulasi_malam_halus_2215.png)

### Load KPI Subscripts & 6-Step Tour Spotlight (Desktop `1440px`)
![Desktop Tour Step 2 Subscripts](docs/screenshots/12_desktop_tour_step2_energi_harian_subskrip.png)

### Interactive 6-Step Tour & IEC/SNI Audit Strip (`8px` Symmetric Spotlight, Desktop `1440px`)
![6-Step Onboarding Tour Desktop](docs/screenshots/08_desktop_tour_6_steps_audit.png)

### Responsive 6-Step Tour: Equipment & Audit Strip (Mobile `375px`, Zero Overlap)
![Mobile 375px Tour Step 3 Equipment](docs/screenshots/13_mobile_375_tour_step3_spotlight_perangkat.png)
![6-Step Onboarding Tour Mobile 375px](docs/screenshots/10_mobile_375_tour_6_steps.png)

### Utility Solar Plant (`Pembangkit PLTS`, 585 kWp / 900 Panels, 72 Draw Calls @ 60 FPS)
![Utility PLTS 585 kWp](docs/screenshots/09_pembangkit_plts_utility_72dc_60fps.png)

---

## Release Highlights (`v0.7.0-beta` Pre-Release)

- **Pre-Mounted 3D Canvas Behind Wizard & Smooth Unblur (`App.tsx`, `SolarCanvas.tsx`, `DesignWizard.tsx`):**
  - Mounts the 3D `<Canvas>` in demand-paused mode (`frameloop="demand"`, `__SOLARSIM_CANVAS_PAUSED__ === true`) behind the frosted `backdrop-blur-md bg-white/75` Wizard so transitioning into the 3D Studio smoothly unblurs (`blur(12px) -> blur(0px) -> none`) without recreating `<canvas>` or showing a blank flash.
- **GPU-Composited 6-Step Tour Spotlight & Mobile Header Clearance (`OnboardingTour.tsx`, `AlertStrip.tsx`):**
  - Uses GPU-composited `transform: translate3d(...)` for symmetric `8px` spotlight padding across Steps 1-6 on Desktop (`1440px`) and Mobile (`375px`), plus `top-[142px]` mobile clearance on `AlertStrip` so `TopBar` never overlaps the audit banner.
- **Clean Engineering Subscripts, Non-Interactive Topology Badge & Typography (`TopBar.tsx`, `EquipmentSelectors.tsx`, `LeftConfigDrawer.tsx`):**
  - Replaces raw underscore KPI strings with semantic HTML `<sub>` notation (`E<sub>total</sub>`, `P<sub>peak</sub>`, `P<sub>surge</sub>` - zero `E_total`/`P_peak`/`P_surge` occurrences), enforces a non-clickable `cursor-default` topology status badge in `TopBar`, and standardizes equipment/location selectors on `Plus Jakarta Sans` + `tabular-nums`.
- **Anti-Building-Penetration Camera, Damped 24h Lighting & Utility Performance (`CameraRig.tsx`, `solarLighting.ts`):**
  - Keeps `resolveCameraBuildingCollision` active across all 5 scenarios, `THREE.MathUtils.damp` 24-hour solar/moon transitions, `SCEN_UTILITY` running at `72` draw calls (`< 80`), and `37/37` Vitest tests passing.

---

## Key Features

- **5 Real-World 3D Scenarios (`src/data/scenarios.ts` & `Environments3D.tsx`)**
  - **Rumah Tinggal (`SCEN_HOUSE`):** 1.3 - 10 kWp pitched metal or ceramic tile roof with a movable shade tree.
  - **Perumahan (`SCEN_CLUSTER`):** 15 - 60 kWp 7-house microgrid cluster with road corridor, sidewalk PJU street lamps, and central Power House.
  - **Gedung Kantor (`SCEN_OFFICE`):** 20 - 150 kWp 3-story concrete flat-roof building with parapet walls, HVAC chillers, and ballasted tilt racks.
  - **Industri / Pabrik (`SCEN_INDUSTRY`):** 150 kWp - 1 MWp wide-span standing-seam roof with skylights, walkways, and MDP room.
  - **Pembangkit PLTS (`SCEN_UTILITY`):** > 1 MWp utility ground-mount plant with galvanized steel piles, `InstancedMesh` optimization (`72` draw calls measured), 20 kV transformer + SUTM gantry, and single-axis solar tracker toggle.
- **Real Indonesian Component Catalog (`src/data/catalog.ts`)**
  - **12 PV Modules** (410 Wp - 700 Wp Monocrystalline PERC & N-Type TOPCon Bifacial).
  - **34 Inverters** (3 kW - 500 kW across 15 On-Grid, 12 Hybrid, and 7 Off-Grid topologies, 1-phase & 3-phase).
  - **6 Solar Charge Controllers** (MPPT & PWM).
  - **8 Battery Models** (2.4 kWh VRLA Gel up to 102.4 kWh LiFePO4 racks).
  - **44 Categorized Appliance Presets** (`src/data/appliances.ts`) across Residential, Office/Commercial, and Industrial categories, plus custom appliance entry.
- **Pure TypeScript IEC/SNI Engine (`src/engine/`)**
  - Cold `Voc` overvoltage checks (`15 C`), hot `Vmp` MPPT window checks, `1.25x Isc` overcurrent checks, Inverter Loading Ratio (`ILR`), DC/AC voltage drop calculation (`4/6/10/16 mm2`), structural mounting geometry (`4.2 m` rails, `Smax = 1.20 m` anchor spacing), and 24-hour solar irradiance simulation (`-6.2 deg` latitude).
- **Interactive 19-Component Education & Macro 3D Focus**
  - Custom monochrome+accent SVG technical diagrams (`src/components/ui/ComponentDiagrams.tsx`) for all 19 solar and BOS components, paired with macro 3D camera zoom (`CameraRig.tsx`) and `ComponentFocusBeacon.tsx`.
- **Monochrome 5-Sheet Excel RAB Export (`src/utils/excelExporter.ts`)**
  - Generates styled `.xlsx` workbooks (`xlsx-js-style`) with `Calibri 12` typography, active Excel formulas, inline editable unit prices (`customUnitPrices`), and `.solarproj.json` project save/load (`projectSerializer.ts`).

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **UI & Styling** | React `18.3.1`, TypeScript `5.7.2`, Tailwind CSS `3.4.17`, Framer Motion `11.15.0`, Lucide Icons |
| **3D WebGL Engine** | Three.js `0.170.0`, React Three Fiber `8.17.10`, `@react-three/drei`, `camera-controls` |
| **State & Charts** | Zustand `5.0.2`, Recharts `2.15.0` |
| **Reporting & Testing** | SheetJS (`xlsx` / `xlsx-js-style`), Vitest `2.1.8` (`37/37` unit tests) |

---

## Project Structure

```text
solarsim-3d-cad/
├── docs/
│   ├── archive/
│   │   └── qa/                             # Archived historical QA reports & legacy snapshots
│   ├── screenshots/                        # Latest verified visual previews (v0.7.0-beta)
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
│   │   └── ui/                             # Guided wizard, HOMER selectors, onboarding tour, CAD drawers & HUD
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

4. **Run TypeScript check & unit tests (`37/37` tests):**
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
  <sub>Pre-Release <code>v0.7.0-beta</code> · Live at <a href="https://solarlab3d.vercel.app">solarlab3d.vercel.app</a> · Built by <a href="https://github.com/WBWijaya">Wisnu Budi Wijaya</a> · Assisted by Laksvara AI</sub>
</p>
