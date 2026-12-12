# A·CEIL 3D LAB — experiment 01
Separate preview /3d-lab/, no editor integration, no Supabase changes, no data uploads. Read-only local JSON. Straight measured contours and measured point coordinates; linear geometry only when measured/canvas frames agree. Unknown or outside elements omitted with warning. Height and illustrative profile modes set locally. Three.js 0.180.0 bundled locally; 500 KiB gzip build gate, procedural meshes, capped DPR, event-driven rendering. Not a photorealistic lighting or construction simulation. Real iPhone/WebKit and project acceptance pending. Run node 3d-lab/model.test.mjs. Preview only; do not merge until accepted.

## Experiment 02
11 procedural reference models; known dimensions from user-provided drawings (ALUTAT UD 6/31.55, Fly-Apply 40/50, cornice 112.4/39.7/86, Gamma 35 47.4/35.6/33). Remaining dimensions and fine wall thicknesses illustrative. Real inset polygons in internal/external corner details. Separate RGB wall wash approximation and directional room spotlights; not photometric. User photos not uploaded to the repository or Supabase. Same WebGL renderer and lazy page. Real iPhone visual QA still required.

## Experiment 03 — room presentation
Own implementation inspired by public BRIKA help (https://brika.pro/help/3d/): background/fixture light modes, materials, quality, camera FOV. Inset polygon at 6/25 mm nominal; apertures for spots and independent rail segments when valid, flush faces otherwise. Reuse reference fixture meshes. Track modules spaced illustratively by saved count. Matte/satin/gloss, procedural laminate, low/high rendering; high adds generated environment and bounded spot shadows. No external scene data, AI, photos, texture downloads or Supabase changes. Native browser QA pending. Room scene geometry test runs in build.

## Experiment 04 — own cloud projects
Separate opt-in email/password auth, memory-only session, no Google callback or permission changes. Reuses public anon config and pinned vendor. Restricted fetch allows auth token/logout and GET only for profiles/projects/user; server RLS remains authoritative. Unapproved/inactive/expired or unstarted DEMO denied without mutating demo-session RPC. Metadata pages 50, fetch selected state only, no caching/new tables. JSON fallback. Actual account login requires user test. Archived projects rejected on selection. No project writes.

## Experiment 04.1
Accept empty per-wall arc arrays in saved straight-wall rooms. Nonempty arcs and curved wall types still rejected. Regression tests use synthetic data; actual project geometry verified in memory only, no customer records committed.

## Experiment 05 — phone camera and neutral colors
Fixed-eye gaze (single finger drag, two-finger pinch), ceiling plan framing and pan, external orbit, plus/minus, reset and full-screen viewer on iOS via CSS. Neutral ground light and neutral tone mapper; exact swatch still subject to lighting. White reset sets #fff and neutral wall. Camera tests verify framing, in-room eye, invariant position under drag, pinch bounds. No database writes or new dependencies. Actual mobile interaction requires user QA.

## Experiment 06 — unified room camera
Room orbit no longer uses OrbitControls. Single-pointer rotation, two-pointer pan and pinch, bounded below-ceiling orbit, portrait-safe framing, fixed-eye interior with collision-limited walking. Full-height walls only inside; orbit defaults to no walls, optional 30 cm top wall band. New camera projection and pointer integration tests run in build. iPhone usability remains user-verified.

## Experiment 07 — walk mode
Independent hold-to-walk joystick with collision checks; drag scene to look, tap miniature floor plan to relocate explicitly to any valid interior point, look-up shortcut. Desktop WASD/arrow keys. Movement and map position update without geometry rebuild; release/cancel/blur/mode change stop movement. Tests exercise camera translation, invalid concave destination rejection, map coordinate round-trip. Actual iPhone ergonomics pending.

## Experiment 08
Read wallMarks intervals, sourceVariant/profileColor, explicit fullContourSelected, legacy full-perimeter quantity and insertSelected. Mixed-width membrane and mitered reference meshes. Room/wall overrides are memory-only. Straight ceilingCornices only if aperture fits; L/corner and legacy wall cornice placement reported unsupported. No-insert schematic. No source project changes.

## Experiment 09 — floating wall light
Replace opaque wall wash overlay (nearly same grey as wall) with RGBA vertex gradient on an unlit transparent mesh. Decay over 0.9 m with strongest intensity near ceiling and soft endpoints; only saved floating intervals. Recessed diffuser at +14 mm, no extra point lights, ambient-only disables glow. Visual approximation, not calibrated photometry; iPhone QA pending. Hide profile summary badge when walking to avoid minimap overlap.

## Experiment 10 — presentation
Optional Three.js HDR bloom (EffectComposer, UnrealBloomPass and OutputPass), bounded to 1M render pixels; fast mode unchanged except flush light-line cutouts when safe. Procedural plaster bump, physical clearcoat for gloss, neutral baked contact map near perimeter and fixture centers, wall corner contact shading. Synthetic showcase with mixed floating/shadow edges, cornice and lights. All generated locally, no remote assets or new dependencies. CPU mesh/material tests do not verify shader rendering or iPhone performance. Not calibrated photometry or exact fabrication CAD.

## Experiment 11 — reference for the selected room
Reference snapshots store visual settings, wall overrides and camera per room, in memory only. Choosing a different project clears them; no production or cloud writes. Feature-directed initial eye seeks visible actual perimeter and lighting; manual camera may be saved. Client fullscreen retains navigation and concise warnings, no editor controls. Corrected hollow track light housing, instanced lens facets, color binding and dual spot lights. Synthetic demo remains separate. No claim of photographic realism or iPhone validation.

## Experiment 12
Continuous mitered open-path light diffuser and real recessed channel with hollow side walls, measured widths. Closed/self-crossing paths retain segment fallback; not exact manufacturing models. Optional device-local reference snapshots, hashed project/account and geometry scope, no credentials or full drawing stored; explicit opt-in, clear action. Client PNG and mini-map remain accessible. Floor UV scaled in metres. No cloud writes. Node tests cover channels and storage isolation; actual WebGL visual verification remains pending.

## Experiment 12.1 — startup regression
Initial room option now explicitly uses index 0; normalize selection against room list, isolate reference status errors from room geometry lifecycle, clear stale metrics on genuine geometry failure. Tests execute the actual load/reference functions with simulated DOM including old malformed initial option and throwing storage. No visual changes.

## Experiment 13 — appearance drawer
Shared settings panel moves into expanded viewer, with four tabs, color palettes and native picker, validated HEX/RGB, finish and lighting buttons. Colors and dimmer update scene materials/light intensity without rebuilding geometry; settings snapshots include brightness, previous snapshots default to 100%. Tile texture has 600 mm repeat. No editor/DB changes. Browser visual QA still required before main integration.

## Experiment 14 — LED CCT
Independent floating perimeter temperature and on/off, warm 3000 K, neutral 4000 K, daylight 6500 K; updates existing meshes, wash RGB (alpha unchanged), and emissive materials without geometry rebuild. Main light temperature and library support same presets; unlit cornice remains unlit. Reference saves temperature and switch. Visual color approximations, no photometric calibration. No editor or DB writes.

## Experiment 15 — editor integration preview
Editor tile and room menu open a lazy same-origin iframe dialog. Only a detached allowlisted current drawing snapshot, including unsaved geometry, goes to the viewer via source/origin-checked message; no project/contact/price payload, no auth token, no saves or cloud reads from the embedded viewer. Default reference presentation with fast fallback, client mode, appearance drawer, return to unchanged drawing. Embedded references remain in memory only. Extended lighting is sampled and selected under the existing light budgets. No private BRIKA code or assets used. Full browser/Safari release checklist remains required before production.

## Experiment 15.1 — auth startup guard
Fix reported iPhone UNHANDLEDREJECTION in nomenclature autosave. Initialize permission API at beginning of auth module, deny missing/throwing public API and absent cloud session, preserve account-bound verified snapshot and revocation gates before read and write. Regression tests execute actual save functions both source and minified, including valid write and removal during awaited read. Root cause of missing public global at runtime not independently reproduced in Safari.

## Experiment 16 — room-first framing
Initial interior reference searches for an unobstructed long sightline with floor and ceiling in view at a 90 degree vertical FOV, not an upward-only feature score. Negative pitch enabled; level and ceiling shortcuts. Lower neutral light, reduced bloom and exposure, darker floor materials; small controls, warnings in appearance drawer, settings reserve canvas space on phones. Three.js camera projection regression verifies floor and ceiling on demo and showcase at portrait and landscape aspect. Actual iPhone appearance remains unverified.

## Experiment 16.1 — smooth linear lighting
Replace artificial point-light approximations of LED strips with continuous analytic diffuse illumination maps on walls and floor, using separate non-repeating UVs. Physical spotlights retain softer, lower-power beams. Existing framing and controls unchanged. Diffuse field is a visual approximation, not occlusion-aware photometry; Safari visual verification pending.

## Experiment 16.2 — embedded settings controls
Move the embedded appearance trigger into the editor dialog header, outside the WebGL iframe, with origin/source-checked messaging and state acknowledgement. Permanently mount embedded settings in its dock; use explicit settings-opened class instead of :has layout selectors. Regression tests cover repeated toggles, closing, disabled state and message handshake. No camera, lighting, geometry or database changes. Actual Safari touch/compositing behavior remains to be verified.

## Experiment 16.3 — parent-owned appearance panel
iPhone screenshot showed blank iframe after settings toggle despite state acknowledgement. Parent dialog now owns a shadow-root settings panel, cloned from the same-origin viewer controls, forwards only user control events to those controls, synchronizes values/choices and never toggles iframe layout or resizes WebGL to open/close settings. Client mode closes and disables the parent panel. Safari visual verification remains pending.

## Experiment 16.4 — classic PVC trim
Replace overlapping classic extrusion/flat backing in full room with one mitered, shallow rounded matte PVC surface meeting membrane and wall edges. Nominal 8 mm width retained (not manufacturer verified); maximum protrusion 0.85 mm. Detail library uses matching PVC material and illustrative section. Shadow/floating profiles, camera, lighting and settings unchanged. Safari appearance not independently verified.

## Experiment 16.5 — room material polish
Procedural oak planks with staggered 900 mm joints, 180 mm board widths, independent grain and shallow relief. Presentation uses 512 px maps and subtle floor-wall contact shadows via independent AO UV channel, mobile uses 256 px albedo only. Wall base contact shading and bounded ceiling map calculation. No external textures, no invented architectural objects, no change to embedded appearance panel, framing or light distribution. Actual image quality still requires Safari review.

## Experiment 16.6 — MSD Premium film choice
Appearance → Colors uses current Premium registry in embedded mode and checked built-in snapshot standalone. 137 default entries, 123 with screen swatches, 14 disabled until swatch available. Gradient midpoint approximates color; selection applies color and finish, reference includes code. No catalog, estimate or database writes.

## Experiment 16.7 — installed shadow joint and native magnetic modules
Installed shadow profile keeps 6 mm membrane inset, with shallow dark optical backing (1.5 mm display approximation, not actual profile recess depth). The technical section remains unchanged. Native magnetic line, louver grille and pivot projector use geometry, not photos; selectable appearance in 3D, same saved track locations/count. Illustrative fixture dimensions, no manufacturer-specific claims. No project writes. Actual iPhone appearance requires verification.

## Experiment 16.8 — native fixture finish
Shared diagonal vent grille with alternating instanced slats; recessed matte antiglare baffle and finer trim; track pivot/adapter/collars and beam from actual tilted emitter; contact strips in continuous track. Exact rail identity is carried in read-only snapshot/model, compatible rail orientation and coincident generated fixture suppression prevent visual overlap with explicit custom items (quantities unchanged). Native geometry illustrative. No production or data changes.

## Experiment 16.9 — room canvas integration
One direct 3D button next to the existing room menu in the bottom-right of the drawing canvas; duplicate tile and overflow action removed. Same read-only current-room bridge, no new database writes. VIDEX barrel Ø80 × 84 mm with illustrative inner optic; fingerprint grille Ø150 mm, 2.5 mm visible plate, Ø125 opening, 170 mm hidden platform; outline approximation based on supplied photo. Dedicated reference geometry test added to build. Preview acceptance required before production.

## Experiment 16.10 — wall-attached cornice
Positioned hidden cornice wall marks now cut back the ceiling membrane by 112.4 mm and render the existing 39.7 mm curtain rail cross-section on the exact marked interval. Default white when no color specified. Appearance overrides preserve the physical niche. No added curtain or LED unless separately supported. Corner/end construction is illustrative. Regression test verifies actual ray clearance through the film, wall interval and read-only state.

## 16.11 — windows and doors
Wall menu contains architectural openings, persisted in existing wallMarks and included in history. Ordinary window 140×140 cm, sill 90 cm; panorama 220×220 cm from floor; door 90×210 cm. User-editable width, height, offset and color. Standard illustrative frames/door leaf, opaque daylight-colored glazing (no exterior simulation). Opening height clipped to current 3D room height with warning; straight walls only. No automatic estimate line.

## 16.12 — direct 3D opening editing
Tap a visible wall or existing opening in the embedded viewer. Drag/pinch and presentation mode do not open the editor. Parent-owned editor persists explicit changes to the current room; the scene refreshes without resetting view settings. Architectural marks remain hidden from the measurement canvas. Procedural day/night exterior plate, deeper reveals, layered frames, gaskets, casing and hardware. Not photoreal exterior lighting. Browser/iPhone acceptance required.

## 16.13 — opening finish
Eight quick colors plus a native picker and validated HEX for both window types and doors; existing colors restore when reopened. More realistic glazing beads and seals, slimmer panorama frames, door grain tinted by selected color, sill edges and bounded daylight fill independent of LED intensity. Openings hidden in ceiling-only modes. No exterior photo or physically accurate daylight simulation; final device visual acceptance required.

## 16.14 — opening render polish
Final FXAA after tone mapping, up to 2× render ratio within the existing one-megapixel budget, subtler bloom and glass tint, larger procedural exterior plate, lower window fill. Floating wall wash is clipped to real architectural apertures, avoiding overlay on the frames and glass. Visual acceptance still required.

## 16.15 — window leaves and offset cornice
Wall distance is carried over from the drawing; positive distances locate the rail centerline, with a minimum half-profile width for wall clearance. Zero retains wall-adjacent behavior. Ordinary window has left fixed pane and right inward-hinged sash, panorama has right sliding sash; closed/open/wide settings persist. Handles attached to the moving stile, not glazing. Illustrative mechanism; no collision simulation with furnishings. Production release requested by owner after automated tests.

## 16.16 — curved room preview
Current editor sends canonical solved fullRealSide coordinates in cm; adaptive 1–5 mm simplification bounds mobile complexity (512 edges). Profile intervals expanded over actual curved lengths; original wall IDs retained for overrides and straight-wall openings. Circular rooms use measured diameter and 96 segments; live canvas mapping preserves point fixtures. Curved wall openings not supported. Raw backup curved measurements require the live editor solver. No changes to measurement data or cost calculation.

## 16.17 — rendering polish
Continuous LED wash across adjacent floating profile intervals; curved wall contact shading removes artificial dark seams; continuous plaster UVs along measured curve; linear irradiance follows interpolated normals; opening reveal contact shading and sub-millimetre matte/satin microtexture in high quality; improved fast-mode pixel ratio and client mode automatically selects high quality. Geometry and calculations untouched. Procedural materials, not physical path tracing. Device visual and performance acceptance required.

## 16.18 / v57 — lighting
Presentation mode adds six diffuse skylight samples per largest two windows, baked into independent UV3 light maps on walls, ceiling and floor. Direct window fill is reduced; daylight stays independent of LED dimming. Bounded hemispherical lamp bounce follows lamp dimmer, with softer PCF shadows and two 1024 shadow maps. Fast mode retains existing lighting budget. Approximation only: no solar orientation, occlusion through complex concave geometry, measured lumens or path tracing. No project data changes.

## 16.19 / v58 + v60 + v61 — global preview
Refined optical gaskets, magnetic lens rims, track-head seams and cornice bearings without changing documented dimensions. Three independent artificial-light groups plus existing floating LED; day/night cycling in client mode; two session-only room-scoped appearance variants at a preserved camera pose. HD PNG exports actual scene at up to 2048 px / 2.5 megapixels using presentation rendering and restores live settings. This is a high-resolution raster renderer, not path tracing or a new photorealistic engine. No furniture, project-data or estimate changes. Browser/iPhone visual and PNG acceptance pending.

## 16.20 / v61a — user global-test corrections
Compact single-tap bulb switches and warm/neutral/daylight lamp indicators, mirrored through the embedded parent UI. Wall cornice uses its existing measured centerline; actual white membrane fills the wall-to-near-edge interval, while the rail remains open. Spot intensity reduced; glazing highlights softened, oak contrast improved. Day exterior attempts to load a fixed CC0 Wikimedia Commons garden photograph (https://commons.wikimedia.org/wiki/File:Lawn_and_a_bench_below_yellow-green_trees_under_a_blue_sky,_Kubota_Garden,_Seattle.jpg); neutral diffuse sky fallback for offline/CORS failure. Photo is illustrative and not actual address. External image availability and device visual acceptance not verified.

## 16.21 / v61b — door jamb correction
Door plaster reveal replaced with color-matched full-depth jamb lining ending at the interior wall plane. Connected casing and rebate stop. 4 mm leaf-to-floor clearance retained; illustrative dimensions not manufacturer-specific. No pricing or drawing changes. Future path tracer evaluated separately, not included in this release.

## 16.22 / v62 — photo render (path tracing)
"Фоторендер · path tracing" opens a separate render screen from the 3D view and from client-show mode. The engine is three-gpu-pathtracer 0.0.24 with three-mesh-bvh 0.10.1 on Three.js 0.180.0, all pinned exactly in package.json and installed by the Vercel installCommand. Rendering runs locally on the GPU with no paid APIs and no servers.

- Scene: the current room world is attached to a separate render scene only while a job runs, and restored on cancel, close or error. Camera pose is captured and restored, so the interactive 3D view is not changed.
- Environment: a neutral sky (GradientEquirectTexture) provides indirect light. The raster room environment is not used because the path tracer expects an equirect map.
- Progress: samples are reported as whole passes. Cancel, repeat, save PNG and back to 3D are available. Repeat is available after cancel.
- Quality: "Швидко" and "Висока" presets with adaptive resolution and sample counts. Phones get smaller pixel budgets. GPU support is checked before start (WebGL 2, EXT_color_buffer_float, EXT_float_blend, texture size). If unsupported, the screen shows a note and offers the raster HD render, which is not path tracing.
- Tests: 3d-lab/photo-render.test.mjs (budgets, support check, device detection, job lifecycle, cancel, repeat, fallback, scene restore), run by build-production. Browser flow checked in headless Chrome with SwiftShader only.
- Limits: no real Safari/iPhone test; material realism (satin/glossy canvas, cornice and track detail) not tuned beyond the inherited materials; fast preset is noisy by design; path tracing on SwiftShader is slow, so one GPU pass can block the main thread on CPU-only browsers.


## 16.23 / v62a — embedded photo render UI
Fix overlay stacking above expanded 3D, avoid global embedded header hiding controls, explicit quality selection/start before path tracing, direct normal/client buttons (HD remains separately labelled), close/disable parent settings while modal open, guard resize and raster draw while canvas moved, visible unsupported GPU fallback and context-loss status. Save only completed frame. Real iPhone acceptance pending.

## 16.24 / v62b — path tracing material compatibility
Temporary photo-only material adaptation: strip nonphysical baked emissive fields on alternate UV channels, AO/light/bump maps, convert unsupported basic materials, window glass uses transmission, increase existing luminous diffuser emission. Restore originals on all exits. DenoiseMaterial final display callback with increased sample budgets, tiled progressive rendering yields after each sample call. Timing remains CPU wall-clock submission, not synchronized GPU elapsed. Visual result, real Safari GPU execution and denoiser not verified independently. Geometry unchanged.

## 16.25 / v62c — conservative mobile GPU budget and surface track corners
Phone high preset uses the same 800 px maximum edge as fast, more samples (192 vs 96), <=4 bounces and <=480k pixels. Path tracer texture atlas limited to 256px per layer on phones; 3x3 tiled passes. Desktop unchanged. This lowers memory pressure, at cost of mobile texture detail; context loss is still possible. Continuous open surface-track polylines have one mitered roof and two extruded side rails; independent segments/invalid ribbons still use original fallback. No estimate changes. Device visual and stability acceptance pending.

## 16.26 / v62d — closed track rings and photo surface adaptation
Closed rectangular/rhombus rings now have mitered outer/inner outlines; membrane islands retain contained holes. Photo floor texture approximated by vertex-baked procedural oak (bounded tessellation); ceiling uses selected color without baked contact texture; exterior uses neutral day/night luminous panel without texture array and approximate transparent glazing. These are deliberately conservative workarounds for apparent mobile texture issues, not validated physical appearance. Existing raster materials restored unchanged. Mobile sample budgets unchanged.

## 16.27 / v62e — directly sampled LED illumination
Explicit RectAreaLight sources derived from actual line lengths, widths, positions, selected CCT and brightness, plus existing daytime window openings. These are photo-scene-only, removed on release. Enable MIS for direct sampling. Illustrative intensity, not measured photometry. No changes to validated closed-track corners, raster geometry or pricing. GPU image appearance must be verified on device; unit tests validate source generation/direction only.

## 16.28 / v63 — Photo PRO (raster)
"📷 Photo PRO" replaces the path-tracing entry in normal 3D (quick bar) and in client-show mode. "Фото HD" stays as it was. The lab no longer loads path tracing. Its code (photo-render*.mjs and the v62 materials adaptation) stays in 3d-lab as an experiment, with its tests, and has no user entry point.

Photo PRO is a raster render of the same room, camera pose, colours, materials and lights. It is not path tracing and not AI. It differs from Фото HD in three ways:
- Supersampling: the high preset renders at 2x and accumulates 8 sub-pixel-jittered passes (Halton offsets), so edges and thin fixtures are anti-aliased. The fast preset is a single pass with FXAA.
- Contact occlusion: a GTAO pass in a separate composer adds screen-space contact shadow in corners and around fixtures.
- Progress: the output canvas fills in pass by pass. Progress is real (pass count). Cancel stops the next pass, repeat restarts, and PNG saves the accumulated frame.

Output PNG long edge is at most 2048 px. Render buffers: desktop 12 MP, phone 4.2 MP. Phone output is at most 1.2 MP and has no supersampling. Temporary state (composer, GTAO targets, view offset, renderer size and pixel ratio, quality rebuild) is released on finish, cancel, close and error. The renderer canvas is never moved into the overlay. A rebuilt room gets draw(), so wall and ceiling visibility match Фото HD.

Measured in headless Chrome with SwiftShader (CPU, not a phone or real GPU), desktop viewport 1280x800: Фото HD 1.8 s for 1973x1267; Photo PRO fast 1.1 s for 1600x1027 (1 pass); Photo PRO high 17.4 s for 1973x1267 (8 passes at 2x). iPhone 13 emulation in Chromium (not Safari): fast 1.6 s for a phone-size frame, no errors. These are not device timings.

Visible difference against Фото HD at the same camera: cleaner outlines and no speckle on the chandelier ring. Geometry lines inside the fixture, which HD loses to aliasing, are visible. Lighting, materials and tone are close to HD. This is a modest improvement, not a large one. Whether to keep it is for the user to judge on real devices.

Tests: 3d-lab/photo-pro.test.mjs (budgets, support check, jitter, lifecycle with progress and running-average weights, cancel, GPU error, rebuild failure with no half-applied state). 3d-lab/photo-embedded.test.mjs checks the Photo PRO screen and lab wiring.

Not done in v63: HDRI or PBR material packs (no permitted local assets and no network access in this environment), tuning of satin, gloss, wood and wall textures, exterior landscape changes, lighting-type coverage beyond the default room, and any Safari or iPhone device test. The context-loss hook is wired (webglcontextlost calls the screen) but not exercised in a browser test.


## 16.29 / v63a — unified photo export
Single visible «Зберегти фото» entry in normal 3D and client view, automatic existing high Photo PRO preset (mobile 1280px edge, 4 passes, GTAO and FXAA; desktop 2048px cap, 8 passes and 2x supersampling subject to budget). No quality selector or duplicate HD button. Standard HD retained internally as fallback only. Save enabled only after completion. Repeat guarded while busy; overlay overflow preserved. Construction export remains separate. No material, geometry or pricing changes. Real iPhone acceptance for simplified UI pending.

## 16.30 / v63b — native PNG sharing
Prepare the PNG File after the last render pass, before the share gesture. Native Web Share file payload invoked synchronously on click, no uploads or public URLs. Native app selection depends on installed apps and browser support; unsupported browsers retain download. Abort is not an error. Pending share guards repeat/back/save; stale encode results ignored. Same-origin iframe explicitly allows web-share. Actual iPhone share sheet needs user verification.
