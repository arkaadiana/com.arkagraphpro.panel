var ARKA_FONT_FALLBACKS = {
    serif: [
        "Georgia-Bold", "Georgia",
        "TimesNewRomanPS-BoldMT", "TimesNewRomanPSMT",
        "PalatinoLinotype-Bold", "PalatinoLinotype-Roman",
        "Cambria-Bold", "Cambria",
        "Constantia-Bold", "Constantia",
        "PlayfairDisplay-Bold", "PlayfairDisplay-Regular",
        "Didot-Bold", "Didot",
        "BodoniMT-Bold", "BodoniMT"
    ],
    sans: [
        "SegoeUI-Bold", "SegoeUI", "SegoeUI-Semibold",
        "Arial-BoldMT", "ArialMT",
        "Calibri-Bold", "Calibri",
        "TrebuchetMS-Bold", "TrebuchetMS",
        "Verdana-Bold", "Verdana",
        "HelveticaNeue-Bold", "HelveticaNeue",
        "SFProDisplay-Bold"
    ],
    mono: [
        "Consolas-Bold", "Consolas",
        "CourierNewPS-BoldMT", "CourierNewPSMT",
        "LucidaConsole",
        "SpaceGrotesk-Regular", "SpaceMono-Regular"
    ],
    script: [
        "SegoeScript-Bold", "SegoeScript",
        "SegoePrint-Bold", "SegoePrint",
        "Gabriola",
        "LucidaHandwriting-Italic", "LucidaCalligraphy-Italic",
        "BrushScriptMT",
        "Georgia-Italic",
        "TimesNewRomanPS-ItalicMT",
        "PalatinoLinotype-Italic"
    ],
    display: [
        "Impact",
        "Arial-Black",
        "SegoeUI-Black",
        "TrebuchetMS-Bold",
        "Georgia-Bold"
    ]
};

function arkaGraphApplySafeFont(textDoc, targetMood, preferredFont, customFontInput) {
    var tried = {};

    function tryFont(f) {
        if (!f || tried[f]) return false;
        tried[f] = true;
        try {
            textDoc.font = f;
            return true;
        } catch (e) {
            return false;
        }
    }

    // 1. Try Custom Font Input if typed by user (with variations)
    if (customFontInput && typeof customFontInput === "string" && customFontInput.length > 0) {
        var cleanInput = customFontInput.replace(/^\s+|\s+$/g, "");
        var noSpaces = cleanInput.replace(/\s+/g, "");
        var candidates = [
            cleanInput,
            noSpaces,
            noSpaces + "-Bold",
            noSpaces + "-Regular",
            noSpaces + "-Medium",
            noSpaces + "-SemiBold",
            noSpaces + "-Light",
            noSpaces + "-Italic",
            cleanInput + " Bold",
            cleanInput + " Regular"
        ];
        for (var c = 0; c < candidates.length; c++) {
            if (tryFont(candidates[c])) return true;
        }
    }

    // 2. Try preferred font from active layer (if inherit font is enabled)
    if (preferredFont && tryFont(preferredFont)) return true;

    // 3. Try mood candidate list
    var moodKey = (targetMood && ARKA_FONT_FALLBACKS[targetMood]) ? targetMood : "sans";
    var list = ARKA_FONT_FALLBACKS[moodKey] || ARKA_FONT_FALLBACKS.sans;

    for (var i = 0; i < list.length; i++) {
        if (tryFont(list[i])) return true;
    }

    // 4. Guaranteed system fallbacks on Windows/Mac
    var sysFallbacks = ["Georgia", "SegoeUI", "ArialMT", "TimesNewRomanPSMT", "Consolas"];
    for (var j = 0; j < sysFallbacks.length; j++) {
        if (tryFont(sysFallbacks[j])) return true;
    }

    return false;
}

