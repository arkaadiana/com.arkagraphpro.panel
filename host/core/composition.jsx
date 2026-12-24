function arkaGraphGetActiveComposition() {
    var comp = app.project.activeItem;
    if (comp instanceof CompItem) return comp;
    return null;
}

function arkaGraphGetFPS() {
    try {
        var comp = app.project.activeItem;
        if (comp && comp.frameRate) return String(comp.frameRate);
        return "24";
    } catch (e) {
        return "ERROR: " + e.toString();
    }
}

function arkaGraphGetPreviewTiming() {
    var comp = arkaGraphGetActiveComposition();
    var result = { fps: comp ? comp.frameRate : 24, start: 0, duration: 1, selected: false };
    if (!comp) return JSON.stringify(result);
    var props = comp.selectedProperties;
    for (var p = 0; props && p < props.length; p++) {
        var prop = props[p];
        if (!prop || prop.numKeys < 2 || !arkaGraphIsNumericProperty(prop)) continue;
        var selected = prop.selectedKeys;
        var first = selected && selected.length ? selected[0] : 1;
        if (selected && selected.length && (selected.length < 2 || selected[1] !== first + 1)) continue;
        result.start = prop.keyTime(first);
        result.duration = prop.keyTime(first + 1) - result.start;
        result.selected = true;
        break;
    }
    return JSON.stringify(result);
}
