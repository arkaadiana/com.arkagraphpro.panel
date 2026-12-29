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
            valEl.textContent = (Number(value) <= 0) ? 'Off' : (Math.round(Number(value)) + ' FPS');
        } else {
            valEl.textContent = Number(value).toFixed(AG.sliderBindings[id].digits);
        }
        if (typeof AG.syncSliderFill === 'function') {
            AG.syncSliderFill(inputEl);
        }
    }

    function syncBezierModeButtons() {
        const isSpeed = AG.state.engine === 'bezier' && AG.state.params.bezier.mode === 'speed';
        document.querySelectorAll('#header-bezier-mode .seg-btn, #bezier-mode .seg-btn').forEach(function (btn) {
            btn.classList.toggle('active', btn.dataset.bmode === (isSpeed ? 'speed' : 'value'));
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
            const bz = AG.state.params.bezier;
            setSliderValue('bz-x1', bz.x1);
            setSliderValue('bz-y1', bz.y1);
            setSliderValue('bz-x2', bz.x2);
            setSliderValue('bz-y2', bz.y2);
            syncBezierModeButtons();
            const readout = document.getElementById('bz-influence-readout');
            if (readout) {
                const outPct = Math.round(Math.max(0.1, Math.min(100, bz.x1 * 100)));
                const inPct = Math.round(Math.max(0.1, Math.min(100, (1 - bz.x2) * 100)));
                readout.textContent = 'Out ' + outPct + '% · In ' + inPct + '%';
            }
            const cssInput = document.getElementById('bz-css-input');
            if (cssInput && document.activeElement !== cssInput) {
                cssInput.value = 'cubic-bezier(' + Number(bz.x1).toFixed(2) + ', ' + Number(bz.y1).toFixed(2) + ', ' + Number(bz.x2).toFixed(2) + ', ' + Number(bz.y2).toFixed(2) + ')';
            }
            const symBtn = document.getElementById('btn-bz-sym');
            if (symBtn) {
                const isSym = Math.abs(bz.x2 - (1 - bz.x1)) < 0.015 && Math.abs(bz.y2 - (1 - bz.y1)) < 0.015;
                symBtn.classList.toggle('active', isSym);
            }
            const flatBtn = document.getElementById('btn-bz-flat');
            if (flatBtn) {
                const isFlat = Math.abs(bz.y1) < 0.015 && Math.abs(bz.y2 - 1) < 0.015;
                flatBtn.classList.toggle('active', isFlat);
            }
            const snapBtn = document.getElementById('btn-bz-snap');
            if (snapBtn) {
                const isSnap = Math.abs(bz.x1 - 0.85) < 0.015 && Math.abs(bz.y1) < 0.015 && Math.abs(bz.x2 - 0.15) < 0.015 && Math.abs(bz.y2 - 1) < 0.015;
                snapBtn.classList.toggle('active', isSnap);
            }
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
        syncBezierModeButtons();
        setSliderValue('posterize-fps', AG.state.posterizeFps || 0);
        setSliderValue('bake-steps', AG.state.bakeSteps || 30);
        if (typeof AG.updateModifierBadge === 'function') AG.updateModifierBadge();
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
                } else if (typeof AG.updateModifierBadge === 'function') {
                    AG.updateModifierBadge();
                }
                if (id === 'posterize-fps' && typeof AG.updateModifierBadge === 'function') {
                    AG.updateModifierBadge();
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