function arkaGraphSetShapeSize(rectPath, w, h, shapeLayer) {
    if (!rectPath) return;
    var targetW = Math.max(1, Math.round(w));
    var targetH = Math.max(1, Math.round(h));
    var sizeApplied = false;

    // 1. Scan properties by matchName and name
    for (var i = 1; i <= 8; i++) {
        try {
            var prop = rectPath.property(i);
            if (prop) {
                var mn = prop.matchName || "";
                var nm = prop.name || "";
                if (mn === "ADBE Vector Rect Size" || mn.indexOf("Rect Size") !== -1 || nm === "Size" || nm.indexOf("Size") !== -1) {
                    prop.setValue([targetW, targetH]);
                    var checkVal = prop.value;
                    if (checkVal && Math.abs(checkVal[0] - targetW) < 2) {
                        sizeApplied = true;
                    }
                    break;
                }
            }
        } catch (eScan) {}
    }

    // 2. Direct property access
    if (!sizeApplied) {
        try { rectPath.property("ADBE Vector Rect Size").setValue([targetW, targetH]); sizeApplied = true; } catch (e1) {}
    }
    if (!sizeApplied) {
        try { rectPath.property("Size").setValue([targetW, targetH]); sizeApplied = true; } catch (e2) {}
    }
    if (!sizeApplied) {
        try { rectPath.property(2).setValue([targetW, targetH]); sizeApplied = true; } catch (e3) {}
    }
    if (!sizeApplied) {
        try { rectPath.property(3).setValue([targetW, targetH]); sizeApplied = true; } catch (e4) {}
    }

    // 3. Fallback: If rect still remained at default [100, 100], scale the layer transform
    if (shapeLayer) {
        try {
            var currSize = [100, 100];
            try { currSize = rectPath.property(2).value; } catch (ce1) {
                try { currSize = rectPath.property(3).value; } catch (ce2) {}
            }
            if (currSize && Math.abs(currSize[0] - targetW) > 5 && Math.abs(currSize[0] - 100) < 1) {
                var xPct = (targetW / 100.0) * 100;
                var yPct = (targetH / 100.0) * 100;
                shapeLayer.property("ADBE Transform Group").property("ADBE Scale").setValue([xPct, yPct]);
            }
        } catch (scaleErr) {}
    }
}

function arkaGraphSetShapePos(rectPath, x, y) {
    if (!rectPath) return;
    var targetX = Math.round(x);
    var targetY = Math.round(y);

    for (var i = 1; i <= 8; i++) {
        try {
            var prop = rectPath.property(i);
            if (prop) {
                var mn = prop.matchName || "";
                var nm = prop.name || "";
                if (mn === "ADBE Vector Rect Position" || mn.indexOf("Rect Position") !== -1 || nm === "Position" || nm.indexOf("Position") !== -1) {
                    prop.setValue([targetX, targetY]);
                    return;
                }
            }
        } catch (eScan) {}
    }

    try { rectPath.property("ADBE Vector Rect Position").setValue([targetX, targetY]); return; } catch (e1) {}
    try { rectPath.property("Position").setValue([targetX, targetY]); return; } catch (e2) {}
    try { rectPath.property(3).setValue([targetX, targetY]); return; } catch (e3) {}
    try { rectPath.property(2).setValue([targetX, targetY]); return; } catch (e4) {}
}

function arkaGraphGetSystemFonts() {
    try {
        var fontsList = [];
        var seen = {};

        if (app.fonts && app.fonts.allFonts && app.fonts.allFonts.length > 0) {
            for (var i = 0; i < app.fonts.allFonts.length; i++) {
                var f = app.fonts.allFonts[i];
                var fam = f.familyName || f.fontName;
                if (!fam || seen[fam]) continue;
                seen[fam] = true;
                fontsList.push({
                    name: fam,
                    postScript: f.postScriptName || fam,
                    style: f.styleName || "Regular"
                });
            }
        }
        return JSON.stringify(fontsList);
    } catch (e) {
        return "[]";
    }
}

