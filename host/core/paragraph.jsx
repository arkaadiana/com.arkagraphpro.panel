function arkaGraphParagraphJustificationFromString(name) {
    if (name === "CENTER_JUSTIFY") return ParagraphJustification.CENTER_JUSTIFY;
    if (name === "RIGHT_JUSTIFY") return ParagraphJustification.RIGHT_JUSTIFY;
    if (name === "FULL_JUSTIFY_LASTLINE_LEFT") return ParagraphJustification.FULL_JUSTIFY_LASTLINE_LEFT;
    if (name === "FULL_JUSTIFY_LASTLINE_CENTER") return ParagraphJustification.FULL_JUSTIFY_LASTLINE_CENTER;
    if (name === "FULL_JUSTIFY_LASTLINE_RIGHT") return ParagraphJustification.FULL_JUSTIFY_LASTLINE_RIGHT;
    if (name === "FULL_JUSTIFY_LASTLINE_FULL") return ParagraphJustification.FULL_JUSTIFY_LASTLINE_FULL;
    return ParagraphJustification.LEFT_JUSTIFY;
}

function arkaGraphParagraphJustificationToString(val) {
    if (val === ParagraphJustification.CENTER_JUSTIFY) return "CENTER_JUSTIFY";
    if (val === ParagraphJustification.RIGHT_JUSTIFY) return "RIGHT_JUSTIFY";
    if (val === ParagraphJustification.FULL_JUSTIFY_LASTLINE_LEFT) return "FULL_JUSTIFY_LASTLINE_LEFT";
    if (val === ParagraphJustification.FULL_JUSTIFY_LASTLINE_CENTER) return "FULL_JUSTIFY_LASTLINE_CENTER";
    if (val === ParagraphJustification.FULL_JUSTIFY_LASTLINE_RIGHT) return "FULL_JUSTIFY_LASTLINE_RIGHT";
    if (val === ParagraphJustification.FULL_JUSTIFY_LASTLINE_FULL) return "FULL_JUSTIFY_LASTLINE_FULL";
    return "LEFT_JUSTIFY";
}

function arkaGraphParagraphSafeReadNumber(td, propName, fallback) {
    try {
        if (td && propName in td && isFinite(Number(td[propName]))) {
            return { supported: true, value: Number(td[propName]) };
        }
    } catch (e) {}
    return { supported: false, value: fallback };
}

function arkaGraphReadParagraph() {
    try {
        var comp = arkaGraphGetActiveComposition();
        if (!comp || !comp.selectedLayers.length) {
            throw new Error("Select a Text layer in the active composition.");
        }

        var textLayers = [];
        for (var i = 0; i < comp.selectedLayers.length; i++) {
            var lyr = comp.selectedLayers[i];
            var tp = lyr.property("ADBE Text Properties");
            if (tp && tp.property("ADBE Text Document")) {
                textLayers.push(lyr);
            }
        }
        if (!textLayers.length) {
            throw new Error("Select at least one Text layer.");
        }

        var layer = textLayers[0];
        var srcProp = layer.property("ADBE Text Properties").property("ADBE Text Document");
        var td = srcProp.valueAtTime(comp.time, false);

        var leftM = arkaGraphParagraphSafeReadNumber(td, "leftMargin", 0);
        var rightM = arkaGraphParagraphSafeReadNumber(td, "rightMargin", 0);
        var firstInd = arkaGraphParagraphSafeReadNumber(td, "firstLineIndent", 0);
        var spaceBef = arkaGraphParagraphSafeReadNumber(td, "spaceBefore", 0);
        var spaceAft = arkaGraphParagraphSafeReadNumber(td, "spaceAfter", 0);

        var dir = "ltr";
        var dirSupported = false;
        try {
            if ("direction" in td && typeof ParagraphDirection !== "undefined") {
                dirSupported = true;
                dir = (td.direction === ParagraphDirection.DIRECTION_RIGHT_TO_LEFT) ? "rtl" : "ltr";
            }
        } catch (eDir) {}

        var everyLine = false;
        var composerSupported = false;
        try {
            if ("everyLineComposer" in td) {
                composerSupported = true;
                everyLine = !!td.everyLineComposer;
            }
        } catch (eComp) {}

        return arkaGraphAnchorJSON({
            ok: true,
            name: layer.name,
            count: textLayers.length,
            boxText: !!td.boxText,
            justification: arkaGraphParagraphJustificationToString(td.justification),
            leftMargin: leftM.value,
            rightMargin: rightM.value,
            firstLineIndent: firstInd.value,
            spaceBefore: spaceBef.value,
            spaceAfter: spaceAft.value,
            direction: dir,
            everyLineComposer: everyLine,
            marginsSupported: leftM.supported || rightM.supported || firstInd.supported || spaceBef.supported || spaceAft.supported,
            dirSupported: dirSupported,
            composerSupported: composerSupported
        });
    } catch (err) {
        return "ERROR: " + err.toString();
    }
}

