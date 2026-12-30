function arkaGraphInspectExtractTag(name, prefix, suffix) {
    var pIdx = name.indexOf(prefix);
    if (pIdx === -1) return "";
    var start = pIdx + prefix.length;
    var end = suffix ? name.lastIndexOf(suffix) : name.length;
    if (end <= start) return "";
    return name.substring(start, end);
}

function arkaGraphInspectTrim(str) {
    return String(str || "").replace(/^\s+|\s+$/g, "");
}

function arkaGraphInspectMatchesTextPreset(name, fxName) {
    var cleanName = arkaGraphInspectTrim(name);
    var target = arkaGraphInspectTrim(fxName);
    if (!cleanName || !target) return false;
    if (cleanName === target) return true;
    if (cleanName.indexOf("[" + target + "]") !== -1) return true;
    if (cleanName === ("AG: " + target)) return true;
    if (cleanName.indexOf("AG: " + target + " (") === 0) return true;
    return false;
}

function arkaGraphInspectRestoreSelection(comp, layerIndex) {
    try {
        if (!comp || !(comp instanceof CompItem)) return;
        if (layerIndex < 1 || layerIndex > comp.numLayers) return;
        var hasSel = comp.selectedLayers && comp.selectedLayers.length > 0;
        if (!hasSel) {
            comp.layer(layerIndex).selected = true;
        }
    } catch (eSel) {}
}

function arkaGraphInspectFindProp(group, names) {
    if (!group) return null;
    for (var i = 0; i < names.length; i++) {
        try {
            var direct = group.property(names[i]);
            if (direct) return direct;
        } catch (eD) {}
    }
    try {
        for (var j = 1; j <= group.numProperties; j++) {
            var pr = group.property(j);
            if (!pr) continue;
            for (var k = 0; k < names.length; k++) {
                if (pr.matchName === names[k] || pr.name === names[k]) return pr;
            }
        }
    } catch (eS) {}
    return null;
}

function arkaGraphInspectReadEffectsList(layer) {
    var list = [];
    var fx = arkaGraphInspectFindProp(layer, ["ADBE Effect Parade", "Effects"]);
    if (!fx) return list;
    for (var i = 1; i <= fx.numProperties; i++) {
        var eff = fx.property(i);
        if (!eff) continue;
        var val = null;
        try {
            if (eff.numProperties >= 1 && eff.property(1).value !== undefined) {
                val = eff.property(1).value;
            }
        } catch (eV) {}
        list.push({ index: i, name: eff.name, matchName: eff.matchName, enabled: !!eff.enabled, value: val });
    }
    return list;
}

function arkaGraphInspectListToMap(fxList) {
    var out = {};
    for (var i = 0; i < fxList.length; i++) {
        out[fxList[i].name] = fxList[i];
    }
    return out;
}

function arkaGraphInspectDetectLayerType(layer) {
    if (layer instanceof TextLayer) return "Text";
    if (layer instanceof ShapeLayer) return "Shape";
    if (layer instanceof CameraLayer) return "Camera";
    if (layer instanceof LightLayer) return "Light";
    try {
        if (layer.nullLayer) return "Null";
        if (layer.adjustmentLayer) return "Adjustment";
        if (layer.source && layer.source instanceof CompItem) return "Precomp";
        if (layer.source && layer.source.mainSource) {
            if (layer.source.mainSource instanceof SolidSource) return "Solid";
            return "Footage";
        }
    } catch (eT) {}
    return "Layer";
}

