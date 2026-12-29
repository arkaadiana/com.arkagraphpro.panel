(function (root) {
    'use strict';

    const AG = root.AG = root.AG || {};

    const ICONS = {
        star: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
        folder: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/></svg>',
        search: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>',
        music: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
        layers: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
        sparkles: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8Z"/></svg>'
    };

    function createEmptyState(options) {
        const opts = options || {};
        const box = document.createElement('div');
        box.className = 'ag-empty-state vault-empty-state' + (opts.className ? (' ' + opts.className) : '');

        if (opts.icon !== false) {
            const iconKey = opts.icon && ICONS[opts.icon] ? opts.icon : 'search';
            const iconWrap = document.createElement('div');
            iconWrap.className = 'ag-empty-icon';
            iconWrap.innerHTML = ICONS[iconKey];
            box.appendChild(iconWrap);
        }

        if (opts.title) {
            const titleEl = document.createElement('div');
            titleEl.className = 'ag-empty-title vault-empty-title';
            titleEl.textContent = String(opts.title);
            box.appendChild(titleEl);
        }

        if (opts.description) {
            const descEl = document.createElement('div');
            descEl.className = 'ag-empty-desc vault-empty-desc';
            descEl.textContent = String(opts.description);
            box.appendChild(descEl);
        }

        if (Array.isArray(opts.actions) && opts.actions.length) {
            const actionsRow = document.createElement('div');
            actionsRow.className = 'ag-empty-actions';
            opts.actions.forEach(function (act) {
                if (!act || !act.label) return;
                const btn = document.createElement('button');
                btn.type = 'button';
                if (act.id) btn.id = act.id;
                btn.className = act.className || (act.variant === 'primary' ? 'btn-primary ag-empty-btn' : 'btn-secondary ag-empty-btn');
                btn.textContent = String(act.label);
                if (typeof act.onClick === 'function') {
                    btn.addEventListener('click', act.onClick);
                }
                actionsRow.appendChild(btn);
            });
            box.appendChild(actionsRow);
        }

        if (Array.isArray(opts.chips) && opts.chips.length) {
            const chipRow = document.createElement('div');
            chipRow.className = 'ag-empty-chips icons-suggest-row';
            opts.chips.forEach(function (chipOpt) {
                const label = typeof chipOpt === 'string' ? chipOpt : (chipOpt && chipOpt.label);
                if (!label) return;
                const chip = document.createElement('button');
                chip.type = 'button';
                chip.className = 'cat-btn';
                chip.textContent = String(label);
                if (chipOpt && typeof chipOpt.onClick === 'function') {
                    chip.addEventListener('click', chipOpt.onClick);
                } else if (typeof opts.onChipClick === 'function') {
                    chip.addEventListener('click', function () {
                        opts.onChipClick(label);
                    });
                }
                chipRow.appendChild(chip);
            });
            box.appendChild(chipRow);
        }

        return box;
    }

    root.ArkaGraphEmptyState = {
        create: createEmptyState
    };
    AG.createEmptyState = createEmptyState;
})(typeof window !== 'undefined' ? window : globalThis);
