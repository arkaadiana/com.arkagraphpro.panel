/**
 * ArkaGraph Native Color Picker with Eyedropper Support
 * Invokes the After Effects host native Color Picker dialog (with comp viewer eyedropper).
 */
function arkaGraphPickColor(initialHex) {
    try {
        var num = 0xFF4757;
        if (initialHex) {
            var clean = String(initialHex).replace("#", "").replace("0x", "");
            var parsed = parseInt(clean, 16);
            if (!isNaN(parsed)) {
                num = parsed;
            }
        }

        // $.colorPicker is built into Adobe ExtendScript
        // It opens the native Adobe / OS dialog with eyedropper tool.
        var picked = -1;
        if (typeof $ !== "undefined" && typeof $.colorPicker === "function") {
            picked = $.colorPicker(num);
        }

        if (picked === -1 || picked === null || typeof picked === "undefined") {
            return "CANCELLED";
        }

        var hexStr = ("000000" + (picked & 0xFFFFFF).toString(16)).slice(-6).toUpperCase();
        return "#" + hexStr;
    } catch(e) {
        return "ERROR: " + e.toString();
    }
}
