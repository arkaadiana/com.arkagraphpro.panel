(function () {
    'use strict';
    const AG = window.AG;

    function isGhostEnabled() {
        return !!(AG.currentSettings && AG.currentSettings.features && AG.currentSettings.features.ghostEnabled);
    }

    function hasGraphBackground() {
        const background = AG.currentSettings && AG.currentSettings.background;
        return !!(background && background.enabled && background.dataUrl);
    }

    function applyGraphBackground() {
        const background = AG.currentSettings && AG.currentSettings.background;
        const enabled = hasGraphBackground();
        AG.dom.canvasContainer.classList.toggle('has-custom-bg', enabled);
        AG.dom.canvasBackground.classList.toggle('active', enabled);
        AG.dom.canvasBackgroundGradient.classList.toggle('active', enabled);
        AG.dom.canvasBackground.style.backgroundImage = enabled ? 'url("' + background.dataUrl + '")' : '';
    }

    function captureReferenceCurve(replace, snapshot) {
        if (!isGhostEnabled()) { AG.state.referenceCurve = null; return; }
        // Editing an existing reference must not make the ghost follow the edit.
        // Only an explicit baseline action (Apply, Sync or preset) replaces it.
        if (AG.state.referenceCurve && !replace) return;
        AG.state.referenceCurve = AG.clone(snapshot || AG.getCurrentSnapshot());
    }

    function refreshFeatureVisibility() {
        const mirrorEnabled = !!(AG.currentSettings && AG.currentSettings.features && AG.currentSettings.features.mirrorEnabled);
        AG.dom.mirrorButton.classList.toggle('hidden', !mirrorEnabled);
        if (!isGhostEnabled()) AG.state.referenceCurve = null;
    }

    function applySettingsLanguageCopy(settings) {
        if (AG.i18n && typeof AG.i18n.applyLanguage === 'function') {
            AG.i18n.applyLanguage(settings && settings.features ? settings.features.language : 'en');
        }
    }

    function initSettingsFeatures() {
        AG.settingsPanel = window.ArkaGraphSettingsPanel({
            initialSettings: AG.currentSettings,
            openButton: AG.dom.settingsButton,
            backdrop: AG.dom.settingsBackdrop,
            closeButtons: [AG.dom.settingsCloseButton, AG.dom.settingsDoneButton],
            enableMirror: AG.dom.settingsEnableMirror,
            enableGhost: AG.dom.settingsEnableGhost,
            reducedMotion: AG.dom.settingsReducedMotion,
            undoModeButtons: AG.dom.settingsUndoModeButtons,
            categoryLayoutButtons: AG.dom.settingsCategoryLayoutButtons,
            languageButtons: AG.dom.settingsLanguageButtons,
            tutorialModeToggle: AG.dom.settingsTutorialMode,
            backgroundEnabled: AG.dom.settingsBackgroundEnabled,
            backgroundInput: AG.dom.settingsBackgroundInput,
            backgroundChoose: AG.dom.settingsBackgroundChoose,
            backgroundRemove: AG.dom.settingsBackgroundRemove,
            backgroundPreview: AG.dom.settingsBackgroundPreview,
            backgroundGallery: AG.dom.settingsBackgroundGallery,
            backgroundMessage: AG.dom.settingsBackgroundMessage,
            themeGrid: AG.dom.settingsThemeGrid,
            accentGrid: AG.dom.settingsAccentGrid,
            shortcutsList: AG.dom.settingsShortcutsList,
            gesturesList: AG.dom.settingsGesturesList,
            resetShortcuts: AG.dom.settingsResetShortcuts,
            onChange: function (nextSettings) {
                AG.currentSettings = nextSettings;
                applyGraphBackground();
                refreshFeatureVisibility();
                applySettingsLanguageCopy(nextSettings);
                if (typeof AG.syncCategoryLayoutCounts === 'function') AG.syncCategoryLayoutCounts();
                if (AG.tutorial && AG.tutorial.isOpen()) AG.tutorial.renderStep();
                if (AG.presetManager) AG.presetManager.refresh();
                if (window.ArkaGraphShortcuts && window.ArkaGraphShortcuts.syncUiTags) {
                    window.ArkaGraphShortcuts.syncUiTags();
                }
                AG.draw();
                if (typeof AG.onThemeChange === 'function') {
                    AG.onThemeChange();
                }
            }
        });
        AG.currentSettings = AG.settingsPanel.getSettings();
        applySettingsLanguageCopy(AG.currentSettings);
        AG.setToolIcons();
        applyGraphBackground();
        refreshFeatureVisibility();
    }

    AG.isGhostEnabled = isGhostEnabled;
    AG.hasGraphBackground = hasGraphBackground;
    AG.applyGraphBackground = applyGraphBackground;
    AG.captureReferenceCurve = captureReferenceCurve;
    AG.refreshFeatureVisibility = refreshFeatureVisibility;
    AG.initSettingsFeatures = initSettingsFeatures;
})();
