(function (root) {

    'use strict';

    const arkaGraphEngine = root.ArkaGraphEngine;
    const TAU = arkaGraphEngine.TAU;

    const Wave = {

        key: 'wave',

        defaults: { amplitude: 1.0, frequency: 3.0, phase: 0.0, envelope: 'smooth' },

        sample: function (steps, params, times) {
            const config = params || this.defaults;
            const samples = [];
            const constant = config.envelope === 'constant';
            const edge = Math.min(0.2, 0.5 / Math.max(0.0001, Math.abs(config.frequency)));

            for (let i = 0; i < steps; i++) {
                const t = times ? times[i] : i / (steps - 1);
                const tail = 1 - t;
                const base = t * t * t * (10 - 15 * t + 6 * t * t);
                const envelope = 64 * t * t * t * tail * tail * tail;
                const cosine = Math.cos((t * config.frequency + config.phase) * TAU);
                let waveValue = base - 0.5 * config.amplitude * envelope * cosine;
                if (constant) {
                    // Flat amplitude between short joins. The joins keep arbitrary
                    // phase/frequency continuous at both actual keyframe values.
                    const a = Math.max(0, Math.min(1, t / edge));
                    const b = Math.max(0, Math.min(1, tail / edge));
                    const attack = a * a * a * (10 - 15 * a + 6 * a * a);
                    const release = b * b * b * (10 - 15 * b + 6 * b * b);
                    waveValue = attack * (1 - release + release * (0.5 - 0.5 * config.amplitude * cosine));
                }
                samples.push({
                    t: t,
                    v: t <= 0 ? 0 : (t >= 1 ? 1 : waveValue)
                });
            }

            return samples;
        },

        expression: function (params) {
            const constant = params.envelope === 'constant';
            return (
                "var amp=" + Number(params.amplitude) + ",freq=" + Number(params.frequency) + ",ph=" + Number(params.phase) + ";\n" +
                "if(thisProperty.numKeys<2){value}else{\n" +
                arkaGraphEngine.segmentSearchSnippet() +
                "var t0=key(seg).time,t1=key(seg+1).time;\n" +
                "var v0=key(seg).value,v1=key(seg+1).value;\n" +
                "if(time<=t0){v0}else if(time>=t1){v1}else{\n" +
                "var t=(time-t0)/(t1-t0); var TAU=Math.PI*2;\n" +
                "var tail=1-t,base=t*t*t*(10-15*t+6*t*t);\n" +
                "var envelope=64*t*t*t*tail*tail*tail;\n" +
                (constant ?
                    "var edge=Math.min(0.2,0.5/Math.max(0.0001,Math.abs(freq)));\n" +
                    "var a=Math.max(0,Math.min(1,t/edge)),b=Math.max(0,Math.min(1,tail/edge));\n" +
                    "var attack=a*a*a*(10-15*a+6*a*a),release=b*b*b*(10-15*b+6*b*b);\n" +
                    "var ease=attack*(1-release+release*(0.5-0.5*amp*Math.cos((t*freq+ph)*TAU)));\n" :
                    "var ease=base-0.5*amp*envelope*Math.cos((t*freq+ph)*TAU);\n") +
                "if(v0.length){var r=[];for(var j=0;j<v0.length;j++)r.push(v0[j]+(v1[j]-v0[j])*ease);r}else{v0+(v1-v0)*ease}}}"
            );
        }
    };

    arkaGraphEngine.Wave = arkaGraphEngine.register(Wave.key, Wave);

})(window);