function arkaGraphCreateShapeLine(comp, masterNull, acc, scaleRatio, compW, compH, targetLayer, shapeOptions) {
    var shapeLayer = null;
    try {
        shapeLayer = comp.layers.addShape();
        var rawName = acc.layerName || "ACCENT_Divider";
        shapeLayer.name = rawName.indexOf("AG_") === 0 ? rawName : ("AG_" + rawName);
        shapeLayer.parent = masterNull;
        shapeLayer.label = 11; // Peach color in AE timeline

        var contents = shapeLayer.property("ADBE Root Vectors Group") || shapeLayer.property("Contents");
        var rectPath = contents.addProperty("ADBE Vector Shape - Rect");
        var rectFill = contents.addProperty("ADBE Vector Graphic - Fill");

        var thickness = (shapeOptions && shapeOptions.thickness)
            ? Math.max(1, Math.round(shapeOptions.thickness * scaleRatio))
            : (acc.thickness ? Math.max(1, Math.round(acc.thickness * scaleRatio)) : 2);

        var fixedW = acc.fixedWidth ? Math.round(acc.fixedWidth * scaleRatio) : Math.round(140 * scaleRatio);

        // Color
        var fillColor = [1, 1, 1];
        var optColor = shapeOptions ? shapeOptions.color : "default";
        if (optColor === "accent") fillColor = [0.0, 0.77, 0.65];
        else if (optColor === "gold") fillColor = [0.96, 0.78, 0.26];
        else if (optColor === "subtle") fillColor = [0.55, 0.55, 0.55];
        else if (acc.color) fillColor = acc.color;

        try {
            rectFill.property("ADBE Vector Fill Color").setValue(fillColor);
        } catch (e) {
            try { rectFill.property(1).setValue(fillColor); } catch (e2) {}
        }

        var opacity = (optColor === "subtle") ? 35 : (acc.opacity !== undefined ? acc.opacity : 80);
        try {
            rectFill.property("ADBE Vector Fill Opacity").setValue(opacity);
        } catch (e) {
            try { rectFill.property(2).setValue(opacity); } catch (e2) {}
        }

        // Target layer width matching
        if (targetLayer) {
            try {
                var r = targetLayer.sourceRectAtTime(0, false);
                if (r && r.width > 0 && acc.matchWidth) {
                    fixedW = Math.round(r.width + ((acc.padding || 24) * scaleRatio));
                }
            } catch (e) {}
        }

        // Set dimensions & local position
        arkaGraphSetShapeSize(rectPath, fixedW, thickness, shapeLayer);
        arkaGraphSetShapePos(rectPath, 0, 0);

        // Position relative to master null
        var posX_pct = acc.posX_pct !== undefined ? acc.posX_pct : 0.5;
        var posY_pct = acc.posY_pct !== undefined ? acc.posY_pct : 0.5;
        var relX = (posX_pct - 0.5) * compW;
        var relY = (posY_pct - 0.5) * compH;

        if (targetLayer) {
            try {
                var tr = targetLayer.sourceRectAtTime(0, false);
                var targetPos = targetLayer.property("Position").value;
                relX = targetPos[0] + (acc.offsetX ? Math.round(acc.offsetX * scaleRatio) : 0);
                relY = targetPos[1] + tr.top + tr.height + (acc.offsetY ? Math.round(acc.offsetY * scaleRatio) : 16);
            } catch (te) {}
        }

        shapeLayer.property("Position").setValue([relX, relY]);
        return shapeLayer;
    } catch (err) {
        if (shapeLayer) {
            try { shapeLayer.remove(); } catch (rmErr) {}
        }
        return null;
    }
}

function arkaGraphCreateDoubleLines(comp, masterNull, targetLayer, scaleRatio, compW, compH, shapeOptions) {
    try {
        var th = (shapeOptions && shapeOptions.thickness) ? Math.max(1, Math.round(shapeOptions.thickness * scaleRatio)) : 2;
        var w = 0;
        var posX = 0;
        var topY = 0;
        var btmY = 0;

        if (targetLayer) {
            var r = targetLayer.sourceRectAtTime(0, false);
            var targetPos = targetLayer.property("Position").value;
            w = Math.round(r.width + (36 * scaleRatio));
            posX = targetPos[0];
            topY = targetPos[1] + r.top - Math.round(16 * scaleRatio);
            btmY = targetPos[1] + r.top + r.height + Math.round(16 * scaleRatio);
        } else {
            // Viewfinder full-width letterbox framing lines across the composition
            w = Math.round(compW * 0.75);
            posX = 0;
            topY = -compH * 0.36; // 14% from top
            btmY = compH * 0.36;  // 14% from bottom
        }

        var topAcc = {
            layerName: "AG_LINE_Top_Accent",
            fixedWidth: w,
            matchWidth: false,
            thickness: th
        };
        var l1 = arkaGraphCreateShapeLine(comp, masterNull, topAcc, scaleRatio, compW, compH, null, shapeOptions);
        if (l1) {
            l1.property("Position").setValue([posX, topY]);
        }

        var btmAcc = {
            layerName: "AG_LINE_Bottom_Accent",
            fixedWidth: w,
            matchWidth: false,
            thickness: th
        };
        var l2 = arkaGraphCreateShapeLine(comp, masterNull, btmAcc, scaleRatio, compW, compH, null, shapeOptions);
        if (l2) {
            l2.property("Position").setValue([posX, btmY]);
        }
        return l1;
    } catch (e) {
        return null;
    }
}

