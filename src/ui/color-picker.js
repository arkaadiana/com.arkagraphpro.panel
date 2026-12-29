/**
 * ArkaGraph Adobe-Style Color Picker Modal & Palette Engine
 * Replicates After Effects native Color Picker with 2D Spectrum, Hue bar, RGB/HSB/Hex fields & Eyedropper.
 */
(function(window) {
    'use strict';

    function hexToRgb(hex) {
        let h = String(hex || '#ffffff').replace('#', '').trim();
        if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
        if (h.length !== 6) return { r: 255, g: 255, b: 255 };
        return {
            r: parseInt(h.substring(0, 2), 16) || 0,
            g: parseInt(h.substring(2, 4), 16) || 0,
            b: parseInt(h.substring(4, 6), 16) || 0
        };
    }

    function rgbToHex(r, g, b) {
        const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
        return '#' + [clamp(r), clamp(g), clamp(b)].map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase();
    }

    function rgbToHsb(r, g, b) {
        r /= 255; g /= 255; b /= 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        const d = max - min;
        let h = 0;
        const s = max === 0 ? 0 : d / max;
        const v = max;

        if (d !== 0) {
            if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
            else if (max === g) h = ((b - r) / d + 2) / 6;
            else h = ((r - g) / d + 4) / 6;
        }

        return {
            h: Math.round(h * 360) % 360,
            s: Math.round(s * 100),
            b: Math.round(v * 100)
        };
    }

    function hsbToRgb(h, s, b) {
        h = ((h % 360) + 360) % 360;
        s = Math.max(0, Math.min(100, s)) / 100;
        b = Math.max(0, Math.min(100, b)) / 100;

        const c = b * s;
        const x = c * (1 - Math.abs((h / 60) % 2 - 1));
        const m = b - c;
        let r = 0, g = 0, bl = 0;

        if (h < 60) { r = c; g = x; bl = 0; }
        else if (h < 120) { r = x; g = c; bl = 0; }
        else if (h < 180) { r = 0; g = c; bl = x; }
        else if (h < 240) { r = 0; g = x; bl = c; }
        else if (h < 300) { r = x; g = 0; bl = c; }
        else { r = c; g = 0; bl = x; }

        return {
            r: Math.round((r + m) * 255),
            g: Math.round((g + m) * 255),
            b: Math.round((bl + m) * 255)
        };
    }

    let modalEl = null;
    let listenersBound = false;

    function buildModalDOM() {
        if (modalEl) return modalEl;

        const overlay = document.createElement('div');
        overlay.id = 'ag-adobe-color-modal';
        overlay.className = 'ag-color-modal-overlay hidden';

        overlay.innerHTML = `
            <div class="ag-color-dialog">
                <div class="ag-color-dialog-titlebar">
                    <span id="ag-color-dialog-title">Color Picker (Cursor Color)</span>
                    <button type="button" class="ag-color-close-btn" id="ag-color-btn-x">&times;</button>
                </div>
                <div class="ag-color-dialog-body">
                    <!-- Left: 2D Spectrum Box -->
                    <div class="ag-color-spectrum-wrap">
                        <div class="ag-color-spectrum" id="ag-color-spectrum">
                            <div class="ag-color-spectrum-white"></div>
                            <div class="ag-color-spectrum-black"></div>
                            <div class="ag-color-spectrum-cursor" id="ag-spectrum-cursor"></div>
                        </div>
                    </div>

                    <!-- Center: Vertical Hue Bar -->
                    <div class="ag-color-hue-bar-wrap">
                        <div class="ag-color-hue-bar" id="ag-color-hue-bar">
                            <div class="ag-color-hue-cursor" id="ag-hue-cursor"></div>
                        </div>
                    </div>

                    <!-- Right: Controls & Fields (Adobe Style) -->
                    <div class="ag-color-fields-col">
                        <div class="ag-color-top-row">
                            <div class="ag-color-preview-box">
                                <div class="ag-color-preview-new" id="ag-color-preview-new" title="New Color"></div>
                                <div class="ag-color-preview-cur" id="ag-color-preview-cur" title="Current Color"></div>
                            </div>
                            <div class="ag-color-action-btns">
                                <button type="button" class="ag-color-btn-ok" id="ag-color-btn-ok">OK</button>
                                <button type="button" class="ag-color-btn-cancel" id="ag-color-btn-cancel">Cancel</button>
                            </div>
                        </div>

                        <!-- HSB Fields -->
                        <div class="ag-color-group">
                            <div class="ag-color-field-row">
                                <label><input type="radio" name="ag-c-mode" checked> H:</label>
                                <input type="number" id="ag-c-h" min="0" max="360" value="0">
                                <span>°</span>
                            </div>
                            <div class="ag-color-field-row">
                                <label><input type="radio" name="ag-c-mode"> S:</label>
                                <input type="number" id="ag-c-s" min="0" max="100" value="100">
                                <span>%</span>
                            </div>
                            <div class="ag-color-field-row">
                                <label><input type="radio" name="ag-c-mode"> B:</label>
                                <input type="number" id="ag-c-b" min="0" max="100" value="100">
                                <span>%</span>
                            </div>
                        </div>

                        <!-- RGB Fields -->
                        <div class="ag-color-group">
                            <div class="ag-color-field-row">
                                <label><input type="radio" name="ag-c-mode"> R:</label>
                                <input type="number" id="ag-c-r" min="0" max="255" value="255">
                            </div>
                            <div class="ag-color-field-row">
                                <label><input type="radio" name="ag-c-mode"> G:</label>
                                <input type="number" id="ag-c-g" min="0" max="255" value="0">
                            </div>
                            <div class="ag-color-field-row">
                                <label><input type="radio" name="ag-c-mode"> B:</label>
                                <input type="number" id="ag-c-b-rgb" min="0" max="255" value="0">
                            </div>
                        </div>

                        <!-- Hex Field -->
                        <div class="ag-color-hex-row">
                            <span class="ag-hex-hash">#</span>
                            <input type="text" id="ag-c-hex" maxlength="6" value="FF0000" spellcheck="false">
                        </div>

                        <!-- Quick Swatches & Direct Paste -->
                        <div class="ag-color-quick-row">
                            <span class="ag-quick-label">SWATCHES:</span>
                            <div class="ag-quick-swatches">
                                <span class="ag-mini-swatch" data-hex="#FF4757" style="background:#FF4757" title="Coral Red"></span>
                                <span class="ag-mini-swatch" data-hex="#00C4A7" style="background:#00C4A7" title="Neon Cyan"></span>
                                <span class="ag-mini-swatch" data-hex="#5B6CF0" style="background:#5B6CF0" title="Accent Blue"></span>
                                <span class="ag-mini-swatch" data-hex="#2ED573" style="background:#2ED573" title="Emerald Green"></span>
                                <span class="ag-mini-swatch" data-hex="#FFA502" style="background:#FFA502" title="Amber Yellow"></span>
                                <span class="ag-mini-swatch" data-hex="#FFFFFF" style="background:#FFFFFF" title="White"></span>
                                <span class="ag-mini-swatch" data-hex="#111111" style="background:#111111; border-color:#555;" title="Dark Gray"></span>
                            </div>
                            <button type="button" class="ag-paste-hex-btn" id="ag-color-btn-paste" title="Paste hex code from clipboard">PASTE</button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);
        modalEl = overlay;
        return overlay;
    }

    function getThemeAccentHex() {
        try {
            const root = document.documentElement;
            const val = getComputedStyle(root).getPropertyValue('--accent').trim();
            if (val) {
                if (val.startsWith('#')) return val.toUpperCase();
                if (val.startsWith('rgb')) {
                    const m = val.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
                    if (m) {
                        const r = parseInt(m[1], 10).toString(16).padStart(2, '0');
                        const g = parseInt(m[2], 10).toString(16).padStart(2, '0');
                        const b = parseInt(m[3], 10).toString(16).padStart(2, '0');
                        return ('#' + r + g + b).toUpperCase();
                    }
                }
            }
        } catch(e) {}
        return '#00C4A7';
    }

    let activeState = {
        h: 0,
        s: 100,
        b: 100,
        origHex: '#00C4A7',
        currentHex: '#00C4A7',
        onSelect: null,
        onCancel: null
    };

    function updateUIFromHSB(skipInputs) {
        const rgb = hsbToRgb(activeState.h, activeState.s, activeState.b);
        const hex = rgbToHex(rgb.r, rgb.g, rgb.b);
        activeState.currentHex = hex;

        // 1. Spectrum background hue
        const specEl = document.getElementById('ag-color-spectrum');
        if (specEl) {
            specEl.style.backgroundColor = `hsl(${activeState.h}, 100%, 50%)`;
        }

        // 2. Cursor positions
        const specCur = document.getElementById('ag-spectrum-cursor');
        if (specCur) {
            specCur.style.left = activeState.s + '%';
            specCur.style.top = (100 - activeState.b) + '%';
        }

        const hueCur = document.getElementById('ag-hue-cursor');
        if (hueCur) {
            hueCur.style.top = (activeState.h / 360 * 100) + '%';
        }

        // 3. Previews
        const newPreview = document.getElementById('ag-color-preview-new');
        if (newPreview) newPreview.style.backgroundColor = hex;

        // 4. Inputs
        if (!skipInputs) {
            const inH = document.getElementById('ag-c-h');
            const inS = document.getElementById('ag-c-s');
            const inB = document.getElementById('ag-c-b');
            const inR = document.getElementById('ag-c-r');
            const inG = document.getElementById('ag-c-g');
            const inBRgb = document.getElementById('ag-c-b-rgb');
            const inHex = document.getElementById('ag-c-hex');

            if (inH) inH.value = activeState.h;
            if (inS) inS.value = activeState.s;
            if (inB) inB.value = activeState.b;
            if (inR) inR.value = rgb.r;
            if (inG) inG.value = rgb.g;
            if (inBRgb) inBRgb.value = rgb.b;
            if (inHex) inHex.value = hex.replace('#', '');
        }
    }

    function initEventListeners() {
        const modal = buildModalDOM();
        if (listenersBound) return;
        listenersBound = true;

        // Close/Cancel buttons
        const closeBtn = document.getElementById('ag-color-btn-x');
        const cancelBtn = document.getElementById('ag-color-btn-cancel');
        const okBtn = document.getElementById('ag-color-btn-ok');

        function closeModal() {
            modal.classList.add('hidden');
        }

        function cancelModal() {
            if (activeState.onCancel) activeState.onCancel();
            closeModal();
        }

        closeBtn.onclick = cancelModal;
        cancelBtn.onclick = cancelModal;

        modal.addEventListener('click', function(e) {
            if (e.target === modal) {
                cancelModal();
            }
        });

        window.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
                cancelModal();
            }
        });

        okBtn.onclick = function() {
            if (activeState.onSelect) activeState.onSelect(activeState.currentHex);
            closeModal();
        };

        // Spectrum Dragging
        const spec = document.getElementById('ag-color-spectrum');
        let isDraggingSpec = false;

        function handleSpecMove(e) {
            const rect = spec.getBoundingClientRect();
            const clientX = e.clientX !== undefined ? e.clientX : (e.touches && e.touches[0].clientX);
            const clientY = e.clientY !== undefined ? e.clientY : (e.touches && e.touches[0].clientY);
            let x = Math.max(0, Math.min(rect.width, clientX - rect.left));
            let y = Math.max(0, Math.min(rect.height, clientY - rect.top));

            activeState.s = Math.round((x / rect.width) * 100);
            activeState.b = Math.round((1 - (y / rect.height)) * 100);
            updateUIFromHSB(false);
        }

        spec.addEventListener('mousedown', function(e) {
            isDraggingSpec = true;
            handleSpecMove(e);
            window.addEventListener('mousemove', handleSpecMove);
            window.addEventListener('mouseup', function onUp() {
                isDraggingSpec = false;
                window.removeEventListener('mousemove', handleSpecMove);
                window.removeEventListener('mouseup', onUp);
            });
        });

        // Hue Bar Dragging
        const hueBar = document.getElementById('ag-color-hue-bar');

        function handleHueMove(e) {
            const rect = hueBar.getBoundingClientRect();
            const clientY = e.clientY !== undefined ? e.clientY : (e.touches && e.touches[0].clientY);
            let y = Math.max(0, Math.min(rect.height, clientY - rect.top));
            activeState.h = Math.round((y / rect.height) * 360) % 360;
            updateUIFromHSB(false);
        }

        hueBar.addEventListener('mousedown', function(e) {
            handleHueMove(e);
            window.addEventListener('mousemove', handleHueMove);
            window.addEventListener('mouseup', function onUp() {
                window.removeEventListener('mousemove', handleHueMove);
                window.removeEventListener('mouseup', onUp);
            });
        });

        // Quick Palette Swatches
        modal.querySelectorAll('.ag-mini-swatch').forEach(function(sw) {
            sw.onclick = function() {
                if (sw.dataset.hex) {
                    setColorFromHex(sw.dataset.hex, false);
                }
            };
        });

        // Quick Paste Button
        const pasteBtn = document.getElementById('ag-color-btn-paste');
        if (pasteBtn) {
            pasteBtn.onclick = async function() {
                try {
                    if (navigator.clipboard && navigator.clipboard.readText) {
                        const text = await navigator.clipboard.readText();
                        const m = text && text.trim().match(/^#?([0-9A-Fa-f]{6})$/);
                        if (m) {
                            setColorFromHex('#' + m[1].toUpperCase(), false);
                            return;
                        }
                    }
                } catch(e) {}
                const manual = window.prompt('Paste HEX color code (e.g. #FF4757):', '');
                if (manual) {
                    const clean = manual.trim().replace(/^#?/, '#');
                    if (/^#[0-9A-Fa-f]{6}$/i.test(clean)) {
                        setColorFromHex(clean.toUpperCase(), false);
                    }
                }
            };
        }

        // Text & Number Input Changes
        const inH = document.getElementById('ag-c-h');
        const inS = document.getElementById('ag-c-s');
        const inB = document.getElementById('ag-c-b');
        const inR = document.getElementById('ag-c-r');
        const inG = document.getElementById('ag-c-g');
        const inBRgb = document.getElementById('ag-c-b-rgb');
        const inHex = document.getElementById('ag-c-hex');

        inH.oninput = function() { activeState.h = Math.max(0, Math.min(360, parseInt(inH.value) || 0)) % 360; updateUIFromHSB(true); inH.value = activeState.h; };
        inS.oninput = function() { activeState.s = Math.max(0, Math.min(100, parseInt(inS.value) || 0)); updateUIFromHSB(true); inS.value = activeState.s; };
        inB.oninput = function() { activeState.b = Math.max(0, Math.min(100, parseInt(inB.value) || 0)); updateUIFromHSB(true); inB.value = activeState.b; };

        function onRgbChange() {
            const r = Math.max(0, Math.min(255, parseInt(inR.value) || 0));
            const g = Math.max(0, Math.min(255, parseInt(inG.value) || 0));
            const b = Math.max(0, Math.min(255, parseInt(inBRgb.value) || 0));
            const hsb = rgbToHsb(r, g, b);
            activeState.h = hsb.h;
            activeState.s = hsb.s;
            activeState.b = hsb.b;
            updateUIFromHSB(true);
            inH.value = activeState.h;
            inS.value = activeState.s;
            inB.value = activeState.b;
            inHex.value = rgbToHex(r, g, b).replace('#', '');
        }

        inR.oninput = onRgbChange;
        inG.oninput = onRgbChange;
        inBRgb.oninput = onRgbChange;

        inHex.oninput = function() {
            let val = inHex.value.replace(/[^0-9A-Fa-f]/g, '').slice(0, 6);
            inHex.value = val.toUpperCase();
            if (val.length === 6) {
                setColorFromHex('#' + val, true);
            }
        };
    }

    function setColorFromHex(hex, skipHexInput) {
        const rgb = hexToRgb(hex);
        const hsb = rgbToHsb(rgb.r, rgb.g, rgb.b);
        activeState.h = hsb.h;
        activeState.s = hsb.s;
        activeState.b = hsb.b;
        updateUIFromHSB(skipHexInput);
    }

    function createControl(options) {
        const opts = options || {};
        const wrap = document.createElement('div');
        wrap.className = 'ag-color-control';

        let currentHex = rgbToHex(255, 255, 255);
        function normalizeHex(raw) {
            const rgb = hexToRgb(raw);
            return rgbToHex(rgb.r, rgb.g, rgb.b);
        }
        currentHex = normalizeHex(opts.color || getThemeAccentHex());

        if (opts.label) {
            const lbl = document.createElement('span');
            lbl.className = 'deck-label ag-color-ctrl-label';
            lbl.textContent = opts.label;
            wrap.appendChild(lbl);
        }

        const swatch = document.createElement('div');
        swatch.className = 'tweak-color-swatch ag-color-ctrl-swatch';
        swatch.style.background = currentHex;
        swatch.title = opts.pickerTitle || 'Open Color Picker';
        wrap.appendChild(swatch);

        let hexInput = null;
        if (opts.showHex !== false) {
            const hexWrap = document.createElement('div');
            hexWrap.className = 'tweak-hex-wrap ag-color-ctrl-hex-wrap';
            const hash = document.createElement('span');
            hash.className = 'tweak-hex-hash';
            hash.textContent = '#';
            hexInput = document.createElement('input');
            hexInput.type = 'text';
            hexInput.className = 'tweak-hex-input ag-color-ctrl-hex';
            hexInput.maxLength = 6;
            hexInput.spellcheck = false;
            hexInput.value = currentHex.replace('#', '');
            hexWrap.appendChild(hash);
            hexWrap.appendChild(hexInput);
            wrap.appendChild(hexWrap);
        }

        let pickerBtn = null;
        if (opts.showPaletteBtn) {
            pickerBtn = document.createElement('button');
            pickerBtn.type = 'button';
            pickerBtn.className = 'tweak-picker-btn';
            pickerBtn.textContent = opts.paletteLabel || 'Palette';
            wrap.appendChild(pickerBtn);
        }

        function applyHex(nextRaw, notify) {
            const clean = normalizeHex(nextRaw);
            currentHex = clean;
            swatch.style.background = clean;
            if (hexInput && document.activeElement !== hexInput) {
                hexInput.value = clean.replace('#', '');
            }
            if (notify && typeof opts.onChange === 'function') {
                opts.onChange(clean);
            }
        }

        function openModal() {
            window.ArkaGraphColorPicker.open({
                title: opts.pickerTitle || 'Color Picker',
                initialColor: currentHex,
                onSelect: function (pickedHex) {
                    applyHex(pickedHex, true);
                    if (hexInput) hexInput.value = currentHex.replace('#', '');
                }
            });
        }

        swatch.addEventListener('click', openModal);
        if (pickerBtn) pickerBtn.addEventListener('click', openModal);

        if (hexInput) {
            hexInput.addEventListener('input', function () {
                const cleaned = hexInput.value.replace(/[^0-9A-Fa-f]/g, '').slice(0, 6).toUpperCase();
                hexInput.value = cleaned;
                if (cleaned.length === 6) {
                    applyHex('#' + cleaned, true);
                }
            });
            hexInput.addEventListener('blur', function () {
                const val = hexInput.value.trim();
                if (val.length === 3 || val.length === 6) {
                    applyHex('#' + val, true);
                }
                hexInput.value = currentHex.replace('#', '');
            });
            hexInput.addEventListener('keydown', function (e) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    hexInput.blur();
                }
            });
        }

        wrap.setColor = function (nextHex) {
            applyHex(nextHex, false);
            if (hexInput && document.activeElement !== hexInput) {
                hexInput.value = currentHex.replace('#', '');
            }
        };
        wrap.getColor = function () { return currentHex; };
        return wrap;
    }

    window.ArkaGraphColorPicker = {
        getThemeAccentHex: getThemeAccentHex,
        hexToRgb: hexToRgb,
        rgbToHex: rgbToHex,
        rgbToHsb: rgbToHsb,
        hsbToRgb: hsbToRgb,
        createControl: createControl,
        open: function(options) {
            options = options || {};
            const modal = buildModalDOM();
            initEventListeners();

            const titleEl = document.getElementById('ag-color-dialog-title');
            if (titleEl) titleEl.textContent = options.title || 'Color Picker';

            const curPreview = document.getElementById('ag-color-preview-cur');
            const initHex = options.initialColor || getThemeAccentHex();
            activeState.origHex = initHex;
            if (curPreview) curPreview.style.backgroundColor = initHex;

            activeState.onSelect = options.onSelect || null;
            activeState.onCancel = options.onCancel || null;

            setColorFromHex(initHex, false);
            modal.classList.remove('hidden');
        },
        pickEyeDropper: function() {
            return null;
        }
    };

})(window);
