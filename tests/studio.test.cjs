const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const manifest = require('../manifest.json');
const context = vm.createContext({
  figma: {currentPage:{selection:[]}, ui:{}, showUI(){}, on(){}},
  __html__:fs.readFileSync(manifest.ui,'utf8'),setTimeout,clearTimeout
});
const run = code => vm.runInContext(code,context);
const result = code => JSON.parse(JSON.stringify(run(code)));
run(fs.readFileSync(manifest.main,'utf8'));

test('Format library stores only dimensions, name and known platform IDs', () => {
  const clean=result("cleanFormatSets([{name:'  Launch ',sizes:[[100,100],[300,250],[100,100]],platforms:['vk','unknown'],apiKey:'discard',roles:{}}])");
  assert.deepEqual(clean,[{name:'Launch',sizes:[[300,250],[100,100]],platforms:['vk']}]);
  assert.throws(()=>run("cleanFormatSets([{name:'abc',sizes:[[300,250]]},{name:' ABC ',sizes:[[300,250]]}])"));
  assert.throws(()=>run("cleanFormatSets([{name:'abc',sizes:[[0,1]]}])"));
});

test('Saved composition is scoped to the selected size and survives subsetting', () => {
  run(`const draft23=settingsFrom({},[[300,250],[1080,1080]],{
    background:'#ffffff',logoWidth:12,ctaAnchor:'left',lockSize:true,
    variantOverrides:{'300x250':{layoutKey:'две колонки',preserveMaster:false}}
  })`);
  assert.equal(run("variantOptions(draft23.options,'300x250',{}).layoutKey"),'две колонки');
  assert.equal(run("variantOptions(draft23.options,'1080x1080',{}).layoutKey"),undefined);
  assert.deepEqual(result('subsetSettings(draft23,[[1080,1080]]).options.variantOverrides'),{});
  assert.equal(run('draft23.options.logoWidth'),12);
  assert.equal(run('draft23.options.lockSize'),true);
  assert.equal(run('draft23.options.ctaAnchor'),'left');
});

test('Reading 2.2 preferences and saving a new master never writes to the older namespace', () => {
  run(`const storage23 = new Map(), original23=JSON.stringify({schema:1,ownerId:'1:2',settings:draft23});
    storage23.set('BannerGenerator22/settings',original23);
    const master23={id:'1:2',getSharedPluginData:(n,k)=>storage23.get(n+'/'+k)||'',
      setSharedPluginData:(n,k,v)=>storage23.set(n+'/'+k,v)};`);
  assert.equal(run("readSettings(master23).sizes.length"),2);
  run("saveSettings(master23,subsetSettings(draft23,[[300,250]]))");
  assert.equal(run("readSettings(master23).sizes.length"),1);
  assert.equal(run("storage23.get('BannerGenerator22/settings')===original23"),true);
  run("storage23.delete('BannerGenerator23/settings');storage23.set('BannerGenerator23/reset','1')");
  assert.equal(run("readSettings(master23)"),null);
});

test('Edge colours follow the scaled image and support the previous four-colour fallback',()=>{
  run("const colors23=Array(40).fill('#000000'); colors23[8]='#ffffff'");
  assert.equal(run('adColors(colors23.slice(0,4)).length'),4);
  assert.equal(run('adColors(colors23.slice(0,38))'),undefined);
  const stops=result("edgeField(colors23,0,-100,200,100,rgb('#000000'))");
  assert.equal(stops.length,9);
  assert.equal(stops[0].color.r,.91);
  assert.equal(stops[8].color.r,0);
  assert.ok(stops.every((v,i)=>v.position===i/8));
});

test('CTA correction only changes neutral labels after successful remeasurement',async()=>{
  run(`const normal23={n:60,q:2.74,dark:6.26,light:2.74,below:100};
  async function buttonTest23(state){
    const white={r:1,g:1,b:1};
    const frame={type:'FRAME'},node={type:'TEXT',parent:frame,locked:state==='locked',
      textStyleId:state==='style'?'style':'',fills:[{type:'SOLID',color:white}]};
    const item={role:'cta',size:24,target:3,ink:state==='brand'?[150,14,70]:[255,255,255],node,paints:[node]};
    const log={adjustments:[],readings:[]},issues=[];
    let calls=0;
    const inspect=inspectRoles,sample=sampleFinal;
    try{
      inspectRoles=()=>[item];
      sampleFinal=async()=>[++calls===1||state==='reject'?normal23:{...normal23,q:6.26}];
      await validatePixels(frame,{cta:node},{autoInk:true,fixCta:state!=='off',checkRender:true},state==='exact',log,issues);
    }finally{inspectRoles=inspect;sampleFinal=sample;}
    return {calls,r:node.fills[0].color.r,warnings:issues.length,changed:log.adjustments.length};
  }`);
  const changed=await run("buttonTest23('auto')");
  assert.equal(changed.calls,2);
  assert.equal(changed.changed,1);
  assert.equal(changed.warnings,0);
  assert.ok(changed.r<.1);
  for(const key of ['reject','style','brand','off','locked','exact']){
    const res=await run("buttonTest23('"+key+"')");
    assert.equal(res.r,1,key);
    assert.equal(res.changed,0,key);
    assert.equal(res.calls,key==='reject'?2:1,key);
    assert.equal(res.warnings,1,key);
  }
});
