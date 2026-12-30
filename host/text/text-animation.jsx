var PRESET_3D_IDS = {
    "zoomRandom3D": true,
    "zoomRotate3D": true,
    "zoomDive3D": true,
    "spiralVortex": true,
    "scatterExplode": true,
    "billboardFlip3D": true
};

function arkaGraphApplyTextAnimation(presetJSONString) {
    var undoStarted = false;

    try {
        var preset = JSON.parse(presetJSONString);
        var comp;
        var layer = null;
        var layerIndex;
        var animMode;
        var animatorData;
        var fxName;
        var inTag;
        var outTag;
        var inPowerName;
        var inDelayName;
        var outPowerName;
        var outDelayName;
        var is3DPreset;
        var textProps;
        var groupAlignX = 0;
        var groupAlignY = -50;
        var anchor;
        var rect;
        var moreOptions;
        var animators;
        var effectsGroup;
        var markerProp;
        var span;
        var safeDuration;
        var inPower;
        var inDelay;
        var inMarkerTime;
        var inAmountProp;
        var outPower;
        var outDelay;
        var outMarkerTime;
        var outAmountProp;

        var targetLayers = [];
        var appliedCount = 0;
        var failures = [];

        if (!preset) return "ERROR: Invalid text preset data.";

        comp = arkaGraphGetActiveComposition();
        if (!comp) return "ERROR: No active composition found. Please open a composition in After Effects.";

        for (layerIndex = 0; layerIndex < comp.selectedLayers.length; layerIndex++) {
            var candidate = comp.selectedLayers[layerIndex];
            if (candidate instanceof TextLayer && !candidate.locked) {
                targetLayers.push(candidate);
            }
        }

        if (!targetLayers.length) return "ERROR: No unlocked text layer selected. Please select a text layer first.";

        animMode = String(preset.animMode || "both").toLowerCase();
        animatorData = preset.animator || {};
        fxName = preset.name || "Custom";
        inTag = "IN [" + fxName + "]";
        outTag = "OUT [" + fxName + "]";
        inPowerName = "AG: IN Pow [" + fxName + "]";
        inDelayName = "AG: IN Del [" + fxName + "]";
        outPowerName = "AG: OUT Pow [" + fxName + "]";
        outDelayName = "AG: OUT Del [" + fxName + "]";
        is3DPreset = !!PRESET_3D_IDS[preset.id];

        app.beginUndoGroup("ArkaGraph: Apply Pro Text Animation");
        undoStarted = true;

        var reqDur = Number(preset.duration) || 0.6;
        var userPower = (typeof preset.power !== "undefined") ? Number(preset.power) : 100;
        var userDelay = (typeof preset.delay !== "undefined") ? Number(preset.delay) : 35;

        for (layerIndex = 0; layerIndex < targetLayers.length; layerIndex++) {
            layer = targetLayers[layerIndex];
            try {
                if (is3DPreset && preset.id !== "scatterExplode" && !layer.threeDLayer) {
                    layer.threeDLayer = true;
                }

                textProps = layer.property("ADBE Text Properties");
                groupAlignX = 0;
                groupAlignY = -50;

                try {
                    anchor = layer.property("ADBE Anchor Point").value;
                    rect = layer.sourceRectAtTime(comp.time, false);
                    if (rect && rect.width > 0 && rect.height > 0) {
                        groupAlignX = Math.max(-50, Math.min(50, ((anchor[0] - rect.left) / rect.width - 0.5) * 100));
                        groupAlignY = Math.max(-50, Math.min(50, ((anchor[1] - rect.top) / rect.height - 0.5) * 100));
                    }
                } catch (alignError) {
                }

                moreOptions = arkaGraphGetTextProperty(textProps, ["ADBE Text More Options", "More Options"]);
                if (moreOptions) {
                    arkaGraphSetTextProperty(moreOptions, ["ADBE Text Anchor Point Align", "Anchor Point Grouping"], 1);
                    arkaGraphSetTextProperty(moreOptions, ["ADBE Text Grouping Alignment", "Grouping Alignment"], [groupAlignX, groupAlignY]);
                }

                animators = arkaGraphGetTextProperty(textProps, ["ADBE Text Animators", "Animators"]);
                if (!animators) {
                    failures.push(layer.name + ": Text animators group unavailable.");
                    continue;
                }

                effectsGroup = layer.property("ADBE Effect Parade");
                markerProp = layer.property("ADBE Marker") || layer.property("Marker");

                if (animMode === "in" || animMode === "both") {
                    arkaGraphRemoveTextPresetPhase(animators, effectsGroup, markerProp, fxName, "IN");
                }
                if (animMode === "out" || animMode === "both") {
                    arkaGraphRemoveTextPresetPhase(animators, effectsGroup, markerProp, fxName, "OUT");
                }

                span = layer.outPoint - layer.inPoint;
                var maxAllowed = (animMode === "both") ? Math.max(0.2, (span - 0.1) * 0.45) : Math.max(0.2, span * 0.85);
                safeDuration = Math.min(reqDur, maxAllowed);

                if (preset.id === "typewriterCursor") {
                    var srcDoc = layer.property("ADBE Text Properties").property("ADBE Text Document");
                    var curAccentRgb = preset.accentRgb || [0, 0.77, 0.65, 1];
                    var cursorMetrics = arkaGraphMeasureTypewriterCursor(layer, comp.time);
                    var cursorLayerName = "AG: Cursor [" + fxName + "]";

                    if (srcDoc && srcDoc.expression && srcDoc.expression.indexOf("Cursor") !== -1) {
                        srcDoc.expression = "";
                    }
                    if (effectsGroup) {
                        for (var efIdx = effectsGroup.numProperties; efIdx >= 1; efIdx--) {
                            var efName = effectsGroup.property(efIdx).name;
                            if (efName.indexOf("[" + fxName + "]") !== -1) {
                                effectsGroup.property(efIdx).remove();
                            }
                        }
                    }
                    if (animators) {
                        for (var anIdx = animators.numProperties; anIdx >= 1; anIdx--) {
                            var aName = animators.property(anIdx).name;
                            if (aName.indexOf("[" + fxName + "]") !== -1) {
                                animators.property(anIdx).remove();
                            }
                        }
                    }
                    for (var clIdx = comp.numLayers; clIdx >= 1; clIdx--) {
                        var oldCur = comp.layer(clIdx);
                        if (oldCur && oldCur.parent === layer && oldCur.name === cursorLayerName) {
                            oldCur.remove();
                        }
                    }

                    if (animMode === "in" || animMode === "both") {
                        inMarkerTime = arkaGraphGetSafeTextMarkerTime(markerProp, layer.inPoint + safeDuration, false);
                        arkaGraphAddTextMarker(markerProp, inMarkerTime, inTag);
                    }
                    if (animMode === "out" || animMode === "both") {
                        outMarkerTime = arkaGraphGetSafeTextMarkerTime(markerProp, layer.outPoint - safeDuration, true);
                        arkaGraphAddTextMarker(markerProp, outMarkerTime, outTag);
                    }

                    if (effectsGroup) {
                        var inBlinkRate = effectsGroup.addProperty("ADBE Slider Control");
                        inBlinkRate.name = "AG: Cursor Blink Rate [" + fxName + "]";
                        inBlinkRate.property("Slider").setValue(Math.max(0.1, Number(preset.cursorBlinkRate) || 3.0));

                        var inSymbol = effectsGroup.addProperty("ADBE Slider Control");
                        inSymbol.name = "AG: Cursor Symbol [" + fxName + "]";
                        var symVal = (preset.cursorChar === "_") ? 2 : ((preset.cursorChar === "\u2588" || preset.cursorChar === "█") ? 3 : ((preset.cursorChar === "" || preset.cursorChar === "none") ? 4 : 1));
                        inSymbol.property("Slider").setValue(symVal);

                        var inStable = effectsGroup.addProperty("ADBE Checkbox Control");
                        inStable.name = "AG: Stable Position [" + fxName + "]";
                        var isStable = (typeof preset.cursorStable !== "undefined") ? (preset.cursorStable ? 1 : 0) : 1;
                        inStable.property("Checkbox").setValue(isStable);

                        var inMatchColor = effectsGroup.addProperty("ADBE Checkbox Control");
                        inMatchColor.name = "AG: Match Text Color [" + fxName + "]";
                        inMatchColor.property("Checkbox").setValue((preset.cursorColorMode === "accent" || preset.cursorColorMode === "custom") ? 0 : 1);

                        var inColor = effectsGroup.addProperty("ADBE Color Control");
                        inColor.name = "AG: Cursor Color [" + fxName + "]";
                        inColor.property("Color").setValue(curAccentRgb);
                    }

                    var outTagOrNull = (animMode === "out" || animMode === "both") ? outTag : null;
                    var revealAnim = animators.addProperty("ADBE Text Animator");
                    revealAnim.name = "AG: Typewriter Reveal [" + fxName + "]";
                    var revealProps = revealAnim.property("ADBE Text Animator Properties");
                    var revealOp = revealProps.addProperty("ADBE Text Opacity");
                    if (revealOp) {
                        try { revealOp.setValue(0); } catch (eRO) {}
                    }
                    var revealSel = revealAnim.property("ADBE Text Selectors").addProperty("ADBE Text Expressible Selector");
                    var revealAmt = arkaGraphGetTextProperty(revealSel, ["ADBE Text Expressible Amount", "Amount"]);
                    if (revealAmt && revealAmt.canSetExpression) {
                        revealAmt.expression = arkaGraphBuildTypewriterRevealExpression(inTag, outTagOrNull);
                    }

                    var cursorLayer = comp.layers.addText("");
                    cursorLayer.name = cursorLayerName;
                    cursorLayer.startTime = layer.startTime;
                    cursorLayer.inPoint = layer.inPoint;
                    cursorLayer.outPoint = layer.outPoint;
                    cursorLayer.threeDLayer = !!layer.threeDLayer;
                    cursorLayer.moveBefore(layer);
                    cursorLayer.parent = layer;
                    try { cursorLayer.label = 9; } catch (eCurLab) {}

                    var curTextProps = cursorLayer.property("ADBE Text Properties");
                    var curSrcDoc = curTextProps.property("ADBE Text Document");
                    if (curSrcDoc && curSrcDoc.canSetExpression) {
                        curSrcDoc.expression = arkaGraphBuildTypewriterCursorLayerSourceExpression(inTag, outTagOrNull, fxName);
                    }

                    var curAnims = curTextProps.property("ADBE Text Animators");
                    var hideAnim = curAnims.addProperty("ADBE Text Animator");
                    hideAnim.name = "AG: Show Active Cursor";
                    var hideOp = hideAnim.property("ADBE Text Animator Properties").addProperty("ADBE Text Opacity");
                    if (hideOp) {
                        try { hideOp.setValue(0); } catch (eHO) {}
                    }
                    var hideSel = hideAnim.property("ADBE Text Selectors").addProperty("ADBE Text Expressible Selector");
                    var hideAmt = arkaGraphGetTextProperty(hideSel, ["ADBE Text Expressible Amount", "Amount"]);
                    if (hideAmt && hideAmt.canSetExpression) {
                        hideAmt.expression = arkaGraphBuildTypewriterCursorLayerSelectorExpression(inTag, outTagOrNull, fxName);
                    }

                    var curColAnim = curAnims.addProperty("ADBE Text Animator");
                    curColAnim.name = "AG: Cursor Fill";
                    var curFill = curColAnim.property("ADBE Text Animator Properties").addProperty("ADBE Text Fill Color");
                    if (curFill) {
                        try { curFill.setValue(curAccentRgb); } catch (eCF) {}
                        if (curFill.canSetExpression) {
                            curFill.expression = arkaGraphBuildTypewriterCursorLayerColorExpression(fxName, curAccentRgb);
                        }
                    }
                    var curColSel = curColAnim.property("ADBE Text Selectors").addProperty("ADBE Text Expressible Selector");
                    var curColAmt = arkaGraphGetTextProperty(curColSel, ["ADBE Text Expressible Amount", "Amount"]);
                    if (curColAmt && curColAmt.canSetExpression) {
                        curColAmt.expression = arkaGraphBuildTypewriterCursorLayerFillAmountExpression(fxName);
                    }

                    var curXf = cursorLayer.property("ADBE Transform Group");
                    if (curXf) {
                        try {
                            curXf.property("ADBE Anchor Point").expression = "thisLayer.parent.transform.anchorPoint.value;";
                            curXf.property("ADBE Position").expression = arkaGraphBuildTypewriterCursorLayerPositionExpression(fxName, cursorMetrics);
                            curXf.property("ADBE Scale").setValue(layer.threeDLayer ? [100, 100, 100] : [100, 100]);
                            curXf.property("ADBE Rotate Z").setValue(0);
                            if (layer.threeDLayer) {
                                curXf.property("ADBE Orientation").setValue([0, 0, 0]);
                                curXf.property("ADBE Rotate X").setValue(0);
                                curXf.property("ADBE Rotate Y").setValue(0);
                            }
                        } catch (eCurXf) {}
                    }

                    cursorLayer.selected = false;
                    layer.selected = true;
                    appliedCount++;
                    continue;
                }

                if (animMode === "in" || animMode === "both") {
                    if (effectsGroup) {
                        inPower = effectsGroup.addProperty("ADBE Slider Control");
                        inPower.name = inPowerName;
                        inPower.property("Slider").setValue(userPower);

                        inDelay = effectsGroup.addProperty("ADBE Slider Control");
                        inDelay.name = inDelayName;
                        inDelay.property("Slider").setValue(userDelay);
                    }

                    inMarkerTime = arkaGraphGetSafeTextMarkerTime(markerProp, layer.inPoint + safeDuration, false);
                    arkaGraphAddTextMarker(markerProp, inMarkerTime, inTag);

                    if (preset.id === "scatterExplode") {
                        arkaGraphAddScatterPositionAnimator(animators, fxName, "IN", false, inPowerName, inDelayName, inTag);
                    }
                    if (preset.id === "ransomSlap") {
                        arkaGraphAddRansomTiltAnimator(animators, fxName, "IN", Number(preset.staticRandomTilt) || 8);
                    }

                    inAmountProp = arkaGraphBuildTextSubAnimator(animators, fxName, preset, animatorData, "IN", false, is3DPreset);
                    if (inAmountProp && inAmountProp.canSetExpression) {
                        inAmountProp.expression = arkaGraphBuildInAmountExpression(inTag, preset.id, inPowerName, inDelayName);
                    }
                }

                if (animMode === "out" || animMode === "both") {
                    if (effectsGroup) {
                        outPower = effectsGroup.addProperty("ADBE Slider Control");
                        outPower.name = outPowerName;
                        outPower.property("Slider").setValue(userPower);

                        outDelay = effectsGroup.addProperty("ADBE Slider Control");
                        outDelay.name = outDelayName;
                        outDelay.property("Slider").setValue(userDelay);
                    }

                    outMarkerTime = arkaGraphGetSafeTextMarkerTime(markerProp, layer.outPoint - safeDuration, true);
                    arkaGraphAddTextMarker(markerProp, outMarkerTime, outTag);

                    if (preset.id === "scatterExplode") {
                        arkaGraphAddScatterPositionAnimator(animators, fxName, "OUT", true, outPowerName, outDelayName, outTag);
                    }

                    outAmountProp = arkaGraphBuildTextSubAnimator(animators, fxName, preset, animatorData, "OUT", true, is3DPreset);
                    if (outAmountProp && outAmountProp.canSetExpression) {
                        outAmountProp.expression = arkaGraphBuildOutAmountExpression(outTag, preset.id, outPowerName, outDelayName);
                    }
                }

                appliedCount++;
            } catch (layerErr) {
                failures.push(layer.name + ": " + layerErr.toString());
            }
        }

        app.endUndoGroup();
        undoStarted = false;
        if (!appliedCount) {
            return "ERROR: " + (failures.length ? failures.join(" | ") : "Failed to apply text animation.");
        }
        return "OK: Text animation applied to " + appliedCount + " layer(s).";
    } catch (e) {
        arkaGraphCloseUndoGroup(undoStarted);
        return "ERROR: " + e.toString();
    }
}

