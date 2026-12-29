(function (root) {

    'use strict';

    const arkaGraphEngine = root.ArkaGraphEngine;

    arkaGraphEngine.PRESETS = [
        { id: 'builtin-ease',         label: 'Ease',         engine: 'bezier',  params: { x1: 0.25, y1: 0.1,  x2: 0.25, y2: 1.0,  mode: 'value' } },
        { id: 'builtin-ease-in',      label: 'Ease In',      engine: 'bezier',  params: { x1: 0.42, y1: 0.0,  x2: 1.0,  y2: 1.0,  mode: 'value' } },
        { id: 'builtin-ease-out',     label: 'Ease Out',     engine: 'bezier',  params: { x1: 0.0,  y1: 0.0,  x2: 0.58, y2: 1.0,  mode: 'value' } },
        { id: 'builtin-sharp-in',     label: 'Sharp In',     engine: 'bezier',  params: { x1: 0.9,  y1: 0.0,  x2: 0.9,  y2: 1.0,  mode: 'value' } },
        { id: 'builtin-snappy',       label: 'Snappy',       engine: 'bezier',  params: { x1: 0.85, y1: 0.0,  x2: 0.15, y2: 1.0,  mode: 'value' } },
        { id: 'builtin-back-out',     label: 'Back Out',     engine: 'bezier',  params: { x1: 0.34, y1: 1.56, x2: 0.64, y2: 1.0,  mode: 'value' } },
        { id: 'builtin-expo-out',     label: 'Expo Out',     engine: 'bezier',  params: { x1: 0.16, y1: 1.0,  x2: 0.3,  y2: 1.0,  mode: 'value' } },
        { id: 'builtin-spring',       label: 'Spring',       engine: 'elastic', params: { amplitude: 1.2, frequency: 4, decay: 5 } },
        { id: 'builtin-light-spring', label: 'Soft Spring',  engine: 'elastic', params: { amplitude: 1.12, frequency: 3.5, decay: 7.5 } },
        { id: 'builtin-rubber',       label: 'Rubber',       engine: 'elastic', params: { amplitude: 1.5, frequency: 3, decay: 4 } },
        { id: 'builtin-bounce',       label: 'Bounce',       engine: 'bounce',  params: { bounces: 3, restitution: 0.5 } },
        { id: 'builtin-steps-8',      label: 'Steps 8',      engine: 'steps',   params: { count: 8, position: 'end', curve: 'linear' } },
        { id: 'builtin-collage-8',    label: 'Zine Step',    engine: 'steps',   params: { count: 8, position: 'end', curve: 'scurve' } },
        { id: 'builtin-gravity',      label: 'Gravity',      engine: 'bezier',  params: { x1: 0.17, y1: 0.17, x2: 0.83, y2: 0.0,  mode: 'value' } },
        { id: 'builtin-overshoot',    label: 'Overshoot',    engine: 'elastic', params: { amplitude: 1.3, frequency: 2, decay: 6 } },
        { id: 'builtin-wave',         label: 'Wave',         engine: 'wave',    params: { amplitude: 1.0, frequency: 3.0, phase: 0.0 } },
        { id: 'builtin-custom',       label: 'Custom',       engine: 'custom',  params: null }
    ];

})(window);