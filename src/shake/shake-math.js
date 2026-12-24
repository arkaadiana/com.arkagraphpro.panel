(function (root) {
    'use strict';

    // Channel index mapping for phase decorrelation
    const CHANNEL_INDEX = {
        posX: 0,
        posY: 1,
        posZ: 2,
        rotZ: 3,
        rotX: 4,
        rotY: 5,
        scale: 6,
        scaleX: 7,
        scaleY: 8,
        skew: 9,
        opacity: 10
    };

    function fract(x) {
        return x - Math.floor(x);
    }

    // Pure deterministic 1D hash in [0, 1]
    function hash1D(n, seed) {
        const s = (seed || 0) * 311.7;
        const v = Math.sin(n * 127.1 + s) * 43758.5453123;
        return fract(Math.abs(v));
    }

    // Smootherstep (Ken Perlin's quintic polynomial)
    function smootherstep(t) {
        return t * t * t * (t * (t * 6 - 15) + 10);
    }

    // Smooth value noise in range [-1, 1]
    function valueNoise1D(t, seed) {
        const i = Math.floor(t);
        const f = t - i;
        const u = smootherstep(f);

        const a = hash1D(i, seed) * 2 - 1;
        const b = hash1D(i + 1, seed) * 2 - 1;

        return a + (b - a) * u;
    }

    // Rough / jagged noise
    function roughNoise1D(t, seed) {
        const i = Math.floor(t);
        const f = t - i;
        const a = hash1D(i, seed) * 2 - 1;
        const b = hash1D(i + 1, seed) * 2 - 1;
        // Linear interpolation without quintic smoothing for crisp, jagged step transitions
        return a + (b - a) * f;
    }

    // Discrete step-snap noise (zero interpolation between steps for Stop-Motion Cutout)
    function stepSnapNoise1D(t, seed) {
        const i = Math.floor(t);
        const raw = hash1D(i, seed) * 2 - 1;
        return Math.round(raw * 4) / 4;
    }

    // Multi-octave noise generator
    function evaluateNoise(t, seed, octaves, type) {
        const numOctaves = Math.min(3, Math.max(1, octaves || 1));
        let total = 0;
        let frequency = 1.0;
        let amplitude = 1.0;
        let maxValue = 0;

        for (let i = 0; i < numOctaves; i++) {
            const currentT = t * frequency;
            const currentSeed = seed + i * 101.3;
            let val = 0;

            if (type === 'stepSnap') {
                val = stepSnapNoise1D(currentT, currentSeed);
            } else if (type === 'rough') {
                val = roughNoise1D(currentT, currentSeed);
            } else {
                val = valueNoise1D(currentT, currentSeed);
            }

            total += val * amplitude;
            maxValue += amplitude;
            frequency *= 2.0;
            amplitude *= 0.5;
        }

        return maxValue > 0 ? (total / maxValue) : 0;
    }

    // Core generator based on shake type
    function generateRawChannel(t, seed, type, octaves, freq) {
        const sampleT = t * freq;

        if (type === 'sine') {
            // Harmonic sine with subtle multi-frequency wobble
            const base = Math.sin(sampleT * Math.PI * 2);
            const harm = Math.sin(sampleT * Math.PI * 4.07 + 1.2) * 0.35;
            return (base + harm) / 1.35;
        }

        if (type === 'impact') {
            // Rapid damped shock impulse
            const cycle = sampleT - Math.floor(sampleT);
            const decay = Math.exp(-cycle * 4.5);
            return Math.sin(cycle * Math.PI * 8.0) * decay;
        }

        // 'smooth' or 'rough'
        return evaluateNoise(sampleT, seed, octaves, type);
    }

    // Apply directional bias (both ±, + only, - only)
    function applyBias(raw, bias) {
        if (bias > 0) {
            // Positive only (e.g. upward bump or pulse)
            return Math.max(0, raw) * 1.6;
        }
        if (bias < 0) {
            // Negative only (e.g. downward slam)
            return -Math.max(0, -raw) * 1.6;
        }
        return raw;
    }

    // The context supplies layer/work-area bounds and markers. Preview uses
    // a repeating demonstration of these same timing rules.
    function evaluateTiming(t, state, layerDuration, context) {
        const c = context || {};
        const mode = state.envelopeMode || 'constant';
        const trigger = state.trigger || 'layer';
        const speed = state.speed !== undefined ? state.speed : 1;
        const offset = state.timeOffset || 0;
        const attack = Math.max(0.001, state.attack !== undefined ? state.attack : 0.15);
        const hold = Math.max(0, state.hold !== undefined ? state.hold : 0.4);
        const decay = Math.max(0.001, state.decay !== undefined ? state.decay : 0.8);
        let start = c.inPoint || 0;
        let duration = layerDuration || 2;
        let markerActive = false;
        const idle = mode === 'hybridMarker' ? 0.28 : 0;
        if (mode === 'constant') return { env: 1, burst: 0, t: t * speed };
        if (trigger === 'markers' || mode === 'hybridMarker') {
            const markers = c.markers || [];
            let marker = null;
            for (let i = 0; i < markers.length; i++) {
                if (markers[i].time <= t && (!marker || markers[i].time >= marker.time)) marker = markers[i];
            }
            if (!marker) return { env: idle, burst: 0, t: t * speed };
            start = marker.time;
            duration = marker.duration > 0 ? marker.duration : decay;
            markerActive = true;
        } else if (trigger === 'custom') {
            start = state.customStart || 0;
            duration = state.customDuration > 0 ? state.customDuration : 2;
        } else if (trigger === 'workArea') {
            start = c.workAreaStart || 0;
            duration = c.workAreaDuration || duration;
        }
        let lt = (t - start) * speed + offset;
        if (markerActive && (lt < 0 || lt > duration)) return { env: idle, burst: 0, t: t * speed };
        if (state.envelopeLoop && duration > 0) lt = ((lt % duration) + duration) % duration;
        else if (mode !== 'hybridMarker' && (lt < 0 || lt > duration)) return { env: 0, burst: 0, t: 0 };
        function shape(f) {
            if (state.decayCurve === 'linear') return f;
            if (state.decayCurve === 'expo') return Math.pow(f, 3);
            return smootherstep(f);
        }
        let env = 1, burst = 0;
        if (mode === 'hybridMarker') {
            burst = lt >= 0 && lt <= duration ? shape(Math.max(0, 1 - lt / Math.max(0.001, duration))) : 0;
            env = 0.28 + 0.72 * burst;
        } else if (mode === 'impact') {
            env = shape(Math.max(0, 1 - lt / (markerActive ? duration : decay)));
        } else if (mode === 'fadeIn') {
            const a = markerActive ? duration : attack;
            env = lt <= 0 ? 0 : (lt >= a ? 1 : smootherstep(lt / a));
        } else if (mode === 'fadeOut') {
            env = markerActive ? shape(Math.max(0, 1 - lt / duration)) :
                (lt < Math.max(0, duration - decay) ? 1 : shape(Math.max(0, (duration - lt) / decay)));
        } else if (mode === 'fadeInOut') {
            const a = markerActive ? duration * 0.25 : attack;
            const h = markerActive ? duration * 0.5 : hold;
            const d = markerActive ? duration * 0.25 : decay;
            env = lt < a ? smootherstep(Math.max(0, lt / a)) :
                (lt < a + h ? 1 : (lt >= a + h + d ? 0 : shape(Math.max(0, 1 - (lt - a - h) / d))));
        }
        return { env: env, burst: burst, t: mode === 'hybridMarker' ? t * speed : lt };
    }

    function evaluateEnvelope(t, state, layerDuration, isPreview, context) {
        return evaluateTiming(t, state, layerDuration, context).env;
    }
    // Main multi-channel evaluator: matches AE expression math exactly
    function evaluateShake(t, state, layerDuration, isPreview, context) {
        const masterIntensity = (state.masterIntensity !== undefined ? state.masterIntensity : 100) / 100.0;
        if (masterIntensity <= 0.0001) {
            return {
                x: 0, y: 0, z: 0,
                rotZ: 0, rotX: 0, rotY: 0,
                scaleX: 0, scaleY: 0,
                skew: 0, skewAxis: 0,
                opacity: 0,
                envelope: 0,
                intensity: 0
            };
        }

        // Apply Hold FPS quantization if specified
        const timing = evaluateTiming(t, state, layerDuration, context);
        let evalT = timing.t;
        if (state.holdFps && state.holdFps > 0) {
            evalT = Math.floor(evalT * state.holdFps) / state.holdFps;
        }

        const envelope = timing.env;
        const effectiveAmp = envelope * masterIntensity;

        const baseSeed = (state.seed !== undefined ? state.seed : 12345);
        const spread = (state.phaseSpread !== undefined ? state.phaseSpread : 0.35);
        const freq = state.frequency || 8.0;
        const type = state.type || 'smooth';
        const octaves = state.octaves || 1;

        function getChannelRaw(channelKey, chIndex) {
            const chSeed = baseSeed + chIndex * 71.3;
            const chTime = evalT + chIndex * spread * 17.31;
            return generateRawChannel(chTime, chSeed, type, octaves, freq);
        }

        // --- Position ---
        let rawPosX = getChannelRaw('posX', CHANNEL_INDEX.posX);
        let rawPosY = getChannelRaw('posY', CHANNEL_INDEX.posY);
        let rawPosZ = getChannelRaw('posZ', CHANNEL_INDEX.posZ);

        rawPosX = applyBias(rawPosX, state.biasX || 0);
        rawPosY = applyBias(rawPosY, state.biasY || 0);
        rawPosZ = applyBias(rawPosZ, state.biasZ || 0);

        let posX = 0;
        let posY = 0;
        let posZ = 0;

        const dir = state.direction || 'both';
        if (dir === 'horizontal') {
            posX = rawPosX * (state.posX || 0);
            posY = 0;
        } else if (dir === 'vertical') {
            posX = 0;
            posY = rawPosY * (state.posY || 0);
        } else if (dir === 'diagonal') {
            const diagVal = rawPosX * (state.posX || 0);
            posX = diagVal * 0.7071;
            posY = diagVal * 0.7071;
        } else if (dir === 'angle') {
            const rad = ((state.angle || 0) * Math.PI) / 180.0;
            const mag = rawPosX * (state.posX || 0);
            posX = mag * Math.cos(rad);
            posY = mag * Math.sin(rad);
        } else {
            // 'both'
            posX = rawPosX * (state.posX || 0);
            posY = rawPosY * (state.posY || 0);
        }

        posZ = rawPosZ * (state.posZ || 0);

        // --- Rotation ---
        let rawRotZ = getChannelRaw('rotZ', CHANNEL_INDEX.rotZ);
        let rawRotX = getChannelRaw('rotX', CHANNEL_INDEX.rotX);
        let rawRotY = getChannelRaw('rotY', CHANNEL_INDEX.rotY);

        const rotZ = rawRotZ * (state.rotZ || 0);
        const rotX = rawRotX * (state.rotX || 0);
        const rotY = rawRotY * (state.rotY || 0);

        // --- Scale ---
        let rawScale = getChannelRaw('scale', CHANNEL_INDEX.scale);
        if (state.envelopeMode === 'hybridMarker' && state.scaleMode === 'pulse') {
            // Direct crash-zoom snap on marker burst, zero scale wobble during idle handheld drift
            const burstOnly = timing.burst;
            rawScale = (envelope > 0.0001) ? (burstOnly / envelope) : 0;
        } else if (state.scaleMode === 'pulse') {
            rawScale = Math.max(0, rawScale) * 1.5;
        }
        let scaleX = 0;
        let scaleY = 0;
        if (state.scaleUniform !== false) {
            const sc = rawScale * (state.scaleAmount || 0);
            scaleX = sc;
            scaleY = sc;
        } else {
            let rawScaleY = getChannelRaw('scaleY', CHANNEL_INDEX.scaleY);
            if (state.envelopeMode === 'hybridMarker' && state.scaleMode === 'pulse') rawScaleY = envelope > 0.0001 ? timing.burst / envelope : 0;
            else if (state.scaleMode === 'pulse') rawScaleY = Math.max(0, rawScaleY) * 1.5;
            scaleX = rawScale * (state.scaleX || 0);
            scaleY = rawScaleY * (state.scaleY || 0);
        }

        // --- Skew ---
        const rawSkew = getChannelRaw('skew', CHANNEL_INDEX.skew);
        const skew = rawSkew * (state.skewAmount || 0);
        const skewAxis = state.skewAxis || 0;

        // --- Opacity Flicker ---
        let opacity = 0;
        if (state.opacityFlicker && state.opacityFlicker > 0) {
            const rawOp = getChannelRaw('opacity', CHANNEL_INDEX.opacity);
            // Flicker dips downward from 100%
            opacity = Math.abs(rawOp) * state.opacityFlicker;
        }

        return {
            x: posX * effectiveAmp,
            y: posY * effectiveAmp,
            z: posZ * effectiveAmp,
            rotZ: rotZ * effectiveAmp,
            rotX: rotX * effectiveAmp,
            rotY: rotY * effectiveAmp,
            scaleX: scaleX * effectiveAmp,
            scaleY: scaleY * effectiveAmp,
            skew: skew * effectiveAmp,
            skewAxis: skewAxis,
            opacity: opacity * effectiveAmp,
            envelope: envelope,
            intensity: effectiveAmp
        };
    }

    const shakeMathApi = {
        CHANNEL_INDEX: CHANNEL_INDEX,
        fract: fract,
        hash1D: hash1D,
        smootherstep: smootherstep,
        valueNoise1D: valueNoise1D,
        roughNoise1D: roughNoise1D,
        evaluateNoise: evaluateNoise,
        generateRawChannel: generateRawChannel,
        evaluateEnvelope: evaluateEnvelope,
        evaluateTiming: evaluateTiming,
        evaluateShake: evaluateShake
    };

    root.ArkaGraphShakeMath = shakeMathApi;
    if (root.AG) {
        root.AG.shakeMath = shakeMathApi;
    }
})(window);

