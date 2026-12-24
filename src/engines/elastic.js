(function (root) {

    'use strict';

    const arkaGraphEngine = root.ArkaGraphEngine;
    const TAU = arkaGraphEngine.TAU;

    const Elastic = {

        key: 'elastic',

        defaults: { amplitude: 1.2, frequency: 4.0, decay: 6.0, mode: 'out' },

        sample: function (steps, params, times) {
            const config = params || this.defaults;
            const samples = [];
            const gain = (Math.max(1, config.amplitude) - 1) * 0.3;
            const frequency = Math.max(0.0001, config.frequency);
            const decay = Math.max(0, Number(config.decay));
            const omega = frequency * TAU;

            for (let i = 0; i < steps; i++) {
                const t = times ? times[i] : i / (steps - 1);
                if (t <= 0) { samples.push({ t: t, v: 0 }); continue; }
                if (t >= 1) { samples.push({ t: t, v: 1 }); continue; }

                // A finite-duration envelope reaches rest at the target with
                // zero velocity/acceleration. Gain affects oscillation, not 1.
                const tail = 1 - t;
                const settle = tail * tail * tail * (1 + 3 * t + 6 * t * t);
                const oscillator = (1 + gain) * Math.cos(omega * t) +
                    (decay / omega) * Math.sin(omega * t) - gain;
                const value = 1 - Math.exp(-decay * t) * settle * oscillator;

                samples.push({
                    t: t,
                    v: value
                });
            }

            return samples;
        },

        expression: function (params) {
            return (
                "var amp=" + Math.max(1, params.amplitude) + ",freq=" + Math.max(0.0001, params.frequency) + ",dec=" + Math.max(0, Number(params.decay)) + ";\n" +
                "if(thisProperty.numKeys<2){value}else{\n" +
                arkaGraphEngine.segmentSearchSnippet() +
                "var t0=key(seg).time,t1=key(seg+1).time;\n" +
                "var v0=key(seg).value,v1=key(seg+1).value;\n" +
                "if(time<=t0){v0}else if(time>=t1){v1}else{\n" +
                "var t=(time-t0)/(t1-t0); var TAU=Math.PI*2;\n" +
                "var gain=(amp-1)*0.3,w=freq*TAU,tail=1-t;\n" +
                "var settle=tail*tail*tail*(1+3*t+6*t*t);\n" +
                "var oscillator=(1+gain)*Math.cos(w*t)+(dec/w)*Math.sin(w*t)-gain;\n" +
                "var ease=1-Math.exp(-dec*t)*settle*oscillator;\n" +
                "if(v0.length){var r=[];for(var j=0;j<v0.length;j++)r.push(v0[j]+(v1[j]-v0[j])*ease);r}else{v0+(v1-v0)*ease}}}"
            );
        }
    };

    arkaGraphEngine.Elastic = arkaGraphEngine.register(Elastic.key, Elastic);

})(window);
