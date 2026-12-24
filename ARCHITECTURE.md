# ArkaGraph Pro - Architecture Documentation

## 1. Overview
ArkaGraph Pro (`com.arkagraph.panel` v3.0.0) is a high-performance Adobe After Effects CEP (Common Extensibility Platform) panel for motion designers. It provides advanced easing curves, kinetic typography animations, and procedural camera/layer shake generation.

---

## 2. Global Architecture & Script Pipeline
The CEP panel runs within a Chromium embedded browser environment (CEF) communicating with Adobe After Effects' ExtendScript engine via Adobe CSInterface.

* **Execution Flow:** Scripts are loaded synchronously in `src/index.html` via ordered `<script>` tags under the `window.AG` global namespace.
* **Build System:** `build.js` parses `<script src="...">` tags from `src/index.html`, concatenates all source files, obfuscates the bundle via `javascript-obfuscator`, and outputs production artifacts into `dist/`.
* **Manifest:** `CSXS/manifest.xml` configures CEF arguments (`--enable-nodejs`, `--mixed-context`, `--allow-file-access-from-files`) with panel geometry default 360×700.

---

## 3. Core Modules & Directories

### 3.1 App Core (`src/app/`)
* **`config.js`**: Host method mappings (`AG.hostMethods`).
* **`dom.js`**: Cached DOM element lookups (`AG.dom`).
* **`state.js`**: Global runtime state (`AG.state` containing `engine`, `params`, `loop`, `activeView`, `shake`).
* **`security.js`**: Integrity and runtime license protections.

### 3.2 Graph Engine (`src/engines/`, `src/graph/`, `src/canvas/`)
* **Engines:** Bézier (`bezier.js`), Elastic (`elastic.js`), Bounce (`bounce.js`), Steps (`steps.js`), Wave (`wave.js`), Custom node editor (`custom.js`).
* **Canvas:** High-DPI canvas renderer (`renderer.js`), hit testing (`hitTest.js`), coordinate transformation (`transform.js`), interaction events (`events.js`).
* **Features:**
  * Auto-straighten and axis-snapping on <kbd>Shift</kbd> drag (0°, 90°, 45° tangent snapping).
  * Zoom with <kbd>Ctrl/Alt + Scroll</kbd>, natural container scrolling without modifiers.
  * Undo / Redo history stack (`src/features/history.js`) with fine-grained *Per Point* and batch *Full Curve* modes.
  * Keyboard shortcuts customization (`src/features/shortcuts.js`).

### 3.3 Text Animation Engine (`src/text/`, `host/text/`)
* Kinetic text animators, text preset library (`text-presets.js`), effect presets (`text-effects.js`).
* Direction-aware animators (Up, Down, Left, Right).

### 3.4 Shake Engine (`src/shake/`, `host/shake/`)
* **`src/shake/shake-defaults.js`**: Default configuration schema and parameter boundary definitions.
* **`src/shake/shake-math.js`**: Pure mathematical engine using hash-based deterministic 1D noise (`fract(sin(n*127.1 + seed*311.7) * 43758.5453)`) with smootherstep quintic interpolation. Multi-octave noise, damped harmonic sine, impact shocks, directional bias, and timing envelope evaluations.
* **`src/shake/shake-expression.js`**: ES3-compatible expression generator for After Effects (16.0+). Matches the mathematical output of `shake-math.js` 1:1. Includes marker-driven hit triggers, hold FPS quantization, and additive layer blending.
* **`src/presets/shake-presets.js`**: Catalog of 16 professional motion presets (Subtle Handheld, Cinematic, Impact Hit, Heavy Punch, Earthquake, Explosion, AMV Beat Shake, Glitch Stutter, etc.).
* **`src/shake/shake-preview.js`**: Real-time `requestAnimationFrame` preview monitor with 4 switchable skins (*Viewfinder*, *Card*, *Bir/Beer Mug* with dynamic sloshing physics, *Camera*), ghost trail, live HUD readouts, intensity meter bar, impact flash, and a rolling mini-oscilloscope canvas.
* **`src/shake/shake-ui.js`**: User interface bindings for 3 sub-tabs (*PRESETS*, *MOTION*, *TIMING*), 2D XY Pad crosshair drag, directional chips, link X/Y toggle, and sliders.
* **`src/features/shake.js`**: Controller connecting the UI, expression generator, and ExtendScript host bridge.
* **`host/shake/`**:
  * **`shake-apply.jsx`**: Evaluates target mode (*Layer Transform*, *Shake Null*, *Adjustment Layer*), applies additive position/rotation/scale/skew/opacity expressions, handles 2D vs 3D and separated dimensions, enables motion blur, and wraps execution in a single Undo Group.
  * **`shake-clear.jsx`**: Safely clears only ArkaGraph Shake expressions and removes the `"ArkaGraph Shake Transform"` effect.
  * **`shake-read.jsx`**: Extracts embedded JSON metadata (`// ARKAGRAPH_SHAKE v1 {...}`) from layer expressions to sync settings back to the panel.
  * **`shake-bake.jsx`**: Converts procedural shake expressions into permanent keyframes sampled frame-by-frame across the layer or work area duration.

---

## 4. UI/UX & Responsive Design
* **Design Tokens:** Strict use of CSS variables (`--bg0`..`--bg3`, `--border`, `--text0`..`--text2`, `--accent`, `--axis-x`, `--axis-y`, `--axis-z`).
* **Layout Structure:**
  * Top header bar with anti-tamper wrap (`#header-secure-wrap`).
  * 3-Column Main View tabs (`#main-view-tabs`: `GRAPH | TEXT | SHAKE`).
  * Scrollable middle content areas (`flex: 1; overflow-y: auto;`).
  * Sticky action footers (`#actions`, `#text-actions`, `#shake-actions`) permanently visible at the viewport bottom without scrolling.
  * Compact DPI scaling support via `@media (max-height: 660px)` for 125%-150% Windows display scaling.