function arkaGraphInspectCollectShake(layer, targetMode, fxMap) {
    var hasShake = false;
    var key;
    for (key in fxMap) {
        if (fxMap.hasOwnProperty(key) && key.indexOf("AG_SHAKE_") === 0) {
            hasShake = true;
            break;
        }
    }
    if (!hasShake) {
        var xf = layer.property("ADBE Transform Group");
        if (xf) {
            var checkNames = ["ADBE Position", "ADBE Rotate Z", "ADBE Scale"];
            for (var ci = 0; ci < checkNames.length; ci++) {
                try {
                    var pr = xf.property(checkNames[ci]);
                    if (pr && pr.expressionEnabled && pr.expression.indexOf("AG_SHAKE_") !== -1) {
                        hasShake = true;
                        break;
                    }
                } catch (ePr) {}
            }
        }
    }
    if (!hasShake) return null;

    function numVal(k, fallback) {
        if (fxMap[k] && typeof fxMap[k].value === "number") return Math.round(fxMap[k].value * 100) / 100;
        return fallback;
    }

    return {
        targetMode: targetMode,
        layerIndex: layer.index,
        layerName: layer.name,
        frequency: numVal("AG_SHAKE_Frequency", 0),
        master: numVal("AG_SHAKE_Master", 100),
        posX: numVal("AG_SHAKE_PosX", 0),
        posY: numVal("AG_SHAKE_PosY", 0),
        rotZ: numVal("AG_SHAKE_RotZ", 0),
        scale: numVal("AG_SHAKE_Scale", 0),
        seed: numVal("AG_SHAKE_Seed", 12345)
    };
}

