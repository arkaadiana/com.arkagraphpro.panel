function arkaVaultResolveTargetComp() {
    var activeItem = app.project ? app.project.activeItem : null;
    if (activeItem && (activeItem instanceof CompItem) && activeItem.selectedLayers && activeItem.selectedLayers.length === 1) {
        var selLayer = activeItem.selectedLayers[0];
        if ((selLayer instanceof AVLayer) && selLayer.source && (selLayer.source instanceof CompItem)) {
            return selLayer.source;
        }
    }
    if (app.project && app.project.selection && app.project.selection.length === 1) {
        var projItem = app.project.selection[0];
        if (projItem instanceof CompItem) {
            return projItem;
        }
    }
    if (activeItem && (activeItem instanceof CompItem)) {
        return activeItem;
    }
    return null;
}

function arkaVaultGetSelectedCompInfo() {
    try {
        if (!app.project) {
            return JSON.stringify({ ok: false, error: "No active After Effects project." });
        }
        var targetComp = arkaVaultResolveTargetComp();
        if (!targetComp) {
            return JSON.stringify({ ok: false, error: "Select a precomp layer or composition first." });
        }
        var hasSaved = !!(app.project.file && app.project.file.exists);
        var projectPath = hasSaved ? app.project.file.fsName.replace(/\\/g, "/") : "";
        return JSON.stringify({
            ok: true,
            compName: targetComp.name,
            width: targetComp.width,
            height: targetComp.height,
            duration: targetComp.duration,
            frameRate: targetComp.frameRate,
            currentTime: targetComp.time,
            hasSavedProject: hasSaved,
            projectPath: projectPath
        });
    } catch (e) {
        return JSON.stringify({ ok: false, error: e.toString() });
    }
}

function arkaVaultSelectFolder(promptText) {
    try {
        var picked = Folder.selectDialog(promptText || "Select ArkaVault Folder");
        if (!picked) {
            return "";
        }
        return picked.fsName.replace(/\\/g, "/");
    } catch (e) {
        return "";
    }
}