function arkaGraphCreateDottedSeparator(comp, masterNull, targetLayer, scaleRatio, compW, compH, shapeOptions) {
    var shapeLayer = null;
    try {
        shapeLayer = comp.layers.addShape();
        shapeLayer.name = "AG_DOTS_Separator";
        shapeLayer.parent = masterNull;
        shapeLayer.label = 11;

        var contents = shapeLayer.property("ADBE Root Vectors Group") || shapeLayer.property("Contents");

        var dotRadius = Math.max(2, Math.round(3 * scaleRatio));
        var dotSpacing = Math.round(16 * scaleRatio);
        var dotCount = 5;

        for (var i = 0; i < dotCount; i++) {
            var ellipse = contents.addProperty("ADBE Vector Shape - Ellipse");
            var dSize = dotRadius * 2;
            try { ellipse.property("ADBE Vector Ellipse Size").setValue([dSize, dSize]); } catch (e) {}
            var offsetX = (i - Math.floor(dotCount / 2)) * dotSpacing;
            try { ellipse.property("ADBE Vector Ellipse Position").setValue([offsetX, 0]); } catch (e) {}
        }

        var rectFill = contents.addProperty("ADBE Vector Graphic - Fill");
        var fillColor = [0.0, 0.77, 0.65]; // Cyan accent
        if (shapeOptions && shapeOptions.color === "white") fillColor = [1, 1, 1];
        else if (shapeOptions && shapeOptions.color === "gold") fillColor = [0.96, 0.78, 0.26];
        else if (shapeOptions && shapeOptions.color === "subtle") fillColor = [0.55, 0.55, 0.55];

        try { rectFill.property("ADBE Vector Fill Color").setValue(fillColor); } catch (e) {}

        var relX = 0;
        var relY = 0;
        if (targetLayer) {
            var r = targetLayer.sourceRectAtTime(0, false);
            var targetPos = targetLayer.property("Position").value;
            relX = targetPos[0];
            relY = targetPos[1] + r.top + r.height + 22;
        }

        shapeLayer.property("Position").setValue([relX, relY]);
        return shapeLayer;
    } catch (e) {
        if (shapeLayer) {
            try { shapeLayer.remove(); } catch (rmErr) {}
        }
        return null;
    }
}

function arkaGraphCreateSingleDot(comp, masterNull, targetLayer, scaleRatio, compW, compH, shapeOptions) {
    var shapeLayer = null;
    try {
        shapeLayer = comp.layers.addShape();
        shapeLayer.name = "AG_DOT_CameraRec";
        shapeLayer.parent = masterNull;
        shapeLayer.label = 11;

        var contents = shapeLayer.property("ADBE Root Vectors Group") || shapeLayer.property("Contents");

        var ellipse = contents.addProperty("ADBE Vector Shape - Ellipse");
        var dotSize = Math.max(5, Math.round(9 * scaleRatio));
        try { ellipse.property("ADBE Vector Ellipse Size").setValue([dotSize, dotSize]); } catch (e) {}
        try { ellipse.property("ADBE Vector Ellipse Position").setValue([0, 0]); } catch (e) {}

        var rectFill = contents.addProperty("ADBE Vector Graphic - Fill");
        var fillColor = [1, 0.22, 0.22]; // Camera recording red dot
        if (shapeOptions && shapeOptions.color === "accent") fillColor = [0.0, 0.77, 0.65];
        else if (shapeOptions && shapeOptions.color === "gold") fillColor = [0.96, 0.78, 0.26];
        else if (shapeOptions && shapeOptions.color === "white") fillColor = [1, 1, 1];

        try { rectFill.property("ADBE Vector Fill Color").setValue(fillColor); } catch (e) {}

        var relX = -compW * 0.44;
        var relY = -compH * 0.42;
        shapeLayer.property("Position").setValue([relX, relY]);
        return shapeLayer;
    } catch (e) {
        if (shapeLayer) {
            try { shapeLayer.remove(); } catch (rmErr) {}
        }
        return null;
    }
}

