function arkaGraphApplyTextEffect(absoluteFfxPath) {
    var undoStarted = false;

    try {
        var comp = app.project.activeItem;
        var ffxFile;

        if (!comp) return "ERROR: No active composition found. Please open a composition in After Effects.";

        var sel = comp.selectedLayers;
        if (!sel || sel.length === 0) return "ERROR: No layer selected. Please select a layer in After Effects.";

        var targetLayers = [];
        for (var i = 0; i < sel.length; i++) {
            if (!sel[i].locked) targetLayers.push(sel[i]);
        }
        if (!targetLayers.length) return "ERROR: All selected layers are locked.";

        ffxFile = new File(absoluteFfxPath);
        if (!ffxFile.exists) {
            var altDist = absoluteFfxPath.replace("/src/assets/", "/dist/assets/");
            if ((new File(altDist)).exists) {
                ffxFile = new File(altDist);
            } else {
                var altAssets = absoluteFfxPath.replace("/src/assets/", "/assets/");
                if ((new File(altAssets)).exists) {
                    ffxFile = new File(altAssets);
                }
            }
        }
        if (!ffxFile.exists) return "ERROR: Preset file not found: " + absoluteFfxPath;

        app.beginUndoGroup("ArkaGraph: Apply FFX Effect");
        undoStarted = true;

        var appliedCount = 0;
        var failures = [];
        for (var t = 0; t < targetLayers.length; t++) {
            var tLayer = targetLayers[t];
            try {
                for (var c = 1; c <= comp.numLayers; c++) {
                    comp.layer(c).selected = false;
                }
                tLayer.selected = true;
                tLayer.applyPreset(ffxFile);
                appliedCount++;
            } catch (layerErr) {
                failures.push(tLayer.name + ": " + layerErr.toString());
            }
        }

        for (var d = 1; d <= comp.numLayers; d++) {
            comp.layer(d).selected = false;
        }
        for (var r = 0; r < targetLayers.length; r++) {
            try { targetLayers[r].selected = true; } catch (eSel) {}
        }

        app.endUndoGroup();
        undoStarted = false;
        if (!appliedCount) {
            return "ERROR: " + (failures.length ? failures.join(" | ") : "Failed to apply FFX preset.");
        }
        return "OK: Applied to " + appliedCount + " layer(s)";
    } catch (e) {
        arkaGraphCloseUndoGroup(undoStarted);
        return "ERROR: Failed to apply FFX preset: " + e.toString();
    }
}

