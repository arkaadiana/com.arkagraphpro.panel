// Anchor relocation at the active frame. No bounding-box or transform rounding.
function arkaGraphAnchorOptions(json) {
    var o = json ? JSON.parse(json) : {};
    o = o || {};
    o.units = o.units === "px" ? "px" : "percent";
    o.bounds = (o.bounds === "layer" || o.bounds === "auto") ? o.bounds : "content";
    o.x = o.x === undefined ? 50 : Number(o.x);
    o.y = o.y === undefined ? 50 : Number(o.y);
    o.z = o.z === undefined ? 0 : Number(o.z);
    o.keepZ = o.keepZ !== false;
    o.preserve = o.preserve !== false;
    o.extents = !!o.extents;
    if (!isFinite(o.x) || !isFinite(o.y) || !isFinite(o.z)) throw new Error("Enter finite X, Y and Z values.");
    return o;
}

function arkaGraphIsValidRect(r) {
    return !!(r && isFinite(r.left) && isFinite(r.top) && isFinite(r.width) && isFinite(r.height) && r.width > 0 && r.height > 0);
}

function arkaGraphIsContentLayer(layer) {
    try {
        if (!layer || layer.nullLayer) return false;
        if (layer.matchName === "ADBE Text Layer" || layer.matchName === "ADBE Vector Layer") return true;
        if (typeof TextLayer !== "undefined" && layer instanceof TextLayer) return true;
        if (typeof ShapeLayer !== "undefined" && layer instanceof ShapeLayer) return true;
        if (layer.property && (layer.property("ADBE Text Properties") || layer.property("ADBE Root Vectors Group"))) return true;
    } catch (e) {}
    return false;
}

function arkaGraphExpandBezierBounds(bounds, p0, p1, p2, p3) {
    var steps = 16;
    for (var s = 0; s <= steps; s++) {
        var t = s / steps;
        var u = 1 - t;
        var b0 = u * u * u;
        var b1 = 3 * u * u * t;
        var b2 = 3 * u * t * t;
        var b3 = t * t * t;
        var x = b0 * p0[0] + b1 * p1[0] + b2 * p2[0] + b3 * p3[0];
        var y = b0 * p0[1] + b1 * p1[1] + b2 * p2[1] + b3 * p3[1];
        if (x < bounds.minX) bounds.minX = x;
        if (y < bounds.minY) bounds.minY = y;
        if (x > bounds.maxX) bounds.maxX = x;
        if (y > bounds.maxY) bounds.maxY = y;
    }
}

function arkaGraphMaskShapeBounds(shape, expansion) {
    if (!shape || !shape.vertices || !shape.vertices.length) return null;
    var verts = shape.vertices;
    var inT = shape.inTangents || [];
    var outT = shape.outTangents || [];
    var count = verts.length;
    var bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
    var segCount = shape.closed ? count : Math.max(0, count - 1);
    if (segCount === 0) {
        var sv = verts[0];
        bounds.minX = sv[0];
        bounds.maxX = sv[0];
        bounds.minY = sv[1];
        bounds.maxY = sv[1];
    } else {
        for (var i = 0; i < segCount; i++) {
            var nextIdx = (i + 1) % count;
            var v0 = verts[i];
            var v1 = verts[nextIdx];
            var o0 = outT[i] || [0, 0];
            var i1 = inT[nextIdx] || [0, 0];
            var p1 = [v0[0] + (o0[0] || 0), v0[1] + (o0[1] || 0)];
            var p2 = [v1[0] + (i1[0] || 0), v1[1] + (i1[1] || 0)];
            arkaGraphExpandBezierBounds(bounds, v0, p1, p2, v1);
        }
    }
    var exp = isFinite(expansion) ? Number(expansion) : 0;
    if (exp !== 0) {
        bounds.minX -= exp;
        bounds.minY -= exp;
        bounds.maxX += exp;
        bounds.maxY += exp;
    }
    if (!isFinite(bounds.minX) || !isFinite(bounds.minY) || bounds.maxX <= bounds.minX || bounds.maxY <= bounds.minY) {
        return null;
    }
    return bounds;
}

function arkaGraphIntersectRects(a, b) {
    var minX = Math.max(a.minX, b.minX);
    var minY = Math.max(a.minY, b.minY);
    var maxX = Math.min(a.maxX, b.maxX);
    var maxY = Math.min(a.maxY, b.maxY);
    if (maxX <= minX || maxY <= minY) return null;
    return { minX: minX, minY: minY, maxX: maxX, maxY: maxY };
}

