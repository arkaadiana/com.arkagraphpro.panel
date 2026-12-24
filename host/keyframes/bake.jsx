function arkaGraphClampBakeCount(value, minValue, maxValue) {
    return Math.max(minValue, Math.min(maxValue, value));
}

function arkaGraphGetAdaptiveBakeCount(duration, frameRate, requestedSteps, segmentCount) {
    var requested = arkaGraphClampBakeCount(Math.round(requestedSteps || 30), 6, 120);
    return Math.max(2, Math.min(requested, Math.ceil(duration * frameRate) + 1));
}

function arkaGraphBakeKeys(samplesJSON, optionsJSON) {
    var undoStarted = false;
    var samplingProp = null;
    var previousExpression = "";
    var previousEnabled = false;
    try {
        var samples = JSON.parse(samplesJSON);
        var options = optionsJSON ? JSON.parse(optionsJSON) : {};
        if (typeof options === "number") options = { requestedSteps: options };
        var comp = arkaGraphGetActiveComposition();
        if (!comp) return "ERROR: No active composition.";
        var props = arkaGraphGetSelectedKeyframeProperties(comp);
        if (!props.length) return "ERROR: No properties selected.";
        if (!samples || samples.length < 2) return "ERROR: Invalid curve samples.";
        app.beginUndoGroup("ArkaGraph: Bake Keys");
        undoStarted = true;
        var total = 0;
        var segmentTotal = 0;
        for (var p = 0; p < props.length; p++) {
            var prop = props[p];
            if (!arkaGraphIsNumericProperty(prop)) continue;
            var keys = [];
            for (var k = 1; k <= prop.numKeys; k++) if (prop.keySelected(k)) keys.push(k);
            if (!keys.length) for (k = 1; k <= prop.numKeys; k++) keys.push(k);
            var segments = [];
            for (k = 0; k < keys.length - 1; k++) {
                if (keys[k + 1] !== keys[k] + 1) continue;
                segments.push({ start: prop.keyTime(keys[k]), end: prop.keyTime(keys[k + 1]),
                    v0: prop.keyValue(keys[k]), v1: prop.keyValue(keys[k + 1]) });
            }
            if (!segments.length) continue;
            var times = [], values = [];
            samplingProp = prop;
            previousExpression = prop.canSetExpression ? prop.expression : "";
            previousEnabled = prop.canSetExpression ? prop.expressionEnabled : false;
            if (options.expression && prop.canSetExpression) {
                prop.expression = options.expression;
                prop.expressionEnabled = true;
                prop.valueAtTime(segments[0].start, false);
                if (prop.expressionError) throw new Error(prop.expressionError);
            }
            // Sample everything before mutation: inserted keys must never become
            // the endpoints of the expression on the next sample.
            for (var s = 0; s < segments.length; s++) {
                var seg = segments[s];
                var duration = seg.end - seg.start;
                var count = options.hold ? Math.ceil(duration * comp.frameRate) + 1 :
                    arkaGraphGetAdaptiveBakeCount(duration, comp.frameRate, options.requestedSteps, segments.length);
                for (var i = 0; i < count; i++) {
                    var t = options.hold ? Math.min(seg.end, seg.start + i / comp.frameRate) : seg.start + duration * i / (count - 1);
                    if (times.length && Math.abs(times[times.length - 1] - t) < 1e-8) continue;
                    var val;
                    if (options.expression && prop.canSetExpression) {
                        val = prop.valueAtTime(t, false);
                    } else {
                        var u = (t - seg.start) / duration;
                        var f = u * (samples.length - 1);
                        var lo = Math.floor(f), hi = Math.min(lo + 1, samples.length - 1);
                        var v = samples[lo].v + (samples[hi].v - samples[lo].v) * (f - lo);
                        if (seg.v0 instanceof Array) {
                            val = [];
                            for (var d = 0; d < seg.v0.length; d++) val.push(seg.v0[d] + (seg.v1[d] - seg.v0[d]) * v);
                        } else val = seg.v0 + (seg.v1 - seg.v0) * v;
                    }
                    times.push(t);
                    values.push(val);
                }
            }
            if (prop.canSetExpression) prop.expression = "";
            samplingProp = null;
            // Cached times remain valid after indices shift during deletion.
            for (k = prop.numKeys; k >= 1; k--) {
                var kt = prop.keyTime(k);
                for (s = 0; s < segments.length; s++) {
                    if (kt > segments[s].start + 1e-8 && kt < segments[s].end - 1e-8) { prop.removeKey(k); break; }
                }
            }
            prop.setValuesAtTimes(times, values);
            var interpolation = options.hold ? KeyframeInterpolationType.HOLD : KeyframeInterpolationType.LINEAR;
            for (i = 0; i < times.length; i++) {
                k = prop.nearestKeyIndex(times[i]);
                var incoming = interpolation, outgoing = interpolation;
                var begins = false, ends = false;
                for (s = 0; s < segments.length; s++) {
                    if (Math.abs(times[i] - segments[s].start) < 1e-8) begins = true;
                    if (Math.abs(times[i] - segments[s].end) < 1e-8) ends = true;
                }
                if (begins && !ends) incoming = prop.keyInInterpolationType(k);
                if (ends && !begins) outgoing = prop.keyOutInterpolationType(k);
                prop.setInterpolationTypeAtKey(k, incoming, outgoing);
            }
            total += times.length;
            segmentTotal += segments.length;
        }
        app.endUndoGroup();
        undoStarted = false;
        return segmentTotal ? "OK: Baked " + total + " keys" : "ERROR: Select both endpoints of an adjacent numeric keyframe segment.";
    } catch (e) {
        if (samplingProp && samplingProp.canSetExpression) {
            try { samplingProp.expression = previousExpression; samplingProp.expressionEnabled = previousEnabled; } catch (ignored) {}
        }
        arkaGraphCloseUndoGroup(undoStarted);
        return "ERROR: " + e.toString();
    }
}
