function arkaGraphSortLayersByOrder(layers, orderMode) {
    var list = [];
    for (var i = 0; i < layers.length; i++) {
        list.push(layers[i]);
    }
    if (orderMode === "selection") {
        return list;
    }
    list.sort(function (a, b) {
        return orderMode === "reverse" ? (b.index - a.index) : (a.index - b.index);
    });
    return list;
}

function arkaGraphEvalNormalizedSamples(samples, frac) {
    if (!samples || samples.length < 2) return frac;
    var f = Math.max(0, Math.min(1, frac));
    var scaled = f * (samples.length - 1);
    var idx = Math.floor(scaled);
    if (idx >= samples.length - 1) return samples[samples.length - 1];
    var rem = scaled - idx;
    return samples[idx] + (samples[idx + 1] - samples[idx]) * rem;
}

function arkaGraphShiftPropertyKeyframes(prop, offsetSec) {
    if (!prop || !prop.numKeys || prop.numKeys < 1 || offsetSec === 0) return 0;
    var keys = [];
    var k;
    for (k = 1; k <= prop.numKeys; k++) {
        if (prop.keySelected(k)) {
            keys.push(k);
        }
    }
    if (keys.length === 0) {
        for (k = 1; k <= prop.numKeys; k++) {
            keys.push(k);
        }
    }
    var snapshots = [];
    for (k = 0; k < keys.length; k++) {
        var idx = keys[k];
        var snap = {
            time: prop.keyTime(idx) + offsetSec,
            value: prop.keyValue(idx),
            inType: null,
            outType: null,
            inEase: null,
            outEase: null
        };
        try {
            snap.inType = prop.keyInInterpolationType(idx);
            snap.outType = prop.keyOutInterpolationType(idx);
        } catch (eT) {}
        try {
            if (snap.inType === KeyframeInterpolationType.BEZIER || snap.outType === KeyframeInterpolationType.BEZIER) {
                snap.inEase = prop.keyInTemporalEase(idx);
                snap.outEase = prop.keyOutTemporalEase(idx);
            }
        } catch (eE) {}
        snapshots.push(snap);
    }
    for (k = keys.length - 1; k >= 0; k--) {
        prop.removeKey(keys[k]);
    }
    for (k = 0; k < snapshots.length; k++) {
        var item = snapshots[k];
        var newIdx = prop.addKey(item.time);
        prop.setValueAtKey(newIdx, item.value);
        try {
            if (item.inType && item.outType) {
                prop.setInterpolationTypeAtKey(newIdx, item.inType, item.outType);
            }
        } catch (eSetT) {}
        try {
            if (item.inEase && item.outEase) {
                prop.setTemporalEaseAtKey(newIdx, item.inEase, item.outEase);
            }
        } catch (eSetE) {}
    }
    return snapshots.length;
}

function arkaGraphStaggerSelection(payloadJSON) {
    var undoStarted = false;
    try {
        var comp = arkaGraphGetActiveComposition();
        if (!comp) return "ERROR: No active composition found.";

        var payload = payloadJSON ? JSON.parse(payloadJSON) : {};
        var stepFrames = Number(payload.stepFrames !== undefined ? payload.stepFrames : 2);
        if (!stepFrames || isNaN(stepFrames)) stepFrames = 2;
        var orderMode = String(payload.order || "forward");
        var curveSamples = (payload.curveSamples && payload.curveSamples.length >= 2) ? payload.curveSamples : null;

        var selectedLayers = comp.selectedLayers;
        if (!selectedLayers || selectedLayers.length === 0) {
            return "ERROR: Select 2+ layers or keyframed properties first.";
        }

        var stepSec = stepFrames * comp.frameDuration;
        app.beginUndoGroup("ArkaGraph: Stagger");
        undoStarted = true;

        if (selectedLayers.length >= 2) {
            var editable = [];
            for (var i = 0; i < selectedLayers.length; i++) {
                if (!selectedLayers[i].locked) editable.push(selectedLayers[i]);
            }
            if (editable.length < 2) {
                arkaGraphCloseUndoGroup(undoStarted);
                return "ERROR: Select at least 2 unlocked layers.";
            }
            var ordered = arkaGraphSortLayersByOrder(editable, orderMode);
            var minStart = ordered[0].startTime;
            for (var m = 1; m < ordered.length; m++) {
                if (ordered[m].startTime < minStart) minStart = ordered[m].startTime;
            }
            var totalSpan = (ordered.length - 1) * stepSec;
            for (var j = 0; j < ordered.length; j++) {
                var frac = (ordered.length > 1) ? (j / (ordered.length - 1)) : 0;
                var easedFrac = curveSamples ? arkaGraphEvalNormalizedSamples(curveSamples, frac) : frac;
                var targetOffset = easedFrac * totalSpan;
                ordered[j].startTime = minStart + targetOffset;
            }
            app.endUndoGroup();
            undoStarted = false;
            return "OK: Staggered " + ordered.length + " layer(s) by " + stepFrames + "f.";
        }

        var singleLayer = selectedLayers[0];
        if (singleLayer.locked) {
            arkaGraphCloseUndoGroup(undoStarted);
            return "ERROR: Selected layer is locked.";
        }
        var keyProps = [];
        if (typeof arkaGraphCollectSelectedProps === "function") {
            arkaGraphCollectSelectedProps(singleLayer, keyProps);
        }
        if (keyProps.length < 2) {
            arkaGraphCloseUndoGroup(undoStarted);
            return "ERROR: Select 2+ layers or 2+ keyframed properties.";
        }
        if (orderMode === "reverse") {
            keyProps.reverse();
        }
        var propSpan = (keyProps.length - 1) * stepSec;
        for (var p = 0; p < keyProps.length; p++) {
            var pFrac = p / (keyProps.length - 1);
            var pEased = curveSamples ? arkaGraphEvalNormalizedSamples(curveSamples, pFrac) : pFrac;
            var pOffset = pEased * propSpan;
            if (pOffset !== 0) {
                arkaGraphShiftPropertyKeyframes(keyProps[p], pOffset);
            }
        }
        app.endUndoGroup();
        undoStarted = false;
        return "OK: Staggered " + keyProps.length + " properties by " + stepFrames + "f.";
    } catch (e) {
        arkaGraphCloseUndoGroup(undoStarted);
        return "ERROR: Stagger failed: " + e.toString();
    }
}

