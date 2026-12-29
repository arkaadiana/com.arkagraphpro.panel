(function (root) {
    'use strict';

    function getAG() {
        return (typeof window !== 'undefined' && window.AG) || root.AG || {};
    }

    async function handleApplyShake() {
        const AG = getAG();
        if (!AG.host || typeof AG.host.applyShake !== 'function') {
            if (AG.setStatus) AG.setStatus('HOST BRIDGE UNAVAILABLE', 'err');
            return;
        }

        const state = (AG.state && AG.state.shake) || {};
        if (!root.ArkaGraphShakeExpression) {
            if (AG.setStatus) AG.setStatus('SHAKE EXPR BUILDER MISSING', 'err');
            return;
        }

        function formatMsg(res, defaultErr) {
            if (!res) return defaultErr;
            return res.replace(/^(ERROR|OK):\s*/i, '').trim().toUpperCase();
        }

        if (AG.setStatus) AG.setStatus('APPLYING SHAKE...', '');

        const bundle = root.ArkaGraphShakeExpression.generateExpressionBundle(state);
        try {
            const res = await AG.host.applyShake(bundle);
            if (res && res.indexOf('OK') === 0) {
                if (AG.setStatus) AG.setStatus(formatMsg(res, 'SHAKE APPLIED ✓'), 'ok');
            } else {
                if (AG.setStatus) AG.setStatus(formatMsg(res, 'FAILED TO APPLY SHAKE'), 'err');
            }
        } catch (e) {
            if (AG.setStatus) AG.setStatus('APPLY FAILED: ' + (e.message || 'UNKNOWN ERROR').toUpperCase(), 'err');
        }
    }

    async function handleBakeShake() {
        const AG = getAG();
        if (!AG.host || typeof AG.host.bakeShake !== 'function') {
            if (AG.setStatus) AG.setStatus('HOST BRIDGE UNAVAILABLE', 'err');
            return;
        }

        const state = (AG.state && AG.state.shake) || {};
        if (!root.ArkaGraphShakeExpression) {
            if (AG.setStatus) AG.setStatus('SHAKE EXPRESSION BUILDER NOT FOUND', 'err');
            return;
        }

        function formatMsg(res, defaultErr) {
            if (!res) return defaultErr;
            return res.replace(/^(ERROR|OK):\s*/i, '').trim().toUpperCase();
        }

        if (AG.setStatus) AG.setStatus('BAKING KEYFRAMES...', '');

        const bundle = root.ArkaGraphShakeExpression.generateExpressionBundle(state);
        try {
            const res = await AG.host.bakeShake(bundle);
            if (res && res.indexOf('OK') === 0) {
                if (AG.setStatus) AG.setStatus(formatMsg(res, 'BAKED SHAKE KEYS ✓'), 'ok');
            } else {
                if (AG.setStatus) AG.setStatus(formatMsg(res, 'FAILED TO BAKE KEYFRAMES'), 'err');
            }
        } catch (e) {
            if (AG.setStatus) AG.setStatus('BAKE FAILED: ' + (e.message || 'UNKNOWN ERROR').toUpperCase(), 'err');
        }
    }

    async function executeClearShake() {
        const AG = getAG();
        if (!AG.host || typeof AG.host.clearShake !== 'function') {
            if (AG.setStatus) AG.setStatus('HOST BRIDGE UNAVAILABLE', 'err');
            return;
        }

        function formatMsg(res, defaultErr) {
            if (!res) return defaultErr;
            return res.replace(/^(ERROR|OK):\s*/i, '').trim().toUpperCase();
        }

        if (AG.setStatus) AG.setStatus('CLEARING SHAKE...', '');

        try {
            const res = await AG.host.clearShake();
            if (res && res.indexOf('OK') === 0) {
                if (AG.setStatus) AG.setStatus(formatMsg(res, 'SHAKE CLEARED \u2713'), 'ok');
            } else {
                if (AG.setStatus) AG.setStatus(formatMsg(res, 'FAILED TO CLEAR SHAKE'), 'err');
            }
        } catch (e) {
            if (AG.setStatus) AG.setStatus('CLEAR FAILED: ' + (e.message || 'UNKNOWN ERROR').toUpperCase(), 'err');
        }
    }

    function handleClearShake() {
        const AG = getAG();
        if (typeof AG.confirmModal === 'function') {
            AG.confirmModal({
                title: 'Clear Shake?',
                description: 'Remove all ArkaGraph Shake expressions and controls from the selected layer?',
                confirmLabel: 'Clear Shake',
                tone: 'danger',
                onConfirm: executeClearShake
            });
        } else {
            executeClearShake();
        }
    }

    async function handleReadShake() {
        const AG = getAG();
        if (!AG.host || typeof AG.host.readShake !== 'function') {
            if (AG.setStatus) AG.setStatus('HOST BRIDGE UNAVAILABLE', 'err');
            return;
        }

        function formatMsg(res, defaultErr) {
            if (!res) return defaultErr;
            return res.replace(/^(ERROR|OK):\s*/i, '').trim().toUpperCase();
        }

        if (AG.setStatus) AG.setStatus('READING LAYER...', '');

        try {
            const res = await AG.host.readShake();
            if (!res || res.indexOf('ERROR') === 0) {
                if (AG.setStatus) AG.setStatus(formatMsg(res, 'NO SHAKE FOUND ON SELECTED LAYER'), 'warn');
                return;
            }

            const parsed = JSON.parse(res);
            if (parsed && typeof parsed === 'object') {
                AG.state.shake = Object.assign(AG.state.shake || {}, parsed);
                if (root.ArkaGraphShakeUi) {
                    root.ArkaGraphShakeUi.syncInputsFromState();
                }
                if (root.ArkaGraphShakePreview) {
                    root.ArkaGraphShakePreview.triggerHit();
                }
                if (AG.setStatus) AG.setStatus('SYNCED FROM LAYER ✓', 'ok');
            }
        } catch (e) {
            if (AG.setStatus) AG.setStatus('READ FAILED: ' + (e.message || 'UNKNOWN ERROR').toUpperCase(), 'err');
        }
    }

    async function handleAddShakeMarker() {
        const AG = getAG();
        if (!AG.host || typeof AG.host.addShakeMarker !== 'function') {
            if (AG.setStatus) AG.setStatus('HOST BRIDGE UNAVAILABLE', 'err');
            return;
        }

        function formatMsg(res, defaultErr) {
            if (!res) return defaultErr;
            return res.replace(/^(ERROR|OK):\s*/i, '').trim().toUpperCase();
        }

        if (AG.setStatus) AG.setStatus('ADDING BEAT MARKER...', '');

        try {
            let markerDur = 0.5;
            if (root.ArkaGraphShakeUi && root.ArkaGraphShakeUi.getState) {
                const s = root.ArkaGraphShakeUi.getState();
                const env = s.envelopeMode || 'impact';
                if (env === 'fadeIn') {
                    markerDur = parseFloat(s.attack) || 0.8;
                } else if (env === 'impact' || env === 'fadeOut') {
                    markerDur = parseFloat(s.decay) || 0.5;
                } else if (env === 'fadeInOut') {
                    const att = parseFloat(s.attack) || 0.2;
                    const hld = parseFloat(s.hold) || 0.4;
                    const dec = parseFloat(s.decay) || 0.6;
                    markerDur = att + hld + dec;
                }
            }

            const res = await AG.host.addShakeMarker(markerDur);
            if (res && res.indexOf('OK') === 0) {
                if (AG.setStatus) AG.setStatus(formatMsg(res, 'BEAT MARKER ADDED ✓'), 'ok');
            } else {
                if (AG.setStatus) AG.setStatus(formatMsg(res, 'FAILED TO ADD MARKER'), 'err');
            }
        } catch (e) {
            if (AG.setStatus) AG.setStatus('MARKER FAILED: ' + (e.message || 'UNKNOWN ERROR').toUpperCase(), 'err');
        }
    }

    function init() {
        // Bind primary buttons in Shake View sticky footer & timing tab
        const applyBtn = document.getElementById('shake-btn-apply');
        const bakeBtn = document.getElementById('shake-btn-bake');
        const clearBtn = document.getElementById('shake-btn-clear');
        const readBtn = document.getElementById('shake-btn-read');
        const addMarkerBtn = document.getElementById('shake-btn-add-marker');
        const addMarkerTimingBtn = document.getElementById('shake-btn-add-marker-timing');

        if (applyBtn) applyBtn.addEventListener('click', handleApplyShake);
        if (bakeBtn)  bakeBtn.addEventListener('click', handleBakeShake);
        if (clearBtn) clearBtn.addEventListener('click', handleClearShake);
        if (readBtn)  readBtn.addEventListener('click', handleReadShake);
        if (addMarkerBtn) addMarkerBtn.addEventListener('click', handleAddShakeMarker);
        if (addMarkerTimingBtn) addMarkerTimingBtn.addEventListener('click', handleAddShakeMarker);

        if (root.ArkaGraphShakeUi) {
            root.ArkaGraphShakeUi.init();
        }
    }

    const shakeFeatureApi = {
        init: init,
        applyShake: handleApplyShake,
        bakeShake: handleBakeShake,
        clearShake: handleClearShake,
        readShake: handleReadShake,
        addShakeMarker: handleAddShakeMarker
    };

    root.ArkaGraphShakeFeature = shakeFeatureApi;
    const ag = getAG();
    if (ag) {
        ag.shake = shakeFeatureApi;
        ag.initShakeFeatures = init;
    }
})(window);
