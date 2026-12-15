const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const manifest = require('../manifest.json');
const read = path => fs.readFileSync(path, 'utf8');
const panel = read(manifest.ui);
const figma = {
  currentPage: {selection: []}, ui: {},
  showUI(html) { assert.equal(html, panel); },
  on() {}
};
const context = vm.createContext({figma, __html__: panel, setTimeout, clearTimeout});
const run = code => vm.runInContext(code, context);
run(read(manifest.main));
const json = code => JSON.parse(JSON.stringify(run(code)));

test('Figma plugin loads and exposes a panel with matching build', () => {
  assert.ok(manifest.editorType.includes('figma'));
  assert.ok(!manifest.containsWidget);
  assert.equal(typeof figma.ui.onmessage, 'function');
  const scripts = [...panel.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length);
  for (const script of scripts) new vm.Script(script[1]);
  assert.ok(panel.includes(run('BUILD')));
  assert.ok(read('code.ts').includes(run('BUILD')));
  assert.ok(read('README.txt').includes(run('BUILD')));
});
test('Selection handles an empty page, one frame and multiple frames', () => {
  assert.equal(json('selectionInfo()').valid, false);
  const frame = {id:'1:1', name:'Master', type:'FRAME'};
  figma.currentPage.selection = [frame];
  assert.equal(json('selectionInfo()').id,frame.id);
  assert.equal(json('selectionInfo()').valid,true);
  figma.currentPage.selection = [frame, frame];
  assert.equal(json('selectionInfo()').valid,false);
  figma.currentPage.selection = [];
});
test('Deduplicate and sort by area, then width', () => {
  assert.deepEqual(json('validateSizes([[300,250],[1080,1920],[300,250],[1920,1080]])'),
    [[1920,1080],[1080,1920],[300,250]]);
  assert.throws(() => run('validateSizes([[0,600]])'));
  assert.throws(() => run('validateSizes([[9999,600]])'));
});
test('All 40 formats fit the board without collisions', () => {
  const sizes = json('validateSizes(PLATFORMS.flatMap(p=>p.sizes))');
  assert.equal(sizes.length,40);
  const grid = json('sizeGrid('+JSON.stringify(sizes)+')');
  assert.equal(grid.points.length,sizes.length);
  sizes.forEach(([w,h],i) => {
    const {x,y}=grid.points[i];
    assert.ok(x>=0 && y>=0);
    for(let j=0;j<i;j++){
      const p=grid.points[j], [a,b]=sizes[j];
      assert.ok(x+w<=p.x || p.x+a<=x || y+h<=p.y || p.y+b<=y);
    }
  });
});
test('Adaptive framing preserves manual sizing and distinguishes scene and object', () => {
  assert.equal(run("sfClean({profiles:[{fixed:true,size:58}]}).profiles[0].fixed"),true);
  assert.equal(run("sfClean({profiles:[{fixed:true,size:58}]}).profiles[0].size"),58);
  assert.equal(run("adType({isBackground:true,subject:{w:.48,h:.5},context:{w:.67,h:.54}},1500,1125)"),'scene');
  assert.equal(run("adType({isBackground:true,subject:{w:.36,h:.33}},1500,1500)"),'object');
  assert.equal(run("adType({framing:{mode:'classic'}},1500,1500)"),'classic');
  assert.deepEqual(json('[[728,90],[1920,1080],[1080,1080],[1080,1350],[1080,1920],[160,600]].map(a=>sfFamily(...a))'),[0,1,2,3,4,5]);
});
