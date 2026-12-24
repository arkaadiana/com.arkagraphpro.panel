(function (root) {
    'use strict';

    const AG = root.AG;

    const SHORTCUT_DEFINITIONS = [
        { id: 'apply',      label: 'Apply Graph',         defaultKey: 'Ctrl+Enter', category: 'Actions' },
        { id: 'bake',       label: 'Bake Keyframes',      defaultKey: 'Ctrl+B',     category: 'Actions' },
        { id: 'undo',       label: 'Undo Action',         defaultKey: 'Ctrl+Z',     category: 'History' },
        { id: 'redo',       label: 'Redo Action',         defaultKey: 'Ctrl+Y',     category: 'History' },
        { id: 'mirror',     label: 'Mirror / Flip Graph', defaultKey: 'Ctrl+M',     category: 'Tools' },
        { id: 'resetGraph', label: 'Reset Active Graph',  defaultKey: 'Ctrl+Alt+R', category: 'Tools' },
        { id: 'clearExpr',  label: 'Clear AE Expression', defaultKey: 'Ctrl+Alt+C', category: 'Tools' },
        { id: 'engine1',    label: 'Module: Bézier',      defaultKey: '1',          category: 'Engines' },
        { id: 'engine2',    label: 'Module: Elastic',     defaultKey: '2',          category: 'Engines' },
        { id: 'engine3',    label: 'Module: Bounce',      defaultKey: '3',          category: 'Engines' },
        { id: 'engine4',    label: 'Module: Steps',       defaultKey: '4',          category: 'Engines' },
        { id: 'engine5',    label: 'Module: Wave',        defaultKey: '5',          category: 'Engines' },
        { id: 'engine6',    label: 'Module: Custom',      defaultKey: '6',          category: 'Engines' },
        { id: 'addBeatMarker', label: 'Add Beat Marker (Shake)', defaultKey: '*',     category: 'Shake' },
        { id: 'applyShake',    label: 'Apply Shake',             defaultKey: 'Alt+S', category: 'Shake' },
        { id: 'bakeShake',     label: 'Bake Shake Keyframes',    defaultKey: 'Alt+B', category: 'Shake' }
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

        // Skip pure modifiers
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
        }
    }

    function onKeyDown(event) {
        // If recording shortcut in Settings UI
        if (recordingActionId) {
            event.preventDefault();
            event.stopPropagation();

            if (isEscapeKey(event)) {
                const cb = recordingCallback;
                recordingActionId = null;
                recordingCallback = null;
                if (cb) cb(null); // Cancelled
                return;
            }

            const combo = formatKeyboardEvent(event);
            if (!combo) return; // Still pressing modifier

            const actionId = recordingActionId;
            const cb = recordingCallback;
            recordingActionId = null;
            recordingCallback = null;

            if (cb) cb(combo, actionId);
            return;
        }

        const vaultModal = document.getElementById('vault-dialog-backdrop');
        const isVaultModalOpen = !!(vaultModal && !vaultModal.classList.contains('hidden'));
        if (isVaultModalOpen) {
            if (isEscapeKey(event)) {
                event.preventDefault();
                event.stopPropagation();
                if (window.ArkaGraphVaultModal && typeof window.ArkaGraphVaultModal.close === 'function') {
                    window.ArkaGraphVaultModal.close();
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

        if (AG.state && AG.state.activeView === 'fxcut' && AG.state.activeFxCutSubView === 'vault') {
            return;
        }

        const combo = formatKeyboardEvent(event);
        if (!combo) return;

        const shortcuts = getActiveShortcuts();

        // Built-in standard Redo alias (Ctrl+Shift+Z or Cmd+Shift+Z)
        if (combo === 'Ctrl+Shift+Z') {
            event.preventDefault();
            event.stopPropagation();
            executeAction('redo');
            return;
        }

        // Match against registered shortcuts
        const keys = Object.keys(shortcuts);
        for (let i = 0; i < keys.length; i++) {
            const id = keys[i];
            if (shortcuts[id] && shortcuts[id].toLowerCase() === combo.toLowerCase()) {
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

    function registerKeyEventsInterest() {
        if (!AG.csInterface || typeof AG.csInterface.registerKeyEventsInterest !== 'function') {
            return;
        }
        const keyInterests = [];
        // Escape (27)
        keyInterests.push({ keyCode: 27 });
        // Enter (13)
        keyInterests.push({ keyCode: 13 });
        keyInterests.push({ keyCode: 13, ctrlKey: true });
        keyInterests.push({ keyCode: 13, metaKey: true });
        // Space (32)
        keyInterests.push({ keyCode: 32 });
        // 0-9 (48-57)
        for (let i = 48; i <= 57; i++) {
            keyInterests.push({ keyCode: i });
            keyInterests.push({ keyCode: i, ctrlKey: true });
            keyInterests.push({ keyCode: i, altKey: true });
        }
        // A-Z (65-90)
        for (let i = 65; i <= 90; i++) {
            keyInterests.push({ keyCode: i });
            keyInterests.push({ keyCode: i, ctrlKey: true });
            keyInterests.push({ keyCode: i, ctrlKey: true, shiftKey: true });
            keyInterests.push({ keyCode: i, ctrlKey: true, altKey: true });
            keyInterests.push({ keyCode: i, metaKey: true });
            keyInterests.push({ keyCode: i, metaKey: true, shiftKey: true });
            keyInterests.push({ keyCode: i, metaKey: true, altKey: true });
        }
        // Numpad multiply (*) (106)
        keyInterests.push({ keyCode: 106 });
        keyInterests.push({ keyCode: 106, ctrlKey: true });
        keyInterests.push({ keyCode: 106, altKey: true });

        try {
            AG.csInterface.registerKeyEventsInterest(JSON.stringify(keyInterests));
        } catch (e) {
            // Ignored outside CEP
        }
    }

    function syncUiTags() {
        const shortcuts = getActiveShortcuts();
        const markerTag = document.getElementById('shake-beat-marker-shortcut-tag');
        if (markerTag && shortcuts.addBeatMarker) {
            const keyStr = shortcuts.addBeatMarker.toUpperCase();
            markerTag.textContent = 'SHORTCUT: ' + keyStr + (keyStr === '*' ? ' (NUMPAD)' : '');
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
