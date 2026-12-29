function arkaGraphAlignGetCompBounds(layer, time, options) {
    var r = null;
    try {
        r = arkaGraphAnchorBounds(layer, time, { bounds: options.bounds || "auto", extents: !!options.extents });
    } catch (eBounds) {
        var lw = (layer.width && isFinite(layer.width)) ? layer.width : 0;
        var lh = (layer.height && isFinite(layer.height)) ? layer.height : 0;
        r = { left: 0, top: 0, width: lw, height: lh, mode: "layer" };
    }

    if (options.useVisual !== false) {
        var probe = null;
        try {
            probe = arkaGraphAnchorProbe(layer);
            var corners = [
                [r.left, r.top, 0],
                [r.left + r.width, r.top, 0],
                [r.left, r.top + r.height, 0],
                [r.left + r.width, r.top + r.height, 0]
            ];
            var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            for (var c = 0; c < corners.length; c++) {
                var pt = arkaGraphAnchorEvaluate(
                    probe,
                    "var p=thisLayer.toComp(" + JSON.stringify(corners[c]) + ");[p[0],p[1],p.length>2?p[2]:0];",
                    time
                );
                if (pt[0] < minX) minX = pt[0];
                if (pt[1] < minY) minY = pt[1];
                if (pt[0] > maxX) maxX = pt[0];
                if (pt[1] > maxY) maxY = pt[1];
            }
            if (isFinite(minX) && isFinite(minY) && isFinite(maxX) && isFinite(maxY)) {
                return {
                    minX: minX,
                    minY: minY,
                    maxX: maxX,
                    maxY: maxY,
                    cx: (minX + maxX) * 0.5,
                    cy: (minY + maxY) * 0.5,
                    w: maxX - minX,
                    h: maxY - minY
                };
            }
        } catch (eProbe) {
        } finally {
            if (probe) {
                try { probe.effect.remove(); } catch (eRem) {}
            }
            try { if (!layer.selected) layer.selected = true; } catch (eSel) {}
        }
    }

    var props = arkaGraphAnchorProperties(layer, true);
    var anchorVal = arkaGraphAnchorValue(props.anchor, time, props.dimensions);
    var posProp = layer.property("ADBE Transform Group").property("ADBE Position");
    var posVal = posProp ? posProp.valueAtTime(time, false) : [0, 0];
    var scaleProp = layer.property("ADBE Transform Group").property("ADBE Scale");
    var scaleVal = scaleProp ? scaleProp.valueAtTime(time, false) : [100, 100];
    var sx = (scaleVal && scaleVal.length > 0 ? scaleVal[0] : 100) / 100;
    var sy = (scaleVal && scaleVal.length > 1 ? scaleVal[1] : 100) / 100;
    var x0 = posVal[0] + (r.left - anchorVal[0]) * sx;
    var y0 = posVal[1] + (r.top - anchorVal[1]) * sy;
    var x1 = x0 + r.width * sx;
    var y1 = y0 + r.height * sy;
    var loX = Math.min(x0, x1);
    var hiX = Math.max(x0, x1);
    var loY = Math.min(y0, y1);
    var hiY = Math.max(y0, y1);
    return {
        minX: loX,
        minY: loY,
        maxX: hiX,
        maxY: hiY,
        cx: (loX + hiX) * 0.5,
        cy: (loY + hiY) * 0.5,
        w: hiX - loX,
        h: hiY - loY
    };
}

function arkaGraphAlignShiftLayer(layer, dx, dy, time) {
    if ((!dx || Math.abs(dx) < 1e-6) && (!dy || Math.abs(dy) < 1e-6)) return false;
    var props = arkaGraphAnchorProperties(layer, false);
    var snapshots = [];
    var s;
    for (s = 0; s < props.positions.length; s++) {
        snapshots.push(arkaGraphAnchorSnapshot(props.positions[s], time));
    }

    var shift = [dx, dy, 0];
    if (layer.hasParent) {
        var probe = null;
        try {
            probe = arkaGraphAnchorProbe(layer);
            var deltaVec = arkaGraphAnchorEvaluate(
                probe,
                "var o=thisLayer.toWorld([0,0,0]);" +
                "var a=thisLayer.parent.fromWorld(thisLayer.fromCompToVec ? o : o);" +
                "var c0=thisLayer.toComp([0,0,0]);" +
                "var w0=thisLayer.toWorld([0,0,0]);" +
                "var p0=thisLayer.parent.fromWorld(w0);" +
                "var pX=thisLayer.parent.fromWorld([w0[0]+(" + dx + "),w0[1]+(" + dy + "),w0.length>2?w0[2]:0]);" +
                "[pX[0]-p0[0],pX[1]-p0[1],(pX.length>2?pX[2]:0)-(p0.length>2?p0[2]:0)];",
                time
            );
            shift = deltaVec;
        } finally {
            if (probe) {
                try { probe.effect.remove(); } catch (eRm) {}
            }
            try { if (!layer.selected) layer.selected = true; } catch (eSel) {}
        }
    }

    for (s = 0; s < props.positions.length; s++) {
        var axisShift = props.separated ? (shift[s] || 0) : (snapshots[s].value.length === 3 ? shift : [shift[0], shift[1]]);
        var expected = arkaGraphAnchorAdd(snapshots[s].value, axisShift);
        arkaGraphAnchorWrite(snapshots[s], axisShift);
        arkaGraphAnchorCorrectExpression(snapshots[s], expected, time);
    }
    return true;
}

