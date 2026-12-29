const fs = require('node:fs');
const path = require('node:path');
const https = require('node:https');

const PRIMARY_BASE = 'https://cdn.jsdelivr.net/npm/@iconify-json/lucide@latest';
const FALLBACK_BASE = 'https://unpkg.com/@iconify-json/lucide@latest';
const OUTPUT_PATH = path.resolve(__dirname, '..', 'src', 'assets', 'icons', 'lucide.json');
const MAX_BYTES = Math.floor(1.2 * 1024 * 1024);

function fetchJson(url, redirectsLeft) {
    const remaining = typeof redirectsLeft === 'number' ? redirectsLeft : 5;
    return new Promise(function (resolve, reject) {
        const req = https.get(url, {
            headers: {
                'User-Agent': 'ArkaGraph-IconSync/1.0',
                'Accept': 'application/json'
            }
        }, function (res) {
            const status = res.statusCode || 0;
            if ((status === 301 || status === 302 || status === 307 || status === 308) && res.headers.location && remaining > 0) {
                const nextUrl = new URL(res.headers.location, url).toString();
                res.resume();
                fetchJson(nextUrl, remaining - 1).then(resolve, reject);
                return;
            }
            if (status < 200 || status >= 300) {
                res.resume();
                reject(new Error('HTTP ' + status + ' fetching ' + url));
                return;
            }
            const chunks = [];
            res.on('data', function (c) { chunks.push(c); });
            res.on('end', function () {
                try {
                    const text = Buffer.concat(chunks).toString('utf8');
                    resolve(JSON.parse(text));
                } catch (err) {
                    reject(err);
                }
            });
        });
        req.setTimeout(15000, function () {
            req.destroy(new Error('Request timeout fetching ' + url));
        });
        req.on('error', reject);
    });
}

async function fetchWithFallback(fileName) {
    try {
        return await fetchJson(PRIMARY_BASE + '/' + fileName);
    } catch (primaryErr) {
        return await fetchJson(FALLBACK_BASE + '/' + fileName);
    }
}

function buildCompactCategories(rawMeta, iconNamesSet) {
    const out = {};
    if (!rawMeta || !rawMeta.categories || typeof rawMeta.categories !== 'object') {
        return out;
    }
    const catKeys = Object.keys(rawMeta.categories);
    for (let i = 0; i < catKeys.length; i++) {
        const cat = catKeys[i];
        const list = rawMeta.categories[cat];
        if (!Array.isArray(list)) continue;
        const kept = [];
        for (let j = 0; j < list.length; j++) {
            if (iconNamesSet[list[j]]) kept.push(list[j]);
        }
        if (kept.length > 0) {
            out[cat] = kept;
        }
    }
    return out;
}

function buildCompactAliases(rawIcons, iconNamesSet) {
    const out = {};
    if (!rawIcons || !rawIcons.aliases || typeof rawIcons.aliases !== 'object') {
        return out;
    }
    const keys = Object.keys(rawIcons.aliases);
    for (let i = 0; i < keys.length; i++) {
        const aliasName = keys[i];
        const entry = rawIcons.aliases[aliasName];
        if (entry && typeof entry.parent === 'string' && iconNamesSet[entry.parent]) {
            out[aliasName] = entry.parent;
        }
    }
    return out;
}

async function main() {
    const data = await fetchWithFallback('icons.json');
    if (!data || data.prefix !== 'lucide' || !data.icons || typeof data.icons !== 'object') {
        throw new Error('Invalid Iconify Lucide payload');
    }

    const keys = Object.keys(data.icons);
    if (keys.length <= 1000) {
        throw new Error('Unexpectedly small icon count: ' + keys.length);
    }

    const defaultWidth = Number(data.width) > 0 ? Number(data.width) : 24;
    const defaultHeight = Number(data.height) > 0 ? Number(data.height) : 24;
    const compactIcons = {};
    const iconNamesSet = {};

    for (let i = 0; i < keys.length; i++) {
        const name = keys[i];
        const item = data.icons[name];
        if (!item || typeof item.body !== 'string' || !item.body) continue;
        const rec = { body: item.body };
        if (typeof item.width === 'number' && item.width > 0 && item.width !== defaultWidth) {
            rec.width = item.width;
        }
        if (typeof item.height === 'number' && item.height > 0 && item.height !== defaultHeight) {
            rec.height = item.height;
        }
        compactIcons[name] = rec;
        iconNamesSet[name] = true;
    }

    let metadata = null;
    try {
        metadata = await fetchWithFallback('metadata.json');
    } catch (eMeta) {
        metadata = null;
    }

    const output = {
        prefix: 'lucide',
        width: defaultWidth,
        height: defaultHeight,
        icons: compactIcons
    };

    const categories = buildCompactCategories(metadata, iconNamesSet);
    if (Object.keys(categories).length > 0) {
        output.categories = categories;
    }

    const aliases = buildCompactAliases(data, iconNamesSet);
    if (Object.keys(aliases).length > 0) {
        output.aliases = aliases;
    }

    let jsonText = JSON.stringify(output);
    if (Buffer.byteLength(jsonText, 'utf8') >= MAX_BYTES && output.aliases) {
        delete output.aliases;
        jsonText = JSON.stringify(output);
    }
    if (Buffer.byteLength(jsonText, 'utf8') >= MAX_BYTES && output.categories) {
        delete output.categories;
        jsonText = JSON.stringify(output);
    }

    fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
    fs.writeFileSync(OUTPUT_PATH, jsonText, 'utf8');

    const byteSize = fs.statSync(OUTPUT_PATH).size;
    const kb = (byteSize / 1024).toFixed(1);
    const totalCount = Object.keys(compactIcons).length;
    console.log('Synced Lucide icons: ' + totalCount + ' icons (' + kb + ' KB) -> ' + OUTPUT_PATH);
}

main().catch(function (err) {
    console.error(err && err.stack ? err.stack : String(err));
    process.exit(1);
});