function arkaGraphParagraphMeasureRectCenter(layer, time) {
    try {
        var r = layer.sourceRectAtTime(time, false);
        if (!arkaGraphIsValidRect(r)) return null;
        var cx = r.left + r.width * 0.5;
        var cy = r.top + r.height * 0.5;
        var probe = arkaGraphAnchorProbe(layer);
        try {
            var worldPt = arkaGraphAnchorEvaluate(
                probe,
                "var p=thisLayer.toComp(" + JSON.stringify([cx, cy, 0]) + ");[p[0],p[1],p.length>2?p[2]:0];",
                time
            );
            return worldPt;
        } finally {
            try { probe.effect.remove(); } catch (eRm) {}
            try { if (!layer.selected) layer.selected = true; } catch (eSel) {}
        }
    } catch (eRect) {
        return null;
    }
}

function arkaGraphParagraphHorizontalAnchorPct(justStr) {
    if (justStr === "CENTER_JUSTIFY" || justStr === "FULL_JUSTIFY_LASTLINE_CENTER") return 50;
    if (justStr === "RIGHT_JUSTIFY" || justStr === "FULL_JUSTIFY_LASTLINE_RIGHT") return 100;
    if (justStr === "FULL_JUSTIFY_LASTLINE_FULL") return 50;
    return 0;
}

