(function (root) {
    'use strict';

    function buildHeader(state) {
        // Safe JSON string of state without circular refs
        const cleanState = JSON.parse(JSON.stringify(state));
        return '// ARKAGRAPH_SHAKE v1 ' + JSON.stringify(cleanState) + '\n';
    }

    // Common ES3 mathematical noise runtime injected into expressions
    function getNoiseRuntime() {
        return [
            'function __ag_fract(x) { return x - Math.floor(x); }',
            'function __ag_hash(n, s) {',
            '    var v = Math.sin(n * 127.1 + s * 311.7) * 43758.5453123;',
            '    return __ag_fract(Math.abs(v));',
            '}',
            'function __ag_smooth(t) {',
            '    return t * t * t * (t * (t * 6 - 15) + 10);',
            '}',
            'function __ag_vnoise(t, s) {',
            '    var i = Math.floor(t);',
            '    var f = t - i;',
            '    var u = __ag_smooth(f);',
            '    var a = __ag_hash(i, s) * 2 - 1;',
            '    var b = __ag_hash(i + 1, s) * 2 - 1;',
            '    return a + (b - a) * u;',
            '}',
            'function __ag_rnoise(t, s) {',
            '    var i = Math.floor(t);',
            '    var f = t - i;',
            '    var a = __ag_hash(i, s) * 2 - 1;',
            '    var b = __ag_hash(i + 1, s) * 2 - 1;',
            '    return a + (b - a) * f;',
            '}',
            'function __ag_snoise(t, s) {',
            '    var i = Math.floor(t);',
            '    var raw = __ag_hash(i, s) * 2 - 1;',
            '    return Math.round(raw * 4) / 4;',
            '}',
            'function __ag_octave(t, s, oct, type) {',
            '    var total = 0, freq = 1.0, amp = 1.0, maxV = 0;',
            '    for (var k = 0; k < oct; k++) {',
            '        var val = (type === "stepSnap") ? __ag_snoise(t * freq, s + k * 101.3) : ((type === "rough") ? __ag_rnoise(t * freq, s + k * 101.3) : __ag_vnoise(t * freq, s + k * 101.3));',
            '        total += val * amp;',
            '        maxV += amp;',
            '        freq *= 2.0;',
            '        amp *= 0.5;',
            '    }',
            '    return maxV > 0 ? (total / maxV) : 0;',
            '}',
            'function __ag_raw(t, s, type, oct, freq) {',
            '    var st = t * freq;',
            '    if (type === "sine") {',
            '        var base = Math.sin(st * Math.PI * 2);',
            '        var harm = Math.sin(st * Math.PI * 4.07 + 1.2) * 0.35;',
            '        return (base + harm) / 1.35;',
            '    }',
            '    if (type === "impact") {',
            '        var cycle = st - Math.floor(st);',
            '        return Math.sin(cycle * Math.PI * 8.0) * Math.exp(-cycle * 4.5);',
            '    }',
            '    return __ag_octave(st, s, oct, type);',
            '}',
            'function __ag_bias(raw, b) {',
            '    if (b > 0) return Math.max(0, raw) * 1.6;',
            '    if (b < 0) return -Math.max(0, -raw) * 1.6;',
            '    return raw;',
            '}'
        ].join('\n');
    }

    // Timing and Envelope generator for expression
    function getEnvelopeRuntime(state) {
        const mode = state.envelopeMode || 'constant';
        const trigger = state.trigger || 'layer';
        const curve = state.decayCurve || 'ease';
        const attack = Math.max(0.001, Number(state.attack !== undefined ? state.attack : 0.15));
        const hold = Math.max(0, Number(state.hold !== undefined ? state.hold : 0.4));
        const decay = Math.max(0.001, Number(state.decay !== undefined ? state.decay : 0.8));
        const speed = Number(state.speed || 1.0).toFixed(4);
        const timeOffset = Number(state.timeOffset || 0.0).toFixed(4);
        const isLoop = state.envelopeLoop ? 'true' : 'false';
        const masterIntensity = (Number(state.masterIntensity !== undefined ? state.masterIntensity : 100) / 100.0).toFixed(4);

        return [
            'function __ag_eval() {',
            '    var __mCtrl = 1.0;',
            '    try { __mCtrl = effect("ArkaGraph Shake Master")(1).value / 100.0; } catch (eM) { __mCtrl = ' + masterIntensity + '; }',
            '    if (__mCtrl <= 0.00001) return { env: 0.0, t: 0.0 };',
            '    var mode = "' + mode + '";',
            '    var trigger = "' + trigger + '";',
            '    var attack = ' + attack + ';',
            '    var hold = ' + hold + ';',
            '    var decay = ' + decay + ';',
            '    var loop = ' + isLoop + ';',
            '    var curve = "' + curve + '";',
            '    var dur = 2.0;',
            '    var lt = 0.0;',
            '    var hasActiveMarker = false;',
            '    if (mode === "constant") return { env: __mCtrl, burst: 0.0, t: time * ' + speed + ' };',
            '    if ((trigger === "markers" || mode === "hybridMarker") && marker.numKeys > 0) {',
            '        var mIdx = marker.nearestKey(time).index;',
            '        if (marker.key(mIdx).time > time) mIdx--;',
            '        if (mIdx > 0) {',
            '            var m = marker.key(mIdx);',
            '            var mTime = m.time;',
            '            var mDur = m.duration;',
            '            dur = (mDur > 0) ? mDur : decay;',
            '            lt = (time - mTime) * ' + speed + ' + ' + timeOffset + ';',
            '            if (lt >= 0 && lt <= dur) {',
            '                hasActiveMarker = true;',
            '            } else if (mode === "hybridMarker") {',
            '                return { env: 0.28 * __mCtrl, burst: 0.0, t: time * ' + speed + ' };',
            '            } else {',
            '                return { env: 0.0, burst: 0.0, t: 0.0 };',
            '            }',
            '        } else if (mode === "hybridMarker") {',
            '            return { env: 0.28 * __mCtrl, burst: 0.0, t: time * ' + speed + ' };',
            '        } else { return { env: 0.0, burst: 0.0, t: 0.0 }; }',
            '    } else {',
            '        if (trigger === "markers" || mode === "hybridMarker") return { env: (mode === "hybridMarker" ? 0.28 : 0.0) * __mCtrl, burst: 0.0, t: time * ' + speed + ' };',
            '        if (mode === "constant") {',
            '            return { env: 1.0 * __mCtrl, burst: 0.0, t: time * ' + speed + ' };',
            '        }',
            '        if (trigger === "workArea") {',
            '            lt = (time - thisComp.workAreaStart) * ' + speed + ' + ' + timeOffset + ';',
            '            dur = thisComp.workAreaDuration;',
            '        } else if (trigger === "custom") {',
            '            dur = ' + Number(state.customDuration || 2.0).toFixed(4) + ';',
            '            lt = (time - ' + Number(state.customStart || 0.0).toFixed(4) + ') * ' + speed + ' + ' + timeOffset + ';',
            '        } else {',
            '            lt = (time - inPoint) * ' + speed + ' + ' + timeOffset + ';',
            '            dur = outPoint - inPoint;',
            '        }',
            '    }',
            '    if (loop && dur > 0) { lt = lt % dur; if (lt < 0) lt += dur; }',
            '    else if (mode !== "hybridMarker" && (lt < 0 || (dur > 0 && lt > dur))) return { env: 0.0, burst: 0.0, t: 0.0 };',
            '    function shape(f) {',
            '        if (curve === "linear") return f;',
            '        if (curve === "expo") return Math.pow(f, 3);',
            '        return __ag_smooth(f);',
            '    }',
            '    var rawEnv = 1.0;',
            '    var rawBurst = 0.0;',
            '    if (mode === "constant") {',
            '        rawEnv = 1.0;',
            '    } else if (mode === "hybridMarker") {',
            '        var bDur = hasActiveMarker ? dur : decay;',
            '        rawBurst = (lt >= 0 && lt <= bDur) ? shape(Math.max(0, 1.0 - (lt / Math.max(0.001, bDur)))) : 0.0;',
            '        rawEnv = 0.28 + 0.72 * rawBurst;',
            '    } else if (mode === "impact") {',
            '        rawEnv = shape(Math.max(0, 1.0 - (lt / (hasActiveMarker ? dur : decay))));',
            '    } else if (mode === "fadeIn") {',
            '        var fDur = hasActiveMarker ? dur : attack;',
            '        if (lt <= 0) return { env: 0.0, t: 0.0 };',
            '        if (lt >= fDur) rawEnv = 1.0;',
            '        else rawEnv = __ag_smooth(lt / fDur);',
            '    } else if (mode === "fadeOut") {',
            '        if (hasActiveMarker) {',
            '            rawEnv = shape(Math.max(0, 1.0 - (lt / dur)));',
            '        } else {',
            '            var sDecay = Math.max(0, dur - decay);',
            '            if (lt < sDecay) rawEnv = 1.0;',
            '            else rawEnv = shape(Math.max(0, (dur - lt) / Math.max(0.001, decay)));',
            '        }',
            '    } else if (mode === "fadeInOut") {',
            '        if (hasActiveMarker) {',
            '            var a = dur * 0.25;',
            '            var d = dur * 0.25;',
            '            if (lt < a) rawEnv = __ag_smooth(Math.max(0, lt / a));',
            '            else if (lt < dur - d) rawEnv = 1.0;',
            '            else rawEnv = shape(Math.max(0, (dur - lt) / d));',
            '        } else {',
            '            if (lt < attack) rawEnv = __ag_smooth(Math.max(0, lt / attack));',
            '            else if (lt < attack + hold) rawEnv = 1.0;',
            '            else {',
            '                var dt = lt - (attack + hold);',
            '                if (dt >= decay) return { env: 0.0, t: 0.0 };',
            '                rawEnv = shape(Math.max(0, 1.0 - (dt / decay)));',
            '            }',
            '        }',
            '    }',
            '    var evalTime = (mode === "constant" || mode === "hybridMarker") ? (time * ' + speed + ') : lt;',
            '    return { env: rawEnv * __mCtrl, burst: rawBurst * __mCtrl, t: evalTime };',
            '}'
        ].join('\n');
    }

    // Build Position Expression
    function buildPositionExpression(state, is3D, separateDim) {
        const header = buildHeader(state);
        const noiseCode = getNoiseRuntime();
        const envCode = getEnvelopeRuntime(state);

        const freq = Number(state.frequency || 8.0).toFixed(4);
        const speed = Number(state.speed || 1.0).toFixed(4);
        const octaves = Math.min(3, Math.max(1, state.octaves || 1));
        const type = state.type || 'smooth';
        const seed = Number(state.seed !== undefined ? state.seed : 12345);
        const spread = Number(state.phaseSpread !== undefined ? state.phaseSpread : 0.35).toFixed(4);
        const holdFps = parseInt(state.holdFps || 0, 10);

        const ampX = Number(state.posX || 0).toFixed(2);
        const ampY = Number(state.posY || 0).toFixed(2);
        const ampZ = Number(state.posZ || 0).toFixed(2);
        const biasX = parseInt(state.biasX || 0, 10);
        const biasY = parseInt(state.biasY || 0, 10);
        const biasZ = parseInt(state.biasZ || 0, 10);
        const dir = state.direction || 'both';
        const angle = Number(state.angle || 0).toFixed(2);

        const body = [
            'var __res = __ag_eval();',
            'var __env = __res.env;',
            'if (__env <= 0.00001) { value; } else {',
            '    var __t = __res.t;',
            (holdFps > 0 ? '    __t = Math.floor(__t * ' + holdFps + ') / ' + holdFps + ';' : ''),
            '    var __freq = ' + freq + ';',
            '    var __oct = ' + octaves + ';',
            '    var __type = "' + type + '";',
            '    var __seed = ' + seed + ';',
            '    var __spr = ' + spread + ';',
            '    var __rx = __ag_bias(__ag_raw(__t + 0 * __spr * 17.31, __seed + 0, __type, __oct, __freq), ' + biasX + ');',
            '    var __ry = __ag_bias(__ag_raw(__t + 1 * __spr * 17.31, __seed + 71.3, __type, __oct, __freq), ' + biasY + ');',
            '    var __rz = __ag_bias(__ag_raw(__t + 2 * __spr * 17.31, __seed + 142.6, __type, __oct, __freq), ' + biasZ + ');',
            '    var __ox = 0, __oy = 0, __oz = __rz * ' + ampZ + ';',
            '    var __dir = "' + dir + '";',
            '    if (__dir === "horizontal") {',
            '        __ox = __rx * ' + ampX + ';',
            '    } else if (__dir === "vertical") {',
            '        __oy = __ry * ' + ampY + ';',
            '    } else if (__dir === "diagonal") {',
            '        var __diag = __rx * ' + ampX + ' * 0.7071;',
            '        __ox = __diag; __oy = __diag;',
            '    } else if (__dir === "angle") {',
            '        var __rad = (' + angle + ' * Math.PI) / 180.0;',
            '        var __mag = __rx * ' + ampX + ';',
            '        __ox = __mag * Math.cos(__rad);',
            '        __oy = __mag * Math.sin(__rad);',
            '    } else {',
            '        __ox = __rx * ' + ampX + ';',
            '        __oy = __ry * ' + ampY + ';',
            '    }'
        ];

        if (separateDim === 'x') {
            body.push('    value + (__ox * __env);', '}');
        } else if (separateDim === 'y') {
            body.push('    value + (__oy * __env);', '}');
        } else if (separateDim === 'z') {
            body.push('    value + (__oz * __env);', '}');
        } else if (is3D) {
            body.push('    [value[0] + (__ox * __env), value[1] + (__oy * __env), (value.length > 2 ? value[2] : 0) + (__oz * __env)];', '}');
        } else {
            body.push('    (value.length === 3) ? [value[0] + (__ox * __env), value[1] + (__oy * __env), value[2]] : [value[0] + (__ox * __env), value[1] + (__oy * __env)];', '}');
        }

        return header + noiseCode + '\n' + envCode + '\n' + body.join('\n');
    }

    // Build Rotation Expression (Z or 2D)
    function buildRotationExpression(state) {
        const header = buildHeader(state);
        const noiseCode = getNoiseRuntime();
        const envCode = getEnvelopeRuntime(state);

        const freq = Number(state.frequency || 8.0).toFixed(4);
        const speed = Number(state.speed || 1.0).toFixed(4);
        const octaves = Math.min(3, Math.max(1, state.octaves || 1));
        const type = state.type || 'smooth';
        const seed = Number(state.seed !== undefined ? state.seed : 12345) + 3 * 71.3;
        const spread = Number(state.phaseSpread !== undefined ? state.phaseSpread : 0.35).toFixed(4);
        const holdFps = parseInt(state.holdFps || 0, 10);
        const ampRot = Number(state.rotZ || 0).toFixed(2);

        const body = [
            'var __res = __ag_eval();',
            'var __env = __res.env;',
            'if (__env <= 0.00001 || ' + ampRot + ' === 0) { value; } else {',
            '    var __t = __res.t;',
            (holdFps > 0 ? '    __t = Math.floor(__t * ' + holdFps + ') / ' + holdFps + ';' : ''),
            '    var __r = __ag_raw(__t + 3 * ' + spread + ' * 17.31, ' + seed + ', "' + type + '", ' + octaves + ', ' + freq + ');',
            '    value + (__r * ' + ampRot + ' * __env);',
            '}'
        ].join('\n');

        return header + noiseCode + '\n' + envCode + '\n' + body;
    }

    // Build 3D X/Y Rotation Expression
    function build3DRotationExpression(state, axis) {
        const header = buildHeader(state);
        const noiseCode = getNoiseRuntime();
        const envCode = getEnvelopeRuntime(state);

        const freq = Number(state.frequency || 8.0).toFixed(4);
        const speed = Number(state.speed || 1.0).toFixed(4);
        const octaves = Math.min(3, Math.max(1, state.octaves || 1));
        const type = state.type || 'smooth';
        const chIdx = (axis === 'x' ? 4 : 5);
        const seed = Number(state.seed !== undefined ? state.seed : 12345) + chIdx * 71.3;
        const spread = Number(state.phaseSpread !== undefined ? state.phaseSpread : 0.35).toFixed(4);
        const holdFps = parseInt(state.holdFps || 0, 10);
        const ampRot = (axis === 'x' ? Number(state.rotX || 0) : Number(state.rotY || 0)).toFixed(2);

        const body = [
            'var __res = __ag_eval();',
            'var __env = __res.env;',
            'if (__env <= 0.00001 || ' + ampRot + ' === 0) { value; } else {',
            '    var __t = __res.t;',
            (holdFps > 0 ? '    __t = Math.floor(__t * ' + holdFps + ') / ' + holdFps + ';' : ''),
            '    var __r = __ag_raw(__t + ' + chIdx + ' * ' + spread + ' * 17.31, ' + seed + ', "' + type + '", ' + octaves + ', ' + freq + ');',
            '    value + (__r * ' + ampRot + ' * __env);',
            '}'
        ].join('\n');

        return header + noiseCode + '\n' + envCode + '\n' + body;
    }

    // Build Scale Expression
    function buildScaleExpression(state, scalarAxis) {
        const header = buildHeader(state);
        const noiseCode = getNoiseRuntime();
        const envCode = getEnvelopeRuntime(state);

        const freq = Number(state.frequency || 8.0).toFixed(4);
        const speed = Number(state.speed || 1.0).toFixed(4);
        const octaves = Math.min(3, Math.max(1, state.octaves || 1));
        const type = state.type || 'smooth';
        const seed = Number(state.seed !== undefined ? state.seed : 12345) + 6 * 71.3;
        const spread = Number(state.phaseSpread !== undefined ? state.phaseSpread : 0.35).toFixed(4);
        const holdFps = parseInt(state.holdFps || 0, 10);

        const isUniform = state.scaleUniform !== undefined ? !!state.scaleUniform : true;
        const amp = Number(state.scaleAmount || 0).toFixed(2);
        const ampX = Number(state.scaleX || 0).toFixed(2);
        const ampY = Number(state.scaleY || 0).toFixed(2);
        const isPulse = (state.scaleMode === 'pulse');

        const isHybridZoom = (state.envelopeMode === 'hybridMarker' && isPulse);
        const uniformResult = scalarAxis ? 'value + __s;' : '(value.length === 3) ? [value[0] + __s, value[1] + __s, value[2]] : [value[0] + __s, value[1] + __s];';
        const separateResult = scalarAxis ? ('value + ' + (scalarAxis === 'y' ? '__sy' : '__sx') + ';') : '(value.length === 3) ? [value[0] + __sx, value[1] + __sy, value[2]] : [value[0] + __sx, value[1] + __sy];';

        const body = [
            'var __res = __ag_eval();',
            'var __env = __res.env;',
            'if (__env <= 0.00001) { value; } else {',
            '    var __t = __res.t;',
            (holdFps > 0 ? '    __t = Math.floor(__t * ' + holdFps + ') / ' + holdFps + ';' : ''),
            '    var __r1 = ' + (isHybridZoom ? '1.0' : ('__ag_raw(__t + 6 * ' + spread + ' * 17.31, ' + seed + ', "' + type + '", ' + octaves + ', ' + freq + ')')) + ';',
            (!isHybridZoom && isPulse ? '    __r1 = Math.max(0, __r1) * 1.5;' : ''),
            '    var __scaleEnv = ' + (isHybridZoom ? '(__res.burst || 0.0)' : '__env') + ';',
            (isUniform
                ? '    var __s = __r1 * ' + amp + ' * __scaleEnv;\n    ' + uniformResult
                : '    var __r2 = ' + (isHybridZoom ? '1.0' : ('__ag_raw(__t + 8 * ' + spread + ' * 17.31, ' + (Number(state.seed !== undefined ? state.seed : 12345) + 8 * 71.3) + ', "' + type + '", ' + octaves + ', ' + freq + ')')) + ';\n' +
                  (!isHybridZoom && isPulse ? '    __r2 = Math.max(0, __r2) * 1.5;\n' : '') +
                  '    var __sx = __r1 * ' + ampX + ' * __scaleEnv;\n' +
                  '    var __sy = __r2 * ' + ampY + ' * __scaleEnv;\n' +
                  '    ' + separateResult),
            '}'
        ].join('\n');

        return header + noiseCode + '\n' + envCode + '\n' + body;
    }

    // Build Skew Expression (applied to Transform effect)
    function buildSkewExpression(state) {
        const header = buildHeader(state);
        const noiseCode = getNoiseRuntime();
        const envCode = getEnvelopeRuntime(state);

        const freq = Number(state.frequency || 8.0).toFixed(4);
        const speed = Number(state.speed || 1.0).toFixed(4);
        const octaves = Math.min(3, Math.max(1, state.octaves || 1));
        const type = state.type || 'smooth';
        const seed = Number(state.seed !== undefined ? state.seed : 12345) + 9 * 71.3;
        const spread = Number(state.phaseSpread !== undefined ? state.phaseSpread : 0.35).toFixed(4);
        const holdFps = parseInt(state.holdFps || 0, 10);
        const ampSkew = Number(state.skewAmount || 0).toFixed(2);

        const body = [
            'var __res = __ag_eval();',
            'var __env = __res.env;',
            'if (__env <= 0.00001 || ' + ampSkew + ' === 0) { value; } else {',
            '    var __t = __res.t;',
            (holdFps > 0 ? '    __t = Math.floor(__t * ' + holdFps + ') / ' + holdFps + ';' : ''),
            '    var __r = __ag_raw(__t + 9 * ' + spread + ' * 17.31, ' + seed + ', "' + type + '", ' + octaves + ', ' + freq + ');',
            '    value + (__r * ' + ampSkew + ' * __env);',
            '}'
        ].join('\n');

        return header + noiseCode + '\n' + envCode + '\n' + body;
    }

    // Build Opacity Flicker Expression
    function buildOpacityExpression(state) {
        const header = buildHeader(state);
        const noiseCode = getNoiseRuntime();
        const envCode = getEnvelopeRuntime(state);

        const freq = Number(state.frequency || 8.0).toFixed(4);
        const speed = Number(state.speed || 1.0).toFixed(4);
        const octaves = Math.min(3, Math.max(1, state.octaves || 1));
        const type = state.type || 'smooth';
        const seed = Number(state.seed !== undefined ? state.seed : 12345) + 10 * 71.3;
        const spread = Number(state.phaseSpread !== undefined ? state.phaseSpread : 0.35).toFixed(4);
        const holdFps = parseInt(state.holdFps || 0, 10);
        const ampOp = Number(state.opacityFlicker || 0).toFixed(2);

        const body = [
            'var __res = __ag_eval();',
            'var __env = __res.env;',
            'if (__env <= 0.00001 || ' + ampOp + ' === 0) { value; } else {',
            '    var __t = __res.t;',
            (holdFps > 0 ? '    __t = Math.floor(__t * ' + holdFps + ') / ' + holdFps + ';' : ''),
            '    var __r = Math.abs(__ag_raw(__t + 10 * ' + spread + ' * 17.31, ' + seed + ', "' + type + '", ' + octaves + ', ' + freq + '));',
            '    Math.max(0, Math.min(100, value - (__r * ' + ampOp + ' * __env)));',
            '}'
        ].join('\n');

        return header + noiseCode + '\n' + envCode + '\n' + body;
    }

    // Generate complete expression bundle for host
    function generateExpressionBundle(state) {
        return {
            headerPrefix: '// ARKAGRAPH_SHAKE v1',
            state: state,
            position2D: buildPositionExpression(state, false),
            position3D: buildPositionExpression(state, true),
            positionSepX: buildPositionExpression(state, false, 'x'),
            positionSepY: buildPositionExpression(state, false, 'y'),
            positionSepZ: buildPositionExpression(state, true, 'z'),
            rotationZ: buildRotationExpression(state),
            rotationX: build3DRotationExpression(state, 'x'),
            rotationY: build3DRotationExpression(state, 'y'),
            scale: buildScaleExpression(state),
            scaleEffectX: buildScaleExpression(state, 'x'),
            scaleEffectY: buildScaleExpression(state, 'y'),
            skew: buildSkewExpression(state),
            skewAxis: String(state.skewAxis || 0),
            opacity: buildOpacityExpression(state),
            hideEdges: !!state.hideEdges,
            overscalePct: Number(state.overscalePct || 5),
            motionBlur: !!state.motionBlur,
            turbulentBoil: !!state.turbulentBoil,
            boilAmount: Number(state.boilAmount || 15),
            boilSize: Number(state.boilSize || 20),
            holdFps: Number(state.holdFps || 10),
            target: state.target || 'layer',
            rotPivot: state.rotPivot || 'anchor'
        };
    }

    const shakeExpressionApi = {
        buildHeader: buildHeader,
        buildPositionExpression: buildPositionExpression,
        buildRotationExpression: buildRotationExpression,
        build3DRotationExpression: build3DRotationExpression,
        buildScaleExpression: buildScaleExpression,
        buildSkewExpression: buildSkewExpression,
        buildOpacityExpression: buildOpacityExpression,
        generateExpressionBundle: generateExpressionBundle
    };

    root.ArkaGraphShakeExpression = shakeExpressionApi;
    if (root.AG) {
        root.AG.shakeExpression = shakeExpressionApi;
    }
})(window);
