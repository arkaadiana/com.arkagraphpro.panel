(function () {
    'use strict';
    const AG = window.AG;

    function toCanvas(t, v, viewport) {
        const canvas = AG.dom.canvas;
        const padding = 24 * AG.dpr();
        const w = canvas.width, h = canvas.height;
        const innerH = Math.max(1, h - padding * 2);
        const x = padding + t * Math.max(1, w - padding * 2);
        const scale = viewport ? viewport.scaleY : AG.scaleY;
        const speed = viewport ? viewport.mode === 'speed' : AG.state.engine === 'bezier' && AG.state.params.bezier.mode === 'speed';
        if (speed) {
            const min = viewport ? viewport.speedMinY : AG.speedMinY;
            return { x: x, y: h - padding - (v - (min || 0)) * innerH * scale };
        }
        const centerY = h - padding - 0.5 * innerH;
        return { x: x, y: centerY - (v - 0.5) * innerH * scale };
    }

    function fromCanvas(x, y, viewport) {
        const canvas = AG.dom.canvas;
        const padding = 24 * AG.dpr();
        const w = canvas.width, h = canvas.height;
        const innerH = Math.max(1, h - padding * 2);
        const t = Math.max(0, Math.min(1, (x - padding) / Math.max(1, w - padding * 2)));
        const scale = viewport ? viewport.scaleY : AG.scaleY;
        const speed = viewport ? viewport.mode === 'speed' : AG.state.engine === 'bezier' && AG.state.params.bezier.mode === 'speed';
        if (speed) {
            const min = viewport ? viewport.speedMinY : AG.speedMinY;
            return { t: t, v: (min || 0) + (h - padding - y) / (innerH * scale) };
        }
        const centerY = h - padding - 0.5 * innerH;
        return { t: t, v: 0.5 + (centerY - y) / (innerH * scale) };
    }

    AG.toCanvas = toCanvas;
    AG.fromCanvas = fromCanvas;
    AG.getCanvasViewport = function () {
        return {
            mode: AG.state.engine === 'bezier' && AG.state.params.bezier.mode === 'speed' ? 'speed' : 'value',
            scaleY: Number.isFinite(AG.scaleY) && AG.scaleY > 0 ? AG.scaleY : 1,
            speedMinY: Number.isFinite(AG.speedMinY) ? AG.speedMinY : 0
        };
    };
    // Speed handles show influence within their own half of the timeline.
    // The stored Bezier control points and the curve's time axis stay unchanged.
    AG.speedHandleTime = function (index, params) {
        return index === 0 ? params.x1 * 0.5 : 0.5 + params.x2 * 0.5;
    };
    AG.speedHandleParameter = function (index, t) {
        return Math.max(0.001, Math.min(0.999, index === 0 ? t * 2 : (t - 0.5) * 2));
    };
})();