function arkaGraphRemoveTextPresetPhase(animators, effectsGroup, markerProp, fxName, phase) {
    var targetName = "[" + fxName + "]";
    var animatorIndex;
    var animatorName;
    var effectIndex;
    var effectName;
    var markerIndex;
    var markerComment;

    if (animators) {
        for (animatorIndex = animators.numProperties; animatorIndex >= 1; animatorIndex--) {
            animatorName = animators.property(animatorIndex).name;
            if (animatorName.indexOf(targetName) !== -1 && animatorName.indexOf("(" + phase + ")") !== -1) {
                animators.property(animatorIndex).remove();
            }
        }
    }

    if (effectsGroup) {
        for (effectIndex = effectsGroup.numProperties; effectIndex >= 1; effectIndex--) {
            effectName = effectsGroup.property(effectIndex).name;
            if (effectName.indexOf("AG: " + phase) !== -1 && effectName.indexOf(targetName) !== -1) {
                effectsGroup.property(effectIndex).remove();
            }
        }
    }

    if (markerProp) {
        for (markerIndex = markerProp.numKeys; markerIndex >= 1; markerIndex--) {
            markerComment = markerProp.keyValue(markerIndex).comment;
            if (markerComment && markerComment.indexOf(phase + " " + targetName) === 0) {
                markerProp.removeKey(markerIndex);
            }
        }
    }
}

