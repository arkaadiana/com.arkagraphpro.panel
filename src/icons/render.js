(function (root) {
    'use strict';

    const PAGE_SIZE = 48;
    const ONLINE_QUICK_TERMS = ['arrow', 'sparkle', 'camera', 'play', 'bolt', 'heart'];

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function sanitizeSvgBody(body) {
        return String(body || '')
            .replace(/<\s*script[\s\S]*?<\/\s*script\s*>/gi, '')
            .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
    }

    let colorControlRef = null;

    function ensureShell(container, prefs, handlers) {
        if (container.dataset.iconsMounted === '1') return;
        container.dataset.iconsMounted = '1';

        container.innerHTML =
            '<div class="icons-shell icons-layout">' +
                '<div class="ag-filter-bar icons-filter-bar">' +
                    '<div class="ag-search-bar-row">' +
                        '<div class="ag-search-wrap">' +
                            '<svg class="ag-search-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>' +
                            '<input id="icons-search-input" class="ag-search-input" type="text" placeholder="Search icons..." autocomplete="off" />' +
                            '<div class="ag-search-meta">' +
                                '<span id="icons-count-badge" class="ag-search-count">0</span>' +
                                '<button type="button" id="icons-search-clear" class="ag-search-clear hidden" aria-label="Clear search">&times;</button>' +
                            '</div>' +
                        '</div>' +
                        '<div id="icons-source-switch" class="seg-ctrl icons-source-switch" role="group" aria-label="Icon source">' +
                            '<button type="button" class="seg-btn active" data-icon-source="offline">Offline</button>' +
                            '<button type="button" class="seg-btn" data-icon-source="online">Online</button>' +
                        '</div>' +
                    '</div>' +
                    '<div id="icons-filter-chips" class="ag-category-chips icons-filter-chips"></div>' +
                '</div>' +
                '<div class="icons-options-card">' +
                    '<div class="icons-options-row">' +
                        '<div id="icons-style-seg" class="seg-ctrl icons-style-seg" role="group" aria-label="Icon render style">' +
                            '<button type="button" class="seg-btn active" data-icon-style="all">All</button>' +
                            '<button type="button" class="seg-btn" data-icon-style="stroke">Stroke</button>' +
                            '<button type="button" class="seg-btn" data-icon-style="fill">Fill</button>' +
                        '</div>' +
                        '<div class="icons-toolbar-right">' +
                            '<div id="icons-color-slot" class="icons-color-slot"></div>' +
                            '<button id="icons-btn-options" class="icons-adv-toggle" type="button" title="Size, Stroke, Trim Paths &amp; CTI Options" aria-expanded="false">' +
                                '<span id="icons-spec-summary" class="icons-spec-summary">256 · 4px</span>' +
                                '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>' +
                            '</button>' +
                        '</div>' +
                    '</div>' +
                    '<div id="icons-options-tray" class="icons-options-tray hidden">' +
                        '<div class="icons-options-row icons-options-subrow">' +
                            '<div class="icons-opt-group" title="Target vector size in pixels">' +
                                '<span class="icons-opt-label">Size</span>' +
                                '<div id="icons-size-seg" class="seg-ctrl icons-size-seg">' +
                                    '<button type="button" class="seg-btn" data-icon-size="128">128</button>' +
                                    '<button type="button" class="seg-btn active" data-icon-size="256">256</button>' +
                                    '<button type="button" class="seg-btn" data-icon-size="512">512</button>' +
                                '</div>' +
                            '</div>' +
                            '<div class="icons-opt-group" title="Stroke width in pixels">' +
                                '<span class="icons-opt-label">Stroke</span>' +
                                '<input id="icons-stroke-input" class="icons-stroke-input" type="number" min="0.5" max="32" step="0.5" value="4" />' +
                            '</div>' +
                        '</div>' +
                        '<div class="icons-options-row icons-options-subrow">' +
                            '<div class="icons-toggles-inline">' +
                                '<label class="vault-toggle-pill icons-trim-pill" title="Add Trim Paths effect to stroke icons">' +
                                    '<input id="icons-toggle-trim" type="checkbox" />' +
                                    '<span>Trim</span>' +
                                '</label>' +
                                '<label class="vault-toggle-pill icons-cti-pill" title="Start icon layer at timeline playhead (CTI)">' +
                                    '<input id="icons-toggle-cti" type="checkbox" />' +
                                    '<span>At CTI</span>' +
                                '</label>' +
                            '</div>' +
                        '</div>' +
                    '</div>' +
                '</div>' +
                '<div id="icons-grid-wrap" class="icons-grid-wrap">' +
                    '<div id="icons-grid" class="icons-grid"></div>' +
                    '<div id="icons-load-more-wrap" class="icons-load-more-wrap hidden">' +
                        '<button id="icons-load-more-btn" class="btn-secondary icons-load-more-btn" type="button">Load More</button>' +
                    '</div>' +
                '</div>' +
            '</div>';

        const filterBar = container.querySelector('.icons-filter-bar');
        if (root.AG && typeof root.AG.attachCatLayoutToggle === 'function' && filterBar) {
            root.AG.attachCatLayoutToggle(filterBar);
        }

        const colorSlot = document.getElementById('icons-color-slot');
        if (colorSlot && root.ArkaGraphColorPicker && typeof root.ArkaGraphColorPicker.createControl === 'function') {
            colorControlRef = root.ArkaGraphColorPicker.createControl({
                color: (prefs && prefs.color) || '#FFFFFF',
                pickerTitle: 'Icon Color',
                showHex: false,
                showPaletteBtn: false,
                onChange: function (hex) {
                    handlers.onColorChange(hex);
                }
            });
            colorSlot.appendChild(colorControlRef);
        }

        const optBtn = document.getElementById('icons-btn-options');
        const optTray = document.getElementById('icons-options-tray');
        if (optBtn && optTray) {
            optBtn.addEventListener('click', function () {
                const open = optTray.classList.toggle('hidden') === false;
                optBtn.classList.toggle('active', open);
                optBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
            });
        }

        const searchEl = document.getElementById('icons-search-input');
        const clearEl = document.getElementById('icons-search-clear');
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

        document.querySelectorAll('#icons-source-switch .seg-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                handlers.onSourceChange(btn.dataset.iconSource);
            });
        });

        document.querySelectorAll('#icons-size-seg .seg-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                handlers.onSizeChange(Number(btn.dataset.iconSize));
            });
        });

        document.querySelectorAll('#icons-style-seg .seg-btn').forEach(function (btn) {
            btn.addEventListener('click', function () {
                handlers.onStyleFilterChange(btn.dataset.iconStyle);
            });
        });

        const strokeEl = document.getElementById('icons-stroke-input');
        if (strokeEl) {
            strokeEl.addEventListener('change', function () {
                const v = parseFloat(strokeEl.value);
                handlers.onStrokeChange(Number.isFinite(v) ? Math.max(0.5, Math.min(32, v)) : 4);
            });
        }

        const trimEl = document.getElementById('icons-toggle-trim');
        if (trimEl) {
            trimEl.addEventListener('change', function () {
                handlers.onToggleTrim(trimEl.checked);
            });
        }

        const ctiEl = document.getElementById('icons-toggle-cti');
        if (ctiEl) {
            ctiEl.addEventListener('change', function () {
                handlers.onToggleCti(ctiEl.checked);
            });
        }

        const loadMoreBtn = document.getElementById('icons-load-more-btn');
        if (loadMoreBtn) {
            loadMoreBtn.addEventListener('click', function () {
                handlers.onLoadMore();
            });
        }
    }

    function makeCatButton(label, count, isActive, isFav, onClick) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cat-btn' + (isFav ? ' fav-tab' : '') + (isActive ? ' active' : '');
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

    function renderFilterChips(state, counts, offlineCats, onlineSets, handlers) {
        const chipsEl = document.getElementById('icons-filter-chips');
        if (!chipsEl) return;
        chipsEl.innerHTML = '';

        const c = counts || {};
        const isAllActive = state.filter === 'all' && state.offlineCategory === 'all' && state.onlinePrefix === 'all';
        chipsEl.appendChild(makeCatButton('All', c.all, isAllActive, false, function () {
            handlers.onFilterChange('all');
        }));
        chipsEl.appendChild(makeCatButton('\u2605 Fav', c.fav, state.filter === 'fav', true, function () {
            handlers.onFilterChange('fav');
        }));
        chipsEl.appendChild(makeCatButton('Recent', c.recent, state.filter === 'recent', false, function () {
            handlers.onFilterChange('recent');
        }));

        if (state.source === 'offline' && Array.isArray(offlineCats)) {
            offlineCats.forEach(function (cat) {
                const active = state.filter === 'all' && state.offlineCategory === cat;
                const catCount = c.byCategory && typeof c.byCategory[cat] === 'number' ? c.byCategory[cat] : undefined;
                chipsEl.appendChild(makeCatButton(cat, catCount, active, false, function () {
                    const nextCat = state.offlineCategory === cat ? 'all' : cat;
                    handlers.onOfflineCategoryChange(nextCat);
                }));
            });
        } else if (state.source === 'online' && Array.isArray(onlineSets)) {
            onlineSets.forEach(function (setObj) {
                const active = state.filter === 'all' && state.onlinePrefix === setObj.prefix;
                const packCount = c.byPrefix && typeof c.byPrefix[setObj.prefix] === 'number' ? c.byPrefix[setObj.prefix] : undefined;
                chipsEl.appendChild(makeCatButton(setObj.label, packCount, active, false, function () {
                    const nextPrefix = state.onlinePrefix === setObj.prefix ? 'all' : setObj.prefix;
                    handlers.onOnlinePrefixChange(nextPrefix);
                }));
            });
        }

        if (root.AG && root.AG.customCats) {
            root.AG.customCats.renderCategoryButtons(chipsEl, 'icons', {
                activeCategory: state.filter,
                existingBuiltins: ['lucide', 'phosphor', 'tabler', 'material', 'remix', 'brands'],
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

    function renderEmptyOrHint(gridEl, state, handlers) {
        const createEmpty = root.AG && typeof root.AG.createEmptyState === 'function' ? root.AG.createEmptyState : null;

        if (state.loading) {
            if (createEmpty) {
                gridEl.appendChild(createEmpty({
                    className: 'icons-empty-state',
                    icon: 'sparkles',
                    title: 'Searching Iconify...',
                    description: 'Fetching vector packs across Lucide, Phosphor, Tabler, Material, Remix & Brands.'
                }));
            }
            return;
        }

        if (state.source === 'online' && state.filter === 'all' && !String(state.search || '').trim()) {
            const note = state.offlineNotice
                ? 'Network unavailable. Check connection or switch to Offline Lucide.'
                : 'Search 200,000+ vectors (up to 144 results per query) across 6 packs.';
            if (createEmpty) {
                gridEl.appendChild(createEmpty({
                    className: 'icons-empty-state',
                    icon: 'search',
                    title: 'Online Iconify Search',
                    description: note,
                    chips: ONLINE_QUICK_TERMS,
                    onChipClick: function (term) { handlers.onQuickSearch(term); }
                }));
            }
            return;
        }

        if (state.filter && state.filter.indexOf('custom:') === 0) {
            if (createEmpty) {
                gridEl.appendChild(createEmpty({
                    className: 'icons-empty-state',
                    icon: 'folder',
                    title: 'Empty category',
                    description: 'Click + Add Items above or right-click any icon to add it here.'
                }));
            }
            return;
        }

        const iconKey = state.filter === 'fav' ? 'star' : (state.filter === 'recent' ? 'sparkles' : 'search');
        const title = state.offlineNotice
            ? 'Offline Cache Only'
            : (state.filter === 'fav' ? 'No favorites yet' : (state.filter === 'recent' ? 'No recent icons yet' : 'No icons match your filters'));
        const desc = state.offlineNotice
            ? 'No cached online matches found. Switch to Offline Lucide or try another term.'
            : (state.filter === 'fav'
                ? 'Click \u2605 on any icon tile to save it here.'
                : (state.filter === 'recent'
                    ? 'Click any icon tile to import it into After Effects.'
                    : 'Try another keyword or clear active filters.'));
        const hasFilter = !!(state.search || state.filter !== 'all' || state.offlineCategory !== 'all' || state.onlinePrefix !== 'all' || state.styleFilter !== 'all');

        if (createEmpty) {
            gridEl.appendChild(createEmpty({
                className: 'icons-empty-state',
                icon: iconKey,
                title: title,
                description: desc,
                actions: hasFilter ? [{
                    id: 'icons-empty-reset',
                    label: 'Reset Filters',
                    variant: 'secondary',
                    onClick: function () { handlers.onResetFilters(); }
                }] : []
            }));
        }
    }

    function render(container, state, prefs, counts, offlineCats, onlineSets, handlers) {
        if (!container) return;
        ensureShell(container, prefs, handlers);

        const isSidebarOpen = typeof document !== 'undefined' && document.body && document.body.classList.contains('ag-sidebar-cats');
        const shellEl = container.querySelector('.icons-layout');
        if (shellEl) shellEl.classList.toggle('is-sidebar-open', !!isSidebarOpen);

        const searchEl = document.getElementById('icons-search-input');
        const clearEl = document.getElementById('icons-search-clear');
        if (searchEl) {
            searchEl.placeholder = 'Search icons...';
            if (document.activeElement !== searchEl && searchEl.value !== (state.search || '')) {
                searchEl.value = state.search || '';
            }
            if (clearEl) clearEl.classList.toggle('hidden', !searchEl.value);
        }

        document.querySelectorAll('#icons-source-switch .seg-btn').forEach(function (btn) {
            btn.classList.toggle('active', btn.dataset.iconSource === state.source);
        });

        document.querySelectorAll('#icons-size-seg .seg-btn').forEach(function (btn) {
            btn.classList.toggle('active', Number(btn.dataset.iconSize) === Number(prefs.size));
        });

        document.querySelectorAll('#icons-style-seg .seg-btn').forEach(function (btn) {
            btn.classList.toggle('active', btn.dataset.iconStyle === (state.styleFilter || 'all'));
        });

        const strokeEl = document.getElementById('icons-stroke-input');
        if (strokeEl && document.activeElement !== strokeEl) {
            strokeEl.value = String(prefs.strokeWidth);
        }

        const specSummaryEl = document.getElementById('icons-spec-summary');
        if (specSummaryEl) {
            specSummaryEl.textContent = String(prefs.size || 256) + ' · ' + String(prefs.strokeWidth || 4) + 'px';
        }

        if (colorControlRef && typeof colorControlRef.setColor === 'function') {
            colorControlRef.setColor(prefs.color || '#FFFFFF');
        }

        const trimEl = document.getElementById('icons-toggle-trim');
        if (trimEl) trimEl.checked = prefs.addTrimPaths !== false;

        const ctiEl = document.getElementById('icons-toggle-cti');
        if (ctiEl) ctiEl.checked = prefs.insertAtCti !== false;

        renderFilterChips(state, counts, offlineCats, onlineSets, handlers);

        const allResults = Array.isArray(state.items) ? state.items : [];
        const countEl = document.getElementById('icons-count-badge');
        if (countEl) countEl.textContent = String(allResults.length);

        const gridEl = document.getElementById('icons-grid');
        const gridWrapEl = document.getElementById('icons-grid-wrap');
        const loadMoreWrap = document.getElementById('icons-load-more-wrap');
        const loadMoreBtn = document.getElementById('icons-load-more-btn');
        if (!gridEl) return;

        if (gridWrapEl) {
            gridWrapEl.querySelectorAll('.ag-custom-banner').forEach(function (b) { b.remove(); });
            if (state.filter && state.filter.indexOf('custom:') === 0 && root.AG && root.AG.customCats) {
                const catName = state.filter.slice(7);
                gridWrapEl.insertBefore(root.AG.customCats.buildCustomFilterBanner(
                    'icons',
                    catName,
                    handlers.getCustomPool,
                    handlers.onCustomAssignChanged,
                    handlers.onDeleteCustomCategory
                ), gridEl);
            }
        }

        gridEl.innerHTML = '';

        if (state.loading || allResults.length === 0) {
            if (loadMoreWrap) loadMoreWrap.classList.add('hidden');
            renderEmptyOrHint(gridEl, state, handlers);
            return;
        }

        const favSet = {};
        (prefs.favorites || []).forEach(function (f) { favSet[f.id] = true; });

        const limit = Math.max(PAGE_SIZE, Number(state.limit) || PAGE_SIZE);
        const visible = allResults.slice(0, limit);

        const frag = document.createDocumentFragment();
        visible.forEach(function (icon) {
            const tile = document.createElement('div');
            const iconStyle = icon.style || 'stroke';
            const styleLabel = iconStyle === 'fill' ? 'Fill' : (iconStyle === 'mixed' ? 'Mixed' : 'Stroke');
            tile.className = 'icon-tile';
            tile.setAttribute('role', 'button');
            tile.setAttribute('tabindex', '0');
            tile.title = icon.name + ' (' + icon.prefix + ' · ' + styleLabel + ') — Click to import as AE Shape Layer';

            const w = Number(icon.width) > 0 ? Number(icon.width) : 24;
            const h = Number(icon.height) > 0 ? Number(icon.height) : 24;
            const isFav = !!favSet[icon.id];

            const stylePill = document.createElement('span');
            stylePill.className = 'icon-style-pill';
            stylePill.textContent = styleLabel;

            const svgBox = document.createElement('div');
            svgBox.className = 'icon-tile-svg';
            svgBox.innerHTML =
                '<svg viewBox="0 0 ' + w + ' ' + h + '" width="22" height="22" aria-hidden="true">' +
                    sanitizeSvgBody(icon.body) +
                '</svg>';

            const favBtn = document.createElement('button');
            favBtn.type = 'button';
            favBtn.className = 'icon-tile-fav' + (isFav ? ' is-fav' : '');
            favBtn.title = isFav ? 'Remove from favorites' : 'Save to favorites';
            favBtn.textContent = isFav ? '\u2605' : '\u2606';
            favBtn.addEventListener('click', function (e) {
                e.stopPropagation();
                handlers.onToggleFavorite(icon);
            });

            const nameEl = document.createElement('span');
            nameEl.className = 'icon-tile-name';
            nameEl.textContent = icon.name;

            tile.appendChild(stylePill);
            tile.appendChild(favBtn);
            tile.appendChild(svgBox);
            tile.appendChild(nameEl);

            tile.addEventListener('click', function () {
                handlers.onImportIcon(icon);
            });
            tile.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handlers.onImportIcon(icon);
                }
            });
            tile.addEventListener('contextmenu', function (e) {
                if (root.AG && root.AG.customCats) {
                    const snap = {
                        id: icon.id,
                        prefix: icon.prefix,
                        name: icon.name,
                        body: icon.body,
                        width: icon.width,
                        height: icon.height,
                        style: icon.style
                    };
                    root.AG.customCats.openCardContextMenu(e, 'icons', icon.id, snap, [], handlers.onCustomAssignChanged);
                }
            });

            frag.appendChild(tile);
        });

        gridEl.appendChild(frag);

        const remaining = allResults.length - visible.length;
        if (loadMoreWrap && loadMoreBtn) {
            if (remaining > 0) {
                loadMoreWrap.classList.remove('hidden');
                loadMoreBtn.textContent = 'Load More (' + remaining + ' left)';
            } else {
                loadMoreWrap.classList.add('hidden');
            }
        }
    }

    root.ArkaGraphIconRender = {
        PAGE_SIZE: PAGE_SIZE,
        render: render
    };
})(typeof window !== 'undefined' ? window : globalThis);