function arkaGraphInspectSelectedLayer() {
    try {
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return JSON.stringify({ ok: false, error: "No active composition open in After Effects." });
        }

        var selected = comp.selectedLayers;
        if (!selected || selected.length === 0) {
            return JSON.stringify({
                ok: false,
                error: "Select a layer in your composition to inspect applied ArkaGraph presets.",
                compName: comp.name
            });
        }

        var layer = selected[0];
        var fxList = arkaGraphInspectReadEffectsList(layer);
        var fxMap = arkaGraphInspectListToMap(fxList);
        var layerInfo = {
            name: layer.name,
            index: layer.index,
            type: arkaGraphInspectDetectLayerType(layer),
            inPoint: Math.round(layer.inPoint * 100) / 100,
            outPoint: Math.round(layer.outPoint * 100) / 100,
            duration: Math.round((layer.outPoint - layer.inPoint) * 100) / 100,
            threeDLayer: !!layer.threeDLayer,
            parentName: layer.parent ? layer.parent.name : "",
            selectedCount: selected.length
        };

        var textGroups = {};
        var textOrder = [];
        function ensureTextGroup(name) {
            if (!textGroups[name]) {
                textGroups[name] = {
                    name: name,
                    hasIn: false,
                    hasOut: false,
                    isCursor: false,
                    inPower: null,
                    inDelay: null,
                    outPower: null,
                    outDelay: null,
                    blinkRate: null,
                    animatorCount: 0
                };
                textOrder.push(name);
            }
            return textGroups[name];
        }

        if (layer instanceof TextLayer) {
            var tp = arkaGraphInspectFindProp(layer, ["ADBE Text Properties", "Text"]);
            var anims = arkaGraphInspectFindProp(tp, ["ADBE Text Animators", "Animators"]);
            if (anims) {
                for (var ai = 1; ai <= anims.numProperties; ai++) {
                    var an = anims.property(ai);
                    if (!an) continue;
                    var aName = an.name || "";
                    if (aName.indexOf("AG: Cursor ") === 0 || aName.indexOf("AG: Typewriter Reveal [") === 0) {
                        var cPreset = arkaGraphInspectExtractTag(aName, "[", "]");
                        if (cPreset) {
                            var cg = ensureTextGroup(cPreset);
                            cg.isCursor = true;
                            cg.hasIn = true;
                            cg.animatorCount += 1;
                        }
                    } else if (aName.indexOf("AG:") === 0) {
                        var isIn = aName.indexOf("(IN)") !== -1;
                        var isOut = aName.indexOf("(OUT)") !== -1;
                        var base = arkaGraphInspectTrim(aName.substring(3));
                        var pCut = base.indexOf(" (IN)");
                        if (pCut === -1) pCut = base.indexOf(" (OUT)");
                        if (pCut !== -1) base = base.substring(0, pCut);
                        base = arkaGraphInspectTrim(base);
                        if (base) {
                            var tg = ensureTextGroup(base);
                            if (isIn) tg.hasIn = true;
                            if (isOut) tg.hasOut = true;
                            tg.animatorCount += 1;
                        }
                    } else if (aName) {
                        var nt = ensureTextGroup(aName);
                        nt.animatorCount += 1;
                    }
                }
            }

            var tMarkers = arkaGraphInspectFindProp(layer, ["ADBE Marker", "Marker"]);
            if (tMarkers && tMarkers.numKeys > 0) {
                for (var mki = 1; mki <= tMarkers.numKeys; mki++) {
                    var mComment = arkaGraphInspectTrim(tMarkers.keyValue(mki).comment || "");
                    if (!mComment) continue;
                    if (mComment.indexOf("IN [") === 0 || mComment.indexOf("OUT [") === 0) {
                        var mPreset = arkaGraphInspectExtractTag(mComment, "[", "]");
                        if (mPreset) {
                            var mg = ensureTextGroup(mPreset);
                            if (mComment.indexOf("IN [") === 0) mg.hasIn = true;
                            if (mComment.indexOf("OUT [") === 0) mg.hasOut = true;
                        }
                    } else if (mComment === "IN" || mComment === "OUT") {
                        var dg = ensureTextGroup("Text Animator");
                        if (mComment === "IN") dg.hasIn = true;
                        if (mComment === "OUT") dg.hasOut = true;
                    }
                }
            }

            var fk;
            for (fk in fxMap) {
                if (!fxMap.hasOwnProperty(fk)) continue;
                var val = fxMap[fk].value;
                if (fk.indexOf("AG: IN Pow [") === 0) {
                    var pN = arkaGraphInspectExtractTag(fk, "[", "]");
                    if (pN) { ensureTextGroup(pN).inPower = Math.round(Number(val)); }
                } else if (fk.indexOf("AG: IN Del [") === 0) {
                    var dN = arkaGraphInspectExtractTag(fk, "[", "]");
                    if (dN) { ensureTextGroup(dN).inDelay = Math.round(Number(val)); }
                } else if (fk.indexOf("AG: OUT Pow [") === 0) {
                    var opN = arkaGraphInspectExtractTag(fk, "[", "]");
                    if (opN) { ensureTextGroup(opN).outPower = Math.round(Number(val)); }
                } else if (fk.indexOf("AG: OUT Del [") === 0) {
                    var odN = arkaGraphInspectExtractTag(fk, "[", "]");
                    if (odN) { ensureTextGroup(odN).outDelay = Math.round(Number(val)); }
                } else if (fk.indexOf("AG: Cursor Blink Rate [") === 0) {
                    var cbN = arkaGraphInspectExtractTag(fk, "[", "]");
                    if (cbN) { ensureTextGroup(cbN).blinkRate = Math.round(Number(val) * 10) / 10; }
                }
            }
        }

        var textAnimators = [];
        for (var ti = 0; ti < textOrder.length; ti++) {
            var candidateGroup = textGroups[textOrder[ti]];
            if (candidateGroup && (candidateGroup.animatorCount > 0 || candidateGroup.isCursor)) {
                textAnimators.push(candidateGroup);
            }
        }

        var graphExpressions = [];
        var seenExprMatch = {};
        function walkPropsForExpressions(group, skipTextSelectors) {
            if (!group) return;
            for (var pi = 1; pi <= group.numProperties; pi++) {
                var pr = group.property(pi);
                if (!pr) continue;
                if (pr.numProperties > 0) {
                    if (skipTextSelectors && (pr.matchName === "ADBE Text Selectors" || pr.matchName === "ADBE Text Animator Properties")) {
                        continue;
                    }
                    walkPropsForExpressions(pr, skipTextSelectors);
                } else {
                    var exprText = "";
                    try {
                        if (pr.canSetExpression && pr.expression) exprText = String(pr.expression);
                    } catch (ePr) {}
                    if (!exprText) continue;
                    if (exprText.indexOf("AG_SHAKE_") !== -1) continue;
                    if (pr.matchName === "ADBE Text Document" && exprText.indexOf("Cursor") !== -1) continue;
                    var tags = [];
                    if (exprText.indexOf("ArkaGraph") !== -1 || exprText.indexOf("arkaGraph") !== -1 || exprText.indexOf("key(") !== -1) {
                        tags.push("Curve");
                    }
                    if (exprText.indexOf("loopOut") !== -1 || exprText.indexOf("loopIn") !== -1 || exprText.indexOf("loop") !== -1) {
                        tags.push("Loop");
                    }
                    if (exprText.indexOf("posterizeTime") !== -1) {
                        tags.push("Posterize");
                    }
                    if (exprText.indexOf("Math.sin") !== -1 && exprText.indexOf("Math.exp") !== -1) {
                        tags.push("Elastic");
                    } else if (exprText.indexOf("Math.sin") !== -1) {
                        tags.push("Wave");
                    }
                    if (tags.length === 0) tags.push("Expression");
                    var mKey = pr.matchName || pr.name;
                    if (seenExprMatch[mKey]) continue;
                    seenExprMatch[mKey] = true;
                    graphExpressions.push({
                        propName: pr.name,
                        matchName: pr.matchName,
                        enabled: !!pr.expressionEnabled,
                        numKeys: pr.numKeys || 0,
                        tags: tags
                    });
                }
            }
        }
        walkPropsForExpressions(arkaGraphInspectFindProp(layer, ["ADBE Transform Group", "Transform"]), false);
        walkPropsForExpressions(arkaGraphInspectFindProp(layer, ["ADBE Effect Parade", "Effects"]), false);
        walkPropsForExpressions(arkaGraphInspectFindProp(layer, ["ADBE Root Vectors Group", "Contents"]), false);

        var shakeItems = [];
        var directShake = arkaGraphInspectCollectShake(layer, "Layer", fxMap);
        if (directShake) shakeItems.push(directShake);

        if (layer.parent) {
            var pFxMap = arkaGraphInspectListToMap(arkaGraphInspectReadEffectsList(layer.parent));
            var parentShake = arkaGraphInspectCollectShake(layer.parent, "Parent Null", pFxMap);
            if (parentShake) shakeItems.push(parentShake);
        }

        for (var li = 1; li < layer.index; li++) {
            var adj = comp.layer(li);
            if (!adj || !adj.enabled) continue;
            if (adj.adjustmentLayer && comp.time >= adj.inPoint && comp.time <= adj.outPoint) {
                var aFxMap = arkaGraphInspectListToMap(arkaGraphInspectReadEffectsList(adj));
                var adjShake = arkaGraphInspectCollectShake(adj, "Adjustment Layer", aFxMap);
                if (adjShake) shakeItems.push(adjShake);
            }
        }

        var studioItems = [];
        for (var cli = 1; cli <= comp.numLayers; cli++) {
            var cand = comp.layer(cli);
            if (!cand || cand === layer) continue;
            if (cand.parent === layer) {
                var kind = "Child Overlay";
                var cn = cand.name;
                if (cn.indexOf("Crown") !== -1 || cn.indexOf("Arrow") !== -1 || cn.indexOf("Rays") !== -1 || cn.indexOf("Marks") !== -1 || cn.indexOf("Underline") !== -1 || cn.indexOf("Connecting") !== -1 || cn.indexOf("Halo") !== -1 || cn.indexOf("AG Brush") !== -1) {
                    kind = "Brush Doodle";
                } else if (cn.indexOf("Paper") !== -1 || cn.indexOf("Cutout") !== -1 || cn.indexOf("Ransom") !== -1 || cn.indexOf("Tape") !== -1 || cn.indexOf("Stamp") !== -1 || cn.indexOf("Echo") !== -1 || cn.indexOf("Collage") !== -1) {
                    kind = "Cutout";
                }
                studioItems.push({
                    kind: kind,
                    name: cand.name,
                    layerIndex: cand.index,
                    enabled: !!cand.enabled,
                    isLayer: true,
                    removable: true
                });
            } else if (cand.adjustmentLayer && (cand.name.indexOf("AG Transition") === 0 || cand.name.indexOf("AG Master") === 0) && comp.time >= cand.inPoint && comp.time <= cand.outPoint) {
                studioItems.push({
                    kind: "Transition / Master",
                    name: cand.name,
                    layerIndex: cand.index,
                    enabled: !!cand.enabled,
                    isLayer: true,
                    removable: true
                });
            }
        }

        for (var ei = 0; ei < fxList.length; ei++) {
            var fe = fxList[ei];
            var fn = fe.name || "";
            if (fn.indexOf("AG_SHAKE_") === 0 || fn.indexOf("AG: IN ") === 0 || fn.indexOf("AG: OUT ") === 0 || fn.indexOf("AG: Cursor ") === 0) {
                continue;
            }
            studioItems.push({
                kind: "Effect",
                name: fn,
                effectIndex: fe.index,
                enabled: fe.enabled,
                layerIndex: layer.index,
                isEffect: true,
                removable: true
            });
        }

        var totalCount = textAnimators.length + graphExpressions.length + shakeItems.length + studioItems.length;

        return JSON.stringify({
            ok: true,
            compName: comp.name,
            layer: layerInfo,
            textAnimators: textAnimators,
            graphExpressions: graphExpressions,
            shakeItems: shakeItems,
            studioItems: studioItems,
            totalCount: totalCount
        });
    } catch (err) {
        return JSON.stringify({ ok: false, error: err.toString() });
    }
}

