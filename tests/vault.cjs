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

    return checks;
};

if (require.main === module) {
    console.log('PASS: ' + module.exports() + ' vault checks');
}
