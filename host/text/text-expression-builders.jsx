function arkaGraphIsSpringTextPreset(presetId) {
    return presetId === "swingingRotate" || presetId === "rubberBand" || presetId === "retailElasticPop" || presetId === "marqueeSnapBounce";
}

function arkaGraphIsPopTextPreset(presetId) {
    return presetId === "overshootPop" || presetId === "chaoticRandom" || presetId === "shinobiStrike" || presetId === "spinPop" || presetId === "floatPop" || presetId === "scatterExplode" || presetId === "magneticSnap" || presetId === "spiralVortex" || presetId === "zoomDive3D" || presetId === "whipSwing" || presetId === "zoomRandom3D" || presetId === "zoomRotate3D" || presetId === "ransomSlap" || presetId === "nikeWhipPunch" || presetId === "billboardFlip3D" || presetId === "squashAdStamp" || presetId === "kineticItalicRush" || presetId === "flashAdSnap";
}

function arkaGraphIsRandomTextPreset(presetId) {
    return presetId === "chaoticRandom" || presetId === "cyberCoding" || presetId === "cyberDataGlitch" || presetId === "scatterExplode" || presetId === "neonPulse" || presetId === "datamoshTear" || presetId === "zoomRandom3D" || presetId === "ransomSlap" || presetId === "cinemaFadeDrift";
}

function arkaGraphIsStepTextPreset(presetId) {
    return presetId === "cyberCoding" || presetId === "cyberDataGlitch" || presetId === "neonPulse" || presetId === "datamoshTear";
}

function arkaGraphBuildInAmountExpression(inTag, presetId, powerName, delayName) {
    var isSpring = arkaGraphIsSpringTextPreset(presetId);
    var isPop = arkaGraphIsPopTextPreset(presetId);
    var isRandom = arkaGraphIsRandomTextPreset(presetId);
    var isStep = arkaGraphIsStepTextPreset(presetId);
    var isPosterize12 = (presetId === "ransomSlap");
    var isBrushSlam = (presetId === "brushSlam");

    return [
        "var v = 0;",
        "try {",
        "  var inT = null;",
        "  for (var i = 1; i <= marker.numKeys; i++) {",
        "    if (marker.key(i).comment === '" + inTag + "') { inT = marker.key(i).time; break; }",
        "  }",
        "  if (inT !== null) {",
        "    v = 100;",
        "    var power = 100; var delayMs = 35;",
        "    try { power = effect('" + powerName + "')(1); delayMs = effect('" + delayName + "')(1); } catch(err) {}",
        "    var markerDur = Math.max(0.01, inT - thisLayer.inPoint);",
        "    var myDelay = 0; var totalDelay = 0;",
        "    var isStep = " + isStep + ";",
        "    var maxStagger = markerDur * 0.7;",
        "    var delayRatio = Math.max(0, Math.min(100, delayMs)) / 100;",
        "    if (" + isRandom + ") {",
        "      seedRandom(textIndex, true);",
        "      totalDelay = maxStagger * Math.min(1, delayRatio * 1.25);",
        "      myDelay = random(0, totalDelay);",
        "    } else if (isStep) {",
        "      totalDelay = Math.max(0.02, maxStagger * Math.min(1, Math.max(0.05, delayRatio * 1.3)));",
        "      myDelay = (textTotal > 1) ? ((textIndex - 1) * (totalDelay / (textTotal - 1))) : 0;",
        "    } else {",
        "      totalDelay = Math.min(maxStagger, (textTotal - 1) * (delayMs / 1000));",
        "      myDelay = (textTotal > 1) ? ((textIndex - 1) * (totalDelay / (textTotal - 1))) : 0;",
        "    }",
        "    var durIn = Math.max(0.05, markerDur - totalDelay);",
        "    var evalTime = " + (isPosterize12 ? "(Math.floor(time * 12) / 12)" : "time") + ";",
        "    var t = evalTime - thisLayer.inPoint - myDelay;",
        "    if (t >= 0 && t < durIn) {",
        "      var p = t / durIn;",
        "      var popMult = Math.max(0.1, power / 100);",
        "      if (isStep) {",
        "        v = 0;",
        "      } else if (" + isBrushSlam + ") {",
        "        var pSlam = Math.min(1, p * 1.45);",
        "        var slam = (pSlam < 1) ? (1 - Math.pow(1 - pSlam, 5)) * (1 + 0.03 * popMult) : (1 + (0.03 * popMult) * Math.max(0, 1 - (p - 0.68) * 3.5));",
        "        v = 100 - (slam * 100);",
        "      } else if (" + isSpring + ") {",
        "        var bounce = Math.cos(t * (1.5 * popMult) * 2 * Math.PI / durIn) * Math.exp(-t * (4.0 / Math.max(0.2, popMult)) / durIn) * popMult;",
        "        v = 100 - ((1 - bounce) * 100);",
        "      } else if (" + isPop + ") {",
        "        var c1 = 1.70158 * popMult; var c3 = c1 + 1;",
        "        var pp = p - 1;",
        "        v = 100 - ((1 + c3 * Math.pow(pp, 3) + c1 * Math.pow(pp, 2)) * 100);",
        "      } else {",
        "        var easeExp = Math.max(1, (power / 100) * 4);",
        "        v = 100 - ((1 - Math.pow(1 - Math.min(1, p), easeExp)) * 100);",
        "      }",
        "    } else if (t >= durIn) { v = 0; }",
        "  }",
        "} catch(e) { v = 0; }",
        "[v, v, v];"
    ].join("\n");
}

