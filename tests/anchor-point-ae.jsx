// Native AE integration checks. Run with $.evalFile(new File(pathToThisFile)).
// Returns a JSON report; temporary layers, footage and composition are removed.
(function () {
    var root = (new File($.fileName)).parent.parent;
    var sourceFile = new File(root.fsName + "/host/core/anchor-point.jsx");
    if (!sourceFile.open("r")) throw new Error("Cannot read anchor host script.");
    var source = sourceFile.read(); sourceFile.close(); eval(source);
    var original = app.project.activeItem, comp = null, created = [], failures = [], checks = 0, applied = 0;
    var initialItems = {};
    for (var item = 1; item <= app.project.numItems; item++) initialItems[app.project.item(item).id] = true;
    function arkaGraphGetActiveComposition() { return comp; }
    function vector(value) { var result = []; for (var i = 0; i < value.length; i++) result.push(Number(value[i])); return result; }
    function check(condition, message) { checks++; if (!condition) throw new Error(message); }
    function near(actual, expected, message) {
        for (var axis = 0; axis < expected.length; axis++) {
            check(isFinite(actual[axis]) && Math.abs(actual[axis] - expected[axis]) < 0.003,
                message + " axis " + axis + ": " + actual[axis] + " != " + expected[axis]);
        }
    }
    function geometry(layer, vertices, effectIndex) {
        // addProperty recreates the indexed Effects group, invalidating handles.
        var effect = layer.property("ADBE Effect Parade").property(effectIndex);
        var probe = { effect: effect, point: effect.property(1) }, result = [];
        for (var i = 0; i < vertices.length; i++) result.push(vector(arkaGraphAnchorWorld(probe, vertices[i], comp.time)));
        return result;
    }
    var cases = [
        { name: "default", scale: [100,100,100] },
        { name: "55 percent", scale: [55,55,55] },
        { name: "rotated", scale: [55,85,70], rotation: 37, tilt: true },
        { name: "negative scale", scale: [-55,85,70], rotation: 27 },
        { name: "parented", scale: [55,85,70], rotation: 37, parent: true, tilt: true },
        { name: "separated", scale: [55,85,70], rotation: 37, parent: true, separated: true },
        { name: "keyframes", scale: [55,85,70], rotation: 37, parent: true, separated: true, keyed: true },
        { name: "expressions", scale: [55,55,55], rotation: 37, parent: true, expressions: true }
    ];
    var targets = [
        { bounds: "layer", x: 79, y: 59.8 },
        { bounds: "layer", x: 25.125, y: 90.375 },
        { units: "px", x: 91.123456789, y: -287.987654321, keepZ: false, z: 13.6789 }
    ];
    app.beginUndoGroup("ArkaGraph: Native anchor integration checks");
    try {
        comp = app.project.items.addComp("__AG_ANCHOR_TEST__", 1920, 1080, 1, 3, 60);
        comp.time = 2 / 3;
        for (var mode = 0; mode < 2; mode++) for (var scenario = 0; scenario < cases.length; scenario++) {
            var setup = cases[scenario], layer = null, parent = null;
            var label = (mode ? "3D " : "2D ") + setup.name;
            try {
                for (var selection = comp.selectedLayers.length - 1; selection >= 0; selection--) comp.selectedLayers[selection].selected = false;
                if (setup.parent) {
                    parent = comp.layers.addShape(); parent.name = "__AG_TEST_PARENT__"; parent.threeDLayer = !!mode;
                    var pt = parent.property("ADBE Transform Group");
                    pt.property("ADBE Position").setValue([610,320,43]);
                    pt.property("ADBE Scale").setValue([125,80,90]);
                    pt.property("ADBE Rotate Z").setValue(27);
                    if (mode) pt.property("ADBE Orientation").setValue([10,20,5]);
                    parent.selected = false;
                }
                layer = comp.layers.addSolid([1,0,0], "__AG_TEST_SOLID__", 1920, 1080, 1, 3);
                created.push(layer.source); layer.threeDLayer = !!mode;
                if (parent) layer.parent = parent;
                var transform = layer.property("ADBE Transform Group");
                var anchor = transform.property("ADBE Anchor Point"), position = transform.property("ADBE Position");
                anchor.setValue([960,540,0]); position.setValue([960,540,0]);
                transform.property("ADBE Scale").setValue(setup.scale);
                transform.property("ADBE Rotate Z").setValue(setup.rotation || 0);
                if (mode && setup.tilt) {
                    transform.property("ADBE Rotate X").setValue(12);
                    transform.property("ADBE Rotate Y").setValue(-17);
                    transform.property("ADBE Orientation").setValue([7,-11,5]);
                }
                if (setup.keyed) {
                    anchor.setValueAtTime(0,[960,540,0]); anchor.setValueAtTime(2,[1100,600,20]);
                    position.setValueAtTime(0,[960,540,0]); position.setValueAtTime(2,[1200,700,100]);
                }
                if (setup.separated) position.dimensionsSeparated = true;
                if (setup.expressions) {
                    anchor.expression = "var a=value;\n[a[0]+9,a[1]-7,a.length>2?a[2]:0];";
                    position.expression = mode ? "[915.25,642.125,77.75];" : "[915.25,642.125];";
                }
                layer.selected = true;
                var oracle = arkaGraphAnchorProbe(layer), effectIndex = oracle.effect.propertyIndex;
                var vertices = [[0,0,0],[1920,0,0],[0,1080,0],[1920,1080,0]];
                if (mode) vertices.push([0,0,100]);
                for (var move = 0; move < targets.length; move++) {
                    var before = geometry(layer,vertices,effectIndex);
                    var response = arkaGraphApplyAnchor(JSON.stringify(targets[move]));
                    check(response.indexOf("ERROR:") !== 0, label + ": " + response);
                    var result = JSON.parse(response); check(result.applied === 1 && result.skipped === 0, label + ": unexpected result"); applied++;
                    var after = geometry(layer,vertices,effectIndex);
                    for (var vertex = 0; vertex < vertices.length; vertex++) near(after[vertex], before[vertex], label + " preserves world vertex " + vertex);
                    var syncResponse = arkaGraphReadAnchor(JSON.stringify(targets[move]));
                    check(syncResponse.indexOf("ERROR:") !== 0, label + " sync: " + syncResponse);
                    var synced = JSON.parse(syncResponse);
                    var target = targets[move];
                    near(synced.anchor, [target.units === "px" ? target.x : 1920 * target.x / 100,
                        target.units === "px" ? target.y : 1080 * target.y / 100], label + " reads the applied anchor");
                    if (mode && target.keepZ === false) near([synced.anchor[2]], [target.z], label + " updates depth");
                    check(layer.property("ADBE Effect Parade").numProperties === 1, label + " removes compensation probe");
                }
            } catch (error) { failures.push(label + ": " + error.toString() + " at line " + error.line); }
            finally { if (layer) layer.remove(); if (parent) parent.remove(); }
        }
    } catch (error) { failures.push(error.toString()); }
    finally {
        if (comp) comp.remove();
        for (var footage = created.length - 1; footage >= 0; footage--) created[footage].remove();
        for (item = app.project.numItems; item >= 1; item--) {
            var candidate = app.project.item(item);
            if (!initialItems[candidate.id] && candidate instanceof FolderItem && candidate.numItems === 0) candidate.remove();
        }
        if (original instanceof CompItem) original.openInViewer();
        app.endUndoGroup();
    }
    return arkaGraphAnchorJSON({ checks: checks, applied: applied, failures: failures });
})();