function arkaGraphGetSafeTextMarkerTime(markerProp, targetTime, isOutPhase) {
    var safeTime = targetTime;
    var offset = isOutPhase ? -0.05 : 0.05;
    var maxTries = 30;
    var collision;
    var markerIndex;
    var existingTime;

    if (!markerProp || markerProp.numKeys === 0) return targetTime;

    while (maxTries-- > 0) {
        collision = false;
        for (markerIndex = 1; markerIndex <= markerProp.numKeys; markerIndex++) {
            existingTime = markerProp.keyTime(markerIndex);
            if (Math.abs(existingTime - safeTime) < 0.04) {
                safeTime += offset;
                collision = true;
                break;
            }
        }
        if (!collision) break;
    }

    return safeTime;
}

function arkaGraphBuildTextSubAnimator(animators, fxName, preset, animatorData, phaseSuffix, isOutPhase, is3DPreset) {
    var animator = animators.addProperty("ADBE Text Animator");
    var animatorProps;
    var selectors;
    var targetPosition;
    var rotationValue;
    var rotationXValue;
    var rotationYValue;
    var orientation;
    var orientationValue;
    var zValue;
    var selector;
    var amountProp;

    animator.name = "AG: " + fxName + " (" + phaseSuffix + ")";
    animatorProps = arkaGraphGetTextProperty(animator, ["ADBE Text Animator Properties", "Properties"]);
    selectors = arkaGraphGetTextProperty(animator, ["ADBE Text Selectors", "Selectors"]);

    if (animatorData.position instanceof Array && preset.id !== "scatterExplode") {
        targetPosition = [animatorData.position[0], animatorData.position[1], animatorData.position[2] || 0];
        if (isOutPhase) {
            if (preset.id === "gravityCrush") {
                targetPosition[1] = -targetPosition[1];
            }
            if (preset.id === "shinobiStrike" || preset.id === "whipSwing" || preset.id === "datamoshTear") {
                targetPosition[0] = -targetPosition[0];
                targetPosition[1] = -targetPosition[1];
            }
        }
        arkaGraphAddTextAnimatorProperty(animatorProps, ["ADBE Text Position 3D", "ADBE Text Position"], targetPosition);
    }

    if (animatorData.scale instanceof Array) {
        arkaGraphAddTextAnimatorProperty(animatorProps, ["ADBE Text Scale 3D", "ADBE Text Scale"], animatorData.scale);
    } else if (preset.id === "scatterExplode") {
        arkaGraphAddTextAnimatorProperty(animatorProps, ["ADBE Text Scale", "Scale"], [0, 0]);
    }

    if (typeof animatorData.opacity !== "undefined") {
        arkaGraphAddTextAnimatorProperty(animatorProps, ["ADBE Text Opacity"], Number(animatorData.opacity));
    } else if (preset.id === "scatterExplode") {
        arkaGraphAddTextAnimatorProperty(animatorProps, ["ADBE Text Opacity"], 0);
    }

    if (typeof animatorData.tracking !== "undefined") {
        arkaGraphAddTextAnimatorProperty(animatorProps, ["ADBE Text Tracking Amount", "ADBE Text Tracking"], Number(animatorData.tracking));
    }

    if (animatorData.blur instanceof Array) {
        arkaGraphAddTextAnimatorProperty(animatorProps, ["ADBE Text Blur", "Blur"], [Number(animatorData.blur[0] || 0), Number(animatorData.blur[1] || 0)]);
    }

    if (typeof animatorData.skew !== "undefined") {
        var skewVal = Number(animatorData.skew);
        if (isOutPhase) skewVal = -skewVal;
        arkaGraphAddTextAnimatorProperty(animatorProps, ["ADBE Text Skew", "Skew"], skewVal);
    }

    if (typeof animatorData.skewAxis !== "undefined") {
        arkaGraphAddTextAnimatorProperty(animatorProps, ["ADBE Text Skew Axis", "Skew Axis"], Number(animatorData.skewAxis));
    }

    if (typeof animatorData.rotation !== "undefined") {
        rotationValue = Number(animatorData.rotation);
        if (isOutPhase && (preset.id === "chaoticRandom" || preset.id === "scatterExplode" || preset.id === "spiralVortex" || preset.id === "whipSwing" || preset.id === "zoomRotate3D" || preset.id === "swingingRotate")) {
            rotationValue = -rotationValue;
        }
        arkaGraphAddTextAnimatorProperty(animatorProps, ["ADBE Text Rotation", "Rotation"], rotationValue);
    }

    if (typeof animatorData.rotationX !== "undefined") {
        rotationXValue = Number(animatorData.rotationX);
        if (isOutPhase && (preset.id === "zoomRotate3D" || preset.id === "zoomDive3D" || preset.id === "billboardFlip3D")) {
            rotationXValue = -rotationXValue;
        }
        arkaGraphAddTextAnimatorProperty(animatorProps, ["ADBE Text Rotation X", "Rotation X"], rotationXValue);
    }

    if (typeof animatorData.rotationY !== "undefined") {
        rotationYValue = Number(animatorData.rotationY);
        if (isOutPhase && preset.id === "zoomRotate3D") {
            rotationYValue = -rotationYValue;
        }
        arkaGraphAddTextAnimatorProperty(animatorProps, ["ADBE Text Rotation Y", "Rotation Y"], rotationYValue);
    }

    if (typeof animatorData.orientation !== "undefined" && is3DPreset) {
        orientation = animatorData.orientation;
        orientationValue = [Number(orientation[0] || 0), Number(orientation[1] || 0), Number(orientation[2] || 0)];
        if (isOutPhase) {
            orientationValue[0] = -orientationValue[0];
            orientationValue[1] = -orientationValue[1];
            orientationValue[2] = -orientationValue[2];
        }
        arkaGraphAddTextAnimatorProperty(animatorProps, ["ADBE Text Orientation", "Orientation"], orientationValue);
    }

    if (is3DPreset && preset.id === "zoomRandom3D" && typeof animatorData.positionZ !== "undefined") {
        zValue = Number(animatorData.positionZ);
        if (isOutPhase) zValue = -zValue;
        arkaGraphAddTextAnimatorProperty(animatorProps, ["ADBE Text Position 3D", "ADBE Text Position"], [0, 0, zValue]);
    }

    selector = selectors.addProperty("ADBE Text Expressible Selector");
    selector.name = "ArkaGraph Engine";
    if (preset.advanced && preset.advanced.basedOn) {
        try {
            var basedOnProp = arkaGraphGetTextProperty(selector, ["ADBE Text Expressible Based On", "Based On"]);
            if (basedOnProp) basedOnProp.setValue(Number(preset.advanced.basedOn));
        } catch (basedOnErr) {}
    }
    amountProp = arkaGraphGetTextProperty(selector, ["ADBE Text Expressible Amount", "Amount"]);
    if (!amountProp) {
        try {
            amountProp = selector.property(2);
        } catch (amountError) {
        }
    }

    return amountProp;
}

