(function (root) {
    'use strict';

    const AG = root.AG = root.AG || {};

    const vaultState = {
        initialized: false,
        loadedOnce: false,
        rootPath: '',
        assets: [],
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
        return (AG.dom && AG.dom.vaultSubView) || document.getElementById('studio-subview-vault');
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
        vaultState.loadedOnce = true;
        renderView();
    }

    function onEnterView() {
        if (!vaultState.loadedOnce) {
            refresh();
        } else {
            renderView();
        }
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
            ? m.ui.collectCategories(vaultState.assets, m.cfg.DEFAULT_CATEGORIES)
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
            consolidateFootage: prefs.autoConsolidate !== false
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
            const cats = m.ui
                ? m.ui.collectCategories(vaultState.assets, m.cfg.DEFAULT_CATEGORIES)
                : m.cfg.DEFAULT_CATEGORIES;

            m.modal.openEditModal(asset, cats, function (updates) {
                try {
                    const oldId = asset.id;
                    let updated = m.fs.updateAssetMetadata(vaultState.rootPath, asset, updates);
                    if (updates.newThumbPath) {
                        updated = m.fs.replaceThumbnail(vaultState.rootPath, updated, updates.newThumbPath);
                    }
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
    }

    AG.vault = {
        init: init,
        onEnterView: onEnterView,
        refresh: refresh,
        openSaveModal: openSaveModal,
        importAsset: importAsset
    };
})(typeof window !== 'undefined' ? window : globalThis);
