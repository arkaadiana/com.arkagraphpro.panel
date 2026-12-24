function arkaGraphApplyNativeEase(x1, y1, x2, y2, fallbackExpression) {
    var undoStarted = false;

    try {
        var comp = arkaGraphGetActiveComposition();
        var props;
        var influenceOut;
        var influenceIn;
        var effectiveX1;
        var effectiveX2;
        var propIndex;
        var prop;
        var selectedKeys;
        var keyIndex;
        var selectedKeyIndex;
        var valueStart;
        var valueEnd;
        var duration;
        var isSpatial;
        var dimension;
        var easeIn;
        var easeOut;
        var distanceSum;
        var spatialIndex;
        var averageSpeed;
        var dimensionIndex;
        var startComponent;
        var endComponent;
        var appliedSegments = 0;
        var propertySegments;

        if (!comp) return "ERROR: No active composition found. Please open a composition in After Effects.";

        props = arkaGraphGetSelectedKeyframeProperties(comp);
        if (props.length === 0) return "ERROR: No keyframes selected. Please select at least two keyframes in After Effects.";

        app.beginUndoGroup("ArkaGraph: Apply Ease");
        undoStarted = true;

        influenceOut = Math.max(0.1, Math.min(100, x1 * 100));
        influenceIn = Math.max(0.1, Math.min(100, (1 - x2) * 100));
        effectiveX1 = Math.max(0.001, x1);
        effectiveX2 = Math.max(0.001, 1 - x2);

        for (propIndex = 0; propIndex < props.length; propIndex++) {
            prop = props[propIndex];
            if (!arkaGraphIsNumericProperty(prop)) continue;
            // COLOR exposes one temporal ease, rather than four independent
            // channel eases. Use the exact RGBA expression to preserve the curve.
            var spatialFallback = (prop.propertyValueType === PropertyValueType.TwoD_SPATIAL || prop.propertyValueType === PropertyValueType.ThreeD_SPATIAL) &&
                (y1 < 0 || y1 > 1 || y2 < 0 || y2 > 1);
            if (prop.propertyValueType === PropertyValueType.COLOR || spatialFallback) {
                var colorExpression = arkaGraphScopeExpression(prop, fallbackExpression || "", false);
                if (colorExpression && prop.canSetExpression) {
                    prop.expression = colorExpression;
                    prop.expressionEnabled = true;
                    prop.valueAtTime(comp.time, false);
                    if (prop.expressionError) throw new Error(prop.expressionError);
                    appliedSegments++;
                }
                continue;
            }
            propertySegments = 0;
            selectedKeys = [];

            for (keyIndex = 1; keyIndex <= prop.numKeys; keyIndex++) {
                if (prop.keySelected(keyIndex)) selectedKeys.push(keyIndex);
            }

            // Selecting the property applies to all adjacent segments. Selecting keys
            // applies only where both endpoints are selected, matching Bake.
            if (selectedKeys.length === 0) {
                for (keyIndex = 1; keyIndex <= prop.numKeys; keyIndex++) selectedKeys.push(keyIndex);
            }
            for (keyIndex = 0; keyIndex < selectedKeys.length - 1; keyIndex++) {
                selectedKeyIndex = selectedKeys[keyIndex];
                if (selectedKeys[keyIndex + 1] !== selectedKeyIndex + 1) continue;

                valueStart = prop.keyValue(selectedKeyIndex);
                valueEnd = prop.keyValue(selectedKeyIndex + 1);
                duration = prop.keyTime(selectedKeyIndex + 1) - prop.keyTime(selectedKeyIndex);
                isSpatial = prop.propertyValueType === PropertyValueType.TwoD_SPATIAL || prop.propertyValueType === PropertyValueType.ThreeD_SPATIAL;
                dimension = 1;

                if (!isSpatial) {
                    if (prop.propertyValueType === PropertyValueType.TwoD) dimension = 2;
                    if (prop.propertyValueType === PropertyValueType.ThreeD) dimension = 3;
                }

                easeIn = [];
                easeOut = [];

                if (isSpatial) {
                    averageSpeed = duration === 0 ? 0 : arkaGraphSpatialSegmentLength(prop, selectedKeyIndex) / duration;
                    easeIn.push(new KeyframeEase(((1 - y2) / effectiveX2) * averageSpeed, influenceIn));
                    easeOut.push(new KeyframeEase((y1 / effectiveX1) * averageSpeed, influenceOut));
                } else {
                    for (dimensionIndex = 0; dimensionIndex < dimension; dimensionIndex++) {
                        startComponent = valueStart instanceof Array ? valueStart[dimensionIndex] : valueStart;
                        endComponent = valueEnd instanceof Array ? valueEnd[dimensionIndex] : valueEnd;
                        averageSpeed = duration === 0 ? 0 : (endComponent - startComponent) / duration;
                        easeIn.push(new KeyframeEase(((1 - y2) / effectiveX2) * averageSpeed, influenceIn));
                        easeOut.push(new KeyframeEase((y1 / effectiveX1) * averageSpeed, influenceOut));
                    }
                }

                // Hold/Linear and Auto Bezier can otherwise override the requested ease.
                var preservedIn = prop.keyInTemporalEase(selectedKeyIndex);
                var preservedOut = prop.keyOutTemporalEase(selectedKeyIndex + 1);
                prop.setInterpolationTypeAtKey(selectedKeyIndex, prop.keyInInterpolationType(selectedKeyIndex), KeyframeInterpolationType.BEZIER);
                prop.setInterpolationTypeAtKey(selectedKeyIndex + 1, KeyframeInterpolationType.BEZIER, prop.keyOutInterpolationType(selectedKeyIndex + 1));
                prop.setTemporalAutoBezierAtKey(selectedKeyIndex, false);
                prop.setTemporalAutoBezierAtKey(selectedKeyIndex + 1, false);
                prop.setTemporalContinuousAtKey(selectedKeyIndex, false);
                prop.setTemporalContinuousAtKey(selectedKeyIndex + 1, false);
                prop.setTemporalEaseAtKey(selectedKeyIndex, preservedIn, easeOut);
                prop.setTemporalEaseAtKey(selectedKeyIndex + 1, easeIn, preservedOut);
                appliedSegments++;
                propertySegments++;
            }
            if (propertySegments > 0 && prop.canSetExpression && prop.expression) prop.expression = "";
        }

        app.endUndoGroup();
        undoStarted = false;
        return appliedSegments > 0 ? "OK" : "ERROR: Select both endpoints of an adjacent keyframe segment.";
    } catch (e) {
        arkaGraphCloseUndoGroup(undoStarted);
        return "ERROR: " + e.toString();
    }
}

