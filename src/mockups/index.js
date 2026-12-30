(function (root) {
    'use strict';

    const AG = root.AG = root.AG || {};

    const PRESET_MAP = {
        lite: {
            studioLights: false,
            glassGlare: false,
            adaptiveGlare: false,
            bezelShadow: false,
            roundedMask: true
        },
        full: {
            studioLights: true,
            glassGlare: true,
            adaptiveGlare: true,
            bezelShadow: true,
            roundedMask: true
        }
    };

    const mockupState = {
        initialized: false,
        loadedOnce: false,
        devices: [],
        category: 'all',
        search: '',
        selectedId: 'pro-phone',
        preset: 'full',
        insertAtCti: true,
        addStudioLight: true,
        enableGlassGlare: true,
        adaptiveGlare: true,
        enableBezelShadow: true,
        enableRoundedMask: true,
        useSelectedLayer: true,
        selectedFitMode: 'cover',
        glareOpacity: 35,
        hingeAngles: { 'ultrabook-14': 105 },
        busy: false
    };

    function getModules() {
        return {
            manifest: root.ArkaGraphMockupManifest,
            rig: root.ArkaGraphMockupRig,
            ui: root.ArkaGraphMockupRender
        };
    }

    function getContainer() {
        return (AG.dom && AG.dom.vaultMockupsPane) || document.getElementById('vault-pane-mockups');
    }

    function listDevices(baseDirOverride) {
        const m = getModules();
        if (!m.manifest || typeof m.manifest.loadAllManifests !== 'function') return [];
        return m.manifest.loadAllManifests(baseDirOverride);
    }

    function getDeviceManifest(deviceId, baseDirOverride) {
        const m = getModules();
        if (!m.manifest || typeof m.manifest.loadDeviceManifest !== 'function') return null;
        return m.manifest.loadDeviceManifest(deviceId, baseDirOverride);
    }

    function buildRigSpec(deviceId, options, baseDirOverride) {
        const m = getModules();
        if (!m.manifest || !m.rig) return null;
        let manifest = typeof deviceId === 'object' && deviceId !== null
            ? deviceId
            : m.manifest.loadDeviceManifest(deviceId, baseDirOverride);
        if (!manifest && mockupState.devices.length) {
            manifest = mockupState.devices.find(function (d) { return d.deviceId === deviceId; }) || null;
        }
        if (!manifest) return null;
        return m.rig.buildRigSpec(manifest, options);
    }

    async function createMockupRig(deviceId, options) {
        const targetId = deviceId || mockupState.selectedId;
        const manifestObj = mockupState.devices.find(function (d) { return d.deviceId === targetId; }) || targetId;
        const opts = Object.assign({
            preset: mockupState.preset,
            insertAtCti: mockupState.insertAtCti,
            addStudioLight: mockupState.addStudioLight,
            enableGlassGlare: mockupState.enableGlassGlare,
            adaptiveGlare: mockupState.adaptiveGlare,
            enableBezelShadow: mockupState.enableBezelShadow,
            enableRoundedMask: mockupState.enableRoundedMask,
            useSelectedLayer: mockupState.useSelectedLayer,
            selectedFitMode: mockupState.selectedFitMode,
            glareOpacity: mockupState.glareOpacity,
            openAngleDeg: mockupState.hingeAngles[targetId],
            features: {
                studioLights: mockupState.addStudioLight,
                glassGlare: mockupState.enableGlassGlare,
                adaptiveGlare: mockupState.adaptiveGlare,
                bezelShadow: mockupState.enableBezelShadow,
                roundedMask: mockupState.enableRoundedMask,
                useSelectedLayer: mockupState.useSelectedLayer,
                selectedFitMode: mockupState.selectedFitMode,
                insertAtCti: mockupState.insertAtCti
            }
        }, options || {});
        const spec = buildRigSpec(manifestObj, opts);
        if (!spec) {
            return { ok: false, error: 'Mockup manifest not found: ' + String(targetId || '') };
        }
        if (!AG.host || typeof AG.host.createMockupRig !== 'function') {
            return { ok: false, error: 'After Effects bridge unavailable.', rigSpec: spec };
        }
        const resRaw = await AG.host.createMockupRig(spec);
        if (!resRaw || resRaw === 'PREVIEW_MODE') {
            return { ok: true, preview: true, rigSpec: spec };
        }
        try {
            return JSON.parse(resRaw);
        } catch (e) {
            return { ok: false, error: String(resRaw) };
        }
    }

    function renderView() {
        const m = getModules();
        const container = getContainer();
        if (!container || !m.ui || typeof m.ui.render !== 'function') return;
        m.ui.render(container, mockupState, handlers);
    }

    async function refresh() {
        const m = getModules();
        if (!m.manifest) return;
        let list = typeof m.manifest.loadAllManifests === 'function' ? m.manifest.loadAllManifests() : [];
        if ((!list || !list.length) && typeof m.manifest.loadAllManifestsAsync === 'function') {
            list = await m.manifest.loadAllManifestsAsync();
        }
        mockupState.devices = list || [];
        mockupState.devices.forEach(function (d) {
            if (d.hasHinge && typeof mockupState.hingeAngles[d.deviceId] !== 'number') {
                mockupState.hingeAngles[d.deviceId] = Number(d.defaultOpenAngleDeg || 105);
            }
        });
        if (!mockupState.devices.some(function (d) { return d.deviceId === mockupState.selectedId; })) {
            mockupState.selectedId = mockupState.devices[0] ? mockupState.devices[0].deviceId : '';
        }
        mockupState.loadedOnce = true;
        renderView();
    }

    const handlers = {
        onSearchChange: function (q) {
            mockupState.search = String(q || '');
            renderView();
        },
        onCategoryChange: function (cat) {
            mockupState.category = String(cat || 'all');
            renderView();
        },
        onResetFilters: function () {
            mockupState.search = '';
            mockupState.category = 'all';
            renderView();
        },
        onSelectDevice: function (deviceId) {
            mockupState.selectedId = String(deviceId || '');
            renderView();
        },
        onToggleCti: function (checked) {
            mockupState.insertAtCti = Boolean(checked);
        },
        onToggleSelectedLayer: function (checked) {
            mockupState.useSelectedLayer = Boolean(checked);
            renderView();
        },
        onFitModeChange: function (mode) {
            const m = String(mode || 'cover');
            mockupState.selectedFitMode = (m === 'contain' || m === 'keep') ? m : 'cover';
            renderView();
        },
        onPresetChange: function (presetId) {
            const p = PRESET_MAP[presetId];
            if (!p) {
                mockupState.preset = 'custom';
                renderView();
                return;
            }
            mockupState.preset = presetId;
            mockupState.addStudioLight = p.studioLights;
            mockupState.enableGlassGlare = p.glassGlare;
            mockupState.adaptiveGlare = p.adaptiveGlare;
            mockupState.enableBezelShadow = p.bezelShadow;
            mockupState.enableRoundedMask = p.roundedMask;
            renderView();
        },
        onToggleFeature: function (key, checked) {
            const val = Boolean(checked);
            if (key === 'studioLights') mockupState.addStudioLight = val;
            else if (key === 'glassGlare') mockupState.enableGlassGlare = val;
            else if (key === 'adaptiveGlare') mockupState.adaptiveGlare = val;
            else if (key === 'bezelShadow') mockupState.enableBezelShadow = val;
            else if (key === 'roundedMask') mockupState.enableRoundedMask = val;

            const matchesLite = Object.keys(PRESET_MAP.lite).every(function (k) {
                const stateVal = k === 'studioLights' ? mockupState.addStudioLight
                    : (k === 'glassGlare' ? mockupState.enableGlassGlare
                    : (k === 'adaptiveGlare' ? mockupState.adaptiveGlare
                    : (k === 'bezelShadow' ? mockupState.enableBezelShadow : mockupState.enableRoundedMask)));
                return stateVal === PRESET_MAP.lite[k];
            });
            const matchesFull = Object.keys(PRESET_MAP.full).every(function (k) {
                const stateVal = k === 'studioLights' ? mockupState.addStudioLight
                    : (k === 'glassGlare' ? mockupState.enableGlassGlare
                    : (k === 'adaptiveGlare' ? mockupState.adaptiveGlare
                    : (k === 'bezelShadow' ? mockupState.enableBezelShadow : mockupState.enableRoundedMask)));
                return stateVal === PRESET_MAP.full[k];
            });
            mockupState.preset = matchesFull ? 'full' : (matchesLite ? 'lite' : 'custom');
            renderView();
        },
        onToggleStudioLight: function (checked) {
            handlers.onToggleFeature('studioLights', checked);
        },
        onToggleAdaptiveGlare: function (checked) {
            handlers.onToggleFeature('adaptiveGlare', checked);
        },
        onGlareChange: function (pct) {
            const clamped = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
            mockupState.glareOpacity = clamped;
            const slider = document.getElementById('mockups-glare-slider');
            const valEl = document.getElementById('mockups-glare-val');
            if (slider && Number(slider.value) !== clamped) slider.value = String(clamped);
            if (valEl) valEl.textContent = clamped + '%';
        },
        onHingeChange: function (deg) {
            const devId = mockupState.selectedId;
            if (!devId) return;
            const clamped = Math.max(0, Math.min(135, Math.round(Number(deg) || 0)));
            mockupState.hingeAngles[devId] = clamped;
            const slider = document.getElementById('mockups-hinge-slider');
            const valEl = document.getElementById('mockups-hinge-val');
            if (slider && Number(slider.value) !== clamped) slider.value = String(clamped);
            if (valEl) valEl.textContent = clamped + '°';
            document.querySelectorAll('#mockups-hinge-presets [data-hinge-deg]').forEach(function (btn) {
                btn.classList.toggle('active', Number(btn.dataset.hingeDeg) === clamped);
            });
        },
        onCreateRig: async function (explicitId) {
            const targetId = explicitId || mockupState.selectedId;
            if (!targetId || mockupState.busy) return;
            mockupState.busy = true;
            renderView();
            try {
                const res = await createMockupRig(targetId);
                if (res && res.ok) {
                    if (typeof AG.setStatus === 'function') {
                        const fittedMsg = Number(res.fittedLayersCount) > 0
                            ? (' (' + res.fittedLayersCount + ' LAYER FITTED)')
                            : '';
                        AG.setStatus(
                            res.preview
                                ? ('PREVIEW: ' + targetId.toUpperCase() + ' RIG SPEC READY')
                                : ('MOCKUP RIG CREATED: ' + targetId.toUpperCase() + fittedMsg + ' \u2713'),
                            'ok'
                        );
                    }
                } else if (typeof AG.setStatus === 'function') {
                    AG.setStatus((res && res.error ? res.error : 'Failed to create mockup rig').toUpperCase(), 'err');
                }
            } finally {
                mockupState.busy = false;
                renderView();
            }
        }
    };

    function onEnterView() {
        if (!mockupState.loadedOnce) refresh();
        else renderView();
    }

    function init() {
        if (mockupState.initialized) return;
        mockupState.initialized = true;
    }

    AG.mockups = {
        init: init,
        onEnterView: onEnterView,
        refresh: refresh,
        listDevices: listDevices,
        getDeviceManifest: getDeviceManifest,
        buildRigSpec: buildRigSpec,
        createMockupRig: createMockupRig
    };
})(typeof window !== 'undefined' ? window : globalThis);
