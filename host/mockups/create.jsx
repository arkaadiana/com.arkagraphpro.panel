function arkaMockupsFindOrCreateBin(parentFolder, binName) {
    for (var i = 1; i <= parentFolder.numItems; i++) {
        var child = parentFolder.item(i);
        if ((child instanceof FolderItem) && child.name === binName) {
            return child;
        }
    }
    var created = app.project.items.addFolder(binName);
    created.parentFolder = parentFolder;
    return created;
}

function arkaMockupsFindExistingFootage(fsPath) {
    var normTarget = String(fsPath || "").replace(/\\/g, "/").toLowerCase();
    for (var i = 1; i <= app.project.numItems; i++) {
        var item = app.project.item(i);
        if (item instanceof FootageItem && item.mainSource && item.mainSource.file) {
            var itemPath = String(item.mainSource.file.fsName || "").replace(/\\/g, "/").toLowerCase();
            if (itemPath === normTarget) {
                return item;
            }
        }
    }
    return null;
}

function arkaMockupsImportModel(filePath, targetBin) {
    var f = new File(filePath);
    if (!filePath || !f.exists) {
        return null;
    }
    var existing = arkaMockupsFindExistingFootage(f.fsName);
    if (existing) {
        return existing;
    }
    var imported = app.project.importFile(new ImportOptions(f));
    if (imported && targetBin) {
        imported.parentFolder = targetBin;
    }
    return imported;
}

function arkaMockupsEnsureAdvanced3D(comp) {
    try {
        if (comp.renderer === "ADBE Calder" || comp.renderer === "ADBE Advanced 3D") {
            return;
        }
        var renderers = comp.renderers;
        if (renderers && renderers.length) {
            for (var i = 0; i < renderers.length; i++) {
                var r = String(renderers[i] || "");
                if (r.indexOf("Calder") !== -1 || r.indexOf("Advanced") !== -1) {
                    comp.renderer = r;
                    return;
                }
            }
        }
        comp.renderer = "ADBE Calder";
    } catch (eRend) {}
}

function arkaMockupsUniqueLayerName(comp, baseName) {
    var clean = String(baseName || "Mockup Layer");
    var exists = false;
    for (var i = 1; i <= comp.numLayers; i++) {
        if (comp.layer(i).name === clean) {
            exists = true;
            break;
        }
    }
    if (!exists) return clean;
    var n = 2;
    while (n < 100) {
        var candidate = clean + " " + n;
        var taken = false;
        for (var j = 1; j <= comp.numLayers; j++) {
            if (comp.layer(j).name === candidate) {
                taken = true;
                break;
            }
        }
        if (!taken) return candidate;
        n++;
    }
    return clean;
}

function arkaMockupsRenameNullSource(nullLayer, targetName, deviceBin) {
    try {
        if (nullLayer && nullLayer.source) {
            nullLayer.source.name = targetName;
            if (deviceBin) {
                nullLayer.source.parentFolder = deviceBin;
            }
        }
    } catch (eSrc) {}
}

function arkaMockupsApplyRigNullProps(layer, pos, rotDeg) {
    layer.threeDLayer = true;
    try {
        layer.transform.anchorPoint.setValue([0, 0, 0]);
    } catch (eAp) {}
    layer.transform.position.setValue(pos);
    if (rotDeg) {
        try {
            layer.transform.orientation.setValue([0, 0, 0]);
            layer.transform.xRotation.setValue(rotDeg[0] || 0);
            layer.transform.yRotation.setValue(rotDeg[1] || 0);
            layer.transform.zRotation.setValue(rotDeg[2] || 0);
        } catch (eRot) {}
    }
}