function arkaGraphSyncFromAE() {
    try {
        var comp = arkaGraphGetActiveComposition();
        var props;
        var prop;
        var selectedKeys;
        var keyIndex;
        var firstKey;
        var valueStart;
        var valueEnd;
        var duration;
        var valueDelta;
        var distanceSum;
        var spatialIndex;
        var averageSpeed;
        var easeOut;
        var easeIn;
        var x1;
        var x2;
        var y1;
        var y2;

        if (!comp) return null;

        props = arkaGraphGetSelectedKeyframeProperties(comp);
        if (props.length === 0) return null;

        prop = props[0];
        if (prop.canSetExpression && prop.expressionEnabled && prop.expression) {
            var controls = prop.expression.match(/var x1=([^,;\n]+),y1=([^,;\n]+),x2=([^,;\n]+),y2=([^,;\n]+);/);
            if (controls) {
                var parsed = { x1: parseFloat(controls[1]), y1: parseFloat(controls[2]), x2: parseFloat(controls[3]), y2: parseFloat(controls[4]) };
                if (isFinite(parsed.x1) && isFinite(parsed.y1) && isFinite(parsed.x2) && isFinite(parsed.y2)) return JSON.stringify(parsed);
            }
            return "ERROR: The selected property uses an expression that cannot be read as a Bezier curve.";
        }
        selectedKeys = [];

        for (keyIndex = 1; keyIndex <= prop.numKeys; keyIndex++) {
            if (prop.keySelected(keyIndex)) selectedKeys.push(keyIndex);
        }

        firstKey = selectedKeys.length ? selectedKeys[0] : 1;
        if (firstKey >= prop.numKeys && prop.numKeys > 1) firstKey = firstKey - 1;
        var outInterpolation = prop.keyOutInterpolationType(firstKey);
        var inInterpolation = prop.keyInInterpolationType(firstKey + 1);
        if (outInterpolation === KeyframeInterpolationType.HOLD) return "ERROR: Hold interpolation cannot be read as a Bezier curve.";
        if (outInterpolation === KeyframeInterpolationType.LINEAR && inInterpolation === KeyframeInterpolationType.LINEAR) {
            return JSON.stringify({ x1: 1 / 3, y1: 1 / 3, x2: 2 / 3, y2: 2 / 3 });
        }

        valueStart = prop.keyValue(firstKey);
        valueEnd = prop.keyValue(firstKey + 1);
        duration = prop.keyTime(firstKey + 1) - prop.keyTime(firstKey);
        valueDelta = 0;
        var easeDimension = 0;

        if (prop.propertyValueType === PropertyValueType.TwoD_SPATIAL || prop.propertyValueType === PropertyValueType.ThreeD_SPATIAL) {
            valueDelta = arkaGraphSpatialSegmentLength(prop, firstKey);
        } else {
            valueDelta = (valueEnd instanceof Array ? valueEnd[0] : valueEnd) - (valueStart instanceof Array ? valueStart[0] : valueStart);
            if (valueStart instanceof Array && prop.propertyValueType !== PropertyValueType.COLOR) {
                for (var d = 1; d < valueStart.length; d++) {
                    if (Math.abs(valueEnd[d] - valueStart[d]) > Math.abs(valueDelta)) {
                        valueDelta = valueEnd[d] - valueStart[d];
                        easeDimension = d;
                    }
                }
            }
        }

        averageSpeed = duration === 0 ? 0 : valueDelta / duration;
        easeOut = prop.keyOutTemporalEase(firstKey)[easeDimension];
        easeIn = prop.keyInTemporalEase(firstKey + 1)[easeDimension];
        x1 = easeOut.influence / 100;
        x2 = 1 - easeIn.influence / 100;

        if (Math.abs(averageSpeed) > 0.0001) {
            y1 = easeOut.speed / averageSpeed * x1;
            y2 = 1 - easeIn.speed / averageSpeed * (1 - x2);
        } else {
            y1 = 0;
            y2 = 1;
        }

        if (isNaN(y1) || !isFinite(y1)) y1 = x1;
        if (isNaN(y2) || !isFinite(y2)) y2 = x2;

        return JSON.stringify({ x1: x1, y1: y1, x2: x2, y2: y2 });
    } catch (e) {
        return "ERROR: Failed to read keyframes: " + e.toString();
    }
}