function arkaGraphCreateCenterNull() {
    var undoStarted = false;
    try {
        var comp = arkaGraphGetActiveComposition();
        if (!comp) return "ERROR: No active composition found.";

        var selectedLayers = comp.selectedLayers;
        if (!selectedLayers || selectedLayers.length === 0) {
            return "ERROR: Select at least 1 layer to create a parent Null.";
        }

        app.beginUndoGroup("ArkaGraph: Parent Null at Center");
        undoStarted = true;

        var sumX = 0;
        var sumY = 0;
        var sumZ = 0;
        var count = 0;
        var any3D = false;
        var minIn = comp.duration;
        var maxOut = 0;
        var topLayer = selectedLayers[0];

        for (var i = 0; i < selectedLayers.length; i++) {
            var layer = selectedLayers[i];
            if (layer.index < topLayer.index) topLayer = layer;
            if (layer.inPoint < minIn) minIn = layer.inPoint;
            if (layer.outPoint > maxOut) maxOut = layer.outPoint;
            if (layer.threeDLayer) any3D = true;

            try {
                var pos = null;
                if (typeof layer.toComp === "function" && layer.transform && layer.transform.anchorPoint) {
                    var ap = layer.transform.anchorPoint.valueAtTime(comp.time, false);
                    pos = layer.toComp(ap);
                } else if (layer.transform && layer.transform.position) {
                    pos = layer.transform.position.valueAtTime(comp.time, false);
                }
                if (pos && pos.length >= 2) {
                    sumX += pos[0];
                    sumY += pos[1];
                    sumZ += (pos.length > 2 ? pos[2] : 0);
                    count++;
                }
            } catch (ePos) {}
        }

        if (count === 0) {
            sumX = comp.width * 0.5;
            sumY = comp.height * 0.5;
            count = 1;
        }

        var nullLayer = comp.layers.addNull(comp.duration);
        nullLayer.name = "AG_Parent_Null";
        if (any3D) {
            try { nullLayer.threeDLayer = true; } catch (e3d) {}
        }
        nullLayer.inPoint = Math.max(0, minIn);
        nullLayer.outPoint = Math.min(comp.duration, Math.max(nullLayer.inPoint + comp.frameDuration, maxOut));
        if (any3D) {
            nullLayer.transform.position.setValue([sumX / count, sumY / count, sumZ / count]);
        } else {
            nullLayer.transform.position.setValue([sumX / count, sumY / count]);
        }

        try {
            if (topLayer && topLayer !== nullLayer) {
                nullLayer.moveBefore(topLayer);
            }
        } catch (eMove) {}

        var parented = 0;
        for (var j = 0; j < selectedLayers.length; j++) {
            var target = selectedLayers[j];
            if (target.locked || target === nullLayer) continue;
            if (target.parent !== null) continue;
            try {
                if (typeof target.setParentWithJump === "function") {
                    target.setParentWithJump(nullLayer);
                } else {
                    target.parent = nullLayer;
                }
                parented++;
            } catch (ePar) {}
        }

        for (var s = 0; s < selectedLayers.length; s++) {
            try { selectedLayers[s].selected = false; } catch (eD) {}
        }
        nullLayer.selected = true;

        app.endUndoGroup();
        undoStarted = false;
        return "OK: Parent Null created (" + parented + " layer(s) linked).";
    } catch (e) {
        arkaGraphCloseUndoGroup(undoStarted);
        return "ERROR: Failed to create parent Null: " + e.toString();
    }
}