function arkaGraphBuildOutAmountExpression(outTag, presetId, powerName, delayName) {
    var isSpring = arkaGraphIsSpringTextPreset(presetId);
    var isPop = arkaGraphIsPopTextPreset(presetId);
    var isRandom = arkaGraphIsRandomTextPreset(presetId);
    var isStep = arkaGraphIsStepTextPreset(presetId);
    var isPosterize12 = (presetId === "ransomSlap");

    return [
        "var v = 0;",
        "try {",
        "  var outT = null;",
        "  for (var i = 1; i <= marker.numKeys; i++) {",
        "    if (marker.key(i).comment === '" + outTag + "') { outT = marker.key(i).time; break; }",
        "  }",
        "  if (outT !== null) {",
        "    var power = 100; var delayMs = 35;",
        "    try { power = effect('" + powerName + "')(1); delayMs = effect('" + delayName + "')(1); } catch(err) {}",
        "    var markerDur = Math.max(0.01, thisLayer.outPoint - outT);",
        "    var myDelay = 0; var totalDelay = 0;",
        "    var isStep = " + isStep + ";",
        "    var maxStagger = markerDur * 0.7;",
        "    var delayRatio = Math.max(0, Math.min(100, delayMs)) / 100;",
        "    if (" + isRandom + ") {",
        "      seedRandom(textIndex + 999, true);",
        "      totalDelay = maxStagger * Math.min(1, delayRatio * 1.25);",
        "      myDelay = random(0, totalDelay);",
        "    } else if (isStep) {",
        "      totalDelay = Math.max(0.02, maxStagger * Math.min(1, Math.max(0.05, delayRatio * 1.3)));",
        "      myDelay = (textTotal > 1) ? ((textIndex - 1) * (totalDelay / (textTotal - 1))) : 0;",
        "    } else {",
        "      totalDelay = Math.min(maxStagger, (textTotal - 1) * (delayMs / 1000));",
        "      myDelay = (textTotal > 1) ? ((textIndex - 1) * (totalDelay / (textTotal - 1))) : 0;",
        "    }",
        "    var durOut = Math.max(0.05, markerDur - totalDelay);",
        "    var evalTime = " + (isPosterize12 ? "(Math.floor(time * 12) / 12)" : "time") + ";",
        "    var tOut = evalTime - outT - myDelay;",
        "    if (tOut > 0) {",
        "      var p = Math.min(1, tOut / durOut);",
        "      var popMult = Math.max(0.1, power / 100);",
        "      var easeExp = Math.max(1, popMult * 3);",
        "      if (isStep) {",
        "        v = 100;",
        "      } else if (" + isSpring + " || " + isPop + ") {",
        "        var popPower = popMult * 0.45;",
        "        v = (Math.pow(p, easeExp) - Math.sin(p * Math.PI) * popPower) * 100;",
        "      } else {",
        "        v = Math.pow(p, easeExp) * 100;",
        "      }",
        "    }",
        "  }",
        "} catch(e) { v = 0; }",
        "[v, v, v];"
    ].join("\n");
}