function arkaGraphCreateCornerBrackets(comp, masterNull, targetLayer, scaleRatio, thickness, colorOpt, compW, compH) {
    var shapeLayer = null;
    try {
        shapeLayer = comp.layers.addShape();
        shapeLayer.name = "AG_BRACKETS_Viewfinder";
        shapeLayer.parent = masterNull;
        shapeLayer.label = 11;

        var contents = shapeLayer.property("ADBE Root Vectors Group") || shapeLayer.property("Contents");

        var rectPath = contents.addProperty("ADBE Vector Shape - Rect");
        var rectStroke = contents.addProperty("ADBE Vector Graphic - Stroke");

        var strokeColor = [0.0, 0.77, 0.65]; // Cyan
        if (colorOpt === "white") strokeColor = [1, 1, 1];
        else if (colorOpt === "gold") strokeColor = [0.96, 0.78, 0.26];
        else if (colorOpt === "subtle") strokeColor = [0.6, 0.6, 0.6];

        try { rectStroke.property("ADBE Vector Stroke Color").setValue(strokeColor); } catch (e) {}
        try { rectStroke.property("ADBE Vector Stroke Width").setValue(thickness || 2); } catch (e) {}

        var boxW = 0, boxH = 0, centerX = 0, centerY = 0;
        if (targetLayer) {
            var r = targetLayer.sourceRectAtTime(0, false);
            var padX = Math.round(36 * scaleRatio);
            var padY = Math.round(20 * scaleRatio);
            boxW = Math.round(r.width + padX * 2);
            boxH = Math.round(r.height + padY * 2);
            var targetPos = targetLayer.property("Position").value;
            centerX = targetPos[0];
            centerY = targetPos[1] + r.top + (r.height / 2);
        } else {
            // Viewfinder central frame
            boxW = Math.round(compW * 0.60);
            boxH = Math.round(compH * 0.45);
            centerX = 0;
            centerY = 0;
        }

        arkaGraphSetShapeSize(rectPath, boxW, boxH, shapeLayer);
        arkaGraphSetShapePos(rectPath, 0, 0);

        try {
            var dashes = rectStroke.property("ADBE Vector Stroke Dashes");
            if (dashes) {
                var d1 = dashes.addProperty("ADBE Vector Stroke Dash 1");
                if (d1) d1.setValue(Math.round(28 * scaleRatio));
                var g1 = dashes.addProperty("ADBE Vector Stroke Gap 1");
                if (g1) g1.setValue(Math.round(Math.max(boxW, boxH) * 2));
            }
        } catch (de) {}

        shapeLayer.property("Position").setValue([centerX, centerY]);
        return shapeLayer;
    } catch (e) {
        if (shapeLayer) {
            try { shapeLayer.remove(); } catch (rmErr) {}
        }
        return null;
    }
}

