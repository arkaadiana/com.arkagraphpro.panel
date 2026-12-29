(function () {
    'use strict';
    const AG = window.AG;

    function notifyPresetDirty() {
        if (AG.presetManager) AG.presetManager.clearActivePreset();
    }

    function setToolIcons() {
        if (AG.dom.undoButton) {
            AG.dom.undoButton.innerHTML = '<span class="preset-icon-svg"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11"/></svg></span>';
        }
        if (AG.dom.redoButton) {
            AG.dom.redoButton.innerHTML = '<span class="preset-icon-svg"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 14l5-5-5-5"/><path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5v0A5.5 5.5 0 0 0 9.5 20H13"/></svg></span>';
        }
        AG.dom.mirrorButton.innerHTML = '<span class="preset-icon-svg"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6l-4 6 4 6"/><path d="M16 6l4 6-4 6"/><path d="M10 12h4"/></svg></span>';
        AG.dom.settingsCloseButton.innerHTML = '<span class="preset-icon-svg"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12"/><path d="M18 6L6 18"/></svg></span>';
    }

    function initPresetFeatures() {
        AG.presetDialog = window.ArkaGraphPresetDialog({
            backdrop: AG.dom.dialogBackdrop,
            title: AG.dom.dialogTitle,
            description: AG.dom.dialogDescription,
            inputWrap: AG.dom.dialogInputWrap,
            input: AG.dom.dialogInput,
            message: AG.dom.dialogMessage,
            conflict: AG.dom.dialogConflict,
            conflictTitle: AG.dom.dialogConflictTitle,
            conflictText: AG.dom.dialogConflictText,
            conflictActions: AG.dom.dialogConflictActions,
            close: AG.dom.closePresetDialogButton,
            cancel: AG.dom.dialogCancel,
            confirm: AG.dom.dialogConfirm
        });
        AG.presetManager = window.ArkaGraphPresetManager({
            engine: window.ArkaGraphEngine,
            dialog: AG.presetDialog,
            grid: AG.dom.presetGrid,
            saveButton: AG.dom.savePresetButton,
            closeDialogButton: AG.dom.closePresetDialogButton,
            initialEngine: AG.state.engine,
            getCurrentSnapshot: AG.getCurrentSnapshot,
            applyPreset: AG.applyPresetState,
            setStatus: AG.setStatus
        });
        AG.presetManager.setEngine(AG.state.engine, { preserveActive: true });
    }

    AG.notifyPresetDirty = notifyPresetDirty;
    AG.setToolIcons = setToolIcons;
    AG.initPresetFeatures = initPresetFeatures;
})();