function arkaGraphBuildScatterExplodeExpression(tag, isOutPhase, powerName, delayName) {
    return [
        "var v = " + (isOutPhase ? "0" : "100") + ";",
        "try {",
        "  var power = 100; var delayMs = 35;",
        "  try { power = effect('" + powerName + "')(1); delayMs = effect('" + delayName + "')(1); } catch(e) {}",
        "  var tMarker = null;",
        "  for (var i = 1; i <= marker.numKeys; i++) {",
        "    if (marker.key(i).comment === '" + tag + "') { tMarker = marker.key(i).time; break; }",
        "  }",
        "  if (tMarker !== null) {",
        "    var markerDur = Math.max(0.01, " + (isOutPhase ? "thisLayer.outPoint - tMarker" : "tMarker - thisLayer.inPoint") + ");",
        "    seedRandom(textIndex + " + (isOutPhase ? "999" : "0") + ", true);",
        "    var delayRatio = Math.max(0, Math.min(100, delayMs)) / 100;",
        "    var totalDelay = markerDur * 0.7 * Math.min(1, Math.max(0.05, delayRatio * 1.25));",
        "    var myDelay = random(0, totalDelay);",
        "    var dur = Math.max(0.05, markerDur - totalDelay);",
        "    var t = time - " + (isOutPhase ? "tMarker" : "thisLayer.inPoint") + " - myDelay;",
        "    if (t >= 0) {",
        "      var p = Math.min(1, t / dur);",
        "      var popMult = Math.max(0.1, power / 100);",
        "      if (" + isOutPhase + ") {",
        "        var popPower = popMult * 0.45;",
        "        v = (Math.pow(p, 4) - Math.sin(p * Math.PI) * popPower) * 100;",
        "      } else {",
        "        var c1 = 1.70158 * popMult; var c3 = c1 + 1;",
        "        var pp = p - 1;",
        "        v = 100 - ((1 + c3 * Math.pow(pp, 3) + c1 * Math.pow(pp, 2)) * 100);",
        "      }",
        "    }",
        "  }",
        "  seedRandom(textIndex + " + (isOutPhase ? "777" : "111") + ", true);",
        "  var mult = power / 100;",
        "  var rx = random(-800, 800) * mult;",
        "  var ry = random(-500, 500) * mult;",
        "  var rz = random(-300, 300) * mult;",
        "  [rx * (v / 100), ry * (v / 100), rz * (v / 100)];",
        "} catch(e) { [0, 0, 0]; }"
    ].join("\n");
}

function arkaGraphBuildTypewriterCountSnippet(inTag, outTag, lenExpr) {
    return [
        'var inTag = "' + inTag + '";',
        'var outTag = ' + (outTag ? ('"' + outTag + '"') : 'null') + ';',
        'var tIn = null; var tOut = null;',
        'for (var i = 1; i <= marker.numKeys; i++) {',
        '  if (marker.key(i).comment === inTag) tIn = marker.key(i).time;',
        '  if (outTag !== null && marker.key(i).comment === outTag) tOut = marker.key(i).time;',
        '}',
        'var tStart = thisLayer.inPoint;',
        'var durIn = (tIn !== null) ? Math.max(0.04, tIn - tStart) : 1.4;',
        'var t = time - tStart;',
        'var numChars = ' + lenExpr + ';',
        'var count = 0;',
        'if (t < 0) {',
        '  count = 0;',
        '} else if (t < durIn) {',
        '  count = Math.floor((t / durIn) * numChars);',
        '} else {',
        '  count = numChars;',
        '}',
        'if (outTag !== null && tOut !== null && time > tOut) {',
        '  var durOut = Math.max(0.04, thisLayer.outPoint - tOut);',
        '  var pOut = (time - tOut) / durOut;',
        '  count = Math.floor((1 - Math.min(1, pOut)) * numChars);',
        '}',
        'count = Math.max(0, Math.min(numChars, count));',
        'var isTyping = (t >= 0 && t < durIn);',
        'var isOut = (outTag !== null && tOut !== null && time >= tOut);'
    ].join('\n');
}

function arkaGraphBuildTypewriterRevealExpression(inTag, outTag) {
    return [
        arkaGraphBuildTypewriterCountSnippet(inTag, outTag, 'textTotal'),
        '(textIndex <= count) ? 0 : 100;'
    ].join('\n');
}

