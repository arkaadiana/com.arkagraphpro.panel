# ArkaGraph Pro

An all-in-one motion design toolkit for **Adobe After Effects** — combining precision curve editing, kinetic text tools, procedural shake, creative layer effects, a 4-mode asset vault (Precomps, Icons, SFX & 3D Mockups), a layer inspector, and built-in auto-updates.

![After Effects](https://img.shields.io/badge/After%20Effects-2019--2025%2B%20(2024%2B%20Recommended)-9999FF?style=flat-square&logo=adobeaftereffects&logoColor=white)
![Latest Release](https://img.shields.io/github/v/release/arkaadiana/com.arkagraphpro.panel?style=flat-square&color=00D2A8)
![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)

---

## Key Features

### Graph & Anchor Editor
- **6 Interpolation Engines:** Bézier, Elastic, Bounce, Steps, Wave, and Custom node curves.
- **Value & Speed Graph Modes:** Real-time switching (`G`), curve sync from AE keyframes, mirror/flip (`Ctrl+M`), reference ghost overlay, undo/redo, expression looping, posterize time, and smart keyframe baking.
- **Modifiers & Rig Helpers:** Curve-distributed stagger, centered parent null creation, and direct CSS `cubic-bezier()` copy/paste.
- **Mask-Aware Anchor & Align:** 9-point anchor mover, layer alignment, and paragraph controls that respect active masks.

### Text Suite
- **4 Dedicated Modes:** Animation, Effects, Editorial Layouts, and Text Splitter (`Character`, `Word`, `Line`).
- **Non-Destructive Presets:** Live previews with customizable styling (including non-destructive **Typewriter Cursor** with full per-character color, bold, italic & font editing).

### Shake FX
- **Procedural Camera & Layer Shake:** Preset library, custom motion/timing controls, live monitor preview, marker sync, baking, and one-click clear.

### Studio
- **Creative Layer Generators:** Built-in Brush Doodles, Cutout, and Transition presets.

### Vault Asset Hub (4 Modes)
- **Precomps:** Save and reuse `.aep` precomps (`Alt+V` / `Alt+Shift+V`) with auto-thumbnails, custom categories, and confirmation modals.
- **Icons:** 2,200+ offline **Lucide** icons plus online **Iconify** search imported as native editable AE Shape Layers.
- **SFX Hub:** Built-in audio browser & player with **ArkaSFX** downloadable multi-volume packs (`Vol 1–4`), background alerts for new packs, local custom folders, and **Openverse CC0** online search.
- **3D Device Mockups:** 4 bundled native `.glb` rigs (**Pro Phone**, **Ultrabook 14** with hinge control, **Studio Display**, **Retro CRT TV**) featuring Lite/Full/Custom presets, adaptive 360°-safe glass glare, bezel shadow, studio lights, and `Selected → Screen` auto-fit (`Fill` / `Fit` / `Scale`).

### Productivity & Workflow
- **Layer Inspector:** Scan selected layers to inspect, edit, toggle, focus, or remove active ArkaGraph presets, expressions, shake rigs, and overlays.
- **Command Palette (`Ctrl+K`):** Instant search across tools, presets, assets, and settings.
- **In-App Auto-Updater & Rollback:** Check for updates, switch to previous releases, view concise per-version changelogs (`What's New`), and report bugs directly inside After Effects — with a dedicated download/install progress modal.
- **Customizable & Responsive UI:** Multiple themes, custom image/GIF graph backgrounds, configurable shortcuts, bilingual **EN / ID** interface, interactive pointer tour, and responsive icon modes for narrow docked panels.

---

## Compatibility

| After Effects Version | Status | Notes |
|---|---|---|
| **AE 2024+ (v24.0+)** | Recommended | Full support including native `.glb` 3D Mockups (Advanced 3D renderer). |
| **AE 2022 – 2023 (v22.0 – v23.x)** | Supported | Core features work normally; native `.glb` 3D Mockups require AE 2024+. |
| **AE 2019 – 2021 (v16.0 – v18.x)** | Legacy | Change `CSXS 11.0` → `9.0` in `CSXS/manifest.xml`; 3D GLB Mockups not supported. |

---

## Installation

Download the latest release from **[GitHub Releases](https://github.com/arkaadiana/com.arkagraphpro.panel/releases/latest)**.

### Option 1: ZXP Installer (Recommended)
1. Install **[aescripts ZXP Installer](https://aescripts.com/learn/zxp-installer/)** (or Anastasiy's Extension Manager).
2. Drag and drop `ArkaGraph_Pro_vX.X.X.zxp` into the installer window.
3. Restart After Effects and open **Window → Extensions → ArkaGraph**.

### Option 2: Manual Install
1. Download `ArkaGraph_Pro_vX.X.X.zip` (or rename `.zxp` to `.zip`) and extract it into a folder named `com.arkagraph.panel`.
2. Ensure `CSXS/manifest.xml` sits directly inside `com.arkagraph.panel/CSXS/manifest.xml`.
3. Move the folder to your Adobe CEP extensions directory:
   - **Windows (All Users):** `C:\Program Files (x86)\Common Files\Adobe\CEP\extensions\`
   - **Windows (Current User):** `%APPDATA%\Adobe\CEP\extensions\`
   - **macOS (All Users):** `/Library/Application Support/Adobe/CEP/extensions/`
   - **macOS (Current User):** `~/Library/Application Support/Adobe/CEP/extensions/`
4. Restart After Effects and open **Window → Extensions → ArkaGraph**.

For full troubleshooting and legacy AE CC 2019–2021 setup, see [`zxp/installation_guide.txt`](zxp/installation_guide.txt).

---

## Essential Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+K` | Open Command Palette |
| `Ctrl+R` | Reload panel UI & AE host scripts |
| `G` | Toggle Value / Speed Graph |
| `Ctrl+Z` / `Ctrl+Y` | Undo / Redo curve edit |
| `Ctrl+M` | Mirror / Flip curve |
| `Alt+V` | Save selected Precomp to Vault |
| `Alt+Shift+V` | Open Vault tab |

---

## Updating & Rollback

Open **Settings → Extension Updates** inside ArkaGraph to:
- Check for and install the latest release directly (1-click in-place install, including Windows UAC elevation when installed in Program Files).
- View **What's New** highlights or browse **Versions** to rollback cleanly — your Vault precomps, SFX packs, and settings stay intact.
- Click **Report Bug** to open an issue or contact support.

---

## Documentation

- [`ARCHITECTURE.md`](ARCHITECTURE.md) — Project architecture & module overview
- [`docs/RELEASE_AND_UPDATER.md`](docs/RELEASE_AND_UPDATER.md) — Release packaging, ZXP signing, dev/production workflow & updater guide
- [`zxp/installation_guide.txt`](zxp/installation_guide.txt) — End-user installation & quick start guide

---

## Contributing & Contact

Contributions, bug reports, and feature ideas are welcome:
1. **Fork** this repository.
2. Create a new **branch** for your feature or fix.
3. Submit a **Pull Request** with a clear description of your changes.

For bugs, feedback, or inquiries:
- **GitHub Issues:** [Open an issue](https://github.com/arkaadiana/com.arkagraphpro.panel/issues/new)
- **Instagram:** [@4rrka](https://www.instagram.com/4rrka/)

---

## License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.
