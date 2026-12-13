import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import vm from 'node:vm';
import {createMarketingApi} from './api.js';
import {latestCompletedDay} from './metrics.js';

test('daily headline excludes unfinished periods and preserves genuine zero values',()=>{
 const rows=[{at:'2026-12-14T08:00:00Z',value:0},{at:'2026-12-13T08:00:00Z',value:49}];
 assert.equal(latestCompletedDay(rows,'2026-12-13T08:52:00Z').value,49);
 assert.equal(latestCompletedDay([{at:'2026-12-13T08:00:00Z',value:0}],'2026-12-13T08:52:00Z').value,0);
 assert.equal(latestCompletedDay(rows,'2026-12-12T08:00:00Z'),undefined);
});
test('existing operational Admin source is byte-preserved outside explicit Marketing hooks',()=>{
 const before=execFileSync('git',['show','a97bb633da9ca62a0c771bdea0cc8a69a8f62575:index.html'],{encoding:'utf8',maxBuffer:10*1024*1024}).replace(/\r\n/g,'\n');let after=fs.readFileSync('index.html','utf8').replace(/\r\n/g,'\n');
 after=after.replace(/      if \(current === 'marketing' && page !== 'marketing' && !window.dispatchEvent[\s\S]*?        return false;\n      }\n/, '');
 after=after.replace(/^  <style id="marketing-navigation-style">.*<\/style>\n/m,'').replace(/^      <section id="marketing".*<\/section>\n/m,'').replace(/^      <button class="nav-item" data-page="marketing".*<\/button>\n/m,'').replace(/    let marketingModulePromise;\n[\s\S]*?(?=    const cskPageScroll)/,'').replace(", marketing:'Marketing Hub'",'').replace("      if (page === 'marketing') loadMarketingHub();\n",'');
 assert.equal(after,before);
});
test('all existing inline Admin scripts retain valid syntax',()=>{
 const html=fs.readFileSync('index.html','utf8');for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){if(!/\bsrc=|\btype=/i.test(match[1]))new vm.Script(match[2]);}
});
test('API bridge permits only supported GET reads and sends the Firebase token in a header',async()=>{
 const original=globalThis.fetch,calls=[];globalThis.fetch=async(url,init)=>{calls.push({url,init});return Response.json({platform:'facebook'});};
 try{const api=createMarketingApi({currentUser:{getIdToken:async()=>'synthetic.id.token'}},'https://backend.test');await api('facebook','posts');assert.equal(calls[0].init.method,'GET');assert.equal(calls[0].init.credentials,'omit');assert.equal(calls[0].init.headers.Authorization,'Bearer synthetic.id.token');assert.ok(!calls[0].url.includes('synthetic'));await assert.rejects(api('google','posts'));assert.equal(calls.length,1);}finally{globalThis.fetch=original;}
});
test('no owner session fails before a network request',async()=>{await assert.rejects(createMarketingApi({currentUser:null},'https://backend.test')('facebook','posts'));});
test('lazy module and unfinished actions do not write business storage or publish',()=>{
 const source=fs.readFileSync('marketing/marketing.js','utf8');assert.ok(!/\b(localStorage|indexedDB|firestore)\b/.test(source));assert.ok(source.includes('6-7013000041683'));assert.ok(source.includes('disabled>Publish'));assert.ok(source.includes('disabled>Schedule'));assert.ok(source.includes('data-action="save-draft"'));
});
