(function (root) {
    'use strict';

    function getAG() {
        return (typeof window !== 'undefined' && window.AG) || root.AG || {};
    }

    function getShakeState() {
        const ag = getAG();
        if (!ag.state) ag.state = {};
        if (!ag.state.shake) {
            ag.state.shake = root.ArkaGraphShakeDefaults ? root.ArkaGraphShakeDefaults.clone() : {};
        }
        return ag.state.shake;
    }

    function syncInputsFromState() {
        const state = getShakeState();

        if (!state.subTab || state.subTab === 'motion' || state.subTab === 'timing') {
            if (state.subTab === 'motion' || state.subTab === 'timing') {
                state.customSub = state.subTab;
            }
            state.subTab = 'presets';
        }
        if (!state.customSub) state.customSub = 'motion';

        // Top Sub tabs: PRESETS | CUSTOM
        document.querySelectorAll('.shake-sub-tab').forEach(function (tab) {
            tab.classList.toggle('active', tab.dataset.subtab === state.subTab);
        });
        document.querySelectorAll('.shake-subtab-pane').forEach(function (pane) {
            pane.classList.toggle('active', pane.id === 'shake-pane-' + state.subTab);
        });

        // Custom Sub-nav: MOTION | TIMING
        document.querySelectorAll('#shake-custom-nav .seg-btn').forEach(function (btn) {
            btn.classList.toggle('active', btn.dataset.customView === state.customSub);
        });
        document.querySelectorAll('.shake-custom-pane').forEach(function (pane) {
            pane.classList.toggle('active', pane.id === 'shake-custom-pane-' + state.customSub);
        });

        // Skin chips
        document.querySelectorAll('.shake-skin-chip').forEach(function (chip) {
            chip.classList.toggle('active', chip.dataset.skin === state.previewSkin);
        });

        // Shake Type
        document.querySelectorAll('#shake-type-ctrl .seg-btn').forEach(function (btn) {
            btn.classList.toggle('active', btn.dataset.shakeType === state.type);
        });

        // Envelope Mode
        const envMode = state.envelopeMode || 'constant';
        document.querySelectorAll('#shake-env-ctrl .seg-btn').forEach(function (btn) {
            btn.classList.toggle('active', btn.dataset.envMode === envMode);
        });

        const targetMode = state.target || 'layer';
        document.querySelectorAll('#shake-target-ctrl .seg-btn').forEach(function (btn) {
            btn.classList.toggle('active', btn.dataset.shakeTarget === targetMode);
        });

        // Dynamic dimming for Timing parameters based on envelope mode
        const attackEl = document.getElementById('shake-param-attack');
        const holdEl = document.getElementById('shake-param-hold');
        const decayEl = document.getElementById('shake-param-decay');
        const attackRow = attackEl ? attackEl.closest('.param-row') : null;
        const holdRow = holdEl ? holdEl.closest('.param-row') : null;
        const decayRow = decayEl ? decayEl.closest('.param-row') : null;

        if (attackRow && holdRow && decayRow) {
            if (envMode === 'constant') {
                attackRow.classList.add('dimmed');
                holdRow.classList.add('dimmed');
                decayRow.classList.add('dimmed');
            } else if (envMode === 'impact' || envMode === 'hybridMarker') {
                attackRow.classList.add('dimmed');
                holdRow.classList.add('dimmed');
                decayRow.classList.remove('dimmed');
            } else if (envMode === 'fadeIn') {
                attackRow.classList.remove('dimmed');
                holdRow.classList.add('dimmed');
                decayRow.classList.add('dimmed');
            } else if (envMode === 'fadeOut') {
                attackRow.classList.add('dimmed');
                holdRow.classList.add('dimmed');
                decayRow.classList.remove('dimmed');
            } else {
                attackRow.classList.remove('dimmed');
                holdRow.classList.remove('dimmed');
                decayRow.classList.remove('dimmed');
            }
        }

        // Direction Chips
        document.querySelectorAll('.shake-dir-chip').forEach(function (chip) {
            chip.classList.toggle('active', chip.dataset.dir === state.direction);
        });
        const angleRow = document.getElementById('shake-row-angle');
        if (angleRow) {
            angleRow.style.display = (state.direction === 'angle') ? 'flex' : 'none';
        }

        // Link X/Y button
        const linkBtn = document.getElementById('shake-link-xy');
        if (linkBtn) {
            linkBtn.classList.toggle('active', !!state.linkXY);
        }

        // Sliders & inputs
        const sliderMap = [
            { id: 'shake-param-octaves',        key: 'octaves' },
            { id: 'shake-param-frequency',      key: 'frequency' },
            { id: 'shake-param-speed',          key: 'speed' },
            { id: 'shake-param-pos-x',          key: 'posX' },
            { id: 'shake-param-pos-y',          key: 'posY' },
            { id: 'shake-param-pos-z',          key: 'posZ' },
            { id: 'shake-param-angle',          key: 'angle' },
            { id: 'shake-param-rot-z',          key: 'rotZ' },
            { id: 'shake-param-rot-x',          key: 'rotX' },
            { id: 'shake-param-rot-y',          key: 'rotY' },
            { id: 'shake-param-scale-amount',   key: 'scaleAmount' },
            { id: 'shake-param-scale-x',        key: 'scaleX' },
            { id: 'shake-param-scale-y',        key: 'scaleY' },
            { id: 'shake-param-skew-amount',    key: 'skewAmount' },
            { id: 'shake-param-skew-axis',      key: 'skewAxis' },
            { id: 'shake-param-opacity',        key: 'opacityFlicker' },
            { id: 'shake-param-attack',         key: 'attack' },
            { id: 'shake-param-hold',           key: 'hold' },
            { id: 'shake-param-decay',          key: 'decay' },
            { id: 'shake-param-master-intensity', key: 'masterIntensity' },
            { id: 'shake-param-phase-spread',   key: 'phaseSpread' },
            { id: 'shake-param-overscale',      key: 'overscalePct' }
        ];

        const agRef = getAG();
        sliderMap.forEach(function (item) {
            const input = document.getElementById(item.id);
            const valSpan = document.getElementById(item.id + '-val');
            if (input && state[item.key] !== undefined) {
                input.value = state[item.key];
                if (agRef && typeof agRef.syncSliderFill === 'function') {
                    agRef.syncSliderFill(input);
                }
                if (valSpan) {
                    valSpan.textContent = (typeof state[item.key] === 'number' && !Number.isInteger(state[item.key]))
                        ? state[item.key].toFixed(1)
                        : state[item.key];
                }
            }
        });

        // Seed
        const seedInput = document.getElementById('shake-seed-input');
        if (seedInput) seedInput.value = state.seed || 12345;

        // XY Pad crosshair update
        updateXYPadHandle(state.posX, state.posY);

        // Sync Quick Tweaks Bar in Presets pane
        const tweakCard = document.getElementById('shake-preset-tweak-card');
        if (tweakCard) {
            if (state.selectedPresetId) {
                tweakCard.classList.remove('hidden');
            } else {
                tweakCard.classList.add('hidden');
            }
        }

        const tweakName = document.getElementById('shake-tweak-preset-name');
        if (tweakName) {
            const presetsApi = root.ArkaGraphShakePresets;
            const currentP = (presetsApi && state.selectedPresetId) ? presetsApi.getById(state.selectedPresetId) : null;
            tweakName.textContent = currentP ? currentP.name : 'Custom Shake';
        }

        const tweakPower = document.getElementById('shake-tweak-power');
        const tweakPowerVal = document.getElementById('shake-tweak-power-val');
        if (tweakPower) {
            const pVal = state.masterIntensity !== undefined ? state.masterIntensity : 100;
            tweakPower.value = pVal;
            if (agRef && typeof agRef.syncSliderFill === 'function') agRef.syncSliderFill(tweakPower);
            if (tweakPowerVal) tweakPowerVal.textContent = pVal + '%';
        }

        const tweakSpeed = document.getElementById('shake-tweak-speed');
        const tweakSpeedVal = document.getElementById('shake-tweak-speed-val');
        if (tweakSpeed) {
            const spd = state.speed !== undefined ? state.speed : 1.0;
            tweakSpeed.value = spd;
            if (agRef && typeof agRef.syncSliderFill === 'function') agRef.syncSliderFill(tweakSpeed);
            if (tweakSpeedVal) tweakSpeedVal.textContent = spd.toFixed(1) + 'x';
        }

        const tweakFreq = document.getElementById('shake-tweak-freq');
        const tweakFreqVal = document.getElementById('shake-tweak-freq-val');
        if (tweakFreq) {
            const fVal = state.frequency !== undefined ? state.frequency : 16.0;
            tweakFreq.value = fVal;
            if (agRef && typeof agRef.syncSliderFill === 'function') agRef.syncSliderFill(tweakFreq);
            if (tweakFreqVal) tweakFreqVal.textContent = fVal.toFixed(1);
        }

        const tweakDecay = document.getElementById('shake-tweak-decay');
        const tweakDecayVal = document.getElementById('shake-tweak-decay-val');
        const tweakDecayWrap = document.getElementById('shake-tweak-decay-wrap');
        if (tweakDecay) {
            const dVal = state.decay !== undefined ? state.decay : 0.38;
            tweakDecay.value = dVal;
            if (agRef && typeof agRef.syncSliderFill === 'function') agRef.syncSliderFill(tweakDecay);
            if (tweakDecayVal) tweakDecayVal.textContent = dVal.toFixed(2) + 's';
            if (tweakDecayWrap) {
                tweakDecayWrap.classList.toggle('dimmed', state.envelopeMode === 'constant');
            }
        }
    }

    function updateXYPadHandle(x, y) {
        const pad = document.getElementById('shake-xy-pad');
        const handle = document.getElementById('shake-xy-handle');
        if (!pad || !handle) return;
        const maxVal = 200; // Visual clamp for XY Pad
        const nx = Math.min(1.0, Math.max(0, (x || 0) / maxVal));
        const ny = Math.min(1.0, Math.max(0, (y || 0) / maxVal));
        handle.style.left = (nx * 100).toFixed(1) + '%';
        handle.style.top = (ny * 100).toFixed(1) + '%';
    }

    function bindXYPad() {
        const pad = document.getElementById('shake-xy-pad');
        if (!pad) return;

        let isDragging = false;

        function onMove(e) {
            if (!isDragging) return;
            const rect = pad.getBoundingClientRect();
            const clientX = e.touches ? e.touches[0].clientX : e.clientX;
            const clientY = e.touches ? e.touches[0].clientY : e.clientY;

            const nx = Math.min(1.0, Math.max(0, (clientX - rect.left) / rect.width));
            const ny = Math.min(1.0, Math.max(0, (clientY - rect.top) / rect.height));

            const state = getShakeState();
            const posX = Math.round(nx * 200);
            const posY = Math.round(ny * 200);

            state.posX = posX;
            state.posY = posY;
            syncInputsFromState();
            if (state.envelopeMode === 'impact' && root.ArkaGraphShakePreview) {
                root.ArkaGraphShakePreview.resetTime();
            }
        }

        pad.addEventListener('mousedown', function (e) {
            isDragging = true;
            onMove(e);
        });
        pad.addEventListener('touchstart', function (e) {
            isDragging = true;
            onMove(e);
        }, { passive: true });

        window.addEventListener('mousemove', onMove);
        window.addEventListener('touchmove', onMove, { passive: true });
        window.addEventListener('mouseup', function () { isDragging = false; });
        window.addEventListener('touchend', function () { isDragging = false; });
    }

    function getEndOfRowElement(container, clickedElement) {
        const cards = Array.from(container.querySelectorAll('.shake-preset-card'));
        const clickedIdx = cards.indexOf(clickedElement);
        if (clickedIdx === -1) return clickedElement;

        const clickedTop = clickedElement.offsetTop;
        let lastInRow = clickedElement;
        for (let i = clickedIdx; i < cards.length; i++) {
            if (Math.abs(cards[i].offsetTop - clickedTop) <= 6) {
                lastInRow = cards[i];
            } else {
                break;
            }
        }
        return lastInRow;
    }

    function renderPresetCards(filterCategory, filterQuery) {
        const grid = document.getElementById('shake-presets-grid');
        if (!grid) return;

        const presetsApi = root.ArkaGraphShakePresets;
        const presets = presetsApi ? presetsApi.getAll() : [];
        const state = getShakeState();
        const rawFilter = String(filterCategory || 'ALL');
        const isCustomShakeCat = rawFilter.indexOf('custom:') === 0;
        const customShakeCatName = isCustomShakeCat ? rawFilter.slice(7) : '';
        const cat = isCustomShakeCat ? rawFilter : rawFilter.toUpperCase();
        const query = (filterQuery || '').toLowerCase().trim();
        const customCatsApi = root.AG && root.AG.customCats ? root.AG.customCats : null;

        const tweakCard = document.getElementById('shake-preset-tweak-card');
        const shakePane = document.getElementById('shake-pane-presets');
        if (tweakCard && grid && tweakCard.parentElement === grid) {
            if (shakePane) {
                shakePane.appendChild(tweakCard);
            }
        }
        if (tweakCard && !state.selectedPresetId) {
            tweakCard.classList.add('hidden');
        }

        const filtered = presets.filter(function (p) {
            if (isCustomShakeCat) {
                if (!customCatsApi || !customCatsApi.hasItem('shake', customShakeCatName, p.id)) return false;
            } else if (cat === 'FAV') {
                if (!presetsApi || !presetsApi.isFavorite(p.id)) return false;
            } else if (cat !== 'ALL' && p.category.toUpperCase() !== cat) {
                return false;
            }
            if (query) {
                const nameMatch = p.name.toLowerCase().indexOf(query) !== -1;
                const chipMatch = (p.chips || []).some(function (c) { return c.toLowerCase().indexOf(query) !== -1; });
                const idMatch = (p.id || '').toLowerCase().indexOf(query) !== -1;
                if (!nameMatch && !chipMatch && !idMatch) return false;
            }
            return true;
        });

        const agSync = getAG();
        if (filtered.length === 0) {
            if (tweakCard) tweakCard.classList.add('hidden');
            grid.innerHTML = '';
            if (isCustomShakeCat && customCatsApi) {
                grid.appendChild(customCatsApi.buildCustomFilterBanner(
                    'shake',
                    customShakeCatName,
                    function () {
                        return presets.map(function (p) { return { id: p.id, name: p.name, meta: p.category }; });
                    },
                    function () { renderPresetCards(rawFilter, filterQuery); },
                    function () {
                        document.querySelectorAll('.shake-cat-btn').forEach(function (b) {
                            b.classList.toggle('active', b.dataset.shakeCat === 'ALL');
                        });
                        renderPresetCards('ALL', filterQuery);
                    }
                ));
            }
            const emptyTitle = cat === 'FAV'
                ? 'No favorites yet'
                : (isCustomShakeCat ? 'Empty category' : (cat === 'CUSTOM' ? 'No custom presets yet' : 'No matching presets'));
            const emptyDesc = cat === 'FAV'
                ? 'Click \u2605 on any preset to save it here.'
                : (isCustomShakeCat
                    ? 'Click + Add Items above or right-click any item to add it here.'
                    : (cat === 'CUSTOM' ? 'Adjust parameters and click + Save to store a custom preset.' : 'Try another keyword or clear active filters.'));
            const emptyIcon = cat === 'FAV' ? 'star' : ((isCustomShakeCat || cat === 'CUSTOM') ? 'folder' : 'search');
            if (agSync && typeof agSync.createEmptyState === 'function') {
                grid.appendChild(agSync.createEmptyState({
                    icon: emptyIcon,
                    title: emptyTitle,
                    description: emptyDesc
                }));
            } else {
                const emptyDiv = document.createElement('div');
                emptyDiv.className = 'ag-empty-state shake-presets-empty';
                emptyDiv.innerHTML = '<div class="ag-empty-title">' + emptyTitle + '</div><div class="ag-empty-desc">' + emptyDesc + '</div>';
                grid.appendChild(emptyDiv);
            }
            if (agSync && typeof agSync.syncCategoryLayoutCounts === 'function') agSync.syncCategoryLayoutCounts();
            return;
        }

        // Sort favorites first, then user presets first, then alphabetical
        filtered.sort(function (left, right) {
            const favLeft = presetsApi ? presetsApi.isFavorite(left.id) : false;
            const favRight = presetsApi ? presetsApi.isFavorite(right.id) : false;
            if (favLeft !== favRight) {
                return favLeft ? -1 : 1;
            }
            if (!!left.isUser !== !!right.isUser) {
                return left.isUser ? -1 : 1;
            }
            return left.name.localeCompare(right.name);
        });

        grid.innerHTML = filtered.map(function (p) {
            const isFav = presetsApi ? presetsApi.isFavorite(p.id) : false;
            const chipsHtml = (p.chips || []).map(function (c) {
                return '<span class="shake-preset-chip">' + c + '</span>';
            }).join('');
            const isActive = (state.selectedPresetId === p.id) ? ' active' : '';
            const isFavClass = isFav ? ' favorite' : '';

            const favButtonHtml = '<button type="button" class="shake-card-fav' + (isFav ? ' is-fav' : '') + '" data-fav-id="' + p.id + '" title="' + (isFav ? 'Unfavorite preset' : 'Favorite preset') + '">' +
                '<svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor" aria-hidden="true"><path d="M12 3.5l2.7 5.46 6.03.88-4.36 4.25 1.03 6.01L12 17.27 6.6 20.1l1.03-6.01-4.36-4.25 6.03-.88z"/></svg>' +
                '</button>';

            const delButtonHtml = p.isUser
                ? '<button type="button" class="shake-card-del" data-del-id="' + p.id + '" title="Delete custom preset">' +
                  '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M7 7l1 13h8l1-13"/><path d="M10 11v5"/><path d="M14 11v5"/></svg>' +
                  '</button>'
                : '';

            const catBadgeHtml = '<span class="shake-card-cat">' + (p.isUser ? 'USR' : p.category) + '</span>';

            return [
                '<div class="shake-preset-card' + isActive + isFavClass + '" data-preset-id="' + p.id + '">',
                '    <div class="shake-card-top">',
                '        <span class="shake-card-name">' + p.name + '</span>',
                '        <div class="shake-card-actions">',
                '            ' + catBadgeHtml,
                '            ' + favButtonHtml,
                '            ' + delButtonHtml,
                '        </div>',
                '    </div>',
                '    <div class="shake-card-chips">' + chipsHtml + '</div>',
                '</div>'
            ].join('');
        }).join('');

        if (isCustomShakeCat && customCatsApi) {
            grid.insertBefore(customCatsApi.buildCustomFilterBanner(
                'shake',
                customShakeCatName,
                function () {
                    return presets.map(function (p) { return { id: p.id, name: p.name, meta: p.category }; });
                },
                function () { renderPresetCards(rawFilter, filterQuery); },
                function () {
                    document.querySelectorAll('.shake-cat-btn').forEach(function (b) {
                        b.classList.toggle('active', b.dataset.shakeCat === 'ALL');
                    });
                    renderPresetCards('ALL', filterQuery);
                }
            ), grid.firstChild);
        }

        if (agSync && typeof agSync.syncCategoryLayoutCounts === 'function') {
            agSync.syncCategoryLayoutCounts();
        }

        // Wire Favorite Buttons
        grid.querySelectorAll('.shake-card-fav').forEach(function (favBtn) {
            favBtn.addEventListener('click', function (e) {
                e.stopPropagation();
                e.preventDefault();
                const id = favBtn.dataset.favId;
                if (!presetsApi) return;
                const nowFav = presetsApi.toggleFavorite(id);
                const ag = getAG();
                if (ag && ag.setStatus) {
                    ag.setStatus(nowFav ? 'FAVORITE SAVED ✓' : 'FAVORITE REMOVED', nowFav ? 'ok' : '');
                }
                const activeCatBtn = document.querySelector('.shake-cat-btn.active');
                const cat = activeCatBtn ? activeCatBtn.dataset.shakeCat : 'ALL';
                const searchInput = document.getElementById('shake-preset-search');
                renderPresetCards(cat, searchInput ? searchInput.value : '');
            });
        });

        // Wire Delete Buttons with Modal Confirmation (matching Graph preset dialog)
        grid.querySelectorAll('.shake-card-del').forEach(function (delBtn) {
            delBtn.addEventListener('click', function (e) {
                e.stopPropagation();
                e.preventDefault();
                const id = delBtn.dataset.delId;
                if (!presetsApi) return;
                const preset = presetsApi.getById(id);
                const presetName = preset ? preset.name : 'this preset';
                const ag = getAG();
                const dialog = (ag && ag.presetDialog) || (root.AG && root.AG.presetDialog);

                function performDelete() {
                    if (presetsApi.deleteUserPreset(id)) {
                        if (state.selectedPresetId === id) {
                            state.selectedPresetId = null;
                        }
                        const activeCatBtn = document.querySelector('.shake-cat-btn.active');
                        const cat = activeCatBtn ? activeCatBtn.dataset.shakeCat : 'ALL';
                        const searchInput = document.getElementById('shake-preset-search');
                        renderPresetCards(cat, searchInput ? searchInput.value : '');
                        if (ag && ag.setStatus) ag.setStatus('PRESET DELETED ✓', 'ok');
                    }
                }

                if (dialog && typeof dialog.openConfirm === 'function') {
                    dialog.openConfirm({
                        title: 'Delete Preset',
                        description: 'Remove "' + presetName + '" from your library?',
                        confirmLabel: 'Delete',
                        tone: 'danger',
                        onConfirm: function (_, api) {
                            performDelete();
                            api.close();
                        }
                    });
                } else {
                    performDelete();
                }
            });
        });

        // Wire Card Click
        grid.querySelectorAll('.shake-preset-card').forEach(function (card) {
            card.addEventListener('click', function () {
                const id = card.dataset.presetId;
                const tweakCard = document.getElementById('shake-preset-tweak-card');

                // If already active -> Toggle off and close tuning deck!
                if (state.selectedPresetId === id) {
                    state.selectedPresetId = null;
                    card.classList.remove('active');
                    if (tweakCard) tweakCard.classList.add('hidden');
                    return;
                }

                const found = presetsApi ? presetsApi.getById(id) : null;
                if (found) {
                    state.selectedPresetId = id;
                    state.turbulentBoil = false;
                    state.boilAmount = 15;
                    state.boilSize = 20;
                    state.boilSeed = 1;
                    state.holdFps = 0;
                    Object.assign(state, JSON.parse(JSON.stringify(found.params)));
                    grid.querySelectorAll('.shake-preset-card').forEach(function (c) {
                        c.classList.toggle('active', c.dataset.presetId === id);
                    });
                    syncInputsFromState();
                    if (tweakCard) {
                        const lastInRow = getEndOfRowElement(grid, card);
                        if (lastInRow && lastInRow.after) {
                            lastInRow.after(tweakCard);
                        }
                        tweakCard.classList.remove('hidden');
                        try {
                            tweakCard.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
                        } catch (scrollErr) {}
                    }
                    if (root.ArkaGraphShakePreview) root.ArkaGraphShakePreview.triggerHit();
                    const ag = getAG();
                    if (ag && ag.setStatus) ag.setStatus('LOADED: ' + found.name + ' ✓', 'ok');
                }
            });

            card.addEventListener('contextmenu', function (e) {
                if (customCatsApi) {
                    customCatsApi.openCardContextMenu(e, 'shake', card.dataset.presetId, null, ['IMPACT', 'CAMERA', 'GLITCH', 'AMV', 'CUSTOM'], function () {
                        renderPresetCards(rawFilter, filterQuery);
                    });
                }
            });
        });

        // Restore tweakCard position if preset was previously selected and is visible
        if (tweakCard && state.selectedPresetId) {
            const activeCard = grid.querySelector('.shake-preset-card[data-preset-id="' + state.selectedPresetId + '"]');
            if (activeCard) {
                const lastInRow = getEndOfRowElement(grid, activeCard);
                if (lastInRow && lastInRow.after) {
                    lastInRow.after(tweakCard);
                }
                tweakCard.classList.remove('hidden');
            } else {
                tweakCard.classList.add('hidden');
                state.selectedPresetId = null;
            }
        }

        const shakeCountEl = document.getElementById('shake-count-badge');
        if (shakeCountEl) shakeCountEl.textContent = String(filtered.length);

        const ag = getAG();
        if (ag && typeof ag.observeGridCards === 'function') {
            ag.observeGridCards(grid, '.shake-preset-card');
        }
    }

    function bindEvents() {
        const state = getShakeState();

        // Sub-tabs (PRESETS | CUSTOM)
        document.querySelectorAll('.shake-sub-tab').forEach(function (tab) {
            tab.addEventListener('click', function () {
                state.subTab = tab.dataset.subtab;
                syncInputsFromState();
            });
        });

        // Custom Sub-nav (MOTION | TIMING)
        document.querySelectorAll('#shake-custom-nav .seg-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                state.customSub = btn.dataset.customView;
                syncInputsFromState();
            });
        });

        // Reset Button
        const resetBtn = document.getElementById('shake-btn-reset');
        if (resetBtn) {
            resetBtn.addEventListener('click', function () {
                const defaults = root.ArkaGraphShakeDefaults ? root.ArkaGraphShakeDefaults.clone() : {};
                const curSub = state.subTab;
                const curCustomSub = state.customSub;
                const curSkin = state.previewSkin;
                Object.assign(state, defaults);
                state.subTab = curSub;
                state.customSub = curCustomSub;
                state.previewSkin = curSkin;
                state.selectedPresetId = null;
                document.querySelectorAll('.shake-preset-card').forEach(function (c) {
                    c.classList.remove('active');
                });
                syncInputsFromState();
                if (root.ArkaGraphShakePreview) root.ArkaGraphShakePreview.triggerHit();
                const ag = getAG();
                if (ag && ag.setStatus) ag.setStatus('RESET TO DEFAULTS ✓', 'ok');
            });
        }

        // Skin chips
        document.querySelectorAll('.shake-skin-chip').forEach(function (chip) {
            chip.addEventListener('click', function () {
                state.previewSkin = chip.dataset.skin;
                syncInputsFromState();
            });
        });

        // Shake Type
        document.querySelectorAll('#shake-type-ctrl .seg-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                state.type = btn.dataset.shakeType;
                syncInputsFromState();
            });
        });

        document.querySelectorAll('#shake-target-ctrl .seg-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                state.target = btn.dataset.shakeTarget || 'layer';
                syncInputsFromState();
            });
        });

        // Envelope Mode
        document.querySelectorAll('#shake-env-ctrl .seg-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                state.envelopeMode = btn.dataset.envMode;
                if (state.envelopeMode === 'constant') {
                    state.trigger = 'layer';
                } else {
                    state.trigger = 'markers';
                }
                syncInputsFromState();
                if (root.ArkaGraphShakePreview) root.ArkaGraphShakePreview.resetTime();
            });
        });

        // Direction Chips
        document.querySelectorAll('.shake-dir-chip').forEach(function (chip) {
            chip.addEventListener('click', function () {
                state.direction = chip.dataset.dir;
                syncInputsFromState();
            });
        });

        // Link X/Y
        const linkBtn = document.getElementById('shake-link-xy');
        if (linkBtn) {
            linkBtn.addEventListener('click', function () {
                state.linkXY = !state.linkXY;
                syncInputsFromState();
            });
        }

        // Sliders
        const sliderMap = [
            { id: 'shake-param-octaves',        key: 'octaves',        isFloat: false },
            { id: 'shake-param-frequency',      key: 'frequency',      isFloat: true },
            { id: 'shake-param-speed',          key: 'speed',          isFloat: true },
            { id: 'shake-param-pos-x',          key: 'posX',           isFloat: false, isPos: true },
            { id: 'shake-param-pos-y',          key: 'posY',           isFloat: false, isPos: true },
            { id: 'shake-param-pos-z',          key: 'posZ',           isFloat: false },
            { id: 'shake-param-angle',          key: 'angle',          isFloat: false },
            { id: 'shake-param-rot-z',          key: 'rotZ',           isFloat: true },
            { id: 'shake-param-rot-x',          key: 'rotX',           isFloat: true },
            { id: 'shake-param-rot-y',          key: 'rotY',           isFloat: true },
            { id: 'shake-param-scale-amount',   key: 'scaleAmount',    isFloat: false },
            { id: 'shake-param-scale-x',        key: 'scaleX',         isFloat: false },
            { id: 'shake-param-scale-y',        key: 'scaleY',         isFloat: false },
            { id: 'shake-param-skew-amount',    key: 'skewAmount',     isFloat: true },
            { id: 'shake-param-skew-axis',      key: 'skewAxis',       isFloat: false },
            { id: 'shake-param-opacity',        key: 'opacityFlicker', isFloat: false },
            { id: 'shake-param-attack',         key: 'attack',         isFloat: true },
            { id: 'shake-param-hold',           key: 'hold',           isFloat: true },
            { id: 'shake-param-decay',          key: 'decay',          isFloat: true },
            { id: 'shake-param-master-intensity', key: 'masterIntensity', isFloat: false },
            { id: 'shake-param-phase-spread',   key: 'phaseSpread',   isFloat: true },
            { id: 'shake-param-overscale',      key: 'overscalePct',   isFloat: false }
        ];

        sliderMap.forEach(function (item) {
            const el = document.getElementById(item.id);
            if (!el) return;
            el.addEventListener('input', function () {
                const val = item.isFloat ? parseFloat(el.value) : parseInt(el.value, 10);
                state[item.key] = val;

                // If linkXY is active and dragging X or Y
                if (state.linkXY && item.isPos) {
                    if (item.key === 'posX') state.posY = val;
                    else if (item.key === 'posY') state.posX = val;
                }

                syncInputsFromState();

                if (state.envelopeMode === 'impact' && root.ArkaGraphShakePreview) {
                    root.ArkaGraphShakePreview.resetTime();
                }
            });
        });

        // Seed & Randomize Dice
        const seedInput = document.getElementById('shake-seed-input');
        if (seedInput) {
            seedInput.addEventListener('change', function () {
                state.seed = parseInt(seedInput.value, 10) || 12345;
                syncInputsFromState();
            });
        }
        const diceBtn = document.getElementById('shake-dice-btn');
        if (diceBtn) {
            diceBtn.addEventListener('click', function () {
                state.seed = Math.floor(Math.random() * 90000) + 10000;
                syncInputsFromState();
                if (root.ArkaGraphShakePreview) root.ArkaGraphShakePreview.triggerHit();
            });
        }

        // Preview transport controls
        const playBtn = document.getElementById('shake-pv-play');
        if (playBtn) {
            playBtn.addEventListener('click', function () {
                if (root.ArkaGraphShakePreview) {
                    const isPlay = root.ArkaGraphShakePreview.togglePlay();
                    playBtn.title = isPlay ? 'Pause preview' : 'Play preview';
                    playBtn.setAttribute('aria-label', playBtn.title);
                    playBtn.classList.toggle('is-paused', !isPlay);
                    playBtn.innerHTML = isPlay
                        ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>'
                        : '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
                }
            });
        }
        const hitBtn = document.getElementById('shake-pv-hit');
        if (hitBtn) {
            hitBtn.addEventListener('click', function () {
                if (root.ArkaGraphShakePreview) root.ArkaGraphShakePreview.triggerHit();
            });
        }

        // Quick Tweaks Bar Listeners
        const tweakPower = document.getElementById('shake-tweak-power');
        if (tweakPower) {
            tweakPower.addEventListener('input', function (e) {
                const val = parseInt(e.target.value, 10);
                state.masterIntensity = val;
                const span = document.getElementById('shake-tweak-power-val');
                if (span) span.textContent = val + '%';
                const mainMaster = document.getElementById('shake-param-master-intensity');
                const mainMasterVal = document.getElementById('shake-param-master-intensity-val');
                if (mainMaster) mainMaster.value = val;
                if (mainMasterVal) mainMasterVal.textContent = val + '%';
                if (root.ArkaGraphShakePreview) root.ArkaGraphShakePreview.triggerHit();
            });
        }

        const tweakSpeed = document.getElementById('shake-tweak-speed');
        if (tweakSpeed) {
            tweakSpeed.addEventListener('input', function (e) {
                const val = parseFloat(e.target.value);
                state.speed = val;
                const span = document.getElementById('shake-tweak-speed-val');
                if (span) span.textContent = val.toFixed(1) + 'x';
                const mainSpeed = document.getElementById('shake-param-speed');
                const mainSpeedVal = document.getElementById('shake-param-speed-val');
                if (mainSpeed) mainSpeed.value = val;
                if (mainSpeedVal) mainSpeedVal.textContent = val.toFixed(1);
                if (root.ArkaGraphShakePreview) root.ArkaGraphShakePreview.triggerHit();
            });
        }

        const tweakFreq = document.getElementById('shake-tweak-freq');
        if (tweakFreq) {
            tweakFreq.addEventListener('input', function (e) {
                const val = parseFloat(e.target.value);
                state.frequency = val;
                const span = document.getElementById('shake-tweak-freq-val');
                if (span) span.textContent = val.toFixed(1);
                const mainFreq = document.getElementById('shake-param-frequency');
                const mainFreqVal = document.getElementById('shake-param-frequency-val');
                if (mainFreq) mainFreq.value = val;
                if (mainFreqVal) mainFreqVal.textContent = val.toFixed(1);
                if (root.ArkaGraphShakePreview) root.ArkaGraphShakePreview.triggerHit();
            });
        }

        const tweakDecay = document.getElementById('shake-tweak-decay');
        if (tweakDecay) {
            tweakDecay.addEventListener('input', function (e) {
                const val = parseFloat(e.target.value);
                state.decay = val;
                const span = document.getElementById('shake-tweak-decay-val');
                if (span) span.textContent = val.toFixed(2) + 's';
                const mainDecay = document.getElementById('shake-param-decay');
                const mainDecayVal = document.getElementById('shake-param-decay-val');
                if (mainDecay) mainDecay.value = val;
                if (mainDecayVal) mainDecayVal.textContent = val.toFixed(2);
                if (root.ArkaGraphShakePreview) root.ArkaGraphShakePreview.triggerHit();
            });
        }

        const tweakBtnReset = document.getElementById('shake-btn-tweak-reset');
        if (tweakBtnReset) {
            tweakBtnReset.addEventListener('click', function () {
                const presetsApi = root.ArkaGraphShakePresets;
                if (state.selectedPresetId && presetsApi) {
                    const found = presetsApi.getById(state.selectedPresetId);
                    if (found) {
                        state.turbulentBoil = false;
                        state.boilAmount = 15;
                        state.boilSize = 20;
                        state.holdFps = 0;
                        Object.assign(state, JSON.parse(JSON.stringify(found.params)));
                        state.masterIntensity = 100;
                        syncInputsFromState();
                        if (root.ArkaGraphShakePreview) root.ArkaGraphShakePreview.triggerHit();
                        const ag = getAG();
                        if (ag && ag.setStatus) ag.setStatus('RESET PRESET TO AUTHOR VALUES ✓', 'ok');
                    }
                }
            });
        }

        const tweakBtnCustom = document.getElementById('shake-btn-tweak-custom');
        if (tweakBtnCustom) {
            tweakBtnCustom.addEventListener('click', function () {
                state.subTab = 'custom';
                syncInputsFromState();
            });
        }

        // Preset Categories
        document.querySelectorAll('.shake-cat-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                document.querySelectorAll('.shake-cat-btn').forEach(function (b) { b.classList.remove('active'); });
                btn.classList.add('active');
                renderPresetCards(btn.dataset.shakeCat, document.getElementById('shake-preset-search') ? document.getElementById('shake-preset-search').value : '');
            });
        });

        const searchInput = document.getElementById('shake-preset-search');
        const searchClear = document.getElementById('shake-search-clear');
        if (searchInput) {
            const ag = getAG();
            const runShakeSearch = function (val) {
                const activeCatBtn = document.querySelector('.shake-cat-btn.active');
                const cat = activeCatBtn ? activeCatBtn.dataset.shakeCat : 'ALL';
                renderPresetCards(cat, val);
            };
            if (ag && typeof ag.bindFilterSearch === 'function') {
                ag.bindFilterSearch(searchInput, searchClear, runShakeSearch);
            } else {
                searchInput.addEventListener('input', function () {
                    runShakeSearch(searchInput.value);
                });
            }
        }

        // Save Current Parameters as Custom Preset (Consistent with Graph Preset modal)
        const savePresetBtn = document.getElementById('shake-btn-save-preset');
        if (savePresetBtn) {
            savePresetBtn.addEventListener('click', function () {
                const ag = getAG();
                const dialog = (ag && ag.presetDialog) || (root.AG && root.AG.presetDialog);
                const state = getShakeState();
                const presetsApi = root.ArkaGraphShakePresets;
                if (!presetsApi) return;

                const userPresets = presetsApi.getUserPresets();
                const defaultPresets = presetsApi.DEFAULTS;
                const suggestedName = 'Custom Shake ' + (userPresets.length + 1);

                function doSave(name, overwriteId) {
                    const newPreset = {
                        id: overwriteId || ('shake-user-' + Date.now()),
                        name: name.trim(),
                        category: 'CUSTOM',
                        chips: ['CUSTOM', (state.envelopeMode || 'CONSTANT').toUpperCase()],
                        isUser: true,
                        params: JSON.parse(JSON.stringify(state))
                    };
                    presetsApi.saveUserPreset(newPreset);
                    state.selectedPresetId = newPreset.id;
                    document.querySelectorAll('.shake-cat-btn').forEach(function (b) {
                        b.classList.toggle('active', b.dataset.shakeCat === 'CUSTOM');
                    });
                    const sInput = document.getElementById('shake-preset-search');
                    if (sInput) sInput.value = '';
                    renderPresetCards('CUSTOM', '');
                    if (ag && ag.setStatus) ag.setStatus('CUSTOM PRESET SAVED ✓', 'ok');
                }

                if (dialog && typeof dialog.openInput === 'function') {
                    dialog.openInput({
                        title: 'Save Shake Preset',
                        description: 'Store current shake settings in your custom library.',
                        initialValue: suggestedName,
                        confirmLabel: 'Save',
                        onConfirm: function (name, api) {
                            const trimmed = (name || '').trim();
                            if (!trimmed) {
                                api.setMessage('Preset name cannot be empty.', 'err');
                                return;
                            }

                            // Check built-in preset collision
                            const builtInHit = defaultPresets.find(function (p) {
                                return p.name.toLowerCase() === trimmed.toLowerCase();
                            });
                            if (builtInHit) {
                                const copyName = trimmed + ' Copy';
                                api.setMessage('A built-in preset with this name already exists.', 'warn');
                                api.showConflict({
                                    title: 'Name Conflict',
                                    message: 'Built-in presets cannot be replaced.',
                                    actions: [
                                        {
                                            label: 'Save Copy',
                                            tone: 'accent',
                                            onClick: function () {
                                                doSave(copyName);
                                                api.close();
                                            }
                                        },
                                        {
                                            label: 'Edit Name',
                                            tone: 'ghost',
                                            onClick: function () {
                                                api.setValue(copyName);
                                                api.clearConflict();
                                                api.setMessage('Adjusted name to save a copy.', 'ok');
                                                api.focusInput();
                                            }
                                        }
                                    ]
                                });
                                return;
                            }

                            // Check existing user preset collision
                            const userHit = userPresets.find(function (p) {
                                return p.name.toLowerCase() === trimmed.toLowerCase();
                            });
                            if (userHit) {
                                const copyName = trimmed + ' Copy';
                                api.setMessage('A custom preset with this name already exists.', 'warn');
                                api.showConflict({
                                    title: 'Preset Exists',
                                    message: 'Do you want to overwrite your existing preset or save a copy?',
                                    actions: [
                                        {
                                            label: 'Overwrite',
                                            tone: 'danger',
                                            onClick: function () {
                                                doSave(trimmed, userHit.id);
                                                api.close();
                                            }
                                        },
                                        {
                                            label: 'Save Copy',
                                            tone: 'accent',
                                            onClick: function () {
                                                doSave(copyName);
                                                api.close();
                                            }
                                        },
                                        {
                                            label: 'Edit Name',
                                            tone: 'ghost',
                                            onClick: function () {
                                                api.setValue(copyName);
                                                api.clearConflict();
                                                api.setMessage('Adjusted name to save a copy.', 'ok');
                                                api.focusInput();
                                            }
                                        }
                                    ]
                                });
                                return;
                            }

                            // Direct save
                            doSave(trimmed);
                            api.close();
                        }
                    });
                } else {
                    const fallbackName = prompt('Enter a name for your custom Shake preset:', suggestedName);
                    if (fallbackName && fallbackName.trim()) {
                        doSave(fallbackName.trim());
                    }
                }
            });
        }

        bindXYPad();
        renderPresetCards('ALL', '');

        window.addEventListener('resize', function () {
            if (!state.selectedPresetId) return;
            const tweakCard = document.getElementById('shake-preset-tweak-card');
            if (!tweakCard || tweakCard.classList.contains('hidden')) return;
            const grid = document.getElementById('shake-presets-grid');
            if (!grid) return;
            const activeCard = grid.querySelector('.shake-preset-card[data-preset-id="' + state.selectedPresetId + '"]');
            if (activeCard) {
                const lastInRow = getEndOfRowElement(grid, activeCard);
                if (lastInRow && lastInRow.after) {
                    lastInRow.after(tweakCard);
                }
            }
        });
    }

    function init() {
        syncInputsFromState();
        bindEvents();
        const ag = getAG();
        if (ag && ag.state && ag.state.activeView === 'shake' && root.ArkaGraphShakePreview) {
            root.ArkaGraphShakePreview.start();
        }
    }

    const shakeUiApi = {
        init: init,
        syncInputsFromState: syncInputsFromState,
        renderPresetCards: renderPresetCards
    };

    root.ArkaGraphShakeUi = shakeUiApi;
    const ag = getAG();
    if (ag) {
        ag.shakeUi = shakeUiApi;
    }
})(window);