function arkaGraphUnionRects(a, b) {
    return {
        minX: Math.min(a.minX, b.minX),
        minY: Math.min(a.minY, b.minY),
        maxX: Math.max(a.maxX, b.maxX),
        maxY: Math.max(a.maxY, b.maxY)
    };
}

function arkaGraphActiveMaskBounds(layer, time, baseRect) {
    try {
        var parade = layer.property("ADBE Mask Parade");
        if (!parade || !parade.numProperties) return null;
        var hasValidBase = arkaGraphIsValidRect(baseRect);
        var base = hasValidBase
            ? { minX: baseRect.left, minY: baseRect.top, maxX: baseRect.left + baseRect.width, maxY: baseRect.top + baseRect.height }
            : null;
        var acc = null;
        var hasAdditive = false;
        var sawInvertedAdd = false;
        for (var m = 1; m <= parade.numProperties; m++) {
            var mask = parade.property(m);
            if (!mask) continue;
            var mode;
            try { mode = mask.maskMode; } catch (eMode) { mode = MaskMode.ADD; }
            if (typeof MaskMode !== "undefined" && mode === MaskMode.NONE) continue;
            var shapeProp = mask.property("ADBE Mask Shape");
            if (!shapeProp) continue;
            var shape = shapeProp.valueAtTime(time, false);
            var expVal = 0;
            try {
                var expProp = mask.property("ADBE Mask Offset");
                if (expProp) expVal = Number(expProp.valueAtTime(time, false)) || 0;
            } catch (eExp) {}
            var inv = false;
            try { inv = !!mask.inverted; } catch (eInv) {}
            var mBox = arkaGraphMaskShapeBounds(shape, expVal);
            if (!mBox) continue;
            if (typeof MaskMode !== "undefined" && mode === MaskMode.INTERSECT) {
                if (!inv) {
                    if (!acc) acc = base ? arkaGraphIntersectRects(base, mBox) : mBox;
                    else acc = arkaGraphIntersectRects(acc, mBox);
                }
            } else if (typeof MaskMode !== "undefined" && mode === MaskMode.SUBTRACT) {
                if (inv) {
                    if (!acc) acc = base ? arkaGraphIntersectRects(base, mBox) : mBox;
                    else acc = arkaGraphIntersectRects(acc, mBox);
                }
            } else {
                if (inv) {
                    sawInvertedAdd = true;
                } else {
                    hasAdditive = true;
                    acc = acc ? arkaGraphUnionRects(acc, mBox) : mBox;
                }
            }
        }
        if (sawInvertedAdd && !hasAdditive) return null;
        if (!acc) return null;
        var clamped = base ? arkaGraphIntersectRects(acc, base) : acc;
        if (!clamped) return null;
        var res = {
            left: clamped.minX,
            top: clamped.minY,
            width: clamped.maxX - clamped.minX,
            height: clamped.maxY - clamped.minY,
            mode: "mask"
        };
        return arkaGraphIsValidRect(res) ? res : null;
    } catch (eMaskB) {
        return null;
    }
}

function arkaGraphAnchorBounds(layer, time, options) {
    var r = null;
    var mode = "content";
    if (options.bounds === "auto") {
        var preferContent = arkaGraphIsContentLayer(layer);
        if (preferContent) {
            try { r = layer.sourceRectAtTime(time, options.extents); } catch (e1) { r = null; }
            if (arkaGraphIsValidRect(r)) {
                mode = "content";
            } else {
                r = { left: 0, top: 0, width: layer.width, height: layer.height };
                mode = "layer";
            }
        } else {
            r = { left: 0, top: 0, width: layer.width, height: layer.height };
            if (arkaGraphIsValidRect(r)) {
                mode = "layer";
            } else {
                try { r = layer.sourceRectAtTime(time, options.extents); } catch (e2) { r = null; }
                mode = "content";
            }
        }
        var autoMask = arkaGraphActiveMaskBounds(layer, time, r);
        if (autoMask) return autoMask;
    } else if (options.bounds === "layer") {
        r = { left: 0, top: 0, width: layer.width, height: layer.height };
        mode = "layer";
    } else {
        r = layer.sourceRectAtTime(time, options.extents);
        mode = "content";
        var contentMask = arkaGraphActiveMaskBounds(layer, time, r);
        if (contentMask) return contentMask;
    }
    if (!arkaGraphIsValidRect(r)) {
        throw new Error("No measurable bounds. Try Layer bounds for empty text or a null.");
    }
    return { left: r.left, top: r.top, width: r.width, height: r.height, mode: mode };
}

