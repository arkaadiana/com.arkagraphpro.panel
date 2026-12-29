function arkaIconsCreateShapeLayer(payloadJSON) {
    var undoStarted = false;
    try {
        var comp = app.project.activeItem;
        if (!comp || !(comp instanceof CompItem)) {
            return JSON.stringify({ ok: false, error: "Open a composition first." });
        }

        var payload = {};
        try {
            payload = JSON.parse(payloadJSON);
        } catch (eJson) {
            return JSON.stringify({ ok: false, error: "Invalid icon payload JSON." });
        }

        var paths = payload.paths;
        if (!paths || !paths.length) {
            return JSON.stringify({ ok: false, error: "No vector paths found in icon." });
        }

        var iconName = String(payload.name || "icon");
        var hex = String(payload.colorHex || "#FFFFFF").replace("#", "").replace(/^\s+|\s+$/g, "");
        if (hex.length === 3) {
            hex = hex.charAt(0) + hex.charAt(0) + hex.charAt(1) + hex.charAt(1) + hex.charAt(2) + hex.charAt(2);
        }
        var r = 1;
        var g = 1;
        var b = 1;
        if (hex.length === 6) {
            var pr = parseInt(hex.substring(0, 2), 16) / 255;
            var pg = parseInt(hex.substring(2, 4), 16) / 255;
            var pb = parseInt(hex.substring(4, 6), 16) / 255;
            if (!isNaN(pr) && !isNaN(pg) && !isNaN(pb)) {
                r = pr;
                g = pg;
                b = pb;
            }
        }
        var rgba = [r, g, b, 1];

        var strokeWidth = (typeof payload.strokeWidth === "number" && !isNaN(payload.strokeWidth)) ? payload.strokeWidth : 4;
        if (strokeWidth < 0.5) strokeWidth = 0.5;
        var addTrimPaths = payload.addTrimPaths === true;
        var insertAtCti = payload.insertAtCti === true;

        var topSelectedLayer = (comp.selectedLayers && comp.selectedLayers.length > 0) ? comp.selectedLayers[0] : null;

        function mapLineCap(capStr) {
            if (capStr === "round") return 2;
            if (capStr === "square") return 3;
            return 1;
        }

        function mapLineJoin(joinStr) {
            if (joinStr === "round") return 2;
            if (joinStr === "bevel") return 3;
            return 1;
        }

        function addShapeItem(groupContents, pathObj, idx) {
            var shapeGroup = groupContents.addProperty("ADBE Vector Shape - Group");
            shapeGroup.name = "Path " + (idx + 1);
            var shp = new Shape();
            shp.vertices = pathObj.vertices;
            shp.inTangents = pathObj.inTangents;
            shp.outTangents = pathObj.outTangents;
            shp.closed = !!pathObj.closed;
            shapeGroup.property("ADBE Vector Shape").setValue(shp);
        }

        function applyStroke(groupContents, pathObj) {
            var stroke = groupContents.addProperty("ADBE Vector Graphic - Stroke");
            stroke.property("ADBE Vector Stroke Color").setValue(rgba);
            stroke.property("ADBE Vector Stroke Width").setValue(strokeWidth);
            try {
                stroke.property("ADBE Vector Stroke Line Cap").setValue(mapLineCap(pathObj ? pathObj.lineCap : "round"));
                stroke.property("ADBE Vector Stroke Line Join").setValue(mapLineJoin(pathObj ? pathObj.lineJoin : "round"));
            } catch (eStrokeProps) {}
        }

        function applyFill(groupContents) {
            var fill = groupContents.addProperty("ADBE Vector Graphic - Fill");
            fill.property("ADBE Vector Fill Color").setValue(rgba);
        }

        app.beginUndoGroup("ArkaGraph: Add Icon " + iconName);
        undoStarted = true;

        var layer = comp.layers.addShape();
        layer.name = "Icon - " + iconName;
        layer.property("ADBE Transform Group").property("ADBE Position").setValue([comp.width / 2, comp.height / 2]);

        if (topSelectedLayer !== null) {
            try {
                layer.moveBefore(topSelectedLayer);
            } catch (eMove) {}
        }

        if (insertAtCti) {
            layer.startTime = comp.time;
        }

        var rootVectors = layer.property("ADBE Root Vectors Group");
        var outerGroup = rootVectors.addProperty("ADBE Vector Group");
        outerGroup.name = "Icon Paths";
        var outerContents = outerGroup.property("ADBE Vectors Group");

        var hasStroke = false;
        var hasFill = false;
        var firstMode = paths[0].mode || "stroke";
        var isMixed = false;
        var i;

        for (i = 0; i < paths.length; i++) {
            var m = paths[i].mode || "stroke";
            if (m === "stroke" || m === "both") hasStroke = true;
            if (m === "fill" || m === "both") hasFill = true;
            if (m !== firstMode) isMixed = true;
        }

        if (!isMixed) {
            for (i = 0; i < paths.length; i++) {
                addShapeItem(outerContents, paths[i], i);
            }
            if (hasFill) applyFill(outerContents);
            if (hasStroke) applyStroke(outerContents, paths[0]);
        } else {
            for (i = 0; i < paths.length; i++) {
                var subItem = outerContents.addProperty("ADBE Vector Group");
                subItem.name = "Element " + (i + 1);
                var subContents = subItem.property("ADBE Vectors Group");
                addShapeItem(subContents, paths[i], i);
                var itemMode = paths[i].mode || "stroke";
                if (itemMode === "fill" || itemMode === "both") applyFill(subContents);
                if (itemMode === "stroke" || itemMode === "both") applyStroke(subContents, paths[i]);
            }
        }

        if (addTrimPaths && hasStroke) {
            var trim = outerContents.addProperty("ADBE Vector Filter - Trim");
            trim.property("ADBE Vector Trim Start").setValue(0);
            trim.property("ADBE Vector Trim End").setValue(100);
            trim.property("ADBE Vector Trim Offset").setValue(0);
        }

        return JSON.stringify({
            ok: true,
            layerName: layer.name,
            pathCount: paths.length
        });
    } catch (e) {
        return JSON.stringify({
            ok: false,
            error: e && e.message ? e.message : String(e)
        });
    } finally {
        if (undoStarted) {
            try { app.endUndoGroup(); } catch (eEnd) {}
        }
    }
}
