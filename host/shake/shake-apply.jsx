function arkaGraphEnsureMasterSlider(layer, defaultVal) {
    try {
        var fx = layer.property("ADBE Effect Parade");
        if (!fx) return null;
        for (var k = 1; k <= fx.numProperties; k++) {
            if (fx.property(k).name === "ArkaGraph Shake Master") {
                return fx.property(k);
            }
        }
        var s = fx.addProperty("ADBE Slider Control");
        s.name = "ArkaGraph Shake Master";
        s.property(1).setValue(defaultVal !== undefined ? defaultVal : 100);
        return s;
    } catch (e) {
        return null;
    }
}

function arkaGraphApplyShake(bundleJSON) {
    var undoStarted = false;

    try {
        var comp = arkaGraphGetActiveComposition();
        if (!comp) return "ERROR: No active composition found. Please open a composition in After Effects.";

        var selectedLayers = comp.selectedLayers;
        if (!selectedLayers || selectedLayers.length === 0) {
            return "ERROR: No layer selected. Please select at least one layer to apply shake.";
        }

        var bundle = JSON.parse(bundleJSON);
        if (!bundle) return "ERROR: Invalid shake configuration data.";

        app.beginUndoGroup("ArkaGraph Apply Shake");
        undoStarted = true;

        var targetMode = bundle.target || "layer";
        var masterVal = (bundle.state && bundle.state.masterIntensity !== undefined) ? bundle.state.masterIntensity : 100;
        var appliedCount = 0;
        var i;

        var wants3D = false;
        if (bundle.state) {
            var rx = parseFloat(bundle.state.rotX) || 0;
            var ry = parseFloat(bundle.state.rotY) || 0;
            var pz = parseFloat(bundle.state.posZ) || 0;
            if (rx !== 0 || ry !== 0 || pz !== 0) {
                wants3D = true;
            }
        }

        if (targetMode === "null") {
            // Shake Null Mode: create parent Null and apply shake
            var nullLayer = comp.layers.addNull(comp.duration);
            nullLayer.name = "AG_Shake_Null";
            nullLayer.inPoint = comp.workAreaStart;
            nullLayer.outPoint = comp.workAreaStart + comp.workAreaDuration;

            if (wants3D) {
                try { nullLayer.threeDLayer = true; } catch (eNull3D) {}
            }
            var nullIs3D = !!nullLayer.threeDLayer;

            arkaGraphEnsureMasterSlider(nullLayer, masterVal);

            // Apply position & rotation to Null
            try {
                if (nullIs3D) {
                    nullLayer.transform.position.expression = bundle.position3D;
                    var nZRot = nullLayer.transform.zRotation || nullLayer.transform.rotation;
                    if (nZRot) nZRot.expression = bundle.rotationZ;
                    if (bundle.rotationX && nullLayer.transform.xRotation) {
                        nullLayer.transform.xRotation.expression = bundle.rotationX;
                    }
                    if (bundle.rotationY && nullLayer.transform.yRotation) {
                        nullLayer.transform.yRotation.expression = bundle.rotationY;
                    }
                } else {
                    nullLayer.transform.position.expression = bundle.position2D;
                    nullLayer.transform.rotation.expression = bundle.rotationZ;
                }
                nullLayer.transform.scale.expression = bundle.scale;
            } catch (errNull) {}

            for (i = 0; i < selectedLayers.length; i++) {
                if (selectedLayers[i] !== nullLayer && !selectedLayers[i].locked) {
                    try {
                        if (nullIs3D && !selectedLayers[i].threeDLayer) {
                            try { selectedLayers[i].threeDLayer = true; } catch (eC3D) {}
                        }
                        selectedLayers[i].parent = nullLayer;
                        appliedCount++;
                    } catch (eParent) {}
                }
            }
        } else if (targetMode === "adjustment") {
            // Adjustment Layer mode
            var adjLayer = comp.layers.addSolid([1, 1, 1], "Shake Adjustment", comp.width, comp.height, comp.pixelAspect, comp.duration);
            adjLayer.adjustmentLayer = true;
            adjLayer.inPoint = comp.workAreaStart;
            adjLayer.outPoint = comp.workAreaStart + comp.workAreaDuration;

            var effects = adjLayer.property("ADBE Effect Parade");
            arkaGraphEnsureMasterSlider(adjLayer, masterVal);
            var xform = effects.addProperty("ADBE Geometry2");
            xform.name = "ArkaGraph Shake Transform";

            try {
                // Correct the existing assignments using stable match names.
                // Transform Effect has two scalar scale channels, unlike layer Scale.
                xform.property("ADBE Geometry2-0002").expression = bundle.position2D;
                xform.property("ADBE Geometry2-0011").setValue(0);
                xform.property("ADBE Geometry2-0003").expression = bundle.scaleEffectY;
                xform.property("ADBE Geometry2-0004").expression = bundle.scaleEffectX;
                xform.property("ADBE Geometry2-0005").expression = bundle.skew;
                xform.property("ADBE Geometry2-0006").setValue(parseFloat(bundle.skewAxis) || 0);
                xform.property("ADBE Geometry2-0007").expression = bundle.rotationZ;
                appliedCount = 1;
            } catch (eAdj) { throw eAdj; }
        } else {
            // Direct Layer Transform mode (Default)
            for (i = 0; i < selectedLayers.length; i++) {
                var layer = selectedLayers[i];
                if (layer.locked) continue;

                // Ensure Master intensity slider control for keyframing
                arkaGraphEnsureMasterSlider(layer, masterVal);

                // Auto-create a marker if trigger is markers or impact/fade mode (and NOT constant) and layer has no markers
                var triggerType = bundle.state ? bundle.state.trigger : "layer";
                var envMode = bundle.state ? bundle.state.envelopeMode : "constant";
                if (envMode !== "constant" && (triggerType === "markers" || envMode === "hybridMarker")) {
                    try {
                        var markerProp = layer.property("Marker");
                        if (markerProp && markerProp.numKeys === 0) {
                            var hitTime = comp.time;
                            if (hitTime < layer.inPoint || hitTime > layer.outPoint) {
                                hitTime = layer.inPoint;
                            }
                            var mVal = new MarkerValue("SHAKE");
                            var mDur = 0.5;
                            if (envMode === "fadeIn") {
                                mDur = (bundle.state && parseFloat(bundle.state.attack)) || 0.8;
                            } else if (envMode === "impact" || envMode === "hybridMarker" || envMode === "fadeOut") {
                                mDur = (bundle.state && parseFloat(bundle.state.decay)) || 0.5;
                            } else if (envMode === "fadeInOut") {
                                var att = (bundle.state && parseFloat(bundle.state.attack)) || 0.2;
                                var hld = (bundle.state && parseFloat(bundle.state.hold)) || 0.4;
                                var dec = (bundle.state && parseFloat(bundle.state.decay)) || 0.6;
                                mDur = att + hld + dec;
                            }
                            mVal.duration = mDur;
                            markerProp.setValueAtTime(hitTime, mVal);
                        }
                    } catch (eMarker) {}
                }

                // If 3D rotation or 3D position is used, ensure layer is a 3D layer
                if (wants3D && !layer.threeDLayer) {
                    try {
                        layer.threeDLayer = true;
                    } catch (e3D) {}
                }

                var is3D = !!layer.threeDLayer;
                var xformProps = layer.transform;

                // 1. Position
                try {
                    if (xformProps.position.dimensionsSeparated) {
                        layer.transform.xPosition.expression = bundle.positionSepX;
                        layer.transform.yPosition.expression = bundle.positionSepY;
                        if (is3D && layer.transform.zPosition) {
                            layer.transform.zPosition.expression = bundle.positionSepZ;
                        }
                    } else {
                        if (is3D) {
                            xformProps.position.expression = bundle.position3D;
                        } else {
                            xformProps.position.expression = bundle.position2D;
                        }
                    }
                } catch (ePos) {}

                // 2. Rotation
                try {
                    if (is3D) {
                        var propZ = xformProps.zRotation || xformProps.rotation;
                        if (propZ) {
                            propZ.expression = bundle.rotationZ;
                        }

                        var propX = xformProps.xRotation;
                        if (propX) {
                            if (bundle.rotationX && parseFloat(bundle.state.rotX) !== 0) {
                                propX.expression = bundle.rotationX;
                            } else if (propX.expression && propX.expression.indexOf("ARKAGRAPH_SHAKE") !== -1) {
                                propX.expression = "";
                            }
                        }

                        var propY = xformProps.yRotation;
                        if (propY) {
                            if (bundle.rotationY && parseFloat(bundle.state.rotY) !== 0) {
                                propY.expression = bundle.rotationY;
                            } else if (propY.expression && propY.expression.indexOf("ARKAGRAPH_SHAKE") !== -1) {
                                propY.expression = "";
                            }
                        }
                    } else {
                        if (xformProps.rotation) {
                            xformProps.rotation.expression = bundle.rotationZ;
                        }
                    }
                } catch (eRot) {}

                // 3. Scale
                try {
                    if (xformProps.scale) {
                        xformProps.scale.expression = bundle.scale;
                    }
                } catch (eSc) {}

                // 4. Skew (via Transform effect ADBE Geometry2)
                var layerEffects = layer.property("ADBE Effect Parade");
                var foundXform = null;
                if (layerEffects) {
                    for (var k = 1; k <= layerEffects.numProperties; k++) {
                        if (layerEffects.property(k).name === "ArkaGraph Shake Transform") {
                            foundXform = layerEffects.property(k);
                            break;
                        }
                    }
                }

                if (bundle.state && parseFloat(bundle.state.skewAmount) > 0) {
                    try {
                        if (!foundXform && layerEffects) {
                            foundXform = layerEffects.addProperty("ADBE Geometry2");
                            foundXform.name = "ArkaGraph Shake Transform";
                        }
                        if (foundXform) {
                            // Ensure effect opacity is ALWAYS 100% (Property 8: ADBE Geometry2-0008)
                            var xfOpacity = foundXform.property("ADBE Geometry2-0008");
                            if (xfOpacity) {
                                try { xfOpacity.expression = ""; } catch (eXfOp) {}
                                xfOpacity.setValue(100);
                            }
                            // Clear any expression on property 7 (Rotation)
                            var xfRot = foundXform.property("ADBE Geometry2-0007");
                            if (xfRot) {
                                try { xfRot.expression = ""; } catch (eXfRot) {}
                                xfRot.setValue(0);
                            }
                            // Skew: Property 5 (ADBE Geometry2-0005)
                            var skewProp = foundXform.property("ADBE Geometry2-0005");
                            if (skewProp) {
                                skewProp.expression = bundle.skew;
                            }
                            // Skew Axis: Property 6 (ADBE Geometry2-0006)
                            var skewAxisProp = foundXform.property("ADBE Geometry2-0006");
                            if (skewAxisProp) {
                                skewAxisProp.setValue(parseFloat(bundle.skewAxis) || 0);
                            }
                        }
                    } catch (eSkew) {}
                } else {
                    // Clean overwrite: if this preset has no skew, remove the Transform effect
                    if (foundXform) {
                        try {
                            foundXform.remove();
                        } catch (eRemXf) {}
                    }
                }

                // 5. Opacity Flicker
                try {
                    if (xformProps.opacity) {
                        if (bundle.state && parseFloat(bundle.state.opacityFlicker) > 0) {
                            xformProps.opacity.expression = bundle.opacity;
                        } else {
                            // Clean overwrite: remove ArkaGraph opacity expression if present
                            if (xformProps.opacity.expression && xformProps.opacity.expression.indexOf("ARKAGRAPH_SHAKE") !== -1) {
                                xformProps.opacity.expression = "";
                            }
                        }
                    }
                } catch (eOp) {}

                // 6. Scribble Boil (Turbulent Displace Line Boiling Effect)
                try {
                    var fxParadeBoil = layer.property("ADBE Effect Parade");
                    var foundBoil = null;
                    if (fxParadeBoil) {
                        for (var b = 1; b <= fxParadeBoil.numProperties; b++) {
                            var bEff = fxParadeBoil.property(b);
                            if (bEff && bEff.name === "ArkaGraph Scribble Boil") {
                                foundBoil = bEff;
                                break;
                            }
                        }
                    }
                    if (bundle.turbulentBoil || (bundle.state && bundle.state.turbulentBoil)) {
                        if (fxParadeBoil) {
                            if (!foundBoil) {
                                foundBoil = fxParadeBoil.addProperty("ADBE Turbulent Displace");
                                if (foundBoil) foundBoil.name = "ArkaGraph Scribble Boil";
                            }
                            if (foundBoil) {
                                var boilAmt = parseFloat(bundle.boilAmount !== undefined ? bundle.boilAmount : 15);
                                var boilSz = parseFloat(bundle.boilSize || (bundle.state && bundle.state.boilSize) || 20);
                                var boilFps = parseInt(bundle.holdFps || (bundle.state && bundle.state.holdFps) || 10, 10);
                                if (boilFps <= 0) boilFps = 10;
                                var boilSeed = parseInt((bundle.state && bundle.state.seed) || 12345, 10);

                                // Amount (ADBE Turbulent Displace-0002)
                                var amtProp = foundBoil.property("ADBE Turbulent Displace-0002") || foundBoil.property(2);
                                if (amtProp) {
                                    amtProp.setValue(boilAmt);
                                    amtProp.expression = 'var __m = 1.0; try { __m = effect("ArkaGraph Shake Master")(1).value / 100.0; } catch(e) {}\n' + boilAmt.toFixed(2) + ' * __m;';
                                }
                                // Size (ADBE Turbulent Displace-0003)
                                var szProp = foundBoil.property("ADBE Turbulent Displace-0003") || foundBoil.property(3);
                                if (szProp) szProp.setValue(boilSz);

                                // Evolution (ADBE Turbulent Displace-0006) - Overflow-safe quantized frame modulo
                                var evoProp = foundBoil.property("ADBE Turbulent Displace-0006") || foundBoil.property(6);
                                if (evoProp) {
                                    evoProp.expression =
                                        '// ARKAGRAPH_SHAKE_BOIL\n' +
                                        'var fps = ' + boilFps + ';\n' +
                                        'var f = Math.floor(time * fps);\n' +
                                        '((f * 137.5 + index * 73 + ' + (boilSeed % 360) + ') % 3600);';
                                }

                                // Evolution Options -> Cycle Evolution & Random Seed
                                try {
                                    var cycleProp = foundBoil.property("ADBE Turbulent Displace-0008");
                                    if (cycleProp) cycleProp.setValue(1);
                                } catch (eCyc) {}
                                try {
                                    var seedProp = foundBoil.property("ADBE Turbulent Displace-0010");
                                    if (seedProp && seedProp.canSetExpression) {
                                        seedProp.expression =
                                            'var f = Math.floor(time * ' + boilFps + ');\n' +
                                            '((f * 17 + index * 31 + ' + (boilSeed % 1000) + ') % 10000);';
                                    }
                                } catch (eSd) {}
                            }
                        }
                    } else if (foundBoil) {
                        try {
                            foundBoil.remove();
                        } catch (eRemBoil) {}
                    }
                } catch (eBoil) {}

                // 7. Motion Blur
                if (bundle.motionBlur) {
                    try {
                        layer.motionBlur = true;
                        comp.motionBlur = true;
                    } catch (eMB) {}
                }

                appliedCount++;
            }
        }

        app.endUndoGroup();
        undoStarted = false;

        return appliedCount > 0 ? "OK: Shake applied to " + appliedCount + " layer(s)." : "ERROR: No editable layer received shake.";
    } catch (e) {
        arkaGraphCloseUndoGroup(undoStarted);
        return "ERROR: Failed to apply shake: " + e.toString();
    }
}