function arkaGraphAnchorProperties(layer, reading) {
    if (layer.locked && !reading) throw new Error("Layer is locked.");
    var transform = layer.property("ADBE Transform Group");
    var anchor = transform && transform.property("ADBE Anchor Point");
    var position = transform && transform.property("ADBE Position");
    if (!anchor || !position) throw new Error("Select a text, shape, footage, solid, precomp or null layer.");
    var dim = layer.threeDLayer ? 3 : 2;
    var positions = [];
    if (position.dimensionsSeparated) {
        for (var axis = 0; axis < dim; axis++) positions.push(position.getSeparationFollower(axis));
    } else positions.push(position);
    return { anchor: anchor, positions: positions, dimensions: dim, separated: !!position.dimensionsSeparated };
}

function arkaGraphAnchorValue(prop, time, dimensions) {
    var value = prop.valueAtTime(time, false);
    if (prop.expressionError) throw new Error(prop.expressionError);
    // AE can expose a three-component Anchor Point on a 2D layer as well.
    // Keep the native vector size; layer dimensionality controls Position axes.
    if (!value || (value.length !== 2 && value.length !== 3) || value.length < dimensions) throw new Error("Invalid Anchor Point dimensions.");
    for (var axis = 0; axis < value.length; axis++) if (!isFinite(value[axis])) throw new Error("Anchor Point contains an invalid coordinate.");
    // Copy AE's native vector into an ordinary ExtendScript Array for JSON.
    var result = [];
    for (axis = 0; axis < value.length; axis++) result.push(Number(value[axis]));
    return result;
}

function arkaGraphReadAnchor(json) {
    try {
        var options = arkaGraphAnchorOptions(json);
        var comp = arkaGraphGetActiveComposition();
        if (!comp || !comp.selectedLayers.length) throw new Error("Select a layer in the active composition.");
        var layer = comp.selectedLayers[0];
        var props = arkaGraphAnchorProperties(layer, true);
        var bounds;
        try { bounds = arkaGraphAnchorBounds(layer, comp.time, options); }
        catch (boundsError) {
            if (options.units !== "px") throw boundsError;
            bounds = arkaGraphAnchorBounds(layer, comp.time, { bounds: "layer" });
        }
        var value = arkaGraphAnchorValue(props.anchor, comp.time, props.dimensions);
        return arkaGraphAnchorJSON({ name: layer.name, count: comp.selectedLayers.length, dimensions: props.dimensions,
            anchor: value,
            bounds: { left: bounds.left, top: bounds.top, width: bounds.width, height: bounds.height },
            resolvedBounds: bounds.mode,
            percent: [(value[0] - bounds.left) / bounds.width * 100, (value[1] - bounds.top) / bounds.height * 100] });
    } catch (err) { return "ERROR: " + err.toString(); }
}

function arkaGraphAnchorSnapshot(prop, time) {
    if (prop.expressionEnabled && prop.expressionError) throw new Error(prop.expressionError);
    var keys = [];
    for (var k = 1; k <= prop.numKeys; k++) {
        // Roving keys may be retimed by AE while spatial values are edited.
        if (prop.isSpatial && prop.keyRoving(k)) throw new Error("Disable roving on Position keys before moving the anchor.");
        keys.push(prop.keyValue(k));
    }
    return { prop: prop, keys: keys, value: prop.valueAtTime(time, true), expression: prop.expression || "", enabled: !!prop.expressionEnabled };
}

function arkaGraphAnchorAdd(value, offset) {
    if (typeof value === "number") return value + offset;
    var result = [];
    for (var d = 0; d < value.length; d++) result.push(value[d] + (offset[d] || 0));
    return result;
}

function arkaGraphAnchorWrite(snapshot, offset) {
    var prop = snapshot.prop;
    if (snapshot.enabled) prop.expressionEnabled = false;
    if (snapshot.keys.length) {
        for (var k = 1; k <= snapshot.keys.length; k++) prop.setValueAtKey(k, arkaGraphAnchorAdd(snapshot.keys[k - 1], offset));
    } else prop.setValue(arkaGraphAnchorAdd(snapshot.value, offset));
    if (snapshot.expression) prop.expression = snapshot.expression;
    prop.expressionEnabled = snapshot.enabled;
}

function arkaGraphAnchorRestore(snapshot) {
    var prop = snapshot.prop;
    if (prop.expressionEnabled) prop.expressionEnabled = false;
    if (snapshot.keys.length) {
        for (var k = 1; k <= snapshot.keys.length; k++) prop.setValueAtKey(k, snapshot.keys[k - 1]);
    } else prop.setValue(snapshot.value);
    prop.expression = snapshot.expression;
    prop.expressionEnabled = snapshot.enabled;
}