function arkaGraphInspectAction(payloadJSON) {
    var undoStarted = false;
    try {
        var payload = JSON.parse(payloadJSON);
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) {
            return JSON.stringify({ ok: false, error: "No active composition open." });
        }

        var act = payload.action;
        if (act === "select_layer") {
            var targetIdx = parseInt(payload.layerIndex, 10);
            if (targetIdx >= 1 && targetIdx <= comp.numLayers) {
                for (var s = 1; s <= comp.numLayers; s++) comp.layer(s).selected = false;
                comp.layer(targetIdx).selected = true;
                return JSON.stringify({ ok: true, message: "Layer selected." });
            }
            return JSON.stringify({ ok: false, error: "Target layer not found." });
        }

        app.beginUndoGroup("ArkaGraph Inspector: " + act);
        undoStarted = true;

        if (act === "delete_layer") {
            var delIdx = parseInt(payload.layerIndex, 10);
            var prevSelIdx = -1;
            try {
                if (comp.selectedLayers && comp.selectedLayers.length > 0) {
                    prevSelIdx = comp.selectedLayers[0].index;
                }
            } catch (ePrev) {}
            if (delIdx >= 1 && delIdx <= comp.numLayers) {
                comp.layer(delIdx).remove();
                if (prevSelIdx !== -1 && prevSelIdx !== delIdx) {
                    var adjustedIdx = prevSelIdx > delIdx ? (prevSelIdx - 1) : prevSelIdx;
                    arkaGraphInspectRestoreSelection(comp, adjustedIdx);
                }
                app.endUndoGroup();
                undoStarted = false;
                return JSON.stringify({ ok: true, message: "Layer removed." });
            }
            app.endUndoGroup();
            undoStarted = false;
            return JSON.stringify({ ok: false, error: "Layer not found." });
        }

        if (act === "toggle_layer_enabled") {
            var tglIdx = parseInt(payload.layerIndex, 10);
            if (tglIdx >= 1 && tglIdx <= comp.numLayers) {
                var tl = comp.layer(tglIdx);
                tl.enabled = !tl.enabled;
                app.endUndoGroup();
                undoStarted = false;
                return JSON.stringify({ ok: true, message: tl.enabled ? "Layer shown." : "Layer hidden." });
            }
            app.endUndoGroup();
            undoStarted = false;
            return JSON.stringify({ ok: false, error: "Layer not found." });
        }

        var sel = comp.selectedLayers;
        if (!sel || sel.length === 0) {
            app.endUndoGroup();
            undoStarted = false;
            return JSON.stringify({ ok: false, error: "No layer selected." });
        }
        var layer = sel[0];
        var activeLayerIndex = layer.index;

        if (act === "update_text_settings") {
            var uName = String(payload.fxName || "");
            var uFx = layer.property("ADBE Effect Parade");
            if (uFx) {
                function setSlider(effName, val) {
                    if (typeof val !== "number" || isNaN(val)) return;
                    try {
                        var ef = uFx.property(effName);
                        if (ef && ef.numProperties >= 1) ef.property(1).setValue(val);
                    } catch (eSet) {}
                }
                if (typeof payload.inPower === "number") setSlider("AG: IN Pow [" + uName + "]", payload.inPower);
                if (typeof payload.inDelay === "number") setSlider("AG: IN Del [" + uName + "]", payload.inDelay);
                if (typeof payload.outPower === "number") setSlider("AG: OUT Pow [" + uName + "]", payload.outPower);
                if (typeof payload.outDelay === "number") setSlider("AG: OUT Del [" + uName + "]", payload.outDelay);
                if (typeof payload.blinkRate === "number") setSlider("AG: Cursor Blink Rate [" + uName + "]", payload.blinkRate);
            }
            app.endUndoGroup();
            undoStarted = false;
            arkaGraphInspectRestoreSelection(comp, activeLayerIndex);
            return JSON.stringify({ ok: true, message: "Text preset settings updated." });
        }

        if (act === "remove_text_preset") {
            var fxName = String(payload.fxName || "");
            var bracketTag = "[" + fxName + "]";
            var tp = arkaGraphInspectFindProp(layer, ["ADBE Text Properties", "Text"]);
            var anims = arkaGraphInspectFindProp(tp, ["ADBE Text Animators", "Animators"]);
            if (anims) {
                for (var ai = anims.numProperties; ai >= 1; ai--) {
                    var an = anims.property(ai);
                    if (an && arkaGraphInspectMatchesTextPreset(an.name, fxName)) an.remove();
                }
            }
            var fx = arkaGraphInspectFindProp(layer, ["ADBE Effect Parade", "Effects"]);
            if (fx) {
                for (var fi = fx.numProperties; fi >= 1; fi--) {
                    var ef = fx.property(fi);
                    if (ef && arkaGraphInspectMatchesTextPreset(ef.name, fxName)) ef.remove();
                }
            }
            var mp = arkaGraphInspectFindProp(layer, ["ADBE Marker", "Marker"]);
            if (mp) {
                for (var mi = mp.numKeys; mi >= 1; mi--) {
                    var mc = arkaGraphInspectTrim(mp.keyValue(mi).comment || "");
                    if (mc === ("IN " + bracketTag) || mc === ("OUT " + bracketTag) || (fxName === "Text Animator" && (mc === "IN" || mc === "OUT"))) mp.removeKey(mi);
                }
            }
            if (fxName === "Typewriter Cursor" && tp) {
                try {
                    var docProp = tp.property("ADBE Text Document");
                    if (docProp && docProp.expressionEnabled) docProp.expression = "";
                } catch (eTw) {}
            }
            for (var cCur = comp.numLayers; cCur >= 1; cCur--) {
                var cCurLayer = comp.layer(cCur);
                if (cCurLayer && cCurLayer.parent === layer && cCurLayer.name === ("AG: Cursor " + bracketTag)) {
                    cCurLayer.remove();
                    if (cCur < activeLayerIndex) activeLayerIndex -= 1;
                }
            }
            app.endUndoGroup();
            undoStarted = false;
            arkaGraphInspectRestoreSelection(comp, activeLayerIndex);
            return JSON.stringify({ ok: true, message: "Text preset removed." });
        }

        if (act === "toggle_expr" || act === "remove_graph_expr") {
            var matchName = String(payload.matchName || "");
            function toggleRecursive(group) {
                if (!group) return false;
                for (var ri = 1; ri <= group.numProperties; ri++) {
                    var pr = group.property(ri);
                    if (!pr) continue;
                    if (pr.numProperties > 0) {
                        if (toggleRecursive(pr)) return true;
                    } else if (pr.matchName === matchName || pr.name === matchName) {
                        if (act === "toggle_expr") {
                            pr.expressionEnabled = !pr.expressionEnabled;
                        } else {
                            pr.expression = "";
                            pr.expressionEnabled = false;
                        }
                        return true;
                    }
                }
                return false;
            }
            if (matchName) toggleRecursive(layer);
            app.endUndoGroup();
            undoStarted = false;
            arkaGraphInspectRestoreSelection(comp, activeLayerIndex);
            return JSON.stringify({ ok: true, message: act === "toggle_expr" ? "Expression toggled." : "Expression cleared." });
        }

        if (act === "update_shake_settings") {
            var suIdx = parseInt(payload.layerIndex, 10);
            var suLayer = (suIdx >= 1 && suIdx <= comp.numLayers) ? comp.layer(suIdx) : layer;
            var suFx = suLayer.property("ADBE Effect Parade");
            if (suFx) {
                function setShakeCtrl(k, v) {
                    if (typeof v !== "number" || isNaN(v)) return;
                    try {
                        var se = suFx.property(k);
                        if (se && se.numProperties >= 1) se.property(1).setValue(v);
                    } catch (eSc) {}
                }
                if (typeof payload.master === "number") setShakeCtrl("AG_SHAKE_Master", payload.master);
                if (typeof payload.frequency === "number") setShakeCtrl("AG_SHAKE_Frequency", payload.frequency);
                if (typeof payload.posX === "number") setShakeCtrl("AG_SHAKE_PosX", payload.posX);
                if (typeof payload.posY === "number") setShakeCtrl("AG_SHAKE_PosY", payload.posY);
                if (typeof payload.rotZ === "number") setShakeCtrl("AG_SHAKE_RotZ", payload.rotZ);
                if (typeof payload.seed === "number") setShakeCtrl("AG_SHAKE_Seed", payload.seed);
            }
            app.endUndoGroup();
            undoStarted = false;
            return JSON.stringify({ ok: true, message: "Shake settings updated." });
        }

        if (act === "clear_shake") {
            var sIdx = parseInt(payload.layerIndex, 10);
            var targetShakeLayer = (sIdx >= 1 && sIdx <= comp.numLayers) ? comp.layer(sIdx) : layer;
            var sfx = targetShakeLayer.property("ADBE Effect Parade");
            if (sfx) {
                for (var sfi = sfx.numProperties; sfi >= 1; sfi--) {
                    if (sfx.property(sfi).name.indexOf("AG_SHAKE_") === 0) {
                        sfx.property(sfi).remove();
                    }
                }
            }
            var sxf = targetShakeLayer.property("ADBE Transform Group");
            if (sxf) {
                var trNames = ["ADBE Position", "ADBE Position_0", "ADBE Position_1", "ADBE Position_2", "ADBE Rotate Z", "ADBE Rotate X", "ADBE Rotate Y", "ADBE Scale", "ADBE Opacity"];
                for (var si = 0; si < trNames.length; si++) {
                    try {
                        var sp = sxf.property(trNames[si]);
                        if (sp && sp.expressionEnabled && sp.expression.indexOf("AG_SHAKE_") !== -1) {
                            sp.expression = "";
                            sp.expressionEnabled = false;
                        }
                    } catch (eSp) {}
                }
            }
            app.endUndoGroup();
            undoStarted = false;
            arkaGraphInspectRestoreSelection(comp, activeLayerIndex);
            return JSON.stringify({ ok: true, message: "Shake cleared." });
        }

        if (act === "toggle_effect" || act === "remove_effect") {
            var eIdx = parseInt(payload.effectIndex, 10);
            var lFx = layer.property("ADBE Effect Parade");
            if (lFx && eIdx >= 1 && eIdx <= lFx.numProperties) {
                var targetEff = lFx.property(eIdx);
                if (act === "toggle_effect") {
                    targetEff.enabled = !targetEff.enabled;
                } else {
                    targetEff.remove();
                }
                app.endUndoGroup();
                undoStarted = false;
                arkaGraphInspectRestoreSelection(comp, activeLayerIndex);
                return JSON.stringify({ ok: true, message: act === "toggle_effect" ? "Effect toggled." : "Effect removed." });
            }
            app.endUndoGroup();
            undoStarted = false;
            return JSON.stringify({ ok: false, error: "Effect not found." });
        }

        if (act === "clear_all_ag") {
            if (layer instanceof TextLayer) {
                var ctp = layer.property("ADBE Text Properties");
                var canims = ctp ? ctp.property("ADBE Text Animators") : null;
                if (canims) {
                    for (var cai = canims.numProperties; cai >= 1; cai--) {
                        if (canims.property(cai).name.indexOf("AG:") === 0) canims.property(cai).remove();
                    }
                }
                try {
                    var cdoc = ctp.property("ADBE Text Document");
                    if (cdoc && cdoc.expressionEnabled) cdoc.expression = "";
                } catch (eCtw) {}
                var cmp = arkaGraphInspectFindProp(layer, ["ADBE Marker", "Marker"]);
                if (cmp) {
                    for (var cmi = cmp.numKeys; cmi >= 1; cmi--) {
                        var cmc = arkaGraphInspectTrim(cmp.keyValue(cmi).comment || "");
                        if (cmc.indexOf("IN [") === 0 || cmc.indexOf("OUT [") === 0 || cmc === "IN" || cmc === "OUT") {
                            cmp.removeKey(cmi);
                        }
                    }
                }
            }
            var cfx = layer.property("ADBE Effect Parade");
            if (cfx) {
                for (var cfi = cfx.numProperties; cfi >= 1; cfi--) {
                    var cn = cfx.property(cfi).name;
                    if (cn.indexOf("AG:") === 0 || cn.indexOf("AG_SHAKE_") === 0) cfx.property(cfi).remove();
                }
            }
            var cxf = layer.property("ADBE Transform Group");
            if (cxf) {
                var allTr = ["ADBE Anchor Point", "ADBE Position", "ADBE Position_0", "ADBE Position_1", "ADBE Position_2", "ADBE Scale", "ADBE Rotate Z", "ADBE Rotate X", "ADBE Rotate Y", "ADBE Opacity"];
                for (var ci2 = 0; ci2 < allTr.length; ci2++) {
                    try {
                        var cp = cxf.property(allTr[ci2]);
                        if (cp && cp.expressionEnabled) {
                            cp.expression = "";
                            cp.expressionEnabled = false;
                        }
                    } catch (eCp) {}
                }
            }
            for (var cl = comp.numLayers; cl >= 1; cl--) {
                var ch = comp.layer(cl);
                if (ch && ch !== layer && ch.parent === layer) ch.remove();
            }
            app.endUndoGroup();
            undoStarted = false;
            arkaGraphInspectRestoreSelection(comp, activeLayerIndex);
            return JSON.stringify({ ok: true, message: "Cleared all ArkaGraph items." });
        }

        app.endUndoGroup();
        undoStarted = false;
        return JSON.stringify({ ok: false, error: "Unknown inspector action." });
    } catch (err) {
        if (undoStarted) {
            try { app.endUndoGroup(); } catch (eU) {}
        }
        return JSON.stringify({ ok: false, error: err.toString() });
    }
}
