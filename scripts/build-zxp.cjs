const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const readline = require('readline');

const rootDir = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const version = String(pkg.version || '4.0.0').replace(/^v/i, '').trim();
const tag = 'v' + version;
const zxpName = 'ArkaGraph_Pro_' + tag + '.zxp';
const args = process.argv.slice(2);
const stageOnly = args.indexOf('--stage-only') !== -1 || args.indexOf('--dry-run') !== -1;
const skipBuild = args.indexOf('--skip-build') !== -1;

function loadEnvFile(filePath) {
    if (!fs.existsSync(filePath)) return;
    const raw = fs.readFileSync(filePath, 'utf8');
    const lines = raw.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line || line.charAt(0) === '#') continue;
        const eqIdx = line.indexOf('=');
        if (eqIdx <= 0) continue;
        const key = line.slice(0, eqIdx).trim();
        let val = line.slice(eqIdx + 1).trim();
        if ((val.charAt(0) === '"' && val.charAt(val.length - 1) === '"') ||
            (val.charAt(0) === "'" && val.charAt(val.length - 1) === "'")) {
            val = val.slice(1, -1);
        }
        if (key && (process.env[key] === undefined || process.env[key] === '')) {
            process.env[key] = val;
        }
    }
}

loadEnvFile(path.join(rootDir, '.env.local'));
loadEnvFile(path.join(rootDir, '.env'));

function ensureDir(dir) {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function copySafe(stageDir, srcRel, destRel) {
    const src = path.join(rootDir, srcRel);
    const dest = path.join(stageDir, destRel || srcRel);
    if (!fs.existsSync(src)) return;
    fs.cpSync(src, dest, { recursive: true });
}

function patchManifest(csxsPath) {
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
    fs.writeFileSync(csxsPath, xml, 'utf8');
}

function findExecutable(candidates) {
    for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        if (!c) continue;
        if (fs.existsSync(c)) return c;
    }
    return '';
}

function findSignCmd() {
    const ext = process.platform === 'win32' ? 'ZXPSignCmd.exe' : 'ZXPSignCmd';
    const appData = process.env.APPDATA || '';
    const localCandidates = [
        process.env.ZXP_SIGN_CMD || '',
        path.join(rootDir, '..', ext),
        appData ? path.join(appData, 'Adobe', 'CEP', 'extensions', ext) : '',
        path.join(rootDir, ext)
    ];
    const hit = findExecutable(localCandidates);
    if (hit) return hit;
    const whichCmd = process.platform === 'win32' ? 'where' : 'which';
    const res = cp.spawnSync(whichCmd, [ext], { encoding: 'utf8' });
    if (res.status === 0 && res.stdout) {
        const first = String(res.stdout).split(/\r?\n/)[0].trim();
        if (first && fs.existsSync(first)) return first;
    }
    return '';
}

function findCert() {
    const appData = process.env.APPDATA || '';
    return findExecutable([
        process.env.ZXP_CERT || '',
        path.join(rootDir, '..', 'arkacert.p12'),
        appData ? path.join(appData, 'Adobe', 'CEP', 'extensions', 'arkacert.p12') : '',
        path.join(rootDir, 'arkacert.p12')
    ]);
}

function promptPassword(promptText) {
    return new Promise(function (resolve) {
        if (!process.stdin.isTTY) {
            resolve('');
            return;
        }
        const rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout,
            terminal: true
        });
        rl._writeToOutput = function (str) {
            if (str.indexOf(promptText) !== -1 || str === '\r\n' || str === '\n') {
                rl.output.write(str);
            }
        };
        rl.question(promptText, function (answer) {
            rl.output.write('\n');
            rl.close();
            resolve(String(answer || '').trim());
        });
    });
}