function arkaGraphAnchorJSON(value) {
    // Also handle the ExtendScript JSON shim, which does not escape newlines.
    return JSON.stringify(value).replace(/[\u0000-\u001f\u2028\u2029]/g, function (ch) {
        var hex = ch.charCodeAt(0).toString(16);
        return "\\u" + ("0000" + hex).slice(-4);
    });
}

function arkaGraphAnchorTolerance(expected, actual) {
    // AE's native properties and expression results can round to float32.
    // Subpixel rounding must not reject an otherwise successful relocation.
    return Math.max(0.001, Math.abs(expected) * 1.2e-7, Math.abs(actual) * 1.2e-7);
}

function arkaGraphAnchorCorrectExpression(snapshot, expected, time) {
    var prop = snapshot.prop;
    var current = prop.valueAtTime(time, false);
    var correction = [], significant = false;
    var scalar = typeof current === "number";
    if (scalar) { correction = expected - current; significant = !isFinite(current) || Math.abs(correction) > arkaGraphAnchorTolerance(expected, current); }
    else for (var d = 0; d < current.length; d++) {
        correction.push(expected[d] - current[d]);
        if (!isFinite(current[d]) || Math.abs(correction[d]) > arkaGraphAnchorTolerance(expected[d], current[d])) significant = true;
    }
    if (!significant) return;
    if (!snapshot.enabled || !snapshot.expression) throw new Error("AE could not retain the property at the active frame.");
    var base = snapshot.expression;
    var marker = "// ARKAGRAPH_ANCHOR_V1:";
    if (base.indexOf(marker) === 0) {
        var newline = base.indexOf("\n");
        var metadata = JSON.parse(base.substring(marker.length, newline));
        base = metadata.base;
        correction = arkaGraphAnchorAdd(correction, metadata.offset);
    }
    var data = { base: base, offset: correction };
    var code = marker + arkaGraphAnchorJSON(data) + "\nvar __agAnchorValue=eval(" + arkaGraphAnchorJSON(base) + ");\n";
    if (scalar) code += "__agAnchorValue+(" + correction + ");";
    else {
        var components = [];
        // Native 2D properties may expose XYZ even when the expression returns XY.
        for (var a = 0; a < correction.length; a++) components.push("(__agAnchorValue.length>" + a + "?__agAnchorValue[" + a + "]:0)+(" + correction[a] + ")");
        code += "[" + components.join(",") + "];";
    }
    prop.expression = code;
    prop.expressionEnabled = true;
    prop.valueAtTime(time, false);
    if (prop.expressionError) throw new Error(prop.expressionError);
}

function arkaGraphAnchorProbe(layer) {
    var effects = layer.property("ADBE Effect Parade");
    if (!effects || !effects.canAddProperty("ADBE Point3D Control")) throw new Error("This layer cannot evaluate anchor compensation.");
    var effect = effects.addProperty("ADBE Point3D Control");
    effect.name = "__AG_ANCHOR_TEMP__";
    var point = effect.property(1);
    return { effect: effect, point: point };
}

function arkaGraphAnchorEvaluate(probe, expression, time) {
    probe.point.expression = expression;
    probe.point.expressionEnabled = true;
    var result = probe.point.valueAtTime(time, false);
    if (probe.point.expressionError) throw new Error(probe.point.expressionError);
    for (var d = 0; d < 3; d++) if (!isFinite(result[d])) throw new Error("The layer transform returned invalid coordinates.");
    return result;
}

function arkaGraphAnchorWorld(probe, point, time) {
    return arkaGraphAnchorEvaluate(probe, "var p=thisLayer.toWorld(" + JSON.stringify(point) + ");[p[0],p[1],p.length>2?p[2]:0];", time);
}