function arkaGraphAddShakeMarker(durStr) {
    var undoStarted = false;
    try {
        var comp = arkaGraphGetActiveComposition();
        if (!comp) return "ERROR: No active composition found. Please open a composition in After Effects.";

        var selectedLayers = comp.selectedLayers;
        var targetLayers = [];
        if (selectedLayers && selectedLayers.length > 0) {
            for (var s = 0; s < selectedLayers.length; s++) {
                if (!selectedLayers[s].locked) targetLayers.push(selectedLayers[s]);
            }
        }

        // If no layer is currently selected, find layers with Shake applied
        if (targetLayers.length === 0) {
            for (var l = 1; l <= comp.numLayers; l++) {
                var cand = comp.layer(l);
                if (cand.locked) continue;
                var fx = cand.property("ADBE Effect Parade");
                if (fx) {
                    for (var k = 1; k <= fx.numProperties; k++) {
                        if (fx.property(k).name === "ArkaGraph Shake Master") {
                            targetLayers.push(cand);
                            break;
                        }
                    }
                }
            }
        }

        if (targetLayers.length === 0) {
            return "ERROR: Please select a layer in your timeline first.";
        }

        app.beginUndoGroup("ArkaGraph Add Shake Marker");
        undoStarted = true;

        var mDuration = parseFloat(durStr);
        if (isNaN(mDuration) || mDuration <= 0) mDuration = 0.5;

        var addedCount = 0;
        for (var i = 0; i < targetLayers.length; i++) {
            var layer = targetLayers[i];
            var markerProp = layer.marker || layer.property("ADBE Marker") || layer.property("Marker");
            if (markerProp) {
                var mVal = new MarkerValue("SHAKE");
                mVal.comment = "SHAKE";
                mVal.duration = mDuration;
                markerProp.setValueAtTime(comp.time, mVal);
                addedCount++;
            }
        }
        app.endUndoGroup();
        undoStarted = false;

        return "OK: Added SHAKE marker (" + mDuration.toFixed(2) + "s) to " + addedCount + " layer(s).";
    } catch (e) {
        arkaGraphCloseUndoGroup(undoStarted);
        return "ERROR: Failed to add beat marker: " + e.toString();
    }
}


