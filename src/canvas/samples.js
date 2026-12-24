(function () {
    'use strict';
    const AG = window.AG;
    const cache = new Map();
    const referenceCache = new WeakMap();

    function quantizeSamplesIfPosterized(rawSamples, state) {
        const pFps = state && Number(state.posterizeFps);
        if (!pFps || pFps <= 0 || !Array.isArray(rawSamples) || rawSamples.length < 2) {
            return rawSamples;
        }
        if (state.engine === 'bezier' && state.params.bezier.mode === 'speed') {
            return rawSamples;
        }
        const fps = Math.max(1, Math.round(pFps));
        const timing = state.previewTiming || { start: 0, duration: 1 };
        const duration = Math.max(0.000001, timing.duration || 1);
        const times = rawSamples.map(function (pt) {
            const absolute = timing.start + pt.t * duration;
            return Math.max(0, Math.min(1, (Math.floor(absolute * fps) / fps - timing.start) / duration));
        });
        const values = window.ArkaGraphEngine.sample(state.engine, state.params[state.engine], times.length, times);
        return values.map(function (pt, i) { return { t: rawSamples[i].t, v: pt.v }; });
    }

    function getSamples(sampleCount) {
        const engine = window.ArkaGraphEngine;
        const state = AG.state;
        if (state.engine === 'bezier' && state.params.bezier.mode === 'speed') {
            return engine.get('bezier').speedSample(sampleCount || 240, state.params.bezier);
        }
        const count = sampleCount || 240;
        const key = JSON.stringify([state.engine, state.params[state.engine], count, state.posterizeFps, state.previewTiming]);
        if (cache.has(key)) return cache.get(key);
        const raw = engine.sample(state.engine, state.params[state.engine], count);
        const samples = quantizeSamplesIfPosterized(raw, state);
        if (cache.size >= 6) cache.delete(cache.keys().next().value);
        cache.set(key, samples);
        return samples;
    }

    function getSnapshotSamples(snapshot, sampleCount) {
        if (!snapshot) return [];
        const engine = window.ArkaGraphEngine;
        const currentSpeed = AG.state.engine === 'bezier' && AG.state.params.bezier.mode === 'speed';
        if (currentSpeed && snapshot.engine !== 'bezier') return [];
        const count = sampleCount || 240;
        const key = (currentSpeed ? 'speed:' : 'value:') + count;
        const cached = referenceCache.get(snapshot);
        if (cached && cached.key === key) return cached.samples;
        const params = {};
        params[snapshot.engine] = snapshot.params;
        const samples = currentSpeed ? engine.get('bezier').speedSample(count, snapshot.params) :
            quantizeSamplesIfPosterized(engine.sample(snapshot.engine, snapshot.params, count), {
                engine: snapshot.engine, params: params, posterizeFps: snapshot.posterizeFps || 0, previewTiming: snapshot.previewTiming
            });
        referenceCache.set(snapshot, { key: key, samples: samples });
        return samples;
    }

    function buildCurrentExpression() {
        const engine = window.ArkaGraphEngine;
        const looping = window.ArkaGraphLooping;
        const state = AG.state;
        const pFps = Number(state.posterizeFps || 0);
        const posterizePrefix = (pFps > 0)
            ? ("posterizeTime(" + Math.round(pFps) + ");\nvar time=Math.floor(time*" + Math.round(pFps) + ")/" + Math.round(pFps) + ";\n")
            : "";
        const baseExpr = state.engine === 'bezier'
            ? engine.get('bezier').expression(state.params.bezier)
            : engine.expression(state.engine, state.params[state.engine]);
        if (!AG.isLoopActive() || !looping) return posterizePrefix + baseExpr;
        return posterizePrefix + looping.wrapExpression(baseExpr, state.loop);
    }

    AG.getSamples = getSamples;
    AG.getSnapshotSamples = getSnapshotSamples;
    AG.buildCurrentExpression = buildCurrentExpression;
})();
