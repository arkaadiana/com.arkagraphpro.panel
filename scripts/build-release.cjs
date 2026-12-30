const fs = require('fs');
const path = require('path');
const cp = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const version = String(pkg.version || '3.0.0').replace(/^v/i, '').trim();
const tag = 'v' + version;
const zipName = 'ArkaGraph_Pro_' + tag + '.zip';

const buildRes = cp.spawnSync(process.execPath, [path.join(rootDir, 'build.js')], { stdio: 'inherit' });
if (buildRes.status !== 0) {
    process.exit(buildRes.status || 1);
}

const releaseDir = path.join(rootDir, 'release');
const stageDir = path.join(releaseDir, 'stage_' + Date.now());
const outZip = path.join(releaseDir, zipName);

function ensureDir(dir) {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function copySafe(srcRel, destRel) {
    const src = path.join(rootDir, srcRel);
    const dest = path.join(stageDir, destRel || srcRel);
    if (!fs.existsSync(src)) return;
    fs.cpSync(src, dest, { recursive: true });
}

try {
    ensureDir(releaseDir);
    ensureDir(stageDir);

    copySafe('dist');
    copySafe('host');
    copySafe('CSXS');
    copySafe('package.json');
    copySafe('sfx-packs.json');

    const manifestPath = path.join(rootDir, 'update-manifest.json');
    const prevManifest = fs.existsSync(manifestPath)
        ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
        : {};
    const nextManifest = {
        version: version,
        tag: tag,
        publishedAt: new Date().toISOString().slice(0, 10),
        notes: prevManifest.notes || ('ArkaGraph Pro ' + tag),
        zipUrl: 'https://github.com/arkaadiana/com.arkagraphpro.panel/releases/download/' + tag + '/' + zipName,
        releasePageUrl: 'https://github.com/arkaadiana/com.arkagraphpro.panel/releases/tag/' + tag
    };
    fs.writeFileSync(manifestPath, JSON.stringify(nextManifest, null, 2) + '\n', 'utf8');
    fs.writeFileSync(path.join(stageDir, 'update-manifest.json'), JSON.stringify(nextManifest, null, 2) + '\n', 'utf8');

    const csxsPath = path.join(stageDir, 'CSXS', 'manifest.xml');
    if (fs.existsSync(csxsPath)) {
        let xml = fs.readFileSync(csxsPath, 'utf8');
        xml = xml
            .replace(/ExtensionBundleId="[^"]*"/, 'ExtensionBundleId="com.arkagraph.panel"')
            .replace(/ExtensionBundleName="[^"]*"/, 'ExtensionBundleName="ArkaGraph"')
            .replace(/ExtensionBundleVersion="[^"]*"/, 'ExtensionBundleVersion="' + version + '"')
            .replace(/(<Extension\s+Id=")[^"]*("\s+Version=")[^"]*(")/, '$1com.arkagraph.panel$2' + version + '$3')
            .replace(/(<Extension\s+Id=")[^"]*(">)/, '$1com.arkagraph.panel$2')
            .replace(/<!--[\s\S]*?Toggle MainPath[\s\S]*?-->\s*/i, '')
            .replace(/<MainPath>[^<]*<\/MainPath>/, '<MainPath>./dist/index.html</MainPath>')
            .replace(/<!--\s*<MainPath>\.\/dist\/index\.html<\/MainPath>\s*-->\s*/i, '')
            .replace(/<!--[\s\S]*?Toggle Menu Title[\s\S]*?-->\s*/i, '')
            .replace(/<Menu>ArkaGraph Dev<\/Menu>/, '<Menu>ArkaGraph</Menu>')
            .replace(/<!--\s*<Menu>ArkaGraph<\/Menu>\s*-->\s*/i, '');
        if (xml.indexOf('ExtensionBundleId="com.arkagraph.panel"') === -1 ||
            xml.indexOf('.dev"') !== -1 ||
            xml.indexOf('ArkaGraph Dev') !== -1 ||
            xml.indexOf('<MainPath>./dist/index.html</MainPath>') === -1 ||
            xml.indexOf('<Menu>ArkaGraph</Menu>') === -1) {
            throw new Error('Patched manifest.xml failed production validation');
        }
        fs.writeFileSync(csxsPath, xml, 'utf8');
    }

    if (fs.existsSync(outZip)) fs.unlinkSync(outZip);

    if (process.platform === 'win32') {
        const escStage = path.join(stageDir, '*').replace(/'/g, "''");
        const escZip = outZip.replace(/'/g, "''");
        const cmd = "Compress-Archive -Path '" + escStage + "' -DestinationPath '" + escZip + "' -Force";
        const zipRes = cp.spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], { stdio: 'inherit' });
        if (zipRes.status !== 0) process.exit(zipRes.status || 1);
    } else {
        const zipRes = cp.spawnSync('zip', ['-r', outZip, '.'], { cwd: stageDir, stdio: 'inherit' });
        if (zipRes.status !== 0) process.exit(zipRes.status || 1);
    }

    console.log('Release archive ready: ' + outZip);
} finally {
    try {
        if (fs.existsSync(stageDir)) fs.rmSync(stageDir, { recursive: true, force: true });
    } catch (e) {}
}
