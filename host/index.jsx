//@include "core/json.jsx"
//@include "core/undo.jsx"
//@include "core/composition.jsx"
//@include "core/ae-properties.jsx"
//@include "core/color-picker.jsx"
//@include "core/anchor-point.jsx"
//@include "core/anchor-align.jsx"
//@include "core/paragraph.jsx"
//@include "core/layer-tools.jsx"
//@include "core/layer-inspector.jsx"
//@include "keyframes/native-ease.jsx"
//@include "keyframes/expressions.jsx"
//@include "keyframes/bake.jsx"
//@include "text/text-properties.jsx"
//@include "text/text-expression-builders.jsx"
//@include "text/text-animation.jsx"
//@include "text/text-effects.jsx"
//@include "text/text-clear.jsx"
//@include "text/text-layout.jsx"
//@include "text/text-split.jsx"
//@include "audio/audio-sync.jsx"
//@include "shake/shake-apply.jsx"
//@include "shake/shake-clear.jsx"
//@include "shake/shake-read.jsx"
//@include "shake/shake-bake.jsx"
//@include "fxcut/fxcut-apply.jsx"
//@include "vault/inspect.jsx"
//@include "vault/save.jsx"
//@include "vault/import.jsx"
//@include "icons/create.jsx"
//@include "sfx/import.jsx"
//@include "mockups/create.jsx"

(function() {
    try {
        var hostDir = (new File($.fileName)).parent;
        if (hostDir && hostDir.exists) {
            var files = [
                "core/json.jsx",
                "core/undo.jsx",
                "core/composition.jsx",
                "core/ae-properties.jsx",
                "core/color-picker.jsx",
                "core/anchor-point.jsx",
                "core/anchor-align.jsx",
                "core/paragraph.jsx",
                "core/layer-tools.jsx",
                "core/layer-inspector.jsx",
                "keyframes/native-ease.jsx",
                "keyframes/expressions.jsx",
                "keyframes/bake.jsx",
                "text/text-properties.jsx",
                "text/text-expression-builders.jsx",
                "text/text-animation.jsx",
                "text/text-effects.jsx",
                "text/text-clear.jsx",
                "text/text-layout.jsx",
                "text/text-split.jsx",
                "audio/audio-sync.jsx",
                "shake/shake-apply.jsx",
                "shake/shake-clear.jsx",
                "shake/shake-read.jsx",
                "shake/shake-bake.jsx",
                "fxcut/fxcut-apply.jsx",
                "vault/inspect.jsx",
                "vault/save.jsx",
                "vault/import.jsx",
                "icons/create.jsx",
                "sfx/import.jsx",
                "mockups/create.jsx"
            ];
            for (var i = 0; i < files.length; i++) {
                var f = new File(hostDir.fsName + "/" + files[i]);
                if (f.exists) {
                    try {
                        $.evalFile(f);
                    } catch(fe) {}
                }
            }
        }
    } catch(e) {}
})();
