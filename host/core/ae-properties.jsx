function arkaGraphIsNumericProperty(prop) {
    var type = prop.propertyValueType;
    return type === PropertyValueType.OneD || type === PropertyValueType.TwoD ||
        type === PropertyValueType.ThreeD || type === PropertyValueType.TwoD_SPATIAL ||
        type === PropertyValueType.ThreeD_SPATIAL || type === PropertyValueType.COLOR;
}

function arkaGraphSpatialSegmentLength(prop, keyIndex) {
    var start = prop.keyValue(keyIndex), end = prop.keyValue(keyIndex + 1);
    var outgoing = prop.keyOutSpatialTangent(keyIndex), incoming = prop.keyInSpatialTangent(keyIndex + 1);
    var previous = start, total = 0;
    // Temporal velocity uses distance along the spatial Bezier path, rather
    // than the straight chord between the endpoint positions.
    for (var i = 1; i <= 128; i++) {
        var t = i / 128, u = 1 - t, point = [], squared = 0;
        for (var d = 0; d < start.length; d++) {
            point[d] = u * u * u * start[d] + 3 * u * u * t * (start[d] + outgoing[d]) +
                3 * u * t * t * (end[d] + incoming[d]) + t * t * t * end[d];
            squared += Math.pow(point[d] - previous[d], 2);
        }
        total += Math.sqrt(squared);
        previous = point;
    }
    return total;
}

function arkaGraphGetSelectedKeyframeProperties(comp) {
    var result = [];
    var layers = comp.selectedLayers;
    var layerIndex;

    if (!layers || layers.length === 0) return result;

    for (layerIndex = 0; layerIndex < layers.length; layerIndex++) {
        arkaGraphCollectSelectedProps(layers[layerIndex], result);
    }

    return result;
}

function arkaGraphScopeExpression(prop, expressionCode, loopEnabled) {
    if (loopEnabled) return expressionCode;
    var selected = [], ranges = [];
    for (var k = 1; k <= prop.numKeys; k++) if (prop.keySelected(k)) selected.push(k);
    if (!selected.length || selected.length === prop.numKeys) return expressionCode;
    for (k = 0; k < selected.length - 1; k++) {
        if (selected[k + 1] === selected[k] + 1) ranges.push([prop.keyTime(selected[k]), prop.keyTime(selected[k + 1])]);
    }
    if (!ranges.length) return "";
    return "var __agRanges=" + JSON.stringify(ranges) + ";var __agInside=false;\n" +
        "for(var __agI=0;__agI<__agRanges.length;__agI++){if(time>=__agRanges[__agI][0]&&time<=__agRanges[__agI][1]){__agInside=true;break;}}\n" +
        "if(__agInside){\n" + expressionCode + "\n}else{value}";
}

function arkaGraphCollectSelectedProps(group, result) {
    var propertyIndex;
    var prop;

    for (propertyIndex = 1; propertyIndex <= group.numProperties; propertyIndex++) {
        prop = group.property(propertyIndex);
        if (!prop) continue;

        if (prop.numProperties > 0) {
            arkaGraphCollectSelectedProps(prop, result);
        } else if (prop.isTimeVarying && prop.selected && prop.numKeys >= 2) {
            result.push(prop);
        }
    }
}

function getSelectedKeyframeProperties(comp) {
    return arkaGraphGetSelectedKeyframeProperties(comp);
}

function collectSelectedProps(group, result) {
    arkaGraphCollectSelectedProps(group, result);
}