function arkaGraphBuildTypewriterCursorLayerSourceExpression(inTag, outTag, fxName) {
    return [
        'var pLayer = thisLayer.parent;',
        'var src = pLayer.text.sourceText;',
        'var fullText = String(src.value);',
        'var inTag = "' + inTag + '";',
        'var outTag = ' + (outTag ? ('"' + outTag + '"') : 'null') + ';',
        'var tIn = null; var tOut = null;',
        'for (var i = 1; i <= pLayer.marker.numKeys; i++) {',
        '  if (pLayer.marker.key(i).comment === inTag) tIn = pLayer.marker.key(i).time;',
        '  if (outTag !== null && pLayer.marker.key(i).comment === outTag) tOut = pLayer.marker.key(i).time;',
        '}',
        'var tStart = pLayer.inPoint;',
        'var durIn = (tIn !== null) ? Math.max(0.04, tIn - tStart) : 1.4;',
        'var t = time - tStart;',
        'var numChars = fullText.length;',
        'var count = 0;',
        'if (t < 0) {',
        '  count = 0;',
        '} else if (t < durIn) {',
        '  count = Math.floor((t / durIn) * numChars);',
        '} else {',
        '  count = numChars;',
        '}',
        'if (outTag !== null && tOut !== null && time > tOut) {',
        '  var durOut = Math.max(0.04, pLayer.outPoint - tOut);',
        '  var pOut = (time - tOut) / durOut;',
        '  count = Math.floor((1 - Math.min(1, pOut)) * numChars);',
        '}',
        'count = Math.max(0, Math.min(numChars, count));',
        'var symIdx = 1;',
        'try { symIdx = Math.round(pLayer.effect("AG: Cursor Symbol [' + fxName + ']")(1)); } catch(e){}',
        'var cSym = "|";',
        'if (symIdx === 2) { cSym = "_"; }',
        'else if (symIdx === 3) { cSym = "\\u2588"; }',
        'else if (symIdx === 4) { cSym = ""; }',
        'var outStr = fullText.substring(0, count) + cSym + fullText.substring(count);',
        'try {',
        '  src.style.setText(outStr);',
        '} catch (eSt) {',
        '  outStr;',
        '}'
    ].join('\n');
}

function arkaGraphBuildTypewriterCursorLayerSelectorExpression(inTag, outTag, fxName) {
    return [
        'var pLayer = thisLayer.parent;',
        'var fullText = String(pLayer.text.sourceText.value);',
        'var inTag = "' + inTag + '";',
        'var outTag = ' + (outTag ? ('"' + outTag + '"') : 'null') + ';',
        'var tIn = null; var tOut = null;',
        'for (var i = 1; i <= pLayer.marker.numKeys; i++) {',
        '  if (pLayer.marker.key(i).comment === inTag) tIn = pLayer.marker.key(i).time;',
        '  if (outTag !== null && pLayer.marker.key(i).comment === outTag) tOut = pLayer.marker.key(i).time;',
        '}',
        'var tStart = pLayer.inPoint;',
        'var durIn = (tIn !== null) ? Math.max(0.04, tIn - tStart) : 1.4;',
        'var t = time - tStart;',
        'var numChars = fullText.length;',
        'var count = 0;',
        'if (t < 0) {',
        '  count = 0;',
        '} else if (t < durIn) {',
        '  count = Math.floor((t / durIn) * numChars);',
        '} else {',
        '  count = numChars;',
        '}',
        'if (outTag !== null && tOut !== null && time > tOut) {',
        '  var durOut = Math.max(0.04, pLayer.outPoint - tOut);',
        '  var pOut = (time - tOut) / durOut;',
        '  count = Math.floor((1 - Math.min(1, pOut)) * numChars);',
        '}',
        'count = Math.max(0, Math.min(numChars, count));',
        'var symIdx = 1;',
        'try { symIdx = Math.round(pLayer.effect("AG: Cursor Symbol [' + fxName + ']")(1)); } catch(e){}',
        'var blinkRate = 3.0;',
        'try { blinkRate = pLayer.effect("AG: Cursor Blink Rate [' + fxName + ']")(1); } catch(e){}',
        'var isTyping = (t >= 0 && t < durIn);',
        'var isOut = (outTag !== null && tOut !== null && time >= tOut);',
        'var blinkOn = (isTyping || isOut) ? true : (Math.floor(time * Math.max(0.1, blinkRate) * 2) % 2 === 0);',
        'var showCursor = (symIdx !== 4) && blinkOn && (count > 0 || isTyping || !isOut);',
        'var prefix = fullText.substring(0, count).replace(/\\r\\n|\\r|\\n/g, "");',
        'var cursorIdx = prefix.length + 1;',
        '(showCursor && textIndex === cursorIdx) ? 0 : 100;'
    ].join('\n');
}

