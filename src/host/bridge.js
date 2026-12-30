(function () {
    'use strict';
    const AG = window.AG;

    function evalHostScript(methodName) {
        const args = Array.prototype.slice.call(arguments, 1);
        return new Promise(function (resolve) {
            if (!AG.csInterface) { resolve('PREVIEW_MODE'); return; }
            try {
                const extRoot = AG.csInterface.getSystemPath(SystemPath.EXTENSION).replace(/\\/g, '/');
                let codePrefix = '';

                // If Node.js is active in CEP, read the target JSX file directly from disk into memory!
                if (window.require) {
                    try {
                        const fs = window.require('fs');
                        const path = window.require('path');
                        const fileMap = {
                            arkaGraphSplitText: [path.join(extRoot, 'host', 'text', 'text-split.jsx')],
                            arkaGraphReadAnchor: [path.join(extRoot, 'host', 'core', 'anchor-point.jsx')],
                            arkaGraphApplyAnchor: [path.join(extRoot, 'host', 'core', 'anchor-point.jsx')],
                            arkaGraphAlignLayers: [
                                path.join(extRoot, 'host', 'core', 'composition.jsx'),
                                path.join(extRoot, 'host', 'core', 'anchor-point.jsx'),
                                path.join(extRoot, 'host', 'core', 'anchor-align.jsx')
                            ],
                            arkaGraphReadParagraph: [
                                path.join(extRoot, 'host', 'core', 'composition.jsx'),
                                path.join(extRoot, 'host', 'core', 'anchor-point.jsx'),
                                path.join(extRoot, 'host', 'core', 'paragraph.jsx')
                            ],
                            arkaGraphApplyParagraph: [
                                path.join(extRoot, 'host', 'core', 'composition.jsx'),
                                path.join(extRoot, 'host', 'core', 'anchor-point.jsx'),
                                path.join(extRoot, 'host', 'core', 'anchor-align.jsx'),
                                path.join(extRoot, 'host', 'core', 'paragraph.jsx')
                            ],
                            arkaGraphStaggerSelection: [
                                path.join(extRoot, 'host', 'core', 'composition.jsx'),
                                path.join(extRoot, 'host', 'core', 'ae-properties.jsx'),
                                path.join(extRoot, 'host', 'core', 'undo.jsx'),
                                path.join(extRoot, 'host', 'core', 'layer-tools.jsx')
                            ],
                            arkaGraphCreateCenterNull: [
                                path.join(extRoot, 'host', 'core', 'composition.jsx'),
                                path.join(extRoot, 'host', 'core', 'undo.jsx'),
                                path.join(extRoot, 'host', 'core', 'layer-tools.jsx')
                            ],
                            arkaGraphApplyTextAnimation: [
                                path.join(extRoot, 'host', 'text', 'text-expression-builders.jsx'),
                                path.join(extRoot, 'host', 'text', 'text-animation.jsx')
                            ],
                            arkaGraphApplyTextEffect: [path.join(extRoot, 'host', 'text', 'text-effects.jsx')],
                            arkaGraphApplyCollageGenerator: [path.join(extRoot, 'host', 'text', 'text-effects.jsx')],
                            arkaGraphApplyTextLayout: [path.join(extRoot, 'host', 'text', 'text-layout.jsx')],
                            arkaGraphApplyShake: [path.join(extRoot, 'host', 'shake', 'shake-apply.jsx')],
                            arkaGraphClearShake: [path.join(extRoot, 'host', 'shake', 'shake-clear.jsx')],
                            arkaGraphApplyFxCut: [
                                path.join(extRoot, 'host', 'text', 'text-effects.jsx'),
                                path.join(extRoot, 'host', 'fxcut', 'fxcut-apply.jsx')
                            ],
                            arkaGraphPickColor: [path.join(extRoot, 'host', 'core', 'color-picker.jsx')],
                            arkaVaultGetSelectedCompInfo: [
                                path.join(extRoot, 'host', 'core', 'json.jsx'),
                                path.join(extRoot, 'host', 'vault', 'inspect.jsx')
                            ],
                            arkaVaultSelectFolder: [
                                path.join(extRoot, 'host', 'core', 'json.jsx'),
                                path.join(extRoot, 'host', 'vault', 'inspect.jsx')
                            ],
                            arkaVaultSaveSelectedComp: [
                                path.join(extRoot, 'host', 'core', 'json.jsx'),
                                path.join(extRoot, 'host', 'vault', 'inspect.jsx'),
                                path.join(extRoot, 'host', 'vault', 'save.jsx')
                            ],
                            arkaVaultImportAsset: [
                                path.join(extRoot, 'host', 'core', 'json.jsx'),
                                path.join(extRoot, 'host', 'vault', 'import.jsx')
                            ],
                            arkaIconsCreateShapeLayer: [
                                path.join(extRoot, 'host', 'core', 'json.jsx'),
                                path.join(extRoot, 'host', 'icons', 'create.jsx')
                            ],
                            arkaSfxImportAudio: [
                                path.join(extRoot, 'host', 'core', 'json.jsx'),
                                path.join(extRoot, 'host', 'sfx', 'import.jsx')
                            ],
                            arkaMockupsCreateRig: [
                                path.join(extRoot, 'host', 'core', 'json.jsx'),
                                path.join(extRoot, 'host', 'mockups', 'create.jsx')
                            ],
                            arkaGraphInspectSelectedLayer: [
                                path.join(extRoot, 'host', 'core', 'json.jsx'),
                                path.join(extRoot, 'host', 'core', 'layer-inspector.jsx')
                            ],
                            arkaGraphInspectAction: [
                                path.join(extRoot, 'host', 'core', 'json.jsx'),
                                path.join(extRoot, 'host', 'core', 'layer-inspector.jsx')
                            ]
                        };
                        const targetFiles = fileMap[methodName];
                        if (Array.isArray(targetFiles)) {
                            targetFiles.forEach(function (f) {
                                if (fs.existsSync(f)) {
                                    codePrefix += fs.readFileSync(f, 'utf8') + '\n';
                                }
                            });
                        }
                    } catch(nodeErr) {}
                }

                // Fallback: evaluate file directly via ExtendScript File object
                if (!codePrefix && methodName === 'arkaGraphSplitText') {
                    codePrefix = 'try { $.evalFile(new File("' + extRoot + '/host/text/text-split.jsx")); } catch(e) {}; ';
                }
                if (!codePrefix && (methodName === 'arkaGraphReadAnchor' || methodName === 'arkaGraphApplyAnchor')) {
                    codePrefix = 'try { $.evalFile(new File("' + extRoot + '/host/core/anchor-point.jsx")); } catch(e) {}; ';
                }

                const call = methodName + '(' + args.map(function (a) { return JSON.stringify(a); }).join(',') + ');';
                AG.csInterface.evalScript(codePrefix + call, function(res) {
                    if (res && res.indexOf('ERROR:') === 0) {
                        console.error('Host Script Error in ' + methodName + ':', res);
                    }
                    resolve(res);
                });
            } catch (err) {
                resolve('ERROR: Host communication failed. ' + (err.message || err));
            }
        });
    }

    function applyDirectionToPayload(payload, direction, customDist) {
        if (!direction || !payload.animator) return payload;

        const anim = payload.animator;
        if (!Array.isArray(anim.position)) return payload;

        const [ox, oy, oz] = anim.position;
        const defaultDir = payload.defaultDirection || 'up';

        let primaryMag = (customDist !== null && customDist !== undefined && Number(customDist) > 0) ? Number(customDist) : 0;
        let secondaryMag = 0;
        const isDefaultVertical = (defaultDir === 'up' || defaultDir === 'down');

        if (primaryMag === 0) {
            if (isDefaultVertical) {
                primaryMag = Math.abs(oy);
                secondaryMag = ox; 
            } else {
                primaryMag = Math.abs(ox);
                secondaryMag = oy; 
            }
            if (primaryMag === 0) primaryMag = isDefaultVertical ? 85 : 150;
        } else {
            secondaryMag = isDefaultVertical ? ox : oy;
        }

        let newX = 0, newY = 0;
        const isTargetVertical = (direction === 'up' || direction === 'down');

        if (isTargetVertical) {
            newY = (direction === 'up') ? primaryMag : -primaryMag;
            newX = secondaryMag;
        } else {
            newX = (direction === 'left') ? primaryMag : -primaryMag;
            newY = secondaryMag;
        }

        const modified = JSON.parse(JSON.stringify(payload));
        modified.animator.position = [newX, newY, oz];

        const defaultIsNegative = (defaultDir === 'down' || defaultDir === 'right');
        const targetIsNegative = (direction === 'down' || direction === 'right');
        const needsFlip = (defaultIsNegative !== targetIsNegative);

        if (typeof modified.animator.rotation !== 'undefined' && needsFlip) {
            modified.animator.rotation = -anim.rotation;
        }

        if (typeof modified.animator.rotationX !== 'undefined' && isTargetVertical && needsFlip) {
            modified.animator.rotationX = -anim.rotationX;
        }
        if (typeof modified.animator.rotationY !== 'undefined' && !isTargetVertical && needsFlip) {
            modified.animator.rotationY = -anim.rotationY;
        }

        return modified;
    }

    function captureAppliedCurve(snapshot) {
        let reference = snapshot;
        if (snapshot.engine === 'bezier' && snapshot.params.mode === 'speed' && AG.getFittedSpeedViewport) {
            reference = Object.assign({}, snapshot, { viewport: AG.getFittedSpeedViewport(snapshot.params) });
        }
        // Successful Apply starts a fresh, readable Speed view. The reference
        // receives the applied curve's own fit, never a stale manual zoom.
        if (AG.fitSpeedGraph) AG.fitSpeedGraph();
        AG.captureReferenceCurve(true, reference);
    }

    async function applyToSelected() {
        const appliedSnapshot = AG.getCurrentSnapshot();
        AG.setStatus('APPLYING...', '');
        const pFps = Math.round(Number(AG.state.posterizeFps || 0));
        if (AG.state.engine === 'bezier' && !AG.isLoopActive() && pFps <= 0 &&
            AG.state.params.bezier.x1 >= 0.001 && AG.state.params.bezier.x2 <= 0.999) {
            const bz = AG.state.params.bezier;
            const result = await evalHostScript(AG.hostMethods.applyNativeEase, bz.x1, bz.y1, bz.x2, bz.y2, AG.buildCurrentExpression());
            if (result === 'OK') captureAppliedCurve(appliedSnapshot);
            AG.setStatus(result === 'OK' ? 'CURVE APPLIED ✓' : (result || 'HOST DID NOT RESPOND'), result === 'OK' ? 'ok' : 'err');
            return;
        }
        const expr = AG.buildCurrentExpression();
        const result = await evalHostScript(AG.hostMethods.applyExpression, expr, AG.isLoopActive());
        const ok = result && result.indexOf('OK') === 0;
        if (ok) captureAppliedCurve(appliedSnapshot);
        AG.setStatus(ok ? (AG.isLoopActive() ? 'LOOP EXPRESSION APPLIED ✓' : (pFps > 0 ? ('EXPR + ' + pFps + ' FPS APPLIED ✓') : 'EXPRESSION APPLIED ✓')) : (result || 'HOST DID NOT RESPOND'), ok ? 'ok' : 'err');
    }

    async function bakeKeys() {
        const appliedSnapshot = AG.getCurrentSnapshot();
        AG.setStatus('BAKING KEYS...', '');
        const baked = window.ArkaGraphEngine.sample(AG.state.engine, AG.state.params[AG.state.engine], 120);
        const result = await evalHostScript(AG.hostMethods.bakeKeys, JSON.stringify(baked), JSON.stringify({
            requestedSteps: AG.state.bakeSteps,
            expression: AG.buildCurrentExpression(),
            hold: AG.state.engine === 'steps' || Number(AG.state.posterizeFps) > 0
        }));
        const ok = result && result.indexOf('OK') === 0;
        if (ok) captureAppliedCurve(appliedSnapshot);
        AG.setStatus(ok ? result.replace(/^OK:\s*/, '').toUpperCase() + ' ✓' : (result || 'HOST DID NOT RESPOND'), ok ? 'ok' : 'err');
    }

    async function clearExpression() {
        const result = await evalHostScript(AG.hostMethods.clearExpression);
        AG.setStatus(result === 'OK' ? 'EXPR CLEARED ✓' : (result || 'HOST DID NOT RESPOND'), result === 'OK' ? 'ok' : 'err');
    }

    function resolveTextAnimationPreset(preset, animMode, direction, customOverrides) {
        let payload = JSON.parse(JSON.stringify(preset));
        payload.animMode = animMode || 'both';

        if (customOverrides) {
            if (typeof customOverrides.duration !== 'undefined') payload.duration = Number(customOverrides.duration);
            if (typeof customOverrides.power !== 'undefined') payload.power = Number(customOverrides.power);
            if (typeof customOverrides.delay !== 'undefined') payload.delay = Number(customOverrides.delay);
            if (typeof customOverrides.cursorChar !== 'undefined') payload.cursorChar = customOverrides.cursorChar;
            if (typeof customOverrides.cursorBlinkRate !== 'undefined') payload.cursorBlinkRate = Number(customOverrides.cursorBlinkRate);
            if (typeof customOverrides.cursorColorMode !== 'undefined') payload.cursorColorMode = customOverrides.cursorColorMode;
            if (typeof customOverrides.cursorCustomColor !== 'undefined') payload.cursorCustomColor = customOverrides.cursorCustomColor;
            if (typeof customOverrides.cursorStable !== 'undefined') payload.cursorStable = Boolean(customOverrides.cursorStable);
            if (payload.animator) {
                if (typeof customOverrides.tracking !== 'undefined') payload.animator.tracking = Number(customOverrides.tracking);
                if (typeof customOverrides.rotation !== 'undefined') payload.animator.rotation = Number(customOverrides.rotation);
                if (typeof customOverrides.scale !== 'undefined') payload.animator.scale = customOverrides.scale;
                if (typeof customOverrides.position !== 'undefined') payload.animator.position = customOverrides.position;
                if (typeof customOverrides.positionZ !== 'undefined') payload.animator.positionZ = Number(customOverrides.positionZ);
                if (typeof customOverrides.blur !== 'undefined') payload.animator.blur = customOverrides.blur;
            }
        }

        if (preset.directional && direction) {
            const customDist = (customOverrides && customOverrides.positionDist !== undefined) ? customOverrides.positionDist : null;
            payload = applyDirectionToPayload(payload, direction, customDist);
        }
        return payload;
    }

    async function applyTextAnimation(presetId, animMode, direction, customOverrides) {
        const preset = window.TEXT_PRESETS && window.TEXT_PRESETS[presetId];
        if (!preset) { AG.setStatus('TEXT PRESET NOT FOUND', 'err'); return; }
        const payload = resolveTextAnimationPreset(preset, animMode, direction, customOverrides);

        function hexToRgb01(hex) {
            if (!hex) return null;
            let h = String(hex).replace('#', '').trim();
            if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
            if (h.length !== 6) return null;
            const r = parseInt(h.substring(0, 2), 16) / 255;
            const g = parseInt(h.substring(2, 4), 16) / 255;
            const b = parseInt(h.substring(4, 6), 16) / 255;
            return [r, g, b, 1];
        }

        // Package normalized color RGB for AE Color Controls
        if (customOverrides && customOverrides.cursorCustomColor && (payload.cursorColorMode === 'accent' || payload.cursorColorMode === 'custom')) {
            const parsed = hexToRgb01(customOverrides.cursorCustomColor);
            if (parsed) {
                payload.accentRgb = parsed;
            }
        }
        if (!payload.accentRgb) {
            try {
                const tempDiv = document.createElement('div');
                tempDiv.style.color = 'var(--accent)';
                document.body.appendChild(tempDiv);
                const computedColor = window.getComputedStyle(tempDiv).color;
                document.body.removeChild(tempDiv);
                const m = computedColor.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
                if (m) {
                    payload.accentRgb = [Number(m[1]) / 255, Number(m[2]) / 255, Number(m[3]) / 255, 1];
                }
            } catch(e) {}
        }

        AG.setStatus('APPLYING TEXT...', '');
        const result = await evalHostScript(AG.hostMethods.applyTextAnimation, JSON.stringify(payload));
        const ok = result && result.indexOf('OK') === 0;
        if (ok) {
            const countMatch = String(result).match(/(\d+)\s+layer/i);
            const suffix = (countMatch && Number(countMatch[1]) > 1) ? (' (' + countMatch[1] + ' LAYERS)') : '';
            AG.setStatus('TEXT ANIMATION APPLIED' + suffix + ' \u2713', 'ok');
        } else {
            const msg = (result && result.indexOf('ERROR: ') === 0)
                ? result.replace('ERROR: ', '')
                : (result || 'ERROR');
            AG.setStatus(msg.substring(0, 32).toUpperCase(), 'err');
        }
    }

    async function applyTextEffect(effectId) {
        const effect = window.TEXT_EFFECTS && window.TEXT_EFFECTS[effectId];
        if (!effect) {
            AG.setStatus('EFFECT NOT FOUND', 'err');
            return;
        }
        if (!AG.csInterface) {
            AG.setStatus('PREVIEW MODE', 'ok');
            return;
        }
        if (effect.isGenerator) {
            AG.setStatus('GENERATING COLLAGE...', '');
            const genRes = await evalHostScript('arkaGraphApplyCollageGenerator', effect.id);
            const genOk = genRes && genRes.indexOf('OK') === 0;
            if (genOk) {
                AG.setStatus(effect.name.toUpperCase() + ' CREATED ✓', 'ok');
            } else {
                const msg = (genRes && genRes.indexOf('ERROR: ') === 0)
                    ? genRes.replace('ERROR: ', '')
                    : (genRes || 'ERROR');
                AG.setStatus(msg.substring(0, 34).toUpperCase(), 'err');
            }
            return;
        }
        AG.setStatus('APPLYING EFFECT...', '');
        const extensionRoot = AG.csInterface.getSystemPath(SystemPath.EXTENSION);
        const absoluteFfxPath = extensionRoot + "/src/assets/ffx/" + effect.ffxFile;
        const result = await evalHostScript('arkaGraphApplyTextEffect', absoluteFfxPath);
        const ok = result && result.indexOf('OK') === 0;
        if (ok) {
            const countMatch = String(result).match(/(\d+)\s+layer/i);
            const suffix = (countMatch && Number(countMatch[1]) > 1) ? (' (' + countMatch[1] + ' LAYERS)') : '';
            AG.setStatus('EFFECT APPLIED' + suffix + ' \u2713', 'ok');
        } else {
            const msg = (result && result.indexOf('ERROR: ') === 0)
                ? result.replace('ERROR: ', '')
                : (result || 'ERROR');
            AG.setStatus(msg.substring(0, 32).toUpperCase(), 'err');
        }
    }

    async function applyAudioSync(effectId) {
        const effect = window.TEXT_EFFECTS && window.TEXT_EFFECTS[effectId];
        if (!effect) {
            AG.setStatus('EFFECT NOT FOUND', 'err');
            return;
        }
        if (!AG.csInterface) {
            AG.setStatus('PREVIEW MODE', 'ok');
            return;
        }
        AG.setStatus('SYNCING AUDIO...', '');
        const extensionRoot = AG.csInterface.getSystemPath(SystemPath.EXTENSION);
        const absoluteFfxPath = extensionRoot + "/src/assets/ffx/" + effect.ffxFile;
        
        const result = await evalHostScript('arkaGraphApplyAudioSync', absoluteFfxPath);
        
        const ok = result && result.indexOf('OK') === 0;
        if (ok) {
            AG.setStatus('AUDIO SYNC APPLIED ✓', 'ok');
        } else {
            const msg = (result && result.indexOf('ERROR: ') === 0)
                ? result.replace('ERROR: ', '')
                : (result || 'ERROR');
            AG.setStatus(msg.substring(0, 32).toUpperCase(), 'err');
        }
    }

    async function syncFromAfterEffects() {
        AG.setStatus('READING AE...', '');
        const result = await evalHostScript(AG.hostMethods.syncFromAE);
        if (result && result.indexOf('ERROR:') === 0) { AG.setStatus(result, 'err'); return; }
        if (!result || result === 'null' || result === 'PREVIEW_MODE') {
            AG.setStatus('NO KEYS SELECTED', 'err');
            return;
        }
        try {
            const data = JSON.parse(result);
            const currentMode = AG.state.params.bezier.mode || 'value';
            AG.state.params.bezier = { x1: data.x1, y1: data.y1, x2: data.x2, y2: data.y2, mode: currentMode };
            AG.setEngine('bezier');
            if (AG.presetManager) { AG.presetManager.setEngine('bezier'); AG.presetManager.clearActivePreset(); }
            AG.syncCurrentInputs();
            AG.draw();
            AG.captureReferenceCurve(true);
            if (AG.history) AG.history.push('Sync AE', 'baseline');
            AG.setStatus('SYNCED ✓', 'ok');
        } catch (e) {
            AG.setStatus('PARSE ERROR', 'err');
        }
    }

    async function refreshFps() {
        if (AG.graphBusy) return;
        const result = await evalHostScript(AG.hostMethods.getPreviewTiming);
        try {
            const timing = JSON.parse(result);
            if (!timing || !Number.isFinite(timing.fps)) return;
            AG.dom.fps.textContent = timing.fps + ' FPS';
            const previous = AG.state.previewTiming;
            AG.state.previewTiming = { start: timing.start, duration: timing.duration };
            AG.dom.canvasContainer.title = timing.selected ? ('Curve preview: ' + timing.duration.toFixed(3) + 's selected segment') : 'Curve preview: 1s demonstration. Select adjacent keys to preview their timing.';
            if (!previous || previous.start !== timing.start || previous.duration !== timing.duration) AG.draw();
        } catch (ignored) {}
    }

    function graphAction(action) {
        return async function () {
            if (AG.graphBusy) return;
            AG.graphBusy = true;
            const controls = ['applyButton', 'bakeButton', 'clearButton'].map(function (key) { return AG.dom[key]; }).filter(Boolean);
            const disabled = controls.map(function (button) { return button.disabled; });
            controls.forEach(function (button) { button.disabled = true; });
            try { return await action(); }
            catch (error) { AG.setStatus('ERROR: ' + (error.message || error), 'err'); }
            finally {
                controls.forEach(function (button, i) { button.disabled = disabled[i]; });
                AG.graphBusy = false;
            }
        };
    }

    async function clearTextAnimations() {
        AG.setStatus('CLEARING...', '');
        const result = await evalHostScript(AG.hostMethods.clearTextAnimations);
        const ok = result && result.indexOf('OK') === 0;
        AG.setStatus(ok ? 'TEXT ANIMATION CLEARED ✓' : 'ERROR', ok ? 'ok' : 'err');
    }

    async function applyShake(bundle) {
        return await evalHostScript(AG.hostMethods.applyShake, JSON.stringify(bundle));
    }

    async function clearShake() {
        return await evalHostScript(AG.hostMethods.clearShake);
    }

    async function readShake() {
        return await evalHostScript(AG.hostMethods.readShake);
    }

    async function bakeShake(bundle) {
        return await evalHostScript(AG.hostMethods.bakeShake, JSON.stringify(bundle));
    }

    async function addShakeMarker(markerDuration) {
        return await evalHostScript(AG.hostMethods.addShakeMarker, String(markerDuration || ''));
    }

    async function applyTextLayout(layoutId) {
        const layout = window.TEXT_LAYOUTS && window.TEXT_LAYOUTS[layoutId];
        if (!layout) {
            AG.setStatus('LAYOUT NOT FOUND', 'err');
            return;
        }

        const bundle = {
            preset: layout,
            fontMood: AG.state.layoutFontMood || 'default',
            customFont: AG.state.layoutCustomFont || '',
            inheritActiveFont: !!AG.state.layoutInheritFont,
            fontScale: AG.state.layoutFontScale || 100,
            marginPct: AG.state.layoutMarginPct || 8,
            shapeMode: AG.state.layoutShapeMode || 'preset',
            shapeThickness: AG.state.layoutShapeThickness || 2,
            shapeColor: AG.state.layoutShapeColor || 'default',
            colorTheme: AG.state.layoutColorTheme || 'default'
        };

        AG.setStatus('CREATING LAYOUT...', '');
        const result = await evalHostScript(AG.hostMethods.applyTextLayout, JSON.stringify(bundle));
        const ok = result && result.indexOf('OK') === 0;
        if (ok) {
            AG.setStatus('TEXT LAYOUT GENERATED ✓', 'ok');
        } else {
            const msg = (result && result.indexOf('ERROR: ') === 0)
                ? result.replace('ERROR: ', '')
                : (result || 'ERROR');
            AG.setStatus(msg.substring(0, 32).toUpperCase(), 'err');
        }
        return result;
    }

    async function splitText(options) {
        AG.setStatus('SPLITTING TEXT...', '');
        const payload = JSON.stringify(options || {});
        const result = await evalHostScript(AG.hostMethods.splitText, payload);
        const ok = result && result.indexOf('OK') === 0;
        if (ok) {
            AG.setStatus(result.replace('OK: ', '').toUpperCase() + ' ✓', 'ok');
        } else {
            const msg = (result && result.indexOf('ERROR: ') === 0)
                ? result.replace('ERROR: ', '')
                : (result || 'ERROR');
            AG.setStatus(msg.substring(0, 32).toUpperCase(), 'err');
        }
        return result;
    }

    async function getSystemFonts() {
        try {
            const result = await evalHostScript(AG.hostMethods.getSystemFonts);
            if (result && result.indexOf('[') === 0) {
                const fonts = JSON.parse(result);
                if (Array.isArray(fonts) && fonts.length > 0) {
                    return fonts;
                }
            }
        } catch (e) {}

        // Fallback: Node.js Windows registry fonts detection in CEP
        try {
            if (window.require) {
                const cp = window.require('child_process');
                const cmd = 'powershell -NoProfile -Command "(Get-ItemProperty \'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Fonts\' | Get-Member -MemberType NoteProperty).Name"';
                const output = cp.execSync(cmd, { encoding: 'utf8', timeout: 3000 });
                if (output) {
                    const lines = output.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
                    const cleanFonts = [];
                    const seen = {};
                    lines.forEach(function (line) {
                        var cleaned = line.replace(/\s*\((TrueType|OpenType|Type 1|All resin)\)/gi, '').trim();
                        cleaned = cleaned.replace(/\s+(Regular|Bold|Italic|Bold Italic|Medium|Light|Black|SemiBold|ExtraBold)$/i, '').trim();
                        if (cleaned && !seen[cleaned]) {
                            seen[cleaned] = true;
                            cleanFonts.push({ name: cleaned, postScript: cleaned, style: 'Regular' });
                        }
                    });
                    if (cleanFonts.length > 0) {
                        return cleanFonts;
                    }
                }
            }
        } catch (nodeErr) {}

        return [];
    }

    async function pickColor() {
        return null;
    }

    async function applyFxCut(payload) {
        if (!AG.csInterface) {
            AG.setStatus('PREVIEW MODE: ' + (payload && payload.id ? payload.id.toUpperCase() : 'FX/CUT') + ' ✓', 'ok');
            return 'PREVIEW_MODE';
        }
        AG.setStatus('APPLYING FX / CUT...', '');
        const result = await evalHostScript(AG.hostMethods.applyFxCut, JSON.stringify(payload || {}));
        const ok = result && result.indexOf('OK') === 0;
        if (ok) {
            AG.setStatus(result.replace('OK: ', '').toUpperCase() + ' ✓', 'ok');
        } else {
            const msg = (result && result.indexOf('ERROR: ') === 0)
                ? result.replace('ERROR: ', '')
                : (result || 'ERROR');
            AG.setStatus(msg.substring(0, 48).toUpperCase(), 'err');
        }
        return result;
    }

    AG.evalHostScript = evalHostScript;
    AG.applyDirectionToPayload = applyDirectionToPayload;
    AG.resolveTextAnimationPreset = resolveTextAnimationPreset;
    AG.applyToSelected = graphAction(applyToSelected);
    AG.bakeKeys = graphAction(bakeKeys);
    AG.clearExpression = graphAction(clearExpression);
    AG.applyTextAnimation = applyTextAnimation;
    AG.applyTextEffect = applyTextEffect;
    AG.applyAudioSync = applyAudioSync;
    AG.syncFromAfterEffects = syncFromAfterEffects;
    AG.refreshFps = refreshFps;
    AG.clearTextAnimations = clearTextAnimations;
    AG.applyTextLayout = applyTextLayout;
    AG.splitText = splitText;
    AG.getSystemFonts = getSystemFonts;
    AG.applyShake = applyShake;
    AG.clearShake = clearShake;
    AG.readShake = readShake;
    AG.bakeShake = bakeShake;
    AG.addShakeMarker = addShakeMarker;
    AG.applyFxCut = applyFxCut;
    AG.pickColor = pickColor;
    AG.host = AG.host || {};
    AG.host.readAnchor = function (options) { return evalHostScript(AG.hostMethods.readAnchor, JSON.stringify(options || {})); };
    AG.host.applyAnchor = function (options) { return evalHostScript(AG.hostMethods.applyAnchor, JSON.stringify(options || {})); };
    AG.host.alignLayers = function (options) { return evalHostScript(AG.hostMethods.alignLayers, JSON.stringify(options || {})); };
    AG.host.readParagraph = function () { return evalHostScript(AG.hostMethods.readParagraph); };
    AG.host.applyParagraph = function (options) { return evalHostScript(AG.hostMethods.applyParagraph, JSON.stringify(options || {})); };
    AG.host.staggerSelection = function (options) { return evalHostScript(AG.hostMethods.staggerSelection, JSON.stringify(options || {})); };
    AG.host.createCenterNull = function () { return evalHostScript(AG.hostMethods.createCenterNull); };
    AG.host.applyTextLayout = applyTextLayout;
    AG.host.splitText = splitText;
    AG.host.getSystemFonts = getSystemFonts;
    AG.host.applyShake = applyShake;
    AG.host.clearShake = clearShake;
    AG.host.readShake = readShake;
    AG.host.bakeShake = bakeShake;
    AG.host.addShakeMarker = addShakeMarker;
    AG.host.applyFxCut = applyFxCut;
    AG.host.pickColor = pickColor;
    AG.host.getVaultCompInfo = function () { return evalHostScript(AG.hostMethods.getVaultCompInfo); };
    AG.host.saveVaultComp = function (payload) { return evalHostScript(AG.hostMethods.saveVaultComp, JSON.stringify(payload || {})); };
    AG.host.importVaultAsset = function (payload) { return evalHostScript(AG.hostMethods.importVaultAsset, JSON.stringify(payload || {})); };
    AG.host.selectVaultFolder = function (promptText) { return evalHostScript(AG.hostMethods.selectVaultFolder, promptText || ''); };
    AG.host.createIconLayer = function (payload) { return evalHostScript(AG.hostMethods.createIconLayer, JSON.stringify(payload || {})); };
    AG.host.importSfxAudio = function (payload) { return evalHostScript(AG.hostMethods.importSfxAudio, JSON.stringify(payload || {})); };
    AG.host.createMockupRig = function (payload) { return evalHostScript(AG.hostMethods.createMockupRig, JSON.stringify(payload || {})); };
})();
