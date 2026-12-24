// Host-level geometry tests. AE's font engine and final pixels still need a live AE check.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

function runSplitTests(sourceOverride) {
    const source = sourceOverride || fs.readFileSync(path.join(__dirname, '../host/text/text-split.jsx'), 'utf8');
    const hostContext=vm.createContext({});
    // Exercise the JSON shim used by older ExtendScript hosts too: it does not
    // escape literal newlines on its own, including multiline Anchor expressions.
    hostContext.JSON={parse:JSON.parse};
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../host/core/json.jsx'), 'utf8'),hostContext);
    const anchorContext=vm.createContext({});
    const anchorScripts=new Map();
    vm.runInContext(source,hostContext);
    let checks = 0;
    const clone = value => JSON.parse(JSON.stringify(value));
    function near(actual, expected, label) {
        assert.equal(actual.length, expected.length, label);
        actual.forEach((n, i) => assert.ok(Math.abs(n - expected[i]) < 1e-7, label + ': ' + actual + ' != ' + expected));
        checks++;
    }
    // Independent proportional-font fixture: visible ink differs from advance;
    // kerning, tracking, empty lines, and automatic leading all affect placement.
    function width(ch) { return ({A:43,V:41,T:39,o:27,W:56,i:13,'.':8,' ':18,'\t':72})[ch] || 32; }
    function kern(a, b) { return ({AV:-8,To:-5,Wi:-4})[a+b] || 0; }
    function advance(text, tracking) {
        let value = 0;
        for (let i=0;i<text.length;i++) value += width(text[i]) + tracking + (i ? kern(text[i-1],text[i]) : 0);
        return value;
    }
    function layout(doc) {
        const lines=[];
        let start=0;
        for (const paragraph of doc.text.split('\r')) {
            let rest=paragraph;
            if (!rest.length) lines.push({text:'',start,end:start});
            while (rest.length) {
                let count=rest.length;
                if (doc.boxText) {
                    for (let i=1;i<=rest.length;i++) {
                        if (advance(rest.slice(0,i),doc.tracking)>doc.boxWidth && i>1) {count=i-1;break;}
                    }
                }
                lines.push({text:rest.slice(0,count),start,end:start+count});
                start+=count;rest=rest.slice(count);
            }
            start++;
        }
        return lines.map((line,index) => {
            const w=advance(line.text,doc.tracking), shift=doc.justification===7414 ? -w/2 : doc.justification===7413 ? -w : 0;
            return {...line,x:shift+(doc.boxText?doc.boxWidth/2:0),y:index*(doc.leading || 72)+doc.baselineShift,w};
        });
    }
    function glyphs(doc) {
        const output=[];
        for (const line of layout(doc)) {
            let x=line.x;
            for(let i=0;i<line.text.length;i++) {
                if(i) x+=kern(line.text[i-1],line.text[i]);
                const ch=line.text[i];
                if (!/\s/.test(ch)) output.push({ch,point:[x+2,line.y-42,0]});
                x+=width(ch)+doc.tracking;
            }
        }
        return output;
    }
    function document(data, modern, badBaseline) {
        const doc=clone(data);
        Object.defineProperty(doc,'baselineLocs',{get() {
            if(badBaseline) return [3.402823466e38,3.402823466e38,3.402823466e38,3.402823466e38];
            return layout(doc).flatMap(l=>l.text ? [l.x,l.y,l.x+l.w,l.y] : Array(4).fill(3.402823466e38));
        }});
        if(modern) {
            Object.defineProperty(doc,'composedLineCount',{get(){return layout(doc).length;}});
            doc.composedLineRange=i=>({characterStart:layout(doc)[i].start,characterEnd:layout(doc)[i].end});
        }
        return doc;
    }
    function fixture(options={}) {
        const {modern=true,is3D=false,parented=false,animated=false,anchorExpression=false,positionExpression=false,boxText=false,badBaseline=false,sourceKeys=false,sourceExpression=false}=options;
        const dim=is3D?3:2;
        const comp={time:0.5,frameDuration:1/24,items:[],undo:0};
        class Property {
            constructor(value,keys=[]) {this.base=clone(value);this.keys=clone(keys);this.expression='';this.expressionEnabled=false;this.writes=0;}
            get numKeys(){return this.keys.length;}
            keyValue(i){return clone(this.keys[i-1].value);}
            setValueAtKey(i,value){this.writes++;this.keys[i-1].value=clone(value);}
            setValue(value){assert.equal(this.numKeys,0,'setValue must not discard animation');this.writes++;this.base=clone(value);}
            valueAtTime(t) {
                let v=clone(this.base);
                if(this.keys.length) {
                    const first=this.keys[0],last=this.keys[this.keys.length-1];
                    const u=Math.max(0,Math.min(1,(t-first.time)/(last.time-first.time)));
                    v=first.value.map((n,i)=>n+(last.value[i]-n)*u);
                }
                if(this.expressionEnabled && this.expression) {
                    Object.assign(anchorContext,{value:v,time:t,key:i=>({value:this.keyValue(i)})});
                    if(!anchorScripts.has(this.expression)) anchorScripts.set(this.expression,new vm.Script(this.expression));
                    v=anchorScripts.get(this.expression).runInContext(anchorContext);
                }
                return Array.from(v);
            }
            get expressionError(){try{this.valueAtTime(comp.time);return '';}catch(e){return e.message;}}
            get value(){return this.valueAtTime(comp.time);}
            copy(){const p=new Property(this.base,this.keys);p.expression=this.expression;p.expressionEnabled=this.expressionEnabled;p.dimensionsSeparated=this.dimensionsSeparated;return p;}
        }
        class TextSource {
            constructor(data) {this.data=clone(data);this.numKeys=sourceKeys?2:0;this.expressionEnabled=sourceExpression;}
            get value(){return document(this.data,modern,badBaseline);}
            setValue(doc){if(this.numKeys) throw new Error('Animated Source Text');this.data=clone(doc);}
            removeKey(){this.numKeys--;}
        }
        class TextLayer {
            constructor(data,controller=false) {
                this.name='Centered';this.threeDLayer=is3D;this.enabled=true;this.selected=false;this.startTime=0;this._parent=null;
                this.source=new TextSource(data);this.controller=controller;
                const values={Position:[620,350,35], 'Anchor Point':[87,-16,7],Scale:[65,130,90],Rotation:[0,0,31],Orientation:[12,23,0]};
                if(controller) {values.Position=[960,540,0];values['Anchor Point']=[50,50,0];values.Scale=[100,100,100];values.Rotation=[0,0,0];values.Orientation=[0,0,0];}
                this.props={};
                for(const [key,val] of Object.entries(values)) {
                    const v=(key==='Position'||key==='Anchor Point'||key==='Scale')?val.slice(0,dim):val;
                    const keys=animated&&!controller ? [{time:0,value:v,ease:'smooth'},{time:2,value:v.map((n,i)=>n+(i===0?40:13)),ease:'smooth'}] : [];
                    this.props[key]=new Property(v,keys);
                }
                if(anchorExpression&&!controller) {this.props['Anchor Point'].expression='// preserve multiline expressions\nvar a=value;\n[a[0]+7,a[1]-3'+(is3D?',a[2]':'')+'];';this.props['Anchor Point'].expressionEnabled=true;}
                if(positionExpression&&!controller) {this.props.Position.expression='[value[0]+25*Math.sin(time),value[1]-10'+(is3D?',value[2]':'')+'];';this.props.Position.expressionEnabled=true;}
                if(animated) this.props.Position.dimensionsSeparated=true;
                comp.items.push(this);
            }
            property(name) {return name==='ADBE Text Properties'?{property:()=>this.source}:this.props[name];}
            duplicate() {
                const layer=new TextLayer(this.source.data);
                layer.source.numKeys=this.source.numKeys;layer.source.expressionEnabled=this.source.expressionEnabled;
                layer._parent=this._parent;layer.startTime=this.startTime;
                for(const key of Object.keys(this.props)) layer.props[key]=this.props[key].copy();
                return layer;
            }
            get parent(){return this._parent;}
            set parent(value){throw new Error('Reparent compensation would rewrite transform values');}
            setParentWithJump(value){this._parent=value;}
            moveBefore(){} moveAfter(){}
            sourceRectAtTime() {
                const ink=glyphs(this.source.data);
                const xs=ink.map(g=>g.point[0]),ys=ink.map(g=>g.point[1]);
                return {left:Math.min(...xs),top:Math.min(...ys),width:Math.max(...ink.map(g=>g.point[0]+width(g.ch)-4))-Math.min(...xs),height:42};
            }
            remove(){comp.items.splice(comp.items.indexOf(this),1);}
        }
        const data={text:options.text||'AV To Wi.\r\rWi To',justification:options.justification||7414,fontSize:60,leading:0,tracking:7,baselineShift:4,boxText,boxWidth:130};
        const original=new TextLayer(data);
        if(parented) {
            const parent=new TextLayer({...data,text:'parent'},true);
            parent.props.Position.base=[120,80,15].slice(0,dim);parent.props.Scale.base=[140,80,110].slice(0,dim);parent.props.Rotation.base=[0,0,-19];
            original._parent=parent;
        }
        comp.selectedLayers=[original];
        Object.defineProperty(comp,'numLayers',{get(){return comp.items.length;}});
        comp.layer=i=>comp.items[i-1];
        comp.layers={addNull:()=>new TextLayer({...data,text:''},true)};
        const context={TextLayer,arkaGraphGetActiveComposition:()=>comp,ParagraphJustification:{LEFT_JUSTIFY:7412,RIGHT_JUSTIFY:7413,CENTER_JUSTIFY:7414},
            app:{beginUndoGroup(){comp.undo++;},endUndoGroup(){comp.undo--;}}};
        Object.assign(hostContext,context);
        function world(layer,point,t) {
            const anchor=layer.props['Anchor Point'].valueAtTime(t),scale=layer.props.Scale.valueAtTime(t),pos=layer.props.Position.valueAtTime(t);
            let v=point.map((n,i)=>(n-(anchor[i]||0))*(scale[i]===undefined?1:scale[i]/100));
            for(const angles of [layer.props.Orientation.valueAtTime(t),layer.props.Rotation.valueAtTime(t)]) {
                for(let axis=0;axis<3;axis++) {
                    const a=angles[axis]*Math.PI/180,c=Math.cos(a),s=Math.sin(a),i=(axis+1)%3,j=(axis+2)%3;
                    const vi=v[i],vj=v[j];v[i]=vi*c-vj*s;v[j]=vi*s+vj*c;
                }
            }
            v=v.map((n,i)=>n+(pos[i]||0));
            return layer.parent?world(layer.parent,v,t):v;
        }
        return {comp,original,world,split:opts=>hostContext.arkaGraphSplitText(JSON.stringify({alignment:'original',parentToNull:false,...opts}))};
    }
    for(const mode of ['char','word','line']) for(const justification of [7412,7413,7414]) {
        for(const modern of [false,true]) for(const is3D of [false,true]) for(const parentToNull of [false,true]) {
            const f=fixture({justification,modern,is3D,parented:true,animated:true});
            const before=clone(f.original.source.data),position=clone(f.original.props.Position.keys);
            const result=f.split({mode,parentToNull});assert.match(result,/^OK:/,result);
            const pieces=f.comp.items.filter(l=>/^AG_(Char|Word|Line)_/.test(l.name)).sort((a,b)=>Number(a.name.split('_').pop())-Number(b.name.split('_').pop()));
            assert.ok(pieces.length>0);assert.equal(f.comp.undo,0);assert.equal(f.original.enabled,false);
            assert.deepEqual(f.original.source.data,before);assert.deepEqual(f.original.props.Position.keys,position);
            const originalGlyphs=glyphs(before);
            for(const t of [0,0.5,1,2]) {
                const expected=originalGlyphs.map(g=>({ch:g.ch,point:f.world(f.original,g.point,t)}));
                const actual=pieces.flatMap(layer=>glyphs(layer.source.data).map(g=>({ch:g.ch,point:f.world(layer,g.point,t)})));
                assert.equal(actual.length,expected.length);
                actual.forEach((g,i)=>{assert.equal(g.ch,expected[i].ch);near(g.point,expected[i].point,mode+' fixed glyph at '+t);});
            }
            for(const piece of pieces) {
                assert.equal(piece.source.data.justification,justification);
                assert.equal(piece.props.Position.writes,0,'Keep Original must not write Position');
                assert.deepEqual(piece.props.Position.keys,position);
                assert.deepEqual(piece.props['Anchor Point'].keys.map(k=>k.ease),f.original.props['Anchor Point'].keys.map(k=>k.ease));
            }
            assert.ok(!f.comp.items.some(l=>l.name==='_AG_MEAS_TEMP_'));
            checks++;
        }
    }
    for(const animated of [false,true]) for(const is3D of [false,true]) for(const anchorExpression of [false,true]) {
        const f=fixture({animated,is3D,anchorExpression,positionExpression:true,text:'AV To'});
        const result=f.split({mode:'word',parentToNull:true});assert.match(result,/^OK:/,result);
        const pieces=f.comp.items.filter(l=>/^AG_Word_/.test(l.name)).sort((a,b)=>a.name.localeCompare(b.name));
        for(const piece of pieces) assert.equal(piece.props.Position.expression,f.original.props.Position.expression);
        for(const t of [0,1,2]) {
            const expected=glyphs(f.original.source.data).map(g=>f.world(f.original,g.point,t));
            const actual=pieces.flatMap(l=>glyphs(l.source.data).map(g=>f.world(l,g.point,t)));
            actual.forEach((v,i)=>near(v,expected[i],'Static/keyed/expression Anchor geometry'));
        }
    }
    for(const mode of ['char','word','line']) {
        const f=fixture({boxText:true,text:'AVToWiAVTo',parented:true,is3D:true});
        const result=f.split({mode,parentToNull:true});assert.match(result,/^OK:/,result);
        const pieces=f.comp.items.filter(l=>/^AG_/.test(l.name)).sort((a,b)=>Number(a.name.split('_').pop())-Number(b.name.split('_').pop()));
        const expected=glyphs(f.original.source.data).map(g=>f.world(f.original,g.point,0));
        const actual=pieces.flatMap(l=>glyphs(l.source.data).map(g=>f.world(l,g.point,0)));
        actual.forEach((v,i)=>near(v,expected[i],'Composed paragraph wraps retain baselines'));
    }
    for(const options of [{sourceKeys:true},{sourceExpression:true}]) {
        const f=fixture(options), originalKeys=f.original.source.numKeys;
        assert.match(f.split({mode:'word'}),/^OK:/);
        assert.equal(f.original.source.numKeys,originalKeys);
        assert.equal(f.original.source.expressionEnabled,!!options.sourceExpression);
        const pieces=f.comp.items.filter(l=>/^AG_Word_/.test(l.name));
        for(const piece of pieces) {assert.equal(piece.source.numKeys,0);assert.equal(piece.source.expressionEnabled,false);}
        const expected=glyphs(f.original.source.data).map(g=>f.world(f.original,g.point,0));
        const actual=pieces.flatMap(l=>glyphs(l.source.data).map(g=>f.world(l,g.point,0)));
        actual.forEach((v,i)=>near(v,expected[i],'Evaluated Source Text splits into static fragments'));
    }
    for(const options of [{badBaseline:true},{boxText:true,modern:false,text:'AVToWiAVTo'}]) {
        const f=fixture(options),original=f.original.source.data;
        assert.match(f.split({mode:'word',parentToNull:true}),/^ERROR:/);
        assert.equal(f.comp.items.length,1,'Failure removes owned temporary layers and pieces');
        assert.equal(f.original.enabled,true,'Failure must leave the original active');
        assert.deepEqual(f.original.source.data,original);assert.equal(f.comp.undo,0);checks++;
    }
    return checks;
}
module.exports = runSplitTests;
if(require.main===module) console.log('PASS: '+runSplitTests()+' text split geometry checks');
