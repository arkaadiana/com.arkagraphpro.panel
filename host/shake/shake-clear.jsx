function arkaGraphClearShake() {
    var undoStarted = false;

    try {
        var comp = arkaGraphGetActiveComposition();
        if (!comp) return "ERROR: No active composition found. Please open a composition in After Effects.";

        var selectedLayers = comp.selectedLayers;
        if (!selectedLayers || selectedLayers.length === 0) {
            return "ERROR: No layer selected. Please select at least one layer to clear shake.";
        }

        app.beginUndoGroup("ArkaGraph Clear Shake");
        undoStarted = true;

        var clearedCount = 0;
        var i;

        function clearIfArkaShake(prop) {
            if (prop && prop.expression && prop.expression.indexOf("ARKAGRAPH_SHAKE") !== -1) {
                prop.expression = "";
                return true;
            }
            return false;
        }

        for (i = 0; i < selectedLayers.length; i++) {
            var layer = selectedLayers[i];
            if (layer.locked) continue;

            var changed = false;
            var xform = layer.transform;

            // Clear Transform expressions
            if (xform) {
                if (xform.position) {
                    if (xform.position.dimensionsSeparated) {
                        if (clearIfArkaShake(xform.xPosition)) changed = true;
                        if (clearIfArkaShake(xform.yPosition)) changed = true;
                        if (layer.threeDLayer && xform.zPosition) {
                            if (clearIfArkaShake(xform.zPosition)) changed = true;
                        }
                    } else {
                        if (clearIfArkaShake(xform.position)) changed = true;
                    }
                }

                if (clearIfArkaShake(xform.rotation)) changed = true;
                if (clearIfArkaShake(xform.zRotation)) changed = true;
                if (clearIfArkaShake(xform.xRotation)) changed = true;
                if (clearIfArkaShake(xform.yRotation)) changed = true;
                if (clearIfArkaShake(xform.scale)) changed = true;
                if (clearIfArkaShake(xform.opacity)) changed = true;
            }

            // Remove ArkaGraph Shake Transform and Shake Master effects
            try {
                var effects = layer.property("ADBE Effect Parade");
                if (effects) {
                    for (var k = effects.numProperties; k >= 1; k--) {
                        var eff = effects.property(k);
                        if (eff && (eff.name === "ArkaGraph Shake Transform" || eff.name === "ArkaGraph Shake Master" || eff.name === "ArkaGraph Scribble Boil" || eff.name === "ArkaGraph Hide Edges")) {
                            eff.remove();
                            changed = true;
                        }
                    }
                }
            } catch (errEff) {}

            // Remove SHAKE markers from layer
            try {
                var markerProp = layer.property("Marker");
                if (markerProp && markerProp.numKeys > 0) {
                    for (var m = markerProp.numKeys; m >= 1; m--) {
                        var mVal = markerProp.keyValue(m);
                        if (mVal && mVal.comment && (mVal.comment === "SHAKE" || mVal.comment.indexOf("SHAKE") !== -1)) {
                            markerProp.removeKey(m);
                            changed = true;
                        }
                    }
                }
            } catch (errM) {}

            if (changed) clearedCount++;
        }

        app.endUndoGroup();
        undoStarted = false;

        return "OK: Cleared shake from " + clearedCount + " layer(s).";
    } catch (e) {
        arkaGraphCloseUndoGroup(undoStarted);
        return "ERROR: Failed to clear shake: " + e.toString();
    }
}
