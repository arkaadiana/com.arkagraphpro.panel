(function () {
    var triggered = false;
    try {
        if (typeof PlugPlugExternalObject === "undefined") {
            try {
                new ExternalObject("lib:PlugPlugExternalObject");
            } catch (eLib) {}
        }
        if (typeof CSXSEvent !== "undefined") {
            var ev = new CSXSEvent();
            ev.type = "com.arkagraph.vault.quicksave";
            ev.scope = "APPLICATION";
            ev.data = "trigger";
            ev.dispatch();
            triggered = true;
        }
    } catch (eEvt) {}

    if (!triggered) {
        alert("Open ArkaGraph (Window > Extensions > ArkaGraph) and press Alt+V to save the selected precomp.");
    }
})();
