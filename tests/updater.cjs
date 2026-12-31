const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const assert = require('assert/strict');

const root = path.resolve(__dirname, '..');
const read = function (rel) { return fs.readFileSync(path.join(root, rel), 'utf8'); };

module.exports = function runUpdaterTests() {
    let checks = 0;

    const ctx = vm.createContext({
        console: console,
        require: require,
        SystemPath: { EXTENSION: 'EXTENSION' }
    });
    ctx.window = ctx;
    ctx.globalThis = ctx;
    vm.runInContext(read('src/features/updater.js'), ctx);

    const updater = ctx.AG && ctx.AG.updater;
    assert.ok(updater, 'AG.updater should be registered');

    assert.equal(updater.compareSemver('3.1.0', '3.0.0'), 1);
    assert.equal(updater.compareSemver('v3.0.1', '3.0.0'), 1);
    assert.equal(updater.compareSemver('3.0.0', 'v3.0.0'), 0);
    assert.equal(updater.compareSemver('2.9.9', '3.0.0'), -1);
    assert.equal(updater.compareSemver('3.10.0', '3.2.0'), 1);

    const picked = updater.pickLatestRelease([
        { tag_name: 'sfx-v4.0.0', body: 'SFX pack', assets: [{ name: 'sfx.zip', browser_download_url: 'https://example.com/sfx.zip' }] },
        { tag_name: 'v3.5.0', draft: true, assets: [{ name: 'draft.zip', browser_download_url: 'https://example.com/draft.zip' }] },
        { tag_name: 'v3.0.0', body: 'v3.0.0', assets: [{ name: 'ArkaGraph_Pro_v3.0.0.zip', browser_download_url: 'https://example.com/v300.zip' }] },
        { tag_name: 'v3.2.0', body: 'New tools', assets: [{ name: 'ArkaGraph_Pro_v3.2.0.zip', size: 7000000, browser_download_url: 'https://example.com/v320.zip' }] }
    ]);
    assert.ok(picked && picked.version === '3.2.0', 'Should pick highest non-draft app release and skip sfx-* tags');
    assert.equal(picked.zipUrl, 'https://example.com/v320.zip');

    const history = updater.getReleaseHistory([
        { tag_name: 'sfx-v4.0.0', assets: [{ name: 'sfx.zip', browser_download_url: 'https://example.com/sfx.zip' }] },
        { tag_name: 'v3.0.0', body: 'Initial', assets: [{ name: 'v300.zip', browser_download_url: 'https://example.com/v300.zip' }] },
        { tag_name: 'v3.2.0', body: 'Latest', assets: [{ name: 'v320.zip', browser_download_url: 'https://example.com/v320.zip' }] },
        { tag_name: 'v3.1.0', body: 'Mid', assets: [{ name: 'v310.zip', browser_download_url: 'https://example.com/v310.zip' }] }
    ]);
    assert.equal(history.length, 3);
    assert.equal(history.map(function (r) { return r.version; }).join(','), '3.2.0,3.1.0,3.0.0');

    const bugTxt = updater.buildBugReportText('Keyframe bake bug on v3.2.0');
    assert.ok(bugTxt.includes('ArkaGraph Pro Bug Report') && bugTxt.includes('Keyframe bake bug on v3.2.0'));

    const cleanNote = updater.formatReleaseNotePreview("## What's New in v4.0.2 - **Icon Tabs** & `UAC`!");
    assert.equal(cleanNote, "What's New in v4.0.2 · Icon Tabs & UAC!");
    assert.equal(updater.getStartupAction('4.1.0', { tutorialSeen: false, lastSeenVersion: '' }, false), 'tour');
    assert.equal(updater.getStartupAction('4.1.0', { tutorialSeen: false, lastSeenVersion: '4.1.0' }, false), 'tour');
    assert.equal(updater.getStartupAction('4.1.0', { tutorialSeen: true, lastSeenVersion: '' }, false), 'whats_new');
    assert.equal(updater.getStartupAction('4.1.0', { tutorialSeen: true, lastSeenVersion: '4.0.6' }, false), 'whats_new');
    assert.equal(updater.getStartupAction('4.1.0', { tutorialSeen: true, lastSeenVersion: '4.1.0' }, false), 'none');
    assert.equal(updater.getStartupAction('4.1.0', { tutorialSeen: true, lastSeenVersion: '4.0.6', lastSeenVersionDev: '4.1.0' }, false), 'whats_new', 'Dev version tracking must not suppress production Whats New');
    assert.equal(updater.getStartupAction('4.1.0', { tutorialSeen: true, lastSeenVersion: '4.0.6', lastSeenVersionDev: '4.1.0' }, true), 'none');
    const wnId = updater.getWhatsNewData('4.1.0', 'id');
    assert.equal(wnId.version, '4.1.0');
    assert.ok(wnId.items.length >= 3);
    assert.ok(updater.getWhatsNewData('3.0.0', 'en').items.length >= 1);
    assert.ok(fs.existsSync(path.join(root, 'src', 'assets', 'media', 'ArkaGraph-Loader.webm')), 'ArkaGraph-Loader.webm should live in src/assets/media/');
    checks += 12;

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'arkagraph-upd-test-'));
    try {
        const userExtDir = path.join(tmpDir, 'user-ext');
        fs.mkdirSync(userExtDir, { recursive: true });
        fs.writeFileSync(path.join(userExtDir, 'package.json'), JSON.stringify({ version: '3.0.5' }));
        assert.equal(updater.getLocalVersion(null, userExtDir), '3.0.5');

        const userEnv = updater.inspectEnvironment(null, userExtDir);
        assert.equal(userEnv.hasNode, true);
        assert.equal(userEnv.isDevRepo, false);
        assert.equal(userEnv.canWriteExt, true);

        const devExtDir = path.join(tmpDir, 'dev-ext');
        fs.mkdirSync(path.join(devExtDir, '.git'), { recursive: true });
        const devEnv = updater.inspectEnvironment(null, devExtDir);
        assert.equal(devEnv.isDevRepo, true);
        assert.equal(devEnv.canWriteExt, false, 'Dev repo with .git must block self-overwrite');
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }

    const html = read('src/index.html');
    assert.ok(html.includes('id="btn-header-update"'));
    assert.ok(html.includes('id="btn-open-versions"'));
    assert.ok(html.includes('id="btn-check-updates"'));
    assert.ok(html.includes('id="btn-install-update"'));
    assert.ok(html.includes('id="btn-settings-report-bug"'));
    assert.ok(html.includes('src="features/updater.js"'));
    assert.equal(JSON.parse(read('update-manifest.json')).version, JSON.parse(read('package.json')).version, 'update-manifest.json matches package.json version');

    checks += 21;
    return checks;
};
