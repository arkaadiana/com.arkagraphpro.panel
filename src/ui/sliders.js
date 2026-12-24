(function () {
    'use strict';
    const AG = window.AG;

    AG.sliderBindings = {
        'bz-x1':         { digits: 2, update: function (v) { AG.state.params.bezier.x1 = v; } },
        'bz-y1':         { digits: 2, update: function (v) { AG.state.params.bezier.y1 = v; } },
        'bz-x2':         { digits: 2, update: function (v) { AG.state.params.bezier.x2 = v; } },
        'bz-y2':         { digits: 2, update: function (v) { AG.state.params.bezier.y2 = v; } },
        'el-amp':        { digits: 2, update: function (v) { AG.state.params.elastic.amplitude = v; } },
        'el-freq':       { digits: 1, update: function (v) { AG.state.params.elastic.frequency = v; } },
        'el-decay':      { digits: 1, update: function (v) { AG.state.params.elastic.decay = v; } },
        'bn-count':      { digits: 0, update: function (v) { AG.state.params.bounce.bounces = v; } },
        'bn-rest':       { digits: 2, update: function (v) { AG.state.params.bounce.restitution = v; } },
        'st-count':      { digits: 0, update: function (v) { AG.state.params.steps.count = v; } },
        'wv-amp':        { digits: 2, update: function (v) { AG.state.params.wave.amplitude = v; } },
        'wv-freq':       { digits: 1, update: function (v) { AG.state.params.wave.frequency = v; } },
        'wv-phase':      { digits: 2, update: function (v) { AG.state.params.wave.phase = v; } },
        'bake-steps':    { digits: 0, update: function (v) { AG.state.bakeSteps = v; } },
        'posterize-fps': { digits: 0, update: function (v) { AG.state.posterizeFps = v; } }
    };

    function setSliderValue(id, value) {
        const inputEl = document.getElementById(id);
        const valEl = document.getElementById(id + '-val');
        if (!inputEl || !valEl) return;
        if (id === 'bz-y1' || id === 'bz-y2') {
            inputEl.min = Math.min(-0.5, Math.floor(value));
            inputEl.max = Math.max(1.5, Math.ceil(value));
        }
        inputEl.value = value;
        if (id === 'posterize-fps') {
            valEl.textContent = (Number(value) <= 0) ? 'OFF' : (Math.round(Number(value)) + ' FPS');
        } else {
            valEl.textContent = Number(value).toFixed(AG.sliderBindings[id].digits);
        }
    }

    function syncBezierModeButtons() {
        const label = document.querySelector('#canvas-header .section-label');
        if (label) label.textContent = AG.state.params.bezier.mode === 'speed' ? 'SPEED_GRAPH' : 'VALUE_GRAPH';
        document.querySelectorAll('#bezier-mode .seg-btn').forEach(function (btn) {
            btn.classList.toggle('active', btn.dataset.bmode === AG.state.params.bezier.mode);
        });
    }

    function syncStepsCurveButtons() {
        const cur = (AG.state.params.steps && AG.state.params.steps.curve) || 'linear';
        document.querySelectorAll('#steps-curve-mode .seg-btn').forEach(function (btn) {
            btn.classList.toggle('active', btn.dataset.scurve === cur);
        });
    }

    function syncWaveEnvelopeButtons() {
        const mode = AG.state.params.wave.envelope === 'constant' ? 'constant' : 'smooth';
        document.querySelectorAll('#wave-envelope-mode .seg-btn').forEach(function (btn) {
            const selected = btn.dataset.waveEnvelope === mode;
            btn.classList.toggle('active', selected);
            btn.setAttribute('aria-pressed', String(selected));
        });
    }

    AG.inputSyncMap = {
        bezier: function () {
            setSliderValue('bz-x1', AG.state.params.bezier.x1);
            setSliderValue('bz-y1', AG.state.params.bezier.y1);
            setSliderValue('bz-x2', AG.state.params.bezier.x2);
            setSliderValue('bz-y2', AG.state.params.bezier.y2);
            syncBezierModeButtons();
        },
        elastic: function () {
            setSliderValue('el-amp', AG.state.params.elastic.amplitude);
            setSliderValue('el-freq', AG.state.params.elastic.frequency);
            setSliderValue('el-decay', AG.state.params.elastic.decay);
        },
        bounce: function () {
            setSliderValue('bn-count', AG.state.params.bounce.bounces);
            setSliderValue('bn-rest', AG.state.params.bounce.restitution);
        },
        steps: function () {
            setSliderValue('st-count', AG.state.params.steps.count);
            syncStepsCurveButtons();
        },
        wave: function () {
            setSliderValue('wv-amp', AG.state.params.wave.amplitude);
            setSliderValue('wv-freq', AG.state.params.wave.frequency);
            setSliderValue('wv-phase', AG.state.params.wave.phase);
            syncWaveEnvelopeButtons();
        },
        custom: function () {
            AG.dom.customAnchorCount.textContent = String(AG.state.params.custom.anchors.length);
        }
    };

    function syncCurrentInputs() {
        if (AG.inputSyncMap[AG.state.engine]) AG.inputSyncMap[AG.state.engine]();
        setSliderValue('posterize-fps', AG.state.posterizeFps || 0);
        const label = document.querySelector('#canvas-header .section-label');
        if (label) label.textContent = AG.state.engine === 'bezier' && AG.state.params.bezier.mode === 'speed' ? 'SPEED_GRAPH' : 'VALUE_GRAPH';
    }

    function bindSliderEvents() {
        Object.keys(AG.sliderBindings).forEach(function (id) {
            const el = document.getElementById(id);
            if (!el) return;
            let sliderTouched = false;
            el.addEventListener('pointerdown', function () {
                if (id !== 'bake-steps' && typeof AG.captureReferenceCurve === 'function') {
                    AG.captureReferenceCurve();
                    sliderTouched = true;
                }
            });
            el.addEventListener('input', function (event) {
                if (!sliderTouched && id !== 'bake-steps' && typeof AG.captureReferenceCurve === 'function') {
                    AG.captureReferenceCurve();
                    sliderTouched = true;
                }
                const value = parseFloat(event.target.value);
                AG.sliderBindings[id].update(value);
                setSliderValue(id, value);
                if (id !== 'bake-steps') {
                    if (AG.state.engine === 'custom') {
                        AG.dom.customAnchorCount.textContent = String(AG.state.params.custom.anchors.length);
                    }
                    AG.notifyPresetDirty();
                    AG.draw();
                }
            });
            el.addEventListener('change', function () {
                sliderTouched = false;
                if (AG.history) {
                    AG.history.push('Slider ' + id, 'baseline');
                }
            });
        });
    }

    AG.setSliderValue = setSliderValue;
    AG.syncBezierModeButtons = syncBezierModeButtons;
    AG.syncStepsCurveButtons = syncStepsCurveButtons;
    AG.syncWaveEnvelopeButtons = syncWaveEnvelopeButtons;
    AG.syncCurrentInputs = syncCurrentInputs;
    AG.bindSliderEvents = bindSliderEvents;
})();
