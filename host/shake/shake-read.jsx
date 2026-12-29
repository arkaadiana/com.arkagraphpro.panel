function arkaGraphReadShake() {
    try {
        var comp = arkaGraphGetActiveComposition();
        if (!comp) return "ERROR: No active composition found. Please open a composition in After Effects.";

        var selectedLayers = comp.selectedLayers;
        if (!selectedLayers || selectedLayers.length === 0) {
            return "ERROR: No layer selected. Please select a layer in After Effects.";
        }

        var layer = selectedLayers[0];
        var xform = layer.transform;
        if (!xform) return "ERROR: Selected layer does not have transform properties.";

        function extractShakeJSON(prop) {
            if (!prop || !prop.expression) return null;
            var expr = prop.expression;
            if (expr.indexOf("ARKAGRAPH_SHAKE") === -1) return null;

            var firstLine = expr.split("\n")[0];
            var match = firstLine.match(/\/\/\s*ARKAGRAPH_SHAKE\s+v\d+\s+({.*})/);
            if (match && match[1]) {
                return match[1];
            }
            return null;
        }

        var propsToCheck = [
            xform.position,
            xform.xPosition,
            xform.yPosition,
            xform.rotation,
            xform.zRotation,
            xform.scale,
            xform.opacity
        ];

        for (var i = 0; i < propsToCheck.length; i++) {
            var json = extractShakeJSON(propsToCheck[i]);
            if (json) return json;
        }

        // Also check ArkaGraph Shake Transform effect if present
        try {
            var effects = layer.property("ADBE Effect Parade");
            if (effects) {
                for (var k = 1; k <= effects.numProperties; k++) {
                    var eff = effects.property(k);
                    if (eff && eff.name === "ArkaGraph Shake Transform") {
                        var candidateProps = [
                            eff.property("ADBE Geometry2-0002") || eff.property(2),
                            eff.property("ADBE Geometry2-0007") || eff.property(8),
                            eff.property("ADBE Geometry2-0005") || eff.property(5)
                        ];
                        for (var c = 0; c < candidateProps.length; c++) {
                            var jsonEff = extractShakeJSON(candidateProps[c]);
                            if (jsonEff) return jsonEff;
                        }
                    }
                }
            }
        } catch (eEff) {}

        return "ERROR: No ArkaGraph shake found on this layer.";
    } catch (e) {
        return "ERROR: Failed to read layer shake: " + e.toString();
    }
}
