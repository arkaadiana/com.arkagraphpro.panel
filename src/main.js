(function () {
    'use strict';
    const AG = window.AG;

    function init() {
        AG.initSecurity();
        if (typeof AG.initHistory === 'function') AG.initHistory();
        if (typeof AG.initShortcuts === 'function') AG.initShortcuts();
        AG.initSettingsFeatures();
        AG.bindCanvasEvents();
        AG.bindSliderEvents();
        AG.bindUiEvents();
        if (AG.initAnchorTools) AG.initAnchorTools();
        AG.initPresetFeatures();
        if (typeof AG.initShakeFeatures === 'function') AG.initShakeFeatures();
        if (AG.vault && typeof AG.vault.init === 'function') AG.vault.init();
        AG.setSliderValue('bake-steps', AG.state.bakeSteps);
        AG.syncLoopInputs();
        AG.refreshApplyButton();
        AG.syncCurrentInputs();
        AG.resizeCanvas();
        AG.refreshFps();
        let fpsBusy = false;
        const fpsTimer = window.setInterval(function () {
            if (document.hidden || fpsBusy || (AG.state && AG.state.isProjectBusy)) return;
            fpsBusy = true;
            Promise.resolve(AG.refreshFps()).finally(function () { fpsBusy = false; });
        }, 5000);
        let observer = null;
        if (typeof ResizeObserver === 'function') {
            observer = new ResizeObserver(AG.resizeCanvas);
            observer.observe(AG.dom.canvasContainer);
        }
        // DPR may change when moving the panel between displays, even when the
        // CSS dimensions stay the same.
        window.addEventListener('resize', AG.resizeCanvas);
        window.addEventListener('unload', function () {
            clearInterval(fpsTimer);
            if (observer) observer.disconnect();
            window.removeEventListener('resize', AG.resizeCanvas);
            clearTimeout(AG.statusTimer);
        });
    }

    window.addEventListener('load', init);
})();
