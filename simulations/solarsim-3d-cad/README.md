# SolarSim 3D CAD - Standalone 3D Simulation Architecture

Technical guide for the interactive **React Three Fiber + Three.js** 3D Solar PV CAD simulator inside `solarsim-3d-cad`.

## Direct Standalone Entry

| Entry | Live URL | URL Path | Behavior |
| :--- | :--- | :--- | :--- |
| **Full Guided Studio** | [`solarlab3d.vercel.app/`](https://solarlab3d.vercel.app/) | `/` (`index.html` -> `src/main.tsx`) | Launches the 3-step Guided Design Wizard (`DesignWizard.tsx`) and onboarding tour over the live 3D scene before entering the full CAD HUD |
| **Standalone 3D Viewport** | [`solarlab3d.vercel.app/simulation.html`](https://solarlab3d.vercel.app/simulation.html) | `/simulation.html` (`simulation.html` -> `src/simulation-main.tsx`) | Bypasses the initial wizard modal (`setHasCompletedWizard(true)`) and opens directly into the 3D CAD workspace |

Run standalone mode locally:

```bash
npm run dev:simulation
```

---

## 3D Scene Architecture (`src/components/canvas/`)

| Module | Responsibility |
| :--- | :--- |
| `SolarCanvas.tsx` | Root R3F `<Canvas>`, adaptive DPR tiering, performance telemetry (`window.__SOLARSIM_PERF__`), lighting rig, and scene orchestration |
| `Environments3D.tsx` | 5 architectural environments (`SCEN_HOUSE`, `SCEN_CLUSTER`, `SCEN_OFFICE`, `SCEN_INDUSTRY`, `SCEN_UTILITY`) with day/night window emission and PJU street lights |
| `solarLighting.ts` | 24-hour sun/moon trajectory for Indonesia (`-6.2 deg` latitude), 3D Sun sphere + halo + solar arc, and directional shadow casting |
| `CameraRig.tsx` | Smooth damped `camera-controls` choreography (`ISO`, `ROOF`, `BOS_ROOM`, `EXPLODED`, `TOP`) plus macro zoom (`getComponentFocusPose`) down to `0.32 m` |
| `ComponentFocusBeacon.tsx` | Animated 3D target reticle and highlight ring when inspecting any of the 19 educational components |
| `PowerCableFlow.tsx` | Semantic color-coded 3D energy flow tubes (DC PV `#F59E0B`, DC Battery `#10B981`, AC Load `#06B6D4`, Grid PLN `#8B5CF6`, Fault `#EF4444`) |
| `sceneLayout.ts` | Parametric placement coordinates, roof slope decoupling (`roofTiltDeg` vs `pvTiltDeg`), and BOS equipment room layout |
| `textures.ts` | Procedural `CanvasTexture` generators for solar cells, galvanized steel, concrete, asphalt, and metallic equipment markings |

---

## Procedural CAD Components (`src/components/canvas/components3d/`)

All 19 educational components are rendered procedurally in 3D with named hierarchies, smooth exploded-view interpolation, and clickable 2-way HUD synchronization:

- `PVArrayInstanced.tsx` - Instanced PV module array, aluminum rails (`4.2 m`), mid/end clamps, mounting anchors (`L-Feet`, `Tile Hook`, `Standing Seam Clamp`, `Ballast Block`, `Ground Pile`), MC4 connectors, and single-axis solar tracker rotation in `SCEN_UTILITY`.
- `mountingGeometries.ts` - Merged procedural CAD geometries for structural fasteners and clamps to keep `SCEN_UTILITY` draw calls under `80` (`72` measured draw calls in QA V3).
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
| `SCEN_CLUSTER` | Microgrid (15 - 60 kWp) | `PITCHED_TILE` | 7-house cluster along asphalt road and sidewalk corridor, 7 PJU street lamps, central Power House |
| `SCEN_OFFICE` | Commercial (20 - 150 kWp) | `FLAT_CONCRETE` | 3-story office building, rooftop parapet, lobby atrium, HVAC chillers, ballasted tilt racks |
| `SCEN_INDUSTRY` | Industrial (150 kWp - 1 MWp) | `STANDING_SEAM` | Wide-span warehouse roof, skylights, maintenance walkway, standing seam clamps, MDP room |
| `SCEN_UTILITY` | Utility (> 1 MWp) | `GROUND_MOUNT` | Fenced solar farm, grounded galvanized steel piles, optional single-axis tracker, central inverter station |
