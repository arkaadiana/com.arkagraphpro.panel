function arkaSfxFindOrCreateRootBin(binName) {
    var root = app.project.rootFolder;
    for (var i = 1; i <= root.numItems; i++) {
        var child = root.item(i);
        if ((child instanceof FolderItem) && child.name === binName) {
            return child;
        }
    }
    var created = app.project.items.addFolder(binName);
    created.parentFolder = root;
    return created;
}

function arkaSfxFindOrCreateChildBin(parentBin, childName) {
    for (var i = 1; i <= parentBin.numItems; i++) {
        var child = parentBin.item(i);
        if ((child instanceof FolderItem) && child.name === childName) {
            return child;
        }
    }
    var created = app.project.items.addFolder(childName);
    created.parentFolder = parentBin;
    return created;
}

function arkaSfxNormalizePath(p) {
    return String(p || "").replace(/\\/g, "/").toLowerCase();
}

function arkaSfxFindExistingFootage(targetFsName) {
    var normTarget = arkaSfxNormalizePath(targetFsName);
    if (!normTarget) return null;
    for (var i = 1; i <= app.project.numItems; i++) {
        var item = app.project.item(i);
        if (item instanceof FootageItem && item.file) {
            if (arkaSfxNormalizePath(item.file.fsName) === normTarget) {
                return item;
            }
        }
    }
    return null;
}

function arkaSfxCollectMarkerTimes(activeComp, selectedLayer) {
    var times = [];
    var markerProp = null;
    var k;

    if (selectedLayer !== null) {
        markerProp = selectedLayer.marker || selectedLayer.property("ADBE Marker") || selectedLayer.property("Marker");
        if (markerProp && markerProp.numKeys > 0) {
            if (markerProp.selectedKeys && markerProp.selectedKeys.length > 0) {
                for (k = 0; k < markerProp.selectedKeys.length; k++) {
                    times.push(markerProp.keyTime(markerProp.selectedKeys[k]));
                }
                return times;
            }
            for (k = 1; k <= markerProp.numKeys; k++) {
                times.push(markerProp.keyTime(k));
            }
            return times;
        }
    }

    if (activeComp !== null) {
        markerProp = activeComp.markerProperty;
        if (markerProp && markerProp.numKeys > 0) {
            if (markerProp.selectedKeys && markerProp.selectedKeys.length > 0) {
                for (k = 0; k < markerProp.selectedKeys.length; k++) {
                    times.push(markerProp.keyTime(markerProp.selectedKeys[k]));
                }
                return times;
            }
            for (k = 1; k <= markerProp.numKeys; k++) {
                times.push(markerProp.keyTime(k));
            }
            return times;
        }
    }

    return times;
}

function arkaSfxImportAudio(payloadJSON) {
    var undoStarted = false;
    try {
        if (!app.project) {
            return JSON.stringify({ ok: false, error: "No active After Effects project." });
        }

        var payload = payloadJSON ? JSON.parse(payloadJSON) : {};
        var filePath = String(payload.filePath || "").replace(/\\/g, "/");
        var displayName = String(payload.displayName || "SFX");
        var dropMode = String(payload.dropMode || "cti");
        var consolidateFootage = payload.consolidateFootage === true;

        var audioFile = new File(filePath);
        if (!filePath || !audioFile.exists) {
            return JSON.stringify({ ok: false, error: "Audio file not found on disk." });
        }

        var activeComp = (app.project.activeItem instanceof CompItem) ? app.project.activeItem : null;
        var selectedLayer = (activeComp && activeComp.selectedLayers && activeComp.selectedLayers.length > 0)
            ? activeComp.selectedLayers[0]
            : null;

        if (dropMode === "markers") {
            if (activeComp === null) {
                return JSON.stringify({ ok: false, error: "Open a composition first to drop at markers." });
            }
            var preCheckTimes = arkaSfxCollectMarkerTimes(activeComp, selectedLayer);
            if (preCheckTimes.length === 0) {
                return JSON.stringify({ ok: false, error: "No markers found on selected layer or composition." });
            }
        }

        var audioItem = arkaSfxFindExistingFootage(audioFile.fsName);
        var importedFresh = false;
        if (!audioItem) {
            var io = new ImportOptions(audioFile);
            io.importAs = ImportAsType.FOOTAGE;
            audioItem = app.project.importFile(io);
            importedFresh = !!audioItem;
        }

        if (!audioItem) {
            return JSON.stringify({ ok: false, error: "Failed to import audio file." });
        }

        var addedCount = 0;
        try {
            app.beginUndoGroup("ArkaGraph: Import SFX " + displayName);
            undoStarted = true;

            if (importedFresh) {
                var vaultBin = arkaSfxFindOrCreateRootBin("_ARKAVAULT_ASSETS");
                var sfxBin = arkaSfxFindOrCreateChildBin(vaultBin, "SFX");
                try { audioItem.parentFolder = sfxBin; } catch (eParent) {}
            }

            if (activeComp !== null) {
                if (dropMode === "cti") {
                    var singleLayer = activeComp.layers.add(audioItem);
                    singleLayer.startTime = activeComp.time;
                    try {
                        if (selectedLayer !== null) {
                            singleLayer.moveAfter(selectedLayer);
                        } else {
                            singleLayer.moveToEnd();
                        }
                    } catch (eMove) {}
                    addedCount = 1;
                } else if (dropMode === "markers") {
                    var markerTimes = arkaSfxCollectMarkerTimes(activeComp, selectedLayer);
                    var limit = Math.min(markerTimes.length, 60);
                    for (var m = 0; m < limit; m++) {
                        var markerLayer = activeComp.layers.add(audioItem);
                        markerLayer.startTime = markerTimes[m];
                        try {
                            if (selectedLayer !== null) {
                                markerLayer.moveAfter(selectedLayer);
                            } else {
                                markerLayer.moveToEnd();
                            }
                        } catch (eMoveM) {}
                        addedCount++;
                    }
                }
            }
        } finally {
            if (undoStarted) {
                try { app.endUndoGroup(); } catch (eEnd) {}
                undoStarted = false;
            }
        }

        var consolidated = 0;
        if (consolidateFootage) {
            try {
                consolidated = app.project.consolidateFootage() || 0;
            } catch (eCons) {}
        }

        return JSON.stringify({
            ok: true,
            count: addedCount,
            name: audioItem.name,
            consolidated: consolidated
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
