(function (root) {
    'use strict';

    const SHAKE_DEFAULTS = {
        // Core Shake Characteristics
        type: 'smooth',          // 'smooth' | 'rough' | 'sine' | 'impact' | 'stepSnap'
        octaves: 1,              // 1 - 3
        frequency: 8.0,          // 0.1 - 60.0 Hz
        speed: 1.0,              // 0.1 - 5.0
        holdFps: 0,              // 0 (smooth/off), 6, 8, 10, 12, 24, 30
        turbulentBoil: false,    // Auto-inject Turbulent Displace line-boiling effect
        boilAmount: 15,          // Turbulent Displace Amount (default 15)
        boilSize: 20,            // Turbulent Displace Size (default 20)

        // Position
        posX: 25,                // 0 - 500 px
        posY: 25,                // 0 - 500 px
        posZ: 0,                 // 0 - 500 px (3D)
        linkXY: true,
        direction: 'both',       // 'both' | 'horizontal' | 'vertical' | 'diagonal' | 'angle'
        angle: 0,                // 0 - 360 deg
        biasX: 0,                // 0 (both +/-), 1 (+ only), -1 (- only)
        biasY: 0,                // 0 (both +/-), 1 (+ only), -1 (- only)
        biasZ: 0,                // 0 (both +/-), 1 (+ only), -1 (- only)

        // Rotation
        rotZ: 2.0,               // 0 - 45 deg
        rotX: 0,                 // 0 - 45 deg (3D)
        rotY: 0,                 // 0 - 45 deg (3D)
        rotPivot: 'anchor',      // 'anchor' | 'compCenter'

        // Scale
        scaleAmount: 0,          // 0 - 100 %
        scaleUniform: true,
        scaleX: 0,               // 0 - 100 %
        scaleY: 0,               // 0 - 100 %
        scaleMode: 'both',       // 'both' (grow/shrink) | 'pulse' (grow only)

        // Skew
        skewAmount: 0,           // 0 - 45 deg
        skewAxis: 0,             // 0 - 360 deg

        // Opacity Flicker
        opacityFlicker: 0,       // 0 - 100 %

        // Timing & Envelope
        envelopeMode: 'constant',// 'constant' | 'fadeIn' | 'fadeOut' | 'fadeInOut' | 'impact'
        attack: 0.15,            // seconds
        hold: 0.4,               // seconds
        decay: 0.8,              // seconds
        decayCurve: 'ease',      // 'linear' | 'ease' | 'expo'
        trigger: 'layer',        // 'layer' | 'workArea' | 'markers' | 'custom'
        customStart: 0.0,
        customDuration: 2.0,
        timeOffset: 0.0,
        envelopeLoop: false,

        // Global Parameters
        masterIntensity: 100,    // 0 - 200 %
        seed: 12345,
        phaseSpread: 0.35,       // 0.0 - 1.0 (phase decorrelation between channels)
        hideEdges: false,        // Auto-overscale to hide black edges
        overscalePct: 5,         // Calculated or manual overscale percentage
        motionBlur: false,       // Activate layer/comp motion blur
        target: 'layer',         // 'layer' | 'adjustment' | 'null' | 'camera'
        exposeControls: false,   // Expose Expression Controls sliders in AE

        // UI & Preview
        previewSkin: 'viewfinder',// 'viewfinder' | 'text'
        subTab: 'presets',       // 'presets' | 'custom'
        customSub: 'motion'      // 'motion' | 'timing'
    };

    const SHAKE_RANGES = {
        octaves:         { min: 1,   max: 3,   step: 1 },
        frequency:       { min: 0.1, max: 60,  step: 0.1 },
        speed:           { min: 0.1, max: 5.0, step: 0.1 },
        posX:            { min: 0,   max: 500, step: 1 },
        posY:            { min: 0,   max: 500, step: 1 },
        posZ:            { min: 0,   max: 500, step: 1 },
        angle:           { min: 0,   max: 360, step: 1 },
        rotZ:            { min: 0,   max: 45,  step: 0.1 },
        rotX:            { min: 0,   max: 45,  step: 0.1 },
        rotY:            { min: 0,   max: 45,  step: 0.1 },
        scaleAmount:     { min: 0,   max: 100, step: 1 },
        scaleX:          { min: 0,   max: 100, step: 1 },
        scaleY:          { min: 0,   max: 100, step: 1 },
        skewAmount:      { min: 0,   max: 45,  step: 0.5 },
        skewAxis:        { min: 0,   max: 360, step: 1 },
        opacityFlicker:  { min: 0,   max: 100, step: 1 },
        attack:          { min: 0.0, max: 5.0, step: 0.05 },
        hold:            { min: 0.0, max: 5.0, step: 0.05 },
        decay:           { min: 0.0, max: 8.0, step: 0.05 },
        masterIntensity: { min: 0,   max: 200, step: 1 },
        phaseSpread:     { min: 0.0, max: 1.0, step: 0.05 },
        overscalePct:    { min: 0,   max: 50,  step: 1 }
    };

    function cloneDefaults() {
        return JSON.parse(JSON.stringify(SHAKE_DEFAULTS));
    }

    const shakeDefaultsApi = {
        DEFAULTS: SHAKE_DEFAULTS,
        RANGES: SHAKE_RANGES,
        clone: cloneDefaults
    };

    root.ArkaGraphShakeDefaults = shakeDefaultsApi;
    if (root.AG) {
        root.AG.shakeDefaults = shakeDefaultsApi;
    }
})(window);
