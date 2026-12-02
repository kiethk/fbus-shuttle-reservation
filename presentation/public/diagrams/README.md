# Drop-in Diagram Assets (`public/diagrams/`)

When presenting in **Blueprint / Original Asset** mode inside the Architecture Studio or Swimlane Studio, `DiagramStudioFrame` automatically checks for exported Draw.io diagrams in this directory before falling back to the built-in interactive SVG vector blueprint.

Resolution priority for each tab:
1. `<assetBaseName>.svg` (preferred for razor-sharp infinite zoom on projectors)
2. `<assetBaseName>.png` (high-DPI fallback, 2x–3x export recommended)
3. Built-in high-resolution SVG blueprint (automatic fallback — zero broken images)

## Exact Supported Filenames

### Chapter 3 — Architecture & Context Studio
- `system-architecture.svg` or `system-architecture.png`
- `context-diagram.svg` or `context-diagram.png`
- `use-case-diagram.svg` or `use-case-diagram.png`

### Chapter 4 — Core Swimlane Flows
- `swimlane-auth-payos.svg` or `swimlane-auth-payos.png`
- `swimlane-atomic-booking.svg` or `swimlane-atomic-booking.png`
- `swimlane-cancel-promote.svg` or `swimlane-cancel-promote.png`
- `swimlane-boarding-depart.svg` or `swimlane-boarding-depart.png`
