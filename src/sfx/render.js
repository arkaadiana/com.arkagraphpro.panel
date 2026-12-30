(function (root) {
    'use strict';

    const ONLINE_QUICK_CATS = ['Whoosh', 'Impact', 'Glitch', 'Click', 'Riser', 'Transition'];

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function formatSize(bytes) {
        const b = Number(bytes);
        if (!Number.isFinite(b) || b <= 0) return '';
        if (b < 1024 * 1024) return Math.round(b / 1024) + 'KB';
        return (b / (1024 * 1024)).toFixed(1) + 'MB';
    }

    function formatRowMeta(item) {
        const parts = [];
        if (item.source === 'online') parts.push('CC0');
        if (item.ext) parts.push(item.ext.toUpperCase());
        if (item.durationLabel) parts.push(item.durationLabel);
        else {
            const sz = formatSize(item.sizeBytes);
            if (sz) parts.push(sz);
        }
        if (item.category) parts.push(item.category);
        return parts.join(' · ');
    }

    function ensureShell(container, handlers) {
        if (container.dataset.sfxMounted === '1') return;
        container.dataset.sfxMounted = '1';

        container.innerHTML =
            '<div class="sfx-shell sfx-layout">' +
                '<div class="ag-filter-bar sfx-filter-bar">' +
                    '<div class="ag-search-bar-row">' +
                        '<div class="ag-search-wrap">' +
                            '<svg class="ag-search-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>' +
                            '<input id="sfx-search-input" class="ag-search-input" type="text" placeholder="Search SFX..." autocomplete="off" />' +
                            '<div class="ag-search-meta">' +
                                '<span id="sfx-count-badge" class="ag-search-count">0</span>' +
                                '<button type="button" id="sfx-search-clear" class="ag-search-clear hidden" aria-label="Clear search">&times;</button>' +
                            '</div>' +
                        '</div>' +
                        '<div id="sfx-source-switch" class="seg-ctrl sfx-source-switch" role="group" aria-label="SFX source">' +
                            '<button type="button" class="seg-btn active" data-sfx-source="local">Local</button>' +
                            '<button type="button" class="seg-btn" data-sfx-source="online">Online</button>' +
                        '</div>' +
                    '</div>' +
                    '<div id="sfx-filter-chips" class="ag-category-chips sfx-filter-chips"></div>' +
                '</div>' +
                '<div class="sfx-controls-card">' +
                    '<div class="sfx-controls-row">' +
                        '<div id="sfx-drop-mode" class="seg-ctrl sfx-drop-seg" role="group" aria-label="Audio placement mode">' +
                            '<button type="button" class="seg-btn active" data-sfx-drop="cti" title="Drop at playhead (CTI)">CTI</button>' +
                            '<button type="button" class="seg-btn" data-sfx-drop="markers" title="Batch drop at Comp or Layer Markers">Markers</button>' +
                            '<button type="button" class="seg-btn" data-sfx-drop="project" title="Import into _ARKAVAULT_ASSETS/SFX bin only">Bin</button>' +
                        '</div>' +
                        '<div class="sfx-tools-actions">' +
                            '<button id="sfx-btn-folder" class="vault-icon-btn btn-icon sfx-mini-tool" type="button" title="Choose Local SFX Folder">' +
                                '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>' +
                            '</button>' +
                            '<button id="sfx-btn-refresh" class="vault-icon-btn btn-icon sfx-mini-tool" type="button" title="Refresh SFX Library">' +
                                '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>' +
                            '</button>' +
                            '<button id="sfx-btn-reset-dir" class="vault-icon-btn btn-icon sfx-mini-tool" type="button" title="Reset Directory (Empty View)">' +
                                '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/><path d="m9.5 11.5 5 5"/><path d="m14.5 11.5-5 5"/></svg>' +
                            '</button>' +
                            '<button id="sfx-btn-remove-folder" class="vault-icon-btn btn-icon sfx-mini-tool" type="button" title="Remove Folder / Pack from Extension">' +
                                '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>' +
                            '</button>' +
                            '<button id="sfx-btn-options" class="vault-icon-btn btn-icon sfx-mini-tool sfx-opts-toggle" type="button" title="Volume &amp; Import Options" aria-expanded="false">' +
                                '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>' +
                            '</button>' +
                        '</div>' +
                    '</div>' +
                    '<div id="sfx-group-scope" class="seg-ctrl sfx-pack-scope hidden" role="group" aria-label="SFX Category Group"></div>' +
                    '<div id="sfx-pack-scope" class="seg-ctrl sfx-pack-scope hidden" role="group" aria-label="SFX Pack Volume"></div>' +
                    '<div id="sfx-options-tray" class="sfx-controls-row sfx-controls-subrow hidden">' +
                        '<label class="vault-toggle-pill" title="Run Consolidate Footage after import">' +
                            '<input id="sfx-toggle-consolidate" type="checkbox" />' +
                            '<span>Consolidate</span>' +
                        '</label>' +
                        '<div class="sfx-vol-wrap" title="Preview volume">' +
                            '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>' +
                            '<input id="sfx-vol-slider" class="sfx-vol-slider" type="range" min="0" max="1" step="0.05" value="0.8" />' +
                        '</div>' +
                        '<div class="sfx-pack-url-row">' +
                            '<input id="sfx-pack-url-input" class="ag-search-input sfx-pack-url-input" type="text" placeholder="Full Pack ZIP URL (GitHub Release / Direct ZIP)..." autocomplete="off" />' +
                            '<button id="sfx-pack-url-install" class="btn-secondary sfx-pack-mini-btn" type="button" title="Download &amp; extract full pack ZIP">Install</button>' +
                        '</div>' +
                        '<div class="sfx-dir-tray-actions">' +
                            '<button id="sfx-tray-reset-dir" class="btn-secondary sfx-pack-mini-btn" type="button">Reset Dir</button>' +
                            '<button id="sfx-tray-remove-folder" class="btn-danger sfx-pack-mini-btn" type="button">Remove Folder</button>' +
                        '</div>' +
                    '</div>' +
                '</div>' +
                '<div id="sfx-list-wrap" class="sfx-list-wrap">' +
                    '<div id="sfx-list" class="sfx-list"></div>' +
                    '<div id="sfx-attribution" class="sfx-attribution hidden">Audio via Openverse (CC0)</div>' +
                '</div>' +
            '</div>';

        const filterBar = container.querySelector('.sfx-filter-bar');
        if (root.AG && typeof root.AG.attachCatLayoutToggle === 'function' && filterBar) {
            root.AG.attachCatLayoutToggle(filterBar);
        }

        const searchEl = document.getElementById('sfx-search-input');
        const clearEl = document.getElementById('sfx-search-clear');
        if (searchEl) {
            searchEl.addEventListener('input', function () {
                if (clearEl) clearEl.classList.toggle('hidden', !searchEl.value);
                handlers.onSearchInput(searchEl.value);
            });
        }
        if (clearEl) {
            clearEl.addEventListener('click', function () {
                if (searchEl) {
                    searchEl.value = '';
                    searchEl.focus();
                }
                clearEl.classList.add('hidden');
                handlers.onSearchInput('');
            });
        }

        document.querySelectorAll('#sfx-source-switch .seg-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                handlers.onSourceChange(btn.dataset.sfxSource);
            });
        });

        document.querySelectorAll('#sfx-drop-mode .seg-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                handlers.onDropModeChange(btn.dataset.sfxDrop);
            });
        });

        document.getElementById('sfx-toggle-consolidate').addEventListener('change', function (e) {
            handlers.onToggleConsolidate(e.target.checked);
        });

        const volSlider = document.getElementById('sfx-vol-slider');
        if (volSlider) {
            volSlider.addEventListener('input', function () {
                handlers.onVolumeChange(parseFloat(volSlider.value));
            });
        }

        const packUrlInput = document.getElementById('sfx-pack-url-input');
        if (packUrlInput) {
            packUrlInput.addEventListener('change', function () {
                handlers.onSavePackUrl(packUrlInput.value);
            });
        }
        const packUrlInstall = document.getElementById('sfx-pack-url-install');
        if (packUrlInstall) {
            packUrlInstall.addEventListener('click', function () {
                if (packUrlInput) handlers.onSavePackUrl(packUrlInput.value);
                handlers.onInstallFullPack();
            });
        }

        document.getElementById('sfx-btn-folder').addEventListener('click', function () {
            handlers.onFolderButtonClick();
        });
        document.getElementById('sfx-btn-refresh').addEventListener('click', function () {
            handlers.onRefresh();
        });
        const resetDirBtn = document.getElementById('sfx-btn-reset-dir');
        if (resetDirBtn) {
            resetDirBtn.addEventListener('click', function () {
                if (typeof handlers.onResetDirectory === 'function') handlers.onResetDirectory();
            });
        }
        const removeFolderBtn = document.getElementById('sfx-btn-remove-folder');
        if (removeFolderBtn) {
            removeFolderBtn.addEventListener('click', function () {
                if (typeof handlers.onRequestRemoveFolder === 'function') handlers.onRequestRemoveFolder();
            });
        }
        const trayResetBtn = document.getElementById('sfx-tray-reset-dir');
        if (trayResetBtn) {
            trayResetBtn.addEventListener('click', function () {
                if (typeof handlers.onResetDirectory === 'function') handlers.onResetDirectory();
            });
        }
        const trayRemoveBtn = document.getElementById('sfx-tray-remove-folder');
        if (trayRemoveBtn) {
            trayRemoveBtn.addEventListener('click', function () {
                if (typeof handlers.onRequestRemoveFolder === 'function') handlers.onRequestRemoveFolder();
            });
        }

        const sfxOptBtn = document.getElementById('sfx-btn-options');
        const sfxOptTray = document.getElementById('sfx-options-tray');
        if (sfxOptBtn && sfxOptTray) {
            sfxOptBtn.addEventListener('click', function () {
                const open = sfxOptTray.classList.toggle('hidden') === false;
                sfxOptBtn.classList.toggle('active', open);
                sfxOptBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
            });
        }
    }

    function makeCatButton(label, count, isActive, isFav, onClick, optTitle) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cat-btn' + (isFav ? ' fav-tab' : '') + (isActive ? ' active' : '');
        btn.title = optTitle || label;
        const lbl = document.createElement('span');
        lbl.className = 'cat-label';
        lbl.textContent = label;
        btn.appendChild(lbl);
        if (typeof count === 'number') {
            const badge = document.createElement('span');
            badge.className = 'cat-count';
            badge.textContent = String(count);
            btn.appendChild(badge);
        }
        btn.addEventListener('click', onClick);
        return btn;
    }

    function resolvePackLabel(folderKey, availablePacks) {
        const packs = Array.isArray(availablePacks) ? availablePacks : [];
        for (let i = 0; i < packs.length; i++) {
            if (packs[i] && packs[i].folderName === folderKey) {
                return {
                    shortLabel: packs[i].shortName || packs[i].name || folderKey,
                    fullLabel: packs[i].name || folderKey
                };
            }
        }
        const volMatch = String(folderKey || '').match(/vol[_\s-]*0*(\d+)/i);
        if (volMatch) {
            return { shortLabel: 'Vol ' + volMatch[1], fullLabel: folderKey };
        }
        const clean = String(folderKey || '').replace(/[_-]+/g, ' ').trim();
        return { shortLabel: clean || folderKey, fullLabel: folderKey };
    }

    function formatFolderLabel(rawSub) {
        const str = String(rawSub || '').trim();
        if (!str) return 'General';
        return str.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
    }

    function buildLocalFolderTree(localItems, availablePacks) {
        const packOrder = {};
        (Array.isArray(availablePacks) ? availablePacks : []).forEach(function (p, idx) {
            if (p && p.folderName) packOrder[p.folderName] = idx;
        });
        const topMap = {};
        const items = Array.isArray(localItems) ? localItems : [];
        for (let i = 0; i < items.length; i++) {
            const it = items[i];
            const group = it.sfxGroup === 'local' ? 'local' : 'arkasfx';
            const parts = Array.isArray(it.folderParts) && it.folderParts.length > 0
                ? it.folderParts
                : (it.folderPath && it.folderPath !== 'General' ? it.folderPath.split('/').filter(Boolean) : []);
            const topName = parts.length > 0 ? parts[0] : 'General';
            const nodeKey = group + ':' + topName;
            if (!topMap[nodeKey]) {
                topMap[nodeKey] = {
                    key: nodeKey,
                    rawName: topName,
                    group: group,
                    customRootPath: it.customRootPath || '',
                    count: 0,
                    children: {}
                };
            }
            topMap[nodeKey].count++;
            if (parts.length >= 2) {
                const subRel = parts.slice(1).join('/');
                const fullRel = nodeKey + '/' + subRel;
                if (!topMap[nodeKey].children[fullRel]) {
                    topMap[nodeKey].children[fullRel] = {
                        key: fullRel,
                        label: formatFolderLabel(parts[parts.length - 1]),
                        rawLabel: parts.slice(1).join(' / '),
                        subGroupKey: parts.length >= 3 ? (nodeKey + '/' + parts[1]) : '',
                        subGroupLabel: parts.length >= 3 ? formatFolderLabel(parts[1]) : '',
                        count: 0
                    };
                }
                topMap[nodeKey].children[fullRel].count++;
            }
        }
        const nodes = Object.keys(topMap).sort(function (a, b) {
            const na = topMap[a];
            const nb = topMap[b];
            if (na.group !== nb.group) return na.group === 'arkasfx' ? -1 : 1;
            if (na.rawName === 'General') return -1;
            if (nb.rawName === 'General') return 1;
            if (na.group === 'arkasfx') {
                const oa = Object.prototype.hasOwnProperty.call(packOrder, na.rawName) ? packOrder[na.rawName] : -1;
                const ob = Object.prototype.hasOwnProperty.call(packOrder, nb.rawName) ? packOrder[nb.rawName] : -1;
                if (oa !== -1 && ob !== -1) return oa - ob;
                if (oa !== -1) return -1;
                if (ob !== -1) return 1;
                const la = resolvePackLabel(na.rawName, availablePacks).shortLabel;
                const lb = resolvePackLabel(nb.rawName, availablePacks).shortLabel;
                return la.localeCompare(lb, undefined, { numeric: true });
            }
            return na.rawName.localeCompare(nb.rawName, undefined, { numeric: true });
        }).map(function (k) {
            const entry = topMap[k];
            const childList = Object.keys(entry.children).sort(function (a, b) {
                return a.localeCompare(b, undefined, { numeric: true });
            }).map(function (ck) {
                return entry.children[ck];
            });
            return {
                key: entry.key,
                rawName: entry.rawName,
                group: entry.group,
                customRootPath: entry.customRootPath,
                count: entry.count,
                children: childList
            };
        });
        return nodes;
    }

    function renderPackScopeBar(state, tree, counts, handlers) {
        const groupEl = document.getElementById('sfx-group-scope');
        const scopeEl = document.getElementById('sfx-pack-scope');
        if (!groupEl || !scopeEl) return;

        if (state.source !== 'local' || !state.localItems || state.localItems.length === 0) {
            groupEl.innerHTML = '';
            groupEl.classList.add('hidden');
            scopeEl.innerHTML = '';
            scopeEl.classList.add('hidden');
            return;
        }

        const c = counts || {};
        const arkaCount = typeof c.arkasfxCount === 'number' ? c.arkasfxCount : 0;
        const customCount = typeof c.customLocalCount === 'number' ? c.customLocalCount : 0;
        const activeGroup = state.groupScope || 'all';

        groupEl.classList.remove('hidden');
        groupEl.innerHTML = '';
        [
            { id: 'all', label: 'All (' + state.localItems.length + ')', title: 'Show ArkaSFX & Local folders' },
            { id: 'arkasfx', label: 'ArkaSFX (' + arkaCount + ')', title: 'Downloaded ArkaSFX Volumes' },
            { id: 'local', label: 'Local (' + customCount + ')', title: 'Your custom local SFX folders' }
        ].forEach(function (g) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'seg-btn' + (activeGroup === g.id ? ' active' : '');
            btn.textContent = g.label;
            btn.title = g.title;
            btn.addEventListener('click', function () {
                if (typeof handlers.onGroupScopeChange === 'function') handlers.onGroupScopeChange(g.id);
            });
            groupEl.appendChild(btn);
        });

        let subNodes = [];
        if (activeGroup === 'local') {
            subNodes = tree.filter(function (n) { return n.group === 'local'; });
        } else {
            subNodes = tree.filter(function (n) { return n.group === 'arkasfx' && n.rawName !== 'General' && n.children.length > 0; });
        }
        if (subNodes.length < 2) {
            scopeEl.innerHTML = '';
            scopeEl.classList.add('hidden');
            return;
        }

        scopeEl.classList.remove('hidden');
        scopeEl.innerHTML = '';
        const activeScope = state.packScope || 'all';

        const allSubBtn = document.createElement('button');
        allSubBtn.type = 'button';
        allSubBtn.className = 'seg-btn' + (activeScope === 'all' ? ' active' : '');
        allSubBtn.textContent = activeGroup === 'local' ? 'All Folders' : 'All Vol';
        allSubBtn.addEventListener('click', function () {
            if (typeof handlers.onPackScopeChange === 'function') handlers.onPackScopeChange('all');
        });
        scopeEl.appendChild(allSubBtn);

        subNodes.forEach(function (node) {
            const meta = node.group === 'arkasfx'
                ? resolvePackLabel(node.rawName, state.availablePacks)
                : { shortLabel: node.rawName, fullLabel: node.customRootPath || node.rawName };
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'seg-btn' + (activeScope === node.key ? ' active' : '');
            btn.textContent = meta.shortLabel + ' (' + node.count + ')';
            btn.title = meta.fullLabel;
            btn.addEventListener('click', function () {
                if (typeof handlers.onPackScopeChange === 'function') handlers.onPackScopeChange(node.key);
            });
            scopeEl.appendChild(btn);
        });
    }

    function renderFilterChips(state, counts, localCategories, handlers) {
        const chipsEl = document.getElementById('sfx-filter-chips');
        if (!chipsEl) return;
        chipsEl.innerHTML = '';

        const tree = state.source === 'local' ? buildLocalFolderTree(state.localItems, state.availablePacks) : [];
        renderPackScopeBar(state, tree, counts, handlers);

        const c = counts || {};
        const isAllActive = state.category === 'all';
        chipsEl.appendChild(makeCatButton('All', c.all, isAllActive, false, function () {
            handlers.onCategoryChange('all');
        }));
        chipsEl.appendChild(makeCatButton('\u2605 Fav', c.fav, state.category === 'fav', true, function () {
            handlers.onCategoryChange('fav');
        }));
        chipsEl.appendChild(makeCatButton('Recent', c.recent, state.category === 'recent', false, function () {
            handlers.onCategoryChange('recent');
        }));
        chipsEl.appendChild(makeCatButton('Cached', c.cached, state.category === 'cached', false, function () {
            handlers.onCategoryChange('cached');
        }));

        if (state.source === 'local') {
            const store = root.ArkaGraphSfxStore;
            const sep = (state.activeLocalRoot && state.activeLocalRoot.indexOf('\\') !== -1) ? '\\' : '/';
            const activeGroup = state.groupScope || 'all';
            const activeScope = state.packScope || 'all';

            function renderNodeList(nodes, groupLabel, showAddFolder, showPackPickerBtn) {
                const grpHead = document.createElement('div');
                grpHead.className = 'sfx-cat-group-label';
                const grpText = document.createElement('span');
                grpText.textContent = groupLabel;
                grpHead.appendChild(grpText);
                if (showPackPickerBtn && typeof handlers.onOpenPackPicker === 'function') {
                    const dlBtn = document.createElement('button');
                    dlBtn.type = 'button';
                    const hasNewPacks = Number(state.newPackCount) > 0;
                    dlBtn.className = 'sfx-group-add-btn' + (hasNewPacks ? ' has-new-pack' : '');
                    dlBtn.textContent = hasNewPacks ? ('\u2193 ' + state.newPackCount) : '\u2193';
                    dlBtn.title = hasNewPacks
                        ? ('New SFX pack available: ' + (state.newPackNames || []).join(', '))
                        : 'Install / Select ArkaSFX Volumes';
                    dlBtn.addEventListener('click', handlers.onOpenPackPicker);
                    grpHead.appendChild(dlBtn);
                }
                if (showAddFolder && typeof handlers.onPickLocalFolder === 'function') {
                    const addF = document.createElement('button');
                    addF.type = 'button';
                    addF.className = 'sfx-group-add-btn';
                    addF.textContent = '+';
                    addF.title = 'Add Local SFX Folder';
                    addF.addEventListener('click', handlers.onPickLocalFolder);
                    grpHead.appendChild(addF);
                }
                chipsEl.appendChild(grpHead);

                const filteredNodes = activeScope === 'all'
                    ? nodes
                    : nodes.filter(function (n) { return n.key === activeScope || activeScope.indexOf(n.group + ':') !== 0; });

                filteredNodes.forEach(function (node) {
                    const dirVal = 'dir:' + node.key;
                    const isNodeActive = state.category === dirVal;
                    const packMeta = node.group === 'arkasfx'
                        ? resolvePackLabel(node.rawName, state.availablePacks)
                        : { shortLabel: node.rawName, fullLabel: node.customRootPath || node.rawName };

                    if (node.children.length > 0) {
                        const isExpanded = (state.expandedDirs && typeof state.expandedDirs[node.key] === 'boolean')
                            ? state.expandedDirs[node.key]
                            : true;

                        const secHead = document.createElement('div');
                        secHead.className = 'sfx-dir-section-head' + (isNodeActive ? ' active' : '');
                        secHead.title = packMeta.fullLabel + ' (' + node.count + ')';

                        const toggleBtn = document.createElement('button');
                        toggleBtn.type = 'button';
                        toggleBtn.className = 'sfx-dir-sec-btn';
                        toggleBtn.innerHTML =
                            '<span class="sfx-dir-chevron">' + (isExpanded ? '\u25BE' : '\u25B8') + '</span>' +
                            '<span class="sfx-dir-sec-title">' + escapeHtml(packMeta.shortLabel) + '</span>' +
                            '<span class="sfx-dir-sec-count">' + node.count + '</span>';
                        toggleBtn.addEventListener('click', function () {
                            if (typeof handlers.onToggleDirExpand === 'function') {
                                handlers.onToggleDirExpand(node.key, !isExpanded);
                            }
                        });
                        secHead.appendChild(toggleBtn);

                        if (typeof handlers.onRequestRemoveFolder === 'function') {
                            if (node.group === 'local' && node.customRootPath) {
                                const rmCustom = document.createElement('button');
                                rmCustom.type = 'button';
                                rmCustom.className = 'sfx-dir-remove';
                                rmCustom.textContent = '\u00D7';
                                rmCustom.title = 'Remove ' + node.rawName + ' from extension';
                                rmCustom.addEventListener('click', function (ev) {
                                    ev.stopPropagation();
                                    handlers.onRequestRemoveFolder({
                                        label: node.rawName,
                                        fullPath: node.customRootPath,
                                        kind: 'custom'
                                    });
                                });
                                secHead.appendChild(rmCustom);
                            } else if (node.group === 'arkasfx' && state.localSourceKind !== 'starter' && state.activeLocalRoot && store) {
                                const fullNodePath = state.activeLocalRoot + sep + node.rawName;
                                if (store.isInsidePacksRoot && store.isInsidePacksRoot(fullNodePath)) {
                                    const rmBtn = document.createElement('button');
                                    rmBtn.type = 'button';
                                    rmBtn.className = 'sfx-dir-remove';
                                    rmBtn.textContent = '\u00D7';
                                    rmBtn.title = 'Delete ' + packMeta.fullLabel + ' from disk';
                                    rmBtn.addEventListener('click', function (ev) {
                                        ev.stopPropagation();
                                        handlers.onRequestRemoveFolder({
                                            label: packMeta.shortLabel + ' (' + node.rawName + ')',
                                            fullPath: fullNodePath,
                                            kind: 'pack'
                                        });
                                    });
                                    secHead.appendChild(rmBtn);
                                }
                            }
                        }

                        chipsEl.appendChild(secHead);

                        if (isExpanded) {
                            const subTotals = {};
                            node.children.forEach(function (ch) {
                                if (ch.subGroupKey) {
                                    subTotals[ch.subGroupKey] = (subTotals[ch.subGroupKey] || 0) + ch.count;
                                }
                            });
                            let lastSubKey = '';
                            node.children.forEach(function (ch) {
                                if (ch.subGroupKey && ch.subGroupKey !== lastSubKey) {
                                    lastSubKey = ch.subGroupKey;
                                    const subVal = 'dir:' + ch.subGroupKey;
                                    const isSubActive = state.category === subVal;
                                    const subHead = document.createElement('button');
                                    subHead.type = 'button';
                                    subHead.className = 'sfx-dir-subgroup' + (isSubActive ? ' active' : '');
                                    subHead.title = packMeta.shortLabel + ' / ' + ch.subGroupLabel + ' (' + subTotals[ch.subGroupKey] + ')';
                                    const subLbl = document.createElement('span');
                                    subLbl.className = 'cat-label';
                                    subLbl.textContent = ch.subGroupLabel;
                                    const subCnt = document.createElement('span');
                                    subCnt.className = 'sfx-dir-sec-count';
                                    subCnt.textContent = String(subTotals[ch.subGroupKey]);
                                    subHead.appendChild(subLbl);
                                    subHead.appendChild(subCnt);
                                    subHead.addEventListener('click', function () {
                                        handlers.onCategoryChange(isSubActive ? 'all' : subVal);
                                    });
                                    chipsEl.appendChild(subHead);
                                }
                                const chVal = 'dir:' + ch.key;
                                chipsEl.appendChild(makeCatButton(
                                    ch.label,
                                    ch.count,
                                    state.category === chVal,
                                    false,
                                    function () {
                                        handlers.onCategoryChange(state.category === chVal ? 'all' : chVal);
                                    },
                                    packMeta.shortLabel + ' / ' + ch.rawLabel
                                ));
                            });
                        }
                    } else {
                        const rowBtn = makeCatButton(
                            packMeta.shortLabel,
                            node.count,
                            isNodeActive,
                            false,
                            function () {
                                handlers.onCategoryChange(isNodeActive ? 'all' : dirVal);
                            },
                            packMeta.fullLabel
                        );
                        if (node.group === 'local' && node.customRootPath && typeof handlers.onRequestRemoveFolder === 'function') {
                            const rmFlat = document.createElement('span');
                            rmFlat.className = 'sfx-dir-remove';
                            rmFlat.textContent = '\u00D7';
                            rmFlat.title = 'Remove ' + node.rawName + ' from extension';
                            rmFlat.addEventListener('click', function (ev) {
                                ev.stopPropagation();
                                handlers.onRequestRemoveFolder({
                                    label: node.rawName,
                                    fullPath: node.customRootPath,
                                    kind: 'custom'
                                });
                            });
                            rowBtn.appendChild(rmFlat);
                        }
                        chipsEl.appendChild(rowBtn);
                    }
                });
            }

            const arkasfxNodes = tree.filter(function (n) { return n.group === 'arkasfx'; });
            const localNodes = tree.filter(function (n) { return n.group === 'local'; });

            if (activeGroup !== 'local' && (arkasfxNodes.length > 0 || localNodes.length > 0)) {
                renderNodeList(arkasfxNodes, 'ArkaSFX', false, true);
            }
            if (activeGroup !== 'arkasfx' && (localNodes.length > 0 || arkasfxNodes.length > 0)) {
                renderNodeList(localNodes, 'Local', true, false);
            }
        } else if (state.source === 'online') {
            ONLINE_QUICK_CATS.forEach(function (tag) {
                const count = c.byOnlineTag && typeof c.byOnlineTag[tag] === 'number' ? c.byOnlineTag[tag] : undefined;
                chipsEl.appendChild(makeCatButton(tag, count, state.category === ('tag:' + tag), false, function () {
                    handlers.onOnlineQuickTag(tag);
                }));
            });
        }

        if (root.AG && root.AG.customCats) {
            const customHead = document.createElement('div');
            customHead.className = 'sfx-cat-group-label sfx-cat-group-custom';
            const customLbl = document.createElement('span');
            customLbl.textContent = 'Custom';
            customHead.appendChild(customLbl);
            chipsEl.appendChild(customHead);

            root.AG.customCats.renderCategoryButtons(chipsEl, 'sfx', {
                activeCategory: state.category,
                existingBuiltins: ['cached', 'whoosh', 'impact', 'glitch', 'click', 'riser', 'transition'],
                onSelect: function (val) {
                    if (typeof handlers.onSelectCustomCategory === 'function') handlers.onSelectCustomCategory(val);
                },
                onCreated: function (val) {
                    if (typeof handlers.onSelectCustomCategory === 'function') handlers.onSelectCustomCategory(val);
                },
                onDelete: function (deletedName) {
                    if (typeof handlers.onDeleteCustomCategory === 'function') handlers.onDeleteCustomCategory(deletedName);
                }
            });
        }
    }

    function renderEmpty(listEl, state, prefs, handlers) {
        const createEmpty = root.AG && typeof root.AG.createEmptyState === 'function' ? root.AG.createEmptyState : null;

        if (state.loading) {
            if (createEmpty) {
                listEl.appendChild(createEmpty({
                    className: 'sfx-empty-state',
                    icon: 'music',
                    title: 'Searching Openverse CC0...',
                    description: 'Finding After Effects compatible WAV, MP3, AIFF & M4A audio.'
                }));
            }
            return;
        }

        if (state.source === 'local' && state.category === 'all' && state.groupScope === 'local' && !String(state.search || '').trim()) {
            const hasAnyLocalCustom = (state.localItems || []).some(function (it) { return it.sfxGroup === 'local'; });
            if (!hasAnyLocalCustom && createEmpty) {
                listEl.appendChild(createEmpty({
                    className: 'sfx-empty-state',
                    icon: 'folder',
                    title: 'No Custom Local Folders',
                    description: 'Add your own SFX folder to browse alongside your downloaded ArkaSFX volumes.',
                    actions: [
                        { id: 'sfx-empty-add-local', label: '+ Add Local Folder', variant: 'primary', onClick: handlers.onPickLocalFolder }
                    ]
                }));
                return;
            }
        }

        if (state.source === 'local' && state.category === 'all' && state.localItems.length === 0) {
            if (createEmpty) {
                const packs = Array.isArray(state.availablePacks) ? state.availablePacks : [];
                const installedPacks = packs.filter(function (p) { return !!p.installed; });
                const uninstalled = packs.filter(function (p) { return !p.installed; });
                const primaryPack = uninstalled[0] || packs[0] || null;
                const descText = state.packInstalling
                    ? (state.packProgressText || 'Downloading and extracting SFX pack...')
                    : (state.packError
                        ? ('Pack install failed (' + state.packError + '). Open the release link or pick a local folder.')
                        : (installedPacks.length > 0
                            ? (installedPacks.length + ' pack(s) already downloaded in ArkaVault/SFX. Load them back or install more volumes.')
                            : 'Install the full 4Rrka Motion Supply pack in 1 click, download manually via link, or choose a local folder.'));
                const emptyActions = [];
                if (installedPacks.length > 0 && typeof handlers.onLoadInstalledPacks === 'function') {
                    emptyActions.push({ id: 'sfx-empty-load-installed', label: 'Load Installed (' + installedPacks.length + ')', variant: 'primary', onClick: handlers.onLoadInstalledPacks });
                    if (uninstalled.length > 0) {
                        emptyActions.push({
                            id: 'sfx-empty-install-pack',
                            label: state.packInstalling ? (state.packProgressText || 'Installing...') : (uninstalled.length > 1 ? 'Install Packs (' + uninstalled.length + ')...' : ('Get ' + (primaryPack.shortName || 'Pack'))),
                            variant: 'secondary',
                            onClick: function () {
                                if (uninstalled.length > 1 && typeof handlers.onOpenPackPicker === 'function') {
                                    handlers.onOpenPackPicker();
                                } else {
                                    handlers.onInstallFullPack(primaryPack);
                                }
                            }
                        });
                    }
                } else {
                    emptyActions.push({
                        id: 'sfx-empty-install-pack',
                        label: state.packInstalling ? (state.packProgressText || 'Installing...') : 'Install Full Pack',
                        variant: 'primary',
                        onClick: function () {
                            if (typeof handlers.onOpenPackPicker === 'function') {
                                handlers.onOpenPackPicker();
                            } else {
                                handlers.onInstallFullPack(primaryPack);
                            }
                        }
                    });
                }
                emptyActions.push({ id: 'sfx-empty-pick-folder', label: 'Choose Folder', variant: 'secondary', onClick: handlers.onPickLocalFolder });
                emptyActions.push({ id: 'sfx-empty-open-link', label: 'Download Link \u2197', variant: 'secondary', onClick: function () { handlers.onOpenPackLink(primaryPack); } });
                emptyActions.push({ id: 'sfx-empty-go-online', label: 'Online CC0', variant: 'secondary', onClick: function () { handlers.onSourceChange('online'); } });
                listEl.appendChild(createEmpty({
                    className: 'sfx-empty-state',
                    icon: 'folder',
                    title: state.packInstalling ? 'Installing SFX Pack...' : 'Get Started with Local SFX',
                    description: descText,
                    actions: emptyActions
                }));
            }
            return;
        }

        if (state.source === 'online' && state.category === 'all' && !String(state.search || '').trim()) {
            const note = state.rateLimited
                ? 'Openverse rate limit reached. Try again shortly or pick Cached.'
                : (state.offlineNotice
                    ? 'Network unavailable. Switch to Cached or Local folder.'
                    : 'Search free commercial-safe CC0 SFX or tap a preset tag below.');
            if (createEmpty) {
                listEl.appendChild(createEmpty({
                    className: 'sfx-empty-state',
                    icon: 'music',
                    title: 'Online CC0 SFX Browser',
                    description: note,
                    chips: ONLINE_QUICK_CATS,
                    onChipClick: function (term) { handlers.onOnlineQuickTag(term); }
                }));
            }
            return;
        }

        if (state.category && state.category.indexOf('custom:') === 0) {
            if (createEmpty) {
                listEl.appendChild(createEmpty({
                    className: 'sfx-empty-state',
                    icon: 'folder',
                    title: 'Empty category',
                    description: 'Click + Add Items above or right-click any sound to add it here.'
                }));
            }
            return;
        }

        const iconKey = state.category === 'fav' ? 'star' : (state.category === 'recent' ? 'music' : 'search');
        const title = state.rateLimited
            ? 'Rate Limit Reached'
            : (state.offlineNotice
                ? 'Offline — Cannot Reach Openverse'
                : (state.apiError ? 'Openverse Error' : (state.category === 'fav' ? 'No favorites yet' : 'No audio found')));
        const desc = state.rateLimited
            ? 'Openverse anonymous limit hit. Browse Cached or Local SFX and retry shortly.'
            : (state.offlineNotice
                ? 'Check internet connection or switch to Local / Cached SFX.'
                : (state.apiError
                    ? ('Request failed (' + state.apiError + '). Try another term or Local / Cached SFX.')
                    : (state.category === 'fav' ? 'Click \u2605 on any sound to save it here.' : 'Try another keyword or clear active filters.')));
        const hasFilter = !!(state.search || state.category !== 'all');

        if (createEmpty) {
            listEl.appendChild(createEmpty({
                className: 'sfx-empty-state',
                icon: iconKey,
                title: title,
                description: desc,
                actions: hasFilter ? [{
                    id: 'sfx-empty-reset',
                    label: 'Reset Filters',
                    variant: 'secondary',
                    onClick: function () { handlers.onResetFilters(); }
                }] : []
            }));
        }
    }

    function updatePlaybackProgress(container, activeId, progress) {
        if (!container) return;
        container.querySelectorAll('.sfx-row').forEach(function (row) {
            const isActive = activeId && row.dataset.sfxId === activeId;
            row.classList.toggle('is-playing', !!isActive);
            const btn = row.querySelector('.sfx-play-btn');
            if (btn) {
                btn.innerHTML = isActive
                    ? '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1.5"/></svg>'
                    : '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
            }
            const bar = row.querySelector('.sfx-progress-fill');
            if (bar) {
                bar.style.width = isActive ? (Math.round(Math.max(0, Math.min(1, progress)) * 100) + '%') : '0%';
            }
        });
    }

    function render(container, state, prefs, counts, localCategories, handlers) {
        if (!container) return;
        ensureShell(container, handlers);

        const isSidebarOpen = typeof document !== 'undefined' && document.body && document.body.classList.contains('ag-sidebar-cats');
        const shellEl = container.querySelector('.sfx-layout');
        if (shellEl) shellEl.classList.toggle('is-sidebar-open', !!isSidebarOpen);

        const searchEl = document.getElementById('sfx-search-input');
        const clearEl = document.getElementById('sfx-search-clear');
        if (searchEl) {
            if (document.activeElement !== searchEl && searchEl.value !== (state.search || '')) {
                searchEl.value = state.search || '';
            }
            if (clearEl) clearEl.classList.toggle('hidden', !searchEl.value);
        }

        document.querySelectorAll('#sfx-source-switch .seg-btn').forEach(function (btn) {
            btn.classList.toggle('active', btn.dataset.sfxSource === state.source);
        });

        document.querySelectorAll('#sfx-drop-mode .seg-btn').forEach(function (btn) {
            btn.classList.toggle('active', btn.dataset.sfxDrop === (prefs.dropMode || 'cti'));
        });

        const consEl = document.getElementById('sfx-toggle-consolidate');
        if (consEl) consEl.checked = prefs.consolidateFootage !== false;

        const volEl = document.getElementById('sfx-vol-slider');
        if (volEl) {
            const v = Number.isFinite(prefs.volume) ? prefs.volume : 0.8;
            if (document.activeElement !== volEl) volEl.value = String(v);
            volEl.style.setProperty('--slider-pct', Math.round(v * 100) + '%');
        }

        const packUrlInput = document.getElementById('sfx-pack-url-input');
        if (packUrlInput && document.activeElement !== packUrlInput) {
            packUrlInput.value = prefs.packUrl || '';
        }
        const packUrlInstall = document.getElementById('sfx-pack-url-install');
        if (packUrlInstall) {
            packUrlInstall.disabled = !!state.packInstalling;
            packUrlInstall.textContent = state.packInstalling ? '...' : 'Install';
        }

        const folderBtn = document.getElementById('sfx-btn-folder');
        const refreshBtn = document.getElementById('sfx-btn-refresh');
        const resetDirBtn = document.getElementById('sfx-btn-reset-dir');
        const removeFolderBtn = document.getElementById('sfx-btn-remove-folder');
        const trayResetBtn = document.getElementById('sfx-tray-reset-dir');
        const trayRemoveBtn = document.getElementById('sfx-tray-remove-folder');
        const packsList = Array.isArray(state.availablePacks) ? state.availablePacks : [];
        const installedPackCount = packsList.filter(function (p) { return !!p.installed; }).length;
        const customFoldersList = Array.isArray(prefs.localFolders) ? prefs.localFolders : (prefs.localFolder ? [prefs.localFolder] : []);
        const hasLocalDir = !!(state.source === 'local' && ((state.localItems && state.localItems.length > 0) || customFoldersList.length > 0));
        const hasRemovable = !!(state.source === 'local' && (hasLocalDir || installedPackCount > 0));
        if (folderBtn) {
            folderBtn.title = state.source === 'online' ? 'Open Cached SFX Folder' : 'Add Local SFX Folder (kept alongside ArkaSFX)';
        }
        if (refreshBtn) {
            refreshBtn.classList.toggle('hidden', state.source === 'online');
        }
        if (resetDirBtn) {
            resetDirBtn.classList.toggle('hidden', state.source === 'online');
            resetDirBtn.disabled = !hasLocalDir;
        }
        if (removeFolderBtn) {
            removeFolderBtn.classList.toggle('hidden', state.source === 'online');
            removeFolderBtn.disabled = !hasRemovable;
            removeFolderBtn.title = (state.packScope && state.packScope !== 'all')
                ? 'Delete Selected Vol Folder from Disk'
                : (installedPackCount > 0 ? 'Delete Downloaded Packs from Disk' : 'Remove Folder from Extension');
        }
        if (trayResetBtn) {
            trayResetBtn.disabled = !hasLocalDir;
        }
        if (trayRemoveBtn) {
            trayRemoveBtn.disabled = !hasRemovable;
            trayRemoveBtn.textContent = installedPackCount > 0 ? 'Delete Packs' : 'Remove Folder';
        }

        renderFilterChips(state, counts, localCategories, handlers);

        const items = Array.isArray(state.items) ? state.items : [];
        const countEl = document.getElementById('sfx-count-badge');
        if (countEl) countEl.textContent = String(items.length);

        const attrEl = document.getElementById('sfx-attribution');
        if (attrEl) {
            attrEl.textContent = state.fallbackNotice ? 'Openverse limit reached — showing Soundza CC0 samples' : 'Audio via Openverse (CC0)';
            attrEl.classList.toggle('hidden', state.source !== 'online');
        }

        const listEl = document.getElementById('sfx-list');
        const listWrapEl = document.getElementById('sfx-list-wrap');
        if (!listEl) return;

        if (listWrapEl) {
            listWrapEl.querySelectorAll('.ag-custom-banner, #sfx-pack-banner, #sfx-confirm-banner').forEach(function (b) { b.remove(); });
            const packs = Array.isArray(state.availablePacks) ? state.availablePacks : [];
            const installedPacks = packs.filter(function (p) { return !!p.installed; });
            const uninstalledPacks = packs.filter(function (p) { return !p.installed; });
            const hasHiddenInstalled = !!(state.localItems.length === 0 && installedPacks.length > 0);
            const showPackBanner = state.source === 'local' && (
                state.localSourceKind === 'starter' ||
                hasHiddenInstalled ||
                uninstalledPacks.length > 0 ||
                state.packInstalling ||
                state.packError
            );
            if (showPackBanner) {
                const packBar = document.createElement('div');
                packBar.id = 'sfx-pack-banner';
                packBar.className = 'sfx-pack-banner';
                const infoSpan = document.createElement('span');
                infoSpan.id = 'sfx-pack-status-text';
                infoSpan.className = 'sfx-pack-status';
                if (state.packInstalling) {
                    infoSpan.textContent = state.packProgressText || 'Installing Full Pack...';
                } else if (state.packError) {
                    infoSpan.textContent = 'Error: ' + state.packError;
                } else if (hasHiddenInstalled) {
                    infoSpan.textContent = installedPacks.length + ' Installed' + (uninstalledPacks.length > 0 ? (' · ' + uninstalledPacks.length + ' New') : '');
                } else if (state.localSourceKind === 'starter') {
                    infoSpan.textContent = 'Starter Samples (' + state.localItems.length + ')';
                } else if (uninstalledPacks.length === 1) {
                    infoSpan.textContent = 'Available: ' + (uninstalledPacks[0].shortName || uninstalledPacks[0].name || 'SFX Pack');
                } else {
                    infoSpan.textContent = uninstalledPacks.length + ' Packs Available';
                }
                const actsDiv = document.createElement('div');
                actsDiv.className = 'sfx-pack-actions';
                if (hasHiddenInstalled && typeof handlers.onLoadInstalledPacks === 'function') {
                    const loadBtn = document.createElement('button');
                    loadBtn.type = 'button';
                    loadBtn.className = 'btn-secondary sfx-pack-mini-btn';
                    loadBtn.title = 'Load ' + installedPacks.map(function (p) { return p.shortName || p.name; }).join(', ') + ' from ArkaVault/SFX';
                    loadBtn.textContent = 'Load (' + installedPacks.length + ')';
                    loadBtn.addEventListener('click', handlers.onLoadInstalledPacks);
                    actsDiv.appendChild(loadBtn);
                    if (typeof handlers.onDeleteAllDownloadedPacks === 'function') {
                        const delHiddenBtn = document.createElement('button');
                        delHiddenBtn.type = 'button';
                        delHiddenBtn.className = 'btn-danger sfx-pack-mini-btn';
                        delHiddenBtn.title = 'Delete downloaded packs from ArkaVault/SFX on disk';
                        delHiddenBtn.textContent = 'Delete (' + installedPacks.length + ')';
                        delHiddenBtn.addEventListener('click', handlers.onDeleteAllDownloadedPacks);
                        actsDiv.appendChild(delHiddenBtn);
                    }
                }
                if (uninstalledPacks.length >= 2 && typeof handlers.onOpenPackPicker === 'function') {
                    const batchBtn = document.createElement('button');
                    batchBtn.type = 'button';
                    batchBtn.className = 'btn-primary sfx-pack-mini-btn';
                    batchBtn.disabled = !!state.packInstalling;
                    batchBtn.title = 'Choose volumes to download (all checked by default)';
                    batchBtn.textContent = state.packInstalling ? '...' : ('Download Full (' + uninstalledPacks.length + ')');
                    batchBtn.addEventListener('click', handlers.onOpenPackPicker);
                    actsDiv.appendChild(batchBtn);
                }
                const targets = uninstalledPacks.length > 0 ? uninstalledPacks : (hasHiddenInstalled ? [] : [packs[0] || null]);
                targets.forEach(function (pack) {
                    const isThisBusy = !!(state.packInstalling && (!pack || state.installingPackId === pack.id));
                    const installBtn = document.createElement('button');
                    installBtn.type = 'button';
                    installBtn.className = (uninstalledPacks.length >= 2 ? 'btn-secondary' : 'btn-primary') + ' sfx-pack-mini-btn';
                    installBtn.disabled = !!state.packInstalling;
                    installBtn.title = pack ? ((pack.name || pack.shortName || 'Install Pack') + (pack.sizeLabel ? (' (' + pack.sizeLabel + ')') : '')) : 'Install Full Pack';
                    installBtn.textContent = isThisBusy
                        ? '...'
                        : (pack && (pack.shortName || pack.name) && (uninstalledPacks.length > 1 || state.localSourceKind === 'pack') ? ('Get ' + (pack.shortName || pack.name)) : 'Get Full Pack');
                    installBtn.addEventListener('click', function () {
                        handlers.onInstallFullPack(pack);
                    });
                    actsDiv.appendChild(installBtn);
                });
                const linkBtn = document.createElement('button');
                linkBtn.type = 'button';
                linkBtn.className = 'btn-secondary sfx-pack-mini-btn';
                linkBtn.title = 'Open Pack Download Page';
                linkBtn.textContent = 'Link \u2197';
                linkBtn.addEventListener('click', function () {
                    handlers.onOpenPackLink(uninstalledPacks[0] || packs[0] || null);
                });
                actsDiv.appendChild(linkBtn);
                packBar.appendChild(infoSpan);
                packBar.appendChild(actsDiv);
                listWrapEl.insertBefore(packBar, listEl);
            }
            if (state.category && state.category.indexOf('custom:') === 0 && root.AG && root.AG.customCats) {
                const catName = state.category.slice(7);
                listWrapEl.insertBefore(root.AG.customCats.buildCustomFilterBanner(
                    'sfx',
                    catName,
                    handlers.getCustomPool,
                    handlers.onCustomAssignChanged,
                    handlers.onDeleteCustomCategory
                ), listEl);
            }
        }

        listEl.innerHTML = '';

        if (state.loading || items.length === 0) {
            renderEmpty(listEl, state, prefs, handlers);
            return;
        }

        const favSet = {};
        (prefs.favorites || []).forEach(function (f) { favSet[f.id] = true; });
        const frag = document.createDocumentFragment();

        items.forEach(function (item) {
            const row = document.createElement('div');
            const isPlaying = state.playingId && state.playingId === item.id;
            const isBusy = state.importingId && state.importingId === item.id;
            const isFav = !!favSet[item.id];

            row.className = 'sfx-row' + (isPlaying ? ' is-playing' : '');
            row.dataset.sfxId = item.id;
            row.title = item.name + ' (' + formatRowMeta(item) + ') — Double-click to drop into AE';

            const playBtn = document.createElement('button');
            playBtn.type = 'button';
            playBtn.className = 'sfx-play-btn';
            playBtn.title = isPlaying ? 'Stop preview' : 'Preview audio';
            playBtn.innerHTML = isPlaying
                ? '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1.5"/></svg>'
                : '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
            playBtn.addEventListener('click', function (e) {
                e.stopPropagation();
                handlers.onTogglePlay(item);
            });

            const copy = document.createElement('div');
            copy.className = 'sfx-row-copy';
            const titleEl = document.createElement('div');
            titleEl.className = 'sfx-row-title';
            titleEl.textContent = item.name;
            const metaEl = document.createElement('div');
            metaEl.className = 'sfx-row-meta';
            metaEl.textContent = formatRowMeta(item);
            copy.appendChild(titleEl);
            copy.appendChild(metaEl);

            const acts = document.createElement('div');
            acts.className = 'sfx-row-actions';

            const favBtn = document.createElement('button');
            favBtn.type = 'button';
            favBtn.className = 'sfx-fav-btn' + (isFav ? ' is-fav' : '');
            favBtn.title = isFav ? 'Remove from favorites' : 'Save to favorites';
            favBtn.textContent = isFav ? '\u2605' : '\u2606';
            favBtn.addEventListener('click', function (e) {
                e.stopPropagation();
                handlers.onToggleFavorite(item);
            });

            const dropBtn = document.createElement('button');
            dropBtn.type = 'button';
            dropBtn.className = 'sfx-drop-btn' + (isBusy ? ' is-busy' : '');
            dropBtn.title = 'Import into After Effects';
            dropBtn.disabled = !!isBusy;
            dropBtn.textContent = isBusy ? '...' : '+';
            dropBtn.addEventListener('click', function (e) {
                e.stopPropagation();
                handlers.onImportSfx(item);
            });

            acts.appendChild(favBtn);
            acts.appendChild(dropBtn);

            const progressWrap = document.createElement('div');
            progressWrap.className = 'sfx-progress-bar';
            const progressFill = document.createElement('div');
            progressFill.className = 'sfx-progress-fill';
            progressFill.style.width = isPlaying ? (Math.round((state.playProgress || 0) * 100) + '%') : '0%';
            progressWrap.appendChild(progressFill);

            row.appendChild(playBtn);
            row.appendChild(copy);
            row.appendChild(acts);
            row.appendChild(progressWrap);

            row.addEventListener('dblclick', function (e) {
                if (e.target.closest('.sfx-play-btn') || e.target.closest('.sfx-row-actions')) return;
                handlers.onImportSfx(item);
            });
            row.addEventListener('contextmenu', function (e) {
                if (root.AG && root.AG.customCats) {
                    const snap = {
                        id: item.id,
                        name: item.name,
                        category: item.category,
                        ext: item.ext,
                        sizeBytes: item.sizeBytes,
                        durationMs: item.durationMs,
                        durationLabel: item.durationLabel,
                        filePath: item.filePath,
                        previewUrl: item.previewUrl,
                        source: item.source,
                        creator: item.creator
                    };
                    root.AG.customCats.openCardContextMenu(e, 'sfx', item.id, snap, [], handlers.onCustomAssignChanged);
                }
            });

            frag.appendChild(row);
        });

        listEl.appendChild(frag);
    }

    function openPackPickerModal(packs, onConfirmSelected) {
        const backdrop = document.getElementById('vault-dialog-backdrop');
        const dialog = document.getElementById('vault-dialog');
        const packList = Array.isArray(packs) ? packs : [];
        if (!backdrop || !dialog || packList.length === 0) {
            if (typeof onConfirmSelected === 'function') onConfirmSelected(packList);
            return;
        }

        const closeIcon = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
        const selectedMap = {};
        const hasAnyUninstalled = packList.some(function (p) { return !p.installed; });
        packList.forEach(function (p) {
            selectedMap[p.id] = hasAnyUninstalled ? !p.installed : true;
        });

        dialog.innerHTML =
            '<div class="dialog-header">' +
                '<div>' +
                    '<div class="dialog-title">Install ArkaSFX Packs</div>' +
                    '<div class="dialog-description">Select volumes to download into Documents/ArkaVault/SFX.</div>' +
                '</div>' +
                '<button id="sfx-pack-modal-close" class="icon-action-btn dialog-close-btn" type="button" aria-label="Close">' + closeIcon + '</button>' +
            '</div>' +
            '<div class="vault-form">' +
                '<div class="sfx-picker-meta-bar">' +
                    '<span id="sfx-picker-summary" class="sfx-picker-summary"></span>' +
                    '<button id="sfx-picker-toggle-all" class="dialog-chip-btn" type="button">Uncheck All</button>' +
                '</div>' +
                '<div id="sfx-pack-picker-list" class="ag-cat-picker-list"></div>' +
            '</div>' +
            '<div class="dialog-actions">' +
                '<button id="sfx-pack-modal-cancel" class="dialog-btn ghost" type="button">Cancel</button>' +
                '<button id="sfx-pack-modal-confirm" class="dialog-btn accent" type="button">Install Selected</button>' +
            '</div>';

        const listEl = document.getElementById('sfx-pack-picker-list');
        const summaryEl = document.getElementById('sfx-picker-summary');
        const toggleAllBtn = document.getElementById('sfx-picker-toggle-all');
        const confirmBtn = document.getElementById('sfx-pack-modal-confirm');

        function parseMb(sizeLabel) {
            const m = String(sizeLabel || '').match(/(\d+(\.\d+)?)/);
            return m ? parseFloat(m[1]) : 0;
        }

        function updateSummary() {
            const chosen = packList.filter(function (p) { return !!selectedMap[p.id]; });
            let totalMb = 0;
            chosen.forEach(function (p) { totalMb += parseMb(p.sizeLabel); });
            if (summaryEl) {
                summaryEl.textContent = chosen.length + ' selected' + (totalMb > 0 ? (' \u00B7 ~' + Math.round(totalMb) + ' MB') : '');
            }
            if (confirmBtn) {
                confirmBtn.disabled = chosen.length === 0;
                confirmBtn.textContent = chosen.length > 0 ? ('Install Selected (' + chosen.length + ')') : 'Install Selected';
            }
            if (toggleAllBtn) {
                const allChecked = chosen.length === packList.length;
                toggleAllBtn.textContent = allChecked ? 'Uncheck All' : 'Select All';
            }
        }

        function renderChecklist() {
            if (!listEl) return;
            listEl.innerHTML = '';
            packList.forEach(function (p) {
                const row = document.createElement('label');
                row.className = 'ag-cat-picker-row';
                const cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.checked = !!selectedMap[p.id];
                cb.addEventListener('change', function () {
                    selectedMap[p.id] = cb.checked;
                    updateSummary();
                });
                const nameSpan = document.createElement('span');
                nameSpan.className = 'ag-cat-picker-name';
                nameSpan.textContent = p.name || p.shortName || p.id;
                row.appendChild(cb);
                row.appendChild(nameSpan);
                if (p.installed) {
                    const instBadge = document.createElement('span');
                    instBadge.className = 'sfx-picker-installed-pill';
                    instBadge.textContent = 'Installed';
                    row.appendChild(instBadge);
                }
                const metaSpan = document.createElement('span');
                metaSpan.className = 'ag-cat-picker-meta';
                metaSpan.textContent = p.sizeLabel || '';
                row.appendChild(metaSpan);
                listEl.appendChild(row);
            });
            updateSummary();
        }

        function closeModal() {
            backdrop.classList.add('hidden');
            dialog.innerHTML = '';
        }

        if (toggleAllBtn) {
            toggleAllBtn.addEventListener('click', function () {
                const chosenCount = packList.filter(function (p) { return !!selectedMap[p.id]; }).length;
                const nextState = chosenCount !== packList.length;
                packList.forEach(function (p) { selectedMap[p.id] = nextState; });
                renderChecklist();
            });
        }

        document.getElementById('sfx-pack-modal-close').onclick = closeModal;
        document.getElementById('sfx-pack-modal-cancel').onclick = closeModal;
        backdrop.onclick = function (e) {
            if (e.target === backdrop) closeModal();
        };
        confirmBtn.onclick = function () {
            const chosen = packList.filter(function (p) { return !!selectedMap[p.id]; });
            closeModal();
            if (chosen.length > 0 && typeof onConfirmSelected === 'function') {
                onConfirmSelected(chosen);
            }
        };

        renderChecklist();
        backdrop.classList.remove('hidden');
        confirmBtn.focus();
    }

    root.ArkaGraphSfxRender = {
        render: render,
        updatePlaybackProgress: updatePlaybackProgress,
        openPackPickerModal: openPackPickerModal
    };
})(typeof window !== 'undefined' ? window : globalThis);
