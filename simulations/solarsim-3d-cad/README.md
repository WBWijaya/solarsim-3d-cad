# SolarSim 3D CAD - Standalone 3D Simulation Architecture

Technical guide for the interactive **React Three Fiber + Three.js** 3D Solar PV CAD simulator inside `solarsim-3d-cad` (`v1.0.0` Official Release).

## Direct Standalone Entry

| Entry | Live URL | URL Path | Behavior |
| :--- | :--- | :--- | :--- |
| **Full Guided Studio** | [`solarlab3d.vercel.app/`](https://solarlab3d.vercel.app/) | `/` (`index.html` -> `src/main.tsx`) | Launches the 3-step Guided Design Wizard (`DesignWizard.tsx`) over a pre-mounted demand-paused 3D scene (`frameloop="demand"`) with smooth unblur transition and 6-step GPU-composited onboarding tour before entering the full CAD HUD |
| **Standalone 3D Viewport** | [`solarlab3d.vercel.app/simulation.html`](https://solarlab3d.vercel.app/simulation.html) | `/simulation.html` (`simulation.html` -> `src/simulation-main.tsx`) | Bypasses the initial wizard modal (`setHasCompletedWizard(true)`) and opens directly into the 3D CAD workspace with `Monitoring & 24j` auto-open on desktop |

Run standalone mode locally:

```bash
npm run dev:simulation
```

---

## 3D Scene Architecture (`src/components/canvas/`)

| Module | Responsibility |
| :--- | :--- |
| `SolarCanvas.tsx` | Root R3F `<Canvas>`, DPR `[1, 1.5]` clamping, `<Environment resolution={256} frames={1}>`, `1024x1024` shadow map, `frameloop="demand"` pre-mount pause behind Wizard, drag-filtered `onPointerMissed` (`e.delta <= 4`), allocation-free `PerfTelemetryBridge`, and scene orchestration |
| `Environments3D.tsx` | 5 architectural environments (`SCEN_HOUSE`, `SCEN_CLUSTER`, `SCEN_OFFICE`, `SCEN_INDUSTRY`, `SCEN_UTILITY`) with selective shadow casting, disabled `ContactShadows` on utility scale, day/night window emission, and PJU street lights |
| `solarLighting.ts` | 24-hour sun/moon trajectory for Indonesia (`-6.2 deg` latitude), allocation-free `computeSolarLightingInto` per-frame helper, 3D Sun sphere + halo + solar arc, and directional shadow casting |
| `CameraRig.tsx` | Smooth damped `camera-controls` choreography (`ISO`, `ROOF`, `BOS_ROOM`, `EXPLODED`, `TOP`), `minDistance: 0.45m`, anti-building-penetration collision (`resolveCameraBuildingCollision`), plus explicit `solarsim:focus-component` zoom (`getComponentFocusPose`, no auto-zoom on single click) |
| `ComponentFocusBeacon.tsx` | Floating vertical 3D location pin + soft billboard halo (`depthTest: false`, `renderOrder` `998-1002`) with `0` idle draw calls |
| `PowerCableFlow.tsx` | Layered anti-collision 3D cable routing (`BatteryDcBreakerBox`, PV string conduits, under-array X-Ray series jumpers + MC4 & parallel homeruns, green-yellow PE grounding cable + earth pit box, battery jumpers, AC MCCB, PLN Exim, 20 kV SUTM gantry) with `isCleanPointerClick` & `onDoubleClick` focus |
| `sceneLayout.ts` | Parametric placement coordinates, `isCleanPointerClick` (`e.delta <= 4`), `dispatchFocusComponent3D`, widened BOS `focusPose` distances (`1.28m - 1.65m`), roof slope decoupling, and BOS equipment room layout |
| `textures.ts` | Procedural `CanvasTexture` generators for solar cells, galvanized steel, concrete, asphalt, and metallic equipment markings |

---

## Procedural CAD Components (`src/components/canvas/components3d/`)

All 19 physical 3D CAD components (plus 4 BPVP K3 & field education topics in the 4-category inspector) are rendered with named hierarchies, smooth exploded-view interpolation, and clickable 2-way HUD synchronization:

- `PVArrayInstanced.tsx` - Instanced PV module array with **X-Ray Panel** transparent cell mode (`0.28` opacity, hidden backsheet) revealing IP68 junction boxes and under-array wiring, aluminum rails (`4.2 m`), mid/end clamps, mounting anchors (`L-Feet`, `Tile Hook`, `Standing Seam Clamp`, `Ballast Block`, `Ground Pile`), MC4 connectors, layer-toggle matrix re-sync, selective tilt-leg shadow optimization, and single-axis solar tracker rotation in `SCEN_UTILITY`.
- `mountingGeometries.ts` - Compact LOD procedural CAD geometries for structural fasteners, clamps, and the BPVP **Ground-Mount concrete pedestal foundation** (`48x48 cm` plinth, `42x42 cm` block, `24x24 cm` galvanized base plate, 2 gussets, and 4x M16 anchor bolts), reducing `SCEN_UTILITY` triangles by **-66.6%** (`393,676` tris) and keeping draw calls at `73` `< 80`.
- `DCCombinerBox3D.tsx` - IP65 enclosure with hinged lid (exploded view), DC fuse holders, DC SPD Type 2, and DC MCB.
- `SCCMppt3D.tsx` - MPPT / PWM Solar Charge Controller with heatsink fins and terminal busbars.
- `HybridInverter3D.tsx` - String / Hybrid / Off-Grid / Central inverter chassis with localized Indonesian exploded front cover (`Penutup Depan (+0.35m) - Klik ganda untuk tutup`), internal PCB/toroid/capacitor detail, and live LCD indicators.
- `BatteryLiFePO43D.tsx` - Modular 48V LiFePO4 / VRLA battery rack with BMS faceplate, inter-module busbars, and clean double-click camera focus on `Front_Breaker_125A`.
- `ACPanelAndKwh3D.tsx` - AC distribution panel (`MCCB`) and PLN Export-Import (`EXIM`) kWh meter.

---

## 5 Calibrated Simulation Scenarios (`v1.0.0`)

| Scenario Key | Scale & Calibrated Preset | Mounting Type | Key Architectural & Load Features |
| :--- | :--- | :--- | :--- |
| `SCEN_HOUSE` | Rumah Tinggal (`4.40 kWp` Hybrid + `10.24 kWh`, `12.40 kWh/day`) | `PITCHED_METAL` / `PITCHED_TILE` | 2-story tropical house (PLN `R1/R2`), movable shade tree, `L-Feet` / `Tile Hook`, calibrated compressor/heating duty cycles |
| `SCEN_CLUSTER` | Perumahan (`26.40 kWp` Hybrid + `46.08 kWh`, `72.89 kWh/day`) | `PITCHED_TILE` | 6-house microgrid cluster along asphalt road corridor, `10` PJU `40W` street lamps, central Power House |
| `SCEN_OFFICE` | Gedung Kantor (`29.00 kWp` On-Grid, `159.31 kWh/day`) | `FLAT_CONCRETE` | 3-story office building (PLN `B2`), rooftop parapet, HVAC chillers, `10 deg` ballasted tilt racks, `86.8%` daytime work load |
| `SCEN_INDUSTRY` | Industri / Pabrik (`92.80 kWp` On-Grid 3-Phase, `831.00 kWh/day`) | `STANDING_SEAM` | Wide-span warehouse roof (`8 deg`, PLN `I2/I3`), skylights, walkways, standing seam clamps, MDP room |
| `SCEN_UTILITY` | Pembangkit PLTS (`585.00 kWp` Ground-Mount, `4,689.00 kWh/day`) | `GROUND_MOUNT` | Fenced solar farm (`15 deg`), concrete pedestal foundations, PE grounding, `20 kV` transformer + SUTM gantry, substation feeder + `20` area lights (`73` draw calls) |

---

<p align="right">
  <sub>Official Release <code>v1.0.0</code> · Live at <a href="https://solarlab3d.vercel.app/simulation.html">solarlab3d.vercel.app/simulation.html</a> · Built by <a href="https://github.com/WBWijaya">Wisnu Budi Wijaya</a> · Assisted by Laksvara AI</sub>
</p>
