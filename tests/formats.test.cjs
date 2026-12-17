const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const test = require('node:test');

// Run in the real panel's closure, with Figma messages and a synthetic master.
function checkFormatButtons(catalog) {
  function check(condition, message) {
    if (!condition) throw Error(message);
  }
  const send = message => window.dispatchEvent(new MessageEvent('message', {
    data: {pluginMessage: {...message, bridge}}
  }));
  const click = id => document.getElementById(id).click();
  const data = {id:'1:1', name:'Test', width:1080, height:1080, background:'#ffffff', candidates:[], roles:{}};
  function verify(count, packs, files) {
    const sizes = getSizes();
    check(sizes.length === count && $('count').textContent === String(count), 'count ' + count);
    check(new Set(sizes.map(z=>z.join('x'))).size === count, 'unique sizes');
    check($('variant-size').options.length === count, 'picker');
    check(options().platforms.length === packs, 'saved platforms ' + packs);
    check(document.querySelectorAll('.pack-toggle:checked').length === packs, 'checkboxes');
    check(sizes.flatMap(z=>fileTargets(...z)).length === files, 'export targets ' + files);
  }
  try {
    send({type:'presets', platforms:catalog});
    send({type:'master', data});
    click('tabbtn-formats');
    verify(25,1,25);
    click('all');
    verify(40,7,46);
    check(!document.querySelector('.preset:not(.active)'), 'all tiles selected');
    check(fileTargets(1080,1080).map(p=>p.id).sort().join(',') === 'own,vk,yd-image', 'shared square');
    const saved = {sizes:getSizes(), options:options()};
    click('pack-vk');
    check(fileTargets(1080,1080).length === 2, 'shared square retained');
    click('none');
    verify(0,0,0);
    click('ads-only');
    verify(20,6,21);
    check(!$('pack-own').checked, 'exclude own');
    click('none');
    click('all');
    verify(40,7,46);
    $('custom').value = '888x222\n1080x1080';
    click('all');
    verify(41,7,47);
    click('none');
    click('tabbtn-master');
    click('beta-all');
    verify(41,7,47);
    check(!$('tab-formats').hidden, 'open formats');
    click('none');
    send({type:'master',data,settings:saved});
    verify(40,7,46);
    send({type:'busy',value:true});
    click('none');
    verify(40,7,46);
    send({type:'busy',value:false});
    click('none');
    click('pack-yd-rsya');
    verify(11,1,11);
    click('portrait');
    check(getSizes().length && getSizes().every(([w,h])=>h>w), 'vertical presets');
    click('all');
    send({type:'format-sets',formatSets:[{name:'Test',sizes:[[888,222],[300,250]],platforms:['own']}]});
    click('library-load');
    verify(2,1,2);
    check($('custom').value==='888x222','custom library size');
    const key=editingKey;
    send({type:'compare-cards',masterId:data.id,key,cards:['left','right','below'].map(layout=>({
      layout,bytes:[],status:'passed'
    }))});
    check($('compare-grid').children.length===3,'compare grid');
    $('compare-grid').children[1].click();click('apply-layout');
    check(options().variantOverrides[key].layoutKey==='right','pin');
    click('auto-layout');
    check(!options().variantOverrides[key]?.layoutKey,'unpin');
    document.body.dataset.result = 'FORMATS_OK';
  } catch (error) {
    document.body.dataset.result = 'FORMATS_ERROR ' + error.message;
  }
  clearTimeout(saveTimer);
  console.error(document.body.dataset.result);
}

function fixture() {
  const catalog = vm.runInNewContext(fs.readFileSync('code.js','utf8') + '\nPLATFORMS',
    {figma:{ui:{},showUI(){},on(){}}, __html__:''});
  const boot = 'readCurrent(false,true);';
  const panel = fs.readFileSync('ui.html','utf8');
  assert.equal(panel.split(boot).length,2);
  return panel.replace(boot, () => boot + '\n(' + checkFormatButtons + ')(' + JSON.stringify(catalog) + ');');
}

test('Formats panel selects networks, exports, custom sizes and restores settings', t => {
  const chrome = [process.env.CHROME_BIN,'google-chrome','chromium','chromium-browser'].filter(Boolean)
    .find(bin=>spawnSync(bin,['--version']).status===0);
  if (!chrome && !process.env.CI) return t.skip('Set CHROME_BIN to run the browser test');
  assert.ok(chrome,'Chrome is required on CI');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'fbrp-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const html = path.join(dir,'formats.html');
  fs.writeFileSync(html,fixture());
  const run = spawnSync(chrome,['--headless','--disable-gpu','--no-first-run',
    '--user-data-dir='+dir+'/profile','--dump-dom','file://'+html],{encoding:'utf8',timeout:30000});
  assert.equal(run.status,0,run.stderr);
  const outcome = run.stdout.match(/<body[^>]*data-result="([^"]*)"/);
  assert.equal(outcome?.[1], 'FORMATS_OK');
});
