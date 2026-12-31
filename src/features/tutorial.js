(function (root) {
    'use strict';

    const AG = root.AG = root.AG || {};

    const I18N = {
        en: {
            badge: 'Tour',
            skip: 'Skip',
            back: 'Back',
            next: 'Next',
            finish: 'Done',
            skippedMsg: 'Tutorial skipped · Reopen via ? or Settings',
            doneMsg: 'Tour complete ✓',
            steps: [
                {
                    id: 'nav',
                    view: 'graph',
                    drawer: null,
                    target: '#main-view-tabs',
                    title: 'Main Workspaces',
                    desc: 'Switch between Graph curves, Text suite, Shake FX, Studio FX, and Asset Vault.',
                    tags: ['Graph', 'Text', 'Shake', 'Studio', 'Vault'],
                    keywords: ['workspace', 'tabs', 'navigation', 'graph', 'text', 'shake', 'studio', 'vault', 'navigasi', 'halaman utama']
                },
                {
                    id: 'engines',
                    view: 'graph',
                    drawer: null,
                    target: '#engine-tabs',
                    title: 'Curve Engines (Keys 1–6)',
                    desc: 'Pick Bézier, Elastic, Bounce, Steps, Wave, or sculptable Custom nodes using keys 1–6.',
                    tags: ['Bézier', 'Elastic', 'Bounce', 'Steps', 'Wave', 'Custom'],
                    keywords: ['bezier', 'elastic', 'bounce', 'steps', 'wave', 'custom', 'easing', 'spring', 'shortcut 1-6', 'kurva', 'pantul', 'tangga']
                },
                {
                    id: 'canvas',
                    view: 'graph',
                    drawer: null,
                    target: '#canvas-wrap',
                    title: 'Value / Speed Graph & Sync',
                    desc: 'Drag curve handles, toggle Value | Speed (G), Sync AE keyframes, Undo/Redo, or Flip. Ctrl+Scroll zooms.',
                    tags: ['Value | Speed (G)', 'Sync AE', 'Flip', 'Ctrl+Scroll'],
                    keywords: ['value graph', 'speed graph', 'sync ae', 'read keyframe', 'undo', 'redo', 'flip', 'mirror', 'zoom', 'handle', 'kecepatan', 'tarik kurva']
                },
                {
                    id: 'tune',
                    view: 'graph',
                    drawer: 'tune',
                    target: '#graph-drawer-tray',
                    title: 'Tune Drawer (Precision & CSS)',
                    desc: 'Use Sym/Flat/Snap, paste CSS cubic-bezier(), adjust physics sliders, sculpt Custom nodes, or Copy AE Expr.',
                    tags: ['Sym / Flat / Snap', 'CSS Input', 'Copy AE Expr'],
                    keywords: ['tune', 'precision', 'sym', 'flat', 'snap', 'cubic-bezier', 'css', 'copy expr', 'overshoot', 'amplitude', 'frequency', 'setelan kurva', 'salin ekspresi']
                },
                {
                    id: 'modifiers',
                    view: 'graph',
                    drawer: 'modifiers',
                    target: '#graph-drawer-tray',
                    title: 'Modifiers, Stagger & Parent Null',
                    desc: 'Bake Steps, Posterize FPS, Loop In/Out cycles, Stagger layers/keys (optional Curve), or add center Parent Null.',
                    tags: ['Bake', 'Posterize', 'Loop', 'Stagger', 'Parent Null'],
                    keywords: ['bake steps', 'posterize', 'fps', 'loop', 'cycle', 'pingpong', 'continue', 'offset', 'stagger', 'cascade', 'parent null', 'center null', 'ulang', 'jeda']
                },
                {
                    id: 'anchor',
                    view: 'graph',
                    drawer: 'anchor',
                    target: '#graph-drawer-tray',
                    title: 'Anchor, Align & Paragraph Suite',
                    desc: 'Switch Pivot (3×3 grid & Auto Content bounds), Align Layers (Comp vs Selection), or Text Paragraph justification cleanly.',
                    tags: ['3×3 Pivot', 'Align Layers', 'Paragraph', 'Auto Bounds'],
                    keywords: ['anchor point', 'pivot', 'poros', '3x3 grid', 'bounds', 'align', 'center', 'selection', 'paragraph', 'justify', 'preserve position', 'lock z', 'rata kiri kanan tengah']
                },
                {
                    id: 'presetsActions',
                    view: 'graph',
                    drawer: null,
                    target: '#actions',
                    title: 'Presets & Apply Dock',
                    desc: 'Pick or Save custom curves (or + New categories), then Apply (Ctrl+Enter), Bake (Ctrl+B), Clear Expr (confirm), or Reset.',
                    tags: ['Save Preset', 'Ctrl+↵ Apply', 'Bake', 'Clear Expr'],
                    keywords: ['curve preset', 'save preset', 'apply curve', 'ctrl+enter', 'bake keys', 'ctrl+b', 'clear expr', 'reset', 'simpan kurva', 'terapkan']
                },
                {
                    id: 'textAnim',
                    view: 'text',
                    textSub: 'animation',
                    target: '#text-anim-sub-view .ag-search-bar-row',
                    title: 'Text Animation & Category Sidebar',
                    desc: 'Preview adapts to Char / Word / Line. Browse Clean, Kinetic & Ads / Pro presets, or switch Sidebar ↔ Top view here.',
                    tags: ['Char/Word/Line', 'Ads / Pro', 'Sidebar ↔ Top'],
                    keywords: ['text animation', 'animasi teks', 'search', 'cari', 'sidebar', 'atomx', 'chips', 'character', 'word', 'line', 'karakter', 'kata', 'baris', 'kinetic', 'amv', 'ads']
                },
                {
                    id: 'textTuning',
                    view: 'text',
                    textSub: 'animation',
                    selectSampleTextPreset: true,
                    target: '#text-preset-tweak-card',
                    title: 'Text Preset Live Tuning',
                    desc: 'Click any preset to tune Duration, Power, Stagger Delay, Direction, Tracking, Scale, Blur, or Cursor style in real time.',
                    tags: ['Duration & Power', 'Blur & Tracking', 'Direction'],
                    keywords: ['text tuning', 'duration', 'power', 'stagger', 'delay', 'direction', 'tracking', 'start scale', 'blur', 'cursor', 'in out', 'durasi', 'arah']
                },
                {
                    id: 'textEffect',
                    view: 'text',
                    textSub: 'effect',
                    target: '#text-effect-sub-view .text-presets-wrap',
                    title: 'FFX Text Effects',
                    desc: 'Apply one-click stylized text effects like Glow, CRT Glitch, Halftone, RGB Chromatic Split, and Dropshadow.',
                    tags: ['FFX', 'Glow & CRT', 'RGB Split'],
                    keywords: ['text effect', 'ffx', 'glow', 'crt', 'halftone', 'rgb split', 'chromatic', 'outline', 'shadow', 'efek teks', 'bersinar']
                },
                {
                    id: 'textLayout',
                    view: 'text',
                    textSub: 'layout',
                    target: '#layout-customizer-deck',
                    title: 'Typography Layouts & Font Scan',
                    desc: 'Build poster/title compositions in 1 click. Scan installed system fonts, adjust Font Scale, Shape style, and Ratio framing.',
                    tags: ['Font Scan', 'Editorial', 'Aspect Ratio'],
                    keywords: ['layout', 'typography', 'editorial', 'font scan', 'system font', 'aspect ratio', 'artboard', 'poster', 'tipografi', 'deteksi font', 'font']
                },
                {
                    id: 'textSplit',
                    view: 'text',
                    textSub: 'split',
                    target: '#text-split-sub-view .split-card',
                    title: 'Split Text Tool',
                    desc: 'Break a text layer into separate Character, Word, or Line layers with Alignment, Original action, Stagger & Center Anchor.',
                    tags: ['Char / Word / Line', 'Stagger', 'Split'],
                    keywords: ['split text', 'pisah teks', 'break apart', 'per character', 'per word', 'per line', 'pecah kata', 'pecah baris', 'alignment']
                },
                {
                    id: 'shakePreview',
                    view: 'shake',
                    shakeSub: 'presets',
                    selectSampleShakePreset: true,
                    target: '#shake-monitor-wrap',
                    title: 'Shake Presets, Tuning & Multi-Layer',
                    desc: 'Pick presets with live HUD & oscilloscope. Click any card to tune Frequency/Amplitude and apply across multiple selected layers.',
                    tags: ['Oscilloscope', 'HUD', 'Quick Tuning', 'Multi-Layer'],
                    keywords: ['shake', 'getar', 'oscilloscope', 'frequency', 'amplitude', 'camera bump', 'handheld', 'impact', 'tuning shake', 'multilayer', 'amv']
                },
                {
                    id: 'shakeCustom',
                    view: 'shake',
                    shakeSub: 'custom',
                    target: '#shake-pane-custom .shake-pad-row',
                    title: 'Custom Shake XY Pad & Envelope',
                    desc: 'Drag the XY Motion Pad for directional shake strength, adjust Pos/Rot/Scale channels, Wiggle type & Attack/Decay envelope.',
                    tags: ['XY Motion Pad', 'Directional', 'Envelope'],
                    keywords: ['custom shake', 'xy pad', 'wiggle', 'envelope', 'attack', 'decay', 'horizontal', 'vertical', 'diagonal', 'getar manual', 'arah shake']
                },
                {
                    id: 'shakeActions',
                    view: 'shake',
                    shakeSub: 'presets',
                    target: '#shake-actions',
                    title: 'Shake Target & Beat Markers',
                    desc: 'Set Master % & Seed, drop + Marker (*) for beat hits, and apply to Layer, Adj Transform (global), or Null.',
                    tags: ['Master %', '+ Marker (*)', 'Adj Transform / Null'],
                    keywords: ['master', 'seed', 'beat marker', 'marker', 'adj layer', 'adjustment layer', 'transform effect', 'null', 'bake shake', 'target shake']
                },
                {
                    id: 'studio',
                    view: 'fxcut',
                    fxcutSub: 'doodle',
                    selectSampleFxCutPreset: true,
                    target: '#fxcut-preset-tweak-card',
                    title: 'Studio: Brush, Cutout & Transition',
                    desc: 'Create animated Brush Doodles, Torn Paper Cutouts, or Cut Transitions & Zine Looks with dual colors, Palette & Boil FPS.',
                    tags: ['Brush', 'Cutout', 'Transition', 'Boil FPS'],
                    keywords: ['studio', 'brush', 'doodle', 'cutout', 'torn paper', 'transition', 'zine', 'boil fps', 'palette', 'dual color', 'kuas', 'kertas robek', 'transisi']
                },
                {
                    id: 'vault',
                    view: 'vault',
                    vaultHub: 'precomps',
                    target: '#vault-hub-tabs',
                    title: 'Precomp Asset Vault (Alt+V)',
                    desc: 'Switch between Precomps, Icons & SFX in the Vault tab. Save any precomp into .aep + PNG cards and re-import at playhead.',
                    tags: ['Alt+V Save', 'At CTI', 'Consolidate', 'Auto-Fit'],
                    keywords: ['vault', 'precomp', 'save precomp', 'alt+v', 'aep', 'thumbnail', 'at cti', 'consolidate', 'auto-fit', 'simpan precomp', 'impor aset']
                },
                {
                    id: 'icons',
                    view: 'vault',
                    vaultHub: 'icons',
                    target: '#vault-pane-icons',
                    title: 'Vector Icons (AE Shape Layers)',
                    desc: 'Browse 2,200+ offline Lucide icons by category or search Iconify online. Import straight into AE as centered Shape Layers with Trim Paths.',
                    tags: ['Offline Lucide', 'Iconify', 'Shape Layer', 'Trim'],
                    keywords: ['icons', 'vector', 'svg', 'shape layer', 'lucide', 'iconify', 'trim paths', 'bezier', 'arrows', 'media', 'ikon vektor', 'shapes']
                },
                {
                    id: 'sfx',
                    view: 'vault',
                    vaultHub: 'sfx',
                    target: '#vault-pane-sfx .sfx-list-wrap',
                    title: 'Audio SFX Browser & Marker Drop',
                    desc: 'Preview ArkaSFX, Local folders, Cached audio, or Openverse CC0 online. Drop 1-click at CTI, batch on beat Markers, or into Bin.',
                    tags: ['ArkaSFX & Local', 'Openverse CC0', 'CTI / Markers'],
                    keywords: ['sfx', 'audio', 'sound effect', 'openverse', 'cc0', 'wav', 'mp3', 'markers', 'beat', 'whoosh', 'cached', 'suara', 'efek suara']
                },
                {
                    id: 'sfxPacks',
                    view: 'vault',
                    vaultHub: 'sfx',
                    target: '#vault-pane-sfx .sfx-controls-card',
                    title: 'ArkaSFX Packs (Vol 1–4) & Local Folders',
                    desc: 'Click Download Full for multi-volume checklist, add + custom Local folders side-by-side, Reset Dir view, or Delete packs cleanly.',
                    tags: ['Download Full', 'Vol 1–4', '+ Local Folder', 'Reset / Delete'],
                    keywords: ['arkasfx', 'vol 1', 'vol 2', 'vol 3', 'vol 4', 'download full', 'pack', 'local folder', 'reset dir', 'remove folder', 'delete pack', 'sub-group']
                },
                {
                    id: 'mockups',
                    view: 'vault',
                    vaultHub: 'mockups',
                    target: '#vault-pane-mockups',
                    title: '3D Device Mockups & Adaptive Glare',
                    desc: 'Drop Pro Phone, Ultrabook 14 (hinge angle), Studio Display & Retro CRT TV in Advanced 3D. Use Lite/Full/Custom presets, Adaptive Glare, and Selected -> Screen (Fill/Fit/Scale).',
                    tags: ['4 GLB Devices', 'Lite/Full/Custom', 'Selected -> Screen'],
                    keywords: ['mockup', 'mockups', '3d', 'glb', 'pro phone', 'ultrabook', 'laptop', 'hinge', 'studio display', 'crt', 'retro tv', 'adaptive glare', 'selected layer', 'auto fit', 'fill', 'fit', 'scale', 'advanced 3d']
                },
                {
                    id: 'customCats',
                    view: 'text',
                    textSub: 'animation',
                    target: '#text-category-tabs .ag-cat-add-btn',
                    title: 'Custom Categories (+ New)',
                    desc: 'Create custom folders via + New in any tab, or right-click any card, icon, or SFX item to assign it into your Custom section.',
                    tags: ['+ New', 'Right-Click Assign', 'Custom Section'],
                    keywords: ['custom category', 'new category', 'folder buatan', 'right click', 'assign', 'organize', 'kategori baru', '+ new']
                },
                {
                    id: 'inspector',
                    view: 'graph',
                    drawer: null,
                    openInspector: true,
                    target: '#inspector-dialog',
                    title: 'Layer Inspector (Live Modal)',
                    desc: 'Inspect all Text, Graph, Shake & Studio items on a layer. Drag ↕ numbers live, jump to Panel, Toggle, or Confirm Delete / Clear All.',
                    tags: ['Drag ↕ Scrub', 'Panel / Toggle', 'Confirm Delete'],
                    keywords: ['layer inspector', 'inspektur layer', 'scan', 'drag', 'scrub', 'edit', 'remove', 'delete', 'clear all', 'copy stack', 'toggle', 'hapus preset', 'cek layer']
                },
                {
                    id: 'updater',
                    view: 'graph',
                    drawer: null,
                    openSettingsUpdates: true,
                    target: '#settings-update-row',
                    title: 'Auto-Updater, Rollback & Bug Report',
                    desc: 'Check for new releases, Update or Rollback to any version cleanly (assets stay intact), or send diagnostics via Report Bug.',
                    tags: ['Auto-Update', 'Rollback', 'Report Bug (@4rrka)'],
                    keywords: ['update', 'updater', 'auto update', 'rollback', 'version history', 'downgrade', 'report bug', 'contact', '4rrka', 'github issue', 'pembaruan']
                },
                {
                    id: 'headerTools',
                    view: 'graph',
                    drawer: null,
                    target: '.header-actions',
                    title: 'Search (Ctrl+K), Reload (Ctrl+R) & Settings',
                    desc: 'Press Ctrl+K to search commands, Ctrl+R to quick-reload, ? for this tour, or Gear for Themes, EN/ID Language, Shortcuts & Guides.',
                    tags: ['Ctrl+K', 'Ctrl+R', 'Confirm Modals', 'Settings'],
                    keywords: ['ctrl+k', 'ctrl+r', 'command palette', 'search', 'guide', 'settings', 'theme', 'accent', 'background', 'gif', 'language', 'en id', 'reload', 'refresh', 'shortcut', 'confirm modal']
                }
            ]
        },
        id: {
            badge: 'Tur',
            skip: 'Lewati',
            back: 'Kembali',
            next: 'Lanjut',
            finish: 'Selesai',
            skippedMsg: 'Tutorial dilewati · Buka lagi lewat ? atau Pengaturan',
            doneMsg: 'Tur selesai ✓',
            steps: [
                {
                    id: 'nav',
                    view: 'graph',
                    drawer: null,
                    target: '#main-view-tabs',
                    title: 'Workspace Utama',
                    desc: 'Pindah cepat antara editor Grafik, paket Teks, Shake FX, Studio FX, dan Vault aset.',
                    tags: ['Grafik', 'Teks', 'Shake', 'Studio', 'Vault'],
                    keywords: ['workspace', 'tabs', 'navigation', 'graph', 'text', 'shake', 'studio', 'vault', 'navigasi', 'halaman utama']
                },
                {
                    id: 'engines',
                    view: 'graph',
                    drawer: null,
                    target: '#engine-tabs',
                    title: 'Engine Kurva (Tombol 1–6)',
                    desc: 'Pilih Bézier, Elastic, Bounce, Steps, Wave, atau titik Custom bebas memakai tombol angka 1–6.',
                    tags: ['Bézier', 'Elastic', 'Bounce', 'Steps', 'Wave', 'Custom'],
                    keywords: ['bezier', 'elastic', 'bounce', 'steps', 'wave', 'custom', 'easing', 'spring', 'shortcut 1-6', 'kurva', 'pantul', 'tangga']
                },
                {
                    id: 'canvas',
                    view: 'graph',
                    drawer: null,
                    target: '#canvas-wrap',
                    title: 'Grafik Value / Speed & Sync',
                    desc: 'Geser handle kurva, ganti Value | Speed (G), Sync keyframe dari AE, Undo/Redo, atau Flip. Ctrl+Scroll untuk zoom.',
                    tags: ['Value | Speed (G)', 'Sync AE', 'Flip', 'Ctrl+Scroll'],
                    keywords: ['value graph', 'speed graph', 'sync ae', 'read keyframe', 'undo', 'redo', 'flip', 'mirror', 'zoom', 'handle', 'kecepatan', 'tarik kurva']
                },
                {
                    id: 'tune',
                    view: 'graph',
                    drawer: 'tune',
                    target: '#graph-drawer-tray',
                    title: 'Setelan Presisi (Tune)',
                    desc: 'Gunakan Sym/Flat/Snap, tempel CSS cubic-bezier(), atur fisika kurva, olah node Custom, atau Salin Expr AE.',
                    tags: ['Sym / Flat / Snap', 'Input CSS', 'Salin Expr'],
                    keywords: ['tune', 'precision', 'sym', 'flat', 'snap', 'cubic-bezier', 'css', 'copy expr', 'overshoot', 'amplitude', 'frequency', 'setelan kurva', 'salin ekspresi']
                },
                {
                    id: 'modifiers',
                    view: 'graph',
                    drawer: 'modifiers',
                    target: '#graph-drawer-tray',
                    title: 'Modifier, Stagger & Parent Null',
                    desc: 'Padatkan ke keyframe, Posterize FPS, Loop In/Out, geser urutan layer/key (Stagger + Kurva), atau buat Parent Null di tengah.',
                    tags: ['Bake', 'Posterize', 'Loop', 'Stagger', 'Parent Null'],
                    keywords: ['bake steps', 'posterize', 'fps', 'loop', 'cycle', 'pingpong', 'continue', 'offset', 'stagger', 'cascade', 'parent null', 'center null', 'ulang', 'jeda']
                },
                {
                    id: 'anchor',
                    view: 'graph',
                    drawer: 'anchor',
                    target: '#graph-drawer-tray',
                    title: 'Poros Anchor, Align & Paragraf',
                    desc: 'Atur titik poros (Grid 3×3 & Auto Bounds), sejajarkan banyak layer (Align), atau atur perataan Paragraf Teks secara instan.',
                    tags: ['Grid 3×3', 'Align Layer', 'Paragraf', 'Auto Bounds'],
                    keywords: ['anchor point', 'pivot', 'poros', '3x3 grid', 'bounds', 'align', 'center', 'selection', 'paragraph', 'justify', 'preserve position', 'lock z', 'rata kiri kanan tengah']
                },
                {
                    id: 'presetsActions',
                    view: 'graph',
                    drawer: null,
                    target: '#actions',
                    title: 'Preset Kurva & Dock Aksi',
                    desc: 'Pilih atau Simpan kurva kustom (atau kategori + New), lalu Terapkan (Ctrl+Enter), Bake (Ctrl+B), Hapus Expr, atau Reset.',
                    tags: ['Simpan Preset', 'Ctrl+↵ Terapkan', 'Bake', 'Hapus Expr'],
                    keywords: ['curve preset', 'save preset', 'apply curve', 'ctrl+enter', 'bake keys', 'ctrl+b', 'clear expr', 'reset', 'simpan kurva', 'terapkan']
                },
                {
                    id: 'textAnim',
                    view: 'text',
                    textSub: 'animation',
                    target: '#text-anim-sub-view .ag-search-bar-row',
                    title: 'Animasi Teks & Kategori Sidebar',
                    desc: 'Preview menyesuaikan Karakter / Kata / Baris. Jelajahi Clean, Kinetic & Ads / Pro, atau ubah Sidebar ↔ Chip langsung di sini.',
                    tags: ['Char/Word/Line', 'Ads / Pro', 'Sidebar ↔ Chip'],
                    keywords: ['text animation', 'animasi teks', 'search', 'cari', 'sidebar', 'atomx', 'chips', 'character', 'word', 'line', 'karakter', 'kata', 'baris', 'kinetic', 'amv', 'ads']
                },
                {
                    id: 'textTuning',
                    view: 'text',
                    textSub: 'animation',
                    selectSampleTextPreset: true,
                    target: '#text-preset-tweak-card',
                    title: 'Tuning Parameter Animasi Teks',
                    desc: 'Klik preset mana saja untuk mengatur Durasi, Power, Delay, Arah, Tracking, Skala, Blur, hingga gaya Cursor secara live.',
                    tags: ['Durasi & Power', 'Blur & Tracking', 'Arah'],
                    keywords: ['text tuning', 'duration', 'power', 'stagger', 'delay', 'direction', 'tracking', 'start scale', 'blur', 'cursor', 'in out', 'durasi', 'arah']
                },
                {
                    id: 'textEffect',
                    view: 'text',
                    textSub: 'effect',
                    target: '#text-effect-sub-view .text-presets-wrap',
                    title: 'Efek Teks FFX',
                    desc: 'Pasang efek visual 1-klik seperti Glow, CRT Glitch, Halftone, RGB Chromatic Split, dan Dropshadow.',
                    tags: ['FFX', 'Glow & CRT', 'RGB Split'],
                    keywords: ['text effect', 'ffx', 'glow', 'crt', 'halftone', 'rgb split', 'chromatic', 'outline', 'shadow', 'efek teks', 'bersinar']
                },
                {
                    id: 'textLayout',
                    view: 'text',
                    textSub: 'layout',
                    target: '#layout-customizer-deck',
                    title: 'Layout Tipografi & Scan Font',
                    desc: 'Buat komposisi poster/judul instan. Pindai font sistem, atur Skala Font, bentuk Shape, dan Rasio artboard.',
                    tags: ['Scan Font', 'Editorial', 'Rasio'],
                    keywords: ['layout', 'typography', 'editorial', 'font scan', 'system font', 'aspect ratio', 'artboard', 'poster', 'tipografi', 'deteksi font', 'font']
                },
                {
                    id: 'textSplit',
                    view: 'text',
                    textSub: 'split',
                    target: '#text-split-sub-view .split-card',
                    title: 'Pisah Teks (Split Tool)',
                    desc: 'Pecah satu layer teks menjadi per Karakter, Kata, atau Baris lengkap dengan Alignment, Stagger & Center Anchor.',
                    tags: ['Char / Kata / Baris', 'Stagger', 'Pisah'],
                    keywords: ['split text', 'pisah teks', 'break apart', 'per character', 'per word', 'per line', 'pecah kata', 'pecah baris', 'alignment']
                },
                {
                    id: 'shakePreview',
                    view: 'shake',
                    shakeSub: 'presets',
                    selectSampleShakePreset: true,
                    target: '#shake-monitor-wrap',
                    title: 'Preset Shake, Tuning & Multi-Layer',
                    desc: 'Pilih preset dengan HUD & osiloskop live. Klik kartu preset untuk atur Frequency/Amplitude dan terapkan ke banyak layer sekaligus.',
                    tags: ['Osiloskop', 'HUD', 'Quick Tuning', 'Multi-Layer'],
                    keywords: ['shake', 'getar', 'oscilloscope', 'frequency', 'amplitude', 'camera bump', 'handheld', 'impact', 'tuning shake', 'multilayer', 'amv']
                },
                {
                    id: 'shakeCustom',
                    view: 'shake',
                    shakeSub: 'custom',
                    target: '#shake-pane-custom .shake-pad-row',
                    title: 'Custom Shake XY Pad & Envelope',
                    desc: 'Geser XY Motion Pad untuk arah getaran bebas, atur channel Pos/Rot/Scale, tipe Wiggle & kurva Attack/Decay.',
                    tags: ['XY Motion Pad', 'Arah Shake', 'Envelope'],
                    keywords: ['custom shake', 'xy pad', 'wiggle', 'envelope', 'attack', 'decay', 'horizontal', 'vertical', 'diagonal', 'getar manual', 'arah shake']
                },
                {
                    id: 'shakeActions',
                    view: 'shake',
                    shakeSub: 'presets',
                    target: '#shake-actions',
                    title: 'Target Shake & Beat Marker',
                    desc: 'Atur Kekuatan % & Seed, tambah + Marker (*) untuk beat, lalu terapkan ke Layer, Adj Transform (global), atau Null.',
                    tags: ['Kekuatan %', '+ Marker (*)', 'Adj Transform / Null'],
                    keywords: ['master', 'seed', 'beat marker', 'marker', 'adj layer', 'adjustment layer', 'transform effect', 'null', 'bake shake', 'target shake']
                },
                {
                    id: 'studio',
                    view: 'fxcut',
                    fxcutSub: 'doodle',
                    selectSampleFxCutPreset: true,
                    target: '#fxcut-preset-tweak-card',
                    title: 'Studio: Brush, Cutout & Transisi',
                    desc: 'Buat Brush Doodle, Cutout Kertas Robek, atau Transisi Cut & Zine Look lengkap dengan dual warna, Palette & Boil FPS.',
                    tags: ['Brush', 'Cutout', 'Transisi', 'Boil FPS'],
                    keywords: ['studio', 'brush', 'doodle', 'cutout', 'torn paper', 'transition', 'zine', 'boil fps', 'palette', 'dual color', 'kuas', 'kertas robek', 'transisi']
                },
                {
                    id: 'vault',
                    view: 'vault',
                    vaultHub: 'precomps',
                    target: '#vault-hub-tabs',
                    title: 'Vault Precomp (Alt+V)',
                    desc: 'Pindah antara Precomp, Ikon & SFX di tab Vault. Simpan precomp jadi aset .aep + PNG dan impor ulang di Playhead.',
                    tags: ['Alt+V Simpan', 'Di Playhead', 'Pas Layar'],
                    keywords: ['vault', 'precomp', 'save precomp', 'alt+v', 'aep', 'thumbnail', 'at cti', 'consolidate', 'auto-fit', 'simpan precomp', 'impor aset']
                },
                {
                    id: 'icons',
                    view: 'vault',
                    vaultHub: 'icons',
                    target: '#vault-pane-icons',
                    title: 'Browser Ikon Vektor (Shape Layer)',
                    desc: 'Jelajahi 2.200+ ikon Lucide offline per kategori atau cari Iconify online. Impor 1-klik jadi Shape Layer AE siap Trim Paths.',
                    tags: ['Lucide Offline', 'Iconify', 'Shape Layer', 'Trim'],
                    keywords: ['icons', 'vector', 'svg', 'shape layer', 'lucide', 'iconify', 'trim paths', 'bezier', 'arrows', 'media', 'ikon vektor', 'shapes']
                },
                {
                    id: 'sfx',
                    view: 'vault',
                    vaultHub: 'sfx',
                    target: '#vault-pane-sfx .sfx-list-wrap',
                    title: 'Browser SFX Audio & Drop Marker',
                    desc: 'Dengar ArkaSFX, folder Lokal, audio Cached, atau Openverse CC0. Drop 1-klik di Playhead (CTI), batch ke Marker beat, atau ke Bin.',
                    tags: ['ArkaSFX & Lokal', 'Openverse CC0', 'CTI / Marker'],
                    keywords: ['sfx', 'audio', 'sound effect', 'openverse', 'cc0', 'wav', 'mp3', 'markers', 'beat', 'whoosh', 'cached', 'suara', 'efek suara']
                },
                {
                    id: 'sfxPacks',
                    view: 'vault',
                    vaultHub: 'sfx',
                    target: '#vault-pane-sfx .sfx-controls-card',
                    title: 'Pack ArkaSFX (Vol 1–4) & Folder Lokal',
                    desc: 'Klik Download Full untuk modal centang Vol 1–4, tambah folder + Lokal pribadi berdampingan, Reset Dir, atau hapus pack permanen.',
                    tags: ['Download Full', 'Vol 1–4', '+ Folder Lokal', 'Reset / Hapus'],
                    keywords: ['arkasfx', 'vol 1', 'vol 2', 'vol 3', 'vol 4', 'download full', 'pack', 'local folder', 'reset dir', 'remove folder', 'delete pack', 'sub-group']
                },
                {
                    id: 'mockups',
                    view: 'vault',
                    vaultHub: 'mockups',
                    target: '#vault-pane-mockups',
                    title: 'Mockup 3D & Pantulan Kaca Adaptif',
                    desc: 'Masukkan Pro Phone, Ultrabook 14 (engsel), Studio Display & Retro CRT TV ke Advanced 3D. Pilih preset Lite/Full/Custom, Adaptive Glare, dan Selected -> Screen (Fill/Fit/Scale).',
                    tags: ['4 Device GLB', 'Lite/Full/Custom', 'Selected -> Screen'],
                    keywords: ['mockup', 'mockups', '3d', 'glb', 'pro phone', 'ultrabook', 'laptop', 'engsel', 'hinge', 'studio display', 'crt', 'retro tv', 'adaptive glare', 'selected layer', 'auto fit', 'fill', 'fit', 'scale', 'advanced 3d']
                },
                {
                    id: 'customCats',
                    view: 'text',
                    textSub: 'animation',
                    target: '#text-category-tabs .ag-cat-add-btn',
                    title: 'Kategori Custom (+ New)',
                    desc: 'Buat kategori pribadi lewat + New di tab mana saja, atau klik kanan kartu preset, ikon, maupun SFX untuk memasukkannya ke grup CUSTOM.',
                    tags: ['+ New', 'Klik Kanan Assign', 'Grup Custom'],
                    keywords: ['custom category', 'new category', 'folder buatan', 'right click', 'assign', 'organize', 'kategori baru', '+ new']
                },
                {
                    id: 'inspector',
                    view: 'graph',
                    drawer: null,
                    openInspector: true,
                    target: '#inspector-dialog',
                    title: 'Layer Inspector (Modal Live)',
                    desc: 'Cek seluruh preset Text, Graph, Shake & Studio di layer. Drag ↕ angka live, Panel, On/Off, atau Hapus / Clear All dengan modal konfirmasi.',
                    tags: ['Drag ↕ Angka', 'Panel / Toggle', 'Konfirmasi Hapus'],
                    keywords: ['layer inspector', 'inspektur layer', 'scan', 'drag', 'scrub', 'edit', 'remove', 'delete', 'clear all', 'copy stack', 'toggle', 'hapus preset', 'cek layer']
                },
                {
                    id: 'updater',
                    view: 'graph',
                    drawer: null,
                    openSettingsUpdates: true,
                    target: '#settings-update-row',
                    title: 'Auto-Updater, Rollback & Lapor Bug',
                    desc: 'Cek rilis terbaru, Update atau Rollback versi kapan saja tanpa menumpuk cache (aset tetap aman), atau kirim laporan lewat Report Bug.',
                    tags: ['Auto-Update', 'Rollback', 'Report Bug (@4rrka)'],
                    keywords: ['update', 'updater', 'auto update', 'rollback', 'version history', 'downgrade', 'report bug', 'contact', '4rrka', 'github issue', 'pembaruan']
                },
                {
                    id: 'headerTools',
                    view: 'graph',
                    drawer: null,
                    target: '.header-actions',
                    title: 'Cari (Ctrl+K), Refresh (Ctrl+R) & Pengaturan',
                    desc: 'Tekan Ctrl+K mencari fitur, Ctrl+R refresh cepat, ? buka tur ini, atau Gear untuk Tema, Bahasa EN/ID, Pintasan & Panduan.',
                    tags: ['Ctrl+K', 'Ctrl+R', 'Modal Konfirmasi', 'Pengaturan'],
                    keywords: ['ctrl+k', 'ctrl+r', 'command palette', 'search', 'guide', 'settings', 'theme', 'accent', 'background', 'gif', 'language', 'en id', 'reload', 'refresh', 'shortcut']
                }
            ]
        }
    };

    let activeStep = 0;

    function getLang() {
        return (AG.currentSettings && AG.currentSettings.features && AG.currentSettings.features.language === 'id') ? 'id' : 'en';
    }

    function setLang(lang) {
        const next = lang === 'id' ? 'id' : 'en';
        if (AG.settingsPanel && typeof AG.settingsPanel.updateFeatures === 'function') {
            AG.settingsPanel.updateFeatures({ language: next });
        } else if (AG.currentSettings && AG.currentSettings.features) {
            AG.currentSettings.features.language = next;
            if (AG.i18n && typeof AG.i18n.applyLanguage === 'function') AG.i18n.applyLanguage(next);
        }
        renderStep();
    }

    function syncBackgroundUiToStep(step) {
        if (!step) return;
        if (!step.openInspector && AG.inspector && typeof AG.inspector.isOpen === 'function' && AG.inspector.isOpen()) {
            AG.inspector.close();
        }
        if (!step.openSettingsUpdates && AG.settingsPanel && typeof AG.settingsPanel.close === 'function') {
            const sb = document.getElementById('settings-dialog-backdrop');
            if (sb && !sb.classList.contains('hidden')) {
                AG.settingsPanel.close();
            }
        }
        if (step.view) {
            const tab = document.querySelector('.main-view-tab[data-view="' + step.view + '"]');
            if (tab && (!AG.state || AG.state.activeView !== step.view)) {
                tab.click();
            }
        }
        if (step.textSub) {
            const tSub = document.querySelector('#text-sub-tabs .text-sub-tab[data-sub-view="' + step.textSub + '"]');
            if (tSub && (!AG.state || AG.state.activeTextSubView !== step.textSub)) {
                tSub.click();
            }
        }
        if (step.selectSampleTextPreset) {
            const tweakEl = document.getElementById('text-preset-tweak-card');
            if (tweakEl && tweakEl.classList.contains('hidden')) {
                const firstCard = document.querySelector('#text-presets-grid .preset-card');
                if (firstCard) firstCard.click();
            }
            if (tweakEl && !tweakEl.classList.contains('hidden') && typeof tweakEl.scrollIntoView === 'function') {
                tweakEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            }
        }
        if (step.shakeSub) {
            const sSub = document.querySelector('#shake-sub-tabs .shake-sub-tab[data-subtab="' + step.shakeSub + '"]');
            if (sSub && !sSub.classList.contains('active')) {
                sSub.click();
            }
        }
        if (step.selectSampleShakePreset) {
            const sTweak = document.getElementById('shake-preset-tweak-card');
            if (sTweak && sTweak.classList.contains('hidden')) {
                const firstShakeCard = document.querySelector('#shake-presets-grid .shake-preset-card');
                if (firstShakeCard) firstShakeCard.click();
            }
        }
        if (step.fxcutSub) {
            const subTab = document.querySelector('#fxcut-sub-tabs .fxcut-sub-tab[data-fxcut-sub="' + step.fxcutSub + '"]');
            if (subTab && (!AG.state || AG.state.activeFxCutSubView !== step.fxcutSub)) {
                subTab.click();
            }
        }
        if (step.vaultHub && AG.vault && typeof AG.vault.setHub === 'function') {
            AG.vault.setHub(step.vaultHub, true);
        }
        if (step.selectSampleFxCutPreset) {
            const fxTweak = document.getElementById('fxcut-preset-tweak-card');
            if (fxTweak && fxTweak.classList.contains('hidden')) {
                const firstFxCard = document.querySelector('#fxcut-presets-grid .preset-card');
                if (firstFxCard) firstFxCard.click();
            }
            if (fxTweak && !fxTweak.classList.contains('hidden') && typeof fxTweak.scrollIntoView === 'function') {
                fxTweak.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            }
        }
        if (step.view === 'graph' && typeof AG.setGraphDrawer === 'function') {
            const currentDrawer = typeof AG.getGraphDrawer === 'function' ? AG.getGraphDrawer() : null;
            if (step.drawer && currentDrawer !== step.drawer) {
                AG.setGraphDrawer(step.drawer);
            } else if (!step.drawer && currentDrawer) {
                AG.setGraphDrawer(null);
            }
        }
        if (step.openInspector && AG.inspector && typeof AG.inspector.open === 'function') {
            AG.inspector.open({ tutorialDemo: true });
        }
        if (step.openSettingsUpdates) {
            const sb = document.getElementById('settings-dialog-backdrop');
            if (sb && sb.classList.contains('hidden') && AG.settingsPanel && typeof AG.settingsPanel.open === 'function') {
                AG.settingsPanel.open();
            } else if (sb && sb.classList.contains('hidden')) {
                const openBtn = document.getElementById('btn-open-settings');
                if (openBtn) openBtn.click();
            }
            const toolsTab = document.querySelector('#settings-tab-bar .seg-btn[data-settings-tab="tools"]');
            if (toolsTab) toolsTab.click();
            const updRow = document.getElementById('settings-update-row');
            if (updRow && typeof updRow.scrollIntoView === 'function') {
                updRow.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            }
        }
    }

    function positionSpotlightAndArrow(targetSelector) {
        const layer = document.getElementById('tutorial-coach-layer');
        const spotlight = document.getElementById('tutorial-spotlight');
        const popover = document.getElementById('tutorial-popover');
        const arrow = document.getElementById('tutorial-arrow');
        if (!layer || !spotlight || !popover || !arrow || layer.classList.contains('hidden')) return;

        const target = targetSelector ? document.querySelector(targetSelector) : null;
        const vw = window.innerWidth || document.documentElement.clientWidth || 360;
        const vh = window.innerHeight || document.documentElement.clientHeight || 700;

        if (!target) {
            spotlight.style.opacity = '0';
            popover.style.left = Math.max(8, Math.round((vw - popover.offsetWidth) * 0.5)) + 'px';
            popover.style.top = Math.max(12, Math.round((vh - popover.offsetHeight) * 0.5)) + 'px';
            popover.removeAttribute('data-placement');
            arrow.style.display = 'none';
            return;
        }

        if (targetSelector !== '#inspector-dialog' && targetSelector !== '#settings-update-row' && typeof target.scrollIntoView === 'function') {
            target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }

        const r = target.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) return;

        const pad = 4;
        const sx = Math.max(2, r.left - pad);
        const sy = Math.max(2, r.top - pad);
        const sw = Math.min(vw - sx - 2, r.width + pad * 2);
        const sh = Math.min(vh - sy - 2, r.height + pad * 2);

        spotlight.style.opacity = '1';
        spotlight.style.left = Math.round(sx) + 'px';
        spotlight.style.top = Math.round(sy) + 'px';
        spotlight.style.width = Math.round(sw) + 'px';
        spotlight.style.height = Math.round(sh) + 'px';

        const popW = Math.min(336, vw - 16);
        popover.style.width = popW + 'px';
        const popH = popover.offsetHeight || 160;
        const spaceBelow = vh - (sy + sh);
        const spaceAbove = sy;
        const placeBelow = spaceBelow >= popH + 16 || spaceBelow >= spaceAbove;

        let topPos = placeBelow ? (sy + sh + 12) : (sy - popH - 12);
        topPos = Math.max(8, Math.min(vh - popH - 8, topPos));

        const targetCenterX = sx + sw * 0.5;
        const popLeft = Math.max(8, Math.min(vw - popW - 8, Math.round(targetCenterX - popW * 0.5)));

        popover.style.left = popLeft + 'px';
        popover.style.top = Math.round(topPos) + 'px';
        popover.dataset.placement = placeBelow ? 'below' : 'above';

        const overlapsTarget = placeBelow ? (topPos < sy + sh + 2) : (topPos + popH > sy - 2);
        if (overlapsTarget) {
            arrow.style.display = 'none';
        } else {
            const arrowLeft = Math.max(14, Math.min(popW - 26, Math.round(targetCenterX - popLeft - 6)));
            arrow.style.display = 'block';
            arrow.style.left = arrowLeft + 'px';
        }
    }

    function renderStep() {
        const layer = document.getElementById('tutorial-coach-layer');
        if (!layer) return;
        const lang = getLang();
        const dict = I18N[lang];
        const steps = dict.steps;
        if (activeStep < 0) activeStep = 0;
        if (activeStep >= steps.length) activeStep = steps.length - 1;
        const step = steps[activeStep];

        if (!layer.classList.contains('hidden')) {
            syncBackgroundUiToStep(step);
        }

        const counterEl = document.getElementById('tutorial-step-counter');
        const titleEl = document.getElementById('tutorial-step-title');
        const descEl = document.getElementById('tutorial-step-desc');
        const tagsEl = document.getElementById('tutorial-step-tags');
        const dotsEl = document.getElementById('tutorial-step-dots');
        const btnSkip = document.getElementById('btn-tutorial-skip');
        const btnBack = document.getElementById('btn-tutorial-back');
        const btnNext = document.getElementById('btn-tutorial-next');

        if (counterEl) counterEl.textContent = dict.badge + ' ' + (activeStep + 1) + '/' + steps.length;
        if (titleEl) titleEl.textContent = step.title;
        if (descEl) descEl.textContent = step.desc;

        document.querySelectorAll('#tutorial-lang-switch .seg-btn').forEach(function (btn) {
            btn.classList.toggle('active', btn.dataset.tutLang === lang);
        });

        if (tagsEl) {
            tagsEl.innerHTML = '';
            (step.tags || []).forEach(function (t) {
                const chip = document.createElement('span');
                chip.className = 'tutorial-tag-chip';
                chip.textContent = t;
                tagsEl.appendChild(chip);
            });
        }

        if (dotsEl) {
            dotsEl.innerHTML = '';
            steps.forEach(function (s, idx) {
                const dot = document.createElement('button');
                dot.type = 'button';
                dot.className = 'tutorial-dot' + (idx === activeStep ? ' active' : (idx < activeStep ? ' done' : ''));
                dot.title = (idx + 1) + '. ' + s.title;
                dot.setAttribute('aria-label', s.title);
                dot.addEventListener('click', function () {
                    activeStep = idx;
                    renderStep();
                });
                dotsEl.appendChild(dot);
            });
        }

        const isLast = activeStep === steps.length - 1;
        if (btnSkip) {
            btnSkip.textContent = dict.skip;
            btnSkip.classList.toggle('hidden', isLast);
        }
        if (btnBack) {
            btnBack.textContent = dict.back;
            btnBack.disabled = activeStep === 0;
        }
        if (btnNext) {
            btnNext.textContent = isLast ? dict.finish : dict.next;
        }

        if (!layer.classList.contains('hidden')) {
            if (typeof requestAnimationFrame === 'function') {
                requestAnimationFrame(function () {
                    positionSpotlightAndArrow(step.target);
                    window.setTimeout(function () {
                        if (!layer.classList.contains('hidden')) positionSpotlightAndArrow(step.target);
                    }, 35);
                    window.setTimeout(function () {
                        if (!layer.classList.contains('hidden')) positionSpotlightAndArrow(step.target);
                    }, 160);
                });
            } else {
                positionSpotlightAndArrow(step.target);
            }
        }
    }

    function markSeen() {
        const curVer = (AG.updater && typeof AG.updater.getLocalVersion === 'function')
            ? AG.updater.getLocalVersion()
            : '';
        const isDev = (AG.updater && typeof AG.updater.inspectEnvironment === 'function')
            ? !!AG.updater.inspectEnvironment().isDevRepo
            : false;
        const verKey = isDev ? 'lastSeenVersionDev' : 'lastSeenVersion';
        const patch = { tutorialSeen: true };
        if (curVer) patch[verKey] = curVer;
        if (AG.settingsPanel && typeof AG.settingsPanel.updateFeatures === 'function') {
            AG.settingsPanel.updateFeatures(patch);
        } else if (AG.currentSettings && AG.currentSettings.features) {
            AG.currentSettings.features.tutorialSeen = true;
            if (curVer) AG.currentSettings.features[verKey] = curVer;
        }
    }

    function open(startIndex) {
        const layer = document.getElementById('tutorial-coach-layer');
        if (!layer) return;
        activeStep = typeof startIndex === 'number' ? startIndex : 0;
        layer.classList.remove('hidden');
        renderStep();
    }

    function close(reason) {
        const layer = document.getElementById('tutorial-coach-layer');
        if (layer) layer.classList.add('hidden');
        if (AG.inspector && typeof AG.inspector.isOpen === 'function' && AG.inspector.isOpen()) {
            AG.inspector.close();
        }
        if (AG.settingsPanel && typeof AG.settingsPanel.close === 'function') {
            const sb = document.getElementById('settings-dialog-backdrop');
            if (sb && !sb.classList.contains('hidden')) {
                AG.settingsPanel.close();
            }
        }
        markSeen();
        const lang = getLang();
        const dict = I18N[lang];
        if (typeof AG.setStatus === 'function') {
            AG.setStatus(reason === 'finish' ? dict.doneMsg : dict.skippedMsg, reason === 'finish' ? 'ok' : '');
        }
    }

    function isOpen() {
        const layer = document.getElementById('tutorial-coach-layer');
        return !!(layer && !layer.classList.contains('hidden'));
    }

    function init() {
        const openBtn = document.getElementById('btn-open-tutorial');
        if (openBtn) {
            openBtn.addEventListener('click', function () {
                if (isOpen()) close('skip');
                else open(0);
            });
        }

        const settingsLaunchBtn = document.getElementById('btn-launch-tutorial-settings');
        if (settingsLaunchBtn) {
            settingsLaunchBtn.addEventListener('click', function () {
                if (AG.settingsPanel && typeof AG.settingsPanel.close === 'function') {
                    AG.settingsPanel.close();
                }
                open(0);
            });
        }

        const layer = document.getElementById('tutorial-coach-layer');
        if (layer) {
            layer.addEventListener('mousedown', function (e) {
                if (e.target === layer) close('skip');
            });
        }

        document.querySelectorAll('#tutorial-lang-switch .seg-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                setLang(btn.dataset.tutLang);
            });
        });

        const btnClose = document.getElementById('btn-close-tutorial');
        if (btnClose) btnClose.addEventListener('click', function () { close('skip'); });

        const btnSkip = document.getElementById('btn-tutorial-skip');
        if (btnSkip) btnSkip.addEventListener('click', function () { close('skip'); });

        const btnBack = document.getElementById('btn-tutorial-back');
        if (btnBack) {
            btnBack.addEventListener('click', function () {
                if (activeStep > 0) {
                    activeStep--;
                    renderStep();
                }
            });
        }

        const btnNext = document.getElementById('btn-tutorial-next');
        if (btnNext) {
            btnNext.addEventListener('click', function () {
                const steps = I18N[getLang()].steps;
                if (activeStep < steps.length - 1) {
                    activeStep++;
                    renderStep();
                } else {
                    close('finish');
                }
            });
        }

        if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
            window.addEventListener('resize', function () {
                if (isOpen()) {
                    const steps = I18N[getLang()].steps;
                    const step = steps[activeStep];
                    if (step) positionSpotlightAndArrow(step.target);
                }
            });
        }

        if (!AG.updater && AG.currentSettings && AG.currentSettings.features && AG.currentSettings.features.tutorialSeen === false) {
            setTimeout(function () {
                open(0);
            }, 180);
        }
    }

    const tutorialApi = {
        I18N: I18N,
        init: init,
        open: open,
        close: close,
        isOpen: isOpen,
        getLang: getLang,
        setLang: setLang,
        renderStep: renderStep
    };

    root.ArkaGraphTutorial = tutorialApi;
    AG.tutorial = tutorialApi;
})(typeof window !== 'undefined' ? window : globalThis);