function arkaGraphApplyParagraph(json) {
    var undoStarted = false;
    try {
        var opts = json ? JSON.parse(json) : {};
        opts = opts || {};

        var comp = arkaGraphGetActiveComposition();
        if (!comp || !comp.selectedLayers.length) {
            throw new Error("Select one or more Text layers in the active composition.");
        }

        var textLayers = [];
        for (var i = 0; i < comp.selectedLayers.length; i++) {
            var lyr = comp.selectedLayers[i];
            var tp = lyr.property("ADBE Text Properties");
            if (tp && tp.property("ADBE Text Document")) {
                textLayers.push(lyr);
            }
        }
        if (!textLayers.length) {
            throw new Error("Select at least one Text layer.");
        }

        app.beginUndoGroup("ArkaGraph: Update Paragraph");
        undoStarted = true;

        var applied = 0;
        var warnings = [];
        var failures = [];

        for (i = 0; i < textLayers.length; i++) {
            var layer = textLayers[i];
            try {
                if (layer.locked) throw new Error("Layer is locked.");
                var textProp = layer.property("ADBE Text Properties").property("ADBE Text Document");
                var td = textProp.valueAtTime(comp.time, false);
                var beforeCenter = (opts.preservePos !== false && !opts.autoPivot)
                    ? arkaGraphParagraphMeasureRectCenter(layer, comp.time)
                    : null;

                var justStr = String(opts.justification || arkaGraphParagraphJustificationToString(td.justification));
                var isFullJust = justStr.indexOf("FULL_JUSTIFY") === 0;
                if (isFullJust && !td.boxText) {
                    warnings.push(layer.name + ": Full Justify applies only to Paragraph (Box) Text.");
                } else {
                    td.justification = arkaGraphParagraphJustificationFromString(justStr);
                }

                var numFields = ["leftMargin", "rightMargin", "firstLineIndent", "spaceBefore", "spaceAfter"];
                for (var f = 0; f < numFields.length; f++) {
                    var key = numFields[f];
                    if (opts[key] !== undefined && isFinite(Number(opts[key])) && (key in td)) {
                        try { td[key] = Number(opts[key]); } catch (eSetNum) {}
                    }
                }

                if (opts.direction && ("direction" in td) && typeof ParagraphDirection !== "undefined") {
                    try {
                        td.direction = (opts.direction === "rtl")
                            ? ParagraphDirection.DIRECTION_RIGHT_TO_LEFT
                            : ParagraphDirection.DIRECTION_LEFT_TO_RIGHT;
                    } catch (eSetDir) {}
                }

                if (opts.everyLineComposer !== undefined && ("everyLineComposer" in td)) {
                    try { td.everyLineComposer = !!opts.everyLineComposer; } catch (eSetComp) {}
                }

                if (textProp.numKeys > 0) {
                    textProp.setValueAtTime(comp.time, td);
                } else {
                    textProp.setValue(td);
                }

                if (opts.autoPivot) {
                    var rAfter = null;
                    try { rAfter = layer.sourceRectAtTime(comp.time, false); } catch (eR) {}
                    if (arkaGraphIsValidRect(rAfter)) {
                        var pctX = arkaGraphParagraphHorizontalAnchorPct(justStr);
                        var targetAnchorX = rAfter.left + rAfter.width * pctX / 100;
                        var props = arkaGraphAnchorProperties(layer, false);
                        var curAnchor = arkaGraphAnchorValue(props.anchor, comp.time, props.dimensions);
                        var targetAnchor = [targetAnchorX, curAnchor[1]];
                        if (curAnchor.length === 3) targetAnchor.push(curAnchor[2]);
                        var deltaA = [];
                        for (var a = 0; a < curAnchor.length; a++) deltaA.push(targetAnchor[a] - curAnchor[a]);
                        var anchorSnap = arkaGraphAnchorSnapshot(props.anchor, comp.time);
                        var posSnaps = [];
                        var s;
                        for (s = 0; s < props.positions.length; s++) {
                            posSnaps.push(arkaGraphAnchorSnapshot(props.positions[s], comp.time));
                        }
                        var shift = [0, 0, 0];
                        if (opts.preservePos !== false) {
                            var probe = arkaGraphAnchorProbe(layer);
                            try {
                                shift = arkaGraphAnchorEvaluate(
                                    probe,
                                    "var agS=thisLayer.toWorld(" + JSON.stringify(curAnchor) + ");" +
                                    "var agE=thisLayer.toWorld(" + JSON.stringify(targetAnchor) + ");" +
                                    "if(thisLayer.hasParent){agS=thisLayer.parent.fromWorld(agS);agE=thisLayer.parent.fromWorld(agE);}" +
                                    "[agE[0]-agS[0],agE[1]-agS[1],(agE.length>2?agE[2]:0)-(agS.length>2?agS[2]:0)];",
                                    comp.time
                                );
                            } finally {
                                try { probe.effect.remove(); } catch (eRm2) {}
                                try { if (!layer.selected) layer.selected = true; } catch (eSel2) {}
                            }
                        }
                        arkaGraphAnchorWrite(anchorSnap, deltaA);
                        arkaGraphAnchorCorrectExpression(anchorSnap, targetAnchor, comp.time);
                        if (opts.preservePos !== false) {
                            for (s = 0; s < props.positions.length; s++) {
                                var axisShift = props.separated ? shift[s] : (posSnaps[s].value.length === 3 ? shift : [shift[0], shift[1]]);
                                var expPos = arkaGraphAnchorAdd(posSnaps[s].value, axisShift);
                                arkaGraphAnchorWrite(posSnaps[s], axisShift);
                                arkaGraphAnchorCorrectExpression(posSnaps[s], expPos, comp.time);
                            }
                        }
                    }
                } else if (beforeCenter && opts.preservePos !== false) {
                    var afterCenter = arkaGraphParagraphMeasureRectCenter(layer, comp.time);
                    if (afterCenter) {
                        var compDx = beforeCenter[0] - afterCenter[0];
                        var compDy = beforeCenter[1] - afterCenter[1];
                        if (Math.abs(compDx) > 0.01 || Math.abs(compDy) > 0.01) {
                            arkaGraphAlignShiftLayer(layer, compDx, compDy, comp.time);
                        }
                    }
                }

                applied++;
            } catch (layerErr) {
                failures.push(layer.name + ": " + layerErr.toString());
            }
        }

        app.endUndoGroup();
        undoStarted = false;

        if (!applied && failures.length) {
            return "ERROR: " + failures.join(" | ");
        }
        return arkaGraphAnchorJSON({
            ok: true,
            applied: applied,
            skipped: failures.length,
            warnings: warnings,
            messages: failures
        });
    } catch (err) {
        if (undoStarted) {
            try { app.endUndoGroup(); } catch (eUndo) {}
        }
        return "ERROR: " + err.toString();
    }
}
