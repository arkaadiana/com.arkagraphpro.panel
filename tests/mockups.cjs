const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const acorn = require('acorn');

module.exports = function runMockupTests() {
    let checks = 0;
    const root = path.resolve(__dirname, '..');
    const read = file => fs.readFileSync(path.join(root, file), 'utf8');

    const mockupsRoot = path.join(root, 'src', 'assets', 'mockups');
    assert.equal(fs.existsSync(mockupsRoot), true, 'src/assets/mockups directory must exist');
    checks++;

    const expectedFiles = {
        'pro-phone': ['meta.json', 'preview.png', 'pro-phone.glb'],
        'ultrabook-14': ['meta.json', 'preview.png', 'ultrabook-14-base.glb', 'ultrabook-14-lid.glb'],
        'studio-display': ['meta.json', 'preview.png', 'studio-display.glb'],
        'retro-crt-tv': ['meta.json', 'preview.png', 'retro-crt-tv.glb']
    };

    Object.keys(expectedFiles).forEach(function (devId) {
        const devDir = path.join(mockupsRoot, devId);
        assert.equal(fs.existsSync(devDir), true, devId + ' mockup directory must exist');
        const actual = fs.readdirSync(devDir).sort();
        const expected = expectedFiles[devId].slice().sort();
        assert.deepEqual(actual, expected, devId + ' must contain only filtered runtime files');
        actual.forEach(function (fileName) {
            assert.equal(/\.(log|blend)$/i.test(fileName), false, fileName + ' must not be bundled');
            assert.equal(/^viewport_/i.test(fileName), false, fileName + ' must not be bundled');
        });
        checks += 3;
    });

    const rootEntries = fs.readdirSync(mockupsRoot).sort();
    assert.deepEqual(rootEntries, Object.keys(expectedFiles).sort(), 'mockups root must contain only the 4 device directories');
    checks++;

    const ctx = vm.createContext({
        require: require,
        console: console,
        process: process,
        Math: Math
    });
    ctx.window = ctx;
    ctx.globalThis = ctx;
    vm.runInContext(read('src/mockups/manifest.js'), ctx);
    vm.runInContext(read('src/mockups/rig-builder.js'), ctx);
    vm.runInContext(read('src/mockups/index.js'), ctx);

    const manifests = ctx.AG.mockups.listDevices(mockupsRoot);
    assert.equal(manifests.length, 4, 'manifest loader discovers all 4 bundled devices');
    checks++;

    const phone = ctx.AG.mockups.getDeviceManifest('pro-phone', mockupsRoot);
    assert.equal(phone.originMode, 'screen-center');
    assert.equal(phone.hasHinge, false);
    assert.equal(phone.parts.main.file, 'pro-phone.glb');
    assert.equal(phone.parts.main.exists, true);
    assert.deepEqual(Array.from(phone.screenCenterMeters), [0, 0, 0]);
    assert.equal(phone.screenTiltDegX, 0);
    checks += 6;

    const studio = ctx.AG.mockups.getDeviceManifest('studio-display', mockupsRoot);
    assert.equal(studio.originMode, 'bottom-center');
    assert.ok(studio.originConvention.indexOf('Bottom-center') !== -1);
    assert.equal(studio.parts.main.exists, true);
    assert.deepEqual(Array.from(studio.screenCenterMeters), [0, -0.0123, 0.296611]);
    checks += 4;

    const crt = ctx.AG.mockups.getDeviceManifest('retro-crt-tv', mockupsRoot);
    assert.equal(crt.originMode, 'bottom-center');
    assert.ok(crt.originConvention.indexOf('Bottom-center') !== -1);
    assert.equal(crt.parts.main.exists, true);
    assert.deepEqual(Array.from(crt.screenCenterMeters), [-0.031, -0.1503, 0.16068]);
    checks += 4;

    const laptop = ctx.AG.mockups.getDeviceManifest('ultrabook-14', mockupsRoot);
    assert.equal(laptop.isMultiPart, true);
    assert.equal(laptop.parts.base.file, 'ultrabook-14-base.glb');
    assert.equal(laptop.parts.lid.file, 'ultrabook-14-lid.glb');
    assert.equal(laptop.parts.base.exists, true);
    assert.equal(laptop.parts.lid.exists, true);
    assert.equal(laptop.hasHinge, true);
    assert.equal(laptop.defaultOpenAngleDeg, 105);
    assert.equal(laptop.screenTiltDegX, 105);
    assert.ok(Math.abs(laptop.hingePivotMeters[1] - 0.106) < 1e-5);
    assert.ok(Math.abs(laptop.hingePivotMeters[2] - 0.0151) < 1e-5);
    checks += 10;

    const computedDefaultCenter = ctx.ArkaGraphMockupRig.computeScreenCenterBlenderMeters(laptop, 105);
    for (let i = 0; i < 3; i++) {
        assert.ok(
            Math.abs(computedDefaultCenter[i] - laptop.screenCenterMeters[i]) < 1e-5,
            'ultrabook-14 screenCenterMeters matches forward kinematics at 105 deg'
        );
    }
    checks += 3;

    const laptopRig = ctx.AG.mockups.buildRigSpec('ultrabook-14', { compWidth: 1920, compHeight: 1080 }, mockupsRoot);
    assert.equal(laptopRig.parts.length, 2);
    assert.equal(laptopRig.parts[0].parentRole, 'root');
    assert.equal(laptopRig.parts[1].parentRole, 'hinge');
    assert.equal(laptopRig.rootNullName, 'Ultrabook 14 - Rig Control');
    assert.equal(laptopRig.parts[0].layerName, 'Ultrabook 14 - Base (3D)');
    assert.equal(laptopRig.parts[1].layerName, 'Ultrabook 14 - Lid (3D)');
    assert.ok(laptopRig.hinge !== null);
    assert.equal(laptopRig.hinge.nullName, 'Ultrabook 14 - Lid Hinge');
    assert.equal(laptopRig.hinge.xRotationDeg, -15);
    assert.equal(laptopRig.screen.parentRole, 'hinge');
    assert.equal(laptopRig.screen.layerName, 'Ultrabook 14 - Screen');
    assert.equal(laptopRig.screen.widthPx, 2560);
    assert.equal(laptopRig.screen.heightPx, 1600);
    assert.ok(laptopRig.modelScalePct > 350 && laptopRig.modelScalePct < 450, 'ultrabook-14 modelScalePct calibrated for AE 524 px/m');
    checks += 14;

    const laptopClosedRig = ctx.AG.mockups.buildRigSpec('ultrabook-14', { openAngleDeg: 0 }, mockupsRoot);
    assert.equal(laptopClosedRig.hinge.xRotationDeg, 90);
    checks++;

    const phoneRig = ctx.AG.mockups.buildRigSpec('pro-phone', { compWidth: 1920, compHeight: 1080 }, mockupsRoot);
    assert.equal(phoneRig.parts.length, 1);
    assert.equal(phoneRig.hinge, null);
    assert.equal(phoneRig.rootNullName, 'Pro Phone - Rig Control');
    assert.equal(phoneRig.parts[0].layerName, 'Pro Phone - Body (3D)');
    assert.ok(phoneRig.parts[0].localPositionPx[2] < -15, 'pro-phone compensates AE +bboxCenter.z shift forward toward -Z');
    assert.equal(phoneRig.screen.layerName, 'Pro Phone - Screen');
    assert.equal(phoneRig.screen.parentRole, 'root');
    assert.ok(phoneRig.screen.localPositionPx[2] < -19 && phoneRig.screen.localPositionPx[2] > -22, 'pro-phone screen z aligns ~-20px flush inside bezel');
    assert.ok(phoneRig.screen.cornerRadiusCompPx >= 175 && phoneRig.screen.cornerRadiusCompPx <= 190, 'pro-phone screen corner radius computed in comp pixels');
    assert.ok(phoneRig.modelScalePct > 800 && phoneRig.modelScalePct < 900, 'pro-phone modelScalePct calibrated for AE 515 px/m');
    assert.equal(phoneRig.addStudioLight, true);
    assert.equal(phoneRig.lighting.adaptiveGlare, true);
    assert.equal(phoneRig.lighting.glareOpacity, 35);
    checks += 13;

    const studioRig = ctx.AG.mockups.buildRigSpec('studio-display', { compWidth: 1920, compHeight: 1080, glareOpacity: 60, addStudioLight: false, adaptiveGlare: false, preset: 'custom', selectedFitMode: 'contain' }, mockupsRoot);
    assert.ok(studioRig.parts[0].localPositionPx[1] > 240, 'studio-display sits centered at Rig Control');
    assert.equal(studioRig.rootOffsetY, 0, 'non-hinged centered mockups spawn dead-center in comp');
    assert.ok(Math.abs(studioRig.screen.localPositionPx[1] - (-61.64)) < 5, 'studio-display screen centers inside monitor bezel relative to bboxCenter');
    assert.equal(laptopRig.parts[1].localPositionPx[0], 0, 'ultrabook-14 lid X aligns at Lid Hinge origin');
    assert.equal(laptopRig.parts[1].localPositionPx[1], 0, 'ultrabook-14 lid Y locks bottom hinge flush with Lid Hinge Null');
    assert.equal(laptopRig.parts[1].localPositionPx[2], 0, 'ultrabook-14 lid Z aligns at Lid Hinge origin');
    assert.ok(laptopRig.hinge.pivotPositionOffsetPx[1] < 0 && laptopRig.hinge.pivotPositionOffsetPx[1] > -20, 'ultrabook-14 Lid Hinge aligns with Base hinge spine');
    assert.equal(studioRig.preset, 'custom');
    assert.equal(studioRig.features.useSelectedLayer, true);
    assert.equal(studioRig.features.selectedFitMode, 'contain');
    assert.equal(studioRig.addStudioLight, false);
    assert.equal(studioRig.lighting.adaptiveGlare, false);
    assert.equal(studioRig.lighting.glareOpacity, 60);
    checks += 11;

    const filesToCheck = [
        'src/mockups/manifest.js',
        'src/mockups/rig-builder.js',
        'src/mockups/render.js',
        'src/mockups/index.js',
        'host/mockups/create.jsx'
    ];
    filesToCheck.forEach(function (file) {
        const src = read(file);
        const foundComments = [];
        acorn.parse(src, {
            ecmaVersion: file.endsWith('.jsx') ? 3 : 2018,
            allowReturnOutsideFunction: file.endsWith('.jsx'),
            onComment: foundComments
        });
        assert.equal(foundComments.length, 0, file + ' must have zero inline comments');
        checks += 2;
    });

    const hostIndex = read('host/index.jsx');
    const bridge = read('src/host/bridge.js');
    const cfg = read('src/app/config.js');
    const html = read('src/index.html');
    const vaultCfg = read('src/vault/config.js');
    const vaultIdx = read('src/vault/index.js');
    assert.equal(hostIndex.indexOf('mockups/create.jsx') !== -1, true, 'host/index.jsx registers mockups/create.jsx');
    assert.equal(bridge.indexOf('arkaMockupsCreateRig') !== -1, true, 'bridge maps arkaMockupsCreateRig');
    assert.equal(cfg.indexOf('createMockupRig') !== -1, true, 'config exposes createMockupRig');
    assert.equal(html.indexOf('mockups/manifest.js') !== -1, true, 'index.html loads mockups/manifest.js');
    assert.equal(html.indexOf('mockups/rig-builder.js') !== -1, true, 'index.html loads mockups/rig-builder.js');
    assert.equal(html.indexOf('mockups/render.js') !== -1, true, 'index.html loads mockups/render.js');
    assert.equal(html.indexOf('mockups/index.js') !== -1, true, 'index.html loads mockups/index.js');
    assert.equal(html.indexOf('data-vault-hub="mockups"') !== -1, true, 'index.html exposes Mockups tab in Vault Asset Hub');
    assert.equal(html.indexOf('id="vault-pane-mockups"') !== -1, true, 'index.html includes #vault-pane-mockups');
    assert.equal(vaultCfg.indexOf("'mockups'") !== -1, true, 'vault/config.js persists mockups lastHub');
    assert.equal(vaultIdx.indexOf("'mockups'") !== -1, true, 'vault/index.js routes mockups hub');
    checks += 11;

    const renderSrc = read('src/mockups/render.js');
    const hostCreateSrc = read('host/mockups/create.jsx');
    assert.equal(renderSrc.indexOf('mockups-btn-create-rig') !== -1, true, 'render.js creates Create Rig button');
    assert.equal(renderSrc.indexOf('mockups-hinge-slider') !== -1, true, 'render.js creates hinge angle slider');
    assert.equal(renderSrc.indexOf('mockups-preset-seg') !== -1, true, 'render.js creates Lite/Full/Custom preset switcher');
    assert.equal(renderSrc.indexOf('mockups-feat-adaptive') !== -1, true, 'render.js creates adaptive glare feature checkbox');
    assert.equal(renderSrc.indexOf('mockups-toggle-selected') !== -1, true, 'render.js creates Selected -> Screen checkbox');
    assert.equal(renderSrc.indexOf('mockups-fit-seg') !== -1, true, 'render.js creates Fill/Fit/Scale fit mode selector');
    assert.equal(renderSrc.indexOf('mockups-ratio-badge') !== -1, true, 'render.js creates aspect ratio badge');
    assert.equal(renderSrc.indexOf('preview.png') !== -1, true, 'render.js displays preview.png');
    assert.equal(hostCreateSrc.indexOf('Adaptive Glare') !== -1, true, 'create.jsx adds Adaptive Glare expression control');
    assert.equal(hostCreateSrc.indexOf('function normDeg(') !== -1, true, 'create.jsx normalizes 360-deg wrapped angles safely');
    assert.equal(hostCreateSrc.indexOf('arkaMockupsInsertSelectedLayers') !== -1, true, 'create.jsx supports Selected -> Screen auto-fit');
    assert.equal(hostCreateSrc.indexOf('var hp = try') === -1, true, 'create.jsx has zero invalid try-in-expression syntax');
    assert.equal(hostCreateSrc.indexOf('keyLight.parent = rootNull') === -1, true, 'create.jsx keeps Key Specular Light unparented in studio space');
    assert.equal(hostCreateSrc.indexOf('screenLayer.transform.orientation.setValue([0, 0, 0])') !== -1, true, 'create.jsx resets screenLayer orientation after parenting to hinge');
    assert.equal(hostCreateSrc.indexOf('modelLayer.transform.orientation.setValue([0, 0, 0])') !== -1, true, 'create.jsx resets modelLayer orientation after parenting to hinge');
    checks += 15;

    const ratioCtx = vm.createContext({ Math: Math });
    ratioCtx.window = ratioCtx;
    ratioCtx.globalThis = ratioCtx;
    vm.runInContext(renderSrc, ratioCtx);
    assert.equal(ratioCtx.ArkaGraphMockupRender.formatAspectRatio(1440, 3120), '9:19.5');
    assert.equal(ratioCtx.ArkaGraphMockupRender.formatAspectRatio(2560, 1600), '16:10');
    assert.equal(ratioCtx.ArkaGraphMockupRender.formatAspectRatio(5120, 2880), '16:9');
    assert.equal(ratioCtx.ArkaGraphMockupRender.formatAspectRatio(1280, 960), '4:3');
    checks += 4;

    return checks;
};
