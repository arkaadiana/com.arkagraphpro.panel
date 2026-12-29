function arkaVaultFindOrCreateBin(binName) {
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

function arkaVaultFindCompInFolder(folderItem, preferredName) {
    if (!folderItem || !(folderItem instanceof FolderItem)) return null;
    var firstComp = null;
    for (var i = 1; i <= folderItem.numItems; i++) {
        var item = folderItem.item(i);
        if (item instanceof CompItem) {
            if (preferredName && item.name === preferredName) {
                return item;
            }
            if (!firstComp) {
                firstComp = item;
            }
        } else if (item instanceof FolderItem) {
            var nested = arkaVaultFindCompInFolder(item, preferredName);
            if (nested) {
                if (preferredName && nested.name === preferredName) {
                    return nested;
                }
                if (!firstComp) {
                    firstComp = nested;
                }
            }
        }
    }
    return firstComp;
}

function arkaVaultImportAsset(payloadJSON) {
    var undoStarted = false;
    try {
        if (!app.project) {
            return JSON.stringify({ ok: false, error: "No active After Effects project." });
        }

        var payload = payloadJSON ? JSON.parse(payloadJSON) : {};
        var aepPath = String(payload.aepPath || "").replace(/\\/g, "/");
        var compName = String(payload.compName || "");
        var assetName = String(payload.assetName || "VaultAsset");
        var insertToTimeline = payload.insertToTimeline === true;
        var consolidateFootage = payload.consolidateFootage === true;
        var autoFit = payload.autoFit === true;

        var aepFile = new File(aepPath);
        if (!aepPath || !aepFile.exists) {
            return JSON.stringify({ ok: false, error: "Asset .aep file not found on disk." });
        }

        var activeComp = (app.project.activeItem instanceof CompItem) ? app.project.activeItem : null;
        var topSelectedLayer = (activeComp && activeComp.selectedLayers && activeComp.selectedLayers.length > 0)
            ? activeComp.selectedLayers[0]
            : null;

        var io = new ImportOptions(aepFile);
        io.importAs = ImportAsType.PROJECT;
        var importedFolder = app.project.importFile(io);

        var mainComp = null;
        var insertedToTimeline = false;

        try {
            app.beginUndoGroup("ArkaVault: Insert " + assetName);
            undoStarted = true;

            if (importedFolder && (importedFolder instanceof FolderItem)) {
                var vaultBin = arkaVaultFindOrCreateBin("_ARKAVAULT_ASSETS");
                importedFolder.parentFolder = vaultBin;
                importedFolder.name = assetName;
            }

            if (importedFolder instanceof FolderItem) {
                mainComp = arkaVaultFindCompInFolder(importedFolder, compName);
            } else if (importedFolder instanceof CompItem) {
                mainComp = importedFolder;
            }

            if (insertToTimeline && activeComp !== null && mainComp !== null) {
                var addedLayer = activeComp.layers.add(mainComp);
                addedLayer.startTime = activeComp.time;
                if (autoFit && mainComp.width > 0 && mainComp.height > 0 && (mainComp.width !== activeComp.width || mainComp.height !== activeComp.height)) {
                    try {
                        var fitScale = Math.min(activeComp.width / mainComp.width, activeComp.height / mainComp.height) * 100;
                        addedLayer.transform.scale.setValue([fitScale, fitScale]);
                        addedLayer.transform.position.setValue([activeComp.width * 0.5, activeComp.height * 0.5]);
                    } catch (eFit) {}
                }
                if (topSelectedLayer !== null) {
                    try {
                        addedLayer.moveBefore(topSelectedLayer);
                    } catch (eMove) {}
                }
                insertedToTimeline = true;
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
            insertedToTimeline: insertedToTimeline,
            compName: mainComp ? mainComp.name : "",
            consolidated: consolidated
        });
    } catch (e) {
        if (undoStarted) {
            try { app.endUndoGroup(); } catch (eUndo) {}
        }
        return JSON.stringify({ ok: false, error: e.toString() });
    }
}
