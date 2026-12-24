(function () {
    'use strict';
    const AG = window.AG;

    function initAnchorTools() {
        const panel = document.getElementById('anchor-panel');
        const toggle = document.getElementById('anchor-tool-toggle');
        const storage = window.ArkaGraphStorageHelper;
        const saved = storage.read(['tools', 'anchor'], {}) || {};
        const model = Object.assign({open:false,units:'percent',bounds:'auto',x:50,y:50,z:0,keepZ:true,preserve:true,extents:false}, saved);
        model.units = model.units === 'px' ? 'px' : 'percent';
        model.bounds = (model.bounds === 'layer' || model.bounds === 'content' || model.bounds === 'auto') ? model.bounds : 'auto';
        if (!saved.boundsAutoMigrated) {
            model.bounds = 'auto';
            model.boundsAutoMigrated = true;
        }
        ['x','y','z'].forEach(function (axis) { if (!Number.isFinite(Number(model[axis]))) model[axis] = axis === 'z' ? 0 : 50; else model[axis] = Number(model[axis]); });
        let busy = false, info = null, revision = 0, pending = null, applyTimer = null, dragging = false, focusedInput = null;
        const field = function (id) { return document.getElementById('anchor-' + id); };
        function persist() { storage.write(['tools','anchor'], model); }
        function status(message, error) {
            AG.setStatus(message, error ? 'err' : '');
        }
        function setBusy(value) {
            busy = value;
            // Keep editing available while CEP is waiting for the host callback.
            // New edits replace the queued request; host calls stay serialized.
            field('apply').disabled = value;
            field('sync').disabled = value;
            field('z-number').disabled = model.keepZ;
            panel.setAttribute('aria-busy', String(value));
        }
        function render(source) {
            panel.classList.toggle('hidden', !model.open);
            toggle.setAttribute('aria-expanded', String(!!model.open));
            field('toggle-label').textContent = model.open ? 'HIDE ▴' : 'SHOW ▾';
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
                if (number !== source) number.value = value;
            });
            if (field('z-number') !== source) field('z-number').value = model.z;
            field('z-number').disabled = model.keepZ;
            panel.querySelectorAll('.anchor-unit').forEach(function (el) { el.textContent = model.units === 'px' ? 'px' : '%'; });
            panel.querySelectorAll('[data-anchor-x]').forEach(function (button) {
                const active = model.units === 'percent' && Math.abs(model.x - Number(button.dataset.anchorX)) < 1e-7 && Math.abs(model.y - Number(button.dataset.anchorY)) < 1e-7;
                button.classList.toggle('active', active);
                button.setAttribute('aria-pressed', String(active));
            });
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
            if (busy || pending || applyTimer || (quiet && editing())) return;
            const version = revision;
            try {
                setBusy(true); if (!quiet) status('Reading selected layer…');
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
            finally { setBusy(false); if (pending) apply(); }
        }
        function refreshCoordinates() {
            revision++;
            persist(); sync(true);
        }
        toggle.addEventListener('click', function () {
            model.open = !model.open; render(); persist();
            if (model.open) { document.getElementById('graph-scroll-content').scrollTop = 0; sync(true); }
        });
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
            if (model.open && !document.hidden && AG.csInterface && AG.state.activeView === 'graph') sync(true);
        }, 600);
        window.addEventListener('unload', function () {
            clearInterval(syncTimer); clearTimeout(applyTimer); pending = null;
            window.removeEventListener('pointerup', endDrag);
            window.removeEventListener('pointercancel', endDrag);
            window.removeEventListener('blur', loseFocus);
        });
        render();
        if (model.open && AG.csInterface) sync(true);
    }
    AG.initAnchorTools = initAnchorTools;
})();