function arkaMockupsApplyRoundedMask(layer, width, height, radiusPx) {
    var r = Math.min(Math.max(0, Number(radiusPx) || 0), width * 0.5, height * 0.5);
    if (r <= 0.5) return;
    try {
        var mask = layer.Masks.addProperty("ADBE Mask Atom");
        mask.name = "Screen Bezel Radius";
        mask.maskMode = MaskMode.ADD;
        var k = 0.55228475;
        var h = r * k;
        var shape = new Shape();
        shape.vertices = [
            [r, 0],
            [width - r, 0],
            [width, r],
            [width, height - r],
            [width - r, height],
            [r, height],
            [0, height - r],
            [0, r]
        ];
        shape.inTangents = [
            [-h, 0],
            [0, 0],
            [0, -h],
            [0, 0],
            [h, 0],
            [0, 0],
            [0, h],
            [0, 0]
        ];
        shape.outTangents = [
            [0, 0],
            [h, 0],
            [0, 0],
            [0, h],
            [0, 0],
            [-h, 0],
            [0, 0],
            [0, -h]
        ];
        shape.closed = true;
        mask.property("ADBE Mask Shape").setValue(shape);
    } catch (eMask) {}
}

function arkaMockupsAddSlider(layer, sliderName, defaultVal) {
    var s = layer.Effects.addProperty("ADBE Slider Control");
    s.name = sliderName;
    try {
        s.property("ADBE Slider Control-0001").setValue(Number(defaultVal) || 0);
    } catch (eS) {}
    return s;
}

function arkaMockupsAddCheckbox(layer, cbName, defaultChecked) {
    var c = layer.Effects.addProperty("ADBE Checkbox Control");
    c.name = cbName;
    try {
        c.property("ADBE Checkbox Control-0001").setValue(defaultChecked ? 1 : 0);
    } catch (eC) {}
    return c;
}

function arkaMockupsAddGaussianBlur(layer, radius) {
    try {
        var fx = layer.Effects.addProperty("ADBE Gaussian Blur 2");
        if (!fx) fx = layer.Effects.addProperty("ADBE Gaussian Blur");
        if (fx) fx.property(1).setValue(radius);
    } catch (eBlur) {}
}

function arkaMockupsInsertSelectedLayers(screenComp, scWidth, scHeight, selectedLayers, fitMode, compTime) {
    var insertedCount = 0;
    if (!selectedLayers || !selectedLayers.length) return 0;
    var mode = String(fitMode || "cover");
    var evalTime = Number(compTime) || 0;
    for (var i = selectedLayers.length - 1; i >= 0; i--) {
        var srcLayer = selectedLayers[i];
        if (!srcLayer) continue;
        var origScale = [100, 100];
        try { origScale = srcLayer.transform.scale.value; } catch (eSc0) {}
        var copied = null;
        try {
            srcLayer.copyToComp(screenComp);
            copied = screenComp.layer(1);
        } catch (eCopy) {
            try {
                if (srcLayer.source) {
                    copied = screenComp.layers.add(srcLayer.source);
                }
            } catch (eAddSrc) {}
        }
        if (!copied) continue;
        try { copied.threeDLayer = false; } catch (e3d) {}
        try { copied.parent = null; } catch (ePar) {}
        try { copied.startTime = 0; } catch (eSt) {}
        try {
            var lw = Number(copied.width) || 0;
            var lh = Number(copied.height) || 0;
            var apX = lw * 0.5;
            var apY = lh * 0.5;
            if ((lw <= 0 || lh <= 0) && typeof copied.sourceRectAtTime === "function") {
                try {
                    var rect = copied.sourceRectAtTime(evalTime, false);
                    if (rect && rect.width > 0 && rect.height > 0) {
                        lw = rect.width;
                        lh = rect.height;
                        apX = rect.left + lw * 0.5;
                        apY = rect.top + lh * 0.5;
                    }
                } catch (eRect) {}
            }
            if (lw > 0 && lh > 0) {
                try { copied.transform.anchorPoint.setValue([apX, apY]); } catch (eApSet) {}
                try { copied.transform.position.setValue([scWidth * 0.5, scHeight * 0.5]); } catch (ePosSet) {}
                if (mode === "keep") {
                    try { copied.transform.scale.setValue([origScale[0] || 100, origScale[1] || 100]); } catch (eKeep) {}
                } else {
                    var sx = scWidth / lw;
                    var sy = scHeight / lh;
                    var factor = (mode === "contain" ? Math.min(sx, sy) : Math.max(sx, sy)) * 100;
                    try { copied.transform.scale.setValue([factor, factor]); } catch (eFit) {}
                }
            }
        } catch (eXform) {}
        try { srcLayer.enabled = false; } catch (eDis) {}
        insertedCount++;
    }
    return insertedCount;
}