function arkaGraphBuildTypewriterCursorLayerPositionExpression(fxName, metrics) {
    return [
        'var pLayer = thisLayer.parent;',
        'var symIdx = 1;',
        'try { symIdx = Math.round(pLayer.effect("AG: Cursor Symbol [' + fxName + ']")(1)); } catch(e){}',
        'var dy = symIdx === 1 ? ' + metrics.pipe + ' : (symIdx === 3 ? ' + metrics.block + ' : 0);',
        'var ratio = 1;',
        'try { ratio = pLayer.text.sourceText.style.fontSize / ' + metrics.fontSize + '; } catch(e){}',
        'var basePos = pLayer.transform.anchorPoint.value;',
        'basePos.length > 2 ? [basePos[0], basePos[1] + dy * ratio, basePos[2]] : [basePos[0], basePos[1] + dy * ratio];'
    ].join('\n');
}

function arkaGraphBuildTypewriterCursorLayerColorExpression(fxName, rgbArr) {
    return [
        'var pLayer = thisLayer.parent;',
        'var match = 1;',
        'try { match = pLayer.effect("AG: Match Text Color [' + fxName + ']")(1); } catch(e){}',
        'if (match > 0.5) {',
        '  try { pLayer.text.sourceText.style.fillColor; } catch(e2) { [' + rgbArr.join(',') + ']; }',
        '} else {',
        '  try { pLayer.effect("AG: Cursor Color [' + fxName + ']")(1); } catch(e3) { [' + rgbArr.join(',') + ']; }',
        '}'
    ].join('\n');
}

function arkaGraphBuildTypewriterCursorLayerFillAmountExpression(fxName) {
    return [
        'var pLayer = thisLayer.parent;',
        'var match = 1;',
        'try { match = pLayer.effect("AG: Match Text Color [' + fxName + ']")(1); } catch(e){}',
        '(match > 0.5) ? 0 : 100;'
    ].join('\n');
}

function arkaGraphBuildTypewriterSourceTextExpression(inTag, outTag, fxName) {
    return [
        'var inTag = "' + inTag + '";',
        'var outTag = ' + (outTag ? ('"' + outTag + '"') : 'null') + ';',
        'var tIn = null; var tOut = null;',
        'for (var i = 1; i <= marker.numKeys; i++) {',
        '  if (marker.key(i).comment === inTag) tIn = marker.key(i).time;',
        '  if (outTag !== null && marker.key(i).comment === outTag) tOut = marker.key(i).time;',
        '}',
        'var fullText = value;',
        'var tStart = thisLayer.inPoint;',
        'var durIn = (tIn !== null) ? Math.max(0.04, tIn - tStart) : 1.4;',
        'var blinkRate = 3.0;',
        'var symIdx = 1;',
        'var stable = 1;',
        'try { blinkRate = effect("AG: Cursor Blink Rate [' + fxName + ']")(1); } catch(e){}',
        'try { symIdx = Math.round(effect("AG: Cursor Symbol [' + fxName + ']")(1)); } catch(e){}',
        'try { stable = effect("AG: Stable Position [' + fxName + ']")(1); } catch(e){}',
        'var cSym = "|";',
        'if (symIdx === 2) { cSym = "_"; }',
        'else if (symIdx === 3) { cSym = "\\u2588"; }',
        'else if (symIdx === 4) { cSym = ""; }',
        'var t = time - tStart;',
        'var numChars = fullText.length;',
        'var count = 0;',
        'if (t < 0) {',
        '  count = 0;',
        '} else if (t < durIn) {',
        '  count = Math.floor((t / durIn) * numChars);',
        '} else {',
        '  count = numChars;',
        '}',
        'if (outTag !== null && tOut !== null && time > tOut) {',
        '  var durOut = Math.max(0.04, thisLayer.outPoint - tOut);',
        '  var pOut = (time - tOut) / durOut;',
        '  count = Math.floor((1 - Math.min(1, pOut)) * numChars);',
        '}',
        'var isTyping = (t >= 0 && t < durIn);',
        'var isOut = (tOut !== null && time >= tOut);',
        'var blink = true;',
        'if (stable > 0.5) {',
        '  // Stable Mode: Keep cursor attached so text never jiggles; Opacity animator handles blinking',
        '  blink = true;',
        '} else {',
        '  // Dynamic Mode: String toggles between text| and text',
        '  if (isTyping || isOut) {',
        '    blink = true;',
        '  } else {',
        '    blink = (Math.floor(time * Math.max(0.1, blinkRate) * 2) % 2 === 0);',
        '  }',
        '}',
        'var visibleStr = fullText.substring(0, Math.max(0, count));',
        'visibleStr + ((blink && (count > 0 || isTyping || !isOut)) ? cSym : "");'
    ].join('\n');
}

