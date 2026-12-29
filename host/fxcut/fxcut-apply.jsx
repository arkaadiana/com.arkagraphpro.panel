function arkaGraphApplyFxCut(payloadJSON) {
    var undoStarted = false;
    try {
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) {
            return "ERROR: No active composition found. Please open a composition in After Effects.";
        }

        var payload = {};
        try {
            payload = JSON.parse(payloadJSON);
        } catch (eJson) {
            return "ERROR: Invalid Brush payload JSON.";
        }

        var itemId = payload.id || "streetCrown";
        var itemName = payload.name || itemId;

        var cutoutIds = {
            autoPaperBackplate: true,
            photoCutoutBorder: true,
            maskingTape: true,
            ransomWordHighlight: true,
            cloneEchoRepeat: true,
            tornPhotoCollage: true,
            stampFrameCutout: true
        };
        var transitionIds = {
            flashScalePunch: true,
            zoomBurstCut: true,
            whipSlashCut: true,
            whipVerticalCut: true,
            glitchTearCut: true,
            shakeImpactCut: true,
            lightFlareSweep: true,
            spinSlashCut: true,
            shutterStrobeCut: true,
            chromaticRgbCut: true,
            zineMasterLook: true
        };
        var category = payload.category || (cutoutIds[itemId] ? "cutout" : (transitionIds[itemId] ? "transition" : "doodle"));

        var hexColor = payload.colorHex || "#F5C82E";
        var hexColor2 = payload.color2Hex || "#1E2026";
        var boilFps = (typeof payload.boilFps !== "undefined") ? parseInt(payload.boilFps, 10) : 10;
        var durFrames = (typeof payload.durationFrames !== "undefined") ? parseInt(payload.durationFrames, 10) : 10;
        if (isNaN(durFrames) || durFrames < 2) durFrames = 10;

        var userStrokeW = (typeof payload.strokeWidth === "number" && !isNaN(payload.strokeWidth)) ? payload.strokeWidth : null;
        var userScaleMult = (typeof payload.scalePct === "number" && !isNaN(payload.scalePct)) ? (payload.scalePct / 100) : 1.0;
        var userGritAmt = (typeof payload.gritAmt === "number" && !isNaN(payload.gritAmt)) ? payload.gritAmt : null;
        var userPadPx = (typeof payload.paddingPx === "number" && !isNaN(payload.paddingPx)) ? payload.paddingPx : null;
        var userBorderPx = (typeof payload.borderPx === "number" && !isNaN(payload.borderPx)) ? payload.borderPx : null;
        var userTiltDeg = (typeof payload.tiltDeg === "number" && !isNaN(payload.tiltDeg)) ? payload.tiltDeg : null;
        var userEchoCount = (typeof payload.echoCount === "number" && !isNaN(payload.echoCount)) ? Math.max(1, Math.min(8, Math.round(payload.echoCount))) : 4;
        var userEchoSpacePct = (typeof payload.echoSpacingPct === "number" && !isNaN(payload.echoSpacingPct)) ? (payload.echoSpacingPct / 100) : 0.42;
        var userEchoDelayF = (typeof payload.echoDelayFrames === "number" && !isNaN(payload.echoDelayFrames)) ? Math.max(1, Math.round(payload.echoDelayFrames)) : 2;
        var userPowerMult = (typeof payload.powerPct === "number" && !isNaN(payload.powerPct)) ? (payload.powerPct / 100) : 1.0;
        var userBlurMult = (typeof payload.blurPct === "number" && !isNaN(payload.blurPct)) ? (payload.blurPct / 100) : 1.0;
        var userGrainPct = (typeof payload.grainPct === "number" && !isNaN(payload.grainPct)) ? payload.grainPct : 7.5;
        var userSeed = (typeof payload.seedVal === "number" && !isNaN(payload.seedVal)) ? Math.round(payload.seedVal) : 7;
        var userShadowPct = (typeof payload.shadowPct === "number" && !isNaN(payload.shadowPct)) ? payload.shadowPct : 70;
        var userSpreadPct = (typeof payload.spreadPct === "number" && !isNaN(payload.spreadPct)) ? payload.spreadPct : 65;

        function parseHexRgb(hex) {
            var h = String(hex || "#F5C82E").replace("#", "").replace(/^\s+|\s+$/g, "");
            if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
            if (h.length !== 6) return [0.96, 0.78, 0.18, 1];
            var r = parseInt(h.substring(0, 2), 16) / 255;
            var g = parseInt(h.substring(2, 4), 16) / 255;
            var b = parseInt(h.substring(4, 6), 16) / 255;
            if (isNaN(r) || isNaN(g) || isNaN(b)) return [0.96, 0.78, 0.18, 1];
            return [r, g, b, 1];
        }

        var accentRgba = parseHexRgb(hexColor);
        var accent2Rgba = parseHexRgb(hexColor2);
        var frameDur = comp.frameDuration || (1 / 24);
        var selectedLayers = [];
        if (comp.selectedLayers && comp.selectedLayers.length > 0) {
            for (var s = 0; s < comp.selectedLayers.length; s++) {
                if (!comp.selectedLayers[s].locked) {
                    selectedLayers.push(comp.selectedLayers[s]);
                }
            }
        }

        app.beginUndoGroup("ArkaGraph Brush: " + itemName);
        undoStarted = true;

        // Helper: Add Clean Brush / Torn Cutout Edge Texture (Roughen Edges + Stepped Warp Boil) matching Preview 1:1
        function addBrushGritAndBoil(layer, effectName, borderVal, sharpnessVal, scaleVal, fpsVal, isBrushStroke) {
            var cleanBorder = (typeof borderVal === "number" && !isNaN(borderVal)) ? Math.max(0, borderVal) : (Number(borderVal) || 0);
            if (cleanBorder <= 0) {
                // If grit is 0, completely skip Roughen Edges and Turbulent Displace (0 effects, 100% sharp & straight)
                return;
            }

            var fxParade = layer.property("ADBE Effect Parade");
            if (!fxParade) return;

            try {
                var rEff = fxParade.addProperty("ADBE Roughen Edges");
                if (rEff) {
                    rEff.name = effectName || "Brush Texture";
                    try { rEff.property("ADBE Roughen Edges-0003").setValue(cleanBorder); } catch (e1) {}
                    try { rEff.property(3).setValue(cleanBorder); } catch (e1b) {}
                    try { rEff.property("ADBE Roughen Edges-0004").setValue(sharpnessVal); } catch (e2) {}
                    try { rEff.property(4).setValue(sharpnessVal); } catch (e2b) {}
                    try { rEff.property("ADBE Roughen Edges-0005").setValue(0.85); } catch (e3) {}
                    try { rEff.property("ADBE Roughen Edges-0006").setValue(scaleVal); } catch (e4) {}
                    try { rEff.property(6).setValue(scaleVal); } catch (e4b) {}
                    // Complexity: property 9 or ADBE Roughen Edges-0008
                    try {
                        var compProp = rEff.property("ADBE Roughen Edges-0008") || rEff.property(9);
                        if (compProp) compProp.setValue(2);
                    } catch (eComp) {}
                    // Evolution boil: property 10 or ADBE Roughen Edges-0009
                    if (fpsVal > 0) {
                        try {
                            var evo = rEff.property("ADBE Roughen Edges-0009") || rEff.property(10);
                            if (evo && evo.canSetExpression) {
                                evo.expression = "var f = Math.floor(time * " + fpsVal + ");\n((f * 137.5 + index * 73) % 3600);";
                            }
                        } catch (e5) {}
                    }
                }
            } catch (eRough) {}

            // Apply stepped Turbulent Displace boil ONLY when Boil FPS > 0 AND cleanBorder > 0
            if (fpsVal > 0 && cleanBorder > 0) {
                try {
                    var tDisp = fxParade.addProperty("ADBE Turbulent Displace");
                    if (tDisp) {
                        tDisp.name = isBrushStroke ? "Brush Line Boil" : "Torn Paper Boil";
                        var dispAmt = isBrushStroke
                            ? Math.min(3.5, Math.max(0.6, cleanBorder * 0.65))
                            : Math.min(6.0, Math.max(1.2, cleanBorder * 0.40));
                        try { tDisp.property("ADBE Turbulent Displace-0002").setValue(dispAmt); } catch (eT1) {}
                        try { tDisp.property(2).setValue(dispAmt); } catch (eT1b) {}
                        try { tDisp.property("ADBE Turbulent Displace-0003").setValue(isBrushStroke ? 20 : 28); } catch (eT2) {}
                        try { tDisp.property(3).setValue(isBrushStroke ? 20 : 28); } catch (eT2b) {}
                        try {
                            var tPin = tDisp.property("ADBE Turbulent Displace-0009") || tDisp.property(9);
                            if (tPin) tPin.setValue(4); // 4 = Pin All Edges
                        } catch (eTPin) {}
                        try {
                            var tEvo = tDisp.property("ADBE Turbulent Displace-0006") || tDisp.property(6);
                            if (tEvo && tEvo.canSetExpression) {
                                tEvo.expression = "var f = Math.floor(time * " + fpsVal + ");\n((f * 165 + index * 91) % 3600);";
                            }
                        } catch (eT3) {}
                    }
                } catch (eTD) {}
            }
        }

        // Helper: Add Trim Paths draw-on animation
        function addTrimPathsDrawOn(vectorsGroup, startTime, drawDur, trimMultipleShapes) {
            try {
                var trim = vectorsGroup.addProperty("ADBE Vector Filter - Trim");
                var trimEnd = trim.property("ADBE Vector Trim End") || trim.property(2);
                var trimType = trim.property("ADBE Vector Trim Type") || trim.property(4);
                if (trimType && trimMultipleShapes) {
                    try { trimType.setValue(trimMultipleShapes); } catch (eTT) {}
                }
                if (trimEnd) {
                    trimEnd.setValueAtTime(startTime, 0);
                    trimEnd.setValueAtTime(startTime + drawDur, 100);
                    try {
                        var easeIn = new KeyframeEase(0, 82);
                        var easeOut = new KeyframeEase(0, 18);
                        trimEnd.setTemporalEaseAtKey(1, [easeOut], [easeOut]);
                        trimEnd.setTemporalEaseAtKey(2, [easeIn], [easeIn]);
                    } catch (eE) {}
                }
            } catch (eTrim) {}
        }

        // Helper: Setup parented zero-offset shape layer
        function createParentedShapeLayer(targetLayer, cleanBadgeName, placeBehind) {
            var sh = comp.layers.addShape();
            sh.name = targetLayer
                ? ("AG " + cleanBadgeName + " — " + targetLayer.name)
                : ("AG " + cleanBadgeName);
            sh.label = placeBehind ? 10 : 14;
            if (targetLayer) {
                sh.inPoint = targetLayer.inPoint;
                sh.outPoint = targetLayer.outPoint;
                if (placeBehind) {
                    sh.moveAfter(targetLayer);
                } else {
                    sh.moveBefore(targetLayer);
                }
                sh.parent = targetLayer;
                sh.transform.position.setValue([0, 0]);
                sh.transform.scale.setValue([100, 100]);
                sh.transform.rotation.setValue(0);
                sh.transform.anchorPoint.setValue([0, 0]);
            } else {
                sh.inPoint = comp.time;
                sh.outPoint = comp.duration;
                sh.transform.position.setValue([comp.width / 2, comp.height / 2]);
                sh.transform.anchorPoint.setValue([0, 0]);
            }
            return sh;
        }

        // Helper: Get settled sourceRect of a layer
        function getSettledRect(targetLayer) {
            if (!targetLayer) {
                return { left: -140, top: -45, width: 280, height: 90 };
            }
            var sampleT = Math.min(targetLayer.outPoint - 0.05, targetLayer.inPoint + 1.0);
            if (sampleT < targetLayer.inPoint) sampleT = targetLayer.inPoint;
            try {
                var r = targetLayer.sourceRectAtTime(sampleT, false);
                if (r && r.width > 2 && r.height > 2) {
                    return r;
                }
            } catch (eR) {}
            var w = targetLayer.width || 300;
            var h = targetLayer.height || 120;
            return { left: 0, top: 0, width: w, height: h };
        }

        // Helper: Add a single open/closed path to a vector group
        function addSubPath(vectorsGroup, pathName, vertices, inTangents, outTangents, closed) {
            var pathGrp = vectorsGroup.addProperty("ADBE Vector Shape - Group");
            if (pathName) pathGrp.name = pathName;
            var pathProp = pathGrp.property("ADBE Vector Shape") || pathGrp.property(2);
            var shp = new Shape();
            shp.closed = Boolean(closed);
            shp.vertices = vertices;
            if (inTangents && inTangents.length === vertices.length) {
                shp.inTangents = inTangents;
            }
            if (outTangents && outTangents.length === vertices.length) {
                shp.outTangents = outTangents;
            }
            if (pathProp) pathProp.setValue(shp);
            return pathProp;
        }

        // Helper: Generate realistic jagged torn-paper polygon points with sharp fractures & authentic diagonal ripped corners
        function generateAuthenticTornPoints(w, h, margin, seed, tearGrit, numTornCorners, cIdx) {
            var prng = (function(s) {
                var v = Math.abs(s || 1) % 2147483647;
                if (v === 0) v = 1;
                return function() {
                    v = (v * 16807) % 2147483647;
                    return (v - 1) / 2147483646;
                };
            })(seed);

            var hw = (w / 2) + margin;
            var hh = (h / 2) + margin;
            var maxJitter = (tearGrit <= 0) ? 0 : Math.max(3, Math.min(22, tearGrit * 0.72));

            var verts = [];
            var stepsX = 16;
            var stepsY = 12;

            // Top edge: Left to Right (-hw, -hh) -> (+hw, -hh)
            for (var i = 0; i <= stepsX; i++) {
                var t = i / stepsX;
                var x = -hw + t * (hw * 2);
                var jit = (prng() - 0.5) * maxJitter;
                if (maxJitter > 0 && i > 2 && i < stepsX - 2 && prng() < 0.30) {
                    jit += (prng() > 0.5 ? 1 : -1) * (maxJitter * (0.75 + prng() * 0.65));
                }
                verts.push([x, -hh + jit]);
            }

            // Right edge: Top to Bottom (+hw, -hh) -> (+hw, +hh)
            for (var j = 1; j <= stepsY; j++) {
                var t = j / stepsY;
                var y = -hh + t * (hh * 2);
                var jit = (prng() - 0.5) * maxJitter;
                if (maxJitter > 0 && j > 2 && j < stepsY - 2 && prng() < 0.30) {
                    jit += (prng() > 0.5 ? -1 : 1) * (maxJitter * (0.75 + prng() * 0.65));
                }
                verts.push([hw + jit, y]);
            }

            // Bottom edge: Right to Left (+hw, +hh) -> (-hw, +hh)
            for (var k = stepsX - 1; k >= 0; k--) {
                var t = k / stepsX;
                var x = -hw + t * (hw * 2);
                var jit = (prng() - 0.5) * maxJitter;
                if (maxJitter > 0 && k > 2 && k < stepsX - 2 && prng() < 0.30) {
                    jit += (prng() > 0.5 ? -1 : 1) * (maxJitter * (0.75 + prng() * 0.65));
                }
                verts.push([x, hh + jit]);
            }

            // Left edge: Bottom to Top (-hw, +hh) -> (-hw, -hh)
            for (var l = stepsY - 1; l >= 1; l--) {
                var t = l / stepsY;
                var y = -hh + t * (hh * 2);
                var jit = (prng() - 0.5) * maxJitter;
                if (maxJitter > 0 && l > 2 && l < stepsY - 2 && prng() < 0.30) {
                    jit += (prng() > 0.5 ? 1 : -1) * (maxJitter * (0.75 + prng() * 0.65));
                }
                verts.push([-hw + jit, y]);
            }

            // Corner Rips: Rips off corners diagonally with authentic jagged fracture
            // "semakin banyak media layer yg di select makin banyak robekannya"
            if (tearGrit > 0) {
                var layerIdx = (typeof cIdx === "number") ? cIdx : 0;
                var cornersToTear = Math.max(1, Math.min(3, (numTornCorners !== undefined && numTornCorners > 0) ? numTornCorners : 1 + (layerIdx % 2)));
                var cornerOrder = [(layerIdx * 2 + 1) % 4, (layerIdx * 2) % 4, (layerIdx + 3) % 4];

                for (var ci = 0; ci < cornersToTear; ci++) {
                    var whichCorner = cornerOrder[ci];
                    var ripW = Math.max(22, Math.min(68, w * (0.16 + prng() * 0.12)));
                    var ripH = Math.max(22, Math.min(68, h * (0.16 + prng() * 0.12)));

                    if (whichCorner === 1) { // Top-Right corner rip
                        verts[stepsX - 2] = [hw - ripW * 1.15, -hh + ripH * 0.15];
                        verts[stepsX - 1] = [hw - ripW * 0.85, -hh + ripH * 0.35 + (prng() - 0.5) * 5];
                        verts[stepsX]     = [hw - ripW * 0.45, -hh + ripH * 0.70 + (prng() - 0.5) * 5];
                        if (verts.length > stepsX + 1) {
                            verts[stepsX + 1] = [hw - ripW * 0.15, -hh + ripH * 1.10];
                        }
                    } else if (whichCorner === 0) { // Top-Left corner rip
                        verts[0] = [-hw + ripW * 1.10, -hh + ripH * 0.15];
                        verts[1] = [-hw + ripW * 0.70, -hh + ripH * 0.45 + (prng() - 0.5) * 5];
                        if (verts.length > 2) {
                            verts[2] = [-hw + ripW * 0.35, -hh + ripH * 0.85 + (prng() - 0.5) * 5];
                        }
                        var lastIdx = verts.length - 1;
                        verts[lastIdx] = [-hw + ripW * 0.10, -hh + ripH * 1.15];
                    } else if (whichCorner === 2) { // Bottom-Right corner rip
                        var brIdx = stepsX + stepsY;
                        if (brIdx < verts.length - 2) {
                            verts[brIdx - 1] = [hw - ripW * 0.15, hh - ripH * 1.10];
                            verts[brIdx]     = [hw - ripW * 0.55, hh - ripH * 0.65 + (prng() - 0.5) * 5];
                            verts[brIdx + 1] = [hw - ripW * 1.15, hh - ripH * 0.15];
                        }
                    } else if (whichCorner === 3) { // Bottom-Left corner rip
                        var blIdx = stepsX * 2 + stepsY;
                        if (blIdx < verts.length - 2) {
                            verts[blIdx - 1] = [-hw + ripW * 1.15, hh - ripH * 0.15];
                            verts[blIdx]     = [-hw + ripW * 0.60, hh - ripH * 0.60 + (prng() - 0.5) * 5];
                            verts[blIdx + 1] = [-hw + ripW * 0.15, hh - ripH * 1.15];
                        }
                    }
                }
            }

            return verts;
        }

        // Backward compatibility wrapper
        function generateTornRectPoints(w, h, margin, seed, tearGrit) {
            return generateAuthenticTornPoints(w, h, margin, seed, tearGrit, 2, 0);
        }

        // Helper: Clean Single-Core Brush Stroke (No Double Halo!) with optional Taper, Dashes & Custom Color Control Name
        function addCleanBrushStroke(shapeLayer, vectorsGroup, defaultRgba, defaultWidth, taperOpts, dashOpts, customColName, widthMult) {
            var colName = customColName || "Brush Color";
            var wMult = (typeof widthMult === "number" && !isNaN(widthMult)) ? widthMult : 1.0;
            var fx = shapeLayer.property("ADBE Effect Parade");
            if (fx) {
                var hasCol = false;
                var hasSize = false;
                for (var c = 1; c <= fx.numProperties; c++) {
                    if (fx.property(c).name === colName) hasCol = true;
                    if (fx.property(c).name === "Brush Size") hasSize = true;
                }
                if (!hasCol) {
                    var colCtrl = fx.addProperty("ADBE Color Control");
                    colCtrl.name = colName;
                    colCtrl.property(1).setValue(defaultRgba);
                }
                if (!hasSize) {
                    var widCtrl = fx.addProperty("ADBE Slider Control");
                    widCtrl.name = "Brush Size";
                    widCtrl.property(1).setValue(defaultWidth);
                }
            }

            var st = vectorsGroup.addProperty("ADBE Vector Graphic - Stroke");
            st.name = "Brush Stroke";
            var sCol = st.property("ADBE Vector Stroke Color") || st.property(3);
            var sWid = st.property("ADBE Vector Stroke Width") || st.property(4);
            var sCap = st.property("ADBE Vector Stroke Line Cap") || st.property(6);
            var sJoin = st.property("ADBE Vector Stroke Line Join") || st.property(7);

            if (sCol) {
                sCol.setValue(defaultRgba);
                if (sCol.canSetExpression) sCol.expression = "try { effect(\"" + colName + "\")(1); } catch(e) { value; }";
            }
            if (sWid) {
                sWid.setValue(defaultWidth * wMult);
                if (sWid.canSetExpression) {
                    sWid.expression = (wMult !== 1.0)
                        ? ("try { effect(\"Brush Size\")(1) * " + wMult.toFixed(2) + "; } catch(e) { value; }")
                        : "try { effect(\"Brush Size\")(1); } catch(e) { value; }";
                }
            }
            try { if (sCap) sCap.setValue(2); } catch (eC) {}  // Round Cap
            try { if (sJoin) sJoin.setValue(2); } catch (eJ) {} // Round Join

            // Optional Brush Taper (only when taperOpts is passed)
            if (taperOpts) {
                try {
                    var taper = st.property("ADBE Vector Stroke Taper");
                    if (taper) {
                        var stLen = taper.property("ADBE Vector Taper Start Length") || taper.property(2);
                        var endLen = taper.property("ADBE Vector Taper End Length") || taper.property(3);
                        var stWid = taper.property("ADBE Vector Taper Start Width") || taper.property(6);
                        var endWid = taper.property("ADBE Vector Taper End Width") || taper.property(7);
                        if (stLen && typeof taperOpts.startLen === "number") stLen.setValue(taperOpts.startLen);
                        if (endLen && typeof taperOpts.endLen === "number") endLen.setValue(taperOpts.endLen);
                        if (stWid && typeof taperOpts.startWid === "number") stWid.setValue(taperOpts.startWid);
                        if (endWid && typeof taperOpts.endWid === "number") endWid.setValue(taperOpts.endWid);
                    }
                } catch (eTap) {}
            }

            // Optional Dashed Line (for Connecting Signal Line matching preview)
            if (dashOpts) {
                try {
                    var dashes = st.property("ADBE Vector Stroke Dashes");
                    if (dashes) {
                        var dashProp = dashes.addProperty("ADBE Vector Stroke Dash 1");
                        if (dashProp) dashProp.setValue(dashOpts.dash || 16);
                        var gapProp = dashes.addProperty("ADBE Vector Stroke Gap 1");
                        if (gapProp) gapProp.setValue(dashOpts.gap || 12);
                    }
                } catch (eDash) {}
            }

            return st;
        }

        // ═══════════════════════════════════════════════════════════════
        // SUB-TAB 1: BRUSH DOODLE & LINES
        // ═══════════════════════════════════════════════════════════════
        if (category === "doodle") {

            // 1. DYNAMIC CONNECTING LINE (Matches Preview 1:1: Dashed Arch + 2 Endpoint Dots!)
            if (itemId === "connectingLines") {
                var connLayer = comp.layers.addShape();
                connLayer.name = "AG Brush — Connecting Line";
                connLayer.label = 14;
                connLayer.transform.position.setValue([0, 0]);
                connLayer.transform.anchorPoint.setValue([0, 0]);
                connLayer.transform.scale.setValue([100, 100]);

                var cContents = connLayer.property("ADBE Root Vectors Group");
                var cGrp = cContents.addProperty("ADBE Vector Group");
                cGrp.name = "Signal Dashed Arch";
                var cVecs = cGrp.property("ADBE Vectors Group");
                var cPathGrp = cVecs.addProperty("ADBE Vector Shape - Group");
                var cPathProp = cPathGrp.property("ADBE Vector Shape") || cPathGrp.property(2);

                // Symmetric horizontal default points (just like LAYER A •---• LAYER B in preview)
                var p1 = [comp.width * 0.34, comp.height * 0.50];
                var p2 = [comp.width * 0.66, comp.height * 0.50];
                var p1ExprStr = "fromComp(effect(\"Start Point\")(1))";
                var p2ExprStr = "fromComp(effect(\"End Point\")(1))";

                if (selectedLayers.length >= 2) {
                    var L1 = selectedLayers[0];
                    var L2 = selectedLayers[1];
                    connLayer.inPoint = Math.min(L1.inPoint, L2.inPoint);
                    connLayer.outPoint = Math.max(L1.outPoint, L2.outPoint);
                    connLayer.moveBefore(L1.index < L2.index ? L1 : L2);

                    try {
                        var pos1 = L1.transform.position.valueAtTime(comp.time, false);
                        var pos2 = L2.transform.position.valueAtTime(comp.time, false);
                        p1 = [pos1[0], pos1[1]];
                        p2 = [pos2[0], pos2[1]];
                    } catch (eP) {}

                    var n1 = L1.name.replace(/\\/g, "\\\\").replace(/"/g, "\\\"");
                    var n2 = L2.name.replace(/\\/g, "\\\\").replace(/"/g, "\\\"");
                    p1ExprStr = "fromComp(thisComp.layer(\"" + n1 + "\").toComp(thisComp.layer(\"" + n1 + "\").anchorPoint))";
                    p2ExprStr = "fromComp(thisComp.layer(\"" + n2 + "\").toComp(thisComp.layer(\"" + n2 + "\").anchorPoint))";
                } else {
                    connLayer.inPoint = comp.time;
                    connLayer.outPoint = comp.duration;
                    var fxC = connLayer.property("ADBE Effect Parade");
                    if (fxC) {
                        var ptA = fxC.addProperty("ADBE Point Control");
                        ptA.name = "Start Point";
                        ptA.property(1).setValue(p1);
                        var ptB = fxC.addProperty("ADBE Point Control");
                        ptB.name = "End Point";
                        ptB.property(1).setValue(p2);
                    }
                }

                var initArch = new Shape();
                initArch.closed = false;
                var spanDx = (p2[0] - p1[0]);
                var archLift = Math.max(36, Math.min(110, Math.abs(spanDx) * 0.16));
                var midInit = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2 - archLift];
                initArch.vertices = [p1, midInit, p2];
                initArch.inTangents = [[0, 0], [-spanDx * 0.22, 0], [0, 0]];
                initArch.outTangents = [[0, 0], [spanDx * 0.22, 0], [0, 0]];
                if (cPathProp) {
                    cPathProp.setValue(initArch);
                    if (cPathProp.canSetExpression) {
                        cPathProp.expression = [
                            "try {",
                            "  var p1 = " + p1ExprStr + ";",
                            "  var p2 = " + p2ExprStr + ";",
                            "  var dx = (p2[0] - p1[0]);",
                            "  var lift = Math.max(36, Math.min(110, Math.abs(dx) * 0.16));",
                            "  var mid = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2 - lift];",
                            "  createPath([p1, mid, p2], [[0,0], [-dx * 0.22, 0], [0,0]], [[0,0], [dx * 0.22, 0], [0,0]], false);",
                            "} catch(e) { value; }"
                        ].join("\n");
                    }
                }

                // Dashed stroke (NO taper so neither end gets pinched off!)
                var rawConnW = (userStrokeW !== null) ? userStrokeW : 6;
                var connStrokeW = Math.max(1.5, Number((rawConnW * userScaleMult).toFixed(2)));
                var dotDiameter = Math.max(8, Math.round(rawConnW * 3 * userScaleMult));
                addCleanBrushStroke(connLayer, cVecs, accentRgba, connStrokeW, null, { dash: Math.round(16 * userScaleMult), gap: Math.round(14 * userScaleMult) }, "Line Color", 1.0);
                addTrimPathsDrawOn(cVecs, connLayer.inPoint, Math.max(0.25, durFrames * frameDur), 1);

                // Endpoint Dots Color Control (Element 2)
                var fxDots = connLayer.property("ADBE Effect Parade");
                if (fxDots) {
                    var dotColCtrl = fxDots.addProperty("ADBE Color Control");
                    dotColCtrl.name = "Dot Color";
                    dotColCtrl.property(1).setValue(accent2Rgba);
                }

                // Endpoint Dots Group (Start Dot & End Dot matching Preview!)
                var dotsGrp = cContents.addProperty("ADBE Vector Group");
                dotsGrp.name = "Signal Endpoint Dots";
                var dotsVecs = dotsGrp.property("ADBE Vectors Group");

                var dot1 = dotsVecs.addProperty("ADBE Vector Shape - Ellipse");
                dot1.name = "Start Dot";
                var dot1Sz = dot1.property("ADBE Vector Ellipse Size") || dot1.property(2);
                var dot1Pos = dot1.property("ADBE Vector Ellipse Position") || dot1.property(3);
                if (dot1Sz) dot1Sz.setValue([dotDiameter, dotDiameter]);
                if (dot1Pos) {
                    dot1Pos.setValue(p1);
                    if (dot1Pos.canSetExpression) dot1Pos.expression = "try { " + p1ExprStr + "; } catch(e) { value; }";
                }

                var dot2 = dotsVecs.addProperty("ADBE Vector Shape - Ellipse");
                dot2.name = "End Dot";
                var dot2Sz = dot2.property("ADBE Vector Ellipse Size") || dot2.property(2);
                var dot2Pos = dot2.property("ADBE Vector Ellipse Position") || dot2.property(3);
                if (dot2Sz) dot2Sz.setValue([dotDiameter, dotDiameter]);
                if (dot2Pos) {
                    dot2Pos.setValue(p2);
                    if (dot2Pos.canSetExpression) dot2Pos.expression = "try { " + p2ExprStr + "; } catch(e) { value; }";
                }

                var dotFill = dotsVecs.addProperty("ADBE Vector Graphic - Fill");
                var dotFillCol = dotFill.property("ADBE Vector Fill Color") || dotFill.property(4);
                if (dotFillCol) {
                    dotFillCol.setValue(accent2Rgba);
                    if (dotFillCol.canSetExpression) dotFillCol.expression = "try { effect(\"Dot Color\")(1); } catch(e) { value; }";
                }

                var connGrit = ((userGritAmt !== null) ? userGritAmt : 3.0) * Math.min(1.25, Math.max(0.55, userScaleMult));
                addBrushGritAndBoil(connLayer, "Brush Texture", connGrit, 2.0, 24, boilFps, true);

                app.endUndoGroup();
                undoStarted = false;
                return "OK: Brush Connecting Line created.";
            }

            // Other Brush Doodles (Crown, Arrow, Emphasis Rays, Cross/Plus, Scribble Underline)
            var targets = selectedLayers.length > 0 ? selectedLayers : [null];
            var drawDurSec = Math.max(0.2, durFrames * frameDur);

            var cleanBadgeMap = {
                streetCrown: "Brush Crown",
                scribbleArrow: "Brush Arrow",
                emphasisRays: "Brush Burst Rays",
                crossPlusMarks: "Brush X & Plus",
                scribbleUnderlineDraw: "Brush Underline"
            };
            var badgeTitle = cleanBadgeMap[itemId] || ("Brush " + itemName);

            for (var dIdx = 0; dIdx < targets.length; dIdx++) {
                var tLayer = targets[dIdx];
                var r = getSettledRect(tLayer);
                var rl = r.left;
                var rt = r.top;
                var rw = r.width;
                var rh = r.height;
                var rawStrokeW = (userStrokeW !== null) ? userStrokeW : Math.max(6, Math.min(16, Math.round(rh * 0.085)));
                // Scale strokeW proportionally with userScaleMult so BRUSH SCALE in AE matches SVG transform:scale() 1:1!
                var strokeW = Math.max(1.5, Number((rawStrokeW * userScaleMult).toFixed(2)));

                var dLayer = createParentedShapeLayer(tLayer, badgeTitle, false);
                var dContents = dLayer.property("ADBE Root Vectors Group");
                var dGrp = dContents.addProperty("ADBE Vector Group");
                dGrp.name = badgeTitle;
                var dVecs = dGrp.property("ADBE Vectors Group");

                // 2. STREET CROWN (Exact 1:1 Match with Preview: 3-Peak Crown + Base Lines using Crown Color & Base Color!)
                if (itemId === "streetCrown") {
                    var cw = Math.max(120, Math.min(240, rw * 0.54)) * userScaleMult;
                    var s = cw / 78; // SVG viewBox is 78 x 44
                    var cx = rl + rw * 0.50;
                    var baseY = rt - Math.max(14, rh * 0.16);

                    // Crown Path: M13 30 L7 8 L27 22 L39 3 L51 22 L71 8 L65 30 Z
                    var crownVerts = [
                        [cx - 26 * s, baseY],          // P0: (13, 30) - Left base
                        [cx - 32 * s, baseY - 22 * s], // P1: (7, 8)   - Left peak
                        [cx - 12 * s, baseY - 8 * s],  // P2: (27, 22) - Left valley
                        [cx,          baseY - 27 * s], // P3: (39, 3)  - Center peak
                        [cx + 12 * s, baseY - 8 * s],  // P4: (51, 22) - Right valley
                        [cx + 32 * s, baseY - 22 * s], // P5: (71, 8)  - Right peak
                        [cx + 26 * s, baseY]           // P6: (65, 30) - Right base
                    ];
                    addSubPath(dVecs, "Street Crown Path", crownVerts, null, null, true);

                    // Base Line 1: M12 35 Q 39 33, 66 35
                    var b1Verts = [
                        [cx - 27 * s, baseY + 5 * s],
                        [cx,          baseY + 3 * s],
                        [cx + 27 * s, baseY + 5 * s]
                    ];
                    var b1In = [[0, 0], [-13.5 * s, 0], [0, 0]];
                    var b1Out = [[0, 0], [13.5 * s, 0], [0, 0]];
                    addSubPath(dVecs, "Crown Base Line 1", b1Verts, b1In, b1Out, false);
                    addCleanBrushStroke(dLayer, dVecs, accentRgba, strokeW, null, null, "Crown Color", 1.0);
                    addTrimPathsDrawOn(dVecs, dLayer.inPoint, drawDurSec, 1);

                    // Element 2: Secondary Base Accent Line (Base Color = accent2Rgba)
                    // Base Line 2: M16 40 Q 39 42, 62 39
                    var baseGrp = dContents.addProperty("ADBE Vector Group");
                    baseGrp.name = "Crown Base Accent";
                    var baseVecs = baseGrp.property("ADBE Vectors Group");
                    var b2Verts = [
                        [cx - 23 * s, baseY + 10 * s],
                        [cx,          baseY + 12 * s],
                        [cx + 23 * s, baseY + 9 * s]
                    ];
                    var b2In = [[0, 0], [-11.5 * s, 0], [0, 0]];
                    var b2Out = [[0, 0], [11.5 * s, 0], [0, 0]];
                    addSubPath(baseVecs, "Crown Base Line 2", b2Verts, b2In, b2Out, false);
                    addCleanBrushStroke(dLayer, baseVecs, accent2Rgba, strokeW, { startLen: 25, endLen: 25, startWid: 40, endWid: 40 }, null, "Base Color", 0.85);
                    addTrimPathsDrawOn(baseVecs, dLayer.inPoint, drawDurSec, 1);
                }

                // 3. SCRIBBLE ARROW (Exact 1:1 Match with Preview: Curved Shaft + V-Head)
                else if (itemId === "scribbleArrow") {
                    var aw = Math.max(90, Math.min(220, rw * 0.48)) * userScaleMult;
                    var s = aw / 86; // SVG viewBox is 86 x 44
                    var axTip = rl - Math.max(12, rw * 0.04);
                    var ayTip = rt + rh * 0.50;

                    // Element 1: Swooping Curved Shaft (Shaft Color = accentRgba)
                    // Preview SVG: d="M6 8 Q 38 38, 76 22"
                    var shaftP0 = [axTip - 72 * s, ayTip - 14 * s];
                    var shaftP2 = [axTip - 2 * s, ayTip];
                    var shaftVerts = [shaftP0, shaftP2];
                    var shaftOut = [
                        [21.33 * s, 20 * s],
                        [0, 0]
                    ];
                    var shaftIn = [
                        [0, 0],
                        [-25.33 * s, 10.67 * s]
                    ];
                    addSubPath(dVecs, "Arrow Shaft", shaftVerts, shaftIn, shaftOut, false);
                    addCleanBrushStroke(dLayer, dVecs, accentRgba, strokeW, { startLen: 30, endLen: 12, startWid: 35, endWid: 80 }, null, "Shaft Color", 1.0);
                    addTrimPathsDrawOn(dVecs, dLayer.inPoint, drawDurSec * 0.75, 1);

                    // Element 2: V-Arrowhead Wings (Head Color = accent2Rgba)
                    // Preview SVG: d="M60 12 L78 22 L62 33"
                    var headGrp = dContents.addProperty("ADBE Vector Group");
                    headGrp.name = "Arrow Head";
                    var headVecs = headGrp.property("ADBE Vectors Group");
                    var headVerts = [
                        [axTip - 18 * s, ayTip - 10 * s],
                        [axTip,          ayTip],
                        [axTip - 16 * s, ayTip + 11 * s]
                    ];
                    addSubPath(headVecs, "Arrow Head Wings", headVerts, null, null, false);
                    addCleanBrushStroke(dLayer, headVecs, accent2Rgba, strokeW, null, null, "Head Color", 1.0);
                    addTrimPathsDrawOn(headVecs, dLayer.inPoint + drawDurSec * 0.35, drawDurSec * 0.65, 1);
                }

                // 4. EMPHASIS BURST RAYS (Exact 1:1 Match with Preview: Outer Rays 1 & 3 [Main Rays] + Center Ray 2 [Center Ray])
                else if (itemId === "emphasisRays") {
                    var rayLen = Math.max(36, Math.min(90, rh * 0.65)) * userScaleMult;
                    var s = rayLen / 36;
                    var bx = rl + rw + Math.max(8, rh * 0.10);
                    var by = rt - 4 * s;

                    // Element 1: Outer Rays 1 & 3 (Main Rays = accentRgba)
                    // Ray 1: M4 26 L12 4
                    addSubPath(
                        dVecs,
                        "Burst Ray 1",
                        [[bx + 4 * s, by + 26 * s], [bx + 12 * s, by + 4 * s]],
                        null,
                        null,
                        false
                    );
                    // Ray 3: M12 34 L34 26
                    addSubPath(
                        dVecs,
                        "Burst Ray 3",
                        [[bx + 12 * s, by + 34 * s], [bx + 34 * s, by + 26 * s]],
                        null,
                        null,
                        false
                    );
                    addCleanBrushStroke(dLayer, dVecs, accentRgba, strokeW, { startLen: 15, endLen: 65, startWid: 60, endWid: 20 }, null, "Main Rays", 1.0);
                    addTrimPathsDrawOn(dVecs, dLayer.inPoint, drawDurSec, 1);

                    // Element 2: Center Ray 2 (Center Ray = accent2Rgba)
                    // Ray 2: M10 30 L28 12
                    var cRayGrp = dContents.addProperty("ADBE Vector Group");
                    cRayGrp.name = "Center Burst Ray";
                    var cRayVecs = cRayGrp.property("ADBE Vectors Group");
                    addSubPath(
                        cRayVecs,
                        "Burst Ray 2",
                        [[bx + 10 * s, by + 30 * s], [bx + 28 * s, by + 12 * s]],
                        null,
                        null,
                        false
                    );
                    addCleanBrushStroke(dLayer, cRayVecs, accent2Rgba, strokeW, { startLen: 15, endLen: 65, startWid: 60, endWid: 20 }, null, "Center Ray", 1.0);
                    addTrimPathsDrawOn(cRayVecs, dLayer.inPoint, drawDurSec, 1);
                }

                // 5. CROSS & PLUS MARKS (Exact 1:1 Match with Preview: Tilted ✕ on Left [X Color], Tilted ＋ on Right [Plus Color])
                else if (itemId === "crossPlusMarks") {
                    var ms = Math.max(16, Math.min(40, rh * 0.28)) * userScaleMult;
                    var mx1 = rl - ms * 1.8;
                    var my1 = rt + rh * 0.35;
                    var mx2 = rl + rw + ms * 1.8;
                    var my2 = rt + rh * 0.65;

                    // Left ✕ Group (tilted -12 deg like preview, uses X Color = Element 1)
                    var xGrp = dContents.addProperty("ADBE Vector Group");
                    xGrp.name = "Left Cross (X)";
                    var xVecs = xGrp.property("ADBE Vectors Group");
                    addSubPath(xVecs, "X Stroke 1", [[-ms, -ms], [ms, ms]], null, null, false);
                    addSubPath(xVecs, "X Stroke 2", [[ms, -ms], [-ms, ms]], null, null, false);
                    addCleanBrushStroke(dLayer, xVecs, accentRgba, strokeW, { startLen: 25, endLen: 25, startWid: 45, endWid: 45 }, null, "X Color", 1.0);
                    var xXform = xGrp.property("ADBE Vector Transform Group");
                    if (xXform) {
                        try { xXform.property("ADBE Vector Position").setValue([mx1, my1]); } catch (eXP) {}
                        try { xXform.property("ADBE Vector Rotation").setValue(-12); } catch (eXR) {}
                    }

                    // Right ＋ Group (tilted +8 deg like preview, uses Plus Color = Element 2)
                    var pGrp = dContents.addProperty("ADBE Vector Group");
                    pGrp.name = "Right Plus (+)";
                    var pVecs = pGrp.property("ADBE Vectors Group");
                    addSubPath(pVecs, "Plus Horiz", [[-ms * 1.1, 0], [ms * 1.1, 0]], null, null, false);
                    addSubPath(pVecs, "Plus Vert", [[0, -ms * 1.1], [0, ms * 1.1]], null, null, false);
                    addCleanBrushStroke(dLayer, pVecs, accent2Rgba, strokeW, { startLen: 25, endLen: 25, startWid: 45, endWid: 45 }, null, "Plus Color", 1.0);
                    var pXform = pGrp.property("ADBE Vector Transform Group");
                    if (pXform) {
                        try { pXform.property("ADBE Vector Position").setValue([mx2, my2]); } catch (ePP) {}
                        try { pXform.property("ADBE Vector Rotation").setValue(8); } catch (ePR) {}
                    }

                    // Remove empty initial dGrp since we used xGrp & pGrp
                    try { dGrp.remove(); } catch (eRem) {}
                    addTrimPathsDrawOn(dContents, dLayer.inPoint, drawDurSec, 2);
                }

                else if (itemId === "haloCircle") {
                    var hCx = rl + rw * 0.5;
                    var hCy = rt + rh * 0.5;
                    var rx = Math.max(48, rw * 0.62) * userScaleMult;
                    var ry = Math.max(26, rh * 0.68) * userScaleMult;
                    var kx = rx * 0.552;
                    var ky = ry * 0.552;
                    var hVerts = [
                        [hCx, hCy - ry],
                        [hCx + rx, hCy],
                        [hCx, hCy + ry],
                        [hCx - rx, hCy]
                    ];
                    var hIn = [
                        [-kx, 0],
                        [0, -ky],
                        [kx, 0],
                        [0, ky]
                    ];
                    var hOut = [
                        [kx, 0],
                        [0, ky],
                        [-kx, 0],
                        [0, -ky]
                    ];
                    addSubPath(dVecs, "Halo Outer Loop", hVerts, hIn, hOut, true);
                    addCleanBrushStroke(dLayer, dVecs, accentRgba, strokeW, { startLen: 18, endLen: 35, startWid: 45, endWid: 25 }, null, "Primary Color", 1.0);
                    addTrimPathsDrawOn(dVecs, dLayer.inPoint, drawDurSec, 1);

                    var h2Grp = dContents.addProperty("ADBE Vector Group");
                    h2Grp.name = "Halo Accent Arc";
                    var h2Vecs = h2Grp.property("ADBE Vectors Group");
                    var rx2 = rx * 0.92;
                    var ry2 = ry * 0.88;
                    var kx2 = rx2 * 0.552;
                    var ky2 = ry2 * 0.552;
                    var h2Verts = [
                        [hCx - rx2 * 0.15, hCy - ry2],
                        [hCx + rx2, hCy + ry2 * 0.12],
                        [hCx + rx2 * 0.1, hCy + ry2]
                    ];
                    var h2In = [[0, 0], [0, -ky2], [kx2, 0]];
                    var h2Out = [[kx2, 0], [0, ky2], [0, 0]];
                    addSubPath(h2Vecs, "Halo Inner Arc", h2Verts, h2In, h2Out, false);
                    addCleanBrushStroke(dLayer, h2Vecs, accent2Rgba, strokeW * 0.8, { startLen: 15, endLen: 40, startWid: 35, endWid: 20 }, null, "Accent Color", 0.85);
                    addTrimPathsDrawOn(h2Vecs, dLayer.inPoint + drawDurSec * 0.25, drawDurSec * 0.75, 1);
                }

                else {
                    var midX = rl + rw * 0.5;
                    var spanW = Math.max(60, (rw + 12) * userScaleMult);
                    var s = spanW / 132;
                    var x0 = midX - spanW * 0.5;
                    var baseY = rt + rh + Math.max(6, rh * 0.12);

                    // Upper Pass: M4 7 Q 52 2, 126 5
                    var u1P0 = [x0 + 4 * s, baseY + 7 * s];
                    var u1P1 = [x0 + 126 * s, baseY + 5 * s];
                    var u1Out = [[32 * s, -3.33 * s], [0, 0]];
                    var u1In = [[0, 0], [-49.33 * s, -2 * s]];
                    addSubPath(dVecs, "Upper Underline Pass", [u1P0, u1P1], u1In, u1Out, false);
                    addCleanBrushStroke(dLayer, dVecs, accentRgba, strokeW, { startLen: 15, endLen: 40, startWid: 40, endWid: 25 }, null, "Upper Stroke", 1.0);
                    addTrimPathsDrawOn(dVecs, dLayer.inPoint, drawDurSec * 0.65, 1);

                    // Lower Return Pass: M120 11 Q 66 16, 16 14
                    var u2Grp = dContents.addProperty("ADBE Vector Group");
                    u2Grp.name = "Lower Underline Pass";
                    var u2Vecs = u2Grp.property("ADBE Vectors Group");
                    var u2P0 = [x0 + 120 * s, baseY + 11 * s];
                    var u2P1 = [x0 + 16 * s, baseY + 14 * s];
                    var u2Out = [[-36 * s, 3.33 * s], [0, 0]];
                    var u2In = [[0, 0], [33.33 * s, 1.33 * s]];
                    addSubPath(u2Vecs, "Lower Underline Pass", [u2P0, u2P1], u2In, u2Out, false);
                    addCleanBrushStroke(dLayer, u2Vecs, accent2Rgba, strokeW, { startLen: 15, endLen: 45, startWid: 40, endWid: 20 }, null, "Lower Stroke", 0.85);
                    addTrimPathsDrawOn(u2Vecs, dLayer.inPoint + drawDurSec * 0.35, drawDurSec * 0.65, 1);
                }

                var scaledGrit = ((userGritAmt !== null) ? userGritAmt : 3.2) * Math.min(1.25, Math.max(0.55, userScaleMult));
                addBrushGritAndBoil(dLayer, "Brush Texture", scaledGrit, 2.1, 26, boilFps, true);
            }

            app.endUndoGroup();
            undoStarted = false;
            return "OK: " + badgeTitle + " created.";
        }

        // ═══════════════════════════════════════════════════════════════
        // SUB-TAB 2: CUTOUT & PAPER (Exact 1:1 Multi-Element Match with Live Preview!)
        // ═══════════════════════════════════════════════════════════════
        if (category === "cutout") {
            if (selectedLayers.length === 0) {
                arkaGraphCloseUndoGroup(undoStarted);
                return "ERROR: Please select a layer first.";
            }

            // 0: TORN PHOTO COLLAGE SCRAPBOOK
            // Wraps each media layer in authentic jagged hand-ripped paper with white fibrous tear fringe & soft drop shadow.
            // Preserves user's layer layout across the composition, with distinct organic tilt & paper rip personality per layer.
            if (itemId === "tornPhotoCollage") {
                var ripBorder = (userBorderPx !== null) ? userBorderPx : 20;
                var tearGrit = (userGritAmt !== null) ? userGritAmt : 18;
                var maxTilt = (userTiltDeg !== null) ? userTiltDeg : 4.0;
                var shadowPct = (userShadowPct !== null) ? userShadowPct : 65;
                var numTornCorners = (userEchoCount !== null && userEchoCount >= 0) ? userEchoCount : 2;

                var tiltSeq = [-1.0, 1.15, -0.65, 0.90, -1.25, 0.75];
                var scaleSeq = [0.96, 1.04, 0.98, 1.02, 0.95, 1.05];

                for (var cIdx = 0; cIdx < selectedLayers.length; cIdx++) {
                    var cLayer = selectedLayers[cIdx];
                    var cr = getSettledRect(cLayer);
                    var centerX = cr.left + cr.width / 2;
                    var centerY = cr.top + cr.height / 2;
                    var seed = userSeed + cIdx * 37;

                    // 1. Organic tilt rotation & subtle natural scale per layer (DO NOT alter user's placed positions!)
                    var layerTilt = (selectedLayers.length > 1)
                        ? Number((maxTilt * tiltSeq[cIdx % tiltSeq.length]).toFixed(2))
                        : (userTiltDeg !== null ? userTiltDeg : -2.5);
                    if (maxTilt === 0) layerTilt = 0;

                    var sMult = (selectedLayers.length > 1) ? scaleSeq[cIdx % scaleSeq.length] : 1.0;

                    // Apply rotation
                    try {
                        cLayer.transform.rotation.setValue(layerTilt);
                    } catch (eRot) {}

                    // Apply subtle scale variation
                    if (sMult !== 1.0) {
                        try {
                            var curS = cLayer.transform.scale.value;
                            cLayer.transform.scale.setValue([curS[0] * sMult, curS[1] * sMult]);
                        } catch (eSc) {}
                    }

                    // 2. Clean up any PREVIOUS paper backplate SPECIFICALLY parented to THIS layer
                    for (var lIdx = comp.numLayers; lIdx >= 1; lIdx--) {
                        var checkLayer = comp.layer(lIdx);
                        if (checkLayer && checkLayer.parent === cLayer && checkLayer.name.indexOf("AG Torn Paper Wrap") === 0) {
                            try { checkLayer.remove(); } catch(eRm) {}
                        }
                    }

                    // 3. Generate authentic fractured torn points for photo mask & white paper backplate
                    // Photo mask vertices (margin = 0)
                    var photoRawVerts = generateAuthenticTornPoints(cr.width, cr.height, 0, seed, tearGrit, numTornCorners, cIdx);
                    var photoVerts = [];
                    for (var vi = 0; vi < photoRawVerts.length; vi++) {
                        photoVerts.push([
                            photoRawVerts[vi][0] + centerX,
                            photoRawVerts[vi][1] + centerY
                        ]);
                    }

                    // Paper backplate vertices (margin = ripBorder)
                    // Uses exact same seed and tear parameters so paper contour mirrors photo contour!
                    var paperRawVerts = generateAuthenticTornPoints(cr.width, cr.height, ripBorder, seed, tearGrit, numTornCorners, cIdx);
                    var paperVerts = [];
                    for (var pi = 0; pi < paperRawVerts.length; pi++) {
                        paperVerts.push([
                            paperRawVerts[pi][0] + centerX,
                            paperRawVerts[pi][1] + centerY
                        ]);
                    }

                    // 4. Apply Torn Paper Rip Mask directly to cLayer (physically cuts the photo into jagged paper shape!)
                    if (tearGrit > 0) {
                        try {
                            var maskParade = cLayer.property("ADBE Mask Parade");
                            if (maskParade) {
                                var existingMask = null;
                                for (var m = 1; m <= maskParade.numProperties; m++) {
                                    if (maskParade.property(m).name === "Torn Photo Rip Edge") {
                                        existingMask = maskParade.property(m);
                                        break;
                                    }
                                }
                                var ripMask = existingMask || maskParade.addProperty("ADBE Mask Atom");
                                ripMask.name = "Torn Photo Rip Edge";
                                try { ripMask.maskMode = MaskMode.ADD; } catch (eMM) {}
                                var maskShapeProp = ripMask.property("ADBE Mask Shape");
                                if (maskShapeProp) {
                                    var mShp = new Shape();
                                    mShp.closed = true;
                                    mShp.vertices = photoVerts;
                                    maskShapeProp.setValue(mShp);
                                }
                            }
                        } catch (eMask) {}

                        // Add fine paper fiber grit on the photo itself (HIGH SHARPNESS & SMALL SCALE = REAL FIBERS!)
                        try {
                            var cFx = cLayer.property("ADBE Effect Parade");
                            if (cFx) {
                                var mEff = null;
                                for (var ef = 1; ef <= cFx.numProperties; ef++) {
                                    if (cFx.property(ef).name === "Torn Photo Edge Grit") {
                                        mEff = cFx.property(ef);
                                        break;
                                    }
                                }
                                if (!mEff) {
                                    mEff = cFx.addProperty("ADBE Roughen Edges");
                                    mEff.name = "Torn Photo Edge Grit";
                                }
                                if (mEff) {
                                    var mBorder = Math.max(1.5, Math.min(5, tearGrit * 0.22));
                                    try { mEff.property(3).setValue(mBorder); } catch (e1) {}
                                    try { mEff.property(4).setValue(9.0); } catch (e2) {} // Crisp paper fiber sharpness
                                    try { mEff.property(5).setValue(0.9); } catch (e3) {}
                                    try { mEff.property(6).setValue(14); } catch (e4) {}  // Small scale = fine fibers, no wavy blobs!
                                    try {
                                        var compProp = mEff.property("ADBE Roughen Edges-0008") || mEff.property(9);
                                        if (compProp) compProp.setValue(6);
                                    } catch (eC) {}
                                    try {
                                        var offProp = mEff.property("ADBE Roughen Edges-0007") || mEff.property(8);
                                        if (offProp) offProp.setValue([(seed * 137) % 2000, (seed * 223) % 2000]);
                                    } catch (eO) {}
                                    if (boilFps > 0) {
                                        try {
                                            var evo = mEff.property("ADBE Roughen Edges-0009") || mEff.property(10);
                                            if (evo && evo.canSetExpression) {
                                                evo.expression = "var f = Math.floor(time * " + boilFps + ");\n((f * 137.5 + " + (cIdx * 73) + ") % 3600);";
                                            }
                                        } catch (eEv) {}
                                    }
                                }
                            }
                        } catch (eME) {}
                    }

                    // 5. Create Torn Paper Backplate Shape Layer placed behind cLayer
                    var pLayer = createParentedShapeLayer(cLayer, "Torn Paper Wrap (" + (cIdx + 1) + ")", true);
                    var pFx = pLayer.property("ADBE Effect Parade");

                    if (pFx) {
                        var pColCtrl = pFx.addProperty("ADBE Color Control");
                        pColCtrl.name = "Paper Color";
                        pColCtrl.property(1).setValue(accentRgba);

                        var pBdrCtrl = pFx.addProperty("ADBE Slider Control");
                        pBdrCtrl.name = "White Tear Border";
                        pBdrCtrl.property(1).setValue(ripBorder);

                        var pGritCtrl = pFx.addProperty("ADBE Slider Control");
                        pGritCtrl.name = "Tear Grit";
                        pGritCtrl.property(1).setValue(tearGrit);

                        var pShadCtrl = pFx.addProperty("ADBE Slider Control");
                        pShadCtrl.name = "Shadow Opacity";
                        pShadCtrl.property(1).setValue(shadowPct);
                    }

                    var pContents = pLayer.property("ADBE Root Vectors Group");
                    var pGrp = pContents.addProperty("ADBE Vector Group");
                    pGrp.name = "Torn Paper Backplate";
                    var pVecs = pGrp.property("ADBE Vectors Group");

                    // Add closed torn paper polygon path
                    addSubPath(pVecs, "Torn Paper Contour", paperVerts, null, null, true);

                    var fillShp = pVecs.addProperty("ADBE Vector Graphic - Fill");
                    fillShp.name = "Paper Sheet Fill";
                    var fColP = fillShp.property("ADBE Vector Fill Color") || fillShp.property(4);
                    if (fColP) {
                        fColP.setValue(accentRgba);
                        if (fColP.canSetExpression) {
                            fColP.expression = "try { effect(\"Paper Color\")(1); } catch(e) { value; }";
                        }
                    }

                    // Add paper fiber fringe on Paper Backplate edge (CRISP FIBERS!)
                    if (tearGrit > 0 && pFx) {
                        try {
                            var rEff = pFx.addProperty("ADBE Roughen Edges");
                            if (rEff) {
                                rEff.name = "Torn Paper Rip Fringe";
                                var pBorder = Math.max(2, Math.min(6, tearGrit * 0.28));
                                try { rEff.property("ADBE Roughen Edges-0003").setValue(pBorder); } catch (e1) {}
                                try { rEff.property(3).setValue(pBorder); } catch (e1b) {}
                                try { rEff.property("ADBE Roughen Edges-0004").setValue(9.0); } catch (e2) {} // Crisp sharpness!
                                try { rEff.property(4).setValue(9.0); } catch (e2b) {}
                                try { rEff.property("ADBE Roughen Edges-0005").setValue(0.9); } catch (e3) {}
                                try { rEff.property("ADBE Roughen Edges-0006").setValue(16); } catch (e4) {}  // Small scale = fine paper fibers!
                                try { rEff.property(6).setValue(16); } catch (e4b) {}
                                try {
                                    var compProp = rEff.property("ADBE Roughen Edges-0008") || rEff.property(9);
                                    if (compProp) compProp.setValue(6);
                                } catch (eComp) {}
                                try {
                                    var offProp = rEff.property("ADBE Roughen Edges-0007") || rEff.property(8);
                                    if (offProp) offProp.setValue([(seed * 173) % 2000, (seed * 241) % 2000]);
                                } catch (eOff) {}
                                if (boilFps > 0) {
                                    try {
                                        var evo = rEff.property("ADBE Roughen Edges-0009") || rEff.property(10);
                                        if (evo && evo.canSetExpression) {
                                            evo.expression = "var f = Math.floor(time * " + boilFps + ");\n((f * 137.5 + " + (cIdx * 73) + ") % 3600);";
                                        }
                                    } catch (eEvo) {}
                                }
                            }
                        } catch (eRE) {}

                        // Add Drop Shadow for real paper collage stacking depth
                        if (shadowPct > 0) {
                            try {
                                var dropSh = pFx.addProperty("ADBE Drop Shadow");
                                if (dropSh) {
                                    try { dropSh.property(1).setValue(accent2Rgba); } catch (eDS0) {}
                                    try { dropSh.property(2).setValue(Math.round(shadowPct * 2.55)); } catch (eDS1) {}
                                    try { dropSh.property(3).setValue(135); } catch (eDS2) {}
                                    try { dropSh.property(4).setValue(Math.max(6, Math.round(ripBorder * 0.45) + 6)); } catch (eDS3) {}
                                    try { dropSh.property(5).setValue(Math.max(12, Math.round(ripBorder * 0.65) + 12)); } catch (eDS4) {}
                                }
                            } catch (eDS) {}
                        }
                    }
                }
            } else {
                for (var cIdx = 0; cIdx < selectedLayers.length; cIdx++) {
                    var cLayer = selectedLayers[cIdx];
                    var cr = getSettledRect(cLayer);

                    // 1 & 4: TORN PAPER BACKPLATE & RANSOM STRIP HIGHLIGHT
                    if (itemId === "autoPaperBackplate" || itemId === "ransomWordHighlight" || itemId === "stampFrameCutout") {
                    var isRansom = (itemId === "ransomWordHighlight");
                    var isStamp = (itemId === "stampFrameCutout");
                    var pLayer = createParentedShapeLayer(cLayer, isStamp ? "Postage Stamp Cutout" : (isRansom ? "Ransom Strip" : "Paper Backplate"), true);
                    var pFx = pLayer.property("ADBE Effect Parade");
                    var defPadX = (userPadPx !== null) ? Math.round(userPadPx * 1.4) : (isStamp ? 30 : (isRansom ? 24 : 34));
                    var defPadY = (userPadPx !== null) ? Math.round(userPadPx * 0.75) : (isStamp ? 24 : (isRansom ? 12 : 18));
                    var col1Name = isRansom ? "Strip Color" : "Paper Color";
                    var col2Name = isStamp ? "Ink Color" : (isRansom ? "Border Color" : "Stitch Color");

                    if (pFx) {
                        var pxCtrl = pFx.addProperty("ADBE Slider Control");
                        pxCtrl.name = "Padding X";
                        pxCtrl.property(1).setValue(defPadX);

                        var pyCtrl = pFx.addProperty("ADBE Slider Control");
                        pyCtrl.name = "Padding Y";
                        pyCtrl.property(1).setValue(defPadY);

                        var pColCtrl = pFx.addProperty("ADBE Color Control");
                        pColCtrl.name = col1Name;
                        pColCtrl.property(1).setValue(accentRgba);

                        var pCol2Ctrl = pFx.addProperty("ADBE Color Control");
                        pCol2Ctrl.name = col2Name;
                        pCol2Ctrl.property(1).setValue(accent2Rgba);
                    }

                    var pContents = pLayer.property("ADBE Root Vectors Group");
                    var pGrp = pContents.addProperty("ADBE Vector Group");
                    pGrp.name = isRansom ? "Ransom Highlight Strip" : "Paper Cutout Block";
                    var pVecs = pGrp.property("ADBE Vectors Group");

                    var rectShp = pVecs.addProperty("ADBE Vector Shape - Rect");
                    var szP = rectShp.property("ADBE Vector Rect Size") || rectShp.property(2);
                    var posP = rectShp.property("ADBE Vector Rect Position") || rectShp.property(3);

                    if (szP) {
                        szP.setValue([Math.max(12, cr.width + defPadX * 2), Math.max(12, cr.height + defPadY * 2)]);
                        if (szP.canSetExpression) {
                            szP.expression = [
                                "var p = hasParent ? parent : thisLayer;",
                                "var sampleT = Math.min(p.outPoint - 0.05, p.inPoint + 1.0);",
                                "var r = p.sourceRectAtTime(sampleT, false);",
                                "var px = " + defPadX + ", py = " + defPadY + ";",
                                "try { px = effect(\"Padding X\")(1).value; py = effect(\"Padding Y\")(1).value; } catch(e){}",
                                "[Math.max(12, r.width + px * 2), Math.max(12, r.height + py * 2)];"
                            ].join("\n");
                        }
                    }
                    if (posP) {
                        posP.setValue([cr.left + cr.width / 2, cr.top + cr.height / 2]);
                        if (posP.canSetExpression) {
                            posP.expression = [
                                "var p = hasParent ? parent : thisLayer;",
                                "var sampleT = Math.min(p.outPoint - 0.05, p.inPoint + 1.0);",
                                "var r = p.sourceRectAtTime(sampleT, false);",
                                "[r.left + r.width / 2, r.top + r.height / 2];"
                            ].join("\n");
                        }
                    }

                    // Element 2: Stitch / Border Stroke (Dashed for Torn Paper Backplate, Solid for Ransom Strip)
                    var pStroke = pVecs.addProperty("ADBE Vector Graphic - Stroke");
                    pStroke.name = col2Name;
                    var pStCol = pStroke.property("ADBE Vector Stroke Color") || pStroke.property(3);
                    var pStWid = pStroke.property("ADBE Vector Stroke Width") || pStroke.property(4);
                    if (pStCol) {
                        pStCol.setValue(accent2Rgba);
                        if (pStCol.canSetExpression) {
                            pStCol.expression = "try { effect(\"" + col2Name + "\")(1); } catch(e) { value; }";
                        }
                    }
                    if (pStWid) pStWid.setValue((userBorderPx !== null) ? userBorderPx : (isRansom ? 3.5 : 3.0));
                    if (!isRansom) {
                        try {
                            var pDashes = pStroke.property("ADBE Vector Stroke Dashes");
                            if (pDashes) {
                                var pDash1 = pDashes.addProperty("ADBE Vector Stroke Dash 1");
                                if (pDash1) pDash1.setValue(12);
                                var pGap1 = pDashes.addProperty("ADBE Vector Stroke Gap 1");
                                if (pGap1) pGap1.setValue(8);
                            }
                        } catch (ePDash) {}
                    }

                    // Element 1: Paper / Strip Fill
                    var fillShp = pVecs.addProperty("ADBE Vector Graphic - Fill");
                    fillShp.name = col1Name;
                    var fColP = fillShp.property("ADBE Vector Fill Color") || fillShp.property(4);
                    if (fColP) {
                        fColP.setValue(accentRgba);
                        if (fColP.canSetExpression) {
                            fColP.expression = "try { effect(\"" + col1Name + "\")(1); } catch(e) { value; }";
                        }
                    }

                    // Match Preview tilt inside layer local center
                    try {
                        var grpXform = pGrp.property("ADBE Vector Transform Group");
                        if (grpXform) {
                            var gAnc = grpXform.property("ADBE Vector Anchor");
                            var gPos = grpXform.property("ADBE Vector Position");
                            var gRot = grpXform.property("ADBE Vector Rotation");
                            var centerExpr = [
                                "var p = hasParent ? parent : thisLayer;",
                                "var sampleT = Math.min(p.outPoint - 0.05, p.inPoint + 1.0);",
                                "var r = p.sourceRectAtTime(sampleT, false);",
                                "[r.left + r.width / 2, r.top + r.height / 2];"
                            ].join("\n");
                            if (gAnc) {
                                gAnc.setValue([cr.left + cr.width / 2, cr.top + cr.height / 2]);
                                if (gAnc.canSetExpression) gAnc.expression = centerExpr;
                            }
                            if (gPos) {
                                gPos.setValue([cr.left + cr.width / 2, cr.top + cr.height / 2]);
                                if (gPos.canSetExpression) gPos.expression = centerExpr;
                            }
                            if (gRot) gRot.setValue((userTiltDeg !== null) ? userTiltDeg : (isRansom ? -2.2 : -2.0));
                        }
                    } catch (eGR) {}

                    addBrushGritAndBoil(pLayer, "Torn Paper Edge", (userGritAmt !== null) ? userGritAmt : (isRansom ? 8 : 13), 2.3, 42, boilFps, false);
                    try {
                        var pDrop = pFx.addProperty("ADBE Drop Shadow");
                        if (pDrop) {
                            try { pDrop.property(2).setValue(165); } catch (ePD1) {}
                            try { pDrop.property(4).setValue(10); } catch (ePD2) {}
                            try { pDrop.property(5).setValue(16); } catch (ePD3) {}
                        }
                    } catch (ePDS) {}
                }

                // 2: PHOTO CUTOUT FRAME (Outer Torn Paper Polaroid Border [Frame Color] + Inner Cutout Matte [Matte Color])
                else if (itemId === "photoCutoutBorder") {
                    var bLayer = createParentedShapeLayer(cLayer, "Cutout Frame", true);
                    var bFx = bLayer.property("ADBE Effect Parade");
                    var innerPad = (userPadPx !== null) ? userPadPx : 18;
                    var borderThick = (userBorderPx !== null) ? userBorderPx : 16;
                    var botExtra = Math.round(borderThick * 0.55);
                    var frameTilt = (userTiltDeg !== null) ? userTiltDeg : -3.8;

                    if (bFx) {
                        var iPadCtrl = bFx.addProperty("ADBE Slider Control");
                        iPadCtrl.name = "Inner Matte Padding";
                        iPadCtrl.property(1).setValue(innerPad);

                        var bSizeCtrl = bFx.addProperty("ADBE Slider Control");
                        bSizeCtrl.name = "Frame Border Width";
                        bSizeCtrl.property(1).setValue(borderThick);

                        var bBotCtrl = bFx.addProperty("ADBE Slider Control");
                        bBotCtrl.name = "Polaroid Bottom Extra";
                        bBotCtrl.property(1).setValue(botExtra);

                        var bColCtrl = bFx.addProperty("ADBE Color Control");
                        bColCtrl.name = "Frame Color";
                        bColCtrl.property(1).setValue(accentRgba);

                        var bCol2Ctrl = bFx.addProperty("ADBE Color Control");
                        bCol2Ctrl.name = "Matte Color";
                        bCol2Ctrl.property(1).setValue(accent2Rgba);
                    }

                    var bContents = bLayer.property("ADBE Root Vectors Group");
                    var centerExpr = [
                        "var p = hasParent ? parent : thisLayer;",
                        "var sampleT = Math.min(p.outPoint - 0.05, p.inPoint + 1.0);",
                        "var r = p.sourceRectAtTime(sampleT, false);",
                        "[r.left + r.width / 2, r.top + r.height / 2];"
                    ].join("\n");

                    // Group 1 (Top of stack inside shape layer): Inner Cutout Matte Box (Element 2: Matte Color)
                    var mGrp = bContents.addProperty("ADBE Vector Group");
                    mGrp.name = "Inner Cutout Matte";
                    var mVecs = mGrp.property("ADBE Vectors Group");
                    var mRect = mVecs.addProperty("ADBE Vector Shape - Rect");
                    var mSz = mRect.property("ADBE Vector Rect Size") || mRect.property(2);
                    var mPos = mRect.property("ADBE Vector Rect Position") || mRect.property(3);
                    if (mSz) {
                        mSz.setValue([cr.width + innerPad * 2, cr.height + innerPad * 2]);
                        if (mSz.canSetExpression) {
                            mSz.expression = [
                                "var p = hasParent ? parent : thisLayer;",
                                "var sampleT = Math.min(p.outPoint - 0.05, p.inPoint + 1.0);",
                                "var r = p.sourceRectAtTime(sampleT, false);",
                                "var ip = " + innerPad + ";",
                                "try { ip = effect(\"Inner Matte Padding\")(1).value; } catch(e){}",
                                "[Math.max(12, r.width + ip * 2), Math.max(12, r.height + ip * 2)];"
                            ].join("\n");
                        }
                    }
                    if (mPos) {
                        mPos.setValue([cr.left + cr.width / 2, cr.top + cr.height / 2]);
                        if (mPos.canSetExpression) {
                            mPos.expression = centerExpr;
                        }
                    }
                    var mFill = mVecs.addProperty("ADBE Vector Graphic - Fill");
                    var mFillCol = mFill.property("ADBE Vector Fill Color") || mFill.property(4);
                    if (mFillCol) {
                        mFillCol.setValue(accent2Rgba);
                        if (mFillCol.canSetExpression) {
                            mFillCol.expression = "try { effect(\"Matte Color\")(1); } catch(e) { value; }";
                        }
                    }
                    var mXform = mGrp.property("ADBE Vector Transform Group");
                    if (mXform) {
                        try {
                            var mAnc = mXform.property("ADBE Vector Anchor");
                            var mTrPos = mXform.property("ADBE Vector Position");
                            if (mAnc) {
                                mAnc.setValue([cr.left + cr.width / 2, cr.top + cr.height / 2]);
                                if (mAnc.canSetExpression) mAnc.expression = centerExpr;
                            }
                            if (mTrPos) {
                                mTrPos.setValue([cr.left + cr.width / 2, cr.top + cr.height / 2]);
                                if (mTrPos.canSetExpression) mTrPos.expression = centerExpr;
                            }
                            mXform.property("ADBE Vector Rotation").setValue(frameTilt);
                        } catch (eMXf) {}
                    }

                    // Group 2 (Behind Inner Matte): Outer Polaroid Frame (Element 1: Frame Color)
                    var bGrp = bContents.addProperty("ADBE Vector Group");
                    bGrp.name = "Outer Polaroid Frame";
                    var bVecs = bGrp.property("ADBE Vectors Group");
                    var bRect = bVecs.addProperty("ADBE Vector Shape - Rect");
                    var bSz = bRect.property("ADBE Vector Rect Size") || bRect.property(2);
                    var bPos = bRect.property("ADBE Vector Rect Position") || bRect.property(3);

                    if (bSz) {
                        bSz.setValue([cr.width + (innerPad + borderThick) * 2, cr.height + (innerPad + borderThick) * 2 + botExtra]);
                        if (bSz.canSetExpression) {
                            bSz.expression = [
                                "var p = hasParent ? parent : thisLayer;",
                                "var sampleT = Math.min(p.outPoint - 0.05, p.inPoint + 1.0);",
                                "var r = p.sourceRectAtTime(sampleT, false);",
                                "var ip = " + innerPad + ", bw = " + borderThick + ", bot = " + botExtra + ";",
                                "try { ip = effect(\"Inner Matte Padding\")(1).value; bw = effect(\"Frame Border Width\")(1).value; bot = effect(\"Polaroid Bottom Extra\")(1).value; } catch(e){}",
                                "[r.width + (ip + bw) * 2, r.height + (ip + bw) * 2 + bot];"
                            ].join("\n");
                        }
                    }
                    if (bPos) {
                        bPos.setValue([cr.left + cr.width / 2, cr.top + cr.height / 2 + botExtra / 2]);
                        if (bPos.canSetExpression) {
                            bPos.expression = [
                                "var p = hasParent ? parent : thisLayer;",
                                "var sampleT = Math.min(p.outPoint - 0.05, p.inPoint + 1.0);",
                                "var r = p.sourceRectAtTime(sampleT, false);",
                                "var bot = " + botExtra + ";",
                                "try { bot = effect(\"Polaroid Bottom Extra\")(1).value; } catch(e){}",
                                "[r.left + r.width / 2, r.top + r.height / 2 + bot / 2];"
                            ].join("\n");
                        }
                    }

                    var bFill = bVecs.addProperty("ADBE Vector Graphic - Fill");
                    var bFillCol = bFill.property("ADBE Vector Fill Color") || bFill.property(4);
                    if (bFillCol) {
                        bFillCol.setValue(accentRgba);
                        if (bFillCol.canSetExpression) {
                            bFillCol.expression = "try { effect(\"Frame Color\")(1); } catch(e) { value; }";
                        }
                    }

                    var bXform = bGrp.property("ADBE Vector Transform Group");
                    if (bXform) {
                        try {
                            var bAnc = bXform.property("ADBE Vector Anchor");
                            var bTrPos = bXform.property("ADBE Vector Position");
                            if (bAnc) {
                                bAnc.setValue([cr.left + cr.width / 2, cr.top + cr.height / 2]);
                                if (bAnc.canSetExpression) bAnc.expression = centerExpr;
                            }
                            if (bTrPos) {
                                bTrPos.setValue([cr.left + cr.width / 2, cr.top + cr.height / 2]);
                                if (bTrPos.canSetExpression) bTrPos.expression = centerExpr;
                            }
                            bXform.property("ADBE Vector Rotation").setValue(frameTilt);
                        } catch (eBXf) {}
                    }

                    addBrushGritAndBoil(bLayer, "Torn Cutout Edge", (userGritAmt !== null) ? userGritAmt : 14, 2.5, 46, boilFps, false);
                    try {
                        var dropSh = bFx.addProperty("ADBE Drop Shadow");
                        if (dropSh) {
                            try { dropSh.property(2).setValue(185); } catch (eD1) {}
                            try { dropSh.property(4).setValue(14); } catch (eD2) {}
                            try { dropSh.property(5).setValue(18); } catch (eD3) {}
                        }
                    } catch (eDS) {}
                }

                // 3: MASKING TAPE CORNERS / TAPED CUTOUT (1:1 Match with Preview: Cutout Card Box Behind + 2 Diagonal Corner Tapes In Front!)
                else if (itemId === "maskingTape") {
                    var boxPadX = (userPadPx !== null) ? Math.round(userPadPx * 1.4) : 28;
                    var boxPadY = (userPadPx !== null) ? Math.round(userPadPx * 0.8) : 16;
                    var boxTilt = (userTiltDeg !== null) ? userTiltDeg : 0;

                    // Element 2 (Behind Layer): Taped Cutout Card Backplate (Box Color = accent2Rgba)
                    var boxLayer = createParentedShapeLayer(cLayer, "Taped Cutout Box", true);
                    var boxFx = boxLayer.property("ADBE Effect Parade");
                    if (boxFx) {
                        var bxPadCtrl = boxFx.addProperty("ADBE Slider Control");
                        bxPadCtrl.name = "Box Padding X";
                        bxPadCtrl.property(1).setValue(boxPadX);

                        var byPadCtrl = boxFx.addProperty("ADBE Slider Control");
                        byPadCtrl.name = "Box Padding Y";
                        byPadCtrl.property(1).setValue(boxPadY);

                        var bxColCtrl = boxFx.addProperty("ADBE Color Control");
                        bxColCtrl.name = "Box Color";
                        bxColCtrl.property(1).setValue(accent2Rgba);
                    }

                    var boxContents = boxLayer.property("ADBE Root Vectors Group");
                    var boxGrp = boxContents.addProperty("ADBE Vector Group");
                    boxGrp.name = "Cutout Backplate";
                    var boxVecs = boxGrp.property("ADBE Vectors Group");
                    var boxRect = boxVecs.addProperty("ADBE Vector Shape - Rect");
                    var boxSz = boxRect.property("ADBE Vector Rect Size") || boxRect.property(2);
                    var boxPos = boxRect.property("ADBE Vector Rect Position") || boxRect.property(3);
                    var boxCenterExpr = [
                        "var p = hasParent ? parent : thisLayer;",
                        "var sampleT = Math.min(p.outPoint - 0.05, p.inPoint + 1.0);",
                        "var r = p.sourceRectAtTime(sampleT, false);",
                        "[r.left + r.width / 2, r.top + r.height / 2];"
                    ].join("\n");

                    if (boxSz) {
                        boxSz.setValue([cr.width + boxPadX * 2, cr.height + boxPadY * 2]);
                        if (boxSz.canSetExpression) {
                            boxSz.expression = [
                                "var p = hasParent ? parent : thisLayer;",
                                "var sampleT = Math.min(p.outPoint - 0.05, p.inPoint + 1.0);",
                                "var r = p.sourceRectAtTime(sampleT, false);",
                                "var px = " + boxPadX + ", py = " + boxPadY + ";",
                                "try { px = effect(\"Box Padding X\")(1).value; py = effect(\"Box Padding Y\")(1).value; } catch(e){}",
                                "[Math.max(16, r.width + px * 2), Math.max(16, r.height + py * 2)];"
                            ].join("\n");
                        }
                    }
                    if (boxPos) {
                        boxPos.setValue([cr.left + cr.width / 2, cr.top + cr.height / 2]);
                        if (boxPos.canSetExpression) {
                            boxPos.expression = boxCenterExpr;
                        }
                    }

                    // Subtle border stroke around the Cutout Card matching Preview's rgba(255,255,255,0.18)
                    var boxStroke = boxVecs.addProperty("ADBE Vector Graphic - Stroke");
                    var boxStCol = boxStroke.property("ADBE Vector Stroke Color") || boxStroke.property(3);
                    var boxStWid = boxStroke.property("ADBE Vector Stroke Width") || boxStroke.property(4);
                    var boxStOp = boxStroke.property("ADBE Vector Stroke Opacity") || boxStroke.property(5);
                    if (boxStCol) boxStCol.setValue([1, 1, 1, 1]);
                    if (boxStWid) boxStWid.setValue(2);
                    if (boxStOp) boxStOp.setValue(22);

                    var boxFill = boxVecs.addProperty("ADBE Vector Graphic - Fill");
                    var boxFillCol = boxFill.property("ADBE Vector Fill Color") || boxFill.property(4);
                    if (boxFillCol) {
                        boxFillCol.setValue(accent2Rgba);
                        if (boxFillCol.canSetExpression) {
                            boxFillCol.expression = "try { effect(\"Box Color\")(1); } catch(e) { value; }";
                        }
                    }

                    var boxXform = boxGrp.property("ADBE Vector Transform Group");
                    if (boxXform && boxTilt !== 0) {
                        try {
                            var bxAnc = boxXform.property("ADBE Vector Anchor");
                            var bxTrPos = boxXform.property("ADBE Vector Position");
                            if (bxAnc) {
                                bxAnc.setValue([cr.left + cr.width / 2, cr.top + cr.height / 2]);
                                if (bxAnc.canSetExpression) bxAnc.expression = boxCenterExpr;
                            }
                            if (bxTrPos) {
                                bxTrPos.setValue([cr.left + cr.width / 2, cr.top + cr.height / 2]);
                                if (bxTrPos.canSetExpression) bxTrPos.expression = boxCenterExpr;
                            }
                            boxXform.property("ADBE Vector Rotation").setValue(boxTilt);
                        } catch (eBxR) {}
                    }

                    addBrushGritAndBoil(boxLayer, "Cutout Box Edge", (userGritAmt !== null) ? (userGritAmt * 0.6) : 6, 2.4, 38, boilFps, false);
                    try {
                        var bxShadow = boxFx.addProperty("ADBE Drop Shadow");
                        if (bxShadow) {
                            try { bxShadow.property(2).setValue(165); } catch (eBS1) {}
                            try { bxShadow.property(4).setValue(10); } catch (eBS2) {}
                            try { bxShadow.property(5).setValue(16); } catch (eBS3) {}
                        }
                    } catch (eBxS) {}

                    // Element 1 (In Front of Layer): 2 Diagonal Masking Tape Strips Pinning Top-Left & Bottom-Right Corners of Cutout Box (Tape Color = accentRgba)
                    var tapeLayer = createParentedShapeLayer(cLayer, "Masking Tape Corners", false);
                    tapeLayer.transform.opacity.setValue(88);

                    var tFx = tapeLayer.property("ADBE Effect Parade");
                    if (tFx) {
                        var tColCtrl = tFx.addProperty("ADBE Color Control");
                        tColCtrl.name = "Tape Color";
                        tColCtrl.property(1).setValue(accentRgba);
                    }

                    var tContents = tapeLayer.property("ADBE Root Vectors Group");
                    var fullBoxW = cr.width + boxPadX * 2;
                    var tapeW = Math.max(68, Math.min(165, fullBoxW * 0.30));
                    var tapeH = (userBorderPx !== null) ? Math.max(12, userBorderPx * 2.4) : Math.max(24, Math.min(48, tapeW * 0.34));

                    var corners = [
                        {
                            name: "Top-Left Tape",
                            initX: cr.left - boxPadX + 6,
                            initY: cr.top - boxPadY + 4,
                            posExpr: "var p = hasParent ? parent : thisLayer;\nvar sampleT = Math.min(p.outPoint - 0.05, p.inPoint + 1.0);\nvar r = p.sourceRectAtTime(sampleT, false);\n[r.left - " + (boxPadX - 6) + ", r.top - " + (boxPadY - 4) + "];",
                            rot: -32 + boxTilt
                        },
                        {
                            name: "Bottom-Right Tape",
                            initX: cr.left + cr.width + boxPadX - 6,
                            initY: cr.top + cr.height + boxPadY - 4,
                            posExpr: "var p = hasParent ? parent : thisLayer;\nvar sampleT = Math.min(p.outPoint - 0.05, p.inPoint + 1.0);\nvar r = p.sourceRectAtTime(sampleT, false);\n[r.left + r.width + " + (boxPadX - 6) + ", r.top + r.height + " + (boxPadY - 4) + "];",
                            rot: -32 + boxTilt
                        }
                    ];

                    for (var tc = 0; tc < corners.length; tc++) {
                        var cn = corners[tc];
                        var tGrp = tContents.addProperty("ADBE Vector Group");
                        tGrp.name = cn.name;
                        var tVecs = tGrp.property("ADBE Vectors Group");
                        var tRect = tVecs.addProperty("ADBE Vector Shape - Rect");
                        var tSz = tRect.property("ADBE Vector Rect Size") || tRect.property(2);
                        if (tSz) tSz.setValue([tapeW, tapeH]);

                        var tFill = tVecs.addProperty("ADBE Vector Graphic - Fill");
                        var tFillCol = tFill.property("ADBE Vector Fill Color") || tFill.property(4);
                        if (tFillCol) {
                            tFillCol.setValue(accentRgba);
                            if (tFillCol.canSetExpression) {
                                tFillCol.expression = "try { effect(\"Tape Color\")(1); } catch(e) { value; }";
                            }
                        }

                        var tXform = tGrp.property("ADBE Vector Transform Group");
                        if (tXform) {
                            try {
                                var tPosP = tXform.property("ADBE Vector Position");
                                if (tPosP) {
                                    tPosP.setValue([cn.initX, cn.initY]);
                                    if (tPosP.canSetExpression) tPosP.expression = cn.posExpr;
                                }
                            } catch (eTP) {}
                            try { tXform.property("ADBE Vector Rotation").setValue(cn.rot); } catch (eTR) {}
                        }
                    }

                    addBrushGritAndBoil(tapeLayer, "Torn Tape Ends", (userGritAmt !== null) ? userGritAmt : 8, 2.4, 30, boilFps, false);
                }

                // 5: CLONE ECHO REPEAT (Uses Element 1 [accentRgba] for Echo 1 & 3, and Element 2 [accent2Rgba] for Echo 2 & 4!)
                else if (itemId === "cloneEchoRepeat") {
                    var numClones = userEchoCount;
                    var prevLayer = cLayer;
                    var stepY = Math.max(10, Math.round(cr.height * userEchoSpacePct));
                    var safeMasterName = cLayer.name.replace(/\\/g, "\\\\").replace(/"/g, "\\\"");
                    var echoFps = (boilFps > 0) ? boilFps : 12;

                    for (var ec = 1; ec <= numClones; ec++) {
                        var clone = cLayer.duplicate();
                        clone.name = "AG Echo " + ec + " — " + cLayer.name;
                        clone.label = 10;
                        clone.moveAfter(prevLayer);
                        prevLayer = clone;

                        var useRgba = (ec % 2 === 1) ? accentRgba : accent2Rgba;
                        var useRgb3 = [useRgba[0], useRgba[1], useRgba[2]];

                        // Convert Text layer clone to Stroke-Only outline with chosen Echo Color
                        var isTextClone = false;
                        try {
                            var cloneTextProp = clone.property("ADBE Text Properties").property("ADBE Text Document");
                            if (cloneTextProp) {
                                isTextClone = true;
                                var cDoc = cloneTextProp.value;
                                cDoc.applyFill = false;
                                cDoc.applyStroke = true;
                                cDoc.strokeColor = useRgb3;
                                cDoc.strokeWidth = (userStrokeW !== null) ? userStrokeW : 2.2;
                                cloneTextProp.setValue(cDoc);
                            }
                        } catch (eStrokeDoc) {}

                        // Add Fill effect on clone so user can also tweak Echo Color live in Effect Controls!
                        try {
                            var cFx = clone.property("ADBE Effect Parade");
                            if (cFx) {
                                var fillEff = cFx.addProperty("ADBE Fill");
                                if (fillEff) {
                                    fillEff.name = "Echo Color";
                                    try { fillEff.property(3).setValue(useRgba); } catch (eFC) {}
                                }
                            }
                        } catch (eFillEff) {}

                        var staggerSec = ec * userEchoDelayF * frameDur;
                        if (cLayer.inPoint + staggerSec < cLayer.outPoint - frameDur) {
                            clone.inPoint = cLayer.inPoint + staggerSec;
                        }

                        try {
                            var delaySec = (ec * userEchoDelayF * frameDur).toFixed(4);
                            var offsetPx = Math.round(ec * stepY);
                            clone.transform.position.expression = [
                                "try {",
                                "  var m = thisComp.layer(\"" + safeMasterName + "\");",
                                "  var qTime = Math.floor(time * " + echoFps + ") / " + echoFps + ";",
                                "  var p = m.transform.position.valueAtTime(qTime - " + delaySec + ");",
                                "  (p.length === 3) ? [p[0], p[1] + " + offsetPx + ", p[2]] : [p[0], p[1] + " + offsetPx + "];",
                                "} catch(e) { value; }"
                            ].join("\n");
                        } catch (eClonePos) {}

                        try {
                            var cloneOp = Math.max(20, 85 - (ec - 1) * 18);
                            clone.transform.opacity.setValue(cloneOp);
                        } catch (eCloneOp) {}
                    }
                }
            }
        }

            app.endUndoGroup();
            undoStarted = false;
            return "OK: " + itemName + " created.";
        }

        // ═══════════════════════════════════════════════════════════════
        // SUB-TAB 3: TRANSITION & GRIT (Playhead Adjustment Layers)
        // ═══════════════════════════════════════════════════════════════
        if (category === "transition") {
            var isMasterLook = (itemId === "zineMasterLook");
            var totalDur = durFrames * frameDur;
            var halfDur = totalDur / 2;
            var tCenter = comp.time;
            var tStart = Math.max(0, tCenter - halfDur);
            var tEnd = Math.min(comp.duration, tCenter + halfDur);

            var adjName = isMasterLook
                ? "AG Master — 12FPS Zine Look"
                : ("AG Transition — " + itemName);

            var adj = comp.layers.addSolid([1, 1, 1], adjName, comp.width, comp.height, comp.pixelAspect, comp.duration);
            adj.adjustmentLayer = true;
            adj.label = isMasterLook ? 9 : 11;
            adj.moveToBeginning();

            if (isMasterLook) {
                adj.inPoint = comp.workAreaStart;
                adj.outPoint = comp.workAreaStart + comp.workAreaDuration;
            } else {
                adj.inPoint = tStart;
                adj.outPoint = tEnd;
                try {
                    var cutMarker = new MarkerValue("CUT");
                    adj.property("Marker").setValueAtTime(tCenter, cutMarker);
                } catch (eMk) {}
            }

            var adjFx = adj.property("ADBE Effect Parade");
            if (adjFx) {
                var easeIn = new KeyframeEase(0, 85);
                var easeOut = new KeyframeEase(0, 85);
                var cx = comp.width / 2;
                var cy = comp.height / 2;

                // Helper: Add Seamless Mirror Tile protection so rotations/shakes never expose transparent corners
                function addMirrorTileGuard(fxGroup, tileShrinkPct, outExpandPct) {
                    try {
                        var mTile = fxGroup.addProperty("ADBE Tile");
                        if (mTile) {
                            mTile.name = "Seamless Mirror Edges";
                            try { mTile.property(2).setValue(tileShrinkPct || 86); } catch (eM1) {}
                            try { mTile.property(3).setValue(tileShrinkPct || 86); } catch (eM2) {}
                            try { mTile.property(4).setValue(outExpandPct || 160); } catch (eM3) {}
                            try { mTile.property(5).setValue(outExpandPct || 160); } catch (eM4) {}
                            try { mTile.property(6).setValue(1); } catch (eM5) {}
                        }
                    } catch (eMT) {}
                }

                // 1. FLASH + SCALE PUNCH
                if (itemId === "flashScalePunch") {
                    try {
                        var xform = adjFx.addProperty("ADBE Geometry2");
                        if (xform) {
                            xform.name = "Scale Punch";
                            var scProp = xform.property("ADBE Geometry2-0003") || xform.property(3);
                            if (scProp) {
                                scProp.setValueAtTime(tStart, 100);
                                scProp.setValueAtTime(tCenter, 100 + Math.round(22 * userPowerMult));
                                scProp.setValueAtTime(tEnd, 100);
                                try { scProp.setTemporalEaseAtKey(2, [easeIn], [easeOut]); } catch (eS) {}
                            }
                        }
                    } catch (eXf) {}

                    try {
                        var expEff = adjFx.addProperty("ADBE Exposure2");
                        if (expEff) {
                            expEff.name = "Flash Punch";
                            var expProp = expEff.property("ADBE Exposure2-0003") || expEff.property(3);
                            if (expProp) {
                                expProp.setValueAtTime(tStart, 0);
                                expProp.setValueAtTime(tCenter, Number((2.8 * userBlurMult).toFixed(2)));
                                expProp.setValueAtTime(tEnd, 0);
                                try { expProp.setTemporalEaseAtKey(2, [easeIn], [easeOut]); } catch (eEx) {}
                            }
                        }
                    } catch (eExp) {}
                }

                // 2. ZOOM BURST CUT
                else if (itemId === "zoomBurstCut") {
                    try {
                        var zXform = adjFx.addProperty("ADBE Geometry2");
                        if (zXform) {
                            zXform.name = "Crash Zoom";
                            var zSc = zXform.property("ADBE Geometry2-0003") || zXform.property(3);
                            var zRot = zXform.property("ADBE Geometry2-0007") || zXform.property(8);
                            if (zSc) {
                                zSc.setValueAtTime(tStart, 100);
                                zSc.setValueAtTime(tCenter, 100 + Math.round(38 * userPowerMult));
                                zSc.setValueAtTime(tEnd, 100);
                                try { zSc.setTemporalEaseAtKey(2, [easeIn], [easeOut]); } catch (eZS) {}
                            }
                            if (zRot) {
                                zRot.setValueAtTime(tStart, 0);
                                zRot.setValueAtTime(tCenter, Number((-4.5 * userPowerMult).toFixed(1)));
                                zRot.setValueAtTime(tEnd, 0);
                                try { zRot.setTemporalEaseAtKey(2, [easeIn], [easeOut]); } catch (eZR) {}
                            }
                        }
                    } catch (eZX) {}

                    addMirrorTileGuard(adjFx, 88, 140);

                    try {
                        var rBlur = adjFx.addProperty("ADBE Radial Blur");
                        if (rBlur) {
                            rBlur.name = "Zoom Burst Blur";
                            try { rBlur.property(4).setValue(2); } catch (eRBType) {}
                            var rbAmt = rBlur.property(1);
                            if (rbAmt) {
                                rbAmt.setValueAtTime(tStart, 0);
                                rbAmt.setValueAtTime(tCenter, Math.round(36 * userBlurMult));
                                rbAmt.setValueAtTime(tEnd, 0);
                                try { rbAmt.setTemporalEaseAtKey(2, [easeIn], [easeOut]); } catch (eRBE) {}
                            }
                        }
                    } catch (eRB) {}
                }

                // 3. WHIP PAN SLASH (HORIZONTAL) — 1-Screen Wrap Whip ([cx,cy] -> [cx-width,cy]) + S-Curve Graph + Directional Blur
                else if (itemId === "whipSlashCut") {
                    try {
                        var wTile = adjFx.addProperty("ADBE Tile");
                        if (wTile) {
                            wTile.name = "Whip Pan Tile";
                            try { wTile.property(4).setValue(200); } catch (eWT1) {}
                            try { wTile.property(5).setValue(200); } catch (eWT2) {}
                            try { wTile.property(6).setValue(0); } catch (eWT3) {} // 0 = Upright Seamless Wrap (matches 1-screen whip in preview)
                            var tCtr = wTile.property(1);
                            if (tCtr) {
                                tCtr.setValueAtTime(tStart, [cx, cy]);
                                tCtr.setValueAtTime(tEnd, [cx - comp.width, cy]);
                                try {
                                    var wEaseOut = new KeyframeEase(0, 78);
                                    var wEaseIn = new KeyframeEase(0, 84);
                                    tCtr.setTemporalEaseAtKey(1, [wEaseOut], [wEaseOut]);
                                    tCtr.setTemporalEaseAtKey(2, [wEaseIn], [wEaseIn]);
                                } catch (eWTE) {}
                            }
                        }
                    } catch (eTileH) {}

                    try {
                        var dBlur = adjFx.addProperty("ADBE Motion Blur");
                        if (dBlur) {
                            dBlur.name = "Whip Directional Blur (H)";
                            try { dBlur.property(1).setValue(90); } catch (eDB1) {}
                            var dbLen = dBlur.property(2);
                            if (dbLen) {
                                dbLen.setValueAtTime(tStart, 0);
                                dbLen.setValueAtTime(tCenter, Math.round(95 * userBlurMult));
                                dbLen.setValueAtTime(tEnd, 0);
                                try { dbLen.setTemporalEaseAtKey(2, [easeIn], [easeOut]); } catch (eDBE) {}
                            }
                        }
                    } catch (eDB) {}

                    try {
                        var wOptH = adjFx.addProperty("ADBE Optics Compensation");
                        if (wOptH) {
                            wOptH.name = "Whip Lens Warp";
                            try { wOptH.property(2).setValue(1); } catch (eWOH1) {} // Reverse Lens Distortion
                            var fovH = wOptH.property(1);
                            if (fovH) {
                                fovH.setValueAtTime(tStart, 0);
                                fovH.setValueAtTime(tCenter, Math.round(42 * userPowerMult));
                                fovH.setValueAtTime(tEnd, 0);
                                try { fovH.setTemporalEaseAtKey(2, [easeIn], [easeOut]); } catch (eWOH2) {}
                            }
                        }
                    } catch (eOptH) {}
                }

                // 4. WHIP PULL CUT (VERTICAL) — 1-Screen Vertical Wrap Whip ([cx,cy] -> [cx,cy-height]) + S-Curve Graph + Vertical Blur
                else if (itemId === "whipVerticalCut") {
                    try {
                        var vTile = adjFx.addProperty("ADBE Tile");
                        if (vTile) {
                            vTile.name = "Whip Pull Tile";
                            try { vTile.property(4).setValue(200); } catch (eVT1) {}
                            try { vTile.property(5).setValue(200); } catch (eVT2) {}
                            try { vTile.property(6).setValue(0); } catch (eVT3) {} // 0 = Upright Seamless Wrap (matches 1-screen whip in preview)
                            var vCtr = vTile.property(1);
                            if (vCtr) {
                                vCtr.setValueAtTime(tStart, [cx, cy]);
                                vCtr.setValueAtTime(tEnd, [cx, cy - comp.height]);
                                try {
                                    var vEaseOut = new KeyframeEase(0, 78);
                                    var vEaseIn = new KeyframeEase(0, 84);
                                    vCtr.setTemporalEaseAtKey(1, [vEaseOut], [vEaseOut]);
                                    vCtr.setTemporalEaseAtKey(2, [vEaseIn], [vEaseIn]);
                                } catch (eVTE) {}
                            }
                        }
                    } catch (eTileV) {}

                    try {
                        var vBlur = adjFx.addProperty("ADBE Motion Blur");
                        if (vBlur) {
                            vBlur.name = "Whip Directional Blur (V)";
                            try { vBlur.property(1).setValue(0); } catch (eVB1) {}
                            var vbLen = vBlur.property(2);
                            if (vbLen) {
                                vbLen.setValueAtTime(tStart, 0);
                                vbLen.setValueAtTime(tCenter, Math.round(85 * userBlurMult));
                                vbLen.setValueAtTime(tEnd, 0);
                                try { vbLen.setTemporalEaseAtKey(2, [easeIn], [easeOut]); } catch (eVBE) {}
                            }
                        }
                    } catch (eVB) {}

                    try {
                        var wOptV = adjFx.addProperty("ADBE Optics Compensation");
                        if (wOptV) {
                            wOptV.name = "Whip Lens Warp";
                            try { wOptV.property(2).setValue(1); } catch (eWOV1) {} // Reverse Lens Distortion
                            var fovV = wOptV.property(1);
                            if (fovV) {
                                fovV.setValueAtTime(tStart, 0);
                                fovV.setValueAtTime(tCenter, Math.round(42 * userPowerMult));
                                fovV.setValueAtTime(tEnd, 0);
                                try { fovV.setTemporalEaseAtKey(2, [easeIn], [easeOut]); } catch (eWOV2) {}
                            }
                        }
                    } catch (eOptV) {}
                }

                // 5. GLITCH BLOCK TEAR — Dual Square-Wave Horizontal Block Slices (Direction=0°) + Horizontal RGB Chromatic Split
                else if (itemId === "glitchTearCut") {
                    var glitchFps = (boilFps > 0) ? boilFps : 12;

                    // Effect 1: Large Horizontal Rectangular Glitch Blocks (Direction = 0° shifts horizontal bands left & right!)
                    try {
                        var wWarp1 = adjFx.addProperty("ADBE Wave Warp");
                        if (wWarp1) {
                            wWarp1.name = "Large Glitch Blocks (H)";
                            try { wWarp1.property(1).setValue(2); } catch (eWW1) {} // 2 = Square Wave
                            var wwHeight1 = wWarp1.property(2);
                            var wwWidth1 = wWarp1.property(3);
                            var wwDir1 = wWarp1.property(4);
                            var wwSpeed1 = wWarp1.property(5);
                            var wwPin1 = wWarp1.property(6);
                            var wwPhase1 = wWarp1.property(7);

                            if (wwWidth1) { try { wwWidth1.setValue(180); } catch (eWW2) {} }
                            if (wwDir1) { try { wwDir1.setValue(0); } catch (eWW3) {} } // 0 deg = Horizontal Slices Displaced Left & Right!
                            if (wwSpeed1) { try { wwSpeed1.setValue(0); } catch (eWW4) {} }
                            if (wwPin1) { try { wwPin1.setValue(2); } catch (eWW5) {} } // 2 = All Edges Pinned
                            if (wwHeight1) {
                                wwHeight1.setValueAtTime(tStart, 0);
                                wwHeight1.setValueAtTime(tCenter, Math.round(68 * userPowerMult));
                                wwHeight1.setValueAtTime(tEnd, 0);
                            }
                            if (wwPhase1 && wwPhase1.canSetExpression) {
                                wwPhase1.expression = "var f = Math.floor(time * " + glitchFps + ");\n((f * 137) % 360);";
                            }
                        }
                    } catch (eWWa) {}

                    // Effect 2: Secondary Fine Horizontal Glitch Slices (Creates irregular multi-band digital tear)
                    try {
                        var wWarp2 = adjFx.addProperty("ADBE Wave Warp");
                        if (wWarp2) {
                            wWarp2.name = "Fine Glitch Slices (H)";
                            try { wWarp2.property(1).setValue(2); } catch (eWW2a) {} // 2 = Square Wave
                            var wwHeight2 = wWarp2.property(2);
                            var wwWidth2 = wWarp2.property(3);
                            var wwDir2 = wWarp2.property(4);
                            var wwSpeed2 = wWarp2.property(5);
                            var wwPin2 = wWarp2.property(6);
                            var wwPhase2 = wWarp2.property(7);

                            if (wwWidth2) { try { wwWidth2.setValue(86); } catch (eWW2b) {} }
                            if (wwDir2) { try { wwDir2.setValue(0); } catch (eWW2c) {} } // 0 deg = Horizontal Slices
                            if (wwSpeed2) { try { wwSpeed2.setValue(0); } catch (eWW2d) {} }
                            if (wwPin2) { try { wwPin2.setValue(2); } catch (eWW2e) {} } // 2 = All Edges Pinned
                            if (wwHeight2) {
                                wwHeight2.setValueAtTime(tStart, 0);
                                wwHeight2.setValueAtTime(tCenter, Math.round(-38 * userPowerMult));
                                wwHeight2.setValueAtTime(tEnd, 0);
                            }
                            if (wwPhase2 && wwPhase2.canSetExpression) {
                                wwPhase2.expression = "var f = Math.floor(time * " + glitchFps + ");\n((f * 223 + 95) % 360);";
                            }
                        }
                    } catch (eWWb) {}

                    // Effect 3: RGB Chromatic Split (Channel Blur — Horizontal Red & Blue Fringing)
                    try {
                        var cBlur = adjFx.addProperty("ADBE Channel Blur");
                        if (cBlur) {
                            cBlur.name = "RGB Chromatic Split";
                            var rCh = cBlur.property(1); // Red Blurriness
                            var bCh = cBlur.property(3); // Blue Blurriness
                            var edgeBh = cBlur.property(5); // Repeat Edge Pixels
                            var blurDim = cBlur.property(6); // Blur Dimensions (2 = Horizontal Only)
                            if (edgeBh) { try { edgeBh.setValue(1); } catch (eCB1) {} }
                            if (blurDim) { try { blurDim.setValue(2); } catch (eCB2) {} }
                            if (rCh) {
                                rCh.setValueAtTime(tStart, 0);
                                rCh.setValueAtTime(tCenter, Math.round(45 * userBlurMult));
                                rCh.setValueAtTime(tEnd, 0);
                            }
                            if (bCh) {
                                bCh.setValueAtTime(tStart, 0);
                                bCh.setValueAtTime(tCenter, Math.round(32 * userBlurMult));
                                bCh.setValueAtTime(tEnd, 0);
                            }
                        }
                    } catch (eCB) {}

                    // Effect 4: Scale Snap + Exposure Stutter Punch at Cut Point
                    try {
                        var gXform = adjFx.addProperty("ADBE Geometry2");
                        if (gXform) {
                            gXform.name = "Glitch Scale Snap";
                            var gSc = gXform.property("ADBE Geometry2-0003") || gXform.property(3);
                            if (gSc) {
                                gSc.setValueAtTime(tStart, 100);
                                gSc.setValueAtTime(tCenter, 100 + Math.round(8 * userPowerMult));
                                gSc.setValueAtTime(tEnd, 100);
                            }
                        }
                    } catch (eGX) {}

                    try {
                        var gExp = adjFx.addProperty("ADBE Exposure2");
                        if (gExp) {
                            gExp.name = "Glitch Flash Spike";
                            var gExpP = gExp.property("ADBE Exposure2-0003") || gExp.property(3);
                            if (gExpP) {
                                gExpP.setValueAtTime(tStart, 0);
                                gExpP.setValueAtTime(tCenter, Number((1.35 * userBlurMult).toFixed(2)));
                                gExpP.setValueAtTime(tEnd, 0);
                            }
                        }
                    } catch (eGEx) {}
                }

                // 6. SHAKE IMPACT CUT — Heavy Camera Quake Impact + 120% Zoom Thump (Zero Edge Gaps!)
                else if (itemId === "shakeImpactCut") {
                    try {
                        var sXform = adjFx.addProperty("ADBE Geometry2");
                        if (sXform) {
                            sXform.name = "Camera Impact Quake";
                            var sPos = sXform.property("ADBE Geometry2-0002") || sXform.property(2);
                            var sSc = sXform.property("ADBE Geometry2-0003") || sXform.property(3);
                            var sRot = sXform.property("ADBE Geometry2-0007") || sXform.property(8);

                            if (sSc) {
                                sSc.setValueAtTime(tStart, 100);
                                sSc.setValueAtTime(tCenter, 100 + Math.round(22 * userPowerMult));
                                sSc.setValueAtTime(tEnd, 100);
                                try { sSc.setTemporalEaseAtKey(2, [easeIn], [easeOut]); } catch (eSSc) {}
                            }
                            if (sPos && sPos.canSetExpression) {
                                sPos.expression = [
                                    "var t0 = inPoint, tc = (inPoint + outPoint) / 2, t1 = outPoint;",
                                    "var env = (time <= tc) ? linear(time, t0, tc, 0, 1) : easeOut(time, tc, t1, 1, 0);",
                                    "var w = wiggle(32, " + Math.round(65 * userPowerMult) + " * env) - value;",
                                    "value + w;"
                                ].join("\n");
                            }
                            if (sRot && sRot.canSetExpression) {
                                sRot.expression = [
                                    "var t0 = inPoint, tc = (inPoint + outPoint) / 2, t1 = outPoint;",
                                    "var env = (time <= tc) ? linear(time, t0, tc, 0, 1) : easeOut(time, tc, t1, 1, 0);",
                                    "Math.sin((time - t0) * 55) * " + Number((3.2 * userPowerMult).toFixed(1)) + " * env;"
                                ].join("\n");
                            }
                        }
                    } catch (eSX) {}

                    addMirrorTileGuard(adjFx, 85, 150);

                    try {
                        var sBlur = adjFx.addProperty("ADBE Radial Blur");
                        if (sBlur) {
                            sBlur.name = "Impact Blur";
                            try { sBlur.property(4).setValue(2); } catch (eSB1) {}
                            var sbAmt = sBlur.property(1);
                            if (sbAmt) {
                                sbAmt.setValueAtTime(tStart, 0);
                                sbAmt.setValueAtTime(tCenter, Math.round(18 * userBlurMult));
                                sbAmt.setValueAtTime(tEnd, 0);
                            }
                        }
                    } catch (eSB) {}
                }

                // 7. LIGHT FLARE SWEEP — Sweeping Anamorphic Light-Leak Beam Layer + Warm Exposure & Glow Burn Across Cut
                else if (itemId === "lightFlareSweep") {
                    try {
                        var lfExp = adjFx.addProperty("ADBE Exposure2");
                        if (lfExp) {
                            lfExp.name = "Flare Exposure Burn";
                            var lfExpVal = lfExp.property("ADBE Exposure2-0003") || lfExp.property(3);
                            var lfGamVal = lfExp.property("ADBE Exposure2-0005") || lfExp.property(5);
                            if (lfExpVal) {
                                lfExpVal.setValueAtTime(tStart, 0);
                                lfExpVal.setValueAtTime(tCenter, Number((1.45 * userBlurMult).toFixed(2)));
                                lfExpVal.setValueAtTime(tEnd, 0);
                                try { lfExpVal.setTemporalEaseAtKey(2, [easeIn], [easeOut]); } catch (eLFE) {}
                            }
                            if (lfGamVal) {
                                lfGamVal.setValueAtTime(tStart, 1.0);
                                lfGamVal.setValueAtTime(tCenter, 1.25);
                                lfGamVal.setValueAtTime(tEnd, 1.0);
                            }
                        }
                    } catch (eLF1) {}

                    try {
                        var lfBlur = adjFx.addProperty("ADBE Motion Blur");
                        if (lfBlur) {
                            lfBlur.name = "Anamorphic Flare Streak";
                            try { lfBlur.property(1).setValue(90); } catch (eLFB1) {}
                            var lfBLen = lfBlur.property(2);
                            if (lfBLen) {
                                lfBLen.setValueAtTime(tStart, 0);
                                lfBLen.setValueAtTime(tCenter, Math.round(28 * userBlurMult));
                                lfBLen.setValueAtTime(tEnd, 0);
                            }
                        }
                    } catch (eLF2) {}

                    try {
                        var lfXform = adjFx.addProperty("ADBE Geometry2");
                        if (lfXform) {
                            lfXform.name = "Subtle Flare Push";
                            var lfSc = lfXform.property("ADBE Geometry2-0003") || lfXform.property(3);
                            if (lfSc) {
                                lfSc.setValueAtTime(tStart, 100);
                                lfSc.setValueAtTime(tCenter, 100 + Math.round(10 * userPowerMult));
                                lfSc.setValueAtTime(tEnd, 100);
                            }
                        }
                    } catch (eLF3) {}

                    // Spawn Dedicated Sweeping Light-Leak Flare Beam Layer (Screen Blend Mode + Soft Blur + Left->Right Sweep!)
                    try {
                        var flareLayer = comp.layers.addShape();
                        flareLayer.name = "AG Light Flare Beam";
                        flareLayer.label = 11; // Orange
                        flareLayer.inPoint = tStart;
                        flareLayer.outPoint = tEnd;
                        try { flareLayer.blendingMode = BlendingMode.SCREEN; } catch (eFBm) {}
                        try { flareLayer.moveToBeginning(); } catch (eFMv) {}
                        try { flareLayer.transform.anchorPoint.setValue([0, 0]); } catch (eFAp) {}

                        var flFx = flareLayer.property("ADBE Effect Parade");
                        if (flFx) {
                            try {
                                var flCol1 = flFx.addProperty("ADBE Color Control");
                                if (flCol1) {
                                    flCol1.name = "Flare Color";
                                    flCol1.property(1).setValue(accentRgba);
                                }
                            } catch (eFC1) {}
                            try {
                                var flCol2 = flFx.addProperty("ADBE Color Control");
                                if (flCol2) {
                                    flCol2.name = "Glow Color";
                                    flCol2.property(1).setValue(accent2Rgba);
                                }
                            } catch (eFC2) {}
                        }

                        var flRoot = flareLayer.property("ADBE Root Vectors Group");
                        var beamH = comp.height * 2.4;
                        var glowW = Math.max(160, comp.width * 0.46 * userPowerMult);
                        var coreW = Math.max(80, comp.width * 0.20 * userPowerMult);

                        // Group 1 (Top): Inner Core Beam (Color 1: Flare Color)
                        var coreGrp = flRoot.addProperty("ADBE Vector Group");
                        coreGrp.name = "Flare Core Beam";
                        var coreVectors = coreGrp.property("ADBE Vectors Group");
                        var coreRect = coreVectors.addProperty("ADBE Vector Shape - Rect");
                        var coreSz = coreRect.property("ADBE Vector Rect Size") || coreRect.property(2);
                        var corePos = coreRect.property("ADBE Vector Rect Position") || coreRect.property(3);
                        if (coreSz) coreSz.setValue([coreW, beamH]);
                        if (corePos) corePos.setValue([0, 0]);

                        var coreFill = coreVectors.addProperty("ADBE Vector Graphic - Fill");
                        var coreFillCol = coreFill.property("ADBE Vector Fill Color") || coreFill.property(4);
                        var coreFillOp = coreFill.property("ADBE Vector Fill Opacity") || coreFill.property(5);
                        if (coreFillCol) {
                            coreFillCol.setValue(accentRgba);
                            if (coreFillCol.canSetExpression) {
                                coreFillCol.expression = "try { effect(\"Flare Color\")(1); } catch(e) { value; }";
                            }
                        }
                        if (coreFillOp) { try { coreFillOp.setValue(95); } catch (eCFO) {} }
                        try {
                            var cVxf = coreGrp.property("ADBE Vector Transform Group") || coreGrp.property(3);
                            var cRot = cVxf ? (cVxf.property("ADBE Vector Rotation") || cVxf.property(6)) : null;
                            if (cRot) cRot.setValue(-22);
                        } catch (eCRot) {}

                        // Group 2 (Behind Core): Outer Glow Band (Color 2: Glow Color)
                        var glowGrp = flRoot.addProperty("ADBE Vector Group");
                        glowGrp.name = "Outer Glow Band";
                        var glowVectors = glowGrp.property("ADBE Vectors Group");
                        var glowRect = glowVectors.addProperty("ADBE Vector Shape - Rect");
                        var glowSz = glowRect.property("ADBE Vector Rect Size") || glowRect.property(2);
                        var glowPos = glowRect.property("ADBE Vector Rect Position") || glowRect.property(3);
                        if (glowSz) glowSz.setValue([glowW, beamH]);
                        if (glowPos) glowPos.setValue([0, 0]);

                        var glowFill = glowVectors.addProperty("ADBE Vector Graphic - Fill");
                        var glowFillCol = glowFill.property("ADBE Vector Fill Color") || glowFill.property(4);
                        var glowFillOp = glowFill.property("ADBE Vector Fill Opacity") || glowFill.property(5);
                        if (glowFillCol) {
                            glowFillCol.setValue(accent2Rgba);
                            if (glowFillCol.canSetExpression) {
                                glowFillCol.expression = "try { effect(\"Glow Color\")(1); } catch(e) { value; }";
                            }
                        }
                        if (glowFillOp) { try { glowFillOp.setValue(80); } catch (eGFO) {} }
                        try {
                            var gVxf = glowGrp.property("ADBE Vector Transform Group") || glowGrp.property(3);
                            var gRot = gVxf ? (gVxf.property("ADBE Vector Rotation") || gVxf.property(6)) : null;
                            if (gRot) gRot.setValue(-22);
                        } catch (eGRot) {}

                        // Soft Light-Leak Feathering (Directional Blur perpendicular to -22° beam + Gaussian Blur)
                        if (flFx) {
                            try {
                                var dirSoft = flFx.addProperty("ADBE Motion Blur");
                                if (dirSoft) {
                                    dirSoft.name = "Beam Edge Feather";
                                    try { dirSoft.property(1).setValue(68); } catch (eDS1) {}
                                    try { dirSoft.property(2).setValue(Math.round(220 * userBlurMult)); } catch (eDS2) {}
                                }
                            } catch (eDirS) {}

                            try {
                                var gBlur = flFx.addProperty("ADBE Gaussian Blur 2");
                                if (gBlur) {
                                    gBlur.name = "Light Leak Bloom";
                                    try { gBlur.property(1).setValue(Math.round(150 * userBlurMult)); } catch (eGB1) {}
                                }
                            } catch (eGBa) {
                                try {
                                    var bBlur = flFx.addProperty("ADBE Box Blur2");
                                    if (bBlur) {
                                        bBlur.name = "Light Leak Bloom";
                                        try { bBlur.property(1).setValue(Math.round(90 * userBlurMult)); } catch (eBB1) {}
                                    }
                                } catch (eGBb) {}
                            }
                        }

                        // Sweep Position from Left (-25% width) through Center to Right (+125% width) + Opacity Envelope
                        var flXf = flareLayer.property("ADBE Transform Group");
                        if (flXf) {
                            var flPos = flXf.property("ADBE Position");
                            var flOp = flXf.property("ADBE Opacity");
                            if (flPos) {
                                flPos.setValueAtTime(tStart, [-comp.width * 0.25, cy]);
                                flPos.setValueAtTime(tEnd, [comp.width * 1.25, cy]);
                                try {
                                    var flEaseOut = new KeyframeEase(0, 72);
                                    var flEaseIn = new KeyframeEase(0, 78);
                                    flPos.setTemporalEaseAtKey(1, [flEaseOut], [flEaseOut]);
                                    flPos.setTemporalEaseAtKey(2, [flEaseIn], [flEaseIn]);
                                } catch (eFPE) {}
                            }
                            if (flOp) {
                                flOp.setValueAtTime(tStart, 0);
                                flOp.setValueAtTime(tCenter, 100);
                                flOp.setValueAtTime(tEnd, 0);
                                try { flOp.setTemporalEaseAtKey(2, [easeIn], [easeOut]); } catch (eFOE) {}
                            }
                        }
                    } catch (eFlareBeam) {}
                }

                // 8. SPIN VORTEX CUT — Rotational Whip Spin + Scale Boost + Mirror Tile Guard + Spin Blur
                else if (itemId === "spinSlashCut") {
                    try {
                        var spXform = adjFx.addProperty("ADBE Geometry2");
                        if (spXform) {
                            spXform.name = "Vortex Spin";
                            var spSc = spXform.property("ADBE Geometry2-0003") || spXform.property(3);
                            var spRot = spXform.property("ADBE Geometry2-0007") || spXform.property(8);
                            if (spSc) {
                                spSc.setValueAtTime(tStart, 100);
                                spSc.setValueAtTime(tCenter, 100 + Math.round(34 * userPowerMult));
                                spSc.setValueAtTime(tEnd, 100);
                                try { spSc.setTemporalEaseAtKey(2, [easeIn], [easeOut]); } catch (eSpS) {}
                            }
                            if (spRot) {
                                spRot.setValueAtTime(tStart, 0);
                                spRot.setValueAtTime(tCenter, Math.round(22 * userPowerMult));
                                spRot.setValueAtTime(tEnd, 0);
                                try { spRot.setTemporalEaseAtKey(2, [easeIn], [easeOut]); } catch (eSpR) {}
                            }
                        }
                    } catch (eSpX) {}

                    addMirrorTileGuard(adjFx, 82, 165);

                    try {
                        var spBlur = adjFx.addProperty("ADBE Radial Blur");
                        if (spBlur) {
                            spBlur.name = "Vortex Spin Blur";
                            try { spBlur.property(4).setValue(1); } catch (eSpB1) {} // 1 = Spin
                            var spAmt = spBlur.property(1);
                            if (spAmt) {
                                spAmt.setValueAtTime(tStart, 0);
                                spAmt.setValueAtTime(tCenter, Math.round(26 * userBlurMult));
                                spAmt.setValueAtTime(tEnd, 0);
                            }
                        }
                    } catch (eSpB) {}
                }

                // 9. SHUTTER STROBE CUT — 24 FPS Rhythmic Paparazzi Strobe Flash + Micro Scale Jump
                else if (itemId === "shutterStrobeCut") {
                    try {
                        var stExp = adjFx.addProperty("ADBE Exposure2");
                        if (stExp) {
                            stExp.name = "Paparazzi Shutter Strobe";
                            var stExpP = stExp.property("ADBE Exposure2-0003") || stExp.property(3);
                            if (stExpP && stExpP.canSetExpression) {
                                stExpP.expression = [
                                    "var f = Math.floor((time - inPoint) / thisComp.frameDuration);",
                                    "(f % 2 === 0) ? " + Number((2.6 * userBlurMult).toFixed(2)) + " : -0.8;"
                                ].join("\n");
                            }
                        }
                    } catch (eSt1) {}

                    try {
                        var stXform = adjFx.addProperty("ADBE Geometry2");
                        if (stXform) {
                            stXform.name = "Shutter Frame Jump";
                            var stSc = stXform.property("ADBE Geometry2-0003") || stXform.property(3);
                            if (stSc && stSc.canSetExpression) {
                                stSc.expression = [
                                    "var f = Math.floor((time - inPoint) / thisComp.frameDuration);",
                                    "(f % 2 === 0) ? " + (100 + Math.round(14 * userPowerMult)) + " : 100;"
                                ].join("\n");
                            }
                        }
                    } catch (eSt2) {}
                }

                else if (itemId === "chromaticRgbCut") {
                    try {
                        var prXform = adjFx.addProperty("ADBE Geometry2");
                        if (prXform) {
                            prXform.name = "Prism Scale Kick";
                            var prSc = prXform.property("ADBE Geometry2-0003") || prXform.property(3);
                            var prRot = prXform.property("ADBE Geometry2-0007") || prXform.property(8);
                            if (prSc) {
                                prSc.setValueAtTime(tStart, 100);
                                prSc.setValueAtTime(tCenter, 100 + Math.round(20 * userPowerMult));
                                prSc.setValueAtTime(tEnd, 100);
                                try { prSc.setTemporalEaseAtKey(2, [easeIn], [easeOut]); } catch (ePrS) {}
                            }
                            if (prRot) {
                                prRot.setValueAtTime(tStart, 0);
                                prRot.setValueAtTime(tCenter, Number((3.5 * userPowerMult).toFixed(1)));
                                prRot.setValueAtTime(tEnd, 0);
                                try { prRot.setTemporalEaseAtKey(2, [easeIn], [easeOut]); } catch (ePrR) {}
                            }
                        }
                    } catch (ePrX) {}

                    addMirrorTileGuard(adjFx, 88, 155);

                    try {
                        var prBlur = adjFx.addProperty("ADBE Channel Blur");
                        if (prBlur) {
                            prBlur.name = "RGB Prism Split";
                            var prR = prBlur.property(1);
                            var prB = prBlur.property(3);
                            var prEdge = prBlur.property(5);
                            if (prEdge) { try { prEdge.setValue(1); } catch (ePrE) {} }
                            if (prR) {
                                prR.setValueAtTime(tStart, 0);
                                prR.setValueAtTime(tCenter, Math.round(62 * userBlurMult));
                                prR.setValueAtTime(tEnd, 0);
                            }
                            if (prB) {
                                prB.setValueAtTime(tStart, 0);
                                prB.setValueAtTime(tCenter, Math.round(48 * userBlurMult));
                                prB.setValueAtTime(tEnd, 0);
                            }
                        }
                    } catch (ePrB) {}

                    try {
                        var prExp = adjFx.addProperty("ADBE Exposure2");
                        if (prExp) {
                            prExp.name = "Prism Flash Lift";
                            var prExpP = prExp.property("ADBE Exposure2-0003") || prExp.property(3);
                            if (prExpP) {
                                prExpP.setValueAtTime(tStart, 0);
                                prExpP.setValueAtTime(tCenter, Number((0.85 * userBlurMult).toFixed(2)));
                                prExpP.setValueAtTime(tEnd, 0);
                            }
                        }
                    } catch (ePrEx) {}
                }

                else if (itemId === "zineMasterLook") {
                    var targetFps = (boilFps > 0) ? boilFps : 12;
                    try {
                        var postTime = adjFx.addProperty("ADBE Posterize Time");
                        if (postTime) {
                            postTime.name = "Zine Frame Rate (FPS)";
                            var ptFps = postTime.property(1);
                            if (ptFps) ptFps.setValue(targetFps);
                        }
                    } catch (ePT) {}

                    try {
                        var noiseEff = adjFx.addProperty("ADBE Noise");
                        if (noiseEff) {
                            noiseEff.name = "Youth Film Grain";
                            var nAmt = noiseEff.property(1);
                            if (nAmt) nAmt.setValue(userGrainPct);
                        }
                    } catch (eNs) {}

                    addBrushGritAndBoil(
                        adj,
                        "Subtle Frame Grit",
                        (userBorderPx !== null) ? Math.max(0, userBorderPx * 0.35) : 2.0,
                        2.0,
                        35,
                        targetFps,
                        false
                    );
                }
            }

            app.endUndoGroup();
            undoStarted = false;
            return "OK: " + adjName + " created.";
        }

        app.endUndoGroup();
        undoStarted = false;
        return "OK";
    } catch (err) {
        arkaGraphCloseUndoGroup(undoStarted);
        return "ERROR: " + err.toString();
    }
}