function arkaMockupsBuildScreenLayers(screenComp, scWidth, scHeight, cornerR, mainCompName, rootNullName, hingeNullName, screenOpts) {
    var sOpts = screenOpts || {};
    var enableShadow = sOpts.bezelShadow !== false;
    var enableGlare = sOpts.glassGlare !== false;
    var enableAdaptive = sOpts.adaptiveGlare !== false;

    var bgSolid = screenComp.layers.addSolid([0.07, 0.09, 0.14], "Drop Content Here", scWidth, scHeight, 1, screenComp.duration);
    bgSolid.locked = false;
    try {
        var ramp = bgSolid.Effects.addProperty("ADBE Ramp");
        if (ramp) {
            ramp.property("ADBE Ramp-0001").setValue([scWidth * 0.5, 0]);
            ramp.property("ADBE Ramp-0002").setValue([0.10, 0.13, 0.20, 1]);
            ramp.property("ADBE Ramp-0003").setValue([scWidth * 0.5, scHeight]);
            ramp.property("ADBE Ramp-0004").setValue([0.04, 0.05, 0.08, 1]);
        }
    } catch (eRamp) {}

    var insertedCount = 0;
    if (sOpts.useSelectedLayer && sOpts.selectedLayers && sOpts.selectedLayers.length > 0) {
        insertedCount = arkaMockupsInsertSelectedLayers(
            screenComp,
            scWidth,
            scHeight,
            sOpts.selectedLayers,
            sOpts.selectedFitMode || "cover",
            sOpts.compTime || 0
        );
    }

    var escComp = mainCompName.replace(/"/g, '\\"');
    var escNull = rootNullName.replace(/"/g, '\\"');
    var escHinge = hingeNullName ? hingeNullName.replace(/"/g, '\\"') : "";

    if (enableShadow) {
        try {
            var shadowLayer = screenComp.layers.addShape();
            shadowLayer.name = "Bezel Inner Shadow";
            shadowLayer.blendingMode = BlendingMode.MULTIPLY;
            var shContents = shadowLayer.property("ADBE Root Vectors Group");
            var shGroup = shContents.addProperty("ADBE Vector Group");
            var shRect = shGroup.property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Rect");
            shRect.property("ADBE Vector Rect Size").setValue([scWidth, scHeight]);
            if (cornerR > 0) shRect.property("ADBE Vector Rect Roundness").setValue(cornerR);
            var shStroke = shGroup.property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Stroke");
            shStroke.property("ADBE Vector Stroke Color").setValue([0, 0, 0, 1]);
            shStroke.property("ADBE Vector Stroke Width").setValue(Math.max(14, Math.round(scWidth * 0.032)));
            arkaMockupsAddGaussianBlur(shadowLayer, Math.max(20, Math.round(scWidth * 0.04)));
            shadowLayer.transform.opacity.expression =
                'try { comp("' + escComp + '").layer("' + escNull + '").effect("Bezel Shadow")(1).value * 0.7; } catch (e) { 18; }';
        } catch (eSh) {}
    }

    if (enableGlare) {
        try {
            var glareLayer = screenComp.layers.addShape();
            glareLayer.name = "Glass Reflection";
            glareLayer.blendingMode = BlendingMode.SCREEN;
            var glContents = glareLayer.property("ADBE Root Vectors Group");

            var band1 = glContents.addProperty("ADBE Vector Group");
            band1.name = "Soft Specular Sweep";
            var r1 = band1.property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Rect");
            r1.property("ADBE Vector Rect Size").setValue([Math.round(scWidth * 0.48), Math.round(scHeight * 2.1)]);
            r1.property("ADBE Vector Rect Roundness").setValue(Math.round(scWidth * 0.14));
            var p1 = band1.property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Fill");
            p1.property("ADBE Vector Fill Color").setValue([0.92, 0.96, 1, 1]);
            band1.transform.position.setValue([-scWidth * 0.18, -scHeight * 0.06]);

            var band2 = glContents.addProperty("ADBE Vector Group");
            band2.name = "Crisp Edge Highlight";
            var r2 = band2.property("ADBE Vectors Group").addProperty("ADBE Vector Shape - Rect");
            r2.property("ADBE Vector Rect Size").setValue([Math.round(scWidth * 0.11), Math.round(scHeight * 2.1)]);
            r2.property("ADBE Vector Rect Roundness").setValue(Math.round(scWidth * 0.04));
            var p2 = band2.property("ADBE Vectors Group").addProperty("ADBE Vector Graphic - Fill");
            p2.property("ADBE Vector Fill Color").setValue([1, 1, 1, 1]);
            band2.transform.position.setValue([scWidth * 0.18, scHeight * 0.02]);

            arkaMockupsAddGaussianBlur(glareLayer, Math.max(54, Math.round(scWidth * 0.13)));

            var hingePitchStmt = escHinge
                ? 'var hp = 0; try { hp = mc.layer("' + escHinge + '").transform.xRotation.value; } catch (eH) {}\n'
                : 'var hp = 0;\n';

            var angleHelper =
                'var mc = comp("' + escComp + '");\n' +
                'var rig = mc.layer("' + escNull + '");\n' +
                'var adp = 1; try { adp = rig.effect("Adaptive Glare")(1).value; } catch (eA) {}\n' +
                'function normDeg(a) { return (((a % 360) + 540) % 360) - 180; }\n' +
                'var ori = rig.transform.orientation.value;\n' +
                'var rp = rig.transform.position.value;\n' +
                hingePitchStmt +
                'var rawYaw = normDeg(ori[1]) + normDeg(rig.transform.yRotation.value);\n' +
                'var rawPitch = normDeg(ori[0]) + normDeg(rig.transform.xRotation.value) + normDeg(hp);\n' +
                'var rawRoll = normDeg(ori[2]) + normDeg(rig.transform.zRotation.value);\n' +
                'var yaw = normDeg(rawYaw) + ((rp[0] - mc.width * 0.5) * 0.035);\n' +
                'var pitch = normDeg(rawPitch) - ((rp[1] - mc.height * 0.5) * 0.035);\n' +
                'var roll = normDeg(rawRoll);\n';

            if (enableAdaptive) {
                glareLayer.transform.position.expression =
                    'try {\n' +
                    angleHelper +
                    '  if (adp < 0.5) { value; } else {\n' +
                    '    var cx = thisComp.width * 0.5;\n' +
                    '    var cy = thisComp.height * 0.5;\n' +
                    '    var dx = -thisComp.width * 0.55 * Math.sin(degreesToRadians(yaw));\n' +
                    '    var dy = thisComp.height * 0.42 * Math.sin(degreesToRadians(pitch));\n' +
                    '    [cx + dx, cy + dy];\n' +
                    '  }\n' +
                    '} catch (e) { value; }';

                glareLayer.transform.rotation.expression =
                    'try {\n' +
                    angleHelper +
                    '  var baseAng = rig.effect("Reflection Angle")(1).value;\n' +
                    '  adp < 0.5 ? baseAng : (baseAng + 18 * Math.sin(degreesToRadians(yaw)) - 14 * Math.sin(degreesToRadians(pitch)) + 10 * Math.sin(degreesToRadians(roll)));\n' +
                    '} catch (e) { -28; }';

                glareLayer.transform.scale.expression =
                    'try {\n' +
                    angleHelper +
                    '  adp < 0.5 ? [100, 100] : [100 + Math.abs(Math.sin(degreesToRadians(yaw))) * 26, 100 + Math.abs(Math.sin(degreesToRadians(pitch))) * 18];\n' +
                    '} catch (e) { [100, 100]; }';

                glareLayer.transform.opacity.expression =
                    'try {\n' +
                    angleHelper +
                    '  var baseOp = rig.effect("Glass Reflection")(1).value * 0.36;\n' +
                    '  if (adp < 0.5) { baseOp; } else {\n' +
                    '    var sy = Math.sin(degreesToRadians(yaw));\n' +
                    '    var sp = Math.sin(degreesToRadians(pitch));\n' +
                    '    var grazing = Math.min(1, Math.sqrt(sy * sy + sp * sp));\n' +
                    '    var fresnel = 0.58 + 0.84 * grazing;\n' +
                    '    Math.min(100, baseOp * fresnel);\n' +
                    '  }\n' +
                    '} catch (e) { 12; }';
            } else {
                glareLayer.transform.rotation.expression =
                    'try { comp("' + escComp + '").layer("' + escNull + '").effect("Reflection Angle")(1).value; } catch (e) { -28; }';
                glareLayer.transform.opacity.expression =
                    'try { comp("' + escComp + '").layer("' + escNull + '").effect("Glass Reflection")(1).value * 0.36; } catch (e) { 12; }';
            }
        } catch (eGl) {}
    }

    return insertedCount;
}

function arkaMockupsEnsureStudioLights(comp, rootNull, deviceLabel, startTime, intensityVal) {
    try {
        var escNull = rootNull.name.replace(/"/g, '\\"');
        if (typeof LightType !== "undefined" && typeof LightType.ENVIRONMENT !== "undefined") {
            var envName = arkaMockupsUniqueLayerName(comp, deviceLabel + " - Env Reflection Light");
            var envLight = comp.layers.addLight(envName, [comp.width * 0.5, comp.height * 0.5]);
            envLight.lightType = LightType.ENVIRONMENT;
            envLight.startTime = startTime;
            try { envLight.label = 6; } catch (eLE) {}
            try {
                envLight.lightOption.intensity.setValue(85);
                envLight.lightOption.intensity.expression =
                    '0.85 * thisComp.layer("' + escNull + '").effect("Studio Light")("Slider");';
            } catch (eEI) {}
        }

        var keyName = arkaMockupsUniqueLayerName(comp, deviceLabel + " - Key Specular Light");
        var keyLight = comp.layers.addLight(keyName, [comp.width * 0.5, comp.height * 0.5]);
        keyLight.lightType = LightType.POINT;
        keyLight.startTime = startTime;
        keyLight.transform.position.setValue([comp.width * 0.08, comp.height * 0.06, -comp.width * 0.8]);
        try { keyLight.label = 6; } catch (eLK) {}
        try {
            keyLight.lightOption.intensity.setValue(Number(intensityVal) || 100);
            keyLight.lightOption.intensity.expression =
                '1.15 * thisComp.layer("' + escNull + '").effect("Studio Light")("Slider");';
        } catch (eKI) {}
    } catch (eLight) {}
}

function arkaMockupsCreateRig(payloadJSON) {
    var undoStarted = false;
    try {
        if (!app.project || !(app.project.activeItem instanceof CompItem)) {
            return JSON.stringify({ ok: false, error: "Please open or select an active composition." });
        }

        var spec = payloadJSON ? JSON.parse(payloadJSON) : {};
        var comp = app.project.activeItem;
        var deviceId = String(spec.deviceId || "device");
        var deviceLabel = String(spec.label || deviceId);
        var parts = spec.parts || [];
        var lighting = spec.lighting || {};
        var rootPos = [comp.width * 0.5, (comp.height * 0.5) + (Number(spec.rootOffsetY) || 0), 0];
        var rootName = arkaMockupsUniqueLayerName(comp, String(spec.rootNullName || (deviceLabel + " - Rig Control")));
        var insertAtCti = spec.insertAtCti === true;
        var startTime = insertAtCti ? comp.time : 0;
        var capturedSelected = [];
        if (comp.selectedLayers && comp.selectedLayers.length > 0) {
            for (var sIdx = 0; sIdx < comp.selectedLayers.length; sIdx++) {
                capturedSelected.push(comp.selectedLayers[sIdx]);
            }
        }

        app.beginUndoGroup("ArkaGraph: Add Mockup " + deviceLabel);
        undoStarted = true;

        arkaMockupsEnsureAdvanced3D(comp);

        var rootBin = arkaMockupsFindOrCreateBin(app.project.rootFolder, "_ARKAMOCKUP_ASSETS");
        var deviceBin = arkaMockupsFindOrCreateBin(rootBin, deviceLabel);

        var rootNull = comp.layers.addNull();
        rootNull.name = rootName;
        rootNull.startTime = startTime;
        arkaMockupsRenameNullSource(rootNull, rootName, deviceBin);
        arkaMockupsApplyRigNullProps(rootNull, rootPos, [0, 0, 0]);
        try { rootNull.label = 11; } catch (eLabR) {}

        var hingeNull = null;
        var hingeSpec = spec.hinge;
        if (hingeSpec) {
            var slider = arkaMockupsAddSlider(rootNull, String(hingeSpec.sliderName || "Lid Open Angle"), Number(hingeSpec.openAngleDeg || 105));

            var hingeName = arkaMockupsUniqueLayerName(comp, String(hingeSpec.nullName || (deviceLabel + " - Lid Hinge")));
            hingeNull = comp.layers.addNull();
            hingeNull.name = hingeName;
            hingeNull.startTime = startTime;
            arkaMockupsRenameNullSource(hingeNull, hingeName, deviceBin);
            hingeNull.parent = rootNull;
            var pivotPos = hingeSpec.pivotPositionOffsetPx || [0, 0, 0];
            var restDeg = Number(hingeSpec.lidRestOpenAngleDeg || 90);
            arkaMockupsApplyRigNullProps(hingeNull, pivotPos, [Number(hingeSpec.xRotationDeg || 0), 0, 0]);
            try { hingeNull.label = 9; } catch (eLabH) {}
            try {
                hingeNull.transform.xRotation.expression =
                    restDeg + ' - thisComp.layer("' + rootNull.name.replace(/"/g, '\\"') + '").effect("' + slider.name.replace(/"/g, '\\"') + '")("Slider");';
            } catch (eExpr) {}
        }

        var feat = spec.features || {};
        var useGlassGlare = feat.glassGlare !== false;
        var useAdaptiveGlare = useGlassGlare && feat.adaptiveGlare !== false && lighting.adaptiveGlare !== false;
        var useBezelShadow = feat.bezelShadow !== false;
        var useRoundedMask = feat.roundedMask !== false;
        var useStudioLight = feat.studioLights !== false && spec.addStudioLight !== false;

        if (useGlassGlare) {
            arkaMockupsAddSlider(rootNull, "Glass Reflection", Number(lighting.glareOpacity !== undefined ? lighting.glareOpacity : 35));
            arkaMockupsAddSlider(rootNull, "Reflection Angle", Number(lighting.glareAngle !== undefined ? lighting.glareAngle : -28));
            if (useAdaptiveGlare) {
                arkaMockupsAddCheckbox(rootNull, "Adaptive Glare", true);
            }
        }
        if (useBezelShadow) {
            arkaMockupsAddSlider(rootNull, "Bezel Shadow", Number(lighting.bezelShadow !== undefined ? lighting.bezelShadow : 25));
        }
        if (useStudioLight) {
            arkaMockupsAddSlider(rootNull, "Studio Light", Number(lighting.studioLightIntensity !== undefined ? lighting.studioLightIntensity : 100));
        }

        var importedParts = [];
        for (var i = 0; i < parts.length; i++) {
            var part = parts[i];
            if (!part || !part.path) continue;
            var footage = arkaMockupsImportModel(part.path, deviceBin);
            if (!footage) {
                throw new Error("Missing 3D asset file: " + part.path);
            }
            var modelLayer = comp.layers.add(footage);
            modelLayer.name = arkaMockupsUniqueLayerName(comp, String(part.layerName || (deviceLabel + " - Body (3D)")));
            modelLayer.startTime = startTime;
            modelLayer.threeDLayer = true;
            var targetParent = (part.parentRole === "hinge" && hingeNull) ? hingeNull : rootNull;
            modelLayer.parent = targetParent;
            try {
                modelLayer.transform.anchorPoint.setValue([0, 0, 0]);
            } catch (eModelAp) {}
            try {
                modelLayer.transform.orientation.setValue([0, 0, 0]);
                modelLayer.transform.xRotation.setValue(0);
                modelLayer.transform.yRotation.setValue(0);
                modelLayer.transform.zRotation.setValue(0);
            } catch (eModelRot) {}
            modelLayer.transform.position.setValue(part.localPositionPx || [0, 0, 0]);
            var modelPct = Number(spec.modelScalePct) || 100;
            try {
                modelLayer.transform.scale.setValue([modelPct, modelPct, modelPct]);
            } catch (eScale) {}
            try { modelLayer.label = 8; } catch (eLabM) {}
            importedParts.push(modelLayer.name);
        }

        var screenSpec = spec.screen;
        var screenCompName = "";
        var fittedCount = 0;
        if (screenSpec) {
            var scWidth = Math.max(16, Math.round(Number(screenSpec.widthPx) || 1920));
            var scHeight = Math.max(16, Math.round(Number(screenSpec.heightPx) || 1080));
            var cornerR = Number(screenSpec.cornerRadiusCompPx || screenSpec.cornerRadiusPx) || 0;
            var desiredScreenName = arkaMockupsUniqueLayerName(comp, String(screenSpec.compName || (deviceLabel + " - Screen")));
            var screenComp = app.project.items.addComp(
                desiredScreenName,
                scWidth,
                scHeight,
                1,
                comp.duration,
                comp.frameRate
            );
            screenComp.parentFolder = deviceBin;
            fittedCount = arkaMockupsBuildScreenLayers(
                screenComp,
                scWidth,
                scHeight,
                cornerR,
                comp.name,
                rootNull.name,
                hingeNull ? hingeNull.name : "",
                {
                    glassGlare: useGlassGlare,
                    adaptiveGlare: useAdaptiveGlare,
                    bezelShadow: useBezelShadow,
                    useSelectedLayer: feat.useSelectedLayer !== false,
                    selectedFitMode: String(feat.selectedFitMode || "cover"),
                    selectedLayers: capturedSelected,
                    compTime: comp.time
                }
            );

            var screenLayer = comp.layers.add(screenComp);
            screenLayer.name = desiredScreenName;
            screenLayer.startTime = startTime;
            screenLayer.threeDLayer = true;
            screenLayer.parent = (screenSpec.parentRole === "hinge" && hingeNull) ? hingeNull : rootNull;
            screenLayer.transform.position.setValue(screenSpec.localPositionPx || [0, 0, 0]);
            var sScale = screenSpec.scalePct || [100, 100, 100];
            screenLayer.transform.scale.setValue([sScale[0] || 100, sScale[1] || 100, sScale[2] || 100]);
            var sRot = screenSpec.localRotationDeg || [0, 0, 0];
            try {
                screenLayer.transform.orientation.setValue([0, 0, 0]);
                screenLayer.transform.xRotation.setValue(sRot[0] || 0);
                screenLayer.transform.yRotation.setValue(sRot[1] || 0);
                screenLayer.transform.zRotation.setValue(sRot[2] || 0);
            } catch (eScRot) {}
            try { screenLayer.label = 10; } catch (eLabS) {}
            if (useRoundedMask && cornerR > 0) {
                arkaMockupsApplyRoundedMask(screenLayer, scWidth, scHeight, cornerR);
            }
            screenCompName = screenComp.name;
        }

        if (useStudioLight) {
            arkaMockupsEnsureStudioLights(comp, rootNull, deviceLabel, startTime, lighting.studioLightIntensity);
        }

        return JSON.stringify({
            ok: true,
            deviceId: deviceId,
            originConvention: spec.originConvention || "",
            rootNullName: rootNull.name,
            hingeNullName: hingeNull ? hingeNull.name : "",
            screenCompName: screenCompName,
            fittedLayersCount: fittedCount,
            partsCount: importedParts.length
        });
    } catch (e) {
        return JSON.stringify({ ok: false, error: e.toString() });
    } finally {
        if (undoStarted) {
            try { app.endUndoGroup(); } catch (eEnd) {}
        }
    }
}
