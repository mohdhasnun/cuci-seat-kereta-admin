import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {brandIcon} from './presentation.js';
function harness(){
 let link;const root={dataset:{},innerHTML:'loading skeleton'};
 const source=fs.readFileSync('marketing/marketing.js','utf8').replace(/^import .*;\r?\n/gm,'').replace(/import\.meta\.url/g,"'https://uat.test/marketing/marketing.js'").replace('export async function mountMarketing','async function mountMarketing');
 const context=vm.createContext({URL,document:{createElement:()=>({remove(){}}),head:{append(value){link=value;}}},createMarketingApi(){throw new Error('render boundary');}});
 vm.runInContext(source+'\nthis.mount=mountMarketing;',context);return {root,mount:context.mount,link:()=>link};
}
test('delayed stylesheet keeps loading skeleton and does not mount unstyled content',async()=>{
 const h=harness(),pending=h.mount({root:h.root,auth:{},apiBase:''});await Promise.resolve();
 assert.equal(h.root.innerHTML,'loading skeleton');assert.equal(h.root.dataset.mounted,undefined);
 h.link().onload();await assert.rejects(pending,/render boundary/);assert.equal(h.root.dataset.mounted,'true');
});
test('failed stylesheet leaves root retryable and retries stylesheet loading',async()=>{
 const h=harness(),pending=h.mount({root:h.root});h.link().onerror();await assert.rejects(pending,/styles unavailable/);assert.equal(h.root.dataset.mounted,undefined);
 const old=h.link(),retry=h.mount({root:h.root});assert.notEqual(h.link(),old);h.link().onerror();await assert.rejects(retry,/styles unavailable/);
});
test('every platform icon has intrinsic and maximum bounds without external CSS',()=>{
 for(const p of ['facebook','instagram','threads','google']){const svg=brandIcon(p);assert.match(svg,/width="24" height="24"/);assert.match(svg,/max-width:24px;max-height:24px/);}
});