// Measure in a clean text layer so existing text animators/effects and the
// typewriter expression cannot feed back into cursor alignment.
function arkaGraphMeasureTypewriterCursor(layer, time) {
    var probe = null;
    var selected = layer.containingComp.selectedLayers;
    try {
        var source = layer.property("ADBE Text Properties").property("ADBE Text Document");
        var doc = source.valueAtTime(time, true);
        var lines = String(doc.text).split(/\r\n|\r|\n/);
        var reference = lines[lines.length - 1];
        if (!reference.replace(/\s/g, "")) reference = "H";
        var fontSize = doc.fontSize;
        if (!isFinite(fontSize) || fontSize <= 0) throw new Error("Cannot measure text font size.");
        probe = layer.containingComp.layers.addText("");
        probe.name = "__AG_CURSOR_METRICS_TEMP__";
        var text = probe.property("ADBE Text Properties").property("ADBE Text Document");
        function measure(str) {
            doc.text = str;
            text.setValue(doc);
            var rect = probe.sourceRectAtTime(time, false);
            if (!rect || !isFinite(rect.top) || !isFinite(rect.height) || rect.height <= 0) throw new Error("Cannot measure cursor glyph.");
            return rect.top + rect.height / 2;
        }
        var center = measure(reference);
        return { pipe: center - measure("|"), block: center - measure("\u2588"), fontSize: fontSize };
    } finally {
        if (probe) probe.remove();
        for (var s = 0; s < selected.length; s++) selected[s].selected = true;
    }
}

function arkaGraphTypewriterCursorPresentExpression(fxName) {
    return [
        'var symIdx = 1; var stable = 1;',
        'try { symIdx = Math.round(effect("AG: Cursor Symbol [' + fxName + ']")(1)); } catch(e){}',
        'try { stable = effect("AG: Stable Position [' + fxName + ']")(1); } catch(e){}',
        'var cursorPresent = symIdx !== 4;',
        'if (cursorPresent && stable < 0.5) {',
        '  var tIn = thisLayer.inPoint + 1.4; var tOut = null;',
        '  for (var i = 1; i <= marker.numKeys; i++) {',
        '    if (marker.key(i).comment === "IN [' + fxName + ']") tIn = marker.key(i).time;',
        '    if (marker.key(i).comment === "OUT [' + fxName + ']") tOut = marker.key(i).time;',
        '  }',
        '  var moving = (time >= thisLayer.inPoint && time < tIn) || (tOut !== null && time >= tOut);',
        '  var blinkRate = 3;',
        '  try { blinkRate = effect("AG: Cursor Blink Rate [' + fxName + ']")(1); } catch(e){}',
        '  cursorPresent = moving || (Math.floor(time * Math.max(0.1, blinkRate) * 2) % 2 === 0);',
        '}'
    ].join('\n');
}

function arkaGraphBuildTypewriterCursorPositionAnimator(animators, fxName, metrics) {
    var animator = animators.addProperty("ADBE Text Animator");
    animator.name = "AG: Cursor Position [" + fxName + "]";
    var props = animator.property("ADBE Text Animator Properties");
    var position = props.addProperty("ADBE Text Position 3D");
    position.expression = [
        'var symIdx = 1;',
        'try { symIdx = Math.round(effect("AG: Cursor Symbol [' + fxName + ']")(1)); } catch(e){}',
        'var dy = symIdx === 1 ? ' + metrics.pipe + ' : (symIdx === 3 ? ' + metrics.block + ' : 0);',
        'var ratio = 1;',
        'try { ratio = text.sourceText.style.fontSize / ' + metrics.fontSize + '; } catch(e){}',
        'value.length > 2 ? [0, dy * ratio, 0] : [0, dy * ratio];'
    ].join('\n');
    var selector = animator.property("ADBE Text Selectors").addProperty("ADBE Text Expressible Selector");
    var amount = arkaGraphGetTextProperty(selector, ["ADBE Text Expressible Amount", "Amount"]);
    amount.expression = arkaGraphTypewriterCursorPresentExpression(fxName) + '\n(cursorPresent && textIndex === textTotal) ? 100 : 0;';
    return animator;
}

