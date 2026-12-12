# SolarSim 3D CAD - Standalone 3D Simulation Architecture

Technical guide for the interactive **React Three Fiber + Three.js** 3D Solar PV CAD simulator inside `solarsim-3d-cad`.

## Direct Standalone Entry

| Entry | Live URL | URL Path | Behavior |
| :--- | :--- | :--- | :--- |
| **Full Guided Studio** | [`solarlab3d.vercel.app/`](https://solarlab3d.vercel.app/) | `/` (`index.html` -> `src/main.tsx`) | Launches the 3-step Guided Design Wizard (`DesignWizard.tsx`) over a pre-mounted demand-paused 3D scene (`frameloop="demand"`) with smooth unblur transition and 6-step onboarding tour before entering the full CAD HUD |
| **Standalone 3D Viewport** | [`solarlab3d.vercel.app/simulation.html`](https://solarlab3d.vercel.app/simulation.html) | `/simulation.html` (`simulation.html` -> `src/simulation-main.tsx`) | Bypasses the initial wizard modal (`setHasCompletedWizard(true)`) and opens directly into the 3D CAD workspace |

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

- `PVArrayInstanced.tsx` - Instanced PV module array with **X-Ray Panel** transparent cell mode (`0.28` opacity, hidden backsheet) revealing IP68 junction boxes and under-array wiring, aluminum rails (`4.2 m`), mid/end clamps, mounting anchors (`L-Feet`, `Tile Hook`, `Standing Seam Clamp`, `Ballast Block`, `Ground Pile`), MC4 connectors, and single-axis solar tracker rotation in `SCEN_UTILITY`.
- `mountingGeometries.ts` - Compact LOD procedural CAD geometries for structural fasteners, clamps, and the BPVP **Ground-Mount concrete pedestal foundation** (`48x48 cm` plinth, `42x42 cm` block, `24x24 cm` galvanized base plate, 2 gussets, and 4x M16 anchor bolts), reducing `SCEN_UTILITY` triangles by **-66.6%** (`393,676` tris) and keeping draw calls at `73` (normal) and `74` (X-Ray) `< 80`.
- `DCCombinerBox3D.tsx` - IP65 enclosure with hinged lid (exploded view), DC fuse holders, DC SPD Type 2, and DC MCB.
- `SCCMppt3D.tsx` - MPPT / PWM Solar Charge Controller with heatsink fins and terminal busbars.
- `HybridInverter3D.tsx` - String / Hybrid / Off-Grid / Central inverter chassis with removable front cover, internal PCB/toroid/capacitor detail, and status indicators.
- `BatteryLiFePO43D.tsx` - Modular 48V LiFePO4 / VRLA battery rack with BMS faceplate and inter-module busbars.
- `ACPanelAndKwh3D.tsx` - AC distribution panel (`MCCB`) and PLN Export-Import (`EXIM`) kWh meter.

---

## 5 Simulation Scenarios

| Scenario Key | Scale | Mounting Type | Key Architectural & Shading Features |
| :--- | :--- | :--- | :--- |
| `SCEN_HOUSE` | Residential (1.3 - 10 kWp) | `PITCHED_METAL` / `PITCHED_TILE` | 2-story tropical house, movable shade tree, `L-Feet` or `Tile Hook` mounting |
| `SCEN_CLUSTER` | Perumahan (15 - 60 kWp) | `PITCHED_TILE` | 7-house cluster along asphalt road and sidewalk corridor, 7 PJU street lamps, central Power House |
| `SCEN_OFFICE` | Gedung Kantor (20 - 150 kWp) | `FLAT_CONCRETE` | 3-story office building, rooftop parapet, lobby atrium, HVAC chillers, ballasted tilt racks |
| `SCEN_INDUSTRY` | Industri / Pabrik (150 kWp - 1 MWp) | `STANDING_SEAM` | Wide-span warehouse roof, skylights, maintenance walkway, standing seam clamps, MDP room |
| `SCEN_UTILITY` | Pembangkit PLTS (> 1 MWp) | `GROUND_MOUNT` | Fenced solar farm, concrete pedestal foundations with M16 anchor bolts, green-yellow PE grounding, 20 kV transformer + SUTM gantry, optional single-axis tracker |

---

<p align="right">
  <sub>Pre-Release <code>v1.0.0-rc.3</code> · Live at <a href="https://solarlab3d.vercel.app/simulation.html">solarlab3d.vercel.app/simulation.html</a> · Built by <a href="https://github.com/WBWijaya">Wisnu Budi Wijaya</a> · Assisted by Laksvara AI</sub>
</p>
