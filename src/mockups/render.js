(function (root) {
    'use strict';

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function gcd(a, b) {
        let x = Math.abs(Math.round(a)) || 1;
        let y = Math.abs(Math.round(b)) || 1;
        while (y !== 0) {
            const t = y;
            y = x % y;
            x = t;
        }
        return x || 1;
    }

    function formatAspectRatio(w, h) {
        const width = Math.max(1, Math.round(Number(w) || 1920));
        const height = Math.max(1, Math.round(Number(h) || 1080));
        if (width * 39 === height * 18) return '9:19.5';
        const d = gcd(width, height);
        const rw = width / d;
        const rh = height / d;
        if (rw === 8 && rh === 5) return '16:10';
        if (rw <= 21 && rh <= 21) return rw + ':' + rh;
        if (width >= height) return (width / height).toFixed(2) + ':1';
        return '1:' + (height / width).toFixed(2);
    }

    function formatTriangles(count) {
        const n = Number(count) || 0;
        if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
        return n > 0 ? (n + 't') : '3D';
    }

    function toFileUrl(filePath) {
        if (!filePath) return '';
        let norm = String(filePath).replace(/\\/g, '/');
        if (!/^https?:/i.test(norm) && !norm.startsWith('assets/')) {
            if (!norm.startsWith('/')) norm = '/' + norm;
            return 'file://' + encodeURI(norm);
        }
        return norm;
    }

    function resolvePreviewUrl(manifest) {
        if (!manifest) return '';
        if (manifest.deviceId) {
            return 'assets/mockups/' + encodeURIComponent(manifest.deviceId) + '/preview.png';
        }
        return toFileUrl(manifest.previewPath || '');
    }

    function ensureShell(container, handlers) {
        if (container.dataset.mockupsMounted === '1') return;
        container.dataset.mockupsMounted = '1';

        container.innerHTML =
            '<div class="mockups-shell mockups-layout">' +
                '<div class="ag-filter-bar mockups-filter-bar">' +
                    '<div class="ag-search-bar-row">' +
                        '<div class="ag-search-wrap">' +
                            '<svg class="ag-search-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>' +
                            '<input id="mockups-search-input" class="ag-search-input" type="text" placeholder="Search 3D mockups..." autocomplete="off" />' +
                            '<div class="ag-search-meta">' +
                                '<span id="mockups-count-badge" class="ag-search-count">0</span>' +
                                '<button type="button" id="mockups-search-clear" class="ag-search-clear hidden" aria-label="Clear search">&times;</button>' +
                            '</div>' +
                        '</div>' +
                    '</div>' +
                    '<div id="mockups-category-chips" class="ag-category-chips mockups-category-chips"></div>' +
                '</div>' +
                '<div id="mockups-grid-wrap" class="mockups-grid-wrap">' +
                    '<div id="mockups-grid" class="mockups-grid"></div>' +
                '</div>' +
                '<div id="mockups-controls-card" class="mockups-controls-card hidden">' +
                    '<div class="mockups-selected-head">' +
                        '<div class="mockups-selected-meta">' +
                            '<span id="mockups-selected-name" class="mockups-selected-name">Device</span>' +
                            '<span id="mockups-selected-origin" class="mockups-selected-origin"></span>' +
                        '</div>' +
                        '<div class="mockups-toggles-group">' +
                            '<div class="mockups-preset-seg" id="mockups-preset-seg" role="group" aria-label="Rig Complexity Preset">' +
                                '<button type="button" class="mockups-preset-btn" data-mockup-preset="lite" title="Lightweight: 3D model + Screen only (fastest render)">Lite</button>' +
                                '<button type="button" class="mockups-preset-btn active" data-mockup-preset="full" title="Full Rig: Lights, Adaptive Glass Glare, Shadow &amp; Mask">Full</button>' +
                                '<button type="button" class="mockups-preset-btn" data-mockup-preset="custom" title="Custom feature selection">Custom</button>' +
                            '</div>' +
                        '</div>' +
                    '</div>' +
                    '<div class="mockups-features-grid" id="mockups-features-grid">' +
                        '<label class="mockups-feat-check" title="Add Studio Key &amp; Environment Lights">' +
                            '<input id="mockups-feat-lights" type="checkbox" data-mockup-feat="studioLights" checked />' +
                            '<span>Studio Lights</span>' +
                        '</label>' +
                        '<label class="mockups-feat-check" title="Add Glass Reflection sweep layer inside Screen comp">' +
                            '<input id="mockups-feat-glare" type="checkbox" data-mockup-feat="glassGlare" checked />' +
                            '<span>Glass Glare</span>' +
                        '</label>' +
                        '<label class="mockups-feat-check" id="mockups-wrap-adaptive" title="Adaptive glare reacts dynamically to rig rotation &amp; position">' +
                            '<input id="mockups-feat-adaptive" type="checkbox" data-mockup-feat="adaptiveGlare" checked />' +
                            '<span>Adaptive Glare</span>' +
                        '</label>' +
                        '<label class="mockups-feat-check" title="Add Bezel Inner Shadow inside Screen comp">' +
                            '<input id="mockups-feat-shadow" type="checkbox" data-mockup-feat="bezelShadow" checked />' +
                            '<span>Bezel Shadow</span>' +
                        '</label>' +
                        '<label class="mockups-feat-check" title="Apply screen corner radius mask automatically">' +
                            '<input id="mockups-feat-mask" type="checkbox" data-mockup-feat="roundedMask" checked />' +
                            '<span>Rounded Mask</span>' +
                        '</label>' +
                        '<label class="mockups-feat-check" title="Start rig at timeline playhead (CTI)">' +
                            '<input id="mockups-toggle-cti" type="checkbox" checked />' +
                            '<span>Start at CTI</span>' +
                        '</label>' +
                    '</div>' +
                    '<div class="mockups-selected-layer-row" id="mockups-selected-layer-row">' +
                        '<label class="mockups-feat-check" title="Automatically place selected timeline layer(s) into Screen comp">' +
                            '<input id="mockups-toggle-selected" type="checkbox" checked />' +
                            '<span>Selected \u2192 Screen</span>' +
                        '</label>' +
                        '<div class="mockups-preset-seg" id="mockups-fit-seg" role="group" aria-label="Selected Layer Fit Mode">' +
                            '<button type="button" class="mockups-preset-btn active" data-mockup-fit="cover" title="Auto Fill: scale uniformly to fill screen (crop excess)">Fill</button>' +
                            '<button type="button" class="mockups-preset-btn" data-mockup-fit="contain" title="Auto Fit: show entire layer inside screen bounds">Fit</button>' +
                            '<button type="button" class="mockups-preset-btn" data-mockup-fit="keep" title="Keep original layer scale %">Scale</button>' +
                        '</div>' +
                    '</div>' +
                    '<div id="mockups-glare-row" class="mockups-glare-row">' +
                        '<span class="mockups-hinge-label" title="Soft glass specular reflection overlay inside Screen comp">Glass Glare</span>' +
                        '<input id="mockups-glare-slider" class="param-slider mockups-hinge-slider" type="range" min="0" max="100" step="1" value="35" />' +
                        '<span id="mockups-glare-val" class="mockups-hinge-val">35%</span>' +
                    '</div>' +
                    '<div id="mockups-hinge-row" class="mockups-hinge-row hidden">' +
                        '<div class="mockups-hinge-head">' +
                            '<span class="mockups-hinge-label">Hinge Angle</span>' +
                            '<div class="mockups-hinge-presets" id="mockups-hinge-presets">' +
                                '<button type="button" class="tune-chip-btn" data-hinge-deg="90">90°</button>' +
                                '<button type="button" class="tune-chip-btn active" data-hinge-deg="105">105°</button>' +
                                '<button type="button" class="tune-chip-btn" data-hinge-deg="120">120°</button>' +
                            '</div>' +
                            '<span id="mockups-hinge-val" class="mockups-hinge-val">105°</span>' +
                        '</div>' +
                        '<input id="mockups-hinge-slider" class="param-slider mockups-hinge-slider" type="range" min="0" max="135" step="1" value="105" />' +
                    '</div>' +
                '</div>' +
                '<div id="mockups-actions" class="vault-actions-dock mockups-actions-dock">' +
                    '<button id="mockups-btn-create-rig" class="action-btn btn-primary vault-dock-btn mockups-create-btn" type="button">' +
                        '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>' +
                        '<span>Create Rig</span>' +
                    '</button>' +
                '</div>' +
            '</div>';

        const filterBar = container.querySelector('.mockups-filter-bar');
        if (root.AG && typeof root.AG.attachCatLayoutToggle === 'function' && filterBar) {
            root.AG.attachCatLayoutToggle(filterBar);
        }

        const searchEl = document.getElementById('mockups-search-input');
        const clearEl = document.getElementById('mockups-search-clear');
        if (searchEl) {
            searchEl.addEventListener('input', function () {
                if (clearEl) clearEl.classList.toggle('hidden', !searchEl.value);
                handlers.onSearchChange(searchEl.value);
            });
        }
        if (clearEl && searchEl) {
            clearEl.addEventListener('click', function () {
                searchEl.value = '';
                clearEl.classList.add('hidden');
                handlers.onSearchChange('');
                searchEl.focus();
            });
        }

        const ctiToggle = document.getElementById('mockups-toggle-cti');
        if (ctiToggle) {
            ctiToggle.addEventListener('change', function () {
                handlers.onToggleCti(Boolean(ctiToggle.checked));
            });
        }

        const selectedToggle = document.getElementById('mockups-toggle-selected');
        if (selectedToggle) {
            selectedToggle.addEventListener('change', function () {
                handlers.onToggleSelectedLayer(Boolean(selectedToggle.checked));
            });
        }

        const fitSeg = document.getElementById('mockups-fit-seg');
        if (fitSeg) {
            fitSeg.addEventListener('click', function (e) {
                const btn = e.target.closest('[data-mockup-fit]');
                if (!btn) return;
                handlers.onFitModeChange(btn.dataset.mockupFit);
            });
        }

        const presetSeg = document.getElementById('mockups-preset-seg');
        if (presetSeg) {
            presetSeg.addEventListener('click', function (e) {
                const btn = e.target.closest('[data-mockup-preset]');
                if (!btn) return;
                handlers.onPresetChange(btn.dataset.mockupPreset);
            });
        }

        const featGrid = document.getElementById('mockups-features-grid');
        if (featGrid) {
            featGrid.addEventListener('change', function (e) {
                const input = e.target.closest('input[data-mockup-feat]');
                if (!input) return;
                handlers.onToggleFeature(input.dataset.mockupFeat, Boolean(input.checked));
            });
        }

        const glareSlider = document.getElementById('mockups-glare-slider');
        if (glareSlider) {
            glareSlider.addEventListener('input', function () {
                handlers.onGlareChange(Number(glareSlider.value));
            });
        }

        const hingeSlider = document.getElementById('mockups-hinge-slider');
        if (hingeSlider) {
            hingeSlider.addEventListener('input', function () {
                handlers.onHingeChange(Number(hingeSlider.value));
            });
        }

        const presetsWrap = document.getElementById('mockups-hinge-presets');
        if (presetsWrap) {
            presetsWrap.addEventListener('click', function (e) {
                const btn = e.target.closest('[data-hinge-deg]');
                if (!btn) return;
                handlers.onHingeChange(Number(btn.dataset.hingeDeg));
            });
        }

        const createBtn = document.getElementById('mockups-btn-create-rig');
        if (createBtn) {
            createBtn.addEventListener('click', function () {
                handlers.onCreateRig();
            });
        }
    }

    function renderCategoryChips(devices, state, handlers) {
        const chipsEl = document.getElementById('mockups-category-chips');
        if (!chipsEl) return;
        const cats = ['all'];
        const counts = { all: devices.length };
        devices.forEach(function (d) {
            const c = String(d.category || 'Device');
            if (cats.indexOf(c) === -1) cats.push(c);
            counts[c] = (counts[c] || 0) + 1;
        });

        chipsEl.innerHTML = '';
        cats.forEach(function (cat) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'cat-btn mockups-cat-btn' + (state.category === cat ? ' active' : '');
            btn.innerHTML =
                '<span class="cat-label">' + escapeHtml(cat === 'all' ? 'All' : cat) + '</span>' +
                '<span class="cat-count">' + String(counts[cat] || 0) + '</span>';
            btn.addEventListener('click', function () {
                handlers.onCategoryChange(cat);
            });
            chipsEl.appendChild(btn);
        });
    }

    function filterDevices(devices, state) {
        const q = String(state.search || '').trim().toLowerCase();
        const cat = state.category || 'all';
        return (devices || []).filter(function (d) {
            if (cat !== 'all' && String(d.category || '') !== cat) return false;
            if (!q) return true;
            const hay = (d.deviceId + ' ' + d.label + ' ' + d.category + ' ' + d.originConvention).toLowerCase();
            return hay.indexOf(q) !== -1;
        });
    }

    function renderControls(selectedDevice, state) {
        const card = document.getElementById('mockups-controls-card');
        const createBtn = document.getElementById('mockups-btn-create-rig');
        if (!card || !createBtn) return;

        if (!selectedDevice) {
            card.classList.add('hidden');
            createBtn.disabled = true;
            return;
        }

        card.classList.remove('hidden');
        createBtn.disabled = Boolean(state.busy);

        const nameEl = document.getElementById('mockups-selected-name');
        const originEl = document.getElementById('mockups-selected-origin');
        const ctiEl = document.getElementById('mockups-toggle-cti');
        const lightsEl = document.getElementById('mockups-feat-lights');
        const glareEl = document.getElementById('mockups-feat-glare');
        const adaptiveEl = document.getElementById('mockups-feat-adaptive');
        const adaptiveWrap = document.getElementById('mockups-wrap-adaptive');
        const shadowEl = document.getElementById('mockups-feat-shadow');
        const maskEl = document.getElementById('mockups-feat-mask');
        const selectedEl = document.getElementById('mockups-toggle-selected');
        const fitSegEl = document.getElementById('mockups-fit-seg');
        const glareRow = document.getElementById('mockups-glare-row');
        const glareSlider = document.getElementById('mockups-glare-slider');
        const glareVal = document.getElementById('mockups-glare-val');
        const hingeRow = document.getElementById('mockups-hinge-row');
        const hingeSlider = document.getElementById('mockups-hinge-slider');
        const hingeVal = document.getElementById('mockups-hinge-val');

        const ratio = formatAspectRatio(selectedDevice.screenWidthPx, selectedDevice.screenHeightPx);
        if (nameEl) {
            nameEl.textContent = selectedDevice.label + ' · ' + ratio + ' (' + selectedDevice.screenWidthPx + '×' + selectedDevice.screenHeightPx + ')';
        }
        if (originEl) {
            const originText = selectedDevice.originConvention || ('Tilt ' + selectedDevice.screenTiltDegX + '°');
            originEl.textContent = originText;
            originEl.title = originText;
        }
        if (ctiEl) {
            ctiEl.checked = state.insertAtCti !== false;
        }
        if (lightsEl) {
            lightsEl.checked = state.addStudioLight !== false;
        }
        const glareOn = state.enableGlassGlare !== false;
        if (glareEl) {
            glareEl.checked = glareOn;
        }
        if (adaptiveEl) {
            adaptiveEl.checked = state.adaptiveGlare !== false;
            adaptiveEl.disabled = !glareOn;
        }
        if (adaptiveWrap) {
            adaptiveWrap.classList.toggle('is-disabled', !glareOn);
        }
        if (shadowEl) {
            shadowEl.checked = state.enableBezelShadow !== false;
        }
        if (maskEl) {
            maskEl.checked = state.enableRoundedMask !== false;
        }
        const useSelOn = state.useSelectedLayer !== false;
        if (selectedEl) {
            selectedEl.checked = useSelOn;
        }
        if (fitSegEl) {
            fitSegEl.classList.toggle('is-disabled', !useSelOn);
            const activeFit = state.selectedFitMode || 'cover';
            fitSegEl.querySelectorAll('[data-mockup-fit]').forEach(function (btn) {
                btn.disabled = !useSelOn;
                btn.classList.toggle('active', btn.dataset.mockupFit === activeFit);
            });
        }
        if (glareRow) {
            glareRow.classList.toggle('hidden', !glareOn);
        }
        const activePreset = state.preset || 'full';
        document.querySelectorAll('#mockups-preset-seg [data-mockup-preset]').forEach(function (btn) {
            btn.classList.toggle('active', btn.dataset.mockupPreset === activePreset);
        });
        if (glareSlider && glareVal) {
            const gVal = Math.max(0, Math.min(100, Math.round(Number(state.glareOpacity !== undefined ? state.glareOpacity : 35))));
            glareSlider.value = String(gVal);
            glareVal.textContent = gVal + '%';
        }

        const hasHinge = Boolean(selectedDevice.hasHinge);
        if (hingeRow) {
            hingeRow.classList.toggle('hidden', !hasHinge);
        }
        if (hasHinge && hingeSlider && hingeVal) {
            const storedAngle = state.hingeAngles && Number.isFinite(Number(state.hingeAngles[selectedDevice.deviceId]))
                ? Number(state.hingeAngles[selectedDevice.deviceId])
                : Number(selectedDevice.defaultOpenAngleDeg || 105);
            const clamped = Math.max(0, Math.min(135, Math.round(storedAngle)));
            hingeSlider.value = String(clamped);
            hingeVal.textContent = clamped + '°';
            const presetBtns = document.querySelectorAll('#mockups-hinge-presets [data-hinge-deg]');
            presetBtns.forEach(function (btn) {
                btn.classList.toggle('active', Number(btn.dataset.hingeDeg) === clamped);
            });
        }

        const btnSpan = createBtn.querySelector('span');
        if (btnSpan) {
            btnSpan.textContent = state.busy ? 'Creating Rig...' : ('Create ' + selectedDevice.label + ' Rig');
        }
    }

    function render(container, state, handlers) {
        ensureShell(container, handlers);

        const devices = state.devices || [];
        renderCategoryChips(devices, state, handlers);

        const searchEl = document.getElementById('mockups-search-input');
        const clearEl = document.getElementById('mockups-search-clear');
        if (searchEl && searchEl.value !== (state.search || '')) {
            searchEl.value = state.search || '';
        }
        if (clearEl && searchEl) {
            clearEl.classList.toggle('hidden', !searchEl.value);
        }

        const filtered = filterDevices(devices, state);
        const countBadge = document.getElementById('mockups-count-badge');
        if (countBadge) countBadge.textContent = String(filtered.length);

        const gridEl = document.getElementById('mockups-grid');
        if (!gridEl) return;
        gridEl.innerHTML = '';

        if (!filtered.length) {
            const createEmpty = root.AG && typeof root.AG.createEmptyState === 'function' ? root.AG.createEmptyState : null;
            if (createEmpty) {
                gridEl.appendChild(createEmpty({
                    icon: 'search',
                    title: 'No 3D mockups found',
                    description: 'Try another search keyword or reset category filters.',
                    actions: state.search || state.category !== 'all'
                        ? [{ label: 'Reset Filters', variant: 'secondary', onClick: function () { handlers.onResetFilters(); } }]
                        : []
                }));
            }
        } else {
            filtered.forEach(function (device) {
                const isSelected = state.selectedId === device.deviceId;
                const ratioLabel = formatAspectRatio(device.screenWidthPx, device.screenHeightPx);
                const partBadge = device.hasHinge ? 'Hinge' : '3D';
                const card = document.createElement('div');
                card.className = 'mockups-card' + (isSelected ? ' active' : '');
                card.dataset.deviceId = device.deviceId;
                card.tabIndex = 0;

                const previewPrimary = resolvePreviewUrl(device);
                const previewFallback = toFileUrl(device.previewPath || '');

                card.innerHTML =
                    '<div class="mockups-thumb-wrap">' +
                        '<img class="mockups-thumb-img" src="' + escapeHtml(previewPrimary) + '" alt="' + escapeHtml(device.label) + '" decoding="async" />' +
                        '<span class="mockups-ratio-badge" title="Screen Aspect Ratio (' + device.screenWidthPx + '×' + device.screenHeightPx + ')">' + escapeHtml(ratioLabel) + '</span>' +
                        '<span class="mockups-part-badge' + (device.hasHinge ? ' is-hinge' : '') + '">' + escapeHtml(partBadge) + '</span>' +
                    '</div>' +
                    '<div class="mockups-card-body">' +
                        '<div class="mockups-card-title-row">' +
                            '<span class="mockups-card-title">' + escapeHtml(device.label) + '</span>' +
                            '<span class="mockups-card-cat">' + escapeHtml(device.category) + '</span>' +
                        '</div>' +
                        '<div class="mockups-card-meta">' +
                            '<span>' + device.screenWidthPx + '×' + device.screenHeightPx + '</span>' +
                            '<span>' + escapeHtml(formatTriangles(device.triangleCount)) + '</span>' +
                        '</div>' +
                    '</div>';

                const img = card.querySelector('.mockups-thumb-img');
                if (img && previewFallback && previewFallback !== previewPrimary) {
                    img.addEventListener('error', function onImgErr() {
                        img.removeEventListener('error', onImgErr);
                        img.src = previewFallback;
                    });
                }

                card.addEventListener('click', function () {
                    handlers.onSelectDevice(device.deviceId);
                });
                card.addEventListener('dblclick', function () {
                    handlers.onSelectDevice(device.deviceId);
                    handlers.onCreateRig(device.deviceId);
                });
                card.addEventListener('keydown', function (e) {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handlers.onSelectDevice(device.deviceId);
                    }
                });
                gridEl.appendChild(card);
            });
        }

        const selectedDevice = devices.find(function (d) { return d.deviceId === state.selectedId; }) || filtered[0] || null;
        if (selectedDevice && !state.selectedId) {
            state.selectedId = selectedDevice.deviceId;
        }
        renderControls(selectedDevice, state);
    }

    root.ArkaGraphMockupRender = {
        formatAspectRatio: formatAspectRatio,
        render: render
    };
})(typeof window !== 'undefined' ? window : globalThis);