function arkaGraphApplyAnchor(json) {
    var undoStarted = false;
    try {
        var options = arkaGraphAnchorOptions(json);
        var comp = arkaGraphGetActiveComposition();
        if (!comp || !comp.selectedLayers.length) throw new Error("Select one or more layers in the active composition.");
        var selection = comp.selectedLayers, layers = [];
        for (var selected = 0; selected < selection.length; selected++) layers.push(selection[selected]);
        var applied = 0, failures = [];
        app.beginUndoGroup("ArkaGraph: Move Anchor Point");
        undoStarted = true;
        for (var n = 0; n < layers.length; n++) {
            var layer = layers[n], snapshots = [], probe = null, changed = false;
            try {
                var props = arkaGraphAnchorProperties(layer);
                var bounds = options.units === "px" ? null : arkaGraphAnchorBounds(layer, comp.time, options);
                var previousAnchor = arkaGraphAnchorValue(props.anchor, comp.time, props.dimensions);
                var target = options.units === "px" ? [options.x, options.y] :
                    [bounds.left + bounds.width * options.x / 100, bounds.top + bounds.height * options.y / 100];
                if (previousAnchor.length === 3) target.push(props.dimensions === 3 && !options.keepZ ? options.z : previousAnchor[2]);
                var delta = [];
                for (var a = 0; a < previousAnchor.length; a++) delta.push(target[a] - previousAnchor[a]);
                snapshots.push(arkaGraphAnchorSnapshot(props.anchor, comp.time));
                var desiredPositions = [];
                if (options.preserve) {
                    for (var s = 0; s < props.positions.length; s++) snapshots.push(arkaGraphAnchorSnapshot(props.positions[s], comp.time));
                    probe = arkaGraphAnchorProbe(layer);
                    var points = [[0, 0, 0], [Math.max(100, layer.width || 100, bounds ? bounds.width : 0), 0, 0], [0, Math.max(100, layer.height || 100, bounds ? bounds.height : 0), 0]];
                    if (props.dimensions === 3) points.push([0, 0, 100]);
                    var before = [];
                    for (var v = 0; v < points.length; v++) before.push(arkaGraphAnchorWorld(probe, points[v], comp.time));
                    // Derive the displacement from two native point transforms.
                    // Some AE hosts return inconsistent scaling from *WorldVec.
                    // Converting both points into parent space also cancels the
                    // parent's translation, scale and rotation without Vec APIs.
                    var shift = arkaGraphAnchorEvaluate(probe,
                        "var agStart=thisLayer.toWorld(" + JSON.stringify(previousAnchor) + ");" +
                        "var agEnd=thisLayer.toWorld(" + JSON.stringify(target) + ");" +
                        "if(thisLayer.hasParent){agStart=thisLayer.parent.fromWorld(agStart);agEnd=thisLayer.parent.fromWorld(agEnd);}" +
                        "[agEnd[0]-agStart[0],agEnd[1]-agStart[1],(agEnd.length>2?agEnd[2]:0)-(agStart.length>2?agStart[2]:0)];", comp.time);
                    for (s = 0; s < props.positions.length; s++) {
                        var originalPosition = props.positions[s].valueAtTime(comp.time, false);
                        desiredPositions.push(arkaGraphAnchorAdd(originalPosition, props.separated ? shift[s] : shift));
                    }
                }
                changed = true;
                arkaGraphAnchorWrite(snapshots[0], delta);
                arkaGraphAnchorCorrectExpression(snapshots[0], target, comp.time);
                if (options.preserve) {
                    for (s = 0; s < props.positions.length; s++) {
                        arkaGraphAnchorWrite(snapshots[s + 1], props.separated ? shift[s] : shift);
                        arkaGraphAnchorCorrectExpression(snapshots[s + 1], desiredPositions[s], comp.time);
                    }
                    // Validate actual native layer-space transforms, including
                    // anchor-dependent expressions. Roll back a failed relocation.
                    for (v = 0; v < points.length; v++) {
                        var after = arkaGraphAnchorWorld(probe, points[v], comp.time);
                        for (a = 0; a < 3; a++) if (Math.abs(after[a] - before[v][a]) > arkaGraphAnchorTolerance(before[v][a], after[a])) {
                            throw new Error("A dependent transform changed the visual position. Anchor move was reverted.");
                        }
                    }
                }
                applied++;
            } catch (layerError) {
                if (changed) for (var r = snapshots.length - 1; r >= 0; r--) {
                    try { arkaGraphAnchorRestore(snapshots[r]); } catch (restoreError) { layerError = new Error(layerError.toString() + " Restore: " + restoreError.toString()); }
                }
                failures.push(layer.name + ": " + layerError.toString());
            } finally {
                if (probe) { try { probe.effect.remove(); } catch (probeError) { failures.push("Temporary probe cleanup: " + probeError.toString()); } }
                // Removing an effect can deselect a layer with separated Position.
                // Keep the original selection available to the next live update.
                try { if (!layer.selected) layer.selected = true; }
                catch (selectionError) { failures.push("Layer selection: " + selectionError.toString()); }
            }
        }
        app.endUndoGroup(); undoStarted = false;
        if (!applied) return "ERROR: " + failures.join(" | ");
        return arkaGraphAnchorJSON({ applied: applied, skipped: failures.length, messages: failures, frame: comp.time });
    } catch (err) {
        if (undoStarted) { try { app.endUndoGroup(); } catch (undoError) {} }
        return "ERROR: " + err.toString();
    }
}
