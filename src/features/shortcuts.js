(function (root) {
    'use strict';

    const AG = root.AG;

    const SHORTCUT_DEFINITIONS = [
        { id: 'apply',            label: 'Apply Curve',           defaultKey: 'Ctrl+Enter',  category: 'Actions' },
        { id: 'bake',             label: 'Bake Keyframes',        defaultKey: 'Ctrl+B',      category: 'Actions' },
        { id: 'undo',             label: 'Undo',                  defaultKey: 'Ctrl+Z',      category: 'History' },
        { id: 'redo',             label: 'Redo',                  defaultKey: 'Ctrl+Y',      category: 'History' },
        { id: 'mirror',          label: 'Flip Curve',            defaultKey: 'Ctrl+M',      category: 'Tools' },
        { id: 'toggleGraphView', label: 'Toggle Value / Speed',  defaultKey: 'G',           category: 'Tools' },
        { id: 'commandPalette',  label: 'Command Palette',       defaultKey: 'Ctrl+K',      category: 'Tools' },
        { id: 'reloadExtension', label: 'Refresh Extension',     defaultKey: 'Ctrl+R',      category: 'Tools' },
        { id: 'resetGraph',      label: 'Reset Curve',           defaultKey: 'Ctrl+Alt+R',  category: 'Tools' },
        { id: 'clearExpr',        label: 'Clear Expression',      defaultKey: 'Ctrl+Alt+C',  category: 'Tools' },
        { id: 'engine1',          label: 'Bézier',                defaultKey: '1',           category: 'Curve Engines' },
        { id: 'engine2',          label: 'Elastic',               defaultKey: '2',           category: 'Curve Engines' },
        { id: 'engine3',          label: 'Bounce',                defaultKey: '3',           category: 'Curve Engines' },
        { id: 'engine4',          label: 'Steps',                 defaultKey: '4',           category: 'Curve Engines' },
        { id: 'engine5',          label: 'Wave',                  defaultKey: '5',           category: 'Curve Engines' },
        { id: 'engine6',          label: 'Custom',                defaultKey: '6',           category: 'Curve Engines' },
        { id: 'addBeatMarker',    label: 'Add Beat Marker',       defaultKey: '*',           category: 'Shake' },
        { id: 'applyShake',       label: 'Apply Shake',           defaultKey: 'Alt+S',       category: 'Shake' },
        { id: 'bakeShake',        label: 'Bake Keyframes',        defaultKey: 'Alt+B',       category: 'Shake' },
        { id: 'vaultSavePrecomp', label: 'Save Selected Precomp', defaultKey: 'Alt+V',       category: 'Vault' },
        { id: 'vaultOpenView',    label: 'Open Vault Browser',    defaultKey: 'Alt+Shift+V', category: 'Vault' }
    ];

    const GESTURE_DEFINITIONS = [
        { gesture: 'Shift + Drag',        description: 'Auto-straighten / Axis lock (Horizontal, Vertical, 45° tangent)' },
        { gesture: 'Ctrl + Scroll',       description: 'Vertical zoom into canvas overshoot / curves' },
        { gesture: 'Double Click Canvas', description: 'Reset zoom level back to 100% / Auto-Fit' },
        { gesture: 'Right Click Canvas',  description: 'Delete Custom node anchor point' }
    ];

    let recordingActionId = null;
    let recordingCallback = null;

    function getDefaultMap() {
        const map = {};
        SHORTCUT_DEFINITIONS.forEach(function (def) {
            map[def.id] = def.defaultKey;
        });
        return map;
    }

    function formatKeyboardEvent(event) {
        const parts = [];
        const isCtrl = event.ctrlKey || event.metaKey;
        const isAlt = event.altKey;
        const isShift = event.shiftKey;

        const key = event.key;
        if (key === 'Control' || key === 'Alt' || key === 'Shift' || key === 'Meta') {
            return null;
        }

        if (isCtrl) parts.push('Ctrl');
        if (isAlt) parts.push('Alt');
        if (isShift) parts.push('Shift');

        let keyName = key;
        if (key === '*' || event.code === 'NumpadMultiply' || event.keyCode === 106) {
            if (!isCtrl && !isAlt) return '*';
            keyName = '*';
        } else if (key === ' ' || event.code === 'Space') {
            keyName = 'Space';
        } else if (key && key.length === 1) {
            keyName = key.toUpperCase();
        } else if (key === 'Escape' || key === 'Esc' || event.keyCode === 27) {
            keyName = 'Escape';
        } else if (key === 'Enter') {
            keyName = 'Enter';
        } else if (key === 'Delete') {
            keyName = 'Delete';
        } else if (key === 'Backspace') {
            keyName = 'Backspace';
        }

        parts.push(keyName);
        return parts.join('+');
    }

    function isEscapeKey(event) {
        return event.key === 'Escape' ||
               event.key === 'Esc' ||
               event.keyCode === 27 ||
               event.which === 27 ||
               event.code === 'Escape';
    }

    function getActiveShortcuts() {
        const settings = AG.currentSettings || (root.ArkaGraphSettingsStorage ? root.ArkaGraphSettingsStorage.load() : {});
        return Object.assign(getDefaultMap(), (settings && settings.shortcuts) || {});
    }

    let lastActionTime = 0;
    let lastActionId = null;

    function executeAction(actionId) {
        const now = Date.now();
        if (lastActionId === actionId && now - lastActionTime < 100) {
            return;
        }
        lastActionTime = now;
        lastActionId = actionId;

        if (actionId === 'commandPalette') {
            if (AG.commandPalette) {
                if (AG.commandPalette.isOpen()) AG.commandPalette.close();
                else AG.commandPalette.open();
            }
            return;
        }

        if (actionId === 'vaultSavePrecomp') {
            if (AG.vault && typeof AG.vault.openSaveModal === 'function') {
                AG.vault.openSaveModal();
            }
            return;
        }

        if (actionId === 'vaultOpenView') {
            const vaultTab = document.querySelector('.main-view-tab[data-view="vault"]');
            if (vaultTab) vaultTab.click();
            setTimeout(function () {
                const searchEl = document.getElementById('vault-search-input');
                if (searchEl) searchEl.focus();
            }, 40);
            return;
        }

        if (actionId === 'apply') {
            if (AG.state && AG.state.activeView === 'shake') {
                const shakeApply = document.getElementById('shake-btn-apply');
                if (shakeApply) { shakeApply.click(); return; }
            } else if (AG.state && AG.state.activeView === 'text') {
                if (AG.state.activeTextSubView === 'effect') {
                    if (AG.dom && AG.dom.applyEffectButton) { AG.dom.applyEffectButton.click(); return; }
                } else {
                    if (AG.dom && AG.dom.applyTextButton) { AG.dom.applyTextButton.click(); return; }
                }
            }
            if (AG.dom && AG.dom.applyButton) AG.dom.applyButton.click();
        } else if (actionId === 'bake') {
            if (AG.state && AG.state.activeView === 'shake') {
                const shakeBake = document.getElementById('shake-btn-bake');
                if (shakeBake) { shakeBake.click(); return; }
            }
            if (AG.dom && AG.dom.bakeButton) AG.dom.bakeButton.click();
        } else if (actionId === 'undo') {
            if (AG.history) AG.history.undo();
        } else if (actionId === 'redo') {
            if (AG.history) AG.history.redo();
        } else if (actionId === 'mirror') {
            if (AG.mirrorCurrentGraph) AG.mirrorCurrentGraph();
        } else if (actionId === 'toggleGraphView') {
            if (AG.state && AG.state.activeView === 'graph' && typeof AG.toggleGraphViewMode === 'function') {
                AG.toggleGraphViewMode();
            }
        } else if (actionId === 'resetGraph') {
            if (AG.resetCurrentEngine) AG.resetCurrentEngine();
        } else if (actionId === 'clearExpr') {
            if (AG.clearExpression) AG.clearExpression();
        } else if (actionId === 'engine1') {
            if (AG.setEngine) AG.setEngine('bezier');
        } else if (actionId === 'engine2') {
            if (AG.setEngine) AG.setEngine('elastic');
        } else if (actionId === 'engine3') {
            if (AG.setEngine) AG.setEngine('bounce');
        } else if (actionId === 'engine4') {
            if (AG.setEngine) AG.setEngine('steps');
        } else if (actionId === 'engine5') {
            if (AG.setEngine) AG.setEngine('wave');
        } else if (actionId === 'engine6') {
            if (AG.setEngine) AG.setEngine('custom');
        } else if (actionId === 'addBeatMarker') {
            const btn = document.getElementById('shake-btn-add-marker-timing') || document.getElementById('shake-btn-add-marker');
            if (btn) btn.click();
        } else if (actionId === 'applyShake') {
            const btn = document.getElementById('shake-btn-apply');
            if (btn) btn.click();
        } else if (actionId === 'bakeShake') {
            const btn = document.getElementById('shake-btn-bake');
            if (btn) btn.click();
        } else if (actionId === 'reloadExtension') {
            const btn = document.getElementById('btn-reload-extension');
            if (btn) {
                btn.click();
                return;
            }
            try {
                sessionStorage.setItem('ag_reloaded', '1');
            } catch (eSession) {}
            if (root.location && typeof root.location.reload === 'function') {
                root.location.reload();
            }
        }
    }

    function onKeyDown(event) {
        if (recordingActionId) {
            event.preventDefault();
            event.stopPropagation();

            if (isEscapeKey(event)) {
                const cb = recordingCallback;
                recordingActionId = null;
                recordingCallback = null;
                if (cb) cb(null);
                return;
            }

            const combo = formatKeyboardEvent(event);
            if (!combo) return;

            const actionId = recordingActionId;
            const cb = recordingCallback;
            recordingActionId = null;
            recordingCallback = null;

            if (cb) cb(combo, actionId);
            return;
        }

        const tutorialLayer = document.getElementById('tutorial-coach-layer');
        const isTutorialOpen = !!(tutorialLayer && !tutorialLayer.classList.contains('hidden'));
        if (isTutorialOpen) {
            if (isEscapeKey(event)) {
                event.preventDefault();
                event.stopPropagation();
                if (AG.tutorial && typeof AG.tutorial.close === 'function') AG.tutorial.close('skip');
            }
            return;
        }

        const paletteBackdrop = document.getElementById('cmd-palette-backdrop');
        const isPaletteOpen = !!(paletteBackdrop && !paletteBackdrop.classList.contains('hidden'));
        if (isPaletteOpen) {
            if (isEscapeKey(event)) {
                event.preventDefault();
                event.stopPropagation();
                if (AG.commandPalette) AG.commandPalette.close();
            }
            return;
        }

        const inspectorModal = document.getElementById('inspector-dialog-backdrop');
        const isInspectorOpen = !!(inspectorModal && !inspectorModal.classList.contains('hidden'));
        if (isInspectorOpen) {
            if (isEscapeKey(event)) {
                event.preventDefault();
                event.stopPropagation();
                if (AG.inspector && typeof AG.inspector.close === 'function') AG.inspector.close();
            }
            return;
        }

        const vaultModal = document.getElementById('vault-dialog-backdrop');
        const isVaultModalOpen = !!(vaultModal && !vaultModal.classList.contains('hidden'));
        if (isVaultModalOpen) {
            if (isEscapeKey(event)) {
                event.preventDefault();
                event.stopPropagation();
                if (root.ArkaGraphVaultModal && typeof root.ArkaGraphVaultModal.close === 'function') {
                    root.ArkaGraphVaultModal.close();
                } else {
                    vaultModal.classList.add('hidden');
                }
            }
            return;
        }

        const tag = (event.target && event.target.tagName ? event.target.tagName : '').toUpperCase();
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (event.target && event.target.isContentEditable)) {
            return;
        }

        const combo = formatKeyboardEvent(event);
        if (!combo) return;

        const shortcuts = getActiveShortcuts();
        const inVaultView = !!(AG.state && AG.state.activeView === 'vault');

        if (!inVaultView && combo === 'Ctrl+Shift+Z') {
            event.preventDefault();
            event.stopPropagation();
            executeAction('redo');
            return;
        }

        const keys = Object.keys(shortcuts);
        for (let i = 0; i < keys.length; i++) {
            const id = keys[i];
            if (shortcuts[id] && shortcuts[id].toLowerCase() === combo.toLowerCase()) {
                if (inVaultView && id !== 'vaultSavePrecomp' && id !== 'vaultOpenView' && id !== 'commandPalette' && id !== 'reloadExtension') {
                    return;
                }
                event.preventDefault();
                event.stopPropagation();
                executeAction(id);
                return;
            }
        }
    }

    function startRecording(actionId, callback) {
        recordingActionId = actionId;
        recordingCallback = callback;
    }

    function cancelRecording() {
        if (recordingCallback) {
            recordingCallback(null);
        }
        recordingActionId = null;
        recordingCallback = null;
    }

    function buildKeyInterestsList() {
        const keyInterests = [];
        keyInterests.push({ keyCode: 27 });
        keyInterests.push({ keyCode: 13 });
        keyInterests.push({ keyCode: 13, ctrlKey: true });
        keyInterests.push({ keyCode: 13, metaKey: true });
        keyInterests.push({ keyCode: 32 });
        for (let i = 48; i <= 57; i++) {
            keyInterests.push({ keyCode: i });
            keyInterests.push({ keyCode: i, ctrlKey: true });
            keyInterests.push({ keyCode: i, altKey: true });
        }
        for (let i = 65; i <= 90; i++) {
            keyInterests.push({ keyCode: i });
            keyInterests.push({ keyCode: i, ctrlKey: true });
            keyInterests.push({ keyCode: i, ctrlKey: true, shiftKey: true });
            keyInterests.push({ keyCode: i, ctrlKey: true, altKey: true });
            keyInterests.push({ keyCode: i, altKey: true });
            keyInterests.push({ keyCode: i, altKey: true, shiftKey: true });
            keyInterests.push({ keyCode: i, metaKey: true });
            keyInterests.push({ keyCode: i, metaKey: true, shiftKey: true });
            keyInterests.push({ keyCode: i, metaKey: true, altKey: true });
        }
        keyInterests.push({ keyCode: 106 });
        keyInterests.push({ keyCode: 106, ctrlKey: true });
        keyInterests.push({ keyCode: 106, altKey: true });
        return keyInterests;
    }

    function registerKeyEventsInterest() {
        if (!AG.csInterface || typeof AG.csInterface.registerKeyEventsInterest !== 'function') {
            return;
        }
        const keyInterests = buildKeyInterestsList();
        try {
            AG.csInterface.registerKeyEventsInterest(JSON.stringify(keyInterests));
        } catch (e) {}
    }

    function syncUiTags() {
        const shortcuts = getActiveShortcuts();
        const markerTag = document.getElementById('shake-beat-marker-shortcut-tag');
        if (markerTag && shortcuts.addBeatMarker) {
            const keyStr = shortcuts.addBeatMarker.toUpperCase();
            markerTag.textContent = 'Shortcut: ' + keyStr + (keyStr === '*' ? ' (Numpad)' : '');
        }
        const vaultSaveBtn = document.getElementById('vault-btn-save');
        if (vaultSaveBtn && shortcuts.vaultSavePrecomp) {
            vaultSaveBtn.title = 'Save selected precomp (' + shortcuts.vaultSavePrecomp + ')';
            const kbd = vaultSaveBtn.querySelector('.vault-save-kbd');
            if (kbd) kbd.textContent = shortcuts.vaultSavePrecomp;
        }
        const graphModeBtns = document.querySelectorAll('#header-bezier-mode .seg-btn');
        if (graphModeBtns && shortcuts.toggleGraphView) {
            graphModeBtns.forEach(function (btn) {
                const modeName = btn.dataset.bmode === 'speed' ? 'Speed' : 'Value';
                btn.title = 'Switch to ' + modeName + ' Graph (' + shortcuts.toggleGraphView + ')';
            });
        }
        const reloadBtn = document.getElementById('btn-reload-extension');
        if (reloadBtn && shortcuts.reloadExtension) {
            reloadBtn.title = 'Refresh Extension (' + shortcuts.reloadExtension + ')';
        }
        if (AG.dom) {
            if (AG.dom.undoButton && shortcuts.undo) AG.dom.undoButton.title = 'Undo (' + shortcuts.undo + ')';
            if (AG.dom.redoButton && shortcuts.redo) AG.dom.redoButton.title = 'Redo (' + shortcuts.redo + ')';
            if (AG.dom.mirrorButton && shortcuts.mirror) AG.dom.mirrorButton.title = 'Flip curve (' + shortcuts.mirror + ')';
        }
    }

    function init() {
        window.removeEventListener('keydown', onKeyDown, true);
        window.addEventListener('keydown', onKeyDown, true);
        document.removeEventListener('keydown', onKeyDown, true);
        registerKeyEventsInterest();
        syncUiTags();
    }

    const shortcutsApi = {
        DEFINITIONS: SHORTCUT_DEFINITIONS,
        GESTURES: GESTURE_DEFINITIONS,
        getDefaultMap: getDefaultMap,
        getActiveShortcuts: getActiveShortcuts,
        buildKeyInterestsList: buildKeyInterestsList,
        startRecording: startRecording,
        cancelRecording: cancelRecording,
        executeAction: executeAction,
        isRecording: function () { return !!recordingActionId; },
        syncUiTags: syncUiTags,
        init: init
    };

    root.ArkaGraphShortcuts = shortcutsApi;
    AG.shortcuts = shortcutsApi;
    AG.initShortcuts = init;
})(window);
