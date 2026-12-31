(function (root) {
    'use strict';

    const AG = root.AG = root.AG || {};

    const DICT = {
        en: {
            nav: { graph: 'Graph', text: 'Text', shake: 'Shake', studio: 'Studio', vault: 'Vault' },
            drawers: { tune: 'Tune', modifiers: 'Modifiers', anchor: 'Anchor' },
            graph: {
                applyCurve: 'Apply Curve',
                applyCurveLoop: 'Apply Curve + Loop',
                bake: 'Bake',
                clearExpr: 'Clear Expr',
                reset: 'Reset',
                presets: 'Presets',
                save: 'Save',
                copyExpr: 'Copy AE Expr',
                customHint: 'Click canvas to add nodes · Double-click node to remove',
                bakeKeys: 'Bake Keys',
                posterize: 'Posterize',
                loop: 'Loop',
                loopSub: 'Repeat motion before and after keyframes.',
                inLabel: 'In',
                outLabel: 'Out',
                step: 'Step',
                curve: 'Curve',
                stagger: 'Stagger',
                parentNull: 'Parent Null',
                coords: 'Coordinates',
                bounds: 'Bounds',
                lockZ: 'Lock Z',
                preservePos: 'Preserve position',
                includeExtents: 'Include extents',
                applyAnchor: 'Apply Anchor'
            },
            text: {
                anim: 'Animation',
                effect: 'Effect',
                layout: 'Layout',
                split: 'Split',
                searchPresets: 'Search presets...',
                searchEffects: 'Search effects...',
                searchLayouts: 'Search layouts...',
                mode: 'Mode',
                modeIn: 'In',
                modeOut: 'Out',
                modeBoth: 'In & Out',
                textAnimTitle: 'Text Animation',
                textPresetsTitle: 'Text Presets',
                applyText: 'Apply Text Animation',
                clearText: 'Clear',
                effectTitle: 'Text Effects',
                effectPresetsTitle: 'Effect Presets',
                applyEffect: 'Apply Text Effect',
                layoutTitle: 'Editorial Layouts',
                layoutPresetsTitle: 'Layout Presets',
                applyLayout: 'Apply Text Layout',
                splitTitle: 'Text Splitter',
                splitMode: 'Split Mode',
                char: 'Character',
                word: 'Word',
                line: 'Line',
                alignTimeline: 'Alignment & Timeline',
                alignment: 'Alignment',
                origLayer: 'Original Layer',
                staggerOrder: 'Stagger Order',
                layerStack: 'Layer Stack',
                staggerDelay: 'Stagger Delay',
                preserveVisual: 'Preserve visual position (0px shift)',
                parentCtrl: 'Parent to controller null',
                splitBtn: 'Split Text'
            },
            shake: {
                presets: 'Presets',
                custom: 'Custom',
                searchShake: 'Search shake presets...',
                motion: 'Motion',
                timing: 'Timing',
                master: 'Master',
                seed: 'Seed',
                target: 'Target',
                targetLayer: 'Layer',
                targetAdj: 'Adj Layer',
                targetNull: 'Null',
                applyShake: 'Apply Shake',
                marker: '+ Marker',
                bake: 'Bake',
                clear: 'Clear',
                sync: 'Sync'
            },
            fxcut: {
                brush: 'Brush',
                cutout: 'Cutout',
                transition: 'Transition'
            },
            vault: {
                hubPrecomps: 'Precomps',
                hubIcons: 'Icons',
                hubSfx: 'SFX',
                savePrecomp: '+ Save Precomp',
                search: 'Search assets, tags...',
                atCti: 'At CTI',
                consolidate: 'Consolidate',
                autoFit: 'Auto-Fit',
                importBtn: 'Import',
                emptyTitle: 'Your Vault is empty',
                emptyDesc: 'Select any precomp and click Save Precomp (Alt+V) to build your library.',
                emptyFilterTitle: 'No assets found',
                emptyFilterDesc: 'Try another search term or clear active filters.',
                resetFilters: 'Reset Filters'
            },
            settings: {
                title: 'Settings',
                desc: 'Configure tools, appearance, and keybinds.',
                tabTools: 'Tools',
                tabTheme: 'Theme',
                tabBg: 'Background',
                tabShortcuts: 'Shortcuts',
                tabGuide: 'Guide',
                guideTitle: 'Feature Guides',
                guideFullTour: 'Full Tour',
                guideHint: 'Pick any feature below to jump straight to its interactive pointer guide.',
                guideSearchPlaceholder: 'Search feature or keyword (e.g. loop, inspector, split)...',
                guideEmpty: 'No matching guide found. Try another keyword.',
                globalSearchPlaceholder: 'Search all settings, themes, shortcuts... (Ctrl+F)',
                globalSearchEmpty: 'No matching settings found. Try another keyword.',
                guideShowBtn: 'Show',
                toolsTitle: 'Tools & Features',
                mirrorLabel: 'Mirror Action',
                mirrorText: 'Show the mirror/flip graph tool in the main panel.',
                ghostLabel: 'Reference Ghost',
                ghostText: 'Display the previous curve as a ghost overlay while editing.',
                reducedLabel: 'Reduced Motion',
                reducedText: 'Disable UI transitions and preview animations for maximum responsiveness.',
                undoLabel: 'Undo Scope',
                undoText: 'Restore edits point-by-point or reset full curve at once.',
                undoStep: 'Per Point',
                undoFull: 'Full Curve',
                catLayoutLabel: 'Category View',
                catLayoutText: 'Show preset categories as compact chips or an AtomX-style folder sidebar.',
                catLayoutChips: 'Top Chips',
                catLayoutSidebar: 'Sidebar',
                langTitle: 'Language & Guide',
                langLabel: 'Language',
                langText: 'Switch UI language across the entire panel & tour.',
                tutLabel: 'Startup Tutorial',
                tutText: 'Show the interactive pointer tour on next launch.',
                tutBtn: 'Start Tour',
                reloadLabel: 'Refresh Extension',
                reloadText: 'Reload the panel UI and After Effects host scripts.',
                reloadBtn: 'Reload',
                reloadModalTitle: 'Refreshing Extension...',
                reloadModalSub: 'Returning to main view and reloading scripts.',
                reloadDoneStatus: 'EXTENSION REFRESHED',
                themeTitle: 'Theme Preset',
                accentTitle: 'Accent Color',
                bgTitle: 'Graph Background',
                bgCustomLabel: 'Custom Background',
                bgCustomText: 'Use an image or GIF behind the graph.',
                shortcutsTitle: 'Keyboard Shortcuts',
                shortcutsReset: 'Reset Defaults',
                shortcutsHint: 'Click a shortcut to rebind. Press Esc to cancel.',
                done: 'Done'
            },
            inspector: {
                title: 'Layer Inspector',
                subtitle: 'Inspect active ArkaGraph presets, expressions & overlays.',
                copyBtn: 'Copy Stack',
                rescanBtn: 'Rescan',
                doneBtn: 'Done',
                scanning: 'Scanning selected layer...',
                previewTitle: 'AE Preview Mode',
                noLayerTitle: 'No Layer Selected',
                noLayerDesc: 'Select any layer in After Effects and click Rescan.',
                cleanTitle: 'No ArkaGraph Presets Active',
                cleanDesc: 'This layer currently has no ArkaGraph animators, expressions, shake, or studio overlays attached.',
                previewMsg: 'Connect inside After Effects to scan active layer presets, expressions, shake rigs, and studio overlays.',
                secText: 'Text Animations',
                secGraph: 'Graph & Curve Expressions',
                secShake: 'Active Shake',
                secStudio: 'Studio Overlays & Effects',
                editBtn: 'Edit',
                removeBtn: 'Remove',
                syncBtn: 'Sync',
                clearBtn: 'Clear',
                focusBtn: 'Select',
                clearAllBtn: 'Clear All ArkaGraph on Layer',
                textTab: 'Text',
                graphTab: 'Graph',
                shakeTab: 'Shake',
                studioTab: 'Studio'
            },
            status: {
                ready: 'Ready'
            }
        },
        id: {
            nav: { graph: 'Grafik', text: 'Teks', shake: 'Shake', studio: 'Studio', vault: 'Vault' },
            drawers: { tune: 'Setelan', modifiers: 'Modifier', anchor: 'Poros' },
            graph: {
                applyCurve: 'Terapkan Kurva',
                applyCurveLoop: 'Terapkan Kurva + Loop',
                bake: 'Bake',
                clearExpr: 'Hapus Expr',
                reset: 'Reset',
                presets: 'Preset',
                save: 'Simpan',
                copyExpr: 'Salin Expr AE',
                customHint: 'Klik canvas tambah node · Double-click node hapus',
                bakeKeys: 'Padat Key',
                posterize: 'Posterize',
                loop: 'Loop',
                loopSub: 'Ulangi gerakan sebelum dan sesudah keyframe.',
                inLabel: 'Masuk',
                outLabel: 'Keluar',
                step: 'Jarak',
                curve: 'Kurva',
                stagger: 'Stagger',
                parentNull: 'Parent Null',
                coords: 'Koordinat',
                bounds: 'Batas',
                lockZ: 'Kunci Z',
                preservePos: 'Jaga posisi',
                includeExtents: 'Hitung efek/mask',
                applyAnchor: 'Terapkan Poros'
            },
            text: {
                anim: 'Animasi',
                effect: 'Efek',
                layout: 'Layout',
                split: 'Pisah',
                searchPresets: 'Cari preset teks...',
                searchEffects: 'Cari efek...',
                searchLayouts: 'Cari layout...',
                mode: 'Mode',
                modeIn: 'Masuk',
                modeOut: 'Keluar',
                modeBoth: 'Masuk & Keluar',
                textAnimTitle: 'Animasi Teks',
                textPresetsTitle: 'Preset Teks',
                applyText: 'Terapkan Animasi Teks',
                clearText: 'Hapus',
                effectTitle: 'Efek Teks',
                effectPresetsTitle: 'Preset Efek',
                applyEffect: 'Terapkan Efek Teks',
                layoutTitle: 'Layout Tipografi',
                layoutPresetsTitle: 'Preset Layout',
                applyLayout: 'Terapkan Layout Teks',
                splitTitle: 'Pemisah Teks',
                splitMode: 'Mode Pisah',
                char: 'Karakter',
                word: 'Kata',
                line: 'Baris',
                alignTimeline: 'Perataan & Timeline',
                alignment: 'Perataan',
                origLayer: 'Layer Asli',
                staggerOrder: 'Urutan Stagger',
                layerStack: 'Urutan Tumpuk',
                staggerDelay: 'Jeda Stagger',
                preserveVisual: 'Jaga posisi visual (geser 0px)',
                parentCtrl: 'Hubungkan ke controller null',
                splitBtn: 'Pisah Teks'
            },
            shake: {
                presets: 'Preset',
                custom: 'Kustom',
                searchShake: 'Cari preset shake...',
                motion: 'Gerak',
                timing: 'Waktu',
                master: 'Kekuatan',
                seed: 'Seed',
                target: 'Target',
                targetLayer: 'Layer',
                targetAdj: 'Adj Layer',
                targetNull: 'Null',
                applyShake: 'Terapkan Shake',
                marker: '+ Marker',
                bake: 'Bake',
                clear: 'Hapus',
                sync: 'Sync'
            },
            fxcut: {
                brush: 'Brush',
                cutout: 'Cutout',
                transition: 'Transisi'
            },
            vault: {
                hubPrecomps: 'Precomp',
                hubIcons: 'Ikon',
                hubSfx: 'SFX',
                savePrecomp: '+ Simpan Precomp',
                search: 'Cari aset, tag...',
                atCti: 'Di Playhead',
                consolidate: 'Gabung Footage',
                autoFit: 'Pas Layar',
                importBtn: 'Impor',
                emptyTitle: 'Vault masih kosong',
                emptyDesc: 'Pilih precomp lalu klik Simpan Precomp (Alt+V) untuk membangun koleksi aset.',
                emptyFilterTitle: 'Aset tidak ditemukan',
                emptyFilterDesc: 'Coba kata kunci lain atau hapus filter aktif.',
                resetFilters: 'Reset Filter'
            },
            settings: {
                title: 'Pengaturan',
                desc: 'Atur fitur, tampilan, bahasa, dan pintasan.',
                tabTools: 'Alat',
                tabTheme: 'Tema',
                tabBg: 'Latar',
                tabShortcuts: 'Pintasan',
                tabGuide: 'Panduan',
                guideTitle: 'Panduan Tiap Fitur',
                guideFullTour: 'Tur Lengkap',
                guideHint: 'Pilih fitur di bawah untuk langsung menampilkan panah panduan ke fitur tersebut.',
                guideSearchPlaceholder: 'Cari fitur atau kata kunci (misal: loop, inspector, split)...',
                guideEmpty: 'Panduan tidak ditemukan. Coba kata kunci lain.',
                globalSearchPlaceholder: 'Cari semua pengaturan, tema, pintasan... (Ctrl+F)',
                globalSearchEmpty: 'Pengaturan tidak ditemukan. Coba kata kunci lain.',
                guideShowBtn: 'Lihat',
                toolsTitle: 'Fitur & Perilaku Panel',
                mirrorLabel: 'Tombol Flip Kurva',
                mirrorText: 'Tampilkan ikon mirror/flip kurva di toolbar grafik.',
                ghostLabel: 'Bayangan Kurva (Ghost)',
                ghostText: 'Tampilkan kurva sebelumnya sebagai pembanding saat mengedit.',
                reducedLabel: 'Kurangi Animasi (Ringan)',
                reducedText: 'Matikan transisi & animasi preview agar ringan di PC low-spec.',
                undoLabel: 'Cakupan Undo',
                undoText: 'Kembalikan perubahan per titik atau reset seluruh kurva sekaligus.',
                undoStep: 'Per Titik',
                undoFull: 'Penuh',
                catLayoutLabel: 'Tampilan Kategori',
                catLayoutText: 'Tampilkan kategori preset sebagai chip atas atau sidebar folder ala AtomX.',
                catLayoutChips: 'Chip Atas',
                catLayoutSidebar: 'Sidebar',
                langTitle: 'Bahasa & Panduan',
                langLabel: 'Bahasa',
                langText: 'Ubah bahasa seluruh isi panel & panduan interaktif.',
                tutLabel: 'Tutorial Awal',
                tutText: 'Tampilkan tur panah interaktif saat panel dibuka lagi.',
                tutBtn: 'Mulai Tur',
                reloadLabel: 'Refresh Ekstensi',
                reloadText: 'Muat ulang tampilan panel dan script host After Effects.',
                reloadBtn: 'Muat Ulang',
                reloadModalTitle: 'Memuat Ulang Ekstensi...',
                reloadModalSub: 'Kembali ke tampilan utama dan memuat ulang skrip.',
                reloadDoneStatus: 'EKSTENSI DIMUAT ULANG',
                themeTitle: 'Tema Panel',
                accentTitle: 'Warna Aksen',
                bgTitle: 'Latar Grafik',
                bgCustomLabel: 'Gunakan Latar Kustom',
                bgCustomText: 'Pakai gambar atau GIF di belakang canvas grafik.',
                shortcutsTitle: 'Pintasan Keyboard',
                shortcutsReset: 'Reset Default',
                shortcutsHint: 'Klik pintasan untuk ubah tombol. Tekan Esc untuk batal.',
                done: 'Selesai'
            },
            inspector: {
                title: 'Inspektur Layer',
                subtitle: 'Cek semua preset, ekspresi, shake & overlay ArkaGraph di layer terpilih.',
                copyBtn: 'Salin Daftar',
                rescanBtn: 'Scan Ulang',
                doneBtn: 'Tutup',
                scanning: 'Memindai layer terpilih...',
                previewTitle: 'Mode Preview AE',
                noLayerTitle: 'Belum Ada Layer Dipilih',
                noLayerDesc: 'Pilih layer di After Effects lalu klik Scan Ulang.',
                cleanTitle: 'Belum Ada Preset ArkaGraph',
                cleanDesc: 'Layer ini belum memiliki animator teks, ekspresi kurva, shake, atau overlay Studio dari ArkaGraph.',
                previewMsg: 'Jalankan di dalam After Effects untuk memindai preset, ekspresi, shake, dan overlay pada layer terpilih.',
                secText: 'Animasi Teks',
                secGraph: 'Ekspresi Kurva & Graph',
                secShake: 'Efek Shake Aktif',
                secStudio: 'Overlay & Efek Studio',
                editBtn: 'Edit',
                removeBtn: 'Hapus',
                syncBtn: 'Sync',
                clearBtn: 'Bersihkan',
                focusBtn: 'Pilih',
                clearAllBtn: 'Bersihkan Semua ArkaGraph di Layer',
                textTab: 'Teks',
                graphTab: 'Grafik',
                shakeTab: 'Shake',
                studioTab: 'Studio'
            },
            status: {
                ready: 'Siap'
            }
        }
    };

    function getLang() {
        return (AG.currentSettings && AG.currentSettings.features && AG.currentSettings.features.language === 'id') ? 'id' : 'en';
    }

    function t(pathKey) {
        const lang = getLang();
        const parts = String(pathKey || '').split('.');
        let cur = DICT[lang];
        for (let i = 0; i < parts.length; i++) {
            if (!cur || typeof cur !== 'object') return pathKey;
            cur = cur[parts[i]];
        }
        return typeof cur === 'string' ? cur : pathKey;
    }

    function setText(selectorOrEl, value, isId) {
        if (!value) return;
        const el = isId ? document.getElementById(selectorOrEl) : document.querySelector(selectorOrEl);
        if (el) el.textContent = value;
    }

    function setAttr(selectorOrEl, attr, value, isId) {
        if (!value) return;
        const el = isId ? document.getElementById(selectorOrEl) : document.querySelector(selectorOrEl);
        if (el) el.setAttribute(attr, value);
    }

    function setLabelTextKeepingInput(labelEl, textVal) {
        if (!labelEl) return;
        const nodes = labelEl.childNodes;
        for (let i = nodes.length - 1; i >= 0; i--) {
            if (nodes[i].nodeType === 3) {
                nodes[i].nodeValue = ' ' + textVal;
                return;
            }
        }
        labelEl.appendChild(document.createTextNode(' ' + textVal));
    }

    function applyLanguage(langOverride) {
        const lang = langOverride === 'id' ? 'id' : (langOverride === 'en' ? 'en' : getLang());
        const d = DICT[lang];

        setText('.main-view-tab[data-view="graph"] .nav-label', d.nav.graph);
        setText('.main-view-tab[data-view="text"] .nav-label', d.nav.text);
        setText('.main-view-tab[data-view="shake"] .nav-label', d.nav.shake);
        setText('.main-view-tab[data-view="fxcut"] .nav-label', d.nav.studio);
        setText('.main-view-tab[data-view="vault"] .nav-label', d.nav.vault);
        [
            ['graph', d.nav.graph],
            ['text', d.nav.text],
            ['shake', d.nav.shake],
            ['fxcut', d.nav.studio],
            ['vault', d.nav.vault]
        ].forEach(function (pair) {
            const tabEl = document.querySelector('.main-view-tab[data-view="' + pair[0] + '"]');
            if (tabEl && pair[1]) {
                tabEl.setAttribute('data-nav-tip', pair[1]);
                tabEl.setAttribute('aria-label', pair[1]);
            }
        });

        setText('#drawer-btn-tune span', d.drawers.tune);
        setText('#drawer-btn-modifiers > span:first-of-type', d.drawers.modifiers);
        setText('#drawer-btn-anchor span', d.drawers.anchor);
        setText('#btn-open-inspector .header-menu-label', d.inspector.title);
        setText('#btn-open-tutorial .header-menu-label', lang === 'id' ? 'Panduan Interaktif' : 'Tutorial Guide');
        setText('#btn-open-settings .header-menu-label', d.settings.title);
        [
            ['drawer-btn-tune', d.drawers.tune],
            ['drawer-btn-modifiers', d.drawers.modifiers],
            ['drawer-btn-anchor', d.drawers.anchor]
        ].forEach(function (pair) {
            const btnEl = document.getElementById(pair[0]);
            if (btnEl && pair[1]) {
                btnEl.setAttribute('data-nav-tip', pair[1]);
                btnEl.setAttribute('title', pair[1]);
                btnEl.setAttribute('aria-label', pair[1]);
            }
        });

        const isLoopOn = typeof AG.isLoopActive === 'function' ? AG.isLoopActive() : false;
        setText('btn-apply-label', isLoopOn ? d.graph.applyCurveLoop : d.graph.applyCurve, true);
        setText('btn-bake', d.graph.bake, true);
        setText('btn-clear', d.graph.clearExpr, true);
        setText('btn-reset-graph', d.graph.reset, true);
        setText('#presets-header .presets-title-group .section-label', d.graph.presets);
        setText('#btn-save-preset .preset-save-label', d.graph.save);
        setText('#btn-tune-copy-expr span', d.graph.copyExpr);
        setText('.tune-helper-note', d.graph.customHint);

        setText('#bake-row .param-label', d.graph.bakeKeys);
        setText('#posterize-row .param-label', d.graph.posterize);
        setText('#loop-row .looping-label', d.graph.loop);
        setText('#loop-row .looping-text', d.graph.loopSub);
        setText('#loop-row label.looping-count:nth-of-type(2) .looping-count-name', d.graph.inLabel);
        setText('#loop-row label.looping-count:nth-of-type(3) .looping-count-name', d.graph.outLabel);
        setText('.stagger-field span:first-child', d.graph.step);
        setText('btn-stagger-curve', d.graph.curve, true);
        setText('btn-stagger-apply', d.graph.stagger, true);
        setText('btn-create-center-null', d.graph.parentNull, true);

        const anchorOptLabels = document.querySelectorAll('#anchor-panel .anchor-options > label');
        if (anchorOptLabels[0] && anchorOptLabels[0].firstChild && anchorOptLabels[0].firstChild.nodeType === 3) {
            anchorOptLabels[0].firstChild.nodeValue = d.graph.coords;
        }
        if (anchorOptLabels[1] && anchorOptLabels[1].firstChild && anchorOptLabels[1].firstChild.nodeType === 3) {
            anchorOptLabels[1].firstChild.nodeValue = d.graph.bounds;
        }
        setLabelTextKeepingInput(document.querySelector('#anchor-panel .anchor-depth > label:last-child'), d.graph.lockZ);
        const anchorCheckLabels = document.querySelectorAll('#anchor-panel .anchor-checks label');
        if (anchorCheckLabels[0]) setLabelTextKeepingInput(anchorCheckLabels[0], d.graph.preservePos);
        if (anchorCheckLabels[1]) setLabelTextKeepingInput(anchorCheckLabels[1], d.graph.includeExtents);
        setText('anchor-apply', d.graph.applyAnchor, true);

        const setSubnavTab = function (selector, label) {
            const btn = document.querySelector(selector);
            if (!btn) return;
            const lbl = btn.querySelector('.subnav-label');
            if (lbl) lbl.textContent = label;
            else btn.textContent = label;
            btn.setAttribute('data-nav-tip', label);
            btn.setAttribute('title', label);
            btn.setAttribute('aria-label', label);
        };
        setSubnavTab('#text-sub-tabs .text-sub-tab[data-sub-view="animation"]', d.text.anim);
        setSubnavTab('#text-sub-tabs .text-sub-tab[data-sub-view="effect"]', d.text.effect);
        setSubnavTab('#text-sub-tabs .text-sub-tab[data-sub-view="layout"]', d.text.layout);
        setSubnavTab('#text-sub-tabs .text-sub-tab[data-sub-view="split"]', d.text.split);
        setAttr('text-search-input', 'placeholder', d.text.searchPresets, true);
        setAttr('effect-search-input', 'placeholder', d.text.searchEffects, true);
        setAttr('layout-search-input', 'placeholder', d.text.searchLayouts, true);
        setText('#text-anim-sub-view .text-panel-header .section-label', d.text.textAnimTitle);
        setText('#text-anim-sub-view .text-presets-header .section-label', d.text.textPresetsTitle);
        setText('#text-anim-sub-view .text-mode-row .param-label', d.text.mode);
        setText('#text-anim-mode .seg-btn[data-text-mode="in"]', d.text.modeIn);
        setText('#text-anim-mode .seg-btn[data-text-mode="out"]', d.text.modeOut);
        setText('#text-anim-mode .seg-btn[data-text-mode="both"]', d.text.modeBoth);
        setText('btn-apply-text', d.text.applyText, true);
        setText('btn-clear-text', d.text.clearText, true);
        setText('#text-effect-sub-view .text-panel-header .section-label', d.text.effectTitle);
        setText('#text-effect-sub-view .text-presets-header .section-label', d.text.effectPresetsTitle);
        setText('btn-apply-effect', d.text.applyEffect, true);
        setText('#text-layout-sub-view .text-panel-header .section-label', d.text.layoutTitle);
        setText('#text-layout-sub-view .text-presets-header .section-label', d.text.layoutPresetsTitle);
        setText('btn-apply-layout', d.text.applyLayout, true);
        setText('#text-split-sub-view .text-panel-header .section-label', d.text.splitTitle);
        const splitTitles = document.querySelectorAll('#text-split-sub-view .split-card-header .deck-title');
        if (splitTitles[0]) splitTitles[0].textContent = d.text.splitMode;
        if (splitTitles[1]) splitTitles[1].textContent = d.text.alignTimeline;
        setText('.split-mode-btn[data-split-mode="char"]', d.text.char);
        setText('.split-mode-btn[data-split-mode="word"]', d.text.word);
        setText('.split-mode-btn[data-split-mode="line"]', d.text.line);
        const splitLabels = document.querySelectorAll('#text-split-sub-view .deck-label');
        if (splitLabels[0]) splitLabels[0].textContent = d.text.alignment;
        if (splitLabels[1]) splitLabels[1].textContent = d.text.origLayer;
        if (splitLabels[2]) splitLabels[2].textContent = d.text.staggerOrder;
        if (splitLabels[3]) splitLabels[3].textContent = d.text.layerStack;
        if (splitLabels[4]) splitLabels[4].textContent = d.text.staggerDelay;
        const splitChecks = document.querySelectorAll('#text-split-sub-view .split-toggle-label');
        if (splitChecks[0]) splitChecks[0].textContent = d.text.preserveVisual;
        if (splitChecks[1]) splitChecks[1].textContent = d.text.parentCtrl;
        setText('btn-execute-split', d.text.splitBtn, true);

        setText('#shake-sub-tabs .shake-sub-tab[data-subtab="presets"]', d.shake.presets);
        setText('#shake-sub-tabs .shake-sub-tab[data-subtab="custom"]', d.shake.custom);
        setAttr('shake-preset-search', 'placeholder', d.shake.searchShake, true);
        setText('#shake-custom-nav .seg-btn[data-custom-view="motion"]', d.shake.motion);
        setText('#shake-custom-nav .seg-btn[data-custom-view="timing"]', d.shake.timing);
        setText('#shake-actions .shake-master-wrap .shake-master-label', d.shake.master);
        setText('#shake-actions .shake-seed-label', d.shake.seed);
        setText('#shake-actions .shake-target-row .shake-master-label', d.shake.target);
        setText('#shake-target-ctrl .seg-btn[data-shake-target="layer"]', d.shake.targetLayer);
        setText('#shake-target-ctrl .seg-btn[data-shake-target="adjustment"]', d.shake.targetAdj);
        setText('#shake-target-ctrl .seg-btn[data-shake-target="null"]', d.shake.targetNull);
        setText('shake-btn-apply', d.shake.applyShake, true);
        setText('shake-btn-add-marker', d.shake.marker, true);
        setText('shake-btn-bake', d.shake.bake, true);
        setText('shake-btn-clear', d.shake.clear, true);
        setText('shake-btn-read', d.shake.sync, true);

        setSubnavTab('#fxcut-sub-tabs .fxcut-sub-tab[data-fxcut-sub="doodle"]', d.fxcut.brush);
        setSubnavTab('#fxcut-sub-tabs .fxcut-sub-tab[data-fxcut-sub="cutout"]', d.fxcut.cutout);
        setSubnavTab('#fxcut-sub-tabs .fxcut-sub-tab[data-fxcut-sub="transition"]', d.fxcut.transition);
        setSubnavTab('#vault-hub-tabs .seg-btn[data-vault-hub="precomps"]', d.vault.hubPrecomps);
        setSubnavTab('#vault-hub-tabs .seg-btn[data-vault-hub="icons"]', d.vault.hubIcons);
        setSubnavTab('#vault-hub-tabs .seg-btn[data-vault-hub="sfx"]', d.vault.hubSfx);
        setSubnavTab('#vault-hub-tabs .seg-btn[data-vault-hub="mockups"]', 'Mockups');

        setText('#vault-btn-save .vault-save-label', d.vault.savePrecomp);
        setAttr('vault-search-input', 'placeholder', d.vault.search, true);
        setText('#vault-toggle-cti + span', d.vault.atCti);
        setText('#vault-toggle-consolidate + span', d.vault.consolidate);
        setText('#vault-toggle-autofit + span', d.vault.autoFit);
        setText('vault-btn-import-selected', d.vault.importBtn, true);

        setText('settings-dialog-title', d.settings.title, true);
        setText('#settings-dialog .dialog-description', d.settings.desc);
        const settingsTabLabels = [
            ['tools', d.settings.tabTools],
            ['theme', d.settings.tabTheme],
            ['background', d.settings.tabBg],
            ['shortcuts', d.settings.tabShortcuts],
            ['guide', d.settings.tabGuide]
        ];
        settingsTabLabels.forEach(function (entry) {
            const btn = document.querySelector('#settings-tab-bar .seg-btn[data-settings-tab="' + entry[0] + '"]');
            if (btn) {
                btn.setAttribute('data-nav-tip', entry[1]);
                btn.setAttribute('title', entry[1]);
                btn.setAttribute('aria-label', entry[1]);
            }
        });
        setText('settings-guide-title', d.settings.guideTitle, true);
        setText('btn-guide-full-tour', d.settings.guideFullTour, true);
        setText('settings-guide-hint', d.settings.guideHint, true);
        setAttr('settings-guide-search', 'placeholder', d.settings.guideSearchPlaceholder, true);
        setAttr('settings-global-search', 'placeholder', d.settings.globalSearchPlaceholder, true);
        if (AG.settingsPanel && typeof AG.settingsPanel.refresh === 'function') {
            AG.settingsPanel.refresh();
        }
        setText('settings-tools-section-title', d.settings.toolsTitle, true);
        setText('setting-mirror-label', d.settings.mirrorLabel, true);
        setText('setting-mirror-text', d.settings.mirrorText, true);
        setText('setting-ghost-label', d.settings.ghostLabel, true);
        setText('setting-ghost-text', d.settings.ghostText, true);
        setText('setting-reduced-label', d.settings.reducedLabel, true);
        setText('setting-reduced-text', d.settings.reducedText, true);
        setText('setting-undo-label', d.settings.undoLabel, true);
        setText('setting-undo-text', d.settings.undoText, true);
        setText('#settings-undo-mode .seg-btn[data-undo-mode="step"]', d.settings.undoStep);
        setText('#settings-undo-mode .seg-btn[data-undo-mode="full"]', d.settings.undoFull);
        setText('setting-catlayout-label', d.settings.catLayoutLabel, true);
        setText('setting-catlayout-text', d.settings.catLayoutText, true);
        setText('#settings-category-layout .seg-btn[data-cat-layout="chips"]', d.settings.catLayoutChips);
        setText('#settings-category-layout .seg-btn[data-cat-layout="sidebar"]', d.settings.catLayoutSidebar);
        setText('inspector-dialog-title', d.inspector.title, true);
        setText('inspector-dialog-subtitle', d.inspector.subtitle, true);
        setText('btn-inspector-copy', d.inspector.copyBtn, true);
        setText('btn-inspector-scan', d.inspector.rescanBtn, true);
        setText('btn-inspector-close-footer', d.inspector.doneBtn, true);
        setText('settings-lang-section-title', d.settings.langTitle, true);
        setText('setting-lang-label', d.settings.langLabel, true);
        setText('setting-lang-text', d.settings.langText, true);
        setText('setting-tut-label', d.settings.tutLabel, true);
        setText('setting-tut-text', d.settings.tutText, true);
        setText('btn-launch-tutorial-settings', d.settings.tutBtn, true);
        setText('setting-reload-label', d.settings.reloadLabel, true);
        setText('setting-reload-text', d.settings.reloadText, true);
        setText('btn-reload-extension', d.settings.reloadBtn, true);
        setText('reload-dialog-title', d.settings.reloadModalTitle, true);
        setText('reload-dialog-sub', d.settings.reloadModalSub, true);
        const themeTitles = document.querySelectorAll('#settings-pane-theme .settings-section-title');
        if (themeTitles[0]) themeTitles[0].textContent = d.settings.themeTitle;
        if (themeTitles[1]) themeTitles[1].textContent = d.settings.accentTitle;
        setText('#settings-pane-background .settings-section-title', d.settings.bgTitle);
        const bgLabels = document.querySelectorAll('#settings-pane-background .settings-toggle-label, #settings-pane-background .settings-toggle-text');
        if (bgLabels[0]) bgLabels[0].textContent = d.settings.bgCustomLabel;
        if (bgLabels[1]) bgLabels[1].textContent = d.settings.bgCustomText;
        setText('#settings-pane-shortcuts .settings-section-title', d.settings.shortcutsTitle);
        setText('btn-reset-shortcuts', d.settings.shortcutsReset, true);
        setText('#settings-pane-shortcuts .settings-shortcuts-hint', d.settings.shortcutsHint);
        setText('btn-close-settings-footer', d.settings.done, true);

        const statusEl = document.getElementById('status-msg');
        if (statusEl && (statusEl.textContent === 'Ready' || statusEl.textContent === 'Siap')) {
            statusEl.textContent = d.status.ready;
        }
    }

    AG.i18n = {
        DICT: DICT,
        getLang: getLang,
        t: t,
        applyLanguage: applyLanguage
    };
})(typeof window !== 'undefined' ? window : globalThis);
