const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const assert = require('assert/strict');

const root = path.resolve(__dirname, '..');
const read = function (rel) { return fs.readFileSync(path.join(root, rel), 'utf8'); };

module.exports = function runSfxTests() {
    let checks = 0;

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'arkagraph-sfx-test-'));
    try {
        const localFolder = path.join(tmpDir, 'LocalSFX');
        const cacheDir = path.join(tmpDir, '_sfx_cache');
        fs.mkdirSync(localFolder);
        fs.mkdirSync(path.join(localFolder, 'Whoosh'));
        fs.mkdirSync(path.join(localFolder, 'Impacts', 'Deep'), { recursive: true });
        fs.writeFileSync(path.join(localFolder, 'hit.wav'), 'RIFF');
        fs.writeFileSync(path.join(localFolder, 'Whoosh', 'swoosh.mp3'), 'ID3');
        fs.writeFileSync(path.join(localFolder, 'Impacts', 'Deep', 'boom.aiff'), 'FORM');
        fs.writeFileSync(path.join(localFolder, 'skip.ogg'), 'OggS');
        fs.writeFileSync(path.join(localFolder, 'readme.txt'), 'ignore');

        const storeMem = {};
        const storeCtx = vm.createContext({
            console: console,
            require: require,
            SystemPath: { USER_DATA: 'USER_DATA' },
            ArkaGraphVaultConfig: {
                resolveRootPath: function () { return tmpDir; }
            },
            ArkaGraphStorageHelper: {
                load: function () { return storeMem; },
                save: function (obj) { Object.assign(storeMem, obj); },
                read: function (keys, def) { return storeMem.sfx || def; },
                write: function (keys, val) { storeMem.sfx = val; }
            }
        });
        storeCtx.window = storeCtx;
        storeCtx.globalThis = storeCtx;
        vm.runInContext(read('src/sfx/store.js'), storeCtx);

        const store = storeCtx.ArkaGraphSfxStore;
        assert.equal(store.isSupportedAudioExt('test.wav'), true);
        assert.equal(store.isSupportedAudioExt('.MP3'), true);
        assert.equal(store.isSupportedAudioExt('clip.aif'), true);
        assert.equal(store.isSupportedAudioExt('clip.aiff'), true);
        assert.equal(store.isSupportedAudioExt('clip.m4a'), true);
        assert.equal(store.isSupportedAudioExt('clip.ogg'), false);
        assert.equal(store.isSupportedAudioExt('clip.flac'), false);

        const scanned = store.scanLocalSfx(localFolder);
        assert.equal(scanned.length, 3, 'Should scan wav/mp3/aiff and skip ogg/txt');
        const cats = {};
        scanned.forEach(function (it) { cats[it.category] = (cats[it.category] || 0) + 1; });
        assert.equal(cats.General, 1);
        assert.equal(cats.Whoosh, 1);
        assert.equal(cats.Deep, 1);
        assert.equal(store.formatCategoryName('01_Air_Swipes'), 'Air Swipes');
        assert.ok(store.SFX_PACK_CONFIG && store.SFX_PACK_CONFIG.downloadUrl.indexOf('https://') === 0);
        assert.equal(typeof store.getStarterPackDir, 'function');
        assert.ok(store.getDefaultPackInstallDir().indexOf('4Rrka-Motion-Supply') !== -1);
        assert.ok(store.getPacksRootDir().endsWith('SFX'));
        assert.ok(read('sfx-packs.json').includes('4Rrka-Motion-Supply.zip') && read('sfx-packs.json').includes('4Rrka-Matter-in-Motion-Vol02.zip') && read('sfx-packs.json').includes('4Rrka-Vol03-Camera-Works.zip') && read('sfx-packs.json').includes('4Rrka-Motion-Keys-Vol04.zip'));
        assert.ok(read('src/sfx/render.js').includes('Install Full Pack'));
        assert.ok(read('src/sfx/render.js').includes('sfx-btn-reset-dir') && read('src/sfx/render.js').includes('sfx-btn-remove-folder'));
        assert.ok(read('src/sfx/render.js').includes('buildLocalFolderTree') && read('src/ui/confirm-modal.js').includes('confirmModal'));
        assert.ok(read('src/sfx/api.js').includes('downloadAndExtractPack') && read('src/sfx/api.js').includes('fetchPackCatalog'));

        const deepItem = scanned.find(function (it) { return it.name === 'boom'; });
        assert.ok(deepItem && deepItem.folderPath === 'Impacts/Deep' && deepItem.folderParts.length === 2);

        const packsRoot = store.getPacksRootDir();
        const vol1Dir = path.join(packsRoot, '4Rrka-Vol1', '01_Air_Swipes');
        const vol2Dir = path.join(packsRoot, '4Rrka-Vol2', '4Rrka-Vol2-Rework', '01_Type_Press');
        fs.mkdirSync(vol1Dir, { recursive: true });
        fs.mkdirSync(vol2Dir, { recursive: true });
        fs.writeFileSync(path.join(vol1Dir, 'air1.wav'), 'RIFF');
        fs.writeFileSync(path.join(vol2Dir, 'press1.wav'), 'RIFF');
        const multiVol = store.scanLocalSfx(packsRoot);
        assert.equal(multiVol.length, 2);
        assert.equal(multiVol[0].folderPath, '4Rrka-Vol1/01_Air_Swipes');
        assert.equal(multiVol[1].folderPath, '4Rrka-Vol2/01_Type_Press');

        assert.equal(store.isInsidePacksRoot(path.join(packsRoot, '4Rrka-Vol1')), true);
        assert.equal(store.isInsidePacksRoot(localFolder), false);
        assert.equal(store.removeSfxFolder(localFolder), false, 'Must refuse deleting external custom folder');
        assert.equal(store.removeSfxFolder(path.join(packsRoot, '4Rrka-Vol1')), true);
        assert.equal(fs.existsSync(path.join(packsRoot, '4Rrka-Vol1')), false);
        assert.equal(store.listInstalledPackDirs().length, 1);
        assert.equal(store.removeAllPacksFromRoot(), 1);
        assert.equal(store.listInstalledPackDirs().length, 0);

        const prefsReset = store.savePrefs({ localFolder: '', directoryCleared: true });
        assert.equal(prefsReset.directoryCleared, true);

        const afterAdd1 = store.addLocalFolder(localFolder);
        assert.equal(afterAdd1.localFolders.length, 1);
        const afterAddDup = store.addLocalFolder(localFolder);
        assert.equal(afterAddDup.localFolders.length, 1);
        const afterAddPacksRoot = store.addLocalFolder(packsRoot);
        assert.equal(afterAddPacksRoot.localFolders.length, 1, 'packsRoot stays under ArkaSFX, not duplicated in localFolders');
        const afterRemove1 = store.removeLocalFolder(localFolder);
        assert.equal(afterRemove1.localFolders.length, 0);
        assert.ok(read('src/sfx/render.js').includes('sfx-group-scope') && read('src/sfx/render.js').includes('ArkaSFX') && read('src/sfx/render.js').includes('openPackPickerModal'));

        assert.equal(store.getCacheDir(), cacheDir);
        store.saveCacheMetaEntry(cacheDir, {
            id: 'ov:123',
            name: 'Laser Zap',
            category: 'CC0',
            ext: 'mp3',
            sizeBytes: 12000,
            durationMs: 900,
            durationLabel: '0.9s',
            previewUrl: 'https://cdn.example.com/laser-zap-123.mp3',
            filePath: path.join(cacheDir, 'laser-zap-123.mp3'),
            source: 'online',
            creator: 'CC0Author'
        });
        fs.writeFileSync(path.join(cacheDir, 'laser-zap-123.mp3'), 'ID3');
        const cached = store.scanCachedSfx();
        assert.equal(cached.length, 1);
        assert.equal(cached[0].id, 'ov:123');
        assert.equal(cached[0].source, 'online');
        assert.equal(cached[0].previewUrl, 'https://cdn.example.com/laser-zap-123.mp3');

        const afterFav = store.toggleFavorite(scanned[0]);
        assert.equal(afterFav.favorites.length, 1);
        const afterRecent = store.recordRecent(scanned[0]);
        assert.equal(afterRecent.recent[0].id, scanned[0].id);
        checks += 14;

        const apiCtx = vm.createContext({
            console: console,
            require: require
        });
        apiCtx.window = apiCtx;
        apiCtx.globalThis = apiCtx;
        vm.runInContext(read('src/sfx/api.js'), apiCtx);

        const api = apiCtx.ArkaGraphSfxApi;
        assert.equal(api.formatDurationMs(1400), '1.4s');
        assert.equal(api.formatDurationMs(64000), '1:04');
        assert.equal(api.formatDurationMs(0), '');
        assert.ok(read('src/sfx/api.js').includes('page_size=20'), 'Openverse anonymous endpoint requires page_size <= 20');

        const normalized = api.normalizeOpenverseResults({
            results: [
                { id: '1', title: 'Whoosh Hit', url: 'https://cdn.example.com/a.mp3', filetype: 'mp3', duration: 1500, filesize: 32000 },
                { id: '2', title: 'Ogg Skip', url: 'https://cdn.example.com/b.ogg', filetype: 'ogg', duration: 1200 },
                { id: '3', title: 'Flac Skip', url: 'https://cdn.example.com/c.flac', filetype: 'flac', duration: 1200 },
                { id: '4', title: 'Wav Click', url: 'https://cdn.example.com/d.wav?dl=1', duration: 400 }
            ]
        }, 'Whoosh');
        assert.equal(normalized.length, 2, 'Should keep mp3/wav and exclude ogg/flac');
        assert.equal(normalized[0].id, 'ov:1');
        assert.equal(normalized[0].durationLabel, '1.5s');
        assert.equal(normalized[1].id, 'ov:4');
        assert.equal(normalized[1].ext, 'wav');

        const szNormalized = api.normalizeSoundzaSamples({
            sounds: [
                {
                    id: 'sz1',
                    title: 'Laser Glitch',
                    description: 'Sci-fi glitch hit',
                    tags: ['glitch', 'sfx'],
                    duration: 1.25,
                    size_bytes: 24000,
                    preview_files: [{ link: 'https://media.soundza.com/a.mp3' }]
                }
            ]
        }, 'glitch', 'Glitch');
        assert.equal(szNormalized.length, 1);
        assert.equal(szNormalized[0].id, 'sz:sz1');
        assert.equal(szNormalized[0].durationLabel, '1.3s');
        checks += 11;

        function FolderItem(name) {
            this.name = name;
            this.parentFolder = null;
            this._children = [];
            const self = this;
            Object.defineProperty(this, 'numItems', {
                get: function () { return self._children.length; }
            });
            this.item = function (idx) { return self._children[idx - 1]; };
        }
        function FootageItem(fsName, name) {
            this.file = { fsName: fsName };
            this.name = name || path.basename(fsName);
            this._parentFolder = null;
            Object.defineProperty(this, 'parentFolder', {
                get: function () { return this._parentFolder; },
                set: function (f) {
                    this._parentFolder = f;
                    if (f && f._children && f._children.indexOf(this) === -1) f._children.push(this);
                }
            });
        }
        function CompItem(name, time, markerTimes) {
            const self = this;
            this.name = name;
            this.time = time;
            this.selectedLayers = [];
            this.addedLayers = [];
            this.layers = {
                add: function (item) {
                    const layer = {
                        source: item,
                        startTime: 0,
                        movedAfter: null,
                        moveAfter: function (other) { this.movedAfter = other; }
                    };
                    self.addedLayers.push(layer);
                    return layer;
                }
            };
            const times = markerTimes || [];
            this.markerProperty = {
                numKeys: times.length,
                selectedKeys: [],
                keyTime: function (idx) { return times[idx - 1]; }
            };
        }
        function ImportOptions(file) {
            this.file = file;
        }
        function FileMock(p) {
            this.fsName = p;
            this.exists = fs.existsSync(p);
        }

        const sampleWav = path.join(localFolder, 'hit.wav').replace(/\\/g, '/');
        const rootFolder = new FolderItem('Root');
        const projectItems = [];
        let importCalls = 0;
        let consolidateCalls = 0;

        const hostCtx = vm.createContext({
            JSON: JSON,
            FolderItem: FolderItem,
            FootageItem: FootageItem,
            CompItem: CompItem,
            ImportOptions: ImportOptions,
            ImportAsType: { FOOTAGE: 1, PROJECT: 2 },
            File: FileMock,
            app: {
                beginUndoGroup: function () {},
                endUndoGroup: function () {},
                project: {
                    rootFolder: rootFolder,
                    activeItem: new CompItem('Main', 2.5, [1.0, 2.5, 4.0]),
                    consolidateFootage: function () {
                        consolidateCalls++;
                        return 1;
                    },
                    importFile: function (io) {
                        importCalls++;
                        const f = new FootageItem(io.file.fsName);
                        projectItems.push(f);
                        return f;
                    },
                    item: function (idx) { return projectItems[idx - 1]; },
                    items: {
                        addFolder: function (name) {
                            const bin = new FolderItem(name);
                            Object.defineProperty(bin, 'parentFolder', {
                                get: function () { return this._pf || null; },
                                set: function (p) {
                                    this._pf = p;
                                    if (p && p._children && p._children.indexOf(this) === -1) p._children.push(this);
                                }
                            });
                            projectItems.push(bin);
                            return bin;
                        }
                    }
                }
            }
        });
        Object.defineProperty(hostCtx.app.project, 'numItems', {
            get: function () { return projectItems.length; }
        });
        vm.runInContext(read('host/sfx/import.jsx'), hostCtx);

        const resCti = JSON.parse(hostCtx.arkaSfxImportAudio(JSON.stringify({
            filePath: sampleWav,
            displayName: 'hit',
            dropMode: 'cti',
            consolidateFootage: true
        })));
        assert.equal(resCti.ok, true);
        assert.equal(resCti.count, 1);
        assert.equal(hostCtx.app.project.activeItem.addedLayers[0].startTime, 2.5);
        assert.equal(importCalls, 1);
        assert.equal(consolidateCalls, 1);

        const resMarkers = JSON.parse(hostCtx.arkaSfxImportAudio(JSON.stringify({
            filePath: sampleWav,
            displayName: 'hit',
            dropMode: 'markers',
            consolidateFootage: false
        })));
        assert.equal(resMarkers.ok, true);
        assert.equal(resMarkers.count, 3);
        assert.equal(importCalls, 1, 'Should reuse existing FootageItem');
        assert.deepEqual(
            hostCtx.app.project.activeItem.addedLayers.slice(1).map(function (l) { return l.startTime; }),
            [1.0, 2.5, 4.0]
        );

        const resProj = JSON.parse(hostCtx.arkaSfxImportAudio(JSON.stringify({
            filePath: sampleWav,
            displayName: 'hit',
            dropMode: 'project',
            consolidateFootage: false
        })));
        assert.equal(resProj.ok, true);
        assert.equal(resProj.count, 0);

        hostCtx.app.project.activeItem = new CompItem('NoMarkers', 0, []);
        const resNoMarkers = JSON.parse(hostCtx.arkaSfxImportAudio(JSON.stringify({
            filePath: sampleWav,
            displayName: 'hit',
            dropMode: 'markers',
            consolidateFootage: false
        })));
        assert.equal(resNoMarkers.ok, false);
        checks += 12;
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }

    const htmlSrc = read('src/index.html');
    ['data-vault-hub="sfx"', 'id="vault-pane-sfx"', 'sfx/store.js', 'sfx/api.js', 'sfx/player.js', 'sfx/render.js', 'sfx/index.js'].forEach(function (needle) {
        assert.ok(htmlSrc.includes(needle), 'src/index.html missing ' + needle);
    });
    const hostIndexSrc = read('host/index.jsx');
    assert.ok(hostIndexSrc.includes('sfx/import.jsx'));
    const cssSrc = read('src/styles.css');
    const sfxCss = cssSrc.slice(cssSrc.indexOf('.sfx-shell'));
    assert.ok(sfxCss.length > 200, 'src/styles.css missing SFX styles');
    assert.equal(/backdrop-filter\s*:/i.test(sfxCss), false, 'SFX CSS must not use backdrop-filter');
    const storeCtx = vm.createContext({ JSON: JSON, Array: Array, Object: Object, String: String, Number: Number, Boolean: Boolean });
    storeCtx.window = storeCtx;
    storeCtx.globalThis = storeCtx;
    vm.runInContext(read('src/sfx/store.js'), storeCtx);
    const detected = storeCtx.ArkaGraphSfxStore.detectNewPacks([
        { id: 'vol1', installed: true },
        { id: 'vol2', installed: false },
        { id: 'vol5', installed: false }
    ], ['vol2']);
    assert.deepEqual(detected.map(function (p) { return p.id; }), ['vol5'], 'detectNewPacks should flag only unseen uninstalled packs');
    checks += 11;

    return checks;
};