function arkaGraphCreateBoundingFrame(comp, masterNull, targetLayer, scaleRatio, thickness, colorOpt, compW, compH) {
    var shapeLayer = null;
    try {
        shapeLayer = comp.layers.addShape();
        shapeLayer.name = "AG_FRAME_Box";
        shapeLayer.parent = masterNull;
        shapeLayer.label = 11;

        var contents = shapeLayer.property("ADBE Root Vectors Group") || shapeLayer.property("Contents");

        var rectPath = contents.addProperty("ADBE Vector Shape - Rect");
        var rectStroke = contents.addProperty("ADBE Vector Graphic - Stroke");

        var strokeColor = [1, 1, 1];
        if (colorOpt === "accent") strokeColor = [0.0, 0.77, 0.65];
        else if (colorOpt === "gold") strokeColor = [0.96, 0.78, 0.26];
        else if (colorOpt === "subtle") strokeColor = [0.6, 0.6, 0.6];

        try { rectStroke.property("ADBE Vector Stroke Color").setValue(strokeColor); } catch (e) {}
        try { rectStroke.property("ADBE Vector Stroke Width").setValue(thickness || 2); } catch (e) {}

        var boxW = 0, boxH = 0, centerX = 0, centerY = 0;
        if (targetLayer) {
            var r = targetLayer.sourceRectAtTime(0, false);
            var padX = Math.round(36 * scaleRatio);
            var padY = Math.round(20 * scaleRatio);
            boxW = Math.round(r.width + padX * 2);
            boxH = Math.round(r.height + padY * 2);
            var targetPos = targetLayer.property("Position").value;
            centerX = targetPos[0];
            centerY = targetPos[1] + r.top + (r.height / 2);
        } else {
            // Viewfinder full box frame
            boxW = Math.round(compW * 0.84);
            boxH = Math.round(compH * 0.84);
            centerX = 0;
            centerY = 0;
        }

        arkaGraphSetShapeSize(rectPath, boxW, boxH, shapeLayer);
        arkaGraphSetShapePos(rectPath, 0, 0);

        try {
            rectPath.property("ADBE Vector Rect Roundness").setValue(6);
        } catch (re) {
            try { rectPath.property(4).setValue(6); } catch (re2) {}
        }

        shapeLayer.property("Position").setValue([centerX, centerY]);
        return shapeLayer;
    } catch (e) {
        if (shapeLayer) {
            try { shapeLayer.remove(); } catch (rmErr) {}
        }
        return null;
    }
}