function arkaGraphApplyCollageGenerator(generatorId) {
    var undoStarted = false;
    try {
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) {
            return "ERROR: No active composition found. Please open a composition in After Effects.";
        }
        var selectedLayers = comp.selectedLayers;
        if (!selectedLayers || selectedLayers.length === 0) {
            return "ERROR: No text layer selected. Please select a Text Layer first.";
        }

        var textLayers = [];
        for (var i = 0; i < selectedLayers.length; i++) {
            if (selectedLayers[i] instanceof TextLayer && !selectedLayers[i].locked) {
                textLayers.push(selectedLayers[i]);
            }
        }
        if (textLayers.length === 0) {
            return "ERROR: Please select at least one unlocked Text Layer.";
        }

        app.beginUndoGroup("ArkaGraph: " + generatorId);
        undoStarted = true;

        var createdCount = 0;

        for (var tIdx = 0; tIdx < textLayers.length; tIdx++) {
            var tLayer = textLayers[tIdx];
            var sampleT = Math.min(tLayer.outPoint - 0.05, tLayer.inPoint + 1.0);
            if (sampleT < tLayer.inPoint) sampleT = tLayer.inPoint;
            var rect = tLayer.sourceRectAtTime(sampleT, false);
            var rw = (rect && rect.width > 4) ? rect.width : 240;
            var rh = (rect && rect.height > 4) ? rect.height : 70;
            var rl = (rect && typeof rect.left === "number") ? rect.left : -rw / 2;
            var rt = (rect && typeof rect.top === "number") ? rect.top : -rh / 2;

            // Read text color to pick smart contrast defaults
            var textFillRgb = [1, 1, 1];
            try {
                var tDoc = tLayer.property("ADBE Text Properties").property("ADBE Text Document").valueAtTime(sampleT, false);
                if (tDoc && tDoc.applyFill && tDoc.fillColor) {
                    textFillRgb = [tDoc.fillColor[0], tDoc.fillColor[1], tDoc.fillColor[2]];
                }
            } catch (eDoc) {}
            var luma = 0.299 * textFillRgb[0] + 0.587 * textFillRgb[1] + 0.114 * textFillRgb[2];

            // ─── 1. AUTO-PAPER BACKPLATE ─────────────────────────────
            if (generatorId === "autoPaperBackplate") {
                var shapeLayer = comp.layers.addShape();
                shapeLayer.name = tLayer.name + " [Paper Backplate]";
                shapeLayer.inPoint = tLayer.inPoint;
                shapeLayer.outPoint = tLayer.outPoint;
                shapeLayer.moveAfter(tLayer);
                shapeLayer.parent = tLayer;

                // Zero-offset parented transform
                shapeLayer.transform.position.setValue([0, 0]);
                shapeLayer.transform.scale.setValue([100, 100]);
                shapeLayer.transform.rotation.setValue(0);
                shapeLayer.transform.anchorPoint.expression = "hasParent ? parent.transform.anchorPoint : value;";

                // Add live controls on Shape Layer
                var fxGroup = shapeLayer.property("ADBE Effect Parade");
                if (fxGroup) {
                    var padXCtrl = fxGroup.addProperty("ADBE Slider Control");
                    padXCtrl.name = "Padding X";
                    padXCtrl.property(1).setValue(34);

                    var padYCtrl = fxGroup.addProperty("ADBE Slider Control");
                    padYCtrl.name = "Padding Y";
                    padYCtrl.property(1).setValue(18);

                    var colCtrl = fxGroup.addProperty("ADBE Color Control");
                    colCtrl.name = "Paper Color";
                    // Dark charcoal paper if text is bright, warm cream zine paper if text is dark
                    var defaultPaper = (luma > 0.45) ? [0.09, 0.09, 0.10, 1] : [0.93, 0.89, 0.79, 1];
                    colCtrl.property(1).setValue(defaultPaper);
                }

                var contents = shapeLayer.property("ADBE Root Vectors Group");
                var grp = contents.addProperty("ADBE Vector Group");
                grp.name = "Paper Cutout";
                var grpVectors = grp.property("ADBE Vectors Group");

                var rectShape = grpVectors.addProperty("ADBE Vector Shape - Rect");
                var sizeProp = rectShape.property("ADBE Vector Rect Size") || rectShape.property(2);
                var posProp = rectShape.property("ADBE Vector Rect Position") || rectShape.property(3);

                if (sizeProp && sizeProp.canSetExpression) {
                    sizeProp.expression = [
                        "var p = hasParent ? parent : thisLayer;",
                        "var sampleT = Math.min(p.outPoint - 0.05, p.inPoint + 1.0);",
                        "var r = p.sourceRectAtTime(sampleT, false);",
                        "var px = 34, py = 18;",
                        "try { px = effect(\"Padding X\")(1).value; py = effect(\"Padding Y\")(1).value; } catch(e){}",
                        "[Math.max(12, r.width + px * 2), Math.max(12, r.height + py * 2)];"
                    ].join("\n");
                }
                if (posProp && posProp.canSetExpression) {
                    posProp.expression = [
                        "var p = hasParent ? parent : thisLayer;",
                        "var sampleT = Math.min(p.outPoint - 0.05, p.inPoint + 1.0);",
                        "var r = p.sourceRectAtTime(sampleT, false);",
                        "[r.left + r.width / 2, r.top + r.height / 2];"
                    ].join("\n");
                }

                var fillShape = grpVectors.addProperty("ADBE Vector Graphic - Fill");
                var fillColProp = fillShape.property("ADBE Vector Fill Color") || fillShape.property(4);
                if (fillColProp) {
                    fillColProp.setValue((luma > 0.45) ? [0.09, 0.09, 0.10, 1] : [0.93, 0.89, 0.79, 1]);
                    if (fillColProp.canSetExpression) {
                        fillColProp.expression = "try { effect(\"Paper Color\")(1); } catch(e) { value; }";
                    }
                }

                // Add Roughen Edges for authentic torn paper / zine cutout look
                if (fxGroup) {
                    try {
                        var roughen = fxGroup.addProperty("ADBE Roughen Edges");
                        if (roughen) {
                            roughen.name = "Torn Paper Edge";
                            try { roughen.property("ADBE Roughen Edges-0003").setValue(14); } catch (eR1) {}
                            try { roughen.property("ADBE Roughen Edges-0004").setValue(2.3); } catch (eR2) {}
                            try { roughen.property("ADBE Roughen Edges-0005").setValue(0.85); } catch (eR3) {}
                            try { roughen.property("ADBE Roughen Edges-0006").setValue(42); } catch (eR4) {}
                            try {
                                var evo = roughen.property("ADBE Roughen Edges-0008");
                                if (evo && evo.canSetExpression) {
                                    evo.expression = "var f = Math.floor(time * 8);\n((f * 97 + index * 53) % 3600);";
                                }
                            } catch (eR5) {}
                        }
                    } catch (eRough) {}
                }

                createdCount++;
            }

            // ─── 2. SCRIBBLE UNDERLINE DRAW ──────────────────────────
            else if (generatorId === "scribbleUnderlineDraw") {
                var uLayer = comp.layers.addShape();
                uLayer.name = tLayer.name + " [Scribble Underline]";
                uLayer.inPoint = tLayer.inPoint;
                uLayer.outPoint = tLayer.outPoint;
                uLayer.moveAfter(tLayer);
                uLayer.parent = tLayer;

                uLayer.transform.position.setValue([0, 0]);
                uLayer.transform.scale.setValue([100, 100]);
                uLayer.transform.rotation.setValue(0);
                uLayer.transform.anchorPoint.expression = "hasParent ? parent.transform.anchorPoint : value;";

                var strokeW = Math.max(5, Math.min(18, Math.round(rh * 0.095)));
                var uFx = uLayer.property("ADBE Effect Parade");
                if (uFx) {
                    var uColCtrl = uFx.addProperty("ADBE Color Control");
                    uColCtrl.name = "Scribble Color";
                    uColCtrl.property(1).setValue([0.96, 0.78, 0.18, 1]); // Street Yellow #F5C82E

                    var uWidthCtrl = uFx.addProperty("ADBE Slider Control");
                    uWidthCtrl.name = "Stroke Width";
                    uWidthCtrl.property(1).setValue(strokeW);
                }

                var uContents = uLayer.property("ADBE Root Vectors Group");
                var uGrp = uContents.addProperty("ADBE Vector Group");
                uGrp.name = "Scribble Brush";
                var uVectors = uGrp.property("ADBE Vectors Group");

                var pathGrp = uVectors.addProperty("ADBE Vector Shape - Group");
                var pathProp = pathGrp.property("ADBE Vector Shape") || pathGrp.property(2);

                var x0 = rl - 6;
                var x1 = rl + rw + 6;
                var spanW = Math.max(40, x1 - x0);
                var baseY = rt + rh + Math.max(8, rh * 0.15);

                // Hand-drawn 2-pass scribble underline (main arch + return slash)
                var myShape = new Shape();
                myShape.closed = false;
                myShape.vertices = [
                    [x0, baseY + 4],
                    [x0 + spanW * 0.35, baseY - 2],
                    [x0 + spanW * 0.72, baseY - 1],
                    [x1, baseY - 4],
                    [x0 + spanW * 0.14, baseY + strokeW * 1.45 + 3],
                    [x0 + spanW * 0.88, baseY + strokeW * 1.15]
                ];
                myShape.inTangents = [
                    [0, 0],
                    [-spanW * 0.1, 1],
                    [-spanW * 0.1, 0],
                    [-spanW * 0.08, 2],
                    [22, -4],
                    [-spanW * 0.15, 2]
                ];
                myShape.outTangents = [
                    [spanW * 0.12, -2],
                    [spanW * 0.1, 0],
                    [spanW * 0.1, -1],
                    [-24, 5],
                    [spanW * 0.18, -2],
                    [0, 0]
                ];
                if (pathProp) pathProp.setValue(myShape);

                var strokeShape = uVectors.addProperty("ADBE Vector Graphic - Stroke");
                var sColProp = strokeShape.property("ADBE Vector Stroke Color") || strokeShape.property(3);
                var sWidProp = strokeShape.property("ADBE Vector Stroke Width") || strokeShape.property(4);
                var sCapProp = strokeShape.property("ADBE Vector Stroke Line Cap") || strokeShape.property(6);
                var sJoinProp = strokeShape.property("ADBE Vector Stroke Line Join") || strokeShape.property(7);

                if (sColProp) {
                    sColProp.setValue([0.96, 0.78, 0.18, 1]);
                    if (sColProp.canSetExpression) {
                        sColProp.expression = "try { effect(\"Scribble Color\")(1); } catch(e) { value; }";
                    }
                }
                if (sWidProp) {
                    sWidProp.setValue(strokeW);
                    if (sWidProp.canSetExpression) {
                        sWidProp.expression = "try { effect(\"Stroke Width\")(1); } catch(e) { value; }";
                    }
                }
                try { if (sCapProp) sCapProp.setValue(2); } catch (eCap) {}
                try { if (sJoinProp) sJoinProp.setValue(2); } catch (eJoin) {}

                // Add Trim Paths (0% -> 100%) synced to text layer inPoint
                var trimFilter = uVectors.addProperty("ADBE Vector Filter - Trim");
                var trimEnd = trimFilter.property("ADBE Vector Trim End") || trimFilter.property(2);
                if (trimEnd) {
                    var tStart = tLayer.inPoint;
                    var tFinish = Math.min(tLayer.outPoint, tStart + 0.42);
                    trimEnd.setValueAtTime(tStart, 0);
                    trimEnd.setValueAtTime(tFinish, 100);
                    try {
                        var easeIn = new KeyframeEase(0, 82);
                        var easeOut = new KeyframeEase(0, 20);
                        trimEnd.setTemporalEaseAtKey(1, [easeOut], [easeOut]);
                        trimEnd.setTemporalEaseAtKey(2, [easeIn], [easeIn]);
                    } catch (eEase) {}
                }

                // Add subtle Roughen Edges + 10 FPS boil so the scribble feels hand-drawn
                if (uFx) {
                    try {
                        var uRough = uFx.addProperty("ADBE Roughen Edges");
                        if (uRough) {
                            uRough.name = "Brush Grit";
                            try { uRough.property("ADBE Roughen Edges-0003").setValue(4.5); } catch (eU1) {}
                            try { uRough.property("ADBE Roughen Edges-0004").setValue(2.1); } catch (eU2) {}
                            try { uRough.property("ADBE Roughen Edges-0006").setValue(28); } catch (eU3) {}
                            try {
                                var uEvo = uRough.property("ADBE Roughen Edges-0008");
                                if (uEvo && uEvo.canSetExpression) {
                                    uEvo.expression = "var f = Math.floor(time * 10);\n((f * 137.5 + index * 73) % 3600);";
                                }
                            } catch (eU4) {}
                        }
                    } catch (eUR) {}
                }

                createdCount++;
            }

            // ─── 3. CLONE ECHO / BRUTALIST REPEAT ────────────────────
            else if (generatorId === "cloneEchoRepeat") {
                var numClones = 4;
                var prevLayer = tLayer;
                var stepY = Math.max(18, Math.round(rh * 0.42));
                var frameDur = comp.frameDuration || (1 / 24);
                var safeMasterName = tLayer.name.replace(/\\/g, "\\\\").replace(/"/g, "\\\"");

                for (var c = 1; c <= numClones; c++) {
                    var clone = tLayer.duplicate();
                    clone.name = tLayer.name + " [Echo " + c + "]";
                    clone.moveAfter(prevLayer);
                    prevLayer = clone;

                    // Convert clone to Stroke-Only brutalist outline
                    try {
                        var cloneTextProp = clone.property("ADBE Text Properties").property("ADBE Text Document");
                        var cDoc = cloneTextProp.value;
                        cDoc.applyFill = false;
                        cDoc.applyStroke = true;
                        cDoc.strokeColor = textFillRgb;
                        cDoc.strokeWidth = 2.0;
                        cloneTextProp.setValue(cDoc);
                    } catch (eStrokeDoc) {}

                    // Stagger inPoint by 2 frames per echo clone
                    var staggerSec = c * 2 * frameDur;
                    if (tLayer.inPoint + staggerSec < tLayer.outPoint - frameDur) {
                        clone.inPoint = tLayer.inPoint + staggerSec;
                    }

                    // Link Position with time-delayed brutalist vertical stack at 12 FPS
                    try {
                        var delaySec = (c * 2 * frameDur).toFixed(4);
                        var offsetPx = Math.round(c * stepY);
                        clone.transform.position.expression = [
                            "try {",
                            "  var m = thisComp.layer(\"" + safeMasterName + "\");",
                            "  var qTime = Math.floor(time * 12) / 12;",
                            "  var p = m.transform.position.valueAtTime(qTime - " + delaySec + ");",
                            "  (p.length === 3) ? [p[0], p[1] + " + offsetPx + ", p[2]] : [p[0], p[1] + " + offsetPx + "];",
                            "} catch(e) { value; }"
                        ].join("\n");
                    } catch (eClonePos) {}

                    // Stepped brutalist opacity falloff
                    try {
                        var cloneOp = Math.max(18, 82 - (c - 1) * 18);
                        clone.transform.opacity.setValue(cloneOp);
                    } catch (eCloneOp) {}

                    createdCount++;
                }
            }
        }

        app.endUndoGroup();
        undoStarted = false;
        return "OK: Generated " + createdCount + " collage element(s).";
    } catch (eGen) {
        arkaGraphCloseUndoGroup(undoStarted);
        return "ERROR: " + eGen.toString();
    }
}
