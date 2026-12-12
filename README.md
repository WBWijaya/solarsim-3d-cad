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

### Official `v1.0.0` Engineering Highlights

#### Auto-Generate SLD IEC 60617 & PUIL (`<= 4 String` Detail Mode, `SCEN_HOUSE`)
![SLD House 4 String Detail](docs/screenshots/02_sld_house_4string_detail.png)

#### Auto-Generate SLD IEC 60617 & PUIL (`> 4 String` Equivalent Group Mode, `SCEN_UTILITY`)
![SLD Utility Group IEC](docs/screenshots/03_sld_utility_group_iec.png)

#### Mode X-Ray Panel & Under-Array Series/Parallel Jumpers (`SCEN_HOUSE`)
![X-Ray Panel House Jumpers](docs/screenshots/04_xray_panel_house_jumpers.png)

#### CAD Arrow Pin Focus Beacon on Micro Hardware (`Mid-Clamp`)
![CAD Arrow Pin Mid Clamp](docs/screenshots/05_pin_panah_cad_mid_clamp.png)

#### 4-Category Education Panel + K3 & Two-Layer BPVP Accordion (`23` Topics)
![Education 4 Categories Accordion](docs/screenshots/01_edukasi_4kategori_accordion.png)

#### Utility Solar Plant (`SCEN_UTILITY`, 900 Panels, Grounding PE & Concrete Pedestal, `74-77` Draw Calls)
![Utility X-Ray Grounding Pedestal](docs/screenshots/06_utility_xray_grounding_pedestal.png)

#### Responsive Tablet (`768px`) & Clean 2-Row Mobile (`375px`) CAD HUD
![Tablet 768px Layout](docs/screenshots/07_tablet_768_layout.png)
![Mobile 375px Clean Toolbar](docs/screenshots/08_mobile_375_clean_toolbar.png)

### Core Studio, Catalog & Night Simulation

#### Guided Studio & Residential 3D CAD (`SCEN_HOUSE`, 4.40 kWp)
![Allvash Design Simulator Desktop Hero](docs/screenshots/01_hero_desktop_allvash_simulator.png)

#### Guided Wizard over Frosted Pre-Mounted 3D Canvas (`backdrop-blur-md`)
![Desktop Wizard Blurred 3D Background](docs/screenshots/11_wizard_3d_blurred_bg_desktop.png)

#### HOMER-Style 12-Variant PV Module Comparison (`410-700 Wp`)
![HOMER PV Catalog Comparison](docs/screenshots/03_homer_pv_catalog_comparison.png)

#### Grouped 34-Variant Inverter Selector (`On-Grid`, `Hybrid`, `Off-Grid`)
![Grouped Inverter Catalog](docs/screenshots/04_inverter_catalog_grouped_34.png)

#### Inverter & Panel Room Close-Up (`BOS_ROOM`, Real-Time LCD & Physical Cabling)
![Inverter and Panel Room Close-up](docs/screenshots/05_ruang_inverter_panel_jernih.png)

#### Damped 24-Hour Night Simulation (`22:15 Malam`, Warm Interior & Garden Lighting)
![Night Simulation 22:15](docs/screenshots/07_simulasi_malam_halus_2215.png)

---

## Release Highlights (`v1.0.0` Official Release)

- **Auto-Generate Single Line Diagram / SLD Standar IEC 60617 & PUIL (`SingleLineDiagramModal.tsx`):**
  - Dynamically renders an engineering SLD directly from active `useSolarStore` state with **2 automatic layout modes**: `<= 4 String` (individual strings with `+`/`-` polarity, MC4 connectors, and dual-pole DC fuses) and `> 4 String` (IEC equivalent group notation `N String x M Seri`, cold `Voc`, total `Isc`, Combiner Box count, and per-MPPT allocation).
  - Includes `SPD DC Type 2`, `MCB/Isolator DC 1.25x`, `Anti-Islanding IEC 62116`, Battery Breaker + `BMS CAN-Bus` communication line, AC MDP (`MCCB/MCB AC`, `SPD AC`, `kWh Exim/CT`), green-yellow **Equipotential Bonding PE path** to `Earth Pit <= 5 Ohm`, an engineering **Title Block (Kop Gambar)**, and **Download SVG / PNG** export.
- **BPVP Electrical Validation Rules & TKDN Badges (`electricalValidator.ts`, `catalog.ts`, `EquipmentSelectors.tsx`):**
  - Exposes `dcMcbRatingA` (`Math.ceil(1.25 * Isc)` / `MCB DC 1,25x`) and `inverterToPvRatio` in the `Audit & 24j` inspector, plus 4 non-breaking Indonesian engineering checks: `WARN_DC_CABLE_AMPACITY`, `WARN_ONGRID_RATIO` (`0.9-1.25x` ideal), `WARN_PWM_OVERSIZED` (`> 250 Wp` or `Vmp > 22 V`), and `INFO_TILT_LOW` (`< 10 deg` tropical self-cleaning).
  - Displays `TKDN xx%` badges (`42.5%` - `52.1%`) and APAMSI local manufacturer metadata across 6 Indonesian PV modules.
