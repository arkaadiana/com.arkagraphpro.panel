const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
function suite(reportOnly=false) {
    const context=vm.createContext({});context.window=context;
    for(const name of ['core','bezier','elastic','bounce','steps','wave','custom','index']) {
        vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/engines/'+name+'.js'),'utf8'),context);
    }
    const engine=context.ArkaGraphEngine;
    const compiled=new Map(),execution=vm.createContext({});
    function at(code,time,values=[0,1],times=[0,1]) {
        if(!compiled.has(code)) compiled.set(code,new vm.Script(code));
        Object.assign(execution,{time,value:values[0],thisProperty:{numKeys:times.length},key:i=>({time:times[i-1],value:values[i-1]})});
        return compiled.get(code).runInContext(execution);
    }
    if(reportOnly) {
        return ['elastic','wave','bounce','bezier','custom','steps'].map(key=>{
            const code=engine.expression(key,engine.get(key).defaults);
            return {engine:key,beforeEnd:at(code,1-1e-7),atEnd:at(code,1),
                terminalSpeed:(at(code,1)-at(code,1-1e-6))/1e-6};
        });
    }
    let checks=0;
    function near(actual,expected,label,tolerance=1e-7) {
        if(Array.isArray(expected)) {assert.equal(actual.length,expected.length);expected.forEach((v,i)=>near(actual[i],v,label,tolerance));}
        else {assert.ok(Number.isFinite(actual)&&Math.abs(actual-expected)<=tolerance,label+': '+actual+' != '+expected);checks++;}
    }
    const cases=[];
    for(const amplitude of [1,1.2,3]) for(const frequency of [0.0001,1,1.7,4,10]) for(const decay of [0,1,6,15]) cases.push(['elastic',{amplitude,frequency,decay}]);
    for(const amplitude of [0,0.1,1,3]) for(const frequency of [0.5,1,3,3.7,20]) for(const phase of [0,0.23,0.5,1]) for(const envelope of ['smooth','constant']) cases.push(['wave',{amplitude,frequency,phase,envelope}]);
    for(const bounces of [1,3,8]) for(const restitution of [0.1,0.5,0.99]) cases.push(['bounce',{bounces,restitution}]);
    const epsilon=1e-6;
    for(const [key,params] of cases) {
        const code=engine.expression(key,params),label=key+' '+JSON.stringify(params);
        const times=[0,epsilon,0.03,0.17,0.37,0.61,0.83,1-epsilon,1];
        for(const p of engine.sample(key,params,times.length,times)) near(at(code,p.t),p.v,label+' preview/expression');
        near(at(code,-epsilon),0,label+' before first key');
        near(at(code,0),0,label+' first key');
        near(at(code,epsilon),0,label+' continuous start',1e-6);
        near(at(code,1-epsilon),1,label+' continuous finish',1e-6);
        near(at(code,1),1,label+' final key');
        near(at(code,1+epsilon),1,label+' after final key');
        near((at(code,1)-at(code,1-epsilon))/epsilon,0,label+' rest velocity',0.002);
        // Fractional segment durations, shared keys, reverse travel, vector/Scale/RGBA.
        for(const values of [[20,100,-60],[[10,-20,5],[110,40,-15],[-30,20,25]],[[0,0.1,0.2,1],[1,0.7,0.3,1],[0.3,0.2,0.1,0.5]]]) {
            const keyTimes=[0.13,1.87,3.1];
            for(let i=0;i<keyTimes.length;i++) {
                near(at(code,keyTimes[i],values,keyTimes),values[i],label+' exact key');
                near(at(code,keyTimes[i]-1e-8,values,keyTimes),values[i],label+' approach key from left',1e-5);
                near(at(code,keyTimes[i]+1e-8,values,keyTimes),values[i],label+' depart key to right',1e-5);
            }
        }
    }
    // User-defined slopes stay editable. Check continuity without forcing them flat.
    for(const [key,params] of [['bezier',engine.Bezier.defaults],['bezier',{x1:0.3,y1:2,x2:0.8,y2:-2}],['custom',engine.Custom.defaults],['custom',{anchors:[{t:0.2,v:-2},{t:0.8,v:3}]}]]) {
        const code=engine.expression(key,params);
        near(at(code,1-1e-9),1,key+' continuous user-defined finish',1e-6);
        near(at(code,1),1,key+' exact finish');
    }
    // Steps deliberately retains discrete jumps, including the last step.
    const steps=engine.expression('steps',{count:8,curve:'linear'});
    near(at(steps,1-epsilon),7/8,'Steps last hold');near(at(steps,1),1,'Steps final jump');
    const elasticLow=engine.sample('elastic',{amplitude:1,frequency:4,decay:6},1001);
    const elasticHigh=engine.sample('elastic',{amplitude:3,frequency:4,decay:6},1001);
    assert.ok(Math.max(...elasticLow.map(p=>p.v))>1.1,'Elastic still overshoots');
    assert.ok(Math.max(...elasticHigh.map(p=>p.v))>Math.max(...elasticLow.map(p=>p.v))+0.1,'Amplitude strengthens overshoot instead of moving the target');
    const phaseA=at(engine.expression('wave',{amplitude:1,frequency:3.7,phase:0}),0.37);
    const phaseB=at(engine.expression('wave',{amplitude:1,frequency:3.7,phase:0.23}),0.37);
    assert.ok(Math.abs(phaseA-phaseB)>0.01,'Wave phase still affects interior motion');checks+=3;
    for(const amplitude of [0.1,1,3]) {
        const code=engine.expression('wave',{amplitude,frequency:3,phase:0,envelope:'constant'});
        for(const t of [1/6,1/2,5/6]) near(at(code,t),0.5+0.5*amplitude,'Constant wave has equal peaks');
        for(const t of [1/3,2/3]) near(at(code,t),0.5-0.5*amplitude,'Constant wave has equal troughs');
    }
    for(const phase of [0,0.23,0.5]) {
        const params={amplitude:1.4,frequency:3.7,phase,envelope:'constant'},code=engine.expression('wave',params);
        for(const t of [0.17,0.33,0.5,0.66,0.83]) near(at(code,t),0.5-0.7*Math.cos((t*3.7+phase)*Math.PI*2),'Constant interior matches pure wave');
    }
    const legacy={amplitude:1,frequency:3,phase:0};
    near(Array.from(engine.sample('wave',legacy,37),p=>p.v),Array.from(engine.sample('wave',{...legacy,envelope:'smooth'},37),p=>p.v),'Saved Wave without envelope retains Smooth');
    const constant=engine.expression('wave',{...legacy,envelope:'constant'});
    for(const fps of [24,30,60]) {
        assert.ok(Math.abs(at(constant,1-1/fps)-1)<0.12,'Constant default must not hide a large snap in the last frame');checks++;
    }
    return checks;
}
module.exports=suite;
if(require.main===module) console.log(process.argv.includes('--report')?JSON.stringify(suite(true),null,2):'PASS: '+suite()+' graph boundary checks');