function arkaGraphApplyTextLayout(bundleJSONString) {
    var undoStarted = false;

    try {
        var comp = arkaGraphGetActiveComposition();
        if (!comp) {
            return "ERROR: No active composition found. Please open a composition in After Effects.";
        }

        var bundle = JSON.parse(bundleJSONString);
        if (!bundle || !bundle.preset) {
            return "ERROR: Invalid layout configuration data.";
        }

        var preset = bundle.preset;
        var globalMood = bundle.fontMood || "default";
        var customFontInput = bundle.customFont || "";
        var inheritActiveFont = !!bundle.inheritActiveFont;
        var fontScale = (bundle.fontScale || 100) / 100.0;
        var marginPct = (bundle.marginPct !== undefined) ? (bundle.marginPct / 100.0) : 0.08;
        var shapeMode = bundle.shapeMode || "preset";
        var shapeThickness = bundle.shapeThickness || 2;
        var shapeColor = bundle.shapeColor || "default";
        var colorTheme = bundle.colorTheme || "default";

        // Check if an existing text layer is selected to inherit its font
        var inheritedFont = null;
        if (inheritActiveFont && comp.selectedLayers && comp.selectedLayers.length > 0) {
            for (var sl = 0; sl < comp.selectedLayers.length; sl++) {
                var selLayer = comp.selectedLayers[sl];
                if (selLayer instanceof TextLayer) {
                    try {
                        var selTextProp = selLayer.property("Source Text");
                        if (selTextProp && selTextProp.value) {
                            inheritedFont = selTextProp.value.font;
                            if (inheritedFont) break;
                        }
                    } catch (fontReadErr) {}
                }
            }
        }

        app.beginUndoGroup("ArkaGraph Apply Layout: " + preset.name);
        undoStarted = true;

        var compW = comp.width;
        var compH = comp.height;
        var ratio = compW / compH;
        var isLandscape = (ratio > 1.25);
        var isPortrait = (ratio < 0.85);
        var isSquare = (!isLandscape && !isPortrait);

        var refDim = isLandscape ? compH : compW;
        var scaleRatio = refDim / 1080.0;
        if (scaleRatio < 0.3) scaleRatio = 0.3;

        // Create Master Controller Null
        var masterNull = comp.layers.addNull();
        masterNull.name = "[CTRL] AG_" + preset.name;
        masterNull.property("Position").setValue([compW / 2, compH / 2]);
        masterNull.label = 13; // Gold null color

        // Create each text layer
        var createdLayers = {};
        var heroLayer = null;

        if (preset.elements && preset.elements.length > 0) {
            for (var e = 0; e < preset.elements.length; e++) {
                var el = preset.elements[e];

                var textLayer = comp.layers.addText(el.defaultText);
                var rawElName = el.layerName || ("TXT_Element_" + (e + 1));
                textLayer.name = (rawElName.indexOf("AG_") === 0) ? rawElName : ("AG_" + rawElName);
                textLayer.parent = masterNull;
                textLayer.label = 9; // Orange / Text color in AE timeline

                var textProp = textLayer.property("Source Text");
                var textDoc = textProp.value;

                var effectiveMood = (globalMood !== "default") ? globalMood : (el.fontMood || preset.defaultMood || "sans");

                var baseSize = el.baseFontSize || 36;
                if (isLandscape && el.landscape && el.landscape.baseFontSize) {
                    baseSize = el.landscape.baseFontSize;
                } else if (isSquare && el.square && el.square.baseFontSize) {
                    baseSize = el.square.baseFontSize;
                }
                var finalFontSize = Math.max(8, Math.round(baseSize * scaleRatio * fontScale));
                textDoc.fontSize = finalFontSize;

                arkaGraphApplySafeFont(textDoc, effectiveMood, inheritedFont, customFontInput);

                // Colors & Styling
                var finalColor = [1, 1, 1];
                if (colorTheme === "mono") {
                    finalColor = (el.baseFontSize && el.baseFontSize < 20) ? [0.80, 0.80, 0.80] : [1, 1, 1];
                } else if (colorTheme === "warm") {
                    finalColor = (el.baseFontSize && el.baseFontSize < 20) ? [0.88, 0.80, 0.65] : [0.96, 0.93, 0.85];
                } else if (colorTheme === "cyber") {
                    finalColor = (el.baseFontSize && el.baseFontSize > 40) ? [0.0, 0.85, 0.75] : [0.95, 0.95, 0.95];
                } else if (el.color && el.color.length >= 3) {
                    finalColor = [el.color[0], el.color[1], el.color[2]];
                }

                textDoc.fillColor = finalColor;
                textDoc.applyFill = true;

                if (el.tracking !== undefined) {
                    textDoc.tracking = el.tracking;
                }

                if (el.justification === "CENTER") {
                    textDoc.justification = ParagraphJustification.CENTER_JUSTIFY;
                } else if (el.justification === "RIGHT") {
                    textDoc.justification = ParagraphJustification.RIGHT_JUSTIFY;
                } else {
                    textDoc.justification = ParagraphJustification.LEFT_JUSTIFY;
                }

                textProp.setValue(textDoc);

                // Responsive Coordinate Placement relative to Master Null
                var posX_pct = el.posX_pct !== undefined ? el.posX_pct : 0.5;
                var posY_pct = el.posY_pct !== undefined ? el.posY_pct : 0.5;

                if (isLandscape && el.landscape) {
                    if (el.landscape.posX_pct !== undefined) posX_pct = el.landscape.posX_pct;
                    if (el.landscape.posY_pct !== undefined) posY_pct = el.landscape.posY_pct;
                } else if (isSquare && el.square) {
                    if (el.square.posX_pct !== undefined) posX_pct = el.square.posX_pct;
                    if (el.square.posY_pct !== undefined) posY_pct = el.square.posY_pct;
                }

                if (marginPct !== 0.08) {
                    if (posX_pct <= 0.12) posX_pct = marginPct;
                    else if (posX_pct >= 0.88) posX_pct = 1.0 - marginPct;
                    if (posY_pct <= 0.12) posY_pct = marginPct;
                    else if (posY_pct >= 0.88) posY_pct = 1.0 - marginPct;
                }

                var relX = (posX_pct - 0.5) * compW;
                var relY = (posY_pct - 0.5) * compH;

                try {
                    var r = textLayer.sourceRectAtTime(0, false);
                    if (r && r.height > 0) {
                        if (el.alignY === "TOP") {
                            relY = relY - r.top;
                        } else if (el.alignY === "BOTTOM") {
                            relY = relY - (r.top + r.height);
                        } else if (el.alignY === "CENTER") {
                            relY = relY - (r.top + r.height / 2);
                        }
                    }
                } catch (rectErr) {}

                textLayer.property("Position").setValue([relX, relY]);
                createdLayers[el.layerName] = textLayer;

                // Identify genuine hero title: must be hero/title/headline or large display font >= 24
                var isHero = (el.layerName && (el.layerName.indexOf("Hero") !== -1 || el.layerName.indexOf("Title") !== -1 || el.layerName.indexOf("Headline") !== -1)) || (el.baseFontSize && el.baseFontSize >= 24);
                if (isHero && (!heroLayer || el.baseFontSize > (heroLayer.baseFontSize || 0))) {
                    heroLayer = textLayer;
                    heroLayer.baseFontSize = el.baseFontSize;
                }
            }
        }

        // Shape Objects Creation based on selected Mode
        if (shapeMode !== "none") {
            var shapeOpts = {
                thickness: shapeThickness,
                color: shapeColor
            };

            if (shapeMode === "frame") {
                arkaGraphCreateBoundingFrame(comp, masterNull, heroLayer, scaleRatio, shapeThickness, shapeColor, compW, compH);
            } else if (shapeMode === "double_line") {
                arkaGraphCreateDoubleLines(comp, masterNull, heroLayer, scaleRatio, compW, compH, shapeOpts);
            } else if (shapeMode === "dots") {
                arkaGraphCreateDottedSeparator(comp, masterNull, heroLayer, scaleRatio, compW, compH, shapeOpts);
            } else if (shapeMode === "dot_single") {
                arkaGraphCreateSingleDot(comp, masterNull, heroLayer, scaleRatio, compW, compH, shapeOpts);
            } else if (shapeMode === "brackets") {
                arkaGraphCreateCornerBrackets(comp, masterNull, heroLayer, scaleRatio, shapeThickness, shapeColor, compW, compH);
            } else if (shapeMode === "underline" && heroLayer) {
                var ulAcc = {
                    layerName: "AG_LINE_Underline",
                    matchWidth: true,
                    padding: 10,
                    thickness: shapeThickness,
                    offsetX: 0,
                    offsetY: Math.round(14 * scaleRatio)
                };
                arkaGraphCreateShapeLine(comp, masterNull, ulAcc, scaleRatio, compW, compH, heroLayer, shapeOpts);
            } else if (shapeMode === "divider" || shapeMode === "preset") {
                if (preset.accents && preset.accents.length > 0) {
                    for (var a = 0; a < preset.accents.length; a++) {
                        var acc = preset.accents[a];
                        var targetL = acc.targetLayer ? createdLayers[acc.targetLayer] : null;
                        arkaGraphCreateShapeLine(comp, masterNull, acc, scaleRatio, compW, compH, targetL, shapeOpts);
                    }
                } else if (heroLayer) {
                    var defaultDiv = {
                        layerName: "AG_LINE_Divider",
                        matchWidth: true,
                        padding: 24,
                        thickness: shapeThickness,
                        offsetX: 0,
                        offsetY: Math.round(18 * scaleRatio)
                    };
                    arkaGraphCreateShapeLine(comp, masterNull, defaultDiv, scaleRatio, compW, compH, heroLayer, shapeOpts);
                } else {
                    // Default horizontal line for perimeter viewfinder
                    var defaultVfDiv = {
                        layerName: "LINE_Viewfinder_Divider",
                        fixedWidth: Math.round(compW * 0.70),
                        matchWidth: false,
                        thickness: shapeThickness,
                        posX_pct: 0.50,
                        posY_pct: 0.12
                    };
                    arkaGraphCreateShapeLine(comp, masterNull, defaultVfDiv, scaleRatio, compW, compH, null, shapeOpts);
                }
            }
        }

        // Deselect all layers to keep viewport clean (prevents distracting pink bounding box)
        for (var d = 1; d <= comp.numLayers; d++) {
            comp.layer(d).selected = false;
        }

        app.endUndoGroup();
        return "OK: Layout applied successfully.";
    } catch (err) {
        arkaGraphCloseUndoGroup(undoStarted);
        return "ERROR: " + err.toString();
    }
}
