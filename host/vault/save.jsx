function arkaVaultEnsureFolder(folderObj) {
    if (!folderObj) return false;
    if (folderObj.exists) return true;
    var parent = folderObj.parent;
    if (parent && !parent.exists) {
        if (!arkaVaultEnsureFolder(parent)) return false;
    }
    return folderObj.create();
}

function arkaVaultIsImageSequenceExtension(fileName) {
    if (!fileName) return false;
    return /\.(png|jpe?g|exr|tga|dpx|tiff?)$/i.test(String(fileName));
}

function arkaVaultUniqueDestFile(destFolder, fileName) {
    var basePath = destFolder.fsName.replace(/\\/g, "/");
    var candidate = new File(basePath + "/" + fileName);
    if (!candidate.exists) return candidate;
    var dotIdx = fileName.lastIndexOf(".");
    var stem = dotIdx > 0 ? fileName.substring(0, dotIdx) : fileName;
    var ext = dotIdx > 0 ? fileName.substring(dotIdx) : "";
    var counter = 1;
    while (candidate.exists && counter < 1000) {
        candidate = new File(basePath + "/" + stem + "_" + counter + ext);
        counter++;
    }
    return candidate;
}

function arkaVaultSaveSelectedComp(payloadJSON) {
    try {
        if (!app.project) {
            return JSON.stringify({ ok: false, error: "No active After Effects project." });
        }
        if (app.project.file === null) {
            return JSON.stringify({ ok: false, error: "Please save your active After Effects project before saving to Vault." });
        }

        var payload = payloadJSON ? JSON.parse(payloadJSON) : {};
        var assetDir = String(payload.assetDir || "").replace(/\\/g, "/").replace(/\/+$/, "");
        var aepFileName = String(payload.aepFileName || "asset.aep");
        var thumbFileName = String(payload.thumbFileName || "preview.png");
        var captureMode = payload.captureMode === "midpoint" ? "midpoint" : "current";
        var collectFootage = payload.collectFootage === true;

        if (!assetDir) {
            return JSON.stringify({ ok: false, error: "Invalid Vault asset directory." });
        }

        var originalProjectPath = app.project.file.fsName;
        var targetComp = arkaVaultResolveTargetComp();
        if (!targetComp) {
            return JSON.stringify({ ok: false, error: "Select a precomp layer or composition first." });
        }

        var compSpecs = {
            name: targetComp.name,
            width: targetComp.width,
            height: targetComp.height,
            duration: targetComp.duration,
            frameRate: targetComp.frameRate
        };
        var rawTime = targetComp.time;
        var frameDur = targetComp.frameDuration || (1 / (compSpecs.frameRate || 24));

        app.project.save();

        var targetFolder = new Folder(assetDir);
        if (!arkaVaultEnsureFolder(targetFolder)) {
            return JSON.stringify({ ok: false, error: "Unable to create Vault directory: " + assetDir });
        }

        var warnings = [];
        var hasThumbnail = false;
        var thumbPath = assetDir + "/" + thumbFileName;
        var thumbFile = new File(thumbPath);
        var maxCaptureTime = Math.max(0, compSpecs.duration - frameDur);
        var captureTime = captureMode === "midpoint"
            ? (compSpecs.duration * 0.5)
            : Math.max(0, Math.min(maxCaptureTime, rawTime));

        try {
            targetComp.saveFrameToPng(captureTime, thumbFile);
            hasThumbnail = thumbFile.exists;
        } catch (eThumb) {
            warnings.push("Thumbnail capture failed: " + eThumb.toString());
        }

        var collectedCount = 0;
        var missingCount = 0;
        var aepPath = assetDir + "/" + aepFileName;
        var saveErr = null;

        try {
            app.project.reduceProject([targetComp]);

            if (collectFootage) {
                var footageFolder = new Folder(assetDir + "/footage");
                if (arkaVaultEnsureFolder(footageFolder)) {
                    for (var i = 1; i <= app.project.numItems; i++) {
                        var item = app.project.items[i];
                        if (!(item instanceof FootageItem)) continue;
                        if (!(item.mainSource instanceof FileSource)) continue;
                        if (!item.file || !item.file.exists) {
                            missingCount++;
                            continue;
                        }
                        if (item.mainSource.isStill === false && arkaVaultIsImageSequenceExtension(item.file.name)) {
                            warnings.push("Skipped image sequence: " + item.name);
                            continue;
                        }
                        var destFile = arkaVaultUniqueDestFile(footageFolder, item.file.name);
                        if (item.file.copy(destFile)) {
                            item.replace(destFile);
                            collectedCount++;
                        } else {
                            warnings.push("Failed to copy footage: " + item.name);
                        }
                    }
                } else {
                    warnings.push("Unable to create footage directory.");
                }
            }

            app.project.save(new File(aepPath));
        } catch (eSave) {
            saveErr = eSave;
        } finally {
            if (saveErr) {
                try {
                    app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES);
                } catch (eClose) {}
            }
            try {
                app.open(new File(originalProjectPath));
            } catch (eRestore) {
                if (!saveErr) {
                    saveErr = eRestore;
                }
            }
        }

        if (saveErr) {
            return JSON.stringify({ ok: false, error: saveErr.toString() });
        }

        return JSON.stringify({
            ok: true,
            comp: compSpecs,
            hasThumbnail: hasThumbnail,
            collectedCount: collectedCount,
            missingCount: missingCount,
            warnings: warnings
        });
    } catch (e) {
        return JSON.stringify({ ok: false, error: e.toString() });
    }
}
