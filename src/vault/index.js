(function (root) {
    'use strict';

    const AG = root.AG = root.AG || {};

    const vaultState = {
        initialized: false,
        loadedOnce: false,
        rootPath: '',
        assets: [],
        diskCategories: [],
        category: 'all',
        search: '',
        selectedId: ''
    };

    function getModules() {
        return {
            cfg: root.ArkaGraphVaultConfig,
            fs: root.ArkaGraphVaultFS,
            modal: root.ArkaGraphVaultModal,
            ui: root.ArkaGraphVaultRender
        };
    }

    function getContainer() {
        return (AG.dom && AG.dom.vaultPrecompsPane)
            || document.getElementById('vault-pane-precomps')
            || (AG.dom && AG.dom.vaultSubView)
            || document.getElementById('studio-subview-vault');
    }

    function setHub(hubName, skipSave) {
        const nextHub = (hubName === 'icons' || hubName === 'sfx' || hubName === 'mockups') ? hubName : 'precomps';
        if (AG.state) AG.state.activeVaultHub = nextHub;

        if (!skipSave) {
            const cfg = root.ArkaGraphVaultConfig;
            if (cfg && typeof cfg.savePrefs === 'function') {
                cfg.savePrefs({ lastHub: nextHub });
            }
        }

        const tabs = (AG.dom && AG.dom.vaultHubTabs) || document.querySelectorAll('#vault-hub-tabs .seg-btn');
        tabs.forEach(function (btn) {
            btn.classList.toggle('active', btn.dataset.vaultHub === nextHub);
        });

        const prePane = (AG.dom && AG.dom.vaultPrecompsPane) || document.getElementById('vault-pane-precomps');
        const iconsPane = (AG.dom && AG.dom.vaultIconsPane) || document.getElementById('vault-pane-icons');
        const sfxPane = (AG.dom && AG.dom.vaultSfxPane) || document.getElementById('vault-pane-sfx');
        const mockupsPane = (AG.dom && AG.dom.vaultMockupsPane) || document.getElementById('vault-pane-mockups');
        if (prePane) prePane.classList.toggle('hidden', nextHub !== 'precomps');
        if (iconsPane) iconsPane.classList.toggle('hidden', nextHub !== 'icons');
        if (sfxPane) sfxPane.classList.toggle('hidden', nextHub !== 'sfx');
        if (mockupsPane) mockupsPane.classList.toggle('hidden', nextHub !== 'mockups');

        if (nextHub !== 'sfx' && AG.sfx && typeof AG.sfx.stopPlayback === 'function') {
            AG.sfx.stopPlayback();
        }

        if (nextHub === 'icons') {
            if (AG.icons && typeof AG.icons.onEnterView === 'function') AG.icons.onEnterView();
        } else if (nextHub === 'sfx') {
            if (AG.sfx && typeof AG.sfx.onEnterView === 'function') AG.sfx.onEnterView();
        } else if (nextHub === 'mockups') {
            if (AG.mockups && typeof AG.mockups.onEnterView === 'function') AG.mockups.onEnterView();
        } else {
            if (!vaultState.loadedOnce) refresh();
            else renderView();
        }
    }

    function renderView() {
        const m = getModules();
        const container = getContainer();
        if (!container || !m.cfg || !m.ui) return;
        const prefs = m.cfg.loadPrefs();
        vaultState.rootPath = m.cfg.resolveRootPath(prefs);
        m.ui.render(container, {
            rootPath: vaultState.rootPath,
            assets: vaultState.assets,
            defaultCategories: m.cfg.DEFAULT_CATEGORIES,
            diskCategories: vaultState.diskCategories,
            category: vaultState.category,
            search: vaultState.search,
            selectedId: vaultState.selectedId
        }, prefs, handlers);
    }

    function refresh() {
        const m = getModules();
        if (!m.cfg || !m.fs) return;
        const prefs = m.cfg.loadPrefs();
        vaultState.rootPath = m.cfg.resolveRootPath(prefs);
        m.fs.ensureRoot(vaultState.rootPath);
        vaultState.assets = m.fs.scanLibrary(vaultState.rootPath);
        vaultState.diskCategories = typeof m.fs.scanCategoryFolders === 'function'
            ? m.fs.scanCategoryFolders(vaultState.rootPath)
            : [];
        vaultState.loadedOnce = true;
        renderView();
    }

    function persistCustomCategory(catName) {
        const m = getModules();
        if (!m.cfg || !catName) return;
        const clean = String(catName).trim();
        if (!clean) return;
        const prefs = m.cfg.loadPrefs();
        const isDefault = m.cfg.DEFAULT_CATEGORIES.some(function (d) { return d.toLowerCase() === clean.toLowerCase(); });
        if (isDefault) return;
        const list = (prefs.customCategories || []).slice();
        if (!list.some(function (c) { return c.toLowerCase() === clean.toLowerCase(); })) {
            list.push(clean);
            m.cfg.savePrefs({ customCategories: list });
        }
    }

    function onEnterView() {
        const cfg = root.ArkaGraphVaultConfig;
        const prefs = cfg && typeof cfg.loadPrefs === 'function' ? cfg.loadPrefs() : null;
        const savedHub = (prefs && prefs.lastHub) || (AG.state && AG.state.activeVaultHub) || 'precomps';
        setHub(savedHub, true);
    }

    function parseHostResponse(raw) {
        if (!raw || raw === 'PREVIEW_MODE') {
            return { ok: false, error: 'Open panel inside After Effects to run Vault actions.' };
        }
        try {
            return JSON.parse(raw);
        } catch (e) {
            return { ok: false, error: String(raw) };
        }
    }

    async function openSaveModal() {
        const m = getModules();
        if (!m.cfg || !m.fs || !m.modal) return;
        if (AG.state && AG.state.isProjectBusy) return;

        AG.setStatus('INSPECTING COMP...', '');
        const raw = await AG.host.getVaultCompInfo();
        const info = parseHostResponse(raw);
        if (!info || !info.ok) {
            AG.setStatus((info && info.error ? info.error : 'SELECT A COMP FIRST').toUpperCase(), 'err');
            return;
        }
        AG.setStatus('READY', '');

        const prefs = m.cfg.loadPrefs();
        const existingCats = m.ui
            ? m.ui.collectCategories(vaultState.assets, m.cfg.DEFAULT_CATEGORIES, prefs.customCategories, vaultState.diskCategories)
            : m.cfg.DEFAULT_CATEGORIES;

        m.modal.openSaveModal(info, prefs, existingCats, async function (formData) {
            await executeSave(formData);
        });
    }

    async function executeSave(formData) {
        const m = getModules();
        const prefs = m.cfg.savePrefs({
            captureMode: formData.captureMode,
            collectFootage: formData.collectFootage
        });
        const rootPath = m.cfg.resolveRootPath(prefs);
        m.fs.ensureRoot(rootPath);

        const resolved = m.fs.resolveUniqueAssetDir(rootPath, formData.category, formData.name);
        if (!resolved) {
            AG.setStatus('VAULT FS UNAVAILABLE', 'err');
            return;
        }

        const payload = {
            assetDir: m.fs.normalizePathForAE(resolved.assetDir),
            aepFileName: 'asset.aep',
            thumbFileName: 'preview.png',
            captureMode: formData.captureMode,
            collectFootage: formData.collectFootage === true
        };

        AG.state.isProjectBusy = true;
        AG.setStatus('SAVING PRECOMP & RESTORING PROJECT...', '');
        try {
            const raw = await AG.host.saveVaultComp(payload);
            const result = parseHostResponse(raw);
            if (!result || !result.ok) {
                try { m.fs.deleteAsset(resolved.assetDir); } catch (eCleanup) {}
                AG.setStatus((result && result.error ? result.error : 'SAVE FAILED').toUpperCase(), 'err');
                return;
            }

            const now = new Date().toISOString();
            const relId = resolved.category + '/' + resolved.folderName;
            m.fs.writeMeta(resolved.assetDir, {
                id: relId,
                name: formData.name,
                category: resolved.category,
                tags: formData.tags || [],
                aepFile: 'asset.aep',
                thumbnail: 'preview.png',
                collectFootage: formData.collectFootage === true,
                comp: result.comp || {},
                createdAt: now,
                updatedAt: now
            });

            vaultState.selectedId = relId;
            persistCustomCategory(resolved.category);
            refresh();

            const warnCount = Array.isArray(result.warnings) ? result.warnings.length : 0;
            const statusSuffix = warnCount > 0 ? (' (' + warnCount + ' WARNING)') : '';
            AG.setStatus('SAVED TO VAULT: ' + formData.name.toUpperCase() + statusSuffix + ' \u2713', 'ok');
        } catch (err) {
            try { m.fs.deleteAsset(resolved.assetDir); } catch (eCleanup2) {}
            AG.setStatus(('SAVE ERROR: ' + (err.message || err)).toUpperCase(), 'err');
        } finally {
            AG.state.isProjectBusy = false;
            if (typeof AG.refreshFps === 'function') AG.refreshFps();
        }
    }

    async function importAsset(asset) {
        const m = getModules();
        if (!asset || !m.cfg || !m.fs) return;
        if (AG.state && AG.state.isProjectBusy) return;

        const prefs = m.cfg.loadPrefs();
        const payload = {
            aepPath: m.fs.normalizePathForAE(asset.aepPath),
            compName: asset.compName || asset.name,
            assetName: asset.name,
            insertToTimeline: prefs.insertAtCti !== false,
            consolidateFootage: prefs.autoConsolidate !== false,
            autoFit: prefs.autoFit === true
        };

        AG.state.isProjectBusy = true;
        AG.setStatus('IMPORTING ASSET...', '');
        try {
            const raw = await AG.host.importVaultAsset(payload);
            const result = parseHostResponse(raw);
            if (!result || !result.ok) {
                AG.setStatus((result && result.error ? result.error : 'IMPORT FAILED').toUpperCase(), 'err');
                return;
            }
            const consNote = result.consolidated > 0 ? (' (+' + result.consolidated + ' CONSOLIDATED)') : '';
            const targetNote = result.insertedToTimeline ? 'IMPORTED TO TIMELINE' : 'IMPORTED TO _ARKAVAULT_ASSETS';
            AG.setStatus(targetNote + consNote + ' \u2713', 'ok');
        } catch (err) {
            AG.setStatus(('IMPORT ERROR: ' + (err.message || err)).toUpperCase(), 'err');
        } finally {
            AG.state.isProjectBusy = false;
            if (typeof AG.refreshFps === 'function') AG.refreshFps();
        }
    }

    const handlers = {
        onSaveClick: openSaveModal,
        onPickFolder: async function () {
            const m = getModules();
            if (!m.cfg || !m.fs) return;
            const currentRoot = vaultState.rootPath || m.cfg.resolveRootPath();
            const picked = await m.fs.pickVaultFolder(currentRoot, AG.host && AG.host.selectVaultFolder);
            if (picked) {
                m.cfg.savePrefs({ rootPath: picked });
                vaultState.category = 'all';
                vaultState.selectedId = '';
                refresh();
                AG.setStatus('VAULT FOLDER UPDATED \u2713', 'ok');
            }
        },
        onRefresh: function () {
            refresh();
            AG.setStatus('VAULT REFRESHED \u2713', 'ok');
        },
        onSearchChange: function (value) {
            vaultState.search = value;
            renderView();
        },
        onCategoryChange: function (cat) {
            vaultState.category = cat;
            renderView();
        },
        onCreateCategory: function () {
            const m = getModules();
            if (!m.modal || !m.cfg || !m.fs) return;
            const prefs = m.cfg.loadPrefs();
            vaultState.rootPath = m.cfg.resolveRootPath(prefs);
            const existing = m.ui
                ? m.ui.collectCategories(vaultState.assets, m.cfg.DEFAULT_CATEGORIES, prefs.customCategories, vaultState.diskCategories)
                : m.cfg.DEFAULT_CATEGORIES;
            m.modal.openCategoryModal(existing, function (newName) {
                const res = typeof m.fs.createCategoryFolder === 'function'
                    ? m.fs.createCategoryFolder(vaultState.rootPath, newName)
                    : { category: newName };
                const createdCat = res.category || newName;
                persistCustomCategory(createdCat);
                vaultState.category = createdCat;
                refresh();
                AG.setStatus('CATEGORY CREATED: ' + createdCat.toUpperCase() + ' \u2713', 'ok');
            });
        },
        onDeleteCategory: function (catName) {
            const m = getModules();
            if (!m.cfg || !m.fs || !catName) return;
            function executeDelete() {
                try {
                    const prefs = m.cfg.loadPrefs();
                    const res = typeof m.fs.deleteCategoryFolder === 'function'
                        ? m.fs.deleteCategoryFolder(vaultState.rootPath, catName, vaultState.assets, 'Motion')
                        : { movedCount: 0, remappedIds: {} };
                    const nextCustom = (prefs.customCategories || []).filter(function (c) {
                        return String(c || '').toLowerCase() !== String(catName).toLowerCase();
                    });
                    const remapped = res.remappedIds || {};
                    const nextFavs = (prefs.favorites || []).map(function (id) {
                        return remapped[id] || id;
                    });
                    m.cfg.savePrefs({ customCategories: nextCustom, favorites: nextFavs });
                    if (remapped[vaultState.selectedId]) vaultState.selectedId = remapped[vaultState.selectedId];
                    if (String(vaultState.category || '').toLowerCase() === String(catName).toLowerCase()) {
                        vaultState.category = 'all';
                    }
                    refresh();
                    AG.setStatus('CATEGORY DELETED' + (res.movedCount ? (' (' + res.movedCount + ' MOVED TO MOTION)') : ''), 'ok');
                } catch (err) {
                    AG.setStatus(('DELETE CATEGORY ERROR: ' + (err.message || err)).toUpperCase(), 'err');
                }
            }
            if (typeof AG.confirmModal === 'function') {
                AG.confirmModal({
                    title: 'Delete Category?',
                    description: 'Delete custom category "' + catName + '"? Any precomps inside it will be moved to Motion.',
                    confirmLabel: 'Delete',
                    tone: 'danger',
                    onConfirm: executeDelete
                });
            } else {
                executeDelete();
            }
        },
        onAddItemsToCategory: function (catName) {
            const m = getModules();
            if (!m.modal || !m.fs || !m.cfg || !catName) return;
            if (typeof m.modal.openAssignCategoryModal !== 'function') return;
            m.modal.openAssignCategoryModal(catName, vaultState.assets, function (selectedIds) {
                try {
                    const selectedSet = {};
                    (selectedIds || []).forEach(function (id) { selectedSet[id] = true; });
                    const prefs = m.cfg.loadPrefs();
                    const remapped = {};
                    vaultState.assets.forEach(function (asset) {
                        const inTarget = String(asset.category || '').toLowerCase() === String(catName).toLowerCase();
                        const shouldBeIn = !!selectedSet[asset.id];
                        if (shouldBeIn && !inTarget) {
                            const updated = m.fs.updateAssetMetadata(vaultState.rootPath, asset, { category: catName });
                            remapped[asset.id] = updated.id;
                        } else if (!shouldBeIn && inTarget) {
                            const movedBack = m.fs.updateAssetMetadata(vaultState.rootPath, asset, { category: 'Motion' });
                            remapped[asset.id] = movedBack.id;
                        }
                    });
                    persistCustomCategory(catName);
                    const nextFavs = (prefs.favorites || []).map(function (id) {
                        return remapped[id] || id;
                    });
                    m.cfg.savePrefs({ favorites: nextFavs });
                    if (remapped[vaultState.selectedId]) vaultState.selectedId = remapped[vaultState.selectedId];
                    refresh();
                    AG.setStatus('CATEGORY UPDATED \u2713', 'ok');
                } catch (err) {
                    AG.setStatus(('CATEGORY UPDATE ERROR: ' + (err.message || err)).toUpperCase(), 'err');
                }
            });
        },
        onAssignAssetCategory: function (asset, targetCat) {
            const m = getModules();
            if (!m.fs || !m.cfg || !asset || !targetCat) return;
            if (String(asset.category || '').toLowerCase() === String(targetCat).toLowerCase()) return;
            try {
                const oldId = asset.id;
                const updated = m.fs.updateAssetMetadata(vaultState.rootPath, asset, { category: targetCat });
                persistCustomCategory(updated.category);
                const prefs = m.cfg.loadPrefs();
                const nextFavs = (prefs.favorites || []).map(function (id) { return id === oldId ? updated.id : id; });
                m.cfg.savePrefs({ favorites: nextFavs });
                if (vaultState.selectedId === oldId) vaultState.selectedId = updated.id;
                refresh();
                AG.setStatus('MOVED TO ' + updated.category.toUpperCase() + ' \u2713', 'ok');
            } catch (err) {
                AG.setStatus(('MOVE ERROR: ' + (err.message || err)).toUpperCase(), 'err');
            }
        },
        onCreateCategoryForAsset: function (asset) {
            const m = getModules();
            if (!m.modal || !m.fs || !m.cfg || !asset) return;
            const prefs = m.cfg.loadPrefs();
            const existing = m.ui
                ? m.ui.collectCategories(vaultState.assets, m.cfg.DEFAULT_CATEGORIES, prefs.customCategories, vaultState.diskCategories)
                : m.cfg.DEFAULT_CATEGORIES;
            m.modal.openCategoryModal(existing, function (newName) {
                try {
                    const res = typeof m.fs.createCategoryFolder === 'function'
                        ? m.fs.createCategoryFolder(vaultState.rootPath, newName)
                        : { category: newName };
                    const createdCat = res.category || newName;
                    persistCustomCategory(createdCat);
                    handlers.onAssignAssetCategory(asset, createdCat);
                } catch (err) {
                    AG.setStatus(('CATEGORY ERROR: ' + (err.message || err)).toUpperCase(), 'err');
                }
            });
        },
        onClearFilters: function () {
            vaultState.search = '';
            vaultState.category = 'all';
            renderView();
        },
        onToggleCti: function (checked) {
            const m = getModules();
            if (m.cfg) m.cfg.savePrefs({ insertAtCti: checked });
        },
        onToggleConsolidate: function (checked) {
            const m = getModules();
            if (m.cfg) m.cfg.savePrefs({ autoConsolidate: checked });
        },
        onToggleAutoFit: function (checked) {
            const m = getModules();
            if (m.cfg) m.cfg.savePrefs({ autoFit: checked });
        },
        onToggleFavorite: function (asset) {
            const m = getModules();
            if (!m.cfg || !asset) return;
            const prefs = m.cfg.loadPrefs();
            const favs = (prefs.favorites || []).slice();
            const idx = favs.indexOf(asset.id);
            if (idx === -1) favs.push(asset.id);
            else favs.splice(idx, 1);
            m.cfg.savePrefs({ favorites: favs });
            renderView();
        },
        onSelectAsset: function (asset) {
            vaultState.selectedId = asset ? asset.id : '';
            renderView();
        },
        onImportSelected: function () {
            const found = vaultState.assets.find(function (a) { return a.id === vaultState.selectedId; });
            if (found) importAsset(found);
        },
        onImportAsset: importAsset,
        onEditAsset: function (asset) {
            const m = getModules();
            if (!m.modal || !m.fs || !m.cfg || !asset) return;
            const prefs = m.cfg.loadPrefs();
            const cats = m.ui
                ? m.ui.collectCategories(vaultState.assets, m.cfg.DEFAULT_CATEGORIES, prefs.customCategories, vaultState.diskCategories)
                : m.cfg.DEFAULT_CATEGORIES;

            m.modal.openEditModal(asset, cats, function (updates) {
                try {
                    const oldId = asset.id;
                    let updated = m.fs.updateAssetMetadata(vaultState.rootPath, asset, updates);
                    if (updates.newThumbPath) {
                        updated = m.fs.replaceThumbnail(vaultState.rootPath, updated, updates.newThumbPath);
                    }
                    persistCustomCategory(updated.category);
                    if (oldId !== updated.id) {
                        const prefs = m.cfg.loadPrefs();
                        const favs = (prefs.favorites || []).map(function (id) {
                            return id === oldId ? updated.id : id;
                        });
                        m.cfg.savePrefs({ favorites: favs });
                        if (vaultState.selectedId === oldId) vaultState.selectedId = updated.id;
                    }
                    refresh();
                    AG.setStatus('ASSET UPDATED \u2713', 'ok');
                } catch (err) {
                    AG.setStatus(('UPDATE ERROR: ' + (err.message || err)).toUpperCase(), 'err');
                }
            });
        },
        onRevealAsset: function (asset) {
            const m = getModules();
            if (m.fs && asset && asset.assetDir) {
                m.fs.revealInOS(asset.assetDir);
            }
        },
        onDeleteAsset: function (asset) {
            const m = getModules();
            if (!m.modal || !m.fs || !m.cfg || !asset) return;
            m.modal.openDeleteModal(asset, function () {
                try {
                    m.fs.deleteAsset(asset.assetDir);
                    const prefs = m.cfg.loadPrefs();
                    const favs = (prefs.favorites || []).filter(function (id) { return id !== asset.id; });
                    m.cfg.savePrefs({ favorites: favs });
                    if (vaultState.selectedId === asset.id) vaultState.selectedId = '';
                    refresh();
                    AG.setStatus('ASSET DELETED \u2713', 'ok');
                } catch (err) {
                    AG.setStatus(('DELETE ERROR: ' + (err.message || err)).toUpperCase(), 'err');
                }
            });
        }
    };

    function init() {
        if (vaultState.initialized) return;
        vaultState.initialized = true;
        const hubTabs = (AG.dom && AG.dom.vaultHubTabs) || document.querySelectorAll('#vault-hub-tabs .seg-btn');
        hubTabs.forEach(function (btn) {
            btn.addEventListener('click', function () {
                setHub(btn.dataset.vaultHub);
            });
        });
        if (AG.csInterface && typeof AG.csInterface.addEventListener === 'function') {
            AG.csInterface.addEventListener('com.arkagraph.vault.quicksave', function () {
                openSaveModal();
            });
        }
    }

    AG.vault = {
        init: init,
        onEnterView: onEnterView,
        setHub: setHub,
        refresh: refresh,
        openSaveModal: openSaveModal,
        importAsset: importAsset
    };
})(typeof window !== 'undefined' ? window : globalThis);