function arkaGraphAlignSnapLayer(layer, time) {
    var props = arkaGraphAnchorProperties(layer, false);
    var changed = false;
    for (var s = 0; s < props.positions.length; s++) {
        var snap = arkaGraphAnchorSnapshot(props.positions[s], time);
        if (typeof snap.value === "number") {
            if (s < 2) {
                var offsetNum = Math.round(snap.value) - snap.value;
                if (Math.abs(offsetNum) > 1e-6) {
                    arkaGraphAnchorWrite(snap, offsetNum);
                    arkaGraphAnchorCorrectExpression(snap, Math.round(snap.value), time);
                    changed = true;
                }
            }
        } else {
            var offsetArr = [];
            var hasDelta = false;
            for (var d = 0; d < snap.value.length; d++) {
                var off = d < 2 ? (Math.round(snap.value[d]) - snap.value[d]) : 0;
                if (Math.abs(off) > 1e-6) hasDelta = true;
                offsetArr.push(off);
            }
            if (hasDelta) {
                var expected = arkaGraphAnchorAdd(snap.value, offsetArr);
                arkaGraphAnchorWrite(snap, offsetArr);
                arkaGraphAnchorCorrectExpression(snap, expected, time);
                changed = true;
            }
        }
    }
    return changed;
}

function arkaGraphAlignLayers(json) {
    var undoStarted = false;
    try {
        var opts = json ? JSON.parse(json) : {};
        opts = opts || {};
        var action = String(opts.action || "alignCenterX");
        var targetMode = (opts.target === "selection" || opts.target === "key") ? opts.target : "comp";
        var gapPx = Number(opts.gapPx);
        if (!isFinite(gapPx)) gapPx = 0;

        var comp = arkaGraphGetActiveComposition();
        if (!comp || !comp.selectedLayers.length) {
            throw new Error("Select one or more layers in the active composition.");
        }

        var layers = [];
        for (var i = 0; i < comp.selectedLayers.length; i++) {
            layers.push(comp.selectedLayers[i]);
        }

        var isDistribute = action.indexOf("dist") === 0 || action.indexOf("space") === 0;
        if (isDistribute) {
            var minDistCount = (action.indexOf("space") === 0 && gapPx > 0) ? 2 : 3;
            if (layers.length < minDistCount) {
                throw new Error("Select at least " + minDistCount + " layers to distribute.");
            }
        } else if (action !== "snapPixel" && targetMode !== "comp" && layers.length < 2) {
            throw new Error("Select at least 2 layers when aligning to Selection or Key Layer.");
        }

        var items = [];
        for (i = 0; i < layers.length; i++) {
            items.push({
                layer: layers[i],
                index: i,
                box: arkaGraphAlignGetCompBounds(layers[i], comp.time, opts)
            });
        }

        var refBox = { minX: 0, minY: 0, maxX: comp.width, maxY: comp.height, cx: comp.width * 0.5, cy: comp.height * 0.5 };
        if (targetMode === "selection") {
            refBox = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity, cx: 0, cy: 0 };
            for (i = 0; i < items.length; i++) {
                if (items[i].box.minX < refBox.minX) refBox.minX = items[i].box.minX;
                if (items[i].box.minY < refBox.minY) refBox.minY = items[i].box.minY;
                if (items[i].box.maxX > refBox.maxX) refBox.maxX = items[i].box.maxX;
                if (items[i].box.maxY > refBox.maxY) refBox.maxY = items[i].box.maxY;
            }
            refBox.cx = (refBox.minX + refBox.maxX) * 0.5;
            refBox.cy = (refBox.minY + refBox.maxY) * 0.5;
        } else if (targetMode === "key") {
            var keyBox = items[items.length - 1].box;
            refBox = {
                minX: keyBox.minX,
                minY: keyBox.minY,
                maxX: keyBox.maxX,
                maxY: keyBox.maxY,
                cx: keyBox.cx,
                cy: keyBox.cy
            };
        }

        app.beginUndoGroup("ArkaGraph: Align Layers");
        undoStarted = true;

        var applied = 0;
        var failures = [];

        if (action === "snapPixel") {
            for (i = 0; i < layers.length; i++) {
                try {
                    if (arkaGraphAlignSnapLayer(layers[i], comp.time)) applied++;
                } catch (eSnap) {
                    failures.push(layers[i].name + ": " + eSnap.toString());
                }
            }
        } else if (!isDistribute) {
            for (i = 0; i < items.length; i++) {
                var b = items[i].box;
                var dx = 0;
                var dy = 0;
                if (action === "alignLeft") dx = refBox.minX - b.minX;
                else if (action === "alignCenterX") dx = refBox.cx - b.cx;
                else if (action === "alignRight") dx = refBox.maxX - b.maxX;
                else if (action === "alignTop") dy = refBox.minY - b.minY;
                else if (action === "alignCenterY") dy = refBox.cy - b.cy;
                else if (action === "alignBottom") dy = refBox.maxY - b.maxY;
                else if (action === "alignCenterBoth") {
                    dx = refBox.cx - b.cx;
                    dy = refBox.cy - b.cy;
                }
                try {
                    if (arkaGraphAlignShiftLayer(items[i].layer, dx, dy, comp.time)) applied++;
                } catch (eAl) {
                    failures.push(items[i].layer.name + ": " + eAl.toString());
                }
            }
        } else {
            var isHoriz = (action === "distLeft" || action === "distCenterX" || action === "distRight" || action === "spaceH");
            items.sort(function (a, b) {
                var va = isHoriz
                    ? (action === "distLeft" || action === "spaceH" ? a.box.minX : (action === "distRight" ? a.box.maxX : a.box.cx))
                    : (action === "distTop" || action === "spaceV" ? a.box.minY : (action === "distBottom" ? a.box.maxY : a.box.cy));
                var vb = isHoriz
                    ? (action === "distLeft" || action === "spaceH" ? b.box.minX : (action === "distRight" ? b.box.maxX : b.box.cx))
                    : (action === "distTop" || action === "spaceV" ? b.box.minY : (action === "distBottom" ? b.box.maxY : b.box.cy));
                return va - vb;
            });

            if (action === "spaceH" || action === "spaceV") {
                var useExplicitGap = gapPx > 0;
                var totalSpan = isHoriz
                    ? (items[items.length - 1].box.maxX - items[0].box.minX)
                    : (items[items.length - 1].box.maxY - items[0].box.minY);
                var sumSize = 0;
                for (i = 0; i < items.length; i++) {
                    sumSize += isHoriz ? items[i].box.w : items[i].box.h;
                }
                var spacing = useExplicitGap ? gapPx : ((totalSpan - sumSize) / (items.length - 1));
                var cursor = isHoriz ? items[0].box.minX : items[0].box.minY;
                for (i = 0; i < items.length; i++) {
                    var deltaSpace = isHoriz ? (cursor - items[i].box.minX) : (cursor - items[i].box.minY);
                    if (i > 0) {
                        try {
                            if (arkaGraphAlignShiftLayer(items[i].layer, isHoriz ? deltaSpace : 0, isHoriz ? 0 : deltaSpace, comp.time)) applied++;
                        } catch (eSp) {
                            failures.push(items[i].layer.name + ": " + eSp.toString());
                        }
                    }
                    cursor += (isHoriz ? items[i].box.w : items[i].box.h) + spacing;
                }
            } else {
                var getKeyVal = function (it) {
                    if (action === "distLeft") return it.box.minX;
                    if (action === "distRight") return it.box.maxX;
                    if (action === "distCenterX") return it.box.cx;
                    if (action === "distTop") return it.box.minY;
                    if (action === "distBottom") return it.box.maxY;
                    return it.box.cy;
                };
                var startVal = getKeyVal(items[0]);
                var endVal = getKeyVal(items[items.length - 1]);
                var step = (endVal - startVal) / (items.length - 1);
                for (i = 1; i < items.length - 1; i++) {
                    var targetVal = startVal + step * i;
                    var deltaDist = targetVal - getKeyVal(items[i]);
                    try {
                        if (arkaGraphAlignShiftLayer(items[i].layer, isHoriz ? deltaDist : 0, isHoriz ? 0 : deltaDist, comp.time)) applied++;
                    } catch (eDs) {
                        failures.push(items[i].layer.name + ": " + eDs.toString());
                    }
                }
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
            total: layers.length,
            skipped: failures.length,
            messages: failures
        });
    } catch (err) {
        if (undoStarted) {
            try { app.endUndoGroup(); } catch (eUndo) {}
        }
        return "ERROR: " + err.toString();
    }
}
