function arkaGraphApplyExpression(expressionCode, loopEnabled) {
    var undoStarted = false;

    try {
        var comp = arkaGraphGetActiveComposition();
        var selectedProps;
        var propIndex;
        var applied = 0;
        var failed = 0;
        var lastError = "";

        if (!comp) return "ERROR: No active composition found. Please open a composition in After Effects.";

        selectedProps = arkaGraphGetSelectedKeyframeProperties(comp);
        if (selectedProps.length === 0) return "ERROR: No keyframed property selected. Please select keyframes or properties first.";

        app.beginUndoGroup("ArkaGraph: Apply Expression");
        undoStarted = true;

        for (propIndex = 0; propIndex < selectedProps.length; propIndex++) {
            try {
                var prop = selectedProps[propIndex];
                if (!prop.canSetExpression || !arkaGraphIsNumericProperty(prop)) continue;
                var previous = prop.expression;
                var wasEnabled = prop.expressionEnabled;
                var scoped = arkaGraphScopeExpression(prop, expressionCode, loopEnabled);
                if (!scoped) { failed++; lastError = "Select both endpoints of an adjacent keyframe segment."; continue; }
                prop.expression = scoped;
                prop.expressionEnabled = true;
                prop.valueAtTime(comp.time, false);
                if (prop.expressionError) {
                    lastError = prop.expressionError;
                    prop.expression = previous;
                    prop.expressionEnabled = wasEnabled;
                    failed++;
                } else applied++;
            } catch (applyError) {
                try { prop.expression = previous; prop.expressionEnabled = wasEnabled; } catch (restoreError) {}
                lastError = applyError.toString();
                failed++;
            }
        }

        app.endUndoGroup();
        undoStarted = false;
        if (failed) return "ERROR: Applied " + applied + ", failed " + failed + ". " + lastError;
        return applied ? "OK: Expression applied." : "ERROR: No numeric property supports this expression.";
    } catch (e) {
        arkaGraphCloseUndoGroup(undoStarted);
        return "ERROR: Failed to apply expression: " + e.toString();
    }
}

function arkaGraphClearExpression() {
    var undoStarted = false;

    try {
        var comp = arkaGraphGetActiveComposition();
        var selectedProps;
        var propIndex;

        if (!comp) return "ERROR: No active composition found. Please open a composition in After Effects.";

        selectedProps = arkaGraphGetSelectedKeyframeProperties(comp);
        if (!selectedProps.length) return "ERROR: No keyframed property selected.";

        app.beginUndoGroup("ArkaGraph: Clear Expression");
        undoStarted = true;

        for (propIndex = 0; propIndex < selectedProps.length; propIndex++) {
            selectedProps[propIndex].expression = "";
        }

        app.endUndoGroup();
        undoStarted = false;
        return "OK";
    } catch (e) {
        arkaGraphCloseUndoGroup(undoStarted);
        return "ERROR: Failed to clear expression: " + e.toString();
    }
}
