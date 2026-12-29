(function (root) {
    'use strict';

    const AG = root.AG = root.AG || {};
    let lastReport = null;

    function t(key, fallback) {
        if (AG.i18n && typeof AG.i18n.t === 'function') {
            const val = AG.i18n.t(key);
            if (val && val !== key) return val;
        }
        return fallback;
    }

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function matchTextPresetIdByName(name) {
        const target = String(name || '').toLowerCase().trim();
        const presets = root.TEXT_PRESETS || {};
        const keys = Object.keys(presets);
        for (let i = 0; i < keys.length; i++) {
            const p = presets[keys[i]];
            if (p && String(p.name || '').toLowerCase().trim() === target) {
                return p.id || keys[i];
            }
        }
        return null;
    }

    function switchMainTab(viewName) {
        const tab = document.querySelector('.main-view-tab[data-view="' + viewName + '"]');
        if (tab) tab.click();
    }

    async function runInspectorAction(payload, opts) {
        if (!AG.evalHostScript || !AG.hostMethods || !AG.hostMethods.inspectAction) {
            if (lastReport && lastReport.tutorialDemo && typeof AG.setStatus === 'function') {
                AG.setStatus('TOUR PREVIEW · CONNECT IN AE TO APPLY', 'warn');
            }
            return;
        }
        const raw = await AG.evalHostScript(AG.hostMethods.inspectAction, JSON.stringify(payload));
        if (raw === 'PREVIEW_MODE') {
            if (lastReport && lastReport.tutorialDemo && typeof AG.setStatus === 'function') {
                AG.setStatus('TOUR PREVIEW · CONNECT IN AE TO APPLY', 'warn');
            }
            return;
        }
        try {
            const res = JSON.parse(raw);
            if (res && res.ok) {
                if (typeof AG.setStatus === 'function') AG.setStatus((res.message || 'UPDATED').toUpperCase() + ' ✓', 'ok');
                if (!opts || !opts.skipRescan) {
                    await scanSelectedLayer(true);
                }
            } else if (typeof AG.setStatus === 'function') {
                AG.setStatus((res && res.error) ? res.error : 'ACTION FAILED', 'err');
            }
        } catch (e) {}
    }

    function makeActionButton(label, cls, onClick) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = cls;
        btn.textContent = label;
        btn.addEventListener('click', onClick);
        return btn;
    }

    function makeInlineNumberField(label, val, min, max, step, unit, onCommit) {
        const wrap = document.createElement('div');
        wrap.className = 'inspector-inline-field';
        wrap.title = 'Drag up/down or left/right to scrub · Click to type exact value';

        const decimals = (String(step).indexOf('.') !== -1) ? String(step).split('.')[1].length : 0;
        let currentVal = Math.max(min, Math.min(max, Number(val)));
        if (isNaN(currentVal)) currentVal = min;

        function clampAndRound(raw) {
            const clamped = Math.max(min, Math.min(max, raw));
            const snapped = Math.round(clamped / step) * step;
            return Number(snapped.toFixed(decimals));
        }

        const lbl = document.createElement('span');
        lbl.className = 'inspector-field-label';
        lbl.textContent = label;

        const readout = document.createElement('span');
        readout.className = 'inspector-scrub-readout';
        const valText = document.createElement('span');
        valText.textContent = currentVal.toFixed(decimals) + (unit ? (' ' + unit) : '');
        const arrows = document.createElement('span');
        arrows.className = 'inspector-scrub-arrows';
        arrows.textContent = '↕';
        readout.appendChild(valText);
        readout.appendChild(arrows);

        const inp = document.createElement('input');
        inp.type = 'number';
        inp.className = 'inspector-scrub-input hidden';
        inp.min = min;
        inp.max = max;
        inp.step = step;
        inp.value = String(currentVal);

        function refreshDisplay() {
            valText.textContent = currentVal.toFixed(decimals) + (unit ? (' ' + unit) : '');
            inp.value = String(currentVal);
        }

        let liveTimer = 0;
        function pushLive() {
            if (liveTimer) clearTimeout(liveTimer);
            liveTimer = setTimeout(function () {
                liveTimer = 0;
                onCommit(currentVal);
            }, 85);
        }

        function enterEditMode() {
            readout.classList.add('hidden');
            inp.classList.remove('hidden');
            inp.value = String(currentVal);
            inp.focus();
            inp.select();
        }

        function exitEditMode(commit) {
            if (commit) {
                const parsed = parseFloat(inp.value);
                if (!isNaN(parsed)) {
                    currentVal = clampAndRound(parsed);
                    onCommit(currentVal);
                }
            }
            refreshDisplay();
            inp.classList.add('hidden');
            readout.classList.remove('hidden');
        }

        inp.addEventListener('blur', function () { exitEditMode(true); });
        inp.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                exitEditMode(true);
            } else if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                exitEditMode(false);
            }
        });

        wrap.addEventListener('mousedown', function (e) {
            if (e.target === inp || !inp.classList.contains('hidden')) return;
            e.preventDefault();
            const startX = e.clientX;
            const startY = e.clientY;
            const startVal = currentVal;
            let moved = false;

            wrap.classList.add('is-scrubbing');

            function onMove(ev) {
                const dx = ev.clientX - startX;
                const dy = startY - ev.clientY;
                const deltaPx = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
                if (!moved && Math.abs(dx) < 3 && Math.abs(dy) < 3) return;
                moved = true;
                const speedMult = ev.shiftKey ? 5 : (ev.altKey ? 0.25 : 1);
                const next = clampAndRound(startVal + (deltaPx / 4) * step * speedMult);
                if (next !== currentVal) {
                    currentVal = next;
                    refreshDisplay();
                    pushLive();
                }
            }

            function onUp() {
                window.removeEventListener('mousemove', onMove);
                window.removeEventListener('mouseup', onUp);
                wrap.classList.remove('is-scrubbing');
                if (liveTimer) {
                    clearTimeout(liveTimer);
                    liveTimer = 0;
                }
                if (moved) {
                    onCommit(currentVal);
                } else {
                    enterEditMode();
                }
            }

            window.addEventListener('mousemove', onMove);
            window.addEventListener('mouseup', onUp);
        });

        wrap.appendChild(lbl);
        wrap.appendChild(readout);
        wrap.appendChild(inp);
        return wrap;
    }

    function renderInspectorData(data) {
        const body = document.getElementById('inspector-body');
        if (!body) return;
        body.innerHTML = '';

        if (!data || !data.ok) {
            const empty = document.createElement('div');
            empty.className = 'inspector-empty';
            const title = document.createElement('div');
            title.className = 'inspector-empty-title';
            title.textContent = data && data.preview ? t('inspector.previewTitle', 'AE Preview Mode') : t('inspector.noLayerTitle', 'No Layer Selected');
            const desc = document.createElement('div');
            desc.className = 'inspector-empty-desc';
            desc.textContent = (data && data.error) ? data.error : t('inspector.noLayerDesc', 'Select any layer in After Effects and click Rescan.');
            empty.appendChild(title);
            empty.appendChild(desc);
            body.appendChild(empty);
            return;
        }

        const layer = data.layer || {};
        const headerCard = document.createElement('div');
        headerCard.className = 'inspector-layer-card';
        headerCard.innerHTML =
            '<div class="inspector-layer-top">' +
            '<span class="inspector-layer-name">' + escapeHtml(layer.name || 'Layer') + '</span>' +
            '<span class="inspector-type-badge">' + escapeHtml(layer.type || 'Layer') + '</span>' +
            '</div>' +
            '<div class="inspector-layer-meta">' +
            '<span>#' + (layer.index || 1) + '</span>' +
            '<span>' + (layer.inPoint || 0) + 's → ' + (layer.outPoint || 0) + 's (' + (layer.duration || 0) + 's)</span>' +
            (layer.threeDLayer ? '<span class="inspector-mini-pill">3D</span>' : '') +
            (layer.parentName ? '<span class="inspector-mini-pill">Parent: ' + escapeHtml(layer.parentName) + '</span>' : '') +
            '</div>';
        body.appendChild(headerCard);

        const summary = document.createElement('div');
        summary.className = 'inspector-summary-strip';
        const counts = [
            { label: t('inspector.textTab', 'Text'), count: (data.textAnimators || []).length },
            { label: t('inspector.graphTab', 'Graph'), count: (data.graphExpressions || []).length },
            { label: t('inspector.shakeTab', 'Shake'), count: (data.shakeItems || []).length },
            { label: t('inspector.studioTab', 'Studio'), count: (data.studioItems || []).length }
        ];
        counts.forEach(function (c) {
            const pill = document.createElement('span');
            pill.className = 'inspector-sum-pill' + (c.count > 0 ? ' active' : '');
            pill.textContent = c.label + ' ' + c.count;
            summary.appendChild(pill);
        });
        body.appendChild(summary);

        if (!data.totalCount) {
            const clean = document.createElement('div');
            clean.className = 'inspector-empty compact';
            clean.innerHTML =
                '<div class="inspector-empty-title">' + escapeHtml(t('inspector.cleanTitle', 'No ArkaGraph Presets Active')) + '</div>' +
                '<div class="inspector-empty-desc">' + escapeHtml(t('inspector.cleanDesc', 'This layer currently has no ArkaGraph animators, expressions, shake, or studio overlays attached.')) + '</div>';
            body.appendChild(clean);
            return;
        }

        function createSection(titleText) {
            const sec = document.createElement('div');
            sec.className = 'inspector-section';
            const hd = document.createElement('div');
            hd.className = 'inspector-section-title';
            hd.textContent = titleText;
            sec.appendChild(hd);
            body.appendChild(sec);
            return sec;
        }

        if (data.textAnimators && data.textAnimators.length) {
            const sec = createSection(t('inspector.secText', 'Text Animations'));
            data.textAnimators.forEach(function (ta) {
                const row = document.createElement('div');
                row.className = 'inspector-item-card stackable';

                const topRow = document.createElement('div');
                topRow.className = 'inspector-item-top-row';

                const info = document.createElement('div');
                info.className = 'inspector-item-info';
                const nm = document.createElement('div');
                nm.className = 'inspector-item-name';
                nm.textContent = ta.name;

                const meta = document.createElement('div');
                meta.className = 'inspector-item-sub';
                const parts = [];
                if (ta.isCursor) parts.push('Cursor');
                if (ta.hasIn) parts.push('IN');
                if (ta.hasOut) parts.push('OUT');
                meta.textContent = parts.join(' + ') || 'Animator';

                info.appendChild(nm);
                info.appendChild(meta);

                const acts = document.createElement('div');
                acts.className = 'inspector-item-actions';
                const matchedId = matchTextPresetIdByName(ta.name);
                if (matchedId) {
                    acts.appendChild(makeActionButton(t('inspector.editBtn', 'Panel'), 'btn-secondary inspector-mini-btn', function () {
                        close();
                        switchMainTab('text');
                        const sub = document.querySelector('#text-sub-tabs .text-sub-tab[data-sub-view="animation"]');
                        if (sub) sub.click();
                        const card = document.querySelector('#text-presets-grid .preset-card[data-preset-id="' + matchedId + '"]');
                        if (card) card.click();
                    }));
                }
                acts.appendChild(makeActionButton(t('inspector.removeBtn', 'Delete'), 'btn-danger inspector-mini-btn', function () {
                    const msg = 'Remove text animator "' + ta.name + '" from layer?';
                    if (typeof AG.confirmModal === 'function') {
                        AG.confirmModal({
                            title: 'Delete Text Animator?',
                            description: msg,
                            confirmLabel: t('inspector.removeBtn', 'Delete'),
                            tone: 'danger',
                            onConfirm: function () { runInspectorAction({ action: 'remove_text_preset', fxName: ta.name }); }
                        });
                    } else {
                        runInspectorAction({ action: 'remove_text_preset', fxName: ta.name });
                    }
                }));

                topRow.appendChild(info);
                topRow.appendChild(acts);
                row.appendChild(topRow);

                if (ta.inPower !== null || ta.outPower !== null || ta.blinkRate !== null) {
                    const controls = document.createElement('div');
                    controls.className = 'inspector-inline-grid';
                    if (ta.inPower !== null) {
                        controls.appendChild(makeInlineNumberField('IN Pow', ta.inPower, 10, 200, 5, '%', function (v) {
                            ta.inPower = v;
                            runInspectorAction({ action: 'update_text_settings', fxName: ta.name, inPower: v }, { skipRescan: true });
                        }));
                    }
                    if (ta.inDelay !== null) {
                        controls.appendChild(makeInlineNumberField('IN Del', ta.inDelay, 0, 100, 5, '%', function (v) {
                            ta.inDelay = v;
                            runInspectorAction({ action: 'update_text_settings', fxName: ta.name, inDelay: v }, { skipRescan: true });
                        }));
                    }
                    if (ta.outPower !== null) {
                        controls.appendChild(makeInlineNumberField('OUT Pow', ta.outPower, 10, 200, 5, '%', function (v) {
                            ta.outPower = v;
                            runInspectorAction({ action: 'update_text_settings', fxName: ta.name, outPower: v }, { skipRescan: true });
                        }));
                    }
                    if (ta.outDelay !== null) {
                        controls.appendChild(makeInlineNumberField('OUT Del', ta.outDelay, 0, 100, 5, '%', function (v) {
                            ta.outDelay = v;
                            runInspectorAction({ action: 'update_text_settings', fxName: ta.name, outDelay: v }, { skipRescan: true });
                        }));
                    }
                    if (ta.blinkRate !== null) {
                        controls.appendChild(makeInlineNumberField('Blink', ta.blinkRate, 0.2, 12, 0.2, 'Hz', function (v) {
                            ta.blinkRate = v;
                            runInspectorAction({ action: 'update_text_settings', fxName: ta.name, blinkRate: v }, { skipRescan: true });
                        }));
                    }
                    row.appendChild(controls);
                }

                sec.appendChild(row);
            });
        }

        if (data.graphExpressions && data.graphExpressions.length) {
            const sec = createSection(t('inspector.secGraph', 'Graph & Curve Expressions'));
            data.graphExpressions.forEach(function (ge) {
                const row = document.createElement('div');
                row.className = 'inspector-item-card';

                const info = document.createElement('div');
                info.className = 'inspector-item-info';
                const nm = document.createElement('div');
                nm.className = 'inspector-item-name';
                nm.textContent = ge.propName + (ge.enabled === false ? ' (Off)' : '');
                const meta = document.createElement('div');
                meta.className = 'inspector-item-sub';
                meta.textContent = (ge.tags || []).join(' · ') + ' · ' + (ge.numKeys || 0) + ' Keys';
                info.appendChild(nm);
                info.appendChild(meta);

                const acts = document.createElement('div');
                acts.className = 'inspector-item-actions';
                acts.appendChild(makeActionButton(ge.enabled === false ? 'On' : 'Off', 'btn-secondary inspector-mini-btn', function () {
                    runInspectorAction({ action: 'toggle_expr', matchName: ge.matchName });
                }));
                acts.appendChild(makeActionButton(t('inspector.syncBtn', 'Sync'), 'btn-secondary inspector-mini-btn', function () {
                    close();
                    switchMainTab('graph');
                    if (AG.dom && AG.dom.syncButton) AG.dom.syncButton.click();
                }));
                acts.appendChild(makeActionButton(t('inspector.clearBtn', 'Delete'), 'btn-danger inspector-mini-btn', function () {
                    if (typeof AG.confirmModal === 'function') {
                        AG.confirmModal({
                            title: 'Delete Expression?',
                            description: 'Clear ArkaGraph expression on "' + ge.propName + '"?',
                            confirmLabel: t('inspector.clearBtn', 'Delete'),
                            tone: 'danger',
                            onConfirm: function () { runInspectorAction({ action: 'remove_graph_expr', matchName: ge.matchName }); }
                        });
                    } else {
                        runInspectorAction({ action: 'remove_graph_expr', matchName: ge.matchName });
                    }
                }));

                row.appendChild(info);
                row.appendChild(acts);
                sec.appendChild(row);
            });
        }

        if (data.shakeItems && data.shakeItems.length) {
            const sec = createSection(t('inspector.secShake', 'Active Shake'));
            data.shakeItems.forEach(function (sk) {
                const row = document.createElement('div');
                row.className = 'inspector-item-card stackable';

                const topRow = document.createElement('div');
                topRow.className = 'inspector-item-top-row';

                const info = document.createElement('div');
                info.className = 'inspector-item-info';
                const nm = document.createElement('div');
                nm.className = 'inspector-item-name';
                nm.textContent = sk.targetMode + ' — ' + sk.layerName;
                const meta = document.createElement('div');
                meta.className = 'inspector-item-sub';
                meta.textContent = 'Pos ' + sk.posX + '/' + sk.posY + ' · Rot ' + sk.rotZ + '°';
                info.appendChild(nm);
                info.appendChild(meta);

                const acts = document.createElement('div');
                acts.className = 'inspector-item-actions';
                acts.appendChild(makeActionButton(t('inspector.syncBtn', 'Panel'), 'btn-secondary inspector-mini-btn', function () {
                    close();
                    switchMainTab('shake');
                    const readBtn = document.getElementById('shake-btn-read');
                    if (readBtn) readBtn.click();
                }));
                acts.appendChild(makeActionButton(t('inspector.clearBtn', 'Delete'), 'btn-danger inspector-mini-btn', function () {
                    if (typeof AG.confirmModal === 'function') {
                        AG.confirmModal({
                            title: 'Remove Shake Rig?',
                            description: 'Remove ArkaGraph Shake from "' + sk.layerName + '"?',
                            confirmLabel: t('inspector.clearBtn', 'Delete'),
                            tone: 'danger',
                            onConfirm: function () { runInspectorAction({ action: 'clear_shake', layerIndex: sk.layerIndex }); }
                        });
                    } else {
                        runInspectorAction({ action: 'clear_shake', layerIndex: sk.layerIndex });
                    }
                }));

                topRow.appendChild(info);
                topRow.appendChild(acts);
                row.appendChild(topRow);

                const controls = document.createElement('div');
                controls.className = 'inspector-inline-grid';
                controls.appendChild(makeInlineNumberField('Master', sk.master, 0, 200, 5, '%', function (v) {
                    sk.master = v;
                    runInspectorAction({ action: 'update_shake_settings', layerIndex: sk.layerIndex, master: v }, { skipRescan: true });
                }));
                controls.appendChild(makeInlineNumberField('Freq', sk.frequency, 0.1, 60, 0.5, 'Hz', function (v) {
                    sk.frequency = v;
                    runInspectorAction({ action: 'update_shake_settings', layerIndex: sk.layerIndex, frequency: v }, { skipRescan: true });
                }));
                controls.appendChild(makeInlineNumberField('Pos X', sk.posX, 0, 500, 2, '', function (v) {
                    sk.posX = v;
                    runInspectorAction({ action: 'update_shake_settings', layerIndex: sk.layerIndex, posX: v }, { skipRescan: true });
                }));
                controls.appendChild(makeInlineNumberField('Rot Z', sk.rotZ, 0, 45, 0.5, '°', function (v) {
                    sk.rotZ = v;
                    runInspectorAction({ action: 'update_shake_settings', layerIndex: sk.layerIndex, rotZ: v }, { skipRescan: true });
                }));
                row.appendChild(controls);

                sec.appendChild(row);
            });
        }

        if (data.studioItems && data.studioItems.length) {
            const sec = createSection(t('inspector.secStudio', 'Effects & Studio Overlays'));
            data.studioItems.forEach(function (st) {
                const row = document.createElement('div');
                row.className = 'inspector-item-card';

                const info = document.createElement('div');
                info.className = 'inspector-item-info';
                const nm = document.createElement('div');
                nm.className = 'inspector-item-name';
                nm.textContent = st.name + (st.enabled === false ? ' (Off)' : '');
                const meta = document.createElement('div');
                meta.className = 'inspector-item-sub';
                meta.textContent = st.isEffect ? ('Effect #' + st.effectIndex) : (st.kind + ' (#' + st.layerIndex + ')');
                info.appendChild(nm);
                info.appendChild(meta);

                const acts = document.createElement('div');
                acts.className = 'inspector-item-actions';
                if (st.isEffect) {
                    acts.appendChild(makeActionButton(st.enabled === false ? 'On' : 'Off', 'btn-secondary inspector-mini-btn', function () {
                        runInspectorAction({ action: 'toggle_effect', effectIndex: st.effectIndex });
                    }));
                    acts.appendChild(makeActionButton(t('inspector.removeBtn', 'Delete'), 'btn-danger inspector-mini-btn', function () {
                        if (typeof AG.confirmModal === 'function') {
                            AG.confirmModal({
                                title: 'Delete Effect?',
                                description: 'Remove "' + st.name + '" effect from layer?',
                                confirmLabel: t('inspector.removeBtn', 'Delete'),
                                tone: 'danger',
                                onConfirm: function () { runInspectorAction({ action: 'remove_effect', effectIndex: st.effectIndex }); }
                            });
                        } else {
                            runInspectorAction({ action: 'remove_effect', effectIndex: st.effectIndex });
                        }
                    }));
                } else {
                    acts.appendChild(makeActionButton(st.enabled === false ? 'Show' : 'Hide', 'btn-secondary inspector-mini-btn', function () {
                        runInspectorAction({ action: 'toggle_layer_enabled', layerIndex: st.layerIndex });
                    }));
                    acts.appendChild(makeActionButton(t('inspector.focusBtn', 'Select'), 'btn-secondary inspector-mini-btn', function () {
                        runInspectorAction({ action: 'select_layer', layerIndex: st.layerIndex });
                    }));
                    if (st.removable) {
                        acts.appendChild(makeActionButton(t('inspector.removeBtn', 'Delete'), 'btn-danger inspector-mini-btn', function () {
                            if (typeof AG.confirmModal === 'function') {
                                AG.confirmModal({
                                    title: 'Delete Overlay Layer?',
                                    description: 'Permanently delete "' + st.name + '" from composition?',
                                    confirmLabel: t('inspector.removeBtn', 'Delete'),
                                    tone: 'danger',
                                    onConfirm: function () { runInspectorAction({ action: 'delete_layer', layerIndex: st.layerIndex }); }
                                });
                            } else {
                                runInspectorAction({ action: 'delete_layer', layerIndex: st.layerIndex });
                            }
                        }));
                    }
                }

                row.appendChild(info);
                row.appendChild(acts);
                sec.appendChild(row);
            });
        }

        const clearAllRow = document.createElement('div');
        clearAllRow.className = 'inspector-clear-all-row';
        clearAllRow.appendChild(makeActionButton(t('inspector.clearAllBtn', 'Clear All ArkaGraph on Layer'), 'btn-danger inspector-clear-all-btn', function () {
            if (typeof AG.confirmModal === 'function') {
                AG.confirmModal({
                    title: 'Clear All ArkaGraph?',
                    description: 'Remove all ArkaGraph animators, expressions, shake rigs, and effects from "' + (layer.name || 'selected layer') + '"?',
                    confirmLabel: 'Clear All',
                    tone: 'danger',
                    onConfirm: function () { runInspectorAction({ action: 'clear_all_ag' }); }
                });
            } else {
                runInspectorAction({ action: 'clear_all_ag' });
            }
        }));
        body.appendChild(clearAllRow);
    }

    function getTutorialDemoReport() {
        return {
            ok: true,
            tutorialDemo: true,
            compName: 'Demo Comp',
            layer: {
                name: 'Hero Title (Tour Preview)',
                type: 'TEXT',
                index: 1,
                inPoint: 0,
                outPoint: 3.5,
                duration: 3.5,
                threeDLayer: false,
                parentName: ''
            },
            textAnimators: [
                {
                    name: 'Slide Fade',
                    isCursor: false,
                    hasIn: true,
                    hasOut: true,
                    inPower: 100,
                    inDelay: 35,
                    outPower: 100,
                    outDelay: 35,
                    blinkRate: null
                }
            ],
            graphExpressions: [
                {
                    propName: 'Position',
                    matchName: 'ADBE Position',
                    enabled: true,
                    tags: ['Curve', 'Loop'],
                    numKeys: 2
                }
            ],
            shakeItems: [
                {
                    targetMode: 'Layer',
                    layerName: 'Hero Title',
                    layerIndex: 1,
                    posX: 18,
                    posY: 18,
                    rotZ: 1.5,
                    master: 85,
                    frequency: 8.5
                }
            ],
            studioItems: [
                {
                    kind: 'Cutout',
                    name: 'Torn Paper Frame',
                    isEffect: true,
                    effectIndex: 1,
                    enabled: true
                }
            ],
            totalCount: 4
        };
    }

    async function scanSelectedLayer(quiet, opts) {
        const isTourDemo = !!(opts && opts.tutorialDemo);
        const body = document.getElementById('inspector-body');
        if (body && !quiet && body.children.length === 0) {
            body.innerHTML = '<div class="inspector-loading">' + escapeHtml(t('inspector.scanning', 'Scanning selected layer...')) + '</div>';
        }
        if (!AG.evalHostScript || !AG.hostMethods || !AG.hostMethods.inspectLayer) {
            if (isTourDemo) {
                const demo = getTutorialDemoReport();
                lastReport = demo;
                renderInspectorData(demo);
                return;
            }
            lastReport = null;
            renderInspectorData({
                ok: false,
                preview: true,
                error: t('inspector.previewMsg', 'Connect inside After Effects to scan active layer presets, expressions, shake rigs, and studio overlays.')
            });
            return;
        }
        const raw = await AG.evalHostScript(AG.hostMethods.inspectLayer);
        if (raw === 'PREVIEW_MODE') {
            if (isTourDemo) {
                const demo = getTutorialDemoReport();
                lastReport = demo;
                renderInspectorData(demo);
                return;
            }
            lastReport = null;
            renderInspectorData({
                ok: false,
                preview: true,
                error: t('inspector.previewMsg', 'Connect inside After Effects to scan active layer presets, expressions, shake rigs, and studio overlays.')
            });
            return;
        }
        try {
            const parsed = JSON.parse(raw);
            if ((!parsed || !parsed.ok) && isTourDemo) {
                const demo = getTutorialDemoReport();
                lastReport = demo;
                renderInspectorData(demo);
                return;
            }
            lastReport = parsed && parsed.ok ? parsed : null;
            renderInspectorData(parsed);
        } catch (e) {
            if (isTourDemo) {
                const demo = getTutorialDemoReport();
                lastReport = demo;
                renderInspectorData(demo);
                return;
            }
            lastReport = null;
            renderInspectorData({ ok: false, error: 'Failed to parse layer inspection response.' });
        }
    }

    function copyReport() {
        if (!lastReport || !lastReport.ok) {
            if (typeof AG.setStatus === 'function') AG.setStatus('NO REPORT TO COPY', 'warn');
            return;
        }
        const lines = [
            'ArkaGraph Layer Inspector — ' + lastReport.layer.name + ' (' + lastReport.layer.type + ')',
            'Comp: ' + lastReport.compName + ' | Range: ' + lastReport.layer.inPoint + 's -> ' + lastReport.layer.outPoint + 's'
        ];
        if (lastReport.textAnimators && lastReport.textAnimators.length) {
            lines.push('Text Animations: ' + lastReport.textAnimators.map(function (x) { return x.name; }).join(', '));
        }
        if (lastReport.graphExpressions && lastReport.graphExpressions.length) {
            lines.push('Graph Expressions: ' + lastReport.graphExpressions.map(function (x) { return x.propName + ' [' + x.tags.join('/') + ']'; }).join(', '));
        }
        if (lastReport.shakeItems && lastReport.shakeItems.length) {
            lines.push('Shake: ' + lastReport.shakeItems.map(function (x) { return x.targetMode + ' (' + x.frequency + 'Hz, ' + x.master + '%)'; }).join(', '));
        }
        if (lastReport.studioItems && lastReport.studioItems.length) {
            lines.push('Effects & Studio: ' + lastReport.studioItems.map(function (x) { return x.kind + ': ' + x.name; }).join(', '));
        }
        const text = lines.join('\n');
        if (typeof AG.copyTextToClipboard === 'function') {
            AG.copyTextToClipboard(text);
        } else if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).catch(function () {});
        }
        if (typeof AG.setStatus === 'function') AG.setStatus('INSPECTOR REPORT COPIED ✓', 'ok');
    }

    function open(opts) {
        const backdrop = document.getElementById('inspector-dialog-backdrop');
        if (!backdrop) return;
        backdrop.classList.remove('hidden');
        scanSelectedLayer(false, opts);
    }

    function close() {
        const backdrop = document.getElementById('inspector-dialog-backdrop');
        if (backdrop) backdrop.classList.add('hidden');
    }

    function isOpen() {
        const backdrop = document.getElementById('inspector-dialog-backdrop');
        return !!(backdrop && !backdrop.classList.contains('hidden'));
    }

    function init() {
        const openBtn = document.getElementById('btn-open-inspector');
        const closeBtn = document.getElementById('btn-close-inspector');
        const doneBtn = document.getElementById('btn-inspector-close-footer');
        const scanBtn = document.getElementById('btn-inspector-scan');
        const copyBtn = document.getElementById('btn-inspector-copy');
        const backdrop = document.getElementById('inspector-dialog-backdrop');

        if (openBtn) openBtn.addEventListener('click', function () { open(); });
        if (closeBtn) closeBtn.addEventListener('click', close);
        if (doneBtn) doneBtn.addEventListener('click', close);
        if (scanBtn) scanBtn.addEventListener('click', function () { scanSelectedLayer(true); });
        if (copyBtn) copyBtn.addEventListener('click', copyReport);
        if (backdrop) {
            backdrop.addEventListener('mousedown', function (e) {
                if (e.target === backdrop) close();
            });
        }
    }

    const api = {
        init: init,
        open: open,
        close: close,
        isOpen: isOpen,
        scan: scanSelectedLayer
    };

    root.ArkaGraphInspector = api;
    AG.inspector = api;
})(typeof window !== 'undefined' ? window : globalThis);
