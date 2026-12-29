const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const acorn = require('acorn');

module.exports = function runVaultTests() {
    let checks = 0;
    const root = path.resolve(__dirname, '..');
    const read = file => fs.readFileSync(path.join(root, file), 'utf8');

    const jsonCtx = vm.createContext({});
    const jsonPolyfill = vm.runInContext('var JSON = {}; ' + read('host/core/json.jsx') + '; JSON;', jsonCtx);
    const tricky = {
        path: 'C:\\Users\\Test\\clip "01"\\anim.aep',
        note: 'line1\nline2\r\n\tindented\b\fend',
        arr: ['a\\b', 'c"d', 12, true, null]
    };
    const serialized = jsonPolyfill.stringify(tricky);
    const parsedBack = JSON.parse(serialized);
    assert.deepEqual(parsedBack, tricky, 'ES3 JSON.stringify round-trips control chars, quotes, and backslashes');
    checks++;

    const vaultCtx = vm.createContext({
        require: require,
        console: console,
        Date: Date,
        encodeURI: encodeURI
    });
    vaultCtx.window = vaultCtx;
    vaultCtx.globalThis = vaultCtx;
    vm.runInContext(read('src/vault/config.js'), vaultCtx);
    vm.runInContext(read('src/vault/fs.js'), vaultCtx);

    const vaultFS = vaultCtx.ArkaGraphVaultFS;
    assert.equal(vaultFS.slugify('  Glitch Title (v2)! '), 'glitch-title-v2');
    assert.equal(vaultFS.slugify('###'), 'asset');
    checks += 2;

    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'arkavault-test-'));
    try {
        assert.equal(vaultFS.ensureRoot(tmpRoot), true);
        const first = vaultFS.resolveUniqueAssetDir(tmpRoot, 'VFX', 'Glitch Transition');
        fs.mkdirSync(first.assetDir);
        const second = vaultFS.resolveUniqueAssetDir(tmpRoot, 'VFX', 'Glitch Transition');
        assert.equal(path.basename(first.assetDir), 'glitch-transition');
        assert.equal(path.basename(second.assetDir), 'glitch-transition_1');
        checks += 3;

        const now = new Date().toISOString();
        const thumbSrc = path.join(tmpRoot, 'sample.png');
        const thumbReplacement = path.join(tmpRoot, 'replacement.jpg');
        fs.writeFileSync(thumbSrc, Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
        fs.writeFileSync(thumbReplacement, Buffer.from([255, 216, 255, 224]));

        fs.writeFileSync(path.join(first.assetDir, 'asset.aep'), 'MOCK_AEP');
        fs.copyFileSync(thumbSrc, path.join(first.assetDir, 'preview.png'));
        vaultFS.writeMeta(first.assetDir, {
            id: first.category + '/' + first.folderName,
            name: 'Glitch Transition',
            category: 'VFX',
            tags: ['glitch', 'rgb'],
            aepFile: 'asset.aep',
            thumbnail: 'preview.png',
            collectFootage: false,
            comp: { name: 'Glitch Comp', width: 1920, height: 1080, duration: 2.5, frameRate: 24 },
            createdAt: now,
            updatedAt: now
        });

        const scanned = vaultFS.scanLibrary(tmpRoot);
        assert.equal(scanned.length, 1);
        assert.equal(scanned[0].name, 'Glitch Transition');
        assert.equal(scanned[0].category, 'VFX');
        assert.match(scanned[0].thumbUrl, /^file:\/\/\/.*\?v=\d+$/);
        checks += 4;

        const moved = vaultFS.updateAssetMetadata(tmpRoot, scanned[0], {
            name: 'Glitch Transition Pro',
            category: 'Transitions',
            tags: ['glitch', 'cut']
        });
        assert.equal(moved.category, 'Transitions');
        assert.equal(moved.name, 'Glitch Transition Pro');
        assert.equal(fs.existsSync(first.assetDir), false);
        assert.equal(fs.existsSync(path.join(moved.assetDir, 'meta.json')), true);
        assert.equal(fs.existsSync(path.join(moved.assetDir, 'asset.aep')), true);
        checks += 5;

        const thumbUpdated = vaultFS.replaceThumbnail(tmpRoot, moved, thumbReplacement);
        assert.equal(thumbUpdated.thumbnail, 'preview.jpg');
        assert.equal(fs.existsSync(path.join(moved.assetDir, 'preview.jpg')), true);
        assert.equal(fs.existsSync(path.join(moved.assetDir, 'preview.png')), false);
        assert.match(thumbUpdated.thumbUrl, /preview\.jpg\?v=\d+$/);
        checks += 4;

        const rescanned = vaultFS.scanLibrary(tmpRoot);
        assert.equal(rescanned.length, 1);
        assert.equal(rescanned[0].id, moved.id);
        assert.deepEqual(Array.from(rescanned[0].tags), ['glitch', 'cut']);
        checks += 3;

        vaultFS.deleteAsset(moved.assetDir);
        assert.equal(fs.existsSync(moved.assetDir), false);
        assert.equal(vaultFS.scanLibrary(tmpRoot).length, 0);
        checks += 2;
    } finally {
        fs.rmSync(tmpRoot, { recursive: true, force: true });
    }

    const hostFiles = ['host/vault/inspect.jsx', 'host/vault/save.jsx', 'host/vault/import.jsx'];
    const indexJsx = read('host/index.jsx');
    hostFiles.forEach(file => {
        const src = read(file);
        acorn.parse(src, { ecmaVersion: 3, allowReturnOutsideFunction: true });
        assert.equal(/\/\/|\/\*/.test(src), false, file + ' must have zero inline comments');
        const rel = file.replace(/^host\//, '');
        assert.equal(indexJsx.indexOf(rel) !== -1, true, file + ' must be registered in host/index.jsx');
        checks += 3;
    });

    const hostSim = vm.createContext({
        Array: Array,
        Math: Math,
        JSON: jsonPolyfill
    });
    function CompItem(name, w, h, dur, fps, time) {
        this.name = name;
        this.width = w;
        this.height = h;
        this.duration = dur;
        this.frameRate = fps;
        this.frameDuration = 1 / fps;
        this.time = time;
        this.selectedLayers = [];
        const layers = [];
        this.layers = {
            add(comp) {
                const layer = {
                    source: comp,
                    startTime: 0,
                    movedBefore: null,
                    moveBefore(other) { this.movedBefore = other; }
                };
                layers.push(layer);
                return layer;
            },
            list: layers
        };
    }
    function AVLayer(source) { this.source = source; }
    function FolderItem(name) {
        this.name = name;
        this.parentFolder = null;
        this.children = [];
        this.__defineGetter__('numItems', () => this.children.length);
        this.item = i => this.children[i - 1];
    }
    function FootageItem(name, file, isStill) {
        this.name = name;
        this.file = file;
        this.mainSource = { isStill: isStill };
        this.replacedWith = null;
        this.replace = f => { this.replacedWith = f; this.file = f; };
    }
    function FileSource() {}
    const simDir = fs.mkdtempSync(path.join(os.tmpdir(), 'arkavault-ae-'));
    try {
        const origAepPath = path.join(simDir, 'MainProject.aep');
        fs.writeFileSync(origAepPath, 'ORIG');
        const footagePng = path.join(simDir, 'bg.png');
        const seqPng = path.join(simDir, 'seq_0001.png');
        fs.writeFileSync(footagePng, 'PNG');
        fs.writeFileSync(seqPng, 'SEQ');

        function MockFile(p) {
            this.fsName = p;
            this.name = path.basename(p);
            this.exists = fs.existsSync(p);
            this.copy = dest => {
                fs.copyFileSync(this.fsName, dest.fsName);
                dest.exists = true;
                return true;
            };
        }
        function MockFolder(p) {
            this.fsName = p;
            this.exists = fs.existsSync(p);
            this.parent = path.dirname(p) && path.dirname(p) !== p ? new MockFolder(path.dirname(p)) : null;
            this.create = () => {
                fs.mkdirSync(this.fsName, { recursive: true });
                this.exists = true;
                return true;
            };
        }

        const childPrecomp = new CompItem('Hero Precomp', 1920, 1080, 4, 24, 1.25);
        childPrecomp.saveFrameToPng = (t, f) => {
            fs.writeFileSync(f.fsName, 'PNG_FRAME_' + t);
            f.exists = true;
        };
        const activeComp = new CompItem('Main Comp', 1920, 1080, 10, 24, 2.5);
        const selLayer = new AVLayer(childPrecomp);
        activeComp.selectedLayers = [selLayer];

        const stillFootage = new FootageItem('bg.png', new MockFile(footagePng), true);
        stillFootage.mainSource = Object.assign(new FileSource(), { isStill: true });
        const seqFootage = new FootageItem('seq_[0001-0010].png', new MockFile(seqPng), false);
        seqFootage.mainSource = Object.assign(new FileSource(), { isStill: false });

        const rootFolder = new FolderItem('Root');
        let reducedWith = null;
        const reopenedPaths = [];
        let undoDepth = 0;

        hostSim.CompItem = CompItem;
        hostSim.AVLayer = AVLayer;
        hostSim.FolderItem = FolderItem;
        hostSim.FootageItem = FootageItem;
        hostSim.FileSource = FileSource;
        hostSim.File = MockFile;
        hostSim.Folder = MockFolder;
        hostSim.CloseOptions = { DO_NOT_SAVE_CHANGES: 1 };
        hostSim.ImportAsType = { PROJECT: 1 };
        hostSim.ImportOptions = function (file) { this.file = file; };
        hostSim.app = {
            beginUndoGroup() { undoDepth++; },
            endUndoGroup() { undoDepth--; },
            open(file) { reopenedPaths.push(file.fsName); },
            project: {
                activeItem: activeComp,
                selection: [],
                file: new MockFile(origAepPath),
                rootFolder: rootFolder,
                numItems: 2,
                items: {
                    1: stillFootage,
                    2: seqFootage,
                    addFolder(name) {
                        const f = new FolderItem(name);
                        rootFolder.children.push(f);
                        return f;
                    }
                },
                save(destFile) {
                    if (destFile) fs.writeFileSync(destFile.fsName, 'REDUCED_AEP');
                },
                reduceProject(comps) { reducedWith = comps; },
                close() {},
                importFile(io) {
                    const imported = new FolderItem(path.basename(io.file.fsName));
                    imported.children.push(childPrecomp);
                    return imported;
                },
                consolidateFootage() { return 2; }
            }
        };

        hostFiles.forEach(file => vm.runInContext(read(file), hostSim));

        const info = JSON.parse(hostSim.arkaVaultGetSelectedCompInfo());
        assert.equal(info.ok, true);
        assert.equal(info.compName, 'Hero Precomp');
        assert.equal(info.hasSavedProject, true);
        checks += 3;

        const outAssetDir = path.join(simDir, 'out-asset');
        const saveRes = JSON.parse(hostSim.arkaVaultSaveSelectedComp(JSON.stringify({
            assetDir: outAssetDir.replace(/\\/g, '/'),
            aepFileName: 'asset.aep',
            thumbFileName: 'preview.png',
            captureMode: 'current',
            collectFootage: true
        })));
        assert.equal(saveRes.ok, true);
        assert.equal(saveRes.hasThumbnail, true);
        assert.equal(saveRes.collectedCount, 1);
        assert.equal(saveRes.warnings.length, 1);
        assert.match(saveRes.warnings[0], /Skipped image sequence/);
        assert.equal(reducedWith[0], childPrecomp);
        assert.equal(reopenedPaths[0], origAepPath);
        assert.equal(fs.existsSync(path.join(outAssetDir, 'asset.aep')), true);
        assert.equal(fs.existsSync(path.join(outAssetDir, 'footage', 'bg.png')), true);
        checks += 9;

        const importRes = JSON.parse(hostSim.arkaVaultImportAsset(JSON.stringify({
            aepPath: path.join(outAssetDir, 'asset.aep').replace(/\\/g, '/'),
            compName: 'Hero Precomp',
            assetName: 'Hero Asset',
            insertToTimeline: true,
            consolidateFootage: true
        })));
        assert.equal(importRes.ok, true);
        assert.equal(importRes.insertedToTimeline, true);
        assert.equal(importRes.consolidated, 2);
        assert.equal(undoDepth, 0);
        assert.equal(activeComp.layers.list[0].startTime, 2.5);
        assert.equal(activeComp.layers.list[0].movedBefore, selLayer);
        assert.equal(rootFolder.children[0].name, '_ARKAVAULT_ASSETS');
        checks += 7;
    } finally {
        fs.rmSync(simDir, { recursive: true, force: true });
    }

    const quickSaveSrc = read('scripts/ArkaGraph_QuickSavePrecomp.jsx');
    acorn.parse(quickSaveSrc.replace(/^\uFEFF/, ''), { ecmaVersion: 3, allowReturnOutsideFunction: true });
    assert.equal(/\/\/|\/\*/.test(quickSaveSrc.replace(/"[^"]*"|'[^']*'/g, '')), false);
    checks += 2;

    const settingsMem = {};
    const storageCtx = vm.createContext({
        require: undefined,
        localStorage: {
            getItem(k) { return Object.prototype.hasOwnProperty.call(settingsMem, k) ? settingsMem[k] : null; },
            setItem(k, v) { settingsMem[k] = String(v); },
            removeItem(k) { delete settingsMem[k]; }
        }
    });
    storageCtx.window = storageCtx;
    storageCtx.globalThis = storageCtx;
    vm.runInContext(read('src/storageHelper.js'), storageCtx);
    vm.runInContext(read('src/settings/storage.js'), storageCtx);
    const defaultSettings = storageCtx.ArkaGraphSettingsStorage.load();
    assert.equal(defaultSettings.features.reducedMotion, false);
    assert.equal(defaultSettings.shortcuts.toggleGraphView, 'G');
    assert.equal(defaultSettings.shortcuts.vaultSavePrecomp, 'Alt+V');
    assert.equal(defaultSettings.shortcuts.vaultOpenView, 'Alt+Shift+V');
    defaultSettings.features.reducedMotion = true;
    storageCtx.ArkaGraphSettingsStorage.save(defaultSettings);
    assert.equal(storageCtx.ArkaGraphSettingsStorage.load().features.reducedMotion, true);
    checks += 4;

    let registeredInterests = null;
    let keydownHandler = null;
    let vaultSaveModalCalls = 0;
    let engineSwitchCalls = 0;
    let fxCutSubViewTarget = null;
    const vaultBackdrop = { classList: { contains: () => true } };
    const settingsBackdrop = { classList: { contains: () => true } };
    const presetBackdrop = { classList: { contains: () => true } };
    const saveBtnTooltip = { title: '', querySelector() { return null; } };
    let reloadBtnClicks = 0;
    let toggleGraphViewCalls = 0;
    const shortcutAG = {
        state: {
            settings: storageCtx.ArkaGraphSettingsStorage.load(),
            activeView: 'graph',
            activeFxCutSubView: 'doodle'
        },
        dom: {
            vaultDialogBackdrop: vaultBackdrop,
            settingsDialogBackdrop: settingsBackdrop,
            presetDialogBackdrop: presetBackdrop
        },
        csInterface: {
            registerKeyEventsInterest(jsonStr) { registeredInterests = JSON.parse(jsonStr); }
        },
        setEngine() { engineSwitchCalls++; },
        toggleGraphViewMode() { toggleGraphViewCalls++; },
        vault: {
            openSaveModal() { vaultSaveModalCalls++; }
        }
    };
    const shortcutDoc = {
        addEventListener(type, fn) { if (type === 'keydown') keydownHandler = fn; },
        removeEventListener() {},
        getElementById(id) {
            if (id === 'vault-dialog-backdrop') return vaultBackdrop;
            if (id === 'settings-dialog-backdrop') return settingsBackdrop;
            if (id === 'preset-dialog-backdrop') return presetBackdrop;
            if (id === 'vault-btn-save') return saveBtnTooltip;
            if (id === 'btn-reload-extension') return { title: '', click() { reloadBtnClicks++; } };
            if (id === 'vault-search-input') return { focus() {} };
            return null;
        },
        querySelector(sel) {
            if (sel === '.main-view-tab[data-view="vault"]') {
                return { click() { fxCutSubViewTarget = 'vault'; shortcutAG.state.activeView = 'vault'; } };
            }
            if (sel === '.main-view-tab[data-view="fxcut"]') {
                return { click() { shortcutAG.state.activeView = 'fxcut'; } };
            }
            if (sel === '#fxcut-sub-tabs .fxcut-sub-tab[data-fxcut-sub="vault"]') {
                return { click() { fxCutSubViewTarget = 'vault'; shortcutAG.state.activeFxCutSubView = 'vault'; } };
            }
            return null;
        },
        querySelectorAll() { return []; }
    };
    const shortcutCtx = vm.createContext({
        AG: shortcutAG,
        document: shortcutDoc,
        addEventListener(type, fn) { if (type === 'keydown') keydownHandler = fn; },
        removeEventListener() {},
        setTimeout: setTimeout,
        clearTimeout: clearTimeout
    });
    shortcutCtx.window = shortcutCtx;
    shortcutCtx.window.AG = shortcutAG;
    vm.runInContext(read('src/features/shortcuts.js'), shortcutCtx);
    shortcutAG.initShortcuts();

    assert.ok(Array.isArray(registeredInterests));
    assert.ok(registeredInterests.some(k => k.keyCode === 86 && k.altKey === true && !k.shiftKey));
    assert.ok(registeredInterests.some(k => k.keyCode === 86 && k.altKey === true && k.shiftKey === true));
    assert.ok(registeredInterests.some(k => k.keyCode === 71 && !k.altKey && !k.ctrlKey));
    checks += 4;

    let prevented = false;
    keydownHandler({
        key: 'g',
        code: 'KeyG',
        altKey: false,
        shiftKey: false,
        ctrlKey: false,
        metaKey: false,
        target: { tagName: 'INPUT', isContentEditable: false },
        preventDefault() {},
        stopPropagation() {}
    });
    assert.equal(toggleGraphViewCalls, 0);

    keydownHandler({
        key: 'g',
        code: 'KeyG',
        altKey: false,
        shiftKey: false,
        ctrlKey: false,
        metaKey: false,
        target: { tagName: 'DIV', isContentEditable: false },
        preventDefault() { prevented = true; },
        stopPropagation() {}
    });
    assert.equal(toggleGraphViewCalls, 1);

    prevented = false;
    keydownHandler({
        key: 'v',
        code: 'KeyV',
        altKey: true,
        shiftKey: false,
        ctrlKey: false,
        metaKey: false,
        target: { tagName: 'INPUT', isContentEditable: false },
        preventDefault() { prevented = true; },
        stopPropagation() {}
    });
    assert.equal(vaultSaveModalCalls, 0);
    assert.equal(prevented, false);

    keydownHandler({
        key: 'v',
        code: 'KeyV',
        altKey: true,
        shiftKey: false,
        ctrlKey: false,
        metaKey: false,
        target: { tagName: 'DIV', isContentEditable: false },
        preventDefault() { prevented = true; },
        stopPropagation() {}
    });
    assert.equal(vaultSaveModalCalls, 1);
    assert.equal(prevented, true);

    prevented = false;
    keydownHandler({
        key: 'V',
        code: 'KeyV',
        altKey: true,
        shiftKey: true,
        ctrlKey: false,
        metaKey: false,
        target: { tagName: 'DIV', isContentEditable: false },
        preventDefault() { prevented = true; },
        stopPropagation() {}
    });
    assert.equal(shortcutAG.state.activeView, 'vault');
    assert.equal(fxCutSubViewTarget, 'vault');
    assert.equal(prevented, true);

    keydownHandler({
        key: '1',
        code: 'Digit1',
        altKey: false,
        shiftKey: false,
        ctrlKey: false,
        metaKey: false,
        target: { tagName: 'DIV', isContentEditable: false },
        preventDefault() {},
        stopPropagation() {}
    });
    assert.equal(engineSwitchCalls, 0);

    prevented = false;
    keydownHandler({
        key: 'r',
        code: 'KeyR',
        altKey: false,
        shiftKey: false,
        ctrlKey: true,
        metaKey: false,
        target: { tagName: 'DIV', isContentEditable: false },
        preventDefault() { prevented = true; },
        stopPropagation() {}
    });
    assert.equal(reloadBtnClicks, 1);
    assert.equal(prevented, true);
    checks += 10;

    const htmlSrc = read('src/index.html');
    const cssSrc = read('src/styles.css');
    assert.equal(htmlSrc.includes('id="header-bezier-mode"'), true);
    assert.ok(htmlSrc.includes('id="btn-apply"'), 'Primary Apply button must exist in Graph dock');
    assert.ok(htmlSrc.includes('id="graph-drawer-strip"'), 'Contextual drawer strip must exist');
    assert.ok(htmlSrc.includes('id="graph-drawer-tray" class="graph-drawer-tray hidden"'), 'Unified drawer tray starts collapsed');
    assert.ok(htmlSrc.includes('id="drawer-pane-tune" class="drawer-pane hidden"'), 'Tune pane starts collapsed');
    assert.ok(htmlSrc.includes('id="drawer-pane-modifiers" class="drawer-pane hidden"'), 'Modifiers pane starts collapsed');
    assert.ok(htmlSrc.includes('id="drawer-pane-anchor" class="drawer-pane hidden"'), 'Anchor pane starts collapsed');
    assert.equal(/backdrop-filter:\s*blur\(/i.test(cssSrc), false, 'Zero backdrop-filter blurs allowed');
    assert.equal(/color-mix\(/i.test(cssSrc), false, 'Zero color-mix() calls allowed for CEP 11 compatibility');
    assert.ok(cssSrc.includes('.vault-card.is-menu-open'), 'Vault card menu must elevate active card z-index');
    assert.ok(cssSrc.includes('.vault-portal-menu'), 'Vault card menu must render via fixed viewport portal');
    assert.ok(!/\.vault-card\s*\{[^}]*overflow:\s*hidden/i.test(cssSrc), 'Vault card must not clip its action menu with overflow: hidden');
    const modalSrc = read('src/vault/modal.js');
    assert.ok(modalSrc.includes('CLOSE_ICON_SVG'), 'Vault modals must render explicit inline close SVG');
    assert.ok(!modalSrc.includes('AG.iconSvg'), 'Vault modals must not rely on missing AG.iconSvg helper');
    assert.ok(modalSrc.includes('openCategoryModal'), 'Vault modal must support creating new categories');
    const renderSrc = read('src/vault/render.js');
    assert.ok(renderSrc.includes('vault-btn-add-category'), 'Vault render must include + New Category trigger');
    const cfgSrc = read('src/vault/config.js');
    assert.ok(cfgSrc.includes('customCategories'), 'Vault config must persist customCategories');
    const fsTmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'arkagraph-vault-cat-'));
    try {
        const vaultFsCtx = vm.createContext({ require: require, console: console });
        vaultFsCtx.window = vaultFsCtx;
        vaultFsCtx.globalThis = vaultFsCtx;
        vm.runInContext(read('src/vault/fs.js'), vaultFsCtx);
        const created = vaultFsCtx.ArkaGraphVaultFS.createCategoryFolder(fsTmpRoot, 'HUD Elements');
        assert.equal(created.category, 'HUD Elements');
        assert.equal(fs.existsSync(path.join(fsTmpRoot, 'HUD Elements')), true);
        fs.writeFileSync(path.join(fsTmpRoot, 'HUD Elements', '.DS_Store'), '');
        const delCatRes = vaultFsCtx.ArkaGraphVaultFS.deleteCategoryFolder(fsTmpRoot, 'HUD Elements', [], 'Motion');
        assert.equal(delCatRes.movedCount, 0);
        assert.equal(fs.existsSync(path.join(fsTmpRoot, 'HUD Elements')), false);
        const created2 = vaultFsCtx.ArkaGraphVaultFS.createCategoryFolder(fsTmpRoot, 'HUD Elements');
        assert.equal(created2.category, 'HUD Elements');
        fs.mkdirSync(path.join(fsTmpRoot, '_sfx_cache'));
        fs.mkdirSync(path.join(fsTmpRoot, 'SFX'));
        fs.writeFileSync(path.join(fsTmpRoot, 'SFX', 'sample.wav'), 'RIFF');
        const diskCats = vaultFsCtx.ArkaGraphVaultFS.scanCategoryFolders(fsTmpRoot);
        assert.deepEqual(Array.from(diskCats), ['HUD Elements']);
        const delSfxRes = vaultFsCtx.ArkaGraphVaultFS.deleteCategoryFolder(fsTmpRoot, 'SFX', [], 'Motion');
        assert.equal(delSfxRes.movedCount, 0);
        assert.equal(fs.existsSync(path.join(fsTmpRoot, 'SFX', 'sample.wav')), true);
    } finally {
        fs.rmSync(fsTmpRoot, { recursive: true, force: true });
    }
    const customCatSrc = read('src/features/custom-categories.js');
    assert.ok(customCatSrc.includes('renderCategoryButtons') && customCatSrc.includes('openPickerModal'), 'Shared custom categories module must expose category button and picker helpers');
    const customCatCtx = vm.createContext({ console: console, window: null });
    customCatCtx.window = customCatCtx;
    customCatCtx.globalThis = customCatCtx;
    vm.runInContext(customCatSrc, customCatCtx);
    assert.equal(customCatCtx.ArkaGraphCustomCategories.createCategory('studio_doodle', 'Intro'), 'Intro');
    assert.equal(customCatCtx.ArkaGraphCustomCategories.toggleAssign('studio_doodle', 'Intro', 'streetCrown'), true);
    assert.equal(customCatCtx.ArkaGraphCustomCategories.hasItem('studio_doodle', 'Intro', 'streetCrown'), true);
    assert.deepEqual(Array.from(customCatCtx.ArkaGraphCustomCategories.getCategories('studio_doodle')), ['Intro']);
    customCatCtx.ArkaGraphCustomCategories.deleteCategory('studio_doodle', 'Intro');
    assert.deepEqual(Array.from(customCatCtx.ArkaGraphCustomCategories.getCategories('studio_doodle')), []);

    const shakeCards = [{ dataset: { presetId: 'impactSlam' }, classList: { toggle() {}, remove() {}, add() {} }, addEventListener() {} }];
    const shakeGrid = {
        innerHTML: '',
        appendChild() {},
        insertBefore() {},
        querySelector() { return null; },
        querySelectorAll(sel) {
            if (sel === '.shake-preset-card') return shakeCards;
            return [];
        }
    };
    const mockSliderInputs = {};
    const makeMockEl = function (id) {
        if (id === 'shake-presets-grid') return shakeGrid;
        if (!mockSliderInputs[id]) {
            mockSliderInputs[id] = {
                id: id,
                value: '0',
                textContent: '',
                dataset: {},
                classList: { toggle() {}, remove() {}, add() {}, contains() { return true; } },
                style: {},
                closest() { return null; },
                addEventListener() {}
            };
        }
        return mockSliderInputs[id];
    };
    const shakeUiCtx = vm.createContext({
        console: console,
        AG: { state: { shake: { selectedPresetId: null, posX: 0, posY: 0, masterIntensity: 100 } }, customCats: customCatCtx.ArkaGraphCustomCategories, syncCategoryLayoutCounts() {} },
        ArkaGraphShakePresets: {
            DEFAULTS: [],
            getAll() { return [{ id: 'impactSlam', name: 'Impact Slam', category: 'IMPACT', chips: ['HIT'], params: {} }]; },
            getUserPresets() { return []; },
            isFavorite() { return false; }
        },
        document: {
            getElementById: makeMockEl,
            querySelector() { return null; },
            querySelectorAll() { return []; },
            createElement() { return { className: '', textContent: '', style: {}, appendChild() {}, addEventListener() {} }; }
        },
        addEventListener() {},
        window: null
    });
    shakeUiCtx.window = shakeUiCtx;
    shakeUiCtx.globalThis = shakeUiCtx;
    vm.runInContext(read('src/shake/shake-ui.js'), shakeUiCtx);
    shakeUiCtx.ArkaGraphShakeUi.init();
    assert.ok(shakeGrid.innerHTML.includes('impactSlam'), 'Full ShakeUi.init() must bind sliders and render presets without throwing');

    assert.ok(renderSrc.includes('ag-custom-banner'), 'Vault Precomps render must use consistent .ag-custom-banner for custom categories');
    assert.ok(renderSrc.includes('ag-custom-cat-del'), 'Vault Precomps render must support hover delete button on custom categories');
    assert.ok(renderSrc.includes('openCardCategoryMenu'), 'Vault Precomps cards must support right-click category assignment menu');
    assert.ok(modalSrc.includes('openAssignCategoryModal'), 'Vault modal must support + Add Items checklist assignment for categories');
    assert.ok(read('src/icons/render.js').includes('createEmptyState'), 'Icons empty state must use shared AG.createEmptyState');
    assert.ok(read('src/sfx/render.js').includes('createEmptyState'), 'SFX empty state must use shared AG.createEmptyState');
    assert.ok(read('src/ui/events.js').includes('createEmptyState'), 'Text/Studio empty states must use shared AG.createEmptyState');
    assert.ok(read('src/shake/shake-ui.js').includes('createEmptyState'), 'Shake empty state must use shared AG.createEmptyState');
    assert.ok(read('src/vault/render.js').includes('createEmptyState'), 'Vault Precomps empty state must use shared AG.createEmptyState');
    assert.ok(read('src/ui/empty-state.js').includes('function createEmptyState'), 'Shared empty-state component must export createEmptyState');
    assert.ok(read('src/index.html').includes('ui/empty-state.js'), 'index.html must load shared empty-state.js component');
    assert.ok(read('src/main.js').includes('function safeInit('), 'Main init() must isolate module startup calls with safeInit');

    const anchorAlignJsx = read('host/core/anchor-align.jsx');
    const paragraphJsx = read('host/core/paragraph.jsx');
    assert.ok(!/\b(let|const)\b|=>|`/.test(anchorAlignJsx), 'anchor-align.jsx must be strict ES3');
    assert.ok(!/\b(let|const)\b|=>|`/.test(paragraphJsx), 'paragraph.jsx must be strict ES3');
    assert.ok(htmlSrc.includes('id="anchor-subtabs"'), 'Anchor drawer must render Pivot/Align/Paragraph subtabs');
    assert.ok(htmlSrc.includes('data-anchor-tab="pivot" data-nav-tip="Pivot"') && htmlSrc.includes('data-anchor-tab="align" data-nav-tip="Align"') && htmlSrc.includes('data-anchor-tab="paragraph" data-nav-tip="Paragraph"'), 'Anchor subtabs must use icon buttons with data-nav-tip hover labels');
    assert.ok(cssSrc.includes('@keyframes agDrawerPaneEnter') && /#graph-drawer-tray\.graph-drawer-tray\s*\{[\s\S]*?transition:\s*height/i.test(cssSrc), 'Drawer tray and subtabs must animate smoothly without display jump');
    assert.ok(htmlSrc.includes('id="split-preview-card"') && htmlSrc.includes('id="split-stage-tokens"'), 'Split Text sub-view must include clean live text split preview');
    assert.ok(read('src/ui/events.js').includes('function updateSplitPreview()'), 'events.js must update live Split Text preview on control changes');
    assert.ok(read('host/text/text-split.jsx').includes('nullCenterPos'), 'Split Text controller Null must place its pivot at the text center nullCenterPos');
    assert.ok(htmlSrc.includes('data-align-op="alignCenterBoth"') && htmlSrc.includes('data-align-op="distLeft"'), 'Align sub-pane must render align and distribute controls');
    assert.ok(htmlSrc.includes('data-para-justify="CENTER_JUSTIFY"') && htmlSrc.includes('id="para-left-margin"'), 'Paragraph sub-pane must render justification and margin controls');
    assert.ok(read('src/app/config.js').includes('alignLayers:') && read('src/app/config.js').includes('applyParagraph:'), 'config.js must expose align and paragraph host methods');
    assert.ok(/#text-actions\s+#btn-clear-text[\s\S]*?width:\s*auto/i.test(cssSrc) || /#btn-clear-text\s*\{[^}]*width:\s*auto/i.test(cssSrc), 'Text clear button must use width: auto inside flex footer bar');
    assert.ok(!/body\.ag-sidebar-cats\s+#text-actions[^}]*margin:\s*0\s+-12px/i.test(cssSrc), 'Sidebar mode footer action bars must not overflow with -12px horizontal margin');

    function makeMockAeProp(val) {
        return {
            _val: val,
            numKeys: 0,
            isSpatial: false,
            dimensionsSeparated: false,
            expression: '',
            expressionEnabled: false,
            expressionError: '',
            valueAtTime() { return Array.isArray(this._val) ? this._val.slice() : this._val; },
            setValue(v) { this._val = Array.isArray(v) ? v.slice() : v; },
            setValueAtTime(t, v) { this.setValue(v); }
        };
    }
    function makeMockLayer(name, left, top, w, h, pos, anchor, isText) {
        const anchorProp = makeMockAeProp(anchor || [0, 0]);
        const posProp = makeMockAeProp(pos || [0, 0]);
        const scaleProp = makeMockAeProp([100, 100]);
        const textDoc = {
            justification: 'LEFT_JUSTIFY',
            boxText: true,
            leftMargin: 0,
            rightMargin: 0,
            firstLineIndent: 0,
            spaceBefore: 0,
            spaceAfter: 0,
            everyLineComposer: false
        };
        const textDocProp = makeMockAeProp(textDoc);
        return {
            name: name,
            locked: false,
            hasParent: false,
            threeDLayer: false,
            selected: true,
            width: w,
            height: h,
            matchName: isText ? 'ADBE Text Layer' : 'ADBE Vector Layer',
            sourceRectAtTime() { return { left: left, top: top, width: w, height: h }; },
            property(pName) {
                if (pName === 'ADBE Transform Group') {
                    return {
                        property(sub) {
                            if (sub === 'ADBE Anchor Point') return anchorProp;
                            if (sub === 'ADBE Position') return posProp;
                            if (sub === 'ADBE Scale') return scaleProp;
                            return null;
                        }
                    };
                }
                if (isText && pName === 'ADBE Text Properties') {
                    return {
                        property(sub) {
                            return sub === 'ADBE Text Document' ? textDocProp : null;
                        }
                    };
                }
                return null;
            },
            _pos: posProp,
            _anchor: anchorProp,
            _td: textDocProp
        };
    }
    const l1 = makeMockLayer('Box1', 0, 0, 100, 50, [100.4, 200.6], [0, 0], false);
    const l2 = makeMockLayer('Text1', 0, 0, 200, 60, [500, 300], [0, 0], true);
    const mockComp = { width: 1920, height: 1080, time: 0, selectedLayers: [l1, l2] };
    const alignParaCtx = vm.createContext({
        app: {
            project: { activeItem: mockComp },
            beginUndoGroup() {},
            endUndoGroup() {}
        },
        ParagraphJustification: {
            LEFT_JUSTIFY: 'LEFT_JUSTIFY',
            CENTER_JUSTIFY: 'CENTER_JUSTIFY',
            RIGHT_JUSTIFY: 'RIGHT_JUSTIFY',
            FULL_JUSTIFY_LASTLINE_LEFT: 'FULL_JUSTIFY_LASTLINE_LEFT',
            FULL_JUSTIFY_LASTLINE_CENTER: 'FULL_JUSTIFY_LASTLINE_CENTER',
            FULL_JUSTIFY_LASTLINE_RIGHT: 'FULL_JUSTIFY_LASTLINE_RIGHT',
            FULL_JUSTIFY_LASTLINE_FULL: 'FULL_JUSTIFY_LASTLINE_FULL'
        },
        arkaGraphGetActiveComposition() { return mockComp; },
        console: console
    });
    vm.runInContext(read('host/core/anchor-point.jsx') + '\n' + anchorAlignJsx + '\n' + paragraphJsx, alignParaCtx);
    const snapRes = JSON.parse(alignParaCtx.arkaGraphAlignLayers(JSON.stringify({ action: 'snapPixel', useVisual: false })));
    assert.equal(snapRes.applied, 1);
    assert.deepEqual(Array.from(l1._pos._val), [100, 201]);
    const centerRes = JSON.parse(alignParaCtx.arkaGraphAlignLayers(JSON.stringify({ action: 'alignCenterBoth', target: 'comp', useVisual: false })));
    assert.equal(centerRes.applied, 2);
    assert.deepEqual(Array.from(l1._pos._val), [910, 515]);
    const paraRead = JSON.parse(alignParaCtx.arkaGraphReadParagraph());
    assert.equal(paraRead.ok, true);
    assert.equal(paraRead.name, 'Text1');
    const paraApply = JSON.parse(alignParaCtx.arkaGraphApplyParagraph(JSON.stringify({ justification: 'CENTER_JUSTIFY', leftMargin: 24, spaceAfter: 12, preservePos: false })));
    assert.equal(paraApply.applied, 1);
    assert.equal(l2._td._val.justification, 'CENTER_JUSTIFY');
    assert.equal(l2._td._val.leftMargin, 24);
    assert.equal(l2._td._val.spaceAfter, 12);

    const textAnimJsx = read('host/text/text-animation.jsx');
    const textFxJsx = read('host/text/text-effects.jsx');
    assert.ok(!/\b(let|const)\b|=>|`/.test(textAnimJsx), 'text-animation.jsx must stay strict ES3');
    assert.ok(!/\b(let|const)\b|=>|`/.test(textFxJsx), 'text-effects.jsx must stay strict ES3');
    function makeFxLayer(name) {
        const animators = {
            numProperties: 0,
            addProperty() {
                this.numProperties++;
                const propsGroup = { addProperty() { return { setValue() {} }; }, property() { return null; } };
                const exprSel = {
                    name: '',
                    property(k) {
                        if (k === 2 || String(k).indexOf('Amount') !== -1) return { canSetExpression: true, expression: '' };
                        return { setValue() {} };
                    }
                };
                const selectorsGroup = { addProperty() { return exprSel; }, property() { return exprSel; } };
                return {
                    name: '',
                    property(sub) {
                        if (sub === 'ADBE Text Animator Properties' || sub === 'Properties') return propsGroup;
                        if (sub === 'ADBE Text Selectors' || sub === 'Selectors') return selectorsGroup;
                        return null;
                    }
                };
            },
            property() { return null; }
        };
        const marker = { numKeys: 0, _added: [], setValueAtTime(t, v) { this._added.push({ t: t, v: v }); } };
        const effects = {
            numProperties: 0,
            addProperty() { this.numProperties++; return { name: '', property() { return { setValue() {} }; } }; },
            property() { return null; }
        };
        return {
            name: name,
            locked: false,
            threeDLayer: false,
            selected: true,
            inPoint: 0,
            outPoint: 3,
            appliedPresets: 0,
            sourceRectAtTime() { return { left: 0, top: -30, width: 100, height: 40 }; },
            applyPreset() { this.appliedPresets++; },
            property(pName) {
                if (pName === 'ADBE Text Properties') {
                    return {
                        property(sub) {
                            if (sub === 'ADBE Text Animators' || sub === 'Animators') return animators;
                            if (sub === 'ADBE Text More Options' || sub === 'More Options') return { property() { return null; } };
                            return null;
                        }
                    };
                }
                if (pName === 'ADBE Anchor Point') return { value: [50, -10] };
                if (pName === 'ADBE Effect Parade') return effects;
                if (pName === 'ADBE Marker' || pName === 'Marker') return marker;
                return null;
            },
            _animators: animators,
            _marker: marker
        };
    }
    class MockTextLayer {}
    const tl1 = Object.assign(new MockTextLayer(), makeFxLayer('AG_Char_1'));
    const tl2 = Object.assign(new MockTextLayer(), makeFxLayer('AG_Char_2'));
    const tl3 = Object.assign(new MockTextLayer(), makeFxLayer('AG_Char_3'));
    const multiComp = {
        time: 0,
        selectedLayers: [tl1, tl2, tl3],
        get numLayers() { return this.selectedLayers.length; },
        layer(i) { return this.selectedLayers[i - 1]; }
    };
    const multiCtx = vm.createContext({
        TextLayer: MockTextLayer,
        MarkerValue: function (c) { this.comment = c; },
        File: function (p) { return { exists: true, fsName: p }; },
        app: {
            project: { activeItem: multiComp },
            beginUndoGroup() {},
            endUndoGroup() {}
        },
        arkaGraphGetActiveComposition() { return multiComp; },
        arkaGraphCloseUndoGroup() {},
        arkaGraphGetTextProperty(grp, names) { return grp && names ? grp.property(names[0]) : null; },
        arkaGraphSetTextProperty() {},
        arkaGraphAddTextAnimatorProperty() {},
        arkaGraphAddTextMarker(prop, t, tag) { if (prop && prop.setValueAtTime) prop.setValueAtTime(t, tag); },
        arkaGraphBuildInAmountExpression() { return 'value;'; },
        arkaGraphBuildOutAmountExpression() { return 'value;'; },
        console: console
    });
    vm.runInContext(textAnimJsx + '\n' + textFxJsx, multiCtx);
    const animMultiRes = multiCtx.arkaGraphApplyTextAnimation(JSON.stringify({ id: 'slideFade', name: 'Slide Fade', animMode: 'in', duration: 0.5, animator: { opacity: 0 } }));
    assert.ok(animMultiRes.indexOf('OK:') === 0 && animMultiRes.indexOf('3 layer') !== -1, 'arkaGraphApplyTextAnimation must apply to all selected TextLayers');
    assert.equal(tl1._animators.numProperties, 1);
    assert.equal(tl2._animators.numProperties, 1);
    assert.equal(tl3._animators.numProperties, 1);
    const fxMultiRes = multiCtx.arkaGraphApplyTextEffect('/tmp/test.ffx');
    assert.ok(fxMultiRes.indexOf('OK:') === 0 && fxMultiRes.indexOf('3 layer') !== -1, 'arkaGraphApplyTextEffect must apply FFX to all selected layers');
    assert.equal(tl1.appliedPresets, 1);
    assert.equal(tl2.appliedPresets, 1);
    assert.equal(tl3.appliedPresets, 1);

    const vaultImportJsx = read('host/vault/import.jsx');
    const sfxImportJsx = read('host/sfx/import.jsx');
    assert.ok(vaultImportJsx.indexOf('app.project.importFile(io)') < vaultImportJsx.indexOf('app.beginUndoGroup('), 'Vault importFile must run before beginUndoGroup to prevent AE undo group mismatch');
    assert.ok(vaultImportJsx.indexOf('app.endUndoGroup()') < vaultImportJsx.indexOf('app.project.consolidateFootage()'), 'Vault consolidateFootage must run after finally endUndoGroup');
    assert.ok(sfxImportJsx.indexOf('app.project.importFile(io)') < sfxImportJsx.indexOf('app.beginUndoGroup('), 'SFX importFile must run before beginUndoGroup to prevent AE undo group mismatch');
    assert.ok(sfxImportJsx.indexOf('app.endUndoGroup()') < sfxImportJsx.indexOf('app.project.consolidateFootage()'), 'SFX consolidateFootage must run after finally endUndoGroup');

    checks += 70;

    const managerSrc = read('src/presets/manager.js');
    assert.ok(managerSrc.includes('fill="none" stroke="currentColor" stroke-width="1.75"'), 'Preset SVG icons declare explicit stroke attributes');
    assert.ok(managerSrc.includes('preset-curve-svg'), 'Preset cards render crisp inline SVG curves');
    checks += 2;

    const presetVm = vm.createContext({
        document: {
            createElement(tag) {
                return {
                    tagName: tag.toUpperCase(),
                    className: '',
                    classList: { add() {}, remove() {}, toggle() {} },
                    children: [],
                    innerHTML: '',
                    textContent: '',
                    title: '',
                    appendChild(child) { this.children.push(child); },
                    addEventListener() {}
                };
            }
        },
        ArkaGraphPresetStorage: {
            loadUserPresets() { return []; },
            saveUserPresets() {},
            loadBuiltinFavorites() { return []; },
            saveBuiltinFavorites() {}
        }
    });
    presetVm.window = presetVm;
    presetVm.globalThis = presetVm;
    ['src/engines/core.js', 'src/engines/bezier.js', 'src/engines/elastic.js', 'src/engines/bounce.js', 'src/engines/steps.js', 'src/engines/wave.js', 'src/engines/custom.js', 'src/engines/presets.js', 'src/engines/index.js', 'src/presets/manager.js'].forEach(f => {
        vm.runInContext(read(f), presetVm);
    });
    const pm = presetVm.ArkaGraphPresetManager({
        engine: presetVm.ArkaGraphEngine,
        dialog: {},
        grid: { innerHTML: '', appendChild() {} },
        saveButton: { innerHTML: '', appendChild() {}, addEventListener() {} },
        closeDialogButton: { innerHTML: '', appendChild() {} },
        initialEngine: 'elastic',
        getCurrentSnapshot() { return {}; },
        applyPreset() {},
        setStatus() {}
    });
    const springPreset = presetVm.ArkaGraphEngine.PRESETS.find(p => p.id === 'builtin-spring');
    const elasticSvg = pm.computeCurveSvgData(springPreset);
    assert.equal(elasticSvg.hasOvershoot, true);
    assert.ok(elasticSvg.maxY > 1.05, 'Elastic Spring retains true overshoot > 1');
    assert.ok(elasticSvg.lo < elasticSvg.minY && elasticSvg.hi > elasticSvg.maxY, 'Dynamic padding prevents clipping at extremes');
    assert.ok(elasticSvg.yOne > 6 && elasticSvg.yOne < elasticSvg.yZero && elasticSvg.yZero < 61.5, 'Reference lines y=1 and y=0 sit cleanly inside viewBox');
    const stepsPreset = presetVm.ArkaGraphEngine.PRESETS.find(p => p.id === 'builtin-steps-8');
    const stepsSvg = pm.computeCurveSvgData(stepsPreset);
    assert.ok((stepsSvg.strokePath.match(/L/g) || []).length >= 100, 'Steps preset renders orthogonal stairstep segments');
    checks += 5;

    function makeNode(id, extra) {
        const classes = new Set(['hidden']);
        const attrs = {};
        return Object.assign({
            id: id,
            dataset: {},
            classList: {
                add(c) { classes.add(c); },
                remove(c) { classes.delete(c); },
                toggle(c, force) {
                    if (force === undefined) {
                        if (classes.has(c)) classes.delete(c);
                        else classes.add(c);
                    } else if (force) classes.add(c);
                    else classes.delete(c);
                    return classes.has(c);
                },
                contains(c) { return classes.has(c); }
            },
            setAttribute(k, v) { attrs[k] = String(v); },
            getAttribute(k) { return attrs[k]; }
        }, extra || {});
    }
    const drawerNodes = {
        'graph-drawer-tray': makeNode('graph-drawer-tray'),
        'drawer-pane-tune': makeNode('drawer-pane-tune'),
        'drawer-pane-modifiers': makeNode('drawer-pane-modifiers'),
        'drawer-pane-anchor': makeNode('drawer-pane-anchor'),
        'modifiers-active-dot': makeNode('modifiers-active-dot')
    };
    const drawerButtons = ['tune', 'modifiers', 'anchor'].map(k => makeNode('drawer-btn-' + k, { dataset: { drawer: k } }));
    let anchorOpenState = null;
    const eventsAG = {
        state: {
            bakeSteps: 30,
            posterizeFps: 0,
            engine: 'bezier',
            params: { bezier: { mode: 'value' } },
            loop: { enabled: false, infinite: false, inCount: 0, outCount: 0 }
        },
        isLoopActive() { return !!(eventsAG.state.loop.enabled && (eventsAG.state.loop.infinite || eventsAG.state.loop.inCount > 0)); },
        setAnchorDrawerOpen(v) { anchorOpenState = v; },
        syncAllSliderFills() {}
    };
    const eventsCtx = vm.createContext({
        AG: eventsAG,
        window: null,
        document: {
            getElementById(id) { return drawerNodes[id] || null; },
            querySelectorAll(sel) {
                if (sel === '#graph-drawer-strip .drawer-pill') return drawerButtons;
                return [];
            },
            addEventListener() {}
        },
        ArkaGraphStorageHelper: { read(k, d) { return d; }, write() {} },
        setTimeout: setTimeout,
        clearTimeout: clearTimeout
    });
    eventsCtx.window = eventsCtx;
    eventsCtx.window.AG = eventsAG;
    eventsCtx.window.ArkaGraphStorageHelper = eventsCtx.ArkaGraphStorageHelper;
    vm.runInContext(read('src/ui/events.js'), eventsCtx);

    assert.equal(eventsAG.setGraphDrawer('tune'), 'tune');
    assert.equal(drawerNodes['graph-drawer-tray'].classList.contains('hidden'), false);
    assert.equal(drawerNodes['drawer-pane-tune'].classList.contains('hidden'), false);
    assert.equal(drawerNodes['drawer-pane-modifiers'].classList.contains('hidden'), true);
    assert.equal(eventsAG.setGraphDrawer('modifiers'), 'modifiers');
    assert.equal(drawerNodes['drawer-pane-tune'].classList.contains('hidden'), true);
    assert.equal(drawerNodes['drawer-pane-modifiers'].classList.contains('hidden'), false);
    assert.equal(eventsAG.setGraphDrawer('modifiers'), null);
    assert.equal(drawerNodes['graph-drawer-tray'].classList.contains('hidden'), true);
    assert.equal(eventsAG.setGraphDrawer('anchor'), 'anchor');
    assert.equal(anchorOpenState, true);
    eventsAG.updateModifierBadge();
    assert.equal(drawerNodes['modifiers-active-dot'].classList.contains('hidden'), true);
    eventsAG.state.bakeSteps = 60;
    eventsAG.updateModifierBadge();
    assert.equal(drawerNodes['modifiers-active-dot'].classList.contains('hidden'), true);
    eventsAG.state.posterizeFps = 12;
    eventsAG.updateModifierBadge();
    assert.equal(drawerNodes['modifiers-active-dot'].classList.contains('hidden'), false);
    checks += 14;

    const layerToolsSrc = read('host/core/layer-tools.jsx');
    acorn.parse(layerToolsSrc, { ecmaVersion: 3, allowReturnOutsideFunction: true });
    assert.equal(/\/\/|\/\*/.test(layerToolsSrc), false, 'layer-tools.jsx must have zero inline comments');
    assert.ok(layerToolsSrc.includes('function arkaGraphStaggerSelection('));
    assert.ok(layerToolsSrc.includes('function arkaGraphCreateCenterNull('));

    const paletteCtx = vm.createContext({ window: {}, AG: {}, document: { getElementById() { return null; } }, setTimeout: setTimeout });
    paletteCtx.window = paletteCtx;
    vm.runInContext(read('src/features/command-palette.js'), paletteCtx);
    const sampleItems = [
        { id: '1', title: 'Stagger Selected Layers / Keys', category: 'AE Tools', badge: 'Offset', keywords: 'stagger cascade' },
        { id: '2', title: 'Bass Drop', category: 'Shake Preset', badge: 'Impact', keywords: 'shake bass' }
    ];
    assert.equal(paletteCtx.ArkaGraphCommandPalette.filterCommandItems(sampleItems, 'stagger cascade').length, 1);
    assert.equal(paletteCtx.ArkaGraphCommandPalette.filterCommandItems(sampleItems, 'bass').length, 1);
    const fullItems = paletteCtx.ArkaGraphCommandPalette.buildCommandItems();
    const spliHits = paletteCtx.ArkaGraphCommandPalette.filterCommandItems(fullItems, 'spli');
    assert.ok(spliHits.some(function (it) { return it.id === 'text-sub-split'; }), 'Searching spli must find Text: Split feature');
    assert.ok(fullItems.some(function (it) { return it.id === 'settings-theme'; }), 'Command palette indexes settings features');
    assert.ok(fullItems.some(function (it) { return it.id === 'graph-anchor'; }), 'Command palette indexes Anchor Point feature');
    assert.ok(fullItems.some(function (it) { return it.id === 'inspector-open'; }), 'Command palette indexes Layer Inspector');
    assert.ok(fullItems.some(function (it) { return it.id === 'system-cat-sidebar'; }), 'Command palette indexes Sidebar category view');

    const savedWithAutoFit = vaultCtx.ArkaGraphVaultConfig.savePrefs({ autoFit: true });
    assert.equal(savedWithAutoFit.autoFit, true);
    checks += 8;

    const settingsStoreCtx = vm.createContext({
        window: {},
        ArkaGraphStorageHelper: { read(k, d) { return d; }, write() { return true; }, remove() { return true; } }
    });
    settingsStoreCtx.window = settingsStoreCtx;
    settingsStoreCtx.window.ArkaGraphStorageHelper = settingsStoreCtx.ArkaGraphStorageHelper;
    vm.runInContext(read('src/settings/storage.js'), settingsStoreCtx);
    assert.equal(settingsStoreCtx.ArkaGraphSettingsStorage.defaults.features.language, 'en');
    assert.equal(settingsStoreCtx.ArkaGraphSettingsStorage.defaults.features.tutorialSeen, false);
    const mergedLang = settingsStoreCtx.ArkaGraphSettingsStorage.merge(settingsStoreCtx.ArkaGraphSettingsStorage.defaults, {
        features: { language: 'id', tutorialSeen: true, categoryLayout: 'chips' }
    });
    assert.equal(mergedLang.features.language, 'id');
    assert.equal(mergedLang.features.tutorialSeen, true);
    assert.equal(settingsStoreCtx.ArkaGraphSettingsStorage.defaults.features.categoryLayout, 'sidebar');
    assert.equal(mergedLang.features.categoryLayout, 'chips');

    const inspectorHostSrc = read('host/core/layer-inspector.jsx');
    acorn.parse(inspectorHostSrc, { ecmaVersion: 3, allowReturnOutsideFunction: true });
    assert.equal(/\/\/|\/\*/.test(inspectorHostSrc), false, 'layer-inspector.jsx must have zero inline comments');
    assert.ok(inspectorHostSrc.includes('function arkaGraphInspectSelectedLayer('));
    assert.ok(inspectorHostSrc.includes('function arkaGraphInspectAction('));

    const tutCtx = vm.createContext({
        window: {},
        AG: { currentSettings: { features: { language: 'en', tutorialSeen: false } }, setStatus() {} },
        document: { getElementById() { return null; }, querySelectorAll() { return []; }, querySelector() { return null; } },
        setTimeout: setTimeout
    });
    tutCtx.window = tutCtx;
    tutCtx.window.AG = tutCtx.AG;
    vm.runInContext(read('src/features/tutorial.js'), tutCtx);
    assert.equal(tutCtx.ArkaGraphTutorial.I18N.en.steps.length, tutCtx.ArkaGraphTutorial.I18N.id.steps.length);
    assert.equal(tutCtx.ArkaGraphTutorial.getLang(), 'en');
    tutCtx.ArkaGraphTutorial.setLang('id');
    assert.equal(tutCtx.ArkaGraphTutorial.getLang(), 'id');
    tutCtx.ArkaGraphTutorial.close('skip');
    assert.equal(tutCtx.AG.currentSettings.features.tutorialSeen, true);

    assert.ok(htmlSrc.includes('id="btn-open-tutorial"'));
    assert.ok(htmlSrc.includes('id="settings-lang-mode"'));
    assert.ok(htmlSrc.includes('id="setting-tutorial-mode"'));
    assert.ok(htmlSrc.includes('id="tutorial-coach-layer"'));
    assert.ok(htmlSrc.includes('id="tutorial-spotlight"'));
    assert.ok(htmlSrc.includes('id="tutorial-arrow"'));
    assert.ok(htmlSrc.includes('features/i18n.js'));
    assert.ok(htmlSrc.includes('features/tutorial.js'));
    assert.ok(htmlSrc.includes('features/inspector.js'));
    assert.ok(htmlSrc.includes('id="btn-open-inspector"'));
    assert.ok(htmlSrc.includes('id="inspector-dialog-backdrop"'));
    assert.ok(htmlSrc.includes('id="settings-category-layout"'));
    const tpCtx = vm.createContext({
        window: {},
        AG: { state: { activeView: 'graph', activeTextSubView: 'animation' } },
        document: { hidden: true },
        performance: { now: function () { return 0; } },
        requestAnimationFrame: function () { return 1; },
        cancelAnimationFrame: function () {}
    });
    tpCtx.window = tpCtx;
    tpCtx.window.AG = tpCtx.AG;
    vm.runInContext(read('src/text/text-preview.js'), tpCtx);
    let rawHtml = '';
    const dummyBox = {
        className: '',
        style: {},
        children: [],
        classList: { contains: function () { return false; } },
        set innerHTML(v) {
            rawHtml = v;
            const matches = String(v).match(/<span>/g) || [];
            dummyBox.children = matches.map(function () { return { style: {} }; });
        },
        get innerHTML() { return rawHtml; }
    };
    tpCtx.ArkaGraphTextPreview.start(dummyBox, { id: 'whisperLineRise', duration: 0.85, animMode: 'in', advanced: { basedOn: 4 }, animator: { position: [0, 34, 0], opacity: 0 } });
    assert.ok(dummyBox.className.includes('ag-pv-line'));
    assert.ok(dummyBox.innerHTML.includes('ARKA STUDIO') && dummyBox.innerHTML.includes('PRO EDITION'));
    tpCtx.ArkaGraphTextPreview.start(dummyBox, { id: 'appleFocusPull', duration: 0.85, animMode: 'in', advanced: { basedOn: 3 }, animator: { scale: [106, 106, 100], opacity: 0 } });
    assert.ok(dummyBox.className.includes('ag-pv-word'));
    assert.ok(dummyBox.innerHTML.includes('MAKE') && dummyBox.innerHTML.includes('MOVE'));
    checks += 13;

    const i18nCtx = vm.createContext({
        window: {},
        AG: { currentSettings: { features: { language: 'en' } } },
        document: {
            getElementById() { return null; },
            querySelector() { return null; },
            querySelectorAll() { return []; },
            createTextNode(t) { return { nodeType: 3, nodeValue: t }; }
        }
    });
    i18nCtx.window = i18nCtx;
    i18nCtx.window.AG = i18nCtx.AG;
    vm.runInContext(read('src/features/i18n.js'), i18nCtx);
    assert.equal(i18nCtx.AG.i18n.t('graph.applyCurve'), 'Apply Curve');
    i18nCtx.AG.currentSettings.features.language = 'id';
    assert.equal(i18nCtx.AG.i18n.t('graph.applyCurve'), 'Terapkan Kurva');
    assert.equal(i18nCtx.AG.i18n.t('vault.savePrecomp'), '+ Simpan Precomp');
    assert.equal(i18nCtx.AG.i18n.t('status.ready'), 'Siap');
    assert.ok(i18nCtx.AG.i18n.t('settings.guideSearchPlaceholder').length > 0);
    assert.ok(i18nCtx.AG.i18n.t('settings.guideEmpty').length > 0);
    assert.ok(i18nCtx.AG.i18n.t('settings.globalSearchPlaceholder').length > 0);
    assert.ok(i18nCtx.AG.i18n.t('settings.globalSearchEmpty').length > 0);
    assert.ok(htmlSrc.includes('id="settings-global-search"'));
    assert.ok(htmlSrc.includes('id="settings-global-search-count"'));
    assert.ok(htmlSrc.includes('id="settings-global-search-clear"'));
    assert.ok(htmlSrc.includes('id="settings-search-results"'));
    assert.ok(htmlSrc.includes('id="settings-guide-search"'));
    assert.ok(htmlSrc.includes('id="settings-guide-count"'));
    assert.ok(htmlSrc.includes('id="settings-guide-clear"'));
    assert.ok(tutCtx.ArkaGraphTutorial.I18N.en.steps.length >= 19);
    const stepIds = tutCtx.ArkaGraphTutorial.I18N.en.steps.map(function (s) { return s.id; });
    ['textEffect', 'textLayout', 'textSplit', 'shakeCustom', 'studio', 'vault', 'inspector'].forEach(function (reqId) {
        assert.ok(stepIds.indexOf(reqId) !== -1, 'Tutorial must cover step ' + reqId);
    });
    const inspStepEn = tutCtx.ArkaGraphTutorial.I18N.en.steps.find(function (s) { return s.id === 'inspector'; });
    const inspStepId = tutCtx.ArkaGraphTutorial.I18N.id.steps.find(function (s) { return s.id === 'inspector'; });
    assert.equal(inspStepEn.openInspector, true);
    assert.equal(inspStepId.openInspector, true);
    assert.equal(inspStepEn.target, '#inspector-dialog');
    tutCtx.ArkaGraphTutorial.I18N.en.steps.forEach(function (step, idx) {
        assert.ok(typeof step.target === 'string' && step.target.length > 0, 'Tutorial step requires target selector');
        assert.ok(Array.isArray(step.keywords) && step.keywords.length > 0, 'Tutorial EN step requires keywords');
        const idStep = tutCtx.ArkaGraphTutorial.I18N.id.steps[idx];
        assert.ok(idStep && Array.isArray(idStep.keywords) && idStep.keywords.length > 0, 'Tutorial ID step requires keywords');
    });
    let demoOpened = false;
    const fakeBackdrop = { classList: { remove() { demoOpened = true; }, add() {}, contains() { return !demoOpened; } } };
    const fakeBody = {
        children: [],
        innerHTML: '',
        appendChild() { this.children.push({}); }
    };
    const inspCtx = vm.createContext({
        window: {},
        AG: { setStatus() {}, hostMethods: { inspectLayer: 'arkaGraphInspectSelectedLayer', inspectAction: 'arkaGraphInspectAction' } },
        document: {
            getElementById(id) {
                if (id === 'inspector-dialog-backdrop') return fakeBackdrop;
                if (id === 'inspector-body') return fakeBody;
                return null;
            },
            querySelector() { return null; },
            querySelectorAll() { return []; },
            createElement() {
                return {
                    className: '',
                    textContent: '',
                    title: '',
                    value: '',
                    classList: { add() {}, remove() {}, contains() { return true; } },
                    appendChild() {},
                    addEventListener() {},
                    focus() {},
                    select() {},
                    set innerHTML(v) {}
                };
            }
        }
    });
    inspCtx.window = inspCtx;
    inspCtx.window.AG = inspCtx.AG;
    vm.runInContext(read('src/features/inspector.js'), inspCtx);
    inspCtx.AG.inspector.open({ tutorialDemo: true });
    assert.equal(demoOpened, true);
    assert.ok(fakeBody.children.length >= 4, 'Inspector tutorialDemo must populate preview stack');
    checks += 28;

    return checks;
};

if (require.main === module) {
    console.log('PASS: ' + module.exports() + ' vault checks');
}
