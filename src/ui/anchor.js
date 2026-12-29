(function () {
    'use strict';
    const AG = window.AG;

    function initAnchorTools() {
        const panel = document.getElementById('anchor-panel');
        const toggle = document.getElementById('anchor-tool-toggle');
        const storage = window.ArkaGraphStorageHelper;
        const saved = storage.read(['tools', 'anchor'], {}) || {};
        const model = Object.assign({open:false,subTab:'pivot',units:'percent',bounds:'auto',x:50,y:50,z:0,keepZ:true,preserve:true,extents:false,alignTarget:'comp',alignVisual:true,alignGap:0,paraJustification:'LEFT_JUSTIFY',paraLeftMargin:0,paraRightMargin:0,paraFirstIndent:0,paraSpaceBefore:0,paraSpaceAfter:0,paraDirection:'ltr',paraEveryLine:false,paraPreservePos:true,paraAutoPivot:false}, saved);
        model.open = false;
        model.subTab = (model.subTab === 'align' || model.subTab === 'paragraph') ? model.subTab : 'pivot';
        model.units = model.units === 'px' ? 'px' : 'percent';
        model.bounds = (model.bounds === 'layer' || model.bounds === 'content' || model.bounds === 'auto') ? model.bounds : 'auto';
        if (!saved.boundsAutoMigrated) {
            model.bounds = 'auto';
            model.boundsAutoMigrated = true;
        }
        ['x','y','z'].forEach(function (axis) { if (!Number.isFinite(Number(model[axis]))) model[axis] = axis === 'z' ? 0 : 50; else model[axis] = Number(model[axis]); });
        let busy = false, syncing = false, info = null, revision = 0, pending = null, applyTimer = null, dragging = false, focusedInput = null;
        const field = function (id) { return document.getElementById('anchor-' + id); };
        function persist() { storage.write(['tools','anchor'], model); }
        function status(message, error) {
            AG.setStatus(message, error ? 'err' : '');
        }
        function formatCoord(value) {
            const rounded = Math.round(Number(value) * 10) / 10;
            return rounded === 0 ? '0' : String(rounded);
        }
        function switchSubTab(tabName) {
            const next = (tabName === 'align' || tabName === 'paragraph') ? tabName : 'pivot';
            model.subTab = next;
            panel.querySelectorAll('#anchor-subtabs .seg-btn').forEach(function (btn) {
                btn.classList.toggle('active', btn.dataset.anchorTab === next);
            });
            ['pivot', 'align', 'paragraph'].forEach(function (id) {
                const pane = document.getElementById('anchor-sub-' + id);
                if (pane) pane.classList.toggle('hidden', id !== next);
            });
            const tray = document.getElementById('graph-drawer-tray');
            if (tray) tray.scrollTop = 0;
            persist();
            if (next === 'pivot' && model.open && AG.csInterface) sync(true);
            if (next === 'paragraph' && model.open && AG.csInterface) syncParagraph(true);
        }

        function setBusy(value) {
            busy = value;
            field('apply').disabled = value;
            field('sync').disabled = value;
            field('z-number').disabled = model.keepZ;
            const paraApply = document.getElementById('para-apply');
            const paraSync = document.getElementById('para-sync');
            if (paraApply) paraApply.disabled = value;
            if (paraSync) paraSync.disabled = value;
            panel.setAttribute('aria-busy', String(value));
        }

        function syncParagraphUi() {
            panel.querySelectorAll('[data-para-justify]').forEach(function (btn) {
                btn.classList.toggle('active', btn.dataset.paraJustify === model.paraJustification);
            });
            const fieldsMap = [
                { id: 'para-left-margin', key: 'paraLeftMargin' },
                { id: 'para-right-margin', key: 'paraRightMargin' },
                { id: 'para-first-indent', key: 'paraFirstIndent' },
                { id: 'para-space-before', key: 'paraSpaceBefore' },
                { id: 'para-space-after', key: 'paraSpaceAfter' }
            ];
            fieldsMap.forEach(function (f) {
                const el = document.getElementById(f.id);
                if (el && el !== focusedInput) el.value = formatCoord(model[f.key] || 0);
            });
            const ltrBtn = document.getElementById('para-dir-ltr');
            const rtlBtn = document.getElementById('para-dir-rtl');
            if (ltrBtn) ltrBtn.classList.toggle('active', model.paraDirection !== 'rtl');
            if (rtlBtn) rtlBtn.classList.toggle('active', model.paraDirection === 'rtl');
            const singleBtn = document.getElementById('para-comp-single');
            const everyBtn = document.getElementById('para-comp-every');
            if (singleBtn) singleBtn.classList.toggle('active', !model.paraEveryLine);
            if (everyBtn) everyBtn.classList.toggle('active', !!model.paraEveryLine);
            const presCb = document.getElementById('para-preserve-pos');
            const pivotCb = document.getElementById('para-auto-pivot');
            if (presCb) presCb.checked = model.paraPreservePos !== false;
            if (pivotCb) pivotCb.checked = !!model.paraAutoPivot;

            const alignTargetEl = document.getElementById('align-target');
            const alignVisualEl = document.getElementById('align-use-visual');
            const alignGapEl = document.getElementById('align-gap-px');
            if (alignTargetEl) alignTargetEl.value = model.alignTarget || 'comp';
            if (alignVisualEl) alignVisualEl.checked = model.alignVisual !== false;
            if (alignGapEl && alignGapEl !== focusedInput) alignGapEl.value = formatCoord(model.alignGap || 0);
        }
        function render(source) {
            if (toggle) {
                toggle.setAttribute('aria-expanded', String(!!model.open));
            }
            const toggleLabel = field('toggle-label');
            if (toggleLabel) {
                toggleLabel.textContent = model.open ? 'Collapse \u25b4' : 'Expand \u25be';
            }
            field('units').value = model.units;
            field('bounds').value = model.bounds;
            const autoOpt = field('bounds').querySelector('option[value="auto"]');
            if (autoOpt) {
                const resolved = info && info.resolvedBounds;
                autoOpt.textContent = resolved === 'content' ? 'Auto (Content)' : (resolved === 'layer' ? 'Auto (Layer)' : 'Auto');
            }
            ['keep-z','preserve','extents'].forEach(function (id) { field(id).checked = !!model[id === 'keep-z' ? 'keepZ' : id]; });
            ['x','y'].forEach(function (axis, index) {
                const slider = field(axis), number = field(axis + '-number'), value = model[axis];
                let low = 0, high = 100;
                if (model.units === 'px') {
                    const rect = info && info.bounds, origin = rect ? rect[index ? 'top' : 'left'] : -1000, size = rect ? rect[index ? 'height' : 'width'] : 1000;
                    low = origin - size; high = origin + size * 2;
                }
                slider.min = Math.min(low, Math.floor(value));
                slider.max = Math.max(high, Math.ceil(value), Number(slider.min) + 1);
                slider.value = value;
                if (typeof AG.syncSliderFill === 'function') AG.syncSliderFill(slider);
                if (number !== source) number.value = formatCoord(value);
            });
            if (field('z-number') !== source) field('z-number').value = formatCoord(model.z);
            field('z-number').disabled = model.keepZ;
            panel.querySelectorAll('.anchor-unit').forEach(function (el) { el.textContent = model.units === 'px' ? 'px' : '%'; });
            panel.querySelectorAll('[data-anchor-x]').forEach(function (button) {
                const active = model.units === 'percent' && Math.abs(model.x - Number(button.dataset.anchorX)) < 1e-7 && Math.abs(model.y - Number(button.dataset.anchorY)) < 1e-7;
                button.classList.toggle('active', active);
                button.setAttribute('aria-pressed', String(active));
            });
            syncParagraphUi();
        }
        function numberValue(input) {
            const text = input.value.trim().replace(',', '.');
            return text && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text) ? Number(text) : NaN;
        }
        function options() {
            ['x','y','z'].forEach(function (axis) {
                if (axis === 'z' && model.keepZ) return;
                const input = field(axis + '-number');
                const value = numberValue(input);
                if (!Number.isFinite(value)) throw new Error('Enter a valid ' + axis.toUpperCase() + ' value.');
                model[axis] = value;
            });
            return {units:model.units,bounds:model.bounds,x:model.x,y:model.y,z:model.z,keepZ:model.keepZ,preserve:model.preserve,extents:model.extents};
        }
        function parse(response) {
            if (!response || response === 'PREVIEW_MODE') throw new Error('Open this panel in After Effects and select layers.');
            if (response.indexOf('ERROR:') === 0) throw new Error(response.substring(6).trim());
            if (response === 'EvalScript error.') throw new Error('AE could not run the anchor script. Reopen the panel and try Sync AE.');
            return JSON.parse(response);
        }
        async function apply() {
            if (busy || !pending) return;
            clearTimeout(applyTimer); applyTimer = null;
            const request = pending; pending = null;
            try {
                setBusy(true); status('Moving anchor…');
                const result = parse(await AG.host.applyAnchor(request.payload));
                if (!result || !result.applied) throw new Error('AE did not report an updated layer.');
                if (request.revision !== revision) return;
                const message = result.applied + ' layer(s) updated' + (result.skipped ? ' · ' + result.skipped + ' skipped: ' + result.messages.join(' | ') : '');
                AG.setStatus('ANCHOR: ' + message, result.skipped ? 'err' : 'ok');
            } catch (error) { if (request.revision === revision) status(error.message, true); }
            finally { setBusy(false); if (pending) apply(); }
        }
        function requestApply(immediate) {
            revision++;
            clearTimeout(applyTimer); applyTimer = null; pending = null;
            try {
                const payload = options(); persist();
                pending = {payload:payload,revision:revision};
                if (immediate) apply();
                else applyTimer = setTimeout(function () { applyTimer = null; apply(); }, 80);
            } catch (error) { if (immediate) status(error.message, true); }
        }
        function editing() {
            return dragging || !!focusedInput;
        }
        async function sync(quiet) {
            if (busy || syncing || pending || applyTimer || (quiet && editing())) return;
            const version = revision;
            try {
                if (quiet) {
                    syncing = true;
                } else {
                    setBusy(true);
                    status('Reading selected layer…');
                }
                const result = parse(await AG.host.readAnchor({bounds:model.bounds,units:model.units,extents:model.extents}));
                if (version !== revision || (quiet && editing())) return;
                if (!result || !Array.isArray(result.anchor) || result.anchor.length < 2 || !Array.isArray(result.percent) || result.percent.length !== 2 ||
                    !result.anchor.every(Number.isFinite) || !result.percent.every(Number.isFinite) || (result.dimensions === 3 && result.anchor.length !== 3) ||
                    !result.bounds || !['left','top','width','height'].every(function (key) { return Number.isFinite(result.bounds[key]); }) || result.bounds.width <= 0 || result.bounds.height <= 0) throw new Error('AE returned invalid anchor data.');
                const prevResolved = info && info.resolvedBounds;
                info = result;
                const x = model.units === 'px' ? info.anchor[0] : info.percent[0];
                const y = model.units === 'px' ? info.anchor[1] : info.percent[1];
                const z = info.dimensions === 3 ? info.anchor[2] : 0;
                const changed = model.x !== x || model.y !== y || model.z !== z || prevResolved !== info.resolvedBounds;
                model.x = x; model.y = y; model.z = z;
                if (changed || !quiet) { render(); persist(); }
                if (!quiet) status(info.name + ' · ' + info.dimensions + 'D' + (info.count > 1 ? ' · ' + info.count + ' selected' : ''));
            } catch (error) { if (!quiet && version === revision) status(error.message, true); }
            finally {
                if (quiet) {
                    syncing = false;
                } else {
                    setBusy(false);
                }
                if (pending && !busy) apply();
            }
        }
        function refreshCoordinates() {
            revision++;
            persist(); sync(true);
        }
        if (toggle) {
            toggle.addEventListener('click', function () {
                model.open = !model.open; render(); persist();
                if (model.open) { document.getElementById('graph-scroll-content').scrollTop = 0; sync(true); }
            });
        }
        AG.setAnchorDrawerOpen = function (isOpen) {
            model.open = !!isOpen;
            render();
            if (model.open && AG.csInterface) {
                if (model.subTab === 'paragraph') syncParagraph(true);
                else if (model.subTab === 'pivot') sync(true);
            }
        };

        async function runAlign(opName) {
            if (busy || !AG.host || typeof AG.host.alignLayers !== 'function') return;
            const gapInput = document.getElementById('align-gap-px');
            if (gapInput) {
                const gVal = numberValue(gapInput);
                model.alignGap = Number.isFinite(gVal) ? Math.max(0, gVal) : 0;
            }
            persist();
            try {
                setBusy(true);
                status('Aligning layers…');
                const res = parse(await AG.host.alignLayers({
                    action: opName,
                    target: model.alignTarget || 'comp',
                    bounds: model.bounds || 'auto',
                    extents: !!model.extents,
                    useVisual: model.alignVisual !== false,
                    gapPx: model.alignGap || 0
                }));
                const applied = res && res.applied ? res.applied : 0;
                const msg = applied
                    ? ('ALIGN: ' + applied + ' layer(s) updated' + (res.skipped ? (' · ' + res.skipped + ' skipped') : ''))
                    : 'ALIGN: Already aligned';
                AG.setStatus(msg, res && res.skipped ? 'err' : 'ok');
            } catch (error) {
                status(error.message, true);
            } finally {
                setBusy(false);
            }
        }

        async function syncParagraph(quiet) {
            if (busy || !AG.host || typeof AG.host.readParagraph !== 'function') return;
            try {
                if (!quiet) {
                    setBusy(true);
                    status('Reading Text paragraph…');
                }
                const res = parse(await AG.host.readParagraph());
                if (res && res.ok) {
                    model.paraJustification = res.justification || 'LEFT_JUSTIFY';
                    model.paraLeftMargin = Number.isFinite(Number(res.leftMargin)) ? Number(res.leftMargin) : 0;
                    model.paraRightMargin = Number.isFinite(Number(res.rightMargin)) ? Number(res.rightMargin) : 0;
                    model.paraFirstIndent = Number.isFinite(Number(res.firstLineIndent)) ? Number(res.firstLineIndent) : 0;
                    model.paraSpaceBefore = Number.isFinite(Number(res.spaceBefore)) ? Number(res.spaceBefore) : 0;
                    model.paraSpaceAfter = Number.isFinite(Number(res.spaceAfter)) ? Number(res.spaceAfter) : 0;
                    model.paraDirection = res.direction === 'rtl' ? 'rtl' : 'ltr';
                    model.paraEveryLine = !!res.everyLineComposer;
                    syncParagraphUi();
                    persist();
                    if (!quiet) {
                        AG.setStatus('PARAGRAPH: ' + res.name + (res.boxText ? ' (Box)' : ' (Point)') + (res.count > 1 ? ' · ' + res.count + ' selected' : ''), 'ok');
                    }
                }
            } catch (error) {
                if (!quiet) status(error.message, true);
            } finally {
                if (!quiet) setBusy(false);
            }
        }

        async function applyParagraph() {
            if (busy || !AG.host || typeof AG.host.applyParagraph !== 'function') return;
            const fieldsMap = [
                { id: 'para-left-margin', key: 'paraLeftMargin' },
                { id: 'para-right-margin', key: 'paraRightMargin' },
                { id: 'para-first-indent', key: 'paraFirstIndent' },
                { id: 'para-space-before', key: 'paraSpaceBefore' },
                { id: 'para-space-after', key: 'paraSpaceAfter' }
            ];
            try {
                fieldsMap.forEach(function (f) {
                    const el = document.getElementById(f.id);
                    if (el) {
                        const n = numberValue(el);
                        if (!Number.isFinite(n)) throw new Error('Enter a valid numeric paragraph value.');
                        model[f.key] = n;
                    }
                });
                persist();
                setBusy(true);
                status('Updating paragraph…');
                const res = parse(await AG.host.applyParagraph({
                    justification: model.paraJustification,
                    leftMargin: model.paraLeftMargin,
                    rightMargin: model.paraRightMargin,
                    firstLineIndent: model.paraFirstIndent,
                    spaceBefore: model.paraSpaceBefore,
                    spaceAfter: model.paraSpaceAfter,
                    direction: model.paraDirection,
                    everyLineComposer: model.paraEveryLine,
                    preservePos: model.paraPreservePos !== false,
                    autoPivot: !!model.paraAutoPivot
                }));
                if (res && res.warnings && res.warnings.length) {
                    AG.setStatus(res.warnings[0], 'err');
                } else {
                    AG.setStatus('PARAGRAPH: ' + (res && res.applied ? res.applied : 1) + ' Text layer(s) updated ✓', 'ok');
                }
            } catch (error) {
                status(error.message, true);
            } finally {
                setBusy(false);
            }
        }

        panel.querySelectorAll('#anchor-subtabs .seg-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                switchSubTab(btn.dataset.anchorTab);
            });
        });

        const alignTargetEl = document.getElementById('align-target');
        if (alignTargetEl) {
            alignTargetEl.addEventListener('change', function () {
                model.alignTarget = alignTargetEl.value;
                persist();
            });
        }
        const alignVisualEl = document.getElementById('align-use-visual');
        if (alignVisualEl) {
            alignVisualEl.addEventListener('change', function () {
                model.alignVisual = alignVisualEl.checked;
                persist();
            });
        }
        const alignGapEl = document.getElementById('align-gap-px');
        if (alignGapEl) {
            alignGapEl.addEventListener('focus', function () { focusedInput = alignGapEl; });
            alignGapEl.addEventListener('blur', function () { if (focusedInput === alignGapEl) focusedInput = null; });
            alignGapEl.addEventListener('change', function () {
                const v = numberValue(alignGapEl);
                model.alignGap = Number.isFinite(v) ? Math.max(0, v) : 0;
                alignGapEl.value = formatCoord(model.alignGap);
                persist();
            });
        }
        panel.querySelectorAll('[data-align-op]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                runAlign(btn.dataset.alignOp);
            });
        });

        panel.querySelectorAll('[data-para-justify]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                model.paraJustification = btn.dataset.paraJustify;
                syncParagraphUi();
                applyParagraph();
            });
        });
        panel.querySelectorAll('[data-para-dir]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                model.paraDirection = btn.dataset.paraDir === 'rtl' ? 'rtl' : 'ltr';
                syncParagraphUi();
                applyParagraph();
            });
        });
        panel.querySelectorAll('[data-para-composer]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                model.paraEveryLine = btn.dataset.paraComposer === 'every';
                syncParagraphUi();
                applyParagraph();
            });
        });
        ['para-left-margin', 'para-right-margin', 'para-first-indent', 'para-space-before', 'para-space-after'].forEach(function (id) {
            const el = document.getElementById(id);
            if (!el) return;
            el.addEventListener('focus', function () { focusedInput = el; });
            el.addEventListener('blur', function () { if (focusedInput === el) focusedInput = null; });
            el.addEventListener('keydown', function (e) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    applyParagraph();
                }
            });
            el.addEventListener('change', function () {
                applyParagraph();
            });
        });
        const paraPresCb = document.getElementById('para-preserve-pos');
        if (paraPresCb) {
            paraPresCb.addEventListener('change', function () {
                model.paraPreservePos = paraPresCb.checked;
                persist();
            });
        }
        const paraPivotCb = document.getElementById('para-auto-pivot');
        if (paraPivotCb) {
            paraPivotCb.addEventListener('change', function () {
                model.paraAutoPivot = paraPivotCb.checked;
                persist();
            });
        }
        const paraSyncBtn = document.getElementById('para-sync');
        if (paraSyncBtn) {
            paraSyncBtn.addEventListener('click', function () {
                syncParagraph(false);
            });
        }
        const paraResetBtn = document.getElementById('para-reset');
        if (paraResetBtn) {
            paraResetBtn.addEventListener('click', function () {
                model.paraJustification = 'LEFT_JUSTIFY';
                model.paraLeftMargin = 0;
                model.paraRightMargin = 0;
                model.paraFirstIndent = 0;
                model.paraSpaceBefore = 0;
                model.paraSpaceAfter = 0;
                model.paraDirection = 'ltr';
                model.paraEveryLine = false;
                syncParagraphUi();
                applyParagraph();
            });
        }
        const paraApplyBtn = document.getElementById('para-apply');
        if (paraApplyBtn) {
            paraApplyBtn.addEventListener('click', function () {
                applyParagraph();
            });
        }
        panel.querySelectorAll('[data-anchor-x]').forEach(function (button) {
            button.addEventListener('click', function () {
                model.units = 'percent'; model.x = Number(button.dataset.anchorX); model.y = Number(button.dataset.anchorY);
                render(); requestApply(true);
            });
        });
        ['x','y','z'].forEach(function (axis) {
            const input = field(axis + '-number');
            input.addEventListener('focus', function () { focusedInput = input; });
            input.addEventListener('blur', function () { if (focusedInput === input) focusedInput = null; });
            input.addEventListener('input', function () {
                const value = numberValue(input);
                if (Number.isFinite(value)) { model[axis] = value; render(input); }
                requestApply(false);
            });
            input.addEventListener('change', function () { requestApply(true); });
            input.addEventListener('keydown', function (event) {
                if (event.key === 'Enter') { event.preventDefault(); requestApply(true); }
            });
            if (axis !== 'z') {
                field(axis).addEventListener('input', function (event) { model[axis] = Number(event.target.value); render(); requestApply(false); });
                field(axis).addEventListener('change', function () { requestApply(true); });
                field(axis).addEventListener('pointerdown', function () { dragging = true; });
            }
        });
        field('units').addEventListener('change', function () {
            const next = field('units').value;
            if (info) {
                const r = info.bounds;
                model.x = next === 'px' ? r.left + model.x / 100 * r.width : (model.x - r.left) / r.width * 100;
                model.y = next === 'px' ? r.top + model.y / 100 * r.height : (model.y - r.top) / r.height * 100;
            } else { model.x = next === 'px' ? 0 : 50; model.y = next === 'px' ? 0 : 50; }
            model.units = next; render(); refreshCoordinates();
        });
        field('bounds').addEventListener('change', function () { model.bounds = field('bounds').value; info = null; refreshCoordinates(); });
        ['keep-z','preserve','extents'].forEach(function (id) {
            field(id).addEventListener('change', function () {
                model[id === 'keep-z' ? 'keepZ' : id] = field(id).checked;
                if (id === 'extents') { info = null; refreshCoordinates(); }
                else if (pending) requestApply(false);
                render(); persist();
            });
        });
        field('apply').addEventListener('click', function () { requestApply(true); });
        field('sync').addEventListener('click', function () { sync(false); });
        field('reset').addEventListener('click', function () { model.units = 'percent'; model.x = 50; model.y = 50; model.z = 0; model.keepZ = true; render(); requestApply(true); });
        function endDrag() { dragging = false; }
        function loseFocus() { endDrag(); focusedInput = null; }
        window.addEventListener('pointerup', endDrag);
        window.addEventListener('pointercancel', endDrag);
        window.addEventListener('blur', loseFocus);
        const syncTimer = setInterval(function () {
            if (model.open && model.subTab === 'pivot' && !document.hidden && AG.csInterface && AG.state.activeView === 'graph') sync(true);
        }, 600);
        window.addEventListener('unload', function () {
            clearInterval(syncTimer); clearTimeout(applyTimer); pending = null;
            window.removeEventListener('pointerup', endDrag);
            window.removeEventListener('pointercancel', endDrag);
            window.removeEventListener('blur', loseFocus);
        });
        switchSubTab(model.subTab);
        render();
        if (model.open && AG.csInterface) {
            if (model.subTab === 'paragraph') syncParagraph(true);
            else if (model.subTab === 'pivot') sync(true);
        }
    }
    AG.initAnchorTools = initAnchorTools;
})();