- **BOM Grounding `<= 5 Ohm` & Monitoring Package (`bomGenerator.ts`, `excelExporter.ts`, `LeftConfigDrawer.tsx`):**
  - Adds PUIL grounding hardware (`BOS-GND-ROD`, `BOS-CBL-GND`, `BOS-GND-PIT`), MC4 pairs (`BOS-MC4-PAIR`), and an interactive **Paket Monitoring & Sensor** toggle (`includeMonitoring`, auto-enabled on `SCEN_OFFICE`, `SCEN_INDUSTRY`, `SCEN_UTILITY`) adding Data Logger / Smart Meter (`BOS-MON-LOGGER`) and Pyranometer (`BOS-MON-PYRANO`) with active 5-sheet Excel formulas.
- **4-Category Education Panel + K3 & Two-Layer BPVP Accordion (`RightInspectorDrawer.tsx`, `educationContent.ts`, `ComponentDiagrams.tsx`):**
  - Replaces the flat chip wall with **4 clean categories** (`Array & Struktur`, `Daya & Penyimpanan`, `Proteksi & Grounding`, `K3 & Lapangan`) covering **23 topics** (including 4 BPVP K3 & field topics: Class E/G helmet PPE, 4:1 ladder & body harness, Earth Tester & DC Clamp Meter, and K3/LOTO commissioning checklist) with a 2-layer main summary + expandable BPVP formula/material accordion.
- **3D CAD Viewport v1.0.0 Upgrades (`PVArrayInstanced.tsx`, `mountingGeometries.ts`, `PowerCableFlow.tsx`, `ComponentFocusBeacon.tsx`):**
  - **X-Ray Panel Mode (`X-Ray Panel`):** Switches PV glass to `0.28` opacity and hides backsheet geometry to reveal IP68 junction boxes, rails, clamps, under-array series jumper cables + MC4 connectors, and parallel string homeruns.
  - **Green-Yellow 3D Grounding Path & Inspection Pit:** Routes IEC/PUIL green-yellow PE bonding cables from PV frames/rails through Combiner Box, Inverter, Battery chassis, and BOS MEB busbar to the copper ground rod / concrete inspection pit (plus 20 kV transformer bonding in `SCEN_UTILITY`).
  - **BPVP Ground-Mount Concrete Foundation:** Multi-tier concrete pedestal (`48x48 cm` plinth, `42x42 cm` block), galvanized `24x24 cm` steel base plate, 2 gussets, and 4x M16 anchor bolts with washers and hex nuts.
  - **CAD Arrow Pin (`ComponentFocusBeacon.tsx`):** Replaces flat focus rings with a depth-piercing (`depthTest: false`) anchor halo, pulsing cone arrowhead, and angled leader line (`0` draw calls when idle; `SCEN_UTILITY` verified at `74-77` draw calls `< 80`).

---

## Key Features

- **5 Real-World 3D Scenarios (`src/data/scenarios.ts` & `Environments3D.tsx`)**
  - **Rumah Tinggal (`SCEN_HOUSE`):** 1.3 - 10 kWp pitched metal or ceramic tile roof with a movable shade tree.
  - **Perumahan (`SCEN_CLUSTER`):** 15 - 60 kWp 7-house microgrid cluster with road corridor, sidewalk PJU street lamps, and central Power House.
  - **Gedung Kantor (`SCEN_OFFICE`):** 20 - 150 kWp 3-story concrete flat-roof building with parapet walls, HVAC chillers, and ballasted tilt racks.
  - **Industri / Pabrik (`SCEN_INDUSTRY`):** 150 kWp - 1 MWp wide-span standing-seam roof with skylights, walkways, and MDP room.
  - **Pembangkit PLTS (`SCEN_UTILITY`):** > 1 MWp utility ground-mount plant with galvanized steel piles on concrete pedestals, `InstancedMesh` optimization (`74-77` draw calls measured), 20 kV transformer + SUTM gantry, and single-axis solar tracker toggle.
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
  <sub>Official Release <code>v1.0.0</code> · Live at <a href="https://solarlab3d.vercel.app">solarlab3d.vercel.app</a> · Built by <a href="https://github.com/WBWijaya">Wisnu Budi Wijaya</a> · Assisted by Laksvara AI</sub>
</p>
