const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const acorn = require('acorn');

module.exports = async function runIconsTests() {
    let checks = 0;
    const root = path.resolve(__dirname, '..');
    const read = file => fs.readFileSync(path.join(root, file), 'utf8');

    const pkg = JSON.parse(read('package.json'));
    assert.equal(pkg.scripts['sync:icons'], 'node scripts/sync-icons.cjs');

    const lucidePath = path.join(root, 'src', 'assets', 'icons', 'lucide.json');
    assert.ok(fs.existsSync(lucidePath), 'src/assets/icons/lucide.json must exist');
    const lucideStat = fs.statSync(lucidePath);
    assert.ok(lucideStat.size < 1.2 * 1024 * 1024, 'lucide.json must stay under 1.2 MB');
    const lucideData = JSON.parse(fs.readFileSync(lucidePath, 'utf8'));
    assert.equal(lucideData.prefix, 'lucide');
    assert.ok(Object.keys(lucideData.icons).length > 1000);
    checks += 4;

    const parserCtx = vm.createContext({ AG: {} });
    parserCtx.window = parserCtx;
    parserCtx.globalThis = parserCtx;
    vm.runInContext(read('src/icons/svg-parser.js'), parserCtx);
    const parser = parserCtx.ArkaGraphSvgParser;

    const centered = JSON.parse(JSON.stringify(parser.parseIconToAE({
        width: 24,
        height: 24,
        body: '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M0 0L24 24M12 12H18V18"/></g>'
    }, 240)));
    assert.equal(centered.paths.length, 2);
    assert.deepEqual(centered.paths[0].vertices, [[-120, -120], [120, 120]]);
    assert.equal(centered.paths[0].mode, 'stroke');
    assert.equal(centered.paths[0].lineCap, 'round');
    assert.equal(centered.paths[0].lineJoin, 'round');
    assert.deepEqual(centered.paths[1].vertices, [[0, 0], [60, 0], [60, 60]]);
    assert.equal(centered.paths[1].closed, false);

    const quad = JSON.parse(JSON.stringify(parser.parseIconToAE({
        width: 24,
        height: 24,
        body: '<path d="M0 12 Q12 0 24 12 T48 12"/>'
    }, 24)));
    assert.equal(quad.paths.length, 1);
    assert.equal(quad.paths[0].mode, 'fill');
    assert.equal(quad.paths[0].vertices.length, 3);
    assert.deepEqual(quad.paths[0].outTangents[0], [8, -8]);
    assert.deepEqual(quad.paths[0].inTangents[1], [-8, -8]);
    assert.deepEqual(quad.paths[0].outTangents[1], [8, 8]);
    assert.deepEqual(quad.paths[0].inTangents[2], [-8, 8]);

    const compactArc = parser.parseIconToAE({
        width: 24,
        height: 24,
        body: '<g fill="none" stroke="currentColor"><path d="M12 2A10 10 0 0122 12A10 10 0 0012 22Z"/></g>'
    }, 24);
    assert.equal(compactArc.paths.length, 1);
    assert.equal(compactArc.paths[0].closed, true);
    assert.ok(compactArc.paths[0].vertices.length >= 2);
    assert.ok(compactArc.paths[0].outTangents.some(function (t) { return Math.hypot(t[0], t[1]) > 1; }));

    const shapes = parser.parseIconToAE({
        width: 24,
        height: 24,
        body: '<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="6" ry="3"/><rect x="2" y="2" width="20" height="20" rx="4"/><rect x="4" y="4" width="16" height="16"/><line x1="2" y1="2" x2="22" y2="22"/><polyline points="2 4 12 14 22 4"/><polygon points="12 2 22 22 2 22"/>'
    }, 24);
    assert.equal(shapes.paths.length, 7);
    assert.equal(shapes.paths[0].vertices.length, 4);
    assert.equal(shapes.paths[0].closed, true);
    assert.equal(shapes.paths[2].vertices.length, 8);
    assert.equal(shapes.paths[3].vertices.length, 4);
    assert.equal(shapes.paths[4].closed, false);
    assert.equal(shapes.paths[5].closed, false);
    assert.equal(shapes.paths[6].closed, true);

    const transformed = JSON.parse(JSON.stringify(parser.parseIconToAE({
        width: 24,
        height: 24,
        body: '<g transform="translate(2, 4)"><rect x="10" y="8" width="4" height="4"/></g>'
    }, 24)));
    assert.deepEqual(transformed.paths[0].vertices[0], [0, 0]);

    assert.equal(parser.detectIconStyle('<g fill="none" stroke="currentColor"><path d="M0 0L10 10"/></g>'), 'stroke');
    assert.equal(parser.detectIconStyle('<path d="M0 0H10V10Z"/>'), 'fill');
    assert.equal(parser.detectIconStyle('<path fill="currentColor" stroke="currentColor" d="M0 0H10"/>'), 'mixed');

    ['arrow-right', 'heart', 'camera', 'sparkles', 'house'].forEach(function (name) {
        if (lucideData.icons[name]) {
            const parsedReal = parser.parseIconToAE(lucideData.icons[name], 256);
            assert.ok(parsedReal.paths.length > 0, 'Lucide icon ' + name + ' must produce paths');
        }
    });
    checks += 20;

    const hostIconSrc = read('host/icons/create.jsx');
    acorn.parse(hostIconSrc, { ecmaVersion: 3, allowReturnOutsideFunction: true });
    assert.equal(/\/\/|\/\*/.test(hostIconSrc), false, 'host/icons/create.jsx must have zero inline comments');

    let undoOpen = 0;
    const createdProps = [];
    function MockShape() {
        this.vertices = [];
        this.inTangents = [];
        this.outTangents = [];
        this.closed = false;
    }
    function makeMockProp(name) {
        const children = [];
        let storedVal = null;
        return {
            name: name,
            children: children,
            addProperty(matchName) {
                const p = makeMockProp(matchName);
                children.push(p);
                createdProps.push(matchName);
                return p;
            },
            property(key) {
                const existing = children.find(function (c) { return c.name === key; });
                if (existing) return existing;
                const p = makeMockProp(key);
                children.push(p);
                return p;
            },
            setValue(v) { storedVal = v; },
            getValue() { return storedVal; }
        };
    }
    function CompItem() {}
    const activeComp = new CompItem();
    activeComp.width = 1920;
    activeComp.height = 1080;
    activeComp.time = 2.5;
    activeComp.selectedLayers = [];
    const createdLayers = [];
    activeComp.layers = {
        addShape() {
            const layer = makeMockProp('ShapeLayer');
            layer.startTime = 0;
            layer.moveBefore = function () {};
            createdLayers.push(layer);
            return layer;
        }
    };
    const hostCtx = vm.createContext({
        CompItem: CompItem,
        Shape: MockShape,
        app: {
            project: { activeItem: activeComp },
            beginUndoGroup() { undoOpen++; },
            endUndoGroup() { undoOpen--; }
        }
    });
    vm.runInContext(read('host/core/json.jsx') + '\n' + hostIconSrc, hostCtx);
    const strokeRes = JSON.parse(hostCtx.arkaIconsCreateShapeLayer(JSON.stringify({
        name: 'arrow-right',
        size: 256,
        colorHex: '#FF0080',
        strokeWidth: 6,
        addTrimPaths: true,
        insertAtCti: true,
        paths: centered.paths
    })));
    assert.equal(strokeRes.ok, true);
    assert.equal(strokeRes.layerName, 'Icon - arrow-right');
    assert.equal(strokeRes.pathCount, 2);
    assert.equal(undoOpen, 0);
    assert.equal(createdLayers[0].startTime, 2.5);
    assert.ok(createdProps.indexOf('ADBE Vector Graphic - Stroke') !== -1);
    assert.ok(createdProps.indexOf('ADBE Vector Filter - Trim') !== -1);
    assert.equal(createdProps.indexOf('ADBE Vector Graphic - Fill'), -1);

    createdProps.length = 0;
    const fillRes = JSON.parse(hostCtx.arkaIconsCreateShapeLayer(JSON.stringify({
        name: 'solid-star',
        size: 256,
        colorHex: '#FFFFFF',
        strokeWidth: 4,
        addTrimPaths: true,
        insertAtCti: false,
        paths: quad.paths
    })));
    assert.equal(fillRes.ok, true);
    assert.ok(createdProps.indexOf('ADBE Vector Graphic - Fill') !== -1);
    assert.equal(createdProps.indexOf('ADBE Vector Filter - Trim'), -1);
    checks += 12;

    const tmpUserData = fs.mkdtempSync(path.join(os.tmpdir(), 'arkaicons-test-'));
    try {
        let persistedIconsPrefs = {};
        const storeCtx = vm.createContext({
            require: require,
            console: console,
            Date: Date,
            CSInterface: function () {
                return {
                    getSystemPath(key) {
                        return key === 'userData' ? tmpUserData : root;
                    }
                };
            },
            SystemPath: { EXTENSION: 'extension', USER_DATA: 'userData' },
            ArkaGraphStorageHelper: {
                read(k, fallback) { return Object.keys(persistedIconsPrefs).length ? persistedIconsPrefs : fallback; },
                write(k, val) { persistedIconsPrefs = val; return true; }
            },
            setTimeout: setTimeout,
            clearTimeout: clearTimeout
        });
        storeCtx.window = storeCtx;
        storeCtx.globalThis = storeCtx;
        vm.runInContext(read('src/icons/store.js'), storeCtx);

        const loadedList = await storeCtx.ArkaGraphIconStore.loadOfflinePack();
        assert.ok(loadedList.length > 1000, 'Lazy offline Lucide loader must return >1000 icons');
        const arrowIcons = loadedList.filter(function (ic) { return ic.categories.indexOf('Arrows') !== -1; });
        const mediaIcons = loadedList.filter(function (ic) { return ic.categories.indexOf('Media') !== -1; });
        assert.ok(arrowIcons.length > 20, 'Offline Lucide pack must categorize Arrows icons');
        assert.ok(mediaIcons.length > 10, 'Offline Lucide pack must categorize Media icons');
        assert.ok(storeCtx.ArkaGraphIconStore.OFFLINE_CATEGORIES.length >= 6);

        const firstIcon = loadedList[0];
        const afterFav = storeCtx.ArkaGraphIconStore.toggleFavorite(firstIcon);
        assert.equal(afterFav.favorites.length, 1);
        assert.equal(afterFav.favorites[0].id, firstIcon.id);

        const afterRecent = storeCtx.ArkaGraphIconStore.recordRecent(firstIcon);
        assert.equal(afterRecent.recent[0].id, firstIcon.id);

        let fetchCalls = 0;
        const apiCtx = vm.createContext({
            console: console,
            AbortController: typeof AbortController !== 'undefined' ? AbortController : undefined,
            setTimeout: setTimeout,
            clearTimeout: clearTimeout,
            fetch: async function (url) {
                fetchCalls++;
                if (url.indexOf('/search?') !== -1) {
                    return {
                        ok: true,
                        json: async function () { return { icons: ['ph:fire-bold', 'lucide:flame'] }; }
                    };
                }
                if (url.indexOf('/ph.json?') !== -1) {
                    return {
                        ok: true,
                        json: async function () {
                            return {
                                width: 256,
                                height: 256,
                                icons: {
                                    'fire-bold': { body: '<path d="M128 24L200 200L56 200Z"/>' }
                                }
                            };
                        }
                    };
                }
                return { ok: false, status: 404 };
            }
        });
        apiCtx.window = apiCtx;
        apiCtx.globalThis = apiCtx;
        vm.runInContext(read('src/icons/api.js'), apiCtx);

        const onlineRes = await apiCtx.ArkaGraphIconApi.searchOnline('fire', 'all', storeCtx.ArkaGraphIconStore);
        assert.equal(onlineRes.ok, true);
        assert.equal(onlineRes.icons.length, 2);
        assert.equal(onlineRes.icons[0].id, 'ph:fire-bold');
        assert.equal(onlineRes.icons[1].id, 'lucide:flame');
        assert.equal(fetchCalls, 2);

        const cachedOnline = storeCtx.ArkaGraphIconStore.getCachedIcon('ph:fire-bold');
        assert.ok(cachedOnline && cachedOnline.body.includes('M128 24'));

        apiCtx.fetch = async function () { throw new Error('Offline'); };
        const fallbackRes = await apiCtx.ArkaGraphIconApi.searchOnline('fire', 'all', storeCtx.ArkaGraphIconStore);
        assert.equal(fallbackRes.offline, true);
        assert.equal(fallbackRes.icons.length, 2);
        checks += 12;
    } finally {
        fs.rmSync(tmpUserData, { recursive: true, force: true });
    }

    const htmlSrc = read('src/index.html');
    ['id="vault-hub-tabs"', 'data-vault-hub="precomps"', 'data-vault-hub="icons"', 'data-vault-hub="sfx"', 'id="studio-subview-vault"', 'id="vault-pane-icons"', 'id="vault-pane-sfx"', 'icons/svg-parser.js', 'icons/store.js', 'icons/api.js', 'icons/render.js', 'icons/index.js'].forEach(function (needle) {
        assert.ok(htmlSrc.includes(needle), 'src/index.html missing ' + needle);
    });
    const renderJsSrc = read('src/icons/render.js');
    assert.ok(renderJsSrc.includes('Search icons...'), 'Icons search placeholder should be Search icons...');
    assert.ok(renderJsSrc.includes('icon-style-pill'), 'Icons tile should use hover .icon-style-pill');
    assert.ok(!renderJsSrc.includes('icon-style-dot'), 'Legacy .icon-style-dot should be removed');
    const hostIndexSrc = read('host/index.jsx');
    assert.ok(hostIndexSrc.includes('icons/create.jsx'));
    checks += 20;

    return checks;
};
