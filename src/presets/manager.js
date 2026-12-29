(function (root) {
    'use strict';

    const storage = root.ArkaGraphPresetStorage;

    function clone(value) {
        return JSON.parse(JSON.stringify(value));
    }

    function createId(prefix) {
        return prefix + '-' + Date.now() + '-' + Math.floor(Math.random() * 10000);
    }

    root.ArkaGraphPresetManager = function createPresetManager(options) {
        const engine = options.engine;
        const dialog = options.dialog;
        const builtInPresets = engine.PRESETS.map(function (preset, index) {
            return normalizePreset(preset, true, 'builtin-' + index);
        });

        let currentEngine = options.initialEngine || 'bezier';
        let activePresetId = null;
        let userPresets = storage.loadUserPresets().map(function (preset, index) {
            return normalizePreset(preset, false, 'user-' + index);
        });
        let builtInFavorites = storage.loadBuiltinFavorites();

        function normalizePreset(preset, builtIn, fallbackId) {
            const defaults = clone(engine.get(preset.engine).defaults);
            const mergedParams = preset.params ? Object.assign(defaults, clone(preset.params)) : defaults;
            return {
                id: preset.id || fallbackId || createId(builtIn ? 'builtin' : 'user'),
                label: String(preset.label || 'Preset').trim(),
                engine: preset.engine,
                params: mergedParams,
                builtIn: builtIn,
                favorite: !!preset.favorite
            };
        }

        function persistUserPresets() {
            storage.saveUserPresets(userPresets.map(function (preset) {
                return {
                    id: preset.id,
                    label: preset.label,
                    engine: preset.engine,
                    params: preset.params,
                    favorite: !!preset.favorite
                };
            }));
        }

        function persistBuiltInFavorites() {
            storage.saveBuiltinFavorites(builtInFavorites.slice());
        }

        function isFavorite(preset) {
            return preset.builtIn
                ? builtInFavorites.indexOf(preset.id) !== -1
                : !!preset.favorite;
        }

        function setFavorite(preset, nextValue) {
            if (preset.builtIn) {
                if (nextValue) {
                    if (builtInFavorites.indexOf(preset.id) === -1) {
                        builtInFavorites.push(preset.id);
                    }
                } else {
                    builtInFavorites = builtInFavorites.filter(function (id) {
                        return id !== preset.id;
                    });
                }
                persistBuiltInFavorites();
            } else {
                preset.favorite = nextValue;
                persistUserPresets();
            }
        }

        function getAllPresets() {
            return builtInPresets.concat(userPresets);
        }

        function getVisiblePresets() {
            return getAllPresets()
                .filter(function (preset) {
                    return preset.engine === currentEngine;
                })
                .sort(function (left, right) {
                    if (isFavorite(left) !== isFavorite(right)) {
                        return isFavorite(left) ? -1 : 1;
                    }
                    if (left.builtIn !== right.builtIn) {
                        return left.builtIn ? -1 : 1;
                    }
                    return left.label.localeCompare(right.label);
                });
        }

        function getPresetById(id) {
            return getAllPresets().find(function (preset) {
                return preset.id === id;
            }) || null;
        }

        function findByName(name, engineKey) {
            const lowered = name.trim().toLowerCase();
            return getAllPresets().find(function (preset) {
                return preset.engine === engineKey && preset.label.trim().toLowerCase() === lowered;
            }) || null;
        }

        function makeUniqueName(baseName, engineKey) {
            let index = 2;
            let candidate = baseName;
            while (findByName(candidate, engineKey)) {
                candidate = baseName + ' ' + String(index).padStart(2, '0');
                index++;
            }
            return candidate;
        }

        function makeSuggestedName(engineKey) {
            return makeUniqueName(engineKey.toUpperCase(), engineKey);
        }

        function getPreviewSamples(preset) {
            if (preset.engine === 'bezier' && preset.params.mode === 'speed') {
                return engine.get('bezier').speedSample(60, preset.params);
            }
            return engine.sample(preset.engine, preset.params, 60);
        }

        function computeCurveSvgData(preset) {
            const samples = getPreviewSamples(preset);
            const isSpeed = preset.engine === 'bezier' && preset.params.mode === 'speed';
            const stepped = !isSpeed && preset.engine === 'steps';
            if (!samples.length) {
                return { strokePath: '', areaPath: '', yZero: 61.5, yOne: 6, hasOvershoot: false, isSpeed: isSpeed, minY: 0, maxY: 1, lo: -0.12, hi: 1.12 };
            }
            const ys = samples.map(function (s) { return s.v; });
            const rawMin = Math.min.apply(null, ys);
            const rawMax = Math.max.apply(null, ys);
            const minY = Math.min(0, rawMin);
            const maxY = isSpeed ? Math.max(0.01, rawMax) : Math.max(1, rawMax);
            const span = Math.max(0.001, maxY - minY);
            const pad = span * 0.12;
            const lo = minY - pad;
            const hi = maxY + pad;
            const viewW = 120;
            const viewH = 67.5;
            const padX = 6;
            const padY = 6;
            const plotW = viewW - padX * 2;
            const plotH = viewH - padY * 2;
            const mapX = function (t) { return padX + t * plotW; };
            const mapY = function (v) { return padY + (1 - (v - lo) / (hi - lo)) * plotH; };

            const pts = samples.map(function (s) {
                return { x: mapX(s.t), y: mapY(s.v) };
            });

            const strokeParts = ['M' + pts[0].x.toFixed(1) + ' ' + pts[0].y.toFixed(1)];
            for (let i = 1; i < pts.length; i++) {
                if (stepped) {
                    strokeParts.push('L' + pts[i].x.toFixed(1) + ' ' + pts[i - 1].y.toFixed(1));
                }
                strokeParts.push('L' + pts[i].x.toFixed(1) + ' ' + pts[i].y.toFixed(1));
            }
            const strokePath = strokeParts.join(' ');
            const zeroY = mapY(0).toFixed(1);
            const firstX = pts[0].x.toFixed(1);
            const lastX = pts[pts.length - 1].x.toFixed(1);
            const areaPath = strokePath + ' L' + lastX + ' ' + zeroY + ' L' + firstX + ' ' + zeroY + ' Z';

            return {
                strokePath: strokePath,
                areaPath: areaPath,
                yZero: Number(zeroY),
                yOne: Number(mapY(1).toFixed(1)),
                hasOvershoot: !isSpeed && (rawMax > 1.001 || rawMin < -0.001),
                isSpeed: isSpeed,
                minY: minY,
                maxY: maxY,
                lo: lo,
                hi: hi
            };
        }

        function createCurvePreviewSvg(preset) {
            const data = computeCurveSvgData(preset);
            let guides = '';
            if (data.isSpeed) {
                guides = '<line x1="6" y1="' + data.yZero + '" x2="114" y2="' + data.yZero + '" stroke="var(--grid-line)" stroke-width="1" stroke-dasharray="2 2"/>';
            } else if (data.hasOvershoot) {
                guides =
                    '<line x1="6" y1="' + data.yOne + '" x2="114" y2="' + data.yOne + '" stroke="var(--border2)" stroke-width="1" stroke-dasharray="2 2"/>' +
                    '<line x1="6" y1="' + data.yZero + '" x2="114" y2="' + data.yZero + '" stroke="var(--grid-line)" stroke-width="1" stroke-dasharray="2 2"/>';
            } else {
                guides = '<line x1="6" y1="' + data.yZero + '" x2="114" y2="' + data.yZero + '" stroke="var(--grid-line)" stroke-width="1"/>';
            }

            const wrap = document.createElement('div');
            wrap.className = 'preset-curve-wrap';
            wrap.innerHTML =
                '<svg class="preset-curve-svg" viewBox="0 0 120 67.5" fill="none" preserveAspectRatio="none" aria-hidden="true">' +
                    '<rect x="0" y="0" width="120" height="67.5" fill="var(--preset-preview-bg)"/>' +
                    guides +
                    (data.areaPath ? '<path d="' + data.areaPath + '" fill="var(--graph-fill)" stroke="none"/>' : '') +
                    (data.strokePath ? '<path d="' + data.strokePath + '" fill="none" stroke="var(--graph-line)" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>' : '') +
                '</svg>';
            return wrap;
        }

        function createIcon(type) {
            const span = document.createElement('span');
            span.className = 'preset-icon-svg';

            if (type === 'save') {
                span.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h11l3 3v13H5z"/><path d="M8 4v6h8V4"/><path d="M9 18h6"/></svg>';
            } else if (type === 'star') {
                span.innerHTML = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5l2.7 5.46 6.03.88-4.36 4.25 1.03 6.01L12 17.27 6.6 20.1l1.03-6.01-4.36-4.25 6.03-.88z"/></svg>';
            } else if (type === 'trash') {
                span.innerHTML = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M7 7l1 13h8l1-13"/><path d="M10 11v5"/><path d="M14 11v5"/></svg>';
            } else if (type === 'close') {
                span.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12"/><path d="M18 6L6 18"/></svg>';
            }

            return span;
        }

        function markActive(id) {
            activePresetId = id;
            render();
        }

        function clearActivePreset() {
            if (activePresetId !== null) {
                activePresetId = null;
                render();
            }
        }

        function saveNewPreset(name, snapshot) {
            const preset = normalizePreset({
                id: createId('user'),
                label: name,
                engine: snapshot.engine,
                params: snapshot.params,
                favorite: false
            }, false);

            userPresets.push(preset);
            persistUserPresets();
            currentEngine = preset.engine;
            options.setStatus('PRESET SAVED ✓', 'ok');
            markActive(preset.id);
        }

        function replacePreset(targetPreset, snapshot, name) {
            targetPreset.label = name;
            targetPreset.engine = snapshot.engine;
            targetPreset.params = clone(snapshot.params);
            persistUserPresets();
            currentEngine = targetPreset.engine;
            options.setStatus('PRESET REPLACED ✓', 'ok');
            markActive(targetPreset.id);
        }

        function promptSave() {
            const snapshot = options.getCurrentSnapshot();

            dialog.openInput({
                title: 'Save Preset',
                description: 'Store the current graph in your library.',
                initialValue: makeSuggestedName(snapshot.engine),
                confirmLabel: 'Save',
                onConfirm: function (name, api) {
                    if (!name) {
                        api.setMessage('Preset name is required.', 'err');
                        return;
                    }

                    const existing = findByName(name, snapshot.engine);
                    if (!existing) {
                        saveNewPreset(name, snapshot);
                        api.close();
                        return;
                    }

                    const suggestedCopy = makeUniqueName(name, snapshot.engine);
                    api.setMessage('That preset name already exists.', 'warn');
                    api.showConflict({
                        title: 'Name conflict',
                        message: existing.builtIn
                            ? 'Built-in presets cannot be replaced.'
                            : 'Choose what to do with the existing preset.',
                        actions: existing.builtIn
                            ? [
                                {
                                    label: 'Save Copy',
                                    tone: 'accent',
                                    onClick: function () {
                                        saveNewPreset(suggestedCopy, snapshot);
                                        api.close();
                                    }
                                },
                                {
                                    label: 'Edit Name',
                                    tone: 'ghost',
                                    onClick: function () {
                                        api.setValue(suggestedCopy);
                                        api.clearConflict();
                                        api.setMessage('Adjusted the name so you can save a copy.', 'ok');
                                        api.focusInput();
                                    }
                                }
                            ]
                            : [
                                {
                                    label: 'Replace',
                                    tone: 'danger',
                                    onClick: function () {
                                        replacePreset(existing, snapshot, name);
                                        api.close();
                                    }
                                },
                                {
                                    label: 'Rename Copy',
                                    tone: 'accent',
                                    onClick: function () {
                                        saveNewPreset(suggestedCopy, snapshot);
                                        api.close();
                                    }
                                },
                                {
                                    label: 'Edit Name',
                                    tone: 'ghost',
                                    onClick: function () {
                                        api.setValue(suggestedCopy);
                                        api.clearConflict();
                                        api.setMessage('Adjusted the name so you can review it first.', 'ok');
                                        api.focusInput();
                                    }
                                }
                            ]
                    });
                }
            });
        }

        function promptDelete(preset) {
            dialog.openConfirm({
                title: 'Delete Preset',
                description: 'Remove "' + preset.label + '" from your library?',
                confirmLabel: 'Delete',
                tone: 'danger',
                onConfirm: function (_, api) {
                    userPresets = userPresets.filter(function (item) {
                        return item.id !== preset.id;
                    });
                    persistUserPresets();
                    if (activePresetId === preset.id) {
                        activePresetId = null;
                    }
                    options.setStatus('PRESET DELETED ✓', 'ok');
                    api.close();
                    render();
                }
            });
        }

        function toggleFavorite(preset) {
            setFavorite(preset, !isFavorite(preset));
            options.setStatus(isFavorite(preset) ? 'FAVORITE SAVED ✓' : 'FAVORITE REMOVED', isFavorite(preset) ? 'ok' : '');
            render();
        }

        function applyPreset(preset) {
            currentEngine = preset.engine;
            options.applyPreset({
                id: preset.id,
                label: preset.label,
                engine: preset.engine,
                params: clone(preset.params),
                builtIn: preset.builtIn
            });
            activePresetId = preset.id;
            render();
            if (root.ArkaGraphHistory) {
                root.ArkaGraphHistory.push('Preset: ' + preset.label, 'baseline');
            }
        }

        function createPresetCard(preset) {
            const card = document.createElement('button');
            const previewWrap = createCurvePreviewSvg(preset);
            const meta = document.createElement('div');
            const info = document.createElement('div');
            const title = document.createElement('span');
            const actions = document.createElement('div');
            const favoriteButton = document.createElement('button');

            card.type = 'button';
            card.className = 'preset-card';
            if (activePresetId === preset.id) {
                card.classList.add('active');
            }
            if (preset.builtIn) {
                card.classList.add('builtin');
            } else {
                card.classList.add('user');
            }
            if (isFavorite(preset)) {
                card.classList.add('favorite');
            }

            meta.className = 'preset-card-meta';
            info.className = 'preset-card-info';

            title.className = 'preset-card-label';
            title.textContent = preset.label;
            info.appendChild(title);

            if (!preset.builtIn) {
                const badge = document.createElement('span');
                badge.className = 'preset-card-badge';
                badge.textContent = 'Custom';
                info.appendChild(badge);
            }

            actions.className = 'preset-card-actions';

            favoriteButton.type = 'button';
            favoriteButton.className = 'preset-icon-btn favorite-toggle';
            favoriteButton.title = isFavorite(preset) ? 'Unfavorite preset' : 'Favorite preset';
            favoriteButton.appendChild(createIcon('star'));
            favoriteButton.addEventListener('click', function (event) {
                event.stopPropagation();
                event.preventDefault();
                toggleFavorite(preset);
            });

            actions.appendChild(favoriteButton);

            if (!preset.builtIn) {
                const deleteButton = document.createElement('button');
                deleteButton.type = 'button';
                deleteButton.className = 'preset-icon-btn delete-toggle';
                deleteButton.title = 'Delete preset';
                deleteButton.appendChild(createIcon('trash'));
                deleteButton.addEventListener('click', function (event) {
                    event.stopPropagation();
                    event.preventDefault();
                    promptDelete(preset);
                });
                actions.appendChild(deleteButton);
            }

            meta.appendChild(info);
            meta.appendChild(actions);

            card.appendChild(previewWrap);
            card.appendChild(meta);
            card.addEventListener('mouseenter', function () {
                if (root.AG && root.AG.state) {
                    root.AG.state.hoverPreviewPreset = preset;
                    if (typeof root.AG.draw === 'function') root.AG.draw();
                }
            });
            card.addEventListener('mouseleave', function () {
                if (root.AG && root.AG.state && root.AG.state.hoverPreviewPreset === preset) {
                    root.AG.state.hoverPreviewPreset = null;
                    if (typeof root.AG.draw === 'function') root.AG.draw();
                }
            });
            card.addEventListener('click', function () {
                if (root.AG && root.AG.state) {
                    root.AG.state.hoverPreviewPreset = null;
                }
                applyPreset(preset);
            });

            return card;
        }

        function render() {
            options.grid.innerHTML = '';
            const visible = getVisiblePresets();
            const countEl = document.getElementById('preset-count-badge');
            if (countEl) countEl.textContent = String(visible.length);
            if (!visible.length && root.AG && typeof root.AG.createEmptyState === 'function') {
                options.grid.appendChild(root.AG.createEmptyState({
                    icon: 'sparkles',
                    title: 'No curve presets yet',
                    description: 'Save your current curve using + Save above to add it here.'
                }));
                return;
            }
            visible.forEach(function (preset) {
                options.grid.appendChild(createPresetCard(preset));
            });
        }

        options.saveButton.innerHTML = '';
        options.saveButton.appendChild(createIcon('save'));
        const saveLabel = document.createElement('span');
        saveLabel.className = 'preset-save-label';
        saveLabel.textContent = (root.AG && root.AG.i18n && typeof root.AG.i18n.t === 'function')
            ? root.AG.i18n.t('graph.save')
            : 'Save';
        options.saveButton.appendChild(saveLabel);
        options.closeDialogButton.innerHTML = '';
        options.closeDialogButton.appendChild(createIcon('close'));
        options.saveButton.addEventListener('click', promptSave);

        return {
            setEngine: function (engineKey, config) {
                currentEngine = engineKey;
                if (!(config && config.preserveActive) && activePresetId) {
                    const active = getPresetById(activePresetId);
                    if (!active || active.engine !== engineKey) {
                        activePresetId = null;
                    }
                }
                render();
            },
            computeCurveSvgData: computeCurveSvgData,
            clearActivePreset: clearActivePreset,
            markActive: markActive,
            refresh: render
        };
    };
})(window);
