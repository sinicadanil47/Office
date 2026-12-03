# Office — 3D asset inventory (main)

Audit baseline: `main` at `ccf8a7627ab4469022d544edc28aa266a45981f6` (2026-12-03).

This document records what is present in the repository and in the current `index.html` implementation. It does not claim that every asset has been rendered and visually tested in a live browser.

## 1. External 3D files tracked by Git

| Path | Size | Role / verified usage |
|---|---:|---|
| `models/Cartoon_Office_Pack_Free_All.fbx` | 612,172 B | External furniture pack loaded by Dev3D through FBXLoader; each mesh is exposed as a separate furniture library entry. |
| `models/Cartoon_Office_Pack_Atlas.png` | 32,559 B | Texture atlas loaded by Dev3D and applied to furniture meshes when available. |
| `models/Typing.glb` | 3,417,388 B | Employee character loaded by Dev3D; animation clips are retained and used by the preview/game preset code. |
| `models/Characters/Texture.png` | 5,846 B | Character texture file tracked in the repository. The current Dev3D loader explicitly loads `Typing.glb`; this PNG is not referenced in that loader path. |

There are also one-byte placeholder files `models/1`, `models/Characters/1`, and `assets/A`; they are not usable 3D assets.

## 2. Other tracked visual assets

- `assets/desk_level_1.svg` … `desk_level_4.svg`: four desk-level illustrations.
- `assets/employee_coffee.svg`, `employee_sleep.svg`, `employee_walk.svg`, `employee_work.svg`: employee-state illustrations.
- `assets/telegram-welcome.jpg`: Telegram welcome image.
- `textures/basement_floor.PNG`, `basement_wall_left.PNG`, `basement_wall_right.PNG`: basement environment textures.

These are not separate 3D geometry files.

## 3. Procedural 3D models implemented in `index.html`

The following model families are created in code rather than stored as standalone GLB/FBX files:

### Corporate specializations

| Development node / type | Current model implementation | Status from code |
|---|---|---|
| `itservice` | `createITServiceDiagnosticsBay()` | Dedicated diagnostics/service bay prototype; 1×1 floor tile. |
| `itdev` | `createITBranchPrototype("itdev")` | Dedicated programmer workstation with dual displays and laptop; 1×1 prototype. |
| `itinfra` | `createITInfrastructure()` | Detailed server-rack infrastructure; 1×1 floor tile. |
| `itsec` | `createCyberSecurityCenter()` | Dedicated cybersecurity model is called by the IT prototype factory. |
| `mediaads` | `createAdvertisingStation()` | Dedicated advertising workstation. |
| `mediastudio` | `createContentStudio()` | Dedicated content-production workstation. |
| `agencyteam` | No dedicated `agencyteam` constructor or distinct model key found | The agency staff system can assign staff to existing `agency_project`, `agency_studio`, or `agency_contract_hub` seats. This is functional reuse, not a unique team model. |
| `agencylarge` | `createAgencyProjectZone2x1()` and `createAgencyWorkplaceModel()` | Large-project workspace plus separate contract-hub model path; 2×1 project zone. |
| `trademarket` | `createTradingTerminal()` | Dedicated trading workstation. |
| `investportfolio` | `createInvestmentTerminal()` / `createInvestmentTerminalStand()` | Investment terminal has a dedicated 1×1 stand, approach zone, animation and interaction metadata. |

Additional agency models: `createFilmStudio2x1()` builds a 2×1 film studio with chroma wall, lights, camera, playback cart and microphone. `createAgencyProjectZone2x1()` builds a 2-seat coworking/project island. `createMajorContractsHQ2x1()` supplies the large-contract headquarters. They are selected by `createAgencyWorkplaceModel()` for `agency_studio`, `agency_project`, and `agency_contract_hub` respectively.

### General office / building models

The code also contains procedural constructors for reception, manager desk, office furniture, decor, wall/door systems, paintings, potted plants, bookshelves, employee/NPC models, agency staff badges, and sysadmin character/workstation models. The sysadmin workstation is assembled by `createSysadminDeskModel()` and integrated by `createSysadminFurniture()`.

The floor environment is also procedural: room/floor geometry, basement cutaway, upper-floor walls, windows, lighting, and decoration are assembled at runtime.

## 4. Development-map coverage

The current development graph contains five specialization roots and these terminal nodes:

- IT: `it` → `itservice` → `itdev` → `itinfra` → `itsec`
- Media: `media` → `mediaads` → `mediastudio`
- Agency: `agency` → `agencyteam` → `agencylarge`
- Trade: `trade` → `trademarket`
- Investment: `invest` → `investportfolio`

The graph is defined in `DEVELOPMENT_NODES` and `DEVELOPMENT_EDGES`. Stage nodes I–X are progression milestones, not each a separate physical office object.

## 5. Confirmed integration and limitations

- `createITBranchModel()` and `createBusinessBranchModel()` place specialization prototypes in the 3D scene.
- Dev3D loads the FBX furniture pack and the `Typing.glb` employee model asynchronously.
- Dev3D reports partial or failed external asset loads and keeps procedural prototypes available.
- Dev3D custom presets are persisted in browser `localStorage` under `office_custom_presets`; they are not tracked as repository model files and are not automatically shared across users.
- The latest mainline investment terminal explicitly declares a 1×1 footprint, no chair, and a required approach point.
- The latest mainline commit changes investment-terminal materials to a light premium palette.

Not verified by this repository-only audit: visual quality on device, all model-loader network responses, collision/approach behavior for every prototype, every preset's saved geometry, and performance under a full populated office.

## 6. Next implementation priorities

1. Build a runtime asset registry/diagnostic report from the actual constructors and loader results so the developer can distinguish external assets, procedural prototypes, missing assets and unused files.
2. Verify every development node's model mapping and confirm its physical footprint, rotation, approach point and employee/staff integration.
3. Check model dimensions against floor height and grid footprint; fix mismatches without changing established art direction.
4. Identify missing or weak specialization models only after confirming there is no equivalent constructor or preset already present.
5. Implement a distinct agency-team physical model or explicitly keep the current shared-seat design; the development node currently has no dedicated `agencyteam` model.
6. Add focused regression checks for model loading, placement, rotation, collision/approach paths, and saved presets before changing the main scene.

## Audit note

This inventory is deliberately conservative: it lists model constructors and file references confirmed in the current mainline source. A constructor being present does not by itself prove that its model is reachable from the live shop, development unlock flow, or every saved game state; those runtime paths require a separate integration test.
