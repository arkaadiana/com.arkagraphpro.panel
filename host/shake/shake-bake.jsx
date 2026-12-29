function arkaGraphBakeShake(bundleJSON) {
    var undoStarted = false;

    try {
        var comp = arkaGraphGetActiveComposition();
        if (!comp) return "ERROR: No active composition found. Please open a composition in After Effects.";

        var selectedLayers = comp.selectedLayers;
        var parsedBundle = null;
        if (bundleJSON) {
            try { parsedBundle = JSON.parse(bundleJSON); } catch (eB) {}
        }
        if ((!selectedLayers || selectedLayers.length === 0) && (!parsedBundle || parsedBundle.target !== "adjustment")) {
            return "ERROR: No layer selected. Please select at least one layer to bake keyframes.";
        }

        // Apply shake expressions first if bundle provided
        if (bundleJSON) {
            var applyRes = arkaGraphApplyShake(bundleJSON);
            if (applyRes && applyRes.indexOf("ERROR") === 0) {
                return applyRes;
            }
            // Applying to a null/adjustment can select a newly created target.
            selectedLayers = comp.selectedLayers;
        }

        app.beginUndoGroup("ArkaGraph Bake Shake to Keyframes");
        undoStarted = true;

        var frameDuration = comp.frameDuration;
        var bakedLayersCount = 0;
        var i;

        function bakeProperty(prop, startTime, endTime) {
            if (endTime <= startTime || !prop || !prop.expression || prop.expression.indexOf("ARKAGRAPH_SHAKE") === -1) {
                return false;
            }

            var times = [];
            var values = [];
            var t;

            var frameCount = Math.ceil((endTime - startTime) / frameDuration);
            for (var frame = 0; frame <= frameCount; frame++) {
                t = Math.min(endTime, startTime + frame * frameDuration);
                times.push(t);
                values.push(prop.valueAtTime(t, false));
            }

            // Remove expression and assign sampled keyframes
            if (times.length > 0 && typeof prop.setValuesAtTimes === "function") {
                prop.setValuesAtTimes(times, values);
                prop.expression = "";
                return true;
            }
            return false;
        }

        for (i = 0; i < selectedLayers.length; i++) {
            var layer = selectedLayers[i];
            if (layer.locked) continue;

            var startTime = Math.max(comp.workAreaStart, layer.inPoint);
            var endTime = Math.min(comp.workAreaStart + comp.workAreaDuration, layer.outPoint);
            var xform = layer.transform;
            var layerBaked = false;

            if (xform) {
                if (xform.position) {
                    if (xform.position.dimensionsSeparated) {
                        if (bakeProperty(xform.xPosition, startTime, endTime)) layerBaked = true;
                        if (bakeProperty(xform.yPosition, startTime, endTime)) layerBaked = true;
                        if (layer.threeDLayer && xform.zPosition) {
                            if (bakeProperty(xform.zPosition, startTime, endTime)) layerBaked = true;
                        }
                    } else {
                        if (bakeProperty(xform.position, startTime, endTime)) layerBaked = true;
                    }
                }

                if (bakeProperty(xform.rotation, startTime, endTime)) layerBaked = true;
                if (bakeProperty(xform.zRotation, startTime, endTime)) layerBaked = true;
                if (bakeProperty(xform.xRotation, startTime, endTime)) layerBaked = true;
                if (bakeProperty(xform.yRotation, startTime, endTime)) layerBaked = true;
                if (bakeProperty(xform.scale, startTime, endTime)) layerBaked = true;
                if (bakeProperty(xform.opacity, startTime, endTime)) layerBaked = true;
            }
            var effects = layer.property("ADBE Effect Parade");
            for (var fx = 1; effects && fx <= effects.numProperties; fx++) {
                var effect = effects.property(fx);
                if (effect.name !== "ArkaGraph Shake Transform") continue;
                for (var ep = 1; ep <= effect.numProperties; ep++) {
                    if (bakeProperty(effect.property(ep), startTime, endTime)) layerBaked = true;
                }
            }

            if (layerBaked) bakedLayersCount++;
        }

        app.endUndoGroup();
        undoStarted = false;

        return bakedLayersCount > 0 ? "OK: Baked shake keyframes on " + bakedLayersCount + " layer(s)." : "ERROR: No shake expressions in the selected work area.";
    } catch (e) {
        arkaGraphCloseUndoGroup(undoStarted);
        return "ERROR: Failed to bake keyframes: " + e.toString();
    }
}