function verifyStaging(stageDir) {
    const required = [
        path.join('dist', 'index.html'),
        path.join('dist', 'bundle.js'),
        path.join('dist', 'styles.css'),
        path.join('host', 'index.jsx'),
        path.join('CSXS', 'manifest.xml'),
        'package.json',
        'sfx-packs.json',
        'update-manifest.json'
    ];
    const missing = required.filter(function (rel) {
        return !fs.existsSync(path.join(stageDir, rel));
    });
    if (missing.length) {
        throw new Error('Missing required staging files: ' + missing.join(', '));
    }
    const manifestText = fs.readFileSync(path.join(stageDir, 'CSXS', 'manifest.xml'), 'utf8');
    if (manifestText.indexOf('ExtensionBundleId="com.arkagraph.panel"') === -1) {
        throw new Error('Patched manifest.xml ExtensionBundleId is not production com.arkagraph.panel');
    }
    if (manifestText.indexOf('.dev"') !== -1 || manifestText.indexOf('ArkaGraph Dev') !== -1) {
        throw new Error('Patched manifest.xml still contains dev ID or dev menu title');
    }
    if (manifestText.indexOf('<MainPath>./dist/index.html</MainPath>') === -1) {
        throw new Error('Patched manifest.xml is not pointing to ./dist/index.html');
    }
    if (manifestText.indexOf('<Menu>ArkaGraph</Menu>') === -1) {
        throw new Error('Patched manifest.xml is not using production menu title ArkaGraph');
    }
    if (manifestText.indexOf('ExtensionBundleVersion="' + version + '"') === -1) {
        throw new Error('Patched manifest.xml version does not match ' + version);
    }
    if (fs.existsSync(path.join(stageDir, 'src'))) {
        throw new Error('Staging directory must not include src/');
    }
    if (fs.existsSync(path.join(stageDir, '.env')) || fs.existsSync(path.join(stageDir, '.env.local'))) {
        throw new Error('Staging directory must not include .env files');
    }
    if (fs.existsSync(path.join(stageDir, 'arkacert.p12'))) {
        throw new Error('Staging directory must not include signing certificate');
    }
}

function getDirStats(dir) {
    let count = 0;
    let bytes = 0;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (let i = 0; i < entries.length; i++) {
        const full = path.join(dir, entries[i].name);
        if (entries[i].isDirectory()) {
            const sub = getDirStats(full);
            count += sub.count;
            bytes += sub.bytes;
        } else {
            count++;
            bytes += fs.statSync(full).size;
        }
    }
    return { count: count, bytes: bytes };
}

async function main() {
    if (!skipBuild) {
        const buildRes = cp.spawnSync(process.execPath, [path.join(rootDir, 'build.js')], { stdio: 'inherit' });
        if (buildRes.status !== 0) {
            process.exit(buildRes.status || 1);
        }
    }

    const zxpDir = path.join(rootDir, 'zxp');
    const stageDir = path.join(zxpDir, 'stage_' + Date.now());
    const outZxp = path.join(zxpDir, zxpName);

    try {
        ensureDir(zxpDir);
        ensureDir(stageDir);

        copySafe(stageDir, 'dist');
        copySafe(stageDir, 'host');
        copySafe(stageDir, 'CSXS');
        copySafe(stageDir, 'package.json');
        copySafe(stageDir, 'sfx-packs.json');
        copySafe(stageDir, 'update-manifest.json');

        patchManifest(path.join(stageDir, 'CSXS', 'manifest.xml'));
        verifyStaging(stageDir);

        const stats = getDirStats(stageDir);
        console.log('Staging verified: ' + stats.count + ' files (' + (stats.bytes / (1024 * 1024)).toFixed(2) + ' MB)');

        if (stageOnly) {
            console.log('Dry-run complete. Target ZXP: ' + outZxp);
            return;
        }

        const signCmd = findSignCmd();
        if (!signCmd) {
            throw new Error('ZXPSignCmd not found. Set ZXP_SIGN_CMD or place ZXPSignCmd.exe beside the repo.');
        }
        const certPath = findCert();
        if (!certPath) {
            throw new Error('Signing certificate (.p12) not found. Set ZXP_CERT or place arkacert.p12 beside the repo.');
        }

        let certPass = process.env.ZXP_CERT_PASS || '';
        if (!certPass) {
            certPass = await promptPassword('Certificate password for ' + path.basename(certPath) + ': ');
        }
        if (!certPass) {
            throw new Error('Certificate password is required. Set ZXP_CERT_PASS env var or run interactively.');
        }

        if (fs.existsSync(outZxp)) fs.unlinkSync(outZxp);

        const signRes = cp.spawnSync(
            signCmd,
            ['-sign', stageDir, outZxp, certPath, certPass],
            { stdio: 'inherit' }
        );
        if (signRes.status !== 0) {
            throw new Error('ZXPSignCmd -sign failed with exit code ' + signRes.status);
        }

        const verifyRes = cp.spawnSync(signCmd, ['-verify', outZxp], { stdio: 'inherit' });
        if (verifyRes.status !== 0) {
            throw new Error('ZXPSignCmd -verify failed with exit code ' + verifyRes.status);
        }

        const outMb = (fs.statSync(outZxp).size / (1024 * 1024)).toFixed(2);
        console.log('ZXP ready to distribute: ' + outZxp + ' (' + outMb + ' MB)');
    } finally {
        try {
            if (fs.existsSync(stageDir)) fs.rmSync(stageDir, { recursive: true, force: true });
        } catch (eClean) {}
    }
}

main().catch(function (err) {
    console.error('ZXP build failed: ' + (err && err.message ? err.message : String(err)));
    process.exit(1);
});
