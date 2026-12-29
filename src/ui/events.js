(function () {
    'use strict';
    const AG = window.AG;

    let currentTextCategory = 'all';
    let currentTextGranularity = 'all';
    let currentEffectCategory = 'all';
    let currentLayoutCategory = 'all';
    let currentTextSearch = '';
    let currentEffectSearch = '';
    let currentLayoutSearch = '';
    const storage = window.ArkaGraphStorageHelper;
    let textFavorites = storage.read(['text', 'favorites'], []);
    let effectFavorites = storage.read(['text', 'effectFavorites'], []);
    let layoutFavorites = storage.read(['text', 'layoutFavorites'], []);
    let directionState = storage.read(['text', 'directions'], {});

    function getDirection(presetId, defaultDir) {
        return directionState[presetId] || defaultDir || 'up';
    }

    function setDirection(presetId, dir) {
        directionState[presetId] = dir;
        storage.write(['text', 'directions'], directionState);
    }

    let directionPicker = null;

    function buildDirectionPicker() {
        if (directionPicker) return;

        directionPicker = document.createElement('div');
        directionPicker.className = 'ag-dir-picker';
        directionPicker.innerHTML =
            '<button class="ag-dir-btn" data-dir="up"    title="From below">↑</button>' +
            '<button class="ag-dir-btn" data-dir="down"  title="From above">↓</button>' +
            '<button class="ag-dir-btn" data-dir="left"  title="From right">←</button>' +
            '<button class="ag-dir-btn" data-dir="right" title="From left">→</button>';

        directionPicker.addEventListener('click', function(e) {
            const btn = e.target.closest('.ag-dir-btn');
            if (!btn) return;
            e.stopPropagation();

            const dir = btn.dataset.dir;
            const presetId = AG.state.selectedTextPresetId;
            if (!presetId) return;

            setDirection(presetId, dir);
            updateDirectionPickerState(presetId);
            updatePreview(presetId, dir);
        });
    }

    function updateDirectionPickerState(presetId) {
        if (!directionPicker) return;
        const preset = window.TEXT_PRESETS && window.TEXT_PRESETS[presetId];
        if (!preset) return;
        const current = getDirection(presetId, preset.defaultDirection);
        directionPicker.querySelectorAll('.ag-dir-btn').forEach(function(btn) {
            btn.classList.toggle('active', btn.dataset.dir === current);
        });
    }

    function attachDirectionPicker(cardEl, presetId) {
        if (!directionPicker) buildDirectionPicker();

        if (directionPicker.parentElement) {
            directionPicker.parentElement.removeChild(directionPicker);
        }

        cardEl.appendChild(directionPicker);
        updateDirectionPickerState(presetId);
    }

    function injectDirectionStyles() {
        if (document.getElementById('ag-dir-styles')) return;
        const style = document.createElement('style');
        style.id = 'ag-dir-styles';
        style.textContent = [
            '.ag-dir-picker {',
            '  display: flex;',
            '  gap: 4px;',
            '  margin-top: 8px;',
            '  padding-top: 8px;',
            '  border-top: 1px solid var(--border2, rgba(255,255,255,0.08));',
            '}',
            '.ag-dir-btn {',
            '  flex: 1;',
            '  height: 26px;',
            '  background: var(--bg1, rgba(255,255,255,0.04));',
            '  border: 1px solid var(--border1, rgba(255,255,255,0.1));',
            '  border-radius: 4px;',
            '  color: var(--text2, #888);',
            '  font-size: 13px;',
            '  line-height: 1;',
            '  cursor: pointer;',
            '  transition: background 0.15s, color 0.15s, border-color 0.15s;',
            '}',
            '.ag-dir-btn:hover {',
            '  background: var(--bg2, rgba(255,255,255,0.08));',
            '  color: var(--text0, #fff);',
            '}',
            '.ag-dir-btn.active {',
            '  background: var(--accent, #5b6cf0);',
            '  border-color: var(--accent, #5b6cf0);',
            '  color: #fff;',
            '}'
        ].join('\n');
        document.head.appendChild(style);
    }

    let typewriterAnimTimer = null;

    function stopTypewriterPreview() {
        if (window.ArkaGraphTextPreview) window.ArkaGraphTextPreview.stop();
        if (typewriterAnimTimer) {
            clearTimeout(typewriterAnimTimer);
            typewriterAnimTimer = null;
        }
    }

    function runTypewriterPreview(container, preset, overrides) {
        stopTypewriterPreview();
        if (document.hidden || AG.state.activeView !== 'text' || AG.state.activeTextSubView !== 'animation') return;

        const letters = ['A', 'R', 'K', 'A'];
        const dur = (overrides.duration !== undefined) ? Number(overrides.duration) : (preset.duration || 1.4);
        const cChar = (overrides.cursorChar !== undefined) ? overrides.cursorChar : (preset.cursorChar !== undefined ? preset.cursorChar : '|');
        const blinkRate = Number(overrides.cursorBlinkRate || preset.cursorBlinkRate || 3.0);
        const colorMode = overrides.cursorColorMode || preset.cursorColorMode || 'inherit';
        const themeAccent = (window.ArkaGraphColorPicker && window.ArkaGraphColorPicker.getThemeAccentHex) ? window.ArkaGraphColorPicker.getThemeAccentHex() : '#00C4A7';
        const customColor = overrides.cursorCustomColor || (preset && preset.cursorCustomColor) || themeAccent;
        const cursorColor = (colorMode === 'accent' || colorMode === 'custom') ? customColor : 'var(--accent, ' + themeAccent + ')';
        const isStable = (overrides.cursorStable !== undefined) ? Boolean(overrides.cursorStable) : (preset.cursorStable !== undefined ? Boolean(preset.cursorStable) : true);
        const animMode = AG.state.textAnimMode || 'both';

        const stepDelay = Math.max(60, Math.round((dur * 1000) / (letters.length + 1)));
        const blinkInterval = Math.round(500 / Math.max(0.1, blinkRate));
        const holdDuration = Math.max(1300, blinkInterval * 2);

        let currentStep = (animMode === 'out') ? letters.length : 0;
        let isHolding = (animMode === 'out');
        let holdPhase = (animMode === 'out') ? 'pre_out' : 'post_in';
        let holdStartTime = Date.now();
        let cursorVisible = true;
        let dir = (animMode === 'out') ? 'out' : 'in';

        function renderFrame() {
            container.className = '';
            container.innerHTML = '';

            const wrap = document.createElement('div');
            wrap.className = 'typewriter-word-wrap ' + (isStable ? 'is-stable' : 'is-dynamic');

            const count = Math.min(letters.length, Math.max(0, currentStep));
            for (let i = 0; i < count; i++) {
                const s = document.createElement('span');
                s.textContent = letters[i];
                wrap.appendChild(s);
            }

            if (cChar && cChar !== 'none' && cChar !== '') {
                const cursor = document.createElement('span');
                cursor.className = 'preview-cursor-char';
                if (cChar === '_') cursor.classList.add('cursor-under');
                if (cChar === '█' || cChar === '\u2588') cursor.classList.add('cursor-block');
                cursor.textContent = cChar;
                cursor.style.color = cursorColor;

                if (isStable) {
                    cursor.style.display = 'inline-block';
                    cursor.style.visibility = cursorVisible ? 'visible' : 'hidden';
                    cursor.style.opacity = cursorVisible ? '1' : '0';
                } else {
                    cursor.style.display = cursorVisible ? 'inline-block' : 'none';
                    cursor.style.visibility = 'visible';
                    cursor.style.opacity = '1';
                }

                wrap.appendChild(cursor);
            }

            container.appendChild(wrap);

            if (!isHolding) {
                if (dir === 'in') {
                    if (currentStep < letters.length) {
                        currentStep++;
                        cursorVisible = true;
                        typewriterAnimTimer = setTimeout(renderFrame, stepDelay);
                    } else {
                        isHolding = true;
                        holdPhase = 'post_in';
                        holdStartTime = Date.now();
                        cursorVisible = true;
                        typewriterAnimTimer = setTimeout(renderHold, blinkInterval);
                    }
                } else if (dir === 'out') {
                    if (currentStep > 0) {
                        currentStep--;
                        cursorVisible = true;
                        typewriterAnimTimer = setTimeout(renderFrame, stepDelay);
                    } else {
                        isHolding = true;
                        holdPhase = 'post_out';
                        holdStartTime = Date.now();
                        cursorVisible = true;
                        typewriterAnimTimer = setTimeout(renderHold, blinkInterval);
                    }
                }
            } else {
                typewriterAnimTimer = setTimeout(renderHold, blinkInterval);
            }
        }

        function renderHold() {
            const elapsed = Date.now() - holdStartTime;

            if (animMode === 'in') {
                if (elapsed >= holdDuration) {
                    currentStep = 0;
                    isHolding = false;
                    dir = 'in';
                    cursorVisible = true;
                    typewriterAnimTimer = setTimeout(renderFrame, 350);
                    return;
                }
            } else if (animMode === 'out') {
                if (holdPhase === 'pre_out') {
                    if (elapsed >= 900) {
                        isHolding = false;
                        dir = 'out';
                        typewriterAnimTimer = setTimeout(renderFrame, stepDelay);
                        return;
                    }
                } else if (holdPhase === 'post_out') {
                    if (elapsed >= 500) {
                        currentStep = letters.length;
                        isHolding = true;
                        holdPhase = 'pre_out';
                        holdStartTime = Date.now();
                        cursorVisible = true;
                        typewriterAnimTimer = setTimeout(renderFrame, 150);
                        return;
                    }
                }
            } else {
                if (holdPhase === 'post_in') {
                    if (elapsed >= holdDuration) {
                        isHolding = false;
                        dir = 'out';
                        cursorVisible = true;
                        typewriterAnimTimer = setTimeout(renderFrame, stepDelay);
                        return;
                    }
                } else if (holdPhase === 'post_out') {
                    if (elapsed >= 450) {
                        currentStep = 0;
                        isHolding = false;
                        dir = 'in';
                        cursorVisible = true;
                        typewriterAnimTimer = setTimeout(renderFrame, 200);
                        return;
                    }
                }
            }

            cursorVisible = !cursorVisible;
            const curEl = container.querySelector('.preview-cursor-char');
            if (curEl) {
                if (isStable) {
                    curEl.style.display = 'inline-block';
                    curEl.style.visibility = cursorVisible ? 'visible' : 'hidden';
                    curEl.style.opacity = cursorVisible ? '1' : '0';
                } else {
                    curEl.style.display = cursorVisible ? 'inline-block' : 'none';
                    curEl.style.visibility = 'visible';
                    curEl.style.opacity = '1';
                }
            }
            typewriterAnimTimer = setTimeout(renderHold, blinkInterval);
        }

        renderFrame();
    }

    function updatePreview(presetId, direction) {
        if (AG.dom.textVideoPreview) {
            AG.dom.textVideoPreview.pause();
            AG.dom.textVideoPreview.classList.add('hidden');
        }
        if (AG.dom.textLayoutPreview) AG.dom.textLayoutPreview.classList.add('hidden');
        if (AG.dom.layoutRatioSelector) AG.dom.layoutRatioSelector.classList.add('hidden');
        if (AG.dom.textPreviewRender) AG.dom.textPreviewRender.classList.remove('hidden');

        const previewRender = AG.dom.textPreviewRender;
        if (!previewRender) return;

        const effectiveId = presetId || 'slideFade';
        const preset = window.TEXT_PRESETS && window.TEXT_PRESETS[effectiveId];
        const overrides = (AG.state.textPresetOverrides && AG.state.textPresetOverrides[effectiveId]) || {};

        if (effectiveId === 'typewriterCursor') {
            runTypewriterPreview(previewRender, preset || {}, overrides);
            previewRender.style.letterSpacing = '';
            return;
        }

        const effDir = (preset && preset.directional) ? (direction || getDirection(effectiveId, preset.defaultDirection)) : null;
        // Preserve the running phase when sliders change; do not restart at
        // an identical first frame on every input event.
        if (typewriterAnimTimer) { clearTimeout(typewriterAnimTimer); typewriterAnimTimer = null; }
        clearPreviewDirectionCSS();
        if (preset && window.ArkaGraphTextPreview) {
            const payload = AG.resolveTextAnimationPreset(preset, AG.state.textAnimMode, effDir, overrides);
            window.ArkaGraphTextPreview.start(previewRender, payload);
        }
    }

    function updateEffectPreview(effectId) {
        const targetId = effectId || 'elasticTwist';
        const effect = window.TEXT_EFFECTS && window.TEXT_EFFECTS[targetId];

        if (AG.dom.textLayoutPreview) AG.dom.textLayoutPreview.classList.add('hidden');
        if (AG.dom.layoutRatioSelector) AG.dom.layoutRatioSelector.classList.add('hidden');

        if (effect && effect.isGenerator) {
            if (AG.dom.textVideoPreview) {
                AG.dom.textVideoPreview.pause();
                AG.dom.textVideoPreview.classList.add('hidden');
            }
            if (AG.dom.textPreviewRender) {
                const pr = AG.dom.textPreviewRender;
                pr.classList.remove('hidden');
                pr.className = '';
                pr.style.letterSpacing = '';

                if (targetId === 'autoPaperBackplate') {
                    pr.innerHTML =
                        '<div style="position:relative;display:inline-flex;align-items:center;justify-content:center;padding:8px 22px;background:#141416;border:1.5px dashed rgba(245,200,46,0.65);clip-path:polygon(2% 6%, 98% 1%, 100% 93%, 4% 98%, 0% 48%);box-shadow:0 6px 18px rgba(0,0,0,0.55);transform:rotate(-2deg);">' +
                        '<span style="font-weight:800;letter-spacing:2px;color:#fff;">ARKA</span>' +
                        '</div>';
                } else if (targetId === 'scribbleUnderlineDraw') {
                    pr.innerHTML =
                        '<div style="position:relative;display:inline-flex;flex-direction:column;align-items:center;">' +
                        '<span style="font-weight:800;letter-spacing:2px;color:#fff;">ARKA</span>' +
                        '<svg width="120" height="18" viewBox="0 0 120 18" style="margin-top:-2px;overflow:visible;">' +
                        '<path d="M4 8 Q 42 2, 115 5 L 18 14 Q 68 11, 108 13" fill="none" stroke="#F5C82E" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="240" stroke-dashoffset="0">' +
                        '<animate attributeName="stroke-dashoffset" values="240;0;0;240" keyTimes="0;0.3;0.85;1" dur="2.2s" repeatCount="indefinite" />' +
                        '</path>' +
                        '</svg>' +
                        '</div>';
                } else if (targetId === 'cloneEchoRepeat') {
                    pr.innerHTML =
                        '<div style="position:relative;display:inline-flex;flex-direction:column;align-items:center;line-height:0.82;">' +
                        '<span style="font-weight:800;letter-spacing:2px;color:#fff;z-index:4;">ARKA</span>' +
                        '<span style="font-weight:800;letter-spacing:2px;color:transparent;-webkit-text-stroke:1px rgba(255,255,255,0.75);opacity:0.8;transform:translateY(-4px);">ARKA</span>' +
                        '<span style="font-weight:800;letter-spacing:2px;color:transparent;-webkit-text-stroke:1px rgba(255,255,255,0.5);opacity:0.55;transform:translateY(-8px);">ARKA</span>' +
                        '<span style="font-weight:800;letter-spacing:2px;color:transparent;-webkit-text-stroke:1px rgba(255,255,255,0.3);opacity:0.35;transform:translateY(-12px);">ARKA</span>' +
                        '</div>';
                }
            }
            return;
        }

        if (AG.dom.textPreviewRender) AG.dom.textPreviewRender.classList.add('hidden');
        if (AG.dom.textVideoPreview) {
            AG.dom.textVideoPreview.classList.remove('hidden');
            const fileName = (effect && effect.ffxFile) ? effect.ffxFile.replace('.ffx', '.webm') : (targetId + '.webm');
            const targetSrc = 'assets/previews/' + fileName;
            if (!AG.dom.textVideoPreview.src.endsWith(targetSrc) || AG.dom.textVideoPreview.paused) {
                AG.dom.textVideoPreview.src = targetSrc;
                AG.dom.textVideoPreview.load();
                const playPromise = AG.dom.textVideoPreview.play();
                if (playPromise !== undefined) {
                    playPromise.catch(function () {});
                }
            }
        }
    }

    function updateLayoutPreview(layoutId) {
        if (AG.dom.textPreviewRender) AG.dom.textPreviewRender.classList.add('hidden');
        if (AG.dom.textVideoPreview) AG.dom.textVideoPreview.classList.add('hidden');
        if (AG.dom.textLayoutPreview) AG.dom.textLayoutPreview.classList.remove('hidden');
        if (AG.dom.layoutRatioSelector) AG.dom.layoutRatioSelector.classList.remove('hidden');

        const artboard = AG.dom.layoutArtboard;
        if (!artboard) return;

        const ratioMode = AG.state.layoutPreviewRatio || 'portrait';
        artboard.className = 'artboard-' + ratioMode;
        artboard.innerHTML = '';

        if (AG.dom.layoutRatioPills) {
            AG.dom.layoutRatioPills.forEach(function(pill) {
                pill.classList.toggle('active', pill.dataset.previewRatio === ratioMode);
            });
        }

        const layout = window.TEXT_LAYOUTS && window.TEXT_LAYOUTS[layoutId];
        if (!layout) return;

        const globalMood = AG.state.layoutFontMood || 'default';

        // Render each text element in its exact position
        if (layout.elements) {
            layout.elements.forEach(function(el) {
                const elDiv = document.createElement('div');
                elDiv.className = 'artboard-element';
                elDiv.textContent = el.defaultText;

                let px = el.posX_pct !== undefined ? el.posX_pct : 0.5;
                let py = el.posY_pct !== undefined ? el.posY_pct : 0.5;
                let baseSize = el.baseFontSize || 30;

                if (ratioMode === 'landscape' && el.landscape) {
                    if (el.landscape.posX_pct !== undefined) px = el.landscape.posX_pct;
                    if (el.landscape.posY_pct !== undefined) py = el.landscape.posY_pct;
                    if (el.landscape.baseFontSize) baseSize = el.landscape.baseFontSize;
                } else if (ratioMode === 'square' && el.square) {
                    if (el.square.posX_pct !== undefined) px = el.square.posX_pct;
                    if (el.square.posY_pct !== undefined) py = el.square.posY_pct;
                    if (el.square.baseFontSize) baseSize = el.square.baseFontSize;
                }

                elDiv.style.left = (px * 100) + '%';
                elDiv.style.top = (py * 100) + '%';

                let tx = '0%';
                if (el.justification === 'CENTER') tx = '-50%';
                else if (el.justification === 'RIGHT') tx = '-100%';

                let ty = '0%';
                if (el.alignY === 'BOTTOM') ty = '-100%';
                else if (el.alignY === 'CENTER') ty = '-50%';

                elDiv.style.transform = `translate(${tx}, ${ty})`;
                elDiv.style.textAlign = (el.justification || 'left').toLowerCase();

                // Proportional font sizing for the mini artboard (scale factor ~ 0.054)
                const miniFontSize = Math.max(3.2, Math.round(baseSize * 0.054));
                elDiv.style.fontSize = miniFontSize + 'px';

                // Font family
                const effectiveMood = (globalMood !== 'default') ? globalMood : (el.fontMood || layout.defaultMood || 'sans');
                if (effectiveMood === 'serif') {
                    elDiv.style.fontFamily = "'Playfair Display', Didot, 'Times New Roman', serif";
                    elDiv.style.fontWeight = '700';
                } else if (effectiveMood === 'mono') {
                    elDiv.style.fontFamily = "'JetBrains Mono', 'Courier New', monospace";
                    elDiv.style.fontWeight = '600';
                } else if (effectiveMood === 'script') {
                    elDiv.style.fontFamily = "'Playfair Display', Georgia, serif";
                    elDiv.style.fontStyle = 'italic';
                } else {
                    elDiv.style.fontFamily = "'Inter', 'Helvetica Neue', Arial, sans-serif";
                    elDiv.style.fontWeight = '700';
                }

                // Colors & tracking
                if (el.color) {
                    elDiv.style.color = `rgb(${Math.round(el.color[0]*255)}, ${Math.round(el.color[1]*255)}, ${Math.round(el.color[2]*255)})`;
                } else {
                    elDiv.style.color = '#ffffff';
                }

                if (el.tracking) {
                    elDiv.style.letterSpacing = (el.tracking * 0.003) + 'px';
                }

                artboard.appendChild(elDiv);
            });
        }

        // Render accent lines
        if (layout.accents) {
            layout.accents.forEach(function(acc) {
                const lineDiv = document.createElement('div');
                lineDiv.className = 'artboard-accent-line';
                const opacity = (acc.opacity !== undefined ? acc.opacity : 70) / 100;
                lineDiv.style.backgroundColor = acc.color ? `rgba(${Math.round(acc.color[0]*255)}, ${Math.round(acc.color[1]*255)}, ${Math.round(acc.color[2]*255)}, ${opacity})` : `rgba(255, 255, 255, ${opacity})`;
                lineDiv.style.height = '1px';

                let lx = acc.posX_pct !== undefined ? acc.posX_pct : 0.5;
                let ly = acc.posY_pct !== undefined ? acc.posY_pct : 0.5;
                const widthPx = Math.max(6, Math.round((acc.fixedWidth || 80) * 0.054));
                lineDiv.style.width = widthPx + 'px';
                lineDiv.style.left = (lx * 100) + '%';
                lineDiv.style.top = (ly * 100) + '%';
                lineDiv.style.transform = 'translate(-50%, -50%)';

                artboard.appendChild(lineDiv);
            });
        }
    }

    function clearPreviewDirectionCSS() {
        const el = document.getElementById('ag-dir-preview-css');
        if (el) el.textContent = '';
    }

    function toggleFavorite(presetId, event) {
        event.stopPropagation();
        event.preventDefault();
        const idx = textFavorites.indexOf(presetId);
        let isFav = false;
        if (idx !== -1) {
            textFavorites.splice(idx, 1);
            isFav = false;
        } else {
            textFavorites.push(presetId);
            isFav = true;
        }
        storage.write(['text', 'favorites'], textFavorites);
        if (AG && AG.setStatus) {
            AG.setStatus(isFav ? 'FAVORITE SAVED ✓' : 'FAVORITE REMOVED', isFav ? 'ok' : '');
        }
        renderTextPresetCards();
    }

    function toggleEffectFavorite(effectId, event) {
        if (event) {
            event.stopPropagation();
            event.preventDefault();
        }
        const idx = effectFavorites.indexOf(effectId);
        let isFav = false;
        if (idx !== -1) {
            effectFavorites.splice(idx, 1);
            isFav = false;
        } else {
            effectFavorites.push(effectId);
            isFav = true;
        }
        storage.write(['text', 'effectFavorites'], effectFavorites);
        if (AG && AG.setStatus) {
            AG.setStatus(isFav ? 'FAVORITE SAVED ✓' : 'FAVORITE REMOVED', isFav ? 'ok' : '');
        }
        renderTextEffectCards();
    }

    function toggleLayoutFavorite(layoutId, event) {
        if (event) {
            event.stopPropagation();
            event.preventDefault();
        }
        const idx = layoutFavorites.indexOf(layoutId);
        let isFav = false;
        if (idx !== -1) {
            layoutFavorites.splice(idx, 1);
            isFav = false;
        } else {
            layoutFavorites.push(layoutId);
            isFav = true;
        }
        storage.write(['text', 'layoutFavorites'], layoutFavorites);
        if (AG && AG.setStatus) {
            AG.setStatus(isFav ? 'FAVORITE SAVED ✓' : 'FAVORITE REMOVED', isFav ? 'ok' : '');
        }
        renderTextLayoutCards();
    }

    function setMainView(view) {
        AG.state.activeView = view;
        if (view !== 'text') stopTypewriterPreview();
        AG.dom.graphView.classList.toggle('hidden', view !== 'graph');
        AG.dom.textView.classList.toggle('hidden', view !== 'text');
        if (AG.dom.shakeView) {
            AG.dom.shakeView.classList.toggle('hidden', view !== 'shake');
        }
        if (AG.dom.fxcutView) {
            AG.dom.fxcutView.classList.toggle('hidden', view !== 'fxcut');
        }
        if (AG.dom.vaultSubView) {
            AG.dom.vaultSubView.classList.toggle('hidden', view !== 'vault');
        }
        AG.dom.mainViewTabs.forEach(function (tab) {
            tab.classList.toggle('active', tab.dataset.view === view);
        });

        if (view !== 'text' && AG.dom.textVideoPreview) {
            AG.dom.textVideoPreview.pause();
        } else if (view === 'text') {
            const validTextSubs = ['animation', 'effect', 'layout', 'split'];
            const safeSub = validTextSubs.includes(AG.state.activeTextSubView) ? AG.state.activeTextSubView : 'animation';
            setTextSubView(safeSub);
        }
        if (view === 'graph') {
            AG.resizeCanvas();
            if (typeof AG.draw === 'function') AG.draw();
        }
        if (view !== 'vault' && AG.sfx && typeof AG.sfx.stopPlayback === 'function') {
            AG.sfx.stopPlayback();
        }
        if (view === 'fxcut') {
            updateFxCutPreview();
        }
        if (view === 'vault') {
            if (AG.vault && typeof AG.vault.onEnterView === 'function') AG.vault.onEnterView();
        }

        // Memory leak & CPU optimization: only run Shake RAF loop when Shake view is active
        if (view === 'shake') {
            if (window.ArkaGraphShakePreview) {
                window.ArkaGraphShakePreview.start();
            }
        } else {
            if (window.ArkaGraphShakePreview) {
                window.ArkaGraphShakePreview.stop();
            }
        }
    }

    function setTextSubView(subView) {
        const validTextSubs = ['animation', 'effect', 'layout', 'split'];
        if (!subView || !validTextSubs.includes(subView)) {
            subView = validTextSubs.includes(AG.state.activeTextSubView) ? AG.state.activeTextSubView : 'animation';
        }
        AG.state.activeTextSubView = subView;
        if (AG.dom.textAnimSubView) {
            AG.dom.textAnimSubView.classList.toggle('hidden', subView !== 'animation');
        }
        if (AG.dom.textEffectSubView) {
            AG.dom.textEffectSubView.classList.toggle('hidden', subView !== 'effect');
        }
        if (AG.dom.textLayoutSubView) {
            AG.dom.textLayoutSubView.classList.toggle('hidden', subView !== 'layout');
        }
        if (AG.dom.textSplitSubView) {
            AG.dom.textSplitSubView.classList.toggle('hidden', subView !== 'split');
        }
        
        const isMonitorView = (subView === 'animation' || subView === 'effect');
        if (AG.dom.textPreviewMonitor) {
            AG.dom.textPreviewMonitor.classList.toggle('hidden', !isMonitorView);
        }
        if (subView !== 'animation') {
            stopTypewriterPreview();
        }
        if (AG.dom.textSubTabs) {
            AG.dom.textSubTabs.forEach(function (tab) {
                tab.classList.toggle('active', tab.dataset.subView === subView);
            });
        }

        if (subView === 'animation') {
            if (AG.dom.textVideoPreview) {
                AG.dom.textVideoPreview.pause();
                AG.dom.textVideoPreview.classList.add('hidden');
            }
            if (AG.dom.textLayoutPreview) {
                AG.dom.textLayoutPreview.classList.add('hidden');
            }
            if (AG.dom.layoutRatioSelector) {
                AG.dom.layoutRatioSelector.classList.add('hidden');
            }
            if (AG.dom.textPreviewRender) {
                AG.dom.textPreviewRender.classList.remove('hidden');
            }

            const activePresetId = AG.state.selectedTextPresetId;
            if (activePresetId) {
                selectTextPreset(activePresetId, false);
            } else {
                updatePreview('slideFade');
            }
        } else if (subView === 'effect') {
            if (AG.dom.textPreviewRender) {
                AG.dom.textPreviewRender.classList.add('hidden');
            }
            if (AG.dom.textLayoutPreview) {
                AG.dom.textLayoutPreview.classList.add('hidden');
            }
            if (AG.dom.layoutRatioSelector) {
                AG.dom.layoutRatioSelector.classList.add('hidden');
            }
            if (AG.dom.textVideoPreview) {
                AG.dom.textVideoPreview.classList.remove('hidden');
            }

            const activeEffectId = AG.state.selectedTextEffectId || 'elasticTwist';
            selectTextEffect(activeEffectId);
        } else {
            // layout or split
            if (AG.dom.textVideoPreview) {
                AG.dom.textVideoPreview.pause();
            }
            if (subView === 'layout' && AG.state.selectedTextLayoutId) {
                selectTextLayout(AG.state.selectedTextLayoutId);
            } else if (subView === 'split' && typeof AG.updateSplitPreview === 'function') {
                AG.updateSplitPreview();
            }
        }
    }

    function setTextAnimMode(mode) {
        AG.state.textAnimMode = mode;
        AG.dom.textAnimModeButtons.forEach(function (button) {
            button.classList.toggle('active', button.dataset.textMode === mode);
        });
        if (AG.state.activeTextSubView === 'animation') {
            const presetId = AG.state.selectedTextPresetId || 'slideFade';
            const preset = window.TEXT_PRESETS && window.TEXT_PRESETS[presetId];
            const dir = (preset && preset.directional) ? getDirection(presetId, preset.defaultDirection) : null;
            updatePreview(presetId, dir);
        }
    }

    function getEndOfRowElement(container, clickedElement, cardSelector) {
        const sel = cardSelector || '.preset-card';
        const cards = Array.from(container.querySelectorAll(sel));
        const clickedIdx = cards.indexOf(clickedElement);
        if (clickedIdx === -1) return clickedElement;

        const clickedTop = clickedElement.offsetTop;
        let lastInRow = clickedElement;
        for (let i = clickedIdx; i < cards.length; i++) {
            if (Math.abs(cards[i].offsetTop - clickedTop) <= 8) {
                lastInRow = cards[i];
            } else {
                break;
            }
        }
        return lastInRow;
    }

    function renderTextPresetTweakSliders(preset) {
        const grid = document.getElementById('text-tweak-sliders-grid');
        if (!grid) return;
        grid.innerHTML = '';

        AG.state.textPresetOverrides = AG.state.textPresetOverrides || {};
        const overrides = AG.state.textPresetOverrides[preset.id] || {};

        function addSliderCol(parent, label, displayVal, min, max, step, currentVal, onChange, unit) {
            const col = document.createElement('div');
            col.className = 'text-tweak-col';

            const row = document.createElement('div');
            row.className = 'text-tweak-row';

            const lbl = document.createElement('span');
            lbl.className = 'text-tweak-label';
            lbl.textContent = label;

            const valSpan = document.createElement('span');
            valSpan.className = 'text-tweak-val';
            valSpan.textContent = displayVal;

            row.appendChild(lbl);
            row.appendChild(valSpan);

            const slider = document.createElement('input');
            slider.type = 'range';
            slider.className = 'param-slider';
            slider.min = min;
            slider.max = max;
            slider.step = step;
            slider.value = currentVal;

            slider.addEventListener('input', function (e) {
                const num = parseFloat(e.target.value);
                valSpan.textContent = (unit === 's') ? num.toFixed(2) + 's' : (num + (unit || ''));
                if (typeof AG.syncSliderFill === 'function') AG.syncSliderFill(slider);
                onChange(num);
                const dir = (preset.directional) ? getDirection(preset.id, preset.defaultDirection) : null;
                updatePreview(preset.id, dir);
            });

            col.appendChild(row);
            col.appendChild(slider);
            parent.appendChild(col);
            if (typeof AG.syncSliderFill === 'function') AG.syncSliderFill(slider);
        }

        function addSegBtnCol(parent, label, options, currentValue, onChange) {
            const col = document.createElement('div');
            col.className = 'text-tweak-col';

            const row = document.createElement('div');
            row.className = 'text-tweak-row';

            const lbl = document.createElement('span');
            lbl.className = 'text-tweak-label';
            lbl.textContent = label;

            row.appendChild(lbl);
            col.appendChild(row);

            const btnGroup = document.createElement('div');
            btnGroup.className = 'seg-btn-group';
            btnGroup.style.display = 'flex';
            btnGroup.style.gap = '4px';
            btnGroup.style.marginTop = '4px';

            options.forEach(function (opt) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'seg-btn' + (opt.value === currentValue ? ' active' : '');
                btn.textContent = opt.label;
                btn.style.flex = '1';
                btn.style.padding = '3px 4px';
                btn.style.fontSize = '9px';
                btn.addEventListener('click', function () {
                    btnGroup.querySelectorAll('.seg-btn').forEach(function (b) { b.classList.remove('active'); });
                    btn.classList.add('active');
                    onChange(opt.value);
                    const dir = (preset.directional) ? getDirection(preset.id, preset.defaultDirection) : null;
                    updatePreview(preset.id, dir);
                });
                btnGroup.appendChild(btn);
            });

            col.appendChild(btnGroup);
            parent.appendChild(col);
        }

        if (preset.id === 'typewriterCursor') {
            const curDuration = (overrides.duration !== undefined) ? overrides.duration : (preset.duration || 1.4);
            addSliderCol(grid, 'DURATION', curDuration.toFixed(2) + 's', 0.4, 4.0, 0.1, curDuration, function (val) {
                overrides.duration = val;
                AG.state.textPresetOverrides[preset.id] = overrides;
            }, 's');

            const curBlink = (overrides.cursorBlinkRate !== undefined) ? overrides.cursorBlinkRate : (preset.cursorBlinkRate || 3.0);
            addSliderCol(grid, 'BLINK SPEED', curBlink.toFixed(1) + 'x', 0.1, 8.0, 0.1, curBlink, function (val) {
                overrides.cursorBlinkRate = val;
                AG.state.textPresetOverrides[preset.id] = overrides;
            }, 'x');

            const curStable = (overrides.cursorStable !== undefined) ? overrides.cursorStable : (preset.cursorStable !== undefined ? preset.cursorStable : true);
            addSegBtnCol(grid, 'TEXT POSITION', [
                { label: 'Stay Still (Stable)', value: true },
                { label: 'Recenter (Dynamic)', value: false }
            ], curStable, function (val) {
                overrides.cursorStable = val;
                AG.state.textPresetOverrides[preset.id] = overrides;
            });

            const curChar = (overrides.cursorChar !== undefined) ? overrides.cursorChar : (preset.cursorChar !== undefined ? preset.cursorChar : '|');
            addSegBtnCol(grid, 'CURSOR SYMBOL', [
                { label: '| Pipe', value: '|' },
                { label: '_ Under', value: '_' },
                { label: '█ Block', value: '█' },
                { label: 'None', value: '' }
            ], curChar, function (val) {
                overrides.cursorChar = val;
                AG.state.textPresetOverrides[preset.id] = overrides;
            });

            const curColorMode = (overrides.cursorColorMode !== undefined) ? overrides.cursorColorMode : (preset.cursorColorMode || 'inherit');
            addSegBtnCol(grid, 'CURSOR COLOR', [
                { label: 'Follow Text', value: 'inherit' },
                { label: 'Custom Color', value: 'accent' }
            ], curColorMode, function (val) {
                overrides.cursorColorMode = val;
                AG.state.textPresetOverrides[preset.id] = overrides;
                renderTextPresetTweakSliders(preset);
            });

            if (curColorMode === 'accent' || curColorMode === 'custom') {
                const colorCol = document.createElement('div');
                colorCol.className = 'text-tweak-col';
                colorCol.style.gridColumn = '1 / -1';

                const colorRow = document.createElement('div');
                colorRow.className = 'text-tweak-row';
                const colorLbl = document.createElement('span');
                colorLbl.className = 'text-tweak-label';
                colorLbl.textContent = 'CUSTOM COLOR (ADOBE PICKER)';
                colorRow.appendChild(colorLbl);
                colorCol.appendChild(colorRow);

                const colorBar = document.createElement('div');
                colorBar.className = 'tweak-color-bar';

                const themeAccent = (window.ArkaGraphColorPicker && window.ArkaGraphColorPicker.getThemeAccentHex) ? window.ArkaGraphColorPicker.getThemeAccentHex() : '#00C4A7';
                const curCustomHex = overrides.cursorCustomColor || (preset && preset.cursorCustomColor) || themeAccent;

                const swatch = document.createElement('div');
                swatch.className = 'tweak-color-swatch';
                swatch.style.backgroundColor = curCustomHex;
                swatch.title = 'Click to open Adobe Color Picker';

                const hexWrap = document.createElement('div');
                hexWrap.className = 'tweak-hex-wrap';
                const hashSpan = document.createElement('span');
                hashSpan.className = 'tweak-hex-hash';
                hashSpan.textContent = '#';
                const hexInput = document.createElement('input');
                hexInput.type = 'text';
                hexInput.className = 'tweak-hex-input';
                hexInput.maxLength = 6;
                hexInput.value = curCustomHex.replace('#', '').toUpperCase();
                hexInput.spellcheck = false;

                hexWrap.appendChild(hashSpan);
                hexWrap.appendChild(hexInput);

                function applyNewHex(newHex) {
                    if (!newHex.startsWith('#')) newHex = '#' + newHex;
                    overrides.cursorCustomColor = newHex.toUpperCase();
                    overrides.cursorCustomColorManual = true;
                    AG.state.textPresetOverrides[preset.id] = overrides;
                    swatch.style.backgroundColor = newHex;
                    hexInput.value = newHex.replace('#', '').toUpperCase();
                    const dir = (preset.directional) ? getDirection(preset.id, preset.defaultDirection) : null;
                    updatePreview(preset.id, dir);
                }

                hexInput.addEventListener('input', function() {
                    const clean = hexInput.value.replace(/[^0-9A-Fa-f]/g, '').slice(0, 6);
                    hexInput.value = clean.toUpperCase();
                    if (clean.length === 6) {
                        applyNewHex('#' + clean);
                    }
                });

                function openAdobePicker() {
                    if (window.ArkaGraphColorPicker) {
                        window.ArkaGraphColorPicker.open({
                            initialColor: overrides.cursorCustomColor || curCustomHex,
                            title: 'Color Picker (Cursor Color)',
                            onSelect: function(hex) {
                                applyNewHex(hex);
                            }
                        });
                    }
                }

                swatch.onclick = openAdobePicker;

                const pickerBtn = document.createElement('button');
                pickerBtn.type = 'button';
                pickerBtn.className = 'tweak-picker-btn';
                pickerBtn.textContent = 'PICKER...';
                pickerBtn.title = 'Open Color Palette';
                pickerBtn.onclick = openAdobePicker;

                colorBar.appendChild(swatch);
                colorBar.appendChild(hexWrap);
                colorBar.appendChild(pickerBtn);
                colorCol.appendChild(colorBar);
                grid.appendChild(colorCol);
            }

            return;
        }

        // 1. DURATION
        const curDuration = (overrides.duration !== undefined) ? overrides.duration : (preset.duration || 0.6);
        addSliderCol(grid, 'DURATION', curDuration.toFixed(2) + 's', 0.2, 3.0, 0.05, curDuration, function (val) {
            overrides.duration = val;
            AG.state.textPresetOverrides[preset.id] = overrides;
        }, 's');

        // 2. POWER
        const curPower = (overrides.power !== undefined) ? overrides.power : 100;
        addSliderCol(grid, 'POWER', curPower + '%', 10, 200, 5, curPower, function (val) {
            overrides.power = val;
            AG.state.textPresetOverrides[preset.id] = overrides;
        }, '%');

        // 3. STAGGER DELAY
        const defaultDelay = 35;
        const curDelay = (overrides.delay !== undefined) ? overrides.delay : defaultDelay;
        addSliderCol(grid, 'STAGGER DELAY', curDelay + '%', 0, 100, 5, curDelay, function (val) {
            overrides.delay = val;
            AG.state.textPresetOverrides[preset.id] = overrides;
        }, '%');

        // 4. ANIMATION-SPECIFIC CONTROLS
        const anim = preset.animator || {};

        if (typeof anim.tracking !== 'undefined') {
            const curTrk = (overrides.tracking !== undefined) ? overrides.tracking : anim.tracking;
            addSliderCol(grid, 'TRACKING', curTrk + 'px', -50, 200, 2, curTrk, function (val) {
                overrides.tracking = val;
                AG.state.textPresetOverrides[preset.id] = overrides;
            }, 'px');
        }

        if (typeof anim.rotation !== 'undefined') {
            const curRot = (overrides.rotation !== undefined) ? overrides.rotation : anim.rotation;
            addSliderCol(grid, 'ROTATION', curRot + '°', -180, 180, 5, curRot, function (val) {
                overrides.rotation = val;
                AG.state.textPresetOverrides[preset.id] = overrides;
            }, '°');
        }

        if (Array.isArray(anim.scale)) {
            const defScale = anim.scale[0] !== undefined ? anim.scale[0] : 100;
            const curScale = (overrides.scale !== undefined && Array.isArray(overrides.scale)) ? overrides.scale[0] : defScale;
            addSliderCol(grid, 'START SCALE', curScale + '%', 0, 300, 10, curScale, function (val) {
                overrides.scale = [val, val, 100];
                AG.state.textPresetOverrides[preset.id] = overrides;
            }, '%');
        }

        if (Array.isArray(anim.position) && (preset.directional || Math.abs(anim.position[0] || 0) > 0 || Math.abs(anim.position[1] || 0) > 0)) {
            const defDist = Math.round(Math.sqrt(Math.pow(anim.position[0] || 0, 2) + Math.pow(anim.position[1] || 0, 2))) || (preset.directional ? 100 : 50);
            const curDist = (overrides.positionDist !== undefined) ? overrides.positionDist : defDist;
            addSliderCol(grid, 'OFFSET DIST', curDist + 'px', 10, 400, 5, curDist, function (val) {
                overrides.positionDist = val;
                if (!preset.directional) {
                    const angle = Math.atan2(anim.position[1] || 1, anim.position[0] || 0);
                    overrides.position = [Math.round(Math.cos(angle) * val), Math.round(Math.sin(angle) * val), 0];
                }
                AG.state.textPresetOverrides[preset.id] = overrides;
            }, 'px');
        }

        if (anim.positionZ || (window.PRESET_3D_IDS && window.PRESET_3D_IDS[preset.id])) {
            const defZ = anim.positionZ || 1200;
            const curZ = (overrides.positionZ !== undefined) ? overrides.positionZ : defZ;
            addSliderCol(grid, '3D DEPTH (Z)', String(curZ), 200, 3000, 50, curZ, function (val) {
                overrides.positionZ = val;
                AG.state.textPresetOverrides[preset.id] = overrides;
            }, '');
        }

        if (Array.isArray(anim.blur)) {
            const defBx = Number(anim.blur[0] || 0);
            const defBy = Number(anim.blur[1] || 0);
            const defBlur = Math.max(defBx, defBy);
            const curBlurArr = Array.isArray(overrides.blur) ? overrides.blur : anim.blur;
            const curBlur = Math.max(Number(curBlurArr[0] || 0), Number(curBlurArr[1] || 0));
            addSliderCol(grid, 'BLUR', curBlur + 'px', 0, 60, 2, curBlur, function (val) {
                const ratioX = defBlur > 0 ? (defBx / defBlur) : 1;
                const ratioY = defBlur > 0 ? (defBy / defBlur) : 1;
                overrides.blur = [Math.round(val * ratioX), Math.round(val * ratioY)];
                AG.state.textPresetOverrides[preset.id] = overrides;
            }, 'px');
        }
    }

    function showTextPresetTweakCard(activeCard, preset) {
        const tweakCard = document.getElementById('text-preset-tweak-card');
        if (!tweakCard) return;

        const nameEl = document.getElementById('text-tweak-preset-name');
        if (nameEl) nameEl.textContent = preset.name || 'Custom Animation';

        // Direction buttons if directional (hidden if not)
        const ctrlsRow = document.getElementById('text-tweak-ctrls-row');
        const dirWrap = document.getElementById('text-tweak-direction-wrap');
        if (ctrlsRow && dirWrap) {
            if (preset.directional) {
                ctrlsRow.classList.remove('hidden');
                dirWrap.classList.remove('hidden');
                const curDir = getDirection(preset.id, preset.defaultDirection);
                dirWrap.querySelectorAll('.ag-dir-btn-mini').forEach(function(btn) {
                    btn.classList.toggle('active', btn.dataset.dir === curDir);
                });
            } else {
                ctrlsRow.classList.add('hidden');
                dirWrap.classList.add('hidden');
            }
        }

        // Build Sliders
        renderTextPresetTweakSliders(preset);

        // Move directly after the last card of this row
        const lastInRow = getEndOfRowElement(AG.dom.textPresetGrid, activeCard, '.preset-card');
        if (lastInRow && lastInRow.after) {
            lastInRow.after(tweakCard);
        }
        tweakCard.classList.remove('hidden');
        try {
            tweakCard.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
        } catch (e) {}
    }

    function selectTextPreset(presetId, isUserToggleClick) {
        const tweakCard = document.getElementById('text-preset-tweak-card');

        // Toggle OFF if clicked while already active, ONLY when explicitly toggled by user!
        if (isUserToggleClick && AG.state.selectedTextPresetId === presetId) {
            AG.state.selectedTextPresetId = null;
            const cards = AG.dom.textPresetGrid.querySelectorAll('.preset-card');
            if (cards) {
                cards.forEach(function (card) { card.classList.remove('active'); });
            }
            if (tweakCard) tweakCard.classList.add('hidden');
            updatePreview('slideFade');
            return;
        }

        AG.state.selectedTextPresetId = presetId;
        const cards = AG.dom.textPresetGrid.querySelectorAll('.preset-card');
        let activeCard = null;
        if (cards) {
            cards.forEach(function (card) {
                const isThis = (card.dataset.presetId === presetId);
                card.classList.toggle('active', isThis);
                if (isThis) activeCard = card;
            });
        }

        const preset = window.TEXT_PRESETS && window.TEXT_PRESETS[presetId];
        if (preset && activeCard) {
            showTextPresetTweakCard(activeCard, preset);
        } else if (tweakCard) {
            tweakCard.classList.add('hidden');
        }

        const dir = (preset && preset.directional) ? getDirection(presetId, preset.defaultDirection) : null;
        updatePreview(presetId, dir);
    }

    function selectTextEffect(effectId) {
        AG.state.selectedTextEffectId = effectId;
        const cards = AG.dom.textEffectGrid.querySelectorAll('.preset-card');
        if (cards) {
            cards.forEach(function (card) {
                card.classList.toggle('active', card.dataset.effectId === effectId);
            });
        }
        updateEffectPreview(effectId);
    }

    function selectTextLayout(layoutId) {
        AG.state.selectedTextLayoutId = layoutId;
        if (AG.dom.textLayoutGrid) {
            const cards = AG.dom.textLayoutGrid.querySelectorAll('.preset-card');
            if (cards) {
                cards.forEach(function (card) {
                    card.classList.toggle('active', card.dataset.layoutId === layoutId);
                });
            }
        }
        updateLayoutPreview(layoutId);
    }

    function createTextPresetCard(preset) {
        const card      = document.createElement('div');
        const topline   = document.createElement('div');
        const title     = document.createElement('span');
        const icon      = document.createElement('span');
        const hint      = document.createElement('span');
        const specs     = document.createElement('div');
        const duration  = document.createElement('span');
        const shape     = document.createElement('span');
        const favBtn    = document.createElement('button');

        const isFav = textFavorites.includes(preset.id);
        card.className = 'preset-card' + (isFav ? ' favorite' : '');
        card.dataset.presetId = preset.id;
        if (AG.state.selectedTextPresetId === preset.id) card.classList.add('active');

        favBtn.className = 'preset-fav-btn' + (isFav ? ' is-fav' : '');
        favBtn.innerHTML = isFav ? '★' : '☆';
        favBtn.title = isFav ? 'Unfavorite preset' : 'Favorite preset';
        favBtn.onclick = function(e) { toggleFavorite(preset.id, e); };

        topline.className = 'text-preset-topline';
        title.className = 'text-preset-title';
        title.textContent = preset.label || preset.name;
        title.style.color = 'var(--text0)';

        icon.className = 'text-preset-icon';
        if (preset.directional) {
            icon.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l0 20M2 12l10-10 10 10"/></svg>';
            icon.title = 'Directional preset';
        } else if (preset.id === 'typewriterCursor') {
            icon.innerHTML = '<span style="font-family:monospace;font-weight:700;font-size:11px;letter-spacing:-1px;">&gt;_</span>';
            icon.title = 'Typewriter with blinking cursor';
        } else {
            icon.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V10M18 20V4M6 20v-4"/></svg>';
        }
        icon.style.color = 'var(--accent)';

        hint.className = 'text-preset-hint';
        hint.textContent = preset.hint || 'Text animator preset';
        hint.style.fontSize = '9px';
        hint.style.color = 'var(--text2)';
        hint.style.display = 'block';
        hint.style.marginTop = '4px';

        specs.className = 'text-preset-specs';
        specs.style.marginTop = '8px';

        duration.className = 'text-preset-chip';
        duration.textContent = (preset.duration || 1) + 's';
        duration.style.cssText = 'font-size:8px;padding:2px 4px;background:var(--bg1);border-radius:3px;color:var(--text1);';

        shape.className = 'text-preset-chip';
        shape.textContent = (preset.id === 'typewriterCursor') ? 'CURSOR' : ('SHAPE ' + (preset.advanced && preset.advanced.shape ? preset.advanced.shape : 2));
        shape.style.cssText = 'font-size:8px;padding:2px 4px;background:var(--bg1);border-radius:3px;color:var(--text1);margin-left:4px;';

        topline.style.cssText = 'display:flex;justify-content:space-between;';
        topline.appendChild(title);
        topline.appendChild(icon);
        specs.appendChild(duration);
        specs.appendChild(shape);

        card.appendChild(favBtn);
        card.appendChild(topline);
        card.appendChild(hint);
        card.appendChild(specs);

        card.addEventListener('click', function () {
            selectTextPreset(preset.id, true);
        });
        card.addEventListener('contextmenu', function (e) {
            if (AG.customCats) {
                AG.customCats.openCardContextMenu(e, 'text_anim', preset.id, null, ['Clean', 'Kinetic', 'Ads / Pro', 'Collage', 'AMV'], renderTextPresetCards);
            }
        });

        return card;
    }

    function createTextEffectCard(effect) {
        const card      = document.createElement('div');
        const topline   = document.createElement('div');
        const title     = document.createElement('span');
        const icon      = document.createElement('span');
        const hint      = document.createElement('span');
        const favBtn    = document.createElement('button');

        const isFav = effectFavorites.includes(effect.id);
        card.className = 'preset-card' + (isFav ? ' favorite' : '');
        card.dataset.effectId = effect.id;
        if (AG.state.selectedTextEffectId === effect.id) card.classList.add('active');

        favBtn.className = 'preset-fav-btn' + (isFav ? ' is-fav' : '');
        favBtn.innerHTML = isFav ? '★' : '☆';
        favBtn.title = isFav ? 'Unfavorite effect' : 'Favorite effect';
        favBtn.onclick = function(e) { toggleEffectFavorite(effect.id, e); };

        topline.className = 'text-preset-topline';
        title.className = 'text-preset-title';
        title.textContent = effect.name;
        title.style.color = 'var(--text0)';

        icon.className = 'text-preset-icon';
        icon.innerHTML = effect.badge || 'FFX';
        icon.style.color = 'var(--accent)';

        hint.className = 'text-preset-hint';
        hint.textContent = effect.hint || 'FFX Effect preset';
        hint.style.fontSize = '9px';
        hint.style.color = 'var(--text2)';
        hint.style.display = 'block';
        hint.style.marginTop = '4px';

        topline.style.cssText = 'display:flex;justify-content:space-between;';
        topline.appendChild(title);
        topline.appendChild(icon);

        card.appendChild(favBtn);
        card.appendChild(topline);
        card.appendChild(hint);

        card.addEventListener('click', function () {
            selectTextEffect(effect.id);
        });
        card.addEventListener('contextmenu', function (e) {
            if (AG.customCats) {
                AG.customCats.openCardContextMenu(e, 'text_effect', effect.id, null, ['Glow & Light', 'Kinetic & Warp', 'Glitch & Tech', 'Audio Reactive'], renderTextEffectCards);
            }
        });

        return card;
    }

    function renderTextPresetCards() {
        if (directionPicker && directionPicker.parentElement) {
            directionPicker.parentElement.removeChild(directionPicker);
        }

        // CRITICAL: Preserve tweakCard before clearing grid so it is never permanently deleted!
        const tweakCard = document.getElementById('text-preset-tweak-card');
        const presetsWrap = AG.dom.textPresetGrid ? AG.dom.textPresetGrid.parentElement : null;
        if (tweakCard && AG.dom.textPresetGrid && tweakCard.parentElement === AG.dom.textPresetGrid) {
            if (presetsWrap) {
                presetsWrap.appendChild(tweakCard);
            }
        }

        AG.dom.textPresetGrid.innerHTML = '';
        const presetsObj = window.TEXT_PRESETS || {};
        const presetsList = Object.keys(presetsObj).map(function (key) {
            return presetsObj[key];
        });

        const isCustomTextCat = currentTextCategory.indexOf('custom:') === 0;
        const customTextCatName = isCustomTextCat ? currentTextCategory.slice(7) : '';

        const filtered = presetsList.filter(function (preset) {
            if (currentTextCategory === 'fav' && !textFavorites.includes(preset.id)) return false;
            if (isCustomTextCat) {
                if (!AG.customCats || !AG.customCats.hasItem('text_anim', customTextCatName, preset.id)) return false;
            } else if (currentTextCategory !== 'all' && currentTextCategory !== 'fav' && preset.category !== currentTextCategory) return false;

            if (currentTextGranularity !== 'all') {
                const b = preset.advanced && preset.advanced.basedOn ? Number(preset.advanced.basedOn) : 1;
                if (currentTextGranularity === 'char' && b !== 1 && b !== 2) return false;
                if (currentTextGranularity === 'word' && b !== 3) return false;
                if (currentTextGranularity === 'line' && b !== 4) return false;
            }

            if (currentTextSearch !== '') {
                const s = currentTextSearch.toLowerCase();
                if (!preset.name.toLowerCase().includes(s) && !(preset.hint || '').toLowerCase().includes(s)) return false;
            }
            return true;
        });

        // Prioritize favorited presets to the top across ALL and category views
        filtered.sort(function (left, right) {
            const leftFav = textFavorites.includes(left.id);
            const rightFav = textFavorites.includes(right.id);
            if (leftFav !== rightFav) {
                return leftFav ? -1 : 1;
            }
            return 0;
        });

        const textCountBadge = document.getElementById('text-count-badge');
        if (textCountBadge) textCountBadge.textContent = String(filtered.length);

        if (isCustomTextCat && AG.customCats) {
            AG.dom.textPresetGrid.appendChild(AG.customCats.buildCustomFilterBanner(
                'text_anim',
                customTextCatName,
                function () {
                    return presetsList.map(function (p) { return { id: p.id, name: p.name, meta: p.category }; });
                },
                renderTextPresetCards,
                function () {
                    currentTextCategory = 'all';
                    const allBtn = document.querySelector('#text-category-tabs .cat-btn[data-cat="all"]');
                    if (allBtn) allBtn.classList.add('active');
                    renderTextPresetCards();
                }
            ));
        }

        function appendGridEmptyState(containerEl, isFav, isCustom, singularNoun, pluralNoun) {
            const title = isFav ? 'No favorites yet' : (isCustom ? 'Empty category' : ('No matching ' + pluralNoun));
            const desc = isFav
                ? ('Click \u2605 on any ' + singularNoun + ' to save it here.')
                : (isCustom
                    ? 'Click + Add Items above or right-click any item to add it here.'
                    : 'Try another keyword or clear active filters.');
            const icon = isFav ? 'star' : (isCustom ? 'folder' : 'search');
            if (typeof AG.createEmptyState === 'function') {
                containerEl.appendChild(AG.createEmptyState({ icon: icon, title: title, description: desc }));
                return;
            }
            const fallbackEl = document.createElement('div');
            fallbackEl.className = 'ag-empty-state';
            fallbackEl.innerHTML = '<div class="ag-empty-title">' + title + '</div><div class="ag-empty-desc">' + desc + '</div>';
            containerEl.appendChild(fallbackEl);
        }

        if (filtered.length === 0) {
            appendGridEmptyState(AG.dom.textPresetGrid, currentTextCategory === 'fav', isCustomTextCat, 'preset', 'presets');
            if (typeof AG.syncCategoryLayoutCounts === 'function') AG.syncCategoryLayoutCounts();
            if (tweakCard) tweakCard.classList.add('hidden');
            return;
        }

        filtered.forEach(function (preset) {
            const card = createTextPresetCard(preset);
            AG.dom.textPresetGrid.appendChild(card);
        });

        if (typeof AG.observeGridCards === 'function') {
            AG.observeGridCards(AG.dom.textPresetGrid, '.preset-card');
        }
        if (typeof AG.syncCategoryLayoutCounts === 'function') {
            AG.syncCategoryLayoutCounts();
        }

        const activeId = AG.state.selectedTextPresetId;
        const currentTweakCard = document.getElementById('text-preset-tweak-card');
        if (activeId) {
            const activePreset = window.TEXT_PRESETS && window.TEXT_PRESETS[activeId];
            const activeCard = AG.dom.textPresetGrid.querySelector('.preset-card[data-preset-id="' + activeId + '"]');
            if (activePreset && activeCard) {
                showTextPresetTweakCard(activeCard, activePreset);
            } else {
                if (currentTweakCard) currentTweakCard.classList.add('hidden');
                AG.state.selectedTextPresetId = null;
            }
        } else if (currentTweakCard) {
            currentTweakCard.classList.add('hidden');
        }
    }

    function renderTextEffectCards() {
        AG.dom.textEffectGrid.innerHTML = '';
        const effectsObj = window.TEXT_EFFECTS || {};
        const effectsList = Object.keys(effectsObj).map(function (key) {
            return effectsObj[key];
        });

        const isCustomEffCat = currentEffectCategory.indexOf('custom:') === 0;
        const customEffCatName = isCustomEffCat ? currentEffectCategory.slice(7) : '';

        const filtered = effectsList.filter(function (effect) {
            if (currentEffectCategory === 'fav' && !effectFavorites.includes(effect.id)) return false;
            if (isCustomEffCat) {
                if (!AG.customCats || !AG.customCats.hasItem('text_effect', customEffCatName, effect.id)) return false;
            } else if (currentEffectCategory !== 'all' && currentEffectCategory !== 'fav' && effect.category !== currentEffectCategory) return false;

            if (currentEffectSearch !== '') {
                const s = currentEffectSearch.toLowerCase();
                if (!effect.name.toLowerCase().includes(s) && !(effect.hint || '').toLowerCase().includes(s)) return false;
            }
            return true;
        });

        // Prioritize favorited effects to the top across ALL and category views
        filtered.sort(function (left, right) {
            const leftFav = effectFavorites.includes(left.id);
            const rightFav = effectFavorites.includes(right.id);
            if (leftFav !== rightFav) {
                return leftFav ? -1 : 1;
            }
            return 0;
        });

        const effectCountBadge = document.getElementById('effect-count-badge');
        if (effectCountBadge) effectCountBadge.textContent = String(filtered.length);

        if (isCustomEffCat && AG.customCats) {
            AG.dom.textEffectGrid.appendChild(AG.customCats.buildCustomFilterBanner(
                'text_effect',
                customEffCatName,
                function () {
                    return effectsList.map(function (e) { return { id: e.id, name: e.name, meta: e.badge || e.category }; });
                },
                renderTextEffectCards,
                function () {
                    currentEffectCategory = 'all';
                    const allBtn = document.querySelector('#effect-category-tabs .cat-btn[data-effect-cat="all"]');
                    if (allBtn) allBtn.classList.add('active');
                    renderTextEffectCards();
                }
            ));
        }

        if (filtered.length === 0) {
            const emptyTitle = currentEffectCategory === 'fav'
                ? 'No favorites yet'
                : (isCustomEffCat ? 'Empty category' : 'No matching effects');
            const emptyDesc = currentEffectCategory === 'fav'
                ? 'Click \u2605 on any effect to save it here.'
                : (isCustomEffCat
                    ? 'Click + Add Items above or right-click any item to add it here.'
                    : 'Try another keyword or clear active filters.');
            const emptyIcon = currentEffectCategory === 'fav' ? 'star' : (isCustomEffCat ? 'folder' : 'search');
            if (typeof AG.createEmptyState === 'function') {
                AG.dom.textEffectGrid.appendChild(AG.createEmptyState({ icon: emptyIcon, title: emptyTitle, description: emptyDesc }));
            } else {
                const emptyEl = document.createElement('div');
                emptyEl.className = 'ag-empty-state';
                emptyEl.innerHTML = '<div class="ag-empty-title">' + emptyTitle + '</div><div class="ag-empty-desc">' + emptyDesc + '</div>';
                AG.dom.textEffectGrid.appendChild(emptyEl);
            }
            if (typeof AG.syncCategoryLayoutCounts === 'function') AG.syncCategoryLayoutCounts();
            return;
        }

        filtered.forEach(function (effect) {
            const card = createTextEffectCard(effect);
            AG.dom.textEffectGrid.appendChild(card);
        });

        if (typeof AG.observeGridCards === 'function') {
            AG.observeGridCards(AG.dom.textEffectGrid, '.preset-card');
        }
        if (typeof AG.syncCategoryLayoutCounts === 'function') {
            AG.syncCategoryLayoutCounts();
        }
    }

    function handleApplyText() {
        const presetId = AG.state.selectedTextPresetId;
        if (!presetId) {
            AG.setStatus('PLEASE SELECT A TEXT PRESET', 'warn');
            return;
        }
        const preset   = window.TEXT_PRESETS && window.TEXT_PRESETS[presetId];
        const dir      = (preset && preset.directional) ? getDirection(presetId, preset.defaultDirection) : null;
        const overrides = (AG.state.textPresetOverrides && AG.state.textPresetOverrides[presetId]) ? AG.state.textPresetOverrides[presetId] : null;
        AG.applyTextAnimation(presetId, AG.state.textAnimMode, dir, overrides);
    }

    function handleApplyEffect() {
        const effectId = AG.state.selectedTextEffectId;
        if (effectId === 'autoSync') {
            AG.applyAudioSync(effectId);
        } else {
            AG.applyTextEffect(effectId);
        }
    }

    function createTextLayoutCard(layout) {
        const card      = document.createElement('div');
        const favBtn    = document.createElement('button');
        const topline   = document.createElement('div');
        const title     = document.createElement('span');
        const moodBadge = document.createElement('span');
        const wireframe = document.createElement('div');
        const hint      = document.createElement('span');

        const isFav = layoutFavorites.includes(layout.id);
        card.className = 'preset-card' + (isFav ? ' favorite' : '');
        card.dataset.layoutId = layout.id;
        if (AG.state.selectedTextLayoutId === layout.id) card.classList.add('active');

        favBtn.className = 'preset-fav-btn' + (isFav ? ' is-fav' : '');
        favBtn.innerHTML = isFav ? '★' : '☆';
        favBtn.title = isFav ? 'Unfavorite layout' : 'Favorite layout';
        favBtn.onclick = function(e) { toggleLayoutFavorite(layout.id, e); };

        topline.className = 'text-preset-topline';
        topline.style.cssText = 'display:flex;justify-content:space-between;align-items:center;width:100%;';

        title.className = 'text-preset-title';
        title.textContent = layout.name;
        title.style.color = 'var(--text0)';

        moodBadge.className = 'text-preset-chip';
        moodBadge.textContent = (layout.defaultMood || 'serif').toUpperCase();
        moodBadge.style.fontSize = '6px';

        topline.appendChild(title);
        topline.appendChild(moodBadge);

        // Visual mini wireframe thumbnail
        const isCentered = (layout.elements && layout.elements[0] && layout.elements[0].justification === 'CENTER');
        if (layout.id === 'perimeterFrame6' || layout.id === 'perimeterSlate') {
            wireframe.className = 'layout-card-wireframe wf-6point';
            wireframe.innerHTML = 
                '<div class="wf-6point-top"><span class="wf-dot-red"></span><span class="wf-dot"></span><span class="wf-dot"></span></div>' +
                '<div style="text-align:center;font-size:6px;color:var(--text2);font-family:monospace;letter-spacing:0.1em;opacity:0.6;">[ 6-POINT PIN ]</div>' +
                '<div class="wf-6point-bottom"><span class="wf-dot"></span><span class="wf-dot-accent"></span><span class="wf-dot"></span></div>';
        } else if (layout.id === 'perimeterHeroStory') {
            wireframe.className = 'layout-card-wireframe wf-perimeter-hero';
            wireframe.innerHTML = 
                '<div class="wf-6point-top"><span class="wf-dot-accent"></span><span></span><span class="wf-dot"></span></div>' +
                '<div class="wf-hero-center"></div>' +
                '<div class="wf-6point-bottom"><span class="wf-dot"></span><span></span><span class="wf-dot-accent"></span></div>';
        } else if (layout.id === 'bazaarDropCap') {
            wireframe.className = 'layout-card-wireframe wf-dropcap';
            wireframe.innerHTML = 
                '<div class="wf-drop-letter">M</div>' +
                '<div class="wf-drop-lines">' +
                    '<div class="wireframe-block wireframe-hero" style="width:100%;height:4px;"></div>' +
                    '<div class="wireframe-block wireframe-quote" style="width:90%;height:3px;"></div>' +
                    '<div class="wireframe-block wireframe-footer" style="width:70%;height:2px;"></div>' +
                '</div>';
        } else if (layout.id === 'cornerMinimalNote') {
            wireframe.className = 'layout-card-wireframe wf-diagonal';
            wireframe.innerHTML = 
                '<div class="wf-diagonal-top"></div>' +
                '<div class="wf-diagonal-bottom"></div>';
        } else if (layout.id === 'musicPlayerDump') {
            wireframe.className = 'layout-card-wireframe wf-music';
            wireframe.innerHTML = 
                '<div class="wireframe-block wireframe-badge" style="width:36px;"></div>' +
                '<div class="wireframe-block wireframe-hero" style="width:55%;height:4px;"></div>' +
                '<div class="wf-music-bar"></div>' +
                '<div class="wireframe-block wireframe-footer" style="width:70%;height:2px;"></div>';
        } else if (layout.id === 'oceanSilence') {
            wireframe.className = 'layout-card-wireframe';
            wireframe.style.flexDirection = 'row';
            wireframe.style.alignItems = 'center';
            wireframe.style.gap = '6px';
            wireframe.innerHTML = 
                '<span style="font-size:16px;font-weight:900;color:var(--text2);line-height:1;font-family:serif;">01</span>' +
                '<div style="flex:1;display:flex;flex-direction:column;gap:3px;">' +
                    '<div class="wireframe-block wireframe-hero" style="width:80%;height:5px;"></div>' +
                    '<div class="wireframe-block wireframe-quote" style="width:60%;height:3px;"></div>' +
                '</div>';
        } else if (layout.id === 'bottomCinemaSub') {
            wireframe.className = 'layout-card-wireframe';
            wireframe.innerHTML = 
                '<div style="display:flex;justify-content:space-between;width:100%;"><span class="wf-dot"></span><span class="wf-dot"></span></div>' +
                '<div style="display:flex;flex-direction:column;align-items:center;width:100%;gap:2px;">' +
                    '<div class="wireframe-block" style="background:#fff;width:75%;height:4px;border-radius:1px;"></div>' +
                    '<div class="wireframe-block wireframe-footer" style="width:50%;height:2px;"></div>' +
                '</div>';
        } else {
            wireframe.className = 'layout-card-wireframe' + (isCentered ? ' wireframe-centered' : '');
            wireframe.innerHTML = 
                '<div class="wireframe-block wireframe-badge"></div>' +
                '<div class="wireframe-block wireframe-hero"></div>' +
                '<div class="wireframe-block wireframe-line"></div>' +
                '<div class="wireframe-block wireframe-quote"></div>' +
                '<div class="wireframe-block wireframe-footer"></div>';
        }

        hint.className = 'text-preset-hint';
        hint.textContent = layout.hint || 'Editorial typography layout';
        hint.style.fontSize = '8px';
        hint.style.color = 'var(--text2)';
        hint.style.display = 'block';
        hint.style.marginTop = '4px';

        card.appendChild(favBtn);
        card.appendChild(topline);
        card.appendChild(wireframe);
        card.appendChild(hint);

        card.addEventListener('click', function () {
            selectTextLayout(layout.id);
        });

        card.addEventListener('dblclick', function () {
            selectTextLayout(layout.id);
            handleApplyLayout();
        });
        card.addEventListener('contextmenu', function (e) {
            if (AG.customCats) {
                AG.customCats.openCardContextMenu(e, 'text_layout', layout.id, null, ['Editorial', 'Title', 'Minimal', 'Card', 'Poster'], renderTextLayoutCards);
            }
        });

        return card;
    }

    function renderTextLayoutCards() {
        if (!AG.dom.textLayoutGrid) return;
        AG.dom.textLayoutGrid.innerHTML = '';
        const layoutsObj = window.TEXT_LAYOUTS || {};
        const layoutsList = Object.keys(layoutsObj).map(function (key) {
            return layoutsObj[key];
        });

        const isCustomLayCat = currentLayoutCategory.indexOf('custom:') === 0;
        const customLayCatName = isCustomLayCat ? currentLayoutCategory.slice(7) : '';

        const filtered = layoutsList.filter(function (layout) {
            if (currentLayoutCategory === 'fav' && !layoutFavorites.includes(layout.id)) return false;
            if (isCustomLayCat) {
                if (!AG.customCats || !AG.customCats.hasItem('text_layout', customLayCatName, layout.id)) return false;
            } else if (currentLayoutCategory !== 'all' && currentLayoutCategory !== 'fav' && layout.category !== currentLayoutCategory) return false;

            if (currentLayoutSearch !== '') {
                const s = currentLayoutSearch.toLowerCase();
                if (!layout.name.toLowerCase().includes(s) && !(layout.hint || '').toLowerCase().includes(s)) return false;
            }
            return true;
        });

        // Prioritize favorited layouts to the top
        filtered.sort(function (left, right) {
            const leftFav = layoutFavorites.includes(left.id);
            const rightFav = layoutFavorites.includes(right.id);
            if (leftFav !== rightFav) {
                return leftFav ? -1 : 1;
            }
            return 0;
        });

        const layoutCountBadge = document.getElementById('layout-count-badge');
        if (layoutCountBadge) layoutCountBadge.textContent = String(filtered.length);

        if (isCustomLayCat && AG.customCats) {
            AG.dom.textLayoutGrid.appendChild(AG.customCats.buildCustomFilterBanner(
                'text_layout',
                customLayCatName,
                function () {
                    return layoutsList.map(function (l) { return { id: l.id, name: l.name, meta: l.category }; });
                },
                renderTextLayoutCards,
                function () {
                    currentLayoutCategory = 'all';
                    const allBtn = document.querySelector('#layout-category-tabs .cat-btn[data-layout-cat="all"]');
                    if (allBtn) allBtn.classList.add('active');
                    renderTextLayoutCards();
                }
            ));
        }

        if (filtered.length === 0) {
            const emptyTitle = currentLayoutCategory === 'fav'
                ? 'No favorites yet'
                : (isCustomLayCat ? 'Empty category' : 'No matching layouts');
            const emptyDesc = currentLayoutCategory === 'fav'
                ? 'Click \u2605 on any layout to save it here.'
                : (isCustomLayCat
                    ? 'Click + Add Items above or right-click any item to add it here.'
                    : 'Try another keyword or clear active filters.');
            const emptyIcon = currentLayoutCategory === 'fav' ? 'star' : (isCustomLayCat ? 'folder' : 'search');
            if (typeof AG.createEmptyState === 'function') {
                AG.dom.textLayoutGrid.appendChild(AG.createEmptyState({ icon: emptyIcon, title: emptyTitle, description: emptyDesc }));
            } else {
                const emptyEl = document.createElement('div');
                emptyEl.className = 'ag-empty-state';
                emptyEl.innerHTML = '<div class="ag-empty-title">' + emptyTitle + '</div><div class="ag-empty-desc">' + emptyDesc + '</div>';
                AG.dom.textLayoutGrid.appendChild(emptyEl);
            }
            if (typeof AG.syncCategoryLayoutCounts === 'function') AG.syncCategoryLayoutCounts();
            return;
        }

        filtered.forEach(function (layout) {
            const card = createTextLayoutCard(layout);
            AG.dom.textLayoutGrid.appendChild(card);
        });

        if (typeof AG.observeGridCards === 'function') {
            AG.observeGridCards(AG.dom.textLayoutGrid, '.preset-card');
        }
        if (typeof AG.syncCategoryLayoutCounts === 'function') {
            AG.syncCategoryLayoutCounts();
        }

        const activeId = AG.state.selectedTextLayoutId;
        if (activeId && AG.state.activeTextSubView === 'layout') {
            updateLayoutPreview(activeId);
        }
    }

    function handleApplyLayout() {
        const layoutId = AG.state.selectedTextLayoutId;
        if (!layoutId) {
            AG.setStatus('NO LAYOUT SELECTED', 'err');
            return;
        }
        AG.applyTextLayout(layoutId);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // MODULE 4: BRUSH (BRUSH, CUTOUT, TRANSITION)
    // ═══════════════════════════════════════════════════════════════════════
    let currentFxCutSearch = '';
    let currentFxCutCategory = 'all';
    let fxCutFavorites = storage.read(['fxcut', 'favorites'], []);

    function findFxCutPreset(id) {
        const list = window.FXCUT_PRESETS || [];
        for (let i = 0; i < list.length; i++) {
            if (list[i].id === id) return list[i];
        }
        return null;
    }

    function getFxCutOverrides(id) {
        if (!AG.state.fxCutPresetOverrides) {
            AG.state.fxCutPresetOverrides = {};
        }
        if (!AG.state.fxCutPresetOverrides[id]) {
            AG.state.fxCutPresetOverrides[id] = {};
        }
        return AG.state.fxCutPresetOverrides[id];
    }

    function updateFxCutPreview() {
        const stage = AG.dom.fxcutPreviewStage || document.getElementById('fxcut-preview-stage');
        if (!stage) return;

        const id = AG.state.selectedFxCutId || 'streetCrown';
        const ov = getFxCutOverrides(id);
        const color = AG.state.fxCutColorHex || '#F5C82E';
        const color2 = AG.state.fxCutColor2Hex || '#1E2026';
        const boilFps = Number(AG.state.fxCutBoilFps !== undefined ? AG.state.fxCutBoilFps : 10);

        const strokeW = ov.strokeWidth !== undefined ? ov.strokeWidth : 8;
        const svgStroke = Math.max(1.2, (3.4 * (strokeW / 8))).toFixed(1);
        const svgStrokeSub = Math.max(1.0, (2.7 * (strokeW / 8))).toFixed(1);
        const scaleMult = ((ov.scalePct !== undefined ? ov.scalePct : 100) / 100).toFixed(2);
        const brushGrit = ov.gritAmt !== undefined ? ov.gritAmt : 3;
        const brushDisp = (brushGrit * 0.65).toFixed(1);
        const boilDur = boilFps > 0 ? Math.max(0.2, (4 / boilFps)).toFixed(2) + 's' : '999s';

        const brushDefs = '<defs><filter id="ag-brush-grit" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.16" numOctaves="2" result="n">' +
            (boilFps > 0 ? '<animate attributeName="seed" values="1;8;1" calcMode="discrete" dur="' + boilDur + '" repeatCount="indefinite"/>' : '') +
            '</feTurbulence><feDisplacementMap in="SourceGraphic" in2="n" scale="' + brushDisp + '"/></filter></defs>';

        const cutoutGrit = ov.gritAmt !== undefined ? ov.gritAmt : (id === 'photoCutoutBorder' ? 14 : 11);
        const cutoutDisp = (cutoutGrit * 0.28).toFixed(1);
        const tornDefs = '<svg width="0" height="0" style="position:absolute;"><defs><filter id="ag-torn-edge" x="-15%" y="-15%" width="130%" height="130%"><feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="3" result="t">' +
            (boilFps > 0 ? '<animate attributeName="seed" values="1;4;9;14;1" calcMode="discrete" dur="' + boilDur + '" repeatCount="indefinite"/>' : '') +
            '</feTurbulence><feDisplacementMap in="SourceGraphic" in2="t" scale="' + cutoutDisp + '"/></filter></defs></svg>';

        const bgEl = document.getElementById('fxcut-bg-layer') || document.getElementById('graph-bg-layer');
        let rawBgImg = (bgEl && bgEl.style && bgEl.style.backgroundImage) ? bgEl.style.backgroundImage : '';
        if (!rawBgImg && bgEl && window.getComputedStyle) {
            try {
                const computedBg = window.getComputedStyle(bgEl).backgroundImage;
                if (computedBg && computedBg !== 'none') rawBgImg = computedBg;
            } catch (eBg) {}
        }
        const sceneABg = rawBgImg
            ? ('background-image:' + rawBgImg + ';background-size:cover;background-position:center;')
            : 'background:radial-gradient(circle at 35% 35%, #461524 0%, #101118 100%);';
        const sceneBBg = rawBgImg
            ? ('background-image:' + rawBgImg + ';background-size:cover;background-position:center;filter:hue-rotate(155deg) saturate(1.25);')
            : 'background:radial-gradient(circle at 65% 35%, #14353e 0%, #0e1118 100%);';

        const durFrames = ov.durationFrames !== undefined ? ov.durationFrames : (AG.state.fxCutDurationFrames || 10);
        // Scale preview loop duration and active cut window based on CUT / DRAW DURATION (4f - 30f)
        const loopDurSec = Math.max(1.1, Math.min(3.2, 1.0 + (durFrames / 12) * 0.9)).toFixed(2) + 's';
        const brushDrawEndKT = Math.max(0.16, Math.min(0.68, (durFrames / 28))).toFixed(2);
        const powerMult = (ov.powerPct !== undefined ? ov.powerPct : 100) / 100;
        const blurMult = (ov.blurPct !== undefined ? ov.blurPct : 100) / 100;
        const stepTiming = boilFps > 0 ? ('steps(' + Math.max(4, Math.round(boilFps * 1.5)) + ')') : 'cubic-bezier(0.22,1,0.36,1)';

        const dualSceneHtml =
            '<div class="ag-scene-card ag-scene-a" style="' + sceneABg + '"><span class="ag-scene-sub">CLIP A</span><span class="ag-scene-title">SCENE 01</span></div>' +
            '<div class="ag-scene-card ag-scene-b" style="' + sceneBBg + '"><span class="ag-scene-sub">CLIP B</span><span class="ag-scene-title">SCENE 02</span></div>';

        // ═══════════════════════════════════════════════════════════════
        // SUB-TAB 1: BRUSH (100% 1:1 Match with AE Shape Layers & Dual Colors)
        // ═══════════════════════════════════════════════════════════════
        if (id === 'streetCrown') {
            stage.innerHTML =
                '<div style="display:flex;flex-direction:column;align-items:center;">' +
                '<svg width="78" height="44" viewBox="0 0 78 44" style="overflow:visible;margin-bottom:-3px;transform:scale(' + scaleMult + ');transform-origin:center bottom;">' + brushDefs +
                '<path filter="url(#ag-brush-grit)" d="M13 30 L7 8 L27 22 L39 3 L51 22 L71 8 L65 30 Z" fill="none" stroke="' + color + '" stroke-width="' + svgStroke + '" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="220" stroke-dashoffset="0">' +
                '<animate attributeName="stroke-dashoffset" values="220;0;0;220" keyTimes="0;' + brushDrawEndKT + ';0.85;1" dur="2.1s" repeatCount="indefinite"/>' +
                '</path>' +
                '<path filter="url(#ag-brush-grit)" d="M12 35 Q 39 33, 66 35" fill="none" stroke="' + color + '" stroke-width="' + svgStrokeSub + '" stroke-linecap="round" stroke-dasharray="90">' +
                '<animate attributeName="stroke-dashoffset" values="90;0;0;90" keyTimes="0;' + brushDrawEndKT + ';0.85;1" dur="2.1s" repeatCount="indefinite"/>' +
                '</path>' +
                '<path filter="url(#ag-brush-grit)" d="M16 40 Q 39 42, 62 39" fill="none" stroke="' + color2 + '" stroke-width="' + svgStrokeSub + '" stroke-linecap="round" stroke-dasharray="90">' +
                '<animate attributeName="stroke-dashoffset" values="90;0;0;90" keyTimes="0;' + brushDrawEndKT + ';0.85;1" dur="2.1s" repeatCount="indefinite"/>' +
                '</path>' +
                '</svg>' +
                '<span style="font-weight:800;font-size:18px;letter-spacing:2px;color:#fff;">YOUTH</span>' +
                '</div>';
        } else if (id === 'scribbleArrow') {
            stage.innerHTML =
                '<div style="display:flex;align-items:center;gap:6px;">' +
                '<svg width="86" height="44" viewBox="0 0 86 44" style="overflow:visible;transform:scale(' + scaleMult + ');">' + brushDefs +
                '<path filter="url(#ag-brush-grit)" d="M6 8 Q 38 38, 76 22" fill="none" stroke="' + color + '" stroke-width="' + svgStroke + '" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="110" stroke-dashoffset="0">' +
                '<animate attributeName="stroke-dashoffset" values="110;0;0;110" keyTimes="0;' + brushDrawEndKT + ';0.85;1" dur="2.1s" repeatCount="indefinite"/>' +
                '</path>' +
                '<path filter="url(#ag-brush-grit)" d="M60 12 L78 22 L62 33" fill="none" stroke="' + color2 + '" stroke-width="' + svgStroke + '" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="60" stroke-dashoffset="0">' +
                '<animate attributeName="stroke-dashoffset" values="60;60;0;0;60" keyTimes="0;0.15;' + brushDrawEndKT + ';0.85;1" dur="2.1s" repeatCount="indefinite"/>' +
                '</path>' +
                '</svg>' +
                '<span style="font-weight:800;font-size:17px;letter-spacing:2px;color:#fff;">SIGNAL</span>' +
                '</div>';
        } else if (id === 'emphasisRays') {
            stage.innerHTML =
                '<div style="position:relative;display:inline-flex;align-items:center;">' +
                '<span style="font-weight:800;font-size:19px;letter-spacing:2px;color:#fff;">WORSHIP</span>' +
                '<svg width="38" height="36" viewBox="0 0 38 36" style="margin-left:2px;margin-top:-18px;overflow:visible;transform:scale(' + scaleMult + ');transform-origin:left bottom;">' + brushDefs +
                '<path filter="url(#ag-brush-grit)" d="M4 26 L12 4 M12 34 L34 26" fill="none" stroke="' + color + '" stroke-width="' + svgStroke + '" stroke-linecap="round" stroke-dasharray="40">' +
                '<animate attributeName="stroke-dashoffset" values="40;0;0;40" keyTimes="0;' + brushDrawEndKT + ';0.82;1" dur="1.8s" repeatCount="indefinite"/>' +
                '</path>' +
                '<path filter="url(#ag-brush-grit)" d="M10 30 L28 12" fill="none" stroke="' + color2 + '" stroke-width="' + svgStroke + '" stroke-linecap="round" stroke-dasharray="40">' +
                '<animate attributeName="stroke-dashoffset" values="40;0;0;40" keyTimes="0;' + brushDrawEndKT + ';0.82;1" dur="1.8s" repeatCount="indefinite"/>' +
                '</path>' +
                '</svg>' +
                '</div>';
        } else if (id === 'crossPlusMarks') {
            stage.innerHTML =
                '<div style="display:flex;align-items:center;gap:14px;">' +
                '<svg width="26" height="26" viewBox="0 0 26 26" style="overflow:visible;margin-top:-16px;transform:rotate(-12deg) scale(' + scaleMult + ');">' + brushDefs +
                '<path filter="url(#ag-brush-grit)" d="M4 4 L22 22 M22 4 L4 22" fill="none" stroke="' + color + '" stroke-width="' + svgStroke + '" stroke-linecap="round" stroke-dasharray="60">' +
                '<animate attributeName="stroke-dashoffset" values="60;0;0;60" keyTimes="0;' + brushDrawEndKT + ';0.85;1" dur="1.9s" repeatCount="indefinite"/>' +
                '</path></svg>' +
                '<span style="font-weight:800;font-size:17px;letter-spacing:2px;color:#fff;">CONNECT</span>' +
                '<svg width="26" height="26" viewBox="0 0 26 26" style="overflow:visible;margin-bottom:-16px;transform:rotate(8deg) scale(' + scaleMult + ');">' + brushDefs +
                '<path filter="url(#ag-brush-grit)" d="M3 13 L23 13 M13 3 L13 23" fill="none" stroke="' + color2 + '" stroke-width="' + svgStroke + '" stroke-linecap="round" stroke-dasharray="60">' +
                '<animate attributeName="stroke-dashoffset" values="60;0;0;60" keyTimes="0;' + brushDrawEndKT + ';0.85;1" dur="1.9s" repeatCount="indefinite"/>' +
                '</path></svg>' +
                '</div>';
        } else if (id === 'scribbleUnderlineDraw') {
            stage.innerHTML =
                '<div style="display:flex;flex-direction:column;align-items:center;">' +
                '<span style="font-weight:800;font-size:18px;letter-spacing:2px;color:#fff;">GENERATION</span>' +
                '<svg width="132" height="20" viewBox="0 0 132 20" style="margin-top:-2px;overflow:visible;transform:scale(' + scaleMult + ');transform-origin:center top;">' + brushDefs +
                '<path filter="url(#ag-brush-grit)" d="M4 7 Q 52 2, 126 5" fill="none" stroke="' + color + '" stroke-width="' + svgStroke + '" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="140">' +
                '<animate attributeName="stroke-dashoffset" values="140;0;0;140" keyTimes="0;' + brushDrawEndKT + ';0.85;1" dur="2.1s" repeatCount="indefinite"/>' +
                '</path>' +
                '<path filter="url(#ag-brush-grit)" d="M120 11 Q 66 16, 16 14" fill="none" stroke="' + color2 + '" stroke-width="' + svgStrokeSub + '" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="140">' +
                '<animate attributeName="stroke-dashoffset" values="140;140;0;0;140" keyTimes="0;0.14;' + brushDrawEndKT + ';0.85;1" dur="2.1s" repeatCount="indefinite"/>' +
                '</path>' +
                '</svg>' +
                '</div>';
        } else if (id === 'haloCircle') {
            stage.innerHTML =
                '<div style="position:relative;display:inline-flex;align-items:center;justify-content:center;padding:10px 18px;">' +
                '<svg width="144" height="58" viewBox="0 0 144 58" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible;transform:scale(' + scaleMult + ');">' + brushDefs +
                '<ellipse filter="url(#ag-brush-grit)" cx="72" cy="29" rx="64" ry="22" fill="none" stroke="' + color + '" stroke-width="' + svgStroke + '" stroke-linecap="round" stroke-dasharray="290">' +
                '<animate attributeName="stroke-dashoffset" values="290;0;0;290" keyTimes="0;' + brushDrawEndKT + ';0.85;1" dur="2.1s" repeatCount="indefinite"/>' +
                '</ellipse>' +
                '<path filter="url(#ag-brush-grit)" d="M44 10 Q 108 6, 126 32 Q 110 50, 56 48" fill="none" stroke="' + color2 + '" stroke-width="' + svgStrokeSub + '" stroke-linecap="round" stroke-dasharray="200">' +
                '<animate attributeName="stroke-dashoffset" values="200;200;0;0;200" keyTimes="0;0.14;' + brushDrawEndKT + ';0.85;1" dur="2.1s" repeatCount="indefinite"/>' +
                '</path>' +
                '</svg>' +
                '<span style="position:relative;z-index:2;font-weight:800;font-size:17px;letter-spacing:2px;color:#fff;">FOCUS</span>' +
                '</div>';
        } else if (id === 'connectingLines') {
            const dotR = (3.8 * parseFloat(scaleMult)).toFixed(1);
            stage.innerHTML =
                '<div style="display:flex;align-items:center;gap:8px;">' +
                '<span style="font-size:9px;font-weight:800;padding:3px 6px;border:1px solid rgba(255,255,255,0.4);border-radius:3px;color:#fff;">LAYER A</span>' +
                '<svg width="78" height="28" viewBox="0 0 78 28" style="overflow:visible;transform:scale(' + scaleMult + ');">' + brushDefs +
                '<path filter="url(#ag-brush-grit)" d="M2 16 Q 39 2, 76 16" fill="none" stroke="' + color + '" stroke-width="' + svgStrokeSub + '" stroke-linecap="round" stroke-dasharray="6 5">' +
                '<animate attributeName="stroke-dashoffset" values="22;0" dur="' + Math.max(0.4, (durFrames / 10)).toFixed(2) + 's" repeatCount="indefinite"/>' +
                '</path>' +
                '<circle cx="2" cy="16" r="' + dotR + '" fill="' + color2 + '"/><circle cx="76" cy="16" r="' + dotR + '" fill="' + color2 + '"/>' +
                '</svg>' +
                '<span style="font-size:9px;font-weight:800;padding:3px 6px;border:1px solid rgba(255,255,255,0.4);border-radius:3px;color:#fff;">LAYER B</span>' +
                '</div>';

        // ═══════════════════════════════════════════════════════════════
        // SUB-TAB 2: CUTOUT (100% 1:1 Match with AE Shape Layers & 8 FPS Torn Boil)
        // ═══════════════════════════════════════════════════════════════
        } else if (id === 'tornPhotoCollage') {
            const rawGrit = ov.gritAmt !== undefined ? ov.gritAmt : 18;
            const ripBorder = Math.max(0, Math.round((ov.borderPx !== undefined ? ov.borderPx : 20) * 0.45));
            const tilt = ov.tiltDeg !== undefined ? ov.tiltDeg : 4.0;
            const shadDepth = ((ov.shadowPct !== undefined ? ov.shadowPct : 65) / 100).toFixed(2);
            const padVal = Math.round((ov.paddingPx !== undefined ? ov.paddingPx : 10) * 0.45);
            const dispScale = (rawGrit * 0.38).toFixed(1);
            const spreadFactor = ((ov.spreadPct !== undefined ? ov.spreadPct : 65) / 100);

            const card1Left = Math.round(20 - (1 - spreadFactor) * 16);
            const card2Right = Math.round(24 - (1 - spreadFactor) * 18);

            const collageFilter = '<svg width="0" height="0" style="position:absolute;"><defs>' +
                '<filter id="ag-scrap-tear" x="-20%" y="-20%" width="140%" height="140%">' +
                '<feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves="4" result="t">' +
                (boilFps > 0 ? '<animate attributeName="seed" values="3;9;17;24;3" calcMode="discrete" dur="' + boilDur + '" repeatCount="indefinite"/>' : '') +
                '</feTurbulence>' +
                '<feDisplacementMap in="SourceGraphic" in2="t" scale="' + dispScale + '"/>' +
                '</filter></defs></svg>';

            stage.innerHTML = collageFilter +
                '<div style="position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:center;overflow:hidden;">' +
                // Card 1 (Left background layer): tilted -tilt * 1.25 deg, scaled 0.94
                '<div style="position:absolute;left:' + card1Left + 'px;top:10px;width:105px;height:75px;padding:' + ripBorder + 'px;background:' + color + ';filter:url(#ag-scrap-tear);box-shadow:0 8px 18px rgba(0,0,0,' + shadDepth + ');transform:rotate(' + (-tilt * 1.25).toFixed(1) + 'deg) scale(0.94);opacity:0.92;">' +
                '<div style="width:100%;height:100%;background:#222;display:flex;flex-direction:column;align-items:center;justify-content:center;' + sceneABg + '">' +
                '<span style="font-size:8px;font-weight:800;letter-spacing:1px;color:#fff;background:rgba(0,0,0,0.6);padding:2px 4px;border-radius:2px;">PHOTO 1</span>' +
                '</div></div>' +

                // Card 2 (Right foreground layer): tilted +tilt * 1.1 deg, scaled 1.05, overlapping Card 1
                '<div style="position:absolute;right:' + card2Right + 'px;top:12px;z-index:2;width:116px;height:82px;padding:' + (ripBorder + padVal) + 'px;background:' + color + ';filter:url(#ag-scrap-tear);box-shadow:0 12px 24px rgba(0,0,0,' + Math.min(1, shadDepth * 1.15).toFixed(2) + ');transform:rotate(' + (tilt * 1.1).toFixed(1) + 'deg) scale(1.05);">' +
                '<div style="width:100%;height:100%;background:#1e1e24;display:flex;flex-direction:column;align-items:center;justify-content:center;' + sceneBBg + '">' +
                '<span style="font-size:8.5px;font-weight:900;letter-spacing:1px;color:#fff;background:rgba(0,0,0,0.65);padding:2px 6px;border-radius:2px;">PHOTO 2</span>' +
                '</div></div>' +

                '</div>';
        } else if (id === 'autoPaperBackplate') {
            const padPx = Math.round((ov.paddingPx !== undefined ? ov.paddingPx : 24) * 0.45);
            const bdrPx = Math.max(0, Math.round((ov.borderPx !== undefined ? ov.borderPx : 3) * 0.75));
            const tilt = ov.tiltDeg !== undefined ? ov.tiltDeg : -2;
            stage.innerHTML = tornDefs +
                '<div style="position:relative;display:inline-flex;align-items:center;justify-content:center;padding:' + padPx + 'px ' + Math.round(padPx * 1.9) + 'px;">' +
                '<div style="position:absolute;inset:0;background:' + color + ';border:' + bdrPx + 'px dashed ' + color2 + ';transform:rotate(' + tilt + 'deg);filter:url(#ag-torn-edge);box-shadow:0 5px 14px rgba(0,0,0,0.6);"></div>' +
                '<span style="position:relative;z-index:2;font-weight:800;font-size:16px;letter-spacing:2px;color:#fff;text-shadow:0 1px 4px rgba(0,0,0,0.75);">PAPER BLOCK</span>' +
                '</div>';
        } else if (id === 'photoCutoutBorder') {
            // PADDING = Inner Dark Matte Padding; FRAME BORDER = Outer Polaroid White Frame (all 4 sides + bottom lip)
            const rawPad = ov.paddingPx !== undefined ? ov.paddingPx : 18;
            const rawBdr = ov.borderPx !== undefined ? ov.borderPx : 16;
            const mattePadY = Math.max(2, Math.round(rawPad * 0.34));
            const mattePadX = Math.max(5, Math.round(rawPad * 0.72));
            const frameTop = Math.max(0, Math.round(rawBdr * 0.45));
            const frameSide = Math.max(0, Math.round(rawBdr * 0.55));
            const frameBot = Math.max(0, Math.round(rawBdr * 0.78));
            const tilt = ov.tiltDeg !== undefined ? ov.tiltDeg : 0;
            stage.innerHTML = tornDefs +
                '<div style="position:relative;display:inline-flex;align-items:center;justify-content:center;padding:' + frameTop + 'px ' + frameSide + 'px ' + frameBot + 'px ' + frameSide + 'px;transform:rotate(' + tilt + 'deg);">' +
                '<div style="position:absolute;inset:0;background:' + color + ';filter:url(#ag-torn-edge);box-shadow:3px 5px 14px rgba(0,0,0,0.65);"></div>' +
                '<div style="position:relative;z-index:2;background:' + color2 + ';padding:' + mattePadY + 'px ' + mattePadX + 'px;color:#fff;font-size:11px;font-weight:800;letter-spacing:1.5px;">PHOTO / TEXT</div>' +
                '</div>';
        } else if (id === 'maskingTape') {
            const padPx = Math.round((ov.paddingPx !== undefined ? ov.paddingPx : 20) * 0.45);
            const tapeH = Math.max(4, Math.round((ov.borderPx !== undefined ? ov.borderPx : 12)));
            const tilt = ov.tiltDeg !== undefined ? ov.tiltDeg : 0;
            stage.innerHTML = tornDefs +
                '<div style="position:relative;display:inline-flex;align-items:center;justify-content:center;padding:' + padPx + 'px ' + Math.round(padPx * 1.9) + 'px;transform:rotate(' + tilt + 'deg);">' +
                '<div style="position:absolute;inset:0;background:' + color2 + ';border:1.5px solid rgba(255,255,255,0.22);filter:url(#ag-torn-edge);box-shadow:0 5px 16px rgba(0,0,0,0.6);"></div>' +
                '<div style="position:absolute;z-index:3;top:-6px;left:-10px;width:34px;height:' + tapeH + 'px;background:' + color + ';opacity:0.88;transform:rotate(-32deg);filter:url(#ag-torn-edge);"></div>' +
                '<div style="position:absolute;z-index:3;bottom:-6px;right:-10px;width:34px;height:' + tapeH + 'px;background:' + color + ';opacity:0.88;transform:rotate(-32deg);filter:url(#ag-torn-edge);"></div>' +
                '<span style="position:relative;z-index:2;font-weight:800;font-size:14px;letter-spacing:2px;color:#fff;">TAPED CUTOUT</span>' +
                '</div>';
        } else if (id === 'stampFrameCutout') {
            const padPx = Math.round((ov.paddingPx !== undefined ? ov.paddingPx : 20) * 0.45);
            const bdrPx = Math.max(1, Math.round((ov.borderPx !== undefined ? ov.borderPx : 3) * 0.85));
            const tilt = ov.tiltDeg !== undefined ? ov.tiltDeg : -2;
            stage.innerHTML = tornDefs +
                '<div style="position:relative;display:inline-flex;align-items:center;justify-content:center;padding:' + (padPx + 4) + 'px ' + Math.round(padPx * 2.1 + 6) + 'px;transform:rotate(' + tilt + 'deg);">' +
                '<div style="position:absolute;inset:0;background:' + color + ';border:' + bdrPx + 'px dotted ' + color2 + ';filter:url(#ag-torn-edge);box-shadow:3px 5px 14px rgba(0,0,0,0.6);"></div>' +
                '<div style="position:relative;z-index:2;padding:3px 8px;border:1px solid ' + color2 + ';color:' + color2 + ';font-weight:900;font-size:12px;letter-spacing:2px;">STAMP CUT</div>' +
                '</div>';
        } else if (id === 'ransomWordHighlight') {
            const padPx = Math.round((ov.paddingPx !== undefined ? ov.paddingPx : 14) * 0.45);
            const bdrPx = Math.max(0, Math.round((ov.borderPx !== undefined ? ov.borderPx : 3) * 0.75));
            const tilt = ov.tiltDeg !== undefined ? ov.tiltDeg : -2;
            stage.innerHTML = tornDefs +
                '<div style="position:relative;display:inline-flex;align-items:center;justify-content:center;padding:' + padPx + 'px ' + Math.round(padPx * 2.4) + 'px;">' +
                '<div style="position:absolute;inset:0;background:' + color + ';border:' + bdrPx + 'px solid ' + color2 + ';transform:rotate(' + tilt + 'deg);filter:url(#ag-torn-edge);box-shadow:2px 4px 10px rgba(0,0,0,0.5);"></div>' +
                '<span style="position:relative;z-index:2;font-weight:900;font-size:16px;letter-spacing:2px;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,0.8);">ONE HEART</span>' +
                '</div>';
        } else if (id === 'cloneEchoRepeat') {
            const echoCount = ov.echoCount !== undefined ? ov.echoCount : 4;
            const spacingPct = ov.echoSpacingPct !== undefined ? ov.echoSpacingPct : 45;
            const lineH = Math.max(0.55, Math.min(1.15, 0.5 + (spacingPct / 180))).toFixed(2);
            const sw = Math.max(0.8, ((ov.strokeWidth !== undefined ? ov.strokeWidth : 2) * 0.55)).toFixed(1);
            let echoesHtml = '<span style="font-weight:800;font-size:14px;letter-spacing:2px;color:#fff;">YESHUA</span>';
            for (let eIdx = 1; eIdx <= echoCount; eIdx++) {
                const c = (eIdx % 2 === 1) ? color : color2;
                const op = Math.max(0.22, (1 - eIdx * 0.17)).toFixed(2);
                echoesHtml += '<span style="font-weight:800;font-size:14px;letter-spacing:2px;color:transparent;-webkit-text-stroke:' + sw + 'px ' + c + ';opacity:' + op + ';">YESHUA</span>';
            }
            stage.innerHTML =
                '<div style="display:flex;flex-direction:column;align-items:center;line-height:' + lineH + ';">' +
                echoesHtml +
                '</div>';

        // ═══════════════════════════════════════════════════════════════
        // SUB-TAB 3: TRANSITION (100% Live-Reactive to CUT DURATION, IMPACT POWER, BLUR/GLOW & BOIL!)
        // ═══════════════════════════════════════════════════════════════
        } else if (id === 'flashScalePunch') {
            const scPeak = (1 + 0.22 * powerMult).toFixed(3);
            const flashOp = Math.min(1, 0.92 * blurMult).toFixed(2);
            const flBlur = (1.5 * blurMult).toFixed(1);
            const dynStyle = '<style>' +
                '@keyframes agDynFlashScale{0%,30%{transform:scale(1);filter:blur(0px);}48%{transform:scale(' + scPeak + ');filter:blur(' + flBlur + 'px);}68%,100%{transform:scale(1);filter:blur(0px);}}' +
                '@keyframes agDynFlashOv{0%,34%{opacity:0;}48%{opacity:' + flashOp + ';}64%,100%{opacity:0;}}' +
                '</style>';
            stage.innerHTML = dynStyle +
                '<div class="ag-trans-stage">' +
                '<div class="ag-trans-viewport" style="animation:agDynFlashScale ' + loopDurSec + ' ' + stepTiming + ' infinite;">' + dualSceneHtml + '</div>' +
                '<div style="position:absolute;inset:0;background:#ffffff;pointer-events:none;animation:agDynFlashOv ' + loopDurSec + ' ease-in-out infinite;"></div>' +
                '</div>';
        } else if (id === 'zoomBurstCut') {
            const zSc = (1 + 0.38 * powerMult).toFixed(3);
            const zRot = (-4.5 * powerMult).toFixed(1);
            const zBlur = (3.2 * blurMult).toFixed(1);
            const zBri = (1 + 0.35 * blurMult).toFixed(2);
            const dynStyle = '<style>' +
                '@keyframes agDynZoomBurst{0%,28%{transform:scale(1) rotate(0deg);filter:blur(0px) brightness(1);}48%{transform:scale(' + zSc + ') rotate(' + zRot + 'deg);filter:blur(' + zBlur + 'px) brightness(' + zBri + ');}68%,100%{transform:scale(1) rotate(0deg);filter:blur(0px) brightness(1);}}' +
                '</style>';
            stage.innerHTML = dynStyle +
                '<div class="ag-trans-stage">' +
                '<div class="ag-trans-viewport" style="animation:agDynZoomBurst ' + loopDurSec + ' ' + stepTiming + ' infinite;">' + dualSceneHtml + '</div>' +
                '</div>';
        } else if (id === 'whipSlashCut') {
            const wBlur = (6.0 * blurMult).toFixed(1);
            const wSkew = (-8 * powerMult).toFixed(1);
            const wStretch = (1 + 0.12 * powerMult).toFixed(2);
            const dynStyle = '<style>' +
                '@keyframes agDynWhipBlurH{0%,30%{filter:blur(0px);transform:scaleX(1) skewX(0deg);}48%{filter:blur(' + wBlur + 'px);transform:scaleX(' + wStretch + ') skewX(' + wSkew + 'deg);}66%,100%{filter:blur(0px);transform:scaleX(1) skewX(0deg);}}' +
                '</style>';
            stage.innerHTML = dynStyle +
                '<div class="ag-trans-stage" style="animation:agDynWhipBlurH ' + loopDurSec + ' ease-in-out infinite;">' +
                '<div style="position:absolute;top:0;left:0;width:200%;height:100%;display:flex;animation:agTransWhipStripH ' + loopDurSec + ' linear infinite;">' +
                '<div class="ag-scene-card" style="position:relative;width:50%;height:100%;' + sceneABg + '"><span class="ag-scene-sub">CLIP A</span><span class="ag-scene-title">SCENE 01</span></div>' +
                '<div class="ag-scene-card ag-scene-b" style="position:relative;width:50%;height:100%;animation:none;opacity:1;' + sceneBBg + '"><span class="ag-scene-sub">CLIP B</span><span class="ag-scene-title">SCENE 02</span></div>' +
                '</div>' +
                '</div>';
        } else if (id === 'whipVerticalCut') {
            const vBlur = (5.5 * blurMult).toFixed(1);
            const vStretch = (1 + 0.12 * powerMult).toFixed(2);
            const dynStyle = '<style>' +
                '@keyframes agDynWhipBlurV{0%,30%{filter:blur(0px);transform:scaleY(1);}48%{filter:blur(' + vBlur + 'px);transform:scaleY(' + vStretch + ');}66%,100%{filter:blur(0px);transform:scaleY(1);}}' +
                '</style>';
            stage.innerHTML = dynStyle +
                '<div class="ag-trans-stage" style="animation:agDynWhipBlurV ' + loopDurSec + ' ease-in-out infinite;">' +
                '<div style="position:absolute;top:0;left:0;width:100%;height:200%;display:flex;flex-direction:column;animation:agTransWhipStripV ' + loopDurSec + ' linear infinite;">' +
                '<div class="ag-scene-card" style="position:relative;width:100%;height:50%;' + sceneABg + '"><span class="ag-scene-sub">CLIP A</span><span class="ag-scene-title">SCENE 01</span></div>' +
                '<div class="ag-scene-card ag-scene-b" style="position:relative;width:100%;height:50%;animation:none;opacity:1;' + sceneBBg + '"><span class="ag-scene-sub">CLIP B</span><span class="ag-scene-title">SCENE 02</span></div>' +
                '</div>' +
                '</div>';
        } else if (id === 'glitchTearCut') {
            const gShift1 = Math.round(28 * powerMult);
            const gShift2 = Math.round(24 * powerMult);
            const gShift3 = Math.round(34 * powerMult);
            const gRgb = Math.round(6 * blurMult);
            const gBri = (1 + 0.45 * blurMult).toFixed(2);
            const dynStyle = '<style>' +
                '@keyframes agDynGlitchOdd{0%,34%{transform:translateX(0);filter:none;}38%{transform:translateX(-' + gShift1 + 'px);filter:drop-shadow(' + gRgb + 'px 0 0 #ff1e56) drop-shadow(-' + gRgb + 'px 0 0 #00f5d4);}44%{transform:translateX(' + gShift2 + 'px) scaleX(1.04);filter:drop-shadow(-' + gRgb + 'px 0 0 #ff1e56) brightness(' + gBri + ');}50%{transform:translateX(-' + Math.round(gShift1 * 0.6) + 'px);filter:drop-shadow(' + gRgb + 'px 0 0 #00f5d4);}56%{transform:translateX(' + Math.round(gShift2 * 0.5) + 'px);}62%,100%{transform:translateX(0);filter:none;}}' +
                '@keyframes agDynGlitchEven{0%,34%{transform:translateX(0);filter:none;}38%{transform:translateX(' + gShift2 + 'px);filter:drop-shadow(-' + gRgb + 'px 0 0 #00f5d4) drop-shadow(' + gRgb + 'px 0 0 #ff1e56);}44%{transform:translateX(-' + gShift3 + 'px) scaleX(1.05);filter:drop-shadow(' + gRgb + 'px 0 0 #ff1e56) brightness(' + gBri + ');}50%{transform:translateX(' + Math.round(gShift1 * 0.7) + 'px);}56%{transform:translateX(-' + Math.round(gShift2 * 0.5) + 'px);}62%,100%{transform:translateX(0);filter:none;}}' +
                '@keyframes agDynGlitchMid{0%,34%{transform:translateX(0);filter:none;}38%{transform:translateX(' + Math.round(gShift1 * 0.6) + 'px);}44%{transform:translateX(-' + gShift2 + 'px) scaleX(1.06);filter:drop-shadow(' + (gRgb + 2) + 'px 0 0 #00f5d4) drop-shadow(-' + (gRgb + 2) + 'px 0 0 #ff1e56) brightness(' + gBri + ');}50%{transform:translateX(' + gShift3 + 'px);}56%{transform:translateX(-' + Math.round(gShift1 * 0.4) + 'px);}62%,100%{transform:translateX(0);filter:none;}}' +
                '</style>';
            stage.innerHTML = dynStyle +
                '<div class="ag-trans-stage" style="flex-direction:column;gap:0;">' +
                '<div style="position:relative;width:100%;height:24px;overflow:hidden;animation:agDynGlitchOdd ' + loopDurSec + ' steps(1) infinite;"><div style="position:absolute;top:0;left:0;width:100%;height:120px;">' + dualSceneHtml + '</div></div>' +
                '<div style="position:relative;width:100%;height:24px;overflow:hidden;animation:agDynGlitchEven ' + loopDurSec + ' steps(1) infinite;"><div style="position:absolute;top:-24px;left:0;width:100%;height:120px;">' + dualSceneHtml + '</div></div>' +
                '<div style="position:relative;width:100%;height:24px;overflow:hidden;animation:agDynGlitchMid ' + loopDurSec + ' steps(1) infinite;"><div style="position:absolute;top:-48px;left:0;width:100%;height:120px;">' + dualSceneHtml + '</div></div>' +
                '<div style="position:relative;width:100%;height:24px;overflow:hidden;animation:agDynGlitchEven ' + loopDurSec + ' steps(1) infinite;"><div style="position:absolute;top:-72px;left:0;width:100%;height:120px;">' + dualSceneHtml + '</div></div>' +
                '<div style="position:relative;width:100%;height:24px;overflow:hidden;animation:agDynGlitchOdd ' + loopDurSec + ' steps(1) infinite;"><div style="position:absolute;top:-96px;left:0;width:100%;height:120px;">' + dualSceneHtml + '</div></div>' +
                '</div>';
        } else if (id === 'shakeImpactCut') {
            const sAmp = (18 * powerMult).toFixed(1);
            const sAmp2 = (14 * powerMult).toFixed(1);
            const sAmp3 = (9 * powerMult).toFixed(1);
            const sSc = (1 + 0.22 * powerMult).toFixed(3);
            const sRot = (3.2 * powerMult).toFixed(1);
            const sBlur = (2.5 * blurMult).toFixed(1);
            const sBri = (1 + 0.35 * blurMult).toFixed(2);
            const dynStyle = '<style>' +
                '@keyframes agDynShakeImpact{' +
                '0%,32%{transform:translate(0,0) scale(1) rotate(0deg);filter:blur(0px) brightness(1);}' +
                '40%{transform:translate(-' + sAmp + 'px,' + sAmp2 + 'px) scale(' + sSc + ') rotate(-' + sRot + 'deg);filter:blur(' + sBlur + 'px) brightness(' + sBri + ');}' +
                '45%{transform:translate(' + sAmp + 'px,-' + sAmp2 + 'px) scale(' + sSc + ') rotate(' + sRot + 'deg);filter:blur(' + sBlur + 'px);}' +
                '50%{transform:translate(-' + sAmp2 + 'px,-' + sAmp3 + 'px) scale(' + (1 + 0.15 * powerMult).toFixed(3) + ') rotate(-' + (1.8 * powerMult).toFixed(1) + 'deg);}' +
                '56%{transform:translate(' + sAmp3 + 'px,' + sAmp3 + 'px) scale(' + (1 + 0.08 * powerMult).toFixed(3) + ') rotate(' + (1.0 * powerMult).toFixed(1) + 'deg);filter:blur(0px);}' +
                '66%,100%{transform:translate(0,0) scale(1) rotate(0deg);filter:blur(0px) brightness(1);}' +
                '}' +
                '</style>';
            stage.innerHTML = dynStyle +
                '<div class="ag-trans-stage">' +
                '<div class="ag-trans-viewport" style="animation:agDynShakeImpact ' + loopDurSec + ' ' + (boilFps > 0 ? stepTiming : 'ease-out') + ' infinite;">' + dualSceneHtml + '</div>' +
                '</div>';
        } else if (id === 'lightFlareSweep') {
            const blurPx = Math.max(2, Math.round(10 * blurMult));
            const beamW = Math.max(55, Math.round(130 * powerMult));
            const flSc = (1 + 0.10 * powerMult).toFixed(3);
            const flBri = (1 + 0.55 * blurMult).toFixed(2);
            const dynStyle = '<style>' +
                '@keyframes agDynFlarePush{0%,26%{transform:scale(1);filter:brightness(1) blur(0px);}48%{transform:scale(' + flSc + ');filter:brightness(' + flBri + ') blur(' + (2.0 * blurMult).toFixed(1) + 'px);}72%,100%{transform:scale(1);filter:brightness(1) blur(0px);}}' +
                '</style>';
            stage.innerHTML = dynStyle +
                '<div class="ag-trans-stage">' +
                '<div class="ag-trans-viewport" style="animation:agDynFlarePush ' + loopDurSec + ' ease-in-out infinite;">' + dualSceneHtml + '</div>' +
                '<div style="position:absolute;top:-40%;left:-35%;width:' + beamW + 'px;height:180%;margin-left:-' + Math.round(beamW / 2) + 'px;transform:rotate(-22deg);background:linear-gradient(90deg, transparent 0%, ' + color2 + ' 24%, ' + color + ' 48%, #ffffff 52%, ' + color + ' 58%, ' + color2 + ' 78%, transparent 100%);filter:blur(' + blurPx + 'px);mix-blend-mode:screen;pointer-events:none;animation:agTransFlareBeam ' + loopDurSec + ' ease-in-out infinite;"></div>' +
                '</div>';
        } else if (id === 'spinSlashCut') {
            const spSc = (1 + 0.34 * powerMult).toFixed(3);
            const spRot = (22 * powerMult).toFixed(1);
            const spBlur = (3.2 * blurMult).toFixed(1);
            const dynStyle = '<style>' +
                '@keyframes agDynSpinVortex{0%,28%{transform:scale(1) rotate(0deg);filter:blur(0px);}48%{transform:scale(' + spSc + ') rotate(' + spRot + 'deg);filter:blur(' + spBlur + 'px);}68%,100%{transform:scale(1) rotate(0deg);filter:blur(0px);}}' +
                '</style>';
            stage.innerHTML = dynStyle +
                '<div class="ag-trans-stage">' +
                '<div class="ag-trans-viewport" style="animation:agDynSpinVortex ' + loopDurSec + ' ' + stepTiming + ' infinite;">' + dualSceneHtml + '</div>' +
                '</div>';
        } else if (id === 'shutterStrobeCut') {
            const stSc = (1 + 0.14 * powerMult).toFixed(3);
            const stBriHi = (1 + 1.15 * blurMult).toFixed(2);
            const stBriLo = Math.max(0.3, (1 - 0.35 * blurMult)).toFixed(2);
            const dynStyle = '<style>' +
                '@keyframes agDynShutterJump{' +
                '0%,34%{transform:scale(1);filter:brightness(1) contrast(1);}' +
                '38%{transform:scale(' + stSc + ');filter:brightness(' + stBriHi + ') contrast(1.4);}' +
                '42%{transform:scale(1);filter:brightness(' + stBriLo + ') contrast(1.2);}' +
                '46%{transform:scale(' + stSc + ');filter:brightness(' + stBriHi + ') contrast(1.45);}' +
                '50%{transform:scale(1);filter:brightness(' + stBriLo + ') contrast(1.2);}' +
                '54%{transform:scale(' + stSc + ');filter:brightness(' + stBriHi + ') contrast(1.35);}' +
                '58%,100%{transform:scale(1);filter:brightness(1) contrast(1);}' +
                '}' +
                '</style>';
            stage.innerHTML = dynStyle +
                '<div class="ag-trans-stage">' +
                '<div class="ag-trans-viewport" style="animation:agDynShutterJump ' + loopDurSec + ' steps(1) infinite;">' + dualSceneHtml + '</div>' +
                '</div>';
        } else if (id === 'chromaticRgbCut') {
            const prSc = (1 + 0.20 * powerMult).toFixed(3);
            const prRot = (3.5 * powerMult).toFixed(1);
            const prSplit = Math.round(7 * blurMult);
            const prBlur = (2.2 * blurMult).toFixed(1);
            const dynStyle = '<style>' +
                '@keyframes agDynPrismCut{' +
                '0%,30%{transform:scale(1) rotate(0deg);filter:blur(0px);text-shadow:none;}' +
                '48%{transform:scale(' + prSc + ') rotate(' + prRot + 'deg);filter:blur(' + prBlur + 'px) contrast(1.18);text-shadow:-' + prSplit + 'px 0 rgba(255,48,80,0.9),' + prSplit + 'px 0 rgba(48,220,255,0.9);}' +
                '68%,100%{transform:scale(1) rotate(0deg);filter:blur(0px);text-shadow:none;}' +
                '}' +
                '</style>';
            stage.innerHTML = dynStyle +
                '<div class="ag-trans-stage">' +
                '<div class="ag-trans-viewport" style="animation:agDynPrismCut ' + loopDurSec + ' ' + stepTiming + ' infinite;">' + dualSceneHtml + '</div>' +
                '</div>';
        } else if (id === 'zineMasterLook') {
            const grainPct = ov.grainPct !== undefined ? ov.grainPct : 8;
            const grainOp = Math.min(0.85, (grainPct / 16)).toFixed(2);
            const bdrGrit = ov.borderPx !== undefined ? ov.borderPx : 8;
            const insetShad = Math.round(bdrGrit * 0.9);
            stage.innerHTML = tornDefs +
                '<div class="ag-trans-stage">' +
                '<div class="ag-scene-card" style="filter:url(#ag-torn-edge);box-shadow:inset 0 0 0 ' + Math.max(0, Math.round(bdrGrit * 0.35)) + 'px rgba(0,0,0,0.65), inset 0 0 ' + insetShad + 'px rgba(0,0,0,0.85);' + sceneABg + '">' +
                '<span class="ag-scene-sub">MASTER ADJ • WORK AREA</span>' +
                '<span class="ag-scene-title" style="font-size:16px;">' + (boilFps || 12) + ' FPS + GRAIN</span>' +
                '</div>' +
                '<div style="position:absolute;inset:-12px;background-image:radial-gradient(rgba(255,255,255,0.28) 1px, transparent 0);background-size:8px 8px;opacity:' + grainOp + ';pointer-events:none;animation:agZineGrainShift 0.33s steps(1) infinite;"></div>' +
                '</div>';
        }
    }

    function renderFxCutPresetTweakSliders(preset) {
        const grid = document.getElementById('fxcut-tweak-sliders-grid');
        if (!grid || !preset) return;
        grid.innerHTML = '';

        const overrides = getFxCutOverrides(preset.id);

        function addFxSliderCol(label, displayVal, min, max, step, currentVal, onChange, unit) {
            const col = document.createElement('div');
            col.className = 'text-tweak-col';

            const row = document.createElement('div');
            row.className = 'text-tweak-row';

            const lbl = document.createElement('span');
            lbl.className = 'text-tweak-label';
            lbl.textContent = label;

            const valSpan = document.createElement('span');
            valSpan.className = 'text-tweak-val';
            valSpan.textContent = displayVal;

            row.appendChild(lbl);
            row.appendChild(valSpan);

            const slider = document.createElement('input');
            slider.type = 'range';
            slider.className = 'param-slider';
            slider.min = min;
            slider.max = max;
            slider.step = step;
            slider.value = currentVal;

            slider.addEventListener('input', function (e) {
                const num = parseFloat(e.target.value);
                valSpan.textContent = num + (unit || '');
                if (typeof AG.syncSliderFill === 'function') AG.syncSliderFill(slider);
                onChange(num);
                updateFxCutPreview();
            });

            col.appendChild(row);
            col.appendChild(slider);
            grid.appendChild(col);
            if (typeof AG.syncSliderFill === 'function') AG.syncSliderFill(slider);
        }

        if (preset.category === 'doodle') {
            const defDur = preset.defaultDurationFrames || 10;
            const curDur = overrides.durationFrames !== undefined ? overrides.durationFrames : defDur;
            addFxSliderCol('DRAW DURATION', curDur + 'f', 2, 30, 1, curDur, function (val) {
                overrides.durationFrames = val;
                AG.state.fxCutDurationFrames = val;
            }, 'f');

            const curStroke = overrides.strokeWidth !== undefined ? overrides.strokeWidth : 8;
            addFxSliderCol('BRUSH SIZE', curStroke + 'px', 2, 24, 1, curStroke, function (val) {
                overrides.strokeWidth = val;
            }, 'px');

            const curScale = overrides.scalePct !== undefined ? overrides.scalePct : 100;
            addFxSliderCol('BRUSH SCALE', curScale + '%', 50, 200, 5, curScale, function (val) {
                overrides.scalePct = val;
            }, '%');

            const curGrit = overrides.gritAmt !== undefined ? overrides.gritAmt : 3;
            addFxSliderCol('EDGE GRIT', String(curGrit), 0, 12, 0.5, curGrit, function (val) {
                overrides.gritAmt = val;
            }, '');
        } else if (preset.category === 'cutout') {
            if (preset.id === 'tornPhotoCollage') {
                const curGrit = overrides.gritAmt !== undefined ? overrides.gritAmt : 18;
                addFxSliderCol('TEAR RUGGED', String(curGrit), 0, 36, 1, curGrit, function (val) {
                    overrides.gritAmt = val;
                }, '');

                const curBdr = overrides.borderPx !== undefined ? overrides.borderPx : 20;
                addFxSliderCol('WHITE BORDER', curBdr + 'px', 0, 50, 1, curBdr, function (val) {
                    overrides.borderPx = val;
                }, 'px');

                const curTilt = overrides.tiltDeg !== undefined ? overrides.tiltDeg : 4.0;
                addFxSliderCol('COLLAGE TILT', curTilt + '°', 0, 15, 0.5, curTilt, function (val) {
                    overrides.tiltDeg = val;
                }, '°');

                const curCorners = overrides.echoCount !== undefined ? overrides.echoCount : 2;
                addFxSliderCol('CORNER RIPS', curCorners + ' Rips', 0, 4, 1, curCorners, function (val) {
                    overrides.echoCount = val;
                }, '');

                const curSeed = overrides.seedVal !== undefined ? overrides.seedVal : 7;
                addFxSliderCol('RANDOM SEED', '#' + curSeed, 1, 50, 1, curSeed, function (val) {
                    overrides.seedVal = val;
                }, '');

                const curShad = overrides.shadowPct !== undefined ? overrides.shadowPct : 65;
                addFxSliderCol('SHADOW DEPTH', curShad + '%', 0, 100, 5, curShad, function (val) {
                    overrides.shadowPct = val;
                }, '%');
            } else if (preset.id === 'cloneEchoRepeat') {
                const curCount = overrides.echoCount !== undefined ? overrides.echoCount : 4;
                addFxSliderCol('ECHO COUNT', curCount + 'x', 2, 6, 1, curCount, function (val) {
                    overrides.echoCount = val;
                }, 'x');

                const curSpace = overrides.echoSpacingPct !== undefined ? overrides.echoSpacingPct : 45;
                addFxSliderCol('ECHO SPACING', curSpace + '%', 20, 100, 5, curSpace, function (val) {
                    overrides.echoSpacingPct = val;
                }, '%');

                const curStroke = overrides.strokeWidth !== undefined ? overrides.strokeWidth : 2;
                addFxSliderCol('STROKE WIDTH', curStroke + 'px', 1, 8, 0.5, curStroke, function (val) {
                    overrides.strokeWidth = val;
                }, 'px');

                const curLag = overrides.echoDelayFrames !== undefined ? overrides.echoDelayFrames : 2;
                addFxSliderCol('DELAY LAG', curLag + 'f', 1, 6, 1, curLag, function (val) {
                    overrides.echoDelayFrames = val;
                }, 'f');
            } else {
                const defPad = preset.id === 'ransomWordHighlight' ? 14 : (preset.id === 'autoPaperBackplate' ? 24 : 18);
                const curPad = overrides.paddingPx !== undefined ? overrides.paddingPx : defPad;
                addFxSliderCol('PADDING', curPad + 'px', 4, 64, 2, curPad, function (val) {
                    overrides.paddingPx = val;
                }, 'px');

                const defBdr = preset.id === 'photoCutoutBorder' ? 16 : (preset.id === 'maskingTape' ? 12 : 3);
                const bdrLabel = preset.id === 'photoCutoutBorder' ? 'FRAME BORDER' : (preset.id === 'maskingTape' ? 'TAPE WIDTH' : 'BORDER SIZE');
                const curBdr = overrides.borderPx !== undefined ? overrides.borderPx : defBdr;
                addFxSliderCol(bdrLabel, curBdr + 'px', 0, 36, 1, curBdr, function (val) {
                    overrides.borderPx = val;
                }, 'px');

                const defTilt = (preset.id === 'ransomWordHighlight' || preset.id === 'autoPaperBackplate') ? -2 : 0;
                const curTilt = overrides.tiltDeg !== undefined ? overrides.tiltDeg : defTilt;
                addFxSliderCol('TILT ANGLE', curTilt + '°', -20, 20, 0.5, curTilt, function (val) {
                    overrides.tiltDeg = val;
                }, '°');

                const defGrit = preset.id === 'photoCutoutBorder' ? 14 : 11;
                const curGrit = overrides.gritAmt !== undefined ? overrides.gritAmt : defGrit;
                addFxSliderCol('TORN GRIT', String(curGrit), 0, 24, 1, curGrit, function (val) {
                    overrides.gritAmt = val;
                }, '');
            }
        } else if (preset.category === 'transition') {
            if (preset.id === 'zineMasterLook') {
                const curGrain = overrides.grainPct !== undefined ? overrides.grainPct : 8;
                addFxSliderCol('FILM GRAIN', curGrain + '%', 0, 25, 0.5, curGrain, function (val) {
                    overrides.grainPct = val;
                }, '%');

                const curGrit = overrides.gritAmt !== undefined ? overrides.gritAmt : 6;
                addFxSliderCol('WARP BOIL', String(curGrit), 0, 18, 1, curGrit, function (val) {
                    overrides.gritAmt = val;
                }, '');

                const curBdr = overrides.borderPx !== undefined ? overrides.borderPx : 8;
                addFxSliderCol('FRAME GRIT', curBdr + 'px', 0, 24, 1, curBdr, function (val) {
                    overrides.borderPx = val;
                }, 'px');
            } else {
                const defDur = preset.defaultDurationFrames || 8;
                const curDur = overrides.durationFrames !== undefined ? overrides.durationFrames : defDur;
                addFxSliderCol('CUT DURATION', curDur + 'f', 4, 30, 1, curDur, function (val) {
                    overrides.durationFrames = val;
                    AG.state.fxCutDurationFrames = val;
                }, 'f');

                const curPower = overrides.powerPct !== undefined ? overrides.powerPct : 100;
                addFxSliderCol('IMPACT POWER', curPower + '%', 25, 200, 5, curPower, function (val) {
                    overrides.powerPct = val;
                }, '%');

                const curBlur = overrides.blurPct !== undefined ? overrides.blurPct : 100;
                addFxSliderCol('BLUR / GLOW', curBlur + '%', 0, 200, 5, curBlur, function (val) {
                    overrides.blurPct = val;
                }, '%');
            }
        }
    }

    function showFxCutPresetTweakCard(activeCard, preset, shouldScroll) {
        const tweakCard = document.getElementById('fxcut-preset-tweak-card');
        const grid = AG.dom.fxcutPresetGrid || document.getElementById('fxcut-presets-grid');
        if (!tweakCard || !grid || !preset || !activeCard) return;

        const nameEl = document.getElementById('fxcut-tweak-preset-name');
        if (nameEl) nameEl.textContent = preset.title || preset.id;

        renderFxCutPresetTweakSliders(preset);

        const lastInRow = getEndOfRowElement(grid, activeCard, '.preset-card');
        if (lastInRow && lastInRow.after) {
            lastInRow.after(tweakCard);
        } else {
            grid.appendChild(tweakCard);
        }
        tweakCard.classList.remove('hidden');

        if (shouldScroll) {
            try {
                tweakCard.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
            } catch (e) {}
        }
    }

    function selectFxCutPreset(id, isUserToggleClick) {
        const preset = findFxCutPreset(id);
        if (!preset) return;

        const tweakCard = document.getElementById('fxcut-preset-tweak-card');
        if (isUserToggleClick && AG.state.selectedFxCutId === preset.id && tweakCard && !tweakCard.classList.contains('hidden')) {
            tweakCard.classList.add('hidden');
            return;
        }

        AG.state.selectedFxCutId = preset.id;
        const ov = getFxCutOverrides(preset.id);

        const row1 = document.getElementById('fxcut-color1-row');
        const row2 = AG.dom.fxcutColor2Row || document.getElementById('fxcut-color2-row');

        if (preset.defaultColor) {
            const c1 = ov.colorHex || preset.defaultColor;
            AG.state.fxCutColorHex = c1;
            if (row1) {
                row1.classList.remove('hidden');
                row1.style.display = 'flex';
            }
            if (AG.dom.fxcutColor1Label) {
                AG.dom.fxcutColor1Label.textContent = preset.color1Label || 'COLOR';
            }
            if (AG.dom.fxcutColorSwatch) AG.dom.fxcutColorSwatch.style.backgroundColor = c1;
            if (AG.dom.fxcutColorHexInput) AG.dom.fxcutColorHexInput.value = c1.replace('#', '').toUpperCase();
        } else if (row1) {
            row1.classList.add('hidden');
            row1.style.display = 'none';
        }

        if (preset.defaultColor2) {
            const c2 = ov.color2Hex || preset.defaultColor2;
            AG.state.fxCutColor2Hex = c2;
            if (row2) {
                row2.classList.remove('hidden');
                row2.style.display = 'flex';
            }
            if (AG.dom.fxcutColor2Label) AG.dom.fxcutColor2Label.textContent = preset.color2Label || 'COLOR 2';
            if (AG.dom.fxcutColor2Swatch) AG.dom.fxcutColor2Swatch.style.backgroundColor = c2;
            if (AG.dom.fxcutColor2HexInput) AG.dom.fxcutColor2HexInput.value = c2.replace('#', '').toUpperCase();
        } else if (row2) {
            row2.classList.add('hidden');
            row2.style.display = 'none';
        }

        const curBoil = ov.boilFps !== undefined ? ov.boilFps : (typeof preset.defaultBoilFps === 'number' ? preset.defaultBoilFps : 10);
        AG.state.fxCutBoilFps = curBoil;
        if (AG.dom.fxcutBoilSelect) AG.dom.fxcutBoilSelect.value = String(curBoil);

        const curDur = ov.durationFrames !== undefined ? ov.durationFrames : (typeof preset.defaultDurationFrames === 'number' ? preset.defaultDurationFrames : 10);
        AG.state.fxCutDurationFrames = curDur;

        if (AG.dom.fxcutApplyButton && preset.buttonLabel) {
            AG.dom.fxcutApplyButton.textContent = preset.buttonLabel;
        }

        const grid = AG.dom.fxcutPresetGrid || document.getElementById('fxcut-presets-grid');
        let activeCard = null;
        if (grid) {
            grid.querySelectorAll('.preset-card').forEach(function (card) {
                const isMatch = card.dataset.fxcutId === preset.id;
                card.classList.toggle('active', isMatch);
                if (isMatch) activeCard = card;
            });
        }

        if (activeCard) {
            showFxCutPresetTweakCard(activeCard, preset, Boolean(isUserToggleClick));
        } else if (tweakCard) {
            tweakCard.classList.add('hidden');
        }

        updateFxCutPreview();
    }

    function renderFxCutCards() {
        const grid = AG.dom.fxcutPresetGrid || document.getElementById('fxcut-presets-grid');
        if (!grid) return;

        // Preserve #fxcut-preset-tweak-card before clearing grid.innerHTML
        const tweakCard = document.getElementById('fxcut-preset-tweak-card');
        const wrap = document.getElementById('fxcut-presets-wrap') || grid.parentElement;
        if (tweakCard && wrap && tweakCard.parentElement === grid) {
            wrap.appendChild(tweakCard);
        }

        grid.innerHTML = '';

        const subCat = AG.state.activeFxCutSubView || 'doodle';
        const fxScope = 'studio_' + subCat;
        const list = window.FXCUT_PRESETS || [];
        const q = (currentFxCutSearch || '').toLowerCase().trim();
        const isCustomFxCat = currentFxCutCategory.indexOf('custom:') === 0;
        const customFxCatName = isCustomFxCat ? currentFxCutCategory.slice(7) : '';

        const filtered = list.filter(function (item) {
            if (item.category !== subCat) return false;
            if (currentFxCutCategory === 'fav' && !fxCutFavorites.includes(item.id)) return false;
            if (isCustomFxCat && (!AG.customCats || !AG.customCats.hasItem(fxScope, customFxCatName, item.id))) return false;
            if (q && !item.title.toLowerCase().includes(q) && !item.desc.toLowerCase().includes(q) && !item.tag.toLowerCase().includes(q)) {
                return false;
            }
            return true;
        });

        filtered.sort(function (a, b) {
            const aFav = fxCutFavorites.includes(a.id);
            const bFav = fxCutFavorites.includes(b.id);
            if (aFav !== bFav) return aFav ? -1 : 1;
            return 0;
        });

        const fxCutCountBadge = document.getElementById('fxcut-count-badge');
        if (fxCutCountBadge) fxCutCountBadge.textContent = String(filtered.length);

        if (isCustomFxCat && AG.customCats) {
            grid.appendChild(AG.customCats.buildCustomFilterBanner(
                fxScope,
                customFxCatName,
                function () {
                    return list.filter(function (p) { return p.category === subCat; }).map(function (p) {
                        return { id: p.id, name: p.title, meta: p.tag };
                    });
                },
                renderFxCutCards,
                function () {
                    currentFxCutCategory = 'all';
                    document.querySelectorAll('#fxcut-category-tabs .cat-btn').forEach(function (b) {
                        b.classList.toggle('active', b.dataset.fxcutFilter === 'all');
                    });
                    renderFxCutCards();
                }
            ));
        }

        if (filtered.length === 0) {
            if (tweakCard) tweakCard.classList.add('hidden');
            const emptyTitle = currentFxCutCategory === 'fav'
                ? 'No favorites yet'
                : (isCustomFxCat ? 'Empty category' : 'No matching presets');
            const emptyDesc = currentFxCutCategory === 'fav'
                ? 'Click \u2605 on any preset to save it here.'
                : (isCustomFxCat
                    ? 'Click + Add Items above or right-click any item to add it here.'
                    : 'Try another keyword or clear active filters.');
            const emptyIcon = currentFxCutCategory === 'fav' ? 'star' : (isCustomFxCat ? 'folder' : 'search');
            if (typeof AG.createEmptyState === 'function') {
                grid.appendChild(AG.createEmptyState({ icon: emptyIcon, title: emptyTitle, description: emptyDesc }));
            } else {
                const empty = document.createElement('div');
                empty.className = 'ag-empty-state';
                empty.innerHTML = '<div class="ag-empty-title">' + emptyTitle + '</div><div class="ag-empty-desc">' + emptyDesc + '</div>';
                grid.appendChild(empty);
            }
            if (typeof AG.syncCategoryLayoutCounts === 'function') AG.syncCategoryLayoutCounts();
            return;
        }

        const catBadgeMap = {
            doodle: '✎',
            cutout: '✂',
            transition: '⚡'
        };

        let activeCardEl = null;

        filtered.forEach(function (item) {
            const isFav = fxCutFavorites.includes(item.id);
            const isSelected = AG.state.selectedFxCutId === item.id;
            const card = document.createElement('button');
            card.type = 'button';
            card.className = 'preset-card' + (isSelected ? ' active' : '') + (isFav ? ' favorite' : '');
            card.dataset.fxcutId = item.id;
            if (isSelected) activeCardEl = card;

            const favBtn = document.createElement('div');
            favBtn.className = 'preset-fav-btn' + (isFav ? ' is-fav' : '');
            favBtn.innerHTML = isFav ? '★' : '☆';
            favBtn.title = isFav ? 'Remove from favorites' : 'Add to favorites';
            favBtn.onclick = function (e) {
                e.stopPropagation();
                const idx = fxCutFavorites.indexOf(item.id);
                if (idx > -1) fxCutFavorites.splice(idx, 1);
                else fxCutFavorites.push(item.id);
                storage.write(['fxcut', 'favorites'], fxCutFavorites);
                renderFxCutCards();
            };

            const top = document.createElement('div');
            top.className = 'text-preset-topline';

            const titleEl = document.createElement('span');
            titleEl.className = 'text-preset-title';
            titleEl.textContent = item.title;

            const iconEl = document.createElement('span');
            iconEl.className = 'text-preset-icon';
            iconEl.textContent = catBadgeMap[item.category] || 'BRUSH';

            top.appendChild(titleEl);
            top.appendChild(iconEl);

            const descEl = document.createElement('div');
            descEl.className = 'text-preset-hint';
            descEl.textContent = item.desc;

            const specs = document.createElement('div');
            specs.className = 'text-preset-specs';
            const tagParts = String(item.tag || '').split('|');
            tagParts.forEach(function (part) {
                const cleanPart = part.trim();
                if (!cleanPart) return;
                const chip = document.createElement('span');
                chip.className = 'text-preset-chip';
                chip.textContent = cleanPart;
                specs.appendChild(chip);
            });

            card.appendChild(favBtn);
            card.appendChild(top);
            card.appendChild(descEl);
            card.appendChild(specs);

            card.addEventListener('click', function () {
                selectFxCutPreset(item.id, true);
            });
            card.addEventListener('dblclick', function () {
                selectFxCutPreset(item.id, false);
                handleApplyFxCut();
            });
            card.addEventListener('contextmenu', function (e) {
                if (AG.customCats) {
                    AG.customCats.openCardContextMenu(e, fxScope, item.id, null, [], renderFxCutCards);
                }
            });

            grid.appendChild(card);
        });

        if (typeof AG.observeGridCards === 'function') {
            AG.observeGridCards(grid, '.preset-card');
        }
        if (typeof AG.syncCategoryLayoutCounts === 'function') {
            AG.syncCategoryLayoutCounts();
        }

        const selectedPreset = findFxCutPreset(AG.state.selectedFxCutId);
        if (activeCardEl && selectedPreset) {
            showFxCutPresetTweakCard(activeCardEl, selectedPreset, false);
        } else if (tweakCard) {
            tweakCard.classList.add('hidden');
        }
    }

    function setFxCutSubView(subCat) {
        const validSubs = ['doodle', 'cutout', 'transition'];
        if (!subCat || !validSubs.includes(subCat)) subCat = 'doodle';
        AG.state.activeFxCutSubView = subCat;

        const tabs = AG.dom.fxcutSubTabs || document.querySelectorAll('#fxcut-sub-tabs .fxcut-sub-tab');
        tabs.forEach(function (t) {
            t.classList.toggle('active', t.dataset.fxcutSub === subCat);
        });

        const monitorEl = AG.dom.fxcutPreviewMonitor || document.getElementById('fxcut-preview-monitor');
        const fxSubEl = AG.dom.fxcutSubView || document.getElementById('fxcut-sub-view');

        if (monitorEl) monitorEl.classList.remove('hidden');
        if (fxSubEl) fxSubEl.classList.remove('hidden');
        currentFxCutCategory = 'all';
        document.querySelectorAll('#fxcut-category-tabs .cat-btn').forEach(function (b) {
            b.classList.toggle('active', b.dataset.fxcutFilter === 'all');
        });

        const secLabel = document.getElementById('fxcut-section-label');
        const secMeta = document.getElementById('fxcut-section-meta');
        const gridHeader = document.getElementById('fxcut-grid-header-label');
        if (subCat === 'doodle') {
            if (secLabel) secLabel.textContent = 'Brush Doodles';
            if (secMeta) secMeta.textContent = 'Shape Path + Boil';
            if (gridHeader) gridHeader.textContent = 'Brush Presets';
        } else if (subCat === 'cutout') {
            if (secLabel) secLabel.textContent = 'Collage Cutouts';
            if (secMeta) secMeta.textContent = 'Paper & Echo';
            if (gridHeader) gridHeader.textContent = 'Cutout Presets';
        } else if (subCat === 'transition') {
            if (secLabel) secLabel.textContent = 'Cut Transitions';
            if (secMeta) secMeta.textContent = 'Playhead Adj Layer';
            if (gridHeader) gridHeader.textContent = 'Transition Presets';
        }

        const curPreset = findFxCutPreset(AG.state.selectedFxCutId);
        const targetPreset = (!curPreset || curPreset.category !== subCat)
            ? (window.FXCUT_PRESETS || []).find(function (p) { return p.category === subCat; })
            : curPreset;

        if (targetPreset) {
            AG.state.selectedFxCutId = targetPreset.id;
        }
        renderFxCutCards();
        if (targetPreset) {
            selectFxCutPreset(targetPreset.id, false);
        }
    }

    function handleApplyFxCut() {
        const id = AG.state.selectedFxCutId || 'streetCrown';
        const preset = findFxCutPreset(id);
        const ov = getFxCutOverrides(id);
        const payload = {
            id: id,
            name: preset ? preset.title : id,
            category: preset ? preset.category : (AG.state.activeFxCutSubView || 'doodle'),
            colorHex: AG.state.fxCutColorHex || '#F5C82E',
            color2Hex: AG.state.fxCutColor2Hex || '#1E2026',
            boilFps: Number(AG.state.fxCutBoilFps !== undefined ? AG.state.fxCutBoilFps : 10),
            durationFrames: Number(ov.durationFrames !== undefined ? ov.durationFrames : (AG.state.fxCutDurationFrames || 10)),
            strokeWidth: ov.strokeWidth !== undefined ? Number(ov.strokeWidth) : undefined,
            scalePct: ov.scalePct !== undefined ? Number(ov.scalePct) : undefined,
            gritAmt: ov.gritAmt !== undefined ? Number(ov.gritAmt) : undefined,
            paddingPx: ov.paddingPx !== undefined ? Number(ov.paddingPx) : undefined,
            borderPx: ov.borderPx !== undefined ? Number(ov.borderPx) : undefined,
            tiltDeg: ov.tiltDeg !== undefined ? Number(ov.tiltDeg) : undefined,
            spreadPct: ov.spreadPct !== undefined ? Number(ov.spreadPct) : undefined,
            echoCount: ov.echoCount !== undefined ? Number(ov.echoCount) : undefined,
            echoSpacingPct: ov.echoSpacingPct !== undefined ? Number(ov.echoSpacingPct) : undefined,
            echoDelayFrames: ov.echoDelayFrames !== undefined ? Number(ov.echoDelayFrames) : undefined,
            powerPct: ov.powerPct !== undefined ? Number(ov.powerPct) : undefined,
            blurPct: ov.blurPct !== undefined ? Number(ov.blurPct) : undefined,
            grainPct: ov.grainPct !== undefined ? Number(ov.grainPct) : undefined,
            seedVal: ov.seedVal !== undefined ? Number(ov.seedVal) : undefined,
            shadowPct: ov.shadowPct !== undefined ? Number(ov.shadowPct) : undefined
        };
        AG.applyFxCut(payload);
    }

    function initFxCutModule() {
        const tabs = AG.dom.fxcutSubTabs || document.querySelectorAll('#fxcut-sub-tabs .fxcut-sub-tab');
        tabs.forEach(function (tab) {
            tab.addEventListener('click', function () {
                setFxCutSubView(tab.dataset.fxcutSub);
            });
        });

        const catBtns = document.querySelectorAll('#fxcut-category-tabs .cat-btn:not(.ag-custom-cat-btn):not(.ag-cat-add-btn)');
        catBtns.forEach(function (btn) {
            btn.addEventListener('click', function () {
                document.querySelectorAll('#fxcut-category-tabs .cat-btn').forEach(function (b) { b.classList.remove('active'); });
                btn.classList.add('active');
                currentFxCutCategory = btn.dataset.fxcutFilter || btn.dataset.fxcutCat || 'all';
                renderFxCutCards();
            });
        });

        if (AG.dom.fxcutSearchInput && typeof AG.bindFilterSearch === 'function') {
            AG.bindFilterSearch(
                AG.dom.fxcutSearchInput,
                document.getElementById('fxcut-search-clear'),
                function (val) {
                    currentFxCutSearch = val;
                    renderFxCutCards();
                }
            );
        }

        function applyFxCutHex(hex) {
            let clean = String(hex || '').trim();
            if (!clean.startsWith('#')) clean = '#' + clean;
            AG.state.fxCutColorHex = clean.toUpperCase();
            const curId = AG.state.selectedFxCutId;
            if (curId) getFxCutOverrides(curId).colorHex = AG.state.fxCutColorHex;
            if (AG.dom.fxcutColorSwatch) AG.dom.fxcutColorSwatch.style.backgroundColor = AG.state.fxCutColorHex;
            if (AG.dom.fxcutColorHexInput) AG.dom.fxcutColorHexInput.value = AG.state.fxCutColorHex.replace('#', '');
            updateFxCutPreview();
        }

        function applyFxCutHex2(hex) {
            let clean = String(hex || '').trim();
            if (!clean.startsWith('#')) clean = '#' + clean;
            AG.state.fxCutColor2Hex = clean.toUpperCase();
            const curId = AG.state.selectedFxCutId;
            if (curId) getFxCutOverrides(curId).color2Hex = AG.state.fxCutColor2Hex;
            if (AG.dom.fxcutColor2Swatch) AG.dom.fxcutColor2Swatch.style.backgroundColor = AG.state.fxCutColor2Hex;
            if (AG.dom.fxcutColor2HexInput) AG.dom.fxcutColor2HexInput.value = AG.state.fxCutColor2Hex.replace('#', '');
            updateFxCutPreview();
        }

        if (AG.dom.fxcutColorHexInput) {
            AG.dom.fxcutColorHexInput.addEventListener('input', function () {
                const c = this.value.replace(/[^0-9A-Fa-f]/g, '').slice(0, 6).toUpperCase();
                this.value = c;
                if (c.length === 6) applyFxCutHex('#' + c);
            });
        }

        if (AG.dom.fxcutColor2HexInput) {
            AG.dom.fxcutColor2HexInput.addEventListener('input', function () {
                const c = this.value.replace(/[^0-9A-Fa-f]/g, '').slice(0, 6).toUpperCase();
                this.value = c;
                if (c.length === 6) applyFxCutHex2('#' + c);
            });
        }

        function openFxCutColorModal() {
            if (window.ArkaGraphColorPicker) {
                window.ArkaGraphColorPicker.open({
                    initialColor: AG.state.fxCutColorHex || '#F5C82E',
                    title: 'Color Picker (Element 1)',
                    onSelect: function (hex) {
                        applyFxCutHex(hex);
                    }
                });
            }
        }

        function openFxCutColor2Modal() {
            if (window.ArkaGraphColorPicker) {
                window.ArkaGraphColorPicker.open({
                    initialColor: AG.state.fxCutColor2Hex || '#1E2026',
                    title: 'Color Picker (Element 2)',
                    onSelect: function (hex) {
                        applyFxCutHex2(hex);
                    }
                });
            }
        }

        if (AG.dom.fxcutColorSwatch) AG.dom.fxcutColorSwatch.addEventListener('click', openFxCutColorModal);
        if (AG.dom.fxcutColorPickerBtn) AG.dom.fxcutColorPickerBtn.addEventListener('click', openFxCutColorModal);

        if (AG.dom.fxcutColor2Swatch) AG.dom.fxcutColor2Swatch.addEventListener('click', openFxCutColor2Modal);
        if (AG.dom.fxcutColor2PickerBtn) AG.dom.fxcutColor2PickerBtn.addEventListener('click', openFxCutColor2Modal);

        if (AG.dom.fxcutBoilSelect) {
            AG.dom.fxcutBoilSelect.addEventListener('change', function (e) {
                const v = parseInt(e.target.value, 10) || 0;
                AG.state.fxCutBoilFps = v;
                const curId = AG.state.selectedFxCutId;
                if (curId) getFxCutOverrides(curId).boilFps = v;
                updateFxCutPreview();
            });
        }

        const resetBtn = document.getElementById('fxcut-btn-tweak-reset');
        if (resetBtn) {
            resetBtn.addEventListener('click', function () {
                const curId = AG.state.selectedFxCutId;
                if (!curId) return;
                if (AG.state.fxCutPresetOverrides) {
                    delete AG.state.fxCutPresetOverrides[curId];
                }
                selectFxCutPreset(curId, false);
                showToast('PRESET TUNING RESET TO DEFAULT.');
            });
        }

        if (AG.dom.fxcutApplyButton) {
            AG.dom.fxcutApplyButton.addEventListener('click', handleApplyFxCut);
        }

        setFxCutSubView(AG.state.activeFxCutSubView || 'doodle');
    }

    let activeGraphDrawer = null;

    function updateModifierBadge() {
        const dot = document.getElementById('modifiers-active-dot');
        if (!dot) return;
        const loopActive = typeof AG.isLoopActive === 'function' ? AG.isLoopActive() : false;
        const posterizeOn = Number(AG.state.posterizeFps || 0) > 0;
        dot.classList.toggle('hidden', !(loopActive || posterizeOn));
    }

    function setGraphDrawer(drawerKey) {
        const valid = ['tune', 'modifiers', 'anchor'];
        const next = valid.indexOf(drawerKey) !== -1 && activeGraphDrawer !== drawerKey ? drawerKey : null;
        activeGraphDrawer = next;

        document.querySelectorAll('#graph-drawer-strip .drawer-pill').forEach(function (btn) {
            const isMatch = btn.dataset.drawer === next;
            btn.classList.toggle('active', isMatch);
            btn.setAttribute('aria-expanded', String(isMatch));
        });

        const container = document.getElementById('graph-drawer-tray');
        if (container) {
            container.scrollTop = 0;
            container.classList.toggle('hidden', !next);
        }

        valid.forEach(function (key) {
            const pane = document.getElementById('drawer-pane-' + key);
            if (pane) pane.classList.toggle('hidden', key !== next);
        });

        if (typeof AG.setAnchorDrawerOpen === 'function') {
            AG.setAnchorDrawerOpen(next === 'anchor');
        }
        if (next && typeof AG.syncAllSliderFills === 'function' && container) {
            AG.syncAllSliderFills(container);
        }
        if (next && container) {
            const scroller = document.getElementById('graph-scroll-content');
            if (scroller) {
                scroller.scrollLeft = 0;
                const targetBottom = container.offsetTop + container.offsetHeight + 10;
                const visibleBottom = scroller.scrollTop + scroller.clientHeight;
                if (targetBottom > visibleBottom) {
                    scroller.scrollTop = Math.max(0, targetBottom - scroller.clientHeight);
                }
            }
        }
        return activeGraphDrawer;
    }

    function setGraphViewMode(mode) {
        const targetMode = mode === 'speed' ? 'speed' : 'value';
        if (AG.state.engine !== 'bezier') {
            if (targetMode === 'value') {
                if (typeof AG.syncBezierModeButtons === 'function') AG.syncBezierModeButtons();
                return;
            }
            if (typeof AG.setEngine === 'function') {
                AG.setEngine('bezier', { skipHistory: true });
            } else {
                AG.state.engine = 'bezier';
            }
            if (AG.presetManager) {
                AG.presetManager.setEngine('bezier');
                AG.presetManager.clearActivePreset();
            }
        }
        AG.state.params.bezier.mode = targetMode;
        AG.state.manualZoom = false;
        if (typeof AG.syncBezierModeButtons === 'function') AG.syncBezierModeButtons();
        if (typeof AG.notifyPresetDirty === 'function') AG.notifyPresetDirty();
        if (typeof AG.draw === 'function') AG.draw();
        if (AG.history) AG.history.push('Graph View: ' + targetMode, 'baseline');
    }

    function toggleGraphViewMode() {
        const isSpeed = AG.state.engine === 'bezier' && AG.state.params.bezier.mode === 'speed';
        setGraphViewMode(isSpeed ? 'value' : 'speed');
    }

    AG.setGraphDrawer = setGraphDrawer;
    AG.getGraphDrawer = function () { return activeGraphDrawer; };
    AG.updateModifierBadge = updateModifierBadge;
    AG.setGraphViewMode = setGraphViewMode;
    AG.toggleGraphViewMode = toggleGraphViewMode;

    function bindUiEvents() {
        injectDirectionStyles();
        buildDirectionPicker();

        document.querySelectorAll('#graph-drawer-strip .drawer-pill').forEach(function (btn) {
            btn.addEventListener('click', function () {
                setGraphDrawer(btn.dataset.drawer);
            });
        });

        function copyTextToClipboard(text, okMsg) {
            if (!text) return;
            let copied = false;
            try {
                const ta = document.createElement('textarea');
                ta.value = text;
                ta.setAttribute('readonly', '');
                ta.style.cssText = 'position: fixed; top: -9999px; left: -9999px; opacity: 0;';
                document.body.appendChild(ta);
                ta.select();
                copied = document.execCommand('copy');
                document.body.removeChild(ta);
            } catch (e) {}
            if (copied) {
                AG.setStatus(okMsg || 'COPIED ✓', 'ok');
                return;
            }
            if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                navigator.clipboard.writeText(text).then(function () {
                    AG.setStatus(okMsg || 'COPIED ✓', 'ok');
                }).catch(function () {
                    AG.setStatus('Copy failed', 'err');
                });
            }
        }

        function commitBezierTune(historyLabel) {
            if (typeof AG.syncCurrentInputs === 'function') AG.syncCurrentInputs();
            if (typeof AG.notifyPresetDirty === 'function') AG.notifyPresetDirty();
            if (typeof AG.draw === 'function') AG.draw();
            if (AG.history && historyLabel) AG.history.push(historyLabel, 'baseline');
        }

        const btnBzSym = document.getElementById('btn-bz-sym');
        if (btnBzSym) {
            btnBzSym.addEventListener('click', function () {
                const bz = AG.state.params.bezier;
                const nextX2 = Math.max(0, Math.min(1, Number((1 - bz.x1).toFixed(3))));
                const nextY2 = Number((1 - bz.y1).toFixed(3));
                if (Math.abs(bz.x2 - nextX2) < 0.005 && Math.abs(bz.y2 - nextY2) < 0.005) {
                    AG.setStatus('Already symmetric', '');
                    return;
                }
                if (typeof AG.captureReferenceCurve === 'function') AG.captureReferenceCurve();
                bz.x2 = nextX2;
                bz.y2 = nextY2;
                commitBezierTune('Symmetric Bézier');
                AG.setStatus('Symmetry mirrored ✓', 'ok');
            });
        }

        const btnBzFlat = document.getElementById('btn-bz-flat');
        if (btnBzFlat) {
            btnBzFlat.addEventListener('click', function () {
                const bz = AG.state.params.bezier;
                if (Math.abs(bz.y1) < 0.005 && Math.abs(bz.y2 - 1) < 0.005) {
                    AG.setStatus('Tangents already flat', '');
                    return;
                }
                if (typeof AG.captureReferenceCurve === 'function') AG.captureReferenceCurve();
                bz.y1 = 0;
                bz.y2 = 1;
                commitBezierTune('Flatten Tangents');
                AG.setStatus('Tangents flattened ✓', 'ok');
            });
        }

        const btnBzSnap = document.getElementById('btn-bz-snap');
        if (btnBzSnap) {
            btnBzSnap.addEventListener('click', function () {
                if (typeof AG.captureReferenceCurve === 'function') AG.captureReferenceCurve();
                const bz = AG.state.params.bezier;
                bz.x1 = 0.85;
                bz.y1 = 0;
                bz.x2 = 0.15;
                bz.y2 = 1;
                commitBezierTune('Snap Bézier');
                AG.setStatus('Snap ease applied ✓', 'ok');
            });
        }

        const bzCssInput = document.getElementById('bz-css-input');
        if (bzCssInput) {
            function applyCssBezierText() {
                const nums = String(bzCssInput.value || '').match(/-?\d*\.?\d+/g);
                if (!nums || nums.length < 4) {
                    if (typeof AG.syncCurrentInputs === 'function') AG.syncCurrentInputs();
                    return;
                }
                const vals = nums.slice(0, 4).map(Number);
                if (!vals.every(Number.isFinite)) {
                    if (typeof AG.syncCurrentInputs === 'function') AG.syncCurrentInputs();
                    return;
                }
                if (typeof AG.captureReferenceCurve === 'function') AG.captureReferenceCurve();
                const bz = AG.state.params.bezier;
                bz.x1 = Math.max(0, Math.min(1, vals[0]));
                bz.y1 = vals[1];
                bz.x2 = Math.max(0, Math.min(1, vals[2]));
                bz.y2 = vals[3];
                commitBezierTune('CSS Bézier');
            }
            bzCssInput.addEventListener('change', applyCssBezierText);
            bzCssInput.addEventListener('keydown', function (e) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    applyCssBezierText();
                    bzCssInput.blur();
                }
            });
        }

        const btnBzCopy = document.getElementById('btn-bz-copy');
        if (btnBzCopy) {
            btnBzCopy.addEventListener('click', function () {
                const bz = AG.state.params.bezier;
                const css = 'cubic-bezier(' + Number(bz.x1).toFixed(2) + ', ' + Number(bz.y1).toFixed(2) + ', ' + Number(bz.x2).toFixed(2) + ', ' + Number(bz.y2).toFixed(2) + ')';
                copyTextToClipboard(css, 'CSS COPIED ✓');
            });
        }

        function commitCustomAnchors(anchors, historyLabel) {
            AG.state.params.custom.anchors = anchors;
            if (AG.dom.customAnchorCount) AG.dom.customAnchorCount.textContent = String(anchors.length);
            if (typeof AG.notifyPresetDirty === 'function') AG.notifyPresetDirty();
            if (typeof AG.draw === 'function') AG.draw();
            if (AG.history && historyLabel) AG.history.push(historyLabel, 'curve');
        }

        const btnCustomAdd = document.getElementById('btn-custom-add-node');
        if (btnCustomAdd) {
            btnCustomAdd.addEventListener('click', function () {
                const customEng = window.ArkaGraphEngine && window.ArkaGraphEngine.get('custom');
                if (!customEng) return;
                const pts = customEng.preparePoints(AG.state.params.custom);
                let bestIdx = 0;
                let bestGap = -1;
                for (let i = 0; i < pts.length - 1; i++) {
                    const gap = pts[i + 1].t - pts[i].t;
                    if (gap > bestGap) {
                        bestGap = gap;
                        bestIdx = i;
                    }
                }
                if (bestGap < 0.02) return;
                if (typeof AG.captureReferenceCurve === 'function') AG.captureReferenceCurve();
                const midT = (pts[bestIdx].t + pts[bestIdx + 1].t) * 0.5;
                const midV = customEng.hermite(pts, midT);
                pts.push({ t: midT, v: midV });
                pts.sort(function (a, b) { return a.t - b.t; });
                commitCustomAnchors(pts, 'Add Custom Node');
            });
        }

        const btnCustomRem = document.getElementById('btn-custom-rem-node');
        if (btnCustomRem) {
            btnCustomRem.addEventListener('click', function () {
                const anchors = AG.state.params.custom.anchors;
                if (!Array.isArray(anchors) || anchors.length <= 3) return;
                let bestIdx = -1;
                let bestDist = Infinity;
                for (let i = 0; i < anchors.length; i++) {
                    if (anchors[i].t <= 0 || anchors[i].t >= 1) continue;
                    const dist = Math.abs(anchors[i].t - 0.5);
                    if (dist < bestDist) {
                        bestDist = dist;
                        bestIdx = i;
                    }
                }
                if (bestIdx === -1) return;
                if (typeof AG.captureReferenceCurve === 'function') AG.captureReferenceCurve();
                const next = anchors.slice();
                next.splice(bestIdx, 1);
                commitCustomAnchors(next, 'Remove Custom Node');
            });
        }

        const btnCustomEqual = document.getElementById('btn-custom-equalize');
        if (btnCustomEqual) {
            btnCustomEqual.addEventListener('click', function () {
                const customEng = window.ArkaGraphEngine && window.ArkaGraphEngine.get('custom');
                if (!customEng) return;
                const count = Math.max(3, (AG.state.params.custom.anchors || []).length);
                if (typeof AG.captureReferenceCurve === 'function') AG.captureReferenceCurve();
                const even = customEng.sample(count, AG.state.params.custom);
                commitCustomAnchors(even, 'Equalize Custom Nodes');
            });
        }

        const btnCustomSmooth = document.getElementById('btn-custom-smooth');
        if (btnCustomSmooth) {
            btnCustomSmooth.addEventListener('click', function () {
                const customEng = window.ArkaGraphEngine && window.ArkaGraphEngine.get('custom');
                if (!customEng) return;
                const pts = customEng.preparePoints(AG.state.params.custom);
                if (pts.length < 3) return;
                if (typeof AG.captureReferenceCurve === 'function') AG.captureReferenceCurve();
                const next = pts.map(function (p, i) {
                    if (i === 0 || i === pts.length - 1) return { t: p.t, v: p.v };
                    return { t: p.t, v: 0.25 * pts[i - 1].v + 0.5 * p.v + 0.25 * pts[i + 1].v };
                });
                commitCustomAnchors(next, 'Smooth Custom Nodes');
            });
        }

        const btnCustomScurve = document.getElementById('btn-custom-scurve');
        if (btnCustomScurve) {
            btnCustomScurve.addEventListener('click', function () {
                const count = Math.max(3, (AG.state.params.custom.anchors || []).length);
                if (typeof AG.captureReferenceCurve === 'function') AG.captureReferenceCurve();
                const next = [];
                for (let i = 0; i < count; i++) {
                    const t = i / (count - 1);
                    const v = t * t * (3 - 2 * t);
                    next.push({ t: t, v: v });
                }
                commitCustomAnchors(next, 'S-Curve Custom');
            });
        }

        const btnCustomReset = document.getElementById('btn-custom-reset');
        if (btnCustomReset) {
            btnCustomReset.addEventListener('click', function () {
                if (typeof AG.resetCurrentEngine === 'function') AG.resetCurrentEngine();
            });
        }

        const btnTuneCopyExpr = document.getElementById('btn-tune-copy-expr');
        if (btnTuneCopyExpr) {
            btnTuneCopyExpr.addEventListener('click', function () {
                const engineKey = AG.state.engine;
                const expr = window.ArkaGraphEngine && typeof window.ArkaGraphEngine.expression === 'function'
                    ? window.ArkaGraphEngine.expression(engineKey, AG.state.params[engineKey])
                    : '';
                if (!expr) {
                    AG.setStatus('No expression for this engine', 'err');
                    return;
                }
                copyTextToClipboard(expr, 'EXPRESSION COPIED ✓');
            });
        }

        const btnTuneReset = document.getElementById('btn-tune-reset');
        if (btnTuneReset) {
            btnTuneReset.addEventListener('click', function () {
                if (typeof AG.resetCurrentEngine === 'function') AG.resetCurrentEngine();
            });
        }

        let staggerUseCurve = false;
        const btnStaggerCurve = document.getElementById('btn-stagger-curve');
        if (btnStaggerCurve) {
            btnStaggerCurve.addEventListener('click', function () {
                staggerUseCurve = !staggerUseCurve;
                btnStaggerCurve.classList.toggle('active', staggerUseCurve);
            });
        }

        const btnStaggerApply = document.getElementById('btn-stagger-apply');
        if (btnStaggerApply) {
            btnStaggerApply.addEventListener('click', async function () {
                if (!AG.host || typeof AG.host.staggerSelection !== 'function') return;
                const stepEl = document.getElementById('stagger-step-frames');
                const stepFrames = stepEl ? Number(stepEl.value) : 2;
                let curveSamples = null;
                if (staggerUseCurve && window.ArkaGraphEngine && typeof window.ArkaGraphEngine.sample === 'function') {
                    const sampled = window.ArkaGraphEngine.sample(25, AG.state.engine, AG.state.params[AG.state.engine]);
                    if (Array.isArray(sampled) && sampled.length >= 2) {
                        curveSamples = sampled.map(function (pt) { return pt.v; });
                    }
                }
                AG.setStatus('STAGGERING...', '');
                const res = await AG.host.staggerSelection({
                    stepFrames: Number.isFinite(stepFrames) ? stepFrames : 2,
                    order: 'forward',
                    curveSamples: curveSamples
                });
                if (res && res.indexOf('OK:') === 0) {
                    AG.setStatus(res.substring(3).trim().toUpperCase() + ' ✓', 'ok');
                } else {
                    const errText = res === 'PREVIEW_MODE' ? 'Open panel in After Effects to stagger layers.' : String(res || 'Stagger failed').replace(/^ERROR:\s*/, '');
                    AG.setStatus(errText.toUpperCase(), 'err');
                }
            });
        }

        const btnCenterNull = document.getElementById('btn-create-center-null');
        if (btnCenterNull) {
            btnCenterNull.addEventListener('click', async function () {
                if (!AG.host || typeof AG.host.createCenterNull !== 'function') return;
                AG.setStatus('CREATING PARENT NULL...', '');
                const res = await AG.host.createCenterNull();
                if (res && res.indexOf('OK:') === 0) {
                    AG.setStatus(res.substring(3).trim().toUpperCase() + ' ✓', 'ok');
                } else {
                    const errText = res === 'PREVIEW_MODE' ? 'Open panel in After Effects to create Null.' : String(res || 'Create Null failed').replace(/^ERROR:\s*/, '');
                    AG.setStatus(errText.toUpperCase(), 'err');
                }
            });
        }

        function bindMonitorCollapse(btnId, targetId) {
            const btn = document.getElementById(btnId);
            const target = document.getElementById(targetId);
            if (!btn || !target) return;
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                const collapsed = target.classList.toggle('monitor-collapsed');
                btn.textContent = collapsed ? '▸' : '▾';
                btn.setAttribute('aria-expanded', String(!collapsed));
            });
        }
        bindMonitorCollapse('btn-toggle-text-monitor', 'text-preview-monitor');
        bindMonitorCollapse('btn-toggle-shake-monitor', 'shake-monitor-wrap');
        bindMonitorCollapse('btn-toggle-fxcut-monitor', 'fxcut-preview-monitor');

        document.addEventListener('dblclick', function (event) {
            const target = event.target;
            if (!target || target.tagName !== 'INPUT' || target.type !== 'range') return;
            const defVal = target.getAttribute('value');
            if (defVal === null || defVal === '') return;
            if (target.value === defVal) return;
            target.value = defVal;
            target.dispatchEvent(new Event('input', { bubbles: true }));
            target.dispatchEvent(new Event('change', { bubbles: true }));
            if (typeof AG.setStatus === 'function') AG.setStatus('Reset slider to default', '');
        });

        document.addEventListener('wheel', function (event) {
            const target = event.target;
            if (!target || target.tagName !== 'INPUT' || target.type !== 'range') return;
            if (document.activeElement !== target) return;
            event.preventDefault();
            const stepAttr = Number(target.step);
            const step = Number.isFinite(stepAttr) && stepAttr > 0 ? stepAttr : 1;
            const mult = event.shiftKey ? 5 : 1;
            const dir = event.deltaY < 0 ? 1 : -1;
            const min = target.min !== '' ? Number(target.min) : -Infinity;
            const max = target.max !== '' ? Number(target.max) : Infinity;
            const next = Math.max(min, Math.min(max, Number(target.value) + dir * step * mult));
            const fixedNext = Number(next.toFixed(4));
            if (fixedNext === Number(target.value)) return;
            target.value = String(fixedNext);
            target.dispatchEvent(new Event('input', { bubbles: true }));
            target.dispatchEvent(new Event('change', { bubbles: true }));
        }, { passive: false });

        document.addEventListener('input', function (event) {
            if (event.target && event.target.type === 'range' && typeof AG.syncSliderFill === 'function') {
                AG.syncSliderFill(event.target);
            }
        });

        AG.dom.mainViewTabs.forEach(function (tab) {
            tab.addEventListener('click', function () {
                setMainView(tab.dataset.view);
            });
        });

        AG.dom.textSubTabs.forEach(function (tab) {
            tab.addEventListener('click', function () {
                setTextSubView(tab.dataset.subView);
            });
        });

        document.querySelectorAll('.eng-tab').forEach(function (tab) {
            tab.addEventListener('click', function () {
                AG.setEngine(tab.dataset.engine);
                if (AG.presetManager) {
                    AG.presetManager.setEngine(tab.dataset.engine);
                    AG.presetManager.clearActivePreset();
                }
            });
        });

        document.querySelectorAll('#header-bezier-mode .seg-btn, #bezier-mode .seg-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                setGraphViewMode(btn.dataset.bmode);
            });
        });

        document.querySelectorAll('#steps-curve-mode .seg-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                AG.state.params.steps.curve = btn.dataset.scurve;
                if (AG.syncStepsCurveButtons) AG.syncStepsCurveButtons();
                AG.notifyPresetDirty();
                AG.draw();
                if (AG.history) AG.history.push('Steps Curve: ' + btn.dataset.scurve, 'baseline');
            });
        });

        document.querySelectorAll('#wave-envelope-mode .seg-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                if (AG.state.params.wave.envelope === btn.dataset.waveEnvelope) return;
                AG.captureReferenceCurve();
                AG.state.params.wave.envelope = btn.dataset.waveEnvelope;
                AG.syncWaveEnvelopeButtons();
                AG.notifyPresetDirty();
                AG.draw();
                if (AG.history) AG.history.push('Wave Envelope: ' + btn.dataset.waveEnvelope, 'baseline');
            });
        });

        AG.dom.textAnimModeButtons.forEach(function (button) {
            button.addEventListener('click', function () {
                setTextAnimMode(button.dataset.textMode);
            });
        });

        AG.dom.applyTextButton.addEventListener('click', handleApplyText);
        AG.dom.applyEffectButton.addEventListener('click', handleApplyEffect);
        if (AG.dom.applyLayoutButton) {
            AG.dom.applyLayoutButton.addEventListener('click', handleApplyLayout);
        }

        if (AG.dom.clearTextButton) {
            AG.dom.clearTextButton.addEventListener('click', function () {
                if (typeof AG.confirmModal === 'function') {
                    AG.confirmModal({
                        title: 'Clear Text Animation?',
                        description: 'Remove ArkaGraph text animators and expressions from selected layers?',
                        confirmLabel: 'Clear',
                        tone: 'danger',
                        onConfirm: AG.clearTextAnimations
                    });
                } else {
                    AG.clearTextAnimations();
                }
            });
        }

        AG.dom.applyButton.addEventListener('click', AG.applyToSelected);
        AG.dom.bakeButton.addEventListener('click', AG.bakeKeys);
        AG.dom.clearButton.addEventListener('click', function () {
            if (typeof AG.confirmModal === 'function') {
                AG.confirmModal({
                    title: 'Clear Expression?',
                    description: 'Remove ArkaGraph easing expression from selected After Effects properties?',
                    confirmLabel: 'Clear Expr',
                    tone: 'danger',
                    onConfirm: AG.clearExpression
                });
            } else {
                AG.clearExpression();
            }
        });
        AG.dom.resetButton.addEventListener('click', AG.resetCurrentEngine);
        AG.dom.syncButton.addEventListener('click', AG.syncFromAfterEffects);
        if (AG.dom.undoButton) {
            AG.dom.undoButton.addEventListener('click', function () {
                if (AG.history) AG.history.undo();
            });
        }
        if (AG.dom.redoButton) {
            AG.dom.redoButton.addEventListener('click', function () {
                if (AG.history) AG.history.redo();
            });
        }
        AG.dom.mirrorButton.addEventListener('click', AG.mirrorCurrentGraph);

        AG.dom.loopEnabled.addEventListener('change', function (event) {
            AG.state.loop.enabled = !!event.target.checked;
            AG.syncLoopInputs();
            AG.refreshApplyButton();
            if (AG.history) AG.history.push('Toggle Loop', 'baseline');
        });

        AG.dom.loopInfinite.addEventListener('change', function (event) {
            AG.state.loop.infinite = !!event.target.checked;
            AG.syncLoopInputs();
            AG.refreshApplyButton();
            if (AG.history) AG.history.push('Loop Infinite', 'baseline');
        });

        [AG.dom.loopInCount, AG.dom.loopOutCount].forEach(function (input) {
            function sync() {
                AG.state.loop.inCount  = AG.clampLoopCount(AG.dom.loopInCount.value);
                AG.state.loop.outCount = AG.clampLoopCount(AG.dom.loopOutCount.value);
                AG.syncLoopInputs();
                AG.refreshApplyButton();
            }
            input.addEventListener('input', sync);
            input.addEventListener('change', function () {
                sync();
                if (AG.history) AG.history.push('Loop Count', 'baseline');
            });
        });

        if (AG.dom.textSearchInput && typeof AG.bindFilterSearch === 'function') {
            AG.bindFilterSearch(
                AG.dom.textSearchInput,
                document.getElementById('text-search-clear'),
                function (val) {
                    currentTextSearch = val;
                    AG.state.selectedTextPresetId = null;
                    const tweakCard = document.getElementById('text-preset-tweak-card');
                    if (tweakCard) tweakCard.classList.add('hidden');
                    updatePreview('slideFade');
                    renderTextPresetCards();
                }
            );
        }

        if (AG.dom.effectSearchInput && typeof AG.bindFilterSearch === 'function') {
            AG.bindFilterSearch(
                AG.dom.effectSearchInput,
                document.getElementById('effect-search-clear'),
                function (val) {
                    currentEffectSearch = val;
                    renderTextEffectCards();
                }
            );
        }

        if (AG.dom.layoutSearchInput && typeof AG.bindFilterSearch === 'function') {
            AG.bindFilterSearch(
                AG.dom.layoutSearchInput,
                document.getElementById('layout-search-clear'),
                function (val) {
                    currentLayoutSearch = val;
                    renderTextLayoutCards();
                }
            );
        }

        if (AG.dom.textCategoryTabs) {
            AG.dom.textCategoryTabs.forEach(function(btn) {
                btn.addEventListener('click', function() {
                    document.querySelectorAll('#text-category-tabs .cat-btn').forEach(function(b) { b.classList.remove('active'); });
                    btn.classList.add('active');
                    currentTextCategory = btn.dataset.cat;
                    renderTextPresetCards();
                });
            });
        }

        const granBtns = document.querySelectorAll('#text-granularity-tree .ag-sub-tree-btn');
        if (granBtns.length) {
            granBtns.forEach(function (gBtn) {
                gBtn.addEventListener('click', function () {
                    granBtns.forEach(function (b) { b.classList.remove('active'); });
                    gBtn.classList.add('active');
                    currentTextGranularity = gBtn.dataset.gran || 'all';
                    renderTextPresetCards();
                });
            });
        }

        window.addEventListener('resize', function () {
            const activePresetId = AG.state.selectedTextPresetId;
            if (!activePresetId) return;
            const tweakCard = document.getElementById('text-preset-tweak-card');
            if (!tweakCard || tweakCard.classList.contains('hidden')) return;
            if (!AG.dom.textPresetGrid) return;
            const activeCard = AG.dom.textPresetGrid.querySelector('.preset-card[data-preset-id="' + activePresetId + '"]');
            if (activeCard) {
                const lastInRow = getEndOfRowElement(AG.dom.textPresetGrid, activeCard, '.preset-card');
                if (lastInRow && lastInRow.after) {
                    lastInRow.after(tweakCard);
                }
            }
        });

        const btnTweakReset = document.getElementById('text-btn-tweak-reset');
        if (btnTweakReset) {
            btnTweakReset.addEventListener('click', function () {
                const presetId = AG.state.selectedTextPresetId;
                if (presetId && window.TEXT_PRESETS && window.TEXT_PRESETS[presetId]) {
                    if (AG.state.textPresetOverrides) {
                        delete AG.state.textPresetOverrides[presetId];
                    }
                    const preset = window.TEXT_PRESETS[presetId];
                    renderTextPresetTweakSliders(preset);
                    const dir = (preset.directional) ? getDirection(presetId, preset.defaultDirection) : null;
                    updatePreview(presetId, dir);
                    if (AG.setStatus) AG.setStatus('RESET PRESET TO DEFAULT VALUES ✓', 'ok');
                }
            });
        }

        document.querySelectorAll('#text-tweak-dir-picker .ag-dir-btn-mini').forEach(function(btn) {
            btn.addEventListener('click', function() {
                const dir = this.dataset.dir;
                const presetId = AG.state.selectedTextPresetId;
                if (presetId) {
                    setDirection(presetId, dir);
                    document.querySelectorAll('#text-tweak-dir-picker .ag-dir-btn-mini').forEach(function(b) {
                        b.classList.toggle('active', b.dataset.dir === dir);
                    });
                    updatePreview(presetId, dir);
                }
            });
        });

        if (AG.dom.effectCategoryTabs) {
            AG.dom.effectCategoryTabs.forEach(function(btn) {
                btn.addEventListener('click', function() {
                    document.querySelectorAll('#effect-category-tabs .cat-btn').forEach(function(b) { b.classList.remove('active'); });
                    btn.classList.add('active');
                    currentEffectCategory = btn.dataset.effectCat;
                    renderTextEffectCards();
                });
            });
        }

        if (AG.dom.layoutCategoryTabs) {
            AG.dom.layoutCategoryTabs.forEach(function(btn) {
                btn.addEventListener('click', function() {
                    document.querySelectorAll('#layout-category-tabs .cat-btn').forEach(function(b) { b.classList.remove('active'); });
                    btn.classList.add('active');
                    currentLayoutCategory = btn.dataset.layoutCat;
                    renderTextLayoutCards();
                });
            });
        }

        if (AG.dom.layoutRatioPills) {
            AG.dom.layoutRatioPills.forEach(function(pill) {
                pill.addEventListener('click', function() {
                    const ratio = pill.dataset.previewRatio || 'portrait';
                    AG.state.layoutPreviewRatio = ratio;
                    AG.dom.layoutRatioPills.forEach(function(p) {
                        p.classList.toggle('active', p === pill);
                    });
                    if (AG.state.selectedTextLayoutId) {
                        updateLayoutPreview(AG.state.selectedTextLayoutId);
                    }
                });
            });
        }

        if (AG.dom.layoutFontMoodSelect) {
            AG.dom.layoutFontMoodSelect.addEventListener('change', function(e) {
                AG.state.layoutFontMood = e.target.value;
            });
        }

        if (AG.dom.layoutInheritFontCheckbox) {
            AG.dom.layoutInheritFontCheckbox.addEventListener('change', function(e) {
                AG.state.layoutInheritFont = !!e.target.checked;
            });
        }

        if (AG.dom.layoutCustomFontInput) {
            AG.dom.layoutCustomFontInput.addEventListener('input', function(e) {
                const val = e.target.value.trim();
                AG.state.layoutCustomFont = val;
                if (AG.dom.layoutClearCustomFont) {
                    AG.dom.layoutClearCustomFont.classList.toggle('hidden', !val);
                }
            });
        }

        if (AG.dom.layoutClearCustomFont) {
            AG.dom.layoutClearCustomFont.addEventListener('click', function() {
                if (AG.dom.layoutCustomFontInput) {
                    AG.dom.layoutCustomFontInput.value = '';
                }
                AG.state.layoutCustomFont = '';
                AG.dom.layoutClearCustomFont.classList.add('hidden');
            });
        }

        if (AG.dom.layoutFontScaleSlider) {
            AG.dom.layoutFontScaleSlider.addEventListener('input', function(e) {
                const val = parseInt(e.target.value, 10) || 100;
                AG.state.layoutFontScale = val;
                if (AG.dom.layoutFontScaleVal) {
                    AG.dom.layoutFontScaleVal.textContent = val + '%';
                }
                if (AG.dom.layoutFontScaleChips) {
                    AG.dom.layoutFontScaleChips.forEach(function(chip) {
                        chip.classList.toggle('active', parseInt(chip.dataset.scale, 10) === val);
                    });
                }
            });
        }

        if (AG.dom.layoutFontScaleChips) {
            AG.dom.layoutFontScaleChips.forEach(function(chip) {
                chip.addEventListener('click', function() {
                    const val = parseInt(chip.dataset.scale, 10) || 100;
                    AG.state.layoutFontScale = val;
                    if (AG.dom.layoutFontScaleSlider) {
                        AG.dom.layoutFontScaleSlider.value = val;
                    }
                    if (AG.dom.layoutFontScaleVal) {
                        AG.dom.layoutFontScaleVal.textContent = val + '%';
                    }
                    AG.dom.layoutFontScaleChips.forEach(function(c) {
                        c.classList.toggle('active', c === chip);
                    });
                });
            });
        }

        if (AG.dom.layoutShapeModeSelect) {
            AG.dom.layoutShapeModeSelect.addEventListener('change', function(e) {
                AG.state.layoutShapeMode = e.target.value;
            });
        }

        if (AG.dom.layoutShapeThicknessSelect) {
            AG.dom.layoutShapeThicknessSelect.addEventListener('change', function(e) {
                AG.state.layoutShapeThickness = parseInt(e.target.value, 10) || 2;
            });
        }

        if (AG.dom.layoutShapeColorSelect) {
            AG.dom.layoutShapeColorSelect.addEventListener('change', function(e) {
                AG.state.layoutShapeColor = e.target.value;
            });
        }

        if (AG.dom.layoutMarginSelect) {
            AG.dom.layoutMarginSelect.addEventListener('change', function(e) {
                AG.state.layoutMarginPct = parseInt(e.target.value, 10) || 8;
            });
        }

        if (AG.dom.layoutColorThemeSelect) {
            AG.dom.layoutColorThemeSelect.addEventListener('change', function(e) {
                AG.state.layoutColorTheme = e.target.value;
            });
        }

        if (AG.dom.layoutResetControls) {
            AG.dom.layoutResetControls.addEventListener('click', function() {
                AG.state.layoutFontMood = 'default';
                AG.state.layoutCustomFont = '';
                AG.state.layoutInheritFont = false;
                AG.state.layoutFontScale = 100;
                AG.state.layoutMarginPct = 8;
                AG.state.layoutShapeMode = 'preset';
                AG.state.layoutShapeThickness = 2;
                AG.state.layoutShapeColor = 'default';
                AG.state.layoutColorTheme = 'default';

                if (AG.dom.layoutFontMoodSelect) {
                    AG.dom.layoutFontMoodSelect.value = 'default';
                }
                if (AG.dom.layoutCustomFontInput) {
                    AG.dom.layoutCustomFontInput.value = '';
                }
                if (AG.dom.layoutClearCustomFont) {
                    AG.dom.layoutClearCustomFont.classList.add('hidden');
                }
                if (AG.dom.layoutInheritFontCheckbox) {
                    AG.dom.layoutInheritFontCheckbox.checked = false;
                }
                if (AG.dom.layoutFontScaleSlider) {
                    AG.dom.layoutFontScaleSlider.value = 100;
                }
                if (AG.dom.layoutFontScaleVal) {
                    AG.dom.layoutFontScaleVal.textContent = '100%';
                }
                if (AG.dom.layoutFontScaleChips) {
                    AG.dom.layoutFontScaleChips.forEach(function(c) {
                        c.classList.toggle('active', c.dataset.scale === '100');
                    });
                }
                if (AG.dom.layoutShapeModeSelect) {
                    AG.dom.layoutShapeModeSelect.value = 'preset';
                }
                if (AG.dom.layoutShapeThicknessSelect) {
                    AG.dom.layoutShapeThicknessSelect.value = '2';
                }
                if (AG.dom.layoutShapeColorSelect) {
                    AG.dom.layoutShapeColorSelect.value = 'default';
                }
                if (AG.dom.layoutMarginSelect) {
                    AG.dom.layoutMarginSelect.value = '8';
                }
                if (AG.dom.layoutColorThemeSelect) {
                    AG.dom.layoutColorThemeSelect.value = 'default';
                }
                AG.setStatus('LAYOUT CONTROLS RESET ✓', 'ok');
            });
        }

        const btnToggleLayoutDeck = document.getElementById('btn-toggle-layout-deck');
        const layoutDeck = document.getElementById('layout-customizer-deck');
        const layoutDeckIcon = document.getElementById('layout-deck-toggle-icon');
        const layoutDeckText = document.getElementById('layout-deck-toggle-text');

        if (btnToggleLayoutDeck && layoutDeck) {
            btnToggleLayoutDeck.addEventListener('click', function () {
                const isCollapsed = layoutDeck.classList.toggle('collapsed');
                if (layoutDeckIcon) layoutDeckIcon.textContent = isCollapsed ? '▸' : '▾';
                if (layoutDeckText) layoutDeckText.textContent = isCollapsed ? 'CONTROLS' : 'DECK';
                btnToggleLayoutDeck.classList.toggle('accent', !isCollapsed);
                if (AG.setStatus) {
                    AG.setStatus(isCollapsed ? 'CONTROLLER DECK FOLDED' : 'CONTROLLER DECK EXPANDED', '');
                }
            });
        }

        document.querySelectorAll('.layout-deck-tab').forEach(function (tab) {
            tab.addEventListener('click', function () {
                const targetTab = this.dataset.deckTab;
                document.querySelectorAll('.layout-deck-tab').forEach(function (t) {
                    t.classList.toggle('active', t === tab);
                });
                document.querySelectorAll('.layout-deck-pane').forEach(function (pane) {
                    pane.classList.toggle('active', pane.id === 'layout-pane-' + targetTab);
                });
            });
        });

        // ─────────────────────────────────────────────────────────────────
        // SYSTEM FONTS DETECTOR & DROPDOWN PICKER
        // ─────────────────────────────────────────────────────────────────
        const CURATED_FONTS = [
            { name: 'Montserrat', postScript: 'Montserrat-Regular', style: 'Sans-Serif' },
            { name: 'Poppins', postScript: 'Poppins-Regular', style: 'Geometric Sans' },
            { name: 'Bebas Neue', postScript: 'BebasNeue', style: 'Display Bold' },
            { name: 'Helvetica Neue', postScript: 'HelveticaNeue', style: 'Neutral Sans' },
            { name: 'Arial', postScript: 'ArialMT', style: 'Standard Sans' },
            { name: 'Segoe UI', postScript: 'SegoeUI', style: 'Modern Sans' },
            { name: 'Inter', postScript: 'Inter-Regular', style: 'Interface Sans' },
            { name: 'Roboto', postScript: 'Roboto-Regular', style: 'Grotesque' },
            { name: 'Futura', postScript: 'Futura-Medium', style: 'Geometric Sans' },
            { name: 'Georgia', postScript: 'Georgia', style: 'Editorial Serif' },
            { name: 'Times New Roman', postScript: 'TimesNewRomanPSMT', style: 'Classic Serif' },
            { name: 'Didot', postScript: 'Didot', style: 'Luxury Serif' },
            { name: 'Playfair Display', postScript: 'PlayfairDisplay-Regular', style: 'Display Serif' },
            { name: 'Cinzel', postScript: 'Cinzel-Regular', style: 'Roman Trajan' },
            { name: 'Oswald', postScript: 'Oswald-Regular', style: 'Condensed Sans' },
            { name: 'Consolas', postScript: 'Consolas', style: 'Monospace Code' },
            { name: 'Courier New', postScript: 'CourierNewPSMT', style: 'Monospace Typewriter' },
            { name: 'Cascadia Code', postScript: 'CascadiaCode', style: 'Terminal Mono' },
            { name: 'Impact', postScript: 'Impact', style: 'Heavy Poster' },
            { name: 'Brush Script MT', postScript: 'BrushScriptMT', style: 'Casual Script' }
        ];

        let allAvailableFonts = CURATED_FONTS.slice();

        function renderFontDropdownList(filterQuery) {
            if (!AG.dom.layoutFontDropdown) return;
            AG.dom.layoutFontDropdown.innerHTML = '';

            const q = (filterQuery || '').toLowerCase().trim();
            const matched = allAvailableFonts.filter(function (f) {
                if (!q) return true;
                return f.name.toLowerCase().includes(q) || (f.postScript && f.postScript.toLowerCase().includes(q));
            });

            if (matched.length === 0) {
                const empty = document.createElement('div');
                empty.className = 'font-drop-empty';
                empty.textContent = 'No matching fonts found.';
                AG.dom.layoutFontDropdown.appendChild(empty);
                AG.dom.layoutFontDropdown.classList.remove('hidden');
                return;
            }

            const displayList = matched.slice(0, 60);

            displayList.forEach(function (font) {
                const item = document.createElement('div');
                item.className = 'font-drop-item';
                if (AG.state.layoutCustomFont && (AG.state.layoutCustomFont === font.name || AG.state.layoutCustomFont === font.postScript)) {
                    item.classList.add('active');
                }

                const meta = document.createElement('div');
                meta.className = 'font-drop-meta';

                const nameEl = document.createElement('span');
                nameEl.className = 'font-drop-name';
                nameEl.textContent = font.name;

                const styleEl = document.createElement('span');
                styleEl.className = 'font-drop-style';
                styleEl.textContent = font.style || 'Regular';

                meta.appendChild(nameEl);
                meta.appendChild(styleEl);

                const sampleEl = document.createElement('span');
                sampleEl.className = 'font-drop-sample';
                sampleEl.textContent = 'Sample';
                sampleEl.style.fontFamily = '"' + font.name + '", sans-serif';

                item.appendChild(meta);
                item.appendChild(sampleEl);

                item.addEventListener('click', function (e) {
                    e.stopPropagation();
                    if (AG.dom.layoutCustomFontInput) {
                        AG.dom.layoutCustomFontInput.value = font.name;
                    }
                    AG.state.layoutCustomFont = font.postScript || font.name;
                    if (AG.dom.layoutClearCustomFont) {
                        AG.dom.layoutClearCustomFont.classList.remove('hidden');
                    }
                    AG.dom.layoutFontDropdown.classList.add('hidden');
                    AG.setStatus('FONT SELECTED: ' + font.name.toUpperCase(), 'ok');
                });

                AG.dom.layoutFontDropdown.appendChild(item);
            });

            AG.dom.layoutFontDropdown.classList.remove('hidden');
        }

        async function scanAndPopulateSystemFonts() {
            AG.setStatus('SCANNING SYSTEM FONTS...', '');
            try {
                const detected = await AG.getSystemFonts();
                if (detected && detected.length > 0) {
                    const seen = {};
                    const merged = [];
                    detected.forEach(function (f) {
                        if (f && f.name && !seen[f.name.toLowerCase()]) {
                            seen[f.name.toLowerCase()] = true;
                            merged.push(f);
                        }
                    });
                    CURATED_FONTS.forEach(function (cf) {
                        if (!seen[cf.name.toLowerCase()]) {
                            seen[cf.name.toLowerCase()] = true;
                            merged.push(cf);
                        }
                    });
                    merged.sort(function (a, b) {
                        return a.name.localeCompare(b.name);
                    });
                    allAvailableFonts = merged;
                    AG.state.layoutDetectedFonts = merged;
                    AG.setStatus(detected.length + ' SYSTEM FONTS DETECTED ✓', 'ok');
                } else {
                    AG.setStatus('USING CURATED SYSTEM FONTS', '');
                }
            } catch (err) {
                AG.setStatus('FONTS READY', '');
            }
            renderFontDropdownList(AG.dom.layoutCustomFontInput ? AG.dom.layoutCustomFontInput.value : '');
        }

        if (AG.dom.btnDetectSystemFonts) {
            AG.dom.btnDetectSystemFonts.addEventListener('click', function (e) {
                e.stopPropagation();
                scanAndPopulateSystemFonts();
            });
        }

        if (AG.dom.layoutCustomFontInput) {
            AG.dom.layoutCustomFontInput.addEventListener('focus', function () {
                renderFontDropdownList(this.value);
            });
            AG.dom.layoutCustomFontInput.addEventListener('input', function () {
                AG.state.layoutCustomFont = this.value.trim();
                if (AG.dom.layoutClearCustomFont) {
                    AG.dom.layoutClearCustomFont.classList.toggle('hidden', !this.value.trim());
                }
                renderFontDropdownList(this.value);
            });
            AG.dom.layoutCustomFontInput.addEventListener('click', function (e) {
                e.stopPropagation();
                renderFontDropdownList(this.value);
            });
        }

        document.addEventListener('click', function (e) {
            if (AG.dom.layoutFontDropdown && !AG.dom.layoutFontDropdown.classList.contains('hidden')) {
                if (!e.target.closest('#layout-font-picker-wrap')) {
                    AG.dom.layoutFontDropdown.classList.add('hidden');
                }
            }
        });

        // ─────────────────────────────────────────────────────────────────
        // TEXT SPLITTER / AUTO CUT CONTROLS
        // ─────────────────────────────────────────────────────────────────
        function updateSplitPreview() {
            const mode = AG.state.splitMode || 'word';
            const alignment = AG.dom.splitAlignmentSelect ? AG.dom.splitAlignmentSelect.value : (AG.state.splitAlignment || 'original');
            const origAction = AG.dom.splitOriginalAction ? AG.dom.splitOriginalAction.value : (AG.state.splitOriginalAction || 'hide');
            const staggerOrder = AG.dom.splitStaggerOrderSelect ? AG.dom.splitStaggerOrderSelect.value : (AG.state.splitStaggerOrder || 'forward');
            const staggerFrames = AG.dom.splitStaggerSlider ? (parseInt(AG.dom.splitStaggerSlider.value, 10) || 0) : (AG.state.splitStaggerFrames || 0);
            const preserveVisual = AG.dom.splitPreserveVisual ? !!AG.dom.splitPreserveVisual.checked : (AG.state.splitPreserveVisual !== false);
            const parentNull = AG.dom.splitParentNull ? !!AG.dom.splitParentNull.checked : (AG.state.splitParentNull !== false);

            const stageEl = document.getElementById('split-stage');
            const tokensEl = document.getElementById('split-stage-tokens');
            const summaryEl = document.getElementById('split-preview-summary');
            const metaTextEl = document.getElementById('split-preview-badges');

            const modeLabel = mode === 'char' ? 'By Character' : (mode === 'line' ? 'By Line' : 'By Word');
            if (summaryEl) summaryEl.textContent = modeLabel + (staggerFrames > 0 ? (' · ' + staggerFrames + 'f') : '');

            const alignLabels = { original: 'Keep Orig', center: 'Center', left: 'Left', right: 'Right' };
            if (metaTextEl) {
                metaTextEl.textContent = (alignLabels[alignment] || 'Keep Orig') +
                    (parentNull ? ' · +Null' : '') +
                    (staggerFrames > 0 ? (' · ' + (staggerOrder === 'reverse' ? 'N→1' : '1→N')) : '');
            }

            if (stageEl) {
                stageEl.dataset.mode = mode;
                stageEl.dataset.align = alignment;
                stageEl.dataset.null = parentNull ? '1' : '0';
                stageEl.dataset.orig = origAction;
                stageEl.dataset.preserve = preserveVisual ? '1' : '0';
            }

            if (tokensEl) {
                tokensEl.innerHTML = '';
                const stepMs = staggerFrames > 0 ? Math.min(70, 18 + staggerFrames * 4) : 0;
                const pieces = [];
                function createTokenChip(text, extraClass) {
                    const chip = document.createElement('span');
                    chip.className = 'split-token-chip' + (extraClass ? (' ' + extraClass) : '');
                    const label = document.createElement('span');
                    label.textContent = text;
                    const pivot = document.createElement('span');
                    pivot.className = 'split-token-pivot';
                    pivot.setAttribute('aria-hidden', 'true');
                    chip.appendChild(label);
                    chip.appendChild(pivot);
                    pieces.push(chip);
                    return chip;
                }
                if (mode === 'char') {
                    const rows = [['A', 'R', 'K', 'A'], ['M', 'O', 'T', 'I', 'O', 'N']];
                    rows.forEach(function (letters) {
                        const rowEl = document.createElement('div');
                        rowEl.className = 'split-token-line';
                        letters.forEach(function (ch) {
                            rowEl.appendChild(createTokenChip(ch, 'is-char'));
                        });
                        tokensEl.appendChild(rowEl);
                    });
                } else if (mode === 'word') {
                    const wordRows = [['ARKA', 'STUDIO'], ['MOTION', 'TEXT']];
                    wordRows.forEach(function (words) {
                        const rowEl = document.createElement('div');
                        rowEl.className = 'split-token-line';
                        words.forEach(function (w) {
                            rowEl.appendChild(createTokenChip(w, ''));
                        });
                        tokensEl.appendChild(rowEl);
                    });
                } else {
                    const lines = ['ARKA STUDIO', 'MOTION TEXT'];
                    lines.forEach(function (ln) {
                        const rowEl = document.createElement('div');
                        rowEl.className = 'split-token-line';
                        rowEl.appendChild(createTokenChip(ln, 'is-line'));
                        tokensEl.appendChild(rowEl);
                    });
                }
                const lastIdx = Math.max(0, pieces.length - 1);
                pieces.forEach(function (chip, idx) {
                    const orderIdx = staggerOrder === 'reverse' ? (lastIdx - idx) : idx;
                    chip.style.animationDelay = (orderIdx * stepMs) + 'ms';
                });
            }
        }
        AG.updateSplitPreview = updateSplitPreview;

        if (AG.dom.splitModeBtns) {
            AG.dom.splitModeBtns.forEach(function (btn) {
                btn.addEventListener('click', function () {
                    const m = this.dataset.splitMode;
                    AG.state.splitMode = m;
                    AG.dom.splitModeBtns.forEach(function (b) {
                        b.classList.toggle('active', b === btn);
                    });
                    updateSplitPreview();
                });
            });
        }

        if (AG.dom.splitPreserveVisual) {
            AG.dom.splitPreserveVisual.addEventListener('change', function (e) {
                AG.state.splitPreserveVisual = e.target.checked;
                updateSplitPreview();
            });
        }

        if (AG.dom.splitParentNull) {
            AG.dom.splitParentNull.addEventListener('change', function (e) {
                AG.state.splitParentNull = e.target.checked;
                updateSplitPreview();
            });
        }

        if (AG.dom.splitStaggerSlider) {
            AG.dom.splitStaggerSlider.addEventListener('input', function (e) {
                const val = parseInt(e.target.value, 10) || 0;
                AG.state.splitStaggerFrames = val;
                if (AG.dom.splitStaggerVal) {
                    AG.dom.splitStaggerVal.textContent = val + 'f';
                }
                updateSplitPreview();
            });
        }

        if (AG.dom.splitOriginalAction) {
            AG.dom.splitOriginalAction.addEventListener('change', function (e) {
                AG.state.splitOriginalAction = e.target.value;
                updateSplitPreview();
            });
        }

        if (AG.dom.splitAlignmentSelect) {
            AG.dom.splitAlignmentSelect.addEventListener('change', function (e) {
                AG.state.splitAlignment = e.target.value;
                updateSplitPreview();
            });
        }

        if (AG.dom.splitStaggerOrderSelect) {
            AG.dom.splitStaggerOrderSelect.addEventListener('change', function (e) {
                AG.state.splitStaggerOrder = e.target.value;
                updateSplitPreview();
            });
        }

        if (AG.dom.splitLayerStackSelect) {
            AG.dom.splitLayerStackSelect.addEventListener('change', function (e) {
                AG.state.splitLayerStack = e.target.value;
                updateSplitPreview();
            });
        }

        updateSplitPreview();

        function executeTextSplit(forcedMode) {
            const splitPayload = {
                mode: forcedMode || AG.state.splitMode || 'word',
                preserveVisual: AG.dom.splitPreserveVisual ? AG.dom.splitPreserveVisual.checked : (AG.state.splitPreserveVisual !== false),
                parentToNull: AG.dom.splitParentNull ? AG.dom.splitParentNull.checked : (AG.state.splitParentNull !== false),
                staggerFrames: AG.dom.splitStaggerSlider ? (parseInt(AG.dom.splitStaggerSlider.value, 10) || 0) : (AG.state.splitStaggerFrames || 0),
                keepOriginal: AG.dom.splitOriginalAction ? AG.dom.splitOriginalAction.value : (AG.state.splitOriginalAction || 'hide'),
                alignment: AG.dom.splitAlignmentSelect ? AG.dom.splitAlignmentSelect.value : (AG.state.splitAlignment || 'original'),
                staggerOrder: AG.dom.splitStaggerOrderSelect ? AG.dom.splitStaggerOrderSelect.value : (AG.state.splitStaggerOrder || 'forward'),
                layerStack: AG.dom.splitLayerStackSelect ? AG.dom.splitLayerStackSelect.value : (AG.state.splitLayerStack || 'top_to_bottom')
            };
            AG.splitText(splitPayload);
        }

        if (AG.dom.btnExecuteSplit) {
            AG.dom.btnExecuteSplit.addEventListener('click', function () {
                executeTextSplit();
            });
        }

        // Memory leak & background lifecycle optimization: pause loops when panel is hidden
        document.addEventListener('visibilitychange', function () {
            if (document.hidden) {
                stopTypewriterPreview();
                document.body.classList.add('preview-suspended');
                if (window.ArkaGraphShakePreview) {
                    window.ArkaGraphShakePreview.stop();
                }
                if (AG.dom.textVideoPreview) {
                    AG.dom.textVideoPreview.pause();
                }
            } else {
                document.body.classList.remove('preview-suspended');
                if (AG.state.activeView === 'graph') AG.resizeCanvas();
                if (AG.state.activeView === 'text' && AG.state.activeTextSubView === 'animation') {
                    const id = AG.state.selectedTextPresetId;
                    if (id) updatePreview(id, getDirection(id));
                }
                if (AG.state.activeView === 'shake' && window.ArkaGraphShakePreview) {
                    window.ArkaGraphShakePreview.start();
                } else if (AG.state.activeView === 'text' && AG.state.activeTextSubView === 'effect' && AG.dom.textVideoPreview) {
                    AG.dom.textVideoPreview.play().catch(function(){});
                }
            }
        });

        window.addEventListener('unload', stopTypewriterPreview);

        renderTextPresetCards();
        renderTextEffectCards();
        renderTextLayoutCards();
        initFxCutModule();
        setTextAnimMode(AG.state.textAnimMode);
        setMainView(AG.state.activeView);
        setTextSubView(AG.state.activeTextSubView || 'animation');
        setGraphDrawer(null);
        updateModifierBadge();
        AG.syncCategoryLayoutCounts = function () {
            function setCatCount(btn, count) {
                if (!btn) return;
                let badge = btn.querySelector('.cat-count');
                if (!badge) {
                    badge = document.createElement('span');
                    badge.className = 'cat-count';
                    btn.appendChild(badge);
                }
                badge.textContent = String(count);
            }

            const textList = Object.keys(window.TEXT_PRESETS || {}).map(function (k) { return window.TEXT_PRESETS[k]; });
            document.querySelectorAll('#text-category-tabs .cat-btn:not(.ag-custom-cat-btn):not(.ag-cat-add-btn)').forEach(function (btn) {
                const c = btn.dataset.cat;
                if (c === 'all') setCatCount(btn, textList.length);
                else if (c === 'fav') setCatCount(btn, textFavorites.length);
                else setCatCount(btn, textList.filter(function (p) { return p.category === c; }).length);
            });
            if (AG.customCats) {
                AG.customCats.renderCategoryButtons(document.getElementById('text-category-tabs'), 'text_anim', {
                    insertBeforeSelector: '#text-granularity-tree',
                    activeCategory: currentTextCategory,
                    existingBuiltins: ['clean', 'kinetic', 'commercial', 'collage', 'amv'],
                    onSelect: function (val) {
                        document.querySelectorAll('#text-category-tabs .cat-btn').forEach(function (b) { b.classList.remove('active'); });
                        currentTextCategory = val;
                        renderTextPresetCards();
                    },
                    onCreated: function (val) {
                        document.querySelectorAll('#text-category-tabs .cat-btn').forEach(function (b) { b.classList.remove('active'); });
                        currentTextCategory = val;
                        renderTextPresetCards();
                    },
                    onDelete: function (deletedName) {
                        if (currentTextCategory === ('custom:' + deletedName)) {
                            currentTextCategory = 'all';
                            const allBtn = document.querySelector('#text-category-tabs .cat-btn[data-cat="all"]');
                            if (allBtn) allBtn.classList.add('active');
                        }
                        renderTextPresetCards();
                    }
                });
            }

            const textCatFiltered = textList.filter(function (p) {
                if (currentTextCategory === 'fav') return textFavorites.includes(p.id);
                if (currentTextCategory.indexOf('custom:') === 0) {
                    return AG.customCats ? AG.customCats.hasItem('text_anim', currentTextCategory.slice(7), p.id) : false;
                }
                if (currentTextCategory !== 'all') return p.category === currentTextCategory;
                return true;
            });
            document.querySelectorAll('#text-granularity-tree .ag-sub-tree-btn').forEach(function (btn) {
                const g = btn.dataset.gran;
                if (g === 'all') setCatCount(btn, textCatFiltered.length);
                else if (g === 'char') setCatCount(btn, textCatFiltered.filter(function (p) { const b = p.advanced && p.advanced.basedOn ? Number(p.advanced.basedOn) : 1; return b === 1 || b === 2; }).length);
                else if (g === 'word') setCatCount(btn, textCatFiltered.filter(function (p) { return p.advanced && Number(p.advanced.basedOn) === 3; }).length);
                else if (g === 'line') setCatCount(btn, textCatFiltered.filter(function (p) { return p.advanced && Number(p.advanced.basedOn) === 4; }).length);
            });

            const effList = Object.keys(window.TEXT_EFFECTS || {}).map(function (k) { return window.TEXT_EFFECTS[k]; });
            document.querySelectorAll('#effect-category-tabs .cat-btn:not(.ag-custom-cat-btn):not(.ag-cat-add-btn)').forEach(function (btn) {
                const c = btn.dataset.effectCat;
                if (c === 'all') setCatCount(btn, effList.length);
                else if (c === 'fav') setCatCount(btn, effectFavorites.length);
                else setCatCount(btn, effList.filter(function (p) { return p.category === c; }).length);
            });
            if (AG.customCats) {
                AG.customCats.renderCategoryButtons(document.getElementById('effect-category-tabs'), 'text_effect', {
                    activeCategory: currentEffectCategory,
                    existingBuiltins: ['glow', 'kinetic', 'glitch', 'audio'],
                    onSelect: function (val) {
                        document.querySelectorAll('#effect-category-tabs .cat-btn').forEach(function (b) { b.classList.remove('active'); });
                        currentEffectCategory = val;
                        renderTextEffectCards();
                    },
                    onCreated: function (val) {
                        document.querySelectorAll('#effect-category-tabs .cat-btn').forEach(function (b) { b.classList.remove('active'); });
                        currentEffectCategory = val;
                        renderTextEffectCards();
                    },
                    onDelete: function (deletedName) {
                        if (currentEffectCategory === ('custom:' + deletedName)) {
                            currentEffectCategory = 'all';
                            const allBtn = document.querySelector('#effect-category-tabs .cat-btn[data-effect-cat="all"]');
                            if (allBtn) allBtn.classList.add('active');
                        }
                        renderTextEffectCards();
                    }
                });
            }

            const layList = Object.keys(window.TEXT_LAYOUTS || {}).map(function (k) { return window.TEXT_LAYOUTS[k]; });
            document.querySelectorAll('#layout-category-tabs .cat-btn:not(.ag-custom-cat-btn):not(.ag-cat-add-btn)').forEach(function (btn) {
                const c = btn.dataset.layoutCat;
                if (c === 'all') setCatCount(btn, layList.length);
                else if (c === 'fav') setCatCount(btn, layoutFavorites.length);
                else setCatCount(btn, layList.filter(function (p) { return p.category === c; }).length);
            });
            if (AG.customCats) {
                AG.customCats.renderCategoryButtons(document.getElementById('layout-category-tabs'), 'text_layout', {
                    activeCategory: currentLayoutCategory,
                    existingBuiltins: ['editorial', 'title', 'minimal', 'card', 'poster'],
                    onSelect: function (val) {
                        document.querySelectorAll('#layout-category-tabs .cat-btn').forEach(function (b) { b.classList.remove('active'); });
                        currentLayoutCategory = val;
                        renderTextLayoutCards();
                    },
                    onCreated: function (val) {
                        document.querySelectorAll('#layout-category-tabs .cat-btn').forEach(function (b) { b.classList.remove('active'); });
                        currentLayoutCategory = val;
                        renderTextLayoutCards();
                    },
                    onDelete: function (deletedName) {
                        if (currentLayoutCategory === ('custom:' + deletedName)) {
                            currentLayoutCategory = 'all';
                            const allBtn = document.querySelector('#layout-category-tabs .cat-btn[data-layout-cat="all"]');
                            if (allBtn) allBtn.classList.add('active');
                        }
                        renderTextLayoutCards();
                    }
                });
            }

            if (window.ArkaGraphShakePresets && typeof window.ArkaGraphShakePresets.getAll === 'function') {
                const skAll = window.ArkaGraphShakePresets.getAll();
                const skFavs = typeof window.ArkaGraphShakePresets.getFavorites === 'function' ? window.ArkaGraphShakePresets.getFavorites() : [];
                document.querySelectorAll('.shake-categories-bar .shake-cat-btn:not(.ag-custom-cat-btn):not(.ag-cat-add-btn)').forEach(function (btn) {
                    const c = btn.dataset.shakeCat;
                    if (c === 'ALL') setCatCount(btn, skAll.length);
                    else if (c === 'FAV') setCatCount(btn, skFavs.length);
                    else if (c === 'CUSTOM') setCatCount(btn, skAll.filter(function (s) { return s.isCustom === true || s.category === 'CUSTOM'; }).length);
                    else setCatCount(btn, skAll.filter(function (s) { return s.category === c; }).length);
                });
                if (AG.customCats) {
                    const activeSkBtn = document.querySelector('.shake-categories-bar .shake-cat-btn.active');
                    const activeSkVal = activeSkBtn ? (activeSkBtn.dataset.shakeCat || 'ALL') : 'ALL';
                    const shakeSearchEl = document.getElementById('shake-preset-search');
                    AG.customCats.renderCategoryButtons(document.querySelector('.shake-categories-bar'), 'shake', {
                        extraClass: 'shake-cat-btn',
                        shakeDataset: true,
                        activeCategory: activeSkVal,
                        existingBuiltins: ['IMPACT', 'CAMERA', 'GLITCH', 'AMV', 'CUSTOM'],
                        onSelect: function (val) {
                            document.querySelectorAll('.shake-categories-bar .shake-cat-btn').forEach(function (b) {
                                b.classList.toggle('active', b.dataset.shakeCat === val);
                            });
                            if (root.ArkaGraphShakeUi && typeof root.ArkaGraphShakeUi.renderPresetCards === 'function') {
                                root.ArkaGraphShakeUi.renderPresetCards(val, shakeSearchEl ? shakeSearchEl.value : '');
                            }
                        },
                        onCreated: function (val) {
                            document.querySelectorAll('.shake-categories-bar .shake-cat-btn').forEach(function (b) {
                                b.classList.toggle('active', b.dataset.shakeCat === val);
                            });
                            if (root.ArkaGraphShakeUi && typeof root.ArkaGraphShakeUi.renderPresetCards === 'function') {
                                root.ArkaGraphShakeUi.renderPresetCards(val, shakeSearchEl ? shakeSearchEl.value : '');
                            }
                        },
                        onDelete: function (deletedName) {
                            if (activeSkVal === ('custom:' + deletedName)) {
                                document.querySelectorAll('.shake-categories-bar .shake-cat-btn').forEach(function (b) {
                                    b.classList.toggle('active', b.dataset.shakeCat === 'ALL');
                                });
                                if (root.ArkaGraphShakeUi && typeof root.ArkaGraphShakeUi.renderPresetCards === 'function') {
                                    root.ArkaGraphShakeUi.renderPresetCards('ALL', shakeSearchEl ? shakeSearchEl.value : '');
                                }
                            } else {
                                AG.syncCategoryLayoutCounts();
                            }
                        }
                    });
                }
            }

            const fxSub = AG.state.activeFxCutSubView || 'doodle';
            const fxSubList = (window.FXCUT_PRESETS || []).filter(function (p) { return p.category === fxSub; });
            document.querySelectorAll('#fxcut-category-tabs .cat-btn:not(.ag-custom-cat-btn):not(.ag-cat-add-btn)').forEach(function (btn) {
                const c = btn.dataset.fxcutFilter;
                if (c === 'all') setCatCount(btn, fxSubList.length);
                else if (c === 'fav') setCatCount(btn, fxSubList.filter(function (p) { return fxCutFavorites.includes(p.id); }).length);
            });
            if (AG.customCats) {
                AG.customCats.renderCategoryButtons(document.getElementById('fxcut-category-tabs'), 'studio_' + fxSub, {
                    activeCategory: currentFxCutCategory,
                    existingBuiltins: [],
                    onSelect: function (val) {
                        document.querySelectorAll('#fxcut-category-tabs .cat-btn').forEach(function (b) { b.classList.remove('active'); });
                        currentFxCutCategory = val;
                        renderFxCutCards();
                    },
                    onCreated: function (val) {
                        document.querySelectorAll('#fxcut-category-tabs .cat-btn').forEach(function (b) { b.classList.remove('active'); });
                        currentFxCutCategory = val;
                        renderFxCutCards();
                    },
                    onDelete: function (deletedName) {
                        if (currentFxCutCategory === ('custom:' + deletedName)) {
                            currentFxCutCategory = 'all';
                            const allBtn = document.querySelector('#fxcut-category-tabs .cat-btn[data-fxcut-filter="all"]');
                            if (allBtn) allBtn.classList.add('active');
                        }
                        renderFxCutCards();
                    }
                });
            }
        };
        AG.syncCategoryLayoutCounts();
        function syncQuickCatButtons() {
            const isSidebar = document.body.classList.contains('ag-sidebar-cats');
            document.querySelectorAll('.icons-layout, .sfx-layout').forEach(function (el) {
                el.classList.toggle('is-sidebar-open', isSidebar);
            });
            document.querySelectorAll('.ag-cat-layout-toggle').forEach(function (btn) {
                btn.classList.toggle('active', isSidebar);
                btn.title = isSidebar ? 'Switch to Top Chips categories' : 'Switch to Sidebar Folder categories';
                btn.setAttribute('aria-pressed', isSidebar ? 'true' : 'false');
                btn.innerHTML = isSidebar
                    ? '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="4" rx="1"/><rect x="3" y="11" width="8" height="9" rx="1.5"/><rect x="13" y="11" width="8" height="9" rx="1.5"/></svg>'
                    : '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="6" height="16" rx="1.5"/><rect x="11" y="4" width="10" height="7" rx="1.5"/><rect x="11" y="13" width="10" height="7" rx="1.5"/></svg>';
            });
        }
        function attachCatLayoutToggle(bar) {
            if (!bar) return;
            const sw = bar.querySelector('.ag-search-wrap');
            if (!sw || bar.querySelector('.ag-cat-layout-toggle')) return;
            let row = sw.closest('.ag-search-bar-row');
            if (!row) {
                row = document.createElement('div');
                row.className = 'ag-search-bar-row';
                sw.parentNode.insertBefore(row, sw);
                row.appendChild(sw);
            }
            const tBtn = document.createElement('button');
            tBtn.type = 'button';
            tBtn.className = 'icon-action-btn btn-icon ag-cat-layout-toggle';
            tBtn.setAttribute('aria-label', 'Toggle category layout');
            tBtn.addEventListener('click', function () {
                const currentlySidebar = !!(AG.currentSettings && AG.currentSettings.features && AG.currentSettings.features.categoryLayout === 'sidebar');
                const nextMode = currentlySidebar ? 'chips' : 'sidebar';
                if (AG.settingsPanel && typeof AG.settingsPanel.updateFeatures === 'function') {
                    AG.settingsPanel.updateFeatures({ categoryLayout: nextMode });
                } else {
                    document.body.classList.toggle('ag-sidebar-cats', nextMode === 'sidebar');
                }
                syncQuickCatButtons();
                if (typeof AG.setStatus === 'function') {
                    AG.setStatus(nextMode === 'sidebar' ? 'SIDEBAR VIEW ✓' : 'TOP CHIPS VIEW ✓', 'ok');
                }
            });
            sw.parentNode.insertBefore(tBtn, sw.nextSibling);
            syncQuickCatButtons();
        }
        AG.attachCatLayoutToggle = attachCatLayoutToggle;
        AG.syncCatLayoutToggleButtons = syncQuickCatButtons;
        document.querySelectorAll('.ag-filter-bar').forEach(attachCatLayoutToggle);
        syncQuickCatButtons();
        const prevOnTheme = AG.onThemeChange;
        AG.onThemeChange = function () {
            if (typeof prevOnTheme === 'function') prevOnTheme();
            syncQuickCatButtons();
        };
        if (typeof AG.syncAllSliderFills === 'function') {
            AG.syncAllSliderFills(document);
        }

        const initId = AG.state.selectedTextPresetId;
        if (initId) {
            const initPreset = window.TEXT_PRESETS && window.TEXT_PRESETS[initId];
            const initDir = (initPreset && initPreset.directional) ? getDirection(initId, initPreset.defaultDirection) : null;
            updatePreview(initId, initDir);
            const initCard = AG.dom.textPresetGrid.querySelector('.preset-card[data-preset-id="' + initId + '"]');
            if (initPreset && initCard) {
                showTextPresetTweakCard(initCard, initPreset);
            }
        }

        const initLayoutId = AG.state.selectedTextLayoutId;
        if (initLayoutId && AG.state.activeTextSubView === 'layout') {
            updateLayoutPreview(initLayoutId);
        }

        const graphBg   = document.getElementById('graph-bg-layer');
        const graphGrad = document.getElementById('graph-bg-gradient');
        const textBg    = document.getElementById('text-bg-layer');
        const textGrad  = document.getElementById('text-bg-gradient');
        const shakeBg   = document.getElementById('shake-bg-layer');
        const shakeGrad = document.getElementById('shake-bg-gradient');
        const fxcutBg   = document.getElementById('fxcut-bg-layer');
        const fxcutGrad = document.getElementById('fxcut-bg-gradient');

        function syncAllBgs() {
            if (!graphBg) return;
            if (textBg) {
                textBg.style.backgroundImage = graphBg.style.backgroundImage;
                textBg.className = graphBg.className;
            }
            if (textGrad && graphGrad) textGrad.className = graphGrad.className;
            if (shakeBg) {
                shakeBg.style.backgroundImage = graphBg.style.backgroundImage;
                shakeBg.className = graphBg.className;
            }
            if (shakeGrad && graphGrad) shakeGrad.className = graphGrad.className;
            if (fxcutBg) {
                fxcutBg.style.backgroundImage = graphBg.style.backgroundImage;
                fxcutBg.className = graphBg.className;
            }
            if (fxcutGrad && graphGrad) fxcutGrad.className = graphGrad.className;
            updateFxCutPreview();
        }

        if (graphBg) {
            syncAllBgs();
            new MutationObserver(function() {
                syncAllBgs();
            }).observe(graphBg, { attributes: true, attributeFilter: ['style', 'class'] });
        }

        AG.onThemeChange = function () {
            if (AG.state.selectedTextPresetId === 'typewriterCursor') {
                const overrides = (AG.state.textPresetOverrides && AG.state.textPresetOverrides['typewriterCursor']) || {};
                overrides.cursorCustomColor = null;
                overrides.cursorCustomColorManual = false;
                const preset = window.TEXT_PRESETS && window.TEXT_PRESETS['typewriterCursor'];
                if (preset) {
                    renderTextPresetTweakSliders(preset);
                    updatePreview('typewriterCursor');
                }
            } else if (AG.state.activeTextSubView === 'animation' && AG.state.selectedTextPresetId) {
                updatePreview(AG.state.selectedTextPresetId);
            }
        };
    }

    AG.bindUiEvents = bindUiEvents;
})();
