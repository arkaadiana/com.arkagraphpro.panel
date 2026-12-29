(function (root) {
    'use strict';

    const AG = root.AG = root.AG || {};

    let selectedIndex = 0;
    let currentItems = [];
    let currentAllItems = [];

    function switchMainTab(viewName) {
        const tab = document.querySelector('.main-view-tab[data-view="' + viewName + '"]');
        if (tab) tab.click();
    }

    function clickSelector(selector) {
        const el = document.querySelector(selector);
        if (el) el.click();
    }

    function openSettingsTab(tabName) {
        if (AG.dom && AG.dom.settingsButton) AG.dom.settingsButton.click();
        clickSelector('#settings-tab-bar .seg-btn[data-settings-tab="' + tabName + '"]');
    }

    function buildCommandItems() {
        const items = [];

        items.push({
            id: 'nav-graph',
            title: 'Tab: Graph & Curve Editor',
            category: 'Navigation',
            badge: 'View',
            keywords: 'tab graph curve editor keyframe easing value speed',
            run: function () { switchMainTab('graph'); }
        });
        items.push({
            id: 'nav-text',
            title: 'Tab: Text Suite',
            category: 'Navigation',
            badge: 'View',
            keywords: 'tab text animation effect layout split typography',
            run: function () { switchMainTab('text'); }
        });
        items.push({
            id: 'nav-shake',
            title: 'Tab: Shake Studio',
            category: 'Navigation',
            badge: 'View',
            keywords: 'tab shake camera wiggle tremor motion',
            run: function () { switchMainTab('shake'); }
        });
        items.push({
            id: 'nav-studio',
            title: 'Tab: Studio & Vault',
            category: 'Navigation',
            badge: 'View',
            keywords: 'tab studio fxcut brush doodle cutout transition vault',
            run: function () { switchMainTab('fxcut'); }
        });

        items.push({
            id: 'text-sub-animation',
            title: 'Text: Animation',
            category: 'Text Feature',
            badge: 'Sub-tab',
            keywords: 'text animation preset kinetic clean commercial ads amv collage',
            run: function () {
                switchMainTab('text');
                clickSelector('#text-sub-tabs .text-sub-tab[data-sub-view="animation"]');
            }
        });
        items.push({
            id: 'text-sub-effect',
            title: 'Text: Effect (FFX & Generators)',
            category: 'Text Feature',
            badge: 'Sub-tab',
            keywords: 'text effect ffx glitch distort audio impact backplate echo',
            run: function () {
                switchMainTab('text');
                clickSelector('#text-sub-tabs .text-sub-tab[data-sub-view="effect"]');
            }
        });
        items.push({
            id: 'text-sub-layout',
            title: 'Text: Layout (Editorial Typography)',
            category: 'Text Feature',
            badge: 'Sub-tab',
            keywords: 'text layout template editorial magazine minimal archive font',
            run: function () {
                switchMainTab('text');
                clickSelector('#text-sub-tabs .text-sub-tab[data-sub-view="layout"]');
            }
        });
        items.push({
            id: 'text-sub-split',
            title: 'Text: Split (Character / Word / Line)',
            category: 'Text Feature',
            badge: 'Tool',
            keywords: 'split text splitter character word line separate break stagger',
            run: function () {
                switchMainTab('text');
                clickSelector('#text-sub-tabs .text-sub-tab[data-sub-view="split"]');
            }
        });
        items.push({
            id: 'text-split-execute',
            title: 'Split Text (Run on Selected Layer)',
            category: 'Text Feature',
            badge: 'Action',
            keywords: 'split text execute run break character word line',
            run: function () {
                switchMainTab('text');
                clickSelector('#text-sub-tabs .text-sub-tab[data-sub-view="split"]');
                clickSelector('#btn-execute-split');
            }
        });
        ['char', 'word', 'line'].forEach(function (mode) {
            const label = mode === 'char' ? 'Character' : (mode === 'word' ? 'Word' : 'Line');
            items.push({
                id: 'text-split-mode-' + mode,
                title: 'Split Mode: ' + label,
                category: 'Text Feature',
                badge: 'Split',
                keywords: 'split text mode ' + label + ' ' + mode,
                run: function () {
                    switchMainTab('text');
                    clickSelector('#text-sub-tabs .text-sub-tab[data-sub-view="split"]');
                    clickSelector('#text-split-sub-view .split-mode-btn[data-split-mode="' + mode + '"]');
                }
            });
        });
        items.push({
            id: 'text-apply-anim',
            title: 'Apply Text Animation',
            category: 'Text Feature',
            badge: 'Action',
            keywords: 'apply text animation keyframes marker',
            run: function () {
                switchMainTab('text');
                clickSelector('#text-sub-tabs .text-sub-tab[data-sub-view="animation"]');
                clickSelector('#btn-apply-text');
            }
        });
        items.push({
            id: 'text-clear-anim',
            title: 'Clear Text Animation',
            category: 'Text Feature',
            badge: 'Action',
            keywords: 'clear remove reset text animation',
            run: function () {
                switchMainTab('text');
                clickSelector('#text-sub-tabs .text-sub-tab[data-sub-view="animation"]');
                clickSelector('#btn-clear-text');
            }
        });
        ['in', 'out', 'both'].forEach(function (tm) {
            const label = tm === 'both' ? 'In & Out' : tm.toUpperCase();
            items.push({
                id: 'text-mode-' + tm,
                title: 'Text Animation Phase: ' + label,
                category: 'Text Feature',
                badge: 'Phase',
                keywords: 'text animation mode phase ' + label,
                run: function () {
                    switchMainTab('text');
                    clickSelector('#text-sub-tabs .text-sub-tab[data-sub-view="animation"]');
                    clickSelector('#text-anim-mode .seg-btn[data-text-mode="' + tm + '"]');
                }
            });
        });
        items.push({
            id: 'text-apply-effect',
            title: 'Apply Selected Text Effect',
            category: 'Text Feature',
            badge: 'Action',
            keywords: 'apply text effect ffx',
            run: function () {
                switchMainTab('text');
                clickSelector('#text-sub-tabs .text-sub-tab[data-sub-view="effect"]');
                clickSelector('#btn-apply-effect');
            }
        });
        items.push({
            id: 'text-apply-layout',
            title: 'Apply Selected Text Layout',
            category: 'Text Feature',
            badge: 'Action',
            keywords: 'apply text layout template typography',
            run: function () {
                switchMainTab('text');
                clickSelector('#text-sub-tabs .text-sub-tab[data-sub-view="layout"]');
                clickSelector('#btn-apply-layout');
            }
        });
        items.push({
            id: 'text-scan-fonts',
            title: 'Scan Installed System Fonts',
            category: 'Text Feature',
            badge: 'Fonts',
            keywords: 'scan detect installed system fonts typography layout',
            run: function () {
                switchMainTab('text');
                clickSelector('#text-sub-tabs .text-sub-tab[data-sub-view="layout"]');
                clickSelector('#btn-detect-system-fonts');
            }
        });

        items.push({
            id: 'graph-apply',
            title: 'Apply Active Curve to Keyframes',
            category: 'Graph Feature',
            badge: 'Ctrl+↵',
            keywords: 'apply curve ease keyframes graph',
            run: function () {
                switchMainTab('graph');
                if (AG.dom && AG.dom.applyButton) AG.dom.applyButton.click();
            }
        });
        items.push({
            id: 'graph-bake',
            title: 'Bake Curve to Keyframes',
            category: 'Graph Feature',
            badge: 'Ctrl+B',
            keywords: 'bake expression keyframes graph',
            run: function () {
                switchMainTab('graph');
                if (AG.dom && AG.dom.bakeButton) AG.dom.bakeButton.click();
            }
        });
        items.push({
            id: 'graph-clear',
            title: 'Clear Expression from Selected Property',
            category: 'Graph Feature',
            badge: 'Alt+X',
            keywords: 'clear remove expression graph',
            run: function () {
                switchMainTab('graph');
                clickSelector('#btn-clear');
            }
        });
        items.push({
            id: 'graph-reset',
            title: 'Reset Active Graph Curve',
            category: 'Graph Feature',
            badge: 'Ctrl+Shift+R',
            keywords: 'reset curve graph default',
            run: function () {
                switchMainTab('graph');
                clickSelector('#btn-reset-graph');
            }
        });
        items.push({
            id: 'graph-value-speed',
            title: 'Toggle Value / Speed Graph',
            category: 'Graph Feature',
            badge: 'G',
            keywords: 'value speed graph mode switch',
            run: function () {
                switchMainTab('graph');
                if (typeof AG.toggleGraphViewMode === 'function') AG.toggleGraphViewMode();
            }
        });
        items.push({
            id: 'graph-sync',
            title: 'Sync Curve from AE Keyframes',
            category: 'Graph Feature',
            badge: 'Sync',
            keywords: 'sync read keyframes after effects',
            run: function () {
                switchMainTab('graph');
                if (AG.dom && AG.dom.syncButton) AG.dom.syncButton.click();
            }
        });
        items.push({
            id: 'graph-undo',
            title: 'Undo Graph Edit',
            category: 'Graph Feature',
            badge: 'Ctrl+Z',
            keywords: 'undo history graph',
            run: function () {
                switchMainTab('graph');
                clickSelector('#btn-undo');
            }
        });
        items.push({
            id: 'graph-redo',
            title: 'Redo Graph Edit',
            category: 'Graph Feature',
            badge: 'Ctrl+Y',
            keywords: 'redo history graph',
            run: function () {
                switchMainTab('graph');
                clickSelector('#btn-redo');
            }
        });
        items.push({
            id: 'graph-flip',
            title: 'Flip / Mirror Graph Curve',
            category: 'Graph Feature',
            badge: 'Ctrl+M',
            keywords: 'flip mirror reverse curve graph',
            run: function () {
                switchMainTab('graph');
                clickSelector('#btn-mirror-graph');
            }
        });
        items.push({
            id: 'graph-save-preset',
            title: 'Save Current Curve as Preset',
            category: 'Graph Feature',
            badge: 'Preset',
            keywords: 'save custom curve preset graph library',
            run: function () {
                switchMainTab('graph');
                clickSelector('#btn-save-preset');
            }
        });
        items.push({
            id: 'graph-tune',
            title: 'Open Drawer: Tune Curve Parameters',
            category: 'Graph Feature',
            badge: 'Drawer',
            keywords: 'tune sliders bezier css expression parameters drawer',
            run: function () {
                switchMainTab('graph');
                if (typeof AG.setGraphDrawer === 'function') AG.setGraphDrawer('tune');
            }
        });
        items.push({
            id: 'graph-modifiers',
            title: 'Open Drawer: Modifiers (Bake / Posterize / Loop)',
            category: 'Graph Feature',
            badge: 'Drawer',
            keywords: 'modifiers bake posterize fps loop cycle stagger parent null',
            run: function () {
                switchMainTab('graph');
                if (typeof AG.setGraphDrawer === 'function') AG.setGraphDrawer('modifiers');
            }
        });
        items.push({
            id: 'graph-loop-toggle',
            title: 'Toggle Loop Motion (In & Out)',
            category: 'Graph Feature',
            badge: 'Loop',
            keywords: 'loop cycle pingpong repeat motion in out',
            run: function () {
                switchMainTab('graph');
                if (typeof AG.setGraphDrawer === 'function') AG.setGraphDrawer('modifiers');
                clickSelector('#loop-enabled');
            }
        });
        items.push({
            id: 'graph-anchor',
            title: 'Open Drawer: Anchor Point Tool',
            category: 'Graph Feature',
            badge: 'Drawer',
            keywords: 'anchor point pivot center bounds alignment position',
            run: function () {
                switchMainTab('graph');
                if (typeof AG.setGraphDrawer === 'function') AG.setGraphDrawer('anchor');
            }
        });
        items.push({
            id: 'graph-anchor-apply',
            title: 'Apply Anchor Point to Layer',
            category: 'Graph Feature',
            badge: 'Anchor',
            keywords: 'apply anchor point pivot center',
            run: function () {
                switchMainTab('graph');
                if (typeof AG.setGraphDrawer === 'function') AG.setGraphDrawer('anchor');
                clickSelector('#anchor-apply');
            }
        });
        items.push({
            id: 'graph-anchor-sync',
            title: 'Sync Anchor Point from AE Layer',
            category: 'Graph Feature',
            badge: 'Anchor',
            keywords: 'sync read anchor point bounds',
            run: function () {
                switchMainTab('graph');
                if (typeof AG.setGraphDrawer === 'function') AG.setGraphDrawer('anchor');
                clickSelector('#anchor-sync');
            }
        });
        items.push({
            id: 'graph-copy-expr',
            title: 'Copy Generated AE Curve Expression',
            category: 'Graph Feature',
            badge: 'Copy',
            keywords: 'copy after effects expression clipboard',
            run: function () {
                switchMainTab('graph');
                if (typeof AG.setGraphDrawer === 'function') AG.setGraphDrawer('tune');
                clickSelector('#btn-tune-copy-expr');
            }
        });
        items.push({
            id: 'tool-stagger',
            title: 'Stagger Selected Layers / Keys',
            category: 'AE Tools',
            badge: 'Offset',
            keywords: 'stagger sequence offset cascade layers keyframes',
            run: function () {
                clickSelector('#btn-stagger-apply');
            }
        });
        items.push({
            id: 'tool-stagger-curve',
            title: 'Stagger Along Active Graph Curve',
            category: 'AE Tools',
            badge: 'Offset',
            keywords: 'stagger curve ease offset sequence',
            run: function () {
                switchMainTab('graph');
                if (typeof AG.setGraphDrawer === 'function') AG.setGraphDrawer('modifiers');
                clickSelector('#btn-stagger-curve');
            }
        });
        items.push({
            id: 'tool-center-null',
            title: 'Create Parent Null at Center',
            category: 'AE Tools',
            badge: 'Rig',
            keywords: 'parent null center rig group layers',
            run: function () {
                clickSelector('#btn-create-center-null');
            }
        });

        ['bezier', 'elastic', 'bounce', 'steps', 'wave', 'custom'].forEach(function (eng) {
            const label = eng === 'bezier' ? 'Bézier' : (eng.charAt(0).toUpperCase() + eng.slice(1));
            items.push({
                id: 'eng-' + eng,
                title: 'Switch Engine: ' + label,
                category: 'Curve Engine',
                badge: label,
                keywords: 'engine curve ' + eng + ' ' + label,
                run: function () {
                    switchMainTab('graph');
                    if (typeof AG.setEngine === 'function') AG.setEngine(eng);
                }
            });
        });

        items.push({
            id: 'shake-sub-presets',
            title: 'Shake: Presets Browser',
            category: 'Shake Feature',
            badge: 'Sub-tab',
            keywords: 'shake presets library impact glitch amv',
            run: function () {
                switchMainTab('shake');
                clickSelector('#shake-sub-tabs .shake-sub-tab[data-subtab="presets"]');
            }
        });
        items.push({
            id: 'shake-sub-custom-motion',
            title: 'Shake: Custom Motion Parameters',
            category: 'Shake Feature',
            badge: 'Sub-tab',
            keywords: 'shake custom xy pad frequency octaves position rotation scale skew',
            run: function () {
                switchMainTab('shake');
                clickSelector('#shake-sub-tabs .shake-sub-tab[data-subtab="custom"]');
                clickSelector('#shake-custom-nav .seg-btn[data-custom-view="motion"]');
            }
        });
        items.push({
            id: 'shake-sub-custom-timing',
            title: 'Shake: Custom Envelope & Beat Timing',
            category: 'Shake Feature',
            badge: 'Sub-tab',
            keywords: 'shake timing envelope attack hold decay overscale beat markers',
            run: function () {
                switchMainTab('shake');
                clickSelector('#shake-sub-tabs .shake-sub-tab[data-subtab="custom"]');
                clickSelector('#shake-custom-nav .seg-btn[data-custom-view="timing"]');
            }
        });
        items.push({
            id: 'shake-apply',
            title: 'Apply Shake to Selection',
            category: 'Shake Feature',
            badge: 'Action',
            keywords: 'apply shake layer wiggle',
            run: function () {
                switchMainTab('shake');
                clickSelector('#shake-btn-apply');
            }
        });
        items.push({
            id: 'shake-adj',
            title: 'Apply Shake via Adjustment Layer',
            category: 'Shake Feature',
            badge: 'Adj Layer',
            keywords: 'shake adjustment layer global camera',
            run: function () {
                switchMainTab('shake');
                clickSelector('#shake-target-ctrl .seg-btn[data-shake-target="adjustment"]');
                clickSelector('#shake-btn-apply');
            }
        });
        items.push({
            id: 'shake-null',
            title: 'Apply Shake via Controller Null',
            category: 'Shake Feature',
            badge: 'Null Rig',
            keywords: 'shake parent null controller rig',
            run: function () {
                switchMainTab('shake');
                clickSelector('#shake-target-ctrl .seg-btn[data-shake-target="null"]');
                clickSelector('#shake-btn-apply');
            }
        });
        items.push({
            id: 'shake-marker',
            title: 'Add Shake Beat Marker at Playhead',
            category: 'Shake Feature',
            badge: 'Marker',
            keywords: 'shake beat marker playhead sync',
            run: function () {
                switchMainTab('shake');
                clickSelector('#shake-btn-add-marker');
            }
        });
        items.push({
            id: 'shake-bake',
            title: 'Bake Shake to Keyframes',
            category: 'Shake Feature',
            badge: 'Bake',
            keywords: 'shake bake keyframes expression',
            run: function () {
                switchMainTab('shake');
                clickSelector('#shake-btn-bake');
            }
        });
        items.push({
            id: 'shake-clear',
            title: 'Clear Shake from Selected Layer',
            category: 'Shake Feature',
            badge: 'Clear',
            keywords: 'shake clear remove',
            run: function () {
                switchMainTab('shake');
                clickSelector('#shake-btn-clear');
            }
        });
        items.push({
            id: 'shake-sync',
            title: 'Sync Shake Settings from AE Layer',
            category: 'Shake Feature',
            badge: 'Sync',
            keywords: 'shake read sync from layer',
            run: function () {
                switchMainTab('shake');
                clickSelector('#shake-btn-read');
            }
        });
        items.push({
            id: 'shake-dice',
            title: 'Randomize Shake Seed',
            category: 'Shake Feature',
            badge: 'Seed',
            keywords: 'shake randomize dice seed',
            run: function () {
                switchMainTab('shake');
                clickSelector('#shake-dice-btn');
            }
        });

        items.push({
            id: 'studio-brush',
            title: 'Studio: Brush Doodles',
            category: 'Studio Feature',
            badge: 'Sub-tab',
            keywords: 'studio brush doodle crown arrow rays underline halo stroke boil',
            run: function () {
                switchMainTab('fxcut');
                clickSelector('#fxcut-sub-tabs .fxcut-sub-tab[data-fxcut-sub="doodle"]');
            }
        });
        items.push({
            id: 'studio-cutout',
            title: 'Studio: Cutout & Paper',
            category: 'Studio Feature',
            badge: 'Sub-tab',
            keywords: 'studio cutout paper torn collage polaroid masking tape stamp',
            run: function () {
                switchMainTab('fxcut');
                clickSelector('#fxcut-sub-tabs .fxcut-sub-tab[data-fxcut-sub="cutout"]');
            }
        });
        items.push({
            id: 'studio-transition',
            title: 'Studio: Transitions & Zine Look',
            category: 'Studio Feature',
            badge: 'Sub-tab',
            keywords: 'studio transition flash whip glitch shake flare spin strobe prism zine',
            run: function () {
                switchMainTab('fxcut');
                clickSelector('#fxcut-sub-tabs .fxcut-sub-tab[data-fxcut-sub="transition"]');
            }
        });
        items.push({
            id: 'studio-apply',
            title: 'Apply Selected Studio Effect',
            category: 'Studio Feature',
            badge: 'Action',
            keywords: 'studio apply spawn create brush cutout transition',
            run: function () {
                switchMainTab('fxcut');
                clickSelector('#btn-apply-fxcut');
            }
        });

        items.push({
            id: 'vault-open',
            title: 'Vault: Open Precomp Assets',
            category: 'Vault Feature',
            badge: 'Alt+Shift+V',
            keywords: 'vault library precomp assets browse import templates',
            run: function () {
                switchMainTab('vault');
                if (AG.vault && typeof AG.vault.setHub === 'function') AG.vault.setHub('precomps');
            }
        });
        items.push({
            id: 'vault-icons',
            title: 'Vault: Vector Icons (Lucide & Iconify)',
            category: 'Vault Feature',
            badge: 'Icons',
            keywords: 'icons vector svg shape layer lucide iconify trim paths bezier arrows media',
            run: function () {
                switchMainTab('vault');
                if (AG.vault && typeof AG.vault.setHub === 'function') AG.vault.setHub('icons');
            }
        });
        items.push({
            id: 'vault-sfx',
            title: 'Vault: Audio SFX (Local & Openverse CC0)',
            category: 'Vault Feature',
            badge: 'SFX',
            keywords: 'sfx audio sound effects wav mp3 openverse cc0 markers cti waveform whoosh hit',
            run: function () {
                switchMainTab('vault');
                if (AG.vault && typeof AG.vault.setHub === 'function') AG.vault.setHub('sfx');
            }
        });
        items.push({
            id: 'vault-save',
            title: 'Vault: Save Selected Precomp',
            category: 'Vault Feature',
            badge: 'Alt+V',
            keywords: 'vault save precomp export template asset',
            run: function () {
                if (AG.vault && typeof AG.vault.openSaveModal === 'function') AG.vault.openSaveModal();
            }
        });
        items.push({
            id: 'vault-refresh',
            title: 'Vault: Refresh Asset Library',
            category: 'Vault Feature',
            badge: 'Refresh',
            keywords: 'vault rescan refresh library folder',
            run: function () {
                switchMainTab('vault');
                if (AG.vault && typeof AG.vault.refresh === 'function') AG.vault.refresh();
            }
        });

        items.push({
            id: 'settings-open',
            title: 'Settings: Tools & Preferences',
            category: 'System',
            badge: 'Prefs',
            keywords: 'settings tools mirror ghost reduced motion undo language reload',
            run: function () { openSettingsTab('tools'); }
        });
        items.push({
            id: 'settings-theme',
            title: 'Settings: Theme & Accent Colors',
            category: 'System',
            badge: 'Style',
            keywords: 'settings theme carbon steel olive accent mint amber coral cyan color',
            run: function () { openSettingsTab('theme'); }
        });
        items.push({
            id: 'settings-bg',
            title: 'Settings: Custom Background Wallpaper',
            category: 'System',
            badge: 'BG',
            keywords: 'settings background image wallpaper blur opacity custom',
            run: function () { openSettingsTab('background'); }
        });
        items.push({
            id: 'settings-shortcuts',
            title: 'Settings: Keyboard Shortcuts & Keybinds',
            category: 'System',
            badge: 'Keys',
            keywords: 'settings keyboard shortcuts keybind rebind hotkeys',
            run: function () { openSettingsTab('shortcuts'); }
        });
        items.push({
            id: 'settings-guide',
            title: 'Settings: Feature Guides Directory',
            category: 'Help',
            badge: 'Guide',
            keywords: 'settings guide tutorial feature walkthrough list panduan',
            run: function () { openSettingsTab('guide'); }
        });
        items.push({
            id: 'system-reduced-motion',
            title: 'Toggle Reduced Motion Mode',
            category: 'System',
            badge: 'Perf',
            keywords: 'reduced motion performance low spec disable animations',
            run: function () { clickSelector('#setting-reduced-motion'); }
        });
        items.push({
            id: 'system-lang-id',
            title: 'Language: Switch to Bahasa Indonesia',
            category: 'System',
            badge: 'ID',
            keywords: 'language bahasa indonesia terjemahan ubah',
            run: function () {
                if (AG.i18n && typeof AG.i18n.setLanguage === 'function') AG.i18n.setLanguage('id');
            }
        });
        items.push({
            id: 'system-lang-en',
            title: 'Language: Switch to English',
            category: 'System',
            badge: 'EN',
            keywords: 'language english translate switch',
            run: function () {
                if (AG.i18n && typeof AG.i18n.setLanguage === 'function') AG.i18n.setLanguage('en');
            }
        });
        items.push({
            id: 'system-reload',
            title: 'Refresh / Reload Extension Panel',
            category: 'System',
            badge: 'Ctrl+R',
            keywords: 'refresh reload restart extension panel scripts ctrl+r',
            run: function () { clickSelector('#btn-reload-extension'); }
        });
        items.push({
            id: 'inspector-open',
            title: 'Layer Inspector: Check Applied ArkaGraph Presets',
            category: 'AE Tools',
            badge: 'Inspect',
            keywords: 'inspector check scan layer applied presets expressions shake studio cutout',
            run: function () {
                if (AG.inspector && typeof AG.inspector.open === 'function') AG.inspector.open();
            }
        });
        items.push({
            id: 'system-cat-sidebar',
            title: 'Category View: AtomX-Style Sidebar Folders',
            category: 'System',
            badge: 'Layout',
            keywords: 'category sidebar folder tree atomx layout presets view',
            run: function () {
                clickSelector('#settings-category-layout .seg-btn[data-cat-layout="sidebar"]');
            }
        });
        items.push({
            id: 'system-cat-chips',
            title: 'Category View: Compact Top Chips',
            category: 'System',
            badge: 'Layout',
            keywords: 'category top chips compact layout presets view',
            run: function () {
                clickSelector('#settings-category-layout .seg-btn[data-cat-layout="chips"]');
            }
        });
        items.push({
            id: 'tutorial-open',
            title: 'Open Interactive Tutorial & Guide',
            category: 'Help',
            badge: 'Guide',
            keywords: 'tutorial guide tour help manual parameters settings indonesia english',
            run: function () {
                if (AG.tutorial && typeof AG.tutorial.open === 'function') AG.tutorial.open(0);
            }
        });

        if (Array.isArray(root.ArkaGraphBuiltInPresets)) {
            root.ArkaGraphBuiltInPresets.forEach(function (p) {
                items.push({
                    id: 'gp-' + p.id,
                    title: p.label,
                    category: 'Graph Preset',
                    badge: p.engine,
                    keywords: 'preset curve ' + p.engine + ' ' + p.label,
                    run: function () {
                        switchMainTab('graph');
                        if (typeof AG.applyPresetState === 'function') AG.applyPresetState(p);
                    }
                });
            });
        }

        if (AG.storage && typeof AG.storage.getPresets === 'function') {
            AG.storage.getPresets().forEach(function (up) {
                items.push({
                    id: 'gup-' + up.id,
                    title: up.label || 'Custom Curve',
                    category: 'Custom Graph',
                    badge: up.engine || 'custom',
                    keywords: 'custom user graph preset ' + (up.label || '') + ' ' + (up.engine || ''),
                    run: function () {
                        switchMainTab('graph');
                        if (typeof AG.applyPresetState === 'function') AG.applyPresetState(up);
                    }
                });
            });
        }

        if (root.TEXT_PRESETS && typeof root.TEXT_PRESETS === 'object') {
            Object.keys(root.TEXT_PRESETS).forEach(function (key) {
                const tp = root.TEXT_PRESETS[key];
                items.push({
                    id: 'tp-' + key,
                    title: tp.name || key,
                    category: 'Text Anim',
                    badge: tp.category || 'Text',
                    keywords: 'text animation ' + (tp.name || '') + ' ' + (tp.category || '') + ' ' + (tp.hint || ''),
                    run: function () {
                        switchMainTab('text');
                        clickSelector('#text-sub-tabs .text-sub-tab[data-sub-view="animation"]');
                        clickSelector('#text-presets-grid .preset-card[data-preset-id="' + key + '"]');
                    }
                });
            });
        }

        if (root.TEXT_EFFECTS && typeof root.TEXT_EFFECTS === 'object') {
            Object.keys(root.TEXT_EFFECTS).forEach(function (key) {
                const te = root.TEXT_EFFECTS[key];
                items.push({
                    id: 'te-' + key,
                    title: te.name || key,
                    category: 'Text Effect',
                    badge: te.category || 'FX',
                    keywords: 'text effect ffx ' + (te.name || '') + ' ' + (te.category || '') + ' ' + (te.hint || ''),
                    run: function () {
                        switchMainTab('text');
                        clickSelector('#text-sub-tabs .text-sub-tab[data-sub-view="effect"]');
                        clickSelector('#text-effects-grid .preset-card[data-effect-id="' + key + '"]');
                    }
                });
            });
        }

        if (root.TEXT_LAYOUTS && typeof root.TEXT_LAYOUTS === 'object') {
            Object.keys(root.TEXT_LAYOUTS).forEach(function (key) {
                const tl = root.TEXT_LAYOUTS[key];
                items.push({
                    id: 'tl-' + key,
                    title: tl.name || key,
                    category: 'Text Layout',
                    badge: tl.category || 'Layout',
                    keywords: 'text layout template editorial ' + (tl.name || '') + ' ' + (tl.category || '') + ' ' + (tl.hint || ''),
                    run: function () {
                        switchMainTab('text');
                        clickSelector('#text-sub-tabs .text-sub-tab[data-sub-view="layout"]');
                        clickSelector('#text-layouts-grid .preset-card[data-layout-id="' + key + '"]');
                    }
                });
            });
        }

        if (root.ArkaGraphShakePresets && typeof root.ArkaGraphShakePresets.getAll === 'function') {
            root.ArkaGraphShakePresets.getAll().forEach(function (sp) {
                items.push({
                    id: 'sp-' + sp.id,
                    title: sp.name,
                    category: 'Shake Preset',
                    badge: sp.category || 'Shake',
                    keywords: 'shake preset ' + sp.name + ' ' + (sp.category || ''),
                    run: function () {
                        switchMainTab('shake');
                        clickSelector('#shake-sub-tabs .shake-sub-tab[data-subtab="presets"]');
                        clickSelector('#shake-presets-grid .shake-preset-card[data-preset-id="' + sp.id + '"]');
                    }
                });
            });
        }

        if (Array.isArray(root.FXCUT_PRESETS)) {
            root.FXCUT_PRESETS.forEach(function (fp) {
                const subLabel = fp.category === 'doodle' ? 'Brush' : (fp.category === 'cutout' ? 'Cutout' : 'Transition');
                items.push({
                    id: 'fp-' + fp.id,
                    title: fp.title,
                    category: 'Studio · ' + subLabel,
                    badge: fp.tag || subLabel,
                    keywords: 'studio ' + subLabel + ' ' + fp.title + ' ' + (fp.tag || '') + ' ' + (fp.desc || ''),
                    run: function () {
                        switchMainTab('fxcut');
                        clickSelector('#fxcut-sub-tabs .fxcut-sub-tab[data-fxcut-sub="' + fp.category + '"]');
                        clickSelector('#fxcut-presets-grid .preset-card[data-fxcut-id="' + fp.id + '"]');
                    }
                });
            });
        }

        return items;
    }

    function scoreItem(item, tokens) {
        const title = String(item.title || '').toLowerCase();
        const cat = String(item.category || '').toLowerCase();
        const badge = String(item.badge || '').toLowerCase();
        const kw = String(item.keywords || '').toLowerCase();
        const hay = title + ' ' + cat + ' ' + badge + ' ' + kw;
        for (let i = 0; i < tokens.length; i++) {
            if (hay.indexOf(tokens[i]) === -1) return -1;
        }
        let score = 0;
        const first = tokens[0];
        if (title.indexOf(first) === 0) score += 120;
        else if (title.indexOf(' ' + first) !== -1 || title.indexOf(':' + ' ' + first) !== -1) score += 95;
        else if (title.indexOf(first) !== -1) score += 70;
        if (cat.indexOf('feature') !== -1 || cat === 'navigation' || cat === 'ae tools' || cat === 'system' || cat === 'curve engine') score += 25;
        for (let j = 1; j < tokens.length; j++) {
            if (title.indexOf(tokens[j]) !== -1) score += 30;
        }
        return score;
    }

    function filterCommandItems(items, query) {
        const q = String(query || '').toLowerCase().trim();
        if (!q) return items.slice(0, 36);
        const tokens = q.split(/\s+/).filter(Boolean);
        const scored = [];
        for (let i = 0; i < items.length; i++) {
            const s = scoreItem(items[i], tokens);
            if (s >= 0) scored.push({ item: items[i], score: s, idx: i });
        }
        scored.sort(function (a, b) {
            if (b.score !== a.score) return b.score - a.score;
            return a.idx - b.idx;
        });
        return scored.slice(0, 48).map(function (entry) { return entry.item; });
    }

    function renderPaletteList() {
        const listEl = document.getElementById('cmd-palette-list');
        if (!listEl) return;
        listEl.innerHTML = '';
        if (currentItems.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'cmd-palette-empty';
            empty.textContent = 'No matching commands or presets.';
            listEl.appendChild(empty);
            return;
        }
        if (selectedIndex >= currentItems.length) selectedIndex = currentItems.length - 1;
        if (selectedIndex < 0) selectedIndex = 0;

        currentItems.forEach(function (item, idx) {
            const row = document.createElement('button');
            row.type = 'button';
            row.className = 'cmd-palette-item' + (idx === selectedIndex ? ' active' : '');
            row.setAttribute('role', 'option');
            row.setAttribute('aria-selected', String(idx === selectedIndex));

            const left = document.createElement('div');
            left.className = 'cmd-palette-item-left';
            const titleEl = document.createElement('span');
            titleEl.className = 'cmd-palette-item-title';
            titleEl.textContent = item.title;
            const catEl = document.createElement('span');
            catEl.className = 'cmd-palette-item-cat';
            catEl.textContent = item.category;
            left.appendChild(titleEl);
            left.appendChild(catEl);

            const badgeEl = document.createElement('span');
            badgeEl.className = 'cmd-palette-item-badge';
            badgeEl.textContent = item.badge || '';

            row.appendChild(left);
            row.appendChild(badgeEl);
            row.addEventListener('mouseenter', function () {
                if (selectedIndex !== idx) {
                    selectedIndex = idx;
                    syncActiveRow();
                }
            });
            row.addEventListener('click', function () {
                executeItem(idx);
            });
            listEl.appendChild(row);
        });
    }

    function syncActiveRow() {
        const listEl = document.getElementById('cmd-palette-list');
        if (!listEl) return;
        const rows = listEl.querySelectorAll('.cmd-palette-item');
        rows.forEach(function (el, idx) {
            const isActive = idx === selectedIndex;
            el.classList.toggle('active', isActive);
            el.setAttribute('aria-selected', String(isActive));
            if (isActive && typeof el.scrollIntoView === 'function') {
                el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            }
        });
    }

    function executeItem(idx) {
        const item = currentItems[idx];
        close();
        if (item && typeof item.run === 'function') {
            item.run();
        }
    }

    function open() {
        const backdrop = document.getElementById('cmd-palette-backdrop');
        const input = document.getElementById('cmd-palette-input');
        if (!backdrop || !input) return;
        currentAllItems = buildCommandItems();
        selectedIndex = 0;
        input.value = '';
        currentItems = filterCommandItems(currentAllItems, '');
        renderPaletteList();
        backdrop.classList.remove('hidden');
        setTimeout(function () {
            input.focus();
        }, 10);
    }

    function close() {
        const backdrop = document.getElementById('cmd-palette-backdrop');
        if (backdrop) backdrop.classList.add('hidden');
    }

    function isOpen() {
        const backdrop = document.getElementById('cmd-palette-backdrop');
        return !!(backdrop && !backdrop.classList.contains('hidden'));
    }

    function init() {
        const backdrop = document.getElementById('cmd-palette-backdrop');
        const input = document.getElementById('cmd-palette-input');
        const openBtn = document.getElementById('btn-open-palette');
        if (openBtn) {
            openBtn.addEventListener('click', function () {
                if (isOpen()) close();
                else open();
            });
        }
        if (backdrop) {
            backdrop.addEventListener('mousedown', function (e) {
                if (e.target === backdrop) close();
            });
        }
        if (input) {
            input.addEventListener('input', function () {
                selectedIndex = 0;
                currentItems = filterCommandItems(currentAllItems, input.value);
                renderPaletteList();
            });
            input.addEventListener('keydown', function (e) {
                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    if (currentItems.length > 0) {
                        selectedIndex = (selectedIndex + 1) % currentItems.length;
                        syncActiveRow();
                    }
                } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    if (currentItems.length > 0) {
                        selectedIndex = (selectedIndex - 1 + currentItems.length) % currentItems.length;
                        syncActiveRow();
                    }
                } else if (e.key === 'Enter') {
                    e.preventDefault();
                    if (currentItems.length > 0) executeItem(selectedIndex);
                } else if (e.key === 'Escape') {
                    e.preventDefault();
                    e.stopPropagation();
                    close();
                }
            });
        }
    }

    const api = {
        init: init,
        open: open,
        close: close,
        isOpen: isOpen,
        buildCommandItems: buildCommandItems,
        filterCommandItems: filterCommandItems
    };

    root.ArkaGraphCommandPalette = api;
    AG.commandPalette = api;
})(typeof window !== 'undefined' ? window : globalThis);
