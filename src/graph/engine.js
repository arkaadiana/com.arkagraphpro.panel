(function () {
    'use strict';
    const AG = window.AG;

    function getCurrentSnapshot() {
        return { engine: AG.state.engine, params: AG.clone(AG.state.params[AG.state.engine]),
            posterizeFps: AG.state.posterizeFps || 0, previewTiming: AG.clone(AG.state.previewTiming),
            viewport: AG.getCanvasViewport ? AG.getCanvasViewport() : null };
    }

    function setEngine(engineKey, options) {
        AG.state.engine = engineKey;
        AG.scaleY = 1.0;
        AG.state.manualZoom = false;
        const zoomHint = document.getElementById('canvas-zoom-hint');
        if (zoomHint) {
            clearTimeout(zoomHint._fadeTimer);
            zoomHint.classList.remove('active');
            zoomHint.textContent = 'Ctrl + Scroll to zoom';
        }
        document.querySelectorAll('.eng-tab').forEach(function (tab) {
            tab.classList.toggle('active', tab.dataset.engine === engineKey);
        });
        document.querySelectorAll('.engine-params').forEach(function (panel) {
            panel.classList.toggle('active', panel.id === 'params-' + engineKey);
        });
        const engineLabels = {
            bezier: 'Bézier',
            elastic: 'Elastic',
            bounce: 'Bounce',
            steps: 'Steps',
            wave: 'Wave',
            custom: 'Custom'
        };
        AG.dom.presetEngineLabel.textContent = engineLabels[engineKey] || engineKey;
        AG.syncCurrentInputs();
        AG.draw();
        if (AG.history && (!options || !options.skipHistory)) {
            AG.history.push('Module: ' + engineKey.toUpperCase(), 'baseline');
        }
    }

    function applyPresetState(preset) {
        if (typeof AG.captureReferenceCurve === 'function') {
            AG.captureReferenceCurve(true);
        }
        const defaults = AG.clone(window.ArkaGraphEngine.get(preset.engine).defaults);
        const merged = Object.assign(defaults, AG.clone(preset.params || {}));
        if (preset.engine === 'bezier' && !merged.mode) merged.mode = 'value';
        AG.state.params[preset.engine] = merged;
        setEngine(preset.engine);
        AG.syncCurrentInputs();
        AG.draw();
    }

    function resetCurrentEngine() {
        const currentBezierMode = AG.state.engine === 'bezier' && AG.state.params.bezier
            ? AG.state.params.bezier.mode
            : null;
        AG.state.params[AG.state.engine] = AG.clone(window.ArkaGraphEngine.get(AG.state.engine).defaults);
        if (AG.state.engine === 'bezier') {
            AG.state.params.bezier.mode = currentBezierMode || AG.state.params.bezier.mode || 'value';
        }
        AG.scaleY = 1.0;
        AG.state.manualZoom = false;
        AG.syncCurrentInputs();
        AG.state.referenceCurve = null;
        AG.notifyPresetDirty();
        AG.draw();
        if (AG.history) AG.history.push('Reset Graph', 'baseline');
        AG.setStatus('GRAPH RESET ✓', 'ok');
    }

    AG.getCurrentSnapshot = getCurrentSnapshot;
    AG.setEngine = setEngine;
    AG.applyPresetState = applyPresetState;
    AG.resetCurrentEngine = resetCurrentEngine;
})();
