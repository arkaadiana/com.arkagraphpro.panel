(function () {
    'use strict';
    const AG = window.AG;
    AG.state = {
        engine: 'bezier',
        params: window.ArkaGraphEngine.createDefaultParams(),
        bakeSteps: 30,
        posterizeFps: 0,
        previewTiming: { start: 0, duration: 1 },
        loop: { enabled: false, infinite: false, inCount: 0, outCount: 0 },
        activeView: 'graph',
        activeTextSubView: 'animation',
        activeFxCutSubView: 'doodle',
        activeVaultHub: 'precomps',
        selectedFxCutId: 'streetCrown',
        fxCutColorHex: '#F5C82E',
        fxCutColor2Hex: '#1E2026',
        fxCutBoilFps: 10,
        fxCutDurationFrames: 10,
        textAnimMode: 'both',
        selectedTextPresetId: null,
        textPresetOverrides: {},
        selectedTextEffectId: 'elasticTwist',
        selectedTextLayoutId: 'perimeterFrame6',
        layoutFontMood: 'default',
        layoutCustomFont: '',
        layoutInheritFont: false,
        layoutFontScale: 100,
        layoutMarginPct: 8,
        layoutShapeMode: 'preset',
        layoutShapeThickness: 2,
        layoutShapeColor: 'default',
        layoutColorTheme: 'default',
        layoutPreviewRatio: 'portrait',
        layoutDetectedFonts: [],
        splitMode: 'word',
        splitPreserveVisual: true,
        splitParentNull: true,
        splitStaggerFrames: 0,
        splitOriginalAction: 'hide',
        splitAlignment: 'original',
        splitStaggerOrder: 'forward',
        splitLayerStack: 'top_to_bottom',
        shake: window.ArkaGraphShakeDefaults ? window.ArkaGraphShakeDefaults.clone() : null,
        dragging: null,
        dragStartV: undefined,
        guidelineY: undefined,
        referenceCurve: null,
        manualZoom: false,
        isProjectBusy: false
    };
    AG.scaleY = 1.0;
    AG.statusTimer = null;
    AG.presetDialog = null;
    AG.presetManager = null;
    AG.settingsPanel = null;
    AG.currentSettings = window.ArkaGraphSettingsStorage.load();
    try {
        AG.csInterface = window.__adobe_cep__ && typeof window.__adobe_cep__.evalScript === 'function' ? new CSInterface() : null;
    } catch (e) {
        AG.csInterface = null;
    }
})();