function arkaGraphBuildTypewriterCursorColorAnimator(animators, fxName, accentRgb) {
    if (!animators) return null;
    var animator = animators.addProperty("ADBE Text Animator");
    animator.name = "AG: Cursor Color [" + fxName + "]";
    
    var props = animator.property("ADBE Text Animator Properties");
    var fillProp = props.addProperty("ADBE Text Fill Color");
    var rgbArr = accentRgb || [0, 0.77, 0.65, 1];
    if (fillProp) {
        try { fillProp.setValue(rgbArr); } catch(errVal){}
        if (fillProp.canSetExpression) {
            fillProp.expression = 'try { effect("AG: Cursor Color [' + fxName + ']")(1); } catch(e) { [' + rgbArr.join(",") + ']; }';
        }
    }
    
    var selectors = animator.property("ADBE Text Selectors");
    var selector = selectors.addProperty("ADBE Text Expressible Selector");
    var amountProp = arkaGraphGetTextProperty(selector, ["ADBE Text Expressible Amount", "Amount"]);
    if (amountProp && amountProp.canSetExpression) {
        amountProp.expression = [
            arkaGraphTypewriterCursorPresentExpression(fxName),
            'if (!cursorPresent) {',
            '  0;',
            '} else {',
            '  var match = 1;',
            '  try { match = effect("AG: Match Text Color [' + fxName + ']")(1); } catch(e){}',
            '  if (match > 0.5) {',
            '    0;',
            '  } else {',
            '    (textIndex == textTotal) ? 100 : 0;',
            '  }',
            '}'
        ].join('\n');
    }
    return animator;
}

function arkaGraphBuildTypewriterCursorOpacityAnimator(animators, fxName) {
    if (!animators) return null;
    var animator = animators.addProperty("ADBE Text Animator");
    animator.name = "AG: Cursor Opacity [" + fxName + "]";
    
    var props = animator.property("ADBE Text Animator Properties");
    var opProp = props.addProperty("ADBE Text Opacity");
    if (opProp) {
        try { opProp.setValue(0); } catch(errVal){}
    }
    
    var selectors = animator.property("ADBE Text Selectors");
    var selector = selectors.addProperty("ADBE Text Expressible Selector");
    var amountProp = arkaGraphGetTextProperty(selector, ["ADBE Text Expressible Amount", "Amount"]);
    if (amountProp && amountProp.canSetExpression) {
        amountProp.expression = [
            'var symIdx = 1;',
            'try { symIdx = Math.round(effect("AG: Cursor Symbol [' + fxName + ']")(1)); } catch(e){}',
            'if (symIdx === 4) {',
            '  0;',
            '} else {',
            '  var stable = 1;',
            '  try { stable = effect("AG: Stable Position [' + fxName + ']")(1); } catch(e){}',
            '  if (stable < 0.5) {',
            '    0;',
            '  } else {',
            '    if (textIndex == textTotal) {',
            '      var inTag = "IN [' + fxName + ']";',
            '      var outTag = "OUT [' + fxName + ']";',
            '      var tIn = null; var tOut = null;',
            '      for (var i = 1; i <= marker.numKeys; i++) {',
            '        if (marker.key(i).comment === inTag) tIn = marker.key(i).time;',
            '        if (marker.key(i).comment === outTag) tOut = marker.key(i).time;',
            '      }',
            '      var durIn = (tIn !== null) ? Math.max(0.04, tIn - thisLayer.inPoint) : 1.4;',
            '      var isTyping = (time >= thisLayer.inPoint && time < ((tIn !== null) ? tIn : (thisLayer.inPoint + durIn)));',
            '      var isOut = (tOut !== null && time >= tOut);',
            '      if (isTyping || isOut) {',
            '        0;',
            '      } else {',
            '        var blinkRate = 3.0;',
            '        try { blinkRate = effect("AG: Cursor Blink Rate [' + fxName + ']")(1); } catch(e){}',
            '        var blinkOn = (Math.floor(time * Math.max(0.1, blinkRate) * 2) % 2 === 0);',
            '        blinkOn ? 0 : 100;',
            '      }',
            '    } else {',
            '      0;',
            '    }',
            '  }',
            '}'
        ].join('\n');
    }
    return animator;
}