function arkaGraphAddScatterPositionAnimator(animators, fxName, phase, isOutPhase, powerName, delayName, tag) {
    var animator = animators.addProperty("ADBE Text Animator");
    var animatorProps;
    var selectors;
    var selector;
    var amountProp;

    animator.name = "AG: " + fxName + " (" + phase + ") [Scatter]";
    animatorProps = arkaGraphGetTextProperty(animator, ["ADBE Text Animator Properties", "Properties"]);
    arkaGraphAddTextAnimatorProperty(animatorProps, ["ADBE Text Position", "Position"], [100, 100]);

    selectors = arkaGraphGetTextProperty(animator, ["ADBE Text Selectors", "Selectors"]);
    selector = selectors.addProperty("ADBE Text Expressible Selector");
    selector.name = "ArkaGraph Scatter Engine";
    amountProp = arkaGraphGetTextProperty(selector, ["ADBE Text Expressible Amount", "Amount"]);
    if (!amountProp) {
        try {
            amountProp = selector.property(2);
        } catch (amountError) {
        }
    }
    if (amountProp) {
        amountProp.expression = arkaGraphBuildScatterExplodeExpression(tag, isOutPhase, powerName, delayName);
    }
}

function arkaGraphAddRansomTiltAnimator(animators, fxName, phase, tiltDeg) {
    var animator = animators.addProperty("ADBE Text Animator");
    animator.name = "AG: " + fxName + " (" + phase + ") [Cutout Tilt]";
    var animatorProps = arkaGraphGetTextProperty(animator, ["ADBE Text Animator Properties", "Properties"]);
    arkaGraphAddTextAnimatorProperty(animatorProps, ["ADBE Text Rotation", "Rotation"], Number(tiltDeg || 8));

    var selectors = arkaGraphGetTextProperty(animator, ["ADBE Text Selectors", "Selectors"]);
    var selector = selectors.addProperty("ADBE Text Expressible Selector");
    selector.name = "ArkaGraph Cutout Tilt";
    var amountProp = arkaGraphGetTextProperty(selector, ["ADBE Text Expressible Amount", "Amount"]);
    if (!amountProp) {
        try { amountProp = selector.property(2); } catch (e) {}
    }
    if (amountProp && amountProp.canSetExpression) {
        amountProp.expression =
            "seedRandom(textIndex * 97 + index * 13, true);\n" +
            "var r = random(-100, 100);\n" +
            "[r, r, r];";
    }
}
