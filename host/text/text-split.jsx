/**
 * ArkaGraph Pro - Text Splitter
 * Splits selected text layer by Character, Word, or Line.
 * Keep Original Align preserves the source transform and compensates in layer space.
 * Uses composed baselines rather than ink bounds to retain centered text placement.
 */

function arkaGraphSplitText(bundleJSONString) {
    var undoStarted = false;
    var measLayer = null;
    var createdLayers = [];
    var masterNull = null;

    try {
        var comp = arkaGraphGetActiveComposition();
        if (!comp) {
            return "ERROR: No active composition found.";
        }

        if (comp.selectedLayers.length === 0) {
            return "ERROR: Please select a text layer to split.";
        }

        var origLayer = comp.selectedLayers[0];
        if (!(origLayer instanceof TextLayer)) {
            return "ERROR: Selected layer is not a text layer.";
        }

        var opts = {};
        if (bundleJSONString) {
            try {
                opts = JSON.parse(bundleJSONString);
            } catch (e) {
                opts = {};
            }
        }

        var mode = opts.mode || "word"; // "char", "word", "line"
        var staggerFrames = parseInt(opts.staggerFrames, 10) || 0;
        var staggerOrder = opts.staggerOrder || "forward"; // "forward", "reverse"
        var layerStack = opts.layerStack || "top_to_bottom"; // "top_to_bottom", "bottom_to_top"
        var parentToNull = opts.parentToNull !== undefined ? !!opts.parentToNull : true;
        var keepOriginal = opts.keepOriginal || "hide"; // "hide", "delete", "keep"
        var preserveVisual = opts.preserveVisual !== undefined ? !!opts.preserveVisual : true;
        var alignment = opts.alignment || "original"; // "original", "center", "left", "right"

        var textProp = origLayer.property("ADBE Text Properties").property("ADBE Text Document");
        var origDoc = textProp.value;
        var fullText = origDoc.text || "";

        if (!fullText || fullText.replace(/\s+/g, "").length === 0) {
            return "ERROR: Text layer has no readable text content.";
        }

        app.beginUndoGroup("ArkaGraph Split Text (" + mode.toUpperCase() + ")");
        undoStarted = true;

        var origPosProp = origLayer.property("Position");
        var origPos = origPosProp.value;
        var origAncProp = origLayer.property("Anchor Point");
        var origAnc = origAncProp.value;
        var is3D = origLayer.threeDLayer;
        var origJust = origDoc.justification;

        function baseline(doc, lineIndex) {
            try {
                var points = doc.baselineLocs;
                var offset = lineIndex * 4;
                if (points && points.length >= offset + 4) {
                    var values = [];
                    for (var n = 0; n < 4; n++) {
                        var v = Number(points[offset + n]);
                        if (!isFinite(v) || Math.abs(v) > 1e20) return null;
                        values.push(v);
                    }
                    return values;
                }
            } catch (baselineError) {}
            return null;
        }

        function offsetAnchor(prop, delta) {
            if (delta[0] === 0 && delta[1] === 0) return;
            // Adding a layer-space offset to Anchor preserves scale, rotation,
            // parent transforms and all Position keys (including separated axes).
            if (prop.expressionEnabled && prop.expression) {
                // Keep the original pre-expression values: expressions using value
                // must not receive the offset twice.
                var expressionLiteral = JSON.stringify(prop.expression).replace(/\r/g, "\\r").replace(/\n/g, "\\n").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
                prop.expression = "var __agSplitAnchor = eval(" + expressionLiteral + ");\n" +
                    "[__agSplitAnchor[0]+(" + delta[0] + "),__agSplitAnchor[1]+(" + delta[1] + ")" +
                    (is3D ? ",__agSplitAnchor[2]" : "") + "];";
                if (prop.expressionError) throw new Error("Could not preserve the Anchor Point expression: " + prop.expressionError);
            } else if (prop.numKeys > 0) {
                for (var keyIndex = 1; keyIndex <= prop.numKeys; keyIndex++) {
                    var keyValue = prop.keyValue(keyIndex);
                    keyValue[0] += delta[0];
                    keyValue[1] += delta[1];
                    prop.setValueAtKey(keyIndex, keyValue);
                }
            } else {
                var value = prop.value;
                value[0] += delta[0];
                value[1] += delta[1];
                prop.setValue(value);
            }
        }

        // Helper to format property array matching layer dimensions (2D vs 3D)
        function toPropVal(arr, isThreeD) {
            if (!arr) return isThreeD ? [0, 0, 0] : [0, 0];
            var x = (arr[0] !== undefined) ? arr[0] : 0;
            var y = (arr[1] !== undefined) ? arr[1] : 0;
            var z = (arr[2] !== undefined) ? arr[2] : 0;
            return isThreeD ? [x, y, z] : [x, y];
        }

        // Resolve target justification
        var targetJust = origJust;
        if (alignment === "center") {
            try { targetJust = ParagraphJustification.CENTER_JUSTIFY; } catch (e) { targetJust = 7414; }
        } else if (alignment === "left") {
            try { targetJust = ParagraphJustification.LEFT_JUSTIFY; } catch (e) { targetJust = 7412; }
        } else if (alignment === "right") {
            try { targetJust = ParagraphJustification.RIGHT_JUSTIFY; } catch (e) { targetJust = 7413; }
        }

        var lineHeight = origDoc.leading ? origDoc.leading : (origDoc.fontSize * 1.25);

        // 1. Measure baselines without inherited Source Text animation.
        measLayer = origLayer.duplicate();
        measLayer.name = "_AG_MEAS_TEMP_";
        measLayer.guideLayer = true;
        measLayer.enabled = false;
        var measProp = measLayer.property("ADBE Text Properties").property("ADBE Text Document");
        if (measProp.expressionEnabled) measProp.expressionEnabled = false;
        for (var mk = measProp.numKeys; mk > 0; mk--) measProp.removeKey(mk);
        var measDoc = textProp.value;
        var measureCache = {};

        var dotWidth = null;

        function measureAdvance(str) {
            if (!str || str.length === 0) return 0;
            var cacheKey = "$" + str;
            if (measureCache[cacheKey] !== undefined) return measureCache[cacheKey];
            try {
                measDoc.text = str;
                measProp.setValue(measDoc);
                var measuredBaseline = baseline(measProp.value, 0);
                if (measuredBaseline) {
                    var advance = Math.abs(measuredBaseline[2] - measuredBaseline[0]);
                    measureCache[cacheKey] = advance;
                    return advance;
                }
                if (alignment === "original" && preserveVisual) {
                    throw new Error("Could not measure text baselines. The original layer was kept unchanged.");
                }
                // Explicit re-alignment retains the legacy ink-bound fallback.
                if (dotWidth === null) {
                    measDoc.text = ".";
                    measProp.setValue(measDoc);
                    var dotRect = measLayer.sourceRectAtTime(comp.time, false);
                    dotWidth = (dotRect && dotRect.width > 0) ? dotRect.width : 10;
                }
                measDoc.text = str + ".";
                measProp.setValue(measDoc);
                var r = measLayer.sourceRectAtTime(comp.time, false);
                return Math.max(0, r.width - dotWidth);
            } catch (err) {
                if (alignment === "original" && preserveVisual) throw err;
                return origDoc.fontSize * 0.52 * str.length;
            }
        }

        // 2. Parse lines and split pieces
        var rawLines = fullText.split(/\r\n|\r|\n/);
        var originalBaselines = [];
        // Use the snapshot from before duplicate() changes layer indices.
        var originalLayoutDoc = origDoc;
        // AE 24.3+ exposes composed ranges, including automatic paragraph wraps.
        if (originalLayoutDoc.composedLineRange && originalLayoutDoc.composedLineCount > 0) {
            rawLines = [];
            for (var cl = 0; cl < originalLayoutDoc.composedLineCount; cl++) {
                var composed = originalLayoutDoc.composedLineRange(cl);
                rawLines.push(fullText.substring(composed.characterStart, composed.characterEnd).replace(/[\r\n]+$/, ""));
            }
        } else if (originalLayoutDoc.boxText && originalLayoutDoc.baselineLocs && originalLayoutDoc.baselineLocs.length / 4 !== rawLines.length) {
            throw new Error("Wrapped paragraph text requires After Effects 24.3 or later. Use point text or explicit line breaks to split this layout.");
        }
        for (var ol = 0; ol < rawLines.length; ol++) originalBaselines.push(baseline(originalLayoutDoc, ol));
        var pieces = []; // array of { text, lineIndex, charIndexInLine }

        if (mode === "line") {
            for (var l = 0; l < rawLines.length; l++) {
                var lText = rawLines[l];
                if (lText.length > 0) {
                    pieces.push({
                        text: lText,
                        lineIndex: l,
                        charIndexInLine: 0
                    });
                }
            }
        } else if (mode === "word") {
            for (var l = 0; l < rawLines.length; l++) {
                var lineStr = rawLines[l];
                var wordRegex = /\S+/g;
                var match;
                while ((match = wordRegex.exec(lineStr)) !== null) {
                    pieces.push({
                        text: match[0],
                        lineIndex: l,
                        charIndexInLine: match.index
                    });
                }
            }
        } else {
            // mode === "char"
            for (var l = 0; l < rawLines.length; l++) {
                var lineStr = rawLines[l];
                for (var c = 0; c < lineStr.length; c++) {
                    var ch = lineStr.charAt(c);
                    if (ch === " " || ch === "\t") continue;
                    pieces.push({
                        text: ch,
                        lineIndex: l,
                        charIndexInLine: c
                    });
                }
            }
        }

        if (pieces.length === 0) {
            if (measLayer) { try { measLayer.remove(); } catch(me) {} }
            app.endUndoGroup();
            return "ERROR: No split elements found.";
        }

        // Pre-calculate typographic advance of each full line
        var lineFullWidths = [];
        for (var l = 0; l < rawLines.length; l++) {
            lineFullWidths[l] = measureAdvance(rawLines[l]);
        }

        // 3. Create piece layers by duplicating the original layer
        // NOTE: duplicate() copies ALL effects, text animators, masks, layer styles, and keyframes!
        for (var p = 0; p < pieces.length; p++) {
            var item = pieces[p];
            var pieceLayer = origLayer.duplicate();
            createdLayers.push(pieceLayer);

            var pieceSuffix = (mode === "char" ? "Char_" : (mode === "word" ? "Word_" : "Line_")) + (p + 1);
            pieceLayer.name = "AG_" + pieceSuffix;
            pieceLayer.label = 9;

            var pTextProp = pieceLayer.property("ADBE Text Properties").property("ADBE Text Document");
            var pDoc = pTextProp.value;
            // Split the evaluated text at the current frame. A copied Source Text
            // expression/keyframe must not replace each fragment with the full text.
            if (pTextProp.expressionEnabled) pTextProp.expressionEnabled = false;
            for (var sk = pTextProp.numKeys; sk > 0; sk--) pTextProp.removeKey(sk);
            if (alignment !== "original") pDoc.justification = targetJust;
            pDoc.text = item.text;
            pTextProp.setValue(pDoc);

        }

        // 4. Measure bounds of each piece layer
        var pieceBounds = [];
        for (var p = 0; p < createdLayers.length; p++) {
            if (alignment === "original" && preserveVisual) {
                pieceBounds.push(null);
                continue;
            }
            var pb = { left: 0, top: 0, width: 0, height: 0 };
            try {
                var r = createdLayers[p].sourceRectAtTime(comp.time, false);
                if (r && r.width > 0) {
                    pb.left = r.left;
                    pb.top = r.top;
                    pb.width = r.width;
                    pb.height = r.height;
                }
            } catch(re) {}

            if (pb.width <= 0) {
                var tLen = pieces[p].text.length || 1;
                pb.width = origDoc.fontSize * 0.52 * tLen;
                pb.height = origDoc.fontSize;
                pb.left = 0;
                pb.top = -origDoc.fontSize * 0.7;
            }
            pieceBounds.push(pb);
        }

        // 5. Calculate Local & Comp Offsets using closed-form typographic layout
        var pieceTargets = [];
        var isOrigCenter = (origJust === ParagraphJustification.CENTER_JUSTIFY || origJust === 7414);
        var isOrigRight  = (origJust === ParagraphJustification.RIGHT_JUSTIFY  || origJust === 7413);

        var isTargetCenter = (targetJust === ParagraphJustification.CENTER_JUSTIFY || targetJust === 7414);
        var isTargetRight  = (targetJust === ParagraphJustification.RIGHT_JUSTIFY  || targetJust === 7413);

        for (var p = 0; p < pieces.length; p++) {
            var item = pieces[p];
            var lineIdx = item.lineIndex;
            var lineStr = rawLines[lineIdx];
            var lineW = lineFullWidths[lineIdx];

            if (alignment === "original" && preserveVisual) {
                var sourceBaseline = originalBaselines[lineIdx];
                var pieceBaseline = baseline(createdLayers[p].property("ADBE Text Properties").property("ADBE Text Document").value, 0);
                if (!sourceBaseline || !pieceBaseline) {
                    throw new Error("Could not read text baselines. The original layer was kept unchanged.");
                }
                // Compare a full line with its suffix to include the kerning at
                // the split boundary, rather than measuring a detached prefix.
                var prefixAdvance = item.charIndexInLine === 0 ? 0 :
                    lineW - measureAdvance(lineStr.substring(item.charIndexInLine));
                pieceTargets[p] = { anchorOffset: [
                    pieceBaseline[0] - sourceBaseline[0] - prefixAdvance,
                    pieceBaseline[1] - sourceBaseline[1]
                ] };
                continue;
            }

            // Determine line start X in origLayer's local coordinate space
            var localLineLeftX = 0;
            if (isOrigCenter) {
                localLineLeftX = -(lineW / 2);
            } else if (isOrigRight) {
                localLineLeftX = -lineW;
            } else {
                localLineLeftX = 0;
            }

            var localLineBaselineY = lineIdx * lineHeight;

            // Prefix string typographic advance from line start
            var prefixStr = lineStr.substring(0, item.charIndexInLine);
            var pieceOffsetInLine = measureAdvance(prefixStr);
            var pieceW = measureAdvance(item.text);

            var pieceLocalLeftX = localLineLeftX + pieceOffsetInLine;
            var pb = pieceBounds[p];

            var targetLocalX;
            var targetLocalY;
            var pieceAnchor;

            if (alignment === "center") {
                // Centered bounding box anchor point
                pieceAnchor = [pb.left + (pb.width / 2), pb.top + (pb.height / 2)];
                targetLocalX = pieceLocalLeftX + (pieceW / 2);
                targetLocalY = localLineBaselineY + pb.top + (pb.height / 2);
            } else {
                // Keep original alignment or left/right
                pieceAnchor = [0, origAnc[1]];
                targetLocalY = localLineBaselineY + origAnc[1];

                if (isTargetCenter) {
                    targetLocalX = pieceLocalLeftX + (pieceW / 2);
                } else if (isTargetRight) {
                    targetLocalX = pieceLocalLeftX + pieceW;
                } else {
                    targetLocalX = pieceLocalLeftX;
                }
            }

            // Offset relative to original layer's anchor point:
            var deltaX = targetLocalX - origAnc[0];
            var deltaY = targetLocalY - origAnc[1];

            pieceTargets[p] = {
                anchor: pieceAnchor,
                deltaX: deltaX,
                deltaY: deltaY
            };
        }

        if (measLayer) {
            try { measLayer.remove(); } catch(me2) {}
            measLayer = null;
        }

        var nullCenterPos = null;
        if (parentToNull) {
            var origPosAtTime = origPosProp.valueAtTime ? origPosProp.valueAtTime(comp.time, false) : origPos;
            var tGroup = origLayer.property("ADBE Transform Group");
            var origScaleProp = origLayer.property("Scale") || (tGroup && tGroup.property("ADBE Scale"));
            var origScaleVal = origScaleProp ? (origScaleProp.valueAtTime ? origScaleProp.valueAtTime(comp.time, false) : origScaleProp.value) : [100, 100];
            var sxOrig = (origScaleVal && origScaleVal.length > 0 ? Number(origScaleVal[0]) : 100) / 100;
            var syOrig = (origScaleVal && origScaleVal.length > 1 ? Number(origScaleVal[1]) : 100) / 100;
            var rotProp = origLayer.property("Rotation") || (tGroup && (tGroup.property("ADBE Rotate Z") || tGroup.property("ADBE Rotation")));
            var rotDeg = rotProp ? Number(rotProp.valueAtTime ? rotProp.valueAtTime(comp.time, false) : rotProp.value) : 0;
            if (!isFinite(rotDeg)) rotDeg = 0;
            var radOrig = rotDeg * Math.PI / 180;
            var cosOrig = Math.cos(radOrig);
            var sinOrig = Math.sin(radOrig);

            var rectOrig = null;
            try { rectOrig = origLayer.sourceRectAtTime(comp.time, false); } catch (eRO) { rectOrig = null; }
            var cxLocal = (rectOrig && isFinite(rectOrig.width) && rectOrig.width > 0) ? (rectOrig.left + rectOrig.width * 0.5) : origAnc[0];
            var cyLocal = (rectOrig && isFinite(rectOrig.height) && rectOrig.height > 0) ? (rectOrig.top + rectOrig.height * 0.5) : origAnc[1];
            var dxScaled = (cxLocal - origAnc[0]) * sxOrig;
            var dyScaled = (cyLocal - origAnc[1]) * syOrig;

            nullCenterPos = [
                origPosAtTime[0] + (dxScaled * cosOrig - dyScaled * sinOrig),
                origPosAtTime[1] + (dxScaled * sinOrig + dyScaled * cosOrig),
                origPosAtTime.length > 2 ? origPosAtTime[2] : 0
            ];

            masterNull = comp.layers.addNull();
            masterNull.name = "[CTRL] AG_" + origLayer.name;
            masterNull.label = 13;
            masterNull.threeDLayer = is3D;
            if (origLayer.parent) {
                masterNull.setParentWithJump(origLayer.parent);
            }

            masterNull.property("Anchor Point").setValue(toPropVal(nullCenterPos, masterNull.threeDLayer));
            masterNull.property("Position").setValue(toPropVal(nullCenterPos, masterNull.threeDLayer));
            masterNull.moveBefore(origLayer);
        }

        // 7. Apply positions, anchors, shifted keyframes, and expressions directly on EACH piece layer!
        for (var p = 0; p < createdLayers.length; p++) {
            var pieceLayer = createdLayers[p];
            var pt = pieceTargets[p];
            var pPosProp = pieceLayer.property("Position");

            // Set piece Anchor Point (dimension-safe)
            if (pt.anchorOffset) {
                offsetAnchor(pieceLayer.property("Anchor Point"), pt.anchorOffset);
            } else {
                pieceLayer.property("Anchor Point").setValue(toPropVal(pt.anchor, pieceLayer.threeDLayer));
            }

            if (preserveVisual && !pt.anchorOffset) {
                // RETAIN & SHIFT KEYFRAMES ON THIS SPECIFIC PIECE LAYER!
                if (pPosProp.numKeys > 0) {
                    for (var k = 1; k <= pPosProp.numKeys; k++) {
                        var v = pPosProp.keyValue(k);
                        var shifted = [v[0] + pt.deltaX, v[1] + pt.deltaY, (v[2] || 0)];
                        pPosProp.setValueAtKey(k, toPropVal(shifted, pieceLayer.threeDLayer));
                    }
                } else {
                    var v0 = pPosProp.value;
                    pPosProp.setValue(toPropVal([v0[0] + pt.deltaX, v0[1] + pt.deltaY, (v0[2] || 0)], pieceLayer.threeDLayer));
                }

                // Preserve expression if present on Position
                if (origPosProp.expressionEnabled && origPosProp.expression) {
                    try {
                        pPosProp.expression = origPosProp.expression;
                        pPosProp.expressionEnabled = true;
                    } catch(exprErr) {}
                }
            }

            // Parent to masterNull if requested
            if (masterNull) {
                // The controller is an identity transform under the same parent.
                // Avoid AE's automatic reparent compensation rewriting animation.
                pieceLayer.setParentWithJump(masterNull);
            }

            // Stagger timing
            if (staggerFrames > 0) {
                var frameIndex = (staggerOrder === "reverse") ? (pieces.length - 1 - p) : p;
                var shiftSec = frameIndex * staggerFrames * comp.frameDuration;
                pieceLayer.startTime = origLayer.startTime + shiftSec;
            }
        }

        // 8. Timeline Layer Stacking Order
        if (layerStack === "bottom_to_top") {
            if (masterNull) {
                masterNull.moveBefore(origLayer);
                for (var k = createdLayers.length - 1; k >= 0; k--) {
                    try {
                        if (k === createdLayers.length - 1) {
                            createdLayers[k].moveAfter(masterNull);
                        } else {
                            createdLayers[k].moveAfter(createdLayers[k + 1]);
                        }
                    } catch(stkErr) {}
                }
            } else {
                for (var k = 0; k < createdLayers.length; k++) {
                    try {
                        createdLayers[k].moveBefore(origLayer);
                    } catch(stkErr2) {}
                }
            }
        } else {
            // top_to_bottom (Word 1 on top)
            if (masterNull) {
                masterNull.moveBefore(origLayer);
                for (var k = 0; k < createdLayers.length; k++) {
                    try {
                        if (k === 0) {
                            createdLayers[k].moveAfter(masterNull);
                        } else {
                            createdLayers[k].moveAfter(createdLayers[k - 1]);
                        }
                    } catch(stkErr3) {}
                }
            } else {
                for (var k = createdLayers.length - 1; k >= 0; k--) {
                    try {
                        createdLayers[k].moveBefore(origLayer);
                    } catch(stkErr4) {}
                }
            }
        }

        // 9. Handle original layer
        if (keepOriginal === "hide") {
            origLayer.enabled = false;
        } else if (keepOriginal === "delete") {
            try { origLayer.remove(); } catch (delErr) {}
        }

        // 10. Deselect comp layers and select the new pieces
        for (var d = 1; d <= comp.numLayers; d++) {
            comp.layer(d).selected = false;
        }
        for (var s = 0; s < createdLayers.length; s++) {
            try { createdLayers[s].selected = true; } catch (selErr) {}
        }

        app.endUndoGroup();
        return "OK: Split " + pieces.length + " layers (AG_" + mode.toUpperCase() + ")";
    } catch (err) {
        for (var cleanup = createdLayers.length - 1; cleanup >= 0; cleanup--) {
            try { createdLayers[cleanup].remove(); } catch (pieceCleanupError) {}
        }
        if (masterNull) { try { masterNull.remove(); } catch (nullCleanupError) {} }
        if (measLayer) {
            try { measLayer.remove(); } catch (delErr2) {}
        }
        if (undoStarted) {
            try { app.endUndoGroup(); } catch (ue) {}
        }
        return "ERROR: " + err.toString();
    }
